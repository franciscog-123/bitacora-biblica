/* =====================================================================
   plan.js — Módulo 1: Plan de lectura (Dashboard, métricas personales,
             vueltas, calendario mensual, historial y cuadrícula 3 estados)
   ===================================================================== */
(function () {
  const S = () => window.Store;
  let calYear = new Date().getFullYear();
  let calMonth = new Date().getMonth();
  let selectedDate = window.Store.localDateStr();
  let gridFilter = 'all';
  let searchQuery = '';
  let expandedBook = null;

  const PLAN_NAMES = {
    sequential: 'Secuencial clásico',
    parallel: 'AT y NT en paralelo',
    chrono: 'Orden cronológico',
    wisdom_gospels: 'Sabiduría y Evangelios'
  };

  function getNextChapterForPlan() {
    const seq = window.getPlanSequence(S().state.plan);
    for (const k of seq) {
      if (!S().state.chapters[k]) {
        const [book, ch] = k.split(':');
        return { book, ch: parseInt(ch, 10) };
      }
    }
    return null;
  }

  function formatShortDate(iso) {
    if (!iso) return '';
    const [y, m, d] = iso.split('-');
    const months = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
    return `${parseInt(d,10)} ${months[parseInt(m,10)-1]} ${y}`;
  }

  function estimateFinishText(remaining) {
    const goal = S().state.dailyGoal;
    if (remaining <= 0) return '¡Vuelta completa!';
    if (!goal || goal <= 0) return 'Ritmo libre';
    const days = Math.ceil(remaining / goal);
    const target = new Date();
    target.setDate(target.getDate() + days);
    return `${days} días (~${formatShortDate(S().localDateStr(target))})`;
  }

  function render() {
    const root = document.getElementById('view-plan');
    if (!root) return;
    const st = S().state;
    const counts = S().getCounts();
    const metrics = S().getPersonalMetrics();
    const streak = S().getStreak();
    const remaining = Math.max(0, window.TOTAL_CHAPTERS - counts.total);
    const pctApp = (counts.app / window.TOTAL_CHAPTERS) * 100;
    const pctPrev = (counts.prev / window.TOTAL_CHAPTERS) * 100;
    const pctTotal = Math.round(((counts.total / window.TOTAL_CHAPTERS) * 100) * 10) / 10;
    const nextCh = getNextChapterForPlan();
    const todayStr = S().localDateStr();
    const todayEntry = st.history[todayStr] || { count: 0, pause: false };

    // Aviso opcional y discreto para compartir progreso al cumplir hitos
    let feedbackHtml = '';
    const milestoneHit = (streak >= 7 && st.feedbackLastMilestone < 7) || (counts.app >= 10 && st.feedbackLastMilestone < 10);
    if (!st.feedbackDismissed && milestoneHit) {
      feedbackHtml = `
        <div class="feedback-banner">
          <div style="flex:1;min-width:200px">
            <div class="bold small">¿Te está resultando útil Bitácora Bíblica?</div>
            <div class="xs muted">Si deseas, puedes compartir tu resumen de avance (sin notas privadas) para ayudarnos a mejorar la app.</div>
          </div>
          <div class="row">
            <button class="btn btn-primary btn-sm" id="fb-share-btn">Compartir progreso</button>
            <button class="btn btn-ghost btn-sm" id="fb-dismiss-btn">No mostrar más</button>
          </div>
        </div>`;
    }

    // Tarjeta de felicitación si completó la vuelta
    let cycleDoneHtml = '';
    if (remaining === 0) {
      const last = st.completedCycles[st.completedCycles.length - 1];
      const info = last ? `Tardaste ${last.totalDays} días (promedio de ${String(last.avgPerDay).replace('.',',')} caps/día).` : '';
      cycleDoneHtml = `
        <div class="card" style="border-color:var(--success);background:var(--success-soft)">
          <div class="bold" style="font-size:16px">¡Completaste la Vuelta #${st.cycleNumber}!</div>
          <p class="small mt-1 mb-2">${info} Tus notas, favoritos, subrayados y récords se conservarán intactos.</p>
          <div class="row">
            <select id="new-cycle-plan" class="select" style="max-width:220px">
              <option value="sequential">Secuencial clásico</option>
              <option value="parallel">AT y NT en paralelo</option>
              <option value="chrono">Orden cronológico</option>
              <option value="wisdom_gospels">Sabiduría y Evangelios</option>
            </select>
            <button class="btn btn-success btn-sm" id="start-next-cycle-btn">Iniciar Vuelta #${st.cycleNumber + 1}</button>
          </div>
        </div>`;
    }

    root.innerHTML = `
      <div class="section-header">
        <div>
          <h1>Plan de lectura</h1>
          <p>Vuelta #${st.cycleNumber} · ${PLAN_NAMES[st.plan] || st.plan}</p>
        </div>
        <div class="row">
          <button class="btn btn-sm ${todayEntry.pause ? 'btn-primary' : ''}" id="toggle-pause-today">
            ${todayEntry.pause ? '⏸️ Día pausado' : '⏸️ Pausar hoy'}
          </button>
        </div>
      </div>

      ${feedbackHtml}
      ${cycleDoneHtml}

      <!-- Próxima lectura sugerida -->
      ${nextCh ? `
      <div class="card" style="border-color:var(--accent)">
        <div class="row between">
          <div>
            <div class="xs muted bold">PRÓXIMA LECTURA SUGERIDA</div>
            <div style="font-size:18px;font-weight:800;margin-top:2px">${window.getBookLabel(nextCh.book)} ${nextCh.ch}</div>
            <div class="xs muted">Hoy llevas ${todayEntry.count || 0} cap. · Meta: ${st.dailyGoal > 0 ? st.dailyGoal + '/día' : 'Ritmo libre'}</div>
          </div>
          <div class="row">
            <button class="btn btn-primary btn-sm" data-act="read-next" data-b="${nextCh.book}" data-c="${nextCh.ch}">Leer</button>
            <button class="btn btn-sm" data-act="study-next" data-b="${nextCh.book}" data-c="${nextCh.ch}">Contexto</button>
            <button class="btn btn-success btn-sm" data-act="mark-next" data-b="${nextCh.book}" data-c="${nextCh.ch}">✓ Marcar</button>
          </div>
        </div>
      </div>` : ''}

      <!-- Estadísticas principales -->
      <div class="grid grid-4 mb-2">
        <div class="stat-box">
          <div class="stat-val">${counts.total}<span class="muted small">/${window.TOTAL_CHAPTERS}</span></div>
          <div class="stat-lbl">${pctTotal}% · ${counts.app} app / ${counts.prev} prev.</div>
        </div>
        <div class="stat-box">
          <div class="stat-val">${streak} <span class="small muted">días</span></div>
          <div class="stat-lbl">Racha actual (pausas protegen)</div>
        </div>
        <div class="stat-box">
          <div class="stat-val">${metrics.dailyAvg.toFixed(1).replace('.', ',')}</div>
          <div class="stat-lbl">Prom./día desde ${formatShortDate(st.installedAt)}</div>
        </div>
        <div class="stat-box">
          <div class="stat-val">${metrics.yearChapters}</div>
          <div class="stat-lbl">Caps leídos en ${metrics.currentYear}</div>
        </div>
      </div>

      <div class="card">
        <div class="row between mb-1">
          <span class="xs bold">PROGRESO TOTAL</span>
          <span class="xs muted">Estimación: ${estimateFinishText(remaining)}</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill-dual">
            <div class="pf-app" style="width:${pctApp}%"></div>
            <div class="pf-prev" style="width:${pctPrev}%"></div>
          </div>
        </div>
        <div class="row mt-1 xs muted" style="gap:14px">
          <span><strong style="color:var(--success)">●</strong> Estudiado en app (${counts.app})</span>
          <span><strong style="color:var(--accent)">●</strong> Leído previamente (${counts.prev})</span>
          <span>○ Pendiente (${remaining})</span>
        </div>
      </div>

      <!-- Mini Calendario Mensual -->
      <details class="accordion" open>
        <summary>Calendario mensual e historial</summary>
        <div class="accordion-body">
          ${renderCalendarHtml()}
          <div id="cal-day-detail" class="card-soft mt-2">${renderSelectedDayDetail()}</div>

          <details class="accordion mt-2">
            <summary>Historial de jornadas (${Object.keys(st.history).length} días registrados)</summary>
            <div class="accordion-body" style="max-height:240px;overflow-y:auto">
              ${renderHistoryList()}
            </div>
          </details>

          ${st.completedCycles.length ? `
          <details class="accordion mt-2">
            <summary>Vueltas completadas (${st.completedCycles.length})</summary>
            <div class="accordion-body">
              ${st.completedCycles.map(c => `
                <div class="row between small mb-1" style="padding:6px 0;border-bottom:1px solid var(--border)">
                  <span><strong>Vuelta #${c.cycleNumber}</strong> · ${PLAN_NAMES[c.planUsed] || c.planUsed}</span>
                  <span class="muted">${c.totalDays} días (${String(c.avgPerDay).replace('.',',')}/día)</span>
                </div>`).join('')}
            </div>
          </details>` : ''}
        </div>
      </details>

      <!-- Lista y Cuadrícula de 3 Estados -->
      <div class="card">
        <div class="row between mb-1">
          <div class="card-title" style="margin:0">Libros y capítulos (3 estados)</div>
          <button class="btn btn-sm" id="review-prev-btn">Repasar previos (${counts.prev})</button>
        </div>
        <div class="tab-bar mt-1">
          ${[
            ['all','Todos (66)'], ['AT','AT (39)'], ['NT','NT (27)'],
            ['pending','Pendientes'], ['prev','Previos']
          ].map(([id, lbl]) => `<button class="tab-btn ${gridFilter===id?'active':''}" data-filter="${id}">${lbl}</button>`).join('')}
        </div>
        <input class="input mb-2" id="plan-search" type="search" placeholder="Buscar libro (ej. Salmos, Mateo, Gén)..." value="${searchQuery.replace(/"/g,'&quot;')}" />
        <div id="plan-books-container">${renderBooksList()}</div>
      </div>
    `;

    bindEvents(root);
  }

  function renderCalendarHtml() {
    const months = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
    const first = new Date(calYear, calMonth, 1);
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const startOffset = (first.getDay() + 6) % 7; // Lunes = 0
    const todayStr = S().localDateStr();
    const st = S().state;

    let cells = '';
    for (let i = 0; i < startOffset; i++) cells += `<div class="cal-cell empty"></div>`;
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const entry = st.history[iso];
      const cls = ['cal-cell'];
      let dot = '';
      if (iso === todayStr) cls.push('today');
      if (iso === selectedDate) cls.push('selected');
      if (entry && entry.count > 0) { cls.push('read'); dot = entry.count; }
      else if (entry && entry.pause) { cls.push('pause'); dot = '⏸'; }
      cells += `<button class="${cls.join(' ')}" data-cal-day="${iso}">${d}${dot ? `<span class="cal-dot">${dot}</span>` : ''}</button>`;
    }

    return `
      <div class="row between mb-1">
        <button class="btn btn-sm" id="cal-prev">←</button>
        <div class="bold">${months[calMonth]} ${calYear}</div>
        <button class="btn btn-sm" id="cal-next">→</button>
      </div>
      <div class="cal-weekdays"><div>L</div><div>M</div><div>X</div><div>J</div><div>V</div><div>S</div><div>D</div></div>
      <div class="cal-days">${cells}</div>
    `;
  }

  function renderSelectedDayDetail() {
    const entry = S().state.history[selectedDate];
    if (!entry || (!entry.count && !entry.pause)) {
      return `<div class="row between">
        <div><strong>${formatShortDate(selectedDate)}</strong><div class="xs muted">Sin registros ese día.</div></div>
        <button class="btn btn-sm" id="cal-toggle-pause">Marcar pausa</button>
      </div>`;
    }
    const items = (entry.items || []).map(k => {
      const [b, c] = k.split(':');
      return `${window.getBookLabel(b)} ${c}`;
    }).join(', ');
    return `<div class="row between">
      <div style="flex:1;min-width:180px">
        <strong>${formatShortDate(selectedDate)}</strong>
        <div class="xs muted">${entry.pause ? 'Día de pausa registrado (racha protegida).' : `${entry.count} capítulo(s) leído(s): ${items || 'registro manual'}`}</div>
      </div>
      <button class="btn btn-sm" id="cal-toggle-pause">${entry.pause ? 'Quitar pausa' : 'Marcar pausa'}</button>
    </div>`;
  }

  function renderHistoryList() {
    const entries = Object.entries(S().state.history).sort((a, b) => b[0].localeCompare(a[0]));
    if (!entries.length) return `<div class="small muted">Aún no hay jornadas registradas.</div>`;
    return entries.slice(0, 60).map(([dk, e]) => {
      const names = (e.items || []).map(k => {
        const [b, c] = k.split(':');
        return `${window.BOOK_MAP[b] ? window.BOOK_MAP[b].abbr : b} ${c}`;
      }).join(', ');
      return `<div class="row between small" style="padding:6px 0;border-bottom:1px solid var(--border)">
        <span><strong>${formatShortDate(dk)}</strong> ${e.pause ? '<span class="chip chip-warn">Pausa</span>' : ''}</span>
        <span class="muted xs">${e.count ? `${e.count} cap. (${names})` : '—'}</span>
      </div>`;
    }).join('');
  }

  function renderBooksList() {
    const st = S().state;
    const q = searchQuery.trim().toLowerCase();
    const list = window.BIBLE_BOOKS.filter(b => {
      if (gridFilter === 'AT' && b.t !== 'AT') return false;
      if (gridFilter === 'NT' && b.t !== 'NT') return false;
      if (q && !(b.name.toLowerCase().includes(q) || b.abbr.toLowerCase().includes(q) || b.id.includes(q))) return false;
      let app = 0, prev = 0;
      for (let c = 1; c <= b.ch; c++) {
        const v = st.chapters[window.chKey(b.id, c)];
        if (v === 'app') app++; else if (v === 'prev') prev++;
      }
      if (gridFilter === 'pending' && (app + prev) === b.ch) return false;
      if (gridFilter === 'prev' && prev === 0) return false;
      return true;
    });

    if (!list.length) return `<div class="small muted" style="padding:10px 0">No hay libros que coincidan con el filtro.</div>`;

    return list.map(b => {
      let app = 0, prev = 0;
      for (let c = 1; c <= b.ch; c++) {
        const v = st.chapters[window.chKey(b.id, c)];
        if (v === 'app') app++; else if (v === 'prev') prev++;
      }
      const isOpen = expandedBook === b.id;
      let gridHtml = '';
      if (isOpen) {
        let btns = '';
        for (let c = 1; c <= b.ch; c++) {
          const val = st.chapters[window.chKey(b.id, c)];
          const cls = val === 'app' ? 'state-app' : (val === 'prev' ? 'state-prev' : '');
          btns += `<button class="ch-btn ${cls}" data-ch-open="${b.id}:${c}">${c}</button>`;
        }
        gridHtml = `<div class="ch-grid">${btns}</div>`;
      }
      return `<div class="book-card">
        <button class="book-head" data-book-toggle="${b.id}">
          <div>
            <div class="bold small">${b.name} <span class="xs muted">(${b.abbr})</span></div>
            <div class="xs muted">${b.sec} · ${b.ch} caps</div>
          </div>
          <div class="row" style="gap:6px">
            ${prev ? `<span class="chip chip-accent">${prev} prev</span>` : ''}
            <span class="chip ${app===b.ch ? 'chip-success' : ''}">${app}/${b.ch}</span>
          </div>
        </button>
        ${gridHtml}
      </div>`;
    }).join('');
  }

  function openChapterActionModal(bookId, ch) {
    const k = window.chKey(bookId, ch);
    const stVal = S().state.chapters[k];
    const bName = window.getBookLabel(bookId);
    const statusLabel = stVal === 'app' ? 'Estudiado en la app ✓' : (stVal === 'prev' ? 'Leído previamente (sin repasar aquí)' : 'Pendiente');
    const html = `
      <p class="small muted mb-2">Estado actual: <strong>${statusLabel}</strong></p>
      <div class="grid" style="gap:8px">
        <button class="btn btn-success btn-block" id="cm-mark-app">✓ Marcar como leído/estudiado en la app</button>
        <button class="btn btn-primary btn-block" id="cm-read-bible">📖 Abrir en Biblia integrada</button>
        <button class="btn btn-block" id="cm-open-study">📚 Ver Contexto y estudio</button>
        ${stVal ? `<button class="btn btn-danger btn-block" id="cm-unmark">Volver a Pendiente</button>` : ''}
      </div>
    `;
    window.UI.openModal(`${bName} ${ch}`, html, (overlay) => {
      overlay.querySelector('#cm-mark-app').onclick = () => {
        const cyc = S().recordChapterRead(bookId, ch);
        window.NativeBridge.syncReminders();
        window.UI.closeModal();
        render();
        window.UI.toast(`${bName} ${ch} marcado en la app.`);
        if (cyc) window.UI.toast(`¡Felicidades! Completaste la Vuelta #${cyc.cycleNumber}.`);
      };
      overlay.querySelector('#cm-read-bible').onclick = () => {
        window.UI.closeModal();
        window.App.navigate('bible', { book: bookId, ch });
      };
      overlay.querySelector('#cm-open-study').onclick = () => {
        window.UI.closeModal();
        window.App.navigate('study', { book: bookId, ch });
      };
      const um = overlay.querySelector('#cm-unmark');
      if (um) um.onclick = () => {
        S().unmarkChapter(bookId, ch);
        window.UI.closeModal();
        render();
        window.UI.toast(`${bName} ${ch} volvió a pendiente.`);
      };
    });
  }

  function bindEvents(root) {
    const fbShare = root.querySelector('#fb-share-btn');
    if (fbShare) fbShare.onclick = () => {
      S().state.feedbackLastMilestone = Math.max(S().getStreak(), S().getCounts().app);
      S().saveState();
      window.NativeBridge.shareText('Mi progreso en Bitácora Bíblica', S().buildProgressShareText());
      render();
    };
    const fbDis = root.querySelector('#fb-dismiss-btn');
    if (fbDis) fbDis.onclick = () => {
      S().state.feedbackDismissed = true;
      S().saveState();
      render();
    };

    const startNext = root.querySelector('#start-next-cycle-btn');
    if (startNext) startNext.onclick = () => {
      const sel = root.querySelector('#new-cycle-plan').value;
      S().startNewCycle(sel);
      render();
      window.UI.toast(`¡Vuelta #${S().state.cycleNumber} iniciada!`);
    };

    const pauseBtn = root.querySelector('#toggle-pause-today');
    if (pauseBtn) pauseBtn.onclick = () => {
      const paused = S().togglePauseDay(S().localDateStr());
      window.NativeBridge.syncReminders();
      render();
      window.UI.toast(paused ? 'Día pausado. Tu racha sigue protegida.' : 'Pausa removida.');
    };

    root.querySelectorAll('[data-act="read-next"]').forEach(btn => {
      btn.onclick = () => window.App.navigate('bible', { book: btn.dataset.b, ch: parseInt(btn.dataset.c, 10) });
    });
    root.querySelectorAll('[data-act="study-next"]').forEach(btn => {
      btn.onclick = () => window.App.navigate('study', { book: btn.dataset.b, ch: parseInt(btn.dataset.c, 10) });
    });
    root.querySelectorAll('[data-act="mark-next"]').forEach(btn => {
      btn.onclick = () => {
        const b = btn.dataset.b, c = parseInt(btn.dataset.c, 10);
        S().recordChapterRead(b, c);
        window.NativeBridge.syncReminders();
        render();
        window.UI.toast(`${window.getBookLabel(b)} ${c} completado.`);
      };
    });

    const cp = root.querySelector('#cal-prev');
    if (cp) cp.onclick = () => { calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } render(); };
    const cn = root.querySelector('#cal-next');
    if (cn) cn.onclick = () => { calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } render(); };
    root.querySelectorAll('[data-cal-day]').forEach(el => {
      el.onclick = () => { selectedDate = el.dataset.calDay; render(); };
    });
    const ctp = root.querySelector('#cal-toggle-pause');
    if (ctp) ctp.onclick = () => {
      S().togglePauseDay(selectedDate);
      render();
    };

    const rpb = root.querySelector('#review-prev-btn');
    if (rpb) rpb.onclick = () => {
      gridFilter = 'prev';
      render();
      document.getElementById('plan-books-container')?.scrollIntoView({ behavior: 'smooth' });
    };

    root.querySelectorAll('[data-filter]').forEach(el => {
      el.onclick = () => { gridFilter = el.dataset.filter; render(); };
    });

    const ps = root.querySelector('#plan-search');
    if (ps) ps.oninput = (e) => {
      searchQuery = e.target.value;
      const box = root.querySelector('#plan-books-container');
      if (box) { box.innerHTML = renderBooksList(); bindBookEvents(box); }
    };

    bindBookEvents(root);
  }

  function bindBookEvents(scope) {
    scope.querySelectorAll('[data-book-toggle]').forEach(el => {
      el.onclick = () => {
        const bid = el.dataset.bookToggle;
        expandedBook = expandedBook === bid ? null : bid;
        const box = document.getElementById('plan-books-container');
        if (box) { box.innerHTML = renderBooksList(); bindBookEvents(box); }
      };
    });
    scope.querySelectorAll('[data-ch-open]').forEach(el => {
      el.onclick = () => {
        const [b, c] = el.dataset.chOpen.split(':');
        openChapterActionModal(b, parseInt(c, 10));
      };
    });
  }

  window.PlanMod = { render, getNextChapterForPlan };
})();
