/**
 * Mesin tema dinamis Bani Danuri:
 * - Menerapkan warna utama, aksen, latar, dan kartu ke variabel CSS
 * - Menghitung kontras teks otomatis (WCAG AA) pada tombol & permukaan terang/gelap
 * - Mengelola mode terang / gelap / sistem + preferensi cepat pengunjung
 * - Memuat pasangan Google Fonts yang aman dari daftar putih js/default-data.js
 * - Dapat diterapkan pada documentElement atau kontainer live preview di admin.html
 */
(function (global) {
  'use strict';

  var USER_MODE_KEY = 'bd_user_theme_mode_v1';
  var mediaQuery = null;

  function hexToRgb(hex) {
    var clean = String(hex || '').replace('#', '').trim();
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { r: 140, g: 74, b: 50 };
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16)
    };
  }

  function rgbToHex(r, g, b) {
    function clamp(n) {
      return Math.max(0, Math.min(255, Math.round(n)));
    }
    return '#' + [clamp(r), clamp(g), clamp(b)].map(function (v) {
      var h = v.toString(16);
      return h.length === 1 ? '0' + h : h;
    }).join('');
  }

  function mixHex(hexA, hexB, ratioB) {
    var a = hexToRgb(hexA);
    var b = hexToRgb(hexB);
    var t = Math.max(0, Math.min(1, ratioB));
    return rgbToHex(
      a.r + (b.r - a.r) * t,
      a.g + (b.g - a.g) * t,
      a.b + (b.b - a.b) * t
    );
  }

  function getLuminance(hex) {
    var rgb = hexToRgb(hex);
    var parts = [rgb.r, rgb.g, rgb.b].map(function (v) {
      var c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];
  }

  function getContrastRatio(hex1, hex2) {
    var l1 = getLuminance(hex1);
    var l2 = getLuminance(hex2);
    var lighter = Math.max(l1, l2);
    var darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  function getBestContrastText(bgHex) {
    var whiteRatio = getContrastRatio(bgHex, '#ffffff');
    var darkRatio = getContrastRatio(bgHex, '#18120e');
    return whiteRatio >= darkRatio ? '#ffffff' : '#18120e';
  }

  function hexAlpha(hex, alpha) {
    var rgb = hexToRgb(hex);
    return 'rgba(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ', ' + alpha + ')';
  }

  function resolveEffectiveMode(settingMode, ignoreUserOverride) {
    var mode = settingMode || 'light';
    if (!ignoreUserOverride) {
      try {
        var userChoice = global.localStorage.getItem(USER_MODE_KEY);
        if (userChoice === 'light' || userChoice === 'dark' || userChoice === 'system') {
          mode = userChoice;
        }
      } catch (err) {
        // Abaikan jika localStorage tidak tersedia
      }
    }
    if (mode === 'system') {
      var prefersDark = global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches;
      return prefersDark ? 'dark' : 'light';
    }
    return mode === 'dark' ? 'dark' : 'light';
  }

  function ensureGoogleFontLoaded(pairingId) {
    var pairings = (global.BD && global.BD.defaults && global.BD.defaults.FONT_PAIRINGS) || [];
    var chosen = pairings.find(function (p) { return p.id === pairingId; }) || pairings[0];
    if (!chosen || !chosen.googleHref || !global.document) return chosen;

    var linkId = 'bd-google-font-' + chosen.id;
    if (!global.document.getElementById(linkId)) {
      var link = global.document.createElement('link');
      link.id = linkId;
      link.rel = 'stylesheet';
      link.href = chosen.googleHref;
      global.document.head.appendChild(link);
    }
    return chosen;
  }

  function applyTheme(themeConfig, options) {
    var opts = options || {};
    var targetEl = opts.targetElement || global.document.documentElement;
    var sec = global.BD.security;
    var defaults = global.BD.defaults.DEFAULT_SETTINGS.theme;
    var cfg = Object.assign({}, defaults, themeConfig || {});

    var primary = sec.isValidHexColor(cfg.primaryColor) ? cfg.primaryColor : defaults.primaryColor;
    var accent = sec.isValidHexColor(cfg.accentColor) ? cfg.accentColor : defaults.accentColor;
    var bgLight = sec.isValidHexColor(cfg.bgColor) ? cfg.bgColor : defaults.bgColor;
    var cardLight = sec.isValidHexColor(cfg.cardColor) ? cfg.cardColor : defaults.cardColor;

    var effectiveMode = resolveEffectiveMode(cfg.mode, opts.ignoreUserOverride);
    var pairing = ensureGoogleFontLoaded(cfg.fontPairing);
    var density = ['compact', 'comfortable', 'spacious'].indexOf(cfg.density) !== -1 ? cfg.density : 'comfortable';

    targetEl.setAttribute('data-theme', effectiveMode);
    targetEl.setAttribute('data-density', density);

    var bgColor = effectiveMode === 'dark' ? '#161210' : bgLight;
    var cardColor = effectiveMode === 'dark' ? '#241d19' : cardLight;
    var bgAltColor = effectiveMode === 'dark' ? '#1f1916' : mixHex(bgLight, '#2b211a', 0.045);

    var textColor = getContrastRatio(bgColor, '#2b211a') >= 4.5 ? '#2b211a' : getBestContrastText(bgColor);
    if (effectiveMode === 'dark') {
      textColor = '#f5eee6';
    }
    var mutedColor = effectiveMode === 'dark' ? '#c2b4a6' : mixHex(textColor, bgColor, 0.36);
    var borderColor = effectiveMode === 'dark' ? '#3a2f28' : mixHex(bgColor, textColor, 0.14);
    var borderStrongColor = effectiveMode === 'dark' ? '#514238' : mixHex(bgColor, textColor, 0.24);

    // Dalam mode gelap, pastikan warna primary tetap terbaca di atas latar gelap jika terlalu gelap
    var effectivePrimary = primary;
    if (effectiveMode === 'dark' && getContrastRatio(primary, bgColor) < 3.2) {
      effectivePrimary = mixHex(primary, '#ffffff', 0.38);
    }
    var primaryContrast = getBestContrastText(effectivePrimary);
    var accentContrast = getBestContrastText(accent);

    var style = targetEl.style;
    style.setProperty('--color-primary', effectivePrimary);
    style.setProperty('--color-primary-hover', mixHex(effectivePrimary, primaryContrast === '#ffffff' ? '#000000' : '#ffffff', 0.16));
    style.setProperty('--color-primary-soft', hexAlpha(effectivePrimary, effectiveMode === 'dark' ? 0.22 : 0.12));
    style.setProperty('--color-primary-contrast', primaryContrast);

    style.setProperty('--color-accent', accent);
    style.setProperty('--color-accent-hover', mixHex(accent, accentContrast === '#ffffff' ? '#000000' : '#ffffff', 0.16));
    style.setProperty('--color-accent-soft', hexAlpha(accent, effectiveMode === 'dark' ? 0.22 : 0.12));
    style.setProperty('--color-accent-contrast', accentContrast);

    style.setProperty('--color-bg', bgColor);
    style.setProperty('--color-bg-alt', bgAltColor);
    style.setProperty('--color-card', cardColor);
    style.setProperty('--color-text', textColor);
    style.setProperty('--color-text-muted', mutedColor);
    style.setProperty('--color-border', borderColor);
    style.setProperty('--color-border-strong', borderStrongColor);
    style.setProperty('--focus-ring', '0 0 0 3px ' + hexAlpha(effectivePrimary, 0.35));

    if (pairing) {
      style.setProperty('--font-display', pairing.display);
      style.setProperty('--font-body', pairing.body);
    }

    return {
      effectiveMode: effectiveMode,
      density: density,
      primaryContrastRatio: getContrastRatio(effectivePrimary, primaryContrast),
      textContrastRatio: getContrastRatio(bgColor, textColor),
      cardTextContrastRatio: getContrastRatio(cardColor, textColor),
      effectivePrimary: effectivePrimary,
      primaryContrast: primaryContrast
    };
  }

  function setUserThemeOverride(mode) {
    try {
      if (!mode || mode === 'reset') {
        global.localStorage.removeItem(USER_MODE_KEY);
      } else {
        global.localStorage.setItem(USER_MODE_KEY, mode);
      }
    } catch (err) {
      // Abaikan
    }
  }

  function getUserThemeOverride() {
    try {
      return global.localStorage.getItem(USER_MODE_KEY) || '';
    } catch (err) {
      return '';
    }
  }

  function watchSystemTheme(callback) {
    if (!global.matchMedia) return;
    if (!mediaQuery) {
      mediaQuery = global.matchMedia('(prefers-color-scheme: dark)');
    }
    var handler = function () {
      if (typeof callback === 'function') callback();
    };
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handler);
    } else if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handler);
    }
  }

  global.BD = global.BD || {};
  global.BD.theme = {
    applyTheme: applyTheme,
    getContrastRatio: getContrastRatio,
    getBestContrastText: getBestContrastText,
    resolveEffectiveMode: resolveEffectiveMode,
    setUserThemeOverride: setUserThemeOverride,
    getUserThemeOverride: getUserThemeOverride,
    watchSystemTheme: watchSystemTheme
  };
})(window);
