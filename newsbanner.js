// Live Dashboard News Ticker & Adaptive Editorial Background Engine
// Dual-layer GPU crossfade + slow Ken Burns pan/drift + keyword/category resolver + safe CSS fallback.
window.DWNewsBanner = (() => {
  const THEMES = {
    environment: {
      key: 'environment',
      label: 'Lingkungan',
      image: 'src/assets/images/banner_env_forest_1797741517988.jpg',
      motionClass: 'kb-zoom-in',
      durationSec: 36,
      scrim:
        'linear-gradient(95deg, rgba(6, 22, 16, 0.94) 0%, rgba(8, 28, 20, 0.80) 46%, rgba(8, 28, 20, 0.34) 100%)',
      vignette:
        'radial-gradient(ellipse at 18% 50%, rgba(5, 20, 14, 0.45) 0%, rgba(5, 18, 13, 0.62) 100%)',
      fallbackBg:
        'linear-gradient(125deg, #071e15 0%, #0e3b27 56%, #185738 100%)',
      accentText: '#b9f0d2',
      barColor: '#6ee7b7',
    },
    proper: {
      key: 'proper',
      label: 'PROPER KLH',
      image: 'src/assets/images/banner_proper_industry_1797741519131.jpg',
      motionClass: 'kb-pan-left',
      durationSec: 38,
      scrim:
        'linear-gradient(95deg, rgba(7, 20, 22, 0.94) 0%, rgba(10, 28, 29, 0.80) 48%, rgba(10, 28, 29, 0.34) 100%)',
      vignette:
        'radial-gradient(ellipse at 20% 45%, rgba(6, 18, 20, 0.42) 0%, rgba(5, 16, 18, 0.60) 100%)',
      fallbackBg:
        'linear-gradient(125deg, #091d20 0%, #123c3b 55%, #1d5750 100%)',
      accentText: '#a7f3d0',
      barColor: '#5eead4',
    },
    conservation: {
      key: 'conservation',
      label: 'Konservasi & KLH',
      image: 'src/assets/images/banner_klh_conservation_1797741521047.jpg',
      motionClass: 'kb-pan-right',
      durationSec: 40,
      scrim:
        'linear-gradient(95deg, rgba(6, 22, 26, 0.94) 0%, rgba(8, 30, 34, 0.80) 48%, rgba(8, 30, 34, 0.32) 100%)',
      vignette:
        'radial-gradient(ellipse at 18% 55%, rgba(5, 19, 23, 0.44) 0%, rgba(4, 17, 21, 0.62) 100%)',
      fallbackBg:
        'linear-gradient(125deg, #071d22 0%, #0e3d42 56%, #185c59 100%)',
      accentText: '#99f6e4',
      barColor: '#2dd4bf',
    },
    weather: {
      key: 'weather',
      label: 'Peringatan Cuaca',
      image: 'src/assets/images/banner_weather_alert_1797741520975.jpg',
      motionClass: 'kb-drift-up',
      durationSec: 32,
      scrim:
        'linear-gradient(95deg, rgba(7, 13, 25, 0.95) 0%, rgba(12, 22, 38, 0.82) 48%, rgba(12, 22, 38, 0.36) 100%)',
      vignette:
        'radial-gradient(ellipse at 16% 48%, rgba(6, 11, 22, 0.46) 0%, rgba(6, 10, 20, 0.66) 100%)',
      fallbackBg:
        'linear-gradient(125deg, #081120 0%, #132540 56%, #233c5d 100%)',
      accentText: '#bae6fd',
      barColor: '#7dd3fc',
    },
    climate: {
      key: 'climate',
      label: 'Kebijakan & Iklim',
      image: 'src/assets/images/banner_climate_news_1797741520914.jpg',
      motionClass: 'kb-pan-diag',
      durationSec: 42,
      scrim:
        'linear-gradient(95deg, rgba(8, 15, 27, 0.95) 0%, rgba(13, 24, 41, 0.80) 48%, rgba(13, 24, 41, 0.36) 100%)',
      vignette:
        'radial-gradient(ellipse at 18% 50%, rgba(6, 12, 23, 0.44) 0%, rgba(6, 11, 21, 0.62) 100%)',
      fallbackBg:
        'linear-gradient(125deg, #091322 0%, #172741 55%, #273c57 100%)',
      accentText: '#fde68a',
      barColor: '#fbbf24',
    },
    operations: {
      key: 'operations',
      label: 'Info Tim',
      image: 'src/assets/images/banner_team_ops_1797741522487.jpg',
      motionClass: 'kb-zoom-out',
      durationSec: 38,
      scrim:
        'linear-gradient(95deg, rgba(11, 18, 22, 0.94) 0%, rgba(17, 27, 32, 0.78) 48%, rgba(17, 27, 32, 0.30) 100%)',
      vignette:
        'radial-gradient(ellipse at 20% 50%, rgba(9, 15, 18, 0.42) 0%, rgba(8, 14, 17, 0.62) 100%)',
      fallbackBg:
        'linear-gradient(125deg, #0d161b 0%, #1c2c33 56%, #29413d 100%)',
      accentText: '#d1fae5',
      barColor: '#86efac',
    },
  };

  // Ordered high-specificity keyword rules so weather alerts / PROPER / conservation match accurately even if category is empty or generic.
  const KEYWORD_RULES = [
    {
      theme: 'weather',
      pattern:
        /\b(bmkg|hujan|banjir|longsor|badai|angin kencang|petir|cuaca|gelombang|siklon|el nino|la nina|kekeringan|musim hujan|weather|storm|flood)\b/i,
    },
    {
      theme: 'proper',
      pattern:
        /\b(proper|peringkat|kepatuhan|compliance|emas|biru|merah|hitam|emisi industri|audit lingkungan|efisiensi energi|listrik|lampu|solar|panel surya|ac |keselamatan|k3|safety|izin lingkungan|amdal|limbah b3|ipal)\b/i,
    },
    {
      theme: 'conservation',
      pattern:
        /\b(ujung kulon|taman nasional|konservasi|mangrove|pesisir|terumbu|satwa|spesies|landfill|aplas|sampah|plastik|daur ulang|tumbler|kertas|wup|klh|bplh|esdm|cagar alam|ekosistem laut)\b/i,
    },
    {
      theme: 'climate',
      pattern:
        /\b(cop\d+|konferensi|perjanjian|kebijakan|mitigasi|adaptasi|karbon|net zero|keuangan|anggaran|finance|analytics|regulasi|karhutla|gambut|deforestasi|internasional|ktt|kementerian|pemerintah)\b/i,
    },
    {
      theme: 'environment',
      pattern:
        /\b(hutan|alam|bumi|planet|hijau|keanekaragaman|hayati|udara|air bersih|lingkungan|iklim|emisi|pohon|tanaman|environment|robert swan|jane goodall|gandhi|kata bijak)\b/i,
    },
    {
      theme: 'operations',
      pattern:
        /\b(tim|jadwal|shift|absensi|kehadiran|pekerja|hari bumi|hari peduli|hari lingkungan|operasional|koordinasi|briefing|workforce|logistics|logistik|pengumuman)\b/i,
    },
  ];

  const CATEGORY_MAP = {
    p: 'proper',
    proper: 'proper',
    k: 'conservation',
    klh: 'conservation',
    konservasi: 'conservation',
    n: 'climate',
    news: 'climate',
    iklim: 'climate',
    cuaca: 'weather',
    weather: 'weather',
    q: 'environment',
    f: 'environment',
    t: 'environment',
    env: 'environment',
    environment: 'environment',
    bijak: 'environment',
    h: 'operations',
    team: 'operations',
    tim: 'operations',
    ops: 'operations',
  };

  function matchKeyword(text) {
    const clean = String(text || '').trim();
    if (!clean) return null;
    for (const rule of KEYWORD_RULES) {
      if (rule.pattern.test(clean)) return rule.theme;
    }
    return null;
  }

  function resolveTheme(item) {
    if (!item || typeof item !== 'object') return THEMES.operations;
    const catKey = String(item.cat || item.category || '').trim().toLowerCase();
    const combinedText = [item.title, item.text, item.summary, item.src]
      .filter(Boolean)
      .join(' ');

    // Explicit high-signal weather or PROPER keyword override even inside generic news ('n')
    const kwTheme = matchKeyword(combinedText);
    if (kwTheme === 'weather') return THEMES.weather;
    if (catKey === 'p' || catKey === 'proper') return THEMES.proper;
    if (catKey === 'k' || catKey === 'klh') return THEMES.conservation;
    if (catKey === 'q' || catKey === 'f' || catKey === 't') {
      return kwTheme === 'conservation' || kwTheme === 'proper'
        ? THEMES[kwTheme]
        : THEMES.environment;
    }
    if (catKey === 'h') return THEMES.operations;
    if (catKey === 'team') {
      return kwTheme && kwTheme !== 'operations' ? THEMES[kwTheme] : THEMES.operations;
    }
    if (CATEGORY_MAP[catKey]) {
      return kwTheme ? THEMES[kwTheme] : THEMES[CATEGORY_MAP[catKey]];
    }
    if (kwTheme) return THEMES[kwTheme];
    return THEMES.operations;
  }

  const preloadCache = new Map();
  const brokenUrls = new Set();

  function preloadImage(url) {
    if (!url || brokenUrls.has(url)) return Promise.resolve(false);
    if (preloadCache.has(url)) return preloadCache.get(url);

    const p = new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      const timer = setTimeout(() => resolve(true), 4500);
      img.onload = () => {
        clearTimeout(timer);
        if (typeof img.decode === 'function') {
          img.decode().then(() => resolve(true)).catch(() => resolve(true));
        } else {
          resolve(true);
        }
      };
      img.onerror = () => {
        clearTimeout(timer);
        brokenUrls.add(url);
        resolve(false);
      };
      img.src = url;
    });
    preloadCache.set(url, p);
    return p;
  }

  function preloadUpcoming(slides, currentIdx, count = 2) {
    if (!Array.isArray(slides) || !slides.length) return;
    for (let step = 1; step <= count; step++) {
      const idx = (currentIdx + step) % slides.length;
      const theme = resolveTheme(slides[idx]);
      if (theme && theme.image) preloadImage(theme.image);
    }
  }

  function formatActivityDate(item) {
    if (!item) return '';
    const raw = item.activity_date || item.date || '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      const d = new Date(`${raw}T12:00:00`);
      if (!Number.isNaN(d.getTime())) {
        return d.toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
      }
    }
    return '';
  }

  function stripDateFromSrc(src) {
    return String(src || '')
      .replace(/\s*·\s*\d{1,2}\s+[A-Za-zÀ-ÿ.]+\s+\d{4}\s*$/i, '')
      .trim();
  }

  let activeLayerKey = 'a';
  let currentThemeKey = '';
  let swapToken = 0;

  function applyBackground(bannerEl, theme, instant = false) {
    if (!bannerEl || !theme) return;
    const layerA = bannerEl.querySelector('[data-bg-layer="a"]');
    const layerB = bannerEl.querySelector('[data-bg-layer="b"]');
    const scrimEl = bannerEl.querySelector('.eco-scrim');
    const vigEl = bannerEl.querySelector('.eco-vignette');
    if (!layerA || !layerB) return;

    bannerEl.dataset.themeKey = theme.key;
    bannerEl.style.setProperty('--eco-fallback', theme.fallbackBg);
    bannerEl.style.setProperty('--eco-accent-text', theme.accentText);
    bannerEl.style.setProperty('--eco-bar-color', theme.barColor);
    bannerEl.style.setProperty('--eco-kb-dur', `${theme.durationSec}s`);
    if (scrimEl) scrimEl.style.background = theme.scrim;
    if (vigEl) vigEl.style.background = theme.vignette;

    // Avoid redundant fade when staying on the same visual theme
    if (currentThemeKey === theme.key && !instant) {
      return;
    }

    const token = ++swapToken;
    const nextKey = activeLayerKey === 'a' ? 'b' : 'a';
    const nextLayer = nextKey === 'a' ? layerA : layerB;
    const prevLayer = activeLayerKey === 'a' ? layerA : layerB;
    const nextImg = nextLayer.querySelector('img');

    const activateFallbackLayer = () => {
      if (token !== swapToken) return;
      nextLayer.style.background = theme.fallbackBg;
      nextLayer.classList.add('is-fallback');
      if (nextImg) nextImg.classList.add('is-hidden');
      nextLayer.classList.add('is-active');
      prevLayer.classList.remove('is-active');
      activeLayerKey = nextKey;
      currentThemeKey = theme.key;
    };

    if (!theme.image || brokenUrls.has(theme.image)) {
      activateFallbackLayer();
      return;
    }

    // Immediate fallback backdrop behind image while loading
    nextLayer.style.background = theme.fallbackBg;

    const commitSwap = (ok) => {
      if (token !== swapToken) return;
      if (!ok || !nextImg) {
        activateFallbackLayer();
        return;
      }
      // Reset motion class cleanly so new theme starts slow Ken Burns smoothly
      nextLayer.classList.remove('is-fallback');
      nextImg.classList.remove(
        'is-hidden',
        'kb-pan-left',
        'kb-pan-right',
        'kb-drift-up',
        'kb-zoom-in',
        'kb-zoom-out',
        'kb-pan-diag'
      );
      if (nextImg.getAttribute('src') !== theme.image) {
        nextImg.src = theme.image;
      }
      void nextImg.offsetWidth; // restart keyframe on fresh layer
      nextImg.classList.add(theme.motionClass);

      if (instant) {
        nextLayer.classList.add('no-transition', 'is-active');
        prevLayer.classList.remove('is-active');
        requestAnimationFrame(() => nextLayer.classList.remove('no-transition'));
      } else {
        nextLayer.classList.add('is-active');
        prevLayer.classList.remove('is-active');
      }
      activeLayerKey = nextKey;
      currentThemeKey = theme.key;
    };

    // Preload in background before swapping so there is never a black/white flash
    preloadImage(theme.image).then(commitSwap);
  }

  function setPausedState(bannerEl, paused) {
    if (!bannerEl) return;
    bannerEl.classList.toggle('is-paused', Boolean(paused));
  }

  return {
    THEMES,
    matchKeyword,
    resolveTheme,
    preloadImage,
    preloadUpcoming,
    formatActivityDate,
    stripDateFromSrc,
    applyBackground,
    setPausedState,
  };
})();
