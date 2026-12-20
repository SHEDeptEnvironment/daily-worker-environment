// Data bawaan & utilitas bersama (diimpor lengkap dari daily_worker_pro HTML + kompatibel Google Sheets)
window.DW_DATA = (() => {
  const DEFAULTS = {
    instansi: 'OFFICE WORK MANAGEMENT',
    members: ['Budi Santoso', 'Siti Rahma', 'Ahmad Fauzi', 'Dewi Lestari'],
    groups: ['Tim Administrasi', 'Tim Operasional'],
    types: [
      'Administrasi',
      'Koordinasi',
      'Inspeksi',
      'Pelaporan',
      'Kebersihan & Kerapian',
      'Lainnya',
    ],
  };

  const ECO_EVER = [
    ['q', '“Ancaman terbesar bagi planet kita adalah keyakinan bahwa orang lain akan menyelamatkannya.”', 'Robert Swan, penjelajah kutub'],
    ['t', 'Matikan lampu, AC, dan perangkat elektronik yang tidak dipakai sebelum meninggalkan ruangan. Hemat listrik, hemat biaya, kurangi emisi.', ''],
    ['f', 'Indonesia termasuk negara dengan keanekaragaman hayati terkaya di dunia. Menjaga hutan berarti menjaga warisan yang tak ternilai.', ''],
    ['q', '“Yang Anda lakukan membuat perbedaan, dan Anda harus memutuskan perbedaan apa yang ingin Anda buat.”', 'Jane Goodall, primatolog dan pegiat lingkungan'],
    ['t', 'Bawa tumbler dan tas belanja sendiri. Kebiasaan kecil yang dilakukan bersama-sama mengurangi sampah plastik secara nyata.', ''],
    ['h', 'Hari Peduli Sampah Nasional 21 Februari · Hari Bumi 22 April · Hari Lingkungan Hidup Sedunia 5 Juni.', 'Ayo jadikan setiap hari sebagai hari peduli lingkungan'],
    ['q', '“Bumi cukup untuk kebutuhan semua orang, tetapi tidak untuk keserakahan setiap orang.”', 'Dikaitkan dengan Mahatma Gandhi'],
    ['f', 'Hutan mangrove melindungi pesisir dari abrasi dan menjadi tempat berkembang biak ikan, udang, dan kepiting.', ''],
    ['t', 'Cetak seperlunya, gunakan kertas bolak-balik, dan pisahkan sampah kertas agar bisa didaur ulang.', ''],
    ['q', 'Lingkungan yang bersih bukan hadiah dari alam, melainkan hasil kebiasaan kecil kita setiap hari.', 'Kata bijak'],
    ['p', 'PROPER (Program Penilaian Peringkat Kinerja Perusahaan dalam Pengelolaan Lingkungan Hidup) dari KLH/BPLH menilai perusahaan dalam lima peringkat warna: Hitam, Merah, Biru, Hijau, dan Emas.', 'Sumber: KLH/BPLH'],
    ['p', 'Hasil PROPER terakhir: 39 perusahaan meraih peringkat Emas pada periode 2024–2025, dari 5.476 perusahaan yang dinilai. Diumumkan pada Anugerah PROPER 7 April 2026.', 'Sumber: KLH/BPLH, Katadata, JawaPos'],
  ];

  const ECO_NEWS = [
    ['2026-11-24', 'COP31 di Antalya, Turki, berakhir pada 22 November 2026 tanpa kesepakatan payung (cover decision). Pegiat iklim di Indonesia mengingatkan bahwa aksi mitigasi dan adaptasi tidak boleh berhenti.', 'JPNN', 'n'],
    ['2026-11-23', 'BMKG: sebagian besar wilayah Indonesia memasuki musim hujan pada November–Desember 2026, dengan puncak diperkirakan Desember hingga Februari 2027. Waspadai banjir dan longsor, dan pastikan saluran air bebas sampah.', 'BMKG via Antara dan InfoPublik', 'n'],
    ['2026-11-19', 'KLH/BPLH menyurati Kementerian ESDM agar perairan sekitar Taman Nasional Ujung Kulon dikeluarkan dari WUP, karena nilai konservasinya sangat tinggi dan populasi spesiesnya sangat terbatas.', 'Antara', 'k'],
    ['2026-11-10', 'KLH/BPLH menyoroti pentingnya pengelolaan limbah yang aman dalam Asia-Pacific Landfill Symposium (APLAS) ke-13 di Bandung, 9 November 2026.', 'Antara', 'k'],
    ['2026-10-08', 'KLH/BPLH menegaskan kebakaran hutan dan lahan yang berulang di area konsesi dapat memengaruhi penilaian PROPER. Kriteria terbaru juga mencakup pengelolaan gambut dan pengendalian kerusakan lahan.', 'Katadata', 'p'],
    ['2026-10-08', 'Sosialisasi PROPER 2025–2026: KLH/BPLH mendorong perusahaan tidak sekadar taat secara administratif, tetapi mencapai kinerja lingkungan di atas standar yang diwajibkan.', 'KLH/BPLH', 'p'],
  ];

  const NEWS_WIN = { n: 14, k: 30, p: 60 };

  const CAT_LABELS = {
    n: 'Isu terkini',
    k: 'Info KLH',
    p: 'PROPER KLH',
    q: 'Kata bijak',
    f: 'Fakta lingkungan',
    t: 'Tips hijau',
    h: 'Hari penting',
    team: 'Info tim',
  };

  const LEAF_SVG = `<svg viewBox="0 0 64 64" role="img" aria-label="Logo Daily Worker"><defs><linearGradient id="ecoDyn" x1="8" y1="4" x2="56" y2="62" gradientUnits="userSpaceOnUse"><stop stop-color="#4ADE80"/><stop offset="1" stop-color="#047857"/></linearGradient></defs><rect x="2" y="2" width="60" height="60" rx="18" fill="url(#ecoDyn)"/><path d="M47 14C27 14 15 27 16.5 44c.3 3 1.5 5 3 6.5 3.5 1.5 7 1.5 10 .8C43 48.5 50 34 47 14Z" fill="#fff"/><path d="M20 49c5-9 12-18 22-27" fill="none" stroke="#059669" stroke-width="2.8" stroke-linecap="round"/><path d="M28 40.5l-.5-8M34 33.5l5.5-.5M25.5 44.5l-6-1" fill="none" stroke="#6EE7B7" stroke-width="2.2" stroke-linecap="round"/></svg>`;

  return { DEFAULTS, ECO_EVER, ECO_NEWS, NEWS_WIN, CAT_LABELS, LEAF_SVG };
})();
