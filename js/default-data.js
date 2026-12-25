/**
 * Data cadangan luring dan pengaturan bawaan Bani Danuri.
 * Mempertahankan seluruh konten arsip keluarga Bani Danuri serta melengkapinya
 * dengan contoh pengumuman, struktur silsilah lintas generasi, dan konfigurasi tema penuh.
 */
(function (global) {
  'use strict';

  var FONT_PAIRINGS = [
    {
      id: 'editorial-classic',
      label: 'Playfair Display + Inter (Editorial Klasik)',
      display: "'Playfair Display', Georgia, 'Times New Roman', serif",
      body: "'Inter', system-ui, -apple-system, sans-serif",
      googleHref: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500&display=swap'
    },
    {
      id: 'heritage-jakarta',
      label: 'Lora + Plus Jakarta Sans (Hangat & Modern)',
      display: "'Lora', Georgia, serif",
      body: "'Plus Jakarta Sans', system-ui, sans-serif",
      googleHref: 'https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,500;0,700;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap'
    },
    {
      id: 'literary-clean',
      label: 'Merriweather + Source Sans 3 (Keterbacaan Tinggi)',
      display: "'Merriweather', Georgia, serif",
      body: "'Source Sans 3', system-ui, sans-serif",
      googleHref: 'https://fonts.googleapis.com/css2?family=Merriweather:wght@400;700&family=Source+Sans+3:wght@400;600;700&display=swap'
    },
    {
      id: 'refined-serif',
      label: 'Cormorant Garamond + DM Sans (Elegan)',
      display: "'Cormorant Garamond', Georgia, serif",
      body: "'DM Sans', system-ui, sans-serif",
      googleHref: 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600&family=DM+Sans:wght@400;500;700&display=swap'
    },
    {
      id: 'modern-sans',
      label: 'Plus Jakarta Sans + Inter (Kontemporer Ringkas)',
      display: "'Plus Jakarta Sans', system-ui, sans-serif",
      body: "'Inter', system-ui, sans-serif",
      googleHref: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap'
    }
  ];

  var DEFAULT_SETTINGS = {
    id: 'default',
    identity: {
      siteName: 'Bani Danuri',
      subtitle: 'Arsip & Kenangan Keluarga · Lampung Timur',
      heroTitle: 'Keluarga Besar Bani Danuri',
      welcomeText: 'Kumpulan jejak cerita, foto, video, dan kebersamaan lintas generasi. Ruang hangat untuk menjaga kenangan agar tetap hidup bagi anak dan cucu kita.',
      historySummary: 'Berawal dari rumah induk keluarga di Pugung Raharjo, Lampung Timur, keluarga besar Bani Danuri terus merawat silaturahmi lintas generasi. Situs ini menjadi arsip bersama untuk mencatat garis keturunan, agenda temu keluarga, dan dokumentasi perjalanan tiap cabang.',
      footerText: 'Arsip Keluarga Bani Danuri — Dikelola bersama dengan penuh hangat.',
      monogram: 'BD',
      logoDataUrl: '',
      heroImageUrl: '',
      socialLinks: {
        whatsapp: '',
        instagram: '',
        youtube: '',
        email: ''
      }
    },
    theme: {
      primaryColor: '#8c4a32',
      accentColor: '#4d6152',
      bgColor: '#faf6f0',
      cardColor: '#fffdf9',
      mode: 'light', // 'light' | 'dark' | 'system'
      fontPairing: 'editorial-classic',
      density: 'comfortable' // 'compact' | 'comfortable' | 'spacious'
    },
    sections: [
      { id: 'hero', label: 'Hero & Profil Keluarga', visible: true, order: 1 },
      { id: 'stats', label: 'Ringkasan Statistik', visible: true, order: 2 },
      { id: 'announcements', label: 'Pengumuman & Agenda', visible: true, order: 3 },
      { id: 'family_tree', label: 'Silsilah & Cabang Keluarga', visible: true, order: 4 },
      { id: 'gallery', label: 'Galeri Kenangan & Timeline', visible: true, order: 5 }
    ],
    features: {
      gallery: true,
      likes: true,
      comments: true,
      publicUpload: true,
      publicBranchEdit: true,
      memberSearch: true
    },
    moderation: {
      gallery: 'pending', // 'published' | 'pending'
      comments: 'published', // 'published' | 'pending'
      branches: 'pending' // 'published' | 'pending'
    }
  };

  var DEFAULT_BRANCHES = [
    {
      id: 'b-1',
      name: 'Cabang Putra Pertama',
      generation_order: 1,
      notes: 'Aktif mengelola pertemuan rutin dan dokumentasi keluarga besar.',
      photo_url: '',
      status: 'published',
      updated_at: '2026-12-23T08:00:00.000Z'
    },
    {
      id: 'b-2',
      name: 'Cabang Putra Kedua',
      generation_order: 2,
      notes: '3 anak & selalu hadir saat momen Lebaran bersama.',
      photo_url: '',
      status: 'published',
      updated_at: '2026-12-23T08:00:00.000Z'
    },
    {
      id: 'b-3',
      name: 'Cabang Putri Ketiga',
      generation_order: 3,
      notes: 'Spesialis konsumsi andalan setiap acara tasyakuran keluarga.',
      photo_url: '',
      status: 'published',
      updated_at: '2026-12-23T08:00:00.000Z'
    },
    {
      id: 'b-4',
      name: 'Cabang Putra Keempat',
      generation_order: 4,
      notes: 'Sering berkumpul saat libur sekolah dan hari raya tiba.',
      photo_url: '',
      status: 'published',
      updated_at: '2026-12-23T08:00:00.000Z'
    }
  ];

  var DEFAULT_MEMBERS = [
    {
      id: 'fm-sesepuh',
      branch_id: 'b-1',
      parent_id: null,
      full_name: 'Mbah Danuri & Nyai Danuri',
      nickname: 'Sesepuh Utama',
      generation: 1,
      relation_label: 'Pendiri Keluarga Besar',
      spouse_name: 'Pasangan Sesepuh',
      domicile: 'Pugung Raharjo, Lampung Timur',
      birth_year: '1948',
      bio: 'Akar dan teladan utama keluarga besar Bani Danuri di Lampung Timur yang selalu menanamkan nilai kerukunan dan gotong royong.',
      photo_url: '',
      sort_order: 1,
      status: 'published'
    },
    {
      id: 'fm-putra-1',
      branch_id: 'b-1',
      parent_id: 'fm-sesepuh',
      full_name: 'H. Ahmad Sulaiman',
      nickname: 'Putra Pertama',
      generation: 2,
      relation_label: 'Putra Pertama',
      spouse_name: 'Hj. Siti Aminah',
      domicile: 'Lampung Timur',
      birth_year: '1970',
      bio: 'Koordinator pertemuan rutin Bani Danuri serta penjaga catatan arsip dokumen keluarga.',
      photo_url: '',
      sort_order: 1,
      status: 'published'
    },
    {
      id: 'fm-putra-2',
      branch_id: 'b-2',
      parent_id: 'fm-sesepuh',
      full_name: 'Bapak Budi Santoso',
      nickname: 'Putra Kedua',
      generation: 2,
      relation_label: 'Putra Kedua',
      spouse_name: 'Ibu Ratna Dewi',
      domicile: 'Bandar Lampung',
      birth_year: '1973',
      bio: 'Ayah dari tiga anak dan penggerak acara rekreasi keluarga saat libur panjang.',
      photo_url: '',
      sort_order: 2,
      status: 'published'
    },
    {
      id: 'fm-putri-3',
      branch_id: 'b-3',
      parent_id: 'fm-sesepuh',
      full_name: 'Ibu Sri Rahayu',
      nickname: 'Putri Ketiga',
      generation: 2,
      relation_label: 'Putri Ketiga',
      spouse_name: 'Bapak Hendra Wijaya',
      domicile: 'Metro, Lampung',
      birth_year: '1976',
      bio: 'Selalu menyiapkan hidangan khas keluarga untuk setiap tasyakuran dan halal bihalal.',
      photo_url: '',
      sort_order: 3,
      status: 'published'
    },
    {
      id: 'fm-putra-4',
      branch_id: 'b-4',
      parent_id: 'fm-sesepuh',
      full_name: 'Bapak Dwi Kurniawan',
      nickname: 'Putra Keempat',
      generation: 2,
      relation_label: 'Putra Keempat',
      spouse_name: 'Ibu Nurul Hidayah',
      domicile: 'Palembang',
      birth_year: '1980',
      bio: 'Rutin pulang kampung bersama keluarga kecilnya setiap akhir tahun dan Idulfitri.',
      photo_url: '',
      sort_order: 4,
      status: 'published'
    },
    {
      id: 'fm-cucu-1',
      branch_id: 'b-1',
      parent_id: 'fm-putra-1',
      full_name: 'Hasan Basri',
      nickname: 'Cucu Pertama',
      generation: 3,
      relation_label: 'Cucu · Putra Cabang 1',
      spouse_name: '',
      domicile: 'Lampung Timur',
      birth_year: '1996',
      bio: 'Pengelola arsip digital dan album dokumentasi foto keluarga besar Bani Danuri.',
      photo_url: '',
      sort_order: 1,
      status: 'published'
    },
    {
      id: 'fm-cucu-2',
      branch_id: 'b-2',
      parent_id: 'fm-putra-2',
      full_name: 'Nadia Putri Lestari',
      nickname: 'Cucu · Cabang 2',
      generation: 3,
      relation_label: 'Cucu · Putri Cabang 2',
      spouse_name: '',
      domicile: 'Bandar Lampung',
      birth_year: '1999',
      bio: 'Aktif membantu dokumentasi video acara keluarga dan kegiatan cucu-cucu.',
      photo_url: '',
      sort_order: 2,
      status: 'published'
    },
    {
      id: 'fm-cucu-3',
      branch_id: 'b-3',
      parent_id: 'fm-putri-3',
      full_name: 'Rafi Pratama',
      nickname: 'Cucu · Cabang 3',
      generation: 3,
      relation_label: 'Cucu · Putra Cabang 3',
      spouse_name: '',
      domicile: 'Metro, Lampung',
      birth_year: '2002',
      bio: 'Penggerak acara permainan keluarga dan olahraga santai saat berkumpul di rumah induk.',
      photo_url: '',
      sort_order: 3,
      status: 'published'
    }
  ];

  var DEFAULT_GALLERY = [
    {
      id: 'm-lebaran-1447',
      title: 'Silaturahmi Lebaran 1447 H',
      event_date: '2026-03-21',
      location: 'Rumah Induk · Lampung Timur',
      category: 'Lebaran',
      branch_id: 'b-1',
      media_type: 'photo',
      media_url: '',
      video_url: '',
      palette: '#eadbc8',
      svg_label: 'LEBARAN 1447 H',
      story: 'Semua cabang keluarga berkumpul sejak pagi setelah salat Id. Suasana hangat penuh cerita, sungkeman, dan foto bersama di halaman depan rumah induk.',
      likes_count: 18,
      status: 'published',
      created_at: '2026-03-21T09:00:00.000Z',
      comments: [
        {
          id: 'c-1',
          gallery_item_id: 'm-lebaran-1447',
          author_name: 'Putra Pertama',
          comment_text: 'Alhamdulillah tahun ini semua cabang bisa berkumpul lengkap.',
          status: 'published',
          created_at: '2026-03-21T14:30:00.000Z'
        },
        {
          id: 'c-2',
          gallery_item_id: 'm-lebaran-1447',
          author_name: 'Putri Ketiga',
          comment_text: 'Foto yang sangat berkesan, semoga sehat selalu semuanya.',
          status: 'published',
          created_at: '2026-03-22T08:15:00.000Z'
        }
      ]
    },
    {
      id: 'm-video-dokumenter',
      title: 'Rekaman Momen Kebersamaan',
      event_date: '2026-01-15',
      location: 'Pugung Raharjo · Lampung Timur',
      category: 'Keluarga',
      branch_id: 'b-2',
      media_type: 'video',
      media_url: '',
      video_url: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
      palette: '#d9e3df',
      svg_label: 'VIDEO KENANGAN',
      story: 'Cuplikan video suasana hangat keluarga saat berkumpul bersama. Klik kartu ini untuk memutar video langsung di dalam jendela cerita.',
      likes_count: 22,
      status: 'published',
      created_at: '2026-01-15T10:00:00.000Z',
      comments: [
        {
          id: 'c-v1',
          gallery_item_id: 'm-video-dokumenter',
          author_name: 'Putra Kedua',
          comment_text: 'Videonya bisa diputar lancar langsung dari HP!',
          status: 'published',
          created_at: '2026-01-16T09:00:00.000Z'
        }
      ]
    },
    {
      id: 'm-liburan-pantai',
      title: 'Liburan Pantai Bersama Cucu-Cucu',
      event_date: '2025-12-27',
      location: 'Pantai Sari Ringgung',
      category: 'Liburan',
      branch_id: 'b-2',
      media_type: 'photo',
      media_url: '',
      video_url: '',
      palette: '#d9e3df',
      svg_label: 'LIBURAN AKHIR TAHUN',
      story: 'Akhir tahun yang seru di tepi pantai. Anak-anak bermain pasir sementara para orang tua duduk santai di bawah gubuk menikmati kelapa muda dan bekal bersama.',
      likes_count: 14,
      status: 'published',
      created_at: '2025-12-27T11:00:00.000Z',
      comments: [
        {
          id: 'c-3',
          gallery_item_id: 'm-liburan-pantai',
          author_name: 'Putra Kedua',
          comment_text: 'Cucu-cucu senang sekali main air seharian.',
          status: 'published',
          created_at: '2025-12-28T07:30:00.000Z'
        }
      ]
    },
    {
      id: 'm-tasyakuran',
      title: 'Tasyakuran & Doa Bersama',
      event_date: '2025-08-17',
      location: 'Pugung Raharjo',
      category: 'Momen Spesial',
      branch_id: 'b-3',
      media_type: 'photo',
      media_url: '',
      video_url: '',
      palette: '#e6dcd5',
      svg_label: 'DOA BERSAMA',
      story: 'Tasyakuran keluarga besar sekaligus memanjatkan doa untuk kesehatan, kelancaran rezeki, dan kerukunan seluruh keturunan Bani Danuri.',
      likes_count: 11,
      status: 'published',
      created_at: '2025-08-17T13:00:00.000Z',
      comments: []
    }
  ];

  var DEFAULT_ANNOUNCEMENTS = [
    {
      id: 'ann-1',
      title: 'Agenda Halal Bihalal & Reuni Akbar Bani Danuri',
      category: 'Agenda',
      event_date: '2027-03-25',
      location: 'Rumah Induk · Pugung Raharjo, Lampung Timur',
      content: 'Mohon seluruh koordinator cabang mendata kehadiran keluarga masing-masing paling lambat dua pekan sebelum acara untuk persiapan konsumsi dan foto bersama.',
      is_pinned: true,
      status: 'published',
      created_at: '2026-12-20T09:00:00.000Z'
    },
    {
      id: 'ann-2',
      title: 'Pembaruan Foto Profil Cabang & Anggota Generasi Cucu',
      category: 'Pengingat',
      event_date: '2027-01-15',
      location: 'Arsip Digital Bani Danuri',
      content: 'Anggota keluarga dapat menambahkan foto terbaru pada bagian Cabang Keluarga atau mengunggah foto kenangan melalui tombol Unggah Foto di galeri.',
      is_pinned: false,
      status: 'published',
      created_at: '2026-12-18T10:30:00.000Z'
    }
  ];

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  global.BD = global.BD || {};
  global.BD.defaults = {
    FONT_PAIRINGS: FONT_PAIRINGS,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    DEFAULT_BRANCHES: DEFAULT_BRANCHES,
    DEFAULT_MEMBERS: DEFAULT_MEMBERS,
    DEFAULT_GALLERY: DEFAULT_GALLERY,
    DEFAULT_ANNOUNCEMENTS: DEFAULT_ANNOUNCEMENTS,
    clone: clone
  };
})(window);
