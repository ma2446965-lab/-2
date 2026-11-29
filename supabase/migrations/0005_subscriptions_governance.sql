-- ==============================================================================
-- 0005_subscriptions_governance.sql
-- Subscriptions, WhatsApp Requests, Payments, AI Logs, Notifications, Audit & Config
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(40) NOT NULL UNIQUE,
  name_ar VARCHAR(120) NOT NULL,
  name_en VARCHAR(120) NOT NULL,
  billing_cycle VARCHAR(32) NOT NULL
    CHECK (billing_cycle IN ('monthly', 'term', 'academic_year', 'custom')),
  duration_days INTEGER NOT NULL CHECK (duration_days > 0),
  price_egp NUMERIC(10,2) NOT NULL CHECK (price_egp >= 0),
  description_ar TEXT,
  features_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  quotas_json JSONB NOT NULL DEFAULT '{"ai_daily_limit": 30, "pdf_monthly_limit": 10}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_subscription_plans_updated_at
  BEFORE UPDATE ON public.subscription_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.subscription_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_code VARCHAR(24) NOT NULL UNIQUE,
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES public.subscription_plans(id) ON DELETE RESTRICT,
  requested_duration_label VARCHAR(80) NOT NULL,
  full_name_snapshot VARCHAR(150) NOT NULL,
  student_code_snapshot VARCHAR(24) NOT NULL,
  phone_snapshot VARCHAR(20) NOT NULL,
  email_snapshot VARCHAR(255) NOT NULL,
  grade_snapshot VARCHAR(120) NOT NULL,
  system_snapshot VARCHAR(120) NOT NULL,
  preferred_contact_method VARCHAR(32) NOT NULL DEFAULT 'whatsapp',
  student_notes TEXT,
  status VARCHAR(32) NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review', 'approved', 'rejected', 'cancelled', 'expired')),
  whatsapp_opened_at TIMESTAMPTZ,
  reviewed_by_admin_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_subscription_requests_updated_at
  BEFORE UPDATE ON public.subscription_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES public.subscription_plans(id) ON DELETE RESTRICT,
  source_request_id UUID UNIQUE REFERENCES public.subscription_requests(id) ON DELETE SET NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'expired', 'cancelled', 'paused')),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  activated_by_admin_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  activated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  cancelled_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_subscriptions_updated_at
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  request_id UUID REFERENCES public.subscription_requests(id) ON DELETE SET NULL,
  amount_egp NUMERIC(10,2) NOT NULL CHECK (amount_egp >= 0),
  currency VARCHAR(8) NOT NULL DEFAULT 'EGP',
  payment_method VARCHAR(48) NOT NULL DEFAULT 'whatsapp_manual'
    CHECK (payment_method IN (
      'whatsapp_manual',
      'vodafone_cash',
      'instapay',
      'fawry_manual',
      'cash',
      'bank_transfer',
      'gateway_future'
    )),
  external_reference VARCHAR(120),
  status VARCHAR(24) NOT NULL DEFAULT 'verified_paid'
    CHECK (status IN ('pending', 'verified_paid', 'failed', 'refunded')),
  recorded_by_admin_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  notes TEXT,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_insights_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  insight_type VARCHAR(48) NOT NULL
    CHECK (insight_type IN ('daily_priority', 'backlog_recovery', 'weak_topics', 'performance_delta', 'summary')),
  data_completeness_score NUMERIC(4,2) NOT NULL DEFAULT 0.00,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  explanation_ar TEXT NOT NULL,
  user_feedback VARCHAR(24) NOT NULL DEFAULT 'pending'
    CHECK (user_feedback IN ('pending', 'accepted', 'modified', 'rejected')),
  provider_name VARCHAR(48) NOT NULL DEFAULT 'deterministic',
  tokens_used INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  role VARCHAR(16) NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  referenced_insight_id UUID REFERENCES public.ai_insights_logs(id) ON DELETE SET NULL,
  tokens_used INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type VARCHAR(48) NOT NULL
    CHECK (type IN (
      'lesson_reminder',
      'homework',
      'due_soon',
      'exam',
      'overdue',
      'trial_started',
      'trial_ending',
      'sub_request_received',
      'sub_activated',
      'sub_expiring',
      'teacher_announcement',
      'security_alert'
    )),
  channel VARCHAR(24) NOT NULL DEFAULT 'in_app'
    CHECK (channel IN ('in_app', 'web_push', 'email')),
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  action_url VARCHAR(255),
  dedupe_key VARCHAR(150),
  read_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  enable_web_push BOOLEAN NOT NULL DEFAULT true,
  enable_email BOOLEAN NOT NULL DEFAULT true,
  quiet_hours_start TIME,
  quiet_hours_end TIME,
  muted_types TEXT[] NOT NULL DEFAULT '{}'::text[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Immutable Audit Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  actor_role VARCHAR(40),
  action VARCHAR(120) NOT NULL,
  target_entity VARCHAR(80) NOT NULL,
  target_id VARCHAR(120),
  before_state JSONB,
  after_state JSONB,
  ip_address VARCHAR(64),
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs table is immutable and cannot be updated or deleted';
END;
$$;

CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  theme_mode VARCHAR(16) NOT NULL DEFAULT 'system'
    CHECK (theme_mode IN ('light', 'dark', 'system')),
  locale VARCHAR(16) NOT NULL DEFAULT 'ar-EG'
    CHECK (locale IN ('ar-EG', 'en')),
  timezone VARCHAR(64) NOT NULL DEFAULT 'Africa/Cairo',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_user_settings_updated_at
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.support_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  requester_name VARCHAR(150) NOT NULL,
  contact_info VARCHAR(150) NOT NULL,
  category VARCHAR(48) NOT NULL DEFAULT 'general',
  subject VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  assigned_admin_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.platform_settings (
  key VARCHAR(80) PRIMARY KEY,
  value_json JSONB NOT NULL,
  description_ar TEXT,
  updated_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
