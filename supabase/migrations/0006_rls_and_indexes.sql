-- ==============================================================================
-- 0006_rls_and_indexes.sql
-- Production Indexes (50k Scale) & Strict Row Level Security (RLS)
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Performance Indexes
-- ------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_users_account_status ON public.users(account_status);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON public.users(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_user_expires ON public.sessions(user_id, expires_at DESC);
CREATE INDEX IF NOT EXISTS idx_device_fp_hash ON public.device_fingerprints(fingerprint_hash);

CREATE INDEX IF NOT EXISTS idx_student_profiles_grade ON public.student_profiles(grade_id);
CREATE INDEX IF NOT EXISTS idx_student_profiles_trial ON public.student_profiles(trial_status, trial_ends_at);
CREATE INDEX IF NOT EXISTS idx_student_profiles_created ON public.student_profiles(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_subjects_lookup ON public.subjects(academic_system_id, grade_id, track_id, is_active);
CREATE INDEX IF NOT EXISTS idx_topics_subject ON public.topics(subject_id, unit_order);

CREATE INDEX IF NOT EXISTS idx_lessons_student_starts ON public.lessons(student_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_tasks_student_status_due ON public.tasks(student_id, status, due_at);
CREATE INDEX IF NOT EXISTS idx_tasks_student_scheduled ON public.tasks(student_id, scheduled_for_date);
CREATE INDEX IF NOT EXISTS idx_exams_student_date ON public.exams(student_id, exam_date);
CREATE INDEX IF NOT EXISTS idx_exam_results_student ON public.exam_results(student_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_topic_mastery_student ON public.topic_mastery(student_id, mastery_level);

CREATE INDEX IF NOT EXISTS idx_class_members_student ON public.class_members(student_id, membership_status);
CREATE INDEX IF NOT EXISTS idx_teacher_grade_imports_job ON public.teacher_grade_imports(import_job_id, status);

CREATE INDEX IF NOT EXISTS idx_sub_requests_status_created ON public.subscription_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sub_requests_student ON public.subscription_requests(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_subscriptions_student_status_end ON public.subscriptions(student_id, status, ends_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_paid_at ON public.payments(paid_at DESC, status);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, read_at, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_dedupe ON public.notifications(user_id, dedupe_key) WHERE dedupe_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON public.audit_logs(target_entity, target_id);
CREATE INDEX IF NOT EXISTS idx_consent_subject_type ON public.consent_records(subject_user_id, consent_type, status);

-- Optional trigram search indexes on PostgreSQL servers supporting pg_trgm (Supabase)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
    CREATE INDEX IF NOT EXISTS idx_student_profiles_name_trgm ON public.student_profiles USING gin (full_name gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS idx_users_email_trgm ON public.users USING gin (email gin_trgm_ops);
  END IF;
END
$$;

-- ------------------------------------------------------------------------------
-- 2. Enable Row Level Security on ALL tables
-- ------------------------------------------------------------------------------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_fingerprints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_systems ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardian_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.focus_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topic_mastery ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_import_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_grade_imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_insights_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- 3. Strict Isolation Policies
-- ------------------------------------------------------------------------------

-- Public read-only reference taxonomy & pricing/settings
CREATE POLICY taxonomy_systems_read ON public.academic_systems FOR SELECT USING (is_active = true OR public.app_has_role('super_admin'));
CREATE POLICY taxonomy_years_read ON public.academic_years FOR SELECT USING (is_active = true OR public.app_has_role('super_admin'));
CREATE POLICY taxonomy_tracks_read ON public.academic_tracks FOR SELECT USING (is_active = true OR public.app_has_role('super_admin'));
CREATE POLICY taxonomy_grades_read ON public.grades FOR SELECT USING (is_active = true OR public.app_has_role('super_admin'));
CREATE POLICY taxonomy_subjects_read ON public.subjects FOR SELECT USING (is_active = true OR public.app_has_role('super_admin'));
CREATE POLICY taxonomy_topics_read ON public.topics FOR SELECT USING (is_canonical = true OR created_by_user_id = public.app_current_user_id() OR public.app_has_role('super_admin'));
CREATE POLICY plans_public_read ON public.subscription_plans FOR SELECT USING (is_active = true OR public.app_has_role('super_admin'));
CREATE POLICY platform_settings_read ON public.platform_settings FOR SELECT USING (true);

-- Super Admin management on reference tables
CREATE POLICY admin_all_systems ON public.academic_systems FOR ALL USING (public.app_has_role('super_admin')) WITH CHECK (public.app_has_role('super_admin'));
CREATE POLICY admin_all_years ON public.academic_years FOR ALL USING (public.app_has_role('super_admin')) WITH CHECK (public.app_has_role('super_admin'));
CREATE POLICY admin_all_tracks ON public.academic_tracks FOR ALL USING (public.app_has_role('super_admin')) WITH CHECK (public.app_has_role('super_admin'));
CREATE POLICY admin_all_grades ON public.grades FOR ALL USING (public.app_has_role('super_admin')) WITH CHECK (public.app_has_role('super_admin'));
CREATE POLICY admin_all_subjects ON public.subjects FOR ALL USING (public.app_has_role('super_admin')) WITH CHECK (public.app_has_role('super_admin'));
CREATE POLICY admin_all_topics ON public.topics FOR ALL USING (public.app_has_role('super_admin')) WITH CHECK (public.app_has_role('super_admin'));
CREATE POLICY admin_all_plans ON public.subscription_plans FOR ALL USING (public.app_has_role('super_admin')) WITH CHECK (public.app_has_role('super_admin'));
CREATE POLICY admin_all_settings ON public.platform_settings FOR ALL USING (public.app_has_role('super_admin')) WITH CHECK (public.app_has_role('super_admin'));

-- Users & Settings: strict self or super_admin
CREATE POLICY users_self_or_admin ON public.users FOR SELECT USING (id = public.app_current_user_id() OR public.app_has_role('super_admin'));
CREATE POLICY users_admin_write ON public.users FOR UPDATE USING (id = public.app_current_user_id() OR public.app_has_role('super_admin'));
CREATE POLICY user_settings_self ON public.user_settings FOR ALL USING (user_id = public.app_current_user_id() OR public.app_has_role('super_admin'));
CREATE POLICY notifications_self ON public.notifications FOR ALL USING (user_id = public.app_current_user_id() OR public.app_has_role('super_admin'));
CREATE POLICY notif_prefs_self ON public.notification_preferences FOR ALL USING (user_id = public.app_current_user_id() OR public.app_has_role('super_admin'));
CREATE POLICY consents_self_or_admin ON public.consent_records FOR ALL USING (subject_user_id = public.app_current_user_id() OR public.app_has_role('super_admin'));

-- Student Profiles & Student Workspace: ZERO cross-student access
CREATE POLICY student_profile_self_or_admin ON public.student_profiles
  FOR ALL USING (
    user_id = public.app_current_user_id()
    OR public.app_has_role('super_admin')
    OR EXISTS (
      SELECT 1 FROM public.guardian_links gl
      WHERE gl.student_id = student_profiles.id
        AND gl.parent_id = public.app_current_parent_id()
        AND gl.link_status = 'active'
    )
    OR EXISTS (
      SELECT 1 FROM public.class_members cm
      JOIN public.teacher_classes tc ON tc.id = cm.class_id
      WHERE cm.student_id = student_profiles.id
        AND cm.membership_status = 'active'
        AND tc.teacher_id = public.app_current_teacher_id()
    )
  );

CREATE POLICY student_subjects_isolated ON public.student_subjects
  FOR ALL USING (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'))
  WITH CHECK (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'));

CREATE POLICY schedules_isolated ON public.schedules
  FOR ALL USING (
    student_id = public.app_current_student_id()
    OR public.app_has_role('super_admin')
    OR EXISTS (
      SELECT 1 FROM public.guardian_links gl
      WHERE gl.student_id = schedules.student_id
        AND gl.parent_id = public.app_current_parent_id()
        AND gl.link_status = 'active'
        AND gl.can_view_schedule = true
    )
  )
  WITH CHECK (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'));

CREATE POLICY lessons_isolated ON public.lessons
  FOR ALL USING (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'))
  WITH CHECK (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'));

CREATE POLICY tasks_isolated ON public.tasks
  FOR ALL USING (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'))
  WITH CHECK (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'));

CREATE POLICY focus_isolated ON public.focus_sessions
  FOR ALL USING (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'))
  WITH CHECK (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'));

CREATE POLICY exams_isolated ON public.exams
  FOR ALL USING (
    student_id = public.app_current_student_id()
    OR public.app_has_role('super_admin')
    OR EXISTS (
      SELECT 1 FROM public.guardian_links gl
      WHERE gl.student_id = exams.student_id
        AND gl.parent_id = public.app_current_parent_id()
        AND gl.link_status = 'active'
        AND gl.can_view_schedule = true
    )
  )
  WITH CHECK (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'));

CREATE POLICY exam_results_isolated ON public.exam_results
  FOR ALL USING (
    student_id = public.app_current_student_id()
    OR public.app_has_role('super_admin')
    OR EXISTS (
      SELECT 1 FROM public.guardian_links gl
      WHERE gl.student_id = exam_results.student_id
        AND gl.parent_id = public.app_current_parent_id()
        AND gl.link_status = 'active'
        AND gl.can_view_grades = true
    )
  )
  WITH CHECK (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'));

CREATE POLICY topic_mastery_isolated ON public.topic_mastery
  FOR ALL USING (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'))
  WITH CHECK (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'));

CREATE POLICY ai_insights_isolated ON public.ai_insights_logs
  FOR ALL USING (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'))
  WITH CHECK (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'));

CREATE POLICY ai_chat_isolated ON public.ai_chat_messages
  FOR ALL USING (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'))
  WITH CHECK (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'));

-- Teachers & Classes: isolated to owner teacher or active enrolled student
CREATE POLICY teacher_profile_self_or_admin ON public.teacher_profiles
  FOR ALL USING (user_id = public.app_current_user_id() OR public.app_has_role('super_admin'));

CREATE POLICY teacher_classes_scoped ON public.teacher_classes
  FOR ALL USING (
    teacher_id = public.app_current_teacher_id()
    OR public.app_has_role('super_admin')
    OR EXISTS (
      SELECT 1 FROM public.class_members cm
      WHERE cm.class_id = teacher_classes.id
        AND cm.student_id = public.app_current_student_id()
        AND cm.membership_status IN ('invited', 'active')
    )
  )
  WITH CHECK (teacher_id = public.app_current_teacher_id() OR public.app_has_role('super_admin'));

CREATE POLICY class_members_scoped ON public.class_members
  FOR ALL USING (
    student_id = public.app_current_student_id()
    OR public.app_has_role('super_admin')
    OR EXISTS (
      SELECT 1 FROM public.teacher_classes tc
      WHERE tc.id = class_members.class_id
        AND tc.teacher_id = public.app_current_teacher_id()
    )
  );

CREATE POLICY teacher_assignments_scoped ON public.teacher_assignments
  FOR ALL USING (
    public.app_has_role('super_admin')
    OR EXISTS (SELECT 1 FROM public.teacher_classes tc WHERE tc.id = teacher_assignments.class_id AND tc.teacher_id = public.app_current_teacher_id())
    OR EXISTS (SELECT 1 FROM public.class_members cm WHERE cm.class_id = teacher_assignments.class_id AND cm.student_id = public.app_current_student_id() AND cm.membership_status = 'active')
  );

CREATE POLICY teacher_exams_scoped ON public.teacher_exams
  FOR ALL USING (
    public.app_has_role('super_admin')
    OR EXISTS (SELECT 1 FROM public.teacher_classes tc WHERE tc.id = teacher_exams.class_id AND tc.teacher_id = public.app_current_teacher_id())
    OR EXISTS (SELECT 1 FROM public.class_members cm WHERE cm.class_id = teacher_exams.class_id AND cm.student_id = public.app_current_student_id() AND cm.membership_status = 'active')
  );

CREATE POLICY teacher_announcements_scoped ON public.teacher_announcements
  FOR ALL USING (
    public.app_has_role('super_admin')
    OR teacher_id = public.app_current_teacher_id()
    OR EXISTS (SELECT 1 FROM public.class_members cm WHERE cm.class_id = teacher_announcements.class_id AND cm.student_id = public.app_current_student_id() AND cm.membership_status = 'active')
  );

CREATE POLICY teacher_grade_imports_scoped ON public.teacher_grade_imports
  FOR ALL USING (
    teacher_id = public.app_current_teacher_id()
    OR matched_student_id = public.app_current_student_id()
    OR public.app_has_role('super_admin')
  );

CREATE POLICY data_import_jobs_scoped ON public.data_import_jobs
  FOR ALL USING (user_id = public.app_current_user_id() OR public.app_has_role('super_admin'));

CREATE POLICY integrations_scoped ON public.integration_connections
  FOR ALL USING (owner_user_id = public.app_current_user_id() OR public.app_has_role('super_admin'));

-- Parent & Guardian Links
CREATE POLICY parent_profile_self_or_admin ON public.parent_profiles
  FOR ALL USING (user_id = public.app_current_user_id() OR public.app_has_role('super_admin'));

CREATE POLICY guardian_links_scoped ON public.guardian_links
  FOR ALL USING (
    parent_id = public.app_current_parent_id()
    OR student_id = public.app_current_student_id()
    OR public.app_has_role('super_admin')
  );

-- Subscriptions, Requests, Payments
CREATE POLICY sub_requests_student_or_admin ON public.subscription_requests
  FOR SELECT USING (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'));
CREATE POLICY sub_requests_student_insert ON public.subscription_requests
  FOR INSERT WITH CHECK (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'));
CREATE POLICY sub_requests_admin_update ON public.subscription_requests
  FOR UPDATE USING (public.app_has_role('super_admin'));

CREATE POLICY subscriptions_student_or_admin ON public.subscriptions
  FOR SELECT USING (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'));
CREATE POLICY subscriptions_admin_write ON public.subscriptions
  FOR ALL USING (public.app_has_role('super_admin')) WITH CHECK (public.app_has_role('super_admin'));

CREATE POLICY payments_student_or_admin ON public.payments
  FOR SELECT USING (student_id = public.app_current_student_id() OR public.app_has_role('super_admin'));
CREATE POLICY payments_admin_write ON public.payments
  FOR ALL USING (public.app_has_role('super_admin')) WITH CHECK (public.app_has_role('super_admin'));

-- Audit Logs: Super Admin read only + system insert
CREATE POLICY audit_logs_admin_read ON public.audit_logs
  FOR SELECT USING (public.app_has_role('super_admin'));
CREATE POLICY audit_logs_insert ON public.audit_logs
  FOR INSERT WITH CHECK (true);

CREATE POLICY support_requests_self_or_admin ON public.support_requests
  FOR ALL USING (user_id = public.app_current_user_id() OR public.app_has_role('super_admin'));
