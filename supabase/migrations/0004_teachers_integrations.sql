-- ==============================================================================
-- 0004_teachers_integrations.sql
-- Teacher Classes, Members, Assignments, Exams, Grade Imports & Integration Engine
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.teacher_classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.teacher_profiles(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  grade_id UUID REFERENCES public.grades(id) ON DELETE SET NULL,
  academic_year_id UUID REFERENCES public.academic_years(id) ON DELETE SET NULL,
  name VARCHAR(150) NOT NULL,
  invite_code VARCHAR(24) NOT NULL UNIQUE,
  schedule_summary VARCHAR(200),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_teacher_classes_updated_at
  BEFORE UPDATE ON public.teacher_classes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.class_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.teacher_classes(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  membership_status VARCHAR(24) NOT NULL DEFAULT 'invited'
    CHECK (membership_status IN ('invited', 'active', 'removed', 'declined')),
  consent_record_id UUID REFERENCES public.consent_records(id) ON DELETE SET NULL,
  joined_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT class_members_unique UNIQUE (class_id, student_id)
);

CREATE TRIGGER trg_class_members_updated_at
  BEFORE UPDATE ON public.class_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.teacher_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.teacher_classes(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  topic_ids UUID[] NOT NULL DEFAULT '{}'::uuid[],
  due_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.teacher_exams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.teacher_classes(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  exam_date TIMESTAMPTZ NOT NULL,
  max_score NUMERIC(6,2) NOT NULL DEFAULT 100.00,
  topic_ids UUID[] NOT NULL DEFAULT '{}'::uuid[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.teacher_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.teacher_classes(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES public.teacher_profiles(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.data_import_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  source_type VARCHAR(32) NOT NULL
    CHECK (source_type IN ('manual', 'csv', 'excel', 'pdf', 'teacher_portal', 'api', 'webhook')),
  file_storage_key TEXT,
  status VARCHAR(32) NOT NULL DEFAULT 'uploaded'
    CHECK (status IN ('uploaded', 'validating', 'awaiting_review', 'committed', 'failed', 'cancelled')),
  total_rows INTEGER NOT NULL DEFAULT 0,
  valid_rows INTEGER NOT NULL DEFAULT 0,
  error_rows INTEGER NOT NULL DEFAULT 0,
  validation_errors_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  preview_payload_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  reviewed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.teacher_grade_imports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.teacher_profiles(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.teacher_classes(id) ON DELETE CASCADE,
  teacher_exam_id UUID REFERENCES public.teacher_exams(id) ON DELETE SET NULL,
  import_job_id UUID REFERENCES public.data_import_jobs(id) ON DELETE SET NULL,
  raw_student_identifier VARCHAR(150) NOT NULL,
  matched_student_id UUID REFERENCES public.student_profiles(id) ON DELETE SET NULL,
  score NUMERIC(6,2),
  max_score NUMERIC(6,2),
  status VARCHAR(32) NOT NULL DEFAULT 'staged_unclaimed'
    CHECK (status IN ('staged_unclaimed', 'matched_pending_review', 'committed', 'error')),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.integration_providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(60) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  auth_type VARCHAR(32) NOT NULL
    CHECK (auth_type IN ('api_key', 'oauth2', 'webhook', 'file_only')),
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  config_schema_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.integration_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES public.integration_providers(id) ON DELETE CASCADE,
  scope_type VARCHAR(24) NOT NULL CHECK (scope_type IN ('student', 'teacher')),
  status VARCHAR(24) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'paused', 'revoked', 'error')),
  encrypted_credentials TEXT,
  last_sync_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.integration_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id UUID NOT NULL REFERENCES public.integration_connections(id) ON DELETE CASCADE,
  event_type VARCHAR(80) NOT NULL,
  external_event_id VARCHAR(150) NOT NULL,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  processing_status VARCHAR(24) NOT NULL DEFAULT 'received'
    CHECK (processing_status IN ('received', 'processed', 'ignored', 'failed')),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT integration_events_dedupe UNIQUE (connection_id, external_event_id)
);
