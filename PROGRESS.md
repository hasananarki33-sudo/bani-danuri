# PROGRESS — Bani Danuri

Catatan progres pengerjaan modularisasi dan integrasi penuh website keluarga **Bani Danuri** (HTML5 + CSS3 + Vanilla JS + Supabase + Vercel).

## Ringkasan Rencana Arsitektur
- **Struktur Modular**: Pemisahan jelas antara tampilan publik (`index.html`, `css/styles.css`), panel admin (`admin.html`, `css/admin.css`), token tema (`css/tokens.css`), utilitas inti (`js/security-utils.js`, `js/supabase-client.js`, `js/theme-engine.js`, `js/image-utils.js`), modul fitur (`js/announcements.js`, `js/family-tree.js`, `js/gallery.js`), pengendali aplikasi (`js/app.js`, `js/admin.js`), skema SQL (`supabase/`), dan skrip operasional (`scripts/`).
- **Alur Data**:
  1. Saat dimuat, `js/supabase-client.js` memeriksa konfigurasi di `js/config.js` (`window.__BD_CONFIG__`).
  2. Jika kredensial publik valid dan koneksi berhasil, aplikasi mengambil data dari tabel Supabase (`site_settings`, `family_branches`, `family_members`, `gallery_items`, `gallery_comments`, `announcements`) dengan fallback aman ke `js/default-data.js` + `localStorage` bila offline atau tabel belum terisi.
  3. Di `admin.html`, perubahan identitas, warna, font, dan mode tema langsung memodifikasi CSS variables pada panel Live Preview sebelum disimpan ke Supabase (atau `localStorage` pada mode preview demo lokal saat konfigurasi Supabase kosong).
- **Strategi Preview**:
  - Server statis lokal ringan via `scripts/start-preview.ps1` pada port `8000` (prioritas: Python -> Node serve -> PowerShell `TcpListener` fallback).
  - Verifikasi visual langsung di browser untuk `index.html` (desktop & 390px mobile, mode terang/gelap, silsilah, galeri, lightbox, suka, komentar) dan `admin.html` (login, demo preview, live theme editor).

## Status Fase
- [x] **Fase 0 — Audit Awal & Pengamanan Git**:
  - Inventarisasi awal selesai: ditemukan `index.html` legacy (90.401 byte) dan `.git` berada tepat di root `Documents\Bani danuri` (branch `main`, remote `origin` ke `hasananarki33-sudo/bani-danuri.git`, email `hasananarki33@gmail.com`).
  - Cadangan aman dibuat di `_backup_legacy\index.html` (90.401 byte, dikecualikan `.gitignore`), sementara commit riwayat `d18c9a7` pada `main` tetap utuh.
  - Pemeriksaan runtime: Python dan Node.js belum terpasang di sistem lokal (hanya stub WindowsApps `python.exe` nonaktif); PowerShell `System.Net.Sockets.TcpListener` aktif untuk fallback server preview.
- [x] **Fase 1 — Rencana Struktur & Alur Data**: Disusun dan dicatat di `PROGRESS.md`.
- [x] **Fase 2 — Fondasi CSS, Konfigurasi & Utilitas Inti**: Selesai (`css/tokens.css`, `css/styles.css`, `css/admin.css`, `js/config*.js`, `js/default-data.js`, `js/security-utils.js`, `js/supabase-client.js`, `js/theme-engine.js`, `js/image-utils.js`).
- [x] **Fase 3 — Halaman Publik & Modul Fitur**: Selesai (`index.html`, `js/announcements.js`, `js/family-tree.js`, `js/gallery.js`, `js/app.js`).
- [x] **Fase 4 — Panel Admin & Live Theme Preview**: Selesai (`admin.html`, `js/admin.js`).
- [x] **Fase 5 — Skema Supabase, Vercel & Skrip Otomasi**: Selesai (`supabase/schema.sql`, `supabase/seed.sql`, `supabase/verify.sql`, `vercel.json`, `scripts/build-config.js`, `scripts/start-preview.ps1`, `scripts/check-project.ps1`).
- [x] **Fase 6 — Audit Statis, Server Preview & Verifikasi Browser**:
  - `scripts/check-project.ps1` lulus tanpa error (0 ekstensi ganda, 0 jalur aset rusak, 0 duplikasi ID HTML, 0 kebocoran kunci rahasia).
  - Server preview aktif di `http://localhost:8000/` (`http://127.0.0.1:8000/`).
  - Browser verification selesai pada desktop (`1280x800`) dan ponsel (`390x844`): zero console errors, zero local 404s, zero horizontal overflow, mode terang/gelap berfungsi, pencarian silsilah & filter galeri/lightbox/like/komentar berfungsi, serta panel admin & live theme preview terverifikasi.
  - Perbaikan pasca-inspeksi diterapkan: pemotongan monogram (`BD`) di `js/security-utils.js` dan penambahan kelas `.sr-only` serta padding auth di `css/admin.css`, kemudian diverifikasi ulang di browser.
- [x] **Fase 7 — Dokumentasi Akhir (`README.md`, `HANDOFF.md`) & Paket Perintah Git**: Selesai.
