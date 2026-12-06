// Cálculos del tablero: cada cifra mostrada sale de uno de estos cálculos o de un archivo
(function () {
  const CB = window.CB;
  const CTX = new Set(['localidad', 'estrato', 'asoc', 'asoc_cual', 'pension_pi', 'pension_pri', 'pension_sec', 'pension_med', 'pension_clei', 'pi_familias', 'sexual', 'socioemo', 'ia_protocolo', 'ia_frecuencia', 'ia_formacion']);
  window.CB.CTX = CTX;
  const HTX = new Set(['localidad']);
  const med = (a) => { const v = a.filter((x) => x != null && x > 0).sort((x, y) => x - y); if (!v.length) return null; const m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };

  dash.calc('kpi', {
    title: 'Indicadores principales (según filtros)',
    description: 'Colegios y matrícula 2025, variación desde 2015 (serie MEN por localidad), cierres esperados 2025-2030, matrícula esperada 2030, riesgo y área del lote.',
    inputs: ['colegios', 'historico_localidad'],
    fn: (colegios, historico) => {
      const p = dash.params() || {};
      const r = window.CB.filt(window.CB.rows(colegios), p);
      const h = window.CB.rows(historico, new Set(['localidad'])).filter((x) => !p.loc || x.localidad === p.loc);
      const sumH = (a, k) => h.filter((x) => x.anio === a).reduce((s, x) => s + (x[k] || 0), 0);
      const m15 = sumH(2015, 'matricula'), m25h = sumH(2025, 'matricula');
      const mat = r.reduce((s, x) => s + (x.mat_2025 || 0), 0);
      const cie = r.reduce((s, x) => s + ['p_2025', 'p_2026', 'p_2027', 'p_2028', 'p_2029', 'p_2030'].reduce((a, k) => a + (x[k] || 0), 0), 0);
      const c27 = r.reduce((s, x) => s + ['p_2027', 'p_2028', 'p_2029', 'p_2030'].reduce((a, k) => a + (x[k] || 0), 0), 0);
      const m30 = r.reduce((s, x) => s + (x.proy_2030 || 0) * (x.abierto_2030 || 0), 0);
      const cerr = h.filter((x) => x.anio <= 2024).reduce((s, x) => s + (x.cerrados || 0), 0);
      const nuev = h.filter((x) => x.anio >= 2016).reduce((s, x) => s + (x.nuevos || 0), 0);
      return [{
        colegios: r.length, matricula: mat,
        var_mat_10a: m15 ? m25h / m15 - 1 : null,
        cierres: Math.round(cie * 10) / 10, pct_cierres: r.length ? cie / r.length : null,
        cierres_2027_2030: Math.round(c27 * 10) / 10,
        mat_2030: Math.round(m30), var_mat_2030: mat ? m30 / mat - 1 : null,
        riesgo_alto: r.filter((x) => x.nivel_riesgo === 'Muy alto' || x.nivel_riesgo === 'Alto').length,
        area_mediana: med(r.map((x) => x.area_lote)),
        cerrados_hist: cerr, nuevos_hist: nuev,
      }];
    },
  });

  dash.calc('serie', {
    title: 'Serie anual 2015-2030',
    description: 'Matrícula, establecimientos, cierres y nuevos observados (MEN, por localidad) y matrícula y cierres esperados 2025-2030 de los colegios activos.',
    inputs: ['historico_localidad', 'colegios'],
    fn: (historico, colegios) => {
      const p = dash.params() || {};
      const h = window.CB.rows(historico, new Set(['localidad'])).filter((x) => !p.loc || x.localidad === p.loc);
      const r = window.CB.filt(window.CB.rows(colegios), p);
      const out = [];
      for (let a = 2015; a <= 2030; a++) {
        const hy = h.filter((x) => x.anio === a);
        const o = { anio: a };
        if (a <= 2025) {
          o.matricula = hy.reduce((s, x) => s + (x.matricula || 0), 0);
          o.establecimientos = hy.reduce((s, x) => s + (x.establecimientos || 0), 0);
          o.cerrados = a <= 2024 ? hy.reduce((s, x) => s + (x.cerrados || 0), 0) : null;
          o.nuevos = a >= 2016 ? hy.reduce((s, x) => s + (x.nuevos || 0), 0) : null;
        }
        if (a >= 2025) {
          o.mat_esperada = Math.round(r.reduce((s, x) => s + (a === 2025 ? x.mat_2025 || 0 : (x['proy_' + a] || 0) * (x['abierto_' + a] || 0)), 0));
          o.cierres_esperados = Math.round(r.reduce((s, x) => s + (x['p_' + a] || 0), 0) * 10) / 10;
          o.colegios_esperados = Math.round(r.reduce((s, x) => s + (x['abierto_' + a] || 0), 0));
        }
        out.push(o);
      }
      return out;
    },
  });

  dash.calc('por_localidad', {
    title: 'Indicadores por localidad',
    description: 'Colegios, matrícula, variación 2015-2025, cierres esperados, riesgo y área mediana del lote por localidad (aplica estrato, riesgo y tamaño).',
    inputs: ['colegios', 'historico_localidad'],
    fn: (colegios, historico) => {
      const p = dash.params() || {};
      const r = window.CB.filt(window.CB.rows(colegios), p, 'loc');
      const h = window.CB.rows(historico, new Set(['localidad']));
      const locs = Array.from(new Set(r.map((x) => x.localidad).concat(h.map((x) => x.localidad)))).filter((l) => l && l !== 'Sin localidad');
      return locs.map((l) => {
        const g = r.filter((x) => x.localidad === l);
        const m15 = h.filter((x) => x.localidad === l && x.anio === 2015).reduce((s, x) => s + x.matricula, 0);
        const m25 = h.filter((x) => x.localidad === l && x.anio === 2025).reduce((s, x) => s + x.matricula, 0);
        const cie = g.reduce((s, x) => s + (x.p_acum || 0), 0);
        return {
          localidad: l, colegios: g.length, matricula: g.reduce((s, x) => s + (x.mat_2025 || 0), 0),
          var_mat: m15 ? Math.round((m25 / m15 - 1) * 10000) / 10000 : null,
          cierres: Math.round(cie * 10) / 10, pct_cierre: g.length ? Math.round((cie / g.length) * 10000) / 10000 : null,
          riesgo_alto: g.filter((x) => x.nivel_riesgo === 'Muy alto' || x.nivel_riesgo === 'Alto').length,
          area_mediana: med(g.map((x) => x.area_lote)),
        };
      }).sort((a, b) => b.matricula - a.matricula);
    },
  });

  dash.calc('niveles', {
    title: 'Colegios por nivel de riesgo a 2030',
    description: 'Muy alto ≥50%, alto 25-50%, medio 10-25%, bajo <10% de probabilidad acumulada de cierre 2025-2030.',
    inputs: ['colegios'],
    fn: (colegios) => {
      const p = dash.params() || {};
      const r = window.CB.filt(window.CB.rows(colegios), Object.assign({}, p, { rie: null }));
      return ['Muy alto', 'Alto', 'Medio', 'Bajo'].map((n) => ({ nivel: n, colegios: r.filter((x) => x.nivel_riesgo === n).length, matricula: r.filter((x) => x.nivel_riesgo === n).reduce((s, x) => s + (x.mat_2025 || 0), 0) }));
    },
  });

  dash.calc('tamanos', {
    title: 'Colegios y matrícula por tamaño',
    description: 'Bandas de matrícula 2025 del modelo de riesgo.',
    inputs: ['colegios'],
    fn: (colegios) => {
      const p = dash.params() || {};
      const r = window.CB.filt(window.CB.rows(colegios), Object.assign({}, p, { tam: null }));
      return ['Menos de 50', '50 a 99', '100 a 199', '200 o más'].map((b) => ({ banda: b, colegios: r.filter((x) => x.banda_tamano === b).length, matricula: r.filter((x) => x.banda_tamano === b).reduce((s, x) => s + (x.mat_2025 || 0), 0) }));
    },
  });

  dash.calc('proy', {
    title: 'Cierres esperados por año y nivel de riesgo',
    description: 'Suma de las probabilidades de cierre de cada año y colegios asignados a ese año en la lista.',
    inputs: ['colegios'],
    fn: (colegios) => {
      const p = dash.params() || {};
      const r = window.CB.filt(window.CB.rows(colegios), p);
      return [2025, 2026, 2027, 2028, 2029, 2030].map((a) => {
        const o = { anio: a, esperados: Math.round(r.reduce((s, x) => s + (x['p_' + a] || 0), 0) * 10) / 10, asignados: r.filter((x) => x.anio_cierre === String(a)).length };
        ['Muy alto', 'Alto', 'Medio', 'Bajo'].forEach((n) => { o[n] = Math.round(r.filter((x) => x.nivel_riesgo === n).reduce((s, x) => s + (x['p_' + a] || 0), 0) * 10) / 10; });
        return o;
      });
    },
  });

  dash.calc('loc_anio', {
    title: 'Cierres esperados por localidad y año',
    description: 'Suma de probabilidades de cierre por localidad y año (aplica estrato, riesgo y tamaño).',
    inputs: ['colegios'],
    fn: (colegios) => {
      const p = dash.params() || {};
      const r = window.CB.filt(window.CB.rows(colegios), p, 'loc');
      const out = [];
      Array.from(new Set(r.map((x) => x.localidad))).sort().forEach((l) => {
        const g = r.filter((x) => x.localidad === l);
        [2025, 2026, 2027, 2028, 2029, 2030].forEach((a) => out.push({ localidad: l, anio: a, cierres: Math.round(g.reduce((s, x) => s + (x['p_' + a] || 0), 0) * 10) / 10 }));
      });
      return out;
    },
  });

  dash.calc('bandas_area', {
    title: 'Colegios por área del lote',
    description: 'Número de colegios, matrícula promedio y colegios con cierre proyectado 2025-2030 por banda de área del lote.',
    inputs: ['colegios'],
    fn: (colegios) => {
      const p = dash.params() || {};
      const r = window.CB.filt(window.CB.rows(colegios), p);
      return ['Menos de 200 m²', '200 a 499 m²', '500 a 999 m²', '1.000 a 2.499 m²', '2.500 a 9.999 m²', '10.000 m² o más', 'Sin dato'].map((b) => {
        const g = r.filter((x) => (x.banda_area || 'Sin dato') === b);
        const c = g.filter((x) => x.anio_cierre && x.anio_cierre !== 'Sigue abierto').length;
        return { banda: b, colegios: g.length, matricula_promedio: g.length ? Math.round(g.reduce((s, x) => s + (x.mat_2025 || 0), 0) / g.length) : null, con_cierre: c, pct_cierre: g.length ? Math.round((c / g.length) * 1000) / 1000 : null };
      });
    },
  });

  dash.calc('confianza', {
    title: 'Confianza de la ubicación del lote',
    description: 'Colegios según cómo se encontró su lote en Catastro.',
    inputs: ['colegios'],
    fn: (colegios) => {
      const p = dash.params() || {};
      const r = window.CB.filt(window.CB.rows(colegios), p);
      return ['Alta', 'Media', 'Baja', 'Sin dato'].map((c) => ({ confianza: c, colegios: r.filter((x) => (x.confianza_lote || 'Sin dato') === c).length }));
    },
  });

  dash.calc('censo_kpi', {
    title: 'Censo SED 2025: totales',
    description: 'Instituciones, matrícula, cupos, docentes, inglés y grupos étnicos de las instituciones censadas (filtros de localidad y estrato).',
    inputs: ['censo2025'],
    fn: (censo) => {
      const p = dash.params() || {};
      const r = window.CB.rows(censo, window.CB.CTX).filter((x) => (!p.loc || x.localidad === p.loc) && (!p.est || x.estrato === p.est));
      const s = (k) => r.reduce((a, x) => a + (x[k] || 0), 0);
      const doc = s('doc_total'), mat = s('matricula'), cup = s('cupos_total');
      const o = { instituciones: r.length, matricula: mat, cupos: cup, ocupacion: cup ? Math.round((mat / cup) * 1000) / 1000 : null, docentes: doc, pct_docentes_mujeres: doc ? Math.round((s('doc_m') / doc) * 1000) / 1000 : null, est_por_docente: doc ? Math.round((mat / doc) * 10) / 10 : null, docentes_discapacidad: s('docdis_total'), estudiantes_hombres: s('est_h'), estudiantes_mujeres: s('est_m') };
      ['ing_A1', 'ing_A2', 'ing_B1', 'ing_B2', 'ing_C1', 'ing_C2', 'et_negros', 'et_afros', 'et_raizales', 'et_palenqueros', 'et_indigenas', 'et_rom'].forEach((k) => { o[k] = s(k); });
      return [o];
    },
  });

  dash.calc('censo_grados', {
    title: 'Censo SED 2025: cupos y matrícula por grado',
    description: 'Suma de cupos y estudiantes matriculados por grado (filtros de localidad y estrato).',
    inputs: ['censo2025', 'censo_preguntas'],
    fn: (censo, preguntas) => {
      const p = dash.params() || {};
      const r = window.CB.rows(censo, window.CB.CTX).filter((x) => (!p.loc || x.localidad === p.loc) && (!p.est || x.estrato === p.est));
      const grados = (preguntas && preguntas.grados) || [];
      return grados.map((g, j) => {
        const m = r.reduce((a, x) => a + (x['mat_g' + j] || 0), 0), c = r.reduce((a, x) => a + (x['cup_g' + j] || 0), 0);
        return { grado: g, matricula: m, cupos: c, ocupacion: c ? Math.round((m / c) * 1000) / 1000 : null };
      }).filter((x) => x.cupos > 0 || x.matricula > 0);
    },
  });

  dash.calc('censo_resp', {
    title: 'Censo SED 2025: respuestas por pregunta',
    description: 'Instituciones que marcaron cada opción y su porcentaje sobre las que respondieron (filtros de localidad y estrato).',
    inputs: ['censo2025', 'censo_preguntas'],
    fn: (censo, preguntas) => {
      const p = dash.params() || {};
      const r = window.CB.rows(censo, window.CB.CTX).filter((x) => (!p.loc || x.localidad === p.loc) && (!p.est || x.estrato === p.est));
      const out = [];
      ((preguntas && preguntas.preguntas) || []).forEach((q) => {
        if (q.tipo === 'single') {
          const vals = r.map((x) => x[q.id]).filter((v) => v);
          const cnt = {};
          vals.forEach((v) => { cnt[v] = (cnt[v] || 0) + 1; });
          Object.keys(cnt).forEach((v) => out.push({ pregunta: q.id, opcion: v, instituciones: cnt[v], base: vals.length, pct: Math.round((cnt[v] / vals.length) * 1000) / 1000 }));
        } else {
          q.opciones.forEach((o) => {
            const resp = r.filter((x) => x[o.col] != null);
            const n = resp.filter((x) => (q.tipo === 'count' ? x[o.col] > 0 : x[o.col] === 1)).length;
            out.push({ pregunta: q.id, opcion: o.label, instituciones: n, base: resp.length, pct: resp.length ? Math.round((n / resp.length) * 1000) / 1000 : null });
          });
        }
      });
      return out;
    },
  });
})();
