/**
 * Utilitas gambar:
 * - Kompresi foto otomatis di browser via HTML5 Canvas ke WebP/JPEG ringan
 * - Pembuatan pratinjau lokal
 * - Penanganan logo SVG (disanitasi) & PNG/JPEG/WebP
 * - Unggah ke Supabase Storage bucket `bani-danuri-media` dengan fallback DataURL
 */
(function (global) {
  'use strict';

  function supportsWebP() {
    try {
      var canvas = global.document.createElement('canvas');
      return canvas.toDataURL('image/webp').indexOf('data:image/webp') === 0;
    } catch (err) {
      return false;
    }
  }

  function compressImageToBlob(file, options) {
    var opts = options || {};
    var maxDimension = opts.maxDimension || 1280;
    var quality = typeof opts.quality === 'number' ? opts.quality : 0.8;
    var onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : function () {};

    return new Promise(function (resolve, reject) {
      var check = global.BD.security.validateImageFile(file, { allowSvg: false });
      if (!check.ok) {
        reject(new Error(check.message));
        return;
      }

      onProgress(15);
      var reader = new FileReader();
      reader.onerror = function () {
        reject(new Error('Gagal membaca file gambar dari perangkat.'));
      };
      reader.onload = function (ev) {
        onProgress(40);
        var img = new Image();
        img.onerror = function () {
          reject(new Error('File gambar tidak dapat diproses atau rusak.'));
        };
        img.onload = function () {
          var width = img.naturalWidth || img.width;
          var height = img.naturalHeight || img.height;

          if (width > maxDimension || height > maxDimension) {
            if (width >= height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }

          var canvas = global.document.createElement('canvas');
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          var ctx = canvas.getContext('2d');

          var useWebP = !opts.forceJpeg && supportsWebP();
          var outputMime = useWebP ? 'image/webp' : 'image/jpeg';

          if (!opts.preserveAlpha) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          onProgress(70);

          var dataUrl = canvas.toDataURL(outputMime, quality);
          if (typeof canvas.toBlob === 'function') {
            canvas.toBlob(function (blob) {
              onProgress(90);
              resolve({
                blob: blob,
                dataUrl: dataUrl,
                mime: outputMime,
                extension: outputMime === 'image/webp' ? 'webp' : 'jpg',
                width: canvas.width,
                height: canvas.height
              });
            }, outputMime, quality);
          } else {
            onProgress(90);
            resolve({
              blob: null,
              dataUrl: dataUrl,
              mime: outputMime,
              extension: 'jpg',
              width: canvas.width,
              height: canvas.height
            });
          }
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function processLogoFile(file) {
    return new Promise(function (resolve, reject) {
      var check = global.BD.security.validateImageFile(file, { allowSvg: true, maxBytes: 3 * 1024 * 1024 });
      if (!check.ok) {
        reject(new Error(check.message));
        return;
      }

      if (check.isSvg) {
        var textReader = new FileReader();
        textReader.onerror = function () { reject(new Error('Gagal membaca file SVG.')); };
        textReader.onload = function (ev) {
          var cleanSvg = global.BD.security.sanitizeSvgMarkup(ev.target.result);
          if (!cleanSvg) {
            reject(new Error('File SVG tidak valid atau mengandung elemen berbahaya.'));
            return;
          }
          var encoded = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(cleanSvg);
          resolve({ dataUrl: encoded, mime: 'image/svg+xml', extension: 'svg', blob: new Blob([cleanSvg], { type: 'image/svg+xml' }) });
        };
        textReader.readAsText(file, 'UTF-8');
        return;
      }

      compressImageToBlob(file, { maxDimension: 420, quality: 0.85, preserveAlpha: true })
        .then(resolve)
        .catch(reject);
    });
  }

  async function uploadOrFallback(file, options) {
    var opts = options || {};
    var folder = String(opts.folder || 'uploads').replace(/[^a-z0-9/_-]/gi, '');
    var onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : function () {};

    var compressed = opts.isLogo
      ? await processLogoFile(file)
      : await compressImageToBlob(file, {
          maxDimension: opts.maxDimension || 1280,
          quality: opts.quality || 0.78,
          onProgress: onProgress
        });

    var supa = global.BD.supabase;
    var client = supa.getClient();
    if (client && compressed.blob) {
      try {
        var bucket = supa.getConfig().bucket;
        var fileName = folder + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + compressed.extension;
        var upRes = await client.storage.from(bucket).upload(fileName, compressed.blob, {
          contentType: compressed.mime,
          upsert: false
        });
        if (!upRes.error) {
          var pubRes = client.storage.from(bucket).getPublicUrl(fileName);
          onProgress(100);
          return {
            url: (pubRes && pubRes.data && pubRes.data.publicUrl) ? pubRes.data.publicUrl : compressed.dataUrl,
            storagePath: fileName,
            storedIn: 'supabase-storage'
          };
        }
      } catch (err) {
        // Fallback aman ke DataURL bila Storage belum aktif atau luring
      }
    }

    onProgress(100);
    return {
      url: compressed.dataUrl,
      storagePath: '',
      storedIn: 'local-dataurl'
    };
  }

  function renderAvatarContent(containerEl, photoUrl, fallbackText, altText) {
    if (!containerEl) return;
    var sec = global.BD.security;
    var safeSrc = sec.sanitizeURL(photoUrl, { allowRelative: true, allowDataImage: true, allowDataSvg: true });
    containerEl.innerHTML = '';
    if (safeSrc) {
      var img = global.document.createElement('img');
      img.src = safeSrc;
      img.alt = sec.safeText(altText || fallbackText || 'Foto Bani Danuri', 80);
      img.loading = 'lazy';
      img.onerror = function () {
        containerEl.innerHTML = '';
        containerEl.textContent = sec.getInitials(fallbackText || 'BD');
      };
      containerEl.appendChild(img);
    } else {
      containerEl.textContent = sec.getInitials(fallbackText || 'BD');
    }
  }

  global.BD = global.BD || {};
  global.BD.images = {
    compressImageToBlob: compressImageToBlob,
    processLogoFile: processLogoFile,
    uploadOrFallback: uploadOrFallback,
    renderAvatarContent: renderAvatarContent
  };
})(window);
