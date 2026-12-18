-- ============================================================================
-- Alyshop: Generador de Cupones Únicos (Envío Gratis / % / Monedero Virtual)
-- + Billetera Virtual de Clientes + Auditoría de Redención por Gmail
-- Ejecutar en Supabase -> SQL Editor
-- ============================================================================

-- 1. Ampliar tabla coupons para soportar free_shipping, wallet_credit y uso único auditado
ALTER TABLE IF EXISTS public.coupons
  ADD COLUMN IF NOT EXISTS is_single_use BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS intended_email TEXT,
  ADD COLUMN IF NOT EXISTS redeemed_by_email TEXT,
  ADD COLUMN IF NOT EXISTS redeemed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS redeemed_order_code TEXT;

DO $$
DECLARE
  c RECORD;
BEGIN
  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.coupons'::regclass
      AND contype = 'c'
  LOOP
    EXECUTE format('ALTER TABLE public.coupons DROP CONSTRAINT IF EXISTS %I;', c.conname);
  END LOOP;
END $$;

ALTER TABLE public.coupons
  ADD CONSTRAINT coupons_discount_type_check
    CHECK (discount_type IN ('percent', 'fixed', 'free_shipping', 'wallet_credit')),
  ADD CONSTRAINT coupons_discount_value_check
    CHECK (discount_value >= 0);

-- Cerrar lectura anónima de coupons: la validación y redención se hacen vía server (service_role)
DROP POLICY IF EXISTS "Lectura publica cupones activos" ON public.coupons;
CREATE POLICY "Admins leen cupones"
  ON public.coupons FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

-- 2. Columnas en orders para billetera virtual y cupón de envío gratis
ALTER TABLE IF EXISTS public.orders
  ADD COLUMN IF NOT EXISTS wallet_amount_used NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS free_shipping_coupon BOOLEAN NOT NULL DEFAULT false;

-- 3. Billetera / Monedero Virtual por usuario Google
CREATE TABLE IF NOT EXISTS public.user_wallets (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  balance NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (balance >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('credit_coupon', 'debit_order', 'refund')),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  coupon_code TEXT,
  order_code TEXT,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wallet_transactions_user_id
  ON public.wallet_transactions(user_id, created_at DESC);

ALTER TABLE public.user_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Usuario ve su propia billetera" ON public.user_wallets;
CREATE POLICY "Usuario ve su propia billetera"
  ON public.user_wallets FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Usuario ve sus movimientos" ON public.wallet_transactions;
CREATE POLICY "Usuario ve sus movimientos"
  ON public.wallet_transactions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

GRANT SELECT ON TABLE public.user_wallets TO authenticated;
GRANT SELECT ON TABLE public.wallet_transactions TO authenticated;
GRANT ALL ON TABLE public.user_wallets TO service_role;
GRANT ALL ON TABLE public.wallet_transactions TO service_role;
