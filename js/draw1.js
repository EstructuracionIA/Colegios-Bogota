// Dibujos: encabezado, filtros, resumen, mapa y matrícula
(function () {
  const CB = window.CB;
  const K = () => dash.data('kpi');
  const kv = (f) => { const d = K(); return { st: d.status, v: d.status === 'ok' && d.data && d.data[0] ? d.data[0][f] : null }; };

  // ---------- frase de lectura ----------
  dash.draw('t_ambito', (el) => { el.classList.remove('dash-skeleton'); el.textContent = CB.ambito(CB.p()) + (CB.p().est ? ` (estrato ${CB.p().est})` : ''); });
  const sent = (name, f, fmt) => dash.draw(name, (el) => { const k = kv(f); CB.txt(el, k.st, fmt(k.v)); });
  sent('t_col', 'colegios', CB.n);
  sent('t_mat', 'matricula', CB.n);
  sent('t_var', 'var_mat_10a', (v) => CB.pct(Math.abs(v)));
  sent('t_cie', 'cierres', (v) => CB.n(v));
  sent('t_pct', 'pct_cierres', (v) => CB.pct(v));
  dash.draw('t_dir', (el) => { const k = kv('var_mat_10a'); el.textContent = k.st !== 'ok' || k.v == null ? 'cambió' : k.v < 0 ? 'cayó' : 'creció'; });

  // ---------- filtros ----------
  const sel = (name, key, all, optsFn) => dash.draw(name, (s) => {
    const c = CB.get('colegios');
    const opts = c.st === 'ok' ? optsFn(c.rows) : [];
    s.replaceChildren(new Option(all, ''), ...opts.map((o) => new Option(o, o)));
    s.value = CB.p()[key] || '';
    s.onchange = () => CB.setF(key, s.value);
  });
  sel('f_loc', 'loc', 'Todas las localidades', (r) => Array.from(new Set(r.map((x) => x.localidad))).filter((x) => x && x !== 'Sin localidad').sort((a, b) => a.localeCompare(b, 'es')));
  sel('f_est', 'est', 'Todos los estratos', (r) => ['1', '2', '3', '4', '5', '6', 'Sin estrato'].filter((e) => r.some((x) => x.estrato === e)));
  sel('f_rie', 'rie', 'Todos los niveles', () => CB.NIV);
  sel('f_tam', 'tam', 'Todos los tamaños', () => CB.TAM);
  dash.draw('chips', (el) => {
    const p = CB.p(); el.replaceChildren();
    [['loc', 'Localidad'], ['est', 'Estrato'], ['rie', 'Alerta'], ['tam', 'Tamaño']].forEach(([k, lab]) => {
      if (!p[k]) return;
      const c = document.createElement('span'); c.className = 'cb-chip'; c.textContent = `${lab}: ${p[k]}`;
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Quitar filtro ' + lab); b.textContent = '×'; b.onclick = () => CB.setF(k, null);
      c.appendChild(b); el.appendChild(c);
    });
  });

  // ---------- KPI ----------
  const kpi = (name, f, fmt, cls) => dash.draw(name, (el) => { const k = kv(f); if (CB.wait(el, k.st)) return; el.textContent = fmt(k.v); if (cls) { el.classList.remove('cb-good', 'cb-bad'); const c = cls(k.v); if (c) el.classList.add(c); } });
  const sign = (v) => (v == null ? null : v < 0 ? 'cb-bad' : 'cb-good');
  kpi('k_col', 'colegios', CB.n);
  kpi('k_mat', 'matricula', CB.n);
  kpi('k_var', 'var_mat_10a', CB.spct, sign);
  kpi('k_cie', 'cierres', CB.n);
  kpi('k_cie27', 'cierres_2027_2030', CB.n);
  kpi('k_m30', 'mat_2030', CB.n);
  kpi('k_m30v', 'var_mat_2030', CB.spct, sign);
  kpi('k_rie', 'riesgo_alto', CB.n);
  kpi('k_area', 'area_mediana', (v) => CB.n(v));
  kpi('k_cerr', 'cerrados_hist', CB.n);
  kpi('k_nuev', 'nuevos_hist', CB.n);
  const ser = (name, anio, f) => dash.draw(name, (el) => { const d = dash.data('serie'); if (CB.wait(el, d.status)) return; const r = (d.data || []).find((x) => x.anio === anio); el.textContent = CB.n(r ? r[f] : null); });
  ser('k_m15', 2015, 'matricula'); ser('k_e15', 2015, 'establecimientos');
  ser('k_m25', 2025, 'matricula'); ser('k_e25', 2025, 'establecimientos');

  // ---------- gráficos del resumen ----------
  dash.draw('ch_serie', (el) => {
    const d = dash.data('serie'); if (CB.wait(el, d.status)) return;
    CB.combo(el, d.data, [
      { key: 'matricula', label: 'Matrícula observada (MEN)', type: 'bar', color: CB.c(0) },
      { key: 'mat_esperada', label: 'Matrícula esperada (colegios activos 2025)', type: 'line', color: 'var(--cb-accent)', dash: '6 4' },
    ], { x: 'anio', split: 2025, splitLabel: 'Esperado', aria: 'Matrícula privada por año 2015-2030' });
  });
  dash.draw('ch_cierres', (el) => {
    const d = dash.data('serie'); if (CB.wait(el, d.status)) return;
    CB.combo(el, d.data.filter((x) => x.anio <= 2030), [
      { key: 'cerrados', label: 'Cierres observados', type: 'bar', color: CB.c(0) },
      { key: 'cierres_esperados', label: 'Cierres esperados', type: 'bar', color: 'var(--cb-accent)', fmt: CB.n1 },
    ], { x: 'anio', labels: true, split: 2024, splitLabel: 'Proyección', aria: 'Colegios que cierran por año' });
  });
  dash.draw('hb_loc', (el) => {
    const d = dash.data('por_localidad'); if (CB.wait(el, d.status)) return;
    const p = CB.p();
    CB.hbars(el, d.data.filter((x) => x.colegios > 0).map((x) => ({ label: x.localidad, value: x.matricula, text: `${CB.n(x.matricula)} · ${CB.n(x.colegios)} col.`, key: x.localidad, sel: p.loc === x.localidad, color: p.loc && p.loc !== x.localidad ? 'var(--cds-chart-muted)' : CB.c(0) })),
      { onClick: (x) => CB.setF('loc', CB.p().loc === x.key ? null : x.key) });
  });
  dash.draw('ch_niveles', (el) => {
    const d = dash.data('niveles'); if (CB.wait(el, d.status)) return;
    const p = CB.p();
    CB.donut(el, d.data.map((x) => ({ label: x.nivel, value: x.colegios, color: CB.rcol(x.nivel), sel: p.rie === x.nivel, extra: [`Matrícula 2025: ${CB.n(x.matricula)}`] })),
      { center: 'colegios', aria: 'Colegios por nivel de riesgo', onClick: (x) => CB.setF('rie', CB.p().rie === x.label ? null : x.label) });
  });

  // ---------- mapa ----------
  const IND = {
    matricula: { lab: 'Matrícula 2025', fmt: CB.n }, colegios: { lab: 'Colegios', fmt: CB.n }, cierres: { lab: 'Cierres esperados', fmt: CB.n1 },
    pct_cierre: { lab: '% con cierre esperado', fmt: (v) => CB.pct(v) }, var_mat: { lab: 'Variación 2015-2025', fmt: CB.spct }, area_mediana: { lab: 'Área mediana m²', fmt: CB.n },
  };
  dash.draw('mapa', (el) => {
    const g = dash.data('localidades'), L = dash.data('por_localidad'), C = CB.get('colegios');
    if (CB.wait(el, [g.status, L.status, C.st].find((s) => s !== 'ok') || 'ok')) return;
    el.replaceChildren();
    const fc = g.data; const p = CB.p(); const ind = CB.state.mapInd; const meta = IND[ind];
    const W = Math.max(300, el.clientWidth), H = Math.max(460, Math.min(760, W * 1.15));
    const urban = { type: 'FeatureCollection', features: fc.features.filter((f) => f.properties.localidad !== 'Sumapaz') };
    const fitPts = C.rows.filter((x) => x.lon != null && x.lat != null).map((x) => [x.lon, x.lat]);
    const proj = d3.geoMercator().fitExtent([[24, 24], [W - 24, H - 24]], fitPts.length ? { type: 'MultiPoint', coordinates: fitPts } : urban);
    const path = d3.geoPath(proj);
    const byLoc = new Map(L.data.map((x) => [x.localidad, x]));
    const vals = L.data.map((x) => x[ind]).filter((v) => v != null);
    const div = ind === 'var_mat';
    const ext = div ? [d3.min(vals), d3.max(vals)] : [0, d3.max(vals) || 1];
    const op = div ? d3.scaleLinear().domain([Math.min(ext[0], -0.01), 0, Math.max(ext[1], 0.01)]).range([0.85, 0.06, 0.85]) : d3.scaleLinear().domain(ext).range([0.06, 0.85]);
    const fillOf = (v) => (v == null ? 'var(--cds-chart-muted)' : div && v > 0 ? 'var(--color-ok)' : div ? 'var(--color-bad)' : CB.c(0));
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', `Mapa de Bogotá por localidad: ${meta.lab}, con colegios privados`);
    const root = svg.append('g');
    const tip = CB.tip(el);
    root.append('g').selectAll('path').data(fc.features).join('path').attr('d', path).attr('class', (f) => 'loc' + (p.loc === f.properties.localidad ? ' sel' : ''))
      .style('fill', (f) => fillOf((byLoc.get(f.properties.localidad) || {})[ind])).style('fill-opacity', (f) => { const v = (byLoc.get(f.properties.localidad) || {})[ind]; return v == null ? 0.15 : op(v); })
      .style('cursor', 'pointer')
      .on('mousemove', (ev, f) => { const x = byLoc.get(f.properties.localidad) || {}; CB.showTip(el, tip, ev, [f.properties.localidad, `${meta.lab}: ${meta.fmt(x[ind])}`, `Colegios: ${CB.n(x.colegios)} · Matrícula: ${CB.n(x.matricula)}`, `Cierres esperados 2025-30: ${CB.n1(x.cierres)}`, 'Clic para filtrar']); })
      .on('mouseleave', () => CB.hideTip(tip))
      .on('click', (ev, f) => { if (ev.defaultPrevented) return; const l = f.properties.localidad; CB.setF('loc', CB.p().loc === l ? null : l); });
    let pts = null;
    if (CB.state.mapPts) {
      const rows = CB.filt(C.rows, p).filter((x) => x.lon != null && x.lat != null && CB.mapNivOn(x.nivel_riesgo));
      const rs = CB.rArea;
      pts = root.append('g').selectAll('circle').data(rows.sort((a, b) => (b.area_lote || 0) - (a.area_lote || 0))).join('circle')
        .attr('class', (x) => 'pt' + (p.col === x.codigo ? ' sel' : '')).attr('cx', (x) => proj([x.lon, x.lat])[0]).attr('cy', (x) => proj([x.lon, x.lat])[1]).attr('r', (x) => rs(x.lote_institucional ? 20000 : x.area_lote)).style('stroke-dasharray', (x) => (x.lote_institucional ? '2 2' : null)).style('stroke', (x) => (x.lote_institucional ? 'var(--color-fg)' : null))
        .style('fill', (x) => CB.rcol(x.nivel_riesgo)).style('fill-opacity', 0.85)
        .on('mousemove', (ev, x) => CB.showTip(el, tip, ev, [x.nombre, `${x.localidad} · estrato ${x.estrato}`, `Matrícula 2025: ${CB.n(x.mat_2025)} (${CB.spct(x.var_2a)} en 2 años)`, `Área del lote: ${CB.n(x.area_lote)} m²${x.lote_institucional ? ' (lote institucional compartido)' : ''}`, `Alerta ${x.nivel_riesgo.toLowerCase()} · ${x.motivo_alerta}`, `Caída desde el pico: ${CB.spct(x.caida_pico)} · tendencia ${CB.spct(x.tend_anual)}/año`, `Prob. de cierre 2025-30 (modelo): ${CB.pct(x.p_acum)}`, 'Clic para ver la ficha']))
        .on('mouseleave', () => CB.hideTip(tip))
        .on('click', (ev, x) => { ev.stopPropagation(); CB.verFicha(x.codigo); });
      pts.each(function (x) { this.__r = rs(x.lote_institucional ? 20000 : x.area_lote); });
    }
    const labs = root.append('g');
    fc.features.filter((f) => f.properties.localidad !== 'Sumapaz').forEach((f) => { const c = path.centroid(f); if (!isNaN(c[0])) labs.append('text').attr('class', 'ml').attr('x', c[0]).attr('y', c[1]).attr('text-anchor', 'middle').text(f.properties.localidad); });
    const zoom = d3.zoom().scaleExtent([1, 14]).on('zoom', (ev) => {
      root.attr('transform', ev.transform); CB.state.mapT = ev.transform;
      if (pts) pts.attr('r', function () { return this.__r / Math.sqrt(ev.transform.k); }).style('stroke-width', 0.6 / ev.transform.k);
      root.selectAll('.loc').style('stroke-width', (f) => (p.loc === f.properties.localidad ? 2.5 : 1) / ev.transform.k);
      labs.selectAll('text').style('font-size', 10 / ev.transform.k + 'px').style('stroke-width', 3 / ev.transform.k + 'px');
    });
    svg.call(zoom);
    let t = CB.state.mapT;
    if (CB.state.mapLoc !== (p.loc || null)) {
      CB.state.mapLoc = p.loc || null; t = d3.zoomIdentity;
      const f = fc.features.find((x) => x.properties.localidad === p.loc);
      if (f) { const b = path.bounds(f); const k = Math.min(14, 0.85 / Math.max((b[1][0] - b[0][0]) / W, (b[1][1] - b[0][1]) / H)); t = d3.zoomIdentity.translate(W / 2, H / 2).scale(k).translate(-(b[0][0] + b[1][0]) / 2, -(b[0][1] + b[1][1]) / 2); }
    }
    if (t) svg.call(zoom.transform, t);
    const zb = document.createElement('div'); zb.className = 'cb-zoom';
    [['+', () => svg.transition().call(zoom.scaleBy, 1.6)], ['−', () => svg.transition().call(zoom.scaleBy, 1 / 1.6)], ['⟲', () => svg.transition().call(zoom.transform, d3.zoomIdentity)]].forEach(([s, fn]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s; b.setAttribute('aria-label', s === '+' ? 'Acercar' : s === '−' ? 'Alejar' : 'Restablecer'); b.onclick = fn; zb.appendChild(b); });
    el.appendChild(zb);
    const lg = document.createElement('div'); lg.className = 'cb-legend'; lg.style.padding = '0 10px 10px';
    const add = (c, t2) => { const s = document.createElement('span'); const i = document.createElement('i'); i.style.background = c; s.append(i, document.createTextNode(t2)); lg.appendChild(s); };
    add(div ? 'var(--color-bad)' : CB.c(0), `Localidad: ${meta.lab} (más intenso = ${div ? 'mayor cambio' : 'mayor'}: ${meta.fmt(ext[0])} a ${meta.fmt(ext[1])})`);
    if (CB.state.mapPts) {
      CB.NIV.forEach((n) => add(CB.rcol(n), `Alerta ${n.toLowerCase()}`));
      const sz = document.createElement('span'); sz.style.display = 'flex'; sz.style.flexWrap = 'wrap'; sz.style.alignItems = 'center'; sz.style.gap = '6px 12px'; sz.style.flexBasis = '100%'; sz.append(document.createTextNode('Tamaño = área del lote:'));
      [200, 2000, 20000, 200000].forEach((a) => { const r = CB.rArea(a); const sv = d3.create('svg').attr('width', 2 * r + 2).attr('height', 2 * r + 2).style('vertical-align', 'middle'); sv.append('circle').attr('cx', r + 1).attr('cy', r + 1).attr('r', r).style('fill', 'none').style('stroke', 'var(--color-fg-muted)'); const it = document.createElement('span'); it.style.whiteSpace = 'nowrap'; it.style.display = 'inline-flex'; it.style.alignItems = 'center'; it.style.gap = '4px'; it.append(sv.node(), document.createTextNode(CB.n(a) + ' m²')); sz.appendChild(it); });
      lg.appendChild(sz);
    }
    el.appendChild(lg);
  });

  // ---------- tabla de localidades ----------
  const sortRows = (name, rows, def) => { const s = CB.state.sort[name] || def; if (!s) return rows; return rows.slice().sort((a, b) => { const x = a[s.k], y = b[s.k]; const c = typeof x === 'string' ? String(x).localeCompare(String(y), 'es') : (x ?? -Infinity) - (y ?? -Infinity); return s.desc ? -c : c; }); };
  CB.sortRows = sortRows;
  CB.td = (tr, text, num, cls) => { const td = document.createElement('td'); td.textContent = text; if (num) td.className = 'n'; if (cls) td.classList.add(cls); tr.appendChild(td); return td; };
  dash.draw('t_loc', (tb) => {
    const d = dash.data('por_localidad'); tb.replaceChildren(); if (d.status !== 'ok') return;
    const p = CB.p();
    sortRows('t_loc', d.data.filter((x) => x.colegios > 0), { k: 'matricula', desc: true }).forEach((x) => {
      const tr = document.createElement('tr'); tr.dataset.key = x.localidad; if (p.loc === x.localidad) tr.className = 'sel';
      CB.td(tr, x.localidad); CB.td(tr, CB.n(x.colegios), 1); CB.td(tr, CB.n(x.matricula), 1);
      CB.td(tr, CB.spct(x.var_mat), 1, x.var_mat < 0 ? 'cb-bad' : 'cb-good'); CB.td(tr, CB.n1(x.cierres), 1); CB.td(tr, CB.n(x.area_mediana), 1);
      tr.onclick = () => CB.setF('loc', CB.p().loc === x.localidad ? null : x.localidad);
      tb.appendChild(tr);
    });
  });

  // ---------- matrícula ----------
  dash.draw('ch_est', (el) => {
    const d = dash.data('serie'); if (CB.wait(el, d.status)) return;
    CB.combo(el, d.data.filter((x) => x.anio <= 2025), [
      { key: 'establecimientos', label: 'Establecimientos', type: 'bar', color: CB.c(0) },
      { key: 'cerrados', label: 'Cierres (no aparecen al año siguiente)', type: 'line', color: 'var(--cds-chart-status-critical)' },
      { key: 'nuevos', label: 'Nuevos', type: 'line', color: 'var(--color-ok)' },
    ], { x: 'anio', aria: 'Establecimientos, cierres y nuevos por año' });
  });
  dash.draw('hb_varloc', (el) => {
    const d = dash.data('por_localidad'); if (CB.wait(el, d.status)) return;
    const p = CB.p();
    CB.hbars(el, d.data.filter((x) => x.var_mat != null).sort((a, b) => a.var_mat - b.var_mat).map((x) => ({ label: x.localidad, value: x.var_mat, text: CB.spct(x.var_mat), key: x.localidad, sel: p.loc === x.localidad, color: x.var_mat < 0 ? 'var(--color-bad)' : 'var(--color-ok)' })),
      { onClick: (x) => CB.setF('loc', CB.p().loc === x.key ? null : x.key) });
  });
  dash.draw('ch_tam', (el) => {
    const d = dash.data('tamanos'); if (CB.wait(el, d.status)) return;
    const tot = d3.sum(d.data, (x) => x.colegios), totm = d3.sum(d.data, (x) => x.matricula);
    const rows = d.data.map((x) => ({ banda: x.banda, pct_col: tot ? x.colegios / tot : 0, pct_mat: totm ? x.matricula / totm : 0, colegios: x.colegios, matricula: x.matricula }));
    CB.combo(el, rows, [
      { key: 'pct_col', label: '% de colegios', type: 'bar', color: CB.c(0), fmt: (v) => CB.pct(v, 0) },
      { key: 'pct_mat', label: '% de la matrícula', type: 'bar', color: 'var(--cb-accent)', fmt: (v) => CB.pct(v, 0) },
    ], { x: 'banda', labels: true, yfmt: (v) => CB.pct(v, 0), aria: 'Colegios y matrícula por tamaño' });
  });
  dash.draw('t_caidas', (tb) => {
    const c = CB.get('colegios'); tb.replaceChildren(); if (c.st !== 'ok') return;
    CB.filt(c.rows, CB.p()).filter((x) => x.mat_2025 >= 100 && x.caida_pico != null).sort((a, b) => a.caida_pico - b.caida_pico).slice(0, 40).forEach((x) => {
      const tr = document.createElement('tr'); tr.dataset.key = x.codigo;
      const pico = Math.max(...Array.from({ length: 11 }, (_, k) => x['mat_' + (2015 + k)] || 0));
      CB.td(tr, x.nombre); CB.td(tr, x.localidad); CB.td(tr, CB.n(pico), 1); CB.td(tr, CB.n(x.mat_2025), 1); CB.td(tr, CB.spct(x.caida_pico), 1, 'cb-bad');
      CB.td(tr, CB.spct(x.tend_anual), 1, x.tend_anual < 0 ? 'cb-bad' : null); CB.td(tr, x.anios_caida == null ? '—' : `${x.anios_caida} de 5`, 1);
      const ac = CB.td(tr, ''); const pill = document.createElement('span'); pill.className = 'cb-pill'; pill.textContent = x.nivel_riesgo; pill.title = x.motivo_alerta; pill.style.background = `color-mix(in srgb, ${CB.rcol(x.nivel_riesgo)} 28%, transparent)`; ac.appendChild(pill);
      tr.onclick = () => CB.verFicha(x.codigo); tb.appendChild(tr);
    });
  });
})();

// ---------- filtro de alerta del mapa y tabla de m² por estudiante ----------
(() => {
  CB.state.mapNiv = new Set(CB.NIV);
  CB.state.sort.colegiosm2_est = CB.state.sort.colegiosm2_est || { k: 'm2_est', desc: true };
  CB.mapNivOn = (n) => CB.state.mapNiv.has(n);
  const base = () => { const C = CB.get('colegios'); return C.st === 'ok' ? CB.filt(C.rows, CB.p()).filter((x) => x.lon != null && x.lat != null) : null; };
  dash.draw('map_niv', (el) => {
    const r = base(); el.replaceChildren(); if (!r) return;
    const all = document.createElement('button'); all.type = 'button'; all.className = 'cb-btn' + (CB.state.mapNiv.size === CB.NIV.length ? ' is-on' : '');
    all.textContent = `Todos (${CB.n(r.length)})`; all.dataset.niv = '*'; el.appendChild(all);
    CB.NIV.forEach((n) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.niv = n;
      b.className = 'cb-btn' + (CB.state.mapNiv.has(n) && CB.state.mapNiv.size < CB.NIV.length ? ' is-on' : '');
      const dot = document.createElement('span'); dot.style.cssText = `display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;background:${CB.rcol(n)}`;
      b.append(dot, document.createTextNode(`${n} (${CB.n(r.filter((x) => x.nivel_riesgo === n).length)})`));
      b.setAttribute('aria-pressed', CB.state.mapNiv.has(n) ? 'true' : 'false'); el.appendChild(b);
    });
  });
  dash.draw('map_cnt', (el) => {
    const r = base(); if (!r) return; const v = r.filter((x) => CB.mapNivOn(x.nivel_riesgo));
    el.textContent = `Mostrando ${CB.n(v.length)} de ${CB.n(r.length)} colegios · ${CB.n(v.reduce((s, x) => s + (x.mat_2025 || 0), 0))} estudiantes`;
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#m-niv [data-niv]'); if (!b) return;
    const n = b.dataset.niv, S = CB.state.mapNiv;
    if (n === '*') CB.NIV.forEach((x) => S.add(x));
    else if (S.size === CB.NIV.length) { S.clear(); S.add(n); }
    else if (S.has(n)) { S.delete(n); if (!S.size) CB.NIV.forEach((x) => S.add(x)); }
    else S.add(n);
    dash.draw('map_niv'); dash.draw('map_cnt'); dash.draw('mapa');
  });
  const filas = () => {
    const C = CB.get('colegios'); if (C.st !== 'ok') return null;
    const q = ((document.getElementById('q-m2est') || {}).value || '').trim().toUpperCase();
    return CB.filt(C.rows, CB.p()).filter((x) => x.area_lote > 0 && x.mat_2025 > 0 && (!q || (x.nombre + ' ' + x.codigo).toUpperCase().includes(q)))
      .map((x) => ({ ...x, m2_est: x.area_lote / x.mat_2025 }));
  };
  document.addEventListener('input', (e) => { if (e.target.id === 'q-m2est') { dash.draw('t_m2est'); dash.draw('n_m2est'); } });
  dash.draw('n_m2est', (el) => {
    const r = filas(); if (!r) return; const v = r.map((x) => x.m2_est).sort((a, b) => a - b);
    const med = v.length ? v[Math.floor(v.length / 2)] : null;
    el.textContent = `${CB.n(r.length)} colegios · mediana ${med == null ? '—' : med.toLocaleString('es-CO', { maximumFractionDigits: 1 })} m² por estudiante · ${CB.n(r.filter((x) => x.m2_est < 2).length)} con menos de 2 m² · ${CB.n(r.filter((x) => x.m2_est >= 50).length)} con 50 m² o más`;
  });
  dash.draw('t_m2est', (tb) => {
    const r = filas(); tb.replaceChildren(); if (!r) return; const p = CB.p();
    const ranked = r.slice().sort((a, b) => b.m2_est - a.m2_est).map((x, i) => ({ ...x, rank: i + 1 }));
    const s = CB.state.sort.t_m2est || { k: 'm2_est', desc: true };
    document.querySelectorAll('#c-m2est th[data-sort]').forEach((th) => { th.textContent = th.textContent.replace(/ [▲▼]$/, '') + (th.dataset.sort === s.k ? (s.desc ? ' ▼' : ' ▲') : ''); });
    CB.sortRows('t_m2est', ranked, s).forEach((x) => {
      const tr = document.createElement('tr'); tr.dataset.key = x.codigo; if (p.col === x.codigo) tr.className = 'sel';
      CB.td(tr, CB.n(x.rank), 1); CB.td(tr, x.nombre + (x.lote_institucional ? ' ⓘ' : '')); CB.td(tr, x.localidad); CB.td(tr, CB.n(x.mat_2025), 1); CB.td(tr, CB.n(x.area_lote), 1);
      CB.td(tr, x.m2_est.toLocaleString('es-CO', { maximumFractionDigits: x.m2_est < 1 ? 2 : x.m2_est < 10 ? 1 : 0 }), 1);
      CB.td(tr, x.confianza_lote || '');
      const ac = CB.td(tr, ''); const pill = document.createElement('span'); pill.className = 'cb-pill'; pill.textContent = x.nivel_riesgo; pill.style.background = `color-mix(in srgb, ${CB.rcol(x.nivel_riesgo)} 28%, transparent)`; ac.appendChild(pill);
      if (x.lote_institucional) tr.title = 'Lote institucional compartido (más de 20 ha): el área no es solo la del colegio.';
      tr.onclick = () => CB.verFicha(x.codigo); tb.appendChild(tr);
    });
  });
})();
