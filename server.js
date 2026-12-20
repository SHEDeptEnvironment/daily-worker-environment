import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const SOLUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
const WEATHER_TTL_MS = 10 * 60 * 1000;
const WEATHER_REFRESH_COOLDOWN_MS = 30 * 1000;
const GEOCODE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHE_ENTRIES = 100;

const weatherCache = new Map();
const geocodeCache = new Map();

function getMapsKey() {
  return process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
}

function setBoundedCache(map, key, value) {
  if (map.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = map.keys().next().value;
    map.delete(oldestKey);
  }
  map.set(key, value);
}

function isQuotaExceeded(status, body) {
  if (status === 429) return true;
  const errStatus = body?.error?.status || body?.status;
  if (errStatus === 'RESOURCE_EXHAUSTED' || errStatus === 'OVER_QUERY_LIMIT') return true;
  const msg = String(body?.error?.message || '').toLowerCase();
  return msg.includes('quota') && msg.includes('exceed');
}

function parseCoords(rawLat, rawLng) {
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

function pickLocationName(result) {
  if (!result) return { name: 'Lokasi Terpilih', region: '', formattedAddress: '' };
  const comps = Array.isArray(result.addressComponents) ? result.addressComponents : [];
  const findComp = (...types) => {
    for (const t of types) {
      const hit = comps.find((c) => Array.isArray(c.types) && c.types.includes(t));
      if (hit?.longText) return hit.longText;
    }
    return '';
  };

  const locality =
    findComp('locality', 'administrative_area_level_2', 'sublocality_level_1', 'sublocality', 'administrative_area_level_1');
  const admin1 = findComp('administrative_area_level_1');
  const country = findComp('country');
  const name = locality || (result.formattedAddress || '').split(',')[0]?.trim() || 'Lokasi Terpilih';
  const regionParts = [admin1 !== name ? admin1 : '', country].filter(Boolean);

  return {
    name,
    region: regionParts.join(', '),
    formattedAddress: result.formattedAddress || name,
  };
}

async function fetchJson(url, headers = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'X-Goog-Maps-Solution-ID': SOLUTION_ID,
        ...headers,
      },
      signal: controller.signal,
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timeout);
  }
}

app.get('/api/geocode', async (req, res) => {
  const apiKey = getMapsKey();
  if (!apiKey) {
    return res.status(503).json({
      error: {
        status: 'CONFIG_MISSING',
        message: 'Layanan lokasi belum dikonfigurasi pada server.',
      },
    });
  }

  const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const hasCoords = req.query.lat !== undefined && req.query.lng !== undefined;

  try {
    if (hasCoords) {
      const coords = parseCoords(req.query.lat, req.query.lng);
      if (!coords) {
        return res.status(400).json({ error: { status: 'INVALID_ARGUMENT', message: 'Koordinat tidak valid.' } });
      }
      const cacheKey = `rev:${coords.lat.toFixed(3)},${coords.lng.toFixed(3)}`;
      const hit = geocodeCache.get(cacheKey);
      if (hit && Date.now() - hit.at < GEOCODE_TTL_MS) {
        return res.json(hit.payload);
      }

      const url = new URL('https://geocode.googleapis.com/v4/geocode/location');
      url.searchParams.set('location.latitude', String(coords.lat));
      url.searchParams.set('location.longitude', String(coords.lng));
      url.searchParams.set('languageCode', 'id');

      const out = await fetchJson(url.toString(), {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'results.placeId,results.formattedAddress,results.addressComponents,results.types,results.location',
      });

      if (isQuotaExceeded(out.status, out.data)) {
        return res.status(429).json({
          quotaExceeded: true,
          error: { status: 'RESOURCE_EXHAUSTED', message: 'Kuota harian layanan lokasi telah tercapai.' },
        });
      }
      if (!out.ok) {
        return res.status(out.status >= 400 && out.status < 600 ? out.status : 502).json({
          error: {
            status: out.data?.error?.status || 'UPSTREAM_ERROR',
            message: 'Gagal mengidentifikasi alamat dari koordinat GPS.',
          },
        });
      }

      const results = Array.isArray(out.data?.results) ? out.data.results : [];
      const best =
        results.find((r) => Array.isArray(r.types) && (r.types.includes('locality') || r.types.includes('administrative_area_level_2'))) ||
        results[0];
      const info = pickLocationName(best);
      const payload = {
        location: {
          ...info,
          lat: coords.lat,
          lng: coords.lng,
        },
        results: [
          {
            ...info,
            lat: coords.lat,
            lng: coords.lng,
          },
        ],
      };
      setBoundedCache(geocodeCache, cacheKey, { at: Date.now(), payload });
      return res.json(payload);
    }

    if (!rawQ || rawQ.length > 120) {
      return res.status(400).json({
        error: { status: 'INVALID_ARGUMENT', message: 'Masukkan nama kota atau lokasi yang valid (1–120 karakter).' },
      });
    }

    const cacheKey = `fwd:${rawQ.toLowerCase()}`;
    const hit = geocodeCache.get(cacheKey);
    if (hit && Date.now() - hit.at < GEOCODE_TTL_MS) {
      return res.json(hit.payload);
    }

    const encoded = encodeURIComponent(rawQ);
    const url = new URL(`https://geocode.googleapis.com/v4/geocode/address/${encoded}`);
    url.searchParams.set('languageCode', 'id');
    url.searchParams.set('regionCode', 'id');

    const out = await fetchJson(url.toString(), {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'results.placeId,results.location,results.formattedAddress,results.addressComponents',
    });

    if (isQuotaExceeded(out.status, out.data)) {
      return res.status(429).json({
        quotaExceeded: true,
        error: { status: 'RESOURCE_EXHAUSTED', message: 'Kuota harian layanan pencarian lokasi telah tercapai.' },
      });
    }
    if (!out.ok) {
      return res.status(out.status >= 400 && out.status < 600 ? out.status : 502).json({
        error: {
          status: out.data?.error?.status || 'UPSTREAM_ERROR',
          message: 'Layanan pencarian lokasi sedang tidak dapat diakses.',
        },
      });
    }

    const rawResults = Array.isArray(out.data?.results) ? out.data.results : [];
    const mapped = rawResults
      .filter((r) => r?.location && Number.isFinite(r.location.latitude) && Number.isFinite(r.location.longitude))
      .slice(0, 5)
      .map((r) => ({
        ...pickLocationName(r),
        lat: r.location.latitude,
        lng: r.location.longitude,
      }));

    const payload = {
      location: mapped[0] || null,
      results: mapped,
    };
    setBoundedCache(geocodeCache, cacheKey, { at: Date.now(), payload });
    return res.json(payload);
  } catch (err) {
    const isAbort = err?.name === 'AbortError';
    return res.status(isAbort ? 504 : 502).json({
      error: {
        status: isAbort ? 'TIMEOUT' : 'NETWORK_ERROR',
        message: isAbort ? 'Permintaan lokasi melebihi batas waktu.' : 'Gagal menghubungi layanan lokasi.',
      },
    });
  }
});

app.get('/api/weather', async (req, res) => {
  const apiKey = getMapsKey();
  if (!apiKey) {
    return res.status(503).json({
      error: {
        status: 'CONFIG_MISSING',
        message: 'Layanan prakiraan cuaca belum dikonfigurasi pada server.',
      },
    });
  }

  const coords = parseCoords(req.query.lat, req.query.lng);
  if (!coords) {
    return res.status(400).json({
      error: { status: 'INVALID_ARGUMENT', message: 'Koordinat lokasi cuaca tidak valid.' },
    });
  }

  const wantRefresh = req.query.refresh === '1';
  const cacheKey = `${(Math.round(coords.lat * 50) / 50).toFixed(2)},${(Math.round(coords.lng * 50) / 50).toFixed(2)}`;
  const cached = weatherCache.get(cacheKey);
  if (cached) {
    const age = Date.now() - cached.at;
    if ((!wantRefresh && age < WEATHER_TTL_MS) || (wantRefresh && age < WEATHER_REFRESH_COOLDOWN_MS)) {
      return res.json({ ...cached.payload, cached: true });
    }
  }

  const makeUrl = (endpoint, extra = {}) => {
    const u = new URL(`https://weather.googleapis.com/v1/${endpoint}`);
    u.searchParams.set('key', apiKey);
    u.searchParams.set('location.latitude', String(coords.lat));
    u.searchParams.set('location.longitude', String(coords.lng));
    Object.entries(extra).forEach(([k, v]) => u.searchParams.set(k, String(v)));
    return u.toString();
  };

  try {
    const [curRes, hourRes, dayRes, alertRes] = await Promise.all([
      fetchJson(makeUrl('currentConditions:lookup', { unitsSystem: 'METRIC' })),
      fetchJson(makeUrl('forecast/hours:lookup', { hours: 24, pageSize: 24 })),
      fetchJson(makeUrl('forecast/days:lookup', { days: 7, pageSize: 7 })),
      fetchJson(makeUrl('publicAlerts:lookup', { languageCode: 'id' })),
    ]);

    if (
      isQuotaExceeded(curRes.status, curRes.data) ||
      isQuotaExceeded(hourRes.status, hourRes.data) ||
      isQuotaExceeded(dayRes.status, dayRes.data) ||
      isQuotaExceeded(alertRes.status, alertRes.data)
    ) {
      return res.status(429).json({
        quotaExceeded: true,
        error: { status: 'RESOURCE_EXHAUSTED', message: 'Kuota harian layanan cuaca telah tercapai.' },
      });
    }

    if (!curRes.ok || !curRes.data) {
      return res.status(curRes.status >= 400 && curRes.status < 600 ? curRes.status : 502).json({
        error: {
          status: curRes.data?.error?.status || 'UPSTREAM_ERROR',
          message: 'Gagal memuat kondisi cuaca terkini untuk lokasi ini.',
        },
      });
    }

    const alerts = alertRes.ok && Array.isArray(alertRes.data?.weatherAlerts)
      ? alertRes.data.weatherAlerts.map((a) => ({
          alertId: a.alertId || '',
          title: a.alertTitle?.text || a.eventType || 'Peringatan Cuaca',
          eventType: a.eventType || '',
          areaName: a.areaName || '',
          description: a.description || '',
          severity: a.severity || 'UNKNOWN',
          urgency: a.urgency || 'UNKNOWN',
          certainty: a.certainty || 'UNKNOWN',
          instruction: Array.isArray(a.instruction) ? a.instruction : [],
          safetyRecommendations: Array.isArray(a.safetyRecommendations) ? a.safetyRecommendations : [],
          startTime: a.startTime || null,
          expirationTime: a.expirationTime || null,
          dataSource: a.dataSource
            ? {
                publisher: a.dataSource.publisher || '',
                name: a.dataSource.name || a.dataSource.publisher || 'Otoritas Cuaca',
                authorityUri: a.dataSource.authorityUri || '',
              }
            : null,
        }))
      : [];

    const payload = {
      fetchedAt: new Date().toISOString(),
      cached: false,
      timeZone: curRes.data?.timeZone?.id || hourRes.data?.timeZone?.id || dayRes.data?.timeZone?.id || 'Asia/Jakarta',
      regionCode: alertRes.data?.regionCode || '',
      current: curRes.data,
      hourly: hourRes.ok && Array.isArray(hourRes.data?.forecastHours) ? hourRes.data.forecastHours : [],
      daily: dayRes.ok && Array.isArray(dayRes.data?.forecastDays) ? dayRes.data.forecastDays : [],
      alerts,
    };

    setBoundedCache(weatherCache, cacheKey, { at: Date.now(), payload });
    return res.json(payload);
  } catch (err) {
    const isAbort = err?.name === 'AbortError';
    return res.status(isAbort ? 504 : 502).json({
      error: {
        status: isAbort ? 'TIMEOUT' : 'NETWORK_ERROR',
        message: isAbort ? 'Permintaan data cuaca melebihi batas waktu.' : 'Gagal menghubungi layanan prakiraan cuaca.',
      },
    });
  }
});

const PUBLIC_FILES = new Set([
  '/index.html',
  '/style.css',
  '/app.js',
  '/config.js',
  '/data.js',
  '/motion.js',
  '/weather.js',
  '/static-api.js',
  '/gsap.min.js',
  '/chart.umd.min.js',
  '/banner_climate_news_1797741520914.jpg',
  '/banner_env_forest_1797741517988.jpg',
  '/banner_klh_conservation_1797741521047.jpg',
  '/banner_proper_industry_1797741519131.jpg',
  '/banner_team_ops_1797741522487.jpg',
  '/banner_weather_alert_1797741520975.jpg',
  '/charts.js',
  '/schedule.js',
  '/newsbanner.js',
]);

app.use(
  '/src/assets/images',
  express.static(path.join(__dirname, 'src/assets/images'), {
    fallthrough: true,
    index: false,
    dotfiles: 'ignore',
    maxAge: '7d',
  })
);

app.get('/vendor/gsap.min.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'node_modules/gsap/dist/gsap.min.js'));
});

app.get('/vendor/chart.umd.min.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'node_modules/chart.js/dist/chart.umd.min.js'));
});

app.use((req, res, next) => {
  if (req.method === 'GET' && PUBLIC_FILES.has(req.path)) {
    return res.sendFile(path.join(__dirname, req.path));
  }
  next();
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('*', (req, res) => {
  if (path.extname(req.path)) {
    return res.status(404).end();
  }
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Daily Worker running at http://${HOST}:${PORT}`);
});
