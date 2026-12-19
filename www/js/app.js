/* =====================================================================
   app.js — Núcleo de Bitácora Bíblica v0.1: Navegación, Drawer,
            Barra inferior opcional, Configuración completa, Asistente
            inicial de punto de partida, Pregunta de día anterior y UI.
   ===================================================================== */
(function () {
  const S = () => window.Store;
  let currentView = 'plan';

  const MODULES = [
    { id: 'plan',      title: 'Plan de lectura',    short: 'Plan',      sub: 'Avance, calendario e historial' },
    { id: 'bible',     title: 'Biblia',             short: 'Biblia',    sub: 'RVR1909 + importador .json' },
    { id: 'practice',  title: 'Práctica y memoria', short: 'Práctica',  sub: '6 retos y búsqueda física' },
    { id: 'study',     title: 'Contexto y estudio', short: 'Estudio',   sub: '66 libros reales y análisis' },
    { id: 'lineage',   title: 'Linajes bíblicos',   short: 'Linajes',   sub: 'Árbol y biografías' },
    { id: 'geography', title: 'Geografía bíblica',  short: 'Mapas',     sub: '8 etapas y viajes de Pablo' },
    { id: 'notebook',  title: 'Cuaderno de estudio',short: 'Cuaderno',  sub: 'Apuntes, bosquejos y exportación' }
  ];

  const ICONS = {
    plan: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    bible: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    practice: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
    study: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    lineage: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="5" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M12 7.5v4M6 15.5v-2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2"/></svg>',
    geography: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>',
    notebook: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>'
  };

  // --- UI helpers (Toast + Modal) ---
  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function openModal(title, bodyHtml, onReady) {
    closeModal();
    const ov = document.createElement('div');
    ov.className = 'modal-overlay';
    ov.id = 'active-modal';
    ov.innerHTML = `
      <div class="modal-box" role="dialog" aria-modal="true">
        <div class="modal-head">
          <h2>${title}</h2>
          <button class="icon-btn" id="modal-close-x" aria-label="Cerrar">✕</button>
        </div>
        <div class="modal-content">${bodyHtml}</div>
      </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#modal-close-x').onclick = closeModal;
    ov.onclick = (e) => { if (e.target === ov) closeModal(); };
    if (typeof onReady === 'function') onReady(ov);
  }

  function closeModal() {
    const existing = document.getElementById('active-modal');
    if (existing) existing.remove();
  }

  window.UI = { toast, openModal, closeModal };

  // --- Tema y barra inferior ---
  function applyTheme(themeId) {
    const t = themeId || S().state.theme || 'slate';
    document.documentElement.setAttribute('data-theme', t);
    S().state.theme = t;
    S().saveState();
  }

  function renderNavAndBottomBar() {
    const navList = document.getElementById('drawer-nav-list');
    if (navList) {
      navList.innerHTML = MODULES.map(m => `
        <button class="nav-item ${m.id===currentView?'active':''}" data-nav="${m.id}">
          ${ICONS[m.id]}
          <span>${m.title}<small>${m.sub}</small></span>
          ${m.id==='bible' && window.PracticeMod && window.PracticeMod.isLocked() ? '<span class="nav-badge">🔒</span>' : ''}
        </button>
      `).join('');
      navList.querySelectorAll('[data-nav]').forEach(btn => {
        btn.onclick = () => { closeDrawers(); navigate(btn.dataset.nav); };
      });
    }

    const bb = document.getElementById('bottom-bar');
    if (S().state.bottomBarEnabled) {
      document.body.classList.add('has-bottom-bar');
      bb.classList.remove('hidden');
      const slots = S().state.bottomBarSlots || ['plan','bible','lineage','geography'];
      bb.innerHTML = slots.map(id => {
        const meta = MODULES.find(m => m.id === id) || MODULES[0];
        return `<button class="bb-btn ${id===currentView?'active':''}" data-bb="${id}">
          ${ICONS[id]}<span>${meta.short}</span>
        </button>`;
      }).join('');
      bb.querySelectorAll('[data-bb]').forEach(btn => {
        btn.onclick = () => navigate(btn.dataset.bb);
      });
    } else {
      document.body.classList.remove('has-bottom-bar');
      bb.classList.add('hidden');
    }
  }

  function navigate(viewId, opts) {
    currentView = viewId;
    document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
    const tgt = document.getElementById('view-' + viewId);
    if (tgt) tgt.classList.add('active');
    const hdrSub = document.getElementById('header-subtitle');
    const m = MODULES.find(x => x.id === viewId);
    if (hdrSub && m) hdrSub.textContent = m.title;

    renderNavAndBottomBar();
    if (viewId === 'plan') window.PlanMod.render();
    else if (viewId === 'bible') window.BibleMod.render(opts);
    else if (viewId === 'practice') window.PracticeMod.render();
    else if (viewId === 'study') window.StudyMod.render(opts);
    else if (viewId === 'lineage') window.LineageMod.render();
    else if (viewId === 'geography') window.GeoMod.render();
    else if (viewId === 'notebook') window.NotebookMod.render(opts);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // --- Drawers ---
  function closeDrawers() {
    document.getElementById('nav-drawer').classList.remove('open');
    document.getElementById('settings-drawer').classList.remove('open');
    document.getElementById('drawer-backdrop').classList.remove('open');
  }

  function openNavDrawer() {
    closeDrawers();
    renderNavAndBottomBar();
    document.getElementById('nav-drawer').classList.add('open');
    document.getElementById('drawer-backdrop').classList.add('open');
  }

  async function openSettings() {
    closeDrawers();
    await renderSettingsDrawer();
    document.getElementById('settings-drawer').classList.add('open');
    document.getElementById('drawer-backdrop').classList.add('open');
  }

  async function renderSettingsDrawer() {
    const body = document.getElementById('settings-body');
    const st = S().state;
    const savedBibles = await S().listBiblesInDB();
    const dayNames = ['D','L','M','X','J','V','S'];

    body.innerHTML = `
      <!-- 1. Traducción Bíblica -->
      <details class="accordion" open>
        <summary>1. Traducción Bíblica (Offline)</summary>
        <div class="accordion-body">
          <label class="xs bold muted">Traducción activa</label>
          <select class="select mt-1 mb-2" id="set-bible-sel">
            <option value="rvr1909" ${st.activeBible==='rvr1909'?'selected':''}>Reina-Valera 1909 (Incluida)</option>
            ${savedBibles.map(b => `<option value="${b.id}" ${st.activeBible===b.id?'selected':''}>${b.meta.name || b.id}</option>`).join('')}
          </select>
          <label class="btn btn-sm btn-primary btn-block" for="set-bible-file">Importar traducción propia (.json, ej. RVR1960)</label>
          <input id="set-bible-file" type="file" accept=".json,application/json" class="hidden" />
          <div class="xs muted mt-1">Se guarda localmente en IndexedDB (no ocupa el límite de 5 MB y nunca sale del teléfono).</div>
          ${savedBibles.map(b => `
            <div class="row between xs mt-1" style="padding:4px 0;border-bottom:1px solid var(--border)">
              <span>${b.meta.name || b.id}</span>
              <button class="btn btn-sm btn-danger" data-del-bible="${b.id}">Quitar</button>
            </div>`).join('')}
        </div>
      </details>

      <!-- 2. Plan y Objetivo -->
      <details class="accordion">
        <summary>2. Plan de lectura y meta</summary>
        <div class="accordion-body">
          <label class="xs bold muted">Plan actual</label>
          <select class="select mt-1 mb-2" id="set-plan">
            <option value="sequential" ${st.plan==='sequential'?'selected':''}>Secuencial clásico (Gén → Apoc)</option>
            <option value="parallel" ${st.plan==='parallel'?'selected':''}>AT y NT en paralelo</option>
            <option value="chrono" ${st.plan==='chrono'?'selected':''}>Orden cronológico</option>
            <option value="wisdom_gospels" ${st.plan==='wisdom_gospels'?'selected':''}>Sabiduría y Evangelios</option>
          </select>
          <label class="xs bold muted">Objetivo diario (capítulos)</label>
          <select class="select mt-1 mb-2" id="set-goal">
            <option value="0" ${st.dailyGoal===0?'selected':''}>Ritmo libre</option>
            ${[1,2,3,4,5].map(n => `<option value="${n}" ${st.dailyGoal===n?'selected':''}>${n} capítulo(s) al día</option>`).join('')}
          </select>
          <button class="btn btn-sm btn-block" id="set-reopen-onboard">Reabrir asistente de punto de partida</button>
        </div>
      </details>

      <!-- 3. Recordatorios Inteligentes -->
      <details class="accordion">
        <summary>3. Recordatorios inteligentes</summary>
        <div class="accordion-body">
          <div class="switch-row">
            <div>
              <div class="small bold">Activar recordatorios diarios</div>
              <div class="xs muted">Hasta 3 avisos c/30 min · último a las 9:00 p. m.</div>
            </div>
            <label class="switch">
              <input type="checkbox" id="set-rem-en" ${st.reminder.enabled?'checked':''}/>
              <span class="slider"></span>
            </label>
          </div>
          <label class="xs bold muted mt-1">Hora estimada de lectura</label>
          <input class="input mt-1 mb-2" type="time" id="set-rem-time" value="${st.reminder.time || '07:30'}"/>
          <div class="xs bold muted mb-1">Días activos</div>
          <div class="row mb-2" style="gap:4px">
            ${dayNames.map((dn, idx) => {
              const on = st.reminder.days.includes(idx);
              return `<button class="btn btn-sm ${on?'btn-primary':''}" style="padding:5px 8px" data-rem-day="${idx}">${dn}</button>`;
            }).join('')}
          </div>
          <button class="btn btn-sm btn-block" id="set-rem-test">Probar notificación</button>
        </div>
      </details>

      <!-- 4. Apariencia y Barra Inferior -->
      <details class="accordion">
        <summary>4. Apariencia y barra inferior</summary>
        <div class="accordion-body">
          <div class="switch-row mb-2">
            <div>
              <div class="small bold">Barra inferior rápida (4 iconos)</div>
              <div class="xs muted">Desactivada por defecto para pantalla limpia.</div>
            </div>
            <label class="switch">
              <input type="checkbox" id="set-bb-en" ${st.bottomBarEnabled?'checked':''}/>
              <span class="slider"></span>
            </label>
          </div>
          ${st.bottomBarEnabled ? `
            <div class="grid grid-2 mb-2">
              ${[0,1,2,3].map(i => `
                <select class="select" data-bb-slot="${i}">
                  ${MODULES.map(m => `<option value="${m.id}" ${st.bottomBarSlots[i]===m.id?'selected':''}>${m.short}</option>`).join('')}
                </select>`).join('')}
            </div>` : ''}
          <div class="xs bold muted mb-1">Tema visual (10 estilos)</div>
          <div class="theme-grid">
            ${window.APP_THEMES.map(t => `
              <button class="theme-opt ${st.theme===t.id?'active':''}" data-theme-pick="${t.id}">
                <span class="theme-dot" style="background:${t.dot};border-color:${t.accent}"></span>${t.name}
              </button>`).join('')}
          </div>
        </div>
      </details>

      <!-- 5. Datos y Compartir -->
      <details class="accordion">
        <summary>5. Respaldo y compartir progreso</summary>
        <div class="accordion-body">
          <button class="btn btn-sm btn-block mb-1" id="set-exp-json">Descargar respaldo completo (.json)</button>
          <label class="btn btn-sm btn-block mb-1" for="set-imp-json">Restaurar respaldo (.json)</label>
          <input id="set-imp-json" type="file" accept=".json,application/json" class="hidden"/>
          <button class="btn btn-sm btn-block mb-1" id="set-exp-notes-txt">Exportar apuntes (.txt)</button>
          <button class="btn btn-sm btn-block mb-2" id="set-exp-notes-md">Exportar apuntes (.md)</button>
          <button class="btn btn-sm btn-primary btn-block" id="set-share-progress">Compartir mi progreso (voluntario)</button>
          <div class="xs muted mt-1">Comparte solo tus métricas (sin notas privadas) mediante tu app de mensajería preferida.</div>
        </div>
      </details>

      <!-- 6. Privacidad y Reinicio -->
      <details class="accordion">
        <summary>6. Privacidad y mantenimiento</summary>
        <div class="accordion-body">
          <div class="card-soft small mb-2">
            <strong>100 % Offline · Sin rastreadores</strong>
            <div class="xs muted mt-1">El APK se compila eliminando el permiso <code>INTERNET</code>. Nada sale de tu teléfono salvo que tú decidas exportarlo o compartirlo.</div>
          </div>
          <button class="btn btn-sm btn-danger btn-block" id="set-reset-all">Reiniciar todos los datos</button>
        </div>
      </details>
    `;

    // Bind events
    body.querySelector('#set-bible-sel').onchange = (e) => {
      st.activeBible = e.target.value;
      S().saveState();
      if (currentView === 'bible') window.BibleMod.render();
      toast('Traducción actualizada.');
    };
    body.querySelector('#set-bible-file').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        toast('Procesando archivo JSON...');
        const text = await file.text();
        const raw = JSON.parse(text.replace(/^\uFEFF/, ''));
        const norm = S().normalizeImportedBible(raw, file.name.replace(/\.json$/i, ''));
        if (!norm) { toast('Formato JSON no reconocido.'); return; }
        const newId = 'custom_' + Date.now();
        await S().saveBibleToDB({
          id: newId,
          meta: { id: newId, name: norm.label, short: norm.label.slice(0, 10) },
          books: norm.books
        });
        st.activeBible = newId;
        S().saveState();
        window.BibleMod.clearCache(newId);
        await renderSettingsDrawer();
        if (currentView === 'bible') window.BibleMod.render();
        toast(`Traducción "${norm.label}" guardada offline.`);
      } catch (err) {
        toast('Error leyendo el JSON: ' + err.message);
      }
    };
    body.querySelectorAll('[data-del-bible]').forEach(btn => {
      btn.onclick = async () => {
        const id = btn.dataset.delBible;
        await S().deleteBibleFromDB(id);
        window.BibleMod.clearCache(id);
        if (st.activeBible === id) { st.activeBible = 'rvr1909'; S().saveState(); }
        await renderSettingsDrawer();
        if (currentView === 'bible') window.BibleMod.render();
        toast('Traducción eliminada.');
      };
    });

    body.querySelector('#set-plan').onchange = (e) => { st.plan = e.target.value; S().saveState(); if (currentView === 'plan') window.PlanMod.render(); };
    body.querySelector('#set-goal').onchange = (e) => { st.dailyGoal = parseInt(e.target.value, 10); S().saveState(); if (currentView === 'plan') window.PlanMod.render(); };
    body.querySelector('#set-reopen-onboard').onclick = () => { closeDrawers(); openOnboardingModal(); };

    body.querySelector('#set-rem-en').onchange = async (e) => {
      st.reminder.enabled = e.target.checked;
      S().saveState();
      const res = await window.NativeBridge.syncReminders();
      if (st.reminder.enabled && res.reason === 'denied') toast('Activa el permiso de notificaciones en Android.');
      else toast(st.reminder.enabled ? 'Recordatorios activados.' : 'Recordatorios desactivados.');
    };
    body.querySelector('#set-rem-time').onchange = async (e) => {
      st.reminder.time = e.target.value || '07:30';
      S().saveState();
      await window.NativeBridge.syncReminders();
      toast('Hora actualizada.');
    };
    body.querySelectorAll('[data-rem-day]').forEach(btn => {
      btn.onclick = async () => {
        const d = parseInt(btn.dataset.remDay, 10);
        const idx = st.reminder.days.indexOf(d);
        if (idx >= 0) st.reminder.days.splice(idx, 1); else st.reminder.days.push(d);
        S().saveState();
        await window.NativeBridge.syncReminders();
        renderSettingsDrawer();
      };
    });
    body.querySelector('#set-rem-test').onclick = () => window.NativeBridge.sendTestNotification();

    body.querySelector('#set-bb-en').onchange = (e) => {
      st.bottomBarEnabled = e.target.checked;
      S().saveState();
      renderNavAndBottomBar();
      renderSettingsDrawer();
    };
    body.querySelectorAll('[data-bb-slot]').forEach(sel => {
      sel.onchange = () => {
        st.bottomBarSlots[parseInt(sel.dataset.bbSlot, 10)] = sel.value;
        S().saveState();
        renderNavAndBottomBar();
      };
    });
    body.querySelectorAll('[data-theme-pick]').forEach(btn => {
      btn.onclick = () => { applyTheme(btn.dataset.themePick); renderSettingsDrawer(); };
    });

    body.querySelector('#set-exp-json').onclick = () => {
      S().downloadFile(`Bitacora-Biblica-Respaldo-${S().localDateStr()}.json`, JSON.stringify(st, null, 2), 'application/json');
      toast('Respaldo JSON descargado.');
    };
    body.querySelector('#set-imp-json').onchange = async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const imported = JSON.parse(await f.text());
        if (imported && typeof imported.chapters === 'object') {
          localStorage.setItem('bitacora_biblica_state_v1', JSON.stringify(imported));
          location.reload();
        } else { toast('Archivo de respaldo inválido.'); }
      } catch (err) { toast('Error leyendo respaldo.'); }
    };
    body.querySelector('#set-exp-notes-txt').onclick = () => S().downloadFile(`Cuaderno-${S().localDateStr()}.txt`, S().formatNotesExport('txt'), 'text/plain;charset=utf-8');
    body.querySelector('#set-exp-notes-md').onclick = () => S().downloadFile(`Cuaderno-${S().localDateStr()}.md`, S().formatNotesExport('md'), 'text/markdown;charset=utf-8');
    body.querySelector('#set-share-progress').onclick = () => window.NativeBridge.shareText('Mi progreso — Bitácora Bíblica', S().buildProgressShareText());

    // Confirmación doble de reinicio
    body.querySelector('#set-reset-all').onclick = () => {
      closeDrawers();
      openModal('Reiniciar todos los datos', `
        <p class="small">Esta acción borrará tu historial, notas, subrayados, favoritos y progreso. ¿Deseas continuar?</p>
        <p class="xs muted mb-2">Recomendación: descarga primero un respaldo <strong>.json</strong> desde Configuración.</p>
        <div class="row">
          <button class="btn btn-sm" id="rst-cancel">Cancelar</button>
          <button class="btn btn-danger btn-sm" id="rst-step2">Sí, quiero borrar todo</button>
        </div>
      `, (ov) => {
        ov.querySelector('#rst-cancel').onclick = closeModal;
        ov.querySelector('#rst-step2').onclick = () => {
          ov.querySelector('.modal-content').innerHTML = `
            <p class="small bold" style="color:var(--danger)">Segunda confirmación: ¿seguro que deseas reiniciar desde cero?</p>
            <div class="row mt-2">
              <button class="btn btn-sm" id="rst-c2">No, conservar datos</button>
              <button class="btn btn-danger btn-sm" id="rst-final">Confirmar reinicio total</button>
            </div>`;
          ov.querySelector('#rst-c2').onclick = closeModal;
          ov.querySelector('#rst-final').onclick = () => {
            S().resetAllState();
            closeModal();
            navigate('plan');
            toast('Bitácora Bíblica reiniciada.');
          };
        };
      });
    };
  }

  // --- Asistente de punto de partida (Onboarding) ---
  function openOnboardingModal() {
    const bkOpts = window.BIBLE_BOOKS.map(b => `<option value="${b.id}">${b.name}</option>`).join('');
    const html = `
      <p class="small muted mt-0">Bienvenido a <strong>Bitácora Bíblica</strong> (100 % offline y sin rastreadores). Configura tu punto de partida en 10 segundos:</p>
      <div class="card-soft mb-2">
        <div class="xs bold muted mb-1">1. ¿DÓNDE COMIENZAS?</div>
        <label class="row small mb-1" style="cursor:pointer"><input type="radio" name="ob-start" value="genesis" checked/> Empiezo desde Génesis 1</label>
        <label class="row small" style="cursor:pointer"><input type="radio" name="ob-start" value="mid"/> Ya llevo avance en mi Biblia física</label>
        <div id="ob-mid-pick" class="grid grid-2 mt-2 hidden">
          <select class="select" id="ob-book">${bkOpts}</select>
          <input class="input" id="ob-ch" type="number" min="1" max="150" value="1" placeholder="Cap. actual"/>
        </div>
        <div id="ob-mid-note" class="xs muted mt-1 hidden">Los capítulos anteriores quedarán marcados como <strong>Leídos previamente</strong> (con borde punteado) para distinguirlos de lo que estudies en la app, y desbloquearán tus Linajes y Mapas.</div>
      </div>
      <div class="card-soft mb-2">
        <div class="xs bold muted mb-1">2. META DIARIA Y RECORDATORIO</div>
        <div class="grid grid-2">
          <select class="select" id="ob-goal">
            <option value="1">1 cap./día</option>
            <option value="2" selected>2 caps./día</option>
            <option value="3">3 caps./día</option>
            <option value="4">4 caps./día</option>
            <option value="5">5 caps./día</option>
            <option value="0">Ritmo libre</option>
          </select>
          <input class="input" id="ob-time" type="time" value="07:30"/>
        </div>
        <label class="row xs mt-1" style="cursor:pointer"><input type="checkbox" id="ob-rem-en"/> Activar recordatorios diarios (3 intentos c/30m, fin 9 p. m.)</label>
      </div>
      <button class="btn btn-primary btn-block" id="ob-save">Comenzar mi lectura</button>
    `;

    openModal('Configuración inicial', html, (ov) => {
      const radios = ov.querySelectorAll('input[name="ob-start"]');
      const midPick = ov.querySelector('#ob-mid-pick');
      const midNote = ov.querySelector('#ob-mid-note');
      radios.forEach(r => r.onchange = () => {
        const isMid = ov.querySelector('input[name="ob-start"]:checked').value === 'mid';
        midPick.classList.toggle('hidden', !isMid);
        midNote.classList.toggle('hidden', !isMid);
      });
      ov.querySelector('#ob-save').onclick = async () => {
        const isMid = ov.querySelector('input[name="ob-start"]:checked').value === 'mid';
        if (isMid) {
          const bk = ov.querySelector('#ob-book').value;
          const ch = Math.max(1, parseInt(ov.querySelector('#ob-ch').value, 10) || 1);
          const count = S().markPreviousBatch(bk, ch);
          toast(`${count} capítulos marcados como leídos previamente.`);
        }
        S().state.dailyGoal = parseInt(ov.querySelector('#ob-goal').value, 10);
        S().state.reminder.time = ov.querySelector('#ob-time').value || '07:30';
        S().state.reminder.enabled = ov.querySelector('#ob-rem-en').checked;
        S().state.onboardingDone = true;
        S().saveState();
        await window.NativeBridge.syncReminders();
        closeModal();
        navigate('plan');
      };
    });
  }

  // --- Pregunta amable por el día anterior sin actividad ---
  function checkMissedYesterday() {
    const st = S().state;
    const today = S().localDateStr();
    const yDate = new Date(); yDate.setDate(yDate.getDate() - 1);
    const yesterday = S().localDateStr(yDate);

    if (st.onboardingDone && st.installedAt <= yesterday && st.lastMissedPromptDate !== yesterday) {
      const yEntry = st.history[yesterday];
      if (!yEntry || (!yEntry.count && !yEntry.pause)) {
        st.lastMissedPromptDate = yesterday;
        S().saveState();
        const nxt = window.PlanMod.getNextChapterForPlan();
        const nxtLabel = nxt ? `${window.getBookLabel(nxt.book)} ${nxt.ch}` : 'un capítulo';
        openModal('¿Cómo te fue ayer?', `
          <p class="small">Ayer (<strong>${yesterday}</strong>) no registraste lectura ni pausa. No pasa nada: ¿qué prefieres hacer?</p>
          <div class="grid" style="gap:8px">
            <button class="btn btn-success btn-block" id="md-yes">✓ Sí leí y lo olvidé marcar (${nxtLabel})</button>
            <button class="btn btn-block" id="md-pause">⏸️ Fue día de pausa (proteger mi racha)</button>
            <button class="btn btn-ghost btn-block" id="md-skip">Seguir hoy con calma</button>
          </div>
        `, (ov) => {
          ov.querySelector('#md-yes').onclick = () => {
            if (nxt) S().recordChapterRead(nxt.book, nxt.ch, yesterday);
            closeModal();
            window.PlanMod.render();
            toast(`Lectura registrada en ${yesterday}.`);
          };
          ov.querySelector('#md-pause').onclick = () => {
            S().togglePauseDay(yesterday);
            closeModal();
            window.PlanMod.render();
            toast(`Pausa registrada para ${yesterday}. Racha protegida.`);
          };
          ov.querySelector('#md-skip').onclick = closeModal;
        });
      }
    }
    st.lastOpenedDate = today;
    S().saveState();
  }

  // --- Bootstrap ---
  async function init() {
    applyTheme(S().state.theme);
    document.getElementById('btn-menu').onclick = openNavDrawer;
    document.getElementById('btn-settings').onclick = openSettings;
    document.getElementById('drawer-backdrop').onclick = closeDrawers;
    document.getElementById('nav-close').onclick = closeDrawers;
    document.getElementById('settings-close').onclick = closeDrawers;

    await window.NativeBridge.initNotifications(async (actionId) => {
      if (actionId === 'done') {
        const nxt = window.PlanMod.getNextChapterForPlan();
        if (nxt) S().recordChapterRead(nxt.book, nxt.ch);
        await window.NativeBridge.syncReminders();
        navigate('plan');
        toast('¡Excelente! Lectura de hoy registrada.');
      } else if (actionId === 'snooze') {
        await window.NativeBridge.snooze30Min();
        toast('Te recordaremos en 30 minutos.');
      } else if (actionId === 'pause') {
        S().togglePauseDay(S().localDateStr());
        await window.NativeBridge.syncReminders();
        navigate('plan');
        toast('Hoy quedó en pausa. Tu racha sigue protegida.');
      }
    });

    navigate('plan');
    if (!S().state.onboardingDone) {
      openOnboardingModal();
    } else {
      checkMissedYesterday();
      window.NativeBridge.syncReminders();
    }
  }

  window.App = { navigate, openSettings, toast };
  document.addEventListener('DOMContentLoaded', init);
})();
