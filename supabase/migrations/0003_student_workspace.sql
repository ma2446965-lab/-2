-- ==============================================================================
-- 0003_student_workspace.sql
-- Schedules, Lessons, Tasks/Backlog, Focus Sessions, Exams, Results, Mastery
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  plan_date DATE NOT NULL,
  available_minutes INTEGER NOT NULL DEFAULT 240,
  generated_by VARCHAR(32) NOT NULL DEFAULT 'deterministic_engine'
    CHECK (generated_by IN ('deterministic_engine', 'manual', 'ai_assisted')),
  blocks_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  completion_rate NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  last_rebalanced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT schedules_student_date_unique UNIQUE (student_id, plan_date)
);

CREATE TRIGGER trg_schedules_updated_at
  BEFORE UPDATE ON public.schedules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  student_subject_id UUID NOT NULL REFERENCES public.student_subjects(id) ON DELETE CASCADE,
  teacher_class_id UUID,
  title VARCHAR(200) NOT NULL,
  instructor_name VARCHAR(150),
  location_or_url TEXT,
  starts_at TIMESTAMPTZ NOT NULL,
  duration_mins INTEGER NOT NULL DEFAULT 90,
  recurrence_rule VARCHAR(120),
  reminder_mins_before INTEGER NOT NULL DEFAULT 30,
  attendance_status VARCHAR(24) NOT NULL DEFAULT 'upcoming'
    CHECK (attendance_status IN ('upcoming', 'attended', 'missed', 'rescheduled')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_lessons_updated_at
  BEFORE UPDATE ON public.lessons
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  student_subject_id UUID REFERENCES public.student_subjects(id) ON DELETE SET NULL,
  lesson_id UUID REFERENCES public.lessons(id) ON DELETE SET NULL,
  teacher_assignment_id UUID,
  parent_task_id UUID REFERENCES public.tasks(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  priority VARCHAR(16) NOT NULL DEFAULT 'medium'
    CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  estimated_mins INTEGER NOT NULL DEFAULT 45,
  due_at TIMESTAMPTZ,
  scheduled_for_date DATE,
  status VARCHAR(24) NOT NULL DEFAULT 'todo'
    CHECK (status IN ('todo', 'in_progress', 'completed', 'overdue', 'deferred')),
  is_backlog BOOLEAN NOT NULL DEFAULT false,
  reschedule_count INTEGER NOT NULL DEFAULT 0,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.focus_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  task_id UUID REFERENCES public.tasks(id) ON DELETE SET NULL,
  student_subject_id UUID REFERENCES public.student_subjects(id) ON DELETE SET NULL,
  planned_mins INTEGER NOT NULL DEFAULT 25,
  actual_mins INTEGER NOT NULL DEFAULT 0,
  break_mins INTEGER NOT NULL DEFAULT 5,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  status VARCHAR(24) NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress', 'completed', 'interrupted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.exams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  student_subject_id UUID NOT NULL REFERENCES public.student_subjects(id) ON DELETE CASCADE,
  teacher_exam_id UUID,
  title VARCHAR(200) NOT NULL,
  exam_date TIMESTAMPTZ NOT NULL,
  covered_topic_ids UUID[] NOT NULL DEFAULT '{}'::uuid[],
  revision_plan_status VARCHAR(24) NOT NULL DEFAULT 'not_started'
    CHECK (revision_plan_status IN ('not_started', 'in_progress', 'ready')),
  max_score NUMERIC(6,2) NOT NULL DEFAULT 100.00,
  status VARCHAR(24) NOT NULL DEFAULT 'upcoming'
    CHECK (status IN ('upcoming', 'completed', 'missed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_exams_updated_at
  BEFORE UPDATE ON public.exams
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.exam_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  score_obtained NUMERIC(6,2) NOT NULL,
  max_score NUMERIC(6,2) NOT NULL,
  percentage NUMERIC(5,2) NOT NULL,
  source VARCHAR(32) NOT NULL DEFAULT 'manual_student'
    CHECK (source IN ('manual_student', 'teacher_upload', 'csv_import', 'excel_import', 'pdf_extract', 'api_sync')),
  is_estimated BOOLEAN NOT NULL DEFAULT false,
  weak_topic_ids UUID[] NOT NULL DEFAULT '{}'::uuid[],
  notes TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.topic_mastery (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  topic_id UUID NOT NULL REFERENCES public.topics(id) ON DELETE CASCADE,
  actual_score_avg NUMERIC(5,2),
  error_frequency INTEGER NOT NULL DEFAULT 0,
  mastery_level VARCHAR(24) NOT NULL DEFAULT 'insufficient_data'
    CHECK (mastery_level IN ('weak', 'developing', 'strong', 'insufficient_data')),
  ai_confidence_note TEXT,
  last_assessed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT topic_mastery_unique UNIQUE (student_id, topic_id)
);
