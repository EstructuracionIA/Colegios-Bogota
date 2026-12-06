// Utilidades compartidas del tablero (formato, conversión de filas, filtros, gráficos base)
(function () {
  const CB = (window.CB = window.CB || {});
  CB.state = { mapInd: 'matricula', mapPts: true, anio: '', qCierres: '', qFicha: '', sort: {}, mapT: null, mapLoc: null };

  // ---------- formato ----------
  const nf0 = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
  const nf1 = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  CB.n = (v) => (v == null || isNaN(v) ? '—' : nf0.format(v));
  CB.n1 = (v) => (v == null || isNaN(v) ? '—' : nf1.format(v));
  CB.pct = (v, d = 1) => (v == null || isNaN(v) ? '—' : (v * 100).toLocaleString('es-CO', { maximumFractionDigits: d, minimumFractionDigits: d }) + '%');
  CB.spct = (v) => (v == null || isNaN(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + CB.pct(Math.abs(v)));
  CB.short = (v) => {
    if (v == null || isNaN(v)) return '—';
    const a = Math.abs(v);
    if (a >= 1e6) return (v / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 2 }) + ' M';
    if (a >= 1e4) return (v / 1e3).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' mil';
    return nf0.format(v);
  };

  // ---------- conversión (las celdas de un CSV llegan como texto) ----------
  const TXT = new Set(['codigo', 'nombre', 'localidad', 'upz', 'estrato', 'calendario', 'jornadas', 'niveles', 'banda_tamano', 'banda_var', 'nivel_riesgo', 'anio_cierre', 'alerta', 'banda_area', 'confianza_lote', 'lote_catastral', 'obs_lote', 'pension_2024', 'cert_calidad_2024', 'en_censo_2025', 'direccion', 'barrio', 'nota', 'motivo_alerta', 'nivel_prob', 'nivel_tend']);
  const cache = new WeakMap();
  CB.rows = (raw, textCols) => {
    if (!Array.isArray(raw)) return [];
    if (cache.has(raw)) return cache.get(raw);
    const tx = textCols || TXT;
    const out = raw.map((r) => {
      const o = {};
      for (const k in r) {
        const v = r[k];
        if (tx.has(k) || v == null || v === '') o[k] = v == null || v === '' ? (tx.has(k) ? '' : null) : String(v);
        else { const x = Number(v); o[k] = isNaN(x) ? v : x; }
      }
      return o;
    });
    cache.set(raw, out);
    return out;
  };
  CB.get = (id, textCols) => { const d = dash.data(id); return { st: d.status, rows: d.status === 'ok' ? CB.rows(d.data, textCols) : [], raw: d }; };

  // ---------- filtros ----------
  CB.NIV = ['Muy alto', 'Alto', 'Medio', 'Bajo'];
  CB.TAM = ['Menos de 50', '50 a 99', '100 a 199', '200 o más'];
  CB.ANIOS = [2025, 2026, 2027, 2028, 2029, 2030];
  CB.p = () => dash.params() || {};
  CB.filt = (rows, p, skip) => rows.filter((r) =>
    (skip === 'loc' || !p.loc || r.localidad === p.loc) && (!p.est || r.estrato === p.est) &&
    (!p.rie || r.nivel_riesgo === p.rie) && (!p.tam || r.banda_tamano === p.tam));
  CB.ambito = (p) => p.loc ? p.loc : 'Bogotá';

  // ---------- colores ----------
  CB.rcol = (n) => ({ 'Muy alto': 'var(--cds-chart-status-critical)', Alto: 'var(--color-warn)', Medio: 'var(--c-medio)', Bajo: 'var(--color-ok)' })[n] || 'var(--cds-chart-muted)';
  // Radio del círculo según el área del lote (escala logarítmica: 100 m² a 100.000 m²)
  CB.rArea = (a) => (a == null || isNaN(a) || a <= 0 ? 2.2 : d3.scaleLog().domain([100, 100000]).range([2, 14]).clamp(true)(a));
  CB.c = (i) => (dash.colors && dash.colors[i % dash.colors.length]) || 'var(--color-fg)';

  // ---------- auxiliares de dibujo ----------
  CB.empty = (el, msg) => { el.replaceChildren(); const p = document.createElement('p'); p.className = 'cb-note'; p.textContent = msg; el.appendChild(p); };
  CB.wait = (el, st) => {
    if (st === 'ok') { el.classList.remove('dash-skeleton'); return false; }
    if (st === 'loading') { el.classList.add('dash-skeleton'); el.replaceChildren(document.createTextNode('—')); return true; }
    el.classList.remove('dash-skeleton');
    if (st === 'error' || st === 'missing') CB.empty(el, 'No se pudieron cargar los datos de este gráfico.'); else el.replaceChildren(document.createTextNode('—'));
    return true;
  };
  CB.txt = (el, st, text) => { if (CB.wait(el, st)) return; el.textContent = text; };
  CB.tip = (el) => { let t = el.querySelector(':scope > .cb-tip'); if (!t) { t = document.createElement('div'); t.className = 'cb-tip'; el.appendChild(t); } return t; };
  CB.showTip = (el, tip, ev, lines) => {
    tip.replaceChildren();
    lines.forEach((l, i) => { const d = document.createElement('div'); if (i === 0) { const b = document.createElement('b'); b.textContent = l; d.appendChild(b); } else { d.textContent = l; d.className = 'm'; } tip.appendChild(d); });
    const r = el.getBoundingClientRect();
    let x = ev.clientX - r.left + 12, y = ev.clientY - r.top + 12;
    tip.style.opacity = 1;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    if (x + tw > r.width) x = Math.max(0, ev.clientX - r.left - tw - 12);
    if (y + th > r.height) y = Math.max(0, ev.clientY - r.top - th - 12);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  };
  CB.hideTip = (tip) => { tip.style.opacity = 0; };

  // barras horizontales en HTML: items [{label, value, text, color, key, sel, tip}]
  CB.hbars = (el, items, o = {}) => {
    el.replaceChildren();
    if (!items.length) { CB.empty(el, o.emptyMsg || 'Sin datos para el filtro elegido.'); return; }
    const max = o.max || d3.max(items, (d) => Math.abs(d.value)) || 1;
    items.forEach((d) => {
      const r = document.createElement('div'); r.className = 'r' + (o.onClick ? ' click' : '') + (d.sel ? ' sel' : '');
      const t = document.createElement('span'); t.className = 't'; t.textContent = d.label; t.title = d.label;
      const b = document.createElement('span'); b.className = 'b';
      const f = document.createElement('span'); f.style.width = Math.max(0, Math.min(100, (Math.abs(d.value) / max) * 100)) + '%'; f.style.background = d.color || CB.c(0);
      b.appendChild(f);
      const v = document.createElement('span'); v.className = 'v'; v.textContent = d.text;
      r.append(t, b, v);
      if (o.onClick) r.addEventListener('click', () => o.onClick(d));
      el.appendChild(r);
    });
  };

  // columnas/lineas en SVG con tooltip. series: [{key,label,type:'bar'|'line',color,dash,fmt}]
  CB.combo = (el, rows, series, o = {}) => {
    el.replaceChildren();
    if (!rows.length) { CB.empty(el, 'Sin datos para el filtro elegido.'); return; }
    const W = Math.max(280, el.clientWidth), H = o.h || 280;
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', o.aria || 'Gráfico');
    const ymax = d3.max(rows, (r) => d3.max(series, (s) => (s.stack ? d3.sum(s.stack, (k) => r[k] || 0) : r[s.key]) || 0)) || 1;
    const y = d3.scaleLinear().domain([o.ymin || 0, ymax * 1.08]).nice().range([H - 26, 10]);
    const yfmt = o.yfmt || CB.short;
    const probe = svg.append('text').attr('class', 'lbl').text(yfmt(y.domain()[1]));
    const ml = Math.max(30, (probe.node().getComputedTextLength() || 40) + 10); probe.remove();
    const x = d3.scaleBand().domain(rows.map((r) => r[o.x])).range([ml, W - 8]).padding(0.25);
    svg.append('g').attr('class', 'grid').attr('transform', `translate(${ml},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - ml - 8)).tickFormat(''));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${ml},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(yfmt));
    const every = Math.ceil(rows.length / Math.max(2, Math.floor((W - ml) / 46)));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - 26})`).call(d3.axisBottom(x).tickValues(x.domain().filter((_, i) => i % every === 0)).tickFormat(o.xfmt || ((d) => d)));
    if (o.split != null && x(o.split) != null) {
      const sx = x(o.split) + x.bandwidth() + x.step() * x.padding() / 2;
      svg.append('rect').attr('x', sx).attr('y', 10).attr('width', Math.max(0, W - 8 - sx)).attr('height', H - 36).style('fill', 'var(--cds-chart-muted)').style('opacity', 0.12);
      svg.append('text').attr('class', 'lbl').attr('x', sx + 6).attr('y', 22).text(o.splitLabel || 'Proyección');
    }
    const bars = series.filter((s) => s.type === 'bar');
    const bw = x.bandwidth() / Math.max(1, bars.length);
    bars.forEach((s, i) => {
      svg.append('g').selectAll('rect').data(rows.filter((r) => r[s.key] != null)).join('rect')
        .attr('x', (r) => x(r[o.x]) + i * bw).attr('width', Math.max(1, bw - 1)).attr('y', (r) => y(Math.max(0, r[s.key]))).attr('height', (r) => Math.abs(y(0) - y(r[s.key]))).attr('rx', 2)
        .style('fill', s.color || CB.c(i)).style('opacity', s.opacity || 1);
      if (o.labels && rows.length <= 16) svg.append('g').selectAll('text').data(rows.filter((r) => r[s.key] != null)).join('text').attr('class', 'lbl').attr('text-anchor', 'middle')
        .attr('x', (r) => x(r[o.x]) + i * bw + bw / 2).attr('y', (r) => y(Math.max(0, r[s.key])) - 4).text((r) => (s.fmt || CB.short)(r[s.key]));
    });
    series.filter((s) => s.type === 'line').forEach((s, i) => {
      const pts = rows.filter((r) => r[s.key] != null);
      const line = d3.line().x((r) => x(r[o.x]) + x.bandwidth() / 2).y((r) => y(r[s.key]));
      svg.append('path').datum(pts).attr('d', line).style('fill', 'none').style('stroke', s.color || CB.c(i)).style('stroke-width', 2.5).style('stroke-dasharray', s.dash || null);
      svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx', (r) => x(r[o.x]) + x.bandwidth() / 2).attr('cy', (r) => y(r[s.key])).attr('r', 3.5).style('fill', s.color || CB.c(i));
    });
    const tip = CB.tip(el);
    svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (r) => x(r[o.x]) - x.step() * x.padding() / 2).attr('width', x.step()).attr('y', 0).attr('height', H - 26).style('fill', 'transparent')
      .on('mousemove', (ev, r) => CB.showTip(el, tip, ev, [String(o.xfmt ? o.xfmt(r[o.x]) : r[o.x])].concat(series.filter((s) => r[s.key] != null).map((s) => `${s.label}: ${(s.fmt || CB.n)(r[s.key])}`))))
      .on('mouseleave', () => CB.hideTip(tip));
    if (o.legend !== false) {
      const lg = document.createElement('div'); lg.className = 'cb-legend';
      series.forEach((s, i) => { const sp = document.createElement('span'); const ic = document.createElement('i'); ic.style.background = s.color || CB.c(i); if (s.type === 'line') { ic.style.height = '3px'; ic.style.verticalAlign = '3px'; } sp.append(ic, document.createTextNode(s.label)); lg.appendChild(sp); });
      el.appendChild(lg);
    }
  };

  // dona con leyenda
  CB.donut = (el, items, o = {}) => {
    el.replaceChildren();
    const tot = d3.sum(items, (d) => d.value);
    if (!tot) { CB.empty(el, 'Sin datos para el filtro elegido.'); return; }
    const W = Math.max(260, el.clientWidth), H = o.h || 240, R = Math.min(H / 2 - 6, W / 4);
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', o.aria || 'Distribución');
    const g = svg.append('g').attr('transform', `translate(${R + 8},${H / 2})`);
    const arcs = d3.pie().sort(null).value((d) => d.value)(items);
    const tip = CB.tip(el);
    g.selectAll('path').data(arcs).join('path').attr('d', d3.arc().innerRadius(R * 0.58).outerRadius(R).padAngle(0.01)).style('fill', (a) => a.data.color).style('cursor', o.onClick ? 'pointer' : null)
      .style('stroke', (a) => (a.data.sel ? 'var(--color-fg)' : 'none')).style('stroke-width', 2)
      .on('mousemove', (ev, a) => CB.showTip(el, tip, ev, [a.data.label, `${CB.n(a.data.value)} (${CB.pct(a.data.value / tot)})`].concat(a.data.extra || [])))
      .on('mouseleave', () => CB.hideTip(tip)).on('click', (ev, a) => o.onClick && o.onClick(a.data));
    g.append('text').attr('text-anchor', 'middle').attr('dy', '-0.1em').style('font-family', 'var(--font-anthropic-serif)').style('font-size', '22px').style('fill', 'var(--color-fg)').text(CB.n(tot));
    g.append('text').attr('text-anchor', 'middle').attr('dy', '1.4em').attr('class', 'lbl').style('fill', 'var(--cds-text-secondary)').style('font-size', '11px').text(o.center || 'total');
    const lx = R * 2 + 28;
    const lg = svg.append('g').attr('transform', `translate(${lx},${H / 2 - items.length * 13})`);
    items.forEach((d, i) => {
      const row = lg.append('g').attr('transform', `translate(0,${i * 26})`).style('cursor', o.onClick ? 'pointer' : null).on('click', () => o.onClick && o.onClick(d));
      row.append('rect').attr('width', 11).attr('height', 11).attr('rx', 3).style('fill', d.color);
      row.append('text').attr('class', 'lbl').attr('x', 18).attr('y', 10).text(`${d.label}: ${CB.n(d.value)} (${CB.pct(d.value / tot, 0)})`);
    });
  };

  // ---------- navegación entre secciones ----------
  CB.go = (id) => {
    const secs = document.querySelectorAll('.cb-sec');
    if (![...secs].some((s) => s.id === id)) id = 'inicio';
    secs.forEach((s) => { s.hidden = s.id !== id; });
    document.querySelectorAll('.cb-nav button[data-sec]').forEach((b) => { b.classList.toggle('is-on', b.dataset.sec === id); b.setAttribute('aria-current', b.dataset.sec === id ? 'page' : 'false'); });
    try { dash.setLink(id); } catch (e) { /* sin enlace */ }
  };
  CB.verFicha = (codigo) => { dash.setParams({ col: String(codigo) }); CB.go('ficha'); const t = document.getElementById('ficha'); if (t && t.scrollIntoView) t.scrollIntoView({ block: 'start' }); };
  CB.setF = (k, v) => { const o = {}; o[k] = v || null; dash.setParams(o); };

  document.querySelectorAll('.cb-nav button[data-sec]').forEach((b) => b.addEventListener('click', () => CB.go(b.dataset.sec)));
  document.querySelectorAll('#f-reset').forEach((b) => b.addEventListener('click', () => { dash.setParams({ loc: null, est: null, rie: null, tam: null }); CB.state.mapT = null; }));
  document.querySelectorAll('#m-ind').forEach((s) => s.addEventListener('change', () => { CB.state.mapInd = s.value; dash.draw('mapa'); }));
  document.querySelectorAll('#m-pts').forEach((s) => s.addEventListener('change', () => { CB.state.mapPts = s.checked; dash.draw('mapa'); }));
  document.querySelectorAll('#tabs-anio button').forEach((b) => b.addEventListener('click', () => {
    CB.state.anio = b.dataset.anio;
    document.querySelectorAll('#tabs-anio button').forEach((x) => x.classList.toggle('is-on', x === b));
    dash.draw('t_cierres'); dash.draw('n_lista');
  }));
  document.querySelectorAll('#q-cierres').forEach((i) => i.addEventListener('input', () => { CB.state.qCierres = i.value; dash.draw('t_cierres'); dash.draw('n_lista'); }));
  document.querySelectorAll('#q-ficha').forEach((i) => i.addEventListener('input', () => { CB.state.qFicha = i.value; dash.draw('ficha_res'); }));
  document.querySelectorAll('th[data-sort]').forEach((th) => th.addEventListener('click', () => {
    const tb = th.closest('table'); const k = th.dataset.sort; const cur = CB.state.sort[tb.dataset.source + k];
    const body = tb.querySelector('tbody[data-draw]');
    CB.state.sort[body ? body.dataset.draw : ''] = { k, desc: cur ? !cur.desc : !['localidad', 'nombre', 'anio_cierre', 'orden_riesgo'].includes(k) };
    CB.state.sort[tb.dataset.source + k] = CB.state.sort[body ? body.dataset.draw : ''];
    if (body) dash.draw(body.dataset.draw);
  }));
  dash.onData(() => {
    const p = CB.p();
    const other = !!(p.est || p.rie || p.tam);
    document.querySelectorAll('[data-hist-note]').forEach((n) => { n.hidden = !other; });
  });
  window.addEventListener('beforeprint', () => document.querySelectorAll('.cb-sec').forEach((s) => { s.hidden = false; }));
  window.addEventListener('afterprint', () => CB.go((location.hash || '#inicio').slice(1)));
  CB.go((location.hash || '#inicio').slice(1));
})();
