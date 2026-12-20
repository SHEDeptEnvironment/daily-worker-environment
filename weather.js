// Modul Prakiraan & Kondisi Cuaca + Penyesuaian Suasana Layar Otomatis
window.DWWeather = (() => {
  const LS_LOC = 'dw_weather_loc';
  const LS_ATM = 'dw_weather_auto_atm';

  const DEFAULT_LOC = {
    name: 'Jakarta Pusat',
    region: 'DKI Jakarta, Indonesia',
    lat: -6.1754,
    lng: 106.8272,
  };

  const QUICK_CITIES = [
    { name: 'Jakarta', region: 'DKI Jakarta, Indonesia', lat: -6.2088, lng: 106.8456 },
    { name: 'Bandung', region: 'Jawa Barat, Indonesia', lat: -6.9175, lng: 107.6191 },
    { name: 'Surabaya', region: 'Jawa Timur, Indonesia', lat: -7.2575, lng: 112.7521 },
    { name: 'Balikpapan', region: 'Kalimantan Timur, Indonesia', lat: -1.2379, lng: 116.8529 },
    { name: 'Makassar', region: 'Sulawesi Selatan, Indonesia', lat: -5.1477, lng: 119.4327 },
    { name: 'Medan', region: 'Sumatera Utara, Indonesia', lat: 3.5952, lng: 98.6722 },
  ];

  const COND_ID = {
    CLEAR: 'Cerah',
    MOSTLY_CLEAR: 'Cerah Berawan Ringan',
    PARTLY_CLOUDY: 'Cerah Berawan',
    MOSTLY_CLOUDY: 'Berawan Tebal',
    CLOUDY: 'Berawan',
    OVERCAST: 'Mendung',
    FOG: 'Berkabut',
    LIGHT_FOG: 'Kabut Tipis',
    MIST: 'Berkabut Tipis',
    HAZE: 'Kabut Asap Ringan',
    WINDY: 'Berangin',
    WIND_AND_RAIN: 'Hujan & Angin Kencang',
    LIGHT_RAIN_SHOWERS: 'Hujan Lokal Ringan',
    CHANCE_OF_SHOWERS: 'Berpotensi Hujan Lokal',
    SCATTERED_SHOWERS: 'Hujan Tersebar',
    RAIN_SHOWERS: 'Hujan Lokal',
    HEAVY_RAIN_SHOWERS: 'Hujan Lokal Lebat',
    LIGHT_TO_MODERATE_RAIN: 'Hujan Ringan–Sedang',
    MODERATE_TO_HEAVY_RAIN: 'Hujan Sedang–Lebat',
    RAIN: 'Hujan',
    LIGHT_RAIN: 'Hujan Ringan',
    HEAVY_RAIN: 'Hujan Lebat',
    RAIN_PERIODICALLY_HEAVY: 'Hujan Lebat Berkala',
    LIGHT_SNOW_SHOWERS: 'Hujan Salju Ringan',
    CHANCE_OF_SNOW_SHOWERS: 'Berpotensi Salju Ringan',
    SCATTERED_SNOW_SHOWERS: 'Salju Tersebar',
    SNOW_SHOWERS: 'Hujan Salju',
    HEAVY_SNOW_SHOWERS: 'Hujan Salju Lebat',
    LIGHT_SNOW: 'Salju Ringan',
    MODERATE_SNOW: 'Salju Sedang',
    HEAVY_SNOW: 'Salju Lebat',
    SNOW: 'Salju',
    SNOWSTORM: 'Badai Salju',
    RAIN_AND_SNOW: 'Hujan & Salju',
    HAIL: 'Hujan Es',
    HAIL_SHOWERS: 'Hujan Es Lokal',
    THUNDERSTORM: 'Badai Petir',
    THUNDERSHOWER: 'Hujan Disertai Petir',
    LIGHT_THUNDERSTORM_RAIN: 'Hujan Ringan & Petir',
    SCATTERED_THUNDERSTORMS: 'Badai Petir Tersebar',
    HEAVY_THUNDERSTORM: 'Badai Petir Lebat',
  };

  const CARDINAL_ID = {
    NORTH: 'Utara',
    NORTH_NORTHEAST: 'Utara–Timur Laut',
    NORTHEAST: 'Timur Laut',
    EAST_NORTHEAST: 'Timur–Timur Laut',
    EAST: 'Timur',
    EAST_SOUTHEAST: 'Timur–Tenggara',
    SOUTHEAST: 'Tenggara',
    SOUTH_SOUTHEAST: 'Selatan–Tenggara',
    SOUTH: 'Selatan',
    SOUTH_SOUTHWEST: 'Selatan–Barat Daya',
    SOUTHWEST: 'Barat Daya',
    WEST_SOUTHWEST: 'Barat–Barat Daya',
    WEST: 'Barat',
    WEST_NORTHWEST: 'Barat–Barat Laut',
    NORTHWEST: 'Barat Laut',
    NORTH_NORTHWEST: 'Utara–Barat Laut',
  };

  const ATM_LABELS = {
    'clear-day': 'Cerah Siang',
    'clear-night': 'Malam Cerah',
    'partly-cloudy': 'Cerah Berawan',
    cloudy: 'Berawan / Mendung',
    rain: 'Hujan',
    storm: 'Badai Petir',
    fog: 'Berkabut',
  };

  const SEV_LABELS = {
    EXTREME: 'Ekstrem',
    SEVERE: 'Berat',
    MODERATE: 'Sedang',
    MINOR: 'Ringan',
    UNKNOWN: 'Informasi',
  };

  const SCENE_PRESETS = {
    'clear-day': {
      label: 'Cerah',
      isDaytime: true,
      temp: 32,
      feels: 35,
      humidity: 54,
      wind: 11,
      windGust: 18,
      windDeg: 65,
      windCard: 'Timur–Timur Laut',
      rainProb: 5,
      rainQpf: 0,
      uv: 8,
      cloud: 12,
      vis: 16,
      pressure: 1014,
      dew: 21,
      type: 'CLEAR',
    },
    cloudy: {
      label: 'Berawan',
      isDaytime: true,
      temp: 27,
      feels: 29,
      humidity: 72,
      wind: 16,
      windGust: 24,
      windDeg: 210,
      windCard: 'Selatan–Barat Daya',
      rainProb: 25,
      rainQpf: 0.2,
      uv: 4,
      cloud: 82,
      vis: 12,
      pressure: 1011,
      dew: 22,
      type: 'CLOUDY',
    },
    rain: {
      label: 'Hujan',
      isDaytime: true,
      temp: 24,
      feels: 25,
      humidity: 89,
      wind: 22,
      windGust: 34,
      windDeg: 255,
      windCard: 'Barat–Barat Daya',
      rainProb: 85,
      rainQpf: 6.4,
      uv: 1,
      cloud: 94,
      vis: 6,
      pressure: 1007,
      dew: 22,
      type: 'RAIN',
    },
    storm: {
      label: 'Badai Petir',
      isDaytime: false,
      temp: 22,
      feels: 22,
      humidity: 94,
      wind: 38,
      windGust: 54,
      windDeg: 290,
      windCard: 'Barat–Barat Laut',
      rainProb: 95,
      rainQpf: 14.8,
      uv: 0,
      cloud: 100,
      vis: 3,
      pressure: 1002,
      dew: 21,
      type: 'THUNDERSTORM',
    },
    'clear-night': {
      label: 'Malam Cerah',
      isDaytime: false,
      temp: 25,
      feels: 26,
      humidity: 76,
      wind: 9,
      windGust: 14,
      windDeg: 135,
      windCard: 'Tenggara',
      rainProb: 10,
      rainQpf: 0,
      uv: 0,
      cloud: 18,
      vis: 14,
      pressure: 1013,
      dew: 20,
      type: 'CLEAR',
    },
  };

  let state = {
    loc: readSavedLoc(),
    autoAtm: readAutoAtm(),
    previewScene: 'live', // 'live' | 'clear-day' | 'cloudy' | 'rain' | 'storm' | 'clear-night'
    prevNumbers: { temp: 28, humidity: 65, wind: 12 },
    data: null,
    loading: false,
    error: '',
    expandedDay: -1,
    hourlyPoints: [],
    lastAtmosphere: '',
    initialized: false,
  };

  let canvasAnim = {
    rafId: 0,
    mode: '',
    particles: [],
    lastTs: 0,
    width: 0,
    height: 0,
    dpr: 1,
    flashTimer: null,
    bound: false,
  };

  const $ = (id) => document.getElementById(id);
  const g = () => window.gsap;
  const reduced = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canAnimate = () => Boolean(g()) && !reduced();

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[c]));
  }

  function safeHttpUrl(raw) {
    if (!raw) return '';
    try {
      const u = new URL(String(raw));
      return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
    } catch {
      return '';
    }
  }

  function readSavedLoc() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_LOC) || 'null');
      if (raw && Number.isFinite(Number(raw.lat)) && Number.isFinite(Number(raw.lng)) && raw.name) {
        return {
          name: String(raw.name),
          region: String(raw.region || ''),
          lat: Number(raw.lat),
          lng: Number(raw.lng),
        };
      }
    } catch {
      // ignore
    }
    return { ...DEFAULT_LOC };
  }

  function saveLoc(loc) {
    try {
      localStorage.setItem(LS_LOC, JSON.stringify({
        name: loc.name,
        region: loc.region || '',
        lat: loc.lat,
        lng: loc.lng,
      }));
    } catch {
      // ignore
    }
  }

  function readAutoAtm() {
    try {
      const v = localStorage.getItem(LS_ATM);
      return v === null ? true : v === '1';
    } catch {
      return true;
    }
  }

  function saveAutoAtm(val) {
    try {
      localStorage.setItem(LS_ATM, val ? '1' : '0');
    } catch {
      // ignore
    }
  }

  function notifyQuota() {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }

  function condText(cond) {
    const type = cond?.type || '';
    if (COND_ID[type]) return COND_ID[type];
    return cond?.description?.text || 'Kondisi Cuaca';
  }

  function mapAtmosphere(type, isDaytime) {
    const t = String(type || '').toUpperCase();
    if (t.includes('THUNDER') || t.includes('SNOWSTORM') || t.includes('HAIL')) {
      return 'storm';
    }
    if (t.includes('RAIN') || t.includes('SHOWER') || t.includes('DRIZZLE') || t.includes('SNOW')) {
      return 'rain';
    }
    if (t.includes('FOG') || t.includes('MIST') || t.includes('HAZE')) {
      return 'fog';
    }
    if (t === 'CLOUDY' || t === 'MOSTLY_CLOUDY' || t === 'OVERCAST') {
      return 'cloudy';
    }
    if (t === 'PARTLY_CLOUDY' || t === 'MOSTLY_CLEAR') {
      return isDaytime === false ? 'clear-night' : 'partly-cloudy';
    }
    return isDaytime === false ? 'clear-night' : 'clear-day';
  }

  function uvLevel(uv) {
    const v = Number(uv) || 0;
    if (v <= 2) return { label: 'Rendah', tone: 'ok' };
    if (v <= 5) return { label: 'Sedang', tone: 'wip' };
    if (v <= 7) return { label: 'Tinggi', tone: 'wip' };
    if (v <= 10) return { label: 'Sangat Tinggi', tone: 'bad' };
    return { label: 'Ekstrem', tone: 'bad' };
  }

  function cardinalId(card) {
    return CARDINAL_ID[String(card || '').toUpperCase()] || '—';
  }

  function fmtTimeInTz(iso, tz) {
    if (!iso) return '—';
    try {
      return new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: tz || 'Asia/Jakarta',
      }).format(new Date(iso));
    } catch {
      return '—';
    }
  }

  function fmtDayLabel(displayDate, index) {
    if (!displayDate) return '—';
    const d = new Date(Date.UTC(displayDate.year, displayDate.month - 1, displayDate.day, 12));
    if (index === 0) return 'Hari ini';
    if (index === 1) return 'Besok';
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(d);
  }

  function fmtHour(hourItem) {
    const dt = hourItem?.displayDateTime;
    if (dt && Number.isFinite(dt.hours)) {
      return `${String(dt.hours).padStart(2, '0')}:00`;
    }
    return fmtTimeInTz(hourItem?.interval?.startTime, state.data?.timeZone);
  }

  // ---- Bespoke Animated Weather SVG Icons ----
  function weatherIconSvg(type, isDaytime = true, sizeClass = 'wx-ico-lg') {
    const atm = mapAtmosphere(type, isDaytime);
    const uid = Math.random().toString(36).slice(2, 7);

    if (atm === 'clear-day') {
      return `<svg class="wx-svg wx-sun ${sizeClass}" viewBox="0 0 96 96" aria-hidden="true">
        <defs>
          <radialGradient id="sg${uid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#FEF08A"/>
            <stop offset="65%" stop-color="#F59E0B"/>
            <stop offset="100%" stop-color="#D97706"/>
          </radialGradient>
        </defs>
        <g class="wx-rays" stroke="#F59E0B" stroke-width="4.2" stroke-linecap="round">
          <line x1="48" y1="9" x2="48" y2="20"/>
          <line x1="48" y1="76" x2="48" y2="87"/>
          <line x1="9" y1="48" x2="20" y2="48"/>
          <line x1="76" y1="48" x2="87" y2="48"/>
          <line x1="20.4" y1="20.4" x2="28.2" y2="28.2"/>
          <line x1="67.8" y1="67.8" x2="75.6" y2="75.6"/>
          <line x1="75.6" y1="20.4" x2="67.8" y2="28.2"/>
          <line x1="28.2" y1="67.8" x2="20.4" y2="75.6"/>
        </g>
        <circle class="wx-sun-core" cx="48" cy="48" r="21" fill="url(#sg${uid})"/>
      </svg>`;
    }

    if (atm === 'clear-night') {
      return `<svg class="wx-svg wx-night ${sizeClass}" viewBox="0 0 96 96" aria-hidden="true">
        <defs>
          <linearGradient id="ng${uid}" x1="20" y1="16" x2="74" y2="78" gradientUnits="userSpaceOnUse">
            <stop stop-color="#E0E7FF"/>
            <stop offset="1" stop-color="#818CF8"/>
          </linearGradient>
        </defs>
        <circle class="wx-star s1" cx="72" cy="24" r="2.8" fill="#FEF08A"/>
        <circle class="wx-star s2" cx="24" cy="30" r="2" fill="#E0E7FF"/>
        <circle class="wx-star s3" cx="78" cy="48" r="1.9" fill="#C7D2FE"/>
        <path class="wx-moon" d="M62 60.5A22 22 0 1 1 39.5 22a18 18 0 1 0 22.5 38.5z" fill="url(#ng${uid})"/>
      </svg>`;
    }

    if (atm === 'partly-cloudy') {
      return `<svg class="wx-svg wx-pc ${sizeClass}" viewBox="0 0 96 96" aria-hidden="true">
        <defs>
          <radialGradient id="pg${uid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#FDE047"/>
            <stop offset="100%" stop-color="#F59E0B"/>
          </radialGradient>
          <linearGradient id="cg${uid}" x1="18" y1="44" x2="78" y2="76" gradientUnits="userSpaceOnUse">
            <stop stop-color="#F8FAFC"/>
            <stop offset="1" stop-color="#CBD5E1"/>
          </linearGradient>
        </defs>
        <g class="wx-sun-behind">
          <circle cx="58" cy="34" r="15" fill="url(#pg${uid})"/>
          <g class="wx-rays-slow" stroke="#F59E0B" stroke-width="3" stroke-linecap="round">
            <line x1="58" y1="11" x2="58" y2="16"/>
            <line x1="76" y1="19" x2="72" y2="23"/>
            <line x1="81" y1="34" x2="76" y2="34"/>
            <line x1="40" y1="19" x2="44" y2="23"/>
          </g>
        </g>
        <path class="wx-cloud-drift" d="M27 72h42a13 13 0 0 0 2-25.8A18 18 0 0 0 36 41a15 15 0 0 0-9 31z" fill="url(#cg${uid})" stroke="rgba(148,163,184,0.45)" stroke-width="1.5"/>
      </svg>`;
    }

    if (atm === 'cloudy') {
      return `<svg class="wx-svg wx-cloudy ${sizeClass}" viewBox="0 0 96 96" aria-hidden="true">
        <defs>
          <linearGradient id="cb${uid}" x1="12" y1="30" x2="84" y2="76" gradientUnits="userSpaceOnUse">
            <stop stop-color="#E2E8F0"/>
            <stop offset="1" stop-color="#94A3B8"/>
          </linearGradient>
        </defs>
        <path class="wx-cloud-back" d="M34 52h36a10 10 0 0 0 1-19.9A13 13 0 0 0 46 28a11 11 0 0 0-12 24z" fill="#94A3B8" opacity="0.6"/>
        <path class="wx-cloud-drift" d="M22 72h48a13 13 0 0 0 2-25.8A18 18 0 0 0 37 41a15 15 0 0 0-15 31z" fill="url(#cb${uid})" stroke="rgba(100,116,139,0.28)" stroke-width="1.4"/>
      </svg>`;
    }

    if (atm === 'rain') {
      return `<svg class="wx-svg wx-rain ${sizeClass}" viewBox="0 0 96 96" aria-hidden="true">
        <defs>
          <linearGradient id="rg${uid}" x1="14" y1="26" x2="80" y2="62" gradientUnits="userSpaceOnUse">
            <stop stop-color="#CBD5E1"/>
            <stop offset="1" stop-color="#64748B"/>
          </linearGradient>
        </defs>
        <path class="wx-cloud-drift" d="M24 58h46a12 12 0 0 0 2-23.8A17 17 0 0 0 39 29a14 14 0 0 0-15 29z" fill="url(#rg${uid})"/>
        <g stroke="#38BDF8" stroke-width="3.6" stroke-linecap="round">
          <line class="wx-drop d1" x1="34" y1="64" x2="29" y2="79"/>
          <line class="wx-drop d2" x1="49" y1="64" x2="44" y2="81"/>
          <line class="wx-drop d3" x1="64" y1="64" x2="59" y2="78"/>
        </g>
      </svg>`;
    }

    if (atm === 'storm') {
      return `<svg class="wx-svg wx-storm ${sizeClass}" viewBox="0 0 96 96" aria-hidden="true">
        <defs>
          <linearGradient id="st${uid}" x1="14" y1="22" x2="82" y2="58" gradientUnits="userSpaceOnUse">
            <stop stop-color="#94A3B8"/>
            <stop offset="1" stop-color="#334155"/>
          </linearGradient>
        </defs>
        <path class="wx-cloud-drift" d="M22 56h48a12 12 0 0 0 2-23.8A17 17 0 0 0 39 27a14 14 0 0 0-17 29z" fill="url(#st${uid})"/>
        <polygon class="wx-bolt" points="51,48 39,67 48,67 43,84 61,62 51,62 57,48" fill="#FACC15" stroke="#FEF08A" stroke-width="1"/>
        <line class="wx-drop d1" x1="30" y1="62" x2="25" y2="76" stroke="#38BDF8" stroke-width="3.2" stroke-linecap="round"/>
        <line class="wx-drop d3" x1="68" y1="62" x2="63" y2="76" stroke="#38BDF8" stroke-width="3.2" stroke-linecap="round"/>
      </svg>`;
    }

    // fog
    return `<svg class="wx-svg wx-fog ${sizeClass}" viewBox="0 0 96 96" aria-hidden="true">
      <path class="wx-cloud-drift" d="M24 50h46a11 11 0 0 0 1-21.9A15 15 0 0 0 42 24a13 13 0 0 0-18 26z" fill="#CBD5E1" opacity="0.88"/>
      <g stroke="#94A3B8" stroke-width="4" stroke-linecap="round">
        <line class="wx-mist m1" x1="18" y1="60" x2="72" y2="60"/>
        <line class="wx-mist m2" x1="26" y1="70" x2="78" y2="70"/>
        <line class="wx-mist m3" x1="20" y1="80" x2="64" y2="80"/>
      </g>
    </svg>`;
  }

  // ---- Field Work Recommendation ----
  function fieldAdvice(cur, alerts) {
    if (alerts && alerts.length) {
      return {
        tone: 'bad',
        title: 'Perhatian peringatan cuaca aktif',
        text: 'Tinjau peringatan resmi di atas sebelum menjadwalkan inspeksi atau pekerjaan luar ruang.',
      };
    }
    const type = String(cur?.weatherCondition?.type || '').toUpperCase();
    const rainProb = Number(cur?.precipitation?.probability?.percent) || 0;
    const wind = Number(cur?.wind?.speed?.value) || 0;
    const uv = Number(cur?.uvIndex) || 0;
    const temp = Number(cur?.temperature?.degrees) || 0;

    if (type.includes('THUNDER') || type.includes('HAIL')) {
      return {
        tone: 'bad',
        title: 'Tunda pekerjaan luar ruang',
        text: 'Aktivitas petir berisiko tinggi bagi pekerja lapangan. Amankan peralatan logam dan berlindung di ruang tertutup.',
      };
    }
    if (type.includes('HEAVY_RAIN') || wind >= 35) {
      return {
        tone: 'wip',
        title: 'Waspada hujan lebat atau angin kencang',
        text: 'Batasi aktivitas di area terbuka/tinggi, periksa drainase, dan gunakan APD tahan air.',
      };
    }
    if (type.includes('RAIN') || type.includes('SHOWER') || rainProb >= 55) {
      return {
        tone: 'inf',
        title: 'Siapkan jas hujan & alas anti-slip',
        text: `Peluang hujan ${rainProb}% saat ini. Prioritaskan tugas indoor atau lakukan pengecekan lapangan lebih singkat.`,
      };
    }
    if (uv >= 8 || temp >= 34) {
      return {
        tone: 'wip',
        title: 'Indeks panas / UV tinggi',
        text: 'Gunakan topi, pelindung kulit, dan jadwalkan jeda hidrasi berkala bagi tim di lapangan.',
      };
    }
    return {
      tone: 'ok',
      title: 'Kondisi mendukung kerja lapangan',
      text: 'Cuaca relatif kondusif untuk inspeksi luar ruang, pemantauan lingkungan, dan dokumentasi lapangan.',
    };
  }

  // ---- Atmospheric Canvas Engine ----
  function resizeCanvas() {
    const cv = $('weatherCanvas');
    if (!cv) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvasAnim.width = w;
    canvasAnim.height = h;
    canvasAnim.dpr = dpr;
    cv.width = Math.max(1, Math.round(w * dpr));
    cv.height = Math.max(1, Math.round(h * dpr));
    cv.style.width = `${w}px`;
    cv.style.height = `${h}px`;
    const ctx = cv.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function seedParticles(mode) {
    const w = canvasAnim.width || window.innerWidth;
    const h = canvasAnim.height || window.innerHeight;
    const list = [];

    if (mode === 'rain' || mode === 'storm') {
      const count = mode === 'storm' ? 95 : 62;
      for (let i = 0; i < count; i++) {
        list.push({
          x: Math.random() * (w + 180) - 90,
          y: Math.random() * h,
          len: mode === 'storm' ? 18 + Math.random() * 20 : 12 + Math.random() * 14,
          speed: mode === 'storm' ? 560 + Math.random() * 260 : 380 + Math.random() * 180,
          alpha: mode === 'storm' ? 0.16 + Math.random() * 0.2 : 0.11 + Math.random() * 0.16,
          width: mode === 'storm' ? 1.3 : 1,
        });
      }
    } else if (mode === 'clear-night') {
      const count = 48;
      for (let i = 0; i < count; i++) {
        list.push({
          x: Math.random() * w,
          y: Math.random() * h * 0.72,
          r: 0.7 + Math.random() * 1.5,
          phase: Math.random() * Math.PI * 2,
          speed: 0.6 + Math.random() * 1.4,
        });
      }
    } else if (mode === 'clear-day') {
      const count = 22;
      for (let i = 0; i < count; i++) {
        list.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 1.5 + Math.random() * 3.2,
          vx: 8 + Math.random() * 12,
          vy: -4 - Math.random() * 8,
          alpha: 0.08 + Math.random() * 0.14,
        });
      }
    } else if (mode === 'partly-cloudy' || mode === 'cloudy' || mode === 'fog') {
      const count = mode === 'fog' ? 7 : 6;
      for (let i = 0; i < count; i++) {
        list.push({
          x: Math.random() * w,
          y: mode === 'fog' ? h * (0.14 + (i / count) * 0.78) : 40 + Math.random() * h * 0.45,
          rx: mode === 'fog' ? 240 + Math.random() * 220 : 120 + Math.random() * 160,
          ry: mode === 'fog' ? 38 + Math.random() * 30 : 34 + Math.random() * 36,
          vx: mode === 'fog' ? 14 + Math.random() * 12 : 9 + Math.random() * 10,
          alpha: mode === 'fog' ? 0.05 + Math.random() * 0.05 : 0.035 + Math.random() * 0.04,
        });
      }
    }
    canvasAnim.particles = list;
  }

  function stopAtmosphereLoop() {
    if (canvasAnim.rafId) {
      cancelAnimationFrame(canvasAnim.rafId);
      canvasAnim.rafId = 0;
    }
    if (canvasAnim.flashTimer) {
      clearTimeout(canvasAnim.flashTimer);
      canvasAnim.flashTimer = null;
    }
  }

  function clearCanvas() {
    const cv = $('weatherCanvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvasAnim.width || cv.width, canvasAnim.height || cv.height);
  }

  function scheduleFlash() {
    if (canvasAnim.flashTimer) clearTimeout(canvasAnim.flashTimer);
    if (canvasAnim.mode !== 'storm' || reduced() || !state.autoAtm) return;
    const delay = 5200 + Math.random() * 6800;
    canvasAnim.flashTimer = setTimeout(() => {
      if (canvasAnim.mode !== 'storm' || document.hidden || reduced()) return;
      const el = document.querySelector('#weatherAtmosphere .wa-flash');
      if (el && canAnimate()) {
        g().killTweensOf(el);
        g().timeline()
          .to(el, { opacity: 0.24, duration: 0.07, ease: 'power1.out' })
          .to(el, { opacity: 0.04, duration: 0.12 })
          .to(el, { opacity: 0.18, duration: 0.08 })
          .to(el, { opacity: 0, duration: 0.45, ease: 'power2.out' });
      }
      scheduleFlash();
    }, delay);
  }

  function tickAtmosphere(ts) {
    if (!state.autoAtm || !canvasAnim.mode || document.hidden || reduced()) {
      canvasAnim.rafId = 0;
      return;
    }
    const cv = $('weatherCanvas');
    const ctx = cv ? cv.getContext('2d') : null;
    if (!ctx) return;

    const dt = canvasAnim.lastTs ? Math.min((ts - canvasAnim.lastTs) / 1000, 0.05) : 0.016;
    canvasAnim.lastTs = ts;
    const w = canvasAnim.width;
    const h = canvasAnim.height;
    const isDark = document.documentElement.dataset.theme === 'dark';
    const mode = canvasAnim.mode;

    ctx.clearRect(0, 0, w, h);

    if (mode === 'rain' || mode === 'storm') {
      const slant = mode === 'storm' ? -0.24 : -0.14;
      ctx.strokeStyle = isDark ? '#7dd3fc' : '#0284c7';
      ctx.lineCap = 'round';
      for (const p of canvasAnim.particles) {
        p.y += p.speed * dt;
        p.x += p.speed * slant * dt;
        if (p.y > h + 30 || p.x < -120) {
          p.y = -20 - Math.random() * 140;
          p.x = Math.random() * (w + 180);
        }
        ctx.globalAlpha = isDark ? p.alpha * 1.15 : p.alpha * 0.9;
        ctx.lineWidth = p.width;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.len * slant, p.y + p.len);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (mode === 'clear-night') {
      const color = isDark ? '#e0e7ff' : '#4338ca';
      ctx.fillStyle = color;
      for (const p of canvasAnim.particles) {
        p.phase += p.speed * dt;
        const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(p.phase));
        ctx.globalAlpha = isDark ? tw * 0.55 : tw * 0.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (mode === 'clear-day') {
      const color = isDark ? '#fde68a' : '#f59e0b';
      ctx.fillStyle = color;
      for (const p of canvasAnim.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10;
        ctx.globalAlpha = isDark ? p.alpha * 0.85 : p.alpha * 0.75;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (mode === 'partly-cloudy' || mode === 'cloudy' || mode === 'fog') {
      const rgb = isDark ? '148, 163, 184' : mode === 'fog' ? '100, 116, 139' : '100, 116, 139';
      for (const p of canvasAnim.particles) {
        p.x += p.vx * dt;
        if (p.x - p.rx > w + 60) p.x = -p.rx - 40;
        const grad = ctx.createRadialGradient(p.x, p.y, p.ry * 0.1, p.x, p.y, p.rx);
        grad.addColorStop(0, `rgba(${rgb}, ${p.alpha})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    canvasAnim.rafId = requestAnimationFrame(tickAtmosphere);
  }

  function applyAtmosphere(atmosphere) {
    state.lastAtmosphere = atmosphere || '';
    const root = document.documentElement;
    const layer = $('weatherAtmosphere');
    if (!layer) return;

    if (!state.autoAtm || !atmosphere) {
      delete root.dataset.weather;
      layer.classList.remove('active');
      canvasAnim.mode = '';
      stopAtmosphereLoop();
      clearCanvas();
      return;
    }

    root.dataset.weather = atmosphere;
    layer.classList.add('active');

    const modeChanged = canvasAnim.mode !== atmosphere;
    canvasAnim.mode = atmosphere;
    resizeCanvas();

    if (modeChanged || !canvasAnim.particles.length) {
      seedParticles(atmosphere);
    }

    stopAtmosphereLoop();
    if (!reduced() && !document.hidden) {
      canvasAnim.lastTs = 0;
      canvasAnim.rafId = requestAnimationFrame(tickAtmosphere);
      if (atmosphere === 'storm') scheduleFlash();
    } else {
      clearCanvas();
    }
  }

  // ---- Hourly Canvas Chart ----
  function drawHourlyChart(progress = 1) {
    const cv = $('cWeatherHour');
    if (!cv || !state.data?.hourly?.length) return;
    const list = state.data.hourly.slice(0, 12);
    const wrap = cv.parentElement;
    const W = Math.max(300, wrap.clientWidth || 640);
    const H = 220;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    cv.style.width = `${W}px`;
    cv.style.height = `${H}px`;

    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const isDark = document.documentElement.dataset.theme === 'dark';
    const inkMuted = isDark ? '#9bb5a6' : '#536b5e';
    const inkMain = isDark ? '#e8f4ec' : '#0f2419';
    const gridColor = isDark ? 'rgba(210,238,220,0.09)' : 'rgba(15,36,25,0.08)';
    const lineColor = isDark ? '#38bdf8' : '#0284c7';
    const barColor = isDark ? 'rgba(96,165,250,0.22)' : 'rgba(37,99,235,0.16)';

    const pad = { l: 38, r: 22, t: 24, b: 36 };
    const cw = W - pad.l - pad.r;
    const ch = H - pad.t - pad.b;

    const temps = list.map((h) => Number(h?.temperature?.degrees) || 0);
    const rawMin = Math.min(...temps);
    const rawMax = Math.max(...temps);
    const minT = Math.floor(rawMin - 2);
    const maxT = Math.ceil(rawMax + 2);
    const spanT = Math.max(2, maxT - minT);

    // Horizontal gridlines
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const steps = 4;
    for (let i = 0; i <= steps; i++) {
      const y = pad.t + (ch * i) / steps;
      const val = maxT - (spanT * i) / steps;
      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(pad.l + cw, y);
      ctx.stroke();

      ctx.fillStyle = inkMuted;
      ctx.fillText(`${Math.round(val)}°`, pad.l - 8, y);
    }

    const stepX = list.length > 1 ? cw / (list.length - 1) : cw;
    const pts = list.map((h, i) => {
      const t = Number(h?.temperature?.degrees) || 0;
      const rain = Number(h?.precipitation?.probability?.percent) || 0;
      const x = pad.l + i * stepX;
      const y = pad.t + ch - ((t - minT) / spanT) * ch;
      return {
        x,
        y,
        temp: t,
        rain,
        time: fmtHour(h),
        cond: condText(h?.weatherCondition),
        wind: Number(h?.wind?.speed?.value) || 0,
      };
    });
    state.hourlyPoints = pts;

    // Rain probability bars (subtle bottom bars)
    const barW = Math.max(6, Math.min(20, stepX * 0.42));
    ctx.fillStyle = barColor;
    pts.forEach((p) => {
      const bh = (p.rain / 100) * (ch * 0.55) * progress;
      if (bh > 1) {
        ctx.beginPath();
        ctx.roundRect(p.x - barW / 2, pad.t + ch - bh, barW, bh, [4, 4, 0, 0]);
        ctx.fill();
      }
    });

    // Clip to draw-in progress
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad.l - 6, 0, cw * progress + 12, H);
    ctx.clip();

    // Area under temperature line
    const grad = ctx.createLinearGradient(0, pad.t, 0, pad.t + ch);
    grad.addColorStop(0, isDark ? 'rgba(56,189,248,0.28)' : 'rgba(2,132,199,0.20)');
    grad.addColorStop(1, 'rgba(56,189,248,0)');

    ctx.beginPath();
    pts.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else {
        const prev = pts[i - 1];
        const cx = (prev.x + p.x) / 2;
        ctx.bezierCurveTo(cx, prev.y, cx, p.y, p.x, p.y);
      }
    });
    ctx.lineTo(pts[pts.length - 1].x, pad.t + ch);
    ctx.lineTo(pts[0].x, pad.t + ch);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Smooth temperature line
    ctx.beginPath();
    pts.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else {
        const prev = pts[i - 1];
        const cx = (prev.x + p.x) / 2;
        ctx.bezierCurveTo(cx, prev.y, cx, p.y, p.x, p.y);
      }
    });
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Points & temp labels
    pts.forEach((p, i) => {
      ctx.fillStyle = isDark ? '#0d1d16' : '#ffffff';
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (W >= 540 || i % 2 === 0 || i === pts.length - 1) {
        ctx.fillStyle = inkMain;
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`${Math.round(p.temp)}°`, p.x, p.y - 8);
      }
    });

    ctx.restore();

    // X-axis time labels
    ctx.fillStyle = inkMuted;
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    pts.forEach((p, i) => {
      if (W >= 520 || i % 2 === 0) {
        ctx.fillText(p.time, p.x, pad.t + ch + 10);
      }
    });
  }

  function animateHourlyChart() {
    if (window.DWMotion?.animateChartProgress) {
      window.DWMotion.animateChartProgress((p) => drawHourlyChart(p));
    } else {
      drawHourlyChart(1);
    }
  }

  // ---- Dashboard Compact Weather Shortcut ----
  function renderDashMini() {
    const el = $('dashWeatherMini');
    if (!el) return;
    if (!state.data?.current) {
      el.classList.add('hidden');
      return;
    }
    const cur = state.data.current;
    const temp = Math.round(Number(cur?.temperature?.degrees) || 0);
    const cond = condText(cur?.weatherCondition);
    el.innerHTML = `
      <span class="dwm-ico">${weatherIconSvg(cur?.weatherCondition?.type, cur?.isDaytime !== false, 'wx-ico-xs')}</span>
      <span class="dwm-main">
        <strong>${esc(state.loc.name)}</strong>
        <span class="muted">${esc(cond)}</span>
      </span>
      <span class="dwm-temp mono">${temp}°C</span>
      <span class="dwm-cta">Buka cuaca →</span>
    `;
    el.classList.remove('hidden');
  }

  // ---- Lightweight Pure SVG/CSS Hero Atmospheric Stage ----
  function buildHeroSceneHtml(atm) {
    const isMobile = window.innerWidth <= 768;
    const isRainy = atm === 'rain' || atm === 'storm';
    const isNight = atm === 'clear-night' || atm === 'storm';
    const hasSun = atm === 'clear-day' || atm === 'partly-cloudy';
    const hasClouds = atm === 'cloudy' || atm === 'partly-cloudy' || atm === 'rain' || atm === 'storm' || atm === 'fog';

    const sunHtml = hasSun
      ? `<div class="wx-stage-sun" aria-hidden="true">
          <span class="wx-sun-halo"></span>
          <svg class="wx-sun-rays-svg" viewBox="0 0 180 180">
            <g stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity="0.55">
              <line x1="90" y1="8" x2="90" y2="26"/>
              <line x1="90" y1="154" x2="90" y2="172"/>
              <line x1="8" y1="90" x2="26" y2="90"/>
              <line x1="154" y1="90" x2="172" y2="90"/>
              <line x1="32" y1="32" x2="45" y2="45"/>
              <line x1="135" y1="135" x2="148" y2="148"/>
              <line x1="148" y1="32" x2="135" y2="45"/>
              <line x1="45" y1="135" x2="32" y2="148"/>
            </g>
            <circle cx="90" cy="90" r="38" fill="currentColor" opacity="0.92"/>
          </svg>
        </div>`
      : '';

    const starsHtml = isNight
      ? `<div class="wx-stars-layer" aria-hidden="true">
          ${Array.from({ length: isMobile ? 14 : 26 }, (_, i) => {
            const x = ((i * 37 + 11) % 94) + 3;
            const y = ((i * 23 + 7) % 62) + 4;
            const s = (i % 3 === 0 ? 3 : 2);
            const dur = (2.1 + (i % 5) * 0.55).toFixed(2);
            const del = ((i * 0.37) % 2.8).toFixed(2);
            return `<span class="wx-twinkle-star" style="left:${x}%;top:${y}%;width:${s}px;height:${s}px;--dur:${dur}s;--delay:${del}s"></span>`;
          }).join('')}
        </div>`
      : '';

    const moonHtml = atm === 'clear-night'
      ? `<div class="wx-stage-moon" aria-hidden="true">
          <svg viewBox="0 0 120 120"><path fill="currentColor" d="M84 78A32 32 0 1 1 48 22a26 26 0 1 0 36 56z"/></svg>
        </div>`
      : '';

    const cloudsHtml = hasClouds
      ? `<div class="wx-clouds-layer" aria-hidden="true">
          <svg class="wx-parallax-cloud layer-1" viewBox="0 0 260 90"><path fill="currentColor" d="M40 74h178a22 22 0 0 0 4-43.6A32 32 0 0 0 164 16a26 26 0 0 0-48 8 24 24 0 0 0-42 18 18 18 0 0 0-34 32z"/></svg>
          <svg class="wx-parallax-cloud layer-2" viewBox="0 0 220 76"><path fill="currentColor" d="M32 62h154a18 18 0 0 0 3-35.6A26 26 0 0 0 140 14a22 22 0 0 0-40 6 19 19 0 0 0-36 14 15 15 0 0 0-32 28z"/></svg>
          <svg class="wx-parallax-cloud layer-3" viewBox="0 0 180 62"><path fill="currentColor" d="M26 50h128a14 14 0 0 0 2-27.8A20 20 0 0 0 118 12a18 18 0 0 0-34 5 15 15 0 0 0-28 12 12 12 0 0 0-30 21z"/></svg>
        </div>`
      : '';

    const rainHtml = isRainy
      ? `<div class="wx-rain-layer ${atm === 'storm' ? 'heavy' : ''}" aria-hidden="true">
          ${Array.from({ length: isMobile ? 16 : 32 }, (_, i) => {
            const x = ((i * 29 + 5) % 108) - 4;
            const dur = ((atm === 'storm' ? 0.58 : 0.92) + (i % 6) * 0.08).toFixed(2);
            const del = ((i * 0.19) % 1.4).toFixed(2);
            const len = (atm === 'storm' ? 26 : 18) + (i % 4) * 6;
            const op = (0.28 + (i % 4) * 0.12).toFixed(2);
            return `<span class="wx-rain-drop" style="--x:${x}%;--dur:${dur}s;--delay:${del}s;--len:${len}px;--op:${op}"></span>`;
          }).join('')}
        </div>`
      : '';

    const flashHtml = atm === 'storm' ? '<div class="wx-scene-flash" aria-hidden="true"></div>' : '';

    return `<div class="wx-scene">${sunHtml}${starsHtml}${moonHtml}${cloudsHtml}${rainHtml}${flashHtml}</div>`;
  }

  function animateValue(el, fromVal, toVal, suffix = '', decimals = 0) {
    if (!el) return;
    const from = Number.isFinite(Number(fromVal)) ? Number(fromVal) : toVal;
    const to = Number(toVal) || 0;
    if (reduced() || Math.abs(from - to) < 0.01) {
      el.textContent = `${to.toFixed(decimals)}${suffix}`;
      return;
    }
    const start = performance.now();
    const dur = 520;
    const step = (now) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = from + (to - from) * eased;
      el.textContent = `${val.toFixed(decimals)}${suffix}`;
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = `${to.toFixed(decimals)}${suffix}`;
    };
    requestAnimationFrame(step);
  }

  function markActiveSceneBtn() {
    const bar = $('wxSceneBar');
    if (!bar) return;
    bar.querySelectorAll('button[data-scene]').forEach((b) => {
      const active = b.dataset.scene === state.previewScene;
      b.classList.toggle('on', active);
      b.setAttribute('aria-pressed', String(active));
    });
  }

  // ---- Main Weather Page Render ----
  function renderSkeleton() {
    const body = $('weatherBody');
    if (!body) return;
    body.innerHTML = `
      <div class="wx-hero panel wx-skel-hero">
        <div class="wx-skel-left">
          <div class="wx-skel sm" style="width:38%"></div>
          <div class="wx-skel md" style="width:52%"></div>
          <div class="wx-skel-temp-row">
            <div class="wx-skel circle"></div>
            <div style="flex:1;display:flex;flex-direction:column;gap:10px">
              <div class="wx-skel lg" style="width:140px"></div>
              <div class="wx-skel sm" style="width:180px"></div>
            </div>
          </div>
        </div>
        <div class="wx-skel-right">
          <div class="wx-skel box"></div>
          <div class="wx-skel md" style="width:100%;height:56px"></div>
        </div>
      </div>
      <div class="wx-metrics">
        ${Array.from({ length: 8 }, () => '<div class="wx-metric panel"><div class="wx-skel sm" style="width:55%"></div><div class="wx-skel md" style="width:65%;margin-top:10px"></div><div class="wx-skel sm" style="width:75%;margin-top:8px"></div></div>').join('')}
      </div>
      <div class="panel">
        <div class="wx-skel md" style="width:240px;margin-bottom:14px"></div>
        <div class="wx-skel" style="height:180px;width:100%;border-radius:12px"></div>
      </div>
      <div class="panel">
        <div class="wx-skel md" style="width:210px;margin-bottom:14px"></div>
        ${Array.from({ length: 5 }, () => '<div class="wx-skel" style="height:38px;width:100%;margin-bottom:10px;border-radius:8px"></div>').join('')}
      </div>
    `;
  }

  function renderError(msg) {
    const body = $('weatherBody');
    if (!body) return;
    body.innerHTML = `
      <div class="panel wx-error-box">
        <h3>Data cuaca belum dapat dimuat</h3>
        <p class="muted">${esc(msg)}</p>
        <div class="actions">
          <button type="button" class="btn primary sm" id="wxRetryBtn">Coba muat ulang</button>
        </div>
      </div>
    `;
    const retry = $('wxRetryBtn');
    if (retry) retry.addEventListener('click', () => loadWeather(state.loc, true));
  }

  function renderWeatherView(animateEnter = false) {
    const body = $('weatherBody');
    if (!body) return;

    if (state.loading && !state.data) {
      renderSkeleton();
      return;
    }
    if (state.error && !state.data) {
      renderError(state.error);
      return;
    }
    if (!state.data?.current) {
      renderSkeleton();
      return;
    }

    const { current: cur, hourly = [], daily = [], alerts = [], fetchedAt, timeZone, cached } = state.data;
    const isPreview = state.previewScene !== 'live' && Boolean(SCENE_PRESETS[state.previewScene]);
    const preset = isPreview ? SCENE_PRESETS[state.previewScene] : null;

    const isDay = preset ? preset.isDaytime : cur.isDaytime !== false;
    const atm = preset ? state.previewScene : mapAtmosphere(cur?.weatherCondition?.type, isDay);
    applyAtmosphere(atm);
    renderDashMini();
    markActiveSceneBtn();

    const temp = preset ? preset.temp : Math.round(Number(cur?.temperature?.degrees) || 0);
    const feels = preset ? preset.feels : Math.round(Number(cur?.feelsLikeTemperature?.degrees) || temp);
    const minToday = daily[0]?.minTemperature?.degrees ?? cur?.currentConditionsHistory?.minTemperature?.degrees;
    const maxToday = daily[0]?.maxTemperature?.degrees ?? cur?.currentConditionsHistory?.maxTemperature?.degrees;
    const cond = preset ? preset.label : condText(cur?.weatherCondition);
    const effectiveCur = preset
      ? {
          weatherCondition: { type: preset.type },
          precipitation: { probability: { percent: preset.rainProb } },
          wind: { speed: { value: preset.wind } },
          uvIndex: preset.uv,
          temperature: { degrees: preset.temp },
        }
      : cur;
    const advice = fieldAdvice(effectiveCur, isPreview ? [] : alerts);

    const humidity = preset ? preset.humidity : Number(cur?.relativeHumidity) || 0;
    const windSpeed = preset ? preset.wind : Number(cur?.wind?.speed?.value) || 0;
    const windGust = preset ? preset.windGust : Number(cur?.wind?.gust?.value) || 0;
    const windDeg = preset ? preset.windDeg : Number(cur?.wind?.direction?.degrees) || 0;
    const windCard = preset ? preset.windCard : cardinalId(cur?.wind?.direction?.cardinal);
    const rainProb = preset ? preset.rainProb : Number(cur?.precipitation?.probability?.percent) || 0;
    const rainQpf = preset ? preset.rainQpf : Number(cur?.precipitation?.qpf?.quantity) || 0;
    const uvVal = preset ? preset.uv : Number(cur?.uvIndex) || 0;
    const uvInfo = uvLevel(uvVal);
    const vis = preset ? preset.vis : cur?.visibility?.distance;
    const pressure = preset ? preset.pressure : cur?.airPressure?.meanSeaLevelMillibars;
    const cloudCover = preset ? preset.cloud : Number(cur?.cloudCover) || 0;
    const dewPoint = preset ? preset.dew : cur?.dewPoint?.degrees;
    const sunrise = daily[0]?.sunEvents?.sunriseTime;
    const sunset = daily[0]?.sunEvents?.sunsetTime;

    const prevNums = { ...state.prevNumbers };
    state.prevNumbers = { temp, humidity, wind: Math.round(windSpeed) };

    const alertsHtml = alerts.length
      ? `
        <div class="wx-alerts">
          ${alerts
            .map((a) => {
              const sev = String(a.severity || 'UNKNOWN').toUpperCase();
              const srcUrl = safeHttpUrl(a.dataSource?.authorityUri);
              const srcName = esc(a.dataSource?.name || a.dataSource?.publisher || 'Otoritas Cuaca');
              const srcHtml = srcUrl
                ? `<a href="${esc(srcUrl)}" target="_blank" rel="noopener noreferrer">${srcName}</a>`
                : srcName;
              const startTxt = a.startTime ? fmtTimeInTz(a.startTime, timeZone) : '';
              const endTxt = a.expirationTime ? fmtTimeInTz(a.expirationTime, timeZone) : '';
              const windowTxt = startTxt && endTxt ? `Berlaku ${startTxt} – ${endTxt}` : '';
              const recs = (a.safetyRecommendations || [])
                .map((r) => `<li><strong>${esc(r.directive || '')}</strong>${r.subtext ? ` — ${esc(r.subtext)}` : ''}</li>`)
                .join('');
              const instr = !recs && (a.instruction || []).length
                ? (a.instruction || []).map((line) => `<li>${esc(line)}</li>`).join('')
                : '';
              return `
                <article class="wx-alert-card sev-${sev.toLowerCase()}">
                  <div class="wx-alert-head">
                    <span class="wx-sev-tag">${esc(SEV_LABELS[sev] || 'Informasi')}</span>
                    <h4>${esc(a.title)}</h4>
                  </div>
                  ${a.areaName ? `<p class="small-text muted">Wilayah: ${esc(a.areaName)}${windowTxt ? ` · ${esc(windowTxt)}` : ''}</p>` : ''}
                  ${a.description ? `<p class="wx-alert-desc">${esc(a.description)}</p>` : ''}
                  ${recs || instr ? `<ul class="wx-alert-list">${recs || instr}</ul>` : ''}
                  <p class="wx-alert-source">Sumber: ${srcHtml}</p>
                </article>
              `;
            })
            .join('')}
        </div>
      `
      : '';

    const metrics = [
      {
        label: 'Kelembapan',
        value: `${humidity}%`,
        sub: humidity >= 80 ? 'Udara sangat lembap' : humidity <= 40 ? 'Udara cukup kering' : 'Kelembapan nyaman',
        ico: '<path d="M12 2.7l5.7 7.1a7.2 7.2 0 1 1-11.4 0L12 2.7z"/>',
      },
      {
        label: 'Angin',
        value: `${Math.round(windSpeed)} km/j`,
        sub: `${windCard}${windGust ? ` · Hembusan ${Math.round(windGust)}` : ''}`,
        ico: `<g class="wx-compass" style="transform-origin:12px 12px;transform:rotate(${windDeg}deg)"><polygon points="12,3 15.5,14 12,11.5 8.5,14"/></g><circle cx="12" cy="12" r="9"/>`,
      },
      {
        label: 'Peluang hujan',
        value: `${rainProb}%`,
        sub: `${rainQpf.toFixed(1)} mm curah hujan`,
        ico: '<path d="M16 13a4 4 0 0 0 0-8 5 5 0 0 0-9.6-1A4 4 0 0 0 7 12h9"/><path d="M8 16l-1 4M12 16l-1 4M16 16l-1 4"/>',
      },
      {
        label: 'Indeks UV',
        value: `${uvVal}`,
        sub: uvInfo.label,
        tone: uvInfo.tone,
        ico: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
      },
      {
        label: 'Jarak pandang',
        value: vis !== undefined ? `${Number(vis).toFixed(0)} km` : '—',
        sub: Number(vis) >= 10 ? 'Pandangan jelas' : Number(vis) >= 5 ? 'Pandangan sedang' : 'Pandangan terbatas',
        ico: '<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.8"/>',
      },
      {
        label: 'Tekanan udara',
        value: pressure !== undefined ? `${Math.round(Number(pressure))} hPa` : '—',
        sub: Number(pressure) >= 1013 ? 'Tekanan stabil' : 'Cenderung rendah',
        ico: '<circle cx="12" cy="12" r="9"/><path d="M12 12l4-3M12 6v2"/>',
      },
      {
        label: 'Tutupan awan',
        value: `${cloudCover}%`,
        sub: cloudCover >= 75 ? 'Langit tertutup awan' : cloudCover >= 35 ? 'Berawan sebagian' : 'Langit relatif terbuka',
        ico: '<path d="M17.5 19H7a4.5 4.5 0 0 1-.8-8.9A6 6 0 0 1 17.6 8a4.2 4.2 0 0 1-.1 11z"/>',
      },
      {
        label: 'Titik embun',
        value: dewPoint !== undefined ? `${Math.round(Number(dewPoint))}°C` : '—',
        sub: dewPoint >= 22 ? 'Terasa gerah' : 'Udara terasa segar',
        ico: '<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/>',
      },
    ];

    // Daily range scale
    const weekMin = daily.length ? Math.min(...daily.map((d) => Number(d?.minTemperature?.degrees) || 0)) : 0;
    const weekMax = daily.length ? Math.max(...daily.map((d) => Number(d?.maxTemperature?.degrees) || 30)) : 30;
    const weekSpan = Math.max(1, weekMax - weekMin);

    const hourlyStripHtml = hourly.slice(0, 24).map((h, i) => {
      const t = Math.round(Number(h?.temperature?.degrees) || 0);
      const rp = Number(h?.precipitation?.probability?.percent) || 0;
      const condShort = condText(h?.weatherCondition);
      return `
        <div class="wx-hour-item ${i === 0 ? 'now' : ''}" title="${esc(condShort)}">
          <span class="wx-h-time mono">${i === 0 ? 'Kini' : esc(fmtHour(h))}</span>
          <span class="wx-h-ico">${weatherIconSvg(h?.weatherCondition?.type, h?.isDaytime !== false, 'wx-ico-sm')}</span>
          <strong class="wx-h-temp mono">${t}°</strong>
          <span class="wx-h-rain mono">${rp}%</span>
        </div>
      `;
    }).join('');

    const dailyHtml = daily.map((d, i) => {
      const minD = Number(d?.minTemperature?.degrees) || 0;
      const maxD = Number(d?.maxTemperature?.degrees) || 0;
      const dayCond = d?.daytimeForecast?.weatherCondition || d?.nighttimeForecast?.weatherCondition;
      const nightCond = d?.nighttimeForecast?.weatherCondition;
      const rainD = Number(d?.daytimeForecast?.precipitation?.probability?.percent ?? d?.nighttimeForecast?.precipitation?.probability?.percent ?? 0);
      const leftPct = Math.max(0, Math.min(100, ((minD - weekMin) / weekSpan) * 100));
      const widthPct = Math.max(6, Math.min(100 - leftPct, ((maxD - minD) / weekSpan) * 100));
      const isOpen = state.expandedDay === i;
      const dayWind = Number(d?.daytimeForecast?.wind?.speed?.value) || 0;
      const dayHum = Number(d?.daytimeForecast?.relativeHumidity) || 0;
      const dayUv = Number(d?.daytimeForecast?.uvIndex) || 0;
      const sr = fmtTimeInTz(d?.sunEvents?.sunriseTime, timeZone);
      const ss = fmtTimeInTz(d?.sunEvents?.sunsetTime, timeZone);

      return `
        <div class="wx-day-row ${isOpen ? 'open' : ''}">
          <button type="button" class="wx-day-btn" data-wx-day="${i}" aria-expanded="${isOpen}">
            <span class="wx-d-name">${esc(fmtDayLabel(d?.displayDate, i))}</span>
            <span class="wx-d-cond">
              ${weatherIconSvg(dayCond?.type, true, 'wx-ico-xs')}
              <span>${esc(condText(dayCond))}</span>
            </span>
            <span class="wx-d-rain mono" title="Peluang hujan">
              <svg viewBox="0 0 24 24"><path d="M12 3l5 6.5a6.3 6.3 0 1 1-10 0L12 3z"/></svg>
              ${rainD}%
            </span>
            <span class="wx-d-range">
              <span class="wx-d-min mono">${Math.round(minD)}°</span>
              <span class="wx-range-track"><span class="wx-range-fill" style="left:${leftPct.toFixed(1)}%;width:${widthPct.toFixed(1)}%"></span></span>
              <span class="wx-d-max mono">${Math.round(maxD)}°</span>
            </span>
            <svg class="wx-chev" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>
          </button>
          <div class="wx-day-detail ${isOpen ? '' : 'hidden'}">
            <div class="wx-dd-item"><span>Siang</span><strong>${esc(condText(dayCond))}</strong></div>
            <div class="wx-dd-item"><span>Malam</span><strong>${esc(condText(nightCond))}</strong></div>
            <div class="wx-dd-item"><span>Kelembapan</span><strong class="mono">${dayHum}%</strong></div>
            <div class="wx-dd-item"><span>Angin siang</span><strong class="mono">${Math.round(dayWind)} km/j</strong></div>
            <div class="wx-dd-item"><span>Indeks UV</span><strong class="mono">${dayUv} (${esc(uvLevel(dayUv).label)})</strong></div>
            <div class="wx-dd-item"><span>Terbit / Terbenam</span><strong class="mono">${sr} · ${ss}</strong></div>
          </div>
        </div>
      `;
    }).join('');

    const updatedStr = fetchedAt ? fmtTimeInTz(fetchedAt, timeZone) : '—';
    const atmLabel = state.autoAtm ? ATM_LABELS[atm] || 'Otomatis' : 'Nonaktif';

    body.innerHTML = `
      ${alertsHtml}

      <div class="wx-hero panel wx-glass atm-${esc(atm)}">
        ${buildHeroSceneHtml(atm)}
        <div class="wx-hero-main">
          <div class="wx-hero-loc">
            <div class="wx-loc-row">
              <svg viewBox="0 0 24 24" class="wx-pin-ico"><path d="M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>
              <div>
                <h2 class="wx-city">${esc(state.loc.name)}</h2>
                <p class="wx-region">${esc(state.loc.region || `${state.loc.lat.toFixed(3)}, ${state.loc.lng.toFixed(3)}`)}</p>
              </div>
            </div>
            <div class="wx-meta-line">
              <span>${isPreview ? 'Mode pratinjau visual' : isDay ? 'Siang · Data aktual' : 'Malam · Data aktual'}</span>
              <span class="meta-sep">·</span>
              <span>Diperbarui <strong class="mono">${esc(updatedStr)}</strong>${!isPreview && cached ? ' (cache)' : ''}</span>
              <span class="meta-sep">·</span>
              <span>Suasana: <strong>${esc(atmLabel)}</strong></span>
            </div>
          </div>

          <div class="wx-hero-temp-row">
            <div class="wx-hero-icon">${weatherIconSvg(preset ? preset.type : cur?.weatherCondition?.type, isDay, 'wx-ico-xl')}</div>
            <div class="wx-temp-block">
              <div class="wx-temp-num mono" id="wxMainTemp">${temp}°C</div>
              <div class="wx-cond-text">${esc(cond)}</div>
              <div class="wx-temp-sub mono">
                Terasa ${feels}°C
                ${minToday !== undefined && maxToday !== undefined && !isPreview ? ` · Min ${Math.round(Number(minToday))}° / Maks ${Math.round(Number(maxToday))}°` : ''}
              </div>
            </div>
          </div>

          <div class="wx-quick-strip" aria-label="Ringkasan parameter utama">
            <div class="wx-qs-item">
              <span>Kelembapan</span>
              <strong class="mono" id="wxHeroHum">${humidity}%</strong>
            </div>
            <div class="wx-qs-item">
              <span>Angin</span>
              <strong class="mono" id="wxHeroWind">${Math.round(windSpeed)} km/j</strong>
            </div>
            <div class="wx-qs-item">
              <span>Peluang hujan</span>
              <strong class="mono">${rainProb}%</strong>
            </div>
          </div>
        </div>

        <div class="wx-hero-side">
          <div class="wx-advice tone-${esc(advice.tone)}">
            <strong>${esc(advice.title)}</strong>
            <p>${esc(advice.text)}</p>
          </div>
          ${sunrise && sunset ? `
            <div class="wx-sun-times">
              <div>
                <span class="wx-sun-label">Matahari terbit</span>
                <strong class="mono">${esc(fmtTimeInTz(sunrise, timeZone))}</strong>
              </div>
              <div>
                <span class="wx-sun-label">Matahari terbenam</span>
                <strong class="mono">${esc(fmtTimeInTz(sunset, timeZone))}</strong>
              </div>
            </div>
          ` : ''}
        </div>
      </div>

      <div class="wx-metrics" id="wxMetricsGrid">
        ${metrics.map((m) => `
          <div class="wx-metric panel">
            <div class="wx-m-head">
              <span>${esc(m.label)}</span>
              <svg viewBox="0 0 24 24" class="wx-m-ico" aria-hidden="true">${m.ico}</svg>
            </div>
            <div class="wx-m-val mono">${esc(m.value)}</div>
            <div class="wx-m-sub ${m.tone ? `tone-text-${m.tone}` : ''}">${esc(m.sub)}</div>
          </div>
        `).join('')}
      </div>

      ${hourly.length ? `
        <div class="panel wx-chart-panel">
          <div class="panel-head">
            <div>
              <h3>Grafik suhu & peluang hujan 12 jam</h3>
              <p class="panel-sub">Kurva biru menunjukkan suhu (°C) dan batang menunjukkan peluang hujan (%).</p>
            </div>
            <div class="wx-chart-legend">
              <span><i class="wx-dot temp"></i>Suhu</span>
              <span><i class="wx-dot rain"></i>Peluang hujan</span>
            </div>
          </div>
          <div class="chart-wrap">
            <canvas id="cWeatherHour"></canvas>
            <div class="chart-tip" id="wxChartTip"></div>
          </div>
          <div class="wx-hour-strip" aria-label="Prakiraan per jam">${hourlyStripHtml}</div>
        </div>
      ` : ''}

      ${daily.length ? `
        <div class="panel">
          <div class="panel-head">
            <div>
              <h3>Prakiraan 7 hari ke depan</h3>
              <p class="panel-sub">Klik baris hari untuk melihat rincian siang, malam, kelembapan, angin, UV, serta waktu matahari.</p>
            </div>
          </div>
          <div class="wx-daily-list" id="wxDailyList">${dailyHtml}</div>
        </div>
      ` : ''}

      <p class="footnote">
        Data cuaca bersumber dari Google Maps Platform Weather API & Geocoding API. Informasi bersifat panduan operasional umum dan bukan pengganti sistem keselamatan penerbangan atau peringatan darurat resmi.
      </p>
    `;

    bindHourlyTooltip();
    bindDailyAccordion();
    animateHourlyChart();

    if (animateEnter) {
      animateValue($('wxMainTemp'), prevNums.temp, temp, '°C', 0);
      animateValue($('wxHeroHum'), prevNums.humidity, humidity, '%', 0);
      animateValue($('wxHeroWind'), prevNums.wind, Math.round(windSpeed), ' km/j', 0);
      if (canAnimate()) {
        const hero = body.querySelector('.wx-hero');
        const cards = body.querySelectorAll('.wx-metric');
        if (hero) {
          g().fromTo(hero, { opacity: 0.92, y: 8 }, { opacity: 1, y: 0, duration: 0.34, ease: 'power3.out', clearProps: 'transform,opacity' });
        }
        if (cards.length) {
          g().fromTo(cards, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.32, stagger: 0.025, ease: 'power3.out', clearProps: 'transform,opacity' });
        }
      }
    }
  }

  function bindHourlyTooltip() {
    const cv = $('cWeatherHour');
    const tip = $('wxChartTip');
    if (!cv || !tip) return;

    const showTip = (clientX, clientY) => {
      if (!state.hourlyPoints.length) return;
      const rect = cv.getBoundingClientRect();
      const mx = clientX - rect.left;
      let nearest = state.hourlyPoints[0];
      let best = Infinity;
      for (const p of state.hourlyPoints) {
        const d = Math.abs(p.x - mx);
        if (d < best) {
          best = d;
          nearest = p;
        }
      }
      if (!nearest) return;
      tip.innerHTML = `
        <strong>${esc(nearest.time)}</strong> · ${Math.round(nearest.temp)}°C<br>
        ${esc(nearest.cond)}<br>
        Hujan: <span class="mono">${nearest.rain}%</span> · Angin: <span class="mono">${Math.round(nearest.wind)} km/j</span>
      `;
      tip.classList.add('show');
      const left = Math.min(rect.width - 175, Math.max(8, nearest.x - 75));
      const top = Math.max(6, nearest.y - 68);
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    };

    cv.addEventListener('pointermove', (e) => showTip(e.clientX, e.clientY));
    cv.addEventListener('pointerleave', () => tip.classList.remove('show'));
  }

  function bindDailyAccordion() {
    const list = $('wxDailyList');
    if (!list) return;
    list.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-wx-day]');
      if (!btn) return;
      const idx = Number(btn.dataset.wxDay);
      state.expandedDay = state.expandedDay === idx ? -1 : idx;
      list.querySelectorAll('.wx-day-row').forEach((row, rIdx) => {
        const open = rIdx === state.expandedDay;
        row.classList.toggle('open', open);
        const b = row.querySelector('.wx-day-btn');
        const det = row.querySelector('.wx-day-detail');
        if (b) b.setAttribute('aria-expanded', String(open));
        if (det) {
          det.classList.toggle('hidden', !open);
          if (open && canAnimate()) {
            g().fromTo(det, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.24, ease: 'power2.out', clearProps: 'transform,opacity' });
          }
        }
      });
    });
  }

  // ---- API Calls ----
  async function loadWeather(loc = state.loc, refresh = false) {
    state.loc = { ...loc };
    saveLoc(state.loc);
    state.loading = true;
    state.error = '';

    const refreshBtn = $('wxRefreshBtn');
    if (refreshBtn) refreshBtn.classList.add('spinning');
    if (!state.data) renderSkeleton();

    try {
      const url = `/api/weather?lat=${encodeURIComponent(loc.lat)}&lng=${encodeURIComponent(loc.lng)}${refresh ? '&refresh=1' : ''}`;
      const res = await fetch(url);
      let body = null;
      try {
        body = await res.json();
      } catch {
        body = null;
      }

      if (res.status === 429 || body?.quotaExceeded || body?.error?.status === 'RESOURCE_EXHAUSTED') {
        notifyQuota();
        state.error = 'Kuota harian layanan cuaca sedang tercapai. Silakan coba kembali nanti.';
        if (!state.data) renderError(state.error);
        return;
      }

      if (!res.ok || !body?.current) {
        state.error = body?.error?.message || 'Gagal memuat prakiraan cuaca.';
        if (!state.data) renderError(state.error);
        return;
      }

      state.data = body;
      state.previewScene = 'live';
      state.expandedDay = -1;
      markActiveCityChip();
      markActiveSceneBtn();
      renderWeatherView(true);
    } catch {
      state.error = 'Koneksi ke server cuaca gagal. Periksa jaringan lalu coba lagi.';
      if (!state.data) renderError(state.error);
    } finally {
      state.loading = false;
      if (refreshBtn) refreshBtn.classList.remove('spinning');
    }
  }

  async function searchLocation(query) {
    const q = String(query || '').trim();
    const resBox = $('wxSearchResults');
    if (!q) {
      if (resBox) resBox.classList.add('hidden');
      return;
    }

    const searchBtn = $('wxSearchBtn');
    if (searchBtn) searchBtn.disabled = true;

    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
      let body = null;
      try {
        body = await res.json();
      } catch {
        body = null;
      }

      if (res.status === 429 || body?.quotaExceeded || body?.error?.status === 'RESOURCE_EXHAUSTED') {
        notifyQuota();
        showSearchNotice('Kuota layanan pencarian lokasi telah tercapai.');
        return;
      }

      if (!res.ok) {
        showSearchNotice(body?.error?.message || 'Gagal mencari lokasi.');
        return;
      }

      const items = Array.isArray(body?.results) ? body.results : [];
      if (!items.length) {
        showSearchNotice('Lokasi tidak ditemukan. Coba nama kota yang lebih spesifik.');
        return;
      }

      if (items.length === 1) {
        if (resBox) resBox.classList.add('hidden');
        await loadWeather(items[0], false);
        return;
      }

      if (resBox) {
        resBox.innerHTML = items
          .map(
            (item, i) => `
              <button type="button" class="wx-sr-item" data-sr="${i}">
                <strong>${esc(item.name)}</strong>
                <span class="muted small-text">${esc(item.formattedAddress || item.region)}</span>
              </button>
            `
          )
          .join('');
        resBox.classList.remove('hidden');
        resBox._items = items;
      }
    } catch {
      showSearchNotice('Gagal menghubungi layanan pencarian lokasi.');
    } finally {
      if (searchBtn) searchBtn.disabled = false;
    }
  }

  function showSearchNotice(text) {
    const resBox = $('wxSearchResults');
    if (!resBox) return;
    resBox.innerHTML = `<div class="wx-sr-empty muted small-text">${esc(text)}</div>`;
    resBox.classList.remove('hidden');
    resBox._items = [];
  }

  function detectGpsLocation() {
    if (!navigator.geolocation) {
      showSearchNotice('Browser ini tidak mendukung deteksi lokasi GPS.');
      return;
    }
    const gpsBtn = $('wxGpsBtn');
    if (gpsBtn) gpsBtn.disabled = true;

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const res = await fetch(`/api/geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
          let body = null;
          try {
            body = await res.json();
          } catch {
            body = null;
          }

          if (res.status === 429 || body?.quotaExceeded || body?.error?.status === 'RESOURCE_EXHAUSTED') {
            notifyQuota();
            await loadWeather({ name: 'Lokasi GPS', region: `${lat.toFixed(3)}, ${lng.toFixed(3)}`, lat, lng }, false);
            return;
          }

          const loc = body?.location || {
            name: 'Lokasi Saya',
            region: `${lat.toFixed(3)}, ${lng.toFixed(3)}`,
            lat,
            lng,
          };
          await loadWeather(loc, false);
        } catch {
          showSearchNotice('Gagal mengidentifikasi nama lokasi dari GPS.');
        } finally {
          if (gpsBtn) gpsBtn.disabled = false;
        }
      },
      (err) => {
        if (gpsBtn) gpsBtn.disabled = false;
        const msg =
          err.code === 1
            ? 'Izin lokasi ditolak. Anda tetap dapat mencari nama kota secara manual.'
            : 'Lokasi GPS tidak dapat dideteksi saat ini.';
        showSearchNotice(msg);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }

  function markActiveCityChip() {
    const bar = $('wxCityChips');
    if (!bar) return;
    bar.querySelectorAll('button[data-city-idx]').forEach((b) => {
      const c = QUICK_CITIES[Number(b.dataset.cityIdx)];
      const match =
        c &&
        Math.abs(c.lat - state.loc.lat) < 0.08 &&
        Math.abs(c.lng - state.loc.lng) < 0.08;
      b.classList.toggle('on', Boolean(match));
    });
  }

  function bindUi() {
    if (canvasAnim.bound) return;
    canvasAnim.bound = true;

    const chips = $('wxCityChips');
    if (chips) {
      chips.innerHTML = QUICK_CITIES.map(
        (c, i) => `<button type="button" class="wx-chip" data-city-idx="${i}">${esc(c.name)}</button>`
      ).join('');
      chips.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-city-idx]');
        if (!btn) return;
        const city = QUICK_CITIES[Number(btn.dataset.cityIdx)];
        if (city) {
          const box = $('wxSearchResults');
          if (box) box.classList.add('hidden');
          loadWeather(city, false);
        }
      });
    }

    const form = $('wxSearchForm');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        searchLocation($('wxSearchInput')?.value || '');
      });
    }

    const resBox = $('wxSearchResults');
    if (resBox) {
      resBox.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-sr]');
        if (!btn || !resBox._items) return;
        const chosen = resBox._items[Number(btn.dataset.sr)];
        if (chosen) {
          resBox.classList.add('hidden');
          if ($('wxSearchInput')) $('wxSearchInput').value = chosen.name;
          loadWeather(chosen, false);
        }
      });
    }

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.wx-search-wrap')) {
        const box = $('wxSearchResults');
        if (box) box.classList.add('hidden');
      }
    });

    const gpsBtn = $('wxGpsBtn');
    if (gpsBtn) gpsBtn.addEventListener('click', detectGpsLocation);

    const refreshBtn = $('wxRefreshBtn');
    if (refreshBtn) refreshBtn.addEventListener('click', () => loadWeather(state.loc, true));

    const atmToggle = $('wxAutoAtmToggle');
    if (atmToggle) {
      atmToggle.checked = state.autoAtm;
      atmToggle.addEventListener('change', () => {
        state.autoAtm = atmToggle.checked;
        saveAutoAtm(state.autoAtm);
        if (state.data?.current) {
          const atm = state.previewScene !== 'live'
            ? state.previewScene
            : mapAtmosphere(state.data.current?.weatherCondition?.type, state.data.current?.isDaytime !== false);
          applyAtmosphere(atm);
          renderWeatherView(false);
        } else {
          applyAtmosphere('');
        }
      });
    }

    const sceneBar = $('wxSceneBar');
    if (sceneBar) {
      sceneBar.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-scene]');
        if (!btn) return;
        const nextScene = btn.dataset.scene || 'live';
        if (nextScene === state.previewScene) return;
        state.previewScene = nextScene;
        markActiveSceneBtn();
        if (state.data?.current) {
          renderWeatherView(true);
        }
      });
    }

    const dashMini = $('dashWeatherMini');
    if (dashMini) {
      dashMini.addEventListener('click', () => {
        const navBtn = document.querySelector('#navMain button[data-p="weather"]');
        if (navBtn) navBtn.click();
      });
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopAtmosphereLoop();
      } else if (state.autoAtm && state.lastAtmosphere) {
        applyAtmosphere(state.lastAtmosphere);
      }
    });
  }

  function init() {
    bindUi();
    markActiveCityChip();
    if (!state.initialized) {
      state.initialized = true;
      loadWeather(state.loc, false);
    }
  }

  function onShow() {
    bindUi();
    markActiveCityChip();
    if (!state.data && !state.loading) {
      loadWeather(state.loc, false);
    } else if (state.data) {
      renderWeatherView(true);
    }
  }

  function onResize() {
    if (state.autoAtm && state.lastAtmosphere) {
      resizeCanvas();
    }
    const sec = $('p-weather');
    if (sec && sec.classList.contains('on') && state.data?.hourly?.length) {
      drawHourlyChart(1);
    }
  }

  function onThemeChange() {
    const sec = $('p-weather');
    if (sec && sec.classList.contains('on') && state.data?.hourly?.length) {
      drawHourlyChart(1);
    }
    if (state.autoAtm && state.lastAtmosphere) {
      applyAtmosphere(state.lastAtmosphere);
    }
  }

  return {
    init,
    onShow,
    onResize,
    onThemeChange,
  };
})();
