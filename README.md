# Arsip & Silsilah Keluarga Bani Danuri

Website arsip keluarga **Bani Danuri** berbasis HTML5, CSS3, dan JavaScript murni yang ringan (tanpa bundler atau `node_modules`), terintegrasi dengan **Supabase** (Database, Auth, Storage, RLS), **GitHub**, dan **Vercel** (`bani-danuri.vercel.app`).

---

## Struktur Proyek Modular

- `index.html` — Halaman publik Bani Danuri (Hero, Statistik, Pengumuman, Silsilah & Cabang, Galeri Kenangan & Timeline).
- `admin.html` — Panel admin terautentikasi lengkap dengan **Live Preview** perubahan tema dan identitas.
- `css/tokens.css` — Variabel CSS dinamis (warna, tipografi, kepadatan tata letak, mode terang/gelap).
- `css/styles.css` — Tata letak halaman publik responsif ponsel (390px) hingga desktop.
- `css/admin.css` — Antarmuka panel admin berdaya kontras tinggi dan ramah layar sentuh.
- `js/config.example.js` & `js/config.js` — Konfigurasi publik runtime (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `STORAGE_BUCKET`).
- `js/default-data.js` — Data cadangan luring agar halaman publik dan demo admin tetap tampil penuh saat Supabase belum terhubung.
- `js/security-utils.js` — Sanitasi teks anti-XSS, validasi URL, validasi unggahan foto/SVG, dan validasi cadangan JSON.
- `js/supabase-client.js` — Inisialisasi klien Supabase JS CDN v2, uji koneksi DB & Storage, dan klasifikasi error autentikasi.
- `js/theme-engine.js` — Penggerak variabel CSS, Google Fonts aman, rasio kontras WCAG otomatis, dan mode terang/gelap/sistem.
- `js/image-utils.js` — Kompresi foto otomatis di browser ke WebP/JPEG ringan, sanitasi logo SVG/PNG, dan unggah ke Supabase Storage.
- `js/announcements.js` — Modul papan pengumuman dan agenda keluarga.
- `js/family-tree.js` — Modul silsilah lintas generasi, cabang keluarga, pencarian langsung, detail anggota, dan form pengajuan.
- `js/gallery.js` — Modul galeri kenangan, filter tahun/kategori/cabang, lightbox (panah & geser sentuh), tombol suka, komentar, unggah foto publik, dan timeline kronologis.
- `js/app.js` — Penghubung utama halaman publik.
- `js/admin.js` — Pengendali seluruh fitur admin, live preview tema, moderasi, dan ekspor/impor JSON.
- `supabase/schema.sql` — Skema 8 tabel idempoten, indeks, trigger `updated_at`, bucket Storage `bani-danuri-media`, dan kebijakan RLS.
- `supabase/seed.sql` — Data awal netral untuk uji coba.
- `supabase/verify.sql` — Kueri verifikasi tabel, RLS, bucket, dan jumlah baris.
- `scripts/build-config.js` — Menyuntikkan Environment Variables Vercel ke `js/config.js` saat build.
- `scripts/start-preview.ps1` — Menjalankan server preview lokal ringan pada port `8000` (atau port kosong terdekat).
- `scripts/check-project.ps1` — Audit statis proyek (ekstensi ganda, aset rusak, duplikasi ID, kebocoran kunci, sintaks).
- `vercel.json` — Clean URLs (`/admin` -> `admin.html`), header keamanan, CSP, dan cache aset statis.

---

## 1. Menjalankan Preview & Audit Lokal (Windows PowerShell)

Jalankan dari folder proyek `Documents\Bani danuri`:

```powershell
# Audit statis seluruh file proyek
powershell -ExecutionPolicy Bypass -File .\scripts\check-project.ps1

# Menjalankan server preview lokal di latar belakang (port 8000)
powershell -ExecutionPolicy Bypass -File .\scripts\start-preview.ps1

# Menghentikan server preview kapan saja
powershell -ExecutionPolicy Bypass -File .\scripts\start-preview.ps1 -Stop
```

Alamat preview lokal:
- Halaman Publik: `http://localhost:8000/`
- Panel Admin: `http://localhost:8000/admin.html` (atau `http://localhost:8000/admin`)

---

## 2. Setup Supabase (Urutan Wajib)

1. Buat proyek baru di [Supabase Dashboard](https://supabase.com/dashboard).
2. Buka **SQL Editor** dan jalankan file berikut secara berurutan:
   - Pertama: `supabase/schema.sql`
   - Kedua: `supabase/seed.sql`
   - Ketiga: `supabase/verify.sql` (pastikan ke-8 tabel aktif dengan RLS `true` dan bucket `bani-danuri-media` muncul).
3. **Buat Akun Admin Pertama & Kunci Pendaftaran Publik**:
   - Buka **Authentication > Providers / Signups** dan **nonaktifkan** opsi *Allow new users to sign up* agar pengunjung luar tidak bisa mendaftar akun admin sendiri.
   - Buka **Authentication > Users > Add user > Create new user**, masukkan email & kata sandi admin pertama, dan pastikan statusnya terkonfirmasi (*Auto Confirm User*).
4. Ambil **Project URL** (`SUPABASE_URL`) dan **Anon / Publishable Key** (`SUPABASE_ANON_KEY`) dari **Project Settings > API**.
   - **Penting**: Jangan pernah menaruh `service_role` key di file klien atau repositori GitHub.

---

## 3. Setup GitHub & Vercel (`bani-danuri.vercel.app`)

1. Hubungkan repositori `https://github.com/hasananarki33-sudo/bani-danuri.git` ke proyek Vercel.
2. Pada **Vercel Project Settings > Environment Variables**, tambahkan:
   - `SUPABASE_URL` = URL proyek Supabase Anda
   - `SUPABASE_ANON_KEY` = Anon/Publishable Key proyek Supabase Anda
   - `SUPABASE_STORAGE_BUCKET` = `bani-danuri-media` (opsional, default sudah `bani-danuri-media`)
3. Vercel otomatis menjalankan `node scripts/build-config.js` sesuai `vercel.json` dan menayangkan situs di `bani-danuri.vercel.app` (dengan `/admin` mengarah langsung ke `admin.html`).
4. Setelah `SUPABASE_URL` dan `SUPABASE_ANON_KEY` terpasang, mode demo lokal pada `admin.html` otomatis terkunci penuh dan hanya menerima login Supabase Auth yang sah.
