/**
 * Modul Galeri Kenangan & Timeline Kronologis Bani Danuri:
 * - Filter berdasarkan Tahun, Kategori, Cabang, dan Pencarian Teks
 * - Pemuatan gambar bertahap (lazy loading) + ilustrasi SVG editorial cadangan
 * - Lightbox interaktif dengan tombol panah kiri/kanan, keyboard, & gestur geser layar sentuh
 * - Fitur Suka (Likes) persisten lokal + sinkronisasi Supabase
 * - Kolom Komentar tervalidasi dengan waktu kirim mudah dibaca
 * - Formulir Unggah Foto Kenangan publik dengan kompresi browser & indikator progres
 */
(function (global) {
  'use strict';

  var stateRef = {
    items: [],
    branches: [],
    features: {},
    moderation: {},
    onDataUpdated: null,
    toast: null
  };

  var filters = {
    search: '',
    category: 'Semua',
    year: 'all',
    branchId: 'all'
  };

  var activeIndex = -1;
  var activeFilteredIds = [];
  var uploadedPhotoUrl = '';
  var touchStartX = 0;

  function makeEditorialSVG(label, bgHex, subtitle, isVideo) {
    var sec = global.BD.security;
    var safeLabel = sec.escapeHTML(label || 'ARSIP KELUARGA');
    var safeSub = sec.escapeHTML(subtitle || 'BANI DANURI');
    var safeBg = sec.isValidHexColor(bgHex) ? bgHex : '#eadbc8';
    var overlay = isVideo
      ? '<circle cx="300" cy="145" r="36" fill="#2b211a" opacity="0.72"/><polygon points="291,129 321,145 291,161" fill="#faf6f0"/>'
      : '<circle cx="255" cy="128" r="18" fill="#8c4a32" opacity="0.85"/><circle cx="300" cy="116" r="21" fill="#4d6152" opacity="0.88"/><circle cx="345" cy="128" r="18" fill="#6e5d52" opacity="0.85"/><path d="M225 190c6-24 54-24 60 0M268 190c8-30 56-30 64 0M315 190c6-24 54-24 60 0" stroke="#4d6152" stroke-width="14" stroke-linecap="round" fill="none" opacity="0.72"/>';

    return (
      '<svg viewBox="0 0 600 375" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + safeLabel + '">' +
        '<rect width="600" height="375" fill="' + safeBg + '"/>' +
        '<circle cx="300" cy="145" r="88" fill="#faf6f0" opacity="0.65"/>' +
        overlay +
        '<rect x="0" y="255" width="600" height="120" fill="#2b211a" opacity="0.06"/>' +
        '<text x="300" y="295" text-anchor="middle" font-family="Georgia, serif" font-size="22" font-weight="600" letter-spacing="2" fill="#2b211a">' + safeLabel + '</text>' +
        '<text x="300" y="325" text-anchor="middle" font-family="sans-serif" font-size="11" letter-spacing="3" fill="#6e5d52">' + safeSub + '</text>' +
      '</svg>'
    );
  }

  function getPublishedItems() {
    return (stateRef.items || []).filter(function (m) {
      return !m.status || m.status === 'published';
    });
  }

  function getFilteredItems() {
    var q = filters.search.trim().toLowerCase();
    return getPublishedItems().filter(function (m) {
      if (filters.category !== 'Semua' && m.category !== filters.category) return false;
      if (filters.year !== 'all' && String(m.event_date || '').slice(0, 4) !== filters.year) return false;
      if (filters.branchId !== 'all' && m.branch_id !== filters.branchId) return false;
      if (!q) return true;
      var hay = [m.title, m.location, m.story, m.category].join(' ').toLowerCase();
      return hay.indexOf(q) !== -1;
    }).sort(function (a, b) {
      return String(b.event_date || b.created_at || '').localeCompare(String(a.event_date || a.created_at || ''));
    });
  }

  function renderFilterOptions() {
    var sec = global.BD.security;
    var items = getPublishedItems();

    var catBar = global.document.getElementById('galleryCategoryFilter');
    if (catBar) {
      var cats = ['Semua', 'Lebaran', 'Liburan', 'Keluarga', 'Momen Spesial'];
      items.forEach(function (m) {
        if (m.category && cats.indexOf(m.category) === -1) cats.push(m.category);
      });
      catBar.innerHTML = cats.map(function (cat) {
        return '<button type="button" data-gallery-cat="' + sec.escapeHTML(cat) + '" class="pill-btn ' + (filters.category === cat ? 'pill-btn--active' : '') + '">' + sec.escapeHTML(cat) + '</button>';
      }).join('');
    }

    var yearSel = global.document.getElementById('galleryYearFilter');
    if (yearSel) {
      var years = [];
      items.forEach(function (m) {
        var y = String(m.event_date || '').slice(0, 4);
        if (/^\d{4}$/.test(y) && years.indexOf(y) === -1) years.push(y);
      });
      years.sort(function (a, b) { return b.localeCompare(a); });
      yearSel.innerHTML = '<option value="all">Semua Tahun</option>' + years.map(function (y) {
        return '<option value="' + sec.escapeHTML(y) + '">' + sec.escapeHTML(y) + '</option>';
      }).join('');
      yearSel.value = filters.year;
    }

    var branchSel = global.document.getElementById('galleryBranchFilter');
    var uploadBranchSel = global.document.getElementById('publicUploadBranchInput');
    var publishedBranches = (stateRef.branches || []).filter(function (b) { return !b.status || b.status === 'published'; });

    if (branchSel) {
      branchSel.innerHTML = '<option value="all">Semua Cabang</option>' + publishedBranches.map(function (b) {
        return '<option value="' + sec.escapeHTML(b.id) + '">' + sec.escapeHTML(b.name) + '</option>';
      }).join('');
      branchSel.value = filters.branchId;
    }
    if (uploadBranchSel) {
      uploadBranchSel.innerHTML = '<option value="">Semua / Keluarga Besar</option>' + publishedBranches.map(function (b) {
        return '<option value="' + sec.escapeHTML(b.id) + '">' + sec.escapeHTML(b.name) + '</option>';
      }).join('');
    }
  }

  function renderGrid() {
    var grid = global.document.getElementById('galleryGrid');
    var empty = global.document.getElementById('galleryEmpty');
    if (!grid) return;

    var sec = global.BD.security;
    var supa = global.BD.supabase;
    var likedMap = supa.getLikedMap();
    var filtered = getFilteredItems();
    activeFilteredIds = filtered.map(function (m) { return m.id; });

    var uploadBtn = global.document.getElementById('openPublicUploadModalBtn');
    if (uploadBtn) {
      uploadBtn.classList.toggle('is-hidden', stateRef.features.publicUpload === false);
    }

    if (!filtered.length) {
      grid.innerHTML = '';
      if (empty) empty.classList.remove('is-hidden');
      return;
    }
    if (empty) empty.classList.add('is-hidden');

    var showLikes = stateRef.features.likes !== false;
    var showComments = stateRef.features.comments !== false;

    grid.innerHTML = filtered.map(function (m) {
      var isVideo = m.media_type === 'video';
      var safeImg = sec.sanitizeURL(m.media_url, { allowRelative: true, allowDataImage: true });
      var mediaHtml = safeImg
        ? '<img src="' + sec.escapeHTML(safeImg) + '" alt="' + sec.escapeHTML(m.title) + '" loading="lazy" decoding="async" />'
        : makeEditorialSVG(m.svg_label || String(m.title || '').toUpperCase().slice(0, 18), m.palette, String(m.location || '').toUpperCase().slice(0, 28), isVideo);

      var isLiked = Boolean(likedMap[m.id]);
      var pubComments = (m.comments || []).filter(function (c) { return !c.status || c.status === 'published'; });

      var likeBtnHtml = showLikes
        ? '<button type="button" data-like-id="' + sec.escapeHTML(m.id) + '" class="reaction-btn ' + (isLiked ? 'reaction-btn--liked' : '') + '" aria-label="Suka kenangan ini">' +
            '<span>' + (isLiked ? '♥' : '♡') + '</span>' +
            '<span>' + Number(m.likes_count || 0) + '</span>' +
          '</button>'
        : '';

      var commentBtnHtml = showComments
        ? '<button type="button" data-open-comments="' + sec.escapeHTML(m.id) + '" class="reaction-btn" aria-label="Lihat komentar">' +
            '<span>💬</span>' +
            '<span>' + pubComments.length + '</span>' +
          '</button>'
        : '';

      return (
        '<article class="gallery-card">' +
          '<div class="gallery-card__media" data-open-lightbox="' + sec.escapeHTML(m.id) + '">' +
            '<span class="gallery-card__chip">' + sec.escapeHTML(isVideo ? '▶ VIDEO' : (m.category || 'Keluarga')) + '</span>' +
            mediaHtml +
          '</div>' +
          '<div class="gallery-card__body" data-open-lightbox="' + sec.escapeHTML(m.id) + '">' +
            '<p class="gallery-card__meta">' + sec.escapeHTML(sec.formatDateID(m.event_date)) + ' · ' + sec.escapeHTML(m.location || 'Keluarga') + '</p>' +
            '<h3 class="gallery-card__title">' + sec.escapeHTML(m.title) + '</h3>' +
            '<p class="gallery-card__story">' + sec.escapeHTML(m.story || '') + '</p>' +
          '</div>' +
          '<div class="gallery-card__actions">' +
            '<div class="action-group">' + likeBtnHtml + commentBtnHtml + '</div>' +
            '<button type="button" data-open-lightbox="' + sec.escapeHTML(m.id) + '" class="btn btn--ghost btn--sm">' +
              (isVideo ? 'Putar →' : 'Lihat →') +
            '</button>' +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  function renderTimeline() {
    var listEl = global.document.getElementById('timelineList');
    if (!listEl) return;
    var sec = global.BD.security;
    var sorted = getPublishedItems().sort(function (a, b) {
      return String(b.event_date || b.created_at || '').localeCompare(String(a.event_date || a.created_at || ''));
    }).slice(0, 10);

    if (!sorted.length) {
      listEl.innerHTML = '<p style="color:var(--color-text-muted);font-size:0.9rem;">Belum ada catatan kronologi kenangan.</p>';
      return;
    }

    listEl.innerHTML = sorted.map(function (m) {
      return (
        '<div class="timeline-item">' +
          '<p style="font-size:0.74rem;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--color-primary);margin:0 0 0.25rem;">' +
            sec.escapeHTML(sec.formatDateID(m.event_date)) + ' · ' + sec.escapeHTML(m.media_type === 'video' ? 'Video' : (m.category || 'Keluarga')) +
          '</p>' +
          '<button type="button" data-open-lightbox="' + sec.escapeHTML(m.id) + '" style="background:none;border:0;padding:0;text-align:left;cursor:pointer;font-family:var(--font-display);font-size:1.2rem;font-weight:700;color:var(--color-text);">' +
            sec.escapeHTML(m.title) +
          '</button>' +
          '<p style="font-size:0.82rem;color:var(--color-text-muted);margin:0.2rem 0 0;">' + sec.escapeHTML(m.location || '') + '</p>' +
          '<p style="font-size:0.88rem;color:var(--color-text-muted);margin:0.35rem 0 0;">' + sec.escapeHTML(m.story || '') + '</p>' +
        '</div>'
      );
    }).join('');
  }

  function renderLightboxCurrent(scrollToComments) {
    var sec = global.BD.security;
    var supa = global.BD.supabase;
    var id = activeFilteredIds[activeIndex];
    var item = getPublishedItems().find(function (m) { return m.id === id; });
    if (!item) return;

    sec.setText(global.document.getElementById('lightboxCategory'), item.media_type === 'video' ? 'Video Kenangan' : (item.category || 'Keluarga'));
    sec.setText(global.document.getElementById('lightboxTitle'), item.title);
    sec.setText(global.document.getElementById('lightboxMeta'), sec.formatDateID(item.event_date) + ' · ' + (item.location || 'Bani Danuri'));
    sec.setText(global.document.getElementById('lightboxStory'), item.story || '');
    sec.setText(global.document.getElementById('lightboxCounter'), (activeIndex + 1) + ' / ' + activeFilteredIds.length);

    var mediaBox = global.document.getElementById('lightboxMediaContent');
    var safeImg = sec.sanitizeURL(item.media_url, { allowRelative: true, allowDataImage: true });
    var safeVid = sec.sanitizeURL(item.video_url, { allowRelative: true });
    var ytEmbed = sec.getYouTubeEmbedUrl(safeVid);

    if (item.media_type === 'video' && safeVid) {
      if (ytEmbed) {
        mediaBox.innerHTML = '<iframe src="' + sec.escapeHTML(ytEmbed) + '" title="' + sec.escapeHTML(item.title) + '" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>';
      } else {
        mediaBox.innerHTML = '<video src="' + sec.escapeHTML(safeVid) + '" controls playsinline></video>';
      }
    } else if (safeImg) {
      mediaBox.innerHTML = '<img src="' + sec.escapeHTML(safeImg) + '" alt="' + sec.escapeHTML(item.title) + '" />';
    } else {
      mediaBox.innerHTML = makeEditorialSVG(item.svg_label || String(item.title || '').toUpperCase().slice(0, 18), item.palette, String(item.location || '').toUpperCase().slice(0, 28), item.media_type === 'video');
    }

    var likeBtn = global.document.getElementById('lightboxLikeBtn');
    var likedMap = supa.getLikedMap();
    var isLiked = Boolean(likedMap[item.id]);
    if (likeBtn) {
      likeBtn.classList.toggle('is-hidden', stateRef.features.likes === false);
      likeBtn.classList.toggle('reaction-btn--liked', isLiked);
      likeBtn.innerHTML = '<span>' + (isLiked ? '♥' : '♡') + '</span> <span>' + Number(item.likes_count || 0) + ' Suka</span>';
    }

    var commSection = global.document.getElementById('lightboxCommentsSection');
    if (commSection) {
      commSection.classList.toggle('is-hidden', stateRef.features.comments === false);
    }
    renderLightboxComments(item);

    if (scrollToComments && commSection) {
      setTimeout(function () {
        commSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
  }

  function renderLightboxComments(item) {
    var sec = global.BD.security;
    var listEl = global.document.getElementById('lightboxCommentsList');
    var countEl = global.document.getElementById('lightboxCommentCount');
    var pubComments = (item.comments || []).filter(function (c) { return !c.status || c.status === 'published'; });

    if (countEl) countEl.textContent = String(pubComments.length);
    if (!listEl) return;

    if (!pubComments.length) {
      listEl.innerHTML = '<p style="font-size:0.86rem;color:var(--color-text-muted);font-style:italic;margin:0;">Belum ada komentar. Jadilah yang pertama menulis pesan hangat.</p>';
      return;
    }

    listEl.innerHTML = pubComments.map(function (c) {
      return (
        '<div class="comment-item">' +
          '<div class="comment-item__head">' +
            '<span class="comment-item__author">' + sec.escapeHTML(c.author_name || 'Keluarga') + '</span>' +
            '<span class="comment-item__time">' + sec.escapeHTML(sec.relativeTimeID(c.created_at)) + '</span>' +
          '</div>' +
          '<p class="comment-item__text">' + sec.escapeHTML(c.comment_text || '') + '</p>' +
        '</div>'
      );
    }).join('');
  }

  function openLightbox(memoryId, scrollToComments) {
    var idx = activeFilteredIds.indexOf(memoryId);
    if (idx === -1) {
      activeFilteredIds = getPublishedItems().map(function (m) { return m.id; });
      idx = activeFilteredIds.indexOf(memoryId);
    }
    if (idx === -1) return;
    activeIndex = idx;
    var modal = global.document.getElementById('lightboxModal');
    if (!modal) return;
    renderLightboxCurrent(scrollToComments);
    modal.classList.remove('is-hidden');
  }

  function closeLightbox() {
    var modal = global.document.getElementById('lightboxModal');
    var mediaBox = global.document.getElementById('lightboxMediaContent');
    if (mediaBox) mediaBox.innerHTML = '';
    if (modal) modal.classList.add('is-hidden');
  }

  function stepLightbox(delta) {
    if (!activeFilteredIds.length) return;
    activeIndex = (activeIndex + delta + activeFilteredIds.length) % activeFilteredIds.length;
    renderLightboxCurrent(false);
  }

  async function toggleLike(memoryId) {
    if (stateRef.features.likes === false) return;
    var item = stateRef.items.find(function (m) { return m.id === memoryId; });
    if (!item) return;

    var supa = global.BD.supabase;
    var likedMap = supa.getLikedMap();
    var currentlyLiked = Boolean(likedMap[memoryId]);
    var nextLiked = !currentlyLiked;
    var nextCount = Math.max(0, Number(item.likes_count || 0) + (nextLiked ? 1 : -1));

    item.likes_count = nextCount;
    supa.setLikedState(memoryId, nextLiked);

    var client = supa.getClient();
    if (client && supa.getStatus().online) {
      try {
        var token = supa.getVisitorToken();
        if (nextLiked) {
          await client.from('gallery_likes').insert({ gallery_item_id: memoryId, visitor_token: token });
        } else {
          await client.from('gallery_likes').delete().eq('gallery_item_id', memoryId).eq('visitor_token', token);
        }
        await client.from('gallery_items').update({ likes_count: nextCount }).eq('id', memoryId);
      } catch (err) {
        // State lokal tetap terjaga bila offline atau policy menolak
      }
    } else {
      var store = supa.readLocalStore();
      var localItem = store.gallery.find(function (g) { return g.id === memoryId; });
      if (localItem) {
        localItem.likes_count = nextCount;
        supa.writeLocalStore(store);
      }
    }

    renderGrid();
    if (!global.document.getElementById('lightboxModal').classList.contains('is-hidden')) {
      renderLightboxCurrent(false);
    }
  }

  async function submitComment(memoryId, author, text) {
    var sec = global.BD.security;
    var supa = global.BD.supabase;
    var cleanAuthor = sec.safeText(author, 80);
    var cleanText = sec.safeText(text, 600);

    if (cleanAuthor.length < 2) {
      throw new Error('Nama pengirim minimal 2 huruf.');
    }
    if (cleanText.length < 3) {
      throw new Error('Isi komentar minimal 3 karakter.');
    }

    var isModerated = stateRef.moderation.comments === 'pending';
    var nextStatus = isModerated ? 'pending' : 'published';
    var commentRow = {
      id: 'c-' + Date.now(),
      gallery_item_id: memoryId,
      author_name: cleanAuthor,
      comment_text: cleanText,
      status: nextStatus,
      created_at: new Date().toISOString()
    };

    var client = supa.getClient();
    if (client && supa.getStatus().online) {
      var res = await client.from('gallery_comments').insert({
        gallery_item_id: memoryId,
        author_name: cleanAuthor,
        comment_text: cleanText,
        status: nextStatus
      });
      if (res.error) throw new Error(supa.classifyDataError(res.error));
    } else {
      var store = supa.readLocalStore();
      var target = store.gallery.find(function (g) { return g.id === memoryId; });
      if (target) {
        target.comments = target.comments || [];
        target.comments.push(commentRow);
        supa.writeLocalStore(store);
      }
    }

    if (typeof stateRef.onDataUpdated === 'function') {
      await stateRef.onDataUpdated();
    }
    return { status: nextStatus };
  }

  async function submitPublicPhoto(formValues) {
    var sec = global.BD.security;
    var supa = global.BD.supabase;
    var isModerated = stateRef.moderation.gallery !== 'published';
    var nextStatus = isModerated ? 'pending' : 'published';

    var record = {
      id: 'm-' + Date.now(),
      title: sec.safeText(formValues.title, 120),
      event_date: formValues.date || new Date().toISOString().slice(0, 10),
      category: sec.safeText(formValues.category || 'Keluarga', 40),
      branch_id: formValues.branchId || null,
      location: sec.safeText(formValues.location || 'Keluarga Besar', 120),
      media_type: 'photo',
      media_url: uploadedPhotoUrl,
      video_url: '',
      palette: '#eadbc8',
      svg_label: sec.safeText(formValues.title, 18).toUpperCase(),
      story: sec.safeText(formValues.story, 1200),
      likes_count: 0,
      status: nextStatus,
      created_at: new Date().toISOString(),
      comments: []
    };

    var client = supa.getClient();
    if (client && supa.getStatus().online) {
      var res = await client.from('gallery_items').insert({
        title: record.title,
        event_date: record.event_date,
        category: record.category,
        branch_id: record.branch_id,
        location: record.location,
        media_type: 'photo',
        media_url: record.media_url,
        story: record.story,
        status: nextStatus
      });
      if (res.error) throw new Error(supa.classifyDataError(res.error));
    } else {
      var store = supa.readLocalStore();
      store.gallery.unshift(record);
      supa.writeLocalStore(store);
    }

    if (typeof stateRef.onDataUpdated === 'function') {
      await stateRef.onDataUpdated();
    }
    return { status: nextStatus };
  }

  function render(payload) {
    if (payload) {
      stateRef.items = payload.gallery || [];
      stateRef.branches = payload.branches || [];
      stateRef.features = payload.features || {};
      stateRef.moderation = payload.moderation || {};
    }
    renderFilterOptions();
    renderGrid();
    renderTimeline();
  }

  function bindEvents(options) {
    stateRef.onDataUpdated = options.onDataUpdated;
    stateRef.toast = options.toast || function () {};
    var doc = global.document;
    if (doc.body.dataset.galleryBound === '1') return;
    doc.body.dataset.galleryBound = '1';

    var searchInput = doc.getElementById('gallerySearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', function (e) {
        filters.search = e.target.value;
        renderGrid();
      });
    }

    var yearSel = doc.getElementById('galleryYearFilter');
    if (yearSel) {
      yearSel.addEventListener('change', function (e) {
        filters.year = e.target.value || 'all';
        renderGrid();
      });
    }

    var branchSel = doc.getElementById('galleryBranchFilter');
    if (branchSel) {
      branchSel.addEventListener('change', function (e) {
        filters.branchId = e.target.value || 'all';
        renderGrid();
      });
    }

    var catBar = doc.getElementById('galleryCategoryFilter');
    if (catBar) {
      catBar.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-gallery-cat]');
        if (!btn) return;
        filters.category = btn.dataset.galleryCat || 'Semua';
        renderFilterOptions();
        renderGrid();
      });
    }

    doc.addEventListener('click', function (e) {
      var likeBtn = e.target.closest('[data-like-id]');
      if (likeBtn) {
        toggleLike(likeBtn.dataset.likeId);
        return;
      }
      var commOpen = e.target.closest('[data-open-comments]');
      if (commOpen) {
        openLightbox(commOpen.dataset.openComments, true);
        return;
      }
      var lbOpen = e.target.closest('[data-open-lightbox]');
      if (lbOpen) {
        openLightbox(lbOpen.dataset.openLightbox, false);
      }
    });

    var lbModal = doc.getElementById('lightboxModal');
    var closeLb = doc.getElementById('closeLightboxBtn');
    var prevLb = doc.getElementById('lightboxPrevBtn');
    var nextLb = doc.getElementById('lightboxNextBtn');
    var lbLike = doc.getElementById('lightboxLikeBtn');
    var stage = doc.getElementById('lightboxStage');

    if (closeLb) closeLb.addEventListener('click', closeLightbox);
    if (lbModal) {
      lbModal.addEventListener('click', function (e) {
        if (e.target === lbModal) closeLightbox();
      });
    }
    if (prevLb) prevLb.addEventListener('click', function () { stepLightbox(-1); });
    if (nextLb) nextLb.addEventListener('click', function () { stepLightbox(1); });
    if (lbLike) {
      lbLike.addEventListener('click', function () {
        var id = activeFilteredIds[activeIndex];
        if (id) toggleLike(id);
      });
    }

    if (stage) {
      stage.addEventListener('touchstart', function (e) {
        if (e.changedTouches && e.changedTouches[0]) {
          touchStartX = e.changedTouches[0].screenX;
        }
      }, { passive: true });
      stage.addEventListener('touchend', function (e) {
        if (!e.changedTouches || !e.changedTouches[0]) return;
        var diff = e.changedTouches[0].screenX - touchStartX;
        if (Math.abs(diff) > 45) {
          stepLightbox(diff < 0 ? 1 : -1);
        }
      }, { passive: true });
    }

    doc.addEventListener('keydown', function (e) {
      if (!lbModal || lbModal.classList.contains('is-hidden')) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') stepLightbox(-1);
      if (e.key === 'ArrowRight') stepLightbox(1);
    });

    var commForm = doc.getElementById('lightboxCommentForm');
    if (commForm) {
      commForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var id = activeFilteredIds[activeIndex];
        if (!id) return;
        var authorInput = doc.getElementById('lightboxCommentAuthor');
        var textInput = doc.getElementById('lightboxCommentText');
        try {
          var res = await submitComment(id, authorInput.value, textInput.value);
          authorInput.value = '';
          textInput.value = '';
          renderLightboxCurrent(false);
          stateRef.toast(
            res.status === 'pending'
              ? 'Komentar terkirim dan menunggu moderasi admin.'
              : 'Komentar berhasil ditambahkan.'
          );
        } catch (err) {
          stateRef.toast(err.message || 'Komentar tidak valid.');
        }
      });
    }

    var uploadModal = doc.getElementById('publicUploadModal');
    var openUploadBtn = doc.getElementById('openPublicUploadModalBtn');
    var closeUploadBtn = doc.getElementById('closePublicUploadModalBtn');
    var cancelUploadBtn = doc.getElementById('cancelPublicUploadBtn');
    var uploadPhotoInput = doc.getElementById('publicUploadPhotoInput');
    var uploadForm = doc.getElementById('publicUploadForm');

    function closeUpload() {
      if (uploadModal) uploadModal.classList.add('is-hidden');
    }
    if (openUploadBtn) {
      openUploadBtn.addEventListener('click', function () {
        if (stateRef.features.publicUpload === false) return;
        uploadedPhotoUrl = '';
        doc.getElementById('publicUploadDateInput').value = new Date().toISOString().slice(0, 10);
        doc.getElementById('publicUploadPreviewBox').classList.add('is-hidden');
        doc.getElementById('publicUploadProgressWrap').classList.add('is-hidden');
        doc.getElementById('publicUploadProgressFill').style.width = '0%';
        uploadModal.classList.remove('is-hidden');
      });
    }
    if (closeUploadBtn) closeUploadBtn.addEventListener('click', closeUpload);
    if (cancelUploadBtn) cancelUploadBtn.addEventListener('click', closeUpload);
    if (uploadModal) {
      uploadModal.addEventListener('click', function (e) {
        if (e.target === uploadModal) closeUpload();
      });
    }

    if (uploadPhotoInput) {
      uploadPhotoInput.addEventListener('change', async function (e) {
        var file = e.target.files[0];
        if (!file) return;
        var wrap = doc.getElementById('publicUploadProgressWrap');
        var fill = doc.getElementById('publicUploadProgressFill');
        var statusTxt = doc.getElementById('publicUploadProgressLabel');
        var previewBox = doc.getElementById('publicUploadPreviewBox');
        var previewImg = doc.getElementById('publicUploadPreviewImg');

        wrap.classList.remove('is-hidden');
        statusTxt.textContent = 'Mengompresi & memproses foto...';

        try {
          var res = await global.BD.images.uploadOrFallback(file, {
            folder: 'gallery',
            maxDimension: 1280,
            quality: 0.78,
            onProgress: function (p) { fill.style.width = p + '%'; }
          });
          uploadedPhotoUrl = res.url;
          previewImg.src = uploadedPhotoUrl;
          previewBox.classList.remove('is-hidden');
          statusTxt.textContent = 'Foto siap dikirim (' + (res.storedIn === 'supabase-storage' ? 'Storage' : 'Kompresi Lokal') + ').';
        } catch (err) {
          statusTxt.textContent = err.message || 'Gagal memproses foto.';
          stateRef.toast(err.message || 'Gagal memproses foto.');
        }
        e.target.value = '';
      });
    }

    if (uploadForm) {
      uploadForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        if (!uploadedPhotoUrl) {
          stateRef.toast('Pilih foto kenangan terlebih dahulu sebelum mengirim.');
          return;
        }
        var title = global.BD.security.safeText(doc.getElementById('publicUploadTitleInput').value, 120);
        var story = global.BD.security.safeText(doc.getElementById('publicUploadStoryInput').value, 1200);
        if (!title || !story) {
          stateRef.toast('Judul dan cerita kenangan wajib diisi.');
          return;
        }
        var submitBtn = doc.getElementById('publicUploadSubmitBtn');
        submitBtn.disabled = true;
        try {
          var res = await submitPublicPhoto({
            title: title,
            date: doc.getElementById('publicUploadDateInput').value,
            category: doc.getElementById('publicUploadCategoryInput').value,
            branchId: doc.getElementById('publicUploadBranchInput').value,
            location: doc.getElementById('publicUploadLocationInput').value,
            story: story
          });
          uploadForm.reset();
          uploadedPhotoUrl = '';
          closeUpload();
          stateRef.toast(
            res.status === 'pending'
              ? 'Foto berhasil diunggah dan masuk antrean persetujuan admin.'
              : 'Foto kenangan berhasil ditayangkan di galeri.'
          );
        } catch (err) {
          stateRef.toast(err.message || 'Gagal mengunggah foto kenangan.');
        } finally {
          submitBtn.disabled = false;
        }
      });
    }
  }

  global.BD = global.BD || {};
  global.BD.gallery = {
    render: render,
    bind: bindEvents,
    makeEditorialSVG: makeEditorialSVG
  };
})(window);
