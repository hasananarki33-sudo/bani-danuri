/**
 * Penghubung utama halaman publik Bani Danuri:
 * - Memuat data dari Supabase dengan fallback otomatis ke js/default-data.js + localStorage
 * - Menerapkan pengaturan identitas, tema dinamis, sakelar fitur, dan urutan bagian beranda
 * - Menyediakan tombol cepat pergantian mode terang/gelap untuk kenyamanan pembaca
 */
(function (global) {
  'use strict';

  var currentData = null;
  var currentSource = 'fallback';
  var toastTimer = null;

  function showToast(message) {
    var toast = global.document.getElementById('publicToast');
    if (!toast) return;
    toast.textContent = String(message || '');
    toast.classList.add('toast--visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('toast--visible');
    }, 3000);
  }

  function applyIdentityAndSections(settings) {
    var doc = global.document;
    var sec = global.BD.security;
    var imgs = global.BD.images;
    var id = settings.identity || {};
    var features = settings.features || {};

    doc.title = (id.siteName || 'Bani Danuri') + ' — Arsip Keluarga';

    sec.setText(doc.getElementById('headerSiteName'), id.siteName || 'Bani Danuri');
    sec.setText(doc.getElementById('headerSiteSub'), id.subtitle || '');
    sec.setText(doc.getElementById('heroTagline'), id.subtitle || '');
    sec.setText(doc.getElementById('heroTitle'), id.heroTitle || 'Keluarga Besar Bani Danuri');
    sec.setText(doc.getElementById('heroWelcomeText'), id.welcomeText || '');
    sec.setText(doc.getElementById('heroHistoryText'), id.historySummary || '');
    sec.setText(doc.getElementById('footerText'), id.footerText || '');

    var logoSrc = sec.sanitizeURL(id.logoDataUrl, { allowRelative: true, allowDataImage: true, allowDataSvg: true });
    var mono = id.monogram || sec.getInitials(id.siteName || 'BD');
    imgs.renderAvatarContent(doc.getElementById('headerBrandLogo'), logoSrc, mono, id.siteName);
    imgs.renderAvatarContent(doc.getElementById('heroBrandAvatar'), logoSrc, mono, id.siteName);

    var heroBg = doc.getElementById('heroBgMedia');
    if (heroBg) {
      var safeHeroImg = sec.sanitizeURL(id.heroImageUrl, { allowRelative: true, allowDataImage: true });
      if (safeHeroImg) {
        heroBg.style.backgroundImage = 'url("' + safeHeroImg.replace(/"/g, '%22') + '")';
        heroBg.classList.remove('is-hidden');
      } else {
        heroBg.style.backgroundImage = '';
        heroBg.classList.add('is-hidden');
      }
    }

    // Tautan sosial opsional di footer
    var socialBox = doc.getElementById('footerSocialLinks');
    if (socialBox) {
      var links = id.socialLinks || {};
      var socialList = [
        { label: 'WhatsApp', url: sec.sanitizeURL(links.whatsapp) },
        { label: 'Instagram', url: sec.sanitizeURL(links.instagram) },
        { label: 'YouTube', url: sec.sanitizeURL(links.youtube) },
        { label: 'Email', url: links.email ? ('mailto:' + sec.safeText(links.email, 120)) : '' }
      ].filter(function (item) { return Boolean(item.url); });

      socialBox.innerHTML = socialList.map(function (item) {
        return '<a class="btn btn--outline btn--sm" href="' + sec.escapeHTML(item.url) + '" target="_blank" rel="noopener noreferrer">' + sec.escapeHTML(item.label) + '</a>';
      }).join('');
      socialBox.classList.toggle('is-hidden', socialList.length === 0);
    }

    // Pengaturan visibilitas & urutan bagian beranda
    var mainEl = doc.getElementById('publicMain');
    var sections = (settings.sections || []).slice().sort(function (a, b) {
      return Number(a.order || 99) - Number(b.order || 99);
    });

    sections.forEach(function (secCfg) {
      var sectionEl = doc.querySelector('[data-section-id="' + secCfg.id + '"]');
      if (!sectionEl) return;
      var shouldShow = Boolean(secCfg.visible);
      if (secCfg.id === 'gallery' && features.gallery === false) {
        shouldShow = false;
      }
      sectionEl.classList.toggle('is-hidden', !shouldShow);
      sectionEl.style.order = String(secCfg.order || 1);
      if (mainEl && sectionEl.parentElement === mainEl) {
        mainEl.appendChild(sectionEl);
      }

      // Sinkronkan link navigasi atas
      doc.querySelectorAll('[data-nav-section="' + secCfg.id + '"]').forEach(function (navLink) {
        navLink.classList.toggle('is-hidden', !shouldShow);
      });
    });
  }

  function renderStats(data) {
    var sec = global.BD.security;
    var pubBranches = (data.branches || []).filter(function (b) { return !b.status || b.status === 'published'; });
    var pubMembers = (data.members || []).filter(function (m) { return !m.status || m.status === 'published'; });
    var pubGallery = (data.gallery || []).filter(function (g) { return !g.status || g.status === 'published'; });
    var pubAnn = (data.announcements || []).filter(function (a) { return !a.status || a.status === 'published'; });

    sec.setText(global.document.getElementById('statBranchesCount'), String(pubBranches.length));
    sec.setText(global.document.getElementById('statMembersCount'), String(pubMembers.length));
    sec.setText(global.document.getElementById('statGalleryCount'), String(pubGallery.length));
    sec.setText(global.document.getElementById('statAnnouncementsCount'), String(pubAnn.length));
  }

  function updateThemeToggleButton(themeState) {
    var btn = global.document.getElementById('publicThemeToggleBtn');
    if (!btn || !themeState) return;
    var isDark = themeState.effectiveMode === 'dark';
    btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
    btn.innerHTML = isDark ? '<span>☀</span><span>Terang</span>' : '<span>☾</span><span>Gelap</span>';
  }

  function updateConnectionBanner(source, status) {
    var strip = global.document.getElementById('publicConnectionStrip');
    var label = global.document.getElementById('publicConnectionLabel');
    if (!strip || !label) return;
    if (source === 'supabase' && status && status.online) {
      strip.classList.add('is-hidden');
      return;
    }
    strip.classList.remove('is-hidden');
    label.textContent = 'Menampilkan arsip cadangan luring (Supabase belum terhubung).';
  }

  function renderEverything() {
    if (!currentData) return;
    var settings = currentData.settings;
    var themeResult = global.BD.theme.applyTheme(settings.theme);
    updateThemeToggleButton(themeResult);
    applyIdentityAndSections(settings);
    renderStats(currentData);

    global.BD.announcements.render(currentData.announcements);
    global.BD.familyTree.render({
      branches: currentData.branches,
      members: currentData.members,
      features: settings.features,
      moderation: settings.moderation
    });
    global.BD.gallery.render({
      gallery: currentData.gallery,
      branches: currentData.branches,
      features: settings.features,
      moderation: settings.moderation
    });
  }

  async function refreshData() {
    var result = await global.BD.supabase.loadAllData({ includeAllStatuses: false });
    currentData = result.data;
    currentSource = result.source;
    updateConnectionBanner(currentSource, result.status);
    renderEverything();
  }

  function bindGlobalUI() {
    var doc = global.document;
    var themeBtn = doc.getElementById('publicThemeToggleBtn');
    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        if (!currentData) return;
        var currentEffective = global.BD.theme.resolveEffectiveMode(currentData.settings.theme.mode, false);
        var nextMode = currentEffective === 'dark' ? 'light' : 'dark';
        global.BD.theme.setUserThemeOverride(nextMode);
        var res = global.BD.theme.applyTheme(currentData.settings.theme);
        updateThemeToggleButton(res);
        showToast(nextMode === 'dark' ? 'Mode gelap aktif.' : 'Mode terang aktif.');
      });
    }

    global.BD.theme.watchSystemTheme(function () {
      if (!currentData) return;
      var res = global.BD.theme.applyTheme(currentData.settings.theme);
      updateThemeToggleButton(res);
    });

    // Pintasan cepat ke panel admin (Ctrl+Shift+A / Cmd+Shift+A)
    doc.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        global.location.href = 'admin.html';
      }
    });

    // Sinkronisasi antar tab jika admin menyimpan pengaturan di mode demo lokal
    global.addEventListener('storage', function (e) {
      if (e.key === 'bd_archive_store_v1') {
        refreshData();
      }
    });
  }

  async function init() {
    bindGlobalUI();
    global.BD.announcements.bind(function () {
      return (currentData && currentData.announcements) || [];
    });
    global.BD.familyTree.bind({
      onDataUpdated: refreshData,
      toast: showToast
    });
    global.BD.gallery.bind({
      onDataUpdated: refreshData,
      toast: showToast
    });

    await refreshData();
  }

  if (global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
