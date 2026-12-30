/**
 * Utilitas keamanan klien: sanitasi XSS, validasi URL, validasi unggahan file & SVG,
 * serta pemeriksaan struktur JSON cadangan.
 */
(function (global) {
  'use strict';

  var ALLOWED_IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];
  var MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB sebelum kompresi di browser

  function escapeHTML(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      }[ch];
    });
  }

  function safeText(value, maxLen) {
    var cleaned = String(value == null ? '' : value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
    if (typeof maxLen === 'number' && maxLen > 0 && cleaned.length > maxLen) {
      return cleaned.slice(0, maxLen);
    }
    return cleaned;
  }

  function setText(el, value) {
    if (!el) return;
    el.textContent = String(value == null ? '' : value);
  }

  function sanitizeURL(rawUrl, options) {
    var opts = options || {};
    var str = String(rawUrl || '').trim();
    if (!str) return '';

    if (opts.allowRelative && (str.startsWith('/') || str.startsWith('./') || str.startsWith('../') || str.startsWith('#'))) {
      return str;
    }

    if (opts.allowDataImage && /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(str)) {
      return str;
    }

    if (opts.allowDataSvg && /^data:image\/svg\+xml(;charset=utf-8)?,/i.test(str)) {
      return str;
    }

    try {
      var parsed = new URL(str, global.location ? global.location.origin : 'https://bani-danuri.vercel.app');
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.href;
      }
    } catch (err) {
      return '';
    }
    return '';
  }

  function isValidHexColor(value) {
    return /^#[0-9a-fA-F]{6}$/.test(String(value || '').trim());
  }

  function validateImageFile(file, options) {
    var opts = options || {};
    var allowSvg = Boolean(opts.allowSvg);
    var maxBytes = opts.maxBytes || MAX_UPLOAD_BYTES;

    if (!file || typeof file !== 'object') {
      return { ok: false, message: 'Tidak ada file yang dipilih.' };
    }

    var mime = String(file.type || '').toLowerCase();
    var name = String(file.name || '').toLowerCase();
    var validMime = ALLOWED_IMAGE_MIME.indexOf(mime) !== -1 || (!mime && /\.(jpe?g|png|webp|svg)$/i.test(name));

    if (!validMime) {
      return { ok: false, message: 'Format gambar harus JPEG, PNG, atau WebP' + (allowSvg ? ' / SVG.' : '.') };
    }

    if ((mime === 'image/svg+xml' || /\.svg$/i.test(name)) && !allowSvg) {
      return { ok: false, message: 'Unggahan foto hanya mendukung JPEG, PNG, atau WebP.' };
    }

    if (file.size > maxBytes) {
      var mb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
      return { ok: false, message: 'Ukuran file terlalu besar (maksimal ' + mb + ' MB sebelum kompresi).' };
    }

    return { ok: true, isSvg: mime === 'image/svg+xml' || /\.svg$/i.test(name) };
  }

  function sanitizeSvgMarkup(svgText) {
    var text = String(svgText || '').trim();
    if (!text || !/<svg[\s>]/i.test(text)) {
      return '';
    }
    try {
      var parser = new DOMParser();
      var doc = parser.parseFromString(text, 'image/svg+xml');
      var parseErr = doc.querySelector('parsererror');
      if (parseErr) return '';
      var root = doc.documentElement;
      if (!root || root.tagName.toLowerCase() !== 'svg') return '';

      var blocked = root.querySelectorAll('script, foreignObject, iframe, object, embed, link, meta');
      blocked.forEach(function (node) {
        node.remove();
      });

      var allEls = root.querySelectorAll('*');
      allEls.forEach(function (el) {
        Array.from(el.attributes).forEach(function (attr) {
          var attrName = attr.name.toLowerCase();
          var attrVal = String(attr.value || '').trim().toLowerCase();
          if (attrName.startsWith('on')) {
            el.removeAttribute(attr.name);
          } else if ((attrName === 'href' || attrName === 'xlink:href') && (attrVal.startsWith('javascript:') || attrVal.startsWith('data:text'))) {
            el.removeAttribute(attr.name);
          }
        });
      });

      return new XMLSerializer().serializeToString(root);
    } catch (err) {
      return '';
    }
  }

  function getYouTubeEmbedUrl(url) {
    var safe = sanitizeURL(url);
    if (!safe) return '';
    var match = safe.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/);
    return match ? 'https://www.youtube-nocookie.com/embed/' + match[1] : '';
  }

  function getInitials(name) {
    var raw = safeText(name, 80);
    if (!raw) return 'BD';
    var words = raw.split(/\s+/).filter(Boolean);
    if (!words.length) return 'BD';
    if (words.length === 1 && words[0].length <= 3 && /^[A-Za-z0-9]+$/.test(words[0])) {
      return words[0].toUpperCase();
    }
    return words.slice(0, 2).map(function (w) {
      return w.charAt(0).toUpperCase();
    }).join('');
  }

  function formatDateID(value) {
    var str = String(value || '').trim();
    if (!str) return '-';
    try {
      var date = str.length === 10 ? new Date(str + 'T00:00:00') : new Date(str);
      if (isNaN(date.getTime())) return str;
      return date.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch (err) {
      return str;
    }
  }

  function formatDateTimeID(value) {
    var str = String(value || '').trim();
    if (!str) return '-';
    try {
      var date = new Date(str);
      if (isNaN(date.getTime())) return str;
      return date.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (err) {
      return str;
    }
  }

  function relativeTimeID(value) {
    try {
      var date = new Date(value);
      if (isNaN(date.getTime())) return formatDateID(value);
      var diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
      if (diffSec < 60) return 'Baru saja';
      var diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return diffMin + ' menit lalu';
      var diffHr = Math.floor(diffMin / 60);
      if (diffHr < 24) return diffHr + ' jam lalu';
      var diffDay = Math.floor(diffHr / 24);
      if (diffDay < 14) return diffDay + ' hari lalu';
      return formatDateID(value);
    } catch (err) {
      return formatDateID(value);
    }
  }

  function validateJSONBackup(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { ok: false, message: 'Format file JSON tidak valid (harus berupa objek cadangan).' };
    }
    if (!payload.settings || typeof payload.settings !== 'object') {
      return { ok: false, message: 'Objek "settings" tidak ditemukan di dalam file cadangan.' };
    }
    var listKeys = ['branches', 'members', 'gallery', 'announcements'];
    for (var i = 0; i < listKeys.length; i += 1) {
      var k = listKeys[i];
      if (!Array.isArray(payload[k])) {
        return { ok: false, message: 'Data "' + k + '" tidak valid atau bukan daftar (array).' };
      }
    }
    return {
      ok: true,
      summary: {
        branches: payload.branches.length,
        members: payload.members.length,
        gallery: payload.gallery.length,
        announcements: payload.announcements.length
      }
    };
  }

  global.BD = global.BD || {};
  global.BD.security = {
    escapeHTML: escapeHTML,
    safeText: safeText,
    setText: setText,
    sanitizeURL: sanitizeURL,
    isValidHexColor: isValidHexColor,
    validateImageFile: validateImageFile,
    sanitizeSvgMarkup: sanitizeSvgMarkup,
    getYouTubeEmbedUrl: getYouTubeEmbedUrl,
    getInitials: getInitials,
    formatDateID: formatDateID,
    formatDateTimeID: formatDateTimeID,
    relativeTimeID: relativeTimeID,
    validateJSONBackup: validateJSONBackup
  };
})(window);
