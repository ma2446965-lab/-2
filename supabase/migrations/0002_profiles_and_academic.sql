-- ==============================================================================
-- 0002_profiles_and_academic.sql
-- Academic Taxonomy (Metadata Only) & Role Profiles + Guardian Links
-- ==============================================================================

-- Academic Systems (ثانوي عام عربي، لغات، أزهري، STEM، دولي)
CREATE TABLE IF NOT EXISTS public.academic_systems (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(40) NOT NULL UNIQUE,
  name_ar VARCHAR(120) NOT NULL,
  name_en VARCHAR(120) NOT NULL,
  description_ar TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_academic_systems_updated_at
  BEFORE UPDATE ON public.academic_systems
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Academic Years (2026-2027, ...)
CREATE TABLE IF NOT EXISTS public.academic_years (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(32) NOT NULL UNIQUE,
  label_ar VARCHAR(100) NOT NULL,
  label_en VARCHAR(100) NOT NULL,
  starts_at DATE NOT NULL,
  ends_at DATE NOT NULL,
  is_current BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_academic_years_updated_at
  BEFORE UPDATE ON public.academic_years
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Academic Tracks / Streams (عام، علمي علوم، علمي رياضة، أدبي)
CREATE TABLE IF NOT EXISTS public.academic_tracks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(40) NOT NULL UNIQUE,
  name_ar VARCHAR(100) NOT NULL,
  name_en VARCHAR(100) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Grades (1st, 2nd, 3rd Secondary)
CREATE TABLE IF NOT EXISTS public.grades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_system_id UUID REFERENCES public.academic_systems(id) ON DELETE CASCADE,
  code VARCHAR(40) NOT NULL,
  name_ar VARCHAR(120) NOT NULL,
  name_en VARCHAR(120) NOT NULL,
  requires_track BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT grades_system_code_unique UNIQUE (academic_system_id, code)
);

CREATE TRIGGER trg_grades_updated_at
  BEFORE UPDATE ON public.grades
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Subjects (Metadata & Blueprint Mapping — No curriculum content sold)
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_system_id UUID REFERENCES public.academic_systems(id) ON DELETE SET NULL,
  grade_id UUID REFERENCES public.grades(id) ON DELETE SET NULL,
  track_id UUID REFERENCES public.academic_tracks(id) ON DELETE SET NULL,
  code VARCHAR(60) NOT NULL,
  name_ar VARCHAR(140) NOT NULL,
  name_en VARCHAR(140) NOT NULL,
  color_hex VARCHAR(16) NOT NULL DEFAULT '#0D9488',
  is_core BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_subjects_updated_at
  BEFORE UPDATE ON public.subjects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Topics (Canonical Syllabus Index / Units per Subject)
CREATE TABLE IF NOT EXISTS public.topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  parent_topic_id UUID REFERENCES public.topics(id) ON DELETE CASCADE,
  title_ar VARCHAR(200) NOT NULL,
  title_en VARCHAR(200),
  unit_order INTEGER NOT NULL DEFAULT 0,
  is_canonical BOOLEAN NOT NULL DEFAULT true,
  created_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_topics_updated_at
  BEFORE UPDATE ON public.topics
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Student Profiles
CREATE TABLE IF NOT EXISTS public.student_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  student_code VARCHAR(24) NOT NULL UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  date_of_birth DATE,
  is_minor BOOLEAN NOT NULL DEFAULT true,
  guardian_contact_phone VARCHAR(20),
  guardian_consent_status VARCHAR(32) NOT NULL DEFAULT 'pending'
    CHECK (guardian_consent_status IN ('not_required', 'pending', 'verified', 'withdrawn')),
  academic_system_id UUID REFERENCES public.academic_systems(id) ON DELETE SET NULL,
  academic_year_id UUID REFERENCES public.academic_years(id) ON DELETE SET NULL,
  grade_id UUID REFERENCES public.grades(id) ON DELETE SET NULL,
  track_id UUID REFERENCES public.academic_tracks(id) ON DELETE SET NULL,
  trial_status VARCHAR(32) NOT NULL DEFAULT 'active'
    CHECK (trial_status IN ('not_started', 'active', 'expired', 'converted', 'ineligible')),
  trial_starts_at TIMESTAMPTZ,
  trial_ends_at TIMESTAMPTZ,
  daily_study_capacity_mins INTEGER NOT NULL DEFAULT 240,
  preferred_study_window VARCHAR(32) NOT NULL DEFAULT 'evening',
  onboarding_completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_student_profiles_updated_at
  BEFORE UPDATE ON public.student_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Teacher Profiles
CREATE TABLE IF NOT EXISTS public.teacher_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  teacher_code VARCHAR(24) NOT NULL UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  specialization VARCHAR(120) NOT NULL,
  bio TEXT,
  approval_status VARCHAR(32) NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending', 'approved', 'suspended', 'rejected')),
  approved_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  partnership_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_teacher_profiles_updated_at
  BEFORE UPDATE ON public.teacher_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Parent Profiles (Optional Guardian Portal)
CREATE TABLE IF NOT EXISTS public.parent_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  full_name VARCHAR(150) NOT NULL,
  relation_type VARCHAR(32) NOT NULL DEFAULT 'legal_guardian'
    CHECK (relation_type IN ('father', 'mother', 'legal_guardian')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_parent_profiles_updated_at
  BEFORE UPDATE ON public.parent_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Consent Records (Egyptian Law 151/2020 + Decree 816/2025)
CREATE TABLE IF NOT EXISTS public.consent_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  guardian_contact VARCHAR(150),
  consent_type VARCHAR(50) NOT NULL
    CHECK (consent_type IN (
      'platform_terms',
      'minor_data_processing',
      'parent_portal_link',
      'teacher_data_sharing',
      'ai_analysis',
      'marketing_comms'
    )),
  status VARCHAR(24) NOT NULL DEFAULT 'granted'
    CHECK (status IN ('pending', 'granted', 'withdrawn', 'expired')),
  policy_version VARCHAR(32) NOT NULL DEFAULT '2026.1',
  granted_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  withdrawn_at TIMESTAMPTZ,
  ip_address VARCHAR(64),
  evidence_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_consent_records_updated_at
  BEFORE UPDATE ON public.consent_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Guardian Links
CREATE TABLE IF NOT EXISTS public.guardian_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID NOT NULL REFERENCES public.parent_profiles(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  link_status VARCHAR(24) NOT NULL DEFAULT 'pending'
    CHECK (link_status IN ('pending', 'active', 'revoked')),
  can_view_grades BOOLEAN NOT NULL DEFAULT true,
  can_view_schedule BOOLEAN NOT NULL DEFAULT true,
  can_view_adherence BOOLEAN NOT NULL DEFAULT true,
  consent_record_id UUID REFERENCES public.consent_records(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT guardian_links_unique UNIQUE (parent_id, student_id)
);

-- Student Subjects (Selected/Enrolled Subjects per Student)
CREATE TABLE IF NOT EXISTS public.student_subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  target_score NUMERIC(5,2) DEFAULT 100.00,
  priority_weight INTEGER NOT NULL DEFAULT 3 CHECK (priority_weight BETWEEN 1 AND 5),
  teacher_display_name VARCHAR(150),
  study_platform_name VARCHAR(150),
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT student_subjects_unique UNIQUE (student_id, subject_id)
);

CREATE TRIGGER trg_student_subjects_updated_at
  BEFORE UPDATE ON public.student_subjects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Profile ID Helpers (SECURITY DEFINER)
CREATE OR REPLACE FUNCTION public.app_current_student_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.student_profiles WHERE user_id = public.app_current_user_id() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.app_current_teacher_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.teacher_profiles WHERE user_id = public.app_current_user_id() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.app_current_parent_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.parent_profiles WHERE user_id = public.app_current_user_id() LIMIT 1;
$$;
