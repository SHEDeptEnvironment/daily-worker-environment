// Daily Worker - backend Google Sheets.
// Tempel di Extensions > Apps Script pada Spreadsheet Anda, lalu Deploy > Manage deployments > Edit > New version.
const ACCESS_CODE = 'ganti-kode-ini'; // WAJIB diganti. Kode ini dibagikan ke tim.
const DEFAULT_BACKDATE_MAX_DAYS = 30; // Default batas hari backdate (0 = hanya hari ini, -1 = tanpa batas).
const MAX_RANGE_DAYS = 62; // Batas maksimum hari per input rentang agar sheet tetap responsif.

const SHEETS = {
  tasks: [
    'id', 'date', 'pic', 'group', 'type', 'time', 'desc', 'status', 'result', 'by', 'at',
    'activity_date', 'start_date', 'end_date', 'batch_id',
    'created_at', 'created_by', 'updated_at', 'updated_by'
  ],
  attendance: [
    'id', 'date', 'member', 'status', 'note', 'by', 'at',
    'activity_date', 'start_date', 'end_date', 'batch_id',
    'created_at', 'created_by', 'updated_at', 'updated_by'
  ],
  members: ['name', 'group'],
  groups: ['name'],
  types: ['name'],
  settings: ['key', 'value']
};

const SEED = {
  members: [['Budi Santoso', ''], ['Siti Rahma', '']],
  groups: [['Tim Administrasi'], ['Tim Operasional']],
  types: [['Administrasi'], ['Koordinasi'], ['Inspeksi'], ['Pelaporan'], ['Lainnya']],
  settings: [['backdate_max_days', String(DEFAULT_BACKDATE_MAX_DAYS)]]
};

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

function isYmd_(s) {
  if (!YMD_RE.test(String(s || ''))) return false;
  const d = new Date(String(s) + 'T12:00:00Z');
  return !isNaN(d.getTime()) && ymdUtc_(d) === String(s);
}

function ymdUtc_(d) {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function todayYmd_() {
  const tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone() || 'Asia/Jakarta';
  return Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
}

function ymdFromIso_(val) {
  if (!val) return '';
  const s = String(val).trim();
  if (isYmd_(s)) return s;
  const d = new Date(s);
  if (isNaN(d.getTime())) return '';
  const tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone() || 'Asia/Jakarta';
  return Utilities.formatDate(d, tz, 'yyyy-MM-dd');
}

function diffDays_(a, b) {
  const da = new Date(a + 'T12:00:00Z').getTime();
  const db = new Date(b + 'T12:00:00Z').getTime();
  return Math.round((db - da) / 86400000);
}

function expandRange_(start, end) {
  if (!isYmd_(start)) throw new Error('Tanggal mulai (activity_date) tidak valid.');
  const endUse = end && String(end).trim() ? String(end).trim() : start;
  if (!isYmd_(endUse)) throw new Error('Tanggal selesai (end_date) tidak valid.');
  if (endUse < start) throw new Error('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
  const span = diffDays_(start, endUse) + 1;
  if (span > MAX_RANGE_DAYS) {
    throw new Error('Rentang tanggal maksimal ' + MAX_RANGE_DAYS + ' hari per penyimpanan.');
  }
  const out = [];
  const cur = new Date(start + 'T12:00:00Z');
  for (let i = 0; i < span; i++) {
    out.push(ymdUtc_(cur));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

function ensureHeaders_(s, cols) {
  const lastCol = Math.max(1, s.getLastColumn());
  const existing = s.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  const missing = cols.filter(c => existing.indexOf(c) === -1);
  if (missing.length > 0) {
    const startCol = existing.length + 1;
    const totalCols = existing.length + missing.length;
    if (s.getMaxColumns() < totalCols) {
      s.insertColumnsAfter(s.getMaxColumns(), totalCols - s.getMaxColumns());
    }
    s.getRange(1, startCol, s.getMaxRows(), missing.length).setNumberFormat('@');
    s.getRange(1, startCol, 1, missing.length)
      .setValues([missing])
      .setFontWeight('bold')
      .setBackground('#0b7a3e')
      .setFontColor('#ffffff');
    return existing.concat(missing);
  }
  return existing;
}

function sh_(n) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(n);
  if (!s) {
    s = ss.insertSheet(n);
    const cols = SHEETS[n];
    s.getRange(1, 1, s.getMaxRows(), cols.length).setNumberFormat('@');
    s.appendRow(cols);
    s.setFrozenRows(1);
    s.getRange(1, 1, 1, cols.length)
      .setFontWeight('bold')
      .setBackground('#0b7a3e')
      .setFontColor('#ffffff');
    (SEED[n] || []).forEach(r => {
      const padded = cols.map((_, idx) => (r[idx] != null ? r[idx] : ''));
      s.appendRow(padded);
    });
  } else {
    ensureHeaders_(s, SHEETS[n]);
  }
  return s;
}

function normalizeRecord_(sheetName, o) {
  if (sheetName !== 'tasks' && sheetName !== 'attendance') return o;
  const legacyDate = isYmd_(o.date) ? String(o.date) : '';
  const rawAct = isYmd_(o.activity_date) ? String(o.activity_date) : '';
  const rawStart = isYmd_(o.start_date) ? String(o.start_date) : '';
  const fallbackCreated = ymdFromIso_(o.created_at || o.at || '');
  const activityDate = rawAct || rawStart || legacyDate || fallbackCreated || todayYmd_();
  const startDate = rawStart || activityDate;
  const endDate = isYmd_(o.end_date) && String(o.end_date) >= startDate ? String(o.end_date) : startDate;
  const createdAt = String(o.created_at || o.at || '');
  const createdBy = String(o.created_by || o.by || '');
  const updatedAt = String(o.updated_at || o.at || createdAt);
  const updatedBy = String(o.updated_by || o.by || createdBy);

  return Object.assign({}, o, {
    date: activityDate,
    activity_date: activityDate,
    start_date: startDate,
    end_date: endDate,
    batch_id: String(o.batch_id || ''),
    created_at: createdAt,
    created_by: createdBy,
    updated_at: updatedAt,
    updated_by: updatedBy,
    at: updatedAt,
    by: updatedBy
  });
}

function read_(n) {
  const s = sh_(n);
  const vals = s.getDataRange().getValues();
  const h = vals.shift().map(String);
  return vals
    .filter(r => String(r[0] || '') !== '')
    .map(r => {
      const o = {};
      h.forEach((k, i) => { o[k] = r[i] == null ? '' : String(r[i]); });
      return normalizeRecord_(n, o);
    });
}

function writeSheetAll_(n, headers, rows) {
  const s = sh_(n);
  const lastRow = s.getLastRow();
  if (lastRow > 1) {
    s.getRange(2, 1, lastRow - 1, headers.length).clearContent();
  }
  if (rows.length > 0) {
    const matrix = rows.map(row => headers.map(h => (row[h] == null ? '' : String(row[h]))));
    s.getRange(2, 1, matrix.length, headers.length).setNumberFormat('@').setValues(matrix);
  }
}

function getBackdateMaxDays_() {
  const settings = read_('settings');
  const item = settings.find(x => x.key === 'backdate_max_days');
  if (!item || String(item.value).trim() === '') return DEFAULT_BACKDATE_MAX_DAYS;
  const n = Number(item.value);
  return isNaN(n) ? DEFAULT_BACKDATE_MAX_DAYS : Math.floor(n);
}

function checkBackdate_(activityDate, maxDays) {
  if (!isYmd_(activityDate)) throw new Error('Format tanggal aktivitas tidak valid (gunakan YYYY-MM-DD).');
  if (maxDays < 0) return; // tanpa batas
  const today = todayYmd_();
  const age = diffDays_(activityDate, today); // positif jika tanggal di masa lalu
  if (age > maxDays) {
    if (maxDays === 0) {
      throw new Error('Backdate tidak diizinkan oleh kebijakan saat ini. Pilih tanggal hari ini (' + today + ') atau sesudahnya.');
    }
    throw new Error('Tanggal aktivitas ' + activityDate + ' melebihi batas backdate maksimal ' + maxDays + ' hari ke belakang.');
  }
}

function timesOverlap_(t1, t2) {
  const a = String(t1 || '').trim();
  const b = String(t2 || '').trim();
  if (!a || !b) return false;
  if (a === b) return true;
  if (a === 'Sepanjang hari' || b === 'Sepanjang hari') return true;
  return false;
}

function validateTaskOverlap_(allTasks, candidate, excludeIds) {
  const actDate = candidate.activity_date;
  const pic = String(candidate.pic || '').trim().toLowerCase();
  const time = candidate.time;
  const hit = allTasks.find(t => {
    if (excludeIds[String(t.id)]) return false;
    return t.activity_date === actDate &&
      String(t.pic || '').trim().toLowerCase() === pic &&
      timesOverlap_(t.time, time);
  });
  if (hit) {
    throw new Error(
      'Jadwal bertumpuk: ' + candidate.pic + ' sudah memiliki tugas "' + hit.desc +
      '" (' + hit.time + ') pada tanggal ' + actDate + '.'
    );
  }
}

function validateAttOverlap_(allAtt, candidate, excludeIds) {
  const actDate = candidate.activity_date;
  const mem = String(candidate.member || '').trim().toLowerCase();
  const hit = allAtt.find(a => {
    if (excludeIds[String(a.id)]) return false;
    return a.activity_date === actDate && String(a.member || '').trim().toLowerCase() === mem;
  });
  if (hit) {
    throw new Error(
      'Absensi ganda: ' + candidate.member + ' sudah memiliki catatan (' + hit.status +
      ') pada tanggal ' + actDate + '.'
    );
  }
}

function prepareWriteRow_(sheetName, incoming, existingRow, nowIso) {
  if (sheetName !== 'tasks' && sheetName !== 'attendance') return incoming;
  const rawAct = incoming.activity_date || incoming.start_date || incoming.date || '';
  if (!isYmd_(rawAct)) throw new Error('Tanggal aktivitas (activity_date) wajib berformat YYYY-MM-DD.');
  const startDate = isYmd_(incoming.start_date) ? String(incoming.start_date) : String(rawAct);
  const endDate = incoming.end_date && String(incoming.end_date).trim() ? String(incoming.end_date).trim() : startDate;
  if (!isYmd_(endDate)) throw new Error('Tanggal selesai (end_date) tidak valid.');
  if (endDate < startDate) throw new Error('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');

  const actor = String(incoming.updated_by || incoming.by || incoming.created_by || '');
  const createdAt = existingRow
    ? String(existingRow.created_at || existingRow.at || incoming.created_at || nowIso)
    : String(incoming.created_at || nowIso);
  const createdBy = existingRow
    ? String(existingRow.created_by || existingRow.by || incoming.created_by || actor)
    : String(incoming.created_by || actor);
  const updatedAt = String(incoming.updated_at || nowIso);
  const updatedBy = String(incoming.updated_by || actor || createdBy);

  return Object.assign({}, incoming, {
    date: String(rawAct),
    activity_date: String(rawAct),
    start_date: startDate,
    end_date: endDate,
    batch_id: String(incoming.batch_id || ''),
    created_at: createdAt,
    created_by: createdBy,
    updated_at: updatedAt,
    updated_by: updatedBy,
    at: updatedAt,
    by: updatedBy
  });
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  if (!e) { tesCuaca(); return; } // dijalankan manual dari editor: jalankan tes cuaca
  return handle_(e.parameter || {});
}

function doPost(e) {
  return handle_(JSON.parse((e.postData && e.postData.contents) || '{}'));
}

function handle_(p) {
  if (p.code !== ACCESS_CODE) return out_({ error: 'Kode akses salah' });
  if (p.action === 'weather') return out_(weather_(p));
  if (p.action === 'geocode') return out_(geocode_(p));
  const L = LockService.getScriptLock();
  L.waitLock(20000);
  try {
    const P = PropertiesService.getScriptProperties();

    if (p.action === 'ping') return out_({ v: P.getProperty('v') || '0' });

    if (p.action === 'all') {
      const r = { v: P.getProperty('v') || '0' };
      Object.keys(SHEETS).forEach(n => { r[n] = read_(n); });
      return out_(r);
    }

    if (p.action === 'migrate') {
      let migratedTasks = 0;
      let migratedAtt = 0;
      ['tasks', 'attendance'].forEach(name => {
        const s = sh_(name);
        const vals = s.getDataRange().getValues();
        const headers = vals.shift().map(String);
        const outRows = [];
        let changed = 0;
        vals.forEach(r => {
          if (String(r[0] || '') === '') return;
          const o = {};
          headers.forEach((k, i) => { o[k] = r[i] == null ? '' : String(r[i]); });
          const needs = !o.activity_date || !o.start_date || !o.end_date || (!o.created_at && o.at);
          if (needs) changed++;
          outRows.push(normalizeRecord_(name, o));
        });
        if (changed > 0) {
          writeSheetAll_(name, headers, outRows);
          if (name === 'tasks') migratedTasks = changed;
          else migratedAtt = changed;
        }
      });
      const v = String(Date.now());
      P.setProperty('v', v);
      return out_({ ok: 1, v, migrated: { tasks: migratedTasks, attendance: migratedAtt } });
    }

    const cols = SHEETS[p.sheet];
    if (!cols) throw new Error('Sheet tidak dikenal');
    const s = sh_(p.sheet);
    const headers = ensureHeaders_(s, cols);
    const nowIso = new Date().toISOString();

    if (p.action === 'saveBatch') {
      if (p.sheet !== 'tasks' && p.sheet !== 'attendance') {
        throw new Error('saveBatch hanya didukung untuk tasks dan attendance.');
      }
      const rows = Array.isArray(p.rows) ? p.rows : [];
      if (!rows.length) throw new Error('Tidak ada baris data untuk disimpan.');
      if (rows.length > MAX_RANGE_DAYS * 3) throw new Error('Jumlah baris melebihi batas transaksi.');

      const existing = read_(p.sheet);
      const existingById = {};
      existing.forEach(r => { existingById[String(r.id)] = r; });

      const replaceOldId = p.replaceOldId ? String(p.replaceOldId) : '';
      const skipDuplicates = Boolean(p.skipDuplicates);
      const maxBackdate = getBackdateMaxDays_();

      // Exclude IDs that will be replaced/updated by this batch
      const excludeIds = {};
      if (replaceOldId) excludeIds[replaceOldId] = true;
      if (!skipDuplicates) {
        rows.forEach(r => { if (r && r.id) excludeIds[String(r.id)] = true; });
      }

      const prepared = [];
      const skipped = [];

      // Validate ALL rows atomically before mutating any cell
      const workingPool = existing.filter(r => !excludeIds[String(r.id)]);
      rows.forEach(rawRow => {
        const oldRef = (rawRow.id && existingById[String(rawRow.id)])
          ? existingById[String(rawRow.id)]
          : (replaceOldId && existingById[replaceOldId] ? existingById[replaceOldId] : null);
        const row = prepareWriteRow_(p.sheet, rawRow, oldRef, nowIso);
        // Only enforce backdate on new records or when activity_date changes
        if (!oldRef || oldRef.activity_date !== row.activity_date) {
          checkBackdate_(row.activity_date, maxBackdate);
        }
        try {
          if (p.sheet === 'tasks') validateTaskOverlap_(workingPool, row, {});
          else validateAttOverlap_(workingPool, row, {});
          workingPool.push(row);
          prepared.push(row);
        } catch (dupErr) {
          if (skipDuplicates) {
            skipped.push(String(dupErr.message || dupErr));
          } else {
            throw dupErr;
          }
        }
      });

      if (prepared.length > 0) {
        const kept = existing.filter(r => !excludeIds[String(r.id)]);
        const finalRows = kept.concat(prepared);
        writeSheetAll_(p.sheet, headers, finalRows);
      }

      const v = String(Date.now());
      P.setProperty('v', v);
      return out_({ ok: 1, v, saved: prepared.length, skipped: skipped.length });
    }

    if (p.action === 'save') {
      const existingRows = read_(p.sheet);
      const keyCol = cols[0];
      const keyVal = String(p.row[keyCol]);
      const oldRef = existingRows.find(r => String(r[keyCol]) === keyVal) || null;
      let rowToSave = p.row;

      if (p.sheet === 'tasks' || p.sheet === 'attendance') {
        rowToSave = prepareWriteRow_(p.sheet, p.row, oldRef, nowIso);
        const maxBackdate = getBackdateMaxDays_();
        if (!oldRef || oldRef.activity_date !== rowToSave.activity_date) {
          checkBackdate_(rowToSave.activity_date, maxBackdate);
        }
        const exclude = {};
        if (oldRef) exclude[keyVal] = true;
        if (p.sheet === 'tasks') validateTaskOverlap_(existingRows, rowToSave, exclude);
        else validateAttOverlap_(existingRows, rowToSave, exclude);
      }

      const last = s.getLastRow();
      const ids = s.getRange(1, 1, last, 1).getValues().map(x => String(x[0]));
      const vals = headers.map(c => (rowToSave[c] == null ? '' : String(rowToSave[c])));
      const i = ids.indexOf(keyVal);
      if (i > 0) s.getRange(i + 1, 1, 1, headers.length).setNumberFormat('@').setValues([vals]);
      else s.appendRow(vals);
    } else if (p.action === 'del') {
      const last = s.getLastRow();
      const ids = s.getRange(1, 1, last, 1).getValues().map(x => String(x[0]));
      const i = ids.indexOf(String(p.key));
      if (i > 0) s.deleteRow(i + 1);
    } else {
      throw new Error('Aksi tidak dikenal');
    }

    const v = String(Date.now());
    P.setProperty('v', v);
    return out_({ ok: 1, v });
  } catch (err) {
    return out_({ error: String(err.message || err) });
  } finally {
    L.releaseLock();
  }
}

// ===== Cuaca & lokasi (Google Maps Platform) =====
// Simpan kunci API di: Project Settings > Script properties > MAPS_API_KEY (JANGAN ditulis di kode).
const MAPS_SOLUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
function mapsKey_() { return PropertiesService.getScriptProperties().getProperty('MAPS_API_KEY') || ''; }
function err_(status, code, msg, extra) { return Object.assign({ _status: status, error: { status: code, message: msg } }, extra || {}); }
function quota_(st, b) {
  if (st === 429) return true;
  const c = (b && b.error && b.error.status) || (b && b.status);
  if (c === 'RESOURCE_EXHAUSTED' || c === 'OVER_QUERY_LIMIT') return true;
  const m = String((b && b.error && b.error.message) || '').toLowerCase();
  return m.indexOf('quota') >= 0 && m.indexOf('exceed') >= 0;
}
function upErr_(o, msg) {
  if (quota_(o.status, o.data)) return err_(429, 'RESOURCE_EXHAUSTED', 'Kuota harian layanan telah tercapai.', { quotaExceeded: true });
  const e = err_(o.status >= 400 && o.status < 600 ? o.status : 502, (o.data && o.data.error && o.data.error.status) || 'UPSTREAM_ERROR', msg);
  e.error.detail = (o.data && o.data.error && o.data.error.message) || ('HTTP ' + o.status);
  return e;
}
function gget_(url, headers) {
  try {
    const r = UrlFetchApp.fetch(url, { method: 'get', muteHttpExceptions: true, headers: Object.assign({ 'X-Goog-Maps-Solution-ID': MAPS_SOLUTION_ID }, headers || {}) });
    let d = null; try { d = JSON.parse(r.getContentText()); } catch (e) {}
    return { ok: r.getResponseCode() < 300, status: r.getResponseCode(), data: d };
  } catch (e) { return { ok: false, status: 502, data: { error: { message: String(e) } } }; }
}
function pickName_(r) {
  if (!r) return { name: 'Lokasi Terpilih', region: '', formattedAddress: '' };
  const comps = Array.isArray(r.addressComponents) ? r.addressComponents : [];
  const find = function () {
    for (let i = 0; i < arguments.length; i++) {
      const t = arguments[i], h = comps.filter(function (c) { return Array.isArray(c.types) && c.types.indexOf(t) >= 0; })[0];
      if (h && h.longText) return h.longText;
    }
    return '';
  };
  const loc = find('locality', 'administrative_area_level_2', 'sublocality_level_1', 'sublocality', 'administrative_area_level_1');
  const a1 = find('administrative_area_level_1'), co = find('country');
  const name = loc || String(r.formattedAddress || '').split(',')[0].trim() || 'Lokasi Terpilih';
  return { name: name, region: [a1 !== name ? a1 : '', co].filter(Boolean).join(', '), formattedAddress: r.formattedAddress || name };
}
function geocode_(p) {
  const key = mapsKey_();
  if (!key) return err_(503, 'CONFIG_MISSING', 'Layanan lokasi belum dikonfigurasi pada server.');
  const H = { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'results.placeId,results.formattedAddress,results.addressComponents,results.types,results.location' };
  if (p.lat !== undefined && p.lng !== undefined) {
    const lat = Number(p.lat), lng = Number(p.lng);
    if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return err_(400, 'INVALID_ARGUMENT', 'Koordinat tidak valid.');
    const o = gget_('https://geocode.googleapis.com/v4/geocode/location?location.latitude=' + lat + '&location.longitude=' + lng + '&languageCode=id', H);
    if (!o.ok) return upErr_(o, 'Gagal mengidentifikasi alamat dari koordinat GPS.');
    const rs = o.data && Array.isArray(o.data.results) ? o.data.results : [];
    const best = rs.filter(function (r) { return Array.isArray(r.types) && (r.types.indexOf('locality') >= 0 || r.types.indexOf('administrative_area_level_2') >= 0); })[0] || rs[0];
    const loc = Object.assign({}, pickName_(best), { lat: lat, lng: lng });
    return { location: loc, results: [loc] };
  }
  const q = String(p.q || '').trim();
  if (!q || q.length > 120) return err_(400, 'INVALID_ARGUMENT', 'Masukkan nama kota atau lokasi yang valid (1–120 karakter).');
  const o = gget_('https://geocode.googleapis.com/v4/geocode/address/' + encodeURIComponent(q) + '?languageCode=id&regionCode=id', H);
  if (!o.ok) return upErr_(o, 'Layanan pencarian lokasi sedang tidak dapat diakses.');
  const mapped = (o.data && Array.isArray(o.data.results) ? o.data.results : [])
    .filter(function (r) { return r && r.location && isFinite(r.location.latitude) && isFinite(r.location.longitude); }).slice(0, 5)
    .map(function (r) { return Object.assign(pickName_(r), { lat: r.location.latitude, lng: r.location.longitude }); });
  return { location: mapped[0] || null, results: mapped };
}
function weather_(p) {
  const key = mapsKey_();
  if (!key) return err_(503, 'CONFIG_MISSING', 'Layanan prakiraan cuaca belum dikonfigurasi pada server.');
  const lat = Number(p.lat), lng = Number(p.lng);
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return err_(400, 'INVALID_ARGUMENT', 'Koordinat lokasi cuaca tidak valid.');
  const ck = 'wx' + (Math.round(lat * 50) / 50).toFixed(2) + ',' + (Math.round(lng * 50) / 50).toFixed(2), cache = CacheService.getScriptCache();
  if (p.refresh !== '1') { const h = cache.get(ck); if (h) { const o = JSON.parse(h); o.cached = true; return o; } }
  const mk = function (ep, ex) {
    let u = 'https://weather.googleapis.com/v1/' + ep + '?key=' + key + '&location.latitude=' + lat + '&location.longitude=' + lng;
    Object.keys(ex).forEach(function (k) { u += '&' + k + '=' + encodeURIComponent(ex[k]); });
    return u;
  };
  let rs;
  try {
    rs = UrlFetchApp.fetchAll([
      mk('currentConditions:lookup', { unitsSystem: 'METRIC' }), mk('forecast/hours:lookup', { hours: 24, pageSize: 24 }),
      mk('forecast/days:lookup', { days: 7, pageSize: 7 }), mk('publicAlerts:lookup', { languageCode: 'id' })
    ].map(function (u) { return { url: u, muteHttpExceptions: true, headers: { 'X-Goog-Maps-Solution-ID': MAPS_SOLUTION_ID } }; }))
    .map(function (r) { let d = null; try { d = JSON.parse(r.getContentText()); } catch (e) {} return { ok: r.getResponseCode() < 300, status: r.getResponseCode(), data: d }; });
  } catch (e) { const x = err_(502, 'NETWORK_ERROR', 'Gagal menghubungi layanan prakiraan cuaca.'); x.error.detail = String(e); return x; }
  const c = rs[0], h = rs[1], d = rs[2], a = rs[3];
  if (rs.some(function (x) { return quota_(x.status, x.data); })) return err_(429, 'RESOURCE_EXHAUSTED', 'Kuota harian layanan cuaca telah tercapai.', { quotaExceeded: true });
  if (!c.ok || !c.data) return upErr_(c, 'Gagal memuat kondisi cuaca terkini untuk lokasi ini.');
  const alerts = a.ok && a.data && Array.isArray(a.data.weatherAlerts) ? a.data.weatherAlerts.map(function (x) {
    return {
      alertId: x.alertId || '', title: (x.alertTitle && x.alertTitle.text) || x.eventType || 'Peringatan Cuaca', eventType: x.eventType || '',
      areaName: x.areaName || '', description: x.description || '', severity: x.severity || 'UNKNOWN', urgency: x.urgency || 'UNKNOWN', certainty: x.certainty || 'UNKNOWN',
      instruction: Array.isArray(x.instruction) ? x.instruction : [], safetyRecommendations: Array.isArray(x.safetyRecommendations) ? x.safetyRecommendations : [],
      startTime: x.startTime || null, expirationTime: x.expirationTime || null,
      dataSource: x.dataSource ? { publisher: x.dataSource.publisher || '', name: x.dataSource.name || x.dataSource.publisher || 'Otoritas Cuaca', authorityUri: x.dataSource.authorityUri || '' } : null
    };
  }) : [];
  const tz = function (o) { return o && o.data && o.data.timeZone && o.data.timeZone.id; };
  const payload = {
    fetchedAt: new Date().toISOString(), cached: false, timeZone: tz(c) || tz(h) || tz(d) || 'Asia/Jakarta',
    regionCode: (a.data && a.data.regionCode) || '', current: c.data,
    hourly: h.ok && h.data && Array.isArray(h.data.forecastHours) ? h.data.forecastHours : [],
    daily: d.ok && d.data && Array.isArray(d.data.forecastDays) ? d.data.forecastDays : [], alerts: alerts
  };
  try { const j = JSON.stringify(payload); if (j.length < 90000) cache.put(ck, j, 600); } catch (e) {}
  return payload;
}

// Jalankan SEKALI dari editor: pilih fungsi "tesCuaca" > Run. Ini memberi izin akses eksternal dan menampilkan penyebab error di Execution log.
function tesCuaca() {
  const r = weather_({ lat: '-6.2088', lng: '106.8456', refresh: '1' });
  Logger.log(r.error ? 'GAGAL: ' + JSON.stringify(r.error) : 'BERHASIL: data cuaca diterima');
}
