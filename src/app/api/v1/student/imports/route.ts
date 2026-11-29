import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentSession } from '@/lib/auth/session';
import { assertStudentWorkspaceAccess } from '@/modules/workspace/entitlements';
import {
  commitStudentImportJob,
  extractTextLinesFromPdfOrText,
  listStudentImportJobs,
  stageStudentImportJob,
} from '@/modules/integrations/importer';

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !session.studentProfile) {
    return NextResponse.json({ error: 'حساب الطالب مطلوب' }, { status: 401 });
  }
  const jobs = await listStudentImportJobs(session.user.id);
  return NextResponse.json({ jobs });
}

const jsonActionSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('stage'),
    sourceType: z.enum(['csv', 'excel', 'pdf', 'manual']),
    importKind: z.enum(['grade', 'task']),
    rawContent: z.string().min(2).max(150000),
    fileName: z.string().max(255).optional(),
  }),
  z.object({
    kind: z.literal('commit'),
    jobId: z.string().uuid(),
  }),
]);

export async function POST(req: Request) {
  try {
    const session = await getCurrentSession();
    if (!session || !session.studentProfile) {
      return NextResponse.json({ error: 'حساب الطالب مطلوب' }, { status: 401 });
    }
    await assertStudentWorkspaceAccess(session.studentProfile.id);

    const contentType = req.headers.get('content-type') || '';
    if (contentType.includes('multipart/form-data')) {
      const form = await req.formData();
      const file = form.get('file');
      const importKind = (form.get('importKind') as string) === 'task' ? 'task' : 'grade';
      if (!(file instanceof File)) {
        return NextResponse.json({ error: 'اختر ملفاً أولاً' }, { status: 400 });
      }
      if (file.size > 4 * 1024 * 1024) {
        return NextResponse.json({ error: 'الحد الأقصى لحجم الملف 4 ميجابايت' }, { status: 400 });
      }
      const lower = file.name.toLowerCase();
      const sourceType = lower.endsWith('.pdf')
        ? 'pdf'
        : lower.endsWith('.xlsx') || lower.endsWith('.xls')
          ? 'excel'
          : 'csv';
      const buf = Buffer.from(await file.arrayBuffer());
      const rawContent = extractTextLinesFromPdfOrText(buf);

      const staged = await stageStudentImportJob({
        userId: session.user.id,
        studentId: session.studentProfile.id,
        sourceType,
        importKind,
        rawContent,
        fileName: file.name,
      });
      return NextResponse.json({ ok: true, ...staged }, { status: 201 });
    }

    const body = await req.json();
    const parsed = jsonActionSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: 'بيانات غير صالحة' }, { status: 400 });

    if (parsed.data.kind === 'stage') {
      const staged = await stageStudentImportJob({
        userId: session.user.id,
        studentId: session.studentProfile.id,
        sourceType: parsed.data.sourceType,
        importKind: parsed.data.importKind,
        rawContent: parsed.data.rawContent,
        fileName: parsed.data.fileName,
      });
      return NextResponse.json({ ok: true, ...staged }, { status: 201 });
    }

    const committed = await commitStudentImportJob({
      userId: session.user.id,
      studentId: session.studentProfile.id,
      jobId: parsed.data.jobId,
    });
    return NextResponse.json({ ok: true, ...committed });
  } catch (err) {
    const msg = (err as Error).message;
    return NextResponse.json({ error: msg }, { status: msg.startsWith('WORKSPACE_LOCKED') ? 402 : 400 });
  }
}
