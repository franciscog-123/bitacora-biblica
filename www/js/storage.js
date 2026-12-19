/* =====================================================================
   storage.js — Estado local, IndexedDB (Biblias offline), importador JSON
                universal, respaldos y exportación de apuntes.
   ===================================================================== */
(function () {
  const STATE_KEY = 'bitacora_biblica_state_v1';
  const DB_NAME = 'BitacoraBiblicaDB';
  const DB_VERSION = 1;
  const BIBLE_STORE = 'bibles';

  function localDateStr(dateObj) {
    const d = dateObj || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function daysBetween(isoA, isoB) {
    const a = new Date(isoA + 'T00:00:00');
    const b = new Date(isoB + 'T00:00:00');
    return Math.round((b - a) / 86400000);
  }

  function defaultState() {
    const today = localDateStr();
    return {
      version: '0.1.0',
      installedAt: today,
      cycleStartedAt: today,
      cycleNumber: 1,
      completedCycles: [],
      onboardingDone: false,
      lastOpenedDate: today,
      lastMissedPromptDate: '',
      theme: 'slate',
      bottomBarEnabled: false,
      bottomBarSlots: ['plan', 'bible', 'lineage', 'geography'],
      plan: 'sequential',
      dailyGoal: 2,
      chapters: {}, // { 'gen:1': 'app' | 'prev' }
      history: {},  // { 'YYYY-MM-DD': { count: n, pause: bool, items: ['gen:1'], note: '' } }
      highlights: {}, // { 'gen:1:1': 'yellow'|'green'|'blue'|'pink'|'purple' }
      favorites: [],  // ['gen:1:1']
      notes: [],      // [{ id, book, ch, v, cat, title, text, date }]
      practiceStats: {
        groups: { ok: 0, total: 0, best: 0 },
        order:  { ok: 0, total: 0, best: 0 },
        ab:     { ok: 0, total: 0, best: 0 },
        mid:    { ok: 0, total: 0, best: 0 },
        abbr:   { ok: 0, total: 0, best: 0 },
        hunt:   { ok: 0, total: 0, best: 0 }
      },
      reminder: {
        enabled: false,
        time: '07:30',
        days: [0, 1, 2, 3, 4, 5, 6]
      },
      activeBible: 'rvr1909',
      reader: {
        fontSize: 16,
        serif: true
      },
      feedbackDismissed: false,
      feedbackLastMilestone: 0
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      const base = defaultState();
      return {
        ...base,
        ...parsed,
        practiceStats: { ...base.practiceStats, ...(parsed.practiceStats || {}) },
        reminder: { ...base.reminder, ...(parsed.reminder || {}) },
        reader: { ...base.reader, ...(parsed.reader || {}) },
        bottomBarSlots: Array.isArray(parsed.bottomBarSlots) && parsed.bottomBarSlots.length === 4
          ? parsed.bottomBarSlots
          : base.bottomBarSlots
      };
    } catch (e) {
      return defaultState();
    }
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('No se pudo guardar estado local:', e);
    }
  }

  function resetAllState() {
    state = defaultState();
    saveState();
    return state;
  }

  // --- Cálculo de métricas y racha ---
  function getCounts() {
    let app = 0, prev = 0;
    for (const k of Object.keys(state.chapters)) {
      if (state.chapters[k] === 'app') app++;
      else if (state.chapters[k] === 'prev') prev++;
    }
    return { app, prev, total: app + prev };
  }

  function getStreak() {
    const today = localDateStr();
    let streak = 0;
    let d = new Date(today + 'T00:00:00');
    const hToday = state.history[today];
    if (!hToday || (!hToday.pause && !(hToday.count > 0))) {
      d.setDate(d.getDate() - 1);
    }
    for (let i = 0; i < 4000; i++) {
      const key = localDateStr(d);
      const entry = state.history[key];
      if (entry && (entry.count > 0 || entry.pause)) {
        if (entry.count > 0) streak++;
        d.setDate(d.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  }

  function getPersonalMetrics() {
    const today = localDateStr();
    const daysSinceInstall = Math.max(1, daysBetween(state.installedAt, today) + 1);
    const currentYear = String(new Date().getFullYear());
    let totalLoggedInApp = 0;
    let yearChapters = 0;
    let activeDays = 0;
    let pauseDays = 0;
    for (const [dateKey, entry] of Object.entries(state.history)) {
      const c = entry.count || 0;
      totalLoggedInApp += c;
      if (dateKey.startsWith(currentYear)) yearChapters += c;
      if (c > 0) activeDays++;
      if (entry.pause) pauseDays++;
    }
    const dailyAvg = totalLoggedInApp / daysSinceInstall;
    const activeAvg = activeDays > 0 ? totalLoggedInApp / activeDays : 0;
    return {
      daysSinceInstall,
      totalLoggedInApp,
      yearChapters,
      currentYear,
      activeDays,
      pauseDays,
      dailyAvg,
      activeAvg
    };
  }

  function getMaxUnlockedIndex() {
    let maxIdx = 0; // siempre desbloquear Génesis 1
    for (const [k, st] of Object.entries(state.chapters)) {
      if (st !== 'app' && st !== 'prev') continue;
      const parts = k.split(':');
      const idx = window.chLinearIndex(parts[0], parseInt(parts[1], 10));
      if (idx > maxIdx) maxIdx = idx;
    }
    return maxIdx;
  }

  function isUnlocked(bookId, ch) {
    const req = window.chLinearIndex(bookId, ch);
    return req <= getMaxUnlockedIndex();
  }

  function recordChapterRead(bookId, ch, dateOverride) {
    const key = window.chKey(bookId, ch);
    const prevVal = state.chapters[key];
    state.chapters[key] = 'app';
    const dateKey = dateOverride || localDateStr();
    if (!state.history[dateKey]) {
      state.history[dateKey] = { count: 0, pause: false, items: [] };
    }
    const entry = state.history[dateKey];
    entry.pause = false;
    if (!Array.isArray(entry.items)) entry.items = [];
    if (prevVal !== 'app' && !entry.items.includes(key)) {
      entry.items.push(key);
      entry.count = (entry.count || 0) + 1;
    } else if (!entry.items.includes(key)) {
      entry.items.push(key);
      entry.count = (entry.count || 0) + 1;
    }
    saveState();
    return checkCycleCompletion();
  }

  function unmarkChapter(bookId, ch) {
    const key = window.chKey(bookId, ch);
    delete state.chapters[key];
    saveState();
  }

  function markPreviousBatch(bookId, upToCh) {
    const targetIdx = window.chLinearIndex(bookId, upToCh);
    let count = 0;
    for (const b of window.BIBLE_BOOKS) {
      for (let c = 1; c <= b.ch; c++) {
        const idx = window.chLinearIndex(b.id, c);
        if (idx < targetIdx) {
          const k = window.chKey(b.id, c);
          if (state.chapters[k] !== 'app') {
            state.chapters[k] = 'prev';
            count++;
          }
        }
      }
    }
    saveState();
    return count;
  }

  function togglePauseDay(dateKey) {
    const dk = dateKey || localDateStr();
    if (!state.history[dk]) {
      state.history[dk] = { count: 0, pause: true, items: [] };
    } else {
      state.history[dk].pause = !state.history[dk].pause;
    }
    saveState();
    return state.history[dk].pause;
  }

  function checkCycleCompletion() {
    const counts = getCounts();
    if (counts.total >= window.TOTAL_CHAPTERS) {
      const today = localDateStr();
      const totalDays = Math.max(1, daysBetween(state.cycleStartedAt, today) + 1);
      const already = state.completedCycles.some(c => c.cycleNumber === state.cycleNumber);
      if (!already) {
        const summary = {
          cycleNumber: state.cycleNumber,
          startedAt: state.cycleStartedAt,
          completedAt: today,
          totalDays,
          avgPerDay: Number((window.TOTAL_CHAPTERS / totalDays).toFixed(2)),
          planUsed: state.plan
        };
        state.completedCycles.push(summary);
        saveState();
        return summary;
      }
    }
    return null;
  }

  function startNewCycle(newPlan) {
    state.cycleNumber = (state.cycleNumber || 1) + 1;
    state.cycleStartedAt = localDateStr();
    state.plan = newPlan || state.plan;
    state.chapters = {};
    saveState();
  }

  // --- IndexedDB para almacenamiento de Biblias completas (sin límite de 5MB) ---
  function openDB() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('IndexedDB no disponible'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (ev) => {
        const db = ev.target.result;
        if (!db.objectStoreNames.contains(BIBLE_STORE)) {
          db.createObjectStore(BIBLE_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveBibleToDB(bibleObj) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(BIBLE_STORE, 'readwrite');
      tx.objectStore(BIBLE_STORE).put(bibleObj);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getBibleFromDB(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(BIBLE_STORE, 'readonly');
      const req = tx.objectStore(BIBLE_STORE).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function listBiblesInDB() {
    try {
      const db = await openDB();
      return new Promise((resolve) => {
        const tx = db.transaction(BIBLE_STORE, 'readonly');
        const req = tx.objectStore(BIBLE_STORE).getAll();
        req.onsuccess = () => resolve((req.result || []).map(x => ({ id: x.id, meta: x.meta })));
        req.onerror = () => resolve([]);
      });
    } catch (e) {
      return [];
    }
  }

  async function deleteBibleFromDB(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(BIBLE_STORE, 'readwrite');
      tx.objectStore(BIBLE_STORE).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  // Normaliza múltiples formatos populares de Biblias en JSON (RVR1909, RVR1960, etc.)
  function normalizeImportedBible(raw, fileName) {
    const ids = window.BIBLE_BOOKS.map(b => b.id);
    const books = {};

    // 1) Formato canónico propio: { meta, books: { gen: [[...]], ... } }
    if (raw && raw.books && !Array.isArray(raw.books) && typeof raw.books === 'object') {
      for (const bid of ids) {
        if (Array.isArray(raw.books[bid])) books[bid] = raw.books[bid];
      }
      if (Object.keys(books).length >= 60) {
        return { books, label: (raw.meta && raw.meta.name) || fileName };
      }
    }

    // 2) Formato thiagobodruk: [ { abbrev, name, chapters: [[v1, v2], ...] }, ... ]
    if (Array.isArray(raw) && raw.length === 66 && Array.isArray(raw[0].chapters)) {
      raw.forEach((b, i) => {
        books[ids[i]] = b.chapters.map(ch =>
          Array.isArray(ch) ? ch.map(v => String(v).trim()) :
          Object.keys(ch).sort((a, b) => Number(a) - Number(b)).map(k => String(ch[k]).trim())
        );
      });
      return { books, label: fileName };
    }

    // 3) Formato { books: [ { chapters: [ { verses: [{verse, text}] } ] } ] }
    if (raw && Array.isArray(raw.books) && raw.books.length === 66) {
      raw.books.forEach((b, i) => {
        const chs = [...(b.chapters || [])].sort((a, b) => Number(a.chapter || 0) - Number(b.chapter || 0));
        books[ids[i]] = chs.map(ch => {
          if (Array.isArray(ch.verses)) {
            return [...ch.verses].sort((a, b) => Number(a.verse || 0) - Number(b.verse || 0)).map(v => String(v.text || '').trim());
          }
          if (Array.isArray(ch)) return ch.map(v => String(v).trim());
          return [];
        });
      });
      return { books, label: (raw.meta && raw.meta.name) || fileName };
    }

    // 4) Formato objeto por nombre de libro: { "Génesis": { "1": { "1": "texto" } } }
    if (raw && typeof raw === 'object' && !Array.isArray(raw) && Object.keys(raw).length === 66) {
      Object.values(raw).forEach((chMap, i) => {
        if (!chMap || typeof chMap !== 'object') return;
        const cKeys = Object.keys(chMap).sort((a, b) => Number(a) - Number(b));
        books[ids[i]] = cKeys.map(ck => {
          const vm = chMap[ck];
          if (Array.isArray(vm)) return vm.map(v => String(v).trim());
          return Object.keys(vm).sort((a, b) => Number(a) - Number(b)).map(vk => String(vm[vk]).trim());
        });
      });
      if (Object.keys(books).length === 66) return { books, label: fileName };
    }

    return null;
  }

  // --- Exportación legible de notas y respaldo completo ---
  function formatNotesExport(ext) {
    const isMd = ext === 'md';
    const sorted = [...state.notes].sort((a, b) => {
      const ia = window.chLinearIndex(a.book || 'gen', Number(a.ch || 1));
      const ib = window.chLinearIndex(b.book || 'gen', Number(b.ch || 1));
      return ia - ib;
    });
    const lines = [];
    lines.push(isMd ? '# Cuaderno de Estudio — Bitácora Bíblica\n' : 'CUADERNO DE ESTUDIO — BITÁCORA BÍBLICA\n');
    lines.push(`Exportado el: ${localDateStr()} | Total de apuntes: ${sorted.length}\n`);
    if (!sorted.length) {
      lines.push('\nAún no hay apuntes registrados.\n');
    }
    for (const n of sorted) {
      const bName = window.getBookLabel(n.book || 'gen');
      const ref = `${bName} ${n.ch || 1}${n.v ? ':' + n.v : ''}`;
      if (isMd) {
        lines.push(`\n## ${ref} — ${n.title || 'Sin título'}`);
        lines.push(`*Categoría:* ${n.cat || 'Reflexión'} | *Fecha:* ${n.date || ''}\n`);
        lines.push(`${n.text || ''}\n`);
      } else {
        lines.push(`\n----------------------------------------`);
        lines.push(`[${ref}] ${n.title || 'Sin título'} (${n.cat || 'Reflexión'} · ${n.date || ''})`);
        lines.push(`${n.text || ''}`);
      }
    }
    return lines.join('\n');
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 300);
  }

  function buildProgressShareText() {
    const counts = getCounts();
    const m = getPersonalMetrics();
    const streak = getStreak();
    const statsLines = [];
    const labels = {
      groups: 'Grupos literarios', order: 'Orden bíblico', ab: '¿Antes o después?',
      mid: 'En el medio', abbr: 'Siglas bíblicas', hunt: 'Busca el versículo'
    };
    for (const [k, s] of Object.entries(state.practiceStats)) {
      if (s && s.total > 0) {
        const pct = Math.round((s.ok / s.total) * 100);
        statsLines.push(`- ${labels[k] || k}: ${pct}% (${s.ok}/${s.total})`);
      }
    }
    return [
      'Resumen voluntario — Bitácora Bíblica v0.1',
      '(No incluye notas personales ni datos privados)',
      `• Instalada desde: ${state.installedAt} (${m.daysSinceInstall} días)`,
      `• Vuelta actual: #${state.cycleNumber} · Plan: ${state.plan}`,
      `• Progreso total: ${counts.total}/${window.TOTAL_CHAPTERS} caps (${counts.app} en app, ${counts.prev} previos)`,
      `• Leídos en ${m.currentYear}: ${m.yearChapters} capítulos`,
      `• Promedio diario real: ${m.dailyAvg.toFixed(1).replace('.', ',')} caps/día`,
      `• Racha actual: ${streak} días | Días de pausa: ${m.pauseDays}`,
      `• Apuntes guardados: ${state.notes.length} | Favoritos: ${state.favorites.length}`,
      statsLines.length ? `• Práctica y memoria:\n${statsLines.join('\n')}` : '• Práctica y memoria: aún sin partidas'
    ].join('\n');
  }

  window.Store = {
    get state() { return state; },
    localDateStr,
    daysBetween,
    saveState,
    resetAllState,
    getCounts,
    getStreak,
    getPersonalMetrics,
    getMaxUnlockedIndex,
    isUnlocked,
    recordChapterRead,
    unmarkChapter,
    markPreviousBatch,
    togglePauseDay,
    checkCycleCompletion,
    startNewCycle,
    saveBibleToDB,
    getBibleFromDB,
    listBiblesInDB,
    deleteBibleFromDB,
    normalizeImportedBible,
    formatNotesExport,
    downloadFile,
    buildProgressShareText
  };
})();
