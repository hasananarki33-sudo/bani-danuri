# HANDOFF — Arsip & Kustomisasi Bani Danuri

Dokumen serah terima arsitektur, daftar tabel database, sakelar fitur, hasil verifikasi, dan langkah lanjutan proyek **Bani Danuri**.

---

## 1. Peta Arsitektur Ringkas

```text
Documents\Bani danuri/
├── index.html                  # Halaman publik (Hero, Stats, Pengumuman, Silsilah, Galeri, Timeline)
├── admin.html                  # Panel Admin & Live Theme Studio
├── vercel.json                 # Routing (/admin -> admin.html), Security Headers, Cache Policy
├── .env.example                # Template Environment Variables Supabase
├── .gitignore                  # Mengecualikan .env, js/config.local.js, _backup_legacy, _preview_shots, log
├── css/
│   ├── tokens.css              # CSS Custom Properties (warna, tipografi, densitas, dark mode)
│   ├── styles.css              # Layout publik responsif (390px mobile - desktop)
│   └── admin.css               # UI panel admin kontras tinggi & workspace live preview
├── js/
│   ├── config.example.js       # Contoh konfigurasi publik aman
│   ├── config.js               # Konfigurasi runtime (diisi build-config.js saat deploy Vercel)
│   ├── default-data.js         # Data cadangan luring lengkap & pasangan Google Fonts aman
│   ├── security-utils.js       # Sanitasi XSS, validasi URL/file/SVG, validasi cadangan JSON
│   ├── supabase-client.js      # Klien Supabase CDN v2, uji koneksi, error handler, fallback lokal
│   ├── theme-engine.js         # Terapkan tema ke CSS vars + hitung kontras WCAG + dark/light/system
│   ├── image-utils.js          # Kompresi canvas WebP/JPEG, sanitasi SVG logo, unggah ke Storage
│   ├── announcements.js        # Papan pengumuman & agenda keluarga
│   ├── family-tree.js          # Cabang keluarga, pohon silsilah lintas generasi, modal profil, ajuan edit
│   ├── gallery.js              # Filter tahun/kategori/cabang, lightbox swipe/arrow, suka, komentar, unggah
│   ├── app.js                  # Orkestrator halaman publik
│   └── admin.js                # Auth Supabase, demo preview lock, live preview, CRUD, moderasi, JSON backup
├── supabase/
│   ├── schema.sql              # 8 tabel, indeks, trigger updated_at, Storage bucket, RLS ketat
│   ├── seed.sql                # Data awal netral
│   └── verify.sql              # Kueri verifikasi cepat pasca-setup
└── scripts/
    ├── build-config.js         # Suntik ENV Vercel -> js/config.js
    ├── start-preview.ps1       # Server statis preview lokal port 8000
    └── check-project.ps1       # Audit statis proyek
```

---

## 2. Daftar Tabel & Storage Supabase

| Komponen | Peran Utama | Akses Publik (`anon`) | Akses Admin (`authenticated`) |
| --- | --- | --- | --- |
| `site_settings` | Identitas, tema warna/font/mode, urutan bagian, sakelar fitur, aturan moderasi | `SELECT` baris `'default'` | Baca & Ubah penuh |
| `family_branches` | Data cabang keluarga & foto | `SELECT` status `published`; `INSERT` jika `publicBranchEdit=true` | Penuh + moderasi |
| `family_members` | Anggota silsilah, generasi (`1..5`), `parent_id`, `branch_id`, foto, bio | `SELECT` status `published`; `INSERT` jika `publicBranchEdit=true` | Penuh + moderasi |
| `gallery_items` | Foto & video kenangan, kategori, tahun, cabang, `likes_count` | `SELECT` status `published`; `INSERT` foto jika `publicUpload=true` | Penuh + moderasi |
| `gallery_likes` | Token suka pengunjung (`UNIQUE(gallery_item_id, visitor_token)`) + trigger sync count | `SELECT`, `INSERT`, `DELETE` jika `likes=true` | Penuh |
| `gallery_comments` | Komentar kenangan per item | `SELECT` status `published`; `INSERT` jika `comments=true` | Penuh + moderasi |
| `announcements` | Papan pengumuman & agenda keluarga | `SELECT` status `published` | Penuh |
| `audit_logs` | Log aktivitas perubahan dari panel admin | Tidak ada akses (`0`) | Penuh |
| Bucket `bani-danuri-media` | Penyimpanan foto JPEG/PNG/WebP & logo SVG/PNG (maks. 5 MB) | Baca publik; unggah foto terkompresi ke folder `gallery`, `branches`, `members` | Penuh |

---

## 3. Daftar Sakelar Fitur & Moderasi (di `site_settings`)

- **Sakelar Fitur Publik (`feature_flags`)**:
  - `gallery` — Menampilkan atau menyembunyikan seluruh modul galeri & timeline.
  - `likes` — Mengaktifkan/menonaktifkan tombol suka di galeri & lightbox.
  - `comments` — Mengaktifkan/menonaktifkan daftar & form komentar.
  - `publicUpload` — Menampilkan/menyembunyikan tombol unggah foto publik di galeri.
  - `publicBranchEdit` — Menampilkan/menyembunyikan tombol pengajuan pembaruan cabang & anggota silsilah.
  - `memberSearch` — Menampilkan/menyembunyikan kotak pencarian nama di bagian silsilah.
- **Aturan Moderasi (`moderation_config`)**:
  - `gallery`: `'pending'` (masuk antrean persetujuan admin) atau `'published'` (langsung tayang).
  - `comments`: `'published'` atau `'pending'`.
  - `branches`: `'pending'` atau `'published'`.
- **Bagian Beranda (`section_config`)**:
  - `hero`, `stats`, `announcements`, `family_tree`, `gallery` — Masing-masing dapat diubah visibilitas dan urutan tampilnya langsung dari tab **Modul & Moderasi**.

---

## 4. Ringkasan Verifikasi & Catatan Lingkungan

- **Audit Statis (`scripts/check-project.ps1`)**: Lulus — tidak ada file `.txt`/ekstensi ganda, tidak ada aset relatif rusak, `index.html` (123 ID unik) dan `admin.html` (172 ID unik) bersih, `vercel.json` valid JSON, dan tidak ada kunci privat/token JWT tertanam. Karena Node.js belum terpasang di perangkat lokal, pemeriksaan sintaks JS memakai fallback PowerShell + verifikasi runtime langsung di browser Chromium.
- **Verifikasi Preview Langsung (`http://localhost:8000/` & `http://localhost:8000/admin.html`)**:
  - Desktop (`1280x800`) & Ponsel (`390x844`): nol error konsol JS, nol 404 aset lokal, nol geseran horizontal (`375.2px <= 390px`).
  - Halaman publik: mode terang/gelap (`data-theme`), monogram `BD`, pencarian anggota silsilah, filter kategori & tahun galeri, navigasi lightbox, tombol suka, dan pengiriman komentar terverifikasi berjalan normal.
  - Panel admin: layar login + tombol mode demo lokal, 7 tab manajemen, penyembunyian input file `.sr-only`, serta Live Preview tema & meter kontras WCAG (`Kontras AA Baik`) terverifikasi memperbarui pratinjau seketika sebelum disimpan.

---

## 5. Langkah Lanjutan untuk Pemilik Proyek

1. Jalankan `supabase/schema.sql`, `supabase/seed.sql`, dan `supabase/verify.sql` di Supabase SQL Editor.
2. Buat akun admin pertama di Supabase Auth dan matikan pendaftaran publik (*Allow new users to sign up*).
3. Tambahkan `SUPABASE_URL` dan `SUPABASE_ANON_KEY` ke Environment Variables di dashboard Vercel (`bani-danuri.vercel.app`), lalu redeploy.
4. Masuk ke `https://bani-danuri.vercel.app/admin` menggunakan akun admin tersebut, sesuaikan identitas, logo, foto cabang, serta anggota keluarga asli melalui antarmuka admin.
5. (Opsional) Pasang Python 3 atau Node.js LTS di Windows 11 jika ingin menjalankan `scripts/build-config.js` secara lokal atau memakai server `python -m http.server`.
