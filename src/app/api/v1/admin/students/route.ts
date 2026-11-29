import { NextResponse } from 'next/server';
import { getRequestMeta, requireSuperAdminApi } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/security/audit';
import { listAdminStudents } from '@/modules/admin/service';

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  const formulaSafe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  const guard = await requireSuperAdminApi();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });

  const { searchParams } = new URL(req.url);
  const format = searchParams.get('format');
  const filters = {
    search: searchParams.get('search') || undefined,
    gradeCode: searchParams.get('grade') || undefined,
    statusFilter: searchParams.get('status') || undefined,
    dateFrom: searchParams.get('from') || undefined,
    dateTo: searchParams.get('to') || undefined,
    sort: (searchParams.get('sort') as 'newest' | 'oldest' | 'name' | 'ends_soon') || 'newest',
    page: Number(searchParams.get('page') || 1),
    pageSize: format === 'csv' ? 100 : Number(searchParams.get('pageSize') || 20),
  };

  const result = await listAdminStudents(filters);

  if (format === 'csv') {
    const meta = await getRequestMeta();
    await writeAuditLog({
      actorUserId: guard.session.user.id,
      actorRole: 'super_admin',
      action: 'admin.students.export_csv',
      targetEntity: 'student_profiles',
      afterState: { exportedCount: result.items.length, filters },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const headers = [
      'Student ID',
      'الاسم',
      'البريد الإلكتروني',
      'الهاتف',
      'الصف',
      'النظام التعليمي',
      'تاريخ التسجيل',
      'حالة الحساب',
      'نوع الاشتراك',
      'بداية الاشتراك',
      'نهاية الاشتراك',
      'حالة التجربة',
      'المدرسون المرتبطون',
    ];
    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...result.items.map((row) =>
        [
          row.student_code,
          row.full_name,
          row.email,
          row.phone_e164,
          row.grade_name || '',
          row.system_name || '',
          row.registered_at.slice(0, 10),
          row.account_status,
          row.plan_name || '',
          row.sub_starts_at ? row.sub_starts_at.slice(0, 10) : '',
          row.sub_ends_at ? row.sub_ends_at.slice(0, 10) : '',
          row.trial_status,
          row.teachers_names || '',
        ]
          .map(escapeCsvCell)
          .join(','),
      ),
    ];
    const csvContent = `\uFEFF${lines.join('\n')}`;
    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="tadrik-students-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }

  return NextResponse.json(result);
}
