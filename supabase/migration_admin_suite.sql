-- ============================================================================
-- Alyshop Admin Suite Enhancements (Reseñas con respuesta + Beta Testers CRM)
-- Ejecutar en Supabase -> SQL Editor
-- ============================================================================

-- 1. Respuesta oficial del administrador en reseñas de productos
ALTER TABLE IF EXISTS public.product_reviews
  ADD COLUMN IF NOT EXISTS admin_reply TEXT,
  ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ;

-- 2. Seguimiento de invitaciones para Beta Testers (Play Store)
ALTER TABLE IF EXISTS public.beta_testers
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pendiente',
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS invited_at TIMESTAMPTZ;
