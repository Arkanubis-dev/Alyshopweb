-- ============================================================================
-- Alyshop Security Hardening Migration (RLS Lockdown + Private Beta Testers)
-- Ejecutar en Supabase -> SQL Editor
-- ============================================================================

-- 1. Bloquear lectura pública (anon/authenticated) en ORDERS y ORDER_ITEMS
--    Las facturas (/pedido/[codigo]?token=...) ahora se leen vía service_role
--    en el servidor verificando el public_token.
ALTER TABLE IF EXISTS public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.order_items ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname, tablename
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('orders', 'order_items')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', pol.policyname, pol.tablename);
  END LOOP;
END $$;

-- Solo administradores con perfil role='admin' (o service_role) pueden leer/gestionar pedidos vía RLS
CREATE POLICY "orders_admin_only_select" ON public.orders
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

CREATE POLICY "order_items_admin_only_select" ON public.order_items
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

-- 2. Restringir SETTINGS para que anon solo lea configuraciones públicas de la tienda
--    (oculta cualquier clave privada como beta_testers_registry)
ALTER TABLE IF EXISTS public.settings ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'settings'
      AND cmd IN ('SELECT', 'ALL')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.settings;', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "settings_public_allowlist_select" ON public.settings
  FOR SELECT
  USING (
    key IN (
      'store_info',
      'theme',
      'whatsapp',
      'shipping',
      'social',
      'flash_deals_config',
      'subcategories_config',
      'category_icons_config',
      'products_display_order'
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

-- 3. Tabla privada dedicada para Beta Testers (0 acceso anónimo)
CREATE TABLE IF NOT EXISTS public.beta_testers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  device_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.beta_testers ENABLE ROW LEVEL SECURITY;

-- Sin políticas para anon ni usuarios autenticados normales; solo admins o service_role
DROP POLICY IF EXISTS "beta_testers_admin_only" ON public.beta_testers;
CREATE POLICY "beta_testers_admin_only" ON public.beta_testers
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

-- Migrar cualquier registro previo de settings.beta_testers_registry hacia beta_testers y limpiar settings
DO $$
DECLARE
  reg JSONB;
  item JSONB;
BEGIN
  SELECT value INTO reg FROM public.settings WHERE key = 'beta_testers_registry';
  IF reg IS NOT NULL AND jsonb_typeof(reg->'testers') = 'array' THEN
    FOR item IN SELECT * FROM jsonb_array_elements(reg->'testers')
    LOOP
      INSERT INTO public.beta_testers (name, email, phone, device_note, created_at)
      VALUES (
        COALESCE(item->>'name', 'Beta Tester'),
        LOWER(item->>'email'),
        item->>'phone',
        item->>'deviceNote',
        COALESCE((item->>'registeredAt')::timestamptz, now())
      )
      ON CONFLICT (email) DO NOTHING;
    END LOOP;
  END IF;
  DELETE FROM public.settings WHERE key = 'beta_testers_registry';
END $$;
