-- =========================================================================
-- MIGRACIÓN: PERFILES DE CLIENTES AUTENTICADOS CON GOOGLE (alyshop)
-- Permite guardar nombre, cédula, correo de Google, celular y dirección
-- asociada de forma segura a cada usuario de Supabase Auth (auth.users).
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.customer_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  id_number TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT 'Bogotá',
  neighborhood TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  indications TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_profiles_email ON public.customer_profiles(email);
CREATE INDEX IF NOT EXISTS idx_customer_profiles_id_number ON public.customer_profiles(id_number);

DROP TRIGGER IF EXISTS update_customer_profiles_updated_at ON public.customer_profiles;
CREATE TRIGGER update_customer_profiles_updated_at
  BEFORE UPDATE ON public.customer_profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Clientes pueden ver su propio perfil" ON public.customer_profiles;
CREATE POLICY "Clientes pueden ver su propio perfil"
  ON public.customer_profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Clientes pueden crear su propio perfil" ON public.customer_profiles;
CREATE POLICY "Clientes pueden crear su propio perfil"
  ON public.customer_profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Clientes pueden actualizar su propio perfil" ON public.customer_profiles;
CREATE POLICY "Clientes pueden actualizar su propio perfil"
  ON public.customer_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins pueden ver todos los perfiles de clientes" ON public.customer_profiles;
CREATE POLICY "Admins pueden ver todos los perfiles de clientes"
  ON public.customer_profiles FOR SELECT
  TO authenticated
  USING (public.is_admin());

GRANT SELECT, INSERT, UPDATE ON TABLE public.customer_profiles TO authenticated;
GRANT ALL ON TABLE public.customer_profiles TO service_role;
