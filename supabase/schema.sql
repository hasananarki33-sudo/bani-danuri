-- ============================================================================
-- Skema Database Idempoten — Bani Danuri
-- Jalankan seluruh skrip ini pada Supabase SQL Editor.
-- Aman dijalankan ulang (idempoten) tanpa menghapus data yang sudah ada.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Schema privat untuk helper internal yang tidak diekspos ke PostgREST
CREATE SCHEMA IF NOT EXISTS private;

-- Fungsi trigger pembaruan kolom updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- ==================== 1. TABEL PENGATURAN SITUS ====================
CREATE TABLE IF NOT EXISTS public.site_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  identity_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  theme_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  section_config JSONB NOT NULL DEFAULT '[]'::jsonb,
  feature_flags JSONB NOT NULL DEFAULT '{}'::jsonb,
  moderation_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- ==================== 2. TABEL CABANG KELUARGA ====================
CREATE TABLE IF NOT EXISTS public.family_branches (
  id TEXT PRIMARY KEY DEFAULT ('b-' || replace(gen_random_uuid()::text, '-', '')),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  generation_order INTEGER NOT NULL DEFAULT 1,
  notes TEXT NOT NULL DEFAULT '',
  photo_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'pending', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- ==================== 3. TABEL ANGGOTA SILSILAH ====================
CREATE TABLE IF NOT EXISTS public.family_members (
  id TEXT PRIMARY KEY DEFAULT ('fm-' || replace(gen_random_uuid()::text, '-', '')),
  branch_id TEXT REFERENCES public.family_branches(id) ON DELETE SET NULL,
  parent_id TEXT REFERENCES public.family_members(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  nickname TEXT NOT NULL DEFAULT '',
  generation INTEGER NOT NULL DEFAULT 1 CHECK (generation BETWEEN 1 AND 10),
  relation_label TEXT NOT NULL DEFAULT '',
  spouse_name TEXT NOT NULL DEFAULT '',
  domicile TEXT NOT NULL DEFAULT '',
  birth_year TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  photo_url TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'pending', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- ==================== 4. TABEL GALERI KENANGAN ====================
CREATE TABLE IF NOT EXISTS public.gallery_items (
  id TEXT PRIMARY KEY DEFAULT ('m-' || replace(gen_random_uuid()::text, '-', '')),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  event_date DATE NOT NULL DEFAULT CURRENT_DATE,
  location TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Keluarga',
  branch_id TEXT REFERENCES public.family_branches(id) ON DELETE SET NULL,
  media_type TEXT NOT NULL DEFAULT 'photo' CHECK (media_type IN ('photo', 'video')),
  media_url TEXT NOT NULL DEFAULT '',
  video_url TEXT NOT NULL DEFAULT '',
  palette TEXT NOT NULL DEFAULT '#eadbc8',
  svg_label TEXT NOT NULL DEFAULT '',
  story TEXT NOT NULL DEFAULT '',
  likes_count INTEGER NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'pending', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- ==================== 5. TABEL SUKA GALERI ====================
CREATE TABLE IF NOT EXISTS public.gallery_likes (
  id TEXT PRIMARY KEY DEFAULT ('lk-' || replace(gen_random_uuid()::text, '-', '')),
  gallery_item_id TEXT NOT NULL REFERENCES public.gallery_items(id) ON DELETE CASCADE,
  visitor_token TEXT NOT NULL CHECK (char_length(trim(visitor_token)) >= 3),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (gallery_item_id, visitor_token)
);

-- ==================== 6. TABEL KOMENTAR GALERI ====================
CREATE TABLE IF NOT EXISTS public.gallery_comments (
  id TEXT PRIMARY KEY DEFAULT ('c-' || replace(gen_random_uuid()::text, '-', '')),
  gallery_item_id TEXT NOT NULL REFERENCES public.gallery_items(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL CHECK (char_length(trim(author_name)) >= 2),
  comment_text TEXT NOT NULL CHECK (char_length(trim(comment_text)) >= 3),
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'pending', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- ==================== 7. TABEL PENGUMUMAN & AGENDA ====================
CREATE TABLE IF NOT EXISTS public.announcements (
  id TEXT PRIMARY KEY DEFAULT ('ann-' || replace(gen_random_uuid()::text, '-', '')),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  category TEXT NOT NULL DEFAULT 'Agenda',
  event_date DATE,
  location TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- ==================== 8. TABEL LOG AUDIT ADMIN ====================
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY DEFAULT ('log-' || replace(gen_random_uuid()::text, '-', '')),
  action TEXT NOT NULL,
  actor TEXT NOT NULL DEFAULT 'Admin',
  target TEXT NOT NULL DEFAULT '-',
  summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- ==================== INDEKS PENCARIAN & RELASI ====================
CREATE INDEX IF NOT EXISTS idx_branches_order_status ON public.family_branches (generation_order, status);
CREATE INDEX IF NOT EXISTS idx_members_branch ON public.family_members (branch_id);
CREATE INDEX IF NOT EXISTS idx_members_parent ON public.family_members (parent_id);
CREATE INDEX IF NOT EXISTS idx_members_gen_sort ON public.family_members (generation, sort_order);
CREATE INDEX IF NOT EXISTS idx_members_name ON public.family_members USING btree (lower(full_name));
CREATE INDEX IF NOT EXISTS idx_gallery_date_status ON public.gallery_items (event_date DESC, status);
CREATE INDEX IF NOT EXISTS idx_gallery_branch ON public.gallery_items (branch_id);
CREATE INDEX IF NOT EXISTS idx_gallery_category ON public.gallery_items (category);
CREATE INDEX IF NOT EXISTS idx_likes_item ON public.gallery_likes (gallery_item_id);
CREATE INDEX IF NOT EXISTS idx_comments_item_status ON public.gallery_comments (gallery_item_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_announcements_status_date ON public.announcements (status, is_pinned DESC, event_date DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs (created_at DESC);

-- ==================== TRIGGER UPDATED_AT ====================
DROP TRIGGER IF EXISTS trg_site_settings_updated_at ON public.site_settings;
CREATE TRIGGER trg_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_family_branches_updated_at ON public.family_branches;
CREATE TRIGGER trg_family_branches_updated_at
  BEFORE UPDATE ON public.family_branches
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_family_members_updated_at ON public.family_members;
CREATE TRIGGER trg_family_members_updated_at
  BEFORE UPDATE ON public.family_members
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_gallery_items_updated_at ON public.gallery_items;
CREATE TRIGGER trg_gallery_items_updated_at
  BEFORE UPDATE ON public.gallery_items
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_announcements_updated_at ON public.announcements;
CREATE TRIGGER trg_announcements_updated_at
  BEFORE UPDATE ON public.announcements
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Sinkronisasi otomatis likes_count dari gallery_likes di schema privat
CREATE OR REPLACE FUNCTION private.sync_gallery_likes_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.gallery_items
       SET likes_count = GREATEST(0, likes_count + 1)
     WHERE id = NEW.gallery_item_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.gallery_items
       SET likes_count = GREATEST(0, likes_count - 1)
     WHERE id = OLD.gallery_item_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_gallery_likes_sync ON public.gallery_likes;
CREATE TRIGGER trg_gallery_likes_sync
  AFTER INSERT OR DELETE ON public.gallery_likes
  FOR EACH ROW EXECUTE FUNCTION private.sync_gallery_likes_count();

-- ==================== HAK AKSES DATA API ====================
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.site_settings, public.family_branches, public.family_members, public.gallery_items, public.gallery_likes, public.gallery_comments, public.announcements TO anon;
GRANT INSERT ON public.family_branches, public.family_members, public.gallery_items, public.gallery_likes, public.gallery_comments TO anon;
GRANT DELETE ON public.gallery_likes TO anon;
GRANT ALL ON public.site_settings, public.family_branches, public.family_members, public.gallery_items, public.gallery_likes, public.gallery_comments, public.announcements, public.audit_logs TO authenticated;

-- ==================== ROW LEVEL SECURITY (RLS) ====================
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Catatan Keamanan:
-- Di Supabase Dashboard > Authentication > Providers / Signups, NONAKTIFKAN "Allow new users to sign up"
-- agar hanya akun admin yang Anda buat secara manual di Dashboard yang dapat masuk sebagai role `authenticated`.
-- Kebijakan di bawah juga menolak user anonim (`is_anonymous = true`).

-- 1. site_settings
DROP POLICY IF EXISTS "Public read site_settings" ON public.site_settings;
CREATE POLICY "Public read site_settings"
  ON public.site_settings FOR SELECT
  TO anon, authenticated
  USING (id = 'default');

DROP POLICY IF EXISTS "Admin write site_settings" ON public.site_settings;
CREATE POLICY "Admin write site_settings"
  ON public.site_settings FOR ALL
  TO authenticated
  USING ((select auth.uid()) IS NOT NULL AND COALESCE(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false)
  WITH CHECK ((select auth.uid()) IS NOT NULL AND COALESCE(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false);

-- 2. family_branches
DROP POLICY IF EXISTS "Public read published branches" ON public.family_branches;
CREATE POLICY "Public read published branches"
  ON public.family_branches FOR SELECT
  TO anon
  USING (status = 'published');

DROP POLICY IF EXISTS "Public submit branch when enabled" ON public.family_branches;
CREATE POLICY "Public submit branch when enabled"
  ON public.family_branches FOR INSERT
  TO anon
  WITH CHECK (
    COALESCE((SELECT (feature_flags ->> 'publicBranchEdit')::boolean FROM public.site_settings WHERE id = 'default'), true) = true
    AND status = COALESCE((SELECT moderation_config ->> 'branches' FROM public.site_settings WHERE id = 'default'), 'pending')
  );

DROP POLICY IF EXISTS "Admin manage branches" ON public.family_branches;
CREATE POLICY "Admin manage branches"
  ON public.family_branches FOR ALL
  TO authenticated
  USING ((select auth.uid()) IS NOT NULL AND COALESCE(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false)
  WITH CHECK ((select auth.uid()) IS NOT NULL AND COALESCE(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false);

-- 3. family_members
DROP POLICY IF EXISTS "Public read published members" ON public.family_members;
CREATE POLICY "Public read published members"
  ON public.family_members FOR SELECT
  TO anon
  USING (status = 'published');

DROP POLICY IF EXISTS "Public submit member when enabled" ON public.family_members;
CREATE POLICY "Public submit member when enabled"
  ON public.family_members FOR INSERT
  TO anon
  WITH CHECK (
    COALESCE((SELECT (feature_flags ->> 'publicBranchEdit')::boolean FROM public.site_settings WHERE id = 'default'), true) = true
    AND status = COALESCE((SELECT moderation_config ->> 'branches' FROM public.site_settings WHERE id = 'default'), 'pending')
  );

DROP POLICY IF EXISTS "Admin manage members" ON public.family_members;
CREATE POLICY "Admin manage members"
  ON public.family_members FOR ALL
  TO authenticated
  USING ((select auth.uid()) IS NOT NULL AND COALESCE(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false)
  WITH CHECK ((select auth.uid()) IS NOT NULL AND COALESCE(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false);

-- 4. gallery_items
DROP POLICY IF EXISTS "Public read published gallery" ON public.gallery_items;
CREATE POLICY "Public read published gallery"
  ON public.gallery_items FOR SELECT
  TO anon
  USING (status = 'published');

DROP POLICY IF EXISTS "Public submit gallery photo when enabled" ON public.gallery_items;
CREATE POLICY "Public submit gallery photo when enabled"
  ON public.gallery_items FOR INSERT
  TO anon
  WITH CHECK (
    media_type = 'photo'
    AND COALESCE((SELECT (feature_flags ->> 'publicUpload')::boolean FROM public.site_settings WHERE id = 'default'), true) = true
    AND status = COALESCE((SELECT moderation_config ->> 'gallery' FROM public.site_settings WHERE id = 'default'), 'pending')
  );

DROP POLICY IF EXISTS "Admin manage gallery" ON public.gallery_items;
CREATE POLICY "Admin manage gallery"
  ON public.gallery_items FOR ALL
  TO authenticated
  USING ((select auth.uid()) IS NOT NULL AND COALESCE(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false)
  WITH CHECK ((select auth.uid()) IS NOT NULL AND COALESCE(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false);

-- 5. gallery_likes
DROP POLICY IF EXISTS "Public read gallery likes" ON public.gallery_likes;
CREATE POLICY "Public read gallery likes"
  ON public.gallery_likes FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public toggle insert like when enabled" ON public.gallery_likes;
CREATE POLICY "Public toggle insert like when enabled"
  ON public.gallery_likes FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    COALESCE((SELECT (feature_flags ->> 'likes')::boolean FROM public.site_settings WHERE id = 'default'), true) = true
  );

DROP POLICY IF EXISTS "Public delete like when enabled" ON public.gallery_likes;
CREATE POLICY "Public delete like when enabled"
  ON public.gallery_likes FOR DELETE
  TO anon, authenticated
  USING (
    COALESCE((SELECT (feature_flags ->> 'likes')::boolean FROM public.site_settings WHERE id = 'default'), true) = true
  );

-- 6. gallery_comments
DROP POLICY IF EXISTS "Public read published comments" ON public.gallery_comments;
CREATE POLICY "Public read published comments"
  ON public.gallery_comments FOR SELECT
  TO anon
  USING (status = 'published');

DROP POLICY IF EXISTS "Public insert comment when enabled" ON public.gallery_comments;
CREATE POLICY "Public insert comment when enabled"
  ON public.gallery_comments FOR INSERT
  TO anon
  WITH CHECK (
    COALESCE((SELECT (feature_flags ->> 'comments')::boolean FROM public.site_settings WHERE id = 'default'), true) = true
    AND status = COALESCE((SELECT moderation_config ->> 'comments' FROM public.site_settings WHERE id = 'default'), 'published')
  );

DROP POLICY IF EXISTS "Admin manage comments" ON public.gallery_comments;
CREATE POLICY "Admin manage comments"
  ON public.gallery_comments FOR ALL
  TO authenticated
  USING ((select auth.uid()) IS NOT NULL AND COALESCE(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false)
  WITH CHECK ((select auth.uid()) IS NOT NULL AND COALESCE(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false);

-- 7. announcements
DROP POLICY IF EXISTS "Public read published announcements" ON public.announcements;
CREATE POLICY "Public read published announcements"
  ON public.announcements FOR SELECT
  TO anon
  USING (status = 'published');

DROP POLICY IF EXISTS "Admin manage announcements" ON public.announcements;
CREATE POLICY "Admin manage announcements"
  ON public.announcements FOR ALL
  TO authenticated
  USING ((select auth.uid()) IS NOT NULL AND COALESCE(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false)
  WITH CHECK ((select auth.uid()) IS NOT NULL AND COALESCE(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false);

-- 8. audit_logs (hanya untuk admin terautentikasi)
DROP POLICY IF EXISTS "Admin manage audit_logs" ON public.audit_logs;
CREATE POLICY "Admin manage audit_logs"
  ON public.audit_logs FOR ALL
  TO authenticated
  USING ((select auth.uid()) IS NOT NULL AND COALESCE(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false)
  WITH CHECK ((select auth.uid()) IS NOT NULL AND COALESCE(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false);

-- ==================== SUPABASE STORAGE BUCKET & KEBIJAKAN ====================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'bani-danuri-media',
  'bani-danuri-media',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read bani-danuri-media" ON storage.objects;
CREATE POLICY "Public read bani-danuri-media"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'bani-danuri-media');

DROP POLICY IF EXISTS "Public upload compressed photos to bani-danuri-media" ON storage.objects;
CREATE POLICY "Public upload compressed photos to bani-danuri-media"
  ON storage.objects FOR INSERT
  TO anon
  WITH CHECK (
    bucket_id = 'bani-danuri-media'
    AND (storage.foldername(name))[1] IN ('gallery', 'branches', 'members')
    AND lower(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp')
  );

DROP POLICY IF EXISTS "Admin full access to bani-danuri-media" ON storage.objects;
CREATE POLICY "Admin full access to bani-danuri-media"
  ON storage.objects FOR ALL
  TO authenticated
  USING (
    bucket_id = 'bani-danuri-media'
    AND (select auth.uid()) IS NOT NULL
    AND COALESCE(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
  )
  WITH CHECK (
    bucket_id = 'bani-danuri-media'
    AND (select auth.uid()) IS NOT NULL
    AND COALESCE(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
  );
