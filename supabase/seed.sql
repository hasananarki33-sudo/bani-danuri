-- ============================================================================
-- Contoh Data Awal Netral & Aman — Bani Danuri
-- Jalankan setelah supabase/schema.sql. Aman dijalankan ulang (ON CONFLICT DO NOTHING).
-- ============================================================================

INSERT INTO public.site_settings (id, identity_json, theme_json, section_config, feature_flags, moderation_config)
VALUES (
  'default',
  '{
    "siteName": "Bani Danuri",
    "subtitle": "Arsip & Kenangan Keluarga · Lampung Timur",
    "heroTitle": "Keluarga Besar Bani Danuri",
    "welcomeText": "Kumpulan jejak cerita, foto, video, dan kebersamaan lintas generasi. Ruang hangat untuk menjaga kenangan agar tetap hidup bagi anak dan cucu kita.",
    "historySummary": "Berawal dari rumah induk keluarga di Pugung Raharjo, Lampung Timur, keluarga besar Bani Danuri terus merawat silaturahmi lintas generasi.",
    "footerText": "Arsip Keluarga Bani Danuri — Dikelola bersama dengan penuh hangat.",
    "monogram": "BD",
    "logoDataUrl": "",
    "heroImageUrl": "",
    "socialLinks": { "whatsapp": "", "instagram": "", "youtube": "", "email": "" }
  }'::jsonb,
  '{
    "primaryColor": "#8c4a32",
    "accentColor": "#4d6152",
    "bgColor": "#faf6f0",
    "cardColor": "#fffdf9",
    "mode": "light",
    "fontPairing": "editorial-classic",
    "density": "comfortable"
  }'::jsonb,
  '[
    { "id": "hero", "label": "Hero & Profil Keluarga", "visible": true, "order": 1 },
    { "id": "stats", "label": "Ringkasan Statistik", "visible": true, "order": 2 },
    { "id": "announcements", "label": "Pengumuman & Agenda", "visible": true, "order": 3 },
    { "id": "family_tree", "label": "Silsilah & Cabang Keluarga", "visible": true, "order": 4 },
    { "id": "gallery", "label": "Galeri Kenangan & Timeline", "visible": true, "order": 5 }
  ]'::jsonb,
  '{
    "gallery": true,
    "likes": true,
    "comments": true,
    "publicUpload": true,
    "publicBranchEdit": true,
    "memberSearch": true
  }'::jsonb,
  '{
    "gallery": "pending",
    "comments": "published",
    "branches": "pending"
  }'::jsonb
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.family_branches (id, name, generation_order, notes, photo_url, status)
VALUES
  ('b-1', 'Cabang Putra Pertama', 1, 'Aktif mengelola pertemuan rutin dan dokumentasi keluarga besar.', '', 'published'),
  ('b-2', 'Cabang Putra Kedua', 2, '3 anak & selalu hadir saat momen Lebaran bersama.', '', 'published'),
  ('b-3', 'Cabang Putri Ketiga', 3, 'Spesialis konsumsi andalan setiap acara tasyakuran keluarga.', '', 'published'),
  ('b-4', 'Cabang Putra Keempat', 4, 'Sering berkumpul saat libur sekolah dan hari raya tiba.', '', 'published')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.family_members (id, branch_id, parent_id, full_name, nickname, generation, relation_label, spouse_name, domicile, birth_year, bio, photo_url, sort_order, status)
VALUES
  ('fm-sesepuh', 'b-1', NULL, 'Mbah Danuri & Nyai Danuri', 'Sesepuh Utama', 1, 'Pendiri Keluarga Besar', 'Pasangan Sesepuh', 'Pugung Raharjo, Lampung Timur', '1948', 'Akar dan teladan utama keluarga besar Bani Danuri di Lampung Timur.', '', 1, 'published'),
  ('fm-putra-1', 'b-1', 'fm-sesepuh', 'H. Ahmad Sulaiman', 'Putra Pertama', 2, 'Putra Pertama', 'Hj. Siti Aminah', 'Lampung Timur', '1970', 'Koordinator pertemuan rutin dan arsip keluarga besar.', '', 1, 'published'),
  ('fm-putra-2', 'b-2', 'fm-sesepuh', 'Bapak Budi Santoso', 'Putra Kedua', 2, 'Putra Kedua', 'Ibu Ratna Dewi', 'Bandar Lampung', '1973', 'Penggerak acara rekreasi keluarga saat libur panjang.', '', 2, 'published'),
  ('fm-putri-3', 'b-3', 'fm-sesepuh', 'Ibu Sri Rahayu', 'Putri Ketiga', 2, 'Putri Ketiga', 'Bapak Hendra Wijaya', 'Metro, Lampung', '1976', 'Penanggung jawab hidangan acara tasyakuran keluarga.', '', 3, 'published'),
  ('fm-putra-4', 'b-4', 'fm-sesepuh', 'Bapak Dwi Kurniawan', 'Putra Keempat', 2, 'Putra Keempat', 'Ibu Nurul Hidayah', 'Palembang', '1980', 'Rutin pulang kampung setiap libur sekolah dan Idulfitri.', '', 4, 'published'),
  ('fm-cucu-1', 'b-1', 'fm-putra-1', 'Hasan Basri', 'Cucu Pertama', 3, 'Cucu · Putra Cabang 1', '', 'Lampung Timur', '1996', 'Pengelola arsip digital dan album dokumentasi Bani Danuri.', '', 1, 'published'),
  ('fm-cucu-2', 'b-2', 'fm-putra-2', 'Nadia Putri Lestari', 'Cucu · Cabang 2', 3, 'Cucu · Putri Cabang 2', '', 'Bandar Lampung', '1999', 'Membantu dokumentasi video kegiatan keluarga.', '', 2, 'published'),
  ('fm-cucu-3', 'b-3', 'fm-putri-3', 'Rafi Pratama', 'Cucu · Cabang 3', 3, 'Cucu · Putra Cabang 3', '', 'Metro, Lampung', '2002', 'Koordinator permainan dan acara kebersamaan generasi muda.', '', 3, 'published')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.gallery_items (id, title, event_date, location, category, branch_id, media_type, media_url, video_url, palette, svg_label, story, likes_count, status)
VALUES
  ('m-lebaran-1447', 'Silaturahmi Lebaran 1447 H', '2026-03-21', 'Rumah Induk · Lampung Timur', 'Lebaran', 'b-1', 'photo', '', '', '#eadbc8', 'LEBARAN 1447 H', 'Semua cabang keluarga berkumpul sejak pagi setelah salat Id. Suasana hangat penuh cerita, sungkeman, dan foto bersama di halaman depan rumah induk.', 18, 'published'),
  ('m-video-dokumenter', 'Rekaman Momen Kebersamaan', '2026-01-15', 'Pugung Raharjo · Lampung Timur', 'Keluarga', 'b-2', 'video', '', 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4', '#d9e3df', 'VIDEO KENANGAN', 'Cuplikan video suasana hangat keluarga saat berkumpul bersama.', 22, 'published'),
  ('m-liburan-pantai', 'Liburan Pantai Bersama Cucu-Cucu', '2025-12-27', 'Pantai Sari Ringgung', 'Liburan', 'b-2', 'photo', '', '', '#d9e3df', 'LIBURAN AKHIR TAHUN', 'Akhir tahun yang seru di tepi pantai bersama keluarga besar.', 14, 'published'),
  ('m-tasyakuran', 'Tasyakuran & Doa Bersama', '2025-08-17', 'Pugung Raharjo', 'Momen Spesial', 'b-3', 'photo', '', '', '#e6dcd5', 'DOA BERSAMA', 'Tasyakuran keluarga besar sekaligus doa bersama untuk kesehatan dan kerukunan seluruh Bani Danuri.', 11, 'published')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.gallery_comments (id, gallery_item_id, author_name, comment_text, status)
VALUES
  ('c-1', 'm-lebaran-1447', 'Putra Pertama', 'Alhamdulillah tahun ini semua cabang bisa berkumpul lengkap.', 'published'),
  ('c-2', 'm-lebaran-1447', 'Putri Ketiga', 'Foto yang sangat berkesan, semoga sehat selalu semuanya.', 'published'),
  ('c-v1', 'm-video-dokumenter', 'Putra Kedua', 'Videonya bisa diputar lancar langsung dari HP!', 'published'),
  ('c-3', 'm-liburan-pantai', 'Putra Kedua', 'Cucu-cucu senang sekali main air seharian.', 'published')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.announcements (id, title, category, event_date, location, content, is_pinned, status)
VALUES
  ('ann-1', 'Agenda Halal Bihalal & Reuni Akbar Bani Danuri', 'Agenda', '2027-03-25', 'Rumah Induk · Pugung Raharjo, Lampung Timur', 'Mohon seluruh koordinator cabang mendata kehadiran keluarga masing-masing paling lambat dua pekan sebelum acara.', true, 'published'),
  ('ann-2', 'Pembaruan Foto Profil Cabang & Anggota Generasi Cucu', 'Pengingat', '2027-01-15', 'Arsip Digital Bani Danuri', 'Anggota keluarga dapat menambahkan foto terbaru pada bagian Cabang Keluarga atau mengunggah foto kenangan melalui galeri.', false, 'published')
ON CONFLICT (id) DO NOTHING;
