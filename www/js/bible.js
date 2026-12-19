/* =====================================================================
   bible.js — Módulo 2: Biblia Offline (RVR1909 + importador JSON para
              RVR1960 en IndexedDB, subrayados 5 colores, favoritos,
              referencias cruzadas y candado anti-trampa de Práctica)
   ===================================================================== */
(function () {
  const S = () => window.Store;
  let currentBook = 'gen';
  let currentCh = 1;
  let activeTab = 'read'; // 'read' | 'saved'
  let savedFilter = 'all'; // 'all' | 'fav' | 'yellow' | 'green' | 'blue' | 'pink' | 'purple'
  let loadedBibleCache = {}; // { id: { meta, books } }
  let bundledStatus = 'pending'; // 'pending' | 'full' | 'sample'

  const HL_COLORS = [
    { id: 'yellow', name: 'Amarillo' },
    { id: 'green', name: 'Verde' },
    { id: 'blue', name: 'Azul' },
    { id: 'pink', name: 'Rosa' },
    { id: 'purple', name: 'Morado' }
  ];

  async function ensureBundledLoaded() {
    if (loadedBibleCache.rvr1909) return loadedBibleCache.rvr1909;
    try {
      const resp = await fetch('data/rvr1909.json');
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.books && data.books.gen) {
          loadedBibleCache.rvr1909 = data;
          bundledStatus = 'full';
          return data;
        }
      }
    } catch (e) {
      // Sin rvr1909.json (ej. vista previa directa) -> usar muestra de dominio público
    }
    bundledStatus = 'sample';
    loadedBibleCache.rvr1909 = {
      meta: { id: 'rvr1909', name: 'RVR1909 (Muestra local)', short: 'RVR1909', sample: true },
      books: null
    };
    return loadedBibleCache.rvr1909;
  }

  async function getActiveBibleData() {
    const id = S().state.activeBible || 'rvr1909';
    if (id === 'rvr1909') return await ensureBundledLoaded();
    if (loadedBibleCache[id]) return loadedBibleCache[id];
    const fromDb = await S().getBibleFromDB(id);
    if (fromDb) {
      loadedBibleCache[id] = fromDb;
      return fromDb;
    }
    S().state.activeBible = 'rvr1909';
    S().saveState();
    return await ensureBundledLoaded();
  }

  function getChapterVerses(bibleObj, bookId, ch) {
    if (bibleObj && bibleObj.books && bibleObj.books[bookId]) {
      const arr = bibleObj.books[bookId][ch - 1];
      if (Array.isArray(arr)) return arr;
    }
    // Respaldo de muestra (Gén 1, Sal 23, Juan 1)
    if (window.RVR1909_SAMPLE && window.RVR1909_SAMPLE[bookId] && window.RVR1909_SAMPLE[bookId][String(ch)]) {
      return window.RVR1909_SAMPLE[bookId][String(ch)];
    }
    return null;
  }

  function stepChapter(delta) {
    const idx = window.BIBLE_BOOKS.findIndex(b => b.id === currentBook);
    const b = window.BIBLE_BOOKS[idx];
    let nc = currentCh + delta;
    if (nc >= 1 && nc <= b.ch) { currentCh = nc; render(); return; }
    if (nc < 1 && idx > 0) {
      const prevB = window.BIBLE_BOOKS[idx - 1];
      currentBook = prevB.id; currentCh = prevB.ch; render(); return;
    }
    if (nc > b.ch && idx < window.BIBLE_BOOKS.length - 1) {
      const nextB = window.BIBLE_BOOKS[idx + 1];
      currentBook = nextB.id; currentCh = 1; render(); return;
    }
  }

  async function render(opts) {
    if (opts && opts.book) currentBook = opts.book;
    if (opts && opts.ch) currentCh = parseInt(opts.ch, 10) || 1;
    const root = document.getElementById('view-bible');
    if (!root) return;

    // CANDADO ANTI-TRAMPA si hay sesión activa de Práctica y memoria
    if (window.PracticeMod && window.PracticeMod.isLocked()) {
      root.innerHTML = `
        <div class="section-header"><h1>Biblia</h1></div>
        <div class="lock-card">
          <div style="font-size:44px;margin-bottom:8px">🔒</div>
          <h2 style="margin:0 0 8px">Biblia bloqueada temporalmente</h2>
          <p class="small muted" style="max-width:380px;margin:0 auto 16px">
            Tienes una sesión activa en <strong>Práctica y memoria</strong>. Para aprovechar el reto, busca las respuestas en tu <strong>Biblia física</strong> o termina la ronda actual.
          </p>
          <div class="row" style="justify-content:center">
            <button class="btn btn-primary" id="lock-back-practice">Volver al reto</button>
            <button class="btn btn-danger" id="lock-exit-practice">Finalizar sesión y desbloquear</button>
          </div>
        </div>
      `;
      root.querySelector('#lock-back-practice').onclick = () => window.App.navigate('practice');
      root.querySelector('#lock-exit-practice').onclick = () => {
        window.PracticeMod.forceExitLock();
        render();
      };
      return;
    }

    const bibleObj = await getActiveBibleData();
    const b = window.BOOK_MAP[currentBook] || window.BIBLE_BOOKS[0];
    const st = S().state;
    const isReadApp = st.chapters[window.chKey(currentBook, currentCh)] === 'app';

    root.innerHTML = `
      <div class="section-header">
        <div>
          <h1>Biblia offline</h1>
          <p>${bibleObj.meta ? bibleObj.meta.name : 'RVR1909'}</p>
        </div>
        <div class="row">
          <button class="btn btn-sm ${isReadApp ? 'btn-success' : ''}" id="reader-mark-btn">
            ${isReadApp ? '✓ Leído en app' : 'Marcar leído'}
          </button>
        </div>
      </div>

      <div class="tab-bar">
        <button class="tab-btn ${activeTab==='read'?'active':''}" id="bib-tab-read">Lectura</button>
        <button class="tab-btn ${activeTab==='saved'?'active':''}" id="bib-tab-saved">Favoritos y subrayados (${st.favorites.length + Object.keys(st.highlights).length})</button>
      </div>

      <div id="bible-tab-body"></div>
    `;

    root.querySelector('#bib-tab-read').onclick = () => { activeTab = 'read'; render(); };
    root.querySelector('#bib-tab-saved').onclick = () => { activeTab = 'saved'; render(); };
    root.querySelector('#reader-mark-btn').onclick = () => {
      if (isReadApp) {
        S().unmarkChapter(currentBook, currentCh);
        window.UI.toast('Marca quitada.');
      } else {
        S().recordChapterRead(currentBook, currentCh);
        window.NativeBridge.syncReminders();
        window.UI.toast(`${b.name} ${currentCh} marcado como leído.`);
      }
      render();
    };

    const body = root.querySelector('#bible-tab-body');
    if (activeTab === 'saved') {
      renderSavedTab(body, bibleObj);
    } else {
      renderReadTab(body, bibleObj, b);
    }
  }

  function renderReadTab(body, bibleObj, b) {
    const st = S().state;
    const verses = getChapterVerses(bibleObj, currentBook, currentCh);
    let chOpts = '';
    for (let c = 1; c <= b.ch; c++) chOpts += `<option value="${c}" ${c===currentCh?'selected':''}>Cap. ${c}</option>`;
    const bkOpts = window.BIBLE_BOOKS.map(x => `<option value="${x.id}" ${x.id===currentBook?'selected':''}>${x.name}</option>`).join('');

    let textHtml = '';
    if (verses && verses.length) {
      textHtml = verses.map((txt, idx) => {
        const vNum = idx + 1;
        const vKey = `${currentBook}:${currentCh}:${vNum}`;
        const hl = st.highlights[vKey];
        const isFav = st.favorites.includes(vKey);
        return `<div class="verse-line ${hl ? 'hl-' + hl : ''}" data-verse="${vNum}">
          <span class="verse-num">${vNum}</span>${escapeHtml(txt)}${isFav ? '<span class="verse-fav">★</span>' : ''}
        </div>`;
      }).join('');
    } else {
      textHtml = `
        <div class="card-soft" style="text-align:center;padding:24px 14px">
          <div class="bold mb-1">Capítulo no incluido en la vista previa ligera</div>
          <p class="small muted mb-2">
            Cuando compilas el APK en GitHub Actions, la <strong>Reina-Valera 1909 completa</strong> (1,189 capítulos) se descarga automáticamente.<br>
            También puedes cargar tu propio archivo <strong>.json (ej. RVR1960)</strong> en <strong>Configuración → Traducción Bíblica</strong>.
          </p>
          <div class="row" style="justify-content:center">
            <button class="btn btn-sm btn-primary" data-jump-sample="gen:1">Ver Génesis 1</button>
            <button class="btn btn-sm" data-jump-sample="sal:23">Ver Salmos 23</button>
            <button class="btn btn-sm" data-jump-sample="jua:1">Ver Juan 1</button>
            <button class="btn btn-sm" id="open-settings-import">Importar .json</button>
          </div>
        </div>`;
    }

    body.innerHTML = `
      <div class="reader-toolbar">
        <select class="select" id="bib-book-sel" style="flex:1;min-width:130px">${bkOpts}</select>
        <select class="select" id="bib-ch-sel" style="width:94px">${chOpts}</select>
        <button class="btn btn-sm" id="bib-font-dec" aria-label="Reducir letra">A-</button>
        <button class="btn btn-sm" id="bib-font-inc" aria-label="Aumentar letra">A+</button>
        <button class="btn btn-sm" id="bib-serif-tog">${st.reader.serif ? 'Serif' : 'Sans'}</button>
      </div>
      <div class="reader-body ${st.reader.serif ? 'serif' : ''}" style="font-size:${st.reader.fontSize}px">
        <div class="row between mb-2" style="font-family:var(--font-sans)">
          <strong style="font-size:16px">${b.name} ${currentCh}</strong>
          <span class="xs muted">Toca cualquier versículo para resaltar, guardar o anotar</span>
        </div>
        ${textHtml}
      </div>
      <div class="row between mt-2">
        <button class="btn btn-sm" id="bib-prev-ch">← Anterior</button>
        <button class="btn btn-sm" id="bib-study-ch">📚 Contexto de ${b.abbr} ${currentCh}</button>
        <button class="btn btn-sm" id="bib-next-ch">Siguiente →</button>
      </div>
    `;

    body.querySelector('#bib-book-sel').onchange = (e) => { currentBook = e.target.value; currentCh = 1; render(); };
    body.querySelector('#bib-ch-sel').onchange = (e) => { currentCh = parseInt(e.target.value, 10); render(); };
    body.querySelector('#bib-font-dec').onclick = () => { st.reader.fontSize = Math.max(12, st.reader.fontSize - 2); S().saveState(); render(); };
    body.querySelector('#bib-font-inc').onclick = () => { st.reader.fontSize = Math.min(28, st.reader.fontSize + 2); S().saveState(); render(); };
    body.querySelector('#bib-serif-tog').onclick = () => { st.reader.serif = !st.reader.serif; S().saveState(); render(); };
    body.querySelector('#bib-prev-ch').onclick = () => stepChapter(-1);
    body.querySelector('#bib-next-ch').onclick = () => stepChapter(1);
    body.querySelector('#bib-study-ch').onclick = () => window.App.navigate('study', { book: currentBook, ch: currentCh });

    body.querySelectorAll('[data-jump-sample]').forEach(el => {
      el.onclick = () => {
        const [jb, jc] = el.dataset.jumpSample.split(':');
        currentBook = jb; currentCh = parseInt(jc, 10); render();
      };
    });
    const imp = body.querySelector('#open-settings-import');
    if (imp) imp.onclick = () => window.App.openSettings();

    body.querySelectorAll('[data-verse]').forEach(el => {
      el.onclick = () => {
        const vNum = parseInt(el.dataset.verse, 10);
        openVerseModal(currentBook, currentCh, vNum, verses[vNum - 1]);
      };
    });
  }

  function renderSavedTab(body, bibleObj) {
    const st = S().state;
    const keySet = new Set([...st.favorites, ...Object.keys(st.highlights)]);
    const items = [...keySet].filter(k => {
      if (savedFilter === 'fav') return st.favorites.includes(k);
      if (savedFilter !== 'all') return st.highlights[k] === savedFilter;
      return true;
    }).sort();

    body.innerHTML = `
      <div class="tab-bar">
        <button class="tab-btn ${savedFilter==='all'?'active':''}" data-sf="all">Todos</button>
        <button class="tab-btn ${savedFilter==='fav'?'active':''}" data-sf="fav">★ Favoritos</button>
        ${HL_COLORS.map(c => `<button class="tab-btn ${savedFilter===c.id?'active':''}" data-sf="${c.id}">${c.name}</button>`).join('')}
      </div>
      ${items.length ? items.map(k => {
        const [b, c, v] = k.split(':');
        const chNum = parseInt(c, 10), vNum = parseInt(v, 10);
        const vs = getChapterVerses(bibleObj, b, chNum);
        const txt = vs && vs[vNum - 1] ? vs[vNum - 1] : '(Abre la traducción correspondiente para leer el texto completo)';
        const hl = st.highlights[k];
        return `<div class="card ${hl ? 'hl-' + hl : ''}" style="cursor:pointer" data-go-ref="${b}:${chNum}">
          <div class="row between mb-1">
            <strong class="small">${window.getBookLabel(b)} ${chNum}:${vNum}</strong>
            <span>${st.favorites.includes(k) ? '★' : ''}</span>
          </div>
          <div class="small">${escapeHtml(txt)}</div>
        </div>`;
      }).join('') : `<div class="card-soft small muted">Aún no tienes versículos en este filtro. Toca cualquier versículo al leer para resaltarlo o guardarlo en favoritos.</div>`}
    `;

    body.querySelectorAll('[data-sf]').forEach(el => {
      el.onclick = () => { savedFilter = el.dataset.sf; render(); };
    });
    body.querySelectorAll('[data-go-ref]').forEach(el => {
      el.onclick = () => {
        const [b, c] = el.dataset.goRef.split(':');
        currentBook = b; currentCh = parseInt(c, 10); activeTab = 'read'; render();
      };
    });
  }

  function openVerseModal(bookId, ch, vNum, text) {
    const st = S().state;
    const vKey = `${bookId}:${ch}:${vNum}`;
    const refLabel = `${window.getBookLabel(bookId)} ${ch}:${vNum}`;
    const curHl = st.highlights[vKey] || '';
    const isFav = st.favorites.includes(vKey);
    const xrefs = (window.CROSS_REFS && window.CROSS_REFS[vKey]) || [];

    const html = `
      <p class="small" style="font-family:var(--font-serif);background:var(--surface-3);padding:10px;border-radius:8px;margin-top:0">${escapeHtml(text)}</p>
      <div class="xs bold muted mb-1">RESALTAR</div>
      <div class="swatch-row mb-2">
        ${HL_COLORS.map(c => `<button class="hl-swatch sw-${c.id}" data-hl="${c.id}" title="${c.name}" style="${curHl===c.id?'outline:3px solid var(--text)':''}"></button>`).join('')}
        ${curHl ? `<button class="btn btn-sm" id="vm-hl-clear">Quitar</button>` : ''}
      </div>
      <div class="grid grid-2 mb-2">
        <button class="btn btn-sm ${isFav?'btn-primary':''}" id="vm-fav">${isFav ? '★ Quitar favorito' : '☆ Favorito'}</button>
        <button class="btn btn-sm" id="vm-copy">📋 Copiar texto</button>
        <button class="btn btn-sm" id="vm-note">📝 Nota en cuaderno</button>
        <button class="btn btn-sm" id="vm-study">📚 Ver contexto</button>
      </div>
      <div class="card-soft">
        <div class="xs bold muted mb-1">REFERENCIAS CRUZADAS</div>
        ${xrefs.length
          ? `<div class="row">${xrefs.map(xr => {
              const [xb, xc, xv] = xr.split(':');
              return `<button class="btn btn-sm" data-xref="${xb}:${xc}">${window.BOOK_MAP[xb] ? window.BOOK_MAP[xb].abbr : xb} ${xc}:${xv}</button>`;
            }).join('')}</div>`
          : `<div class="xs muted">Usa el botón "Ver contexto" para revisar el bosquejo y pasajes paralelos de ${window.getBookLabel(bookId)}.</div>`
        }
      </div>
    `;

    window.UI.openModal(refLabel, html, (ov) => {
      ov.querySelectorAll('[data-hl]').forEach(btn => {
        btn.onclick = () => {
          st.highlights[vKey] = btn.dataset.hl;
          S().saveState();
          window.UI.closeModal();
          render();
        };
      });
      const clr = ov.querySelector('#vm-hl-clear');
      if (clr) clr.onclick = () => { delete st.highlights[vKey]; S().saveState(); window.UI.closeModal(); render(); };

      ov.querySelector('#vm-fav').onclick = () => {
        const i = st.favorites.indexOf(vKey);
        if (i >= 0) st.favorites.splice(i, 1); else st.favorites.push(vKey);
        S().saveState();
        window.UI.closeModal();
        render();
      };
      ov.querySelector('#vm-copy').onclick = () => {
        navigator.clipboard?.writeText(`"${text}" — ${refLabel}`).catch(() => {});
        window.UI.toast('Versículo copiado.');
        window.UI.closeModal();
      };
      ov.querySelector('#vm-note').onclick = () => {
        window.UI.closeModal();
        window.App.navigate('notebook', { newNote: { book: bookId, ch, v: vNum, title: `Reflexión ${refLabel}` } });
      };
      ov.querySelector('#vm-study').onclick = () => {
        window.UI.closeModal();
        window.App.navigate('study', { book: bookId, ch });
      };
      ov.querySelectorAll('[data-xref]').forEach(btn => {
        btn.onclick = () => {
          const [xb, xc] = btn.dataset.xref.split(':');
          currentBook = xb; currentCh = parseInt(xc, 10);
          window.UI.closeModal();
          render();
        };
      });
    });
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  function clearCache(id) {
    if (id) delete loadedBibleCache[id]; else loadedBibleCache = {};
  }

  window.BibleMod = { render, clearCache, getBundledStatus: () => bundledStatus };
})();
