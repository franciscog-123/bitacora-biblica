/* =====================================================================
   geography.js — Módulo 6: Geografía bíblica (Mapa SVG 100% offline,
                  8 etapas históricas desbloqueables, 3 viajes de Pablo
                  separados + Viaje a Roma, Zoom y Modo Enseñanza)
   ===================================================================== */
(function () {
  const S = () => window.Store;
  let stageIdx = 0;
  let paulSub = 'v1'; // 'v1' | 'v2' | 'v3' | 'v4'
  let selectedPin = null;
  let zoom = 1;
  let teachingMode = false;

  function getActiveRouteData(stage) {
    if (stage.subRoutes) return stage.subRoutes[paulSub] || stage.subRoutes.v1;
    return { label: stage.title, route: stage.route || [], pins: stage.pins || [] };
  }

  function buildWorldSvg(stage, routeData) {
    const w = 780 / zoom;
    const h = 440 / zoom;
    // Centrar el zoom alrededor del promedio de los pines o del Levante
    let cx = 390, cy = 225;
    if (routeData.pins && routeData.pins.length) {
      cx = routeData.pins.reduce((a, p) => a + p.x, 0) / routeData.pins.length;
      cy = routeData.pins.reduce((a, p) => a + p.y, 0) / routeData.pins.length;
    }
    const vx = Math.max(0, Math.min(780 - w, cx - w / 2));
    const vy = Math.max(0, Math.min(440 - h, cy - h / 2));

    const pts = (routeData.route || []).map(p => p.join(',')).join(' ');
    const pinsHtml = (routeData.pins || []).map((p, idx) => {
      const sel = selectedPin && selectedPin.name === p.name;
      return `
        <g class="map-pin" data-pin="${idx}">
          <circle cx="${p.x}" cy="${p.y}" r="${sel ? 11 : 8}" fill="${sel ? '#f59e0b' : '#38bdf8'}" stroke="#0b1120" stroke-width="2.2"/>
          <text x="${p.x}" y="${p.y - 12}" text-anchor="middle" font-size="${11/Math.sqrt(zoom)}" font-weight="700" fill="#f8fafc" stroke="#0b1120" stroke-width="2.5" paint-order="stroke">${p.name}</text>
        </g>`;
    }).join('');

    return `
      <svg class="map-svg" viewBox="${vx} ${vy} ${w} ${h}" role="img" aria-label="Mapa bíblico interactivo">
        <!-- Mar Mediterráneo (fondo azul profundo) -->
        <rect x="0" y="0" width="780" height="440" fill="#0c2b48"/>
        <!-- Masas continentales estilizadas: Europa sur, Italia, Grecia, Asia Menor, Levante, Egipto, Mesopotamia, Persia -->
        <!-- Italia -->
        <path d="M20,0 L125,0 L110,95 L138,145 L118,162 L75,112 L42,60 Z" fill="#2c3e2d" stroke="#476348" stroke-width="1.2"/>
        <!-- Sicilia y Malta -->
        <polygon points="82,174 114,174 102,196" fill="#2c3e2d" stroke="#476348" stroke-width="1"/>
        <circle cx="120" cy="215" r="4" fill="#3a523c"/>
        <!-- Grecia y Balcanes -->
        <path d="M125,0 L275,0 L260,82 L212,92 L195,120 L175,156 L142,158 L138,125 L125,65 Z" fill="#2c3e2d" stroke="#476348" stroke-width="1.2"/>
        <!-- Creta y Chipre -->
        <path d="M210,206 L278,205 L270,217 L206,216 Z" fill="#344b35" stroke="#476348" stroke-width="1"/>
        <path d="M342,202 L378,196 L382,206 L345,213 Z" fill="#344b35" stroke="#476348" stroke-width="1"/>
        <!-- Asia Menor (Anatolia) -->
        <path d="M240,96 L435,88 L475,148 L430,175 L345,172 L248,158 Z" fill="#3a4431" stroke="#58664b" stroke-width="1.2"/>
        <!-- Oriente Próximo, Levante, Arabia, Mesopotamia y Persia -->
        <path d="M430,88 L780,80 L780,440 L340,440 L318,370 L358,318 L378,265 L392,205 L430,175 Z" fill="#463e2c" stroke="#665a40" stroke-width="1.2"/>
        <!-- África Norte y Egipto -->
        <path d="M0,255 L298,295 L322,360 L355,440 L0,440 Z" fill="#4d412c" stroke="#6b5c3f" stroke-width="1.2"/>
        <!-- Mar Rojo (golfo de Suez y Áqaba) -->
        <path d="M312,340 L355,440 L398,440 L376,375 L342,355 Z" fill="#0c2b48"/>
        <!-- Golfo Pérsico -->
        <path d="M672,272 L780,315 L780,415 L710,375 Z" fill="#0c2b48"/>
        <!-- Río Nilo -->
        <path d="M286,298 Q292,350 282,440" fill="none" stroke="#1d6fa5" stroke-width="3.2"/>
        <!-- Río Jordán, Mar de Galilea y Mar Muerto -->
        <ellipse cx="404" cy="228" rx="4" ry="7" fill="#1d6fa5"/>
        <line x1="404" y1="235" x2="404" y2="278" stroke="#1d6fa5" stroke-width="2"/>
        <ellipse cx="404" cy="287" rx="5" ry="12" fill="#1d6fa5"/>
        <!-- Tigris y Éufrates -->
        <path d="M490,115 Q560,175 660,260" fill="none" stroke="#1d6fa5" stroke-width="2.2"/>
        <path d="M525,112 Q615,155 675,260" fill="none" stroke="#1d6fa5" stroke-width="2.2"/>
        <!-- Etiquetas geográficas de orientación -->
        <text x="200" y="255" font-size="11" fill="#7fb5d9" font-style="italic" opacity="0.8">Mar Mediterráneo</text>
        <text x="416" y="425" font-size="10" fill="#cbb78f" opacity="0.7">Arabia</text>
        <text x="210" y="380" font-size="11" fill="#cbb78f" opacity="0.7">Egipto</text>
        <text x="580" y="198" font-size="10" fill="#cbb78f" opacity="0.7">Mesopotamia</text>
        <text x="305" y="132" font-size="10" fill="#b9c7a8" opacity="0.75">Asia Menor</text>

        <!-- Ruta activa -->
        ${pts ? `<polyline points="${pts}" fill="none" stroke="#f59e0b" stroke-width="${3/Math.sqrt(zoom)}" stroke-dasharray="6,4" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
        <!-- Puntos -->
        ${pinsHtml}
      </svg>
    `;
  }

  function render() {
    const root = document.getElementById('view-geography');
    if (!root) return;
    const stage = window.GEO_STAGES[stageIdx] || window.GEO_STAGES[0];
    const unlocked = S().isUnlocked(stage.unlock[0], stage.unlock[1]);
    const routeData = getActiveRouteData(stage);

    root.innerHTML = `
      <div class="section-header">
        <div>
          <h1>Geografía bíblica</h1>
          <p>8 etapas históricas desbloqueables según tu lectura.</p>
        </div>
        <button class="btn btn-sm" id="geo-teach-btn">${teachingMode ? 'Salir de pantalla completa' : '📺 Modo Enseñanza'}</button>
      </div>

      <div class="tab-bar">
        ${window.GEO_STAGES.map((st, idx) => {
          const ok = S().isUnlocked(st.unlock[0], st.unlock[1]);
          return `<button class="tab-btn ${idx===stageIdx?'active':''}" data-stage="${idx}">${ok ? '' : '🔒 '}${idx+1}. ${st.title.replace(/^\d+\.\s*/, '')}</button>`;
        }).join('')}
      </div>

      ${stage.subRoutes ? `
        <div class="tab-bar">
          ${Object.entries(stage.subRoutes).map(([k, v]) => `
            <button class="tab-btn ${paulSub===k?'active':''}" data-paul="${k}">${v.label}</button>
          `).join('')}
        </div>` : ''}

      <div class="card">
        <div class="row between mb-1">
          <div>
            <strong>${stage.title}</strong>
            <div class="xs muted">${stage.era} · ${stage.desc}</div>
          </div>
          <div class="row">
            <button class="btn btn-sm" id="geo-z-out">−</button>
            <button class="btn btn-sm" id="geo-z-reset">${Math.round(zoom*100)}%</button>
            <button class="btn btn-sm" id="geo-z-in">+</button>
          </div>
        </div>

        ${!unlocked ? `
          <div class="card-soft mb-2" style="border:1px dashed var(--accent)">
            <span class="small">🔒 Etapa aún por descubrir (se desbloquea al llegar a <strong>${window.getBookLabel(stage.unlock[0])} ${stage.unlock[1]}</strong>). Puedes explorar el mapa igualmente o avanzar en tu Plan de lectura.</span>
          </div>` : ''}

        <div class="map-wrap ${teachingMode ? 'teaching' : ''}" id="geo-map-container">
          ${teachingMode ? `<div class="row between" style="padding:8px 12px;background:#0b1120;border-bottom:1px solid #334155">
            <strong class="small" style="color:#f1f5f9">${stage.title} ${stage.subRoutes ? '— ' + routeData.label : ''}</strong>
            <button class="btn btn-sm btn-primary" id="geo-exit-teach">Cerrar</button>
          </div>` : ''}
          ${buildWorldSvg(stage, routeData)}
        </div>

        <div class="card-soft mt-2" id="geo-pin-card">
          ${selectedPin ? (() => {
            const [pb, pc] = selectedPin.ref.split(':');
            return `<div class="row between">
              <div style="flex:1;min-width:190px">
                <div class="bold small">${selectedPin.name} <span class="chip">${window.BOOK_MAP[pb].abbr} ${pc}</span></div>
                <div class="small muted mt-1">${selectedPin.info}</div>
              </div>
              <div class="row">
                <button class="btn btn-sm btn-primary" data-geo-read="${pb}:${pc}">Leer</button>
                <button class="btn btn-sm" data-geo-study="${pb}:${pc}">Contexto</button>
              </div>
            </div>`;
          })() : `<div class="small muted">Toca cualquier punto del mapa (${routeData.pins.length} ubicaciones en esta etapa) para ver detalles y abrir el capítulo correspondiente.</div>`}
        </div>
      </div>
    `;

    root.querySelectorAll('[data-stage]').forEach(el => {
      el.onclick = () => { stageIdx = parseInt(el.dataset.stage, 10); selectedPin = null; zoom = 1; render(); };
    });
    root.querySelectorAll('[data-paul]').forEach(el => {
      el.onclick = () => { paulSub = el.dataset.paul; selectedPin = null; zoom = 1; render(); };
    });
    root.querySelector('#geo-z-in').onclick = () => { zoom = Math.min(2.6, zoom + 0.35); render(); };
    root.querySelector('#geo-z-out').onclick = () => { zoom = Math.max(1, zoom - 0.35); render(); };
    root.querySelector('#geo-z-reset').onclick = () => { zoom = 1; render(); };
    root.querySelector('#geo-teach-btn').onclick = () => { teachingMode = !teachingMode; render(); };
    const ex = root.querySelector('#geo-exit-teach');
    if (ex) ex.onclick = () => { teachingMode = false; render(); };

    root.querySelectorAll('[data-pin]').forEach(el => {
      el.onclick = () => {
        selectedPin = routeData.pins[parseInt(el.dataset.pin, 10)];
        render();
      };
    });
    root.querySelectorAll('[data-geo-read]').forEach(el => {
      el.onclick = () => {
        const [b, c] = el.dataset.geoRead.split(':');
        teachingMode = false;
        window.App.navigate('bible', { book: b, ch: parseInt(c, 10) });
      };
    });
    root.querySelectorAll('[data-geo-study]').forEach(el => {
      el.onclick = () => {
        const [b, c] = el.dataset.geoStudy.split(':');
        teachingMode = false;
        window.App.navigate('study', { book: b, ch: parseInt(c, 10) });
      };
    });
  }

  window.GeoMod = { render };
})();
