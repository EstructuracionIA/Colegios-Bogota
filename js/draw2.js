// Dibujos: proyección de cierres, área del lote, ficha del colegio y censo SED 2025
(function () {
  const CB = window.CB;

  // ---------- proyección ----------
  dash.draw('k_anios', (el) => {
    const d = dash.data('proy'); if (CB.wait(el, d.status)) return;
    el.replaceChildren();
    d.data.forEach((x, i) => {
      const c = document.createElement('div'); c.className = 'cb-card cb-kpi'; c.id = 'k-anio-' + x.anio;
      const l = document.createElement('p'); l.className = 'lab'; l.textContent = `Cierres esperados ${x.anio}`;
      const v = document.createElement('p'); v.className = 'val'; v.textContent = CB.n(x.esperados);
      v.dataset.source = 'proy'; v.dataset.field = 'esperados'; v.dataset.row = String(i);
      const s = document.createElement('p'); s.className = 'sub';
      const a = document.createElement('span'); a.textContent = CB.n(x.asignados); a.dataset.source = 'proy'; a.dataset.field = 'asignados'; a.dataset.row = String(i);
      s.append(a, document.createTextNode(' colegios en la lista'));
      c.append(l, v, s); el.appendChild(c);
    });
  });
  dash.draw('ch_proy', (el) => {
    const d = dash.data('proy'); if (CB.wait(el, d.status)) return;
    el.replaceChildren();
    const rows = d.data; const W = Math.max(280, el.clientWidth), H = 280, ml = 40;
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', 'Cierres esperados por año y nivel de riesgo');
    const st = d3.stack().keys(CB.NIV)(rows);
    const x = d3.scaleBand().domain(rows.map((r) => r.anio)).range([ml, W - 8]).padding(0.3);
    const y = d3.scaleLinear().domain([0, (d3.max(rows, (r) => r.esperados) || 1) * 1.15]).nice().range([H - 26, 10]);
    svg.append('g').attr('class', 'grid').attr('transform', `translate(${ml},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - ml - 8)).tickFormat(''));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${ml},0)`).call(d3.axisLeft(y).ticks(5));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - 26})`).call(d3.axisBottom(x));
    const tip = CB.tip(el);
    st.forEach((s) => svg.append('g').selectAll('rect').data(s).join('rect').attr('x', (p) => x(p.data.anio)).attr('width', x.bandwidth()).attr('y', (p) => y(p[1])).attr('height', (p) => Math.max(0, y(p[0]) - y(p[1]))).style('fill', CB.rcol(s.key))
      .on('mousemove', (ev, p) => CB.showTip(el, tip, ev, [String(p.data.anio), `Alerta ${s.key.toLowerCase()}: ${CB.n1(p.data[s.key])}`, `Total esperado: ${CB.n1(p.data.esperados)}`, `Colegios en la lista: ${CB.n(p.data.asignados)}`])).on('mouseleave', () => CB.hideTip(tip)));
    svg.append('g').selectAll('text').data(rows).join('text').attr('class', 'lbl').attr('text-anchor', 'middle').attr('x', (r) => x(r.anio) + x.bandwidth() / 2).attr('y', (r) => y(r.esperados) - 5).text((r) => CB.n1(r.esperados));
    const lg = document.createElement('div'); lg.className = 'cb-legend';
    CB.NIV.forEach((n) => { const s = document.createElement('span'); const i = document.createElement('i'); i.style.background = CB.rcol(n); s.append(i, document.createTextNode('Alerta ' + n.toLowerCase())); lg.appendChild(s); });
    el.appendChild(lg);
  });
  dash.draw('heat', (el) => {
    const d = dash.data('loc_anio'); if (CB.wait(el, d.status)) return;
    el.replaceChildren();
    const locs = Array.from(new Set(d.data.map((x) => x.localidad)));
    if (!locs.length) { CB.empty(el, 'Sin datos para el filtro elegido.'); return; }
    const max = d3.max(d.data, (x) => x.cierres) || 1; const p = CB.p();
    const g = document.createElement('div'); g.className = 'cb-heat'; g.style.gridTemplateColumns = 'minmax(90px,1.4fr) repeat(6,minmax(34px,1fr)) minmax(40px,1fr)';
    const cell = (t, cls, bg) => { const c = document.createElement('div'); c.className = cls || ''; c.textContent = t; if (bg != null) { c.style.background = `color-mix(in srgb, var(--cb-accent) ${Math.round(8 + 80 * bg)}%, transparent)`; } g.appendChild(c); return c; };
    cell('Localidad', 'h'); CB.ANIOS.forEach((a) => cell(String(a), 'h c')); cell('Total', 'h c');
    locs.map((l) => ({ l, t: d3.sum(d.data.filter((x) => x.localidad === l), (x) => x.cierres) })).sort((a, b) => b.t - a.t).forEach(({ l, t }) => {
      const n = cell(l, p.loc === l ? 'h' : ''); n.style.cursor = 'pointer'; n.onclick = () => CB.setF('loc', CB.p().loc === l ? null : l);
      CB.ANIOS.forEach((a) => { const v = (d.data.find((x) => x.localidad === l && x.anio === a) || {}).cierres || 0; const c = cell(CB.n1(v), 'c', v / max); c.dataset.source = 'loc_anio'; c.dataset.field = 'cierres'; c.dataset.where = 'localidad=' + l.replace(/%/g, '%25').replace(/&/g, '%26').replace(/=/g, '%3D') + '&anio=' + a; });
      cell(CB.n1(t), 'c h');
    });
    el.appendChild(g);
  });
  const lista = () => {
    const c = CB.get('colegios'); if (c.st !== 'ok') return null;
    const q = CB.state.qCierres.trim().toLowerCase(); const a = CB.state.anio;
    return CB.filt(c.rows, CB.p()).filter((x) => (a === 'todos' ? true : a ? x.anio_cierre === a : x.anio_cierre !== 'Sigue abierto') && (!q || x.nombre.toLowerCase().includes(q) || x.codigo.includes(q)))
      .map((x) => ({ ...x, m2_est: x.area_lote > 0 && x.mat_2025 > 0 ? x.area_lote / x.mat_2025 : null }));
  };
  dash.draw('n_lista', (el) => { const r = lista(); if (!r) { el.textContent = '—'; return; } el.textContent = `${CB.n(r.length)} colegios. Clic en una fila para ver la ficha completa.`; });
  dash.draw('t_cierres', (tb) => {
    const r = lista(); tb.replaceChildren(); if (!r) return; const p = CB.p();
    CB.sortRows('t_cierres', r, { k: 'orden_riesgo', desc: false }).slice(0, 400).forEach((x) => {
      const tr = document.createElement('tr'); tr.dataset.key = x.codigo; if (p.col === x.codigo) tr.className = 'sel';
      CB.td(tr, CB.n(x.orden_riesgo), 1); CB.td(tr, x.nombre); CB.td(tr, x.localidad); CB.td(tr, CB.n(x.mat_2025), 1);
      CB.td(tr, CB.spct(x.var_2a), 1, x.var_2a < 0 ? 'cb-bad' : null);
      const pc = CB.td(tr, CB.pct(x.p_acum), 1); pc.style.color = x.nivel_riesgo === 'Muy alto' ? 'var(--color-bad)' : null;
      const ac = CB.td(tr, ''); const pill = document.createElement('span'); pill.className = 'cb-pill'; pill.textContent = x.anio_cierre; pill.style.background = x.anio_cierre === 'Sigue abierto' ? 'color-mix(in srgb, var(--color-ok) 18%, transparent)' : `color-mix(in srgb, ${CB.rcol(x.nivel_riesgo)} 28%, transparent)`; ac.appendChild(pill);
      CB.td(tr, x.area_lote ? CB.n(x.area_lote) : '—', 1); CB.td(tr, x.m2_est == null ? '—' : x.m2_est.toLocaleString('es-CO', { maximumFractionDigits: x.m2_est < 1 ? 2 : x.m2_est < 10 ? 1 : 0 }), 1); CB.td(tr, x.alerta ? '⚠ Verificar dato' : '');
      tr.onclick = () => CB.verFicha(x.codigo); tb.appendChild(tr);
    });
  });

  // ---------- área del lote ----------
  dash.draw('ch_bandas', (el) => {
    const d = dash.data('bandas_area'); if (CB.wait(el, d.status)) return;
    const rows = d.data.filter((x) => x.colegios > 0);
    CB.combo(el, rows, [{ key: 'colegios', label: 'Colegios', type: 'bar', color: CB.c(0) }], { x: 'banda', labels: true, legend: false, h: 240, xfmt: (b) => ({ 'Menos de 200 m²': '<200', '200 a 499 m²': '200-499', '500 a 999 m²': '500-999', '1.000 a 2.499 m²': '1.000-2.499', '2.500 a 9.999 m²': '2.500-9.999', '10.000 m² o más': '≥10.000' })[b] || b, aria: 'Colegios por área del lote' });
    const t = document.createElement('div'); t.className = 'cb-hb'; t.style.marginTop = '10px';
    CB.hbars(t, rows.map((x) => ({ label: x.banda, value: x.pct_cierre || 0, text: `${CB.pct(x.pct_cierre)} (${CB.n(x.con_cierre)})`, color: 'var(--cb-accent)' })), { max: 1 });
    const cap = document.createElement('p'); cap.className = 'cb-cap'; cap.textContent = '% de colegios de cada banda con cierre proyectado 2025-2030:';
    el.append(cap, t);
  });
  dash.draw('hb_conf', (el) => {
    const d = dash.data('confianza'); if (CB.wait(el, d.status)) return;
    const col = { Alta: 'var(--color-ok)', Media: 'var(--color-warn)', Baja: 'var(--color-bad)' };
    CB.hbars(el, d.data.map((x) => ({ label: x.confianza, value: x.colegios, text: CB.n(x.colegios), color: col[x.confianza] })));
  });
  dash.draw('ch_scatter', (el) => {
    const c = CB.get('colegios'); if (CB.wait(el, c.st)) return;
    el.replaceChildren();
    const rows = CB.filt(c.rows, CB.p()).filter((x) => x.area_lote > 0 && x.mat_2025 > 0);
    if (!rows.length) { CB.empty(el, 'Sin datos para el filtro elegido.'); return; }
    const W = Math.max(300, el.clientWidth), H = 420, ml = 52, mb = 34;
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', 'Área del lote frente a matrícula');
    const x = d3.scaleLog().domain(d3.extent(rows, (r) => r.area_lote)).nice().range([ml, W - 10]);
    const y = d3.scaleLog().domain(d3.extent(rows, (r) => r.mat_2025)).nice().range([H - mb, 26]);
    const lf = (v) => (Math.log10(v) % 1 === 0 ? CB.short(v) : '');
    svg.append('g').attr('class', 'grid').attr('transform', `translate(${ml},0)`).call(d3.axisLeft(y).ticks(6).tickSize(-(W - ml - 10)).tickFormat(''));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${ml},0)`).call(d3.axisLeft(y).ticks(6, lf));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - mb})`).call(d3.axisBottom(x).ticks(8, lf));
    svg.append('text').attr('class', 'lbl').attr('x', W - 10).attr('y', H - 4).attr('text-anchor', 'end').text('Área del lote (m²)');
    svg.append('text').attr('class', 'lbl').attr('x', 4).attr('y', 10).text('Matrícula 2025 (estudiantes)');
    const tip = CB.tip(el); const sel = CB.p().col;
    svg.append('g').selectAll('circle').data(rows.sort((a, b) => (CB.NIV.indexOf(b.nivel_riesgo) - CB.NIV.indexOf(a.nivel_riesgo)))).join('circle')
      .attr('cx', (r) => x(r.area_lote)).attr('cy', (r) => y(r.mat_2025)).attr('r', (r) => (r.codigo === sel ? 7 : 3.6)).style('fill', (r) => CB.rcol(r.nivel_riesgo)).style('fill-opacity', 0.8)
      .style('stroke', (r) => (r.codigo === sel ? 'var(--color-fg)' : 'none')).style('cursor', 'pointer')
      .on('mousemove', (ev, r) => CB.showTip(el, tip, ev, [r.nombre, `${r.localidad}`, `Área del lote: ${CB.n(r.area_lote)} m² (${r.confianza_lote})`, `Matrícula 2025: ${CB.n(r.mat_2025)}`, `Prob. de cierre 2025-30: ${CB.pct(r.p_acum)}`]))
      .on('mouseleave', () => CB.hideTip(tip)).on('click', (ev, r) => CB.verFicha(r.codigo));
    const lg = document.createElement('div'); lg.className = 'cb-legend';
    CB.NIV.forEach((n) => { const s = document.createElement('span'); const i = document.createElement('i'); i.style.background = CB.rcol(n); s.append(i, document.createTextNode('Alerta ' + n.toLowerCase())); lg.appendChild(s); });
    el.appendChild(lg);
  });

  // ---------- ficha ----------
  dash.draw('ficha_res', (el) => {
    const c = CB.get('colegios'); el.replaceChildren(); if (c.st !== 'ok') return;
    const q = CB.state.qFicha.trim().toLowerCase();
    const rows = q.length >= 2 ? c.rows.filter((x) => x.nombre.toLowerCase().includes(q) || x.codigo.includes(q)).slice(0, 12) : [];
    if (q.length >= 2 && !rows.length) { CB.empty(el, 'Ningún colegio coincide con la búsqueda.'); return; }
    rows.forEach((x) => { const b = document.createElement('button'); b.type = 'button'; const n = document.createElement('span'); n.textContent = x.nombre; const m = document.createElement('span'); m.className = 'cb-note'; m.textContent = `${x.localidad} · ${CB.n(x.mat_2025)} est.`; b.append(n, m); b.onclick = () => dash.setParams({ col: x.codigo }); el.appendChild(b); });
  });
  const cur = () => { const c = CB.get('colegios'); if (c.st !== 'ok') return { st: c.st }; const code = CB.p().col; return { st: 'ok', x: c.rows.find((r) => r.codigo === code) }; };
  dash.draw('ficha', (el) => {
    const f = cur(); if (CB.wait(el, f.st)) return; el.replaceChildren();
    const x = f.x;
    if (!x) { CB.empty(el, 'Busca un colegio arriba, o haz clic en un colegio del mapa, de la lista de cierres o del gráfico de área del lote.'); return; }
    const w = 'codigo=' + encodeURIComponent(x.codigo);
    const mk = (tag, text, field) => { const e = document.createElement(tag); e.textContent = text; if (field) { e.dataset.source = 'colegios'; e.dataset.field = field; e.dataset.where = w; } return e; };
    const top = document.createElement('div'); top.className = 'top';
    const tl = document.createElement('div'); tl.append(mk('h3', x.nombre, 'nombre'), mk('p', `Código DANE ${x.codigo} · ${x.localidad} · estrato ${x.estrato}`));
    tl.lastChild.className = 'cb-note';
    const pill = document.createElement('span'); pill.className = 'cb-pill'; pill.textContent = `Alerta ${x.nivel_riesgo.toLowerCase()} · ${x.anio_cierre === 'Sigue abierto' ? 'sigue abierto a 2030' : 'cierre proyectado ' + x.anio_cierre}`; pill.style.background = `color-mix(in srgb, ${CB.rcol(x.nivel_riesgo)} 30%, transparent)`; pill.style.fontSize = '13px'; pill.style.padding = '4px 12px';
    top.append(tl, pill); el.appendChild(top);
    if (x.alerta) { const a = document.createElement('p'); a.className = 'cb-note cb-warn'; a.textContent = '⚠ ' + x.alerta; el.appendChild(a); }
    const dl = document.createElement('dl'); dl.className = 'cb-dl';
    const item = (k, v, field) => { const d = document.createElement('div'); const dt = document.createElement('dt'); dt.textContent = k; const dd = mk('dd', v, field); d.append(dt, dd); dl.appendChild(d); };
    item('Matrícula 2025', CB.n(x.mat_2025), 'mat_2025');
    item('Variación 2 años', CB.spct(x.var_2a), 'var_2a');
    item('Caída desde el pico (2015-2025)', CB.spct(x.caida_pico), 'caida_pico');
    item('Tendencia anual 2020-2025', CB.spct(x.tend_anual) + ' por año', 'tend_anual');
    item('Años con caída 2020-2025', x.anios_caida == null ? '—' : `${x.anios_caida} de 5`, 'anios_caida');
    item('Motivo de la alerta', x.motivo_alerta, 'motivo_alerta');
    item('Nivel por caída sostenida', x.nivel_tend, 'nivel_tend');
    item('Nivel por probabilidad de cierre', x.nivel_prob, 'nivel_prob');
    item('Prob. de cierre 2025-2030 (modelo)', CB.pct(x.p_acum), 'p_acum');
    item('Orden de riesgo', `${CB.n(x.orden_riesgo)} de 1.393`, 'orden_riesgo');
    item('Matrícula esperada 2030', CB.n(x.proy_2030), 'proy_2030');
    item('Tamaño · variación (modelo)', `${x.banda_tamano} · ${x.banda_var}`);
    item('Área del lote', CB.n(x.area_lote) + ' m²', 'area_lote');
    item('Área construida del lote', x.area_construida ? CB.n(x.area_construida) + ' m²' : 'No registrada', 'area_construida');
    item('Confianza del lote', x.confianza_lote, 'confianza_lote');
    item('Lote catastral', x.lote_catastral || '—', 'lote_catastral');
    item('Calendario', x.calendario || '—', 'calendario');
    item('Jornadas', x.jornadas || '—', 'jornadas');
    item('Niveles', x.niveles || '—', 'niveles');
    item('Sedes activas', x.sedes != null ? CB.n(x.sedes) : '—', 'sedes');
    item('Pensión mensual 2024 (censo SED)', x.pension_2024 || 'Sin dato', 'pension_2024');
    item('Certificación de calidad 2024', x.cert_calidad_2024 || 'Sin dato', 'cert_calidad_2024');
    el.appendChild(dl);
    if (x.obs_lote) { const o = document.createElement('p'); o.className = 'cb-note'; o.textContent = 'Lote: ' + x.obs_lote; el.appendChild(o); }
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cb-btn'; b.textContent = 'Ver en el mapa'; b.style.alignSelf = 'flex-start';
    b.onclick = () => { CB.state.mapT = null; CB.state.mapLoc = '__'; dash.setParams({ loc: x.localidad }); CB.go('mapa'); };
    el.appendChild(b);
  });
  dash.draw('ch_fmat', (el) => {
    const f = cur(); if (CB.wait(el, f.st)) return;
    if (!f.x) { CB.empty(el, 'Elige un colegio.'); return; }
    const x = f.x; const rows = [];
    for (let a = 2015; a <= 2030; a++) rows.push({ anio: a, obs: a <= 2025 ? x['mat_' + a] : null, proy: a >= 2025 ? (a === 2025 ? x.mat_2025 : x['proy_' + a]) : null });
    CB.combo(el, rows, [{ key: 'obs', label: 'Matrícula observada (MEN)', type: 'bar', color: CB.c(0) }, { key: 'proy', label: 'Matrícula proyectada (tendencia)', type: 'line', color: 'var(--cb-accent)', dash: '6 4' }], { x: 'anio', split: 2025, splitLabel: 'Proyección', aria: 'Matrícula del colegio' });
  });
  dash.draw('ch_fprob', (el) => {
    const f = cur(); if (CB.wait(el, f.st)) return;
    if (!f.x) { CB.empty(el, 'Elige un colegio.'); return; }
    const rows = CB.ANIOS.map((a) => ({ anio: a, p: f.x['p_' + a], abierto: f.x['abierto_' + a] }));
    CB.combo(el, rows, [{ key: 'p', label: 'Probabilidad de que sea su último año', type: 'bar', color: CB.rcol(f.x.nivel_riesgo), fmt: (v) => CB.pct(v) }, { key: 'abierto', label: 'Probabilidad de seguir abierto ese año', type: 'line', color: CB.c(0), fmt: (v) => CB.pct(v) }], { x: 'anio', labels: true, yfmt: (v) => CB.pct(v, 0), aria: 'Probabilidad de cierre por año' });
  });

  // ---------- censo ----------
  const ck = (name, f, fmt) => dash.draw(name, (el) => { const d = dash.data('censo_kpi'); if (CB.wait(el, d.status)) return; el.textContent = fmt(d.data[0] ? d.data[0][f] : null); });
  ck('c_inst', 'instituciones', CB.n); ck('c_mat', 'matricula', CB.n); ck('c_cup', 'cupos', CB.n); ck('c_ocu', 'ocupacion', (v) => CB.pct(v));
  ck('c_doc', 'docentes', CB.n); ck('c_docm', 'pct_docentes_mujeres', (v) => CB.pct(v, 0)); ck('c_rat', 'est_por_docente', CB.n1);
  dash.draw('ch_grados', (el) => {
    const d = dash.data('censo_grados'); if (CB.wait(el, d.status)) return;
    CB.combo(el, d.data, [{ key: 'cupos', label: 'Cupos', type: 'bar', color: 'var(--cds-chart-muted)' }, { key: 'matricula', label: 'Matrícula', type: 'bar', color: CB.c(0) }], { x: 'grado', xfmt: (g) => String(g).replace('Grado ', ''), aria: 'Cupos y matrícula por grado' });
  });
  const kh = (name, keys) => dash.draw(name, (el) => {
    const d = dash.data('censo_kpi'); if (CB.wait(el, d.status)) return; const o = d.data[0] || {};
    CB.hbars(el, keys.map(([k, lab]) => ({ label: lab, value: o[k] || 0, text: CB.n(o[k]), color: CB.c(0) })));
  });
  kh('hb_ingles', [['ing_A1', 'A1'], ['ing_A2', 'A2'], ['ing_B1', 'B1'], ['ing_B2', 'B2'], ['ing_C1', 'C1'], ['ing_C2', 'C2']]);
  kh('hb_etnico', [['et_indigenas', 'Indígenas'], ['et_afros', 'Afrocolombianos'], ['et_negros', 'Negros'], ['et_raizales', 'Raizales'], ['et_palenqueros', 'Palenqueros'], ['et_rom', 'Rom']]);
  const ORDEN = { 'Menos de $300.000': 0, 'Entre $301.000 y $900.000': 1, 'Entre $901.000 y $1.500.000': 2, 'Más de $1.500.000': 3 };
  dash.draw('pension', (el) => {
    const d = dash.data('censo_resp'); if (CB.wait(el, d.status)) return; el.replaceChildren();
    const niv = [['pension_pi', 'Primera infancia'], ['pension_pri', 'Básica primaria'], ['pension_sec', 'Básica secundaria'], ['pension_med', 'Media'], ['pension_clei', 'Jóvenes y adultos (CLEI)']];
    const cols = ['var(--color-ok)', CB.c(0), 'var(--color-warn)', 'var(--cds-chart-status-critical)'];
    const tip = CB.tip(el); el.style.position = 'relative';
    niv.forEach(([q, lab]) => {
      const rs = d.data.filter((x) => x.pregunta === q && x.opcion in ORDEN).sort((a, b) => ORDEN[a.opcion] - ORDEN[b.opcion]);
      const tot = d3.sum(rs, (x) => x.instituciones); if (!tot) return;
      const row = document.createElement('div'); row.style.display = 'grid'; row.style.gridTemplateColumns = 'minmax(110px,26%) 1fr'; row.style.gap = '10px'; row.style.alignItems = 'center'; row.style.margin = '6px 0';
      const t = document.createElement('span'); t.className = 'cb-note'; t.textContent = `${lab} (${CB.n(tot)})`;
      const bar = document.createElement('div'); bar.style.display = 'flex'; bar.style.height = '24px'; bar.style.borderRadius = '6px'; bar.style.overflow = 'hidden';
      rs.forEach((x) => { const s = document.createElement('div'); const sh = x.instituciones / tot; s.style.width = sh * 100 + '%'; s.style.background = cols[ORDEN[x.opcion]]; s.style.color = '#fff'; s.style.fontSize = '11px'; s.style.display = 'grid'; s.style.placeItems = 'center'; s.textContent = sh >= 0.08 ? CB.pct(sh, 0) : '';
        s.onmousemove = (ev) => CB.showTip(el, tip, ev, [lab, x.opcion, `${CB.n(x.instituciones)} instituciones (${CB.pct(sh)})`]); s.onmouseleave = () => CB.hideTip(tip); bar.appendChild(s); });
      row.append(t, bar); el.appendChild(row);
    });
    const lg = document.createElement('div'); lg.className = 'cb-legend';
    Object.keys(ORDEN).forEach((k) => { const s = document.createElement('span'); const i = document.createElement('i'); i.style.background = cols[ORDEN[k]]; s.append(i, document.createTextNode(k)); lg.appendChild(s); });
    el.appendChild(lg);
  });
  dash.draw('q', (el) => {
    const d = dash.data('censo_resp'); if (CB.wait(el, d.status)) return;
    const q = el.dataset.q; let rs = d.data.filter((x) => x.pregunta === q);
    const single = rs.length && rs.every((x) => x.base === rs[0].base) && rs.length > 1 && Math.abs(d3.sum(rs, (x) => x.pct) - 1) < 0.02;
    rs = rs.slice().sort((a, b) => (q === 'grados' || q === 'lc_niveles' ? 0 : b.instituciones - a.instituciones));
    if (q === 'asoc_cual') rs = rs.slice(0, 12);
    CB.hbars(el, rs.map((x) => ({ label: x.opcion, value: x.pct || 0, text: `${CB.pct(x.pct, 0)} (${CB.n(x.instituciones)})`, color: single ? CB.c(1) : CB.c(0) })), { max: q === 'asoc_cual' ? undefined : 1 });
  });
})();

// ---------- colegios cerrados 2015-2024 ----------
(() => {
  let anioC = '';
  const lista = () => {
    const c = CB.get('cerrados'); if (c.st !== 'ok') return null; const p = CB.p();
    const q = ((document.getElementById('q-cerrados') || {}).value || '').trim().toUpperCase();
    return c.rows.filter((x) => (!p.loc || x.localidad === p.loc) && (!anioC || String(x.anio_cierre) === anioC) &&
      (!q || (x.nombre + ' ' + x.codigo + ' ' + (x.barrio || '') + ' ' + (x.direccion || '')).toUpperCase().includes(q)));
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#c-cerrados [data-anio-c]'); if (!b) return;
    anioC = b.dataset.anioC; document.querySelectorAll('#c-cerrados [data-anio-c]').forEach((x) => x.classList.toggle('is-on', x === b));
    dash.draw('t_cerrados'); dash.draw('n_cerrados');
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'q-cerrados') { dash.draw('t_cerrados'); dash.draw('n_cerrados'); } });
  dash.draw('n_cerrados', (el) => {
    const r = lista(); if (!r) return; const p = CB.p();
    const def = r.filter((x) => !String(x.nota || '').startsWith('Reapareció')).length;
    el.textContent = `${CB.n(r.length)} cierres${anioC ? ' en ' + anioC : ' entre 2015 y 2024'}${p.loc ? ' en ' + p.loc : ' en Bogotá'} (${CB.n(def)} definitivos) · ${CB.n(r.reduce((s, x) => s + (x.mat_ultimo || 0), 0))} estudiantes en su último año.`;
  });
  dash.draw('t_cerrados', (tb) => {
    const r = lista(); tb.replaceChildren(); if (!r) return;
    r.sort((a, b) => (b.anio_cierre - a.anio_cierre) || (b.mat_ultimo - a.mat_ultimo)).slice(0, 700).forEach((x) => {
      const tr = document.createElement('tr');
      CB.td(tr, x.nombre); CB.td(tr, x.localidad); CB.td(tr, String(x.anio_cierre), 1); CB.td(tr, CB.n(x.mat_ultimo), 1);
      CB.td(tr, `${CB.n(x.pico)} (${x.anio_pico})`, 1); CB.td(tr, x.caida_pico == null ? '—' : CB.spct(x.caida_pico), 1, x.caida_pico < 0 ? 'cb-bad' : null);
      CB.td(tr, [x.direccion, x.barrio].filter(Boolean).join(' · ') || '—'); CB.td(tr, x.nota ? '⚠ ' + x.nota : '');
      tb.appendChild(tr);
    });
  });
})();
