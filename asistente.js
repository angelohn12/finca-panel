/* Costa Piña · Asistente (26/12/2026)
   Todo sale de APP.proyectos, APP.tx, APP.labores y la llave 'listas' de Config.
   Repo PÚBLICO: acá no van nombres, montos ni contratos. Usa las funciones de index.html. */
var ASI={v:'hoy',per:'anio',soc:'',preg:'',resp:''};
var ASI_VISTAS=[['hoy','Hoy'],['numeros','Números'],['pred','Predicciones'],['campo','Campo'],['contador','Contador']];
var ASI_PER=[['mes','Este mes'],['mesant','Mes pasado'],['anio','Este año'],['anioant','Año pasado'],['u12','Últimos 12 meses'],['todo','Todo']];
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
    if(t.tipo==='Aporte')return false;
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

// ── Predicción por lote ──
function margenes(){var m=listas().margenes||{};return {rend:m.rend==null?15:m.rend,precio:m.precio==null?15:m.precio};}
function prediccion(p){
  var g=suma(gastosDe(movs({proj:p.id}))),v=suma(ingresosDe(movs({proj:p.id}))),plan=(p.inv||0)*TC_MERCADO,costo=Math.max(plan,g),ing=calcIngreso(p)*TC_MERCADO,m=margenes(),f=fincaFechas(p);
  var malo=ing*(1-m.rend/100)*(1-m.precio/100),bueno=ing*(1+m.rend/100)*(1+m.precio/100);
  var ps=p.presupuesto||{},tot=Object.keys(ps).reduce(function(s,k){return s+(parseFloat(ps[k])||0);},0);
  return {p:p,f:f,gastado:g,vendido:v,plan:plan,costo:costo,falta:Math.max(0,plan-g),ingreso:ing,malo:malo,bueno:bueno,
    aguanta:ing>0?Math.round((1-costo/ing)*100):null,cosechaCosto:tot?plan*(parseFloat(ps['Cosecha'])||0)/tot:0,tieneGastos:g>0};
}
function flujo(){
  var con=APP.proyectos.filter(function(p){return p.siembra;}).map(prediccion).filter(function(x){return x.f&&x.tieneGastos;}),h=masMeses(hoyD(),0);
  if(!con.length)return null;
  var fin=con.reduce(function(a,x){return x.f.cosecha>a?x.f.cosecha:a;},h),n=Math.min(24,(fin.getFullYear()-h.getFullYear())*12+fin.getMonth()-h.getMonth()+1);
  var ms=[];for(var i=0;i<n;i++)ms.push({d:masMeses(h,i),sale:0,entra:0});
  con.forEach(function(x){
    var k=Math.min(n-1,Math.max(0,(x.f.cosecha.getFullYear()-h.getFullYear())*12+x.f.cosecha.getMonth()-h.getMonth()));
    var cc=Math.min(x.falta,x.cosechaCosto),resto=x.falta-cc;
    if(k===0)ms[0].sale+=resto;else for(var i=0;i<k;i++)ms[i].sale+=resto/k;
    ms[k].sale+=cc;ms[k].entra+=Math.max(0,x.ingreso-x.vendido);
  });
  var ac=0,min=0;ms.forEach(function(m){ac+=m.entra-m.sale;m.ac=ac;});
  for(var j=0,a=0;j<n&&!ms[j].entra;j++){a+=ms[j].sale;min=a;}
  return {ms:ms,antes:min,lotes:con.map(function(x){return x.p.nombre;})};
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
  var ult=ms.reduce(function(m,t){var f=fechaLocal(t.fecha);return !m||f>m?f:m;},null);
  if(!ult)add(0,'Todavía no hay movimientos anotados','Con los primeros gastos empiezo a darte números.',['Registrar',"pg('movimientos');abrirMov()"]);
  else if(diasA(ult)<-20)add(0,'Hace '+(-diasA(ult))+' días que no se anota nada','Lo último es del '+fmtFechaCorta(isoLocal(ult))+'. Mientras tanto, los totales y predicciones se quedan cortos.',['Registrar',"pg('movimientos');abrirMov()"]);
  var pend=txPendientes().length;if(pend)add(0,pend+(pend===1?' movimiento sin subir':' movimientos sin subir'),'Están guardados en este equipo. Suben solos con conexión.',['Subir ahora','sincronizarTodo()']);
  var fc=parseInt(configExtraValor('jorisu_facturas_cantidad')),fm=parseFloat(configExtraValor('jorisu_gastos_total_crc'));
  if(fc>0){
    var conF=gastosDe(ms).filter(function(t){return t.factura&&esJorisu({sociedad:socDe(t)});}).length;
    if(conF<fc)add(1,fc+' facturas de JORISU llegaron al correo ('+colones(fm)+')','En Movimientos hay '+conF+' gastos de JORISU con número de factura. Se le pueden pasar a Claude en el chat para que las registre.');
  }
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
  var td=parseFloat(configExtraValor('tipo_cambio_usd_crc'));
  if(tcValido(td)&&Math.abs(TC_MERCADO/td-1)>.05)add(2,'El panel usa ₡'+TC_MERCADO+' por dólar y el del día es ₡'+Math.round(td),'Las ventas en dólares se verían '+Math.abs(Math.round((td/TC_MERCADO-1)*100))+' % más '+(td<TC_MERCADO?'bajas':'altas')+' con el del día.',['Cambiar','abrirTC()']);
  (APP.fincas||[]).forEach(function(f){if(!f.fin)return;var d=diasA(fechaLocal(f.fin));if(d<=180)add(d<30?0:1,'Contrato de '+f.nombre+(d<0?' vencido':' por vencer'),'Fecha: '+fmtFechaCorta(f.fin)+'.');});
  var du=duplicados();if(du.length)add(1,du.length+(du.length===1?' posible movimiento repetido':' posibles movimientos repetidos'),du.slice(0,3).map(function(x){return x[1].desc+' ('+colones(txCRC(x[1]))+', '+fmtFechaCorta(x[1].fecha)+')';}).join(' · '),['Revisar',"asiVer('contador')"]);
  raros().slice(0,3).forEach(function(x){add(1,'Gasto más alto de lo normal: '+x.t.desc,colones(txCRC(x.t))+' en '+x.t.cat+'; lo usual ahí es '+colones(x.med)+'.');});
  var ss=ms.filter(function(t){return !socDe(t);}).length;if(ss)add(1,ss+(ss===1?' movimiento':' movimientos')+' sin sociedad','Falta decir bajo cuál se facturó.',['Ver',"pg('movimientos');filtrarSoc('-')"]);
  return a.sort(function(x,y){return x.n-y.n;});
}

// ── Agenda agrícola + recordatorios ──
function agenda(dias){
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
  if(o.desconocido)return R('No encontré «'+o.desconocido+'» en los proyectos ni en los proveedores.',[],'Puede estar con otro nombre o sin anotar. La lista está en Movimientos → Categorías y proveedores.');
  if(/cuando .*(cosech|coge|sale)|fecha .*cosech|cosecha .*cuando/.test(n))return R('Fechas de cosecha',ps.map(function(p){var f=fincaFechas(p);return [p.nombre,f?mesTxt(f.cosecha):'sin fecha de siembra'];}),'Se cambian en la pestaña Campo.');
  if(/forz/.test(n))return R('Forzamiento',ps.map(function(p){var f=fincaFechas(p);return [p.nombre,f?mesTxt(f.forza)+(f.forzaReal?' (hecho)':' (estimado)'):'sin fecha de siembra'];}),'Manda el estado de la planta, no el calendario.');
  if(/pendiente|que (debo|tengo que|hay que|sigue|hago)|avisos?\b|alerta/.test(n)){var av=avisos();return R(av.length?'Tenés '+av.length+' cosas por ver':'No hay nada pendiente',av.slice(0,6).map(function(x){return [x.t,''];}));}
  if(/equilibrio|sin perder|perder/.test(n))return R('Cuánto puede bajar el ingreso sin perder plata',ps.map(function(p){var x=prediccion(p);return [p.nombre,x.aguanta==null?'—':x.aguanta>0?x.aguanta+' %':'ya no cubre el costo'];}),'Con los precios y el rendimiento que tenés en Portafolio.');
  if(/falta|ocupo|necesit/.test(n))return R('Lo que falta por gastar según la inversión presupuestada',ps.map(function(p){var x=prediccion(p);return [p.nombre,x.tieneGastos?colones(x.falta):'sin gastos anotados'];}),'Presupuesto del proyecto menos lo ya anotado.');
  if(/gananc|ganar|gano|utilidad|proyec|predic/.test(n))return R('Ganancia estimada',ps.map(function(p){var x=prediccion(p);return [p.nombre,colones(x.ingreso-x.costo)+' (entre '+corto(x.malo-x.costo)+' y '+corto(x.bueno-x.costo)+')'];}),'Es una estimación con los precios y rendimiento de Portafolio, no plata asegurada.');
  if(/hectarea|por ha\b/.test(n))return R('Gasto anotado por hectárea',ps.map(function(p){var g=suma(gastosDe(movs({proj:p.id,rango:o.rango})));return [p.nombre,g?colones(g/p.ha)+' /ha':'sin gastos anotados'];}));
  var l=movs(o),ing=/ingres|entro|entrado|vend|venta|cobr/.test(n);
  if(/ultim[oa]s? (movimiento|gasto|factura|compra|ingreso|venta|pago)/.test(n)){
    l=(ing?ingresosDe(l):/movimiento/.test(n)?l:gastosDe(l)).slice().sort(function(a,b){return fechaLocal(b.fecha)-fechaLocal(a.fecha);}).slice(0,5);
    return R('Lo último anotado',l.map(function(t){return [fmtFechaCorta(t.fecha)+' · '+t.desc+(t.proveedor?' · '+t.proveedor:''),(t.tipo==='Gasto'?'−':'+')+colones(txCRC(t))];}),alcance);
  }
  if(/resultado|balance|neto/.test(n)){var e=suma(ingresosDe(l)),s=suma(gastosDe(l));return R('Resultado: '+colones(e-s),[['Entró',colones(e)],['Salió',colones(s)]],alcance);}
  var tipo=ing?ingresosDe(l):gastosDe(l),verbo=ing?'Entraron ':'Salieron ';
  if(!o.prov&&/proveedor|quien/.test(n))return R(ing?'De quién entró más':'A quién se le ha pagado más',agrupar(tipo,'proveedor').slice(0,6).map(function(x){return [x.n||'Sin nombre',colones(x.v)];}),alcance);
  if(/en que|categoria|desglos/.test(n))return R('En qué se fue la plata',agrupar(tipo,'cat').slice(0,8).map(function(x){return [x.n||'Sin categoría',colones(x.v)];}),alcance);
  if(ing||o.txt.length||/gast|salio|salido|pag|compr|cuanto|cost/.test(n)){
    if(!tipo.length)return R('No hay '+(ing?'ingresos':'gastos')+' anotados con eso.',[],alcance);
    return R(verbo+colones(suma(tipo))+' en '+tipo.length+(tipo.length===1?' movimiento':' movimientos'),agrupar(tipo,o.cat||o.prov?'desc':'cat').slice(0,5).map(function(x){return [x.n||'Sin detalle',colones(x.v)];}),alcance);
  }
  return R('Esa no la entendí.',[],'Probá con: gastos, ventas, proveedores, cosecha, forzamiento, ganancia, lo que falta o pendientes. Podés agregar un lote, un mes o un proveedor.');
}
function asiPreguntar(q){
  var el=document.getElementById('asi-q');if(q)el.value=q;q=el.value.trim();if(!q)return;
  var r=responder(q);ASI.preg=q;
  ASI.resp='<div class="asi-resp" role="status"><b>'+esc(r.t)+'</b>'+r.l.map(function(x){return '<div class="soc-lin"><span>'+esc(x[0])+'</span><b>'+esc(x[1])+'</b></div>';}).join('')+(r.nota?'<small>'+esc(r.nota)+'</small>':'')+'</div>';
  document.getElementById('asi-resp').innerHTML=ASI.resp;
}

// ── Gráficos ──
function barrasH(l,max,color){
  var m=max||Math.max.apply(null,l.map(function(x){return x.v;}).concat([1]));
  return l.length?l.map(function(x){return '<div class="asi-bh"><span>'+esc(x.n||'Sin nombre')+'</span><i><u style="width:'+Math.max(1,x.v/m*100)+'%;background:'+(color||'var(--leaf2)')+'"></u></i><b>'+colones(x.v)+'</b></div>';}).join(''):'<p class="asi-vacio">No hay datos en este período.</p>';
}
function topY(l,k){return l.length<=k?l:l.slice(0,k).concat([{n:'Los demás ('+(l.length-k)+')',v:l.slice(k).reduce(function(s,x){return s+x.v;},0)}]);}
// Columnas por mes: hacia arriba entra, hacia abajo sale (la posición lo dice, no solo el color).
function columnas(ms,desc){
  var W=640,H=190,b=ms.some(function(m){return m.entra;}),hi=Math.max.apply(null,ms.map(function(m){return m.entra;}).concat([0])),lo=Math.max.apply(null,ms.map(function(m){return m.sale;}).concat([0]));
  if(!hi&&!lo)return '<p class="asi-vacio">No hay datos en este período.</p>';
  if(!b){hi=lo;lo=0;}
  var esc1=(H-50)/(hi+lo),y0=18+hi*esc1,paso=W/ms.length,an=Math.min(24,paso*.6),h='',cada=Math.ceil(ms.length/12);
  var iM=ms.reduce(function(a,m,i){return m.sale>ms[a].sale?i:a;},0),iE=ms.reduce(function(a,m,i){return m.entra>ms[a].entra?i:a;},0);
  var barra=function(x,v,arriba,col){var al=Math.max(v>0?2:0,v*esc1),r=Math.min(4,al/2);if(!al)return '';var y=arriba?y0-al:y0+al,s=arriba?1:-1;
    return '<path d="M'+x+' '+y0+'V'+(y+s*r)+'Q'+x+' '+y+' '+(x+r)+' '+y+'H'+(x+an-r)+'Q'+(x+an)+' '+y+' '+(x+an)+' '+(y+s*r)+'V'+y0+'Z" fill="'+col+'"/>';};
  ms.forEach(function(m,i){
    var x=i*paso+(paso-an)/2,cx=i*paso+paso/2,tip=mesTxt(m.d)+(b?' · entra '+colones(m.entra):'')+' · sale '+colones(m.sale)+(m.ac!=null?' · acumulado '+colones(m.ac):'');
    if(m.entra)h+=barra(x,m.entra,true,'var(--entra)');
    if(m.sale)h+=barra(x,m.sale,!b,'var(--debe)');
    if(m.entra&&i===iE)h+='<text x="'+cx+'" y="'+(y0-m.entra*esc1-5)+'" class="v">'+corto(m.entra)+'</text>';
    if(m.sale&&i===iM)h+='<text x="'+cx+'" y="'+(b?y0+m.sale*esc1+13:y0-m.sale*esc1-5)+'" class="v">'+corto(m.sale)+'</text>';
    if(i%cada===0)h+='<text x="'+cx+'" y="'+(H-3)+'">'+MESES_CORTOS[m.d.getMonth()]+(m.d.getMonth()===0||i===0?" '"+String(m.d.getFullYear()).slice(2):'')+'</text>';
    h+='<rect x="'+i*paso+'" y="0" width="'+paso+'" height="'+(H-14)+'" fill="transparent" data-tip="'+esc(tip)+'"/>';
  });
  return '<svg class="asi-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(desc)+'"><line x1="0" x2="'+W+'" y1="'+y0+'" y2="'+y0+'" stroke="var(--border)"/>'+h+'</svg>'+
    '<details class="asi-tabla"><summary>Ver en tabla</summary><table><tr><th>Mes</th>'+(b?'<th>Entra</th>':'')+'<th>Sale</th></tr>'+ms.map(function(m){return '<tr><td>'+mesTxt(m.d)+'</td>'+(b?'<td>'+colones(m.entra)+'</td>':'')+'<td>'+colones(m.sale)+'</td></tr>';}).join('')+'</table></details>';
}
document.addEventListener('pointermove',function(e){
  var t=e.target&&e.target.getAttribute&&e.target.getAttribute('data-tip'),el=document.getElementById('asi-tip');
  if(!t){if(el)el.style.display='none';return;}
  if(!el){el=document.createElement('div');el.id='asi-tip';document.body.appendChild(el);}
  el.textContent=t;el.style.display='block';el.style.left=Math.max(8,Math.min(e.clientX+12,innerWidth-el.offsetWidth-8))+'px';el.style.top=Math.max(8,e.clientY-el.offsetHeight-12)+'px';
});

// ── Vistas ──
function tarjeta(t,tag,c){return '<div class="card"><div class="ch"><div class="ct">'+t+'</div>'+(tag?'<div class="ctag">'+tag+'</div>':'')+'</div>'+c+'</div>';}
function filtros(){
  return '<div class="asi-filtros"><select class="fi" aria-label="Período" onchange="ASI.per=this.value;asiPintar()">'+ASI_PER.map(function(x){return '<option value="'+x[0]+'"'+(ASI.per===x[0]?' selected':'')+'>'+x[1]+'</option>';}).join('')+
    '</select><select class="fi" aria-label="Sociedad" onchange="ASI.soc=this.value;asiPintar()"><option value="">Las dos sociedades</option>'+socLista().map(function(v){return '<option value="'+esc(v)+'"'+(ASI.soc===v?' selected':'')+'>'+esc(socNombre(v))+'</option>';}).join('')+'</select></div>';
}
function vHoy(){
  var a=avisos(),g=agenda(75).slice(0,6),niv=['Urgente','Revisar','Para saber'];
  return tarjeta('Lo que hay que ver',a.length?a.length+(a.length===1?' aviso':' avisos'):'',a.length?a.map(function(x){
      return '<div class="asi-av n'+x.n+'"><em>'+niv[x.n]+'</em><div><b>'+esc(x.t)+'</b><p>'+(x.html||esc(x.d))+'</p></div>'+(x.b?'<button class="btn btn-ghost btn-sm" onclick="'+esc(x.b[1])+'">'+esc(x.b[0])+'</button>':'')+'</div>';}).join('')
      :'<p class="asi-vacio">Todo al día.</p>')+
    tarjeta('Lo que viene','75 días',g.length?htmlAgenda(g):'<p class="asi-vacio">Nada en los próximos 75 días.</p>');
}
function htmlAgenda(g){return g.map(function(x){return '<div class="asi-ag"><time>'+fmtFechaCorta(isoLocal(x.d))+(x.hasta?'<br>a '+fmtFechaCorta(isoLocal(x.hasta)):'')+'</time><div><b>'+esc(x.t)+'</b><small>'+esc(x.q)+'</small></div></div>';}).join('');}
function vNumeros(){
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
  return filtros()+'<div class="card"><div class="bal-grid">'+kpi('Entró',colones(te),e.length+(e.length===1?' ingreso':' ingresos'))+kpi('Salió',colones(tg),comp||g.length+' gastos')+kpi('Resultado',colones(te-tg))+kpi('Gasto por mes',colones(con?tg/con:0),con?'promedio de '+con+(con===1?' mes con gastos':' meses con gastos'):'')+'</div></div>'+
    (ms.length>1?tarjeta('Mes a mes',ms.some(function(m){return m.entra;})?'arriba entra · abajo sale':'gastos','<div class="cb">'+columnas(ms,'Movimientos por mes')+'</div>'):'')+
    '<div class="g2">'+tarjeta('En qué se va','','<div class="cb">'+barrasH(topY(agrupar(g,'cat'),6))+'</div>')+tarjeta('A quién se le paga','','<div class="cb">'+barrasH(topY(agrupar(g,'proveedor'),6))+'</div>')+'</div>'+
    tarjeta('Gasto por lote','',lotes.length?'<div class="asi-scroll"><table class="asi-t"><tr><th>Lote</th><th>Gastado</th><th>Por hectárea</th><th>Del presupuesto</th></tr>'+lotes.map(function(x){return '<tr><td>'+esc(x.p.nombre)+'</td><td>'+colones(x.g)+'</td><td>'+colones(x.g/x.p.ha)+'</td><td>'+(x.p.inv?Math.round(x.g/(x.p.inv*TC_MERCADO)*100)+' %':'—')+'</td></tr>';}).join('')+(sinP?'<tr><td>Sin lote</td><td>'+colones(sinP)+'</td><td>—</td><td>—</td></tr>':'')+'</table></div>':'<p class="asi-vacio">No hay gastos por lote en este período.</p>');
}
function vPred(){
  var xs=APP.proyectos.filter(function(p){return p.siembra;}).map(prediccion),m=margenes(),fl=flujo(),sin=xs.filter(function(x){return !x.tieneGastos;}).map(function(x){return x.p.nombre;});
  var fila=function(a,b,c){return '<div class="soc-lin'+(c||'')+'"><span>'+a+'</span><b>'+b+'</b></div>';};
  return '<p class="asi-nota">Son estimaciones, no plata asegurada. Usan los precios, el rendimiento y la inversión que tenés en Portafolio, a ₡'+TC_MERCADO+' por dólar.</p>'+
    '<div class="asi-lotes">'+xs.map(function(x){
      var mio=socioUsuarioActual(x.p.socios),gan=x.ingreso-x.costo;
      return tarjeta(esc(x.p.nombre),x.f?'cosecha '+mesTxt(x.f.cosecha):'','<div class="cb"><div class="bal-label">Ganancia estimada</div><div class="asi-gr">'+colones(gan)+'</div>'+
        fila('Si sale mal',colones(x.malo-x.costo))+fila('Si sale bien',colones(x.bueno-x.costo))+(mio?fila('Tu parte ('+mio.pctGanancia+' %)',colones(Math.max(0,gan)*mio.pctGanancia/100)):'')+
        '<div style="height:8px"></div>'+fila('Ingreso estimado',colones(x.ingreso))+(x.vendido?fila('Ya vendido',colones(x.vendido)):'')+fila('Costo total',colones(x.costo))+
        fila('Ya gastado',x.tieneGastos?colones(x.gastado):'nada anotado')+fila('Falta por gastar',x.tieneGastos?colones(x.falta):'no se puede saber')+
        '<p class="asi-nota" style="margin:10px 0 0">'+(x.aguanta==null?'':x.aguanta>0?'El ingreso puede bajar hasta '+x.aguanta+' % sin perder plata.':'Con estos números el ingreso no cubre el costo.')+'</p></div>');
    }).join('')+'</div>'+
    tarjeta('Plata que se va a mover',fl?esc(fl.lotes.join(' y ')):'',fl?'<div class="cb"><p class="asi-gr2">'+(fl.antes?'Hay que poner cerca de <b>'+colones(fl.antes)+'</b> antes de la primera venta.':'La primera venta cae este mes.')+'</p>'+columnas(fl.ms,'Plata estimada por mes')+'<p class="asi-nota" style="margin:8px 0 0">Reparte parejo lo que falta del presupuesto y deja el costo de cosecha para el mes de cosecha. Si faltan gastos viejos por anotar, esto sale más alto de lo real.'+(sin.length?' No incluye '+esc(sin.join(' ni '))+': no '+(sin.length===1?'tiene':'tienen')+' gastos anotados.':'')+'</p></div>':'<p class="asi-vacio">Hace falta al menos un lote con gastos anotados.</p>')+
    tarjeta('Qué tanto puede variar','','<div class="cb asi-form"><div class="field"><label>Rendimiento ± %</label><input class="fi" type="number" id="mg-r" min="0" max="80" value="'+m.rend+'"></div><div class="field"><label>Precio ± %</label><input class="fi" type="number" id="mg-p" min="0" max="80" value="'+m.precio+'"></div><button class="btn btn-ghost" onclick="asiMargen()">Guardar</button></div><p class="asi-nota" style="padding:0 16px 14px;margin:0">El 15 % es un supuesto mío para armar «sale mal» y «sale bien». Cambialo con lo que diga la experiencia de ustedes.</p>');
}
function asiMargen(){
  var g=function(i){return Math.min(80,Math.max(0,parseFloat(document.getElementById(i).value)||0));},a=g('mg-r'),b=g('mg-p');
  document.activeElement.blur();cambiarListas(function(l){l.margenes={rend:a,precio:b};},'Guardado');
}
function asiFecha(campo,id,v){cambiarListas(function(l){l[campo]=l[campo]||{};if(v)l[campo][id]=v;else delete l[campo][id];},v?'Fecha guardada':'Vuelve a la fecha del calendario');}
function vCampo(){
  var l=listas(),g=agenda(240),lab=(APP.labores||[]).slice().sort(function(a,b){return fechaLocal(b.fecha)-fechaLocal(a.fecha);});
  var op=APP.proyectos.map(function(p){return '<option>'+esc(p.nombre)+'</option>';}).join('');
  return '<div class="asi-lotes">'+APP.proyectos.map(function(p){
      var f=fincaFechas(p);
      return tarjeta(esc(p.nombre),f?f.etapa:'','<div class="cb">'+(f?'<div class="soc-lin"><span>Sembrado</span><b>'+mesTxt(f.siembra)+' · '+f.edad+(f.edad===1?' mes':' meses')+'</b></div><div class="soc-lin"><span>Forzamiento</span><b>'+(f.forzaReal?fmtFechaCorta(isoLocal(f.forza)):mesTxt(f.forza)+' (estimado)')+'</b></div><div class="soc-lin" style="margin-bottom:12px"><span>Cosecha</span><b>'+mesTxt(f.cosecha)+((l.cosechas||{})[p.id]?'':' (estimada)')+'</b></div>'+
        '<div class="asi-form"><div class="field"><label>Día que se forzó</label><input class="fi" type="date" value="'+esc((l.forzados||{})[p.id]||'')+'" onchange="asiFecha(\'forzados\','+p.id+',this.value)"></div><div class="field"><label>Mes de cosecha</label><input class="fi" type="month" value="'+esc((l.cosechas||{})[p.id]||'')+'" onchange="asiFecha(\'cosechas\','+p.id+',this.value)"></div></div>':'<p class="asi-nota">Falta la fecha de siembra. Se pone en Portafolio → Editar.</p>')+'</div>');
    }).join('')+'</div>'+
    tarjeta('Calendario','8 meses',g.length?htmlAgenda(g):'<p class="asi-vacio">Nada programado.</p>')+
    tarjeta('Bitácora de campo',lab.length?lab.length+(lab.length===1?' labor':' labores'):'','<div class="cb"><div class="asi-form"><div class="field"><label>Fecha</label><input class="fi" type="date" id="lb-f" value="'+isoLocal()+'"></div><div class="field"><label>Lote</label><select class="fi" id="lb-p">'+op+'</select></div><div class="field"><label>Qué se hizo</label><input class="fi" id="lb-a" list="lb-l" placeholder="Ej: aplicación de fertilizante"><datalist id="lb-l">'+['Fertilización','Herbicida','Control de plagas','Control de hongos','Forzamiento','Deshierba','Resiembra','Muestreo de peso','Cosecha','Visita'].map(function(x){return '<option value="'+x+'">';}).join('')+'</datalist></div><div class="field"><label>Producto y dosis</label><input class="fi" id="lb-d" placeholder="Opcional"></div><div class="field"><label>Quién lo hizo</label><input class="fi" id="lb-q" placeholder="Opcional"></div><div class="field"><label>Notas</label><input class="fi" id="lb-n" placeholder="Opcional"></div><button class="btn btn-primary" id="lb-b" onclick="asiLabor()">Anotar labor</button></div><p class="asi-nota" style="margin:8px 0 0">Acá va lo que se hizo. Lo que costó se registra en Movimientos, para no contarlo dos veces.</p></div>'+
      lab.slice(0,30).map(function(x){return '<div class="asi-ag"><time>'+fmtFechaCorta(x.fecha)+'</time><div><b>'+esc(x.actividad)+'</b><small>'+esc([x.proyecto,x.etapa,x.responsable,x.notas].filter(Boolean).join(' · '))+'</small></div><button class="btn btn-ghost btn-sm" data-id="'+esc(x.id)+'" onclick="asiQuitarLabor(this.dataset.id)">Quitar</button></div>';}).join(''))+
    tarjeta('Recordatorios','pagos, contratos, permisos','<div class="cb"><div class="asi-form"><div class="field"><label>Qué</label><input class="fi" id="rc-t" placeholder="Ej: pagar alquiler"></div><div class="field"><label>Fecha</label><input class="fi" type="date" id="rc-f"></div><div class="field"><label>Monto en ₡</label><input class="fi" type="number" min="0" id="rc-m" placeholder="Opcional"></div><label class="asi-chk"><input type="checkbox" id="rc-a"> Cada año</label><button class="btn btn-primary" onclick="asiRecordar()">Agregar</button></div></div>'+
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
function vContador(){
  var l=movs({rango:rango(ASI.per),soc:ASI.soc}),e=agrupar(ingresosDe(l),'cat'),g=agrupar(gastosDe(l),'cat'),te=suma(ingresosDe(l)),tg=suma(gastosDe(l)),du=duplicados();
  var sf=gastosDe(l).filter(function(t){return !t.factura;}),ss=l.filter(function(t){return !socDe(t);}),fila=function(x){return '<tr><td>'+esc(x.n||'Sin categoría')+'</td><td>'+colones(x.v)+'</td></tr>';};
  return filtros()+tarjeta('Estado de resultados',esc(ASI.soc?socNombre(ASI.soc):'las dos sociedades'),'<table class="asi-t"><tr><th colspan="2">Ingresos</th></tr>'+(e.map(fila).join('')||'<tr><td>Ninguno anotado</td><td>₡0</td></tr>')+'<tr class="tot"><td>Total ingresos</td><td>'+colones(te)+'</td></tr><tr><th colspan="2">Gastos</th></tr>'+(g.map(fila).join('')||'<tr><td>Ninguno anotado</td><td>₡0</td></tr>')+'<tr class="tot"><td>Total gastos</td><td>'+colones(tg)+'</td></tr><tr class="tot"><td>Resultado</td><td>'+colones(te-tg)+'</td></tr></table><div class="cb"><button class="btn btn-primary" onclick="asiCSV()"'+(l.length?'':' disabled')+'>Descargar para Excel</button><p class="asi-nota" style="margin:8px 0 0">Baja los '+l.length+' movimientos de este período y sociedad. No incluye aportes de socios.</p></div>')+
    tarjeta('Qué le falta a los registros','','<div class="cb"><div class="soc-lin"><span>Gastos sin número de factura</span><b>'+sf.length+' de '+gastosDe(l).length+'</b></div><div class="soc-lin"><span>Movimientos sin sociedad</span><b>'+ss.length+'</b></div><div class="soc-lin"><span>Posibles repetidos (en todo)</span><b>'+du.length+'</b></div></div>'+
      du.slice(0,10).map(function(x){return '<div class="asi-ag"><time>'+fmtFechaCorta(x[1].fecha)+'</time><div><b>'+esc(x[1].desc)+' · '+colones(txCRC(x[1]))+'</b><small>Se parece al del '+fmtFechaCorta(x[0].fecha)+': '+esc(x[0].desc)+'</small></div><button class="btn btn-ghost btn-sm" onclick="editarTx('+x[1].id+')">Abrir</button></div>';}).join(''));
}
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
  document.getElementById('asi-tabs').innerHTML=ASI_VISTAS.map(function(x){return '<button class="subtab'+(ASI.v===x[0]?' active':'')+'" data-v="'+x[0]+'" onclick="asiVer(this.dataset.v)">'+x[1]+'</button>';}).join('');
  document.getElementById('asi-cuerpo').innerHTML={hoy:vHoy,numeros:vNumeros,pred:vPred,campo:vCampo,contador:vContador}[ASI.v]();
}
function renderAsistente(){
  var p=document.getElementById('p-asistente');
  if(!document.getElementById('asi-cuerpo')){
    p.innerHTML='<div class="ph"><div><div class="pt">Asistente</div><div class="ps">Preguntale por la plata o por los lotes</div></div></div>'+
      '<div class="card"><div class="cb"><form class="asi-pide" onsubmit="asiPreguntar();return false"><input class="fi" id="asi-q" aria-label="Pregunta" placeholder="¿Cuánto se ha gastado este año?" autocomplete="off"><button class="btn btn-primary">Preguntar</button></form>'+
      '<div class="asi-chips">'+['¿En qué se va la plata?','¿A quién se le paga más?','¿Cuándo cosecho?','¿Cuánto falta por gastar?','¿Cuánto voy a ganar?','¿Qué tengo pendiente?'].map(function(q){return '<button onclick="asiPreguntar(this.textContent)">'+q+'</button>';}).join('')+'</div><div id="asi-resp"></div></div></div>'+
      '<div class="subnav" id="asi-tabs"></div><div id="asi-cuerpo"></div>';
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
  '.asi-form .btn{justify-content:center}.asi-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;align-items:end}.asi-chk{font-size:12.5px;display:flex;gap:6px;align-items:center;padding:8px 0}'+
  '.asi-bh{display:grid;grid-template-columns:minmax(90px,38%) 1fr auto;gap:10px;align-items:center;padding:5px 0;font-size:12px}.asi-bh i{height:12px;display:block}.asi-bh u{display:block;height:100%;border-radius:0 4px 4px 0}.asi-bh b{font-weight:500;font-variant-numeric:tabular-nums}'+
  '.asi-svg{width:100%;height:auto;display:block}.asi-svg text{font-size:10.5px;fill:var(--ink4);text-anchor:middle;font-family:inherit}.asi-svg .v{fill:var(--ink2);font-weight:500}.asi-svg rect:hover{fill:rgba(26,92,46,.06)}'+
  '#asi-tip{position:fixed;z-index:900;background:var(--ink);color:#fff;font-size:11.5px;padding:6px 9px;border-radius:6px;pointer-events:none;max-width:260px}'+
  '.asi-tabla{font-size:12px;margin-top:8px}.asi-tabla summary{cursor:pointer;color:var(--ink4)}.asi-tabla table,.asi-t{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}.asi-tabla td,.asi-tabla th{padding:4px 6px;text-align:left}'+
  '.asi-scroll{overflow-x:auto}.asi-t{font-size:12.5px}.asi-t td,.asi-t th{padding:8px 16px;text-align:left;border-top:1px solid var(--border);font-weight:400}.asi-t th{font-size:11.5px;color:var(--ink4);font-weight:500}.asi-t td+td,.asi-t th+th{text-align:right;white-space:nowrap}.asi-t .tot td{font-weight:500}'+
  '@media(max-width:600px){.asi-av{flex-wrap:wrap}.asi-av>div{flex-basis:70%}.asi-pide .fi,.asi-filtros .fi{font-size:16px}.asi-chips button{padding:9px 12px}.asi-t td,.asi-t th{padding:8px 10px}}';
  document.head.appendChild(s);
  if(paginaActiva()==='asistente'&&usuarioActual)renderAsistente();
})();
