/* Daily Worker — Operational Daily & Weekly Schedule Module
 * Seluruh grid, header tanggal, grouping, dan filter WAJIB mengacu pada activity_date.
 */
(() => {
  'use strict';

  const SHIFT_DEFS = [
    { key: '08.00 - 12.00', label: 'Shift Pagi', range: '08:00 – 12:00', startMin: 480, endMin: 720, cls: 'pagi', hours: 4 },
    { key: '13.00 - 16.00', label: 'Shift Siang', range: '13:00 – 16:00', startMin: 780, endMin: 960, cls: 'siang', hours: 3 },
    { key: 'Sepanjang hari', label: 'Sepanjang hari', range: '08:00 – 16:00', startMin: 480, endMin: 960, cls: 'full', hours: 8 },
  ];

  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const ymd = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const getActDate = (r) => (r && (r.activity_date || r.start_date || r.date)) || '';

  const shiftInfo = (time) =>
    SHIFT_DEFS.find((s) => s.key === String(time || '').trim()) || {
      key: String(time || 'Lainnya'),
      label: String(time || 'Lainnya'),
      range: String(time || '-'),
      startMin: 480,
      endMin: 960,
      cls: 'full',
      hours: 4,
    };

  const fmtDayShort = (dStr) =>
    new Date(`${dStr}T12:00:00`).toLocaleDateString('id-ID', { weekday: 'short' });
  const fmtDateShort = (dStr) =>
    new Date(`${dStr}T12:00:00`).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
  const fmtDateLong = (dStr) =>
    new Date(`${dStr}T12:00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });

  const diffDays = (a, b) => {
    const da = new Date(`${a}T12:00:00`).getTime();
    const db = new Date(`${b}T12:00:00`).getTime();
    return Math.round((db - da) / 864e5);
  };

  const ymdFromIso = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '' : ymd(d);
  };

  function isBackdated(row) {
    const ad = getActDate(row);
    const createdDay = ymdFromIso(row.created_at || row.at);
    if (!ad || !createdDay) return false;
    return ad < createdDay;
  }

  function isMultiDay(row) {
    const s = row.start_date || getActDate(row);
    const e = row.end_date || s;
    return Boolean(s && e && e > s);
  }

  function timesOverlap(t1, t2) {
    const a = String(t1 || '').trim();
    const b = String(t2 || '').trim();
    if (!a || !b) return false;
    if (a === b) return true;
    return a === 'Sepanjang hari' || b === 'Sepanjang hari';
  }

  function detectConflicts(tasks) {
    const conflictIds = new Set();
    const byDayPic = new Map();
    tasks.forEach((t) => {
      const k = `${getActDate(t)}|${String(t.pic || '').trim().toLowerCase()}`;
      if (!byDayPic.has(k)) byDayPic.set(k, []);
      byDayPic.get(k).push(t);
    });
    byDayPic.forEach((list) => {
      if (list.length < 2) return;
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          if (timesOverlap(list[i].time, list[j].time)) {
            conflictIds.add(list[i].id);
            conflictIds.add(list[j].id);
          }
        }
      }
    });
    return conflictIds;
  }

  function weekDates(anchorDate) {
    const base = new Date(`${anchorDate}T12:00:00`);
    const offset = (base.getDay() + 6) % 7; // Senin = 0
    base.setDate(base.getDate() - offset);
    const days = [];
    for (let i = 0; i < 7; i++) {
      const cur = new Date(base);
      cur.setDate(base.getDate() + i);
      const key = ymd(cur);
      const dow = cur.getDay();
      days.push({
        date: key,
        weekday: fmtDayShort(key),
        label: fmtDateShort(key),
        isWeekend: dow === 0 || dow === 6,
      });
    }
    return days;
  }

  function attBadgeCls(status) {
    if (status === 'Hadir') return 'hadir';
    if (status === 'Izin') return 'izin';
    if (status === 'Sakit') return 'sakit';
    if (status === 'Tidak hadir' || status === 'Alpha') return 'absen';
    return 'none';
  }

  function matchFilters(item, isTask, ctx, conflictIds) {
    const q = (ctx.search || '').trim().toLowerCase();
    const grp = ctx.group || '';
    const st = ctx.status || '';

    const workerName = isTask ? item.pic : item.member;
    const itemGroup = isTask ? item.group : ctx.memberGroupMap.get(workerName) || '';

    if (grp && itemGroup !== grp) return false;
    if (q) {
      const hay = isTask
        ? `${item.pic} ${item.group} ${item.desc} ${item.type} ${item.result}`
        : `${item.member} ${itemGroup} ${item.status} ${item.note}`;
      if (!hay.toLowerCase().includes(q)) return false;
    }
    if (st) {
      if (st === '__backdate__') return isBackdated(item);
      if (st === '__conflict__') return isTask && conflictIds.has(item.id);
      return item.status === st;
    }
    return true;
  }

  function buildMetaFlags(task, conflictIds) {
    const flags = [];
    if (isBackdated(task)) flags.push('<span class="sf-flag sf-backdate">Backdate</span>');
    if (isMultiDay(task)) {
      const s = task.start_date || getActDate(task);
      const e = task.end_date || s;
      flags.push(`<span class="sf-flag sf-range">${diffDays(s, e) + 1} hr</span>`);
    }
    if (conflictIds.has(task.id)) flags.push('<span class="sf-flag sf-conflict">Bentrok</span>');
    return flags.join('');
  }

  function renderDaily(opts) {
    const { selectedDate, todayStr, tasks, attendance, members, groups, search, group, status } = opts;
    const memberGroupMap = new Map(members.map((m) => [m.name, m.group || 'Tanpa kelompok']));
    const conflictIds = detectConflicts(tasks);
    const filterCtx = { search, group, status, memberGroupMap };

    const dayTasks = tasks
      .filter((t) => getActDate(t) === selectedDate)
      .filter((t) => matchFilters(t, true, filterCtx, conflictIds));
    const dayAtt = attendance.filter((a) => getActDate(a) === selectedDate);
    const attByMember = new Map(dayAtt.map((a) => [a.member, a]));

    // 1. Group/Team capacity strip
    const teamStripEl = document.getElementById('schedTeamSummary');
    if (teamStripEl) {
      const groupList = [...new Set([...groups.map((g) => g.name), ...members.map((m) => m.group || 'Tanpa kelompok')])];
      const filteredGroups = group ? groupList.filter((g) => g === group) : groupList;

      teamStripEl.innerHTML = filteredGroups.length
        ? filteredGroups
            .map((gName) => {
              const teamMembers = members.filter((m) => (m.group || 'Tanpa kelompok') === gName);
              const totalMem = teamMembers.length;
              const hadirCount = teamMembers.filter((m) => {
                const a = attByMember.get(m.name);
                return a && a.status === 'Hadir';
              }).length;
              const teamTasks = dayTasks.filter((t) => (t.group || memberGroupMap.get(t.pic) || 'Tanpa kelompok') === gName);
              const teamHours = teamTasks.reduce((acc, t) => acc + shiftInfo(t.time).hours, 0);
              const ratio = totalMem ? Math.round((hadirCount / totalMem) * 100) : 0;
              return `
                <div class="sched-team-card">
                  <div class="stc-top">
                    <strong class="stc-name">${esc(gName)}</strong>
                    <span class="stc-ratio mono">${hadirCount}/${totalMem} hadir</span>
                  </div>
                  <div class="stc-track"><div class="stc-fill" style="width:${ratio}%"></div></div>
                  <span class="stc-meta mono">${teamTasks.length} tugas · ${teamHours} jam terjadwal</span>
                </div>`;
            })
            .join('')
        : '<div class="muted small-text">Belum ada kelompok terdaftar.</div>';
    }

    // 2. Meta heading
    const metaEl = document.getElementById('schedDailyMeta');
    const totalHours = dayTasks.reduce((acc, t) => acc + shiftInfo(t.time).hours, 0);
    const conflictCount = dayTasks.filter((t) => conflictIds.has(t.id)).length;
    if (metaEl) {
      metaEl.textContent =
        `${fmtDateLong(selectedDate)} · ${dayTasks.length} tugas · ${totalHours} jam` +
        (conflictCount ? ` · ${conflictCount} jadwal bentrok` : '');
    }

    // 3. Shift/Hour Timeline with live "Sekarang" marker
    const host = document.getElementById('sd');
    if (!host) return;

    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const isToday = selectedDate === todayStr;
    const nowLabel = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const shiftBlocks = SHIFT_DEFS.map((slot) => {
      const slotTasks = dayTasks
        .filter((t) => t.time === slot.key)
        .sort((a, b) => a.pic.localeCompare(b.pic));
      const slotActiveNow = isToday && nowMin >= slot.startMin && nowMin < slot.endMin;
      const pctNow = slotActiveNow
        ? Math.min(100, Math.max(0, ((nowMin - slot.startMin) / (slot.endMin - slot.startMin)) * 100))
        : 0;

      const cardsHtml = slotTasks.length
        ? slotTasks
            .map((t) => {
              const att = attByMember.get(t.pic);
              const attLabel = att ? att.status : 'Belum absen';
              const attCls = att ? attBadgeCls(att.status) : 'none';
              const isConflict = conflictIds.has(t.id);
              const flags = buildMetaFlags(t, conflictIds);
              return `
                <article class="st-card ${isConflict ? 'has-conflict' : ''}">
                  <div class="st-card-main">
                    <div class="st-card-head">
                      <span class="st-shift-mark sw-${slot.cls}" aria-hidden="true"></span>
                      <strong class="st-pic">${esc(t.pic)}</strong>
                      <span class="meta-sep">·</span>
                      <span class="st-grp">${esc(t.group || memberGroupMap.get(t.pic) || 'Tanpa kelompok')}</span>
                      ${flags}
                    </div>
                    <p class="st-desc">${esc(t.desc)}</p>
                    <div class="st-sub">
                      <span>${esc(t.type || 'Tugas')}</span>
                      <span class="meta-sep">·</span>
                      <span>Status: <strong>${esc(t.status)}</strong></span>
                      <span class="meta-sep">·</span>
                      <span class="st-att-${attCls}">Absen: ${esc(attLabel)}</span>
                    </div>
                  </div>
                  <div class="st-card-actions no-print">
                    <button type="button" class="btn ghost sm" data-action="edit-task" data-id="${esc(t.id)}">Edit</button>
                    <button type="button" class="btn ghost sm" data-sched-att="${esc(t.pic)}" data-sched-date="${esc(selectedDate)}" data-sched-att-id="${esc(att ? att.id : '')}">
                      ${att ? 'Ubah absen' : 'Catat absen'}
                    </button>
                  </div>
                </article>`;
            })
            .join('')
        : `<div class="st-empty-slot">Tidak ada penugasan pada ${esc(slot.label)}.</div>`;

      const nowIndicator = slotActiveNow
        ? `<div class="st-now-line" style="top:${pctNow.toFixed(1)}%" aria-label="Waktu sekarang ${nowLabel}"><span>Sekarang ${nowLabel}</span></div>`
        : '';

      return `
        <section class="st-slot">
          <div class="st-slot-rail">
            <strong class="st-slot-title">${esc(slot.label)}</strong>
            <span class="st-slot-time mono">${esc(slot.range)}</span>
            <span class="st-slot-count mono">${slotTasks.length} tugas</span>
          </div>
          <div class="st-slot-body">
            ${nowIndicator}
            ${cardsHtml}
          </div>
        </section>`;
    }).join('');

    if (!dayTasks.length && (search || group || status)) {
      host.innerHTML = `<div class="empty">Tidak ada jadwal yang sesuai filter pada ${esc(fmtDateLong(selectedDate))}.</div>`;
    } else if (!dayTasks.length) {
      host.innerHTML = `
        <div class="empty">
          Belum ada penugasan pada ${esc(fmtDateLong(selectedDate))}.<br>
          <button type="button" class="btn primary sm" data-sched-add-date="${esc(selectedDate)}" style="margin-top:10px">Tambah tugas di tanggal ini</button>
        </div>`;
    } else {
      host.innerHTML = shiftBlocks;
    }
  }

  function renderWeekly(opts) {
    const { selectedDate, todayStr, tasks, attendance, members, search, group, status } = opts;
    const days = weekDates(selectedDate);
    const memberGroupMap = new Map(members.map((m) => [m.name, m.group || 'Tanpa kelompok']));
    const conflictIds = detectConflicts(tasks);
    const filterCtx = { search, group, status, memberGroupMap };

    const metaEl = document.getElementById('schedWeeklyMeta');
    if (metaEl) {
      metaEl.textContent = `${days[0].label} – ${days[6].label} (${days[0].date.slice(0, 4)}) · Mengacu pada tanggal aktivitas (activity_date)`;
    }

    const q = (search || '').trim().toLowerCase();
    const visibleMembers = members
      .filter((m) => {
        const mGrp = m.group || 'Tanpa kelompok';
        if (group && mGrp !== group) return false;
        const memberHasMatchingTask = tasks.some(
          (t) =>
            days.some((d) => d.date === getActDate(t)) &&
            t.pic === m.name &&
            matchFilters(t, true, filterCtx, conflictIds)
        );
        const memberHasMatchingAtt = attendance.some(
          (a) =>
            days.some((d) => d.date === getActDate(a)) &&
            a.member === m.name &&
            matchFilters(a, false, filterCtx, conflictIds)
        );
        if (status && !memberHasMatchingTask && !memberHasMatchingAtt) return false;
        if (q && !m.name.toLowerCase().includes(q) && !mGrp.toLowerCase().includes(q) && !memberHasMatchingTask && !memberHasMatchingAtt) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (a.group || 'ZZZ').localeCompare(b.group || 'ZZZ') || a.name.localeCompare(b.name));

    const desktopHost = document.getElementById('sw');
    const mobileHost = document.getElementById('swMobile');
    if (!desktopHost || !mobileHost) return;

    if (!visibleMembers.length) {
      const emptyMsg = '<div class="empty">Tidak ada worker atau jadwal yang sesuai filter pada minggu ini.</div>';
      desktopHost.innerHTML = emptyMsg;
      mobileHost.innerHTML = emptyMsg;
      return;
    }

    // Desktop sticky matrix table
    const theadCols = days
      .map(
        (d) => `
        <th scope="col" class="smx-day-th ${d.isWeekend ? 'is-weekend' : ''} ${d.date === todayStr ? 'is-today' : ''} ${d.date === selectedDate ? 'is-selected' : ''}" data-day="${esc(d.date)}">
          <span class="smx-wd">${esc(d.weekday)}</span>
          <span class="smx-dt mono">${esc(d.label)}</span>
        </th>`
      )
      .join('');

    const tbodyRows = visibleMembers
      .map((m) => {
        const mGrp = m.group || 'Tanpa kelompok';
        let weekDaysActive = 0;
        let weekHours = 0;
        let weekHadir = 0;

        const dayCells = days
          .map((d) => {
            const cTasks = tasks.filter((t) => getActDate(t) === d.date && t.pic === m.name);
            const cAtt = attendance.find((a) => getActDate(a) === d.date && a.member === m.name);
            const hasConflict = cTasks.some((t) => conflictIds.has(t.id));
            const hasBackdate = cTasks.some(isBackdated) || (cAtt && isBackdated(cAtt));
            const hasRange = cTasks.some(isMultiDay) || (cAtt && isMultiDay(cAtt));

            if (cTasks.length || (cAtt && cAtt.status === 'Hadir')) weekDaysActive++;
            weekHours += cTasks.reduce((acc, t) => acc + shiftInfo(t.time).hours, 0);
            if (cAtt && cAtt.status === 'Hadir') weekHadir++;

            const attCls = cAtt ? attBadgeCls(cAtt.status) : 'none';
            const primaryShift = cTasks.length ? shiftInfo(cTasks[0].time) : null;

            const tipPayload = JSON.stringify({
              name: m.name,
              group: mGrp,
              date: d.date,
              dateLabel: fmtDateLong(d.date),
              att: cAtt ? { status: cAtt.status, note: cAtt.note, backdate: isBackdated(cAtt), range: isMultiDay(cAtt) ? `${cAtt.start_date} – ${cAtt.end_date}` : '' } : null,
              tasks: cTasks.map((t) => ({
                time: t.time,
                desc: t.desc,
                status: t.status,
                backdate: isBackdated(t),
                conflict: conflictIds.has(t.id),
                range: isMultiDay(t) ? `${t.start_date} – ${t.end_date}` : '',
              })),
            });

            const cellStateCls = [
              'smx-cell',
              d.isWeekend ? 'is-weekend' : '',
              d.date === todayStr ? 'is-today' : '',
              hasConflict ? 'has-conflict' : '',
              hasBackdate ? 'has-backdate' : '',
              hasRange ? 'has-range' : '',
            ].filter(Boolean).join(' ');

            if (!cTasks.length && !cAtt) {
              return `
                <td class="${cellStateCls}" data-sched-tip="${esc(tipPayload)}">
                  <button type="button" class="smx-empty-btn" data-sched-add-date="${esc(d.date)}" data-sched-add-pic="${esc(m.name)}" title="Tambah jadwal ${esc(m.name)} (${esc(d.label)})">
                    <span>+</span>
                  </button>
                </td>`;
            }

            const chips = cTasks
              .slice(0, 2)
              .map((t) => {
                const si = shiftInfo(t.time);
                const cf = conflictIds.has(t.id);
                return `
                  <span class="smx-chip sw-${si.cls} ${cf ? 'is-conflict' : ''}">
                    <b>${esc(si.label)}</b>
                    <span class="smx-chip-tx">${esc(t.desc)}</span>
                  </span>`;
              })
              .join('');

            const moreHtml = cTasks.length > 2 ? `<span class="smx-more mono">+${cTasks.length - 2} tugas</span>` : '';
            const flagsHtml = [
              hasBackdate ? '<span class="smx-dot-flag bd" title="Backdate">B</span>' : '',
              hasRange ? '<span class="smx-dot-flag rg" title="Rentang multi-hari">R</span>' : '',
              hasConflict ? '<span class="smx-dot-flag cf" title="Konflik / Bentrok">!</span>' : '',
            ].join('');

            return `
              <td class="${cellStateCls}" data-sched-tip="${esc(tipPayload)}">
                <button type="button" class="smx-cell-btn"
                  data-sched-cell-action="${cTasks.length ? 'task' : 'att'}"
                  data-sched-id="${esc(cTasks.length ? cTasks[0].id : (cAtt ? cAtt.id : ''))}"
                  data-sched-date="${esc(d.date)}"
                  data-sched-pic="${esc(m.name)}">
                  <div class="smx-cell-top">
                    <span class="smx-att st-att-${attCls}">${esc(cAtt ? cAtt.status : (primaryShift ? 'Tugas' : '-'))}</span>
                    <span class="smx-flags">${flagsHtml}</span>
                  </div>
                  ${chips}
                  ${moreHtml}
                </button>
              </td>`;
          })
          .join('');

        return `
          <tr>
            <th scope="row" class="smx-worker-th sticky-col">
              <strong>${esc(m.name)}</strong>
              <small>${esc(mGrp)}</small>
            </th>
            ${dayCells}
            <td class="smx-total-td">
              <strong class="mono">${weekDaysActive} hr</strong>
              <span class="mono">${weekHours} jam</span>
              <small class="mono">${weekHadir} hadir</small>
            </td>
          </tr>`;
      })
      .join('');

    desktopHost.innerHTML = `
      <table class="smx-table">
        <thead>
          <tr>
            <th scope="col" class="smx-corner sticky-col">Worker / Tim</th>
            ${theadCols}
            <th scope="col" class="smx-total-th">Total Minggu</th>
          </tr>
        </thead>
        <tbody>${tbodyRows}</tbody>
      </table>`;

    // Mobile responsive accordion per day (<= 768px)
    mobileHost.innerHTML = days
      .map((d) => {
        const dTasks = tasks
          .filter((t) => getActDate(t) === d.date && visibleMembers.some((m) => m.name === t.pic))
          .filter((t) => matchFilters(t, true, filterCtx, conflictIds));
        const dAtt = attendance.filter((a) => getActDate(a) === d.date && visibleMembers.some((m) => m.name === a.member));
        const hasConflict = dTasks.some((t) => conflictIds.has(t.id));
        const openAttr = d.date === selectedDate || d.date === todayStr ? 'open' : '';

        const bodyHtml = dTasks.length || dAtt.length
          ? [
              ...dTasks.map((t) => {
                const si = shiftInfo(t.time);
                const cf = conflictIds.has(t.id);
                return `
                  <div class="sma-item ${cf ? 'has-conflict' : ''}">
                    <div class="sma-main">
                      <strong>${esc(t.pic)}</strong> · <span class="mono">${esc(si.label)}</span>
                      ${buildMetaFlags(t, conflictIds)}
                      <small>${esc(t.desc)} · ${esc(t.status)}</small>
                    </div>
                    <button type="button" class="btn ghost sm" data-action="edit-task" data-id="${esc(t.id)}">Edit</button>
                  </div>`;
              }),
              ...dAtt
                .filter((a) => !dTasks.some((t) => t.pic === a.member))
                .map((a) => `
                  <div class="sma-item att-only">
                    <div class="sma-main">
                      <strong>${esc(a.member)}</strong> · <span class="st-att-${attBadgeCls(a.status)}">${esc(a.status)}</span>
                      ${a.note ? `<small>${esc(a.note)}</small>` : ''}
                    </div>
                    <button type="button" class="btn ghost sm" data-action="edit-att" data-id="${esc(a.id)}">Edit</button>
                  </div>`),
            ].join('')
          : `<div class="sma-empty">Tidak ada jadwal atau absensi.</div>`;

        return `
          <details class="sma-day ${d.isWeekend ? 'is-weekend' : ''} ${d.date === todayStr ? 'is-today' : ''}" ${openAttr}>
            <summary>
              <span class="sma-sum-left">
                <strong>${esc(d.weekday)}, ${esc(d.label)}</strong>
                ${d.date === todayStr ? '<span class="sma-today-mark">Hari ini</span>' : ''}
                ${hasConflict ? '<span class="sf-flag sf-conflict">Bentrok</span>' : ''}
              </span>
              <span class="sma-sum-right mono">${dTasks.length} tugas · ${dAtt.filter((a) => a.status === 'Hadir').length} hadir</span>
            </summary>
            <div class="sma-body">${bodyHtml}</div>
          </details>`;
      })
      .join('');
  }

  function bindTooltip(rootEl) {
    const tip = document.getElementById('schedTooltip');
    if (!rootEl || !tip || rootEl.dataset.tipBound) return;
    rootEl.dataset.tipBound = '1';

    rootEl.addEventListener('mouseover', (e) => {
      const td = e.target.closest('td[data-sched-tip]');
      if (!td) return;
      let info;
      try {
        info = JSON.parse(td.dataset.schedTip);
      } catch {
        return;
      }
      const lines = [];
      lines.push(`<div class="stt-head"><strong>${esc(info.name)}</strong><span>${esc(info.group)}</span></div>`);
      lines.push(`<div class="stt-date mono">${esc(info.dateLabel)}</div>`);
      if (info.att) {
        lines.push(
          `<div class="stt-row">Absensi: <strong>${esc(info.att.status)}</strong>${info.att.backdate ? ' · Backdate' : ''}${info.att.range ? ` · Rentang ${esc(info.att.range)}` : ''}</div>`
        );
        if (info.att.note) lines.push(`<div class="stt-note">Catatan: ${esc(info.att.note)}</div>`);
      }
      if (info.tasks && info.tasks.length) {
        lines.push('<div class="stt-tasks">');
        info.tasks.forEach((t) => {
          lines.push(
            `<div class="stt-task">
              <strong class="mono">${esc(t.time)}</strong> · ${esc(t.status)}
              ${t.conflict ? ' <span class="sf-flag sf-conflict">Bentrok</span>' : ''}
              ${t.backdate ? ' <span class="sf-flag sf-backdate">Backdate</span>' : ''}
              ${t.range ? ` <span class="sf-flag sf-range">${esc(t.range)}</span>` : ''}
              <div>${esc(t.desc)}</div>
            </div>`
          );
        });
        lines.push('</div>');
      } else if (!info.att) {
        lines.push('<div class="stt-note">Kosong — klik untuk menambah jadwal.</div>');
      }
      tip.innerHTML = lines.join('');
      tip.classList.remove('hidden');
    });

    rootEl.addEventListener('mousemove', (e) => {
      if (tip.classList.contains('hidden')) return;
      const pad = 14;
      const w = tip.offsetWidth || 260;
      const h = tip.offsetHeight || 120;
      let left = e.clientX + pad;
      let top = e.clientY + pad;
      if (left + w > window.innerWidth - 12) left = Math.max(12, e.clientX - w - pad);
      if (top + h > window.innerHeight - 12) top = Math.max(12, e.clientY - h - pad);
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    });

    rootEl.addEventListener('mouseout', (e) => {
      const td = e.target.closest('td[data-sched-tip]');
      if (!td) return;
      const related = e.relatedTarget;
      if (!related || !td.contains(related)) {
        tip.classList.add('hidden');
      }
    });
  }

  function render(opts) {
    const view = opts.view || 'daily'; // 'daily' | 'weekly'
    const density = opts.density || 'comfortable';
    const pageEl = document.getElementById('p-schedule');
    if (pageEl) pageEl.classList.toggle('is-compact', density === 'compact');

    const dailyPane = document.getElementById('schedDailyView');
    const weeklyPane = document.getElementById('schedWeeklyView');
    if (dailyPane) dailyPane.classList.toggle('hidden', view !== 'daily');
    if (weeklyPane) weeklyPane.classList.toggle('hidden', view !== 'weekly');

    const todayBtn = document.getElementById('btnSchedToday');
    if (todayBtn) todayBtn.textContent = view === 'weekly' ? 'Minggu ini' : 'Hari ini';

    if (view === 'weekly') {
      renderWeekly(opts);
      bindTooltip(document.getElementById('swDesktopWrap'));
    } else {
      renderDaily(opts);
      const tip = document.getElementById('schedTooltip');
      if (tip) tip.classList.add('hidden');
    }
  }

  window.DWSchedule = { render, weekDates, detectConflicts, isBackdated, isMultiDay };
})();
