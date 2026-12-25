/**
 * Modul Papan Pengumuman & Agenda Keluarga Bani Danuri.
 */
(function (global) {
  'use strict';

  var activeCategory = 'Semua';

  function renderAnnouncements(items) {
    var sec = global.BD.security;
    var filterBar = global.document.getElementById('announcementsFilterBar');
    var grid = global.document.getElementById('announcementsGrid');
    var empty = global.document.getElementById('announcementsEmpty');
    if (!grid) return;

    var published = (items || []).filter(function (a) {
      return !a.status || a.status === 'published';
    });

    var categories = ['Semua'];
    published.forEach(function (a) {
      var cat = sec.safeText(a.category || 'Agenda', 40);
      if (cat && categories.indexOf(cat) === -1) categories.push(cat);
    });

    if (filterBar) {
      filterBar.innerHTML = categories.map(function (cat) {
        var isActive = activeCategory === cat;
        return '<button type="button" data-ann-cat="' + sec.escapeHTML(cat) + '" class="pill-btn ' + (isActive ? 'pill-btn--active' : '') + '">' + sec.escapeHTML(cat) + '</button>';
      }).join('');
    }

    var filtered = published.filter(function (a) {
      return activeCategory === 'Semua' || (a.category || 'Agenda') === activeCategory;
    }).sort(function (a, b) {
      if (Boolean(a.is_pinned) !== Boolean(b.is_pinned)) {
        return a.is_pinned ? -1 : 1;
      }
      return String(b.event_date || b.created_at || '').localeCompare(String(a.event_date || a.created_at || ''));
    });

    if (!filtered.length) {
      grid.innerHTML = '';
      if (empty) empty.classList.remove('is-hidden');
      return;
    }
    if (empty) empty.classList.add('is-hidden');

    grid.innerHTML = filtered.map(function (a) {
      var pinnedBadge = a.is_pinned ? '<span class="badge">Disematkan</span>' : '';
      var catLabel = sec.safeText(a.category || 'Agenda', 40);
      var dateLabel = a.event_date ? sec.formatDateID(a.event_date) : sec.formatDateID(a.created_at);
      var locHtml = a.location ? '<span>📍 ' + sec.escapeHTML(a.location) + '</span>' : '';

      return (
        '<article class="announcement-card ' + (a.is_pinned ? 'announcement-card--pinned' : '') + '">' +
          '<div class="announcement-card__top">' +
            '<div style="display:flex;gap:0.4rem;flex-wrap:wrap;align-items:center;">' +
              pinnedBadge +
              '<span class="badge badge--accent">' + sec.escapeHTML(catLabel) + '</span>' +
            '</div>' +
            '<span class="announcement-card__date">' + sec.escapeHTML(dateLabel) + '</span>' +
          '</div>' +
          '<h3 class="announcement-card__title">' + sec.escapeHTML(a.title) + '</h3>' +
          (locHtml ? '<div class="announcement-card__meta">' + locHtml + '</div>' : '') +
          '<p class="announcement-card__body">' + sec.escapeHTML(a.content) + '</p>' +
        '</article>'
      );
    }).join('');
  }

  function bindAnnouncementEvents(getItemsFn) {
    var filterBar = global.document.getElementById('announcementsFilterBar');
    if (!filterBar || filterBar.dataset.bound === '1') return;
    filterBar.dataset.bound = '1';
    filterBar.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-ann-cat]');
      if (!btn) return;
      activeCategory = btn.dataset.annCat || 'Semua';
      renderAnnouncements(getItemsFn());
    });
  }

  global.BD = global.BD || {};
  global.BD.announcements = {
    render: renderAnnouncements,
    bind: bindAnnouncementEvents
  };
})(window);
