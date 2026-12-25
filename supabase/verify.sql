-- ============================================================================
-- Kueri Verifikasi Cepat — Bani Danuri
-- Jalankan setelah schema.sql dan seed.sql untuk memastikan tabel, RLS,
-- indeks, bucket Storage, dan kebijakan keamanan sudah aktif.
-- ============================================================================

-- 1. Pastikan seluruh 8 tabel utama ada & RLS aktif
SELECT
  tablename AS nama_tabel,
  rowsecurity AS rls_aktif
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN (
    'site_settings',
    'family_branches',
    'family_members',
    'gallery_items',
    'gallery_likes',
    'gallery_comments',
    'announcements',
    'audit_logs'
  )
ORDER BY tablename;

-- 2. Daftar kebijakan Row Level Security aktif
SELECT
  tablename AS nama_tabel,
  policyname AS nama_kebijakan,
  cmd AS operasi,
  roles AS target_role
FROM pg_policies
WHERE schemaname IN ('public', 'storage')
ORDER BY schemaname, tablename, policyname;

-- 3. Pastikan bucket Storage bani-danuri-media sudah tersedia & publik
SELECT
  id AS bucket_id,
  public AS is_public,
  file_size_limit,
  allowed_mime_types
FROM storage.buckets
WHERE id = 'bani-danuri-media';

-- 4. Cek jumlah data awal tiap tabel
SELECT 'site_settings' AS tabel, count(*) AS jumlah FROM public.site_settings
UNION ALL SELECT 'family_branches', count(*) FROM public.family_branches
UNION ALL SELECT 'family_members', count(*) FROM public.family_members
UNION ALL SELECT 'gallery_items', count(*) FROM public.gallery_items
UNION ALL SELECT 'gallery_comments', count(*) FROM public.gallery_comments
UNION ALL SELECT 'announcements', count(*) FROM public.announcements;
