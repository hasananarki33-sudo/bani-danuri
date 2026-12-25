/**
 * Konfigurasi runtime publik Bani Danuri.
 * Saat variabel Supabase kosong atau masih placeholder, aplikasi otomatis
 * menggunakan data luring dari js/default-data.js dan mengaktifkan Mode Preview Demo di admin.html.
 * Di Vercel, file ini dapat dihasilkan ulang oleh scripts/build-config.js dari Environment Variables.
 */
(function (global) {
  'use strict';
  var existing = global.__BD_CONFIG__ || {};
  global.__BD_CONFIG__ = {
    SUPABASE_URL: existing.SUPABASE_URL || '',
    SUPABASE_ANON_KEY: existing.SUPABASE_ANON_KEY || '',
    STORAGE_BUCKET: existing.STORAGE_BUCKET || 'bani-danuri-media',
    SITE_DOMAIN: existing.SITE_DOMAIN || 'https://bani-danuri.vercel.app',
    BUILD_TIMESTAMP: existing.BUILD_TIMESTAMP || ''
  };
})(window);
