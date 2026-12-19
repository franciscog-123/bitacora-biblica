/* =====================================================================
   notebook.js — Módulo 7: Cuaderno de estudio (exclusivo para apuntes,
                 bosquejos y reflexiones; exportación legible TXT / MD)
   ===================================================================== */
(function () {
  const S = () => window.Store;
  const CATS = ['Reflexión', 'Bosquejo', 'Enseñanza', 'Duda', 'Dato'];
  let filterCat = 'all';
  let searchQ = '';
  let editingNote = null; // null o objeto borrador

  function render(opts) {
    if (opts && opts.newNote) {
      editingNote = {
        id: null,
        book: opts.newNote.book || 'gen',
        ch: opts.newNote.ch || 1,
        v: opts.newNote.v || '',
        cat: 'Reflexión',
        title: opts.newNote.title || '',
        text: ''
      };
    }
    const root = document.getElementById('view-notebook');
    if (!root) return;
    const st = S().state;
    const q = searchQ.trim().toLowerCase();

    const filtered = st.notes.filter(n => {
      if (filterCat !== 'all' && n.cat !== filterCat) return false;
      if (q) {
        const bName = window.getBookLabel(n.book || '').toLowerCase();
        return (n.title || '').toLowerCase().includes(q)
          || (n.text || '').toLowerCase().includes(q)
          || bName.includes(q);
      }
      return true;
    }).sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    root.innerHTML = `
      <div class="section-header">
        <div>
          <h1>Cuaderno de estudio</h1>
          <p>Tus apuntes, bosquejos y reflexiones (el historial vive en Plan de lectura).</p>
        </div>
        <div class="row">
          <button class="btn btn-sm" id="nb-exp-txt">Exportar .txt</button>
          <button class="btn btn-sm" id="nb-exp-md">Exportar .md</button>
          <button class="btn btn-sm btn-primary" id="nb-new-btn">+ Nueva nota</button>
        </div>
      </div>

      ${editingNote ? renderEditorForm(editingNote) : ''}

      <div class="card">
        <input class="input mb-2" id="nb-search" type="search" placeholder="Buscar en tus apuntes o por libro..." value="${searchQ.replace(/"/g,'&quot;')}" />
        <div class="tab-bar" style="margin:0">
          <button class="tab-btn ${filterCat==='all'?'active':''}" data-ncat="all">Todas (${st.notes.length})</button>
          ${CATS.map(c => `<button class="tab-btn ${filterCat===c?'active':''}" data-ncat="${c}">${c}</button>`).join('')}
        </div>
      </div>

      ${filtered.length ? filtered.map(n => `
        <div class="card">
          <div class="row between mb-1">
            <div>
              <span class="chip chip-accent">${n.cat || 'Reflexión'}</span>
              <span class="chip">${window.getBookLabel(n.book || 'gen')} ${n.ch || 1}${n.v ? ':' + n.v : ''}</span>
            </div>
            <span class="xs muted">${n.date || ''}</span>
          </div>
          <div class="bold mt-1">${escapeHtml(n.title || 'Sin título')}</div>
          <p class="small mt-1 mb-2" style="white-space:pre-wrap">${escapeHtml(n.text || '')}</p>
          <div class="row">
            <button class="btn btn-sm" data-n-read="${n.book}:${n.ch}">Abrir pasaje</button>
            <button class="btn btn-sm" data-n-edit="${n.id}">Editar</button>
            <button class="btn btn-sm btn-danger" data-n-del="${n.id}">Eliminar</button>
          </div>
        </div>
      `).join('') : `<div class="card-soft small muted">No hay apuntes que mostrar. Toca "+ Nueva nota" o guarda una reflexión directamente desde un versículo en la Biblia.</div>`}
    `;

    root.querySelector('#nb-new-btn').onclick = () => {
      editingNote = { id: null, book: 'gen', ch: 1, v: '', cat: 'Reflexión', title: '', text: '' };
      render();
    };
    root.querySelector('#nb-exp-txt').onclick = () => {
      S().downloadFile(`Cuaderno-Bitacora-${S().localDateStr()}.txt`, S().formatNotesExport('txt'), 'text/plain;charset=utf-8');
      window.UI.toast('Apuntes exportados en .txt');
    };
    root.querySelector('#nb-exp-md').onclick = () => {
      S().downloadFile(`Cuaderno-Bitacora-${S().localDateStr()}.md`, S().formatNotesExport('md'), 'text/markdown;charset=utf-8');
      window.UI.toast('Apuntes exportados en .md');
    };
    root.querySelector('#nb-search').oninput = (e) => {
      searchQ = e.target.value;
      render();
      const inp = root.querySelector('#nb-search');
      inp.focus(); inp.setSelectionRange(searchQ.length, searchQ.length);
    };
    root.querySelectorAll('[data-ncat]').forEach(el => {
      el.onclick = () => { filterCat = el.dataset.ncat; render(); };
    });
    root.querySelectorAll('[data-n-read]').forEach(el => {
      el.onclick = () => {
        const [b, c] = el.dataset.nRead.split(':');
        window.App.navigate('bible', { book: b, ch: parseInt(c, 10) });
      };
    });
    root.querySelectorAll('[data-n-edit]').forEach(el => {
      el.onclick = () => {
        const found = st.notes.find(x => x.id === el.dataset.nEdit);
        if (found) { editingNote = { ...found }; render(); }
      };
    });
    root.querySelectorAll('[data-n-del]').forEach(el => {
      el.onclick = () => {
        st.notes = st.notes.filter(x => x.id !== el.dataset.nDel);
        S().saveState();
        render();
        window.UI.toast('Apunte eliminado.');
      };
    });

    if (editingNote) bindEditorEvents(root);
  }

  function renderEditorForm(n) {
    const bkOpts = window.BIBLE_BOOKS.map(b => `<option value="${b.id}" ${b.id===n.book?'selected':''}>${b.name}</option>`).join('');
    return `
      <div class="card" style="border-color:var(--accent)">
        <div class="card-title">${n.id ? 'Editar apunte' : 'Nuevo apunte'}</div>
        <div class="grid grid-3 mb-2">
          <select class="select" id="ne-book">${bkOpts}</select>
          <input class="input" id="ne-ch" type="number" min="1" max="150" placeholder="Cap." value="${n.ch || 1}" />
          <input class="input" id="ne-v" type="text" placeholder="Vers. (opc.)" value="${n.v || ''}" />
        </div>
        <div class="grid grid-2 mb-2">
          <select class="select" id="ne-cat">${CATS.map(c => `<option value="${c}" ${c===n.cat?'selected':''}>${c}</option>`).join('')}</select>
          <input class="input" id="ne-title" type="text" placeholder="Título breve" value="${escapeHtml(n.title || '')}" />
        </div>
        <textarea class="textarea mb-2" id="ne-text" placeholder="Escribe tu reflexión, bosquejo o duda...">${escapeHtml(n.text || '')}</textarea>
        <div class="row">
          <button class="btn btn-primary btn-sm" id="ne-save">Guardar apunte</button>
          <button class="btn btn-sm" id="ne-cancel">Cancelar</button>
        </div>
      </div>
    `;
  }

  function bindEditorEvents(root) {
    root.querySelector('#ne-cancel').onclick = () => { editingNote = null; render(); };
    root.querySelector('#ne-save').onclick = () => {
      const book = root.querySelector('#ne-book').value;
      const ch = Math.max(1, parseInt(root.querySelector('#ne-ch').value, 10) || 1);
      const v = root.querySelector('#ne-v').value.trim();
      const cat = root.querySelector('#ne-cat').value;
      const title = root.querySelector('#ne-title').value.trim() || 'Sin título';
      const text = root.querySelector('#ne-text').value.trim();
      if (!text) { window.UI.toast('Escribe algo en tu nota antes de guardar.'); return; }
      const st = S().state;
      if (editingNote.id) {
        const idx = st.notes.findIndex(x => x.id === editingNote.id);
        if (idx >= 0) st.notes[idx] = { ...st.notes[idx], book, ch, v, cat, title, text };
      } else {
        st.notes.push({
          id: 'n_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
          book, ch, v, cat, title, text,
          date: S().localDateStr()
        });
      }
      S().saveState();
      editingNote = null;
      render();
      window.UI.toast('Apunte guardado.');
    };
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  window.NotebookMod = { render };
})();
