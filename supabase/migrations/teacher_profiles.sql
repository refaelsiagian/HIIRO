-- ============================================================================
-- HIIRO: Skema Profil & Akses Dashboard Pengajar (/teacher)
-- Jalankan skrip ini di Supabase Dashboard -> SQL Editor
--
-- Cara mempromosikan akun Google menjadi pengajar setelah login pertama:
--   UPDATE public.profiles SET role = 'teacher' WHERE email = 'email_pengajar@gmail.com';
-- ============================================================================

-- 1. Tabel Profil Pengguna
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  email text,
  avatar_url text,
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'teacher')),
  cohort text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Fungsi helper SECURITY DEFINER agar RLS tidak rekursif
CREATE OR REPLACE FUNCTION public.is_teacher()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'teacher'
  );
$$;

-- 3. Trigger mencegah user mempromosikan role sendiri lewat API publik
CREATE OR REPLACE FUNCTION public.prevent_role_self_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role AND auth.uid() IS NOT NULL THEN
    NEW.role := OLD.role;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_role_self_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_role_self_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_role_self_escalation();

-- 4. Sinkron otomatis saat user baru mendaftar lewat Google Auth
CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, avatar_url, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.email,
    NEW.raw_user_meta_data->>'avatar_url',
    'student'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_profile ON auth.users;
CREATE TRIGGER on_auth_user_created_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user_profile();

-- 5. Backfill user yang sudah ada di auth.users sebelum migrasi ini dijalankan
INSERT INTO public.profiles (id, full_name, email, avatar_url, role)
SELECT
  id,
  COALESCE(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', split_part(email, '@', 1)),
  email,
  raw_user_meta_data->>'avatar_url',
  'student'
FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- 6. Aktifkan RLS pada profiles & tambahkan policy baca untuk pengajar
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users and teachers can read profiles" ON public.profiles;
CREATE POLICY "Users and teachers can read profiles"
  ON public.profiles
  FOR SELECT
  USING (auth.uid() = id OR public.is_teacher());

DROP POLICY IF EXISTS "Users can insert own student profile" ON public.profiles;
CREATE POLICY "Users can insert own student profile"
  ON public.profiles
  FOR INSERT
  WITH CHECK (auth.uid() = id AND role = 'student');

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 7. Izinkan pengajar membaca tabel user_progress seluruh siswa (read-only),
-- serta pastikan setiap siswa tetap bisa membaca/menulis progres miliknya sendiri
ALTER TABLE public.user_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Teachers can view all student progress" ON public.user_progress;
CREATE POLICY "Teachers can view all student progress"
  ON public.user_progress
  FOR SELECT
  USING (auth.uid() = user_id OR public.is_teacher());

DROP POLICY IF EXISTS "Users can insert own progress" ON public.user_progress;
CREATE POLICY "Users can insert own progress"
  ON public.user_progress
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own progress" ON public.user_progress;
CREATE POLICY "Users can update own progress"
  ON public.user_progress
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own progress" ON public.user_progress;
CREATE POLICY "Users can delete own progress"
  ON public.user_progress
  FOR DELETE
  USING (auth.uid() = user_id);

