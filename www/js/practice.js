/* =====================================================================
   practice.js — Módulo 3: Práctica y memoria (6 dinámicas en orden
                 pedagógico, precisión global por juego y candado sobre
                 el módulo Biblia cuando hay una partida activa)
   ===================================================================== */
(function () {
  const S = () => window.Store;
  let activeGame = null; // null | 'groups' | 'order' | 'ab' | 'mid' | 'abbr' | 'hunt'
  let sessionScore = 0;
  let sessionCount = 0;
  let orderSelection = [];
  let orderTarget = [];
  let huntTimer = null;
  let huntStartMs = 0;

  const GAMES = [
    { id: 'groups', n: 1, title: 'Grupos literarios', desc: 'Identifica a cuál de las 8 secciones pertenece cada libro.' },
    { id: 'order',  n: 2, title: 'Orden bíblico', desc: 'Ordena bloques de 5 libros en su secuencia canónica.' },
    { id: 'ab',     n: 3, title: '¿Antes o después?', desc: 'Agilidad mental: cuál libro aparece primero en la Biblia.' },
    { id: 'mid',    n: 4, title: '¿Qué libro va en el medio?', desc: 'Recuerda la posición exacta entre dos libros cercanos.' },
    { id: 'abbr',   n: 5, title: 'Siglas bíblicas', desc: 'Reconoce rápidamente las abreviaturas oficiales.' },
    { id: 'hunt',   n: 6, title: 'Busca el versículo (Biblia física)', desc: 'Contrarreloj con tu Biblia impresa. Bloquea la Biblia integrada.' }
  ];

  function recordResult(gameId, isOk) {
    const stats = S().state.practiceStats[gameId];
    if (!stats) return;
    stats.total = (stats.total || 0) + 1;
    if (isOk) { stats.ok = (stats.ok || 0) + 1; sessionScore++; }
    sessionCount++;
    if (sessionScore > (stats.best || 0)) stats.best = sessionScore;
    S().saveState();
  }

  function accuracyText(gameId) {
    const s = S().state.practiceStats[gameId];
    if (!s || !s.total) return 'Sin intentos';
    return `${Math.round((s.ok / s.total) * 100)}% (${s.ok}/${s.total})`;
  }

  function stopTimer() {
    if (huntTimer) { clearInterval(huntTimer); huntTimer = null; }
  }

  function isLocked() {
    return activeGame !== null;
  }

  function forceExitLock() {
    stopTimer();
    activeGame = null;
  }

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function render() {
    const root = document.getElementById('view-practice');
    if (!root) return;
    stopTimer();

    if (activeGame) {
      renderActiveGame(root);
      return;
    }

    root.innerHTML = `
      <div class="section-header">
        <div>
          <h1>Práctica y memoria</h1>
          <p>6 retos progresivos · Al iniciar cualquiera se bloquea temporalmente la Biblia integrada.</p>
        </div>
      </div>

      <div class="game-grid mb-2">
        ${GAMES.map(g => `
          <div class="game-card">
            <div class="row between">
              <div class="row"><span class="game-num">${g.n}</span><strong class="small">${g.title}</strong></div>
              <span class="chip">${accuracyText(g.id)}</span>
            </div>
            <div class="xs muted" style="flex:1">${g.desc}</div>
            <button class="btn btn-primary btn-sm mt-1" data-start-game="${g.id}">Practicar</button>
          </div>
        `).join('')}
      </div>

      <details class="accordion">
        <summary>Guía rápida de repaso (8 grupos y siglas)</summary>
        <div class="accordion-body">
          ${window.BIBLE_SECTIONS.map(sec => {
            const list = window.BIBLE_BOOKS.filter(b => b.sec === sec).map(b => `${b.name} (${b.abbr})`).join(', ');
            return `<div class="small mb-1"><strong>${sec}:</strong> <span class="muted">${list}</span></div>`;
          }).join('')}
        </div>
      </details>
    `;

    root.querySelectorAll('[data-start-game]').forEach(btn => {
      btn.onclick = () => {
        activeGame = btn.dataset.startGame;
        sessionScore = 0;
        sessionCount = 0;
        render();
      };
    });
  }

  function renderActiveGame(root) {
    const gMeta = GAMES.find(g => g.id === activeGame);
    const header = `
      <div class="row between mb-2">
        <button class="btn btn-sm" id="prac-exit">← Salir (desbloquea Biblia)</button>
        <span class="chip chip-accent">🔒 Reto activo · ${sessionScore}/${sessionCount}</span>
      </div>
      <div class="card">
        <div class="bold mb-1">${gMeta.n}. ${gMeta.title}</div>
        <div id="prac-arena"></div>
      </div>
    `;
    root.innerHTML = header;
    root.querySelector('#prac-exit').onclick = () => { activeGame = null; stopTimer(); render(); };
    const arena = root.querySelector('#prac-arena');

    if (activeGame === 'groups') renderGroups(arena);
    else if (activeGame === 'order') renderOrder(arena);
    else if (activeGame === 'ab') renderAB(arena);
    else if (activeGame === 'mid') renderMid(arena);
    else if (activeGame === 'abbr') renderAbbr(arena);
    else if (activeGame === 'hunt') renderHunt(arena);
  }

  function renderGroups(arena) {
    const book = pick(window.BIBLE_BOOKS);
    const wrong = shuffle(window.BIBLE_SECTIONS.filter(s => s !== book.sec)).slice(0, 3);
    const opts = shuffle([book.sec, ...wrong]);
    arena.innerHTML = `
      <p class="small muted">¿A qué grupo literario pertenece:</p>
      <div style="font-size:24px;font-weight:800;margin:8px 0 14px">${book.name}</div>
      ${opts.map(o => `<button class="opt-btn" data-opt="${o}">${o}</button>`).join('')}
      <div id="prac-fb" class="small mt-1"></div>
    `;
    bindMcq(arena, book.sec, `Correcto: ${book.name} pertenece a ${book.sec}.`, () => renderGroups(arena));
  }

  function renderOrder(arena) {
    const startIdx = Math.floor(Math.random() * (window.BIBLE_BOOKS.length - 5));
    orderTarget = window.BIBLE_BOOKS.slice(startIdx, startIdx + 5);
    const scrambled = shuffle(orderTarget);
    orderSelection = [];
    drawOrder(arena, scrambled);
  }

  function drawOrder(arena, scrambled) {
    arena.innerHTML = `
      <p class="small muted">Toca los 5 libros en el orden exacto en que aparecen en la Biblia:</p>
      <div class="row mb-2" style="min-height:36px">
        ${orderSelection.length ? orderSelection.map((b, i) => `<span class="chip chip-accent">${i+1}. ${b.name}</span>`).join('') : '<span class="xs muted">Aún no seleccionas ninguno...</span>'}
      </div>
      <div class="grid grid-2">
        ${scrambled.filter(b => !orderSelection.includes(b)).map(b => `<button class="opt-btn" data-pick="${b.id}">${b.name}</button>`).join('')}
      </div>
      <div id="prac-fb" class="small mt-1"></div>
    `;
    arena.querySelectorAll('[data-pick]').forEach(btn => {
      btn.onclick = () => {
        const b = window.BOOK_MAP[btn.dataset.pick];
        orderSelection.push(b);
        if (orderSelection.length === orderTarget.length) {
          const ok = orderSelection.every((x, i) => x.id === orderTarget[i].id);
          recordResult('order', ok);
          arena.innerHTML = `
            <div class="bold mb-1" style="color:var(${ok?'--success':'--danger'})">${ok ? '✓ ¡Orden perfecto!' : '✗ Orden incorrecto'}</div>
            <div class="small muted mb-2">Secuencia correcta: ${orderTarget.map(x => x.name).join(' → ')}</div>
            <button class="btn btn-primary btn-sm" id="ord-next">Siguiente bloque</button>
          `;
          arena.querySelector('#ord-next').onclick = () => renderOrder(arena);
        } else {
          drawOrder(arena, scrambled);
        }
      };
    });
  }

  function renderAB(arena) {
    const a = pick(window.BIBLE_BOOKS);
    let b = pick(window.BIBLE_BOOKS);
    while (b.id === a.id) b = pick(window.BIBLE_BOOKS);
    const first = a.n < b.n ? a : b;
    arena.innerHTML = `
      <p class="small muted">¿Cuál de estos dos libros aparece <strong>ANTES</strong> en la Biblia?</p>
      <div class="grid grid-2 mt-2">
        <button class="opt-btn" style="text-align:center;font-size:17px" data-opt="${a.id}">${a.name}</button>
        <button class="opt-btn" style="text-align:center;font-size:17px" data-opt="${b.id}">${b.name}</button>
      </div>
      <div id="prac-fb" class="small mt-1"></div>
    `;
    bindMcq(arena, first.id, `${a.name} (#${a.n}) · ${b.name} (#${b.n})`, () => renderAB(arena));
  }

  function renderMid(arena) {
    const idx = 1 + Math.floor(Math.random() * (window.BIBLE_BOOKS.length - 2));
    const left = window.BIBLE_BOOKS[idx - 1];
    const mid = window.BIBLE_BOOKS[idx];
    const right = window.BIBLE_BOOKS[idx + 1];
    const wrong = shuffle(window.BIBLE_BOOKS.filter(b => Math.abs(b.n - mid.n) > 1 && Math.abs(b.n - mid.n) <= 8)).slice(0, 3);
    const opts = shuffle([mid, ...wrong]);
    arena.innerHTML = `
      <p class="small muted">¿Qué libro va exactamente en el medio?</p>
      <div style="font-size:18px;font-weight:800;margin:10px 0 14px">${left.name} · [ ? ] · ${right.name}</div>
      ${opts.map(o => `<button class="opt-btn" data-opt="${o.id}">${o.name}</button>`).join('')}
      <div id="prac-fb" class="small mt-1"></div>
    `;
    bindMcq(arena, mid.id, `${left.name} → ${mid.name} → ${right.name}`, () => renderMid(arena));
  }

  function renderAbbr(arena) {
    const book = pick(window.BIBLE_BOOKS);
    const wrong = shuffle(window.BIBLE_BOOKS.filter(b => b.id !== book.id)).slice(0, 3);
    const opts = shuffle([book, ...wrong]);
    arena.innerHTML = `
      <p class="small muted">¿A qué libro corresponde la sigla oficial:</p>
      <div style="font-size:30px;font-weight:800;color:var(--accent);margin:8px 0 14px">${book.abbr}</div>
      ${opts.map(o => `<button class="opt-btn" data-opt="${o.id}">${o.name}</button>`).join('')}
      <div id="prac-fb" class="small mt-1"></div>
    `;
    bindMcq(arena, book.id, `${book.abbr} = ${book.name}`, () => renderAbbr(arena));
  }

  function renderHunt(arena) {
    const item = pick(window.VERSE_HUNT_BANK);
    huntStartMs = Date.now();
    arena.innerHTML = `
      <div class="xs muted bold">RETO EN TU BIBLIA FÍSICA</div>
      <div style="font-size:26px;font-weight:800;margin:6px 0">${item.ref}</div>
      <div class="small muted mb-2">Pista: "${item.hint}"</div>
      <div class="stat-box mb-2" style="text-align:center">
        <div class="stat-val" id="hunt-clock">0.0 s</div>
        <div class="stat-lbl">Tiempo transcurrido (Biblia integrada bloqueada)</div>
      </div>
      <div class="row">
        <button class="btn btn-success" style="flex:1" id="hunt-found">¡Lo encontré!</button>
        <button class="btn btn-sm" id="hunt-skip">Otro versículo</button>
      </div>
    `;
    huntTimer = setInterval(() => {
      const el = arena.querySelector('#hunt-clock');
      if (el) el.textContent = ((Date.now() - huntStartMs) / 1000).toFixed(1) + ' s';
    }, 100);
    arena.querySelector('#hunt-found').onclick = () => {
      stopTimer();
      const secs = ((Date.now() - huntStartMs) / 1000).toFixed(1);
      recordResult('hunt', true);
      arena.innerHTML = `
        <div class="bold" style="color:var(--success);font-size:18px">¡Encontrado en ${secs} s!</div>
        <p class="small muted mt-1">${item.ref} — "${item.hint}"</p>
        <button class="btn btn-primary btn-sm mt-2" id="hunt-next">Siguiente versículo</button>
      `;
      arena.querySelector('#hunt-next').onclick = () => renderHunt(arena);
    };
    arena.querySelector('#hunt-skip').onclick = () => {
      stopTimer();
      recordResult('hunt', false);
      renderHunt(arena);
    };
  }

  function bindMcq(arena, expected, explain, nextFn) {
    let locked = false;
    arena.querySelectorAll('[data-opt]').forEach(btn => {
      btn.onclick = () => {
        if (locked) return;
        locked = true;
        const ok = btn.dataset.opt === expected;
        recordResult(activeGame, ok);
        btn.classList.add(ok ? 'correct' : 'wrong');
        if (!ok) {
          const right = arena.querySelector(`[data-opt="${expected}"]`);
          if (right) right.classList.add('correct');
        }
        const fb = arena.querySelector('#prac-fb');
        fb.innerHTML = `<div style="margin-top:6px"><strong>${ok ? '✓ Bien hecho.' : '✗ Revisa:'}</strong> ${explain}</div>
          <button class="btn btn-primary btn-sm mt-2" id="mcq-next">Siguiente →</button>`;
        fb.querySelector('#mcq-next').onclick = nextFn;
      };
    });
  }

  window.PracticeMod = { render, isLocked, forceExitLock };
})();
