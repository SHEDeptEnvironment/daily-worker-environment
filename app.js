/* Daily Worker — Unified App (Google Sheets Sync + Local Offline Mode + Daily Worker Pro Features) */
(() => {
  'use strict';

  const { DEFAULTS, ECO_EVER, ECO_NEWS, NEWS_WIN, CAT_LABELS, LEAF_SVG } = window.DW_DATA;
  const M = window.DWMotion;
  const LS = localStorage;
  const API = (window.CONFIG || {}).API_URL || '';

  const DB_KEY = 'dailyWorkerDB';
  const SNAP_KEY = 'dailyWorkerSnapshots';
  const BK_KEY = 'dailyWorkerLastBackup';
  const NEWS_CACHE_KEY = 'dailyWorkerNewsCache';
  const EXTRA_KEY = 'dailyWorkerExtras';

  const $ = (id) => document.getElementById(id);
  const ymd = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = () => ymd(new Date());
  const dn = (d) =>
    d ? new Date(`${d}T12:00:00`).toLocaleDateString('id-ID', { weekday: 'long' }) : '';
  const fm = (d) =>
    d
      ? new Date(`${d}T12:00:00`).toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '-';
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const NEEDS_NOTE = ['Izin', 'Sakit', 'Tidak hadir'];
  const MAX_RANGE_DAYS = 62;
  const DEFAULT_BACKDATE_MAX_DAYS = 30;
  const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

  const isYmd = (s) => {
    const str = String(s || '').trim();
    if (!YMD_RE.test(str)) return false;
    const d = new Date(`${str}T12:00:00`);
    return !Number.isNaN(d.getTime()) && ymd(d) === str;
  };
  const ymdFromIso = (val) => {
    if (!val) return '';
    const str = String(val).trim();
    if (isYmd(str)) return str;
    const d = new Date(str);
    return Number.isNaN(d.getTime()) ? '' : ymd(d);
  };
  const diffDays = (a, b) => {
    const da = new Date(`${a}T12:00:00`).getTime();
    const db = new Date(`${b}T12:00:00`).getTime();
    return Math.round((db - da) / 864e5);
  };
  const expandDateRange = (start, end) => {
    if (!isYmd(start)) return { error: 'Tanggal Activity / Mulai tidak valid.' };
    const endUse = end && String(end).trim() ? String(end).trim() : start;
    if (!isYmd(endUse)) return { error: 'Tanggal Selesai tidak valid.' };
    if (endUse < start) {
      return { error: 'Tanggal Selesai tidak boleh lebih awal dari Tanggal Activity / Mulai.' };
    }
    const span = diffDays(start, endUse) + 1;
    if (span > MAX_RANGE_DAYS) {
      return { error: `Rentang tanggal maksimal ${MAX_RANGE_DAYS} hari dalam satu kali simpan.` };
    }
    const dates = [];
    const cur = new Date(`${start}T12:00:00`);
    for (let i = 0; i < span; i++) {
      dates.push(ymd(cur));
      cur.setDate(cur.getDate() + 1);
    }
    return { dates, start, end: endUse, span };
  };
  const timesOverlap = (t1, t2) => {
    const a = String(t1 || '').trim();
    const b = String(t2 || '').trim();
    if (!a || !b) return false;
    if (a === b) return true;
    return a === 'Sepanjang hari' || b === 'Sepanjang hari';
  };
  const getActDate = (r) =>
    (r && (r.activity_date || r.start_date || r.date)) || '';
  const fmtDateShort = (d) =>
    d
      ? new Date(`${d}T12:00:00`).toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
        })
      : '-';
  const fmtSysTime = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };
  const fmtSysCompact = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const STATUS_CLASS = {
    Selesai: 'ok',
    'Dalam proses': 'wip',
    'Belum dikerjakan': 'idle',
    Hadir: 'ok',
    Izin: 'inf',
    Sakit: 'wip',
    'Tidak hadir': 'bad',
  };
  const ATT_COLORS = {
    Hadir: '#16a34a',
    Izin: '#2563eb',
    Sakit: '#d97706',
    'Tidak hadir': '#dc2626',
  };

  const PAGE_TITLES = {
    dashboard: 'Dashboard',
    input: 'Input Pekerjaan',
    schedule: 'Jadwal',
    attendance: 'Kehadiran',
    reports: 'Laporan',
    weather: 'Prakiraan & Kondisi Cuaca',
    settings: 'Pengaturan',
  };

  const KPI_ICONS = {
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    tasks: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 12h6M9 16h4"/>',
    done: '<path d="M20 6L9 17l-5-5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    progress: '<path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  };

  // ---- Application State ----
  const S = {
    tasks: [],
    attendance: [],
    members: [],
    groups: [],
    types: [],
    settings: [],
    news: [],
    auto: [],
    v: '',
  };

  const C = window.DWCharts;
  const SC = window.DWSchedule;

  let mode = LS.dw_mode === 'local' ? 'local' : 'remote'; // 'remote' | 'local'
  let page = 'dashboard';
  let attChartType = 'line';
  let dashTrendMode = 'attendance'; // 'attendance' | 'tasks'
  let dashCompareMode = 'group'; // 'group' | 'shift'
  let dashPreset = '7';
  const hiddenTrendSeries = new Set();
  const hiddenAttSeries = new Set();
  let schedView = 'daily'; // 'daily' | 'weekly'
  let schedDensity = 'comfortable'; // 'comfortable' | 'compact'
  let printing = false;
  let lastRenderedPage = '';
  let ecoIndex = 0;
  let ecoTween = null;
  let ecoPaused = false;
  let ecoHoverPaused = false;
  let ecoFocusPaused = false;
  let ecoManualPaused = false;
  let ecoSlidesCache = [];
  let confirmResolver = null;
  let newsFeedUrl = '';
  let showArchiveInBanner = false;
  let ecoDirty = true;

  const PG = { tasks: 1, attHist: 1, attRecap: 1, report: 1 };
  const PSIZE = { tasks: 10, attHist: 10, attRecap: 10, report: 10 };

  // ---- Helpers ----
  const me = () => LS.dw_user || 'Petugas';
  const stamp = () => ({ by: me(), at: new Date().toISOString() });
  const buildAudit = (existing) => {
    const now = new Date().toISOString();
    const actor = me();
    const createdAt = existing ? (existing.created_at || existing.at || now) : now;
    const createdBy = existing ? (existing.created_by || existing.by || actor) : actor;
    return {
      created_at: createdAt,
      created_by: createdBy,
      updated_at: now,
      updated_by: actor,
      at: now,
      by: actor,
    };
  };
  const statusBadge = (s) => `<span class="status-label ${STATUS_CLASS[s] || 'idle'}">${esc(s)}</span>`;
  const getSetting = (k) => (S.settings.find((x) => x.key === k) || {}).value ?? '';
  const getBackdateMaxDays = () => {
    const raw = String(getSetting('backdate_max_days')).trim();
    if (raw === '') return DEFAULT_BACKDATE_MAX_DAYS;
    const n = Number(raw);
    return Number.isNaN(n) ? DEFAULT_BACKDATE_MAX_DAYS : Math.floor(n);
  };
  const validateBackdate = (actDate) => {
    if (!isYmd(actDate)) return 'Tanggal Activity tidak valid.';
    const maxDays = getBackdateMaxDays();
    if (maxDays < 0) return '';
    const age = diffDays(actDate, today());
    if (age > maxDays) {
      if (maxDays === 0) {
        return `Backdate tidak diizinkan oleh kebijakan saat ini. Pilih tanggal hari ini (${fm(today())}) atau sesudahnya.`;
      }
      const earliest = new Date(`${today()}T12:00:00`);
      earliest.setDate(earliest.getDate() - maxDays);
      return `Tanggal Activity ${fm(actDate)} melebihi batas backdate maksimal ${maxDays} hari (paling awal ${fm(ymd(earliest))}).`;
    }
    return '';
  };
  const normalizeTaskRow = (raw) => {
    const t = raw || {};
    const act = isYmd(t.activity_date)
      ? t.activity_date
      : isYmd(t.start_date)
        ? t.start_date
        : isYmd(t.date)
          ? t.date
          : ymdFromIso(t.created_at || t.at) || today();
    const start = isYmd(t.start_date) ? t.start_date : act;
    const end = isYmd(t.end_date) && t.end_date >= start ? t.end_date : start;
    const createdAt = String(t.created_at || t.at || '');
    const createdBy = String(t.created_by || t.by || '');
    const updatedAt = String(t.updated_at || t.at || createdAt);
    const updatedBy = String(t.updated_by || t.by || createdBy);
    return {
      id: String(t.id || uid()),
      activity_date: act,
      start_date: start,
      end_date: end,
      batch_id: String(t.batch_id || ''),
      date: act,
      pic: String(t.pic || ''),
      group: String(t.group || ''),
      type: String(t.type || ''),
      time: String(t.time || '08.00 - 12.00'),
      desc: String(t.desc || ''),
      status: String(t.status || 'Belum dikerjakan'),
      result: String(t.result || ''),
      created_at: createdAt,
      created_by: createdBy,
      updated_at: updatedAt,
      updated_by: updatedBy,
      by: updatedBy,
      at: updatedAt,
    };
  };
  const normalizeAttRow = (raw) => {
    const a = raw || {};
    const act = isYmd(a.activity_date)
      ? a.activity_date
      : isYmd(a.start_date)
        ? a.start_date
        : isYmd(a.date)
          ? a.date
          : ymdFromIso(a.created_at || a.at) || today();
    const start = isYmd(a.start_date) ? a.start_date : act;
    const end = isYmd(a.end_date) && a.end_date >= start ? a.end_date : start;
    const createdAt = String(a.created_at || a.at || '');
    const createdBy = String(a.created_by || a.by || '');
    const updatedAt = String(a.updated_at || a.at || createdAt);
    const updatedBy = String(a.updated_by || a.by || createdBy);
    const member = String(a.member || '');
    return {
      id: String(a.id || `${act}|${member}` || uid()),
      activity_date: act,
      start_date: start,
      end_date: end,
      batch_id: String(a.batch_id || ''),
      date: act,
      member,
      status: String(a.status || 'Hadir'),
      note: String(a.note || ''),
      created_at: createdAt,
      created_by: createdBy,
      updated_at: updatedAt,
      updated_by: updatedBy,
      by: updatedBy,
      at: updatedAt,
    };
  };
  const instName = () => getSetting('instansi') || DEFAULTS.instansi;
  const memberNames = () => S.members.map((x) => x.name);
  const groupNames = () => S.groups.map((x) => x.name);
  const typeNames = () => S.types.map((x) => x.name);

  function fmtActivityDateCell(row) {
    const act = getActDate(row);
    const start = row.start_date || act;
    const end = row.end_date || start;
    const isRange = Boolean(start && end && end > start);
    const span = isRange ? diffDays(start, end) + 1 : 1;
    const rangeMeta = isRange
      ? `<small class="range-tag" title="Bagian dari input rentang ${esc(fm(start))} – ${esc(fm(end))} (${span} hari)">Rentang ${esc(fmtDateShort(start))} – ${esc(fmtDateShort(end))} (${span} hr)</small>`
      : '';
    return `<strong class="act-date-main">${esc(fm(act))}</strong><small>${esc(dn(act))}</small>${rangeMeta}`;
  }

  function fmtAuditStamp(x) {
    if (!x) return '-';
    const cBy = x.created_by || x.by || '';
    const cAt = x.created_at || x.at || '';
    const uBy = x.updated_by || x.by || '';
    const uAt = x.updated_at || x.at || '';
    if (!cBy && !cAt && !uBy && !uAt) return '-';
    const edited = Boolean(uAt && cAt && uAt !== cAt);
    const tipParts = [];
    if (cAt || cBy) tipParts.push(`Dibuat sistem: ${cBy || '-'} · ${fmtSysTime(cAt) || '-'}`);
    if (edited) tipParts.push(`Diubah sistem: ${uBy || '-'} · ${fmtSysTime(uAt) || '-'}`);
    const tip = tipParts.join('\n');
    const cLine = `Dibuat: ${esc(cBy || '-')}${cAt ? ` · ${esc(fmtSysCompact(cAt))}` : ''}`;
    const uLine = edited
      ? `<small>Diubah: ${esc(uBy || '-')}${uAt ? ` · ${esc(fmtSysCompact(uAt))}` : ''}</small>`
      : '';
    return `<div class="audit-cell" title="${esc(tip)}"><span>${cLine}</span>${uLine}</div>`;
  }

  function fmtAuditInline(x) {
    if (!x) return '';
    const cBy = x.created_by || x.by || '-';
    const cAt = fmtSysTime(x.created_at || x.at || '') || '-';
    const uBy = x.updated_by || x.by || '-';
    const uAt = fmtSysTime(x.updated_at || x.at || '') || '-';
    const edited = Boolean(x.updated_at && x.created_at && x.updated_at !== x.created_at);
    return `
      <span class="audit-title">Dibuat / Diubah Sistem (Audit Trail)</span>
      <span>Dibuat: <strong>${esc(cBy)}</strong> · ${esc(cAt)}</span>
      ${edited ? `<span>Diubah: <strong>${esc(uBy)}</strong> · ${esc(uAt)}</span>` : ''}
    `;
  }

  function setOptions(id, items, placeholder) {
    const el = $(id);
    if (!el) return;
    const prev = el.value;
    el.innerHTML =
      (placeholder != null ? `<option value="">${esc(placeholder)}</option>` : '') +
      items.map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
    if ([...el.options].some((o) => o.value === prev)) {
      el.value = prev;
    }
  }

  function toast(msg, isErr = false) {
    const box = $('toasts');
    const el = document.createElement('div');
    el.className = `toast${isErr ? ' e' : ''}`;
    el.textContent = msg;
    box.appendChild(el);
    M.toastShow(el);
    setTimeout(() => M.toastHide(el, () => el.remove()), 3500);
  }

  function askConfirm(message, title = 'Konfirmasi tindakan', okLabel = 'Ya, lanjutkan') {
    $('confirmTitle').textContent = title;
    $('confirmMessage').textContent = message;
    $('btnConfirmOk').textContent = okLabel;
    M.modalOpen($('confirmModal'));
    return new Promise((resolve) => {
      confirmResolver = resolve;
    });
  }

  function resolveConfirm(val) {
    if (confirmResolver) {
      const fn = confirmResolver;
      confirmResolver = null;
      fn(val);
    }
    M.modalClose($('confirmModal'));
  }

  function setSyncState(state, customText) {
    const btn = $('sync');
    btn.className = `ctrl-btn ${state}`;
    const time = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const labels = {
      ok: `Tersinkron ${time}`,
      busy: 'Menyimpan…',
      err: 'Gagal terhubung',
      local: 'Mode lokal',
    };
    $('syncText').textContent = customText || labels[state] || '';
  }

  function readExtras() {
    try {
      const x = JSON.parse(LS.getItem(EXTRA_KEY) || '{}');
      newsFeedUrl = x.newsFeedUrl || '';
      showArchiveInBanner = Boolean(x.showArchiveInBanner);
      if (Array.isArray(x.news)) S.news = x.news;
    } catch {
      newsFeedUrl = '';
    }
  }

  function saveExtras() {
    try {
      LS.setItem(
        EXTRA_KEY,
        JSON.stringify({
          newsFeedUrl,
          showArchiveInBanner,
          news: S.news,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }

  // ---- Local DB & Snapshots (kompatibel penuh dengan daily_worker_pro HTML) ----
  function readSnaps() {
    try {
      return JSON.parse(LS.getItem(SNAP_KEY) || '[]');
    } catch {
      return [];
    }
  }

  function exportablePayload() {
    return {
      instansi: instName(),
      members: memberNames(),
      memberGroups: Object.fromEntries(S.members.map((m) => [m.name, m.group || ''])),
      groups: groupNames(),
      types: typeNames(),
      tasks: S.tasks,
      attendance: S.attendance,
      news: S.news,
      newsFeedUrl,
    };
  }

  function saveLocalDB(skipSnap = false) {
    try {
      LS.setItem(DB_KEY, JSON.stringify(exportablePayload()));
      if (!skipSnap) autoSnapshot();
    } catch {
      toast('Penyimpanan browser penuh atau diblokir. Segera unduh backup di Pengaturan.', true);
    }
  }

  function normalizeImported(raw) {
    const src = raw && raw.data ? raw.data : raw || {};
    const membersRaw = Array.isArray(src.members) && src.members.length ? src.members : DEFAULTS.members;
    const memberGroups = src.memberGroups || {};
    const members = membersRaw.map((m) =>
      typeof m === 'string'
        ? { name: m, group: memberGroups[m] || '' }
        : { name: String(m.name || ''), group: String(m.group || '') }
    ).filter((m) => m.name);

    const groupsRaw = Array.isArray(src.groups) && src.groups.length ? src.groups : DEFAULTS.groups;
    const groups = groupsRaw.map((g) => (typeof g === 'string' ? { name: g } : { name: String(g.name || '') })).filter((g) => g.name);

    const typesRaw = Array.isArray(src.types) && src.types.length ? src.types : DEFAULTS.types;
    const types = typesRaw.map((t) => (typeof t === 'string' ? { name: t } : { name: String(t.name || '') })).filter((t) => t.name);

    const tasks = Array.isArray(src.tasks) ? src.tasks.map(normalizeTaskRow) : [];
    const attendance = Array.isArray(src.attendance) ? src.attendance.map(normalizeAttRow) : [];

    const news = Array.isArray(src.news) ? src.news : [];
    const settings = [];
    if (src.instansi) settings.push({ key: 'instansi', value: String(src.instansi) });
    if (Array.isArray(src.settings)) {
      src.settings.forEach((item) => {
        if (item && item.key && !settings.some((x) => x.key === item.key)) {
          settings.push({ key: String(item.key), value: String(item.value ?? '') });
        }
      });
    }
    if (!settings.some((x) => x.key === 'instansi')) {
      settings.push({ key: 'instansi', value: DEFAULTS.instansi });
    }
    if (!settings.some((x) => x.key === 'backdate_max_days')) {
      settings.push({ key: 'backdate_max_days', value: String(DEFAULT_BACKDATE_MAX_DAYS) });
    }

    return {
      members,
      groups,
      types,
      tasks,
      attendance,
      settings,
      news,
      newsFeedUrl: String(src.newsFeedUrl || ''),
    };
  }

  function loadLocalDB() {
    readExtras();
    try {
      const raw = LS.getItem(DB_KEY);
      if (raw) {
        const parsed = normalizeImported(JSON.parse(raw));
        Object.assign(S, parsed);
        if (parsed.newsFeedUrl) newsFeedUrl = parsed.newsFeedUrl;
        if (parsed.news.length) S.news = parsed.news;
      } else {
        Object.assign(S, normalizeImported(DEFAULTS));
        saveLocalDB(true);
      }
    } catch {
      const lastSnap = readSnaps().pop();
      if (lastSnap) {
        try {
          Object.assign(S, normalizeImported(JSON.parse(lastSnap.data)));
          toast('Data utama terbaca rusak dan dipulihkan dari salinan otomatis.', true);
          return;
        } catch {
          // fall through to defaults
        }
      }
      Object.assign(S, normalizeImported(DEFAULTS));
    }
  }

  function autoSnapshot(label) {
    let snaps = readSnaps();
    if (label) {
      snaps = snaps.filter((x) => x.label !== label);
    } else {
      const last = snaps.filter((x) => x.label === 'Otomatis').pop();
      if (last && Date.now() - new Date(last.t).getTime() < 18e5) return;
    }
    snaps.push({
      t: new Date().toISOString(),
      label: label || 'Otomatis',
      data: JSON.stringify(exportablePayload()),
    });
    const autos = snaps.filter((x) => x.label === 'Otomatis');
    while (autos.length > 8) {
      const oldest = autos.shift();
      snaps = snaps.filter((x) => x !== oldest);
    }
    snaps.sort((a, b) => a.t.localeCompare(b.t));
    while (snaps.length > 1 && JSON.stringify(snaps).length > 1.5e6) {
      snaps.shift();
    }
    try {
      LS.setItem(SNAP_KEY, JSON.stringify(snaps));
    } catch {
      // ignore quota errors
    }
  }

  // ---- Remote Google Sheets API ----
  async function req(url, opt) {
    if (!API || API.startsWith('PASTE')) {
      throw new Error('API_URL belum diisi di config.js');
    }
    const res = await fetch(url, opt);
    const json = await res.json();
    if (json.error) throw new Error(json.error);
    return json;
  }
  const apiGet = (action) => req(`${API}?action=${action}&code=${encodeURIComponent(LS.dw_code || '')}`);
  const apiPost = (payload) =>
    req(API, { method: 'POST', body: JSON.stringify({ ...payload, code: LS.dw_code || '' }) });

  async function loadData(quiet = false) {
    if (mode === 'local') {
      loadLocalDB();
      brand();
      setSyncState('local');
      render();
      return true;
    }
    try {
      setSyncState('busy', 'Menyinkronkan…');
      const j = await apiGet('all');
      const oldV = S.v;
      S.tasks = Array.isArray(j.tasks) ? j.tasks.map(normalizeTaskRow) : [];
      S.attendance = Array.isArray(j.attendance) ? j.attendance.map(normalizeAttRow) : [];
      S.members = Array.isArray(j.members) && j.members.length ? j.members : DEFAULTS.members.map((n) => ({ name: n, group: '' }));
      S.groups = Array.isArray(j.groups) ? j.groups : [];
      S.types = Array.isArray(j.types) ? j.types : [];
      S.settings = Array.isArray(j.settings) ? j.settings : [];
      S.v = j.v || '';

      readExtras();
      if (Array.isArray(j.news) && j.news.length) {
        S.news = j.news;
      }
      const remoteFeed = getSetting('newsFeedUrl');
      if (remoteFeed) newsFeedUrl = remoteFeed;
      const remoteEco = getSetting('ecoNews');
      if (remoteEco && !S.news.length) {
        try {
          const parsed = JSON.parse(remoteEco);
          if (Array.isArray(parsed)) S.news = parsed;
        } catch {
          // ignore
        }
      }

      saveLocalDB(true);
      brand();
      setSyncState('ok');
      if (quiet && oldV && oldV !== S.v) {
        toast('Data diperbarui oleh pengguna lain.');
      }
      render();
      return true;
    } catch (err) {
      setSyncState('err');
      $('lerr').textContent = err.message || 'Gagal terhubung ke server.';
      return false;
    }
  }

  async function putRow(sheet, row) {
    const key = Object.keys(row)[0];
    const arr = S[sheet];
    const idx = arr.findIndex((x) => x[key] === row[key]);
    if (idx < 0) arr.push(row);
    else arr[idx] = row;

    saveLocalDB();
    render();

    if (mode === 'local') {
      setSyncState('local');
      return;
    }
    setSyncState('busy');
    try {
      const res = await apiPost({ action: 'save', sheet, row });
      S.v = res.v || S.v;
      setSyncState('ok');
    } catch (err) {
      toast(err.message || 'Gagal menyimpan ke server.', true);
      loadData();
    }
  }

  function findTaskConflict(candidate, pool, excludeSet) {
    const picKey = String(candidate.pic || '').trim().toLowerCase();
    return pool.find((t) => {
      if (excludeSet && excludeSet.has(t.id)) return false;
      return (
        getActDate(t) === candidate.activity_date &&
        String(t.pic || '').trim().toLowerCase() === picKey &&
        timesOverlap(t.time, candidate.time)
      );
    });
  }

  function findAttConflict(candidate, pool, excludeSet) {
    const memKey = String(candidate.member || '').trim().toLowerCase();
    return pool.find((a) => {
      if (excludeSet && excludeSet.has(a.id)) return false;
      return (
        getActDate(a) === candidate.activity_date &&
        String(a.member || '').trim().toLowerCase() === memKey
      );
    });
  }

  async function putBatchRows(sheet, rows, opts = {}) {
    const replaceOldId = opts.replaceOldId ? String(opts.replaceOldId) : '';
    const skipDuplicates = Boolean(opts.skipDuplicates);
    if (!rows.length) return { ok: true, saved: 0, skipped: 0 };

    // Build atomic working pool before touching S[sheet]
    const excludeSet = new Set();
    if (replaceOldId) excludeSet.add(replaceOldId);
    if (!skipDuplicates) {
      rows.forEach((r) => {
        if (r && r.id) excludeSet.add(String(r.id));
      });
    }

    const basePool = S[sheet].filter((r) => !excludeSet.has(r.id));
    const workingPool = basePool.slice();
    const prepared = [];
    let skipped = 0;

    for (const row of rows) {
      const hit =
        sheet === 'tasks'
          ? findTaskConflict(row, workingPool, null)
          : findAttConflict(row, workingPool, null);
      if (hit) {
        if (skipDuplicates) {
          skipped++;
          continue;
        }
        const msg =
          sheet === 'tasks'
            ? `Jadwal bertumpuk pada ${fm(row.activity_date)}: ${row.pic} sudah memiliki tugas "${hit.desc}" (${hit.time}).`
            : `Absensi ganda pada ${fm(row.activity_date)}: ${row.member} sudah tercatat (${hit.status}).`;
        return { ok: false, error: msg };
      }
      workingPool.push(row);
      prepared.push(row);
    }

    if (!prepared.length) {
      return { ok: true, saved: 0, skipped };
    }

    // Commit atomically in memory & localStorage
    autoSnapshot('Sebelum simpan rentang');
    S[sheet] = basePool.concat(prepared);
    saveLocalDB();
    render();

    if (mode === 'local') {
      setSyncState('local');
      return { ok: true, saved: prepared.length, skipped };
    }

    setSyncState('busy');
    try {
      const res = await apiPost({
        action: 'saveBatch',
        sheet,
        rows: prepared,
        replaceOldId,
        skipDuplicates,
      });
      S.v = res.v || S.v;
      setSyncState('ok');
      return {
        ok: true,
        saved: res.saved != null ? res.saved : prepared.length,
        skipped: res.skipped != null ? res.skipped : skipped,
      };
    } catch (err) {
      const errMsg = String(err.message || err);
      // Graceful compatibility fallback if remote Apps Script hasn't been redeployed yet
      if (/Aksi tidak dikenal/i.test(errMsg)) {
        try {
          if (replaceOldId && !prepared.some((r) => r.id === replaceOldId)) {
            await apiPost({ action: 'del', sheet, key: replaceOldId });
          }
          let lastV = S.v;
          for (const row of prepared) {
            const res = await apiPost({ action: 'save', sheet, row });
            lastV = res.v || lastV;
          }
          S.v = lastV;
          setSyncState('ok');
          return { ok: true, saved: prepared.length, skipped, legacySync: true };
        } catch (fallbackErr) {
          toast(fallbackErr.message || 'Gagal menyimpan ke server.', true);
          await loadData();
          return { ok: false, error: fallbackErr.message || 'Gagal menyimpan ke server.' };
        }
      }
      toast(errMsg || 'Transaksi ditolak oleh server.', true);
      await loadData();
      return { ok: false, error: errMsg };
    }
  }

  async function delRow(sheet, key, val) {
    autoSnapshot('Sebelum hapus data');
    S[sheet] = S[sheet].filter((x) => x[key] !== val);
    saveLocalDB();
    render();

    if (mode === 'local') {
      setSyncState('local');
      return;
    }
    setSyncState('busy');
    try {
      const res = await apiPost({ action: 'del', sheet, key: val });
      S.v = res.v || S.v;
      setSyncState('ok');
    } catch (err) {
      toast(err.message || 'Gagal menghapus di server.', true);
      loadData();
    }
  }

  setInterval(async () => {
    if (mode !== 'remote' || document.hidden || !LS.dw_user) return;
    try {
      const j = await apiGet('ping');
      if (j.v !== S.v) loadData(true);
    } catch {
      setSyncState('err');
    }
  }, 8000);

  document.addEventListener('visibilitychange', () => {
    if (mode === 'remote' && !document.hidden && LS.dw_user) loadData(true);
  });

  // ---- Branding & Theme ----
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    LS.dw_theme = t;
    $('themeIcon').innerHTML =
      t === 'dark'
        ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>'
        : '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>';
    if (LS.dw_user) render();
    window.DWWeather?.onThemeChange();
  }

  function brand() {
    let n = getSetting('instansi');
    let l = getSetting('logo');
    if (S.settings.length) {
      try {
        LS.dw_brand = JSON.stringify({ n, l });
      } catch {
        // ignore
      }
    } else {
      try {
        ({ n, l } = JSON.parse(LS.dw_brand || '{}'));
      } catch {
        // ignore
      }
    }
    n = n || DEFAULTS.instansi;
    document.title = `${n} | Daily Worker`;
    $('bname').textContent = n;
    $('eyebrow').textContent = n;
    $('ltitle').textContent = n;
    $('reportInst').textContent = n;

    const fav = document.querySelector('link[rel="icon"]');
    if (fav && l) fav.href = l;

    document.querySelectorAll('.logo').forEach((el) => {
      if (l) {
        el.innerHTML = `<img alt="Logo" src="${esc(l)}">`;
      } else {
        el.innerHTML = LEAF_SVG;
      }
    });
  }

  // ---- Navigation ----
  function go(targetPage) {
    if (!PAGE_TITLES[targetPage]) return;
    page = targetPage;
    document.querySelectorAll('.page').forEach((sec) => sec.classList.toggle('on', sec.id === `p-${page}`));
    document.querySelectorAll('#navMain button').forEach((btn) => {
      const active = btn.dataset.p === page;
      btn.classList.toggle('on', active);
      if (active) M.moveNavSlider(btn);
    });
    $('title').textContent = PAGE_TITLES[page];
    render();
    if (lastRenderedPage !== page) {
      lastRenderedPage = page;
      M.pageEnter($(`p-${page}`));
    }
  }

  // ---- Login ----
  function showNameStep() {
    $('step1').classList.add('hidden');
    $('step2').classList.remove('hidden');
    const names = memberNames().length ? memberNames() : DEFAULTS.members;
    $('lname').innerHTML = names.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
    if (LS.dw_user && names.includes(LS.dw_user)) $('lname').value = LS.dw_user;
  }

  function showCodeStep() {
    $('step2').classList.add('hidden');
    $('step1').classList.remove('hidden');
    $('lerr').textContent = '';
  }

  function enterApp() {
    M.modalClose($('login'));
    const u = me();
    const initials = u
      .split(/\s+/)
      .filter(Boolean)
      .map((x) => x[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'DW';
    $('uname').textContent = u;
    $('udot').textContent = initials;
    $('modeLabel').textContent = mode === 'local' ? 'Petugas · Mode lokal' : 'Petugas aktif';
    loadNewsFeed();
    window.DWWeather?.init();
    render();
    M.shellEnter();
    M.moveNavSlider(document.querySelector('#navMain button.on'), true);
    M.pageEnter($(`p-${page}`));
    lastRenderedPage = page;
  }

  // ---- Pagination Helper ----
  function renderPager(key, rowHtmls, tbodyId, footId, cols, emptyHtml) {
    const total = rowHtmls.length;
    const size = printing ? Math.max(1, total) : PSIZE[key];
    const pages = Math.max(1, Math.ceil(total / size));
    const p = (PG[key] = Math.min(Math.max(1, PG[key] || 1), pages));

    $(tbodyId).innerHTML = total
      ? rowHtmls.slice((p - 1) * size, p * size).join('')
      : `<tr><td colspan="${cols}" class="empty">${emptyHtml}</td></tr>`;

    const start = Math.max(1, Math.min(p - 2, pages - 4));
    const end = Math.min(pages, start + 4);
    let nums = '';
    for (let i = start; i <= end; i++) {
      nums += `<button type="button" class="${i === p ? 'on' : ''}" data-pg-key="${key}" data-pg="${i}" ${i === p ? 'aria-current="page"' : ''}>${i}</button>`;
    }

    const dis = (cond) => (cond ? 'disabled' : '');
    $(footId).innerHTML = `
      <div>Jumlah data: <strong class="mono">${total.toLocaleString('id-ID')}</strong> baris</div>
      <div class="pg-right">
        <label class="pg-size">Tampilkan
          <select data-pg-size="${key}" aria-label="Jumlah baris per halaman">
            ${[10, 25, 50, 100].map((n) => `<option value="${n}" ${n === PSIZE[key] ? 'selected' : ''}>${n}</option>`).join('')}
          </select>
        </label>
        <div class="pg-nav">
          <button type="button" data-pg-key="${key}" data-pg="1" ${dis(p === 1)} aria-label="Halaman pertama">&lt;&lt;</button>
          <button type="button" data-pg-key="${key}" data-pg="${p - 1}" ${dis(p === 1)} aria-label="Sebelumnya">&lt;</button>
          ${nums}
          <button type="button" data-pg-key="${key}" data-pg="${p + 1}" ${dis(p === pages)} aria-label="Berikutnya">&gt;</button>
          <button type="button" data-pg-key="${key}" data-pg="${pages}" ${dis(p === pages)} aria-label="Halaman terakhir">&gt;&gt;</button>
        </div>
      </div>`;
  }

  // ---- Eco Hero Banner ----
  function getEcoSlides() {
    const now = new Date(`${today()}T12:00:00`);
    let cachedFeed = [];
    try {
      cachedFeed = JSON.parse(LS.getItem(NEWS_CACHE_KEY) || '[]');
    } catch {
      cachedFeed = [];
    }

    const ageDays = (d) => (now - new Date(`${d}T12:00:00`)) / 864e5;
    const isFresh = (n) => {
      if (!n || !/^\d{4}-\d{2}-\d{2}$/.test(n.date || '')) return false;
      const win = NEWS_WIN[NEWS_WIN[n.cat] ? n.cat : 'n'];
      const age = ageDays(n.date);
      return age <= win && age >= -1;
    };

    const manualSlides = (S.news || []).map((n) => {
      if (n.text) {
        const cat = NEWS_WIN[n.cat] ? n.cat : 'n';
        const actDate = /^\d{4}-\d{2}-\d{2}$/.test(n.activity_date || n.date || '')
          ? (n.activity_date || n.date)
          : '';
        return {
          cat,
          activity_date: actDate,
          fresh: isFresh({ ...n, date: actDate }),
          text: n.text,
          src: n.src || 'Tim',
          url: n.url || '',
        };
      }
      const actDate = /^\d{4}-\d{2}-\d{2}$/.test(n.activity_date || n.date || '')
        ? (n.activity_date || n.date)
        : '';
      return {
        cat: 'team',
        activity_date: actDate,
        fresh: true,
        text: n.title || '',
        src: n.by ? `Info tim · ${n.by}` : 'Info tim',
        url: n.url || '',
      };
    }).filter((n) => n.text && (n.fresh || showArchiveInBanner));

    const builtinNews = ECO_NEWS.map((n) => ({
      date: n[0],
      text: n[1],
      src: n[2],
      cat: n[3],
    }))
      .filter((n) => isFresh(n) || showArchiveInBanner)
      .map((n) => ({
        cat: n.cat,
        activity_date: n.date,
        text: n.text,
        src: n.src,
        url: '',
      }));

    const feedNews = (Array.isArray(cachedFeed) ? cachedFeed : [])
      .filter(isFresh)
      .map((n) => {
        const actDate = /^\d{4}-\d{2}-\d{2}$/.test(n.activity_date || n.date || '')
          ? (n.activity_date || n.date)
          : '';
        return {
          cat: NEWS_WIN[n.cat] ? n.cat : 'n',
          activity_date: actDate,
          text: n.text,
          src: n.src || '-',
          url: n.url || '',
        };
      });

    const autoNews = (S.auto || []).map((n) => {
      const m = String(n.t || '').match(/^(.*) - ([^-]+)$/);
      let actDate = '';
      if (n.activity_date && /^\d{4}-\d{2}-\d{2}$/.test(n.activity_date)) {
        actDate = n.activity_date;
      } else if (n.d) {
        const parsed = new Date(n.d);
        if (!Number.isNaN(parsed.getTime())) actDate = ymd(parsed);
      }
      return {
        cat: 'n',
        activity_date: actDate,
        text: m ? m[1] : String(n.t || ''),
        src: n.s || (m ? m[2] : 'Berita'),
        url: n.u || '',
      };
    }).filter((n) => n.text);

    const ever = ECO_EVER.map((e) => ({ cat: e[0], activity_date: '', text: e[1], src: e[2], url: '' }));
    const mergedNews = [...manualSlides, ...autoNews, ...feedNews, ...builtinNews].slice(0, 10);

    const out = [];
    ever.forEach((item, idx) => {
      if (mergedNews[idx]) out.push(mergedNews[idx]);
      out.push(item);
    });
    mergedNews.slice(ever.length).forEach((item) => out.push(item));
    return out;
  }

  function syncEcoPauseState() {
    ecoPaused = ecoManualPaused || ecoHoverPaused || ecoFocusPaused;
    if (window.DWNewsBanner) {
      window.DWNewsBanner.setPausedState($('ecoBanner'), ecoPaused);
    }
    const pausedLbl = $('ecoPausedLabel');
    if (pausedLbl) pausedLbl.classList.toggle('hidden', !ecoPaused);
    const playBtn = $('ecoTogglePlay');
    const playIcon = $('ecoPlayIcon');
    if (playBtn) {
      playBtn.setAttribute('aria-pressed', String(ecoManualPaused));
      playBtn.setAttribute(
        'aria-label',
        ecoManualPaused ? 'Lanjutkan berita berjalan' : 'Jeda berita berjalan'
      );
    }
    if (playIcon) {
      playIcon.innerHTML = ecoManualPaused
        ? '<path d="M8 5l11 7-11 7V5z"/>'
        : '<path d="M9 5v14M15 5v14"/>';
    }
    if (ecoTween) {
      if (ecoPaused) ecoTween.pause();
      else ecoTween.resume();
    }
  }

  function showEcoSlide(nextIdx, direction = 1) {
    ecoSlidesCache = getEcoSlides();
    if (!ecoSlidesCache.length) return;
    const isInitial = !showEcoSlide._didMount;
    showEcoSlide._didMount = true;

    ecoIndex = ((nextIdx % ecoSlidesCache.length) + ecoSlidesCache.length) % ecoSlidesCache.length;
    const item = ecoSlidesCache[ecoIndex];
    const NB = window.DWNewsBanner;
    const theme = NB ? NB.resolveTheme(item) : null;

    if (NB && theme) {
      NB.applyBackground($('ecoBanner'), theme, isInitial);
      NB.preloadUpcoming(ecoSlidesCache, ecoIndex, 2);
    }

    const catLabel = CAT_LABELS[item.cat] || (theme ? theme.label : 'Info');
    $('ecoKicker').textContent = catLabel;

    const dateEl = $('ecoDate');
    if (dateEl) {
      const actLabel = NB ? NB.formatActivityDate(item) : '';
      dateEl.textContent = actLabel || (item.cat === 'q' ? 'Inspirasi' : item.cat === 'h' ? 'Kalender' : 'Edukasi tim');
    }

    const counterEl = $('ecoCounter');
    if (counterEl) {
      const curStr = String(ecoIndex + 1).padStart(2, '0');
      const totStr = String(ecoSlidesCache.length).padStart(2, '0');
      counterEl.textContent = `${curStr} / ${totStr}`;
    }

    const cleanSrc = NB ? NB.stripDateFromSrc(item.src) : String(item.src || '');
    const srcText = cleanSrc
      ? (cleanSrc.startsWith('Sumber:') || cleanSrc.startsWith('Info tim') || cleanSrc === 'Kata bijak'
          ? cleanSrc
          : (item.activity_date ? `Sumber: ${cleanSrc}` : cleanSrc))
      : '';

    const html = `
      <h2>${item.url ? `<a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${esc(item.text)}</a>` : esc(item.text)}</h2>
      ${srcText ? `<p class="eco-source">${esc(srcText)}${item.url ? ' <span aria-hidden="true">↗</span>' : ''}</p>` : ''}`;
    M.slideSwap($('ecoStage'), html, direction);

    const peekEl = $('ecoNextPeek');
    if (peekEl) {
      if (ecoSlidesCache.length > 1) {
        const nextItem = ecoSlidesCache[(ecoIndex + 1) % ecoSlidesCache.length];
        const nextCat = CAT_LABELS[nextItem.cat] || 'Info';
        peekEl.innerHTML = `<span class="eco-peek-label">Berikutnya:</span> <span class="eco-peek-text">${esc(nextCat)} — ${esc(nextItem.text)}</span>`;
      } else {
        peekEl.innerHTML = '';
      }
    }

    $('ecoDots').innerHTML = ecoSlidesCache
      .slice(0, 14)
      .map(
        (_, i) =>
          `<button type="button" class="${i === ecoIndex % 14 ? 'on' : ''}" data-slide="${i}" aria-label="Slide ${i + 1}"></button>`
      )
      .join('');

    if (ecoTween) ecoTween.kill();
    ecoTween = M.ecoProgress($('ecoProgBar'), 9, () => {
      if (!document.hidden && !ecoPaused && page === 'dashboard') {
        showEcoSlide(ecoIndex + 1, 1);
      }
    });
    syncEcoPauseState();
  }

  async function loadNewsFeed() {
    if (mode === 'remote') {
      try {
        const res = await apiGet('news');
        if (Array.isArray(res.news)) {
          S.auto = res.news;
          LS.dw_news = JSON.stringify(S.auto);
        }
      } catch {
        try {
          S.auto = JSON.parse(LS.dw_news || '[]');
        } catch {
          S.auto = [];
        }
      }
    }
    const url = (newsFeedUrl || '').trim();
    if (url && /^https?:\/\//i.test(url)) {
      try {
        const r = await fetch(url, { cache: 'no-store' });
        const j = await r.json();
        if (Array.isArray(j)) {
          LS.setItem(NEWS_CACHE_KEY, JSON.stringify(j.slice(0, 30)));
        }
      } catch {
        // ignore network/CORS failures quietly
      }
    }
    if (page === 'dashboard') showEcoSlide(ecoIndex, 1);
  }

  // ---- Charts & Analytics Helpers ----
  function getDashRange() {
    const t = today();
    const fromEl = $('dfrom');
    const toEl = $('dto');
    const to = (toEl && toEl.value) || t;
    let from = fromEl && fromEl.value;
    if (!from) {
      const start = new Date(`${to}T12:00:00`);
      start.setDate(start.getDate() - 6);
      from = ymd(start);
    }
    return from <= to ? { from, to } : { from: to, to: from };
  }

  function applyDashPreset(preset) {
    dashPreset = String(preset);
    const t = today();
    let from = t;
    const to = t;
    if (dashPreset === 'month') {
      from = `${t.slice(0, 8)}01`;
    } else {
      const days = Math.max(1, Number(dashPreset) || 7);
      const s = new Date(`${t}T12:00:00`);
      s.setDate(s.getDate() - (days - 1));
      from = ymd(s);
    }
    if ($('dfrom')) $('dfrom').value = from;
    if ($('dto')) $('dto').value = to;
    if ($('rfrom')) $('rfrom').value = from;
    if ($('rto')) $('rto').value = to;
    document.querySelectorAll('.ab-btn[data-range-preset]').forEach((b) => {
      b.classList.toggle('on', b.dataset.rangePreset === dashPreset);
    });
  }

  function prevPeriodRange(from, to) {
    const span = Math.max(1, diffDays(from, to) + 1);
    const prevEnd = new Date(`${from}T12:00:00`);
    prevEnd.setDate(prevEnd.getDate() - 1);
    const prevStart = new Date(prevEnd);
    prevStart.setDate(prevStart.getDate() - (span - 1));
    return { from: ymd(prevStart), to: ymd(prevEnd), span };
  }

  function deltaBadgeHtml(curr, prev, unit = '', isPP = false) {
    const diff = Number(curr) - Number(prev);
    if (!Number.isFinite(diff) || Math.abs(diff) < 0.05) {
      return '<span class="kpi-delta flat">0' + (unit ? ` ${esc(unit)}` : '') + ' vs periode sblm</span>';
    }
    const sign = diff > 0 ? '+' : '';
    const cls = diff > 0 ? 'up' : 'down';
    const valStr = isPP
      ? `${sign}${diff.toLocaleString('id-ID', { maximumFractionDigits: 1 })} pp`
      : `${sign}${Math.round(diff).toLocaleString('id-ID')}${unit ? ` ${esc(unit)}` : ''}`;
    return `<span class="kpi-delta ${cls}">${valStr} vs periode sblm</span>`;
  }

  function drawTaskChart() {
    if (!C) return;
    const { from, to } = getDashRange();
    C.renderTrendChart({
      canvasId: 'cTask',
      emptyId: 'emptyTrend',
      legendId: 'lgTrend',
      from,
      to,
      mode: dashTrendMode,
      tasks: S.tasks,
      attendance: S.attendance,
      hiddenSet: hiddenTrendSeries,
      onLegendChange: () => drawTaskChart(),
    });
    C.renderCompareChart({
      canvasId: 'cCompare',
      emptyId: 'emptyCompare',
      mode: dashCompareMode,
      tasks: S.tasks.filter((t) => {
        const ad = getActDate(t);
        return ad >= from && ad <= to;
      }),
    });
  }

  function drawAttendanceChart() {
    if (!C) return;
    const month = $('amonth').value || today().slice(0, 7);
    C.renderAttendanceChart({
      canvasId: 'cAtt',
      emptyId: 'emptyAtt',
      legendId: 'attChartLegend',
      month,
      attendance: S.attendance,
      type: attChartType,
      hiddenSet: hiddenAttSeries,
      onLegendChange: () => drawAttendanceChart(),
    });
  }

  // ---- Page Renderers ----
  function render() {
    if (!LS.dw_user) return;
    brand();
    $('today').textContent = new Date().toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    setOptions('tpic', memberNames(), 'Pilih PIC');
    setOptions('tgroup', groupNames(), 'Pilih kelompok');
    setOptions('ttype', typeNames(), 'Pilih jenis tugas');
    setOptions('fpic', memberNames(), 'Semua PIC');
    setOptions('sgroup', groupNames(), 'Semua kelompok');
    setOptions('amem', memberNames(), 'Pilih anggota');
    setOptions('rmem', memberNames(), 'Semua anggota');
    setOptions('mgrp', groupNames(), 'Tanpa kelompok');

    const map = {
      dashboard: renderDashboard,
      input: renderTasks,
      schedule: renderSchedule,
      attendance: renderAttendance,
      reports: renderReports,
      weather: () => window.DWWeather?.onShow(),
      settings: renderSettings,
    };
    map[page]();
  }

  function renderDashboard() {
    const d = today();
    const { from, to } = getDashRange();
    const prev = prevPeriodRange(from, to);

    const periodTasks = S.tasks.filter((t) => {
      const ad = getActDate(t);
      return ad >= from && ad <= to;
    });
    const prevTasks = S.tasks.filter((t) => {
      const ad = getActDate(t);
      return ad >= prev.from && ad <= prev.to;
    });
    const periodAtt = S.attendance.filter((a) => {
      const ad = getActDate(a);
      return ad >= from && ad <= to;
    });
    const prevAtt = S.attendance.filter((a) => {
      const ad = getActDate(a);
      return ad >= prev.from && ad <= prev.to;
    });

    const ts = S.tasks.filter((t) => getActDate(t) === d);
    const at = S.attendance.filter((a) => getActDate(a) === d);
    const presentToday = at.filter((a) => a.status === 'Hadir').length;

    const activeWorkersCurr = new Set([
      ...periodTasks.map((t) => t.pic),
      ...periodAtt.filter((a) => a.status === 'Hadir').map((a) => a.member),
    ]).size;
    const activeWorkersPrev = new Set([
      ...prevTasks.map((t) => t.pic),
      ...prevAtt.filter((a) => a.status === 'Hadir').map((a) => a.member),
    ]).size;

    const attRateCurr = periodAtt.length
      ? (periodAtt.filter((a) => a.status === 'Hadir').length / periodAtt.length) * 100
      : 0;
    const attRatePrev = prevAtt.length
      ? (prevAtt.filter((a) => a.status === 'Hadir').length / prevAtt.length) * 100
      : 0;

    const hoursCurr = periodTasks.reduce((acc, t) => acc + (C ? C.shiftHours(t.time) : 4), 0);
    const hoursPrev = prevTasks.reduce((acc, t) => acc + (C ? C.shiftHours(t.time) : 4), 0);
    const activeTaskDays = new Set(periodTasks.map((t) => getActDate(t))).size;

    const doneCurr = periodTasks.filter((t) => t.status === 'Selesai').length;
    const doneRateCurr = periodTasks.length ? (doneCurr / periodTasks.length) * 100 : 0;
    const donePrev = prevTasks.filter((t) => t.status === 'Selesai').length;
    const doneRatePrev = prevTasks.length ? (donePrev / prevTasks.length) * 100 : 0;
    const pct = Math.round(doneRateCurr);

    // Backup reminder check
    let lastBk = null;
    try {
      lastBk = LS.getItem(BK_KEY);
    } catch {
      lastBk = null;
    }
    const stale = !lastBk || (Date.now() - new Date(lastBk).getTime()) / 864e5 > 7;
    $('backupReminder').classList.toggle('hidden', !stale || !(S.tasks.length || S.attendance.length));

    $('heroGreet').textContent = `Halo, ${me().split(/\s+/)[0] || 'Petugas'}`;
    if (ecoDirty || !ecoSlidesCache.length) {
      ecoDirty = false;
      showEcoSlide(ecoIndex, 1);
    }

    const rangeMeta = $('dashRangeMeta');
    if (rangeMeta) rangeMeta.textContent = `${fm(from)} – ${fm(to)} (${prev.span} hr · activity_date)`;
    const compSub = $('compChartSub');
    if (compSub) compSub.textContent = `${fm(from)} – ${fm(to)} · berdasarkan activity_date`;
    const trendTitle = $('trendChartTitle');
    const trendSub = $('trendChartSub');
    if (trendTitle) {
      trendTitle.textContent =
        dashTrendMode === 'attendance' ? 'Tren harian worker & kehadiran' : 'Tren harian status pekerjaan';
    }
    if (trendSub) {
      trendSub.textContent = `${fm(from)} – ${fm(to)} · mengacu pada tanggal aktivitas (activity_date)`;
    }

    const kpis = [
      {
        id: 'kMem',
        label: 'Total worker aktif',
        display: `${activeWorkersCurr.toLocaleString('id-ID')}`,
        icon: KPI_ICONS.users,
        note: `dari ${S.members.length} anggota terdaftar`,
        delta: deltaBadgeHtml(activeWorkersCurr, activeWorkersPrev, 'org'),
      },
      {
        id: 'kAttRate',
        label: 'Tingkat kehadiran',
        display: `${attRateCurr.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`,
        icon: KPI_ICONS.done,
        note: `${periodAtt.filter((a) => a.status === 'Hadir').length} hadir dari ${periodAtt.length} catatan`,
        delta: deltaBadgeHtml(attRateCurr, attRatePrev, '', true),
      },
      {
        id: 'kHours',
        label: 'Total jam / hari kerja',
        display: `${hoursCurr.toLocaleString('id-ID')} jam`,
        icon: KPI_ICONS.clock,
        note: `${periodTasks.length} tugas · ${activeTaskDays} hari aktivitas`,
        delta: deltaBadgeHtml(hoursCurr, hoursPrev, 'jam'),
      },
      {
        id: 'kDoneRate',
        label: 'Penyelesaian tugas',
        display: `${pct}%`,
        icon: KPI_ICONS.tasks,
        note: `${doneCurr} selesai dari ${periodTasks.length} tugas`,
        delta: deltaBadgeHtml(doneRateCurr, doneRatePrev, '', true),
      },
    ];

    $('stats').innerHTML = kpis
      .map(
        (k) => `
        <div class="kpi-card">
          <div class="kpi-head">
            <span class="kpi-label">${esc(k.label)}</span>
            <span class="kpi-ico" aria-hidden="true"><svg viewBox="0 0 24 24">${k.icon}</svg></span>
          </div>
          <strong class="kpi-value mono" id="${k.id}">${esc(k.display)}</strong>
          <div class="kpi-foot">
            <span class="kpi-note">${esc(k.note)}</span>
            ${k.delta}
          </div>
        </div>`
      )
      .join('');

    $('progressText').textContent = `${pct}%`;
    M.progressFill($('progressBar'), pct / 100);

    if (C) C.renderComposition('daComp', periodAtt);
    $('dashAttTotal').textContent = `${periodAtt.length.toLocaleString('id-ID')} catatan absensi pada periode`;

    const todayLbl = $('dashTodayLabel');
    if (todayLbl) todayLbl.textContent = fm(d);

    $('todayTaskMeta').textContent = `${ts.length} tugas terjadwal · ${fm(d)}`;
    $('dt').innerHTML = ts.length
      ? ts
          .map(
            (t) => `
            <div class="list-row">
              <div class="row-main">
                <b>${esc(t.desc)}</b>
                <small>${esc(t.pic)} · ${esc(t.time)}${t.group ? ' · ' + esc(t.group) : ''}</small>
              </div>
              ${statusBadge(t.status)}
            </div>`
          )
          .join('')
      : `<div class="empty">Belum ada pekerjaan hari ini.<br><button type="button" class="btn ghost sm" data-jump="input">Tambah pekerjaan pertama</button></div>`;

    const statuses = [
      { key: 'Hadir', cls: 'ok' },
      { key: 'Izin', cls: 'inf' },
      { key: 'Sakit', cls: 'wip' },
      { key: 'Tidak hadir', cls: 'bad' },
    ];
    const totalAtt = Math.max(1, at.length);
    $('da').innerHTML = at.length
      ? statuses
          .map((s) => {
            const cnt = at.filter((a) => a.status === s.key).length;
            const ratio = cnt / totalAtt;
            const spct = ((cnt / totalAtt) * 100).toFixed(0);
            return `
              <div class="summary-row">
                <div class="summary-row-top">
                  ${statusBadge(s.key)}
                  <strong class="mono">${cnt} <span class="muted small-text">(${spct}%)</span></strong>
                </div>
                <div class="summary-track"><div class="summary-bar ${s.cls}" style="transform:scaleX(${ratio})"></div></div>
              </div>`;
          })
          .join('')
      : '<div class="empty">Belum ada absensi hari ini.</div>';

    const feed = [
      ...S.tasks.map((t) => ({
        sysAt: t.updated_at || t.created_at || t.at,
        by: t.updated_by || t.created_by || t.by,
        actDate: getActDate(t),
        tx: `${t.pic}: ${t.desc}`,
      })),
      ...S.attendance.map((a) => ({
        sysAt: a.updated_at || a.created_at || a.at,
        by: a.updated_by || a.created_by || a.by,
        actDate: getActDate(a),
        tx: `Kehadiran ${a.member}: ${a.status}`,
      })),
    ]
      .filter((x) => x.sysAt)
      .sort((a, b) => b.sysAt.localeCompare(a.sysAt))
      .slice(0, 6);

    $('feed').innerHTML = feed.length
      ? feed
          .map(
            (x) => `
            <div class="list-row">
              <div class="row-main">
                <b>${esc(x.tx)}</b>
                <small>Tgl Activity: ${esc(fm(x.actDate))} · Dicatat sistem oleh ${esc(x.by || 'Petugas')} (${esc(fmtSysCompact(x.sysAt))})</small>
              </div>
            </div>`
          )
          .join('')
      : '<div class="empty">Belum ada aktivitas terbaru tim.</div>';

    renderFeatureCards(ts, at, presentToday, pct);
    drawTaskChart();
    M.observeReveals($('p-dashboard'));
  }

  function renderFeatureCards(todayTasks, todayAtt, presentCount, pct) {
    const host = $('featureCards');
    if (!host) return;
    const totalTasks = S.tasks.length;
    const cards = [
      {
        p: 'input',
        title: 'Input Pekerjaan',
        desc: 'Catat uraian tugas, PIC, waktu shift, dan status penyelesaian harian.',
        meta: `${todayTasks.length} tugas hari ini · ${totalTasks} total`,
        ico: '<path d="M12 5v14M5 12h14"/>',
      },
      {
        p: 'schedule',
        title: 'Jadwal Kerja',
        desc: 'Pantau pembagian tugas harian serta tampilan kalender mingguan tim.',
        meta: `${pct}% selesai hari ini`,
        ico: '<path d="M3 6h18v15H3zM3 10h18M8 3v4M16 3v4"/>',
      },
      {
        p: 'attendance',
        title: 'Kehadiran Tim',
        desc: 'Kelola absensi harian, trend persentase bulanan, dan rekap anggota.',
        meta: `${presentCount} hadir dari ${todayAtt.length} catatan`,
        ico: '<path d="M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z"/>',
      },
      {
        p: 'weather',
        title: 'Prakiraan Cuaca',
        desc: 'Pantau kondisi cuaca aktual dan sesuaikan suasana layar otomatis.',
        meta: 'Data live & prakiraan 7 hari',
        ico: '<path d="M12 3v2M5.6 5.6l1.4 1.4M3 12h2M18 12h2M17 7l1.4-1.4"/><path d="M7.5 19h9.5a3.5 3.5 0 0 0 .5-6.96A4.5 4.5 0 0 0 8.8 11 3.5 3.5 0 0 0 7.5 19z"/>',
      },
    ];
    host.innerHTML = cards
      .map(
        (c) => `
        <button type="button" class="feature-card" data-jump="${c.p}">
          <span class="fc-head">
            <span class="fc-ico" aria-hidden="true"><svg viewBox="0 0 24 24">${c.ico}</svg></span>
            <span class="fc-arrow" aria-hidden="true">→</span>
          </span>
          <strong class="fc-title">${esc(c.title)}</strong>
          <span class="fc-desc">${esc(c.desc)}</span>
          <span class="fc-meta mono">${esc(c.meta)}</span>
        </button>`
      )
      .join('');
  }

  function renderOpsDrawer() {
    const statsEl = $('drawerStats');
    const navEl = $('drawerNav');
    if (!statsEl || !navEl) return;
    const d = today();
    const ts = S.tasks.filter((t) => getActDate(t) === d);
    const done = ts.filter((t) => t.status === 'Selesai').length;
    const at = S.attendance.filter((a) => getActDate(a) === d);
    const present = at.filter((a) => a.status === 'Hadir').length;

    statsEl.innerHTML = `
      <div class="drawer-stat">
        <span class="muted small-text">Tugas selesai</span>
        <strong class="mono">${done}/${ts.length}</strong>
      </div>
      <div class="drawer-stat">
        <span class="muted small-text">Hadir hari ini</span>
        <strong class="mono">${present}/${at.length}</strong>
      </div>
      <div class="drawer-stat">
        <span class="muted small-text">Total anggota</span>
        <strong class="mono">${S.members.length}</strong>
      </div>
      <div class="drawer-stat">
        <span class="muted small-text">Total arsip tugas</span>
        <strong class="mono">${S.tasks.length}</strong>
      </div>
    `;

    navEl.innerHTML = Object.entries(PAGE_TITLES)
      .map(
        ([key, label]) => `
        <button type="button" class="drawer-nav-item ${page === key ? 'on' : ''}" data-drawer-go="${key}" ${page === key ? 'aria-current="page"' : ''}>
          <span>${esc(label)}</span>
          <span class="dn-ind" aria-hidden="true">${page === key ? 'Aktif' : '→'}</span>
        </button>`
      )
      .join('');
  }

  function openOpsDrawer() {
    renderOpsDrawer();
    M.drawerOpen($('opsDrawer'));
  }

  function closeOpsDrawer() {
    M.drawerClose($('opsDrawer'));
  }

  function renderTasks() {
    const fFrom = $('fdateFrom').value;
    const fTo = $('fdateTo').value;
    const fPic = $('fpic').value;
    const fStat = $('fstat').value;
    const q = $('fsearch').value.trim().toLowerCase();

    const rows = S.tasks
      .filter((t) => {
        const ad = getActDate(t);
        return (
          (!fFrom || ad >= fFrom) &&
          (!fTo || ad <= fTo) &&
          (!fPic || t.pic === fPic) &&
          (!fStat || t.status === fStat) &&
          (!q || `${t.desc} ${t.pic} ${t.group} ${t.type} ${t.result}`.toLowerCase().includes(q))
        );
      })
      .sort(
        (a, b) =>
          getActDate(b).localeCompare(getActDate(a)) ||
          a.time.localeCompare(b.time) ||
          String(b.updated_at || b.at || '').localeCompare(String(a.updated_at || a.at || ''))
      );

    $('taskCount').textContent = `${rows.length.toLocaleString('id-ID')} pekerjaan`;

    const htmlRows = rows.map(
      (t) => `
      <tr>
        <td>${fmtActivityDateCell(t)}</td>
        <td><b>${esc(t.pic)}</b><small>${esc(t.group || '-')}</small></td>
        <td>${esc(t.desc)}<small>${esc(t.type || '-')}${t.result ? ' · ' + esc(t.result) : ''}</small></td>
        <td class="mono">${esc(t.time)}</td>
        <td>${statusBadge(t.status)}</td>
        <td>${fmtAuditStamp(t)}</td>
        <td class="col-actions">
          <div class="row-actions">
            <button type="button" class="btn ghost sm" data-action="edit-task" data-id="${esc(t.id)}">Edit</button>
            <button type="button" class="btn danger sm" data-action="del-task" data-id="${esc(t.id)}">Hapus</button>
          </div>
        </td>
      </tr>`
    );

    renderPager('tasks', htmlRows, 'ttb', 'taskPager', 7, 'Belum ada pekerjaan yang sesuai filter.');
    updateTaskRangePreview();
  }

  function updateTaskRangePreview() {
    const start = $('tdate').value;
    const end = $('tenddate').value;
    const pic = $('tpic').value;
    const time = $('ttime').value;
    const id = $('tid').value;
    const wrap = $('tRangeWrap');
    const prev = $('tRangePreview');
    const errWrap = $('tErrWrap');
    const errEl = $('tRangeErr');
    const btn = $('btnSaveTask');
    if (!wrap || !prev || !errWrap || !errEl) return;

    const errs = [];
    const range = expandDateRange(start, end);
    if (range.error) {
      errs.push(range.error);
      $('tday').value = start && isYmd(start) ? dn(start) : '';
    } else {
      $('tday').value =
        range.span > 1 ? `${range.span} hari (${dn(range.start)} – ${dn(range.end)})` : dn(range.start);
      const bdErr = validateBackdate(range.start);
      const existing = id ? S.tasks.find((x) => x.id === id) : null;
      if (bdErr && (!existing || getActDate(existing) !== range.start)) {
        errs.push(bdErr);
      }
      if (pic && time) {
        const excludeSet = id ? new Set([id]) : null;
        const conflicts = [];
        for (const d of range.dates) {
          const hit = findTaskConflict({ activity_date: d, pic, time }, S.tasks, excludeSet);
          if (hit) conflicts.push(`${fm(d)} (${hit.time})`);
        }
        if (conflicts.length) {
          const sample = conflicts.slice(0, 3).join(', ') + (conflicts.length > 3 ? ` +${conflicts.length - 3} lainnya` : '');
          errs.push(`Jadwal bertumpuk untuk ${pic}: ${sample}.`);
        }
      }
      if (range.span > 1) {
        const age = diffDays(range.start, today());
        const backInfo = age > 0 ? ` · mencakup backdate ${age} hari lalu` : '';
        prev.innerHTML = `<strong>Pratinjau simpan rentang:</strong> ${range.span} hari akan disimpan atomik sebagai baris per hari (${esc(fm(range.start))} – ${esc(fm(range.end))})${esc(backInfo)}.`;
        wrap.classList.remove('hidden');
      } else if (start && diffDays(start, today()) > 0) {
        const age = diffDays(start, today());
        prev.innerHTML = `<strong>Mode backdate:</strong> Tanggal Activity ${esc(fm(start))} (${age} hari yang lalu). Waktu sistem tetap dicatat terpisah pada kolom Dibuat/Diubah Sistem.`;
        wrap.classList.remove('hidden');
      } else {
        wrap.classList.add('hidden');
      }
    }

    if (range.error) wrap.classList.add('hidden');
    if (errs.length) {
      errEl.textContent = errs.join(' ');
      errWrap.classList.remove('hidden');
      if (btn) btn.disabled = true;
    } else {
      errWrap.classList.add('hidden');
      if (btn) btn.disabled = false;
    }
  }

  function resetTaskForm() {
    $('tf').reset();
    $('tid').value = '';
    $('tdate').value = today();
    $('tenddate').value = '';
    $('tday').value = dn(today());
    $('tft').textContent = 'Tambah pekerjaan';
    $('formModeMeta').textContent = 'Mode tambah baru';
    $('tAuditWrap').classList.add('hidden');
    $('btnSaveTask').textContent = 'Simpan pekerjaan';
    updateTaskRangePreview();
  }

  function editTask(id) {
    const t = S.tasks.find((x) => x.id === id);
    if (!t) return;
    if (page !== 'input') go('input');
    const act = getActDate(t);
    $('tid').value = t.id;
    $('tdate').value = act;
    $('tenddate').value = '';
    $('tday').value = dn(act);
    $('tpic').value = t.pic;
    $('tgroup').value = t.group || '';
    $('ttype').value = t.type || '';
    $('ttime').value = t.time || '08.00 - 12.00';
    $('tdesc').value = t.desc || '';
    $('tstatus').value = t.status || 'Belum dikerjakan';
    $('tresult').value = t.result || '';
    $('tft').textContent = 'Edit pekerjaan';
    $('formModeMeta').textContent = 'Mode ubah data (isi Tanggal Selesai jika ingin diperluas)';
    $('btnSaveTask').textContent = 'Simpan perubahan';
    $('tAuditNote').innerHTML = fmtAuditInline(t);
    $('tAuditWrap').classList.remove('hidden');
    updateTaskRangePreview();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderSchedule() {
    if (!SC) return;
    const d = $('sdate').value || today();
    SC.render({
      view: schedView,
      density: schedDensity,
      selectedDate: d,
      todayStr: today(),
      tasks: S.tasks,
      attendance: S.attendance,
      members: S.members,
      groups: S.groups,
      search: $('ssearch') ? $('ssearch').value : '',
      group: $('sgroup') ? $('sgroup').value : '',
      status: $('sstatus') ? $('sstatus').value : '',
    });
  }

  function renderAttendance() {
    const month = $('amonth').value || today().slice(0, 7);
    const monthRows = S.attendance.filter((a) => getActDate(a).startsWith(month));
    const total = monthRows.length;

    $('attMonthLabel').textContent = new Date(`${month}-01T12:00:00`).toLocaleDateString('id-ID', {
      month: 'long',
      year: 'numeric',
    });

    const attColors = (C && C.SEMANTIC) || ATT_COLORS;
    $('attPercentSummary').innerHTML = ['Hadir', 'Izin', 'Sakit', 'Tidak hadir']
      .map((s) => {
        const cnt = monthRows.filter((a) => a.status === s).length;
        const pct = total ? ((cnt / total) * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 }) : '0';
        return `
          <div class="att-kpi">
            <b style="color:${attColors[s] || '#64748b'}" class="mono">${pct}%</b>
            <span>${esc(s)} · ${cnt.toLocaleString('id-ID')} catatan</span>
          </div>`;
      })
      .join('');

    if (C) C.renderComposition('attCompBar', monthRows, { compact: true });
    drawAttendanceChart();

    renderAttendanceHistory();

    const recapRows = S.members.map((m) => {
      const a = monthRows.filter((r) => r.member === m.name);
      const c = (st) => a.filter((r) => r.status === st).length;
      const h = c('Hadir');
      const pct = a.length ? `${((h / a.length) * 100).toFixed(0)}%` : '-';
      return `
        <tr>
          <td><b>${esc(m.name)}</b><small>${esc(m.group || 'Tanpa kelompok')}</small></td>
          <td class="num">${h}</td>
          <td class="num">${c('Izin')}</td>
          <td class="num">${c('Sakit')}</td>
          <td class="num">${c('Tidak hadir')}</td>
          <td class="num">${a.length}</td>
          <td class="num">${pct}</td>
        </tr>`;
    });

    renderPager('attRecap', recapRows, 'rtb', 'attRecapPager', 7, 'Belum ada anggota. Tambahkan melalui menu Pengaturan.');
    requestAnimationFrame(() => {
      const activeSeg = document.querySelector('.seg-btn[data-chart].on');
      if (activeSeg) M.moveSegSlider(activeSeg, true);
    });
  }

  function updateAttRangePreview() {
    const start = $('adate').value;
    const end = $('aenddate').value;
    const member = $('amem').value;
    const wrap = $('aRangeWrap');
    const prev = $('aRangePreview');
    const errWrap = $('aErrWrap');
    const errEl = $('aRangeErr');
    const btn = $('btnSaveAtt');
    if (!wrap || !prev || !errWrap || !errEl) return;

    const errs = [];
    let dupSingle = null;
    const range = expandDateRange(start, end);
    if (range.error) {
      errs.push(range.error);
      wrap.classList.add('hidden');
    } else {
      const bdErr = validateBackdate(range.start);
      if (bdErr) errs.push(bdErr);

      if (member) {
        const conflicts = [];
        for (const d of range.dates) {
          const hit = findAttConflict({ activity_date: d, member }, S.attendance, null);
          if (hit) {
            conflicts.push(`${fm(d)} (${hit.status})`);
            if (range.span === 1) dupSingle = hit;
          }
        }
        if (conflicts.length) {
          const sample = conflicts.slice(0, 3).join(', ') + (conflicts.length > 3 ? ` +${conflicts.length - 3} lainnya` : '');
          errs.push(`Catatan kehadiran sudah ada untuk ${member}: ${sample}.`);
        }
      }

      if (range.span > 1) {
        const age = diffDays(range.start, today());
        const backInfo = age > 0 ? ` · mencakup backdate ${age} hari lalu` : '';
        prev.innerHTML = `<strong>Pratinjau simpan rentang:</strong> ${range.span} hari kehadiran akan disimpan atomik per hari (${esc(fm(range.start))} – ${esc(fm(range.end))})${esc(backInfo)}.`;
        wrap.classList.remove('hidden');
      } else if (start && diffDays(start, today()) > 0) {
        const age = diffDays(start, today());
        prev.innerHTML = `<strong>Mode backdate:</strong> Tanggal Activity ${esc(fm(start))} (${age} hari yang lalu). Waktu input sistem dicatat terpisah.`;
        wrap.classList.remove('hidden');
      } else {
        wrap.classList.add('hidden');
      }
    }

    if (errs.length) {
      errEl.innerHTML =
        esc(errs.join(' ')) +
        (dupSingle
          ? ` <button type="button" class="inline-link-btn" data-action="edit-att" data-id="${esc(dupSingle.id)}">Edit catatan ini</button>`
          : '');
      errWrap.classList.remove('hidden');
      if (btn) btn.disabled = true;
    } else {
      errWrap.classList.add('hidden');
      if (btn) btn.disabled = false;
    }
  }

  function updateEditAttRangePreview() {
    const oldId = $('editAttId').value;
    const start = $('editAttDate').value;
    const end = $('editAttEndDate').value;
    const member = $('editAttMember').value;
    const wrap = $('editAttRangeWrap');
    const prev = $('editAttRangePreview');
    const errWrap = $('editAttErrWrap');
    const errEl = $('editAttRangeErr');
    const submitBtn = $('attEditForm').querySelector('button[type="submit"]');
    if (!wrap || !prev || !errWrap || !errEl) return;

    const errs = [];
    const existing = S.attendance.find((x) => x.id === oldId);
    const range = expandDateRange(start, end);
    if (range.error) {
      errs.push(range.error);
      wrap.classList.add('hidden');
    } else {
      const bdErr = validateBackdate(range.start);
      if (bdErr && (!existing || getActDate(existing) !== range.start)) {
        errs.push(bdErr);
      }
      if (member) {
        const excludeSet = oldId ? new Set([oldId]) : null;
        const conflicts = [];
        for (const d of range.dates) {
          const hit = findAttConflict({ activity_date: d, member }, S.attendance, excludeSet);
          if (hit) conflicts.push(`${fm(d)} (${hit.status})`);
        }
        if (conflicts.length) {
          const sample = conflicts.slice(0, 3).join(', ') + (conflicts.length > 3 ? ` +${conflicts.length - 3} lainnya` : '');
          errs.push(`Catatan bentrok dengan data lain untuk ${member}: ${sample}.`);
        }
      }
      if (range.span > 1) {
        prev.innerHTML = `<strong>Perluasan rentang:</strong> Catatan ini diperbarui dan diperluas menjadi ${range.span} hari (${esc(fm(range.start))} – ${esc(fm(range.end))}) secara atomik.`;
        wrap.classList.remove('hidden');
      } else {
        wrap.classList.add('hidden');
      }
    }

    if (errs.length) {
      errEl.textContent = errs.join(' ');
      errWrap.classList.remove('hidden');
      if (submitBtn) submitBtn.disabled = true;
    } else {
      errWrap.classList.add('hidden');
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  function renderAttendanceHistory() {
    const fFrom = $('hdateFrom').value;
    const fTo = $('hdateTo').value;
    const fStat = $('hstat').value;
    const rows = S.attendance
      .filter((a) => {
        const ad = getActDate(a);
        return (!fFrom || ad >= fFrom) && (!fTo || ad <= fTo) && (!fStat || a.status === fStat);
      })
      .sort((a, b) => getActDate(b).localeCompare(getActDate(a)) || a.member.localeCompare(b.member));

    $('attHistCount').textContent = `${rows.length.toLocaleString('id-ID')} catatan`;

    const htmlRows = rows.map(
      (a) => `
      <tr>
        <td>${fmtActivityDateCell(a)}</td>
        <td><b>${esc(a.member)}</b></td>
        <td>${statusBadge(a.status)}</td>
        <td>${esc(a.note || '-')}</td>
        <td>${fmtAuditStamp(a)}</td>
        <td class="col-actions">
          <div class="row-actions">
            <button type="button" class="btn ghost sm" data-action="edit-att" data-id="${esc(a.id)}">Edit</button>
            <button type="button" class="btn danger sm" data-action="del-att" data-id="${esc(a.id)}">Hapus</button>
          </div>
        </td>
      </tr>`
    );

    renderPager('attHist', htmlRows, 'atb', 'attHistPager', 6, 'Belum ada catatan kehadiran yang sesuai filter.');
    updateAttRangePreview();
  }

  function openAttEdit(id) {
    const a = S.attendance.find((x) => x.id === id);
    if (!a) return;
    $('editAttId').value = a.id;
    $('editAttDate').value = getActDate(a);
    $('editAttEndDate').value = '';
    const allNames = memberNames().includes(a.member) ? memberNames() : [...memberNames(), a.member];
    setOptions('editAttMember', allNames);
    $('editAttMember').value = a.member;
    $('editAttStatus').value = a.status;
    $('editAttNote').value = a.note || '';
    $('editNoteReq').classList.toggle('hidden', !NEEDS_NOTE.includes(a.status));
    $('editAttAuditNote').innerHTML = fmtAuditInline(a);
    updateEditAttRangePreview();
    M.modalOpen($('attEditModal'));
  }

  function getReportRows() {
    const from = $('rfrom').value;
    const to = $('rto').value;
    const mem = $('rmem').value;
    const q = $('rsearch').value.trim().toLowerCase();
    return S.tasks
      .filter((t) => {
        const ad = getActDate(t);
        return (
          (!from || ad >= from) &&
          (!to || ad <= to) &&
          (!mem || t.pic === mem) &&
          (!q || `${t.desc} ${t.pic} ${t.group} ${t.type} ${t.result}`.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => getActDate(a).localeCompare(getActDate(b)) || a.time.localeCompare(b.time));
  }

  function renderReports() {
    const rows = getReportRows();
    const count = (s) => rows.filter((t) => t.status === s).length;
    const from = $('rfrom').value;
    const to = $('rto').value;
    $('reportPeriodMeta').textContent = `Periode Activity ${from ? fm(from) : 'awal'} – ${to ? fm(to) : 'akhir'}${$('rmem').value ? ' · ' + $('rmem').value : ''}`;

    const stats = [
      { id: 'rTot', label: 'Total aktivitas', value: rows.length, icon: KPI_ICONS.list },
      { id: 'rDone', label: 'Selesai', value: count('Selesai'), icon: KPI_ICONS.done },
      { id: 'rWip', label: 'Dalam proses', value: count('Dalam proses'), icon: KPI_ICONS.progress },
      { id: 'rIdle', label: 'Belum dikerjakan', value: count('Belum dikerjakan'), icon: KPI_ICONS.clock },
    ];
    if (!$('rTot')) {
      $('rstats').innerHTML = stats
        .map(
          (k) => `
          <div class="kpi-card">
            <div class="kpi-head">
              <span class="kpi-label">${esc(k.label)}</span>
              <span class="kpi-ico" aria-hidden="true"><svg viewBox="0 0 24 24">${k.icon}</svg></span>
            </div>
            <strong class="kpi-value" id="${k.id}">0</strong>
          </div>`
        )
        .join('');
    }
    stats.forEach((k) => M.countUp($(k.id), k.value));

    const htmlRows = rows.map(
      (t, i) => `
      <tr>
        <td class="num">${i + 1}</td>
        <td>${fmtActivityDateCell(t)}</td>
        <td>${dn(getActDate(t))}</td>
        <td><b>${esc(t.pic)}</b></td>
        <td>${esc(t.group || '-')}</td>
        <td>${esc(t.type || '-')}</td>
        <td>${esc(t.desc)}</td>
        <td class="mono">${esc(t.time)}</td>
        <td>${statusBadge(t.status)}</td>
        <td>${esc(t.result || '-')}</td>
        <td>${fmtAuditStamp(t)}</td>
      </tr>`
    );

    renderPager('report', htmlRows, 'rptb', 'reportPager', 11, 'Tidak ada aktivitas pada rentang tanggal ini.');
  }

  function renderSettings() {
    if (document.activeElement !== $('sinst')) $('sinst').value = instName();
    if (document.activeElement !== $('newsFeedUrl')) $('newsFeedUrl').value = newsFeedUrl;
    if (document.activeElement !== $('sBackdateMax')) $('sBackdateMax').value = String(getBackdateMaxDays());
    const maxBd = getBackdateMaxDays();
    const hintEl = $('backdatePolicyHint');
    if (hintEl) {
      if (maxBd < 0) hintEl.textContent = 'Kebijakan aktif: backdate tanpa batas hari.';
      else if (maxBd === 0) hintEl.textContent = `Kebijakan aktif: hanya boleh input tanggal hari ini (${fm(today())}) atau ke depan.`;
      else {
        const earliest = new Date(`${today()}T12:00:00`);
        earliest.setDate(earliest.getDate() - maxBd);
        hintEl.textContent = `Kebijakan aktif: backdate maksimal ${maxBd} hari ke belakang (paling awal ${fm(ymd(earliest))}).`;
      }
    }
    if (!$('newsDate').value) $('newsDate').value = today();
    $('chkShowArchive').checked = showArchiveInBanner;

    $('ml').innerHTML = S.members.length
      ? S.members
          .map(
            (m) => `
            <div class="list-row">
              <div class="row-main">
                <b>${esc(m.name)}</b>
                <small>${esc(m.group || 'Tanpa kelompok')}</small>
              </div>
              <button type="button" class="btn danger sm" data-action="del-member" data-name="${esc(m.name)}">Hapus</button>
            </div>`
          )
          .join('')
      : '<div class="empty">Belum ada anggota terdaftar.</div>';

    $('gl').innerHTML = S.groups.length
      ? S.groups
          .map(
            (g) => `
            <div class="list-row">
              <div class="row-main"><b>${esc(g.name)}</b></div>
              <button type="button" class="btn danger sm" data-action="del-group" data-name="${esc(g.name)}">Hapus</button>
            </div>`
          )
          .join('')
      : '<div class="empty">Belum ada kelompok.</div>';

    $('yl').innerHTML = S.types.length
      ? S.types
          .map(
            (t) => `
            <div class="list-row">
              <div class="row-main"><b>${esc(t.name)}</b></div>
              <button type="button" class="btn danger sm" data-action="del-type" data-name="${esc(t.name)}">Hapus</button>
            </div>`
          )
          .join('')
      : '<div class="empty">Belum ada jenis tugas.</div>';

    const now = new Date(`${today()}T12:00:00`);
    $('nl').innerHTML = S.news.length
      ? S.news
          .map((n, i) => {
            const label = n.text || n.title || '';
            const dt = n.date || (n.at ? ymd(new Date(n.at)) : today());
            const win = NEWS_WIN[NEWS_WIN[n.cat] ? n.cat : 'n'];
            const expired = Boolean(n.date) && (now - new Date(`${n.date}T12:00:00`)) / 864e5 > win;
            return `
              <div class="list-row">
                <div class="row-main">
                  <b>${esc(label)}</b>
                  <small>${esc(CAT_LABELS[n.cat] || 'Info tim')} · ${esc(n.src || n.by || 'Tim')} · ${fm(dt)}</small>
                </div>
                <div class="row-actions">
                  <span class="status-label ${expired ? 'bad' : 'ok'}">${expired ? 'Kedaluwarsa' : 'Tampil'}</span>
                  <button type="button" class="btn danger sm" data-action="del-news" data-idx="${i}">Hapus</button>
                </div>
              </div>`;
          })
          .join('')
      : '<div class="empty">Belum ada info manual tambahan.</div>';

    $('builtinNewsList').innerHTML = ECO_NEWS.map((n) => {
      const win = NEWS_WIN[n[3]] || 14;
      const expired = (now - new Date(`${n[0]}T12:00:00`)) / 864e5 > win;
      return `
        <div class="list-row">
          <div class="row-main">
            <b>${esc(n[1])}</b>
            <small>${esc(CAT_LABELS[n[3]] || 'Info')} · ${esc(n[2])} · ${fm(n[0])}</small>
          </div>
          <span class="status-label ${expired && !showArchiveInBanner ? 'idle' : 'ok'}">${expired ? (showArchiveInBanner ? 'Arsip tampil' : 'Arsip') : 'Tampil'}</span>
        </div>`;
    }).join('');

    renderBackup();
  }

  function renderBackup() {
    let last = null;
    try {
      last = LS.getItem(BK_KEY);
    } catch {
      last = null;
    }
    const stale = !last || (Date.now() - new Date(last).getTime()) / 864e5 > 7;
    $('backupInfo').innerHTML = `
      <div class="bk-stats">
        <div class="bk-stat"><b>${S.tasks.length.toLocaleString('id-ID')}</b><span>Pekerjaan tersimpan</span></div>
        <div class="bk-stat"><b>${S.attendance.length.toLocaleString('id-ID')}</b><span>Catatan kehadiran</span></div>
        <div class="bk-stat"><b>${S.members.length.toLocaleString('id-ID')}</b><span>Anggota aktif</span></div>
      </div>
      <p class="bk-last ${stale ? 'warn' : ''}">
        ${
          last
            ? `Backup file terakhir: ${new Date(last).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}${stale ? ' (sudah lebih dari 7 hari, disarankan unduh ulang)' : ''}`
            : 'Belum pernah mengunduh backup file JSON.'
        }
      </p>`;

    const snaps = readSnaps().slice().reverse();
    $('snapList').innerHTML = snaps.length
      ? snaps
          .map((x) => {
            let d;
            try {
              d = JSON.parse(x.data);
            } catch {
              return '';
            }
            const tLen = Array.isArray(d.tasks) ? d.tasks.length : 0;
            const aLen = Array.isArray(d.attendance) ? d.attendance.length : 0;
            const mLen = Array.isArray(d.members) ? d.members.length : 0;
            return `
              <tr>
                <td class="mono">${new Date(x.t).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                <td><span class="status-label ${x.label === 'Otomatis' ? 'ok' : 'wip'}">${esc(x.label)}</span></td>
                <td>${tLen} pekerjaan · ${aLen} kehadiran · ${mLen} anggota</td>
                <td class="col-actions">
                  <button type="button" class="btn ghost sm" data-action="restore-snap" data-time="${esc(x.t)}">Pulihkan</button>
                </td>
              </tr>`;
          })
          .join('')
      : '<tr><td colspan="4" class="empty">Belum ada salinan otomatis. Salinan dibuat saat Anda menyimpan perubahan data.</td></tr>';
  }

  // ---- Downloads & Exports ----
  function downloadFile(name, content, type) {
    const blob = new Blob([content], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function csvSafe(v) {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s) && s !== '-') s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  }

  function exportCSV() {
    const header = [
      'Tanggal Activity',
      'Hari',
      'Tanggal Mulai Rentang',
      'Tanggal Selesai Rentang',
      'PIC',
      'Kelompok',
      'Jenis Tugas',
      'Deskripsi',
      'Waktu',
      'Status',
      'Hasil',
      'Dibuat Sistem',
      'Dibuat Oleh',
      'Diubah Sistem',
      'Diubah Oleh',
    ];
    const csv = [
      header,
      ...getReportRows().map((t) => {
        const ad = getActDate(t);
        return [
          ad,
          dn(ad),
          t.start_date || ad,
          t.end_date || ad,
          t.pic,
          t.group,
          t.type,
          t.desc,
          t.time,
          t.status,
          t.result,
          t.created_at || t.at || '',
          t.created_by || t.by || '',
          t.updated_at || t.at || '',
          t.updated_by || t.by || '',
        ];
      }),
    ]
      .map((row) => row.map(csvSafe).join(';'))
      .join('\r\n');
    downloadFile('Laporan_Daily_Worker.csv', `\ufeff${csv}`, 'text/csv;charset=utf-8');
    toast('File CSV berhasil diekspor (mengacu ke Tanggal Activity + kolom audit sistem terpisah).');
  }

  function downloadBackup() {
    const now = new Date();
    const payload = { app: 'DailyWorker', version: 2, exported: now.toISOString(), data: exportablePayload() };
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    downloadFile(`Backup_DailyWorker_${ymd(now)}_${hh}${mm}.json`, JSON.stringify(payload, null, 2), 'application/json');
    try {
      LS.setItem(BK_KEY, now.toISOString());
    } catch {
      // ignore
    }
    if (page === 'settings') renderBackup();
    if (page === 'dashboard') $('backupReminder').classList.add('hidden');
    toast('Backup JSON berhasil diunduh.');
  }

  // ---- Event Bindings ----
  $('navMain').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-p]');
    if (btn) go(btn.dataset.p);
  });

  document.addEventListener('click', async (e) => {
    const jump = e.target.closest('[data-jump]');
    if (jump) {
      go(jump.dataset.jump);
      return;
    }

    const pgBtn = e.target.closest('button[data-pg-key]');
    if (pgBtn && !pgBtn.disabled) {
      const k = pgBtn.dataset.pgKey;
      PG[k] = Number(pgBtn.dataset.pg);
      if (k === 'tasks') renderTasks();
      else if (k === 'attHist') renderAttendanceHistory();
      else if (k === 'attRecap') renderAttendance();
      else if (k === 'report') renderReports();
      return;
    }

    const dayCol = e.target.closest('.smx-day-th[data-day], .day-col[data-day]');
    if (dayCol) {
      $('sdate').value = dayCol.dataset.day;
      schedView = 'daily';
      document.querySelectorAll('.seg-btn[data-sched-view]').forEach((b) => b.classList.toggle('on', b.dataset.schedView === 'daily'));
      renderSchedule();
      return;
    }

    const addDateBtn = e.target.closest('[data-sched-add-date]');
    if (addDateBtn) {
      const targetDate = addDateBtn.dataset.schedAddDate;
      const targetPic = addDateBtn.dataset.schedAddPic || '';
      go('input');
      resetTaskForm();
      if (targetDate) $('tdate').value = targetDate;
      if (targetPic) {
        $('tpic').value = targetPic;
        const mem = S.members.find((m) => m.name === targetPic);
        if (mem && mem.group) $('tgroup').value = mem.group;
      }
      updateTaskRangePreview();
      $('tdesc').focus();
      return;
    }

    const schedAttBtn = e.target.closest('[data-sched-att]');
    if (schedAttBtn) {
      const attId = schedAttBtn.dataset.schedAttId;
      if (attId) {
        openAttEdit(attId);
      } else {
        go('attendance');
        $('adate').value = schedAttBtn.dataset.schedDate || today();
        $('aenddate').value = '';
        $('amem').value = schedAttBtn.dataset.schedAtt || '';
        updateAttRangePreview();
        $('astat').focus();
      }
      return;
    }

    const schedCellBtn = e.target.closest('[data-sched-cell-action]');
    if (schedCellBtn) {
      const kind = schedCellBtn.dataset.schedCellAction;
      const id = schedCellBtn.dataset.schedId;
      if (kind === 'task' && id) editTask(id);
      else if (kind === 'att' && id) openAttEdit(id);
      return;
    }

    const actBtn = e.target.closest('[data-action]');
    if (!actBtn) return;
    const action = actBtn.dataset.action;

    if (action === 'edit-task') {
      editTask(actBtn.dataset.id);
    } else if (action === 'del-task') {
      if (await askConfirm('Hapus pekerjaan ini? Perubahan akan terlihat oleh semua pengguna.', 'Hapus pekerjaan', 'Hapus')) {
        await delRow('tasks', 'id', actBtn.dataset.id);
        toast('Pekerjaan dihapus.');
      }
    } else if (action === 'edit-att') {
      openAttEdit(actBtn.dataset.id);
    } else if (action === 'del-att') {
      if (await askConfirm('Hapus catatan kehadiran ini?', 'Hapus kehadiran', 'Hapus')) {
        await delRow('attendance', 'id', actBtn.dataset.id);
        toast('Catatan kehadiran dihapus.');
      }
    } else if (action === 'del-member') {
      if (await askConfirm(`Hapus "${actBtn.dataset.name}" dari daftar anggota aktif? Riwayat tugas tetap tersimpan.`, 'Hapus anggota', 'Hapus')) {
        await delRow('members', 'name', actBtn.dataset.name);
        toast('Anggota dihapus dari daftar aktif.');
      }
    } else if (action === 'del-group') {
      if (await askConfirm(`Hapus kelompok "${actBtn.dataset.name}"? Riwayat tetap tersimpan.`, 'Hapus kelompok', 'Hapus')) {
        await delRow('groups', 'name', actBtn.dataset.name);
      }
    } else if (action === 'del-type') {
      if (await askConfirm(`Hapus jenis tugas "${actBtn.dataset.name}"? Riwayat tetap tersimpan.`, 'Hapus jenis tugas', 'Hapus')) {
        await delRow('types', 'name', actBtn.dataset.name);
      }
    } else if (action === 'del-news') {
      const idx = Number(actBtn.dataset.idx);
      const item = S.news[idx];
      if (!item) return;
      if (await askConfirm('Hapus info ini dari banner dashboard?', 'Hapus info', 'Hapus')) {
        S.news.splice(idx, 1);
        saveExtras();
        if (mode === 'remote') {
          if (item.id && !item.text) {
            await delRow('news', 'id', item.id);
          } else {
            await putRow('settings', { key: 'ecoNews', value: JSON.stringify(S.news).slice(0, 45000) });
          }
        }
        saveLocalDB();
        ecoDirty = true;
        ecoSlidesCache = getEcoSlides();
        renderSettings();
        toast('Info dihapus.');
      }
    } else if (action === 'restore-snap') {
      const snap = readSnaps().find((x) => x.t === actBtn.dataset.time);
      if (!snap) return;
      let d;
      try {
        d = JSON.parse(snap.data);
      } catch {
        toast('Salinan ini rusak dan tidak bisa dipulihkan.', true);
        return;
      }
      const ok = await askConfirm(
        `Pulihkan data ke kondisi ${new Date(snap.t).toLocaleString('id-ID')}? Data saat ini akan disimpan dulu sebagai salinan "Sebelum pemulihan".`,
        'Pulihkan salinan',
        'Pulihkan'
      );
      if (!ok) return;
      autoSnapshot('Sebelum pemulihan');
      const norm = normalizeImported(d);
      Object.assign(S, norm);
      if (norm.news.length) S.news = norm.news;
      saveLocalDB(true);
      saveExtras();
      render();
      toast('Data dipulihkan dari salinan otomatis.');
    }
  });

  document.addEventListener('change', (e) => {
    const sel = e.target.closest('select[data-pg-size]');
    if (!sel) return;
    const k = sel.dataset.pgSize;
    PSIZE[k] = Number(sel.value);
    PG[k] = 1;
    if (k === 'tasks') renderTasks();
    else if (k === 'attHist') renderAttendanceHistory();
    else if (k === 'attRecap') renderAttendance();
    else if (k === 'report') renderReports();
  });

  // Login handlers
  $('codeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = $('lcode').value.trim();
    if (!code) {
      $('lerr').textContent = 'Masukkan kode akses tim terlebih dahulu.';
      return;
    }
    mode = 'remote';
    LS.dw_mode = 'remote';
    LS.dw_code = code;
    $('lerr').textContent = '';
    $('btnCode').disabled = true;
    $('btnCode').textContent = 'Memeriksa…';
    const ok = await loadData();
    $('btnCode').disabled = false;
    $('btnCode').textContent = 'Lanjut ke pemilihan nama';
    if (ok) showNameStep();
  });

  $('btnLocalMode').addEventListener('click', () => {
    mode = 'local';
    LS.dw_mode = 'local';
    $('lerr').textContent = '';
    loadLocalDB();
    setSyncState('local');
    brand();
    showNameStep();
  });

  $('btnBackCode').addEventListener('click', showCodeStep);

  $('nameForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const selected = $('lname').value;
    if (!selected) {
      $('lerr').textContent = 'Pilih nama petugas.';
      return;
    }
    LS.dw_user = selected;
    enterApp();
  });

  $('btnLogout').addEventListener('click', () => {
    delete LS.dw_user;
    showNameStep();
    M.modalOpen($('login'));
  });

  // Top bar actions
  $('themeBtn').addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });
  $('sync').addEventListener('click', () => {
    if (mode === 'local') {
      toast('Saat ini berjalan dalam mode lokal (data tersimpan di browser).');
    } else {
      loadData();
    }
  });
  $('btnQuickAdd').addEventListener('click', () => {
    go('input');
    resetTaskForm();
    $('tdesc').focus();
  });
  $('btnReminderBackup').addEventListener('click', downloadBackup);

  // Eco banner controls
  $('ecoPrev').addEventListener('click', () => showEcoSlide(ecoIndex - 1, -1));
  $('ecoNext').addEventListener('click', () => showEcoSlide(ecoIndex + 1, 1));
  const ecoTogglePlay = $('ecoTogglePlay');
  if (ecoTogglePlay) {
    ecoTogglePlay.addEventListener('click', () => {
      ecoManualPaused = !ecoManualPaused;
      syncEcoPauseState();
    });
  }
  $('ecoDots').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-slide]');
    if (!b) return;
    const target = Number(b.dataset.slide);
    showEcoSlide(target, target >= ecoIndex ? 1 : -1);
  });
  const ecoBannerEl = $('ecoBanner');
  ecoBannerEl.addEventListener('mouseenter', () => {
    ecoHoverPaused = true;
    syncEcoPauseState();
  });
  ecoBannerEl.addEventListener('mouseleave', () => {
    ecoHoverPaused = false;
    syncEcoPauseState();
  });
  ecoBannerEl.addEventListener('focusin', () => {
    ecoFocusPaused = true;
    syncEcoPauseState();
  });
  ecoBannerEl.addEventListener('focusout', (e) => {
    if (!ecoBannerEl.contains(e.relatedTarget)) {
      ecoFocusPaused = false;
      syncEcoPauseState();
    }
  });
  ecoBannerEl.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      showEcoSlide(ecoIndex - 1, -1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      showEcoSlide(ecoIndex + 1, 1);
    } else if ((e.key === ' ' || e.key === 'Spacebar') && e.target === ecoBannerEl) {
      e.preventDefault();
      ecoManualPaused = !ecoManualPaused;
      syncEcoPauseState();
    }
  });

  // Task form & filters
  ['tdate', 'tenddate', 'tpic', 'ttime'].forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener('change', () => {
      if (id === 'tpic') {
        const mem = S.members.find((m) => m.name === $('tpic').value);
        if (mem && mem.group && !$('tgroup').value) {
          $('tgroup').value = mem.group;
        }
      }
      updateTaskRangePreview();
    });
    el.addEventListener('input', updateTaskRangePreview);
  });

  $('tf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('tid').value;
    const start = $('tdate').value;
    const end = $('tenddate').value;
    const pic = $('tpic').value;
    const time = $('ttime').value;
    const group = $('tgroup').value;
    const type = $('ttype').value;
    const desc = $('tdesc').value.trim();
    const status = $('tstatus').value;
    const result = $('tresult').value.trim();

    const range = expandDateRange(start, end);
    if (range.error) return toast(range.error, true);
    if (!pic || !desc) return toast('Pilih PIC dan isi deskripsi pekerjaan.', true);

    const existing = id ? S.tasks.find((x) => x.id === id) : null;
    const bdErr = validateBackdate(range.start);
    if (bdErr && (!existing || getActDate(existing) !== range.start)) {
      return toast(bdErr, true);
    }

    const batchId = range.span > 1 ? uid() : (existing ? existing.batch_id || '' : '');
    const rowsToSave = range.dates.map((actDate, idx) => {
      const isEditedRow = Boolean(existing && idx === 0);
      const audit = buildAudit(isEditedRow ? existing : null);
      return normalizeTaskRow({
        id: isEditedRow ? existing.id : uid(),
        activity_date: actDate,
        start_date: range.start,
        end_date: range.end,
        batch_id: batchId,
        date: actDate,
        pic,
        group,
        type,
        time,
        desc,
        status,
        result,
        ...audit,
      });
    });

    const outcome = await putBatchRows('tasks', rowsToSave, {
      replaceOldId: existing ? existing.id : '',
    });
    if (!outcome.ok) return toast(outcome.error || 'Gagal menyimpan pekerjaan.', true);

    resetTaskForm();
    toast(
      range.span > 1
        ? `${outcome.saved} hari pekerjaan berhasil disimpan secara atomik.`
        : existing
          ? 'Perubahan pekerjaan berhasil disimpan.'
          : 'Pekerjaan berhasil disimpan.'
    );
  });

  $('btnResetTask').addEventListener('click', resetTaskForm);
  ['fdateFrom', 'fdateTo', 'fpic', 'fstat'].forEach((id) =>
    $(id).addEventListener('change', () => {
      PG.tasks = 1;
      renderTasks();
    })
  );
  $('fsearch').addEventListener('input', () => {
    PG.tasks = 1;
    renderTasks();
  });
  $('btnResetTaskFilter').addEventListener('click', () => {
    $('fdateFrom').value = '';
    $('fdateTo').value = '';
    $('fpic').value = '';
    $('fstat').value = '';
    $('fsearch').value = '';
    PG.tasks = 1;
    renderTasks();
  });

  // Dashboard analytics range controls (synced with Reports)
  document.querySelectorAll('.ab-btn[data-range-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyDashPreset(btn.dataset.rangePreset);
      renderDashboard();
    });
  });
  ['dfrom', 'dto'].forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener('change', () => {
      dashPreset = 'custom';
      document.querySelectorAll('.ab-btn[data-range-preset]').forEach((b) => b.classList.remove('on'));
      if ($('rfrom') && $('dfrom').value) $('rfrom').value = $('dfrom').value;
      if ($('rto') && $('dto').value) $('rto').value = $('dto').value;
      renderDashboard();
    });
  });
  const btnDashCsv = $('btnDashCsv');
  if (btnDashCsv) {
    btnDashCsv.addEventListener('click', () => {
      const { from, to } = getDashRange();
      if ($('rfrom')) $('rfrom').value = from;
      if ($('rto')) $('rto').value = to;
      exportCSV();
    });
  }
  document.querySelectorAll('.seg-btn[data-trend-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      dashTrendMode = btn.dataset.trendMode;
      hiddenTrendSeries.clear();
      document.querySelectorAll('.seg-btn[data-trend-mode]').forEach((b) => b.classList.toggle('on', b === btn));
      renderDashboard();
    });
  });
  document.querySelectorAll('.seg-btn[data-compare-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      dashCompareMode = btn.dataset.compareMode;
      document.querySelectorAll('.seg-btn[data-compare-mode]').forEach((b) => b.classList.toggle('on', b === btn));
      drawTaskChart();
    });
  });

  // Schedule
  $('sdate').addEventListener('change', renderSchedule);
  $('btnSchedToday').addEventListener('click', () => {
    $('sdate').value = today();
    renderSchedule();
  });
  if ($('btnSchedPrev')) {
    $('btnSchedPrev').addEventListener('click', () => {
      const cur = new Date(`${$('sdate').value || today()}T12:00:00`);
      cur.setDate(cur.getDate() - (schedView === 'weekly' ? 7 : 1));
      $('sdate').value = ymd(cur);
      renderSchedule();
    });
  }
  if ($('btnSchedNext')) {
    $('btnSchedNext').addEventListener('click', () => {
      const cur = new Date(`${$('sdate').value || today()}T12:00:00`);
      cur.setDate(cur.getDate() + (schedView === 'weekly' ? 7 : 1));
      $('sdate').value = ymd(cur);
      renderSchedule();
    });
  }
  document.querySelectorAll('.seg-btn[data-sched-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      schedView = btn.dataset.schedView;
      document.querySelectorAll('.seg-btn[data-sched-view]').forEach((b) => b.classList.toggle('on', b === btn));
      renderSchedule();
    });
  });
  document.querySelectorAll('.seg-btn[data-sched-density]').forEach((btn) => {
    btn.addEventListener('click', () => {
      schedDensity = btn.dataset.schedDensity;
      document.querySelectorAll('.seg-btn[data-sched-density]').forEach((b) => b.classList.toggle('on', b === btn));
      renderSchedule();
    });
  });
  if ($('ssearch')) $('ssearch').addEventListener('input', renderSchedule);
  if ($('sgroup')) $('sgroup').addEventListener('change', renderSchedule);
  if ($('sstatus')) $('sstatus').addEventListener('change', renderSchedule);
  if ($('btnResetSchedFilter')) {
    $('btnResetSchedFilter').addEventListener('click', () => {
      if ($('ssearch')) $('ssearch').value = '';
      if ($('sgroup')) $('sgroup').value = '';
      if ($('sstatus')) $('sstatus').value = '';
      renderSchedule();
    });
  }
  if ($('btnSchedAddTask')) {
    $('btnSchedAddTask').addEventListener('click', () => {
      const targetDate = $('sdate').value || today();
      go('input');
      resetTaskForm();
      $('tdate').value = targetDate;
      updateTaskRangePreview();
      $('tdesc').focus();
    });
  }

  // Attendance
  ['adate', 'aenddate', 'amem'].forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener('change', updateAttRangePreview);
    el.addEventListener('input', updateAttRangePreview);
  });

  $('attForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const start = $('adate').value;
    const end = $('aenddate').value;
    const member = $('amem').value;
    const status = $('astat').value;
    const note = $('anote').value.trim();
    if (!start || !member) return toast('Pilih Tanggal Activity dan anggota.', true);
    if (NEEDS_NOTE.includes(status) && !note) {
      return toast('Isi keterangan untuk status Izin, Sakit, atau Tidak hadir.', true);
    }

    const range = expandDateRange(start, end);
    if (range.error) return toast(range.error, true);
    const bdErr = validateBackdate(range.start);
    if (bdErr) return toast(bdErr, true);

    const batchId = range.span > 1 ? uid() : '';
    const audit = buildAudit(null);
    const rowsToSave = range.dates.map((actDate) =>
      normalizeAttRow({
        id: `${actDate}|${member}`,
        activity_date: actDate,
        start_date: range.start,
        end_date: range.end,
        batch_id: batchId,
        date: actDate,
        member,
        status,
        note,
        ...audit,
      })
    );

    const outcome = await putBatchRows('attendance', rowsToSave);
    if (!outcome.ok) return toast(outcome.error || 'Gagal menyimpan kehadiran.', true);

    $('anote').value = '';
    $('aenddate').value = '';
    updateAttRangePreview();
    toast(
      range.span > 1
        ? `${outcome.saved} hari kehadiran berhasil disimpan secara atomik.`
        : 'Kehadiran berhasil disimpan.'
    );
  });

  $('btnAllPresent').addEventListener('click', async () => {
    const start = $('adate').value;
    const end = $('aenddate').value;
    if (!start || !S.members.length) return toast('Pilih Tanggal Activity dan pastikan ada anggota.', true);

    const range = expandDateRange(start, end);
    if (range.error) return toast(range.error, true);
    const bdErr = validateBackdate(range.start);
    if (bdErr) return toast(bdErr, true);

    const batchId = range.span > 1 ? uid() : '';
    const audit = buildAudit(null);
    const rowsToSave = [];
    for (const actDate of range.dates) {
      for (const m of S.members) {
        rowsToSave.push(
          normalizeAttRow({
            id: `${actDate}|${m.name}`,
            activity_date: actDate,
            start_date: range.start,
            end_date: range.end,
            batch_id: batchId,
            date: actDate,
            member: m.name,
            status: 'Hadir',
            note: '',
            ...audit,
          })
        );
      }
    }

    const outcome = await putBatchRows('attendance', rowsToSave, { skipDuplicates: true });
    if (!outcome.ok) return toast(outcome.error || 'Gagal menandai semua hadir.', true);

    $('aenddate').value = '';
    updateAttRangePreview();
    if (!outcome.saved && outcome.skipped) {
      toast(`Semua anggota sudah memiliki catatan pada tanggal tersebut (${outcome.skipped} dilewati).`);
    } else {
      toast(
        `${outcome.saved} catatan Hadir disimpan${outcome.skipped ? `, ${outcome.skipped} catatan existing dilewati` : ''}.`
      );
    }
  });

  $('amonth').addEventListener('change', () => {
    PG.attRecap = 1;
    renderAttendance();
  });
  ['hdateFrom', 'hdateTo', 'hstat'].forEach((id) =>
    $(id).addEventListener('change', () => {
      PG.attHist = 1;
      renderAttendanceHistory();
    })
  );
  $('btnResetAttFilter').addEventListener('click', () => {
    $('hdateFrom').value = '';
    $('hdateTo').value = '';
    $('hstat').value = '';
    PG.attHist = 1;
    renderAttendanceHistory();
  });

  // Chart controls
  document.querySelectorAll('.seg-btn[data-chart]').forEach((btn) => {
    btn.addEventListener('click', () => {
      attChartType = btn.dataset.chart;
      document.querySelectorAll('.seg-btn[data-chart]').forEach((b) => b.classList.toggle('on', b === btn));
      M.moveSegSlider(btn);
      drawAttendanceChart();
    });
  });

  // Edit Attendance Modal
  ['editAttDate', 'editAttEndDate', 'editAttMember'].forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener('change', updateEditAttRangePreview);
    el.addEventListener('input', updateEditAttRangePreview);
  });
  $('editAttStatus').addEventListener('change', () => {
    $('editNoteReq').classList.toggle('hidden', !NEEDS_NOTE.includes($('editAttStatus').value));
  });
  $('btnCloseAttEdit').addEventListener('click', () => M.modalClose($('attEditModal')));
  $('btnCancelAttEdit').addEventListener('click', () => M.modalClose($('attEditModal')));
  $('attEditModal').addEventListener('click', (e) => {
    if (e.target === $('attEditModal')) M.modalClose($('attEditModal'));
  });
  $('attEditForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const oldId = $('editAttId').value;
    const start = $('editAttDate').value;
    const end = $('editAttEndDate').value;
    const member = $('editAttMember').value;
    const status = $('editAttStatus').value;
    const note = $('editAttNote').value.trim();
    if (!start || !member) return toast('Pilih Tanggal Activity dan anggota.', true);
    if (NEEDS_NOTE.includes(status) && !note) {
      return toast('Isi keterangan untuk status Izin, Sakit, atau Tidak hadir.', true);
    }

    const existing = S.attendance.find((x) => x.id === oldId);
    const range = expandDateRange(start, end);
    if (range.error) return toast(range.error, true);
    const bdErr = validateBackdate(range.start);
    if (bdErr && (!existing || getActDate(existing) !== range.start)) {
      return toast(bdErr, true);
    }

    const batchId = range.span > 1 ? uid() : (existing ? existing.batch_id || '' : '');
    const rowsToSave = range.dates.map((actDate, idx) => {
      const audit = buildAudit(idx === 0 ? existing : null);
      return normalizeAttRow({
        id: `${actDate}|${member}`,
        activity_date: actDate,
        start_date: range.start,
        end_date: range.end,
        batch_id: batchId,
        date: actDate,
        member,
        status,
        note,
        ...audit,
      });
    });

    const outcome = await putBatchRows('attendance', rowsToSave, { replaceOldId: oldId });
    if (!outcome.ok) return toast(outcome.error || 'Gagal menyimpan perubahan kehadiran.', true);

    M.modalClose($('attEditModal'));
    toast(
      range.span > 1
        ? `Kehadiran diperbarui dan diperluas ke ${outcome.saved} hari secara atomik.`
        : 'Perubahan kehadiran disimpan.'
    );
  });

  // Confirm Modal
  $('btnConfirmCancel').addEventListener('click', () => resolveConfirm(false));
  $('btnConfirmOk').addEventListener('click', () => resolveConfirm(true));
  $('confirmModal').addEventListener('click', (e) => {
    if (e.target === $('confirmModal')) resolveConfirm(false);
  });

  // Drawer Modal
  const openDrw = $('btnOpenDrawer');
  if (openDrw) openDrw.addEventListener('click', openOpsDrawer);
  const closeDrw = $('btnCloseDrawer');
  if (closeDrw) closeDrw.addEventListener('click', closeOpsDrawer);
  const drw = $('opsDrawer');
  if (drw) {
    drw.addEventListener('click', (e) => {
      if (e.target === drw) closeOpsDrawer();
      const goBtn = e.target.closest('button[data-drawer-go]');
      if (goBtn) {
        const target = goBtn.dataset.drawerGo;
        closeOpsDrawer();
        go(target);
      }
    });
  }
  const drwNewTask = $('btnDrawerNewTask');
  if (drwNewTask) {
    drwNewTask.addEventListener('click', () => {
      closeOpsDrawer();
      go('input');
      resetTaskForm();
      $('tdesc').focus();
    });
  }

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === '/') {
      e.preventDefault();
      if ($('opsDrawer').classList.contains('hidden')) openOpsDrawer();
      else closeOpsDrawer();
      return;
    }
    if (e.key === 'Escape') {
      if (!$('opsDrawer').classList.contains('hidden')) closeOpsDrawer();
      if (!$('attEditModal').classList.contains('hidden')) M.modalClose($('attEditModal'));
      if (!$('confirmModal').classList.contains('hidden')) resolveConfirm(false);
    }
  });

  // Reports
  ['rfrom', 'rto', 'rmem'].forEach((id) =>
    $(id).addEventListener('change', () => {
      PG.report = 1;
      renderReports();
    })
  );
  $('rsearch').addEventListener('input', () => {
    PG.report = 1;
    renderReports();
  });
  $('btnCsv').addEventListener('click', exportCSV);
  $('btnPrint').addEventListener('click', () => window.print());
  window.addEventListener('beforeprint', () => {
    printing = true;
    renderReports();
  });
  window.addEventListener('afterprint', () => {
    printing = false;
    renderReports();
  });

  // Settings
  $('btnSaveInst').addEventListener('click', async () => {
    const val = $('sinst').value.trim() || DEFAULTS.instansi;
    await putRow('settings', { key: 'instansi', value: val });
    brand();
    toast('Identitas perusahaan disimpan.');
  });

  $('btnSaveBackdate').addEventListener('click', async () => {
    const raw = String($('sBackdateMax').value).trim();
    const n = raw === '' ? DEFAULT_BACKDATE_MAX_DAYS : Math.floor(Number(raw));
    if (Number.isNaN(n) || n < -1 || n > 365) {
      return toast('Masukkan angka antara -1 (tanpa batas) sampai 365 hari.', true);
    }
    await putRow('settings', { key: 'backdate_max_days', value: String(n) });
    updateTaskRangePreview();
    updateAttRangePreview();
    toast(
      n < 0
        ? 'Kebijakan backdate diperbarui: tanpa batas.'
        : n === 0
          ? 'Kebijakan backdate diperbarui: hanya hari ini.'
          : `Kebijakan backdate diperbarui: maksimal ${n} hari ke belakang.`
    );
  });

  $('btnRunMigration').addEventListener('click', async () => {
    const beforeT = S.tasks.filter((x) => !x.activity_date || !x.start_date || !x.end_date).length;
    const beforeA = S.attendance.filter((x) => !x.activity_date || !x.start_date || !x.end_date).length;
    S.tasks = S.tasks.map(normalizeTaskRow);
    S.attendance = S.attendance.map(normalizeAttRow);
    saveLocalDB();

    if (mode === 'remote') {
      try {
        setSyncState('busy', 'Memigrasi data…');
        const res = await apiPost({ action: 'migrate' });
        S.v = res.v || S.v;
        setSyncState('ok');
        const m = res.migrated || {};
        toast(`Migrasi selesai di server & lokal (pekerjaan: ${m.tasks || 0}, kehadiran: ${m.attendance || 0}).`);
        render();
        return;
      } catch (err) {
        setSyncState('err');
        if (/Aksi tidak dikenal/i.test(String(err.message || ''))) {
          toast(`Data lokal sudah dinormalisasi. Deploy ulang Code.gs untuk migrasi kolom Google Sheets.`);
        } else {
          toast(err.message || 'Gagal menjalankan migrasi di server.', true);
        }
        render();
        return;
      }
    }
    render();
    toast(`Migrasi lokal selesai (${beforeT} pekerjaan, ${beforeA} kehadiran diperiksa/dilengkapi).`);
  });

  $('lfile').addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const im = new Image();
    im.onload = async () => {
      const c = document.createElement('canvas');
      const s = Math.min(1, 96 / Math.max(im.width, im.height));
      c.width = Math.round(im.width * s);
      c.height = Math.round(im.height * s);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      let url = c.toDataURL('image/png');
      if (url.length > 45000) url = c.toDataURL('image/jpeg', 0.8);
      if (url.length > 45000) {
        return toast('Logo terlalu kompleks. Gunakan gambar yang lebih sederhana.', true);
      }
      await putRow('settings', { key: 'logo', value: url });
      brand();
      toast('Logo perusahaan disimpan.');
    };
    im.src = URL.createObjectURL(f);
    e.target.value = '';
  });

  $('btnRmLogo').addEventListener('click', async () => {
    await putRow('settings', { key: 'logo', value: '' });
    brand();
    toast('Logo dihapus.');
  });

  $('btnAddMem').addEventListener('click', async () => {
    const n = $('nmem').value.trim();
    if (!n) return;
    if (S.members.some((m) => m.name.toLowerCase() === n.toLowerCase())) {
      return toast('Nama anggota sudah terdaftar.', true);
    }
    await putRow('members', { name: n, group: $('mgrp').value });
    $('nmem').value = '';
    toast('Anggota ditambahkan.');
  });

  $('btnAddGrp').addEventListener('click', async () => {
    const n = $('ngrp').value.trim();
    if (!n) return;
    if (S.groups.some((x) => x.name.toLowerCase() === n.toLowerCase())) {
      return toast('Kelompok sudah ada.', true);
    }
    await putRow('groups', { name: n });
    $('ngrp').value = '';
    toast('Kelompok ditambahkan.');
  });

  $('btnAddTyp').addEventListener('click', async () => {
    const n = $('ntyp').value.trim();
    if (!n) return;
    if (S.types.some((x) => x.name.toLowerCase() === n.toLowerCase())) {
      return toast('Jenis tugas sudah ada.', true);
    }
    await putRow('types', { name: n });
    $('ntyp').value = '';
    toast('Jenis tugas ditambahkan.');
  });

  $('newsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const date = $('newsDate').value || today();
    const cat = $('newsCat').value || 'n';
    const src = $('newsSrc').value.trim() || 'Tim';
    let url = $('newsUrl').value.trim();
    if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`;
    const text = $('newsText').value.trim();
    if (!text) return toast('Isi ringkasan berita terlebih dahulu.', true);

    S.news.unshift({ id: uid(), date, cat, src, url, text, ...stamp() });
    saveExtras();
    if (mode === 'remote') {
      await putRow('settings', { key: 'ecoNews', value: JSON.stringify(S.news).slice(0, 45000) });
    }
    saveLocalDB();
    $('newsText').value = '';
    $('newsSrc').value = '';
    $('newsUrl').value = '';
    ecoDirty = true;
    ecoSlidesCache = getEcoSlides();
    renderSettings();
    toast('Isu berhasil ditambahkan ke banner.');
  });

  $('chkShowArchive').addEventListener('change', () => {
    showArchiveInBanner = $('chkShowArchive').checked;
    saveExtras();
    ecoDirty = true;
    ecoSlidesCache = getEcoSlides();
    ecoIndex = 0;
    renderSettings();
  });

  $('btnSaveFeed').addEventListener('click', async () => {
    newsFeedUrl = $('newsFeedUrl').value.trim();
    saveExtras();
    if (mode === 'remote') {
      await putRow('settings', { key: 'newsFeedUrl', value: newsFeedUrl });
    }
    await loadNewsFeed();
    toast('URL sumber berita otomatis disimpan.');
  });

  $('btnBackup').addEventListener('click', downloadBackup);

  $('importFile').addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const d = parsed.data || parsed;
        if (!d || !Array.isArray(d.members) || !Array.isArray(d.tasks) || !Array.isArray(d.attendance)) {
          throw new Error('format');
        }
        const ok = await askConfirm(
          `Pulihkan ${d.tasks.length} pekerjaan, ${d.attendance.length} kehadiran, dan ${d.members.length} anggota dari file ini? Salinan data saat ini akan disimpan otomatis.`,
          'Pulihkan dari backup',
          'Pulihkan'
        );
        if (!ok) {
          e.target.value = '';
          return;
        }
        autoSnapshot('Sebelum pemulihan');
        const norm = normalizeImported(d);
        Object.assign(S, norm);
        if (norm.news.length) S.news = norm.news;
        if (norm.newsFeedUrl) newsFeedUrl = norm.newsFeedUrl;
        saveLocalDB(true);
        saveExtras();
        render();
        toast('Data berhasil dipulihkan dari file backup.');
      } catch {
        toast('File backup tidak valid. Gunakan file .json hasil unduhan aplikasi ini.', true);
      }
      e.target.value = '';
    };
    reader.readAsText(f);
  });

  window.addEventListener('resize', () => {
    M.moveNavSlider(document.querySelector('#navMain button.on'), true);
    const activeSeg = document.querySelector('.seg-btn[data-chart].on');
    if (activeSeg) M.moveSegSlider(activeSeg, true);
    if (LS.dw_user && page === 'dashboard') drawTaskChart();
    if (LS.dw_user && page === 'attendance') drawAttendanceChart();
    window.DWWeather?.onResize();
  });

  // Sticky navbar subtle scrolled state
  const onScrollTopbar = () => {
    const hdr = document.querySelector('.top');
    if (!hdr) return;
    hdr.classList.toggle('is-scrolled', window.scrollY > 14);
  };
  window.addEventListener('scroll', onScrollTopbar, { passive: true });
  onScrollTopbar();

  window.addEventListener('gmp-quota-exceeded', () => {
    const b = $('gmpQuotaBanner');
    if (b) b.classList.remove('hidden');
  });
  const qClose = $('gmpQuotaClose');
  if (qClose) {
    qClose.addEventListener('click', () => {
      const b = $('gmpQuotaBanner');
      if (b) b.classList.add('hidden');
    });
  }

  // ---- Init ----
  function init() {
    const t = today();
    ['tdate', 'adate', 'sdate', 'newsDate'].forEach((id) => {
      $(id).value = t;
    });
    $('tday').value = dn(t);
    $('fdateFrom').value = '';
    $('fdateTo').value = '';
    $('hdateFrom').value = '';
    $('hdateTo').value = '';
    $('amonth').value = t.slice(0, 7);
    applyDashPreset('7');
    $('rfrom').value = `${t.slice(0, 8)}01`;
    $('rto').value = t;

    M.bindInteractiveHover();
    brand();
    const initialTheme =
      LS.dw_theme || (window.matchMedia && matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light');
    applyTheme(initialTheme);

    readExtras();
    loadLocalDB();

    if (mode === 'local' && LS.dw_user) {
      setSyncState('local');
      enterApp();
    } else if (LS.dw_code) {
      (async () => {
        const ok = await loadData();
        if (ok) {
          if (LS.dw_user && memberNames().includes(LS.dw_user)) {
            enterApp();
          } else {
            delete LS.dw_user;
            showNameStep();
          }
        } else {
          $('login').classList.remove('hidden');
        }
      })();
    } else {
      $('login').classList.remove('hidden');
    }

    setInterval(() => {
      if (LS.dw_user && !document.hidden) loadNewsFeed();
    }, 18e5);
  }

  init();
})();
