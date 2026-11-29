import { dbQuery, withTransaction } from '@/lib/db';
import { writeAuditLog } from '@/lib/security/audit';
import { getStudentFeatureQuotas } from '@/modules/workspace/entitlements';

export interface ParsedImportRow {
  rowIndex: number;
  kind: 'grade' | 'task';
  subjectName: string;
  title: string;
  scoreObtained?: number;
  maxScore?: number;
  dateIso?: string;
  priority?: 'low' | 'medium' | 'high' | 'critical';
  estimatedMins?: number;
  valid: boolean;
  error?: string;
}

/**
 * RFC-4180 compliant CSV/TSV parser supporting UTF-8 BOM & quoted Arabic cells.
 */
export function parseDelimitedRows(rawText: string): string[][] {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];

  const firstLine = cleaned.split(/\r?\n/)[0] || '';
  const delimiter = firstLine.includes('\t') ? '\t' : firstLine.includes(';') ? ';' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (ch === '"') {
      if (inQuotes && next === '"') {
        cell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      row.push(cell.trim());
      cell = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && next === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);

  return rows;
}

/**
 * Pure-JS PDF / Text Extractor:
 * Extracts readable ASCII/UTF-8 text lines from raw PDF stream or pasted text schedules/grades
 * without relying on unauthorized external scraping.
 */
export function extractTextLinesFromPdfOrText(rawBufferOrText: Buffer | string): string {
  const text = typeof rawBufferOrText === 'string' ? rawBufferOrText : rawBufferOrText.toString('latin1');
  if (!text.startsWith('%PDF-')) {
    return typeof rawBufferOrText === 'string' ? rawBufferOrText : rawBufferOrText.toString('utf8');
  }
  // Extract parenthesized PDF text literals `( ... ) Tj/TJ` safely
  const extracted: string[] = [];
  const regex = /\(([^()]{2,200})\)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    const candidate = m[1].replace(/\\([()\\])/g, '$1').trim();
    if (/[A-Za-z0-9\u0600-\u06FF]/.test(candidate)) {
      extracted.push(candidate);
    }
  }
  return extracted.join('\n');
}

export function parseImportPayload(params: {
  rawContent: string;
  importKind: 'grade' | 'task';
}): ParsedImportRow[] {
  const lines = parseDelimitedRows(params.rawContent);
  if (lines.length === 0) return [];

  // Detect optional header row
  const firstLower = lines[0].join(' ').toLowerCase();
  const hasHeader =
    firstLower.includes('subject') ||
    firstLower.includes('المادة') ||
    firstLower.includes('title') ||
    firstLower.includes('الدرجة') ||
    firstLower.includes('score');
  const dataRows = hasHeader ? lines.slice(1) : lines;

  const parsed: ParsedImportRow[] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const cols = dataRows[i];
    if (params.importKind === 'grade') {
      // Expected columns: Subject, Exam Title, Score, Max Score, [Date YYYY-MM-DD]
      const subjectName = cols[0] || '';
      const title = cols[1] || '';
      const score = Number(cols[2]);
      const maxScore = Number(cols[3] || 100);
      const dateRaw = cols[4] || new Date().toISOString().slice(0, 10);

      let error: string | undefined;
      if (!subjectName || !title) error = 'اسم المادة وعنوان الامتحان مطلوبان';
      else if (Number.isNaN(score) || Number.isNaN(maxScore) || maxScore <= 0 || score < 0 || score > maxScore) {
        error = 'الدرجة أو النهاية العظمى غير صالحة';
      }

      parsed.push({
        rowIndex: i + 1,
        kind: 'grade',
        subjectName,
        title,
        scoreObtained: Number.isNaN(score) ? undefined : score,
        maxScore: Number.isNaN(maxScore) ? 100 : maxScore,
        dateIso: dateRaw,
        valid: !error,
        error,
      });
    } else {
      // Expected columns: Subject, Task Title, Estimated Mins, Priority (low/medium/high/critical)
      const subjectName = cols[0] || '';
      const title = cols[1] || '';
      const mins = Number(cols[2] || 45);
      const priRaw = (cols[3] || 'medium').toLowerCase();
      const priority =
        priRaw === 'low' || priRaw === 'medium' || priRaw === 'high' || priRaw === 'critical'
          ? priRaw
          : 'medium';

      let error: string | undefined;
      if (!title) error = 'عنوان المهمة مطلوب';
      else if (Number.isNaN(mins) || mins < 5 || mins > 480) error = 'المدة المقدرة غير صالحة';

      parsed.push({
        rowIndex: i + 1,
        kind: 'task',
        subjectName,
        title,
        estimatedMins: Number.isNaN(mins) ? 45 : mins,
        priority,
        valid: !error,
        error,
      });
    }
  }

  return parsed;
}

export async function stageStudentImportJob(params: {
  userId: string;
  studentId: string;
  sourceType: 'csv' | 'excel' | 'pdf' | 'manual';
  importKind: 'grade' | 'task';
  rawContent: string;
  fileName?: string;
}) {
  if (params.sourceType === 'pdf') {
    const quota = await getStudentFeatureQuotas(params.studentId);
    if (!quota.allowed) throw new Error(quota.reason || 'الصلاحية غير نشطة');
    if (quota.pdfUsedMonth >= quota.pdfMonthlyLimit) {
      throw new Error(
        `وصلت للحد الشهري لاستيراد ملفات PDF (${quota.pdfUsedMonth}/${quota.pdfMonthlyLimit}). يتجدد الحد شهرياً أو بالترقية.`,
      );
    }
  }

  const rows = parseImportPayload({
    rawContent: params.rawContent,
    importKind: params.importKind,
  });

  if (rows.length === 0) {
    throw new Error('لم يتم العثور على صفوف صالحة في الملف أو النص المُدخل.');
  }

  const validRows = rows.filter((r) => r.valid).length;
  const errorRows = rows.length - validRows;
  const validationErrors = rows.filter((r) => !r.valid).map((r) => ({ row: r.rowIndex, error: r.error }));

  const ins = await dbQuery<{ id: string }>(
    `INSERT INTO public.data_import_jobs (
      user_id, source_type, file_storage_key, status,
      total_rows, valid_rows, error_rows, validation_errors_json, preview_payload_json
    )
    VALUES ($1, $2, $3, 'awaiting_review', $4, $5, $6, $7::jsonb, $8::jsonb)
    RETURNING id`,
    [
      params.userId,
      params.sourceType,
      params.fileName || null,
      rows.length,
      validRows,
      errorRows,
      JSON.stringify(validationErrors),
      JSON.stringify(rows),
    ],
  );

  return {
    jobId: ins.rows[0].id,
    totalRows: rows.length,
    validRows,
    errorRows,
    rows,
  };
}

export async function commitStudentImportJob(params: {
  userId: string;
  studentId: string;
  jobId: string;
}) {
  return withTransaction(async (tx) => {
    const jobRes = await tx.query<{
      id: string;
      source_type: string;
      status: string;
      preview_payload_json: ParsedImportRow[];
    }>(
      'SELECT id, source_type, status, preview_payload_json FROM public.data_import_jobs WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [params.jobId, params.userId],
    );
    const job = jobRes.rows[0];
    if (!job) throw new Error('مهمة الاستيراد غير موجودة');
    if (job.status === 'committed') throw new Error('تم اعتماد هذه الدفعة مسبقاً');

    const subjectsRes = await tx.query<{ id: string; name_ar: string; name_en: string }>(
      `SELECT ss.id, s.name_ar, s.name_en
       FROM public.student_subjects ss
       JOIN public.subjects s ON s.id = ss.subject_id
       WHERE ss.student_id = $1 AND ss.is_archived = false`,
      [params.studentId],
    );

    const findSubjectId = (name: string): string | null => {
      const q = name.trim().toLowerCase();
      if (!q) return subjectsRes.rows[0]?.id ?? null;
      const match = subjectsRes.rows.find(
        (s) =>
          s.name_ar.toLowerCase().includes(q) ||
          q.includes(s.name_ar.toLowerCase()) ||
          s.name_en.toLowerCase().includes(q),
      );
      return match?.id ?? subjectsRes.rows[0]?.id ?? null;
    };

    const sourceMap: Record<string, 'manual_student' | 'csv_import' | 'excel_import' | 'pdf_extract'> = {
      manual: 'manual_student',
      csv: 'csv_import',
      excel: 'excel_import',
      pdf: 'pdf_extract',
    };
    const resolvedSource = sourceMap[job.source_type] || 'csv_import';

    let committedCount = 0;
    for (const row of job.preview_payload_json) {
      if (!row.valid) continue;
      const stuSubId = findSubjectId(row.subjectName);

      if (row.kind === 'grade' && stuSubId && row.scoreObtained !== undefined && row.maxScore) {
        const examIns = await tx.query<{ id: string }>(
          `INSERT INTO public.exams (student_id, student_subject_id, title, exam_date, max_score, status)
           VALUES ($1, $2, $3, $4::timestamptz, $5, 'completed')
           RETURNING id`,
          [params.studentId, stuSubId, row.title, row.dateIso || new Date().toISOString(), row.maxScore],
        );
        const pct = Math.round((row.scoreObtained / row.maxScore) * 10000) / 100;
        await tx.query(
          `INSERT INTO public.exam_results (
            exam_id, student_id, score_obtained, max_score, percentage, source, is_estimated
          )
          VALUES ($1, $2, $3, $4, $5, $6, false)`,
          [examIns.rows[0].id, params.studentId, row.scoreObtained, row.maxScore, pct, resolvedSource],
        );
        committedCount++;
      } else if (row.kind === 'task') {
        await tx.query(
          `INSERT INTO public.tasks (
            student_id, student_subject_id, title, priority, estimated_mins, scheduled_for_date, status
          )
          VALUES ($1, $2, $3, $4, $5, CURRENT_DATE, 'todo')`,
          [
            params.studentId,
            stuSubId,
            row.title,
            row.priority || 'medium',
            row.estimatedMins || 45,
          ],
        );
        committedCount++;
      }
    }

    await tx.query(
      "UPDATE public.data_import_jobs SET status = 'committed', reviewed_by = $2, reviewed_at = now() WHERE id = $1",
      [job.id, params.userId],
    );

    await writeAuditLog(
      {
        actorUserId: params.userId,
        actorRole: 'student',
        action: 'student.import.committed',
        targetEntity: 'data_import_jobs',
        targetId: job.id,
        afterState: { committedCount, sourceType: job.source_type },
      },
      tx,
    );

    return { committedCount };
  });
}

export async function listStudentImportJobs(userId: string) {
  const res = await dbQuery<{
    id: string;
    source_type: string;
    file_storage_key: string | null;
    status: string;
    total_rows: number;
    valid_rows: number;
    error_rows: number;
    preview_payload_json: ParsedImportRow[];
    created_at: string;
  }>(
    `SELECT id, source_type, file_storage_key, status, total_rows, valid_rows, error_rows,
            preview_payload_json, created_at::text
     FROM public.data_import_jobs
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 15`,
    [userId],
  );
  return res.rows;
}
