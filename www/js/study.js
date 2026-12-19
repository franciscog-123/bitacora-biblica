/* =====================================================================
   study.js — Módulo 4: Contexto y estudio (Ficha real de los 66 libros +
              Análisis por capítulo sincronizado con tu avance)
   ===================================================================== */
(function () {
  const S = () => window.Store;
  let currentBook = 'gen';
  let currentCh = 1;
  let tab = 'book'; // 'book' | 'chapter'

  function syncWithProgress() {
    const nxt = window.PlanMod && window.PlanMod.getNextChapterForPlan();
    if (nxt) { currentBook = nxt.book; currentCh = nxt.ch; }
  }

  function findOutlineBlock(meta, ch) {
    if (!meta || !meta.out) return null;
    return meta.out.find(([a, b]) => ch >= a && ch <= b) || meta.out[0];
  }

  function render(opts) {
    if (opts && opts.book) currentBook = opts.book;
    if (opts && opts.ch) currentCh = parseInt(opts.ch, 10) || 1;
    const root = document.getElementById('view-study');
    if (!root) return;

    const b = window.BOOK_MAP[currentBook] || window.BIBLE_BOOKS[0];
    const meta = window.STUDY_BOOKS[currentBook];
    const chKey = `${currentBook}:${currentCh}`;
    const deepCh = window.CHAPTER_STUDIES[chKey];
    const block = findOutlineBlock(meta, currentCh);

    const bkOpts = window.BIBLE_BOOKS.map(x => `<option value="${x.id}" ${x.id===currentBook?'selected':''}>${x.name}</option>`).join('');
    let chOpts = '';
    for (let c = 1; c <= b.ch; c++) chOpts += `<option value="${c}" ${c===currentCh?'selected':''}>Cap. ${c}</option>`;

    root.innerHTML = `
      <div class="section-header">
        <div>
          <h1>Contexto y estudio</h1>
          <p>Fichas reales para los 66 libros y análisis contextual por capítulo.</p>
        </div>
        <button class="btn btn-sm" id="st-sync-btn">Sincronizar con mi avance</button>
      </div>

      <div class="card">
        <div class="row">
          <select class="select" id="st-book" style="flex:1;min-width:140px">${bkOpts}</select>
          <select class="select" id="st-ch" style="width:98px">${chOpts}</select>
          <button class="btn btn-sm btn-primary" id="st-open-bible">📖 Leer</button>
        </div>
      </div>

      <div class="tab-bar">
        <button class="tab-btn ${tab==='book'?'active':''}" id="st-tab-book">Ficha del libro</button>
        <button class="tab-btn ${tab==='chapter'?'active':''}" id="st-tab-ch">Análisis de ${b.abbr} ${currentCh}</button>
      </div>

      ${tab === 'book' ? `
        <div class="card">
          <div class="row between mb-1">
            <h2 style="margin:0;font-size:19px">${b.name}</h2>
            <span class="chip chip-accent">${b.sec} · ${b.ch} caps</span>
          </div>
          <div class="grid grid-2 mt-2">
            <div class="card-soft"><div class="xs bold muted">AUTOR</div><div class="small mt-1">${meta.a}</div></div>
            <div class="card-soft"><div class="xs bold muted">ÉPOCA / FECHA</div><div class="small mt-1">${meta.d}</div></div>
            <div class="card-soft"><div class="xs bold muted">DESTINATARIOS</div><div class="small mt-1">${meta.aud}</div></div>
            <div class="card-soft"><div class="xs bold muted">VERSÍCULO CLAVE</div><div class="small mt-1">${meta.kv}</div></div>
          </div>
          <div class="card-soft mt-2">
            <div class="xs bold muted">PROPÓSITO PRINCIPAL</div>
            <p class="small mt-1 mb-0">${meta.p}</p>
          </div>
          <div class="card-soft mt-2">
            <div class="xs bold muted">DATOS HISTÓRICOS Y LINGÜÍSTICOS</div>
            <p class="small mt-1 mb-0">${meta.ctx}</p>
          </div>
        </div>
        <div class="card">
          <div class="card-title">Estructura / bosquejo de ${b.name}</div>
          ${meta.out.map(([a, z, title]) => {
            const active = currentCh >= a && currentCh <= z;
            return `<div class="row between small mb-1" style="padding:7px 9px;border-radius:8px;${active ? 'background:var(--accent-soft);border:1px solid var(--accent)' : 'background:var(--surface-3)'}">
              <span><strong>${a===z ? `Cap. ${a}` : `Caps. ${a}–${z}`}</strong> · ${title}</span>
              ${active ? '<span class="xs bold" style="color:var(--accent)">Estás aquí</span>' : ''}
            </div>`;
          }).join('')}
        </div>
      ` : `
        <div class="card">
          <div class="row between mb-1">
            <h2 style="margin:0;font-size:18px">${b.name} ${currentCh}</h2>
            ${block ? `<span class="chip">${block[2]}</span>` : ''}
          </div>
          ${deepCh ? `
            <details class="accordion mt-2" open>
              <summary>Datos curiosos y lingüísticos</summary>
              <div class="accordion-body">
                <ul class="small" style="margin:0;padding-left:18px">${deepCh.curiosidades.map(x => `<li class="mb-1">${x}</li>`).join('')}</ul>
              </div>
            </details>
            <details class="accordion" open>
              <summary>Interpretaciones teológicas</summary>
              <div class="accordion-body">
                <ul class="small" style="margin:0;padding-left:18px">${deepCh.interpretaciones.map(x => `<li class="mb-1">${x}</li>`).join('')}</ul>
              </div>
            </details>
            <details class="accordion">
              <summary>Teorías y debates históricos</summary>
              <div class="accordion-body">
                <ul class="small" style="margin:0;padding-left:18px">${deepCh.teorias.map(x => `<li class="mb-1">${x}</li>`).join('')}</ul>
              </div>
            </details>
          ` : `
            <div class="card-soft mt-2">
              <div class="xs bold muted">UBICACIÓN EN EL LIBRO</div>
              <p class="small mt-1 mb-1">
                <strong>${b.name} ${currentCh}</strong> pertenece a la sección <strong>"${block ? block[2] : b.sec}"</strong> (${block ? (block[0]===block[1] ? `capítulo ${block[0]}` : `capítulos ${block[0]}–${block[1]}`) : ''}).
              </p>
              <p class="small muted mb-1"><strong>Enfoque para leer este capítulo:</strong> Ten presente el propósito general de ${b.name} (${meta.p}) y su contexto histórico (${meta.d}).</p>
              <p class="xs muted mb-0">Nota: los capítulos emblemáticos (ej. Gén. 1–6, Éxo. 20, Sal. 23, Prov. 3, Isa. 53, Mat. 1 y 5, Juan 1 y 3, Hch. 2, Rom. 8, Apoc. 21) incluyen notas lingüísticas y debates extendidos.</p>
            </div>
            <div class="mt-2">
              <button class="btn btn-sm" id="st-add-note">📝 Agregar mi propio hallazgo al Cuaderno</button>
            </div>
          `}
        </div>
      `}
    `;

    root.querySelector('#st-book').onchange = (e) => { currentBook = e.target.value; currentCh = 1; render(); };
    root.querySelector('#st-ch').onchange = (e) => { currentCh = parseInt(e.target.value, 10); render(); };
    root.querySelector('#st-sync-btn').onclick = () => { syncWithProgress(); render(); window.UI.toast(`Sincronizado en ${window.getBookLabel(currentBook)} ${currentCh}`); };
    root.querySelector('#st-open-bible').onclick = () => window.App.navigate('bible', { book: currentBook, ch: currentCh });
    root.querySelector('#st-tab-book').onclick = () => { tab = 'book'; render(); };
    root.querySelector('#st-tab-ch').onclick = () => { tab = 'chapter'; render(); };
    const an = root.querySelector('#st-add-note');
    if (an) an.onclick = () => window.App.navigate('notebook', { newNote: { book: currentBook, ch: currentCh, title: `Estudio ${b.abbr} ${currentCh}` } });
  }

  window.StudyMod = { render };
})();
