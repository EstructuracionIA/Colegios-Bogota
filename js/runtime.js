/* Mini-runtime "dash" para la versión pública: reemplaza al que Claude provee dentro del artefacto.
   Expone la misma API (dash.calc, dash.data, dash.draw, dash.params, dash.setParams, ...) que usan core/calcs/draw1/draw2. */
const FILES={colegios:['datos/colegios.csv','csv'],historico_localidad:['datos/historico_localidad.csv','csv'],censo2025:['datos/censo2025.csv','csv'],censo_preguntas:['datos/censo_preguntas.json','json'],localidades:['datos/localidades.json','json'],cerrados:['datos/cerrados.csv','csv']};
const raw={},calcs={},draws={},onds=[];let params={loc:'',est:'',rie:'',tam:'',col:''};window.ERR=[];
function data(id){ if(calcs[id]){const c=calcs[id];const ins=c.inputs.map(i=>data(i));if(ins.some(x=>x.status!=='ok'))return{status:'loading',data:null};try{return{status:'ok',data:c.fn(...ins.map(x=>x.data))}}catch(e){ERR.push('calc '+id+': '+e.stack);return{status:'error',data:null}}}
 return raw[id]?{status:'ok',data:raw[id]}:{status:'loading',data:[]};}
function visible(el){for(let e=el;e;e=e.parentElement){if(e.hidden)return false}return true}
function runAll(){onds.forEach(f=>{try{f()}catch(e){ERR.push('onData '+e.stack)}});for(const n in draws){document.querySelectorAll(`[data-draw="${n}"]`).forEach(el=>{if(!visible(el))return;try{draws[n](el)}catch(e){ERR.push('draw '+n+': '+e.stack)}})}}
window.dash={colors:['var(--c1)','var(--c2)','var(--c3)','var(--c4)'],calc:(id,o)=>calcs[id]=o,data,
 draw:(n,f)=>{if(f){draws[n]=f}else{document.querySelectorAll(`[data-draw="${n}"]`).forEach(el=>{if(visible(el))try{draws[n](el)}catch(e){ERR.push('draw '+n+': '+e.stack)}})}},
 onData:f=>onds.push(f),params:()=>({...params}),setParams:o=>{for(const k in o)params[k]=o[k]==null?'':o[k];setTimeout(runAll,0)},resetParams:()=>{},setLink:()=>{},refresh:()=>{}};
window.addEventListener('error',e=>ERR.push('win '+e.message));
window.RUN=runAll;
window.dashCargar=function(){
  return Promise.all(Object.entries(FILES).map(async([id,[f,t]])=>{
    const r=await fetch(f+'?v=20261207b'); if(!r.ok) throw new Error('No se pudo cargar '+f);
    const x=await r.text();
    raw[id]=t==='csv'?d3.csvParse(x,r=>{for(const k in r)if(r[k]==='')r[k]=null;return r}):JSON.parse(x)
  })).then(()=>{runAll();window.READY=1;document.getElementById('cargando')?.remove()})
   .catch(e=>{document.getElementById('cargando').textContent='Error cargando datos: '+e.message+'. Si abriste el archivo con doble clic, usa un servidor (ver LEEME).'});
};
// Re-dibujar al navegar entre secciones / filtros
document.addEventListener('click',()=>setTimeout(runAll,50),true);
document.addEventListener('change',()=>setTimeout(runAll,50),true);
