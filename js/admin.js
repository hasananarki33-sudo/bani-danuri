/**
 * Pengendali Panel Admin & Pusat Kustomisasi Bani Danuri:
 * - Autentikasi Supabase Auth + Reset Kata Sandi + Error Bahasa Indonesia spesifik
 * - Mode Preview Demo Lokal (otomatis terkunci total saat SUPABASE_URL & ANON_KEY terpasang)
 * - Live Preview perubahan tema, font, logo, teks hero, dan kontras WCAG sebelum disimpan
 * - Manajemen Urutan Bagian, Sakelar Fitur, Moderasi, Cabang, Silsilah, Galeri, Komentar, Pengumuman
 * - Ekspor / Impor Cadangan JSON tervalidasi serta Log Perubahan
 */
(function (global) {
  'use strict';

  var DEMO_SESSION_KEY = 'bd_admin_demo_unlocked_v1';

  var state = {
    isAuthenticated: false,
    isDemoMode: false,
    userEmail: '',
    activeTab: 'overview',
    data: null,
    draftSettings: null,
    status: null,
    confirmFn: null,
    tempBranchPhoto: '',
    tempMemberPhoto: '',
    tempGalleryPhoto: ''
  };

  var toastTimer = null;
  function showToast(msg) {
    var toast = global.document.getElementById('adminToast');
    if (!toast) return;
    toast.textContent = String(msg || '');
    toast.classList.add('toast--visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('toast--visible');
    }, 3000);
  }

  function openConfirm(title, message, okLabel, onConfirm) {
    var doc = global.document;
    global.BD.security.setText(doc.getElementById('adminConfirmTitle'), title || 'Konfirmasi');
    global.BD.security.setText(doc.getElementById('adminConfirmMessage'), message || '');
    global.BD.security.setText(doc.getElementById('adminConfirmOkBtn'), okLabel || 'Ya, Lanjutkan');
    state.confirmFn = onConfirm;
    doc.getElementById('adminConfirmModal').classList.remove('is-hidden');
  }

  function closeConfirm() {
    state.confirmFn = null;
    global.document.getElementById('adminConfirmModal').classList.add('is-hidden');
  }

  function showAuthAlert(type, message) {
    var doc = global.document;
    var errEl = doc.getElementById('authErrorAlert');
    var okEl = doc.getElementById('authSuccessAlert');
    errEl.classList.add('is-hidden');
    okEl.classList.add('is-hidden');
    if (!message) return;
    var target = type === 'success' ? okEl : errEl;
    target.textContent = message;
    target.classList.remove('is-hidden');
  }

  function updateAuthScreenState() {
    var doc = global.document;
    var supa = global.BD.supabase;
    var configured = supa.isConfigured();
    var cfgAlert = doc.getElementById('authConfigAlert');
    var demoBox = doc.getElementById('demoPreviewBox');
    var demoBtn = doc.getElementById('enterDemoModeBtn');

    if (configured) {
      cfgAlert.classList.add('is-hidden');
      demoBox.classList.add('is-hidden');
      if (demoBtn) demoBtn.disabled = true;
    } else {
      cfgAlert.textContent = 'Konfigurasi Supabase belum diisi pada js/config.js. Login produksi akan aktif setelah SUPABASE_URL dan SUPABASE_ANON_KEY terpasang.';
      cfgAlert.classList.remove('is-hidden');
      demoBox.classList.remove('is-hidden');
      if (demoBtn) demoBtn.disabled = false;
    }
  }

  function showView(isLoggedIn) {
    var doc = global.document;
    doc.getElementById('adminAuthView').classList.toggle('is-hidden', isLoggedIn);
    doc.getElementById('adminDashboardView').classList.toggle('is-hidden', !isLoggedIn);
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    var doc = global.document;
    doc.querySelectorAll('[data-admin-tab]').forEach(function (btn) {
      btn.classList.toggle('admin-tab-btn--active', btn.dataset.adminTab === tabName);
    });
    doc.querySelectorAll('.admin-tab-panel').forEach(function (panel) {
      panel.classList.toggle('is-hidden', panel.id !== ('tabPanel-' + tabName));
    });
  }

  function isRemoteLive() {
    var supa = global.BD.supabase;
    return !state.isDemoMode && supa.isConfigured() && Boolean(supa.getClient()) && Boolean(state.status && state.status.online);
  }

  async function refreshDashboardData() {
    var supa = global.BD.supabase;
    state.status = await supa.testConnection();
    var res = await supa.loadAllData({ includeAllStatuses: true });
    state.data = res.data;
    state.draftSettings = global.BD.defaults.clone(state.data.settings);

    global.BD.theme.applyTheme(state.data.settings.theme, { ignoreUserOverride: true });
    renderAllDashboardTabs();
  }

  function renderAllDashboardTabs() {
    renderTopbarAndOverview();
    populateThemeIdentityForm();
    renderLivePreview();
    renderModulesTab();
    renderFamilyTab();
    renderGalleryTab();
    renderAnnouncementsTab();
    renderBackupTab();
  }

  function renderTopbarAndOverview() {
    var doc = global.document;
    var sec = global.BD.security;
    var supa = global.BD.supabase;
    var st = state.status || supa.getStatus();
    var badge = doc.getElementById('adminConnectionBadge');
    var emailEl = doc.getElementById('adminSessionEmail');
    var fallbackNotice = doc.getElementById('overviewFallbackNotice');

    if (state.isDemoMode || !st.online) {
      badge.className = 'status-badge status-badge--demo';
      badge.textContent = state.isDemoMode ? 'Mode Preview Demo Lokal' : 'Cadangan Luring';
      fallbackNotice.classList.remove('is-hidden');
    } else {
      badge.className = 'status-badge status-badge--ok';
      badge.textContent = 'Terhubung ke Supabase';
      fallbackNotice.classList.add('is-hidden');
    }

    sec.setText(emailEl, state.userEmail ? ('Masuk sebagai ' + state.userEmail) : 'Sesi Demo Lokal');

    var d = state.data;
    var pendingGallery = (d.gallery || []).filter(function (g) { return g.status === 'pending'; }).length;
    var pendingBranches = (d.branches || []).filter(function (b) { return b.status === 'pending'; }).length;
    var pendingMembers = (d.members || []).filter(function (m) { return m.status === 'pending'; }).length;
    var pendingComments = 0;
    (d.gallery || []).forEach(function (g) {
      (g.comments || []).forEach(function (c) {
        if (c.status === 'pending') pendingComments += 1;
      });
    });

    var totalFamilyPending = pendingBranches + pendingMembers;
    var totalGalleryPending = pendingGallery + pendingComments;
    var totalPending = totalFamilyPending + totalGalleryPending;

    sec.setText(doc.getElementById('ovCountBranches'), String((d.branches || []).length));
    sec.setText(doc.getElementById('ovCountMembers'), String((d.members || []).length));
    sec.setText(doc.getElementById('ovCountGallery'), String((d.gallery || []).length));
    sec.setText(doc.getElementById('ovCountPending'), String(totalPending));

    sec.setText(doc.getElementById('ovPendingGallery'), String(pendingGallery));
    sec.setText(doc.getElementById('ovPendingComments'), String(pendingComments));
    sec.setText(doc.getElementById('ovPendingFamily'), String(totalFamilyPending));

    var famBadge = doc.getElementById('tabBadgeFamily');
    famBadge.textContent = String(totalFamilyPending);
    famBadge.classList.toggle('is-hidden', totalFamilyPending === 0);

    var galBadge = doc.getElementById('tabBadgeGallery');
    galBadge.textContent = String(totalGalleryPending);
    galBadge.classList.toggle('is-hidden', totalGalleryPending === 0);

    var cfgPill = doc.getElementById('statusConfigPill');
    cfgPill.className = 'status-badge ' + (st.configured ? 'status-badge--ok' : 'status-badge--demo');
    cfgPill.textContent = st.configured ? 'Terisi' : 'Belum Diisi';

    var dbPill = doc.getElementById('statusDbPill');
    dbPill.className = 'status-badge ' + (st.online ? 'status-badge--ok' : 'status-badge--error');
    dbPill.textContent = st.online ? 'Aktif' : 'Tidak Terhubung';

    var stPill = doc.getElementById('statusStoragePill');
    stPill.className = 'status-badge ' + (st.storageReady ? 'status-badge--ok' : 'status-badge--demo');
    stPill.textContent = st.storageReady ? 'Siap' : 'Fallback Lokal';

    sec.setText(doc.getElementById('statusDiagnosticText'), st.lastError || 'Seluruh layanan Supabase aktif dan siap digunakan.');
  }

  /* -------------------- TAB 2: IDENTITAS & TEMA + LIVE PREVIEW -------------------- */
  function populateThemeIdentityForm() {
    var doc = global.document;
    var s = state.draftSettings;
    var id = s.identity || {};
    var th = s.theme || {};
    var social = id.socialLinks || {};

    doc.getElementById('cfgSiteName').value = id.siteName || '';
    doc.getElementById('cfgMonogram').value = id.monogram || '';
    doc.getElementById('cfgSubtitle').value = id.subtitle || '';
    doc.getElementById('cfgHeroTitle').value = id.heroTitle || '';
    doc.getElementById('cfgWelcomeText').value = id.welcomeText || '';
    doc.getElementById('cfgHistorySummary').value = id.historySummary || '';
    doc.getElementById('cfgFooterText').value = id.footerText || '';
    doc.getElementById('cfgHeroImageUrl').value = id.heroImageUrl || '';
    doc.getElementById('cfgSocialWhatsapp').value = social.whatsapp || '';
    doc.getElementById('cfgSocialInstagram').value = social.instagram || '';
    doc.getElementById('cfgSocialYoutube').value = social.youtube || '';
    doc.getElementById('cfgSocialEmail').value = social.email || '';

    doc.getElementById('cfgLogoStatus').textContent = id.logoDataUrl ? 'Logo kustom aktif' : 'Menggunakan monogram teks';

    syncColorPair('cfgPrimaryColor', 'cfgPrimaryHex', th.primaryColor || '#8c4a32');
    syncColorPair('cfgAccentColor', 'cfgAccentHex', th.accentColor || '#4d6152');
    syncColorPair('cfgBgColor', 'cfgBgHex', th.bgColor || '#faf6f0');
    syncColorPair('cfgCardColor', 'cfgCardHex', th.cardColor || '#fffdf9');

    var fontSel = doc.getElementById('cfgFontPairing');
    fontSel.innerHTML = global.BD.defaults.FONT_PAIRINGS.map(function (fp) {
      return '<option value="' + global.BD.security.escapeHTML(fp.id) + '">' + global.BD.security.escapeHTML(fp.label) + '</option>';
    }).join('');
    fontSel.value = th.fontPairing || 'editorial-classic';

    doc.getElementById('cfgThemeMode').value = th.mode || 'light';
    doc.getElementById('cfgDensity').value = th.density || 'comfortable';
  }

  function syncColorPair(pickerId, hexId, value) {
    var doc = global.document;
    var clean = global.BD.security.isValidHexColor(value) ? value.toLowerCase() : '#8c4a32';
    doc.getElementById(pickerId).value = clean;
    doc.getElementById(hexId).value = clean;
  }

  function collectThemeIdentityDraft() {
    var doc = global.document;
    var sec = global.BD.security;
    var s = state.draftSettings;

    s.identity.siteName = sec.safeText(doc.getElementById('cfgSiteName').value, 80) || 'Bani Danuri';
    s.identity.monogram = sec.safeText(doc.getElementById('cfgMonogram').value, 4) || 'BD';
    s.identity.subtitle = sec.safeText(doc.getElementById('cfgSubtitle').value, 140);
    s.identity.heroTitle = sec.safeText(doc.getElementById('cfgHeroTitle').value, 140);
    s.identity.welcomeText = sec.safeText(doc.getElementById('cfgWelcomeText').value, 500);
    s.identity.historySummary = sec.safeText(doc.getElementById('cfgHistorySummary').value, 1200);
    s.identity.footerText = sec.safeText(doc.getElementById('cfgFooterText').value, 200);
    s.identity.heroImageUrl = sec.sanitizeURL(doc.getElementById('cfgHeroImageUrl').value, { allowRelative: true, allowDataImage: true });
    s.identity.socialLinks = {
      whatsapp: sec.sanitizeURL(doc.getElementById('cfgSocialWhatsapp').value),
      instagram: sec.sanitizeURL(doc.getElementById('cfgSocialInstagram').value),
      youtube: sec.sanitizeURL(doc.getElementById('cfgSocialYoutube').value),
      email: sec.safeText(doc.getElementById('cfgSocialEmail').value, 120)
    };

    s.theme.primaryColor = sec.isValidHexColor(doc.getElementById('cfgPrimaryHex').value) ? doc.getElementById('cfgPrimaryHex').value : '#8c4a32';
    s.theme.accentColor = sec.isValidHexColor(doc.getElementById('cfgAccentHex').value) ? doc.getElementById('cfgAccentHex').value : '#4d6152';
    s.theme.bgColor = sec.isValidHexColor(doc.getElementById('cfgBgHex').value) ? doc.getElementById('cfgBgHex').value : '#faf6f0';
    s.theme.cardColor = sec.isValidHexColor(doc.getElementById('cfgCardHex').value) ? doc.getElementById('cfgCardHex').value : '#fffdf9';
    s.theme.mode = doc.getElementById('cfgThemeMode').value;
    s.theme.fontPairing = doc.getElementById('cfgFontPairing').value;
    s.theme.density = doc.getElementById('cfgDensity').value;
  }

  function renderLivePreview() {
    var doc = global.document;
    var sec = global.BD.security;
    var previewTarget = doc.getElementById('livePreviewTarget');
    if (!previewTarget || !state.draftSettings) return;

    var s = state.draftSettings;
    var metrics = global.BD.theme.applyTheme(s.theme, {
      targetElement: previewTarget,
      ignoreUserOverride: true
    });

    sec.setText(doc.getElementById('previewSiteName'), s.identity.siteName || 'Bani Danuri');
    sec.setText(doc.getElementById('previewSubtitle'), s.identity.subtitle || '');
    sec.setText(doc.getElementById('previewTagline'), s.identity.subtitle || 'Arsip Keluarga');
    sec.setText(doc.getElementById('previewHeroTitle'), s.identity.heroTitle || 'Keluarga Besar Bani Danuri');
    sec.setText(doc.getElementById('previewWelcomeText'), s.identity.welcomeText || '');
    sec.setText(doc.getElementById('previewFooterText'), s.identity.footerText || '');
    sec.setText(doc.getElementById('previewModeLabel'), metrics.effectiveMode === 'dark' ? 'Gelap' : 'Terang');

    var logoSrc = sec.sanitizeURL(s.identity.logoDataUrl, { allowRelative: true, allowDataImage: true, allowDataSvg: true });
    global.BD.images.renderAvatarContent(doc.getElementById('previewLogoBox'), logoSrc, s.identity.monogram || 'BD', s.identity.siteName);

    var heroBg = doc.getElementById('previewHeroBg');
    var safeHero = sec.sanitizeURL(s.identity.heroImageUrl, { allowRelative: true, allowDataImage: true });
    if (safeHero) {
      heroBg.style.backgroundImage = 'url("' + safeHero.replace(/"/g, '%22') + '")';
      heroBg.classList.remove('is-hidden');
    } else {
      heroBg.style.backgroundImage = '';
      heroBg.classList.add('is-hidden');
    }

    var badge = doc.getElementById('previewContrastBadge');
    var detail = doc.getElementById('previewContrastDetail');
    var minRatio = Math.min(metrics.primaryContrastRatio, metrics.textContrastRatio, metrics.cardTextContrastRatio);
    var rounded = Math.round(minRatio * 10) / 10;

    if (minRatio >= 4.5) {
      badge.className = 'status-badge status-badge--ok';
      badge.textContent = 'Kontras AA Baik (' + rounded + ':1)';
    } else {
      badge.className = 'status-badge status-badge--pending';
      badge.textContent = 'Kontras Rendah (' + rounded + ':1)';
    }
    detail.textContent = 'Rasio kontras tombol utama ' + (Math.round(metrics.primaryContrastRatio * 10) / 10) + ':1 · Teks latar ' + (Math.round(metrics.textContrastRatio * 10) / 10) + ':1.';
  }

  async function persistSettings(nextSettings, logSummary) {
    var supa = global.BD.supabase;
    state.data.settings = supa.mergeSettings(nextSettings);
    state.draftSettings = global.BD.defaults.clone(state.data.settings);

    if (isRemoteLive()) {
      var client = supa.getClient();
      var row = supa.settingsToRow(state.data.settings);
      var res = await client.from('site_settings').upsert(row, { onConflict: 'id' });
      if (res.error) throw new Error(supa.classifyDataError(res.error));
    } else {
      var store = supa.readLocalStore();
      store.settings = state.data.settings;
      supa.writeLocalStore(store);
    }

    await supa.recordAuditLog('UPDATE_SETTINGS', 'site_settings', logSummary || 'Pengaturan situs diperbarui.', state.userEmail || 'Admin Demo');
    global.BD.theme.applyTheme(state.data.settings.theme, { ignoreUserOverride: true });
    renderAllDashboardTabs();
  }

  /* -------------------- TAB 3: MODUL & MODERASI -------------------- */
  function renderModulesTab() {
    var doc = global.document;
    var sec = global.BD.security;
    var s = state.data.settings;
    var listEl = doc.getElementById('sectionsOrderList');

    var sections = (s.sections || []).slice().sort(function (a, b) {
      return Number(a.order || 99) - Number(b.order || 99);
    });

    listEl.innerHTML = sections.map(function (item, idx) {
      return (
        '<div class="data-row">' +
          '<div class="data-row__info">' +
            '<span class="status-badge status-badge--published">#' + (idx + 1) + '</span>' +
            '<div>' +
              '<p class="data-row__title">' + sec.escapeHTML(item.label || item.id) + '</p>' +
              '<p class="data-row__meta">' + (item.visible ? 'Ditampilkan di beranda' : 'Disembunyikan') + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="data-row__actions">' +
            '<button type="button" class="btn btn--outline btn--sm" data-sec-move="up" data-sec-id="' + sec.escapeHTML(item.id) + '" ' + (idx === 0 ? 'disabled' : '') + '>↑</button>' +
            '<button type="button" class="btn btn--outline btn--sm" data-sec-move="down" data-sec-id="' + sec.escapeHTML(item.id) + '" ' + (idx === sections.length - 1 ? 'disabled' : '') + '>↓</button>' +
            '<button type="button" class="btn btn--outline btn--sm" data-sec-toggle="' + sec.escapeHTML(item.id) + '">' + (item.visible ? 'Sembunyikan' : 'Tampilkan') + '</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    var f = s.features || {};
    doc.getElementById('flagGallery').checked = f.gallery !== false;
    doc.getElementById('flagLikes').checked = f.likes !== false;
    doc.getElementById('flagComments').checked = f.comments !== false;
    doc.getElementById('flagPublicUpload').checked = f.publicUpload !== false;
    doc.getElementById('flagPublicBranchEdit').checked = f.publicBranchEdit !== false;
    doc.getElementById('flagMemberSearch').checked = f.memberSearch !== false;

    var m = s.moderation || {};
    doc.getElementById('modGalleryRule').value = m.gallery || 'pending';
    doc.getElementById('modCommentsRule').value = m.comments || 'published';
    doc.getElementById('modBranchesRule').value = m.branches || 'pending';
  }

  /* -------------------- TAB 4: CABANG & ANGGOTA -------------------- */
  function statusBadgeHtml(status) {
    var st = status || 'published';
    var map = {
      published: ['status-badge--published', 'Tayang'],
      pending: ['status-badge--pending', 'Menunggu'],
      hidden: ['status-badge--hidden', 'Tersembunyi']
    };
    var pair = map[st] || map.published;
    return '<span class="status-badge ' + pair[0] + '">' + pair[1] + '</span>';
  }

  function renderFamilyTab() {
    var doc = global.document;
    var sec = global.BD.security;
    var imgs = global.BD.images;

    var branches = (state.data.branches || []).slice().sort(function (a, b) {
      return Number(a.generation_order || 99) - Number(b.generation_order || 99);
    });

    var bList = doc.getElementById('adminBranchesList');
    bList.innerHTML = branches.map(function (b) {
      var approveBtn = b.status === 'pending'
        ? '<button type="button" class="btn btn--accent btn--sm" data-approve-branch="' + sec.escapeHTML(b.id) + '">Setujui</button>'
        : '';
      return (
        '<div class="data-row">' +
          '<div class="data-row__info">' +
            '<div class="data-row__thumb" style="border-radius:50%;" data-adm-br-thumb="' + sec.escapeHTML(b.id) + '"></div>' +
            '<div style="min-width:0;">' +
              '<div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;">' +
                '<p class="data-row__title">' + sec.escapeHTML(b.name) + '</p>' +
                statusBadgeHtml(b.status) +
              '</div>' +
              '<p class="data-row__meta">Urutan #' + Number(b.generation_order || 1) + ' · ' + sec.escapeHTML(b.notes || '') + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="data-row__actions">' +
            approveBtn +
            '<button type="button" class="btn btn--outline btn--sm" data-adm-edit-branch="' + sec.escapeHTML(b.id) + '">Ubah</button>' +
            '<button type="button" class="btn btn--outline btn--sm" data-adm-toggle-branch="' + sec.escapeHTML(b.id) + '">' + (b.status === 'hidden' ? 'Tampilkan' : 'Sembunyikan') + '</button>' +
            '<button type="button" class="btn btn--danger btn--sm" data-adm-del-branch="' + sec.escapeHTML(b.id) + '">Hapus</button>' +
          '</div>' +
        '</div>'
      );
    }).join('') || '<p style="font-size:0.86rem;color:var(--color-text-muted);">Belum ada cabang keluarga.</p>';

    branches.forEach(function (b) {
      var el = bList.querySelector('[data-adm-br-thumb="' + CSS.escape(b.id) + '"]');
      imgs.renderAvatarContent(el, b.photo_url, b.name, b.name);
    });

    var members = (state.data.members || []).slice().sort(function (a, b) {
      if (Number(a.generation || 1) !== Number(b.generation || 1)) {
        return Number(a.generation || 1) - Number(b.generation || 1);
      }
      return Number(a.sort_order || 99) - Number(b.sort_order || 99);
    });

    var mList = doc.getElementById('adminMembersList');
    mList.innerHTML = members.map(function (m) {
      var approveBtn = m.status === 'pending'
        ? '<button type="button" class="btn btn--accent btn--sm" data-approve-member="' + sec.escapeHTML(m.id) + '">Setujui</button>'
        : '';
      return (
        '<div class="data-row">' +
          '<div class="data-row__info">' +
            '<div class="data-row__thumb" style="border-radius:50%;" data-adm-mem-thumb="' + sec.escapeHTML(m.id) + '"></div>' +
            '<div style="min-width:0;">' +
              '<div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;">' +
                '<p class="data-row__title">' + sec.escapeHTML(m.full_name) + '</p>' +
                statusBadgeHtml(m.status) +
              '</div>' +
              '<p class="data-row__meta">Gen ' + Number(m.generation || 1) + ' · ' + sec.escapeHTML(m.relation_label || '') + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="data-row__actions">' +
            approveBtn +
            '<button type="button" class="btn btn--outline btn--sm" data-adm-edit-member="' + sec.escapeHTML(m.id) + '">Ubah</button>' +
            '<button type="button" class="btn btn--outline btn--sm" data-adm-toggle-member="' + sec.escapeHTML(m.id) + '">' + (m.status === 'hidden' ? 'Tampilkan' : 'Sembunyikan') + '</button>' +
            '<button type="button" class="btn btn--danger btn--sm" data-adm-del-member="' + sec.escapeHTML(m.id) + '">Hapus</button>' +
          '</div>' +
        '</div>'
      );
    }).join('') || '<p style="font-size:0.86rem;color:var(--color-text-muted);">Belum ada anggota silsilah.</p>';

    members.forEach(function (m) {
      var el = mList.querySelector('[data-adm-mem-thumb="' + CSS.escape(m.id) + '"]');
      imgs.renderAvatarContent(el, m.photo_url, m.full_name, m.full_name);
    });
  }

  /* -------------------- TAB 5: GALERI & MODERASI KOMENTAR -------------------- */
  function renderGalleryTab() {
    var doc = global.document;
    var sec = global.BD.security;
    var statusFilter = doc.getElementById('adminGalleryStatusFilter').value || 'all';

    var items = (state.data.gallery || []).filter(function (g) {
      return statusFilter === 'all' || (g.status || 'published') === statusFilter;
    }).sort(function (a, b) {
      return String(b.event_date || b.created_at || '').localeCompare(String(a.event_date || a.created_at || ''));
    });

    var gList = doc.getElementById('adminGalleryList');
    gList.innerHTML = items.map(function (g) {
      var safeImg = sec.sanitizeURL(g.media_url, { allowRelative: true, allowDataImage: true });
      var thumb = safeImg
        ? '<img src="' + sec.escapeHTML(safeImg) + '" alt="' + sec.escapeHTML(g.title) + '" />'
        : '<span>' + (g.media_type === 'video' ? '▶' : '🖼') + '</span>';
      var approveBtn = g.status === 'pending'
        ? '<button type="button" class="btn btn--accent btn--sm" data-approve-gallery="' + sec.escapeHTML(g.id) + '">Setujui</button>'
        : '';

      return (
        '<div class="data-row">' +
          '<div class="data-row__info">' +
            '<div class="data-row__thumb">' + thumb + '</div>' +
            '<div style="min-width:0;">' +
              '<div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;">' +
                '<p class="data-row__title">' + sec.escapeHTML(g.title) + '</p>' +
                statusBadgeHtml(g.status) +
              '</div>' +
              '<p class="data-row__meta">' + sec.escapeHTML(sec.formatDateID(g.event_date)) + ' · ' + sec.escapeHTML(g.category || '') + ' · ' + sec.escapeHTML(g.location || '') + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="data-row__actions">' +
            approveBtn +
            '<button type="button" class="btn btn--outline btn--sm" data-adm-edit-gallery="' + sec.escapeHTML(g.id) + '">Ubah</button>' +
            '<button type="button" class="btn btn--outline btn--sm" data-adm-toggle-gallery="' + sec.escapeHTML(g.id) + '">' + (g.status === 'hidden' ? 'Tampilkan' : 'Sembunyikan') + '</button>' +
            '<button type="button" class="btn btn--danger btn--sm" data-adm-del-gallery="' + sec.escapeHTML(g.id) + '">Hapus</button>' +
          '</div>' +
        '</div>'
      );
    }).join('') || '<p style="font-size:0.86rem;color:var(--color-text-muted);">Tidak ada item galeri pada filter ini.</p>';

    var allComments = [];
    (state.data.gallery || []).forEach(function (g) {
      (g.comments || []).forEach(function (c) {
        allComments.push(Object.assign({}, c, { galleryTitle: g.title }));
      });
    });
    allComments.sort(function (a, b) {
      if ((a.status === 'pending') !== (b.status === 'pending')) {
        return a.status === 'pending' ? -1 : 1;
      }
      return String(b.created_at || '').localeCompare(String(a.created_at || ''));
    });

    var cList = doc.getElementById('adminCommentsList');
    cList.innerHTML = allComments.map(function (c) {
      var approveBtn = c.status === 'pending'
        ? '<button type="button" class="btn btn--accent btn--sm" data-approve-comment="' + sec.escapeHTML(c.id) + '" data-comment-gid="' + sec.escapeHTML(c.gallery_item_id) + '">Setujui</button>'
        : '';
      return (
        '<div class="data-row">' +
          '<div class="data-row__info">' +
            '<div style="min-width:0;">' +
              '<div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;">' +
                '<p class="data-row__title">' + sec.escapeHTML(c.author_name || 'Keluarga') + ' <span style="font-weight:400;color:var(--color-text-muted);">di "' + sec.escapeHTML(c.galleryTitle) + '"</span></p>' +
                statusBadgeHtml(c.status) +
              '</div>' +
              '<p class="data-row__meta">' + sec.escapeHTML(c.comment_text) + ' · ' + sec.escapeHTML(sec.relativeTimeID(c.created_at)) + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="data-row__actions">' +
            approveBtn +
            '<button type="button" class="btn btn--outline btn--sm" data-toggle-comment="' + sec.escapeHTML(c.id) + '" data-comment-gid="' + sec.escapeHTML(c.gallery_item_id) + '">' + (c.status === 'hidden' ? 'Tampilkan' : 'Sembunyikan') + '</button>' +
            '<button type="button" class="btn btn--danger btn--sm" data-del-comment="' + sec.escapeHTML(c.id) + '" data-comment-gid="' + sec.escapeHTML(c.gallery_item_id) + '">Hapus</button>' +
          '</div>' +
        '</div>'
      );
    }).join('') || '<p style="font-size:0.86rem;color:var(--color-text-muted);">Belum ada komentar.</p>';
  }

  /* -------------------- TAB 6: PENGUMUMAN -------------------- */
  function renderAnnouncementsTab() {
    var doc = global.document;
    var sec = global.BD.security;
    var list = (state.data.announcements || []).slice().sort(function (a, b) {
      return String(b.event_date || b.created_at || '').localeCompare(String(a.event_date || a.created_at || ''));
    });

    doc.getElementById('adminAnnouncementsList').innerHTML = list.map(function (a) {
      return (
        '<div class="data-row">' +
          '<div class="data-row__info">' +
            '<div style="min-width:0;">' +
              '<div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;">' +
                '<p class="data-row__title">' + sec.escapeHTML(a.title) + '</p>' +
                statusBadgeHtml(a.status) +
                (a.is_pinned ? '<span class="status-badge status-badge--demo">Disematkan</span>' : '') +
              '</div>' +
              '<p class="data-row__meta">' + sec.escapeHTML(a.category || 'Agenda') + ' · ' + sec.escapeHTML(sec.formatDateID(a.event_date)) + ' · ' + sec.escapeHTML(a.location || '') + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="data-row__actions">' +
            '<button type="button" class="btn btn--outline btn--sm" data-adm-edit-ann="' + sec.escapeHTML(a.id) + '">Ubah</button>' +
            '<button type="button" class="btn btn--outline btn--sm" data-adm-toggle-ann="' + sec.escapeHTML(a.id) + '">' + (a.status === 'hidden' ? 'Tampilkan' : 'Sembunyikan') + '</button>' +
            '<button type="button" class="btn btn--danger btn--sm" data-adm-del-ann="' + sec.escapeHTML(a.id) + '">Hapus</button>' +
          '</div>' +
        '</div>'
      );
    }).join('') || '<p style="font-size:0.86rem;color:var(--color-text-muted);">Belum ada pengumuman.</p>';
  }

  /* -------------------- TAB 7: ARSIP & CADANGAN -------------------- */
  function renderBackupTab() {
    var doc = global.document;
    var sec = global.BD.security;
    var logs = (state.data.auditLogs || []).slice(0, 20);
    doc.getElementById('adminAuditLogsList').innerHTML = logs.map(function (l) {
      return (
        '<div class="data-row">' +
          '<div class="data-row__info">' +
            '<div style="min-width:0;">' +
              '<p class="data-row__title">' + sec.escapeHTML(l.summary || l.action) + '</p>' +
              '<p class="data-row__meta">' + sec.escapeHTML(l.actor || 'Admin') + ' · ' + sec.escapeHTML(l.target || '-') + ' · ' + sec.escapeHTML(sec.formatDateTimeID(l.created_at)) + '</p>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('') || '<p style="font-size:0.86rem;color:var(--color-text-muted);">Belum ada catatan log perubahan.</p>';
  }

  /* -------------------- MODALS CRUD HELPERS -------------------- */
  function openBranchModal(branchId) {
    var doc = global.document;
    var b = branchId ? state.data.branches.find(function (item) { return item.id === branchId; }) : null;
    global.BD.security.setText(doc.getElementById('adminBranchModalTitle'), b ? 'Ubah Cabang Keluarga' : 'Tambah Cabang Keluarga');
    doc.getElementById('admBranchId').value = b ? b.id : '';
    doc.getElementById('admBranchName').value = b ? b.name : '';
    doc.getElementById('admBranchOrder').value = b ? Number(b.generation_order || 1) : (state.data.branches.length + 1);
    doc.getElementById('admBranchNotes').value = b ? (b.notes || '') : '';
    doc.getElementById('admBranchStatus').value = b ? (b.status || 'published') : 'published';
    state.tempBranchPhoto = b ? (b.photo_url || '') : '';
    global.BD.images.renderAvatarContent(doc.getElementById('admBranchPhotoPreview'), state.tempBranchPhoto, b ? b.name : 'BD', 'Preview Cabang');
    doc.getElementById('adminBranchModal').classList.remove('is-hidden');
  }

  function openMemberModal(memberId) {
    var doc = global.document;
    var sec = global.BD.security;
    var m = memberId ? state.data.members.find(function (item) { return item.id === memberId; }) : null;
    sec.setText(doc.getElementById('adminMemberModalTitle'), m ? 'Ubah Anggota Silsilah' : 'Tambah Anggota Silsilah');

    var bSel = doc.getElementById('admMemberBranch');
    bSel.innerHTML = state.data.branches.map(function (b) {
      return '<option value="' + sec.escapeHTML(b.id) + '">' + sec.escapeHTML(b.name) + '</option>';
    }).join('');

    var pSel = doc.getElementById('admMemberParent');
    pSel.innerHTML = '<option value="">— Sesepuh / Tidak dipilih —</option>' +
      state.data.members.filter(function (x) { return !m || x.id !== m.id; }).map(function (x) {
        return '<option value="' + sec.escapeHTML(x.id) + '">' + sec.escapeHTML(x.full_name) + ' (Gen ' + Number(x.generation || 1) + ')</option>';
      }).join('');

    doc.getElementById('admMemberId').value = m ? m.id : '';
    doc.getElementById('admMemberName').value = m ? m.full_name : '';
    doc.getElementById('admMemberRole').value = m ? (m.relation_label || '') : '';
    bSel.value = (m && m.branch_id) || (state.data.branches[0] && state.data.branches[0].id) || '';
    pSel.value = (m && m.parent_id) || '';
    doc.getElementById('admMemberGen').value = m ? Number(m.generation || 2) : 3;
    doc.getElementById('admMemberSort').value = m ? Number(m.sort_order || 1) : (state.data.members.length + 1);
    doc.getElementById('admMemberSpouse').value = m ? (m.spouse_name || '') : '';
    doc.getElementById('admMemberDomicile').value = m ? (m.domicile || '') : '';
    doc.getElementById('admMemberBirth').value = m ? (m.birth_year || '') : '';
    doc.getElementById('admMemberStatus').value = m ? (m.status || 'published') : 'published';
    doc.getElementById('admMemberBio').value = m ? (m.bio || '') : '';

    state.tempMemberPhoto = m ? (m.photo_url || '') : '';
    global.BD.images.renderAvatarContent(doc.getElementById('admMemberPhotoPreview'), state.tempMemberPhoto, m ? m.full_name : 'BD', 'Preview Anggota');
    doc.getElementById('adminMemberModal').classList.remove('is-hidden');
  }

  function toggleGalleryModalMediaFields() {
    var doc = global.document;
    var isVideo = doc.getElementById('admGalleryMediaType').value === 'video';
    doc.getElementById('admGalleryPhotoGroup').classList.toggle('is-hidden', isVideo);
    doc.getElementById('admGalleryVideoGroup').classList.toggle('is-hidden', !isVideo);
  }

  function openGalleryModal(galleryId) {
    var doc = global.document;
    var sec = global.BD.security;
    var g = galleryId ? state.data.gallery.find(function (item) { return item.id === galleryId; }) : null;
    sec.setText(doc.getElementById('adminGalleryModalTitle'), g ? 'Ubah Kenangan Galeri' : 'Tambah Kenangan Galeri');

    var bSel = doc.getElementById('admGalleryBranch');
    bSel.innerHTML = '<option value="">Semua / Keluarga Besar</option>' +
      state.data.branches.map(function (b) {
        return '<option value="' + sec.escapeHTML(b.id) + '">' + sec.escapeHTML(b.name) + '</option>';
      }).join('');

    doc.getElementById('admGalleryId').value = g ? g.id : '';
    doc.getElementById('admGalleryTitle').value = g ? g.title : '';
    doc.getElementById('admGalleryDate').value = g ? (g.event_date || '') : new Date().toISOString().slice(0, 10);
    doc.getElementById('admGalleryCategory').value = g ? (g.category || 'Keluarga') : 'Keluarga';
    bSel.value = (g && g.branch_id) || '';
    doc.getElementById('admGalleryLocation').value = g ? (g.location || '') : '';
    doc.getElementById('admGalleryMediaType').value = g ? (g.media_type || 'photo') : 'photo';
    doc.getElementById('admGalleryStatus').value = g ? (g.status || 'published') : 'published';
    doc.getElementById('admGalleryVideoUrl').value = g ? (g.video_url || '') : '';
    doc.getElementById('admGalleryStory').value = g ? (g.story || '') : '';

    state.tempGalleryPhoto = g ? (g.media_url || '') : '';
    doc.getElementById('admGalleryPhotoStatus').textContent = state.tempGalleryPhoto ? 'Foto tersimpan' : 'Belum ada foto baru';
    toggleGalleryModalMediaFields();
    doc.getElementById('adminGalleryModal').classList.remove('is-hidden');
  }

  function openAnnouncementModal(annId) {
    var doc = global.document;
    var a = annId ? state.data.announcements.find(function (item) { return item.id === annId; }) : null;
    global.BD.security.setText(doc.getElementById('adminAnnouncementModalTitle'), a ? 'Ubah Pengumuman' : 'Buat Pengumuman');
    doc.getElementById('admAnnId').value = a ? a.id : '';
    doc.getElementById('admAnnTitle').value = a ? a.title : '';
    doc.getElementById('admAnnCategory').value = a ? (a.category || 'Agenda') : 'Agenda';
    doc.getElementById('admAnnDate').value = a ? (a.event_date || '') : new Date().toISOString().slice(0, 10);
    doc.getElementById('admAnnLocation').value = a ? (a.location || '') : '';
    doc.getElementById('admAnnContent').value = a ? (a.content || '') : '';
    doc.getElementById('admAnnPinned').checked = Boolean(a && a.is_pinned);
    doc.getElementById('admAnnStatus').value = a ? (a.status || 'published') : 'published';
    doc.getElementById('adminAnnouncementModal').classList.remove('is-hidden');
  }

  /* -------------------- MUTATION WRAPPERS (SUPABASE OR LOCAL DEMO) -------------------- */
  async function mutateTable(tableName, action, id, payload, logSummary) {
    var supa = global.BD.supabase;
    if (isRemoteLive()) {
      var client = supa.getClient();
      var res;
      if (action === 'insert') {
        res = await client.from(tableName).insert(payload);
      } else if (action === 'update') {
        res = await client.from(tableName).update(payload).eq('id', id);
      } else if (action === 'delete') {
        res = await client.from(tableName).delete().eq('id', id);
      }
      if (res && res.error) throw new Error(supa.classifyDataError(res.error));
    } else {
      var store = supa.readLocalStore();
      var mapKey = {
        family_branches: 'branches',
        family_members: 'members',
        gallery_items: 'gallery',
        announcements: 'announcements'
      }[tableName];

      if (tableName === 'gallery_comments') {
        var parentGallery = store.gallery.find(function (g) { return g.id === payload.gallery_item_id; });
        if (parentGallery) {
          parentGallery.comments = parentGallery.comments || [];
          if (action === 'update') {
            var cm = parentGallery.comments.find(function (c) { return c.id === id; });
            if (cm) Object.assign(cm, payload);
          } else if (action === 'delete') {
            parentGallery.comments = parentGallery.comments.filter(function (c) { return c.id !== id; });
          }
        }
      } else if (mapKey) {
        if (action === 'insert') {
          var newRow = Object.assign({ id: mapKey.slice(0, 2) + '-' + Date.now(), created_at: new Date().toISOString(), comments: [] }, payload);
          store[mapKey].unshift(newRow);
        } else if (action === 'update') {
          var existing = store[mapKey].find(function (r) { return r.id === id; });
          if (existing) Object.assign(existing, payload, { updated_at: new Date().toISOString() });
        } else if (action === 'delete') {
          store[mapKey] = store[mapKey].filter(function (r) { return r.id !== id; });
        }
      }
      supa.writeLocalStore(store);
    }

    await supa.recordAuditLog(action.toUpperCase() + '_' + tableName.toUpperCase(), id || 'new', logSummary, state.userEmail || 'Admin Demo');
    await refreshDashboardData();
  }

  /* -------------------- AUTHENTICATION FLOW -------------------- */
  async function initAuth() {
    var supa = global.BD.supabase;
    updateAuthScreenState();

    if (supa.isConfigured() && supa.getClient()) {
      try {
        global.sessionStorage.removeItem(DEMO_SESSION_KEY);
      } catch (err) {
        // Abaikan
      }
      var client = supa.getClient();
      var sessionRes = await client.auth.getSession();
      if (sessionRes && sessionRes.data && sessionRes.data.session && sessionRes.data.session.user) {
        state.isAuthenticated = true;
        state.isDemoMode = false;
        state.userEmail = sessionRes.data.session.user.email || 'Admin';
        showView(true);
        await refreshDashboardData();
        return;
      }
      showView(false);
      return;
    }

    // Mode demo lokal hanya aktif ketika kredensial Supabase belum diisi
    try {
      if (global.sessionStorage.getItem(DEMO_SESSION_KEY) === '1') {
        enterDemoMode();
        return;
      }
    } catch (err) {
      // Abaikan
    }
    showView(false);
  }

  async function enterDemoMode() {
    if (global.BD.supabase.isConfigured()) {
      showAuthAlert('error', 'Mode demo otomatis terkunci karena konfigurasi Supabase produksi sudah aktif.');
      return;
    }
    state.isAuthenticated = true;
    state.isDemoMode = true;
    state.userEmail = 'Preview Demo Lokal';
    try {
      global.sessionStorage.setItem(DEMO_SESSION_KEY, '1');
    } catch (err) {
      // Abaikan
    }
    showView(true);
    await refreshDashboardData();
    showToast('Masuk ke Mode Preview Demo Lokal.');
  }

  function bindEvents() {
    var doc = global.document;
    var sec = global.BD.security;
    var supa = global.BD.supabase;

    // Login & Auth
    doc.getElementById('togglePasswordBtn').addEventListener('click', function () {
      var pw = doc.getElementById('loginPasswordInput');
      var showing = pw.type === 'text';
      pw.type = showing ? 'password' : 'text';
      this.textContent = showing ? 'Lihat' : 'Tutup';
    });

    doc.getElementById('adminLoginForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      showAuthAlert('error', '');
      if (!supa.isConfigured()) {
        showAuthAlert('error', supa.classifyAuthError(null));
        return;
      }
      var client = supa.getClient();
      if (!client) {
        showAuthAlert('error', 'SDK Supabase CDN gagal dimuat. Periksa koneksi internet Anda.');
        return;
      }
      var email = sec.safeText(doc.getElementById('loginEmailInput').value, 120);
      var password = doc.getElementById('loginPasswordInput').value;
      var btn = doc.getElementById('loginSubmitBtn');
      btn.disabled = true;
      try {
        var res = await client.auth.signInWithPassword({ email: email, password: password });
        if (res.error) {
          showAuthAlert('error', supa.classifyAuthError(res.error));
          return;
        }
        state.isAuthenticated = true;
        state.isDemoMode = false;
        state.userEmail = (res.data && res.data.user && res.data.user.email) || email;
        showView(true);
        await refreshDashboardData();
        showToast('Berhasil masuk sebagai admin.');
      } catch (err) {
        showAuthAlert('error', supa.classifyAuthError(err));
      } finally {
        btn.disabled = false;
      }
    });

    doc.getElementById('forgotPasswordBtn').addEventListener('click', async function () {
      showAuthAlert('error', '');
      if (!supa.isConfigured() || !supa.getClient()) {
        showAuthAlert('error', 'Reset kata sandi memerlukan konfigurasi Supabase yang aktif.');
        return;
      }
      var email = sec.safeText(doc.getElementById('loginEmailInput').value, 120);
      if (!email) {
        showAuthAlert('error', 'Masukkan alamat email admin terlebih dahulu sebelum mengirim tautan reset kata sandi.');
        return;
      }
      try {
        var res = await supa.getClient().auth.resetPasswordForEmail(email, {
          redirectTo: global.location.href.split('#')[0]
        });
        if (res.error) {
          showAuthAlert('error', supa.classifyAuthError(res.error));
          return;
        }
        showAuthAlert('success', 'Tautan reset kata sandi telah dikirim ke ' + email + '. Periksa kotak masuk atau folder spam Anda.');
      } catch (err) {
        showAuthAlert('error', supa.classifyAuthError(err));
      }
    });

    doc.getElementById('enterDemoModeBtn').addEventListener('click', enterDemoMode);

    doc.getElementById('adminLogoutBtn').addEventListener('click', async function () {
      if (!state.isDemoMode && supa.getClient()) {
        await supa.getClient().auth.signOut();
      }
      try {
        global.sessionStorage.removeItem(DEMO_SESSION_KEY);
      } catch (err) {
        // Abaikan
      }
      state.isAuthenticated = false;
      state.isDemoMode = false;
      state.userEmail = '';
      showView(false);
      updateAuthScreenState();
      showToast('Anda telah keluar dari panel admin.');
    });

    // Tab Navigation
    doc.querySelectorAll('[data-admin-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchTab(btn.dataset.adminTab);
      });
    });

    doc.querySelectorAll('[data-jump-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchTab(btn.dataset.jumpTab);
      });
    });

    doc.getElementById('recheckConnectionBtn').addEventListener('click', async function () {
      await refreshDashboardData();
      showToast('Status koneksi diperbarui.');
    });

    // Live Preview Form Listeners
    var colorPairs = [
      ['cfgPrimaryColor', 'cfgPrimaryHex'],
      ['cfgAccentColor', 'cfgAccentHex'],
      ['cfgBgColor', 'cfgBgHex'],
      ['cfgCardColor', 'cfgCardHex']
    ];
    colorPairs.forEach(function (pair) {
      var picker = doc.getElementById(pair[0]);
      var hexInput = doc.getElementById(pair[1]);
      picker.addEventListener('input', function () {
        hexInput.value = picker.value;
        collectThemeIdentityDraft();
        renderLivePreview();
      });
      hexInput.addEventListener('input', function () {
        if (sec.isValidHexColor(hexInput.value)) {
          picker.value = hexInput.value;
          collectThemeIdentityDraft();
          renderLivePreview();
        }
      });
    });

    ['cfgSiteName', 'cfgMonogram', 'cfgSubtitle', 'cfgHeroTitle', 'cfgWelcomeText', 'cfgHistorySummary', 'cfgFooterText', 'cfgHeroImageUrl', 'cfgThemeMode', 'cfgFontPairing', 'cfgDensity'].forEach(function (id) {
      doc.getElementById(id).addEventListener('input', function () {
        collectThemeIdentityDraft();
        renderLivePreview();
      });
      doc.getElementById(id).addEventListener('change', function () {
        collectThemeIdentityDraft();
        renderLivePreview();
      });
    });

    doc.getElementById('cfgLogoFileInput').addEventListener('change', async function (e) {
      var file = e.target.files[0];
      if (!file) return;
      try {
        var res = await global.BD.images.uploadOrFallback(file, { folder: 'branding', isLogo: true });
        state.draftSettings.identity.logoDataUrl = res.url;
        doc.getElementById('cfgLogoStatus').textContent = 'Logo kustom siap disimpan';
        renderLivePreview();
        showToast('Logo berhasil dimuat ke pratinjau.');
      } catch (err) {
        showToast(err.message || 'Gagal memproses logo.');
      }
      e.target.value = '';
    });

    doc.getElementById('cfgResetLogoBtn').addEventListener('click', function () {
      state.draftSettings.identity.logoDataUrl = '';
      doc.getElementById('cfgLogoStatus').textContent = 'Menggunakan monogram teks';
      renderLivePreview();
      showToast('Logo dikembalikan ke monogram.');
    });

    doc.getElementById('cfgHeroImgFileInput').addEventListener('change', async function (e) {
      var file = e.target.files[0];
      if (!file) return;
      try {
        var res = await global.BD.images.uploadOrFallback(file, { folder: 'branding', maxDimension: 1440, quality: 0.78 });
        doc.getElementById('cfgHeroImageUrl').value = res.url;
        collectThemeIdentityDraft();
        renderLivePreview();
        showToast('Gambar hero dimuat ke pratinjau.');
      } catch (err) {
        showToast(err.message || 'Gagal memproses gambar hero.');
      }
      e.target.value = '';
    });

    doc.getElementById('cfgClearHeroImgBtn').addEventListener('click', function () {
      doc.getElementById('cfgHeroImageUrl').value = '';
      collectThemeIdentityDraft();
      renderLivePreview();
    });

    doc.getElementById('themeIdentityForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      try {
        collectThemeIdentityDraft();
        await persistSettings(state.draftSettings, 'Identitas & tema visual diperbarui.');
        showToast('Tema dan identitas situs berhasil disimpan.');
      } catch (err) {
        showToast(err.message || 'Gagal menyimpan tema.');
      }
    });

    doc.getElementById('resetThemeDefaultsBtn').addEventListener('click', function () {
      openConfirm(
        'Kembalikan Pengaturan Bawaan',
        'Warna tema, font, dan mode tampilan akan dikembalikan ke tema bawaan Bani Danuri. Lanjutkan?',
        'Reset Tema',
        async function () {
          try {
            var def = global.BD.defaults.DEFAULT_SETTINGS;
            var next = global.BD.defaults.clone(state.data.settings);
            next.theme = global.BD.defaults.clone(def.theme);
            await persistSettings(next, 'Tema dikembalikan ke pengaturan bawaan.');
            showToast('Tema berhasil dikembalikan ke bawaan.');
          } catch (err) {
            showToast(err.message || 'Gagal mereset tema.');
          }
        }
      );
    });

    // Section Ordering & Feature Toggles
    doc.getElementById('sectionsOrderList').addEventListener('click', function (e) {
      var moveBtn = e.target.closest('[data-sec-move]');
      if (moveBtn) {
        var dir = moveBtn.dataset.secMove;
        var id = moveBtn.dataset.secId;
        var list = state.data.settings.sections.slice().sort(function (a, b) { return a.order - b.order; });
        var idx = list.findIndex(function (x) { return x.id === id; });
        var swapIdx = dir === 'up' ? idx - 1 : idx + 1;
        if (idx !== -1 && swapIdx >= 0 && swapIdx < list.length) {
          var tmp = list[idx];
          list[idx] = list[swapIdx];
          list[swapIdx] = tmp;
          list.forEach(function (x, i) { x.order = i + 1; });
          state.data.settings.sections = list;
          renderModulesTab();
        }
        return;
      }
      var toggleBtn = e.target.closest('[data-sec-toggle]');
      if (toggleBtn) {
        var secItem = state.data.settings.sections.find(function (x) { return x.id === toggleBtn.dataset.secToggle; });
        if (secItem) {
          secItem.visible = !secItem.visible;
          renderModulesTab();
        }
      }
    });

    doc.getElementById('modulesConfigForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      try {
        var next = global.BD.defaults.clone(state.data.settings);
        next.features = {
          gallery: doc.getElementById('flagGallery').checked,
          likes: doc.getElementById('flagLikes').checked,
          comments: doc.getElementById('flagComments').checked,
          publicUpload: doc.getElementById('flagPublicUpload').checked,
          publicBranchEdit: doc.getElementById('flagPublicBranchEdit').checked,
          memberSearch: doc.getElementById('flagMemberSearch').checked
        };
        next.moderation = {
          gallery: doc.getElementById('modGalleryRule').value,
          comments: doc.getElementById('modCommentsRule').value,
          branches: doc.getElementById('modBranchesRule').value
        };
        await persistSettings(next, 'Urutan bagian, sakelar fitur, dan aturan moderasi diperbarui.');
        showToast('Pengaturan modul dan moderasi disimpan.');
      } catch (err) {
        showToast(err.message || 'Gagal menyimpan modul.');
      }
    });

    // Branch Modal & Actions
    doc.getElementById('adminAddBranchBtn').addEventListener('click', function () { openBranchModal(null); });
    doc.getElementById('closeAdminBranchModalBtn').addEventListener('click', function () {
      doc.getElementById('adminBranchModal').classList.add('is-hidden');
    });
    doc.getElementById('admBranchPhotoInput').addEventListener('change', async function (e) {
      var file = e.target.files[0];
      if (!file) return;
      try {
        var res = await global.BD.images.uploadOrFallback(file, { folder: 'branches', maxDimension: 500, quality: 0.78 });
        state.tempBranchPhoto = res.url;
        global.BD.images.renderAvatarContent(doc.getElementById('admBranchPhotoPreview'), state.tempBranchPhoto, doc.getElementById('admBranchName').value || 'BD', 'Cabang');
      } catch (err) {
        showToast(err.message || 'Gagal memproses foto cabang.');
      }
      e.target.value = '';
    });
    doc.getElementById('admBranchPhotoClearBtn').addEventListener('click', function () {
      state.tempBranchPhoto = '';
      global.BD.images.renderAvatarContent(doc.getElementById('admBranchPhotoPreview'), '', doc.getElementById('admBranchName').value || 'BD', 'Cabang');
    });
    doc.getElementById('adminBranchForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var id = doc.getElementById('admBranchId').value;
      var payload = {
        name: sec.safeText(doc.getElementById('admBranchName').value, 100),
        generation_order: Number(doc.getElementById('admBranchOrder').value || 1),
        notes: sec.safeText(doc.getElementById('admBranchNotes').value, 500),
        photo_url: state.tempBranchPhoto || '',
        status: doc.getElementById('admBranchStatus').value
      };
      try {
        await mutateTable('family_branches', id ? 'update' : 'insert', id, payload, (id ? 'Perbarui cabang ' : 'Tambah cabang ') + payload.name);
        doc.getElementById('adminBranchModal').classList.add('is-hidden');
        showToast('Cabang keluarga disimpan.');
      } catch (err) {
        showToast(err.message || 'Gagal menyimpan cabang.');
      }
    });

    // Member Modal & Actions
    doc.getElementById('adminAddMemberBtn').addEventListener('click', function () { openMemberModal(null); });
    doc.getElementById('closeAdminMemberModalBtn').addEventListener('click', function () {
      doc.getElementById('adminMemberModal').classList.add('is-hidden');
    });
    doc.getElementById('admMemberPhotoInput').addEventListener('change', async function (e) {
      var file = e.target.files[0];
      if (!file) return;
      try {
        var res = await global.BD.images.uploadOrFallback(file, { folder: 'members', maxDimension: 500, quality: 0.78 });
        state.tempMemberPhoto = res.url;
        global.BD.images.renderAvatarContent(doc.getElementById('admMemberPhotoPreview'), state.tempMemberPhoto, doc.getElementById('admMemberName').value || 'BD', 'Anggota');
      } catch (err) {
        showToast(err.message || 'Gagal memproses foto anggota.');
      }
      e.target.value = '';
    });
    doc.getElementById('admMemberPhotoClearBtn').addEventListener('click', function () {
      state.tempMemberPhoto = '';
      global.BD.images.renderAvatarContent(doc.getElementById('admMemberPhotoPreview'), '', doc.getElementById('admMemberName').value || 'BD', 'Anggota');
    });
    doc.getElementById('adminMemberForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var id = doc.getElementById('admMemberId').value;
      var payload = {
        full_name: sec.safeText(doc.getElementById('admMemberName').value, 120),
        relation_label: sec.safeText(doc.getElementById('admMemberRole').value, 80),
        nickname: sec.safeText(doc.getElementById('admMemberRole').value, 60),
        branch_id: doc.getElementById('admMemberBranch').value || null,
        parent_id: doc.getElementById('admMemberParent').value || null,
        generation: Number(doc.getElementById('admMemberGen').value || 2),
        sort_order: Number(doc.getElementById('admMemberSort').value || 1),
        spouse_name: sec.safeText(doc.getElementById('admMemberSpouse').value, 100),
        domicile: sec.safeText(doc.getElementById('admMemberDomicile').value, 100),
        birth_year: sec.safeText(doc.getElementById('admMemberBirth').value, 10),
        status: doc.getElementById('admMemberStatus').value,
        bio: sec.safeText(doc.getElementById('admMemberBio').value, 600),
        photo_url: state.tempMemberPhoto || ''
      };
      try {
        await mutateTable('family_members', id ? 'update' : 'insert', id, payload, (id ? 'Perbarui anggota ' : 'Tambah anggota ') + payload.full_name);
        doc.getElementById('adminMemberModal').classList.add('is-hidden');
        showToast('Anggota silsilah disimpan.');
      } catch (err) {
        showToast(err.message || 'Gagal menyimpan anggota.');
      }
    });

    // Gallery Modal & Filter
    doc.getElementById('adminGalleryStatusFilter').addEventListener('change', renderGalleryTab);
    doc.getElementById('adminAddGalleryBtn').addEventListener('click', function () { openGalleryModal(null); });
    doc.getElementById('closeAdminGalleryModalBtn').addEventListener('click', function () {
      doc.getElementById('adminGalleryModal').classList.add('is-hidden');
    });
    doc.getElementById('admGalleryMediaType').addEventListener('change', toggleGalleryModalMediaFields);
    doc.getElementById('admGalleryPhotoInput').addEventListener('change', async function (e) {
      var file = e.target.files[0];
      if (!file) return;
      try {
        var res = await global.BD.images.uploadOrFallback(file, { folder: 'gallery', maxDimension: 1280, quality: 0.78 });
        state.tempGalleryPhoto = res.url;
        doc.getElementById('admGalleryPhotoStatus').textContent = 'Foto baru siap disimpan';
      } catch (err) {
        showToast(err.message || 'Gagal memproses foto.');
      }
      e.target.value = '';
    });
    doc.getElementById('adminGalleryForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var id = doc.getElementById('admGalleryId').value;
      var mediaType = doc.getElementById('admGalleryMediaType').value;
      var title = sec.safeText(doc.getElementById('admGalleryTitle').value, 120);
      var payload = {
        title: title,
        event_date: doc.getElementById('admGalleryDate').value,
        category: doc.getElementById('admGalleryCategory').value,
        branch_id: doc.getElementById('admGalleryBranch').value || null,
        location: sec.safeText(doc.getElementById('admGalleryLocation').value, 120),
        media_type: mediaType,
        media_url: mediaType === 'photo' ? (state.tempGalleryPhoto || '') : '',
        video_url: mediaType === 'video' ? sec.sanitizeURL(doc.getElementById('admGalleryVideoUrl').value) : '',
        svg_label: title.toUpperCase().slice(0, 18),
        story: sec.safeText(doc.getElementById('admGalleryStory').value, 1200),
        status: doc.getElementById('admGalleryStatus').value
      };
      try {
        await mutateTable('gallery_items', id ? 'update' : 'insert', id, payload, (id ? 'Perbarui galeri ' : 'Tambah galeri ') + payload.title);
        doc.getElementById('adminGalleryModal').classList.add('is-hidden');
        showToast('Item galeri disimpan.');
      } catch (err) {
        showToast(err.message || 'Gagal menyimpan item galeri.');
      }
    });

    // Announcement Modal
    doc.getElementById('adminAddAnnouncementBtn').addEventListener('click', function () { openAnnouncementModal(null); });
    doc.getElementById('closeAdminAnnouncementModalBtn').addEventListener('click', function () {
      doc.getElementById('adminAnnouncementModal').classList.add('is-hidden');
    });
    doc.getElementById('adminAnnouncementForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var id = doc.getElementById('admAnnId').value;
      var payload = {
        title: sec.safeText(doc.getElementById('admAnnTitle').value, 140),
        category: doc.getElementById('admAnnCategory').value,
        event_date: doc.getElementById('admAnnDate').value || null,
        location: sec.safeText(doc.getElementById('admAnnLocation').value, 120),
        content: sec.safeText(doc.getElementById('admAnnContent').value, 1200),
        is_pinned: doc.getElementById('admAnnPinned').checked,
        status: doc.getElementById('admAnnStatus').value
      };
      try {
        await mutateTable('announcements', id ? 'update' : 'insert', id, payload, (id ? 'Perbarui pengumuman ' : 'Buat pengumuman ') + payload.title);
        doc.getElementById('adminAnnouncementModal').classList.add('is-hidden');
        showToast('Pengumuman berhasil disimpan.');
      } catch (err) {
        showToast(err.message || 'Gagal menyimpan pengumuman.');
      }
    });

    // Delegated Row Actions (Approve, Edit, Hide/Show, Delete)
    doc.addEventListener('click', async function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;

      try {
        if (btn.dataset.admEditBranch) return openBranchModal(btn.dataset.admEditBranch);
        if (btn.dataset.approveBranch) {
          await mutateTable('family_branches', 'update', btn.dataset.approveBranch, { status: 'published' }, 'Setujui cabang keluarga');
          return showToast('Cabang keluarga disetujui.');
        }
        if (btn.dataset.admToggleBranch) {
          var b = state.data.branches.find(function (x) { return x.id === btn.dataset.admToggleBranch; });
          if (b) {
            await mutateTable('family_branches', 'update', b.id, { status: b.status === 'hidden' ? 'published' : 'hidden' }, 'Ubah status cabang ' + b.name);
            showToast('Status cabang diperbarui.');
          }
          return;
        }
        if (btn.dataset.admDelBranch) {
          var delBId = btn.dataset.admDelBranch;
          return openConfirm('Hapus Cabang Keluarga', 'Data cabang beserta keterkaitannya akan dihapus permanen. Lanjutkan?', 'Hapus', async function () {
            await mutateTable('family_branches', 'delete', delBId, {}, 'Hapus cabang keluarga');
            showToast('Cabang keluarga dihapus.');
          });
        }

        if (btn.dataset.admEditMember) return openMemberModal(btn.dataset.admEditMember);
        if (btn.dataset.approveMember) {
          await mutateTable('family_members', 'update', btn.dataset.approveMember, { status: 'published' }, 'Setujui anggota silsilah');
          return showToast('Anggota silsilah disetujui.');
        }
        if (btn.dataset.admToggleMember) {
          var m = state.data.members.find(function (x) { return x.id === btn.dataset.admToggleMember; });
          if (m) {
            await mutateTable('family_members', 'update', m.id, { status: m.status === 'hidden' ? 'published' : 'hidden' }, 'Ubah status anggota ' + m.full_name);
            showToast('Status anggota diperbarui.');
          }
          return;
        }
        if (btn.dataset.admDelMember) {
          var delMId = btn.dataset.admDelMember;
          return openConfirm('Hapus Anggota Silsilah', 'Hapus anggota ini dari pohon keluarga?', 'Hapus', async function () {
            await mutateTable('family_members', 'delete', delMId, {}, 'Hapus anggota silsilah');
            showToast('Anggota dihapus.');
          });
        }

        if (btn.dataset.admEditGallery) return openGalleryModal(btn.dataset.admEditGallery);
        if (btn.dataset.approveGallery) {
          await mutateTable('gallery_items', 'update', btn.dataset.approveGallery, { status: 'published' }, 'Setujui foto galeri');
          return showToast('Foto galeri disetujui & ditayangkan.');
        }
        if (btn.dataset.admToggleGallery) {
          var g = state.data.gallery.find(function (x) { return x.id === btn.dataset.admToggleGallery; });
          if (g) {
            await mutateTable('gallery_items', 'update', g.id, { status: g.status === 'hidden' ? 'published' : 'hidden' }, 'Ubah status galeri ' + g.title);
            showToast('Status item galeri diperbarui.');
          }
          return;
        }
        if (btn.dataset.admDelGallery) {
          var delGId = btn.dataset.admDelGallery;
          return openConfirm('Hapus Kenangan', 'Kenangan dan komentarnya akan dihapus permanen. Lanjutkan?', 'Hapus', async function () {
            await mutateTable('gallery_items', 'delete', delGId, {}, 'Hapus item galeri');
            showToast('Item galeri dihapus.');
          });
        }

        if (btn.dataset.approveComment) {
          await mutateTable('gallery_comments', 'update', btn.dataset.approveComment, { gallery_item_id: btn.dataset.commentGid, status: 'published' }, 'Setujui komentar');
          return showToast('Komentar disetujui.');
        }
        if (btn.dataset.toggleComment) {
          var gItem = state.data.gallery.find(function (x) { return x.id === btn.dataset.commentGid; });
          var cm = gItem && (gItem.comments || []).find(function (c) { return c.id === btn.dataset.toggleComment; });
          if (cm) {
            await mutateTable('gallery_comments', 'update', cm.id, { gallery_item_id: btn.dataset.commentGid, status: cm.status === 'hidden' ? 'published' : 'hidden' }, 'Ubah status komentar');
            showToast('Status komentar diperbarui.');
          }
          return;
        }
        if (btn.dataset.delComment) {
          var delCId = btn.dataset.delComment;
          var gParent = btn.dataset.commentGid;
          return openConfirm('Hapus Komentar', 'Hapus komentar ini secara permanen?', 'Hapus', async function () {
            await mutateTable('gallery_comments', 'delete', delCId, { gallery_item_id: gParent }, 'Hapus komentar');
            showToast('Komentar dihapus.');
          });
        }

        if (btn.dataset.admEditAnn) return openAnnouncementModal(btn.dataset.admEditAnn);
        if (btn.dataset.admToggleAnn) {
          var ann = state.data.announcements.find(function (x) { return x.id === btn.dataset.admToggleAnn; });
          if (ann) {
            await mutateTable('announcements', 'update', ann.id, { status: ann.status === 'hidden' ? 'published' : 'hidden' }, 'Ubah status pengumuman');
            showToast('Status pengumuman diperbarui.');
          }
          return;
        }
        if (btn.dataset.admDelAnn) {
          var delAId = btn.dataset.admDelAnn;
          return openConfirm('Hapus Pengumuman', 'Hapus pengumuman ini?', 'Hapus', async function () {
            await mutateTable('announcements', 'delete', delAId, {}, 'Hapus pengumuman');
            showToast('Pengumuman dihapus.');
          });
        }
      } catch (err) {
        showToast(err.message || 'Gagal memproses perubahan.');
      }
    });

    // Export / Import JSON Backup
    doc.getElementById('exportJsonBackupBtn').addEventListener('click', function () {
      var payload = {
        version: '2.0',
        project: 'Bani Danuri',
        exported_at: new Date().toISOString(),
        settings: state.data.settings,
        branches: state.data.branches,
        members: state.data.members,
        gallery: state.data.gallery,
        announcements: state.data.announcements
      };
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = doc.createElement('a');
      a.href = url;
      a.download = 'bani-danuri-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      doc.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('File cadangan JSON diunduh.');
    });

    doc.getElementById('importJsonBackupInput').addEventListener('change', function (e) {
      var file = e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        try {
          var parsed = JSON.parse(ev.target.result);
          var check = sec.validateJSONBackup(parsed);
          if (!check.ok) {
            showToast(check.message);
            return;
          }
          var sum = check.summary;
          openConfirm(
            'Konfirmasi Impor Cadangan JSON',
            'File valid berisi ' + sum.branches + ' cabang, ' + sum.members + ' anggota, ' + sum.gallery + ' kenangan, dan ' + sum.announcements + ' pengumuman. Terapkan cadangan ini?',
            'Impor Data',
            async function () {
              try {
                if (isRemoteLive()) {
                  var client = supa.getClient();
                  await client.from('site_settings').upsert(supa.settingsToRow(parsed.settings), { onConflict: 'id' });
                  if (parsed.branches.length) await client.from('family_branches').upsert(parsed.branches, { onConflict: 'id' });
                  if (parsed.members.length) await client.from('family_members').upsert(parsed.members, { onConflict: 'id' });
                  if (parsed.announcements.length) await client.from('announcements').upsert(parsed.announcements, { onConflict: 'id' });
                  if (parsed.gallery.length) {
                    var cleanGallery = parsed.gallery.map(function (g) {
                      var copy = Object.assign({}, g);
                      delete copy.comments;
                      return copy;
                    });
                    await client.from('gallery_items').upsert(cleanGallery, { onConflict: 'id' });
                  }
                } else {
                  var store = supa.readLocalStore();
                  store.settings = supa.mergeSettings(parsed.settings);
                  store.branches = parsed.branches;
                  store.members = parsed.members;
                  store.gallery = parsed.gallery;
                  store.announcements = parsed.announcements;
                  supa.writeLocalStore(store);
                }
                await supa.recordAuditLog('IMPORT_JSON', 'backup', 'Impor cadangan JSON diterapkan.', state.userEmail || 'Admin Demo');
                await refreshDashboardData();
                showToast('Cadangan JSON berhasil diimpor.');
              } catch (err) {
                showToast(err.message || 'Gagal mengimpor data JSON.');
              }
            }
          );
        } catch (err) {
          showToast('File tidak dapat dibaca sebagai JSON yang valid.');
        }
      };
      reader.readAsText(file, 'UTF-8');
      e.target.value = '';
    });

    // Confirm modal buttons
    doc.getElementById('adminConfirmCancelBtn').addEventListener('click', closeConfirm);
    doc.getElementById('adminConfirmOkBtn').addEventListener('click', async function () {
      var fn = state.confirmFn;
      closeConfirm();
      if (typeof fn === 'function') await fn();
    });
  }

  function init() {
    bindEvents();
    initAuth();
  }

  if (global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
