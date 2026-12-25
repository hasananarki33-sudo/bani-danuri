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
  - Inventarisasi awal selesai: ditemukan `index.html` legacy (90.401 byte) dan `.git` berada tepat di root `Documents\Bani danuri` (branch `main`, remote `origin` ke `hasananarki33-sudo/bani-danuri.git`).
  - Cadangan aman dibuat di `_backup_legacy\index.html` (90.401 byte) dan masuk `.gitignore`. Riwayat commit `d18c9a7` pada `main` tetap utuh.
  - Pemeriksaan runtime: Python dan Node.js belum terpasang di sistem lokal (hanya stub WindowsApps `python.exe` yang nonaktif); PowerShell `System.Net.Sockets.TcpListener` terverifikasi sebagai fallback server preview.
- [x] **Fase 1 — Rencana Struktur & Alur Data**: Disusun dan dicatat di `PROGRESS.md`.
- [x] **Fase 2 — Fondasi CSS, Konfigurasi & Utilitas Inti**: `css/tokens.css`, `css/styles.css`, `css/admin.css`, `js/config.example.js`, `js/config.js`, `js/default-data.js`, `js/supabase-client.js`, `js/security-utils.js`, `js/theme-engine.js`, dan `js/image-utils.js` selesai dibuat.
- [x] **Fase 3 — Halaman Publik & Modul Fitur**: `index.html`, `js/announcements.js`, `js/family-tree.js`, `js/gallery.js`, dan `js/app.js` selesai dibuat.
- [x] **Fase 4 — Panel Admin & Live Theme Preview**: `admin.html` dan `js/admin.js` (login Supabase Auth, reset password, mode demo lokal terkunci otomatis saat ENV terisi, live preview tema, tab manajemen lengkap, ekspor/impor JSON) selesai dibuat.
- [x] **Fase 5 — Skema Supabase, Vercel & Skrip Otomasi**: `supabase/schema.sql`, `supabase/seed.sql`, `supabase/verify.sql`, `vercel.json`, `.env.example`, `.gitignore`, `scripts/build-config.js`, `scripts/start-preview.ps1`, dan `scripts/check-project.ps1` selesai dibuat.
- [x] **Fase 6 — Audit Statis & Server Preview Lokal**:
  - Audit statis selesai: 0 ekstensi ganda/`.txt`, 0 kebocoran `service_role`/JWT, 0 aset relatif rusak, 0 duplikasi ID HTML (`index.html`: 123 ID unik, `admin.html`: 172 ID unik), `vercel.json` valid JSON, seluruh file JS terverifikasi non-kosong.
  - Server preview lokal via `scripts/start-preview.ps1` menggunakan fallback PowerShell `TcpListener` pada port `8000`.
  - Catatan kendala lingkungan: `node --check` tidak dapat dijalankan karena Node.js belum terpasang; `git config --local user.email` belum tersetel di repositori lokal (perlu disetel dengan perintah PowerShell di ringkasan akhir bila ingin commit memakai email lokal); pemeriksaan `.env.example` dilewati oleh pembatasan akses sandbox terhadap dotfile kredensial, namun file ada di folder proyek.
- [x] **Fase 7 — Dokumentasi Akhir (`README.md`, `HANDOFF.md`) & Paket Perintah Git**: Selesai dan siap digunakan.
