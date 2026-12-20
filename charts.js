/* Daily Worker — Standardized Enterprise Chart.js Visualization Module
 * Seluruh agregasi, label sumbu, dan tooltip WAJIB mengacu pada activity_date (bukan created_at/updated_at).
 */
(() => {
  'use strict';

  const SEMANTIC = {
    Hadir: '#16a34a',
    Selesai: '#16a34a',
    Izin: '#d97706',
    Terlambat: '#f59e0b',
    Sakit: '#0ea5e9',
    'Tidak hadir': '#dc2626',
    Alpha: '#dc2626',
    'Dalam proses': '#2563eb',
    Lembur: '#2563eb',
    Target: '#2563eb',
    'Belum dikerjakan': '#64748b',
    'Worker Aktif': '#0d9488',
  };

  const SHIFT_HOURS = {
    '08.00 - 12.00': 4,
    '13.00 - 16.00': 3,
    'Sepanjang hari': 8,
  };

  const instances = new Map();
  const idFmt = new Intl.NumberFormat('id-ID');
  const pctFmt = (n) => `${Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;

  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const getActDate = (r) => (r && (r.activity_date || r.start_date || r.date)) || '';

  const shiftHours = (time) => SHIFT_HOURS[String(time || '').trim()] || 4;

  const shortDateLabel = (ymd) => {
    if (!ymd) return '';
    const d = new Date(`${ymd}T12:00:00`);
    if (Number.isNaN(d.getTime())) return ymd;
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
  };

  const longDateLabel = (ymd) => {
    if (!ymd) return '';
    const d = new Date(`${ymd}T12:00:00`);
    if (Number.isNaN(d.getTime())) return ymd;
    return d.toLocaleDateString('id-ID', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
  };

  function isDark() {
    return document.documentElement.dataset.theme === 'dark';
  }

  function themeTokens() {
    const cs = getComputedStyle(document.documentElement);
    const dark = isDark();
    return {
      dark,
      text: cs.getPropertyValue('--ink').trim() || (dark ? '#eef4f0' : '#0f1f16'),
      muted: cs.getPropertyValue('--muted').trim() || (dark ? '#93aba0' : '#52675b'),
      grid: dark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)',
      tooltipBg: dark ? 'rgba(15, 23, 42, 0.96)' : 'rgba(15, 23, 42, 0.94)',
      tooltipBorder: dark ? 'rgba(148, 163, 184, 0.25)' : 'rgba(255, 255, 255, 0.12)',
      font: '"Plus Jakarta Sans", system-ui, sans-serif',
      mono: '"JetBrains Mono", ui-monospace, monospace',
    };
  }

  function reducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function hexToRgba(hex, alpha) {
    const h = String(hex || '#16a34a').replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(full, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function makeGradient(ctx, color, height) {
    const grad = ctx.createLinearGradient(0, 0, 0, Math.max(160, height || 240));
    grad.addColorStop(0, hexToRgba(color, isDark() ? 0.30 : 0.22));
    grad.addColorStop(0.75, hexToRgba(color, 0.04));
    grad.addColorStop(1, hexToRgba(color, 0));
    return grad;
  }

  function destroyChart(key) {
    const old = instances.get(key);
    if (old) {
      old.destroy();
      instances.delete(key);
    }
  }

  function renderLegendBar(container, items, hiddenSet, onToggle) {
    if (!container) return;
    container.innerHTML = items
      .map((item) => {
        const isHidden = hiddenSet.has(item.key);
        return `
          <button type="button" class="cl-item ${isHidden ? 'is-off' : ''}" data-series="${esc(item.key)}" aria-pressed="${!isHidden}">
            <i class="cl-swatch" style="background:${esc(item.color)}"></i>
            <span>${esc(item.label)}</span>
          </button>`;
      })
      .join('');
    container.querySelectorAll('button[data-series]').forEach((btn) => {
      btn.addEventListener('click', () => onToggle(btn.dataset.series));
    });
  }

  function commonTooltipOptions(tk) {
    return {
      enabled: true,
      backgroundColor: tk.tooltipBg,
      borderColor: tk.tooltipBorder,
      borderWidth: 1,
      titleColor: '#f8fafc',
      bodyColor: '#e2e8f0',
      padding: 11,
      cornerRadius: 10,
      boxPadding: 5,
      usePointStyle: true,
      titleFont: { family: tk.font, size: 12, weight: '700' },
      bodyFont: { family: tk.mono, size: 11.5, weight: '500' },
      titleMarginBottom: 6,
    };
  }

  function buildDateAxis(from, to) {
    const out = [];
    if (!from || !to || to < from) return out;
    const cur = new Date(`${from}T12:00:00`);
    const end = new Date(`${to}T12:00:00`);
    let guard = 0;
    while (cur <= end && guard < 120) {
      const y = cur.getFullYear();
      const m = String(cur.getMonth() + 1).padStart(2, '0');
      const d = String(cur.getDate()).padStart(2, '0');
      out.push(`${y}-${m}-${d}`);
      cur.setDate(cur.getDate() + 1);
      guard++;
    }
    return out;
  }

  // ---- 1. Dashboard Trend Chart (Area/Line, gradient fill, hover markers) ----
  function renderTrendChart(opts) {
    const ChartLib = window.Chart;
    if (!ChartLib) return;
    const canvas = document.getElementById(opts.canvasId);
    const emptyEl = document.getElementById(opts.emptyId);
    const legendEl = document.getElementById(opts.legendId);
    if (!canvas) return;

    const tk = themeTokens();
    const dates = buildDateAxis(opts.from, opts.to);
    const mode = opts.mode || 'attendance'; // 'attendance' | 'tasks'
    const hiddenSet = opts.hiddenSet || new Set();
    const tasks = opts.tasks || [];
    const attendance = opts.attendance || [];

    const hasData =
      mode === 'attendance'
        ? dates.some((d) => attendance.some((a) => getActDate(a) === d) || tasks.some((t) => getActDate(t) === d))
        : dates.some((d) => tasks.some((t) => getActDate(t) === d));

    const ctx = canvas.getContext('2d');
    const seriesMeta =
      mode === 'attendance'
        ? [
            { key: 'Hadir', label: 'Hadir', color: SEMANTIC.Hadir },
            { key: 'Worker Aktif', label: 'Worker aktif', color: SEMANTIC['Worker Aktif'] },
            { key: 'Izin', label: 'Izin', color: SEMANTIC.Izin },
            { key: 'Tidak hadir', label: 'Tidak hadir', color: SEMANTIC['Tidak hadir'] },
          ]
        : [
            { key: 'Selesai', label: 'Selesai', color: SEMANTIC.Selesai },
            { key: 'Dalam proses', label: 'Dalam proses', color: SEMANTIC['Dalam proses'] },
            { key: 'Belum dikerjakan', label: 'Belum dikerjakan', color: SEMANTIC['Belum dikerjakan'] },
          ];

    renderLegendBar(legendEl, seriesMeta, hiddenSet, (key) => {
      if (hiddenSet.has(key)) hiddenSet.delete(key);
      else hiddenSet.add(key);
      if (opts.onLegendChange) opts.onLegendChange();
    });

    if (!dates.length || !hasData) {
      destroyChart(opts.canvasId);
      canvas.classList.add('hidden');
      if (emptyEl) emptyEl.classList.remove('hidden');
      return;
    }

    canvas.classList.remove('hidden');
    if (emptyEl) emptyEl.classList.add('hidden');

    const labels = dates.map(shortDateLabel);
    const h = canvas.parentElement ? canvas.parentElement.clientHeight : 250;

    const datasets = seriesMeta.map((s) => {
      const data = dates.map((d) => {
        if (mode === 'attendance') {
          if (s.key === 'Worker Aktif') {
            const pics = new Set(tasks.filter((t) => getActDate(t) === d).map((t) => t.pic));
            attendance.filter((a) => getActDate(a) === d && a.status === 'Hadir').forEach((a) => pics.add(a.member));
            return pics.size;
          }
          return attendance.filter((a) => getActDate(a) === d && a.status === s.key).length;
        }
        return tasks.filter((t) => getActDate(t) === d && t.status === s.key).length;
      });
      const fillPrimary = s.key === 'Hadir' || s.key === 'Selesai' || s.key === 'Worker Aktif';
      return {
        label: s.label,
        data,
        hidden: hiddenSet.has(s.key),
        borderColor: s.color,
        backgroundColor: fillPrimary ? makeGradient(ctx, s.color, h) : hexToRgba(s.color, 0.08),
        borderWidth: s.key === 'Hadir' || s.key === 'Selesai' ? 2.4 : 2,
        fill: fillPrimary,
        tension: 0.34,
        pointRadius: dates.length <= 14 ? 3 : 0,
        pointHoverRadius: 5.5,
        pointHoverBackgroundColor: s.color,
        pointHoverBorderColor: tk.dark ? '#0f172a' : '#ffffff',
        pointHoverBorderWidth: 2,
        borderDash: s.key === 'Worker Aktif' ? [5, 4] : [],
      };
    });

    const dailyTotals = dates.map((d) => {
      if (mode === 'attendance') {
        return attendance.filter((a) => getActDate(a) === d).length;
      }
      return tasks.filter((t) => getActDate(t) === d).length;
    });

    destroyChart(opts.canvasId);
    const chart = new ChartLib(ctx, {
      type: 'line',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: reducedMotion() ? false : { duration: 420, easing: 'easeOutQuart' },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...commonTooltipOptions(tk),
            callbacks: {
              title: (items) => (items.length ? `${longDateLabel(dates[items[0].dataIndex])}` : ''),
              label: (item) => {
                const v = Number(item.parsed.y || 0);
                const tot = dailyTotals[item.dataIndex] || 0;
                const isWorker = mode === 'attendance' && item.dataset.label === 'Worker aktif';
                if (isWorker || !tot) return ` ${item.dataset.label}: ${idFmt.format(v)}`;
                return ` ${item.dataset.label}: ${idFmt.format(v)} (${pctFmt((v / tot) * 100)})`;
              },
              afterBody: (items) => {
                if (!items.length) return '';
                const tot = dailyTotals[items[0].dataIndex] || 0;
                return tot
                  ? `\nTotal ${mode === 'attendance' ? 'absensi' : 'tugas'}: ${idFmt.format(tot)}`
                  : '';
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { color: tk.grid },
            ticks: {
              color: tk.muted,
              font: { family: tk.mono, size: 11 },
              maxRotation: 0,
              autoSkip: true,
              maxTicksLimit: 10,
            },
          },
          y: {
            beginAtZero: true,
            grid: { color: tk.grid },
            border: { display: false },
            ticks: {
              color: tk.muted,
              precision: 0,
              font: { family: tk.mono, size: 11 },
              callback: (v) => idFmt.format(v),
            },
          },
        },
      },
    });
    instances.set(opts.canvasId, chart);
  }

  // ---- 2. Attendance Composition Stacked Horizontal Bar (Direct % + count labels) ----
  function renderComposition(containerId, attendance, opts = {}) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const rows = Array.isArray(attendance) ? attendance : [];
    const total = rows.length;

    const baseOrder = ['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Tidak hadir', 'Alpha', 'Lembur'];
    const foundExtra = new Set();
    rows.forEach((a) => {
      if (a.status && !baseOrder.includes(a.status)) foundExtra.add(a.status);
    });
    const activeStatuses = baseOrder.filter(
      (s) => ['Hadir', 'Izin', 'Sakit', 'Tidak hadir'].includes(s) || rows.some((a) => a.status === s)
    );
    [...foundExtra].forEach((s) => activeStatuses.push(s));

    if (!total) {
      el.innerHTML = `<div class="chart-empty compact"><strong>Belum ada catatan absensi</strong><span>Catat kehadiran pada rentang tanggal aktivitas terpilih.</span></div>`;
      return;
    }

    const items = activeStatuses.map((status) => {
      const count = rows.filter((a) => a.status === status).length;
      const pct = (count / total) * 100;
      const color = SEMANTIC[status] || '#64748b';
      return { status, count, pct, color };
    });

    const segments = items
      .filter((i) => i.count > 0)
      .map((i) => {
        const showInline = i.pct >= 13;
        return `
          <div class="comp-seg" style="width:${i.pct.toFixed(2)}%;background:${esc(i.color)}"
               title="${esc(i.status)}: ${idFmt.format(i.count)} catatan (${pctFmt(i.pct)})">
            ${showInline ? `<span>${Math.round(i.pct)}%</span>` : ''}
          </div>`;
      })
      .join('');

    const compact = Boolean(opts.compact);
    const listHtml = compact
      ? `<div class="comp-legend-inline">${items
          .map(
            (i) => `
            <span class="comp-li">
              <i style="background:${esc(i.color)}"></i>
              <span>${esc(i.status)}</span>
              <strong class="mono">${idFmt.format(i.count)} (${pctFmt(i.pct)})</strong>
            </span>`
          )
          .join('')}</div>`
      : `<div class="comp-rows">${items
          .map(
            (i) => `
            <div class="comp-row">
              <div class="comp-row-label">
                <i style="background:${esc(i.color)}"></i>
                <span>${esc(i.status)}</span>
              </div>
              <div class="comp-row-track">
                <div class="comp-row-fill" style="width:${i.pct.toFixed(1)}%;background:${esc(i.color)}"></div>
              </div>
              <div class="comp-row-val mono">
                <strong>${idFmt.format(i.count)}</strong>
                <span>${pctFmt(i.pct)}</span>
              </div>
            </div>`
          )
          .join('')}</div>`;

    el.innerHTML = `
      <div class="comp-stack" role="img" aria-label="Komposisi status absensi dari ${total} catatan">
        ${segments}
      </div>
      ${listHtml}
    `;
  }

  // ---- 3. Horizontal Bar Comparison Chart (Kelompok / Shift, sorted descending) ----
  function renderCompareChart(opts) {
    const ChartLib = window.Chart;
    if (!ChartLib) return;
    const canvas = document.getElementById(opts.canvasId);
    const emptyEl = document.getElementById(opts.emptyId);
    if (!canvas) return;

    const tk = themeTokens();
    const tasks = opts.tasks || [];
    const mode = opts.mode || 'group'; // 'group' | 'shift'

    if (!tasks.length) {
      destroyChart(opts.canvasId);
      canvas.classList.add('hidden');
      if (emptyEl) emptyEl.classList.remove('hidden');
      return;
    }

    canvas.classList.remove('hidden');
    if (emptyEl) emptyEl.classList.add('hidden');

    const map = new Map();
    tasks.forEach((t) => {
      const key =
        mode === 'shift'
          ? t.time || 'Lainnya'
          : (t.group && String(t.group).trim()) || 'Tanpa kelompok';
      const entry = map.get(key) || { key, total: 0, done: 0, wip: 0, hours: 0 };
      entry.total++;
      if (t.status === 'Selesai') entry.done++;
      else if (t.status === 'Dalam proses') entry.wip++;
      entry.hours += shiftHours(t.time);
      map.set(key, entry);
    });

    const sorted = [...map.values()].sort((a, b) => b.total - a.total || b.hours - a.hours);
    const totalAll = sorted.reduce((acc, x) => acc + x.total, 0) || 1;
    const labels = sorted.map((x) => x.key);
    const ctx = canvas.getContext('2d');

    destroyChart(opts.canvasId);
    const chart = new ChartLib(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Selesai',
            data: sorted.map((x) => x.done),
            backgroundColor: SEMANTIC.Selesai,
            borderRadius: 4,
            barThickness: Math.min(26, Math.max(14, Math.floor(180 / Math.max(1, sorted.length)))),
          },
          {
            label: 'Dalam proses',
            data: sorted.map((x) => x.wip),
            backgroundColor: SEMANTIC['Dalam proses'],
            borderRadius: 4,
            barThickness: Math.min(26, Math.max(14, Math.floor(180 / Math.max(1, sorted.length)))),
          },
          {
            label: 'Belum dikerjakan',
            data: sorted.map((x) => x.total - x.done - x.wip),
            backgroundColor: SEMANTIC['Belum dikerjakan'],
            borderRadius: 4,
            barThickness: Math.min(26, Math.max(14, Math.floor(180 / Math.max(1, sorted.length)))),
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: reducedMotion() ? false : { duration: 400, easing: 'easeOutQuart' },
        plugins: {
          legend: {
            display: true,
            position: 'bottom',
            align: 'start',
            labels: {
              color: tk.muted,
              boxWidth: 10,
              boxHeight: 10,
              usePointStyle: true,
              pointStyle: 'rectRounded',
              font: { family: tk.font, size: 11.5, weight: '600' },
              padding: 12,
            },
          },
          tooltip: {
            ...commonTooltipOptions(tk),
            callbacks: {
              title: (items) => {
                if (!items.length) return '';
                const row = sorted[items[0].dataIndex];
                return `${row.key} · ${idFmt.format(row.hours)} jam`;
              },
              label: (item) => {
                const row = sorted[item.dataIndex];
                const v = Number(item.parsed.x || 0);
                return ` ${item.dataset.label}: ${idFmt.format(v)} (${pctFmt((v / Math.max(1, row.total)) * 100)})`;
              },
              afterBody: (items) => {
                if (!items.length) return '';
                const row = sorted[items[0].dataIndex];
                return `\nTotal tugas: ${idFmt.format(row.total)} (${pctFmt((row.total / totalAll) * 100)} dari periode)`;
              },
            },
          },
        },
        scales: {
          x: {
            stacked: true,
            beginAtZero: true,
            grid: { color: tk.grid },
            border: { display: false },
            ticks: {
              color: tk.muted,
              precision: 0,
              font: { family: tk.mono, size: 11 },
              callback: (v) => idFmt.format(v),
            },
          },
          y: {
            stacked: true,
            grid: { display: false },
            border: { color: tk.grid },
            ticks: {
              color: tk.text,
              font: { family: tk.font, size: 12, weight: '600' },
            },
          },
        },
      },
    });
    instances.set(opts.canvasId, chart);
  }

  // ---- 4. Monthly Attendance Trend Chart (Line/Area OR Stacked Bar) ----
  function renderAttendanceChart(opts) {
    const ChartLib = window.Chart;
    if (!ChartLib) return;
    const canvas = document.getElementById(opts.canvasId);
    const emptyEl = document.getElementById(opts.emptyId);
    const legendEl = document.getElementById(opts.legendId);
    if (!canvas) return;

    const tk = themeTokens();
    const month = opts.month;
    const type = opts.type || 'line'; // 'line' | 'bar'
    const attendance = opts.attendance || [];
    const hiddenSet = opts.hiddenSet || new Set();

    const seriesMeta = [
      { key: 'Hadir', label: 'Hadir', color: SEMANTIC.Hadir },
      { key: 'Izin', label: 'Izin', color: SEMANTIC.Izin },
      { key: 'Sakit', label: 'Sakit', color: SEMANTIC.Sakit },
      { key: 'Tidak hadir', label: 'Tidak hadir', color: SEMANTIC['Tidak hadir'] },
    ];

    renderLegendBar(legendEl, seriesMeta, hiddenSet, (key) => {
      if (hiddenSet.has(key)) hiddenSet.delete(key);
      else hiddenSet.add(key);
      if (opts.onLegendChange) opts.onLegendChange();
    });

    const grouped = {};
    attendance
      .filter((a) => getActDate(a).startsWith(month))
      .forEach((a) => {
        const d = getActDate(a);
        if (!grouped[d]) {
          grouped[d] = { Hadir: 0, Izin: 0, Sakit: 0, 'Tidak hadir': 0, total: 0 };
        }
        if (grouped[d][a.status] !== undefined) {
          grouped[d][a.status]++;
          grouped[d].total++;
        }
      });

    const dates = Object.keys(grouped).sort();
    if (!dates.length) {
      destroyChart(opts.canvasId);
      canvas.classList.add('hidden');
      if (emptyEl) emptyEl.classList.remove('hidden');
      return;
    }

    canvas.classList.remove('hidden');
    if (emptyEl) emptyEl.classList.add('hidden');

    const ctx = canvas.getContext('2d');
    const h = canvas.parentElement ? canvas.parentElement.clientHeight : 280;
    const labels = dates.map((d) => String(Number(d.slice(8, 10))));

    const datasets = seriesMeta.map((s) => {
      const counts = dates.map((d) => grouped[d][s.key]);
      const percents = dates.map((d) => (grouped[d].total ? (grouped[d][s.key] / grouped[d].total) * 100 : 0));
      if (type === 'bar') {
        return {
          label: s.label,
          data: percents,
          _counts: counts,
          hidden: hiddenSet.has(s.key),
          backgroundColor: s.color,
          borderRadius: 3,
          borderSkipped: false,
        };
      }
      const isPrimary = s.key === 'Hadir';
      return {
        label: s.label,
        data: percents,
        _counts: counts,
        hidden: hiddenSet.has(s.key),
        borderColor: s.color,
        backgroundColor: isPrimary ? makeGradient(ctx, s.color, h) : hexToRgba(s.color, 0.05),
        fill: isPrimary,
        borderWidth: isPrimary ? 2.5 : 2,
        tension: 0.3,
        pointRadius: dates.length <= 18 ? 3.5 : 2,
        pointHoverRadius: 6,
        pointHoverBackgroundColor: s.color,
        pointHoverBorderColor: tk.dark ? '#0f172a' : '#ffffff',
        pointHoverBorderWidth: 2,
      };
    });

    destroyChart(opts.canvasId);
    const chart = new ChartLib(ctx, {
      type: type === 'bar' ? 'bar' : 'line',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: reducedMotion() ? false : { duration: 400, easing: 'easeOutQuart' },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...commonTooltipOptions(tk),
            callbacks: {
              title: (items) => (items.length ? longDateLabel(dates[items[0].dataIndex]) : ''),
              label: (item) => {
                const idx = item.dataIndex;
                const count = item.dataset._counts[idx] || 0;
                const pct = Number(item.parsed.y || 0);
                return ` ${item.dataset.label}: ${idFmt.format(count)} org (${pctFmt(pct)})`;
              },
              afterBody: (items) => {
                if (!items.length) return '';
                const d = dates[items[0].dataIndex];
                return `\nTotal catatan: ${idFmt.format(grouped[d].total)}`;
              },
            },
          },
        },
        scales: {
          x: {
            stacked: type === 'bar',
            grid: { display: false },
            border: { color: tk.grid },
            ticks: {
              color: tk.muted,
              font: { family: tk.mono, size: 11 },
              maxRotation: 0,
            },
          },
          y: {
            stacked: type === 'bar',
            beginAtZero: true,
            max: 100,
            grid: { color: tk.grid },
            border: { display: false },
            ticks: {
              color: tk.muted,
              stepSize: 20,
              font: { family: tk.mono, size: 11 },
              callback: (v) => `${v}%`,
            },
          },
        },
      },
    });
    instances.set(opts.canvasId, chart);
  }

  function destroyAll() {
    instances.forEach((c) => c.destroy());
    instances.clear();
  }

  window.DWCharts = {
    SEMANTIC,
    SHIFT_HOURS,
    shiftHours,
    buildDateAxis,
    renderTrendChart,
    renderCompareChart,
    renderComposition,
    renderAttendanceChart,
    destroyAll,
  };
})();
