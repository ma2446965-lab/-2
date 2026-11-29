-- ==============================================================================
-- 0007_seed_academic_taxonomy.sql
-- Production Reference Seed: Roles, Permissions, Settings, Plans, Egyptian Secondary Taxonomy
-- (Zero hardcoded user passwords or fake user accounts)
-- ==============================================================================

-- 1. Roles
INSERT INTO public.roles (code, name_ar, name_en, description)
VALUES
  ('super_admin', 'مدير المنصة العام', 'Super Admin', 'Full platform administration, subscriptions, audit & system config'),
  ('student', 'طالب', 'Student', 'Egyptian high school student workspace'),
  ('teacher', 'مدرس', 'Teacher', 'Partner teacher portal for class and grade management'),
  ('parent', 'ولي أمر', 'Parent', 'Optional guardian summary portal subject to consent')
ON CONFLICT (code) DO NOTHING;

-- 2. Granular Permissions
INSERT INTO public.permissions (code, module, description_ar, description_en)
VALUES
  ('admin.dashboard.view', 'admin', 'عرض لوحة الإدارة والإحصائيات', 'View Admin Dashboard KPIs and analytics'),
  ('admin.students.manage', 'admin', 'إدارة حسابات وملفات الطلاب', 'Manage student profiles and statuses'),
  ('admin.students.export', 'admin', 'تصدير بيانات الطلاب المصرح بها', 'Export authorized student tables'),
  ('admin.subscriptions.activate', 'subscriptions', 'تفعيل وتمديد وإلغاء الاشتراكات', 'Activate, extend, change, cancel subscriptions'),
  ('admin.teachers.manage', 'teachers', 'اعتماد وإدارة حسابات المدرسين', 'Approve and manage teachers'),
  ('admin.academic.manage', 'academic', 'إدارة الصفوف والأنظمة والمواد', 'Manage academic taxonomy'),
  ('admin.settings.manage', 'settings', 'إدارة إعدادات وهوية المنصة', 'Manage platform brand and settings'),
  ('admin.audit.view', 'security', 'مراجعة سجل التدقيق الأمني', 'View immutable audit logs'),
  ('student.workspace.manage', 'student', 'إدارة المهام والدروس والجدول الشخصي', 'Manage personal schedule, lessons, tasks, exams'),
  ('student.subscription.request', 'subscriptions', 'تقديم طلب اشتراك عبر واتساب', 'Submit manual WhatsApp subscription request'),
  ('teacher.classes.manage', 'teachers', 'إدارة المجموعات ورفع الدرجات', 'Manage owned classes and grade imports'),
  ('parent.summary.view', 'parent', 'متابعة ملخص التقدم المصرح به', 'View consented student progress summaries')
ON CONFLICT (code) DO NOTHING;

-- Link roles to permissions
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON (
  (r.code = 'super_admin')
  OR (r.code = 'student' AND p.code IN ('student.workspace.manage', 'student.subscription.request'))
  OR (r.code = 'teacher' AND p.code IN ('teacher.classes.manage'))
  OR (r.code = 'parent' AND p.code IN ('parent.summary.view'))
)
ON CONFLICT DO NOTHING;

-- 3. Default Platform Settings (Editable from Admin Settings)
INSERT INTO public.platform_settings (key, value_json, description_ar)
VALUES
  ('brand', '{"name_ar": "تادريك", "name_en": "Tadrik", "tagline_ar": "تدارك اللي فاتك… وخطّط للي جاي", "logo_monogram": "ت", "primary_color": "#0D9488", "default_theme": "system"}'::jsonb, 'اسم المنصة والهوية البصرية'),
  ('trial', '{"duration_days": 7, "enabled": true, "ai_daily_limit": 5, "pdf_monthly_limit": 1}'::jsonb, 'إعدادات التجربة المجانية وحدود الاستخدام'),
  ('support', '{"whatsapp_number": "201148469161", "whatsapp_display": "01148469161", "support_email": "support@tadrik.app"}'::jsonb, 'بيانات الدعم وتفعيل الواتساب'),
  ('notifications', '{"lesson_reminder_mins": 30, "trial_warning_days": [2, 1], "quiet_hours_default": true}'::jsonb, 'قواعد ونصوص الإشعارات')
ON CONFLICT (key) DO NOTHING;

-- 4. Default Subscription Plans (Editable from Admin Panel)
INSERT INTO public.subscription_plans (code, name_ar, name_en, billing_cycle, duration_days, price_egp, description_ar, features_json, quotas_json, is_active, is_featured, sort_order)
VALUES
  (
    'monthly',
    'الباقة الشهرية',
    'Monthly Plan',
    'monthly',
    30,
    200.00,
    'وصول كامل للمخطط الذكي، إدارة التراكم، تحليلات الأداء، والمساعد الدراسي لمدة 30 يوماً.',
    '["المخطط اليومي الذكي وتدارك التراكم", "إدارة جميع المواد والدروس والامتحانات", "لوحة الأداء الأكاديمي ومؤقت التركيز", "المساعد الدراسي الذكي (حتى 30 رسالة يومياً)", "الربط مع مجموعات المدرسين وإشعارات المواعيد"]'::jsonb,
    '{"ai_daily_limit": 30, "pdf_monthly_limit": 5}'::jsonb,
    true,
    true,
    1
  ),
  (
    'academic_term',
    'باقة الفصل الدراسي',
    'Academic Term Plan',
    'term',
    120,
    700.00,
    'تغطية كاملة للترم الدراسي (4 أشهر) مع توفير 100 ج.م وأولوية دعم عبر واتساب.',
    '["كل مميزات الباقة الشهرية لمدة 120 يوماً", "استيراد تقارير PDF حتى 15 ملفاً شهرياً", "المساعد الدراسي الذكي (حتى 50 رسالة يومياً)", "توفير 100 ج.م مقارنة بالاشتراك الشهري"]'::jsonb,
    '{"ai_daily_limit": 50, "pdf_monthly_limit": 15}'::jsonb,
    true,
    false,
    2
  ),
  (
    'academic_year',
    'باقة العام الدراسي الكامل',
    'Academic Year Plan',
    'academic_year',
    300,
    1600.00,
    'تغطية كاملة للعام الدراسي (10 أشهر) بأفضل قيمة مالية للطلاب الملتزمين طوال السنة.',
    '["كل مميزات المنصة لمدة 300 يوم", "استيراد تقارير PDF حتى 30 ملفاً شهرياً", "المساعد الدراسي الذكي (حتى 80 رسالة يومياً)", "توفير 400 ج.م على مدار العام الدراسي"]'::jsonb,
    '{"ai_daily_limit": 80, "pdf_monthly_limit": 30}'::jsonb,
    true,
    false,
    3
  )
ON CONFLICT (code) DO NOTHING;

-- 5. Academic Systems
INSERT INTO public.academic_systems (code, name_ar, name_en, description_ar, sort_order)
VALUES
  ('moe_ar', 'ثانوية عامة — عربي', 'Egyptian General Secondary (Arabic)', 'نظام وزارة التربية والتعليم باللغة العربية', 1),
  ('moe_lang', 'ثانوية عامة — لغات', 'Egyptian General Secondary (Languages)', 'مدارس اللغات والتجريبيات باللغة الإنجليزية/الفرنسية', 2),
  ('azhar', 'الثانوية الأزهرية', 'Al-Azhar Secondary', 'المعاهد الأزهرية (علمي وأدبي)', 3),
  ('stem', 'مدارس المتفوقين STEM', 'STEM High Schools', 'نظام مدارس المتفوقين في العلوم والتكنولوجيا', 4),
  ('international', 'النظام الدولي (IG / American)', 'International (IGCSE / American)', 'الطلاب الدارسون بالنظام البريطاني أو الأمريكي في مصر', 5)
ON CONFLICT (code) DO NOTHING;

-- 6. Academic Years
INSERT INTO public.academic_years (code, label_ar, label_en, starts_at, ends_at, is_current, is_active)
VALUES
  ('2026-2027', 'العام الدراسي 2026 / 2027', 'Academic Year 2026/2027', '2026-09-01', '2027-07-31', true, true)
ON CONFLICT (code) DO NOTHING;

-- 7. Academic Tracks
INSERT INTO public.academic_tracks (code, name_ar, name_en, sort_order)
VALUES
  ('general', 'شعبة عامة (الصف الأول)', 'General Stream', 1),
  ('sci_bio', 'علمي علوم', 'Science — Biology', 2),
  ('sci_math', 'علمي رياضة', 'Science — Mathematics', 3),
  ('literary', 'أدبي', 'Literary / Arts', 4)
ON CONFLICT (code) DO NOTHING;

-- 8. Grades across main Egyptian systems
INSERT INTO public.grades (academic_system_id, code, name_ar, name_en, requires_track, sort_order)
SELECT s.id, g.code, g.name_ar, g.name_en, g.requires_track, g.sort_order
FROM public.academic_systems s
CROSS JOIN (
  VALUES
    ('sec_1', 'الصف الأول الثانوي', '1st Secondary', false, 1),
    ('sec_2', 'الصف الثاني الثانوي', '2nd Secondary', true, 2),
    ('sec_3', 'الصف الثالث الثانوي', '3rd Secondary', true, 3)
) AS g(code, name_ar, name_en, requires_track, sort_order)
ON CONFLICT (academic_system_id, code) DO NOTHING;

-- 9. Core Egyptian Secondary Subjects (Dynamic Blueprint per Grade/Track for moe_ar & moe_lang)
WITH sys AS (SELECT id, code FROM public.academic_systems),
     grd AS (SELECT id, academic_system_id, code FROM public.grades),
     trk AS (SELECT id, code FROM public.academic_tracks)
INSERT INTO public.subjects (academic_system_id, grade_id, track_id, code, name_ar, name_en, color_hex, is_core, sort_order)
SELECT s.id, g.id, t.id, sub.code, sub.name_ar, sub.name_en, sub.color_hex, sub.is_core, sub.sort_order
FROM sys s
JOIN grd g ON g.academic_system_id = s.id
JOIN trk t ON (
  (g.code = 'sec_1' AND t.code = 'general')
  OR (g.code IN ('sec_2', 'sec_3') AND t.code IN ('sci_bio', 'sci_math', 'literary'))
)
CROSS JOIN (
  VALUES
    -- Common across tracks
    ('arabic', 'اللغة العربية', 'Arabic Language', '#0D9488', true, 1, 'ALL', 'ALL'),
    ('english', 'اللغة الإنجليزية', 'English Language', '#2563EB', true, 2, 'ALL', 'ALL'),
    ('second_lang', 'اللغة الأجنبية الثانية', 'Second Foreign Language', '#7C3AED', false, 3, 'ALL', 'sec_1,sec_2'),
    -- 1st Secondary specific
    ('integrated_sci', 'العلوم المتكاملة', 'Integrated Sciences', '#059669', true, 4, 'general', 'sec_1'),
    ('math_1', 'الرياضيات', 'Mathematics', '#D97706', true, 5, 'general', 'sec_1'),
    ('history_1', 'التاريخ', 'History', '#B45309', true, 6, 'general', 'sec_1'),
    ('philosophy_1', 'الفلسفة والمنطق', 'Philosophy & Logic', '#4F46E5', true, 7, 'general', 'sec_1'),
    -- Science Bio (2nd & 3rd)
    ('physics', 'الفيزياء', 'Physics', '#0284C7', true, 4, 'sci_bio,sci_math', 'sec_2,sec_3'),
    ('chemistry', 'الكيمياء', 'Chemistry', '#16A34A', true, 5, 'sci_bio,sci_math', 'sec_2,sec_3'),
    ('biology', 'الأحياء', 'Biology', '#10B981', true, 6, 'sci_bio', 'sec_2,sec_3'),
    ('pure_math', 'الرياضيات البحتة', 'Pure Mathematics', '#EA580C', true, 6, 'sci_math', 'sec_2,sec_3'),
    ('applied_math', 'الرياضيات التطبيقية', 'Applied Mathematics', '#DC2626', true, 7, 'sci_math', 'sec_2,sec_3'),
    ('math_bio_2', 'الرياضيات العامة', 'General Mathematics', '#CA8A04', true, 7, 'sci_bio', 'sec_2'),
    -- Literary (2nd & 3rd)
    ('history_lit', 'التاريخ', 'History', '#B45309', true, 4, 'literary', 'sec_2,sec_3'),
    ('geography', 'الجغرافيا', 'Geography', '#0891B2', true, 5, 'literary', 'sec_2,sec_3'),
    ('psychology', 'علم النفس والاجتماع', 'Psychology & Sociology', '#9333EA', true, 6, 'literary', 'sec_2'),
    ('statistics_3', 'الإحصاء', 'Statistics', '#4338CA', true, 6, 'literary', 'sec_3')
) AS sub(code, name_ar, name_en, color_hex, is_core, sort_order, track_filter, grade_filter)
WHERE s.code IN ('moe_ar', 'moe_lang', 'azhar', 'stem', 'international')
  AND (sub.track_filter = 'ALL' OR position(t.code in sub.track_filter) > 0)
  AND (sub.grade_filter = 'ALL' OR position(g.code in sub.grade_filter) > 0)
  AND NOT EXISTS (
    SELECT 1 FROM public.subjects ex
    WHERE ex.academic_system_id = s.id AND ex.grade_id = g.id AND ex.track_id = t.id AND ex.code = sub.code
  );

-- 10. Canonical Sample Syllabus Topics (Metadata Index only — e.g. Physics, Chemistry, Biology, Arabic, Math)
INSERT INTO public.topics (subject_id, title_ar, title_en, unit_order, is_canonical)
SELECT sub.id, tp.title_ar, tp.title_en, tp.unit_order, true
FROM public.subjects sub
JOIN (
  VALUES
    ('physics', 'الباب الأول: الكميات الفيزيائية والحركة / التيار الكهربي', 'Unit 1: Core Foundations & Electricity', 1),
    ('physics', 'الباب الثاني: القوة والحركة / التأثير المغناطيسي', 'Unit 2: Dynamics & Magnetism', 2),
    ('physics', 'الباب الثالث: الحث الكهرومغناطيسي والتيار المتردد', 'Unit 3: Electromagnetic Induction', 3),
    ('chemistry', 'الباب الأول: البنية الذرية والعناصر الانتقالية', 'Unit 1: Atomic Structure & Transition Elements', 1),
    ('chemistry', 'الباب الثاني: الروابط والتحليل الكيميائي', 'Unit 2: Chemical Bonding & Analysis', 2),
    ('chemistry', 'الباب الثالث: الاتزان الكيميائي والعضوية', 'Unit 3: Equilibrium & Organic Chemistry', 3),
    ('biology', 'الوحدة الأولى: التركيب والوظيفة في الكائنات الحية', 'Unit 1: Structure & Function', 1),
    ('biology', 'الوحدة الثانية: التنسيق الهرموني والتكاثر', 'Unit 2: Hormonal Coordination & Reproduction', 2),
    ('biology', 'الوحدة الثالثة: المناعة والبيولوجيا الجزيئية', 'Unit 3: Immunity & Molecular Biology', 3),
    ('arabic', 'النحو: القواعد الأساسية والأساليب', 'Grammar & Syntax', 1),
    ('arabic', 'البلاغة والنصوص المتحررة', 'Rhetoric & Literary Texts', 2),
    ('arabic', 'الأدب والقراءة والتعبير', 'Literature & Reading', 3),
    ('english', 'Grammar & Language Structures', 'Grammar & Language Structures', 1),
    ('english', 'Vocabulary & Reading Comprehension', 'Vocabulary & Reading Comprehension', 2),
    ('english', 'Essay Writing & Translation', 'Essay Writing & Translation', 3),
    ('pure_math', 'الجبر والهندسة الفراغية', 'Algebra & Solid Geometry', 1),
    ('pure_math', 'التفاضل والتكامل', 'Calculus & Integration', 2),
    ('applied_math', 'الاستاتيكا وتوازن القوى', 'Statics', 1),
    ('applied_math', 'الديناميكا وقوانين نيوتن', 'Dynamics', 2),
    ('history_lit', 'الوحدة الأولى: الحضارات والتاريخ الحديث', 'Unit 1: Modern History Foundations', 1),
    ('history_lit', 'الوحدة الثانية: التحولات السياسية والوطنية', 'Unit 2: Political Transformations', 2),
    ('geography', 'الوحدة الأولى: المدخل الجغرافي والمقومات', 'Unit 1: Geographic Foundations', 1),
    ('geography', 'الوحدة الثانية: التكتلات والعلاقات الدولية', 'Unit 2: Geopolitics & Blocs', 2)
) AS tp(sub_code, title_ar, title_en, unit_order)
ON sub.code = tp.sub_code
WHERE NOT EXISTS (
  SELECT 1 FROM public.topics ex WHERE ex.subject_id = sub.id AND ex.unit_order = tp.unit_order
);
