-- =========================================================================
-- MIGRACIÓN: NOTIFICACIONES PUSH PARA PROMOCIONES (alyshop)
-- Almacena los tokens FCM de celulares Android y el historial de campañas.
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL DEFAULT 'android',
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  email TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_push_tokens_active ON public.push_tokens(is_active);
CREATE INDEX IF NOT EXISTS idx_push_tokens_user_id ON public.push_tokens(user_id);

ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins gestionan push_tokens" ON public.push_tokens;
CREATE POLICY "Admins gestionan push_tokens"
  ON public.push_tokens FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT ALL ON TABLE public.push_tokens TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.push_tokens TO authenticated;

CREATE TABLE IF NOT EXISTS public.push_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  target_url TEXT NOT NULL DEFAULT '/',
  image_url TEXT,
  sent_count INT NOT NULL DEFAULT 0,
  failed_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_push_campaigns_created_at ON public.push_campaigns(created_at DESC);

ALTER TABLE public.push_campaigns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins gestionan push_campaigns" ON public.push_campaigns;
CREATE POLICY "Admins gestionan push_campaigns"
  ON public.push_campaigns FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT ALL ON TABLE public.push_campaigns TO service_role;
GRANT ALL ON TABLE public.push_campaigns TO authenticated;
