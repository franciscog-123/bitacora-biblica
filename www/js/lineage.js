/* =====================================================================
   lineage.js — Módulo 5: Linajes bíblicos (Árbol desplegable vivo,
                ramas de Caín y Set, buscador rápido y fichas biográficas)
   ===================================================================== */
(function () {
  const S = () => window.Store;
  let branchFilter = 'all'; // 'all' | 'set' | 'cain'
  let searchText = '';
  let showLocked = true;

  function openBioModal(id) {
    const bio = window.CHAR_BIOS[id];
    if (!bio) return;
    const html = `
      <div class="grid grid-2 mb-2">
        <div class="card-soft"><div class="xs bold muted">SIGNIFICADO</div><div class="small mt-1">${bio.meaning}</div></div>
        <div class="card-soft"><div class="xs bold muted">ÉPOCA</div><div class="small mt-1">${bio.era}</div></div>
      </div>
      <div class="card-soft mb-2">
        <div class="xs bold muted">REFERENCIAS CLAVE</div>
        <div class="small mt-1">${bio.refs}</div>
      </div>
      <p class="small" style="line-height:1.6">${bio.bio}</p>
    `;
    window.UI.openModal(bio.name, html);
  }

  function matchesSearch(node, q) {
    if (!q) return false;
    const bio = window.CHAR_BIOS[node.id];
    return node.name.toLowerCase().includes(q)
      || (node.role && node.role.toLowerCase().includes(q))
      || (bio && bio.bio.toLowerCase().includes(q));
  }

  function renderNode(node, q) {
    const unlocked = node.unlock ? S().isUnlocked(node.unlock[0], node.unlock[1]) : true;
    const match = matchesSearch(node, q);
    if (!showLocked && !unlocked && !match) return '';

    const children = (node.children || []).filter(ch => {
      if (branchFilter === 'all') return true;
      if (ch.branch === 'root' || ch.branch === branchFilter) return true;
      return false;
    });

    const kidsHtml = children.map(c => renderNode(c, q)).join('');
    const unlockReq = node.unlock ? `${window.BOOK_MAP[node.unlock[0]].abbr} ${node.unlock[1]}` : '';

    return `
      <div>
        <div class="tree-node ${unlocked ? '' : 'locked'} ${match ? 'highlight' : ''}">
          <div style="min-width:0;flex:1">
            <div class="bold small">${unlocked ? node.name : '🔒 ' + node.name}</div>
            <div class="xs muted">${node.role || ''}${!unlocked ? ` · Se desbloquea en ${unlockReq}` : ''}</div>
          </div>
          ${unlocked && window.CHAR_BIOS[node.id]
            ? `<button class="btn btn-sm" data-bio="${node.id}">Ficha</button>`
            : ''}
        </div>
        ${kidsHtml ? `<div class="tree-branch">${kidsHtml}</div>` : ''}
      </div>
    `;
  }

  function render() {
    const root = document.getElementById('view-lineage');
    if (!root) return;
    const q = searchText.trim().toLowerCase();

    // Si hay búsqueda, también mostrar coincidencias directas en tarjetas
    let searchMatchesHtml = '';
    if (q) {
      const hits = Object.entries(window.CHAR_BIOS).filter(([id, b]) =>
        b.name.toLowerCase().includes(q) || b.bio.toLowerCase().includes(q) || b.refs.toLowerCase().includes(q)
      );
      searchMatchesHtml = `
        <div class="card">
          <div class="xs bold muted mb-1">RESULTADOS DE BÚSQUEDA (${hits.length})</div>
          ${hits.length
            ? `<div class="grid grid-2">${hits.map(([id, b]) => `
                <button class="card-soft" style="text-align:left;border:1px solid var(--border)" data-bio="${id}">
                  <div class="bold small">${b.name}</div>
                  <div class="xs muted">${b.meaning} · ${b.era}</div>
                </button>`).join('')}</div>`
            : `<div class="small muted">Sin coincidencias para "${searchText}".</div>`}
        </div>`;
    }

    root.innerHTML = `
      <div class="section-header">
        <div>
          <h1>Linajes bíblicos</h1>
          <p>Árbol genealógico vivo desbloqueable según tu avance (incluye lecturas previas).</p>
        </div>
      </div>

      <div class="card">
        <input class="input mb-2" id="lin-search" type="search" placeholder="Buscar personaje (ej. Enoc, David, Rut, Lamec)..." value="${searchText.replace(/"/g,'&quot;')}" />
        <div class="row between">
          <div class="tab-bar" style="margin:0">
            <button class="tab-btn ${branchFilter==='all'?'active':''}" data-br="all">Todas las ramas</button>
            <button class="tab-btn ${branchFilter==='set'?'active':''}" data-br="set">Línea de Set (promesa)</button>
            <button class="tab-btn ${branchFilter==='cain'?'active':''}" data-br="cain">Línea de Caín</button>
          </div>
          <label class="row xs muted" style="cursor:pointer">
            <input type="checkbox" id="lin-show-locked" ${showLocked?'checked':''}/> Mostrar bloqueados
          </label>
        </div>
      </div>

      ${searchMatchesHtml}

      <div class="card" style="overflow-x:auto">
        <div class="xs muted mb-2"><strong>Sub-etapa Gén. 4–5:</strong> contrasta el linaje urbano de Caín con el linaje de Set donde se invoca a Jehová.</div>
        ${renderNode(window.GENEALOGY_TREE, q)}
      </div>
    `;

    root.querySelector('#lin-search').oninput = (e) => {
      searchText = e.target.value;
      render();
      const inp = root.querySelector('#lin-search');
      inp.focus();
      inp.setSelectionRange(searchText.length, searchText.length);
    };
    root.querySelectorAll('[data-br]').forEach(el => {
      el.onclick = () => { branchFilter = el.dataset.br; render(); };
    });
    root.querySelector('#lin-show-locked').onchange = (e) => { showLocked = e.target.checked; render(); };
    root.querySelectorAll('[data-bio]').forEach(el => {
      el.onclick = () => openBioModal(el.dataset.bio);
    });
  }

  window.LineageMod = { render };
})();
