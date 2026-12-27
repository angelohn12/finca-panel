/* Costa Piña · Contabilidad y finanzas: resumen, análisis, forecast, inventario y campo (26/12/2026)
   Todo sale de APP.proyectos, APP.tx, APP.labores, APP.inventario y la llave 'listas' de Config.
   Los libros están en contabilidad.js y libros.js; los precios, en mercado.js; las fichas, en ontologia.js.
   Repo PÚBLICO: acá no van nombres, montos ni contratos. Usa las funciones de index.html. */
var ASI={v:'resumen',per:'anio',soc:'',preg:'',resp:''};
var ASI_GRUPOS=[['Resumen',[['resumen','Resumen']]],
  ['Contabilidad',[['estados','Estados financieros'],['libros','Libros'],['cuentas','Por pagar y cobrar'],['impuestos','Impuestos']]],
  ['Finanzas',[['forecast','Forecast'],['analisis','Análisis'],['mercado','Precios de mercado']]],
  ['Operación',[['inventario','Inventario'],['campo','Campo']]]];
var ASI_PER=[['mes','Este mes'],['mesant','Mes pasado'],['anio','Este año'],['anioant','Año pasado'],['u12','Últimos 12 meses'],['todo','Todo']];
var INV_EN=0;
var MES_LARGO=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','setiembre','octubre','noviembre','diciembre'];

// ── Base ──
function hoyD(){var d=new Date();return new Date(d.getFullYear(),d.getMonth(),d.getDate());}
function masMeses(d,n){return new Date(d.getFullYear(),d.getMonth()+n,1);}
function masDias(d,n){return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);}
function diasA(d){return Math.round((d-hoyD())/86400000);}
function mesTxt(d){return MES_LARGO[d.getMonth()]+' '+d.getFullYear();}
function corto(v){var a=Math.abs(v),s=v<0?'−':'';return s+'₡'+(a>=1e6?(a/1e6).toLocaleString('es-CR',{maximumFractionDigits:a>=1e8?0:1})+' M':a>=1e3?Math.round(a/1e3)+' mil':Math.round(a));}
function suma(l){return l.reduce(function(s,t){return s+txCRC(t);},0);}
function gastosDe(l){return l.filter(function(t){return t.tipo==='Gasto';});}
function ingresosDe(l){return l.filter(function(t){return t.tipo==='Ingreso';});}
function rango(per){
  var h=hoyD(),y=h.getFullYear(),m=h.getMonth();
  return {mes:[new Date(y,m,1),new Date(y,m+1,1)],mesant:[new Date(y,m-1,1),new Date(y,m,1)],anio:[new Date(y,0,1),new Date(y+1,0,1)],
    anioant:[new Date(y-1,0,1),new Date(y,0,1)],u12:[new Date(y,m-11,1),new Date(y,m+1,1)],todo:[null,null]}[per];
}
function movs(o){
  o=o||{};var r=o.rango||[null,null];
  return APP.tx.filter(function(t){
    if(!esOperativo(t))return false;
    var f=fechaLocal(t.fecha);
    return (!r[0]||f>=r[0])&&(!r[1]||f<r[1])&&(!o.soc||(socDe(t)||'-')===o.soc)&&(!o.proj||t.projId===o.proj)&&(!o.prov||t.proveedor===o.prov)&&(!o.cat||t.cat===o.cat);
  });
}
function agrupar(l,campo){
  var n={};l.forEach(function(t){var k=typeof campo==='function'?campo(t):(t[campo]||'');n[k]=(n[k]||0)+txCRC(t);});
  return Object.keys(n).map(function(k){return {n:k,v:n[k]};}).sort(function(a,b){return b.v-a.v;});
}
function porId(id){return APP.proyectos.find(function(p){return p.id===id;});}
function fincaFechas(p){
  if(!p.siembra)return null;
  var s=new Date(+p.siembra.slice(0,4),+p.siembra.slice(5,7)-1,1),c=calcFechaCosechaEstimada(p),f=(listas().forzados||{})[p.id];
  if(!c||isNaN(s))return null;
  var fz=f?fechaLocal(f):masMeses(c,-5),h=hoyD();
  return {siembra:s,forza:fz,forzaReal:!!f,cosecha:c,edad:Math.max(0,(h.getFullYear()-s.getFullYear())*12+h.getMonth()-s.getMonth()),
    etapa:h<s?'Sin sembrar':h>=c?'Cosecha':h>=fz?(f?'Floración y fruta':'Floración y fruta (estimado)'):'Crecimiento'};
}

// ── Forecast por proyecto ──
function margenes(){var m=listas().margenes||{};return {rend:m.rend==null?15:m.rend,precio:m.precio==null?15:m.precio};}
// Dólar del día (lo actualiza la automatización). Si no hay dato, el del panel.
function tcDia(){var v=parseFloat(configExtraValor('tipo_cambio_usd_crc'));return tcValido(v)?v:TC_MERCADO;}
function forecastLote(p){
  var g=suma(gastosDe(movs({proj:p.id}))),v=suma(ingresosDe(movs({proj:p.id}))),plan=(p.inv||0)*TC_MERCADO,costo=Math.max(plan,g),ing=calcIngreso(p)*TC_MERCADO,m=margenes(),f=fincaFechas(p);
  var malo=ing*(1-m.rend/100)*(1-m.precio/100),bueno=ing*(1+m.rend/100)*(1+m.precio/100);
  // Lo que se vende en dólares, al dólar de hoy. Los costos no cambian: se pagan en colones.
  var hoy=canales(p).l.reduce(function(s,c){return s+(c.usd?c.v*tcDia()/TC_MERCADO:c.v);},0);
  var ps=p.presupuesto||{},tot=Object.keys(ps).reduce(function(s,k){return s+(parseFloat(ps[k])||0);},0);
  return {p:p,f:f,gastado:g,vendido:v,plan:plan,costo:costo,falta:Math.max(0,plan-g),ingreso:ing,malo:malo,bueno:bueno,hoy:hoy,
    aguanta:ing>0?Math.round((1-costo/ing)*100):null,cosechaCosto:tot?plan*(parseFloat(ps['Cosecha'])||0)/tot:0,tieneGastos:g>0};
}
// Lo que recibiría un socio: su parte de la utilidad, ya sin la renta de la sociedad ni la retención al distribuir.
function parteNeta(p,pct,c){var x=forecastLote(p);c=c||'ingreso';return x.f?Math.max(0,x[c]-x.costo-rentaDe(p,c))*pct/100*(1-FIS.RETENCION):0;}
function lotesDe(soc){return APP.proyectos.filter(function(p){return p.siembra&&(!soc||p.sociedad===soc);});}
// Mismo cálculo que calcIngreso(), separado por canal de venta.
function canales(p){
  var vivo=p.ha*(1-(p.mort||5)/100),ton=vivo*(p.rend||100),fr=vivo*(p.plantas||65000),prom=(APP_CALIBRES||CALIBRES_NACIONAL_DEFAULT).reduce(function(s,c){return s+c.pct/100*c.precioCRC;},0);
  return {ton:ton,frutas:fr,l:(p.precios||PRECIOS_BASE).filter(function(x){return x.pct>0;}).map(function(x){var n=x.key==='nac';
    return {n:{exp:'Exportación',nac:'Mercado nacional',jug:'Jugo',ind:'Industrial'}[x.key]||x.label||x.key,ton:ton*x.pct/100,usd:!n,v:n?fr*x.pct/100*prom:ton*x.pct/100*1000*x.precio*TC_MERCADO};})};
}
// Flujo de efectivo proyectado: parte del efectivo en libros; suma lo que falta gastar del presupuesto,
// las facturas a crédito, los impuestos con monto estimado y las ventas de cada cosecha.
function flujo(soc){
  var con=lotesDe(soc).map(forecastLote).filter(function(x){return x.f&&x.tieneGastos;}),h=masMeses(hoyD(),0),hi=isoLocal();
  if(!con.length)return null;
  var idx=function(d){return (d.getFullYear()-h.getFullYear())*12+d.getMonth()-h.getMonth();},ob=[],cu=[],caja=0;
  uniq(con.map(function(x){return x.p.sociedad;}).filter(Boolean)).forEach(function(s){
    var L=libroDe(s,hi);caja+=CTB.situacion(L,hi).efectivo/100;
    CTB.abiertos(L,'P').forEach(function(d){cu.push([fechaLocal(d.vence),'sale',d.debe/100]);});
    CTB.abiertos(L,'C').forEach(function(d){cu.push([fechaLocal(d.vence),'entra',d.debe/100]);});
    ob=ob.concat(obligacionesDe(s,730).filter(function(o){return !o.ok&&o.monto>0;}));
  });
  var n=Math.min(24,Math.max.apply(null,con.map(function(x){return idx(x.f.cosecha);}).concat(ob.map(function(o){return idx(fechaLocal(o.f));}),0))+1),ms=[];
  for(var i=0;i<n;i++)ms.push({d:masMeses(h,i),sale:0,entra:0,imp:0});
  var pon=function(d,c,v){var m=ms[Math.min(n-1,Math.max(0,idx(d)))];m[c]+=v;return m;};
  con.forEach(function(x){
    var k=Math.min(n-1,Math.max(0,idx(x.f.cosecha))),cc=Math.min(x.falta,x.cosechaCosto),resto=x.falta-cc;
    if(k===0)ms[0].sale+=resto;else for(var i=0;i<k;i++)ms[i].sale+=resto/k;
    ms[k].sale+=cc;ms[k].entra+=Math.max(0,x.ingreso-x.vendido);
  });
  cu.forEach(function(c){pon(c[0],c[1],c[2]);});
  ob.forEach(function(o){pon(fechaLocal(o.f),'sale',o.monto).imp+=o.monto;});
  var ac=caja,min=0;ms.forEach(function(m){ac+=m.entra-m.sale;m.ac=ac;});
  for(var j=0;j<n&&!ms[j].entra;j++)min+=ms[j].sale;
  return {ms:ms,antes:min,caja:caja,imp:ob.reduce(function(s,o){return s+o.monto;},0),lotes:con.map(function(x){return x.p.nombre;})};
}

// ── Calidad de los datos ──
function duplicados(){
  var v={},r=[];
  movs().forEach(function(t){
    var prov=sinTildes(t.proveedor),ks=[prov+'|'+isoLocal(t.fecha)+'|'+Math.round(txCRC(t))+'|'+t.tipo];
    if(t.factura)ks.push('f|'+prov+'|'+sinTildes(t.factura));
    var o=ks.map(function(k){return v[k];}).filter(Boolean)[0];
    if(o)r.push([o,t]);
    ks.forEach(function(k){v[k]=v[k]||t;});
  });
  return r;
}
function raros(){
  var c={};gastosDe(movs()).forEach(function(t){(c[t.cat]||(c[t.cat]=[])).push(t);});
  var d=masDias(hoyD(),-60),r=[];
  Object.keys(c).forEach(function(k){
    if(c[k].length<5)return;
    var v=c[k].map(txCRC).sort(function(a,b){return a-b;}),med=v[Math.floor(v.length/2)];
    c[k].forEach(function(t){if(fechaLocal(t.fecha)>=d&&txCRC(t)>3*med)r.push({t:t,med:med});});
  });
  return r;
}
function proximaFecha(r){
  var d=fechaLocal(r.fecha);if(!r.anual)return d;
  while(d<hoyD())d=new Date(d.getFullYear()+1,d.getMonth(),d.getDate());
  return d;
}

// ── Avisos ──  n: 0 urgente · 1 revisar · 2 para saber
function avisos(){
  var a=[],ms=movs(),add=function(n,t,d,b){a.push({n:n,t:t,d:d||'',b:b});};
  var td=tcDia();
  if(Math.abs(TC_MERCADO/td-1)>.05&&lotesDe('').length){
    var ut=function(i,t){return rentaForecast('').reduce(function(s,x){return s+x[i]-x.costo-x.gen-x[t];},0);};
    add(td<TC_MERCADO?1:2,'El panel usa ₡'+TC_MERCADO+' por dólar y el del día es ₡'+Math.round(td),'Con el del día, la utilidad neta proyectada pasa de '+corto(ut('ing','imp'))+' a '+corto(ut('hoy','impHoy'))+': la fruta se vende en dólares y los costos se pagan en colones.',['Ver',"asiVer('forecast')"]);
  }
  var ult=ms.reduce(function(m,t){var f=fechaLocal(t.fecha);return !m||f>m?f:m;},null);
  if(!ult)add(0,'Todavía no hay movimientos anotados','Con los primeros gastos se calculan los estados y el forecast.',['Registrar',"pg('movimientos');abrirMov()"]);
  else if(diasA(ult)<-20)add(0,'Hace '+(-diasA(ult))+' días que no se anotan gastos ni ventas','Lo último es del '+fmtFechaCorta(isoLocal(ult))+'. Mientras tanto, los totales y el forecast quedan por debajo de lo real.',['Registrar',"pg('movimientos');abrirMov()"]);
  var pend=txPendientes().length;if(pend)add(0,pend+(pend===1?' movimiento sin subir':' movimientos sin subir'),'Están guardados en este equipo. Suben solos con conexión.',['Subir ahora','sincronizarTodo()']);
  // El total que manda esa automatización no sirve (suma repetidas y dólares como colones): solo se usa la cantidad.
  var fc=parseInt(configExtraValor('jorisu_facturas_cantidad')),conF=gastosDe(ms).filter(function(t){return t.factura&&esJorisu({sociedad:socDe(t)});}).length;
  if(fc>conF)add(1,'Hay facturas del correo sin anotar','Al correo de JORISU llegaron '+fc+' y en Movimientos hay '+conF+' con número de factura. Se le pueden pasar a Claude en el chat para que las registre.');
  socLista().forEach(function(s){a=a.concat(avisosConta(s));});
  var sin=APP.proyectos.filter(function(p){return p.siembra&&!gastosDe(movs({proj:p.id})).length;});
  if(sin.length)add(1,sin.map(function(p){return p.nombre;}).join(' y ')+(sin.length===1?' no tiene':' no tienen')+' ningún gasto anotado','Sin eso no puedo calcular cuánto llevan gastado ni cuánto falta.');
  APP.proyectos.forEach(function(p){
    var f=fincaFechas(p);if(!f)return;
    var d=diasA(f.cosecha);
    if(d<=0&&!ingresosDe(movs({proj:p.id})).length)add(0,p.nombre+' ya debería estar en cosecha','Por calendario tocaba en '+mesTxt(f.cosecha)+' y no hay ventas anotadas. Si va para después, poné la fecha real.',['Cambiar fecha',"asiVer('campo')"]);
    else if(d>0&&d<=60)add(1,p.nombre+' se cosecha en '+mesTxt(f.cosecha),'Faltan '+d+' días. Conviene ir cerrando comprador y precio.');
    if(d>0){
      var fz=diasA(f.forza);
      if(!f.forzaReal&&fz>=-31&&fz<=45)add(1,p.nombre+': toca decidir el forzamiento','Estimado para '+mesTxt(f.forza)+'. Manda el estado de la planta, no el calendario: revisá el peso (2,0 a 2,23 kg).',['Ya se forzó',"asiVer('campo')"]);
      var e=[calcAlertaPrecioBajo(p),f.forzaReal?null:calcAlertaFloracionNatural(p)].filter(Boolean);
      e.forEach(function(x){a.push({n:1,t:p.nombre+': clima y precio',html:x.replace(/^\S+\s/,'')});});
    }
    // El presupuesto por categoría suele estar puesto por hectárea y no suma la
    // inversión total: se usa como reparto (%) de la inversión.
    var ps=p.presupuesto||{},tot=Object.keys(ps).reduce(function(s,k){return s+(parseFloat(ps[k])||0);},0);
    var ex=!tot||!p.inv?[]:agrupar(gastosDe(movs({proj:p.id})),'cat').map(function(x){x.pr=(parseFloat(ps[x.n])||0)/tot*p.inv*TC_MERCADO;return x;}).filter(function(x){return x.pr>0&&x.v>x.pr*1.1;});
    if(ex.length)add(1,p.nombre+' se pasó de lo presupuestado en '+ex.map(function(x){return x.n;}).join(' y '),ex.map(function(x){return x.n+': '+colones(x.v)+' de '+colones(x.pr)+' ('+Math.round(x.v/x.pr*100)+' %)';}).join(' · ')+'.');
  });
  (listas().recordatorios||[]).forEach(function(r){var d=diasA(proximaFecha(r));if(d<=60)add(d<=15?0:1,r.texto+(r.monto?' · '+colones(r.monto):''),d<0?'Venció hace '+(-d)+' días.':d===0?'Es hoy.':'Faltan '+d+' días ('+fmtFechaCorta(isoLocal(proximaFecha(r)))+').');});
  (APP.fincas||[]).forEach(function(f){if(!f.fin)return;var d=diasA(fechaLocal(f.fin));if(d<=180)add(d<30?0:1,'Contrato de '+f.nombre+(d<0?' vencido':' por vencer'),'Fecha: '+fmtFechaCorta(f.fin)+'.');});
  forecastInsumos('').filter(function(x){return x.bajo;}).forEach(function(x){add(1,'Reponer '+x.n,'Existencia: '+cantTxt(x.cant)+' '+x.u+(x.dias==null?'':', alcanza para '+x.dias+' días')+'.',['Inventario',"asiVer('inventario')"]);});
  var du=duplicados();if(du.length)add(1,du.length+(du.length===1?' posible movimiento repetido':' posibles movimientos repetidos'),du.slice(0,3).map(function(x){return x[1].desc+' ('+colones(txCRC(x[1]))+', '+fmtFechaCorta(x[1].fecha)+')';}).join(' · '),['Revisar',"editarTx("+du[0][1].id+")"]);
  raros().slice(0,3).forEach(function(x){add(1,'Gasto más alto de lo normal: '+x.t.desc,colones(txCRC(x.t))+' en '+x.t.cat+'; lo usual ahí es '+colones(x.med)+'.');});
  var ss=ms.filter(function(t){return !socDe(t);}).length;if(ss)add(1,ss+(ss===1?' movimiento':' movimientos')+' sin sociedad','Falta decir bajo cuál se facturó.',['Ver',"pg('movimientos');filtrarSoc('-')"]);
  return a.sort(function(x,y){return x.n-y.n;});
}

// ── Agenda agrícola + recordatorios ──
function agenda(dias,fiscal){
  var r=[],h=hoyD(),fin=masDias(h,dias),add=function(d,hasta,t,q){if((hasta||d)>=h&&d<=fin)r.push({d:d,hasta:hasta,t:t,q:q});};
  APP.proyectos.forEach(function(p){
    var f=fincaFechas(p);if(!f)return;
    if(!f.forzaReal){add(masMeses(f.forza,-1),masDias(f.forza,-1),'Pesar plantas para decidir forzamiento',p.nombre);add(f.forza,masDias(masMeses(f.forza,1),-1),'Forzamiento (estimado)',p.nombre);}
    add(masDias(f.forza,42),masDias(f.forza,84),'Vigilar cochinilla: ojos de la fruta abiertos',p.nombre);
    add(masDias(f.forza,49),masDias(f.forza,84),'Vigilar tecla: perfora el fruto y echa goma',p.nombre);
    add(masDias(f.forza,77),masDias(f.forza,119),'Vigilar gusano soldado: raspa la cáscara',p.nombre);
    add(f.cosecha,masDias(masMeses(f.cosecha,1),-1),'Cosecha',p.nombre);
  });
  (listas().recordatorios||[]).forEach(function(x){var d=proximaFecha(x);if(d<=fin)r.push({d:d,t:x.texto+(x.monto?' · '+colones(x.monto):''),q:'Recordatorio'});});
  if(fiscal)socLista().forEach(function(s){if(libroDe(s,isoLocal()).A.length)obligacionesDe(s,dias).forEach(function(o){if(!o.ok)r.push({d:fechaLocal(o.f),t:o.n+(o.monto?' · '+colones(o.monto)+' estimado':''),q:socNombre(s),k:o.k});});});
  return r.sort(function(a,b){return a.d-b.d;});
}

// ── Preguntas en palabras normales ──
var PROV_GENERICAS=/^(almacen|almacenes|servicio|servicios|agricola|agricolas|agropecuario|estacion|sociedad|anonima|inversiones|responsabilidad|limitada|compania|empresa|cliente|proveedor|ferreteria|norte)$/;
var CAT_PISTAS=[[/alquiler/,'Alquiler terreno'],[/semilla|siembra/,'Compra semilla + Siembra Integral'],[/insumo|fertiliz|abono|agroquimic|paquete/,'Aplicaciones Paquete Técnico'],[/preparacion|alcantarilla|caminos/,'Preparación terreno'],[/mantenimiento|boom/,'Mantenimiento Finca + Boom']];
function entender(q){
  var n=' '+sinTildes(q).replace(/[¿?¡!.,;:]/g,' ')+' ',o={txt:[],usadas:[]},h=hoyD(),y=/\b(20\d\d)\b/.exec(n),m=-1,ac=listas().aliasCat||{};
  MES_LARGO.forEach(function(x,i){if(new RegExp('\\b'+(i===8?'se[pt]?t?iembre':x)+'\\b').test(n))m=i;});
  if(m>-1){var a=y?+y[1]:(m>h.getMonth()?h.getFullYear()-1:h.getFullYear());o.rango=[new Date(a,m,1),new Date(a,m+1,1)];o.txt.push(MES_LARGO[m]+' '+a);}
  else if(y){o.rango=[new Date(+y[1],0,1),new Date(+y[1]+1,0,1)];o.txt.push(y[1]);}
  else{
    var u=/ultim[oa]s (\d+) (mes|dia)/.exec(n);
    if(u){o.rango=u[2]==='mes'?[masMeses(h,1-u[1]),masMeses(h,1)]:[masDias(h,-u[1]),masDias(h,1)];o.txt.push('últimos '+u[1]+(u[2]==='mes'?' meses':' días'));}
    else [[/mes pasado|mes anterior/,'mesant'],[/este mes/,'mes'],[/ano pasado|ano anterior/,'anioant'],[/este ano/,'anio']].some(function(x){if(x[0].test(n)){o.rango=rango(x[1]);o.txt.push(ASI_PER.find(function(z){return z[0]===x[1];})[1].toLowerCase());return true;}});
  }
  var p=APP.proyectos.slice().sort(function(a,b){return b.nombre.length-a.nombre.length;}).find(function(p){return n.indexOf(' '+sinTildes(p.nombre)+' ')!==-1;});
  if(p){o.proj=p.id;o.txt.push(p.nombre);}
  if(/jorisu/.test(n)){o.soc=SOCIEDADES[0].v;}else if(/kendall/.test(n)){o.soc=SOCIEDADES[1].v;}
  if(o.soc)o.txt.push(socNombre(o.soc));
  var pv=proveedores().find(function(x){return n.indexOf(' '+sinTildes(x.n)+' ')!==-1;})||proveedores().find(function(x){return sinTildes(x.n).split(/\s+/).some(function(w){return w.length>3&&!PROV_GENERICAS.test(w)&&n.indexOf(' '+w+' ')!==-1;});});
  if(pv){o.prov=pv.n;o.txt.push(pv.n);}
  var ct=categorias().find(function(c){return c.n!=='Otro'&&c.n!=='Cosecha'&&n.indexOf(sinTildes(c.n))!==-1;}),pi=CAT_PISTAS.find(function(x){return x[0].test(n);});
  if(!o.prov&&(ct||pi)){o.cat=ct?ct.n:(ac[pi[1]]||pi[1]);o.txt.push(o.cat);}
  else if(!o.prov&&/(gast|cost|pag)\w* .*cosecha/.test(n)&&!/cuando|falta/.test(n)){o.cat='Cosecha';o.txt.push('Cosecha');}
  // Un nombre que no conozco no se responde con el total de todo.
  var conoc=sinTildes(o.txt.join(' ')+' jorisu kendall jonathan corona '+MES_LARGO.join(' ')+' '+(p?p.nombre:''));
  var raro=/\b(?:pagu[eé]|pagamos|pagado|pagaron|compr[eé]|compramos|comprado|vend[ií]|vendimos|vendido)\s+(?:a|en)\s+(?:la\s+|el\s+|los\s+|las\s+)?([\wáéíóúñ]+)/i.exec(q);
  var may=q.trim().split(/\s+/).slice(1).map(function(w){return w.replace(/[^\wáéíóúñÁÉÍÓÚÑ]/g,'');}).find(function(w){return /^[A-ZÁÉÍÓÚÑ]/.test(w)&&conoc.indexOf(sinTildes(w))===-1;});
  var x=may||(raro&&!/^(este|esta|total|todo|mes|ano|ultimos?|proveedor(es)?|\d+)$/.test(sinTildes(raro[1]))&&conoc.indexOf(sinTildes(raro[1]))===-1?raro[1]:'');
  if(x&&!o.prov)o.desconocido=x;
  o.n=n;return o;
}
function responder(q){
  var o=entender(q),n=o.n,R=function(t,l,nota){return {t:t,l:l||[],nota:nota||''};},alcance=o.txt.length?o.txt.join(' · '):'todo lo anotado';
  var ps=o.proj?[porId(o.proj)]:APP.proyectos.filter(function(p){return p.siembra;});
  var rc=responderConta(n,o);if(rc)return rc;
  if(o.desconocido){var rd=R('No encontré «'+o.desconocido+'» en los proyectos ni en los proveedores.',[],'Puede estar con otro nombre o sin anotar. La lista está en Movimientos → Categorías y proveedores.');rd.busca=o.desconocido;return rd;}
  if(/cuando .*(cosech|coge|sale)|fecha .*cosech|cosecha .*cuando/.test(n))return R('Fechas de cosecha',ps.map(function(p){var f=fincaFechas(p);return [p.nombre,f?mesTxt(f.cosecha):'sin fecha de siembra'];}),'Se cambian en Operación → Campo.');
  if(/forz/.test(n))return R('Forzamiento',ps.map(function(p){var f=fincaFechas(p);return [p.nombre,f?mesTxt(f.forza)+(f.forzaReal?' (hecho)':' (estimado)'):'sin fecha de siembra'];}),'Manda el estado de la planta, no el calendario.');
  if(/pendiente|que (debo|tengo que|hay que|sigue|hago)|avisos?\b|alerta/.test(n)){var av=avisos();return R(av.length?'Tenés '+av.length+' cosas por ver':'No hay nada pendiente',av.slice(0,6).map(function(x){return [x.t,''];}));}
  if(/equilibrio|sin perder|perder/.test(n))return R('Margen de seguridad (cuánto puede bajar el ingreso sin pérdida)',ps.map(function(p){var x=forecastLote(p);return [p.nombre,x.aguanta==null?'—':x.aguanta>0?x.aguanta+' %':'ya no cubre el costo'];}),'Con los precios y el rendimiento que tenés en Portafolio.');
  if(/falta|ocupo|necesit/.test(n))return R('Presupuesto por ejecutar',ps.map(function(p){var x=forecastLote(p);return [p.nombre,x.tieneGastos?colones(x.falta):'sin gastos anotados'];}),'Presupuesto del proyecto menos lo ya anotado.');
  if(/existencia|inventario|bodega|reorden/.test(n)){var iv=forecastInsumos(o.soc);return iv.length?R('Existencias de insumos',iv.map(function(x){return [x.n+' · '+socNombre(x.soc),cantTxt(x.cant)+' '+x.u+(x.dias==null?'':' · alcanza '+x.dias+' días')];}),'Se registran en Operación → Inventario.'):R('Todavía no hay insumos en inventario.',[],'Se registran en Operación → Inventario.');}
  if(/flujo|efectivo|capital de trabajo/.test(n)){var fj=flujo(o.soc);return fj?R('Capital de trabajo requerido antes de cosechar: '+colones(fj.antes),fj.ms.filter(function(m){return m.sale||m.entra;}).slice(0,12).map(function(m){return [mesTxt(m.d),colones(m.entra-m.sale)];}),'Flujo de efectivo neto proyectado por mes, con impuestos. Incluye '+fj.lotes.join(' y ')+'.'):R('No hay gastos registrados para proyectar el flujo de efectivo.');}
  if(/(forecast|proyec|esper|estimad)/.test(n)&&/ingreso|venta/.test(n))return R('Forecast de ingresos',ps.map(function(p){var x=forecastLote(p);return [p.nombre+(x.f?' · '+mesTxt(x.f.cosecha):''),colones(x.ingreso)];}),'Según precios y rendimiento de Portafolio.');
  if(/gananc|ganar|gano|utilidad|proyec|predic|forecast/.test(n))return R('Forecast de utilidad',ps.map(function(p){var x=forecastLote(p),u=function(c){return x[c]-x.costo-rentaDe(p,c);};return [p.nombre,colones(u('ingreso'))+' (de '+corto(u('malo'))+' a '+corto(u('bueno'))+')'];}),'Utilidad después de renta, según precios y rendimiento de Portafolio, con sus escenarios conservador y optimista.');
  if(/hectarea|por ha\b/.test(n))return R('Gasto anotado por hectárea',ps.map(function(p){var g=suma(gastosDe(movs({proj:p.id,rango:o.rango})));return [p.nombre,g?colones(g/p.ha)+' /ha':'sin gastos anotados'];}));
  var l=movs(o),ing=/ingres|entro|entrado|vend|venta|cobr/.test(n);
  if(/ultim[oa]s? (movimiento|gasto|factura|compra|ingreso|venta|pago)/.test(n)){
    l=(ing?ingresosDe(l):/movimiento/.test(n)?l:gastosDe(l)).slice().sort(function(a,b){return fechaLocal(b.fecha)-fechaLocal(a.fecha);}).slice(0,5);
    return R('Lo último anotado',l.map(function(t){return [fmtFechaCorta(t.fecha)+' · '+t.desc+(t.proveedor?' · '+t.proveedor:''),(t.tipo==='Gasto'?'−':'+')+colones(txCRC(t))];}),alcance);
  }
  if(/resultado|balance|neto/.test(n)){var e=suma(ingresosDe(l)),s=suma(gastosDe(l));
    // La utilidad según libros no es esa resta: lo invertido en el cultivo es un activo hasta que se vende.
    var hi=isoLocal(),de=o.rango&&o.rango[0]?isoLocal(o.rango[0]):'2000-01-01',ha=o.rango&&o.rango[1]?isoLocal(masDias(o.rango[1],-1)):hi;if(ha>hi)ha=hi;
    var li=o.prov||o.proj||o.cat?[]:(o.soc?[o.soc]:socLista()).filter(function(x){return libroDe(x,ha).A.length;}).map(function(x){return ['Utilidad neta en libros · '+socNombre(x),cl(CTB.resultados(libroDe(x,ha),de,ha).neta)];});
    return R('Ingresos menos gastos: '+colones(e-s),[['Ingresos',colones(e)],['Gastos',colones(s)]].concat(li),alcance+(li.length?' En los libros, lo invertido en el cultivo pasa a costo cuando se vende la fruta.':''));}
  var tipo=ing?ingresosDe(l):gastosDe(l),verbo=ing?'Ingresos: ':'Gastos: ';
  if(!o.prov&&/proveedor|quien/.test(n))return R(ing?'Ingresos por cliente':'Gastos por proveedor',agrupar(tipo,'proveedor').slice(0,6).map(function(x){return [x.n||'Sin nombre',colones(x.v)];}),alcance);
  if(/en que|categoria|desglos/.test(n))return R('Gastos por categoría',agrupar(tipo,'cat').slice(0,8).map(function(x){return [x.n||'Sin categoría',colones(x.v)];}),alcance);
  if(ing||o.txt.length||/gast|salio|salido|pag|compr|cuanto|cost/.test(n)){
    if(!tipo.length)return R('No hay '+(ing?'ingresos':'gastos')+' anotados con eso.',[],alcance);
    return R(verbo+colones(suma(tipo))+' en '+tipo.length+(tipo.length===1?' movimiento':' movimientos'),agrupar(tipo,o.cat||o.prov?'desc':'cat').slice(0,5).map(function(x){return [x.n||'Sin detalle',colones(x.v)];}),alcance);
  }
  var nd=R('Esa no la entendí.',[],'Probá con: gastos, ingresos, proveedores, forecast de utilidad, flujo de efectivo, impuestos, por pagar, precio de la piña, inventario, cosecha o pendientes. Podés agregar un proyecto, un mes o un proveedor.');nd.busca=q;return nd;
}
function asiPreguntar(q){
  var el=document.getElementById('asi-q');if(q)el.value=q;q=el.value.trim();if(!q)return;
  LIB_MEMO={};document.getElementById('asi-sug').innerHTML='';
  // El nombre exacto de algo abre su ficha; lo demás se responde como consulta.
  var b=ontBuscar(q,1)[0];if(b&&b.k!=='mov'&&sinTildes(b.n)===sinTildes(q)){verFicha(b.k,b.id);return;}
  var r=responder(q),pa=r.busca?ontBuscar(r.busca,5):[];ASI.preg=q;
  ASI.resp='<div class="asi-resp" role="status"><b>'+esc(r.t)+'</b>'+r.l.map(function(x){return '<div class="soc-lin"><span>'+esc(x[0])+'</span><b>'+esc(x[1])+'</b></div>';}).join('')+
    pa.map(function(x){return '<div class="soc-lin"><span>'+ONT_T[x.k]+'</span><b>'+lk(x.k,x.id,x.n)+'</b></div>';}).join('')+(r.nota?'<small>'+esc(r.nota)+'</small>':'')+'</div>';
  document.getElementById('asi-resp').innerHTML=ASI.resp;apilar();
}

// ── Gráficos ──
function barrasH(l,max,color){
  var m=max||Math.max.apply(null,l.map(function(x){return x.v;}).concat([1]));
  return l.length?l.map(function(x){return '<div class="asi-bh"><span>'+esc(x.n||'Sin nombre')+'</span><i><u style="width:'+Math.max(1,x.v/m*100)+'%;background:'+(color||'var(--leaf2)')+'"></u></i><b>'+colones(x.v)+'</b></div>';}).join(''):'<p class="asi-vacio">No hay datos en este período.</p>';
}
function topY(l,k){return l.length<=k?l:l.slice(0,k).concat([{n:'Los demás ('+(l.length-k)+')',v:l.slice(k).reduce(function(s,x){return s+x.v;},0)}]);}
// Columnas por mes: hacia arriba entra, hacia abajo sale (la posición lo dice, no solo el color).
function columnas(ms,desc){
  var W=anchoG(),H=190,b=ms.some(function(m){return m.entra;}),hi=Math.max.apply(null,ms.map(function(m){return m.entra;}).concat([0])),lo=Math.max.apply(null,ms.map(function(m){return m.sale;}).concat([0]));
  if(!hi&&!lo)return '<p class="asi-vacio">No hay datos en este período.</p>';
  if(!b){hi=lo;lo=0;}
  var esc1=(H-50)/(hi+lo),y0=18+hi*esc1,paso=W/ms.length,an=Math.min(24,paso*.6),h='',cada=Math.ceil(ms.length*50/W);
  var iM=ms.reduce(function(a,m,i){return m.sale>ms[a].sale?i:a;},0),iE=ms.reduce(function(a,m,i){return m.entra>ms[a].entra?i:a;},0);
  var barra=function(x,v,arriba,col){var al=Math.max(v>0?2:0,v*esc1),r=Math.min(4,al/2);if(!al)return '';var y=arriba?y0-al:y0+al,s=arriba?1:-1;
    return '<path d="M'+x+' '+y0+'V'+(y+s*r)+'Q'+x+' '+y+' '+(x+r)+' '+y+'H'+(x+an-r)+'Q'+(x+an)+' '+y+' '+(x+an)+' '+(y+s*r)+'V'+y0+'Z" fill="'+col+'"/>';};
  ms.forEach(function(m,i){
    var x=i*paso+(paso-an)/2,cx=i*paso+paso/2,tip=mesTxt(m.d)+(b?' · ingresos '+colones(m.entra):'')+' · egresos '+colones(m.sale)+(m.imp?' (impuestos '+colones(m.imp)+')':'')+(m.ac!=null?' · saldo '+colones(m.ac):'');
    if(m.entra)h+=barra(x,m.entra,true,'var(--entra)');
    if(m.sale)h+=barra(x,m.sale,!b,'var(--debe)');
    if(m.entra&&i===iE)h+='<text x="'+Math.min(W-20,Math.max(20,cx))+'" y="'+(y0-m.entra*esc1-5)+'" class="v">'+corto(m.entra)+'</text>';
    if(m.sale&&i===iM)h+='<text x="'+Math.min(W-20,Math.max(20,cx))+'" y="'+(b?y0+m.sale*esc1+13:y0-m.sale*esc1-5)+'" class="v">'+corto(m.sale)+'</text>';
    if(i%cada===0)h+='<text x="'+Math.max(17,cx)+'" y="'+(H-3)+'">'+MESES_CORTOS[m.d.getMonth()]+(m.d.getMonth()===0||i===0?" '"+String(m.d.getFullYear()).slice(2):'')+'</text>';
    h+='<rect x="'+i*paso+'" y="0" width="'+paso+'" height="'+(H-14)+'" fill="transparent" data-tip="'+esc(tip)+'"/>';
  });
  return '<svg class="asi-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(desc)+'"><line x1="0" x2="'+W+'" y1="'+y0+'" y2="'+y0+'" stroke="var(--border)"/>'+h+'</svg>'+
    '<details class="asi-tabla"><summary>Ver en tabla</summary><table><tr><th>Mes</th>'+(b?'<th>Ingresos</th>':'')+'<th>Egresos</th>'+(ms[0].ac!=null?'<th>Saldo</th>':'')+'</tr>'+ms.map(function(m){return '<tr><td>'+mesTxt(m.d)+'</td>'+(b?'<td>'+colones(m.entra)+'</td>':'')+'<td>'+colones(m.sale)+'</td>'+(m.ac!=null?'<td>'+colones(m.ac)+'</td>':'')+'</tr>';}).join('')+'</table></details>';
}
document.addEventListener('pointermove',function(e){
  var t=e.target&&e.target.getAttribute&&e.target.getAttribute('data-tip'),el=document.getElementById('asi-tip');
  if(!t){if(el)el.style.display='none';return;}
  if(!el){el=document.createElement('div');el.id='asi-tip';document.body.appendChild(el);}
  el.textContent=t;el.style.display='block';el.style.left=Math.max(8,Math.min(e.clientX+12,innerWidth-el.offsetWidth-8))+'px';el.style.top=Math.max(8,e.clientY-el.offsetHeight-12)+'px';
});

// ── Vistas ──
function tarjeta(t,tag,c){return '<div class="card"><div class="ch"><div class="ct">'+t+'</div>'+(tag?'<div class="ctag">'+tag+'</div>':'')+'</div>'+c+'</div>';}
// En Contabilidad siempre hay UNA sociedad: cada una lleva sus propios libros.
function filtros(sinPer,conta){
  var act=conta?socConta():ASI.soc;
  return '<div class="asi-filtros">'+(sinPer?'':'<select class="fi" aria-label="Período" onchange="ASI.per=this.value;asiPintar()">'+ASI_PER.map(function(x){return '<option value="'+x[0]+'"'+(ASI.per===x[0]?' selected':'')+'>'+x[1]+'</option>';}).join('')+'</select>')+
    '<select class="fi" aria-label="Sociedad" onchange="ASI.soc=this.value;asiPintar()">'+(conta?'':'<option value="">Las dos sociedades</option>')+socLista().map(function(v){return '<option value="'+esc(v)+'"'+(act===v?' selected':'')+'>'+esc(socNombre(v))+'</option>';}).join('')+'</select></div>';
}
function vResumen(){
  var a=avisos(),g=agenda(75,true).slice(0,8),niv=['Urgente','Revisar','Informativo'],h=isoLocal(),ss=ASI.soc?[ASI.soc]:socLista(),con=ss.filter(function(s){return libroDe(s,h).A.length;}),b={efectivo:0,identificar:0,cultivo:0,proveedores:0},m=merHoy(),p12=merProm(merDesde(12,1),1);
  ss.forEach(function(s){var x=CTB.situacion(libroDe(s,h),h);Object.keys(b).forEach(function(k){b[k]+=x[k];});});
  var rf=rentaForecast(ASI.soc),un=rf.reduce(function(s,x){return s+x.util-x.imp;},0),ob=[];con.forEach(function(s){ob=ob.concat(obligacionesDe(s,400).filter(function(o){return !o.ok;}));});ob.sort(function(x,y){return x.f<y.f?-1:1;});
  var ver=function(v,k,x){return (k?"LIB."+k+"='"+x+"';":'')+"asiVer('"+v+"')";},vis=ASI.todo?a:a.slice(0,6);
  return filtros(true)+kpis([['Efectivo en libros',cl(b.efectivo),b.identificar>0?'faltan aportes por anotar':'según registros',ver('estados','est','flujo')],['Invertido en cultivos',cl(b.cultivo),'costo acumulado',ver('estados','est','situacion')],['Por pagar',cl(b.proveedores),'a proveedores',ver('cuentas')],['Utilidad proyectada',colones(un),'después de renta',ver('forecast')],['Próximo vencimiento',ob.length?fmtFechaCorta(ob[0].f):'—',ob.length?ob[0].n:'',ver('impuestos')],['Piña mediana en CENADA',colones(m.v),merFrase(m.v,p12),ver('mercado')]])+
    tarjeta('Alertas',a.length?a.length+(a.length===1?' aviso':' avisos'):'',a.length?vis.map(function(x){
      return '<div class="asi-av n'+x.n+'"><em>'+niv[x.n]+'</em><div><b>'+esc(x.t)+'</b>'+(x.html||x.d?'<p>'+(x.html||esc(x.d))+'</p>':'')+'</div>'+(x.b?'<button class="btn btn-ghost btn-sm" onclick="'+esc(x.b[1])+'">'+esc(x.b[0])+'</button>':'')+'</div>';}).join('')+(a.length>6?'<div class="cb"><button class="btn btn-ghost btn-sm" onclick="ASI.todo=!ASI.todo;asiPintar()">'+(ASI.todo?'Ver menos':'Ver las '+a.length)+'</button></div>':'')
      :'<p class="asi-vacio">Todo al día.</p>')+
    tarjeta('Próximos vencimientos y labores','75 días',g.length?htmlAgenda(g):'<p class="asi-vacio">Nada en los próximos 75 días.</p>')+
    con.map(function(s){
      var c=calidad(s),f=function(t,x){return '<div class="soc-lin"><span>'+t+'</span><b>'+x.n+' de '+x.t+(x.t?' · '+Math.round(x.n/x.t*100)+' %':'')+'</b></div>';};
      return '<div class="g2">'+tarjeta('Salud financiera',esc(socNombre(s)),'<div class="cb">'+salud(s).map(function(x){return '<div class="lib-sal"><b>'+x.a+'</b><span>'+x.v+'</span><em class="s'+x.n+'">'+SAL_T[x.n]+'</em><small>'+x.t+(x.n<3?' '+x.q.replace(/^./,function(q){return q.toUpperCase();})+'.':'')+'</small></div>';}).join('')+'</div>')+
        tarjeta('Respaldo de los registros',esc(socNombre(s)),'<div class="cb">'+f('Gastos con número de factura',c.fact)+f('Gastos con proveedor',c.prov)+f('Gastos con IVA anotado',c.iva)+f('Gastos con proyecto',c.proy)+'<div class="soc-lin"><span>Último gasto o venta</span><b>'+(c.ult?fmtFechaCorta(c.ult):'—')+'</b></div><p class="asi-nota" style="margin:10px 0 0">'+(c.v>c.fact.v?colones(c.v-c.fact.v)+' en gastos no tienen comprobante anotado: así no rebajan el impuesto ni dan crédito de IVA.':'Todos los gastos tienen comprobante.')+'</p></div>')+'</div>';}).join('');
}
function htmlAgenda(g){return g.map(function(x){return '<div class="asi-ag"><time>'+fmtFechaCorta(isoLocal(x.d))+(x.hasta?'<br>a '+fmtFechaCorta(isoLocal(x.hasta)):'')+'</time><div><b>'+(x.k?lk('obligacion',x.k,x.t):esc(x.t))+'</b><small>'+esc(x.q)+'</small></div></div>';}).join('');}
function vAnalisis(){
  var r=rango(ASI.per),l=movs({rango:r,soc:ASI.soc}),g=gastosDe(l),e=ingresosDe(l),tg=suma(g),te=suma(e),h=hoyD(),comp='';
  if(ASI.per==='mes'||ASI.per==='anio'){
    var y=h.getFullYear(),m=h.getMonth(),pr=ASI.per==='mes'?[new Date(y,m-1,1),new Date(y,m-1,Math.min(h.getDate(),new Date(y,m,0).getDate())+1)]:[new Date(y-1,0,1),new Date(y-1,m,h.getDate()+1)];
    var ant=suma(gastosDe(movs({rango:pr,soc:ASI.soc})));
    comp=ant?(tg>=ant?'+':'−')+Math.abs(Math.round((tg-ant)/ant*100))+' % contra '+(ASI.per==='mes'?'el mes pasado':'el año pasado')+' a esta fecha':'sin datos anteriores para comparar';
  }
  var todas=l.map(function(t){return fechaLocal(t.fecha);}).sort(function(a,b){return a-b;}),ini=r[0]||(todas[0]?masMeses(todas[0],0):masMeses(h,0)),fin=r[1]||(todas.length?masMeses(todas[todas.length-1],1):masMeses(h,1)),ms=[];
  if(fin>masMeses(h,1)&&ASI.per==='anio')fin=masMeses(h,1);
  for(var d=ini;d<fin&&ms.length<60;d=masMeses(d,1)){(function(d){var f=masMeses(d,1),x=l.filter(function(t){var k=fechaLocal(t.fecha);return k>=d&&k<f;});ms.push({d:d,entra:suma(ingresosDe(x)),sale:suma(gastosDe(x))});})(d);}
  var con=ms.filter(function(m){return m.sale;}).length;
  var lotes=APP.proyectos.map(function(p){var x=suma(gastosDe(movs({rango:r,soc:ASI.soc,proj:p.id})));return {p:p,g:x};}).filter(function(x){return x.g;});
  var sinP=suma(g.filter(function(t){return !t.projId;}));
  var kpi=function(a,b,c){return '<div class="bal-tile"><div class="bal-label">'+a+'</div><div class="bal-value">'+b+'</div><div class="bal-sub">'+(c||'')+'</div></div>';};
  return filtros()+'<div class="card"><div class="bal-grid">'+kpi('Ingresos',colones(te),e.length+(e.length===1?' ingreso':' ingresos'))+kpi('Gastos',colones(tg),comp||g.length+' gastos')+kpi('Ingresos menos gastos',colones(te-tg),te?'la utilidad está en Estados financieros':'sin ingresos registrados')+kpi('Gasto promedio mensual',colones(con?tg/con:0),con?'promedio de '+con+(con===1?' mes con gastos':' meses con gastos'):'')+'</div></div>'+
    (ms.length>1?tarjeta('Ingresos y gastos por mes',ms.some(function(m){return m.entra;})?'arriba ingresos · abajo gastos':'gastos','<div class="cb">'+columnas(ms,'Movimientos por mes')+'</div>'):'')+
    '<div class="g2">'+tarjeta('Gastos por categoría','','<div class="cb">'+barrasH(topY(agrupar(g,'cat'),6))+'</div>')+tarjeta('Gastos por proveedor','','<div class="cb">'+barrasH(topY(agrupar(g,'proveedor'),6))+'</div>')+'</div>'+
    tarjeta('Costos por proyecto','',lotes.length?'<div class="asi-scroll"><table class="asi-t"><tr><th>Proyecto</th><th>Costo</th><th>Costo por ha</th><th>Ejecución del presupuesto</th></tr>'+lotes.map(function(x){return '<tr><td>'+lk('proyecto',x.p.id,x.p.nombre)+'</td><td>'+colones(x.g)+'</td><td>'+colones(x.g/x.p.ha)+'</td><td>'+(x.p.inv?Math.round(x.g/(x.p.inv*TC_MERCADO)*100)+' %':'—')+'</td></tr>';}).join('')+(sinP?'<tr><td>Sin proyecto</td><td>'+colones(sinP)+'</td><td>—</td><td>—</td></tr>':'')+'</table></div>':'<p class="asi-vacio">No hay costos por proyecto en este período.</p>')+
    htmlPresupuesto()+tarjeta('Descargar movimientos','','<div class="cb"><button class="btn btn-ghost" onclick="asiCSV()"'+(l.length?'':' disabled')+'>Descargar '+l.length+(l.length===1?' movimiento':' movimientos')+' para Excel</button></div>');
}
// Presupuesto por categoría contra lo gastado. Las metas guardadas se usan como reparto de la inversión del
// proyecto (suelen estar por hectárea); al cambiar una, la inversión pasa a ser la suma de las líneas.
function lineasPresupuesto(p){
  var ps=p.presupuesto||PRESUP_DEFAULT,t=Object.keys(ps).reduce(function(s,k){return s+(parseFloat(ps[k])||0);},0),r=agrupar(gastosDe(movs({proj:p.id})),'cat'),n=uniq(Object.keys(ps).concat(r.map(function(x){return x.n;})));
  return n.map(function(c){var g=r.find(function(x){return x.n===c;});return {n:c,plan:t?(parseFloat(ps[c])||0)/t*(p.inv||t)*TC_MERCADO:0,real:g?g.v:0};});
}
function htmlPresupuesto(){
  var ps=lotesDe(ASI.soc),p=ps.find(function(x){return String(x.id)===String(ASI.pres);})||ps[0];if(!p)return '';
  var l=lineasPresupuesto(p),S=function(k){return l.reduce(function(s,x){return s+x[k];},0);},pc=function(x){return x.plan?Math.round(x.real/x.plan*100)+' %':x.real?'sin meta':'—';};
  return tarjeta('Ejecución del presupuesto','todo el ciclo','<div class="cb lib-fila"><select class="fi" aria-label="Proyecto" onchange="ASI.pres=this.value;asiPintar()">'+ps.map(function(x){return '<option value="'+x.id+'"'+(x===p?' selected':'')+'>'+esc(x.nombre)+'</option>';}).join('')+'</select></div>'+
    tabla(['Categoría','Presupuesto en ₡','Ejecutado','Disponible','Ejecución'],l.map(function(x){return [lk('categoria',x.n,x.n),'<input class="fi asi-mini" style="width:112px" type="number" min="0" step="1000" aria-label="Presupuesto de '+esc(x.n)+'" value="'+Math.round(x.plan)+'" data-c="'+esc(x.n)+'" onchange="asiPresupuesto('+p.id+',this.dataset.c,this.value)">',colones(x.real),x.real>x.plan?'<span class="asi-bajo">'+colones(x.plan-x.real)+'</span>':colones(x.plan-x.real),pc(x)];}).concat([total(['Total',colones(S('plan')),colones(S('real')),colones(S('plan')-S('real')),pc({plan:S('plan'),real:S('real')})])]))+
    '<p class="asi-nota" style="padding:12px 16px 14px;margin:0">Cambiar una línea cambia la inversión total del proyecto en Portafolio y el forecast.</p>');
}
function asiPresupuesto(id,cat,v){
  var p=porId(id),l=p&&lineasPresupuesto(p),n=Math.max(0,parseFloat(v)||0);if(!p)return;
  var x=l.find(function(y){return y.n===cat;}),viejo=l.reduce(function(s,y){return s+y.plan;},0),nuevo=viejo-x.plan+n;
  document.activeElement.blur();
  if(!confirm(p.nombre+': el presupuesto total pasa de '+colones(viejo)+' a '+colones(nuevo)+'.\n\n¿Guardar?')){asiPintar();return;}
  x.plan=n;p.presupuesto={};l.forEach(function(y){p.presupuesto[y.n]=Math.round(y.plan/TC_MERCADO*100)/100;});p.inv=Math.round(nuevo/TC_MERCADO*100)/100;
  saveL();syncProyectosASheetDebounced();asiPintar();
}
// izq: columnas de texto que van a la izquierda ('i2 i3').
function tabla(cab,filas,izq){return '<div class="asi-scroll"><table class="asi-t'+(izq?' '+izq:'')+'"><tr>'+cab.map(function(x){return '<th>'+x+'</th>';}).join('')+'</tr>'+filas.map(function(f){return '<tr'+(f.tot?' class="tot"':'')+'>'+f.map(function(x){return '<td>'+x+'</td>';}).join('')+'</tr>';}).join('')+'</table></div>';}
function total(f){f.tot=true;return f;}
// Una tabla que no cabe primero se junta; si aún no cabe, se acomoda por filas: el nombre arriba y cada dato con su título.
// Así ninguna columna queda escondida a la derecha.
function apilar(){
  document.querySelectorAll('.asi-scroll').forEach(function(d){
    var t=d.firstElementChild,n=t&&t.rows.length?t.rows[0].cells.length:0,c;if(!n||t.classList.contains('lib-sen'))return;
    var cabe=function(){return d.scrollWidth<=d.clientWidth+1;};
    t.classList.remove('apil','junta');
    if(cabe())return;
    if(window.innerWidth>600){t.classList.add('junta');if(cabe())return;t.classList.remove('junta');}
    c=[].map.call(t.rows[0].cells,function(x){return x.textContent;});
    [].forEach.call(t.rows,function(r,j){if(j)[].forEach.call(r.cells,function(x,i){if(i)x.setAttribute('data-l',c[i]||'');});});
    t.style.setProperty('--c',n===3?'auto 1fr':d.clientWidth>520?'repeat(4,1fr)':n===5?'1fr 1fr':'1fr 1fr 1fr');t.classList.add('apil');
  });
}
window.addEventListener('resize',apilar);
// [título, valor, detalle, código al tocarlo (opcional)]
function kpis(l){return '<div class="card"><div class="bal-grid'+(l.length>4?' k6':'')+'">'+l.map(function(x){var e=x[3]?'button':'div';return '<'+e+' class="bal-tile"'+(x[3]?' type="button" onclick="'+esc(x[3])+'"':'')+'><div class="bal-label">'+x[0]+'</div><div class="bal-value">'+x[1]+'</div><div class="bal-sub">'+(x[2]||'')+'</div></'+e+'>';}).join('')+'</div></div>';}
function vForecast(){
  var xs=lotesDe(ASI.soc).map(forecastLote).sort(function(a,b){return (a.f?a.f.cosecha:0)-(b.f?b.f.cosecha:0);}),m=margenes(),fl=flujo(ASI.soc),sin=xs.filter(function(x){return !x.tieneGastos;}).map(function(x){return x.p.nombre;});
  if(!xs.length)return filtros(true)+'<div class="card"><p class="asi-vacio">Esta sociedad no tiene proyectos con fecha de siembra.</p></div>';
  var rf=rentaForecast(ASI.soc),R=function(k){return rf.reduce(function(s,x){return s+x[k];},0);},S=function(k){return xs.reduce(function(s,x){return s+x[k];},0);},ing=S('ingreso'),gen=R('gen'),cos=S('costo')+gen,imp=R('imp'),net=ing-cos-imp,mg=function(u,i){return i>0?Math.round(u/i*100)+' %':'—';},cn={},ton=0;
  xs.forEach(function(x){var c=canales(x.p);ton+=c.ton;c.l.forEach(function(y){var z=cn[y.n]||(cn[y.n]={n:y.n,ton:0,v:0});z.ton+=y.ton;z.v+=y.v;});});
  var t1=function(v){return v.toLocaleString('es-CR',{maximumFractionDigits:1})+' t';};
  // Utilidad después de renta si el ingreso cambia por el factor k; el impuesto se vuelve a calcular por sociedad y año.
  var neta=function(k){return rf.reduce(function(s,r){var i=r.ing*k;return s+i-r.costo-r.gen-FIS.renta(Math.max(0,i-r.costo-r.gen+r.sin),i,r.y);},0);};
  var pasos=[-20,-10,0,10,20],sg=function(v){return v?(v>0?'+':'−')+Math.abs(v)+' %':'base';};
  return filtros(true)+kpis([['Ingresos proyectados',colones(ing),xs.length+(xs.length===1?' proyecto':' proyectos')],['Costos proyectados',colones(cos),'ejecutado '+colones(S('gastado')+gen)],['Renta proyectada',colones(imp),'por tramos, según año de cosecha'],['Utilidad neta proyectada',colones(net),'margen neto '+mg(net,ing)]])+
    tarjeta('Forecast por proyecto','ciclo actual',tabla(['Proyecto','Cosecha','Producción','Ingresos','Costos','Renta','Utilidad neta','Margen'],xs.map(function(x){var r=rentaDe(x.p),u=x.ingreso-x.costo-r;return [lk('proyecto',x.p.id,x.p.nombre),x.f?mesTxt(x.f.cosecha):'—',t1(canales(x.p).ton),colones(x.ingreso),colones(x.costo),colones(r),colones(u),mg(u,x.ingreso)];}).concat(gen?[['Gastos generales sin proyecto','','','',colones(gen),'',colones(-gen),'']]:[],[total(['Total','',t1(ton),colones(ing),colones(cos),colones(imp),colones(net),mg(net,ing)])])))+
    tarjeta('Costo unitario y punto de equilibrio','',tabla(['Proyecto','Costo por ha','Costo por fruta','Costo por kilo','Venta por kilo','Producción mínima','Margen de seguridad'],xs.map(function(x){var u=unitario(x);return [lk('proyecto',x.p.id,x.p.nombre),colones(u.ha),colones(u.fruta),colones(u.kg),colones(u.venta),t1(u.ton)+' de '+t1(u.prod),x.aguanta==null?'—':x.aguanta+' %'];}))+'<p class="asi-nota" style="padding:12px 16px 14px;margin:0">El costo por kilo es el precio promedio más bajo que se puede aceptar sin perder. El margen de seguridad es cuánto puede bajar el ingreso antes de tener pérdida.</p>')+
    tarjeta('Análisis de escenarios','rendimiento ± '+m.rend+' % · precio ± '+m.precio+' %',tabla(['Escenario','Ingresos','Costos','Renta','Utilidad neta','Margen'],[['Conservador',S('malo'),R('impMalo')],['Base',ing,imp],['Optimista',S('bueno'),R('impBueno')]].concat(Math.abs(tcDia()/TC_MERCADO-1)>.01?[['Con el dólar de hoy (₡'+Math.round(tcDia())+')',S('hoy'),R('impHoy')]]:[]).map(function(e){var u=e[1]-cos-e[2];return [e[0],colones(e[1]),colones(cos),colones(e[2]),colones(u),mg(u,e[1])];}))+
      '<div class="cb asi-form"><div class="field"><label>Variación de rendimiento %</label><input class="fi" type="number" id="mg-r" min="0" max="80" value="'+m.rend+'"></div><div class="field"><label>Variación de precio %</label><input class="fi" type="number" id="mg-p" min="0" max="80" value="'+m.precio+'"></div><button class="btn btn-ghost" onclick="asiMargen()">Guardar</button></div>')+
    tarjeta('Sensibilidad de la utilidad neta','precio contra rendimiento','<div class="asi-scroll"><table class="asi-t lib-sen"><tr><th>Precio ↓ · Rendimiento →</th>'+pasos.map(function(r){return '<th>'+sg(r)+'</th>';}).join('')+'</tr>'+pasos.map(function(q){return '<tr><td>'+sg(q)+'</td>'+pasos.map(function(r){var v=neta((1+q/100)*(1+r/100));return '<td class="'+(v<0?'neg':'')+(q||r?'':' base')+'">'+corto(v)+'</td>';}).join('')+'</tr>';}).join('')+'</table></div>')+
    tarjeta('Forecast de ingresos por canal de venta','',tabla(['Canal','Producción','Ingresos','Participación'],Object.keys(cn).map(function(k){return cn[k];}).sort(function(a,b){return b.v-a.v;}).map(function(c){return [esc(c.n),t1(c.ton),colones(c.v),mg(c.v,ing)];})))+
    tarjeta('Flujo de efectivo proyectado',fl?esc(fl.lotes.join(' y ')):'',fl?'<div class="cb"><p class="asi-gr2">Capital de trabajo requerido antes de la primera venta: <b>'+colones(fl.antes)+'</b>. '+(fl.caja>0?'En libros hay '+colones(fl.caja)+', faltan '+colones(Math.max(0,fl.antes-fl.caja))+'.':'En libros no hay efectivo disponible.')+'</p>'+columnas(fl.ms,'Flujo de efectivo proyectado por mes')+'<p class="asi-nota" style="margin:8px 0 0">El presupuesto por ejecutar se reparte en partes iguales hasta la cosecha y el costo de cosecha cae en ese mes. Incluye facturas a crédito e impuestos ('+colones(fl.imp)+') en su fecha de pago.'+(sin.length?' No incluye '+esc(sin.join(' ni '))+' porque no '+(sin.length===1?'tiene':'tienen')+' gastos registrados.':'')+'</p></div>':'<p class="asi-vacio">Hace falta al menos un proyecto con gastos registrados.</p>')+
    tarjeta('Presupuesto por ejecutar','',tabla(['Proyecto','Presupuesto','Ejecutado','Por ejecutar'],xs.map(function(x){return [esc(x.p.nombre),colones(x.plan),x.tieneGastos?colones(x.gastado):'sin registros',x.tieneGastos?colones(x.falta):'—'];}))+'<p class="asi-nota" style="padding:12px 16px 14px;margin:0">Bases del forecast: precios, rendimiento e inversión de Portafolio, a ₡'+TC_MERCADO+' por dólar. El dólar de hoy está en ₡'+Math.round(tcDia())+'. <button type="button" class="asi-lk" onclick="abrirTC()">Cambiar</button></p>');
}

// ── INVENTARIO ── Hoja 'Inventario': ID, Fecha, Proyecto, Insumo, Categoría, Cantidad (+ entrada, − salida),
// Unidad, Costo USD, Proveedor, Cosecha, Notas · 15-16 eliminado · 17 sociedad · 18 compra en Movimientos (id).
// Costo promedio ponderado. No suma en Movimientos: allá está el gasto de la compra.
function leerInventario(filas){
  return filas.filter(function(f){return f[0]!==''&&!f[14];}).map(function(f){
    return {id:f[0],fecha:f[1],proyecto:f[2]||'',insumo:String(f[3]),cat:f[4]||'',cant:parseFloat(f[5])||0,u:f[6]||'',monto:Math.abs(parseFloat(f[7])||0),proveedor:f[8]||'',notas:String(f[10]||''),soc:f[16]||'',ref:f[17]||''};});
}
function cantTxt(v){return v.toLocaleString('es-CR',{maximumFractionDigits:2});}
function claveIns(n,u,soc){return sinTildes(n).trim()+'|'+sinTildes(u).trim()+'|'+soc;}
function existencias(soc){
  var k={};
  (APP.inventario||[]).slice().sort(function(a,b){return fechaLocal(a.fecha)-fechaLocal(b.fecha)||a.id-b.id;}).forEach(function(x){
    if(soc&&x.soc!==soc)return;
    var c=claveIns(x.insumo,x.u,x.soc),e=k[c]||(k[c]={k:c,n:x.insumo,u:x.u,soc:x.soc,cat:x.cat,cant:0,valor:0,prom:0,sal:[],ini:fechaLocal(x.fecha)});
    if(x.cant>0){e.valor+=x.monto?txCRC(x):e.prom*x.cant;e.cant+=x.cant;}
    else{e.valor+=e.prom*x.cant;e.cant+=x.cant;if(x.cat!=='Ajuste')e.sal.push(x);}
    if(e.cant<1e-9){e.cant=Math.abs(e.cant)<1e-9?0:e.cant;e.valor=0;}
    if(e.cant>0&&e.valor>0)e.prom=e.valor/e.cant;
  });
  return Object.keys(k).map(function(c){return k[c];}).sort(function(a,b){return a.n.localeCompare(b.n,'es');});
}
function forecastInsumos(soc){
  var h=hoyD(),conf=listas().insumos||{};
  return existencias(soc).map(function(e){
    var c=conf[e.k]||{},d=Math.min(90,Math.max(30,-diasA(e.ini))),us=e.sal.filter(function(x){return -diasA(fechaLocal(x.fecha))<=90;}).reduce(function(s,x){return s-x.cant;},0);
    e.min=c.min||0;e.manual=c.mensual>0;e.mensual=e.manual?c.mensual:us/d*30;
    e.dias=e.mensual>0?Math.max(0,Math.floor(e.cant/e.mensual*30)):null;
    e.agota=e.dias==null?null:masDias(h,e.dias);
    e.comprar=Math.max(0,e.mensual*3+e.min-e.cant);
    e.costo=e.comprar*e.prom;
    e.bajo=e.cant<=e.min&&e.min>0||e.dias!=null&&e.dias<=30;
    return e;
  });
}
function vInventario(){
  var iv=forecastInsumos(ASI.soc),mv=(APP.inventario||[]).filter(function(x){return !ASI.soc||x.soc===ASI.soc;}).slice().sort(function(a,b){return fechaLocal(b.fecha)-fechaLocal(a.fecha)||b.id-a.id;});
  var xs=lotesDe(ASI.soc).map(forecastLote),val=iv.reduce(function(s,x){return s+x.valor;},0),h=isoLocal(),pp=(ASI.soc?[ASI.soc]:socLista()).reduce(function(s,v){return s+CTB.situacion(libroDe(v,h),h).cultivo;},0)/100,com=iv.reduce(function(s,x){return s+x.costo;},0),ton=0;
  var prod=xs.map(function(x){var c=canales(x.p);ton+=c.ton;return [lk('proyecto',x.p.id,x.p.nombre),x.f?x.f.etapa:'—',x.f?mesTxt(x.f.cosecha):'—',x.tieneGastos?colones(x.p.sociedad?(CTB.porProyecto(libroDe(x.p.sociedad,h),'1-07-01',h)[x.p.id]||0)/100:x.gastado):'sin registros',Math.round(c.frutas).toLocaleString('es-CR'),c.ton.toLocaleString('es-CR',{maximumFractionDigits:1})+' t',colones(x.ingreso)];});
  var ops=function(l){return l.map(function(x){return '<option value="'+esc(x)+'">';}).join('');},uni=function(l){return l.filter(function(x,i){return x&&l.indexOf(x)===i;});},todos=existencias('');
  var nom={};iv.forEach(function(x){nom[x.n]=(nom[x.n]||0)+1;});
  return filtros(true)+kpis([['Inventario de insumos',colones(val),iv.length+(iv.length===1?' insumo':' insumos')+' · costo promedio'],['Producción en proceso',colones(pp),'costo acumulado, según libros'],['Compras proyectadas',colones(com),'insumos, próximos 3 meses'],['Producción proyectada',ton.toLocaleString('es-CR',{maximumFractionDigits:1})+' t','ciclo actual']])+
    tarjeta('Existencias y forecast de insumos',iv.filter(function(x){return x.bajo;}).length?iv.filter(function(x){return x.bajo;}).length+' por reponer':'',iv.length?tabla(['Insumo','Existencia','Costo promedio','Valor','Consumo mensual','Se agota','Compra sugerida','Stock mínimo'],iv.map(function(x){
      var inp=function(c,v,ph){return '<input class="fi asi-mini" type="number" min="0" step="any" aria-label="'+(c==='min'?'Stock mínimo':'Consumo mensual')+' de '+esc(x.n)+'" data-k="'+esc(x.k)+'" value="'+(v||'')+'" placeholder="'+ph+'" onchange="asiInsumo(this.dataset.k,\''+c+'\',this.value)">';};
      return [lk('insumo',x.k,x.n)+(ASI.soc?'':'<small>'+esc(socNombre(x.soc))+'</small>'),cantTxt(x.cant)+' '+esc(x.u),colones(x.prom),colones(x.valor),inp('mensual',x.manual?x.mensual:'',x.mensual?cantTxt(x.mensual):'—'),x.agota?'<span class="'+(x.bajo?'asi-bajo':'')+'">'+fmtFechaCorta(isoLocal(x.agota))+'</span>':x.bajo?'<span class="asi-bajo">bajo mínimo</span>':'—',x.comprar>0?cantTxt(x.comprar)+' '+esc(x.u)+'<small>'+colones(x.costo)+'</small>':'—',inp('min',x.min,'0')];}))+
      '<p class="asi-nota" style="padding:12px 16px 14px;margin:0">El consumo mensual sale de las salidas de los últimos 90 días. Si escribís uno, manda el tuyo. La compra sugerida cubre 3 meses más el stock mínimo.</p>':'<p class="asi-vacio">Todavía no hay insumos. Registrá abajo lo que hay hoy en bodega y desde ahí se lleva la cuenta.</p>')+
    tarjeta('Registrar en inventario','','<div class="cb"><div class="asi-form"><div class="field"><label>Movimiento</label><select class="fi" id="iv-t" onchange="asiInvTipo()"><option value="E">Entrada</option><option value="S">Salida a campo</option><option value="A">Ajuste por conteo</option></select></div><div class="field"><label>Fecha</label><input class="fi" type="date" id="iv-f" value="'+isoLocal()+'"></div><div class="field"><label>Sociedad</label><select class="fi" id="iv-soc">'+socLista().map(function(v){return '<option value="'+esc(v)+'"'+(ASI.soc===v?' selected':'')+'>'+esc(socNombre(v))+'</option>';}).join('')+'</select></div>'+
      '<div class="field"><label>Insumo</label><input class="fi" id="iv-n" list="iv-ln" placeholder="Ej: Urea" autocomplete="off" onchange="asiInvUnidad()"><datalist id="iv-ln">'+ops(uni(todos.map(function(x){return x.n;})))+'</datalist></div><div class="field"><label id="iv-cl">Cantidad</label><input class="fi" type="number" min="0" step="any" id="iv-c"></div><div class="field"><label>Unidad</label><input class="fi" id="iv-u" list="iv-lu" placeholder="kg, litro, saco" autocomplete="off"><datalist id="iv-lu">'+ops(uni(['kg','litro','saco','unidad'].concat(todos.map(function(x){return x.u;}))))+'</datalist></div>'+
      '<div class="field iv-e" style="grid-column:1/-1"><label>Compra registrada en Movimientos</label><select class="fi" id="iv-ref" onchange="asiInvCompra()"><option value="">No está registrada o es saldo inicial</option>'+comprasInsumos().map(function(t){return '<option value="'+t.id+'">'+esc([fmtFechaCorta(t.fecha),t.desc,t.proveedor,colones(txCRC(t))].filter(Boolean).join(' · '))+'</option>';}).join('')+'</select></div><div class="field iv-e"><label>Costo total en ₡</label><input class="fi" type="number" min="0" id="iv-m"></div><div class="field iv-e"><label>Proveedor</label><input class="fi" id="iv-p" list="dl-prov" placeholder="Opcional" autocomplete="off"></div><div class="field iv-s" style="display:none"><label>Proyecto</label><select class="fi" id="iv-pr"><option value="">Ninguno en específico</option>'+APP.proyectos.map(function(p){return '<option>'+esc(p.nombre)+'</option>';}).join('')+'</select></div><button class="btn btn-primary" id="iv-b" onclick="asiInventario()">Guardar</button></div><p class="asi-nota" style="margin:10px 0 0">El gasto se registra en Movimientos. Acá se dice qué parte quedó en bodega: en los libros sale del costo del cultivo y vuelve a entrar cuando se usa.</p></div>')+
    tarjeta('Producción en proceso y forecast de cosecha','',prod.length?tabla(['Proyecto','Etapa','Cosecha','Costo acumulado','Frutas','Producción','Valor de venta'],prod):'<p class="asi-vacio">No hay proyectos sembrados en esta sociedad.</p>')+
    tarjeta('Kardex',mv.length?mv.length+(mv.length===1?' movimiento':' movimientos'):'',mv.length?mv.slice(0,40).map(function(x){return '<div class="asi-ag"><time>'+fmtFechaCorta(x.fecha)+'</time><div><b>'+(x.cat==='Ajuste'?'Ajuste':x.cant>0?'Entrada':'Salida')+' · '+esc(x.insumo)+' · '+(x.cant>0?'+':'−')+cantTxt(Math.abs(x.cant))+' '+esc(x.u)+'</b><small>'+esc([socNombre(x.soc),x.proyecto,x.proveedor,x.monto?colones(txCRC(x)):''].filter(Boolean).join(' · '))+'</small></div><button class="btn btn-ghost btn-sm" data-id="'+esc(x.id)+'" onclick="asiQuitarInv(this.dataset.id)">Quitar</button></div>';}).join(''):'<p class="asi-vacio">Sin movimientos de inventario.</p>');
}
// Compras de los últimos 12 meses que pueden haber entrado a bodega, primero las de insumos.
function comprasInsumos(){
  var ins=(listas().aliasCat||{})['Aplicaciones Paquete Técnico']||'Aplicaciones Paquete Técnico';
  return gastosDe(movs({rango:[masMeses(hoyD(),-12),null]})).filter(function(t){return !t.pend;}).sort(function(a,b){return (b.cat===ins)-(a.cat===ins)||fechaLocal(b.fecha)-fechaLocal(a.fecha);}).slice(0,60);
}
function asiInvCompra(){
  var t=APP.tx.find(function(x){return String(x.id)===document.getElementById('iv-ref').value;}),e=function(i){return document.getElementById(i);};if(!t)return;
  e('iv-f').value=isoLocal(t.fecha);if(socDe(t))e('iv-soc').value=socDe(t);if(t.proveedor)e('iv-p').value=t.proveedor;if(!e('iv-m').value)e('iv-m').value=Math.round(txCRC(t));
}
function asiInvTipo(){
  var t=document.getElementById('iv-t').value;
  document.querySelectorAll('.iv-e').forEach(function(e){e.style.display=t==='E'?'':'none';});
  document.querySelectorAll('.iv-s').forEach(function(e){e.style.display=t==='S'?'':'none';});
  document.getElementById('iv-cl').textContent=t==='A'?'Cantidad contada':'Cantidad';
}
function asiInvUnidad(){
  var n=sinTildes(document.getElementById('iv-n').value).trim(),u=document.getElementById('iv-u'),e=existencias('').find(function(x){return sinTildes(x.n).trim()===n;});
  if(e&&!u.value)u.value=e.u;
}
function asiInventario(){
  var v=function(i){return document.getElementById(i).value.trim();},t=v('iv-t'),c=parseFloat(v('iv-c')),crc=t==='E'?parseFloat(v('iv-m'))||0:0,soc=v('iv-soc'),b=document.getElementById('iv-b');
  if(!v('iv-f')||!v('iv-n')||!v('iv-u')||isNaN(c)||c<0||(c===0&&t!=='A')){toast('⚠ Poné fecha, insumo, cantidad y unidad',true);return;}
  var cer=cerradoEn(soc,v('iv-f'));if(cer){toast('⚠ No se guardó: '+avisoCerrado(cer),true);return;}
  var e=existencias(soc).find(function(x){return x.k===claveIns(v('iv-n'),v('iv-u'),soc);}),hay=e?e.cant:0;
  if(t==='E'&&!crc&&!confirm('La entrada va sin costo. ¿Guardar así?'))return;
  if(t==='S'&&c>hay+1e-9){toast('⚠ No alcanza: hay '+cantTxt(hay)+' '+v('iv-u')+' de '+v('iv-n'),true);return;}
  var cant=t==='E'?c:t==='S'?-c:Math.round((c-hay)*1e6)/1e6;
  if(!cant){toast('El conteo coincide con la existencia: no hay nada que ajustar');return;}
  var x={id:Date.now(),fecha:v('iv-f'),proyecto:t==='S'?v('iv-pr'):'',insumo:e?e.n:v('iv-n'),cat:t==='A'?'Ajuste':'Insumo',cant:cant,u:e?e.u:v('iv-u'),monto:Math.round(crc/TC_MERCADO*100)/100,proveedor:t==='E'?v('iv-p'):'',notas:crc?'[₡'+crc.toLocaleString('es-CR')+' @ ₡'+TC_MERCADO+'/$] ':'',soc:soc,ref:t==='E'?v('iv-ref'):''};
  b.disabled=true;
  apiPost({accion:'agregar_fila',hoja:'Inventario',fila:[x.id,x.fecha,x.proyecto,x.insumo,x.cat,x.cant,x.u,x.monto,x.proveedor,'',x.notas,'','','','','',x.soc,x.ref]}).then(function(r){
    if(!r||r.ok===false||r.duplicado)throw 0;
    APP.inventario=(APP.inventario||[]).concat(x);INV_EN=Date.now();saveL();asiPintar();toast('✅ Inventario actualizado');
  }).catch(function(){b.disabled=false;toast('⚠ No se guardó. Lo que escribiste sigue ahí: probá con conexión.',true);});
}
function asiQuitarInv(id){
  var q=APP.inventario.find(function(x){return String(x.id)===String(id);}),cer=q&&cerradoEn(q.soc,q.fecha);if(cer){toast('⚠ No se quitó: '+avisoCerrado(cer),true);return;}
  if(!confirm('¿Quitar este movimiento de inventario?'))return;
  apiPost({accion:'marcar_eliminado',hoja:'Inventario',id:id,usuario:usuarioActual?usuarioActual.nombre:'panel'}).then(function(r){
    if(!r||r.ok===false)throw 0;
    APP.inventario=APP.inventario.filter(function(x){return String(x.id)!==String(id);});INV_EN=Date.now();saveL();asiPintar();toast('Movimiento quitado');
  }).catch(function(){toast('⚠ No se quitó. Probá con conexión.',true);});
}
function asiInsumo(k,campo,v){
  var n=Math.max(0,parseFloat(v)||0);
  cambiarListas(function(l){l.insumos=l.insumos||{};var c=l.insumos[k]||(l.insumos[k]={});if(n)c[campo]=n;else delete c[campo];},'Guardado');
}

// ── INDEPENDENCIA FINANCIERA (solo Anyelo) ── Solo proyectos de JORISU donde tiene participación.
// El costo de vida vive en este dispositivo, con el resto de Mis Finanzas.
function costoVida(){
  initPersonal();var p=APP.personal,c=function(m,mon){return (parseFloat(m)||0)*(mon==='USD'?TC_MERCADO:1);};
  if(p.costoVida>0)return {v:p.costoVida,manual:true};
  return {v:(p.categorias||[]).reduce(function(s,x){return s+c(x.presupuesto,x.moneda);},0)+(p.deudas||[]).reduce(function(s,x){return s+c(x.cuota,x.moneda);},0)};
}
function independencia(){
  var cv=costoVida(),l=APP.proyectos.filter(function(p){return p.siembra&&esJorisu(p);}).map(function(p){
    var s=p.socios.find(function(x){return sinTildes(x.nombre).indexOf('anyelo')!==-1;}),x=forecastLote(p);if(!s||!x.f)return null;
    var meses=Math.max(1,(x.f.cosecha.getFullYear()-x.f.siembra.getFullYear())*12+x.f.cosecha.getMonth()-x.f.siembra.getMonth()),q=function(c){return parteNeta(p,s.pctGanancia,c);};
    return {p:p,f:x.f,pct:s.pctGanancia,ciclo:meses,parte:q('ingreso'),malo:q('malo'),bueno:q('bueno')};
  }).filter(Boolean).sort(function(a,b){return a.f.cosecha-b.f.cosecha;});
  // Cada utilidad se reparte entre los meses de su ciclo: eso es lo que «paga» al mes si se sigue sembrando.
  var mes=l.reduce(function(s,x){return s+x.parte/x.ciclo;},0),ha=l.reduce(function(s,x){return s+x.p.ha;},0),tot=l.reduce(function(s,x){return s+x.parte;},0);
  var r={l:l,vida:cv.v,manual:cv.manual,mes:mes,ha:ha,total:tot,malo:l.reduce(function(s,x){return s+x.malo;},0),bueno:l.reduce(function(s,x){return s+x.bueno;},0),cob:cv.v?mes/cv.v:null,meses:cv.v?tot/cv.v:null,haNec:cv.v&&mes>0?ha*cv.v/mes:null};
  // Con lo sembrado hoy: primera fecha en que lo ya cosechado cubre el costo de vida de ahí en adelante.
  var ac=0;l.forEach(function(x){ac+=x.parte/x.ciclo;if(!r.desde&&cv.v&&ac>=cv.v)r.desde=x.f.cosecha;});
  return r;
}
function indepFrase(r){
  return !r.l.length?'No tenés participación en proyectos activos de JORISU con fecha de siembra.':!r.vida?'Falta tu costo de vida mensual para calcular la fecha.':
    r.desde?'Podrías vivir de JORISU desde <b>'+mesTxt(r.desde)+'</b>, si se vuelve a sembrar lo mismo en cada ciclo.':
    r.mes>0?'Con lo sembrado hoy todavía no. Tu parte cubre <b>'+Math.round(r.cob*100)+' %</b> de tu costo de vida.':'Con el forecast actual no hay utilidad para repartir.';
}
function indepHTML(){
  var r=independencia(),n1=function(v){return v.toLocaleString('es-CR',{maximumFractionDigits:1});},prim=r.l[0];
  return '<p class="asi-gr2">'+indepFrase(r)+'</p>'+
    '<div class="asi-form" style="margin-bottom:14px"><div class="field"><label>Tu costo de vida mensual en ₡</label><input class="fi" type="number" min="0" id="ind-cv" value="'+(r.manual?r.vida:'')+'" placeholder="'+(r.vida?Math.round(r.vida)+' (presupuesto + deudas)':'Ej: 500000')+'" onchange="guardarCostoVida(this.value)"></div></div>'+
    [['Tu utilidad proyectada'+(prim?' · primera distribución '+mesTxt(prim.f.cosecha):''),colones(r.total)],['Escenario conservador / optimista',corto(r.malo)+' / '+corto(r.bueno)],['Equivalente mensual durante el ciclo',colones(r.mes)],['Costo de vida mensual',r.vida?colones(r.vida):'sin definir'],['Meses de vida que cubre esa utilidad',r.meses==null?'—':n1(r.meses)],['Hectáreas sembradas hoy',n1(r.ha)],['Hectáreas necesarias con tu misma participación',r.haNec==null?'—':n1(r.haNec)]].map(function(x){return '<div class="soc-lin"><span>'+x[0]+'</span><b>'+x[1]+'</b></div>';}).join('')+
    (r.l.length?'<div style="height:12px"></div>'+tabla(['Proyecto','Parte','Cosecha','Tu utilidad'],r.l.map(function(x){return [esc(x.p.nombre),n1(x.pct)+' %',mesTxt(x.f.cosecha),colones(x.parte)];})):'')+
    '<p class="asi-nota" style="margin:12px 0 0">Solo cuenta proyectos de Inversiones JORISU. Es lo que te quedaría en la mano: ya rebaja la renta de la sociedad y el '+FIS.RETENCION*100+' % que se retiene al repartir utilidades. No incluye la devolución de tu capital.</p>';
}
function guardarCostoVida(v){initPersonal();APP.personal.costoVida=Math.max(0,parseFloat(v)||0);saveL();repintar();toast('✅ Guardado en este equipo');}
function asiMargen(){
  var g=function(i){return Math.min(80,Math.max(0,parseFloat(document.getElementById(i).value)||0));},a=g('mg-r'),b=g('mg-p');
  document.activeElement.blur();cambiarListas(function(l){l.margenes={rend:a,precio:b};},'Guardado');
}
function asiFecha(campo,id,v){
  var p=porId(id),cer=campo==='fin'&&p&&(v&&cerradoEn(p.sociedad,v)||(listas().fin||{})[id]&&cerradoEn(p.sociedad,listas().fin[id]));if(cer){toast('⚠ No se guardó: '+avisoCerrado(cer),true);asiPintar();return;}
  cambiarListas(function(l){l[campo]=l[campo]||{};if(v)l[campo][id]=v;else delete l[campo][id];},v?'Fecha guardada':campo==='fin'?'Cosecha abierta de nuevo':'Vuelve a la fecha del calendario');
}
function vCampo(){
  var l=listas(),g=agenda(240),lab=(APP.labores||[]).slice().sort(function(a,b){return fechaLocal(b.fecha)-fechaLocal(a.fecha);});
  var op=APP.proyectos.map(function(p){return '<option>'+esc(p.nombre)+'</option>';}).join('');
  return '<div class="asi-lotes">'+APP.proyectos.map(function(p){
      var f=fincaFechas(p);
      return tarjeta(lk('proyecto',p.id,p.nombre),f?f.etapa:'','<div class="cb">'+(f?'<div class="soc-lin"><span>Sembrado</span><b>'+mesTxt(f.siembra)+' · '+f.edad+(f.edad===1?' mes':' meses')+'</b></div><div class="soc-lin"><span>Forzamiento</span><b>'+(f.forzaReal?fmtFechaCorta(isoLocal(f.forza)):mesTxt(f.forza)+' (estimado)')+'</b></div><div class="soc-lin" style="margin-bottom:12px"><span>Cosecha</span><b>'+mesTxt(f.cosecha)+((l.cosechas||{})[p.id]?'':' (estimada)')+'</b></div>'+
        '<div class="asi-form"><div class="field"><label>Día que se forzó</label><input class="fi" type="date" value="'+esc((l.forzados||{})[p.id]||'')+'" onchange="asiFecha(\'forzados\','+p.id+',this.value)"></div><div class="field"><label>Mes de cosecha</label><input class="fi" type="month" value="'+esc((l.cosechas||{})[p.id]||'')+'" onchange="asiFecha(\'cosechas\','+p.id+',this.value)"></div>'+(f.etapa==='Cosecha'||(l.fin||{})[p.id]||ingresosDe(movs({proj:p.id})).length?'<div class="field"><label>Día que terminó la cosecha</label><input class="fi" type="date" value="'+esc((l.fin||{})[p.id]||'')+'" onchange="asiFecha(\'fin\','+p.id+',this.value)"></div>':'')+'</div>'+((l.fin||{})[p.id]?'<p class="asi-nota" style="margin:10px 0 0">Cosecha terminada: todo su costo ya pasó a resultados.</p>':''):'<p class="asi-nota">Falta la fecha de siembra. Se pone en Portafolio → Editar.</p>')+'</div>');
    }).join('')+'</div>'+
    tarjeta('Calendario de labores','8 meses',g.length?htmlAgenda(g):'<p class="asi-vacio">Nada programado.</p>')+
    tarjeta('Bitácora de campo',lab.length?lab.length+(lab.length===1?' labor':' labores'):'','<div class="cb"><div class="asi-form"><div class="field"><label>Fecha</label><input class="fi" type="date" id="lb-f" value="'+isoLocal()+'"></div><div class="field"><label>Lote</label><select class="fi" id="lb-p">'+op+'</select></div><div class="field"><label>Qué se hizo</label><input class="fi" id="lb-a" list="lb-l" placeholder="Ej: aplicación de fertilizante"><datalist id="lb-l">'+['Fertilización','Herbicida','Control de plagas','Control de hongos','Forzamiento','Deshierba','Resiembra','Muestreo de peso','Cosecha','Visita'].map(function(x){return '<option value="'+x+'">';}).join('')+'</datalist></div><div class="field"><label>Producto y dosis</label><input class="fi" id="lb-d" placeholder="Opcional"></div><div class="field"><label>Quién lo hizo</label><input class="fi" id="lb-q" placeholder="Opcional"></div><div class="field"><label>Notas</label><input class="fi" id="lb-n" placeholder="Opcional"></div><button class="btn btn-primary" id="lb-b" onclick="asiLabor()">Anotar labor</button></div><p class="asi-nota" style="margin:8px 0 0">Acá se registran las labores. El costo se registra en Movimientos.</p></div>'+
      lab.slice(0,30).map(function(x){return '<div class="asi-ag"><time>'+fmtFechaCorta(x.fecha)+'</time><div><b>'+esc(x.actividad)+'</b><small>'+esc([x.proyecto,x.etapa,x.responsable,x.notas].filter(Boolean).join(' · '))+'</small></div><button class="btn btn-ghost btn-sm" data-id="'+esc(x.id)+'" onclick="asiQuitarLabor(this.dataset.id)">Quitar</button></div>';}).join(''))+
    tarjeta('Vencimientos','pagos, contratos, permisos','<div class="cb"><div class="asi-form"><div class="field"><label>Qué</label><input class="fi" id="rc-t" placeholder="Ej: pagar alquiler"></div><div class="field"><label>Fecha</label><input class="fi" type="date" id="rc-f"></div><div class="field"><label>Monto en ₡</label><input class="fi" type="number" min="0" id="rc-m" placeholder="Opcional"></div><label class="asi-chk"><input type="checkbox" id="rc-a"> Cada año</label><button class="btn btn-primary" onclick="asiRecordar()">Agregar</button></div></div>'+
      (l.recordatorios||[]).map(function(r){return '<div class="asi-ag"><time>'+fmtFechaCorta(isoLocal(proximaFecha(r)))+'</time><div><b>'+esc(r.texto)+'</b><small>'+esc([r.monto?colones(r.monto):'',r.anual?'cada año':''].filter(Boolean).join(' · '))+'</small></div><button class="btn btn-ghost btn-sm" onclick="asiOlvidar('+(+r.id)+')">Quitar</button></div>';}).join(''));
}
function asiLabor(){
  var v=function(i){return document.getElementById(i).value.trim();},p=APP.proyectos.find(function(x){return x.nombre===v('lb-p');}),f=p&&fincaFechas(p);
  if(!v('lb-f')||!v('lb-a')||!p){toast('⚠ Poné la fecha, el lote y qué se hizo',true);return;}
  var id=Date.now(),b=document.getElementById('lb-b'),notas=[v('lb-d')&&'Producto: '+v('lb-d'),v('lb-n')].filter(Boolean).join('. ');
  // La etapa es la de la fecha de la labor, no la de hoy.
  var d=fechaLocal(v('lb-f')),et=!f?'':d>=f.cosecha?'Cosecha':d>=f.forza?'Floración y fruta':'Crecimiento';
  b.disabled=true;
  apiPost({accion:'agregar_fila',hoja:'Labores',fila:[id,v('lb-f'),p.nombre,v('lb-a'),et,v('lb-q'),p.nombre,p.ciclo||'','','',notas]}).then(function(r){
    if(!r||r.ok===false)throw 0;
    APP.labores=(APP.labores||[]).concat({id:id,fecha:v('lb-f'),proyecto:p.nombre,actividad:v('lb-a'),etapa:et,responsable:v('lb-q'),notas:notas});
    saveL();toast('✅ Labor anotada');asiPintar();
  }).catch(function(){b.disabled=false;toast('⚠ No se guardó. Lo que escribiste sigue ahí: probá con conexión.',true);});
}
function asiQuitarLabor(id){
  if(!confirm('¿Quitar esta labor de la bitácora?'))return;
  apiPost({accion:'marcar_eliminado',hoja:'Labores',id:id,usuario:usuarioActual?usuarioActual.nombre:'panel'}).then(function(r){
    if(!r||r.ok===false)throw 0;
    APP.labores=APP.labores.filter(function(x){return String(x.id)!==String(id);});saveL();asiPintar();toast('Labor quitada');
  }).catch(function(){toast('⚠ No se quitó. Probá con conexión.',true);});
}
function asiRecordar(){
  var t=document.getElementById('rc-t').value.trim(),f=document.getElementById('rc-f').value,m=parseFloat(document.getElementById('rc-m').value)||0,a=document.getElementById('rc-a').checked;
  if(!t||!f){toast('⚠ Poné qué es y la fecha',true);return;}
  cambiarListas(function(l){l.recordatorios=(l.recordatorios||[]).concat({id:Date.now(),fecha:f,texto:t,monto:m,anual:a});},'Recordatorio guardado');
}
function asiOlvidar(id){if(confirm('¿Quitar este recordatorio?'))cambiarListas(function(l){l.recordatorios=(l.recordatorios||[]).filter(function(r){return r.id!==id;});},'Quitado');}
function asiFilasCSV(){
  var l=movs({rango:rango(ASI.per),soc:ASI.soc}).slice().sort(function(a,b){return fechaLocal(a.fecha)-fechaLocal(b.fecha);});
  return [['Fecha','Tipo','Sociedad','Proveedor o cliente','Factura','Detalle','Categoría','Proyecto','Colones','Dólares']].concat(l.map(function(t){var p=todosProy().find(function(x){return x.id===t.projId;}),s=t.tipo==='Gasto'?-1:1;
    return [isoLocal(t.fecha),t.tipo,socNombre(socDe(t)),t.proveedor,t.factura,t.desc,t.cat,p?p.nombre:'',Math.round(s*txCRC(t)),(s*t.monto).toFixed(2).replace('.',',')];}));
}
function asiCSV(){
  var c=function(v,i){v=String(v==null?'':v);if(i<8&&/^[=+\-@\t]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"';};
  var b=new Blob(['\ufeff'+asiFilasCSV().map(function(f){return f.map(c).join(';');}).join('\r\n')],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');
  a.href=URL.createObjectURL(b);a.download='costa-pina-'+(ASI.soc?(esJorisu({sociedad:ASI.soc})?'jorisu':'kendall-jonathan'):'todo')+'-'+isoLocal()+'.csv';a.click();setTimeout(function(){URL.revokeObjectURL(a.href);},4000);
}
function asiVer(v){ASI.v=v;if(paginaActiva()!=='asistente')pg('asistente');else asiPintar();window.scrollTo(0,0);}
function asiPintar(){
  LIB_MEMO={};
  var g=ASI_GRUPOS.find(function(g){return g[1].some(function(x){return x[0]===ASI.v;});}),b=function(v,t,on,c){return '<button type="button" class="'+c+(on?' active':'')+'" aria-pressed="'+on+'" data-v="'+v+'" onclick="asiVer(this.dataset.v)">'+t+'</button>';};
  document.getElementById('asi-tabs').innerHTML=ASI_GRUPOS.map(function(x){return b(x[1][0][0],x[0],x===g,'subtab');}).join('');
  document.getElementById('asi-sub').innerHTML=g[1].length>1?g[1].map(function(x){return b(x[0],x[1],x[0]===ASI.v,'asi-vista');}).join(''):'';
  document.getElementById('asi-cuerpo').innerHTML={resumen:vResumen,estados:vEstados,libros:vLibros,cuentas:vCuentas,impuestos:vImpuestos,analisis:vAnalisis,forecast:vForecast,mercado:vMercado,inventario:vInventario,campo:vCampo}[ASI.v]();
  apilar();
}
function renderAsistente(){
  var p=document.getElementById('p-asistente');
  if(!document.getElementById('asi-cuerpo')){
    p.innerHTML='<div class="ph"><div><div class="pt">Contabilidad y finanzas</div><div class="ps">Libros, impuestos, forecast, mercado e inventario</div></div></div>'+
      '<div class="card asi-busca"><div class="cb"><form class="asi-pide" onsubmit="asiPreguntar();return false"><input class="fi" id="asi-q" aria-label="Buscar o consultar" placeholder="Buscá un proyecto, proveedor o factura, o hacé una consulta" autocomplete="off" oninput="ontSugerir()"><button class="btn btn-primary">Consultar</button></form><div id="asi-sug"></div>'+
      '<div class="asi-chips">'+['Gastos por categoría','Forecast de utilidad','Flujo de efectivo','Precio de la piña','Próximas obligaciones','Por pagar'].map(function(q){return '<button onclick="asiPreguntar(this.textContent)">'+q+'</button>';}).join('')+'</div><div id="asi-resp"></div></div></div>'+
      '<div class="subnav" id="asi-tabs"></div><div class="asi-vistas" id="asi-sub"></div><div id="asi-cuerpo"></div>';
  }
  asiPintar();
}
(function(){
  var s=document.createElement('style');s.textContent=
  '.asi-pide{display:flex;gap:8px}.asi-pide .fi{flex:1;min-width:0;font-size:14px;padding:10px 12px}'+
  '.asi-chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}.asi-chips button{border:1px solid var(--border);background:var(--fog);border-radius:20px;padding:6px 11px;font:inherit;font-size:12px;color:var(--ink2);cursor:pointer}.asi-chips button:hover{background:var(--mist)}'+
  '.asi-resp{margin-top:14px;padding-top:14px;border-top:1px solid var(--border)}.asi-resp>b{display:block;font-size:17px;font-weight:500;margin-bottom:8px}.asi-resp small{display:block;margin-top:8px;font-size:12px;color:var(--ink4)}'+
  '#p-asistente .subnav{margin-bottom:14px}.asi-filtros{display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap}.asi-filtros .fi{width:auto;flex:0 1 220px}'+
  '.asi-av,.asi-ag{display:flex;gap:12px;align-items:flex-start;padding:12px 16px;border-top:1px solid var(--border)}.asi-av:first-of-type{border-top:none}.asi-av>div,.asi-ag>div{flex:1;min-width:0}.asi-av b,.asi-ag b{font-size:13px;font-weight:500}.asi-av p{font-size:12px;color:var(--ink3);line-height:1.5;margin:2px 0 0}'+
  '.asi-av em{font-style:normal;font-size:11px;font-weight:500;width:62px;flex-shrink:0;padding-top:1px;color:var(--ink4)}.asi-av.n0 em{color:#a8281f}.asi-av.n1 em{color:#8a5a12}'+
  '.asi-ag time{font-size:11.5px;color:var(--ink3);width:92px;flex-shrink:0;line-height:1.45}.asi-ag small{display:block;font-size:11.5px;color:var(--ink4);margin-top:2px}'+
  '.asi-vacio{padding:18px 16px;font-size:12.5px;color:var(--ink4);margin:0}.asi-nota{font-size:12px;color:var(--ink3);line-height:1.55;margin:0 0 12px}'+
  '.asi-lotes{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:13px}.asi-gr{font-size:24px;font-weight:500;letter-spacing:-.4px;margin-bottom:8px}.asi-gr2{font-size:14px;margin:0 0 12px}'+
  '.asi-form .btn{justify-content:center}.asi-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;align-items:end}.asi-form select{text-overflow:ellipsis}.asi-chk{font-size:12.5px;display:flex;gap:6px;align-items:center;padding:8px 0}'+
  '.asi-bh{display:grid;grid-template-columns:minmax(90px,38%) 1fr auto;gap:10px;align-items:center;padding:5px 0;font-size:12px}.asi-bh i{height:12px;display:block}.asi-bh u{display:block;height:100%;border-radius:0 4px 4px 0}.asi-bh b{font-weight:500;font-variant-numeric:tabular-nums}'+
  '.asi-svg{width:100%;height:auto;display:block}.asi-svg text{font-size:10.5px;fill:var(--ink4);text-anchor:middle;font-family:inherit}.asi-svg .v{fill:var(--ink2);font-weight:500}.asi-svg rect:hover{fill:rgba(26,92,46,.06)}'+
  '#asi-tip{position:fixed;z-index:900;background:var(--ink);color:#fff;font-size:11.5px;padding:6px 9px;border-radius:6px;pointer-events:none;max-width:260px}'+
  '.asi-tabla{font-size:12px;margin-top:8px}.asi-tabla summary{cursor:pointer;color:var(--ink4)}.asi-tabla table,.asi-t{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}.asi-tabla td,.asi-tabla th{padding:4px 6px;text-align:left}'+
  '.asi-scroll{overflow-x:auto}.asi-t{font-size:12.5px}.asi-t td,.asi-t th{padding:8px 16px;text-align:left;border-top:1px solid var(--border);font-weight:400}.asi-t th{font-size:11.5px;color:var(--ink4);font-weight:500}.asi-t td+td,.asi-t th+th{text-align:right;white-space:nowrap}.asi-t .tot td{font-weight:500}.asi-t small{display:block;font-size:11px;color:var(--ink4);margin-top:2px;font-weight:400}.asi-t b{font-weight:500}.asi-mini{width:84px;padding:5px 8px;font-size:12px;text-align:right}.asi-bajo{color:#a8281f;font-weight:500}'+
  '.asi-t.i2 td:nth-child(2),.asi-t.i2 th:nth-child(2),.asi-t.i3 td:nth-child(3),.asi-t.i3 th:nth-child(3),.asi-t.i4 td:nth-child(4),.asi-t.i4 th:nth-child(4){text-align:left}.asi-t.cod td:first-child{width:110px}#asi-cuerpo a{color:var(--leaf);text-decoration-thickness:1px;text-underline-offset:3px}.asi-form .fi{height:35px}'+
  // Enlaces a fichas, vistas, buscador y libros.
  '.asi-lk{border:0;background:none;padding:0;font:inherit;color:inherit;text-align:inherit;cursor:pointer;text-decoration:underline;text-decoration-color:var(--ink4);text-decoration-thickness:1px;text-underline-offset:3px}.asi-lk:hover{color:var(--leaf);text-decoration-color:currentColor}'+
  '.asi-vistas{display:flex;gap:18px;overflow-x:auto;margin:-4px 0 14px;border-bottom:1px solid var(--border)}.asi-vistas:empty{display:none}.asi-vista{border:0;background:none;padding:8px 0;font:inherit;font-size:13px;color:var(--ink3);cursor:pointer;white-space:nowrap;border-bottom:2px solid transparent;margin-bottom:-1px}.asi-vista.active{color:var(--ink);font-weight:500;border-color:var(--leaf)}'+
  '.asi-busca{overflow:visible;position:relative;z-index:5}.asi-busca .cb{position:relative}#asi-sug{position:absolute;left:16px;right:16px;background:var(--card);border-radius:10px;box-shadow:0 8px 28px rgba(0,0,0,.16);overflow:hidden;margin-top:4px;z-index:6}#asi-sug button{display:flex;justify-content:space-between;gap:12px;width:100%;border:0;border-top:1px solid var(--border);background:none;padding:10px 14px;font:inherit;font-size:13px;text-align:left;cursor:pointer}#asi-sug button:first-child{border-top:0}#asi-sug button:hover,#asi-sug button:focus{background:var(--fog);outline:0}#asi-sug b{font-weight:500;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#asi-sug span{color:var(--ink4);font-size:12px;white-space:nowrap}'+
  '.bal-tile{display:flex;flex-direction:column;justify-content:flex-start}@media(min-width:901px){.k6 .bal-label{min-height:26px;display:flex;align-items:flex-end}}button.bal-tile{font:inherit;text-align:left;cursor:pointer;border:0;width:100%}button.bal-tile:hover{background:var(--fog)}'+
  '.lib-chips{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}.lib-chips button{border:1px solid var(--border);background:var(--card);border-radius:20px;padding:6px 12px;font:inherit;font-size:12px;color:var(--ink2);cursor:pointer}.lib-chips .on{background:var(--ink);border-color:var(--ink);color:#fff}'+
  '.lib-cab{padding:16px 16px 12px;text-align:center}.lib-cab b,.lib-cab span,.lib-cab small{display:block}.lib-cab b{font-size:14px;font-weight:500}.lib-cab span{font-size:13px;margin-top:2px}.lib-cab small{font-size:12px;color:var(--ink4);margin-top:3px}'+
  '.lib-frase{margin:0 16px 12px;padding:11px 13px;background:var(--fog);border-radius:9px;font-size:12.5px;line-height:1.55;color:var(--ink2)}.lib-t .h th{padding-top:16px;color:var(--ink);font-size:12px}.lib-t .tot td{border-top-color:var(--ink4)}'+
  '.lib-fila{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.lib-fila .fi{width:auto;flex:0 1 320px;min-width:0}.lib-sel{min-width:230px;font-size:12px;padding:6px 8px}'+
  '.lib-as{border-top:1px solid var(--border);padding:12px 0 4px}.lib-ac{display:flex;gap:12px;padding:0 16px 6px;font-size:12.5px;flex-wrap:wrap}.lib-ac b{font-weight:500}.lib-ac>span:first-of-type{color:var(--ink4)}.lib-ac em{font-style:normal;font-size:11px;color:var(--ink4)}.lib-asi td,.lib-asi th{padding-top:5px;padding-bottom:5px;border-top:0}.lib-asi .hab{padding-left:38px}.lib-asi small{font-size:11px;color:var(--ink4)}'+
  '.lib-sub{display:block;font-size:12.5px;font-weight:500;margin:18px 0 6px}.lib-bot{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}.lib-notas h4{font-size:13px;font-weight:500;margin:16px 0 4px}.lib-notas h4:first-child{margin-top:0}.lib-notas p{font-size:12.5px;line-height:1.6;color:var(--ink2);margin:0 0 6px}'+
  '.lib-ley{display:flex;gap:6px 16px;flex-wrap:wrap;font-size:12px;color:var(--ink2);margin-bottom:10px}.lib-ley i{display:inline-block;width:12px;height:3px;border-radius:2px;margin-right:6px;vertical-align:middle}.lib-ley small{color:var(--ink4)}'+
  '.lib-sal{display:grid;grid-template-columns:1fr auto 74px;gap:2px 12px;padding:9px 0;border-top:1px solid var(--border);font-size:12.5px;align-items:baseline}.lib-sal:first-child{border-top:0;padding-top:0}.lib-sal b{font-weight:500}.lib-sal span{font-variant-numeric:tabular-nums}.lib-sal em{font-style:normal;font-size:12px;text-align:right}.lib-sal small{grid-column:1/-1;color:var(--ink4);font-size:11.5px;line-height:1.5}.lib-sal .s0{color:#1a5c2e}.lib-sal .s1{color:#8a5a12}.lib-sal .s2{color:#a8281f}.lib-sal .s3{color:var(--ink4)}'+
  '.lib-sen td,.lib-sen th{text-align:right}.lib-sen td:first-child,.lib-sen th:first-child{text-align:left;color:var(--ink4)}.lib-sen .neg{color:#a8281f;background:#fbeeec}.lib-sen .base{font-weight:500;box-shadow:inset 0 0 0 1.5px var(--ink4);border-radius:4px}'+
  '.lib-ficha{max-width:560px;outline:0}.lib-ficha .modal-title{align-items:flex-start}.lib-ficha .modal-title small{display:block;font-size:11.5px;font-weight:400;color:var(--ink4);margin-bottom:2px}.lib-rel{display:grid;grid-template-columns:120px 1fr;gap:10px;padding:7px 0;border-top:1px solid var(--border);font-size:12.5px}.lib-rel>span{color:var(--ink4)}.lib-rel>div{display:flex;gap:4px 14px;flex-wrap:wrap}.lib-rel small{color:var(--ink4)}.lib-ficha .asi-t td,.lib-ficha .asi-t th{padding-left:0;padding-right:0}.lib-ficha .asi-t td+td,.lib-ficha .asi-t th+th{padding-left:12px}.lib-ficha .hab{padding-left:22px!important}'+
  '.lib-chk{display:flex;gap:6px 14px;flex-wrap:wrap;font-size:12.5px;color:#1a5c2e}.lib-chk .no{color:#a8281f}'+
  '.apil tr{display:grid;grid-template-columns:var(--c);gap:8px 12px;padding:11px 16px;border-top:1px solid var(--border)}.apil tr:first-child{display:none}.apil .tot{border-top-color:var(--ink4)}.asi-t.apil td,.asi-t.apil th{display:block;border:0;padding:0;text-align:left;white-space:normal;min-width:0;overflow-wrap:anywhere}.asi-t.apil td:first-child,.asi-t.apil th:first-child{grid-column:1/-1}.asi-t.apil td:empty{display:none}.apil td[data-l]::before{content:attr(data-l);display:block;font-size:11px;font-weight:400;color:var(--ink4);margin-bottom:1px}.apil .lib-sel{min-width:0;width:100%}.apil .asi-mini{width:100%;text-align:left}.asi-t.junta td,.asi-t.junta th{padding-left:7px;padding-right:7px}.asi-t.junta td:first-child,.asi-t.junta th:first-child{padding-left:16px}.asi-t.junta td:last-child,.asi-t.junta th:last-child{padding-right:16px}'+
  '@media(max-width:600px){.asi-av{flex-wrap:wrap}.asi-av>div{flex-basis:70%}.asi-pide .fi,.asi-filtros .fi,.asi-mini,.lib-fila .fi,.lib-sel{font-size:16px}.lib-chips button{padding:9px 13px}.asi-vista{padding:11px 0}.lib-rel{grid-template-columns:96px 1fr}#asi-sug button{padding:13px 14px}.asi-chips button{padding:9px 12px}.asi-t td,.asi-t th{padding:8px 10px}.asi-t td:first-child,.asi-t th:first-child{min-width:96px}.asi-form .fi{height:42px}.asi-ag{flex-wrap:wrap}.asi-ag>div{flex-basis:60%}.asi-ag>.btn{margin-left:104px;padding:9px 13px}#p-asistente .subnav{gap:2px}#p-asistente .subtab{padding:8px 9px}.asi-vistas{gap:14px}.asi-vista{font-size:12.5px}#p-asistente .bal-tile:last-child:nth-child(odd){grid-column:1/-1}.lib-asi td:first-child{min-width:0}.lib-sen{font-size:11.5px}.asi-t.lib-sen td,.asi-t.lib-sen th{padding:8px 5px;min-width:0}.asi-t.lib-sen th:first-child{white-space:normal}}';
  document.head.appendChild(s);
  if(paginaActiva()==='asistente'&&usuarioActual)renderAsistente();
})();
