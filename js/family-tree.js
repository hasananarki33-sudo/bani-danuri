/**
 * Modul Silsilah & Cabang Keluarga Interaktif Bani Danuri:
 * - Kartu cabang keluarga dengan foto profil / avatar inisial cadangan
 * - Silsilah lintas generasi dengan garis penghubung antar generasi
 * - Pencarian langsung nama anggota/cabang, filter cabang & filter generasi
 * - Modal detail profil lengkap anggota
 * - Pengajuan pembaruan cabang atau anggota beserta unggah foto terkompresi
 */
(function (global) {
  'use strict';

  var stateRef = {
    branches: [],
    members: [],
    features: {},
    moderation: {},
    onDataUpdated: null,
    toast: null
  };

  var filters = {
    search: '',
    branchId: 'all',
    generation: 'all',
    viewMode: 'both' // 'both' | 'tree' | 'branches'
  };

  var pendingBranchPhotoUrl = '';
  var pendingMemberPhotoUrl = '';

  function getBranchName(branchId) {
    var b = stateRef.branches.find(function (item) { return item.id === branchId; });
    return b ? b.name : 'Keluarga Besar';
  }

  function getMemberName(memberId) {
    if (!memberId) return '';
    var m = stateRef.members.find(function (item) { return item.id === memberId; });
    return m ? m.full_name : '';
  }

  function renderBranchFilterOptions() {
    var select = global.document.getElementById('treeBranchFilter');
    if (!select) return;
    var current = filters.branchId;
    var sec = global.BD.security;
    var html = '<option value="all">Semua Cabang</option>';
    stateRef.branches
      .filter(function (b) { return !b.status || b.status === 'published'; })
      .forEach(function (b) {
        html += '<option value="' + sec.escapeHTML(b.id) + '">' + sec.escapeHTML(b.name) + '</option>';
      });
    select.innerHTML = html;
    select.value = current;

    var formBranchSelect = global.document.getElementById('publicMemberBranchInput');
    if (formBranchSelect) {
      var opts = '';
      stateRef.branches
        .filter(function (b) { return !b.status || b.status === 'published'; })
        .forEach(function (b) {
          opts += '<option value="' + sec.escapeHTML(b.id) + '">' + sec.escapeHTML(b.name) + '</option>';
        });
      formBranchSelect.innerHTML = opts;
    }

    var parentSelect = global.document.getElementById('publicMemberParentInput');
    if (parentSelect) {
      var pOpts = '<option value="">— Sesepuh / Tidak dipilih —</option>';
      stateRef.members
        .filter(function (m) { return !m.status || m.status === 'published'; })
        .forEach(function (m) {
          pOpts += '<option value="' + sec.escapeHTML(m.id) + '">' + sec.escapeHTML(m.full_name) + ' (Gen ' + Number(m.generation || 1) + ')</option>';
        });
      parentSelect.innerHTML = pOpts;
    }
  }

  function renderBranchesGrid() {
    var grid = global.document.getElementById('branchesGrid');
    if (!grid) return;
    var sec = global.BD.security;
    var imgs = global.BD.images;
    var q = filters.search.trim().toLowerCase();
    var canEdit = Boolean(stateRef.features.publicBranchEdit);

    var visible = stateRef.branches.filter(function (b) {
      if (b.status && b.status !== 'published') return false;
      if (filters.branchId !== 'all' && b.id !== filters.branchId) return false;
      if (!q) return true;
      return String(b.name || '').toLowerCase().indexOf(q) !== -1 || String(b.notes || '').toLowerCase().indexOf(q) !== -1;
    }).sort(function (a, b) {
      return Number(a.generation_order || 99) - Number(b.generation_order || 99);
    });

    if (!visible.length) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><p class="empty-state__title">Cabang tidak ditemukan</p><p>Coba kata kunci atau filter cabang lainnya.</p></div>';
      return;
    }

    grid.innerHTML = visible.map(function (b, idx) {
      var countMembers = stateRef.members.filter(function (m) {
        return (!m.status || m.status === 'published') && m.branch_id === b.id;
      }).length;

      var editBtn = canEdit
        ? '<button type="button" class="btn btn--outline btn--sm" data-public-edit-branch="' + sec.escapeHTML(b.id) + '">Perbarui</button>'
        : '';

      return (
        '<article class="branch-card">' +
          '<div>' +
            '<div class="branch-card__head">' +
              '<span class="branch-card__num">Cabang ' + String(idx + 1).padStart(2, '0') + '</span>' +
              '<span class="badge badge--neutral">' + countMembers + ' Anggota</span>' +
            '</div>' +
            '<div class="branch-card__profile" style="margin-top:0.85rem;">' +
              '<div class="avatar-circle" data-branch-avatar="' + sec.escapeHTML(b.id) + '"></div>' +
              '<h3 class="branch-card__name">' + sec.escapeHTML(b.name) + '</h3>' +
            '</div>' +
            '<p class="branch-card__notes" style="margin-top:0.75rem;">' + sec.escapeHTML(b.notes || '') + '</p>' +
          '</div>' +
          '<div class="branch-card__footer">' +
            '<button type="button" class="btn btn--ghost btn--sm" data-filter-branch-btn="' + sec.escapeHTML(b.id) + '">Lihat Anggota →</button>' +
            editBtn +
          '</div>' +
        '</article>'
      );
    }).join('');

    visible.forEach(function (b) {
      var avatarEl = grid.querySelector('[data-branch-avatar="' + CSS.escape(b.id) + '"]');
      imgs.renderAvatarContent(avatarEl, b.photo_url, b.name, b.name);
    });
  }

  function renderFamilyTreeView() {
    var container = global.document.getElementById('familyTreeContainer');
    if (!container) return;
    var sec = global.BD.security;
    var imgs = global.BD.images;
    var q = filters.search.trim().toLowerCase();

    var filtered = stateRef.members.filter(function (m) {
      if (m.status && m.status !== 'published') return false;
      if (filters.branchId !== 'all' && m.branch_id !== filters.branchId) return false;
      if (filters.generation !== 'all' && String(m.generation || 1) !== String(filters.generation)) return false;
      if (!q) return true;
      var hay = [m.full_name, m.nickname, m.relation_label, m.domicile, m.bio, getBranchName(m.branch_id)].join(' ').toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    if (!filtered.length) {
      container.innerHTML = '<div class="empty-state"><p class="empty-state__title">Anggota keluarga belum ditemukan</p><p>Ubah kata kunci pencarian atau pilih semua generasi.</p></div>';
      return;
    }

    var groupsMap = {};
    filtered.forEach(function (m) {
      var gen = Number(m.generation || 1);
      if (!groupsMap[gen]) groupsMap[gen] = [];
      groupsMap[gen].push(m);
    });

    var genLabels = {
      1: 'Generasi 1 · Sesepuh & Pendiri',
      2: 'Generasi 2 · Putra & Putri Utama',
      3: 'Generasi 3 · Cucu',
      4: 'Generasi 4 · Cicit',
      5: 'Generasi 5 · Generasi Penerus'
    };

    var genKeys = Object.keys(groupsMap).map(Number).sort(function (a, b) { return a - b; });

    container.innerHTML = genKeys.map(function (gen) {
      var list = groupsMap[gen].sort(function (a, b) {
        return Number(a.sort_order || 99) - Number(b.sort_order || 99);
      });
      var label = genLabels[gen] || ('Generasi ' + gen);

      var cardsHtml = list.map(function (m) {
        var parentName = getMemberName(m.parent_id);
        var lineageText = parentName ? ('Keturunan: ' + parentName) : getBranchName(m.branch_id);
        return (
          '<button type="button" class="member-card" data-open-member="' + sec.escapeHTML(m.id) + '">' +
            '<div class="avatar-circle" data-member-avatar="' + sec.escapeHTML(m.id) + '"></div>' +
            '<div class="member-card__info">' +
              '<h4 class="member-card__name">' + sec.escapeHTML(m.full_name) + '</h4>' +
              '<p class="member-card__meta">' +
                sec.escapeHTML(m.relation_label || m.nickname || 'Anggota') +
                (m.domicile ? ' · ' + sec.escapeHTML(m.domicile) : '') +
              '</p>' +
              '<p class="member-card__lineage">' + sec.escapeHTML(lineageText) + '</p>' +
            '</div>' +
          '</button>'
        );
      }).join('');

      return (
        '<div class="generation-group">' +
          '<div class="generation-group__header">' +
            '<h3 class="generation-group__title"><span class="generation-dot"></span><span>' + sec.escapeHTML(label) + '</span></h3>' +
            '<span class="badge badge--neutral">' + list.length + ' Anggota</span>' +
          '</div>' +
          '<div class="members-grid">' + cardsHtml + '</div>' +
        '</div>'
      );
    }).join('');

    filtered.forEach(function (m) {
      var avatarEl = container.querySelector('[data-member-avatar="' + CSS.escape(m.id) + '"]');
      imgs.renderAvatarContent(avatarEl, m.photo_url, m.full_name, m.full_name);
    });
  }

  function applyVisibilityControls() {
    var searchWrap = global.document.getElementById('treeSearchWrapper');
    if (searchWrap) {
      searchWrap.classList.toggle('is-hidden', stateRef.features.memberSearch === false);
    }

    var addActionBtn = global.document.getElementById('openPublicBranchModalBtn');
    if (addActionBtn) {
      addActionBtn.classList.toggle('is-hidden', stateRef.features.publicBranchEdit === false);
    }

    var branchesWrap = global.document.getElementById('branchesGridWrapper');
    var treeWrap = global.document.getElementById('familyTreeContainer');
    if (branchesWrap && treeWrap) {
      branchesWrap.classList.toggle('is-hidden', filters.viewMode === 'tree');
      treeWrap.classList.toggle('is-hidden', filters.viewMode === 'branches');
    }
  }

  function render(payload) {
    if (payload) {
      stateRef.branches = payload.branches || [];
      stateRef.members = payload.members || [];
      stateRef.features = payload.features || {};
      stateRef.moderation = payload.moderation || {};
    }
    renderBranchFilterOptions();
    applyVisibilityControls();
    renderBranchesGrid();
    renderFamilyTreeView();
  }

  function openMemberDetailModal(memberId) {
    var m = stateRef.members.find(function (item) { return item.id === memberId; });
    if (!m) return;
    var sec = global.BD.security;
    var imgs = global.BD.images;

    var modal = global.document.getElementById('memberDetailModal');
    if (!modal) return;

    imgs.renderAvatarContent(global.document.getElementById('memberDetailAvatar'), m.photo_url, m.full_name, m.full_name);
    sec.setText(global.document.getElementById('memberDetailName'), m.full_name);
    sec.setText(global.document.getElementById('memberDetailRole'), m.relation_label || m.nickname || 'Anggota Keluarga');
    sec.setText(global.document.getElementById('memberDetailBranch'), getBranchName(m.branch_id));
    sec.setText(global.document.getElementById('memberDetailGeneration'), 'Generasi ke-' + Number(m.generation || 1));
    sec.setText(global.document.getElementById('memberDetailDomicile'), m.domicile || 'Belum tercatat');
    sec.setText(global.document.getElementById('memberDetailBirthYear'), m.birth_year || '-');
    sec.setText(global.document.getElementById('memberDetailSpouse'), m.spouse_name || '-');
    sec.setText(global.document.getElementById('memberDetailParent'), getMemberName(m.parent_id) || 'Sesepuh / Akar Utama');
    sec.setText(global.document.getElementById('memberDetailBio'), m.bio || 'Belum ada catatan profil lengkap.');

    var children = stateRef.members.filter(function (c) {
      return (!c.status || c.status === 'published') && c.parent_id === m.id;
    });
    var childrenBox = global.document.getElementById('memberDetailChildren');
    if (childrenBox) {
      if (children.length) {
        childrenBox.innerHTML = children.map(function (c) {
          return '<button type="button" class="pill-btn" data-open-member="' + sec.escapeHTML(c.id) + '">' + sec.escapeHTML(c.full_name) + '</button>';
        }).join('');
      } else {
        childrenBox.innerHTML = '<span style="font-size:0.84rem;color:var(--color-text-muted);">Belum ada keturunan yang tercatat.</span>';
      }
    }

    modal.classList.remove('is-hidden');
  }

  function openPublicBranchModal(branchId) {
    if (stateRef.features.publicBranchEdit === false) return;
    var modal = global.document.getElementById('publicBranchModal');
    if (!modal) return;

    var existing = branchId ? stateRef.branches.find(function (b) { return b.id === branchId; }) : null;
    var sec = global.BD.security;
    global.document.getElementById('publicBranchIdInput').value = existing ? existing.id : '';
    global.document.getElementById('publicBranchNameInput').value = existing ? existing.name : '';
    global.document.getElementById('publicBranchNotesInput').value = existing ? (existing.notes || '') : '';
    pendingBranchPhotoUrl = existing ? (existing.photo_url || '') : '';

    var modeSelect = global.document.getElementById('publicSubmissionType');
    if (modeSelect) {
      modeSelect.value = 'branch';
      toggleSubmissionFormMode('branch');
    }

    sec.setText(
      global.document.getElementById('publicBranchModalTitle'),
      existing ? 'Perbarui Cabang Keluarga' : 'Ajukan Pembaruan Cabang / Anggota'
    );
    global.BD.images.renderAvatarContent(
      global.document.getElementById('publicBranchPhotoPreview'),
      pendingBranchPhotoUrl,
      existing ? existing.name : 'BD',
      'Preview Cabang'
    );
    global.document.getElementById('publicBranchUploadProgress').classList.add('is-hidden');
    modal.classList.remove('is-hidden');
  }

  function toggleSubmissionFormMode(mode) {
    var branchFields = global.document.getElementById('publicBranchFields');
    var memberFields = global.document.getElementById('publicMemberFields');
    if (!branchFields || !memberFields) return;
    branchFields.classList.toggle('is-hidden', mode !== 'branch');
    memberFields.classList.toggle('is-hidden', mode !== 'member');
  }

  async function saveBranchSubmission(formData) {
    var sec = global.BD.security;
    var supa = global.BD.supabase;
    var isModerated = stateRef.moderation.branches !== 'published';
    var nextStatus = isModerated ? 'pending' : 'published';
    var nowIso = new Date().toISOString();
    var targetId = formData.id || ('b-' + Date.now());

    var record = {
      id: targetId,
      name: sec.safeText(formData.name, 100),
      generation_order: formData.generation_order || (stateRef.branches.length + 1),
      notes: sec.safeText(formData.notes, 500),
      photo_url: pendingBranchPhotoUrl || '',
      status: nextStatus,
      updated_at: nowIso
    };

    var client = supa.getClient();
    if (client && supa.getStatus().online) {
      if (formData.id && !isModerated) {
        var upRes = await client.from('family_branches').update({
          name: record.name,
          notes: record.notes,
          photo_url: record.photo_url,
          updated_at: nowIso
        }).eq('id', formData.id);
        if (upRes.error) throw new Error(supa.classifyDataError(upRes.error));
      } else {
        var insRes = await client.from('family_branches').insert({
          name: record.name,
          generation_order: record.generation_order,
          notes: record.notes,
          photo_url: record.photo_url,
          status: nextStatus
        });
        if (insRes.error) throw new Error(supa.classifyDataError(insRes.error));
      }
    } else {
      var store = supa.readLocalStore();
      var idx = store.branches.findIndex(function (b) { return b.id === targetId; });
      if (idx !== -1 && !isModerated) {
        store.branches[idx] = Object.assign({}, store.branches[idx], record);
      } else if (idx !== -1 && isModerated) {
        store.branches.push(Object.assign({}, record, { id: 'b-req-' + Date.now(), notes: '[Usulan Edit] ' + record.notes }));
      } else {
        store.branches.push(record);
      }
      supa.writeLocalStore(store);
      stateRef.branches = store.branches;
    }

    if (typeof stateRef.onDataUpdated === 'function') {
      await stateRef.onDataUpdated();
    }
    return { status: nextStatus };
  }

  async function saveMemberSubmission(formData) {
    var sec = global.BD.security;
    var supa = global.BD.supabase;
    var isModerated = stateRef.moderation.branches !== 'published';
    var nextStatus = isModerated ? 'pending' : 'published';

    var record = {
      id: 'fm-' + Date.now(),
      branch_id: formData.branchId || (stateRef.branches[0] && stateRef.branches[0].id) || null,
      parent_id: formData.parentId || null,
      full_name: sec.safeText(formData.fullName, 120),
      nickname: sec.safeText(formData.relationLabel, 60),
      generation: Number(formData.generation || 3),
      relation_label: sec.safeText(formData.relationLabel, 80),
      spouse_name: sec.safeText(formData.spouseName, 100),
      domicile: sec.safeText(formData.domicile, 100),
      birth_year: sec.safeText(formData.birthYear, 10),
      bio: sec.safeText(formData.bio, 500),
      photo_url: pendingMemberPhotoUrl || '',
      sort_order: stateRef.members.length + 1,
      status: nextStatus
    };

    var client = supa.getClient();
    if (client && supa.getStatus().online) {
      var res = await client.from('family_members').insert({
        branch_id: record.branch_id,
        parent_id: record.parent_id,
        full_name: record.full_name,
        nickname: record.nickname,
        generation: record.generation,
        relation_label: record.relation_label,
        spouse_name: record.spouse_name,
        domicile: record.domicile,
        birth_year: record.birth_year,
        bio: record.bio,
        photo_url: record.photo_url,
        sort_order: record.sort_order,
        status: nextStatus
      });
      if (res.error) throw new Error(supa.classifyDataError(res.error));
    } else {
      var store = supa.readLocalStore();
      store.members.push(record);
      supa.writeLocalStore(store);
      stateRef.members = store.members;
    }

    if (typeof stateRef.onDataUpdated === 'function') {
      await stateRef.onDataUpdated();
    }
    return { status: nextStatus };
  }

  function bindEvents(options) {
    stateRef.onDataUpdated = options.onDataUpdated;
    stateRef.toast = options.toast || function () {};

    var doc = global.document;
    var sec = global.BD.security;
    if (doc.body.dataset.treeBound === '1') return;
    doc.body.dataset.treeBound = '1';

    var searchInput = doc.getElementById('treeSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', function (e) {
        filters.search = e.target.value;
        renderBranchesGrid();
        renderFamilyTreeView();
      });
    }

    var branchFilter = doc.getElementById('treeBranchFilter');
    if (branchFilter) {
      branchFilter.addEventListener('change', function (e) {
        filters.branchId = e.target.value || 'all';
        renderBranchesGrid();
        renderFamilyTreeView();
      });
    }

    var genFilter = doc.getElementById('treeGenerationFilter');
    if (genFilter) {
      genFilter.addEventListener('change', function (e) {
        filters.generation = e.target.value || 'all';
        renderFamilyTreeView();
      });
    }

    doc.querySelectorAll('[data-tree-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        filters.viewMode = btn.dataset.treeView;
        doc.querySelectorAll('[data-tree-view]').forEach(function (b) {
          b.classList.toggle('view-switch__btn--active', b.dataset.treeView === filters.viewMode);
        });
        applyVisibilityControls();
      });
    });

    var openBtn = doc.getElementById('openPublicBranchModalBtn');
    if (openBtn) {
      openBtn.addEventListener('click', function () { openPublicBranchModal(null); });
    }

    var closeMemberBtn = doc.getElementById('closeMemberDetailModalBtn');
    var memberModal = doc.getElementById('memberDetailModal');
    if (closeMemberBtn && memberModal) {
      closeMemberBtn.addEventListener('click', function () { memberModal.classList.add('is-hidden'); });
      memberModal.addEventListener('click', function (e) {
        if (e.target === memberModal) memberModal.classList.add('is-hidden');
      });
    }

    var closePublicBtn = doc.getElementById('closePublicBranchModalBtn');
    var cancelPublicBtn = doc.getElementById('cancelPublicBranchBtn');
    var publicModal = doc.getElementById('publicBranchModal');
    function closePubModal() {
      if (publicModal) publicModal.classList.add('is-hidden');
    }
    if (closePublicBtn) closePublicBtn.addEventListener('click', closePubModal);
    if (cancelPublicBtn) cancelPublicBtn.addEventListener('click', closePubModal);
    if (publicModal) {
      publicModal.addEventListener('click', function (e) {
        if (e.target === publicModal) closePubModal();
      });
    }

    var subType = doc.getElementById('publicSubmissionType');
    if (subType) {
      subType.addEventListener('change', function (e) {
        toggleSubmissionFormMode(e.target.value);
      });
    }

    var branchPhotoInput = doc.getElementById('publicBranchPhotoInput');
    if (branchPhotoInput) {
      branchPhotoInput.addEventListener('change', async function (e) {
        var file = e.target.files[0];
        if (!file) return;
        var wrap = doc.getElementById('publicBranchUploadProgress');
        var fill = doc.getElementById('publicBranchUploadFill');
        wrap.classList.remove('is-hidden');
        try {
          var res = await global.BD.images.uploadOrFallback(file, {
            folder: 'branches',
            maxDimension: 500,
            quality: 0.78,
            onProgress: function (p) { fill.style.width = p + '%'; }
          });
          pendingBranchPhotoUrl = res.url;
          global.BD.images.renderAvatarContent(
            doc.getElementById('publicBranchPhotoPreview'),
            pendingBranchPhotoUrl,
            doc.getElementById('publicBranchNameInput').value || 'BD',
            'Preview Foto Cabang'
          );
          stateRef.toast('Foto cabang berhasil diproses.');
        } catch (err) {
          stateRef.toast(err.message || 'Gagal memproses foto.');
        }
        e.target.value = '';
      });
    }

    var memberPhotoInput = doc.getElementById('publicMemberPhotoInput');
    if (memberPhotoInput) {
      memberPhotoInput.addEventListener('change', async function (e) {
        var file = e.target.files[0];
        if (!file) return;
        var wrap = doc.getElementById('publicMemberUploadProgress');
        var fill = doc.getElementById('publicMemberUploadFill');
        wrap.classList.remove('is-hidden');
        try {
          var res = await global.BD.images.uploadOrFallback(file, {
            folder: 'members',
            maxDimension: 500,
            quality: 0.78,
            onProgress: function (p) { fill.style.width = p + '%'; }
          });
          pendingMemberPhotoUrl = res.url;
          global.BD.images.renderAvatarContent(
            doc.getElementById('publicMemberPhotoPreview'),
            pendingMemberPhotoUrl,
            doc.getElementById('publicMemberNameInput').value || 'BD',
            'Preview Foto Anggota'
          );
          stateRef.toast('Foto anggota berhasil diproses.');
        } catch (err) {
          stateRef.toast(err.message || 'Gagal memproses foto anggota.');
        }
        e.target.value = '';
      });
    }

    var branchForm = doc.getElementById('publicBranchForm');
    if (branchForm) {
      branchForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var mode = subType ? subType.value : 'branch';
        var submitBtn = doc.getElementById('publicBranchSubmitBtn');
        submitBtn.disabled = true;
        try {
          if (mode === 'branch') {
            var nameVal = sec.safeText(doc.getElementById('publicBranchNameInput').value, 100);
            var notesVal = sec.safeText(doc.getElementById('publicBranchNotesInput').value, 500);
            if (!nameVal || !notesVal) {
              stateRef.toast('Nama cabang dan catatan wajib diisi.');
              return;
            }
            var resB = await saveBranchSubmission({
              id: doc.getElementById('publicBranchIdInput').value,
              name: nameVal,
              notes: notesVal
            });
            closePubModal();
            stateRef.toast(
              resB.status === 'pending'
                ? 'Usulan cabang dikirim dan menunggu persetujuan admin.'
                : 'Cabang keluarga berhasil disimpan.'
            );
          } else {
            var fullName = sec.safeText(doc.getElementById('publicMemberNameInput').value, 120);
            if (!fullName) {
              stateRef.toast('Nama lengkap anggota wajib diisi.');
              return;
            }
            var resM = await saveMemberSubmission({
              fullName: fullName,
              branchId: doc.getElementById('publicMemberBranchInput').value,
              parentId: doc.getElementById('publicMemberParentInput').value,
              generation: doc.getElementById('publicMemberGenInput').value,
              relationLabel: doc.getElementById('publicMemberRoleInput').value,
              spouseName: doc.getElementById('publicMemberSpouseInput').value,
              domicile: doc.getElementById('publicMemberDomicileInput').value,
              birthYear: doc.getElementById('publicMemberBirthInput').value,
              bio: doc.getElementById('publicMemberBioInput').value
            });
            branchForm.reset();
            pendingMemberPhotoUrl = '';
            closePubModal();
            stateRef.toast(
              resM.status === 'pending'
                ? 'Data anggota dikirim dan menunggu persetujuan admin.'
                : 'Anggota keluarga berhasil ditambahkan.'
            );
          }
        } catch (err) {
          stateRef.toast(err.message || 'Gagal menyimpan pembaruan.');
        } finally {
          submitBtn.disabled = false;
        }
      });
    }

    doc.addEventListener('click', function (e) {
      var memberBtn = e.target.closest('[data-open-member]');
      if (memberBtn) {
        openMemberDetailModal(memberBtn.dataset.openMember);
        return;
      }

      var editBranchBtn = e.target.closest('[data-public-edit-branch]');
      if (editBranchBtn) {
        openPublicBranchModal(editBranchBtn.dataset.publicEditBranch);
        return;
      }

      var filterBtn = e.target.closest('[data-filter-branch-btn]');
      if (filterBtn) {
        filters.branchId = filterBtn.dataset.filterBranchBtn;
        if (branchFilter) branchFilter.value = filters.branchId;
        renderBranchesGrid();
        renderFamilyTreeView();
        var treeEl = doc.getElementById('familyTreeContainer');
        if (treeEl) treeEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  global.BD = global.BD || {};
  global.BD.familyTree = {
    render: render,
    bind: bindEvents
  };
})(window);
