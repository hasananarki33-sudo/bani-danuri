/**
 * Inisialisasi klien Supabase, pemeriksaan status koneksi Database & Storage,
 * klasifikasi error Auth Bahasa Indonesia, serta lapisan sinkronisasi data
 * dengan cadangan luring otomatis dari js/default-data.js.
 */
(function (global) {
  'use strict';

  var LOCAL_STORE_KEY = 'bd_archive_store_v1';
  var LOCAL_LIKES_KEY = 'bd_visitor_likes_v1';
  var LOCAL_VISITOR_TOKEN_KEY = 'bd_visitor_token_v1';

  var clientInstance = null;
  var statusState = {
    configured: false,
    sdkLoaded: false,
    online: false,
    storageReady: false,
    lastError: '',
    source: 'fallback'
  };

  function getConfig() {
    var cfg = global.__BD_CONFIG__ || {};
    return {
      url: String(cfg.SUPABASE_URL || '').trim(),
      anonKey: String(cfg.SUPABASE_ANON_KEY || '').trim(),
      bucket: String(cfg.STORAGE_BUCKET || 'bani-danuri-media').trim() || 'bani-danuri-media'
    };
  }

  function isConfigured() {
    var cfg = getConfig();
    if (!cfg.url || !cfg.anonKey) return false;
    if (/YOUR[-_]PROJECT/i.test(cfg.url) || /YOUR[-_]SUPABASE/i.test(cfg.anonKey)) return false;
    if (/placeholder/i.test(cfg.url) || /placeholder/i.test(cfg.anonKey)) return false;
    return /^https:\/\/[a-z0-9.-]+/i.test(cfg.url) && cfg.anonKey.length > 20;
  }

  function isSdkLoaded() {
    return Boolean(global.supabase && typeof global.supabase.createClient === 'function');
  }

  function getClient() {
    statusState.configured = isConfigured();
    statusState.sdkLoaded = isSdkLoaded();

    if (!statusState.configured || !statusState.sdkLoaded) {
      return null;
    }

    if (!clientInstance) {
      var cfg = getConfig();
      clientInstance = global.supabase.createClient(cfg.url, cfg.anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      });
    }
    return clientInstance;
  }

  function getVisitorToken() {
    try {
      var token = global.localStorage.getItem(LOCAL_VISITOR_TOKEN_KEY);
      if (!token) {
        token = 'v-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
        global.localStorage.setItem(LOCAL_VISITOR_TOKEN_KEY, token);
      }
      return token;
    } catch (err) {
      return 'v-session';
    }
  }

  function getLikedMap() {
    try {
      var raw = global.localStorage.getItem(LOCAL_LIKES_KEY);
      return raw ? JSON.parse(raw) || {} : {};
    } catch (err) {
      return {};
    }
  }

  function setLikedState(galleryId, liked) {
    try {
      var map = getLikedMap();
      if (liked) {
        map[galleryId] = true;
      } else {
        delete map[galleryId];
      }
      global.localStorage.setItem(LOCAL_LIKES_KEY, JSON.stringify(map));
    } catch (err) {
      // Abaikan jika penyimpanan browser dibatasi
    }
  }

  function getDefaultLocalStore() {
    var d = global.BD.defaults;
    return {
      settings: d.clone(d.DEFAULT_SETTINGS),
      branches: d.clone(d.DEFAULT_BRANCHES),
      members: d.clone(d.DEFAULT_MEMBERS),
      gallery: d.clone(d.DEFAULT_GALLERY),
      announcements: d.clone(d.DEFAULT_ANNOUNCEMENTS),
      auditLogs: [
        {
          id: 'log-init',
          action: 'INIT_OFFLINE',
          actor: 'Sistem',
          target: 'default-data',
          summary: 'Data bawaan Bani Danuri dimuat sebagai cadangan luring.',
          created_at: new Date().toISOString()
        }
      ]
    };
  }

  function mergeSettings(incoming) {
    var base = global.BD.defaults.clone(global.BD.defaults.DEFAULT_SETTINGS);
    if (!incoming || typeof incoming !== 'object') return base;
    return {
      id: incoming.id || base.id,
      identity: Object.assign({}, base.identity, incoming.identity || {}, {
        socialLinks: Object.assign(
          {},
          base.identity.socialLinks,
          (incoming.identity && incoming.identity.socialLinks) || {}
        )
      }),
      theme: Object.assign({}, base.theme, incoming.theme || {}),
      sections: Array.isArray(incoming.sections) && incoming.sections.length ? incoming.sections : base.sections,
      features: Object.assign({}, base.features, incoming.features || {}),
      moderation: Object.assign({}, base.moderation, incoming.moderation || {})
    };
  }

  function readLocalStore() {
    try {
      var raw = global.localStorage.getItem(LOCAL_STORE_KEY);
      if (!raw) return getDefaultLocalStore();
      var parsed = JSON.parse(raw);
      var def = getDefaultLocalStore();
      return {
        settings: mergeSettings(parsed.settings),
        branches: Array.isArray(parsed.branches) ? parsed.branches : def.branches,
        members: Array.isArray(parsed.members) ? parsed.members : def.members,
        gallery: Array.isArray(parsed.gallery) ? parsed.gallery : def.gallery,
        announcements: Array.isArray(parsed.announcements) ? parsed.announcements : def.announcements,
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : def.auditLogs
      };
    } catch (err) {
      return getDefaultLocalStore();
    }
  }

  function writeLocalStore(nextStore) {
    try {
      global.localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(nextStore));
      return { ok: true };
    } catch (err) {
      return { ok: false, message: 'Penyimpanan lokal browser penuh. Gunakan foto berukuran lebih kecil.' };
    }
  }

  function resetLocalStore() {
    var def = getDefaultLocalStore();
    writeLocalStore(def);
    return def;
  }

  function classifyAuthError(error) {
    if (!isConfigured()) {
      return 'Konfigurasi Supabase belum diisi. Gunakan tombol Preview Demo Lokal atau isi SUPABASE_URL dan SUPABASE_ANON_KEY.';
    }
    var msg = String((error && (error.message || error.error_description || error.code)) || '').toLowerCase();
    if (!msg) return 'Terjadi gangguan yang tidak diketahui saat masuk.';
    if (msg.indexOf('fetch') !== -1 || msg.indexOf('network') !== -1 || msg.indexOf('timeout') !== -1) {
      return 'Gangguan jaringan: gagal menghubungi layanan autentikasi Supabase. Periksa koneksi internet Anda.';
    }
    if (msg.indexOf('email not confirmed') !== -1 || msg.indexOf('not_confirmed') !== -1) {
      return 'Email admin belum diverifikasi. Silakan klik tautan konfirmasi di kotak masuk email Anda.';
    }
    if (msg.indexOf('user not found') !== -1) {
      return 'Akun admin belum terdaftar di Supabase Auth.';
    }
    if (msg.indexOf('invalid login credentials') !== -1 || msg.indexOf('invalid_credentials') !== -1 || msg.indexOf('invalid password') !== -1) {
      return 'Akun belum terdaftar atau kata sandi salah. Periksa kembali email dan kata sandi Anda.';
    }
    if (msg.indexOf('too many') !== -1 || msg.indexOf('rate limit') !== -1 || msg.indexOf('429') !== -1) {
      return 'Terlalu banyak percobaan login. Tunggu sekitar satu menit sebelum mencoba lagi.';
    }
    return 'Gagal autentikasi: ' + String(error.message || error);
  }

  function classifyDataError(error) {
    var msg = String((error && error.message) || error || '');
    var lower = msg.toLowerCase();
    if (lower.indexOf('fetch') !== -1 || lower.indexOf('network') !== -1) {
      return 'Koneksi ke Supabase terputus.';
    }
    if (lower.indexOf('row-level security') !== -1 || lower.indexOf('permission denied') !== -1) {
      return 'Akses ditolak oleh kebijakan Row Level Security (RLS). Pastikan Anda login sebagai admin.';
    }
    if (lower.indexOf('does not exist') !== -1 || lower.indexOf('relation') !== -1) {
      return 'Tabel database belum dibuat. Jalankan supabase/schema.sql di SQL Editor Supabase.';
    }
    return msg || 'Terjadi kesalahan saat memproses data Supabase.';
  }

  function rowToSettings(row) {
    if (!row) return global.BD.defaults.clone(global.BD.defaults.DEFAULT_SETTINGS);
    return mergeSettings({
      id: row.id || 'default',
      identity: row.identity_json || row.identity,
      theme: row.theme_json || row.theme,
      sections: row.section_config || row.sections,
      features: row.feature_flags || row.features,
      moderation: row.moderation_config || row.moderation
    });
  }

  function settingsToRow(settings) {
    var s = mergeSettings(settings);
    return {
      id: 'default',
      identity_json: s.identity,
      theme_json: s.theme,
      section_config: s.sections,
      feature_flags: s.features,
      moderation_config: s.moderation
    };
  }

  async function testConnection() {
    statusState.configured = isConfigured();
    statusState.sdkLoaded = isSdkLoaded();

    if (!statusState.configured) {
      statusState.online = false;
      statusState.storageReady = false;
      statusState.source = 'fallback';
      statusState.lastError = 'Konfigurasi Supabase belum diisi (menggunakan data cadangan luring).';
      return Object.assign({}, statusState);
    }

    var client = getClient();
    if (!client) {
      statusState.online = false;
      statusState.storageReady = false;
      statusState.source = 'fallback';
      statusState.lastError = 'SDK Supabase CDN tidak termuat (mode luring aktif).';
      return Object.assign({}, statusState);
    }

    try {
      var dbRes = await client.from('site_settings').select('id').limit(1);
      if (dbRes.error) {
        statusState.online = false;
        statusState.source = 'fallback';
        statusState.lastError = classifyDataError(dbRes.error);
      } else {
        statusState.online = true;
        statusState.source = 'supabase';
        statusState.lastError = '';
      }
    } catch (err) {
      statusState.online = false;
      statusState.source = 'fallback';
      statusState.lastError = classifyDataError(err);
    }

    try {
      var bucketName = getConfig().bucket;
      var stRes = await client.storage.from(bucketName).list('', { limit: 1 });
      statusState.storageReady = !stRes.error;
      if (stRes.error && !statusState.lastError) {
        statusState.lastError = 'Bucket Storage "' + bucketName + '" belum siap: ' + stRes.error.message;
      }
    } catch (err2) {
      statusState.storageReady = false;
    }

    return Object.assign({}, statusState);
  }

  async function loadAllData(options) {
    var opts = options || {};
    var includeAllStatuses = Boolean(opts.includeAllStatuses);
    var client = getClient();
    var local = readLocalStore();

    if (!client) {
      statusState.online = false;
      statusState.source = 'fallback';
      return {
        source: 'fallback',
        status: Object.assign({}, statusState),
        data: local
      };
    }

    try {
      var settingsQ = client.from('site_settings').select('*').eq('id', 'default').maybeSingle();
      var branchesQ = client.from('family_branches').select('*').order('generation_order', { ascending: true });
      var membersQ = client.from('family_members').select('*').order('generation', { ascending: true }).order('sort_order', { ascending: true });
      var galleryQ = client.from('gallery_items').select('*').order('event_date', { ascending: false });
      var commentsQ = client.from('gallery_comments').select('*').order('created_at', { ascending: true });
      var annQ = client.from('announcements').select('*').order('is_pinned', { ascending: false }).order('event_date', { ascending: false });

      if (!includeAllStatuses) {
        branchesQ = branchesQ.eq('status', 'published');
        membersQ = membersQ.eq('status', 'published');
        galleryQ = galleryQ.eq('status', 'published');
        commentsQ = commentsQ.eq('status', 'published');
        annQ = annQ.eq('status', 'published');
      }

      var results = await Promise.all([settingsQ, branchesQ, membersQ, galleryQ, commentsQ, annQ]);
      var errObj = results.find(function (r) { return r && r.error; });
      if (errObj) {
        throw errObj.error;
      }

      var commentsByItem = {};
      (results[4].data || []).forEach(function (c) {
        if (!commentsByItem[c.gallery_item_id]) commentsByItem[c.gallery_item_id] = [];
        commentsByItem[c.gallery_item_id].push(c);
      });

      var galleryItems = (results[3].data || []).map(function (g) {
        return Object.assign({}, g, { comments: commentsByItem[g.id] || [] });
      });

      var auditLogs = [];
      if (includeAllStatuses) {
        var logsRes = await client.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(30);
        if (!logsRes.error && Array.isArray(logsRes.data)) {
          auditLogs = logsRes.data;
        }
      }

      statusState.online = true;
      statusState.source = 'supabase';
      statusState.lastError = '';

      return {
        source: 'supabase',
        status: Object.assign({}, statusState),
        data: {
          settings: results[0].data ? rowToSettings(results[0].data) : local.settings,
          branches: results[1].data || [],
          members: results[2].data || [],
          gallery: galleryItems,
          announcements: results[5].data || [],
          auditLogs: auditLogs
        }
      };
    } catch (err) {
      statusState.online = false;
      statusState.source = 'fallback';
      statusState.lastError = classifyDataError(err);
      return {
        source: 'fallback',
        status: Object.assign({}, statusState),
        data: local
      };
    }
  }

  async function recordAuditLog(action, target, summary, actor) {
    var entry = {
      id: 'log-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      action: action,
      actor: actor || 'Admin',
      target: target || '-',
      summary: summary || '',
      created_at: new Date().toISOString()
    };

    var client = getClient();
    if (client && statusState.online) {
      try {
        await client.from('audit_logs').insert({
          action: entry.action,
          actor: entry.actor,
          target: entry.target,
          summary: entry.summary
        });
        return;
      } catch (err) {
        // Fallback ke lokal jika gagal menulis log remote
      }
    }

    var store = readLocalStore();
    store.auditLogs = [entry].concat(store.auditLogs || []).slice(0, 50);
    writeLocalStore(store);
  }

  global.BD = global.BD || {};
  global.BD.supabase = {
    getConfig: getConfig,
    isConfigured: isConfigured,
    isSdkLoaded: isSdkLoaded,
    getClient: getClient,
    getStatus: function () { return Object.assign({}, statusState); },
    testConnection: testConnection,
    loadAllData: loadAllData,
    readLocalStore: readLocalStore,
    writeLocalStore: writeLocalStore,
    resetLocalStore: resetLocalStore,
    mergeSettings: mergeSettings,
    rowToSettings: rowToSettings,
    settingsToRow: settingsToRow,
    classifyAuthError: classifyAuthError,
    classifyDataError: classifyDataError,
    getVisitorToken: getVisitorToken,
    getLikedMap: getLikedMap,
    setLikedState: setLikedState,
    recordAuditLog: recordAuditLog
  };
})(window);
