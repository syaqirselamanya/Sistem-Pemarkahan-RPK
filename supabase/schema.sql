-- =============================================================================
-- SISTEM e-RPK (JPK/RPK2023/T123) — SKRIP PANGKALAN DATA & RLS SUPABASE
-- Jalankan skrip ini dalam Supabase SQL Editor (Project -> SQL Editor -> New Query)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. JADUAL PROFILES (Owner, Admin, Trainer)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'trainer')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. JADUAL BATCHES (Kekalkan semua struktur ProgramConfig, CU, weights & tetapan asal)
CREATE TABLE IF NOT EXISTS public.batches (
  id TEXT PRIMARY KEY,
  nama_batch TEXT NOT NULL,
  program_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_local_id TEXT UNIQUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. JADUAL BATCH_TRAINERS (Hubungan Many-to-Many: 1 Batch boleh mempunyai >= 1 Trainer)
CREATE TABLE IF NOT EXISTS public.batch_trainers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id TEXT NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  trainer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (batch_id, trainer_id)
);

-- 4. JADUAL STUDENTS (Kekalkan semua struktur markah CU, Core Abilities & Latihan Industri)
CREATE TABLE IF NOT EXISTS public.students (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  no_kp TEXT NOT NULL DEFAULT '',
  cu_marks JSONB NOT NULL DEFAULT '{}'::jsonb,
  core_abilities JSONB NOT NULL DEFAULT '{}'::jsonb,
  latihan_industri JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_local_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_batch_trainers_batch_id ON public.batch_trainers(batch_id);
CREATE INDEX IF NOT EXISTS idx_batch_trainers_trainer_id ON public.batch_trainers(trainer_id);
CREATE INDEX IF NOT EXISTS idx_students_batch_id ON public.students(batch_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_students_batch_source_local
  ON public.students(batch_id, source_local_id)
  WHERE source_local_id IS NOT NULL;

-- 5. TRIGGER KEMAS KINI updated_at AUTOMATIK
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_batches_updated_at ON public.batches;
CREATE TRIGGER trg_batches_updated_at
  BEFORE UPDATE ON public.batches
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_students_updated_at ON public.students;
CREATE TRIGGER trg_students_updated_at
  BEFORE UPDATE ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 6. FUNGSI PEMBANTU KESELAMATAN (SECURITY DEFINER — ELAK GELUNG RLS)
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.profiles
  WHERE id = auth.uid()
    AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.get_my_role() = 'owner', false);
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.get_my_role() IN ('owner', 'admin'), false);
$$;

CREATE OR REPLACE FUNCTION public.is_assigned_trainer(target_batch_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    public.get_my_role() = 'trainer'
    AND EXISTS (
      SELECT 1
      FROM public.batch_trainers bt
      WHERE bt.batch_id = target_batch_id
        AND bt.trainer_id = auth.uid()
    ),
    false
  );
$$;

-- 7. TRIGGER PERLINDUNGAN ESKALASI PERANAN (ANTI-MANIPULASI ROLE)
CREATE OR REPLACE FUNCTION public.protect_profile_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role TEXT;
  active_owner_count INTEGER;
BEGIN
  -- Benarkan operasi pentadbiran rasmi daripada service_role / SQL Editor
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  caller_role := public.get_my_role();

  IF caller_role IS NULL THEN
    RAISE EXCEPTION 'Akaun tidak aktif atau tidak dibenarkan.';
  END IF;

  IF caller_role = 'trainer' THEN
    IF NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Trainer tidak dibenarkan mengubah peranan atau status akaun.';
    END IF;
  ELSIF caller_role = 'admin' THEN
    IF OLD.role IN ('owner', 'admin') THEN
      RAISE EXCEPTION 'Admin tidak dibenarkan mengubah akaun Owner atau Admin lain.';
    END IF;
    IF NEW.role <> 'trainer' THEN
      RAISE EXCEPTION 'Admin hanya dibenarkan mengurus akaun Trainer.';
    END IF;
  ELSIF caller_role = 'owner' THEN
    IF OLD.role = 'owner' AND (NEW.role <> 'owner' OR NEW.is_active = false) THEN
      SELECT COUNT(*) INTO active_owner_count
      FROM public.profiles
      WHERE role = 'owner' AND is_active = true AND id <> OLD.id;
      IF active_owner_count < 1 THEN
        RAISE EXCEPTION 'Sistem mesti mengekalkan sekurang-kurangnya seorang Owner aktif.';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_role_escalation ON public.profiles;
CREATE TRIGGER trg_protect_profile_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_role_escalation();

-- 8. AKTIFKAN ROW LEVEL SECURITY (RLS) & KEBENARAN SKEMA
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.profiles,
  public.batches,
  public.batch_trainers,
  public.students
  TO authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION
  public.get_my_role(),
  public.is_owner(),
  public.is_admin_or_owner(),
  public.is_assigned_trainer(TEXT)
  TO authenticated, service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batch_trainers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- DASAR RLS: PROFILES
-- =============================================================================
DROP POLICY IF EXISTS "profiles_select_policy" ON public.profiles;
CREATE POLICY "profiles_select_policy"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR public.is_owner()
    OR (public.get_my_role() = 'admin' AND role = 'trainer')
  );

DROP POLICY IF EXISTS "profiles_insert_owner_policy" ON public.profiles;
CREATE POLICY "profiles_insert_owner_policy"
  ON public.profiles FOR INSERT
  WITH CHECK (
    public.is_owner()
    OR (public.get_my_role() = 'admin' AND role = 'trainer')
  );

DROP POLICY IF EXISTS "profiles_update_policy" ON public.profiles;
CREATE POLICY "profiles_update_policy"
  ON public.profiles FOR UPDATE
  USING (
    public.is_owner()
    OR (public.get_my_role() = 'admin' AND role = 'trainer')
  )
  WITH CHECK (
    public.is_owner()
    OR (public.get_my_role() = 'admin' AND role = 'trainer')
  );

DROP POLICY IF EXISTS "profiles_delete_owner_policy" ON public.profiles;
CREATE POLICY "profiles_delete_owner_policy"
  ON public.profiles FOR DELETE
  USING (public.is_owner() AND role <> 'owner');

-- =============================================================================
-- DASAR RLS: BATCHES
-- =============================================================================
DROP POLICY IF EXISTS "batches_select_policy" ON public.batches;
CREATE POLICY "batches_select_policy"
  ON public.batches FOR SELECT
  USING (
    public.is_admin_or_owner()
    OR public.is_assigned_trainer(id)
  );

DROP POLICY IF EXISTS "batches_insert_policy" ON public.batches;
CREATE POLICY "batches_insert_policy"
  ON public.batches FOR INSERT
  WITH CHECK (public.is_admin_or_owner());

DROP POLICY IF EXISTS "batches_update_policy" ON public.batches;
CREATE POLICY "batches_update_policy"
  ON public.batches FOR UPDATE
  USING (
    public.is_admin_or_owner()
    OR public.is_assigned_trainer(id)
  )
  WITH CHECK (
    public.is_admin_or_owner()
    OR public.is_assigned_trainer(id)
  );

DROP POLICY IF EXISTS "batches_delete_policy" ON public.batches;
CREATE POLICY "batches_delete_policy"
  ON public.batches FOR DELETE
  USING (public.is_admin_or_owner());

-- =============================================================================
-- DASAR RLS: BATCH_TRAINERS
-- =============================================================================
DROP POLICY IF EXISTS "batch_trainers_select_policy" ON public.batch_trainers;
CREATE POLICY "batch_trainers_select_policy"
  ON public.batch_trainers FOR SELECT
  USING (
    public.is_admin_or_owner()
    OR (public.get_my_role() = 'trainer' AND trainer_id = auth.uid())
  );

DROP POLICY IF EXISTS "batch_trainers_insert_policy" ON public.batch_trainers;
CREATE POLICY "batch_trainers_insert_policy"
  ON public.batch_trainers FOR INSERT
  WITH CHECK (public.is_admin_or_owner());

DROP POLICY IF EXISTS "batch_trainers_update_policy" ON public.batch_trainers;
CREATE POLICY "batch_trainers_update_policy"
  ON public.batch_trainers FOR UPDATE
  USING (public.is_admin_or_owner())
  WITH CHECK (public.is_admin_or_owner());

DROP POLICY IF EXISTS "batch_trainers_delete_policy" ON public.batch_trainers;
CREATE POLICY "batch_trainers_delete_policy"
  ON public.batch_trainers FOR DELETE
  USING (public.is_admin_or_owner());

-- =============================================================================
-- DASAR RLS: STUDENTS
-- =============================================================================
DROP POLICY IF EXISTS "students_select_policy" ON public.students;
CREATE POLICY "students_select_policy"
  ON public.students FOR SELECT
  USING (
    public.is_admin_or_owner()
    OR public.is_assigned_trainer(batch_id)
  );

DROP POLICY IF EXISTS "students_insert_policy" ON public.students;
CREATE POLICY "students_insert_policy"
  ON public.students FOR INSERT
  WITH CHECK (
    public.is_admin_or_owner()
    OR public.is_assigned_trainer(batch_id)
  );

DROP POLICY IF EXISTS "students_update_policy" ON public.students;
CREATE POLICY "students_update_policy"
  ON public.students FOR UPDATE
  USING (
    public.is_admin_or_owner()
    OR public.is_assigned_trainer(batch_id)
  )
  WITH CHECK (
    public.is_admin_or_owner()
    OR public.is_assigned_trainer(batch_id)
  );

DROP POLICY IF EXISTS "students_delete_policy" ON public.students;
CREATE POLICY "students_delete_policy"
  ON public.students FOR DELETE
  USING (
    public.is_admin_or_owner()
    OR public.is_assigned_trainer(batch_id)
  );

-- =============================================================================
-- 9. PANDUAN MEWUJUDKAN AKAUN OWNER PERTAMA
-- Langkah 1: Dalam Supabase Dashboard -> Authentication -> Users -> Add user
--            (Cipta pengguna dengan Email & Kata Laluan + tanda "Auto Confirm User").
-- Langkah 2: Salin User UID tersebut, kemudian jalankan arahan SQL di bawah
--            (gantikan nilai placeholder dengan maklumat sebenar):
--
-- INSERT INTO public.profiles (id, full_name, email, role, is_active)
-- VALUES (
--   'LETAK-UUID-PENGGUNA-AUTH-DI-SINI',
--   'Nama Penuh Pemilik Sistem',
--   'owner@domainanda.com',
--   'owner',
--   true
-- )
-- ON CONFLICT (id) DO UPDATE
-- SET role = 'owner', is_active = true, full_name = EXCLUDED.full_name;
-- =============================================================================
