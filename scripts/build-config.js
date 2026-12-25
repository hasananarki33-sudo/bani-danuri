/**
 * Skrip build ringan untuk Vercel dan lingkungan lokal.
 * Membaca SUPABASE_URL, SUPABASE_ANON_KEY, dan SUPABASE_STORAGE_BUCKET
 * dari Environment Variables (atau file .env lokal jika tersedia) dan menulis js/config.js.
 *
 * Jika variabel lingkungan belum diisi saat deploy awal, skrip tetap selesai sukses
 * dengan nilai kosong aman agar situs tetap tampil penuh memakai js/default-data.js.
 */
'use strict';

var fs = require('fs');
var path = require('path');

var rootDir = path.resolve(__dirname, '..');
var envFilePath = path.join(rootDir, '.env');
var targetConfigPath = path.join(rootDir, 'js', 'config.js');

function loadDotEnvIfPresent(filePath) {
  if (!fs.existsSync(filePath)) return {};
  var parsed = {};
  var raw = fs.readFileSync(filePath, 'utf8');
  raw.split(/\r?\n/).forEach(function (line) {
    var trimmed = line.trim();
    if (!trimmed || trimmed.charAt(0) === '#') return;
    var eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) return;
    var key = trimmed.slice(0, eqIndex).trim();
    var val = trimmed.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    parsed[key] = val;
  });
  return parsed;
}

var localEnv = loadDotEnvIfPresent(envFilePath);
var supabaseUrl = (process.env.SUPABASE_URL || localEnv.SUPABASE_URL || '').trim();
var supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || localEnv.SUPABASE_ANON_KEY || '').trim();
var storageBucket = (process.env.SUPABASE_STORAGE_BUCKET || localEnv.SUPABASE_STORAGE_BUCKET || 'bani-danuri-media').trim() || 'bani-danuri-media';

var output = [
  '/**',
  ' * Dihasilkan otomatis oleh scripts/build-config.js.',
  ' * Hanya berisi kredensial publik (SUPABASE_URL & SUPABASE_ANON_KEY).',
  ' */',
  '(function (global) {',
  "  'use strict';",
  '  global.__BD_CONFIG__ = {',
  '    SUPABASE_URL: ' + JSON.stringify(supabaseUrl) + ',',
  '    SUPABASE_ANON_KEY: ' + JSON.stringify(supabaseAnonKey) + ',',
  '    STORAGE_BUCKET: ' + JSON.stringify(storageBucket) + ',',
  "    SITE_DOMAIN: 'https://bani-danuri.vercel.app',",
  '    BUILD_TIMESTAMP: ' + JSON.stringify(new Date().toISOString()),
  '  };',
  '})(window);',
  ''
].join('\n');

fs.writeFileSync(targetConfigPath, output, 'utf8');

if (supabaseUrl && supabaseAnonKey) {
  console.log('[build-config] Konfigurasi Supabase berhasil disuntikkan ke js/config.js.');
} else {
  console.log('[build-config] Variabel Supabase belum diisi; js/config.js disetel ke mode cadangan luring aman.');
}
