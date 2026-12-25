/**
 * Contoh konfigurasi publik Supabase untuk arsip Bani Danuri.
 * Jangan pernah menaruh kunci privat server atau kata sandi di file sisi klien.
 * Untuk override lokal sementara, buat js/config.local.js (diabaikan oleh .gitignore)
 * atau isi Environment Variables di Vercel agar scripts/build-config.js mengisi js/config.js.
 */
(function (global) {
  'use strict';
  global.__BD_CONFIG__ = {
    SUPABASE_URL: 'https://YOUR-PROJECT-REF.supabase.co',
    SUPABASE_ANON_KEY: 'YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY',
    STORAGE_BUCKET: 'bani-danuri-media',
    SITE_DOMAIN: 'https://bani-danuri.vercel.app'
  };
})(window);
