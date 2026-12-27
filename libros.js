/* Costa Piña · Estados financieros, libros, por pagar y cobrar, e impuestos (26/12/2026)
   Las cifras salen de contabilidad.js (partida doble) y fiscal.js; acá solo se muestran.
   Repo PÚBLICO: acá no van nombres, montos ni cédulas. */
var LIB={est:'resultados',lib:'diario',cta:'1-07-01',mes:'',pagar:null},LIB_MEMO={};
function soyAdmin(){return !!usuarioActual&&usuarioActual.rol==='admin';}
function uniq(l){return l.filter(function(x,i){return l.indexOf(x)===i;});}
function nomProy(id){var p=todosProy().find(function(x){return String(x.id)===String(id);});return p?p.nombre:'';}
// Céntimos → colones; lo negativo va entre paréntesis, como en los estados financieros.
function cl(v){var x=Math.round(v/100)||0;return x<0?'(₡'+(-x).toLocaleString('es-CR')+')':'₡'+x.toLocaleString('es-CR');}
function lk(k,id,t){return '<button type="button" class="asi-lk" data-k="'+k+'" data-id="'+esc(id)+'" onclick="verFicha(this.dataset.k,this.dataset.id)">'+esc(t)+'</button>';}
function chips(l,act,campo){return '<div class="lib-chips">'+l.map(function(x){return '<button type="button" class="'+(x[0]===act?'on':'')+'" aria-pressed="'+(x[0]===act)+'" onclick="LIB.'+campo+'=\''+x[0]+'\';asiPintar()">'+x[1]+'</button>';}).join('')+'</div>';}
function nota(t){return '<p class="asi-nota" style="padding:12px 16px 14px;margin:0">'+t+'</p>';}
function vacio(t){return '<p class="asi-vacio">'+t+'</p>';}

// ── Conexión del panel con el motor ──
function socConta(){return ASI.soc||SOCIEDADES[0].v;}
// Sin confirmar, manda el régimen general (mensual): es el que aplica por ley a quien no se inscribió en otro.
function regimen(soc){var c=(listas().fiscal||{})[soc]||{};return {iva:c.iva||'mensual',falta:!c.iva,pympa:c.pympa||'',planilla:!!c.planilla,cedula:c.cedula||'',desde:c.desde||'',inscrita:c.inscrita||''};}
function cierresDe(soc){return ((listas().cierres||{})[soc]||[]).filter(function(c){return !c.reab;}).sort(function(a,b){return a.hasta<b.hasta?-1:1;});}
function libroDe(soc,corte,nuevo){
  var k=soc+'|'+corte;if(!nuevo&&LIB_MEMO[k])return LIB_MEMO[k];
  var l=listas(),cs=cierresDe(soc).concat(nuevo||[]),uno=function(v){var o={};o[soc]=v;return o;},ids={};
  todosProy().forEach(function(p){ids[p.nombre]=p.id;});
  var ac=Object.assign({},l.activos);APP.tx.forEach(function(t){viejosDe(t).forEach(function(i){if(ac[i]&&!ac[t.id])ac[t.id]=ac[i];});});
  var L=CTB.libro({soc:soc,corte:corte,proy:todosProy(),socDe:socDe,menor:FIS.activoMenor(+corte.slice(0,4)),renta:FIS.renta,
    tx:APP.tx.map(function(t){return Object.assign({},t,{fecha:isoLocal(t.fecha)});}),
    inv:(APP.inventario||[]).map(function(i){return Object.assign({},i,{fecha:isoLocal(i.fecha),projId:ids[i.proyecto]||null});}),
    conf:{cuentaCat:l.cuentaCat,aliasCat:l.aliasCat,activos:ac,fin:l.fin,cierres:uno(cs),fiscal:uno(regimen(soc))},
    // Un registro viejo en dólares sin tipo de cambio usa el del panel; si ya se cerró, el que había al cerrar.
    crc:function(t){var c=/^\[(₡|US\$)|^Depositado: ₡/.test(t.notas||'')?null:cs.find(function(c){return c.tc&&t.fecha<=c.hasta;});return c?(parseFloat(t.monto)||0)*c.tc:txCRC(t);},
    esperado:function(p){return calcIngreso(p)*TC_MERCADO;},cosecha:function(p){var d=calcFechaCosechaEstimada(p);return d?isoLocal(d):'';}});
  if(!nuevo)LIB_MEMO[k]=L;
  return L;
}
function perISO(){var r=rango(ASI.per),h=isoLocal(),z=r[1]?isoLocal(masDias(r[1],-1)):h;return {desde:r[0]?isoLocal(r[0]):null,hasta:z<h?z:h};}
function perTxt(p){return p.desde?'del '+fmtFechaCorta(p.desde)+' al '+fmtFechaCorta(p.hasta):'hasta el '+fmtFechaCorta(p.hasta);}

// ── Forecast del impuesto de renta por año de cosecha ──
// Un gasto sin factura no rebaja el impuesto: por eso se suma a la base.
function rentaForecast(soc){
  var a={},ya={};
  lotesDe(soc).map(forecastLote).forEach(function(x){
    if(!x.f)return;
    var y=x.f.cosecha.getFullYear(),s=x.p.sociedad||'',k=s+'|'+y,r=a[k]||(a[k]={soc:s,y:y,ing:0,malo:0,bueno:0,hoy:0,costo:0,sin:0,gen:0,lotes:[]});
    r.ing+=x.ingreso;r.hoy+=x.hoy;r.malo+=x.malo;r.bueno+=x.bueno;r.costo+=x.costo;r.lotes.push(x);
    r.sin+=suma(gastosDe(movs({proj:x.p.id})).filter(function(t){return !t.factura;}));
  });
  return Object.keys(a).sort().map(function(k){
    // Los gastos generales de este año entran una vez, en la primera cosecha de esa sociedad. Salen de los libros:
    // así un equipo cuenta solo por su depreciación, y un préstamo o un impuesto no cuentan.
    var r=a[k],h=isoLocal();
    if(r.soc&&!ya[r.soc])libroDe(r.soc,h).A.forEach(function(x){
      if(x.cierre||x.f.slice(0,4)!==h.slice(0,4))return;
      x.l.forEach(function(l){if(!/^5-0[2-5]/.test(l.c))return;r.gen+=l.v/100;if(!x.auto&&!x.ajuste&&!x.fact||l.c==='5-05-99')r.sin+=l.v/100;});
    });
    ya[r.soc]=1;
    var imp=function(i,sin){return FIS.renta(Math.max(0,i-r.costo-r.gen+sin),i,r.y);};
    r.util=r.ing-r.costo-r.gen;r.base=Math.max(0,r.util+r.sin);r.imp=imp(r.ing,r.sin);r.impCon=imp(r.ing,0);r.impMalo=imp(r.malo,r.sin);r.impBueno=imp(r.bueno,r.sin);r.impHoy=imp(r.hoy,r.sin);
    return r;
  });
}
// Parte del impuesto que le toca a un proyecto, según su utilidad dentro de la sociedad.
function rentaDe(p,campo){
  campo=campo||'ingreso';var g={ingreso:'imp',malo:'impMalo',bueno:'impBueno'}[campo],r=rentaForecast(p.sociedad||'').find(function(r){return r.lotes.some(function(x){return x.p.id===p.id;});});
  if(!r)return 0;
  var u=function(x){return Math.max(0,x[campo]-x.costo);},t=r.lotes.reduce(function(s,x){return s+u(x);},0),m=r.lotes.find(function(x){return x.p.id===p.id;});
  return t?r[g]*u(m)/t:0;
}

// ── ESTADOS FINANCIEROS ──
var EST=[['resultados','Resultados'],['situacion','Situación financiera'],['flujo','Flujo de efectivo'],['patrimonio','Patrimonio'],['notas','Notas']];
var EST_T={resultados:'Estado de resultados',situacion:'Estado de situación financiera',flujo:'Estado de flujos de efectivo',patrimonio:'Estado de cambios en el patrimonio',notas:'Notas a los estados financieros'};
// Filas: {t:texto, c:cuenta, v:[montos en céntimos], k:'h' título | 'tot' total}
function datResultados(L,p,ant){
  var rs=[CTB.resultados(L,p.desde,p.hasta)].concat(ant?[CTB.resultados(L,ant.desde,ant.hasta)]:[]),f=[];
  var G=function(k,s){var c={};rs.forEach(function(r,i){(r.g[k]||[]).forEach(function(x){(c[x.c]||(c[x.c]=rs.map(function(){return 0;})))[i]=x.v*s;});});Object.keys(c).sort().forEach(function(k){f.push({t:CTB.nombre(k),c:k,v:c[k]});});return Object.keys(c).length;};
  var T=function(t,k){f.push({t:t,v:rs.map(function(r){return r[k];}),k:'tot'});},H=function(t){f.push({t:t,k:'h'});};
  H('Ingresos');if(!G('ventas',1))f.push({t:'Sin ventas en el período',v:rs.map(function(){return 0;})});T('Total de ingresos','ventas');
  H('Costo de ventas');if(!G('costo',-1))f.push({t:'Costo de la fruta vendida',v:rs.map(function(){return 0;})});T('Utilidad bruta','bruta');
  if(rs.some(function(r){return r.operacion||r.admin;})){H('Gastos de operación y administración');G('operacion',-1);G('admin',-1);T('Utilidad de operación','operativa');}
  if(rs.some(function(r){return r.finin||r.fingas;})){H('Resultado financiero');G('finin',1);G('fingas',-1);}
  T('Utilidad antes de impuesto','antes');f.push({t:'Impuesto sobre la renta',c:'5-06-01',v:rs.map(function(r){return r.renta;})});T('Utilidad neta','neta');
  return f;
}
function datSituacion(L,f1,f0){
  var bs=[CTB.situacion(L,f1)].concat(f0?[CTB.situacion(L,f0)]:[]),f=[];
  var F=function(t,fn,c,fijo){var v=bs.map(typeof fn==='string'?function(b){return b[fn];}:fn);if(fijo||v.some(Boolean))f.push({t:t,c:c,v:v});},T=function(t,fn){f.push({t:t,v:bs.map(typeof fn==='string'?function(b){return b[fn];}:fn),k:'tot'});},H=function(t){f.push({t:t,k:'h'});};
  H('Activo');F('Efectivo y bancos','efectivo','1-01-02',1);F('Clientes','cxc','1-02-01');F('Insumos en bodega','inventario','1-03-01');F('Plantaciones en desarrollo','cultivo','1-07-01',1);F('IVA a favor','impfavor','1-05-01');F('Gastos pagados por anticipado','anticipado','1-08-01');T('Activo corriente','actCorr');
  F('Maquinaria y equipo, neto','ppe','1-06-03');T('Total activo','activo');
  H('Pasivo');F('Proveedores','proveedores','2-01-01',1);F('Salarios y cargas por pagar','laboral','2-02-01');F('Impuestos por pagar','impuestos','2-03-02');F('Cuentas por pagar a socios','socios','2-04-01');F('Fondos por identificar','identificar','2-04-09');F('Préstamos','prestamos','2-05-01');T('Total pasivo','pasivo');
  H('Patrimonio');F('Capital social','capital','3-01-01');F('Aportes adicionales de capital','aportes','3-01-02',1);F('Reserva legal','reserva','3-01-03');F('Utilidades acumuladas',function(b){return b.acumuladas+b.distribuidas;},'3-02-01');F('Resultado del período','periodo','',1);T('Total patrimonio','patrimonio');
  T('Total pasivo y patrimonio',function(b){return b.pasivo+b.patrimonio;});
  return f;
}
function datFlujo(L,p,ant){
  var es=[CTB.flujos(L,p.desde,p.hasta)].concat(ant?[CTB.flujos(L,ant.desde,ant.hasta)]:[]),f=[],V=function(k){return es.map(function(e){return e[k];});};
  [['op','Actividades de operación','Efectivo neto de operación'],['inv','Actividades de inversión','Efectivo neto de inversión'],['fin','Actividades de financiación','Efectivo neto de financiación']].forEach(function(g){
    var l=CTB.FLUJO.filter(function(x){return x[2]===g[0]&&es.some(function(e){return e.l[x[0]];});});if(!l.length)return;
    f.push({t:g[1],k:'h'});l.forEach(function(x){f.push({t:x[1],v:es.map(function(e){return e.l[x[0]]||0;})});});f.push({t:g[2],v:V(g[0]),k:'tot'});
  });
  f.push({t:'Cambio neto en el efectivo',v:es.map(function(e){return e.op+e.inv+e.fin;}),k:'tot'},{t:'Efectivo al inicio',v:V('ini')},{t:'Efectivo al final',v:V('final'),k:'tot'});
  return f;
}
function datPatrimonio(L,p){
  var c=CTB.patrimonio(L,p.desde,p.hasta),S=function(v){return v.concat(v.reduce(function(s,x){return s+x;},0));},f=[{t:'Saldo al inicio',v:S(c.ini),k:'tot'}];
  [['Aportes de los socios','apo'],['Utilidad neta del período','util'],['Traslado a reserva legal','reserva'],['Utilidades distribuidas','dis'],['Ajustes','otros']].forEach(function(x){if(c[x[1]].some(Boolean)||x[1]==='util')f.push({t:x[0],v:S(c[x[1]])});});
  f.push({t:'Saldo al final',v:S(c.fin),k:'tot'});return f;
}
var PAT_CAB=['Capital social','Aportes adicionales','Reserva legal','Utilidades acumuladas','Total'];
function notasEstados(L,p){
  var soc=L.soc,b=CTB.situacion(L,p.hasta),y=+p.hasta.slice(0,4),r=regimen(soc),cp=CTB.porProyecto(L,'1-07-01',p.hasta),fx=L.fiscal[y]||{},g=gastosDe(movs({soc:soc})),sf=g.filter(function(t){return !t.factura;}),n=[];
  var N=function(t,x,f,cab){n.push({t:n.length+1+'. '+t,x:x,f:f||null,cab:cab});};
  N('Entidad',[(socNombre(soc)+(r.cedula?', cédula jurídica '+r.cedula:'')).replace(/\.$/,'')+'. Sociedad costarricense dedicada al cultivo y la venta de piña. El período fiscal va de enero a diciembre.']);
  N('Bases de preparación',['Los estados siguen la NIIF para las PYMES, en colones costarricenses, sobre la base de devengo: cada hecho se registra cuando ocurre, no cuando se paga. Cada cifra sale de asientos de partida doble hechos a partir de los registros del panel.','Los libros empiezan con el primer movimiento registrado'+(L.A.length?', del '+fmtFechaCorta(L.A[0].f):'')+'. Lo que no se haya registrado no aparece.']);
  N('Políticas contables',['Plantaciones: al costo (sección 34). Terreno, semilla, insumos y labores se acumulan por proyecto y pasan a costo en la misma proporción en que se vende la cosecha, como permite el artículo 27 del Reglamento de la Ley de Renta. Un costo común se reparte por hectárea.','Insumos en bodega: costo promedio ponderado. Equipo: línea recta, 10 años salvo que se indique otra vida útil. Ingresos: al entregar la fruta.']);
  var ids=Object.keys(cp).filter(function(k){return cp[k];});
  N('Plantaciones en desarrollo',[ids.length?'Costo acumulado y todavía no reconocido, por proyecto:':'No hay costos acumulados.'],ids.map(function(k){var q=todosProy().find(function(x){return String(x.id)===k;});return [q?q.nombre:'Sin proyecto',q?q.ha.toLocaleString('es-CR')+' ha':'',cp[k]];}),['Proyecto','Área','Costo']);
  N('Efectivo',[b.identificar>0?'Según los registros salieron '+cl(b.identificar)+' más de lo que entró. Esa plata la puso alguien y falta anotarla como aporte; mientras tanto se presenta como «Fondos por identificar», en el pasivo.':'El saldo es el que resulta de los registros. Debe compararse con el estado de cuenta del banco.']);
  N('Cuentas por pagar',CTB.abiertos(L,'P').length?['Facturas de proveedores sin pagar:']:['No hay facturas a crédito pendientes.'],CTB.abiertos(L,'P').map(function(d){return [d.t.proveedor||d.t.desc,'vence '+fmtFechaCorta(d.vence),d.debe];}),['Proveedor','Vencimiento','Saldo']);
  N('Patrimonio',['Los aportes de los socios se registran como capital adicional. Cuando un aporte da derecho a un porcentaje de un proyecto, el contador debe confirmar esa clasificación con el contrato.']);
  N('Impuesto sobre la renta',['Tarifa por tramos de '+y+' ('+FIS.tramos(y).d+'). Utilidad contable '+cl(fx.antes||0)+', más gastos no deducibles '+cl(fx.noDed||0)+', menos pérdidas de años anteriores '+cl(fx.perdidas||0)+'. Base imponible '+cl(fx.base||0)+'; impuesto '+cl(fx.imp||0)+'.']);
  N('Respaldo de los gastos',[g.length?sf.length+' de '+g.length+' gastos no tienen número de factura ('+colones(suma(sf))+'). Sin comprobante no rebajan el impuesto.':'No hay gastos registrados.']);
  return n;
}
function cabEntidad(L,t,p){return '<div class="lib-cab"><b>'+esc(socNombre(L.soc))+'</b><span>'+t+'</span><small>'+(LIB.est==='situacion'?'Al '+fmtFechaCorta(p.hasta):perTxt(p).replace(/^./,function(c){return c.toUpperCase();}))+' · en colones</small></div>';}
function htmlEstado(f,cab){
  var n=Math.max.apply(null,f.map(function(x){return (x.v||[]).length;}));
  return '<div class="asi-scroll"><table class="asi-t lib-t">'+(cab?'<tr><th></th>'+cab.map(function(c){return '<th>'+c+'</th>';}).join('')+'</tr>':'')+f.map(function(x){
    if(x.k==='h')return '<tr class="h"><th colspan="'+(n+1)+'">'+x.t+'</th></tr>';
    return '<tr'+(x.k==='tot'?' class="tot"':'')+'><td>'+(x.c?lk('cuenta',x.c,x.t):x.t)+'</td>'+x.v.map(function(v){return '<td>'+cl(v)+'</td>';}).join('')+'</tr>';
  }).join('')+'</table></div>';
}
function anterior(p,L){
  if(!p.desde||!L.A.length)return null;
  var m=function(f){return (+f.slice(0,4)-1)+f.slice(4).replace('-02-29','-02-28');},a={desde:m(p.desde),hasta:m(p.hasta)};
  return L.A[0].f<=a.hasta?a:null;
}
function vEstados(){
  var soc=socConta(),p=perISO(),L=libroDe(soc,p.hasta),a=anterior(p,L),cab=a?[p.hasta.slice(0,4),a.hasta.slice(0,4)]:null,c='',frase='';
  if(!L.A.length)return filtros(false,true)+'<div class="card">'+vacio('Esta sociedad no tiene movimientos hasta esa fecha.')+'</div>';
  var r=CTB.resultados(L,p.desde,p.hasta),b=CTB.situacion(L,p.hasta),e=CTB.flujos(L,p.desde,p.hasta);
  if(LIB.est==='resultados'){
    c=htmlEstado(datResultados(L,p,a),cab);
    frase=r.ventas?'Se vendieron '+cl(r.ventas)+'. Producir esa fruta costó '+cl(r.costo)+'. Después de gastos e impuesto, el resultado es '+cl(r.neta)+'.':'No hubo ventas en este período. Lo invertido en los cultivos ('+cl(b.cultivo)+') no es pérdida: se acumula en Situación financiera y pasa a costo cuando se venda la fruta.';
  }else if(LIB.est==='situacion'){
    c=htmlEstado(datSituacion(L,p.hasta,a&&a.hasta),cab);
    frase='La sociedad tiene '+cl(b.activo)+', de los cuales '+cl(b.cultivo)+' están sembrados. '+(b.identificar>0?(b.pasivo>b.identificar?'Debe '+cl(b.pasivo-b.identificar)+'. ':'')+'Lo anotado de los socios suma '+cl(b.patrimonio)+' y falta anotar quién puso los otros '+cl(b.identificar)+'.':'Debe '+cl(b.pasivo)+'. La diferencia, '+cl(b.patrimonio)+', es de los socios.');
  }else if(LIB.est==='flujo'){
    c=htmlEstado(datFlujo(L,p,a),cab);
    var ca=e.op+e.inv+e.fin;frase='Entre lo que entró y lo que salió, el efectivo '+(ca?(ca>0?'subió ':'bajó ')+cl(Math.abs(ca)):'quedó igual')+' en el período.'+(b.identificar>0?' Hay '+cl(b.identificar)+' que salieron sin que esté anotado de dónde vinieron.':'');
  }else if(LIB.est==='patrimonio'){
    var ap=CTB.porTercero(L,'3-01-02',p.hasta);
    c=htmlEstado(datPatrimonio(L,p),PAT_CAB);
    if(soyAdmin()&&ap.length)c+='<div class="cb"><b class="lib-sub">Aportes por socio</b>'+ap.map(function(x){return '<div class="soc-lin"><span>'+(x.n?lk('socio',x.n,x.n):'Sin nombre')+'</span><b>'+cl(x.v)+'</b></div>';}).join('')+'</div>';
    frase='Muestra de dónde viene lo que es de los socios: lo que pusieron más lo que la sociedad ha ganado, menos lo repartido.';
  }else c='<div class="cb lib-notas">'+notasEstados(L,p).map(function(n){return '<h4>'+n.t+'</h4>'+n.x.map(function(x){return '<p>'+esc(x)+'</p>';}).join('')+(n.f&&n.f.length?tabla(n.cab,n.f.map(function(f){return [esc(f[0]),esc(f[1]),cl(f[2])];})):'');}).join('')+'</div>';
  var rv=CTB.revisar(L,p.desde,p.hasta),mal=rv.filter(function(x){return !x[1];});
  return filtros(false,true)+chips(EST,LIB.est,'est')+'<div class="card">'+cabEntidad(L,EST_T[LIB.est],p)+(frase?'<p class="lib-frase">'+frase+'</p>':'')+c+'</div>'+
    tarjeta('Revisión automática',mal.length?'⚠ '+mal.length+' por corregir':'✓ todo cuadra','<div class="cb">'+rv.map(function(x){return '<div class="soc-lin"><span>'+(x[1]?'✓ ':'✗ ')+x[0]+'</span><b>'+(typeof x[2]==='string'?x[2]:x[1]?'':cl(x[2]))+'</b></div>';}).join('')+
      '<div class="lib-bot"><button class="btn btn-primary" onclick="bajarLibros()">Descargar estados y libros en Excel</button></div><p class="asi-nota" style="margin:8px 0 0">Tocá cualquier cifra con enlace para ver los registros que la forman. Para presentarlos a un banco o a terceros los firma un contador público autorizado.</p></div>');
}

// ── LIBROS ──
var LIBS=[['diario','Diario'],['mayor','Mayor'],['compro','Balance de comprobación'],['compras','Compras y ventas'],['inventarios','Inventarios y balances'],['cuentas','Cuentas'],['cierre','Cierre de períodos']];
function tablaAsiento(l){
  return '<table class="asi-t lib-t lib-asi"><tr><th>Cuenta</th><th>Debe</th><th>Haber</th></tr>'+l.slice().sort(function(a,b){return (b.v>0)-(a.v>0);}).map(function(x){
    var det=[x.p?nomProy(x.p):'',x.c==='3-01-02'&&!soyAdmin()?'':x.t].filter(Boolean).join(' · ');
    return '<tr><td class="'+(x.v<0?'hab':'')+'">'+lk('cuenta',x.c,CTB.nombre(x.c))+(det?'<small>'+esc(det)+'</small>':'')+'</td><td>'+(x.v>0?cl(x.v):'')+'</td><td>'+(x.v<0?cl(-x.v):'')+'</td></tr>';}).join('')+'</table>';
}
function htmlAsiento(a){return '<div class="lib-as"><div class="lib-ac"><b>'+a.n+'</b><span>'+fmtFechaCorta(a.f)+'</span><span>'+(a.doc&&a.doc.k==='tx'?lk('mov',a.doc.id,a.g):esc(a.g))+(a.auto?' <em>automático</em>':'')+'</span></div>'+tablaAsiento(a.l)+'</div>';}
// Libro registro de compras y ventas: lo que pide el art. 19 del Régimen Especial Agropecuario.
function comprasVentas(L,p){
  var pd=listas().provDatos||{};
  return L.A.filter(function(a){return a.doc&&a.doc.k==='tx'&&a.iva!=null&&(!p.desde||a.f>=p.desde)&&a.f<=p.hasta;}).map(function(a){
    var t=APP.tx.find(function(x){return String(x.id)===String(a.doc.id);})||{},v=t.tipo==='Ingreso',tot=a.l.filter(function(l){return v?l.v>0:l.v<0;}).reduce(function(s,l){return s+Math.abs(l.v);},0),iva=Math.abs(a.iva);
    return {id:t.id,f:a.f,v:v,n:t.proveedor||'',ced:(pd[t.proveedor]||{}).cedula||'',fact:t.factura||'',base:tot-iva,tar:FIS.tarifa(iva,tot-iva),iva:iva,tot:tot};
  });
}
/* Informativa 270 (Res. MH-DGT-RES-0055-2025, art. 3): operaciones sin factura electrónica por mes, persona y tipo.
   Quedan fuera la planilla, los impuestos y lo anterior a la inscripción de la sociedad en Hacienda. */
var T270=['Venta','Compra','Servicio profesional','Alquiler','Comisión','Interés'];
function informativa270(soc,mes){
  var r=regimen(soc),h=isoLocal(),l=listas(),ini=r.inscrita>'2026-01-01'?r.inscrita:'2026-01-01',k={};
  movs({soc:soc}).forEach(function(t){
    var f=isoLocal(t.fecha),v=t.tipo==='Ingreso';if(t.factura||f>h||f<ini||!v&&t.tipo!=='Gasto'||mes&&f.indexOf(mes)!==0)return;
    var c=CTB.cuentaDe(t.cat,t.tipo,l,false);if(v?!/^4-01/.test(c):/^2|^5-05-99/.test(c)||r.planilla&&/^5-02/.test(c))return;
    var q=v?0:{'5-05-02':2,'5-05-01':4,'5-05-04':5}[c]||(/alquiler|arrend/.test(sinTildes(t.cat+' '+t.desc))?3:1),i=[f.slice(0,7),t.proveedor,q].join('|');
    (k[i]=k[i]||{m:f.slice(0,7),n:t.proveedor||'',ced:((l.provDatos||{})[t.proveedor]||{}).cedula||'',t:q,v:0}).v+=txCRC(t);
  });
  return Object.keys(k).sort().map(function(i){return k[i];});
}
function tabla270(l){
  var no='<span class="asi-bajo">falta</span>';
  return tabla(['Mes','Persona','Cédula','Tipo','Monto'],l.map(function(x){return [mesTxt(fechaLocal(x.m+'-01')),x.n?lk('tercero',x.n,x.n):no,esc(x.ced)||no,T270[x.t],colones(x.v)];}).concat([total(['Total','','','',colones(l.reduce(function(s,x){return s+x.v;},0))])]),'i2 i3 i4');
}
// Mismas columnas y orden que la plantilla oficial, con el período adelante.
function hoja270(soc,p){
  var k={},tip=function(c){var d=c.replace(/\D/g,'');return d.length===9?'Cédula de identidad':d.length===10?(d[0]==='1'?'Número de Identificación Tributario Especial':'Cédula jurídica'):d.length>10?'Documento de Identidad Migratorio para Extranjeros':'';};
  informativa270(soc).forEach(function(x){if(p.desde&&x.m<p.desde.slice(0,7)||x.m>p.hasta.slice(0,7))return;var i=x.m+'|'+x.n,q=k[i]=k[i]||[x.m.replace('-',''),tip(x.ced),x.ced,x.n,0,0,0,0,0,0];q[4+x.t]=Math.round((q[4+x.t]+x.v)*100)/100;});
  return Object.keys(k).map(function(i){return k[i];});
}
function inventarioCierre(L,p){
  var b=CTB.situacion(L,p.hasta),cp=CTB.porProyecto(L,'1-07-01',p.hasta),S=[],nom={},sec=function(t,cab,f){if(f.length)S.push({t:t,cab:cab,f:f});};
  existencias(L.soc).forEach(function(e){nom[sinTildes(e.n).trim()+'|'+sinTildes(e.u).trim()]=e;});
  sec('Efectivo',['Cuenta','','Valor'],[['Efectivo y bancos según libros','',b.efectivo]]);
  sec('Insumos en bodega',['Insumo','Cantidad','Costo unitario','Valor'],Object.keys(L.bodega).filter(function(k){return L.bodega[k].c>0;}).map(function(k){var x=L.bodega[k],e=nom[k];return [e?e.n:k.split('|')[0],cantTxt(x.c)+' '+(e?e.u:k.split('|')[1]),Math.round(x.v/x.c),x.v];}));
  sec('Plantaciones en desarrollo',['Proyecto','Área y plantas','Costo por hectárea','Valor'],Object.keys(cp).filter(function(k){return cp[k];}).map(function(k){var q=todosProy().find(function(x){return String(x.id)===k;});return [q?q.nombre:'Sin proyecto',q?q.ha.toLocaleString('es-CR')+' ha · '+Math.round((q.plantas||0)*q.ha).toLocaleString('es-CR')+' plantas':'',q?Math.round(cp[k]/q.ha):0,cp[k]];}));
  sec('Maquinaria y equipo',['Equipo','Compra y vida útil','Depreciación acumulada','Valor neto'],L.activos.map(function(a){return [a.n,fmtFechaCorta(a.f)+' · '+a.vida+' años',a.dep||0,a.v-(a.dep||0)];}));
  sec('Clientes',['Cliente','Vence','Saldo'],CTB.abiertos(L,'C').map(function(d){return [d.t.proveedor||d.t.desc,fmtFechaCorta(d.vence),d.debe];}));
  sec('Proveedores',['Proveedor','Vence','Saldo'],CTB.abiertos(L,'P').map(function(d){return [d.t.proveedor||d.t.desc,fmtFechaCorta(d.vence),d.debe];}));
  return S;
}
function vLibros(){
  var soc=socConta(),p=perISO(),L=libroDe(soc,p.hasta),c='',v=LIB.lib,cab=filtros(v==='cuentas'||v==='cierre',true)+chips(LIBS,v,'lib');
  if(!L.A.length&&v!=='cuentas')return cab+'<div class="card">'+vacio('Esta sociedad no tiene movimientos hasta esa fecha.')+'</div>';
  if(v==='diario'){
    var en=L.A.filter(function(a){return !p.desde||a.f>=p.desde;}),ms=uniq(en.map(function(a){return a.f.slice(0,7);})),m=ms.indexOf(LIB.mes)!==-1?LIB.mes:ms[ms.length-1],l=en.filter(function(a){return a.f.slice(0,7)===m;});
    c=tarjeta('Libro diario',l.length+(l.length===1?' asiento':' asientos'),(ms.length?'<div class="cb lib-fila"><select class="fi" aria-label="Mes" onchange="LIB.mes=this.value;asiPintar()">'+ms.map(function(x){return '<option value="'+x+'"'+(x===m?' selected':'')+'>'+mesTxt(fechaLocal(x+'-01'))+'</option>';}).join('')+'</select><span class="asi-nota" style="margin:0">Cada registro del panel se convierte solo en su asiento.</span></div>':'')+(l.length?l.map(htmlAsiento).join(''):vacio('Sin asientos en este período.')));
  }else if(v==='mayor'){
    var cs=CTB.comprobacion(L,null,p.hasta).map(function(x){return x.c;}),k=cs.indexOf(LIB.cta)!==-1?LIB.cta:cs[0],mv=CTB.mayor(L,k,p.desde,p.hasta);
    c=tarjeta('Libro mayor',mv.length+' líneas','<div class="cb lib-fila"><select class="fi" aria-label="Cuenta" onchange="LIB.cta=this.value;asiPintar()">'+cs.map(function(x){return '<option value="'+x+'"'+(x===k?' selected':'')+'>'+x+' '+esc(CTB.nombre(x))+'</option>';}).join('')+'</select></div>'+tablaMayor(mv.slice(-150)));
  }else if(v==='compro'){
    var t=CTB.comprobacion(L,p.desde,p.hasta),D=0,H=0;t.forEach(function(x){D+=x.d;H+=x.h;});
    c=tarjeta('Balance de comprobación',D===H?'✓ cuadra':'✗ no cuadra',tabla(['Cuenta','Saldo inicial','Debe','Haber','Saldo final'],t.map(function(x){return ['<small style="display:inline">'+x.c+'</small> '+lk('cuenta',x.c,CTB.nombre(x.c)),cl(x.ini),cl(x.d),cl(x.h),cl(x.fin)];}).concat([total(['Total','',cl(D),cl(H),''])]))+nota('Los saldos entre paréntesis son acreedores: pasivos, patrimonio e ingresos.'));
  }else if(v==='compras'){
    var cv=comprasVentas(L,p),falta=cv.filter(function(x){return !x.fact||!x.ced;}).length;
    [[true,'Ventas'],[false,'Compras']].forEach(function(g){
      var l=cv.filter(function(x){return x.v===g[0];}),S=function(k){return l.reduce(function(s,x){return s+x[k];},0);};
      c+=tarjeta('Registro de '+g[1].toLowerCase(),l.length+(l.length===1?' comprobante':' comprobantes'),l.length?tabla(['Fecha',g[0]?'Cliente':'Proveedor','Cédula','Factura','Sin IVA','Tarifa','IVA','Total'],l.map(function(x){return [lk('mov',x.id,fmtFechaCorta(x.f)),x.n?lk('tercero',x.n,x.n):'—',esc(x.ced)||'<span class="asi-bajo">falta</span>',esc(x.fact.slice(-10))||'<span class="asi-bajo">falta</span>',cl(x.base),x.fact||x.iva?x.tar+' %':'—',x.fact||x.iva?cl(x.iva):'—',cl(x.tot)];}).concat([total(['Total','','','',cl(S('base')),'',cl(S('iva')),cl(S('tot'))])]),'i2 i3 i4'):vacio('Sin '+g[1].toLowerCase()+' en este período.'));
    });
    if(falta)c+='<div class="card">'+nota(falta+' de '+cv.length+' comprobantes no tienen factura o cédula. La factura se pone corrigiendo el movimiento; la cédula, en la ficha del proveedor.')+'</div>';
  }else if(v==='inventarios'){
    c=inventarioCierre(L,p).map(function(s){return tarjeta(s.t,'al '+fmtFechaCorta(p.hasta),tabla(s.cab,s.f.map(function(f){return f.map(function(x){return typeof x==='number'?cl(x):esc(x);});})));}).join('');
  }else if(v==='cuentas')c=vCuentasMapa(soc);
  else c=vCierre(soc);
  return cab+c;
}
function tablaMayor(mv){
  return mv.length?tabla(['Fecha','Detalle','Debe','Haber','Saldo'],mv.slice().reverse().map(function(x){return [fmtFechaCorta(x.a.f)+'<small>'+x.a.n+'</small>',(x.a.doc&&x.a.doc.k==='tx'?lk('mov',x.a.doc.id,x.a.g):esc(x.a.g))+(x.p?'<small>'+esc(nomProy(x.p))+'</small>':''),x.v>0?cl(x.v):'',x.v<0?cl(-x.v):'',cl(x.s)];}),'i2'):vacio('Sin movimientos en este período.');
}
// A qué cuenta va cada categoría: automático, y se puede cambiar.
function vCuentasMapa(soc){
  var l=listas(),cc=l.cuentaCat||{},ad=soyAdmin(),conf={aliasCat:l.aliasCat},act=libroDe(soc,isoLocal()).activos;
  return tarjeta('Categorías y su cuenta contable','',tabla(['Categoría','Tipo','Cuenta'],categorias().map(function(c){
      var t=c.n==='Aporte de socios'?'Ingreso':c.t,a=CTB.cuentaDe(c.n,t,conf,true),b=CTB.cuentaDe(c.n,t,conf,false),au='Automático: '+(a===b?CTB.nombre(a):CTB.nombre(a)+' (sin proyecto: '+CTB.nombre(b)+')');
      return [lk('categoria',c.n,c.n),t,ad?'<select class="fi lib-sel" aria-label="Cuenta de '+esc(c.n)+'" data-c="'+esc(c.n)+'" onchange="asiCuentaCat(this.dataset.c,this.value)"><option value="">'+esc(au)+'</option>'+CTB.DESTINOS[t].map(function(d){return '<option value="'+d[0]+'"'+(cc[c.n]===d[0]?' selected':'')+'>'+esc(d[1])+'</option>';}).join('')+'</select>':esc(cc[c.n]?CTB.nombre(cc[c.n]):au)];}),'i2 i3')+
      nota('Lo que lleva proyecto se acumula como costo de ese cultivo hasta la cosecha. Solo hace falta cambiar algo si el contador lo pide.'))+
    (act.length?tarjeta('Equipo que se deprecia','',tabla(['Equipo','Compra','Costo','Vida útil en años','Valor neto'],act.map(function(a){return [lk('mov',a.id,a.n),fmtFechaCorta(a.f),cl(a.v),ad?'<input class="fi asi-mini" type="number" min="1" max="50" value="'+a.vida+'" aria-label="Vida útil de '+esc(a.n)+'" onchange="asiVida('+(+a.id)+',this.value)">':a.vida,cl(a.v-(a.dep||0))];}))):'')+
    (ad?tarjeta('Asiento de ajuste','para el contador','<div class="cb"><div class="asi-form"><div class="field"><label>Fecha</label><input class="fi" type="date" id="aj-f" value="'+isoLocal()+'"></div><div class="field"><label>Monto en ₡</label><input class="fi" type="number" min="0" step="0.01" id="aj-m"></div>'+['Debe','Haber'].map(function(x,i){return '<div class="field"><label>'+x+'</label><select class="fi" id="aj-'+i+'"><option value=""></option>'+CTB.CUENTAS.map(function(c){return '<option value="'+c[0]+'">'+c[0]+' '+esc(c[1])+'</option>';}).join('')+'</select></div>';}).join('')+'<div class="field"><label>Detalle</label><input class="fi" id="aj-d" placeholder="Ej: capital social inscrito"></div><button class="btn btn-ghost" onclick="asiAjuste(this)">Registrar ajuste</button></div><p class="asi-nota" style="margin:10px 0 0">Para saldos iniciales, capital social inscrito o correcciones. El resto se registra en Movimientos.</p></div>'):'')+
    tarjeta('Catálogo de cuentas',CTB.CUENTAS.length+' cuentas',tabla(['Código','Cuenta'],CTB.CUENTAS.map(function(c){return [c[0],lk('cuenta',c[0],c[1])];}),'i2 cod'));
}
function catCerrada(cat){return APP.tx.some(function(t){return t.cat===cat&&cerradoEn(socDe(t),t.fecha);});}
function asiCuentaCat(cat,v){
  if(catCerrada(cat)){toast('⚠ Esa categoría ya se usó en un período cerrado. Reabrilo antes de cambiarle la cuenta.',true);asiPintar();return;}
  document.activeElement.blur();cambiarListas(function(l){l.cuentaCat=l.cuentaCat||{};if(v)l.cuentaCat[cat]=v;else delete l.cuentaCat[cat];},'Cuenta actualizada');
}
function asiVida(id,v){
  var n=Math.round(parseFloat(v)||0),t=APP.tx.find(function(x){return x.id===id;}),cer=t&&cerradoEn(socDe(t),t.fecha);if(n<1)return;
  if(cer){toast('⚠ No se cambió: '+avisoCerrado(cer),true);asiPintar();return;}
  document.activeElement.blur();cambiarListas(function(l){l.activos=l.activos||{};l.activos[id]={vida:n};},'Vida útil guardada');
}

// Lo que va a quedar en los libros, mientras se llena el formulario de Movimientos.
var QUE_HACE=[[/^1-07/,'Se acumula como costo del cultivo y pasa a resultados cuando se venda la fruta.'],[/^1-06/,'Es equipo: su costo se reparte en 10 años.'],[/^3-01/,'Es capital de un socio: no es ingreso ni deuda de la sociedad.'],[/^2-05/,'Es un préstamo de la sociedad: no es ingreso ni gasto.'],[/^2-03/,'Paga un impuesto que ya estaba registrado.'],[/^4/,'Suma a los ingresos del período.'],[/^5-05-99/,'Es gasto del período y no rebaja el impuesto de renta.'],[/^5/,'Es gasto del período.']];
function vistaAsiento(t,crc){
  var soc=socDe(t),l=listas(),f={};if(!soc||!(crc>0)||!t.cat&&t.tipo!=='Aporte')return '';
  f[soc]=regimen(soc);
  var a=CTB.libro({soc:soc,corte:t.fecha,tx:[t],inv:[],proy:todosProy(),socDe:function(){return soc;},menor:FIS.activoMenor(+t.fecha.slice(0,4)),conf:{cuentaCat:l.cuentaCat,aliasCat:l.aliasCat,fin:l.fin,fiscal:f},
    crc:function(){return crc;},esperado:function(){return 0;},cosecha:function(p){var d=calcFechaCosechaEstimada(p);return d?isoLocal(d):'';}}).A[0];
  if(!a)return '';
  var pr=a.l.find(function(x){return !/^1-0[125]|^2-01/.test(x.c);})||a.l[0],q=QUE_HACE.find(function(x){return x[0].test(pr.c);});
  return (q?q[1]:'')+'<br><small>En los libros: '+a.l.map(function(x){return (x.v>0?'debe ':'haber ')+esc(CTB.nombre(x.c))+' '+cl(Math.abs(x.v));}).join(' · ')+'</small>';
}

// Guarda un registro contable que no pasa por el formulario de Movimientos (pagos, cobros, distribuciones, ajustes).
function guardarConta(o,btn,msg){
  var cer=cerradoEn(o.soc,o.fecha);if(cer){toast('⚠ No se guardó: '+avisoCerrado(cer),true);return Promise.resolve(false);}
  var crc=Math.round(o.crc*100)/100,tx={id:APP.nextId++,projId:o.projId||null,fecha:o.fecha,tipo:o.tipo,cat:o.cat,desc:o.desc,proveedor:o.prov||'',socio:o.socio||'',cosecha:'',monto:Math.round(crc/TC_MERCADO*100)/100,
    notas:'[₡'+crc.toLocaleString('es-CR')+' @ ₡'+TC_MERCADO+'/$] ',sociedad:o.soc,factura:'',imp:o.imp||0,pago:'',vence:'',ref:o.ref||'',creadoPor:usuarioActual?usuarioActual.nombre:''};
  if(btn)btn.disabled=true;APP.tx.unshift(tx);
  return subirTx(tx).then(function(r){
    if(btn)btn.disabled=false;
    toast(r.ok?'✅ '+msg:'⚠ Quedó guardado en este equipo ('+r.mensaje+'). Se sube solo cuando se pueda.',!r.ok);
    LIB.pagar=null;asiPintar();return true;
  });
}
function asiAjuste(b){
  var v=function(i){return document.getElementById('aj-'+i).value.trim();},m=parseFloat(v('m'));
  if(!v('f')||!(m>0)||!v('0')||!v('1')||v('0')===v('1')||!v('d')){toast('⚠ Poné fecha, monto, detalle y dos cuentas distintas',true);return;}
  if(confirm('Ajuste por '+colones(m)+'\n\nDebe: '+CTB.nombre(v('0'))+'\nHaber: '+CTB.nombre(v('1'))+'\n\n¿Registrarlo?'))guardarConta({soc:socConta(),fecha:v('f'),tipo:'Ajuste',cat:v('0')+'>'+v('1'),desc:v('d'),crc:m},b,'Ajuste registrado');
}

// ── Cierre de períodos ──
function vCierre(soc){
  var tod=((listas().cierres||{})[soc]||[]).slice().sort(function(a,b){return a.hasta<b.hasta?1:-1;}),act=cierresDe(soc),ult=act.length?act[act.length-1].hasta:'',h=isoLocal(),L=libroDe(soc,h),ops=[];
  if(L.A.length)for(var f=CTB.finMes(+L.A[0].f.slice(0,4),+L.A[0].f.slice(5,7));f<h;f=CTB.finMes(+f.slice(0,4),+f.slice(5,7)+1))if(f>ult)ops.push(f);
  return tarjeta('Cierre de períodos','','<div class="cb"><p class="asi-gr2" style="margin-bottom:10px">Cerrar un período congela sus libros: nadie puede agregar, corregir ni borrar movimientos con esa fecha. Es lo que da por bueno el mes y lo que se le entrega al contador.</p>'+
      (soyAdmin()&&ops.length?'<div class="lib-fila"><select class="fi" id="ci-f" aria-label="Cerrar hasta">'+ops.reverse().map(function(x){return '<option value="'+x+'">Hasta el '+fmtFechaCorta(x)+'</option>';}).join('')+'</select><button class="btn btn-primary" onclick="cerrarPeriodo(document.getElementById(\'ci-f\').value)">Cerrar período</button></div>':ops.length?'<p class="asi-nota" style="margin:0">Lo cierra el administrador.</p>':'<p class="asi-nota" style="margin:0">No hay meses terminados por cerrar.</p>')+'</div>')+
    tarjeta('Cierres',tod.length?String(tod.length):'',tod.length?tod.map(function(c){
      var v=c.reab?null:CTB.verificarCierre(libroDe(soc,c.hasta),c);
      return '<div class="asi-ag"><time>'+fmtFechaCorta(c.hasta)+'</time><div><b>'+(c.reab?'Reabierto por '+esc(c.reab):v.ok?'✓ Cerrado, sin cambios':'⚠ Algo cambió después de cerrar'+(c.meses&&v.meses.length?': '+v.meses.map(function(m){return mesTxt(fechaLocal(m+'-01'));}).join(', '):''))+'</b><small>'+c.n+' asientos por '+colones(c.debe)+' · lo cerró '+esc(c.por)+' el '+fmtFechaCorta(c.en)+' · huella '+esc(c.huella.slice(0,12))+'</small></div>'+(soyAdmin()&&!c.reab?'<button class="btn btn-ghost btn-sm" data-f="'+c.hasta+'" onclick="reabrirPeriodo(this.dataset.f)">Reabrir</button>':'')+'</div>';}).join('')+nota('La huella es un código calculado con todos los asientos. Si algo se cambia por fuera del panel, deja de coincidir y se avisa acá.'):vacio('Todavía no se ha cerrado ningún período.'));
}
function cerrarPeriodo(hasta){
  var soc=socConta(),pend=APP.tx.filter(function(t){return t.pend&&socDe(t)===soc&&isoLocal(t.fecha)<=hasta;}).length;
  if(pend){toast('⚠ Hay '+pend+' sin subir en ese período. Subilos antes de cerrar.',true);return;}
  var c={hasta:hasta,tc:TC_MERCADO,esp:{}};todosProy().forEach(function(p){if(p.sociedad===soc)c.esp[p.id]=Math.round(calcIngreso(p)*TC_MERCADO);});
  // La huella se calcula ya con el cierre puesto, igual que se va a revisar después.
  var L=libroDe(soc,hasta,c),r=CTB.resumenCierre(L,hasta),b=CTB.situacion(L,hasta),mal=CTB.revisar(L,null,hasta).filter(function(x){return !x[1];});
  if(mal.length){toast('⚠ No se cerró: '+mal[0][0].toLowerCase()+' no se cumple',true);return;}
  if(!confirm('Cerrar los libros de '+socNombre(soc)+' hasta el '+fmtFechaCorta(hasta)+'.\n\n'+r.n+' asientos por '+cl(r.debe)+(b.identificar>0?'\n\nOjo: hay '+cl(b.identificar)+' en fondos por identificar (aportes sin anotar).':'')+'\n\n¿Cerrar?'))return;
  Object.assign(c,{n:r.n,debe:Math.round(r.debe/100),meses:r.meses,huella:r.huella,por:usuarioActual.nombre,en:new Date().toISOString()});
  cambiarListas(function(l){l.cierres=l.cierres||{};l.cierres[soc]=(l.cierres[soc]||[]).map(function(x){delete x.meses;return x;}).concat(c);},'Período cerrado hasta el '+fmtFechaCorta(hasta));
}
function reabrirPeriodo(hasta){
  var soc=socConta();if(!confirm('Reabrir los libros desde el cierre del '+fmtFechaCorta(hasta)+'. Los cierres posteriores también se reabren.\n\n¿Seguir?'))return;
  cambiarListas(function(l){((l.cierres||{})[soc]||[]).forEach(function(c){if(!c.reab&&c.hasta>=hasta)c.reab=usuarioActual.nombre+', '+fmtFechaCorta(isoLocal());});},'Período reabierto');
}

// ── POR PAGAR Y COBRAR ──
function vCuentas(){
  var soc=socConta(),h=isoLocal(),L=libroDe(soc,h),P=CTB.abiertos(L,'P'),C=CTB.abiertos(L,'C'),b=CTB.situacion(L,h),S=function(l,f){return l.filter(f||Boolean).reduce(function(s,x){return s+x.debe;},0);},ven=function(d){return d.vence<h;},disp=b.acumuladas+b.distribuidas+b.periodo;
  var lista=function(l,co){
    return l.length?l.map(function(d){
      var dias=-diasA(fechaLocal(d.vence)),ab=LIB.pagar===String(d.t.id);
      return '<div class="asi-ag"><time>'+fmtFechaCorta(d.vence)+'</time><div><b>'+lk('mov',d.t.id,d.t.proveedor||d.t.desc)+' · '+cl(d.debe)+'</b><small>'+esc([d.t.factura&&'Factura '+d.t.factura,d.t.desc,d.pag?'abonado '+cl(d.pag)+' de '+cl(d.tot):''].filter(Boolean).join(' · '))+'</small>'+(dias>0?'<small class="asi-bajo">venció hace '+dias+(dias===1?' día':' días')+'</small>':'')+
        (ab?'<div class="asi-form" style="margin-top:10px"><div class="field"><label>Fecha</label><input class="fi" type="date" id="pg-f" value="'+h+'"></div><div class="field"><label>Monto en ₡</label><input class="fi" type="number" min="0" step="0.01" id="pg-m" value="'+d.debe/100+'"></div><button class="btn btn-primary" onclick="asiPago('+(+d.t.id)+',this)">Guardar</button><button class="btn btn-ghost" onclick="LIB.pagar=null;asiPintar()">Cancelar</button></div>':'')+
        '</div>'+(ab?'':'<button class="btn btn-ghost btn-sm" onclick="LIB.pagar=\''+(+d.t.id)+'\';asiPintar()">'+(co?'Registrar cobro':'Registrar pago')+'</button>')+'</div>';}).join(''):vacio(co?'Nadie debe nada: las ventas registradas ya se cobraron.':'No hay facturas a crédito pendientes.');
  };
  var ant=function(l){var g=[['Sin vencer',function(d){return d>=0;}],['1 a 30 días',function(d){return d<0&&d>=-30;}],['31 a 60 días',function(d){return d<-30&&d>=-60;}],['Más de 60 días',function(d){return d<-60;}]];return g.map(function(x){return [x[0],S(l,function(d){return x[1](diasA(fechaLocal(d.vence)));})];});};
  var imp=[['2-03-01','IVA','Pago de IVA'],['2-03-02','Impuesto sobre la renta','Impuesto sobre la renta'],['2-03-03','Retenciones','Retenciones por pagar']].map(function(x){return x.concat(-((CTB.sumas(L)[x[0]]||{}).fin||0));}).filter(function(x){return x[3]>0;});
  return filtros(true,true)+kpis([['Por pagar',cl(S(P)),P.length+(P.length===1?' factura':' facturas')],['Vencido',cl(S(P,ven)),S(P,ven)?'pagos atrasados':'nada atrasado'],['Por cobrar',cl(S(C)),C.length+(C.length===1?' venta':' ventas')],['Utilidades por distribuir',cl(Math.max(0,disp)),'según libros']])+
    tarjeta('Por pagar a proveedores','',lista(P)+(P.length?'<div class="cb">'+ant(P).map(function(x){return '<div class="soc-lin"><span>'+x[0]+'</span><b>'+cl(x[1])+'</b></div>';}).join('')+'</div>':nota('Una factura entra acá cuando al registrarla se pone «quedó a crédito».')))+
    tarjeta('Por cobrar a clientes','',lista(C,true))+
    (imp.length?tarjeta('Por pagar a Hacienda','según libros',imp.map(function(x){return '<div class="asi-ag"><time>'+x[0]+'</time><div><b>'+x[1]+' · '+cl(x[3])+'</b><small>'+(x[0]==='2-03-02'?'Se paga con la declaración anual.':x[0]==='2-03-01'?'IVA de ventas todavía sin compensar con el de compras.':'Se declara en los primeros 15 días del mes siguiente.')+'</small></div>'+(soyAdmin()?'<button class="btn btn-ghost btn-sm" onclick="asiPagoImp(\''+x[0]+'\',\''+x[2]+'\','+x[3]/100+')">Registrar pago</button>':'')+'</div>';}).join('')):'')+
    (soyAdmin()?tarjeta('Distribuir utilidades a un socio','','<div class="cb"><div class="asi-form"><div class="field"><label>Socio</label><select class="fi" id="di-s">'+sociosDe(soc).map(function(n){return '<option>'+esc(n)+'</option>';}).join('')+'</select></div><div class="field"><label>Fecha</label><input class="fi" type="date" id="di-f" value="'+h+'"></div><div class="field"><label>Monto bruto en ₡</label><input class="fi" type="number" min="0" id="di-m"></div><button class="btn btn-ghost" onclick="asiDistribuir('+Math.max(0,disp)+',this)">Registrar</button></div><p class="asi-nota" style="margin:10px 0 0">Se retiene el '+FIS.RETENCION*100+' % (Ley de Renta, art. 18) y solo se reparten utilidades de un balance aprobado en asamblea (Código de Comercio, art. 27). Devolver un aporte de capital no es distribuir utilidades.</p></div>'):'');
}
function asiPago(id,b){
  var f=document.getElementById('pg-f').value,m=parseFloat(document.getElementById('pg-m').value),t=APP.tx.find(function(x){return x.id===id;}),d=t&&libroDe(socDe(t),isoLocal()).docs[id];
  if(!d||!f||!(m>0)){toast('⚠ Poné fecha y monto',true);return;}
  if(t.pend){toast('⚠ Esa factura todavía no se ha subido. Probá con conexión.',true);return;}
  if(f<isoLocal(t.fecha)){toast('⚠ El pago no puede ser antes de la factura ('+fmtFechaCorta(t.fecha)+')',true);return;}
  if(Math.round(m*100)>d.tot-d.pag){toast('⚠ Solo se deben '+cl(d.tot-d.pag),true);return;}
  var co=t.tipo==='Ingreso';guardarConta({soc:socDe(t),projId:t.projId,fecha:f,tipo:co?'Cobro':'Pago',cat:co?'Cobro a cliente':'Pago a proveedor',desc:(co?'Cobro':'Pago')+(t.factura?' de factura '+t.factura:': '+t.desc),prov:t.proveedor,crc:m,ref:id},b,co?'Cobro registrado':'Pago registrado');
}
function asiPagoImp(cta,cat,debe){
  var v=prompt('Monto pagado a Hacienda, en ₡:',Math.round(debe));if(v==null)return;
  var m=numCR(v);if(!(m>0)){toast('⚠ Poné un monto válido',true);return;}
  guardarConta({soc:socConta(),fecha:isoLocal(),tipo:'Ajuste',cat:cta+'>1-01-02',desc:cat,prov:'Ministerio de Hacienda',crc:m},null,'Pago registrado');
}
function asiDistribuir(disp,b){
  var s=document.getElementById('di-s').value,f=document.getElementById('di-f').value,m=parseFloat(document.getElementById('di-m').value);
  if(!s||!f||!(m>0)){toast('⚠ Poné socio, fecha y monto',true);return;}
  if(Math.round(m*100)>disp){toast('⚠ Según libros hay '+cl(disp)+' de utilidades para distribuir',true);return;}
  var r=Math.round(m*FIS.RETENCION*100)/100;
  if(confirm('Distribución a '+s+'\n\nMonto bruto: '+colones(m)+'\nRetención 15 %: '+colones(r)+'\nRecibe: '+colones(m-r)+'\n\n¿Registrarla?'))guardarConta({soc:socConta(),fecha:f,tipo:'Distribución',cat:'Distribución de utilidades',desc:'Distribución de utilidades',socio:s,crc:m,imp:r},b,'Distribución registrada');
}

// ── IMPUESTOS ──
function obligacionesDe(soc,dias,atras){
  var h=isoLocal(),L=libroDe(soc,h),r=regimen(soc),m={iva:{},renta:{},bruta:{}},ok=listas().obl||{},ret=[];
  FIS.declaracionesIVA(L,r.iva,h).forEach(function(q){m.iva[q.id]=q.pagar/100;});
  Object.keys(L.fiscal).forEach(function(y){m.renta[y]=L.fiscal[y].imp/100;m.bruta[y]=L.fiscal[y].ing/100;});
  rentaForecast(soc).forEach(function(x){if(x.y>=+h.slice(0,4))m.renta[x.y]=Math.max(m.renta[x.y]||0,x.imp);});
  L.A.forEach(function(a){a.l.forEach(function(l){if(l.c==='2-03-03'&&l.v<0)ret.push({id:a.doc?a.doc.id:a.n,f:a.f,monto:-l.v/100});});});
  return FIS.obligaciones({iva:r.iva,pympa:r.pympa,planilla:r.planilla,retenciones:ret,sinFactura:uniq(informativa270(soc).map(function(x){return x.m;}))},isoLocal(masDias(hoyD(),-(atras||0))),isoLocal(masDias(hoyD(),dias)),m).map(function(o){o.soc=soc;o.k=soc+'|'+o.id;o.ok=ok[o.k];o.d=diasA(fechaLocal(o.f));return o;}).filter(function(o){return o.d>=0||r.desde&&o.f>=r.desde;});
}
function htmlObl(o){
  var est=o.ok?'✓ Presentada por '+o.ok.por+' el '+fmtFechaCorta(o.ok.en):o.d<0?'venció hace '+-o.d+' días':o.d===0?'es hoy':'faltan '+o.d+(o.d===1?' día':' días');
  return '<div class="asi-ag"><time>'+fmtFechaCorta(o.f)+'<br><span class="'+(!o.ok&&o.d<=10?'asi-bajo':'')+'">'+(o.ok?'':est)+'</span></time><div><b>'+lk('obligacion',o.k,o.n)+(o.monto!=null?' · '+(o.monto?colones(o.monto)+' estimado':'₡0'):'')+'</b><small>'+(/^\d+$/.test(o.form)?'Formulario '+o.form+'. ':'')+o.que+'</small>'+(o.ok?'<small>'+esc(est)+'</small>':'')+'</div>'+(soyAdmin()&&o.form?'<button class="btn btn-ghost btn-sm" data-k="'+esc(o.k)+'" onclick="asiObl(this.dataset.k)">'+(o.ok?'Desmarcar':'Ya se presentó')+'</button>':'')+'</div>';
}
function asiObl(k){cambiarListas(function(l){l.obl=l.obl||{};if(l.obl[k])delete l.obl[k];else l.obl[k]={en:isoLocal(),por:usuarioActual.nombre};},'Calendario actualizado');}
function asiFiscal(){
  var soc=socConta(),v=function(i){return document.getElementById('fi-'+i).value.trim();},n={iva:v('iva'),pympa:v('pympa'),cedula:v('cedula'),inscrita:v('inscrita'),planilla:document.getElementById('fi-pl').checked};
  // El régimen decide cada cuánto se liquida el IVA: cambiarlo movería los asientos de un período cerrado.
  if(n.iva&&n.iva!==regimen(soc).iva&&cierresDe(soc).length){toast('⚠ Hay períodos cerrados. Reabrilos en Libros → Cierre antes de cambiar el régimen.',true);return;}
  cambiarListas(function(l){l.fiscal=l.fiscal||{};n.desde=(l.fiscal[soc]||{}).desde||isoLocal();l.fiscal[soc]=n;},'Datos fiscales guardados');
}
function tablaTramos(base,y,bruta){
  var r=FIS.tramos(y),a=0,f=[];
  if(bruta>r.umbral)return tabla(['Tramo','Tarifa','Impuesto'],[['Ingresos brutos sobre '+colones(r.umbral),'30 %',colones(base*.3)]]);
  r.t.forEach(function(t){if(base>a)f.push([(a?'De '+colones(a):'Hasta')+(t[0]===Infinity?' en adelante':(a?' a ':' ')+colones(t[0])),t[1]*100+' %',colones((Math.min(base,t[0])-a)*t[1])]);a=t[0];});
  return f.length?tabla(['Tramo','Tarifa','Impuesto'],f.concat([total(['Impuesto','',colones(FIS.renta(base,bruta,y))])])):'';
}
function vImpuestos(){
  var soc=socConta(),h=isoLocal(),y=+h.slice(0,4),L=libroDe(soc,h),r=regimen(soc),o=obligacionesDe(soc,400,90),fx=L.fiscal[y]||{antes:0,noDed:0,perdidas:0,base:0,imp:0,queda:0},rf=rentaForecast(soc),dec=FIS.declaracionesIVA(L,r.iva,h).slice(-6).reverse(),pr=o.filter(function(x){return !x.ok&&x.d>=0;}),sig=pr[0];
  var ult=rf.find(function(x){return x.y>=y;}),inf=informativa270(soc),sin=gastosDe(movs({soc:soc})).filter(function(t){return !t.factura;}),fav=L.A.length?(CTB.sumas(L)['1-05-01']||{}).fin||0:0;
  return filtros(true,true)+(r.falta?'<div class="card"><div class="asi-av n0" style="border:none"><em>Confirmar</em><div><b>Falta el régimen de IVA de '+esc(socNombre(soc))+'</b><p>Mientras tanto el calendario usa el régimen general, que declara cada mes. Si está en el Régimen Especial Agropecuario, declara cada cuatro meses. Se ve en el Registro Único Tributario, en TRIBU-CR.</p></div></div></div>':'')+
    kpis([['Próximo vencimiento',sig?fmtFechaCorta(sig.f):'—',sig?sig.n:''],['Renta proyectada '+(ult?ult.y:y),colones(ult?ult.imp:fx.imp/100),ult?'sobre la cosecha de ese año':'del año'],['IVA a favor',cl(fav),'crédito de compras con factura'],['Gastos sin factura',colones(suma(sin)),ult&&ult.imp>ult.impCon?'cuestan '+colones(ult.imp-ult.impCon)+' más de renta':sin.length+' registros']])+
    tarjeta('Calendario de obligaciones','próximos 12 meses',o.length?o.slice(0,LIB.todas?99:8).map(htmlObl).join('')+(o.length>8?'<div class="cb"><button class="btn btn-ghost btn-sm" onclick="LIB.todas=!LIB.todas;asiPintar()">'+(LIB.todas?'Ver menos':'Ver las '+o.length)+'</button></div>':''):vacio('Sin obligaciones.'))+
    rf.map(function(x){return tarjeta('Impuesto sobre la renta proyectado '+x.y,'forecast','<div class="cb">'+[['Ingresos de la cosecha',x.ing],['Costos proyectados',-x.costo-x.gen],['Utilidad proyectada',x.util],['Gastos sin factura (no deducibles)',x.sin],['Base imponible',x.base]].map(function(f,i){return '<div class="soc-lin'+(i===2||i===4?' total':'')+'"><span>'+f[0]+'</span><b>'+cl(f[1]*100)+'</b></div>';}).join('')+'</div>'+tablaTramos(x.base,x.y,x.ing)+nota('Se paga una sola vez, a más tardar el '+fmtFechaCorta(FIS.habil(x.y+1+'-03-15'))+'. Tramos del '+FIS.tramos(x.y).d+(FIS.vigente(x.y)?'.':'; los de '+x.y+' salen en diciembre anterior.')+(x.imp>x.impCon?' Con factura en todos los gastos serían '+colones(x.impCon)+'.':'')));}).join('')+
    tarjeta('Conciliación fiscal '+y,'a hoy','<div class="cb">'+[['Utilidad contable antes de impuesto',fx.antes],['Más: gastos no deducibles',fx.noDed],['Menos: pérdidas de años anteriores',-fx.perdidas],['Base imponible',fx.base],['Impuesto',fx.imp]].map(function(f,i){return '<div class="soc-lin'+(i>2?' total':'')+'"><span>'+f[0]+'</span><b>'+cl(f[1])+'</b></div>';}).join('')+(fx.queda?'<p class="asi-nota" style="margin:10px 0 0">La pérdida de '+cl(fx.queda)+' se puede rebajar de las utilidades de los próximos 5 años.</p>':'')+'</div>')+
    tarjeta('IVA por período',r.iva==='rea'?'cada cuatro meses':r.iva==='no'?'no declara':'cada mes',dec.length?tabla(['Período','IVA de ventas','IVA de compras','Saldo anterior','Por pagar','A favor','Vence'],dec.map(function(q){return [q.n||mesTxt(fechaLocal(q.desde)),cl(q.deb),cl(q.cre),cl(q.antes),cl(q.pagar),cl(q.favor),fmtFechaCorta(q.vence)];}))+nota('El IVA de compras solo cuenta si el gasto tiene número de factura y su IVA anotado.'):vacio('Sin períodos.'))+
    (inf.length?tarjeta('Operaciones sin factura electrónica','para la declaración 270',tabla270(inf)+nota('Es el detalle que pide la declaración informativa 270, mes por mes. Si alguna sí tiene factura, anotá el número en el movimiento y sale de la lista.'+(r.inscrita?'':' Si la sociedad se inscribió en Hacienda después de esas fechas, poné la fecha en Datos fiscales y esos meses salen.'))):'')+
    (soyAdmin()?tarjeta('Datos fiscales de la sociedad','','<div class="cb"><div class="asi-form"><div class="field"><label>Régimen de IVA</label><select class="fi" id="fi-iva"><option value=""'+(r.falta?' selected':'')+'>Sin confirmar</option>'+[['rea','Especial Agropecuario (cuatrimestral)'],['mensual','General (mensual)'],['no','No declara IVA']].map(function(x){return '<option value="'+x[0]+'"'+(!r.falta&&r.iva===x[0]?' selected':'')+'>'+x[1]+'</option>';}).join('')+'</select></div><div class="field"><label>Vence el carné PYMPA</label><input class="fi" type="date" id="fi-pympa" value="'+esc(r.pympa)+'"></div><div class="field"><label>Cédula jurídica</label><input class="fi" id="fi-cedula" value="'+esc(r.cedula)+'" placeholder="Opcional"></div><div class="field"><label>Inscrita en Hacienda desde</label><input class="fi" type="date" id="fi-inscrita" value="'+esc(r.inscrita)+'"></div><label class="asi-chk"><input type="checkbox" id="fi-pl"'+(r.planilla?' checked':'')+'> Tiene planilla en la CCSS</label><button class="btn btn-primary" onclick="asiFiscal()">Guardar</button></div></div>'):'')+
    tarjeta('Base legal','','<div class="cb">'+FIS.FUENTES.map(function(f){return '<div class="soc-lin"><span>'+f[0]+'</span><a href="'+f[2]+'" target="_blank" rel="noopener">'+f[1]+'</a></div>';}).join('')+'<p class="asi-nota" style="margin:10px 0 0">El panel calcula y recuerda. La declaración la presenta el contador o el representante en TRIBU-CR.</p></div>');
}

// ── Salud financiera y calidad de los datos (Resumen) ──
function salud(soc){
  var L=libroDe(soc,isoLocal()),b=CTB.situacion(L,isoLocal()),xs=lotesDe(soc).map(forecastLote),i=xs.reduce(function(s,x){return s+x.ingreso;},0),c=xs.reduce(function(s,x){return s+x.costo;},0),fl=flujo(soc),pc=function(v){return Math.round(v*100)+' %';},r=[];
  var N=function(v,bien,mal,inv){return v==null?3:inv?(v<bien?0:v<=mal?1:2):(v>bien?0:v>=mal?1:2);},A=function(area,n,v,t,q){r.push({a:area,n:n,v:v,t:t,q:q});};
  var rc=b.pasCorr>0?b.actCorr/b.pasCorr:null,de=b.activo>0?b.pasivo/b.activo:null,mg=i>0?(i-c)/i:null,ef=i>0?c/i:null,cb=fl&&fl.antes>0?b.efectivo/100/fl.antes:null;
  if(!L.A.length)return r;
  // Con aportes sin anotar no se sabe cuánto se debe de verdad: mejor decirlo que dar un número.
  if(b.identificar>b.activo*.05)['Liquidez','Solvencia'].forEach(function(x){A(x,3,'—','Falta anotar quién puso '+cl(b.identificar)+'. Con eso se sabe cuánto se debe.','');});
  else{
    A('Liquidez',rc==null?0:N(rc,2,1),rc==null?'sin deudas':rc.toLocaleString('es-CR',{maximumFractionDigits:1}),'Activo corriente por cada colón que se debe a corto plazo.','fuerte arriba de 2, débil abajo de 1');
    A('Solvencia',N(de,.3,.6,true),de==null?'—':pc(de),'Parte del activo que se debe.','fuerte abajo de 30 %, débil arriba de 60 %');
  }
  A('Rentabilidad',N(mg,.4,.2),mg==null?'—':pc(mg),'Utilidad proyectada sobre los ingresos, antes de renta.','fuerte arriba de 40 %, débil abajo de 20 %');
  A('Eficiencia',N(ef,.6,.8,true),ef==null?'—':pc(ef),'Costo por cada colón de venta proyectada.','fuerte abajo de 60 %, débil arriba de 80 %');
  A('Capital de trabajo',N(cb,1,.5),cb==null?'—':pc(cb),'Efectivo en libros frente a lo que falta gastar antes de cosechar.','fuerte si cubre todo, débil si cubre menos de la mitad');
  return r;
}
var SAL_T=['✓ Fuerte','● Estable','▲ Débil','— Sin dato'];
function calidad(soc){
  var g=gastosDe(movs({soc:soc})),n=g.length,P=function(f){return {n:g.filter(f).length,v:suma(g.filter(f)),t:n};};
  return {n:n,v:suma(g),fact:P(function(t){return t.factura;}),prov:P(function(t){return t.proveedor;}),iva:P(function(t){return t.imp>0;}),proy:P(function(t){return t.projId;}),
    ult:movs({soc:soc}).reduce(function(m,t){var f=isoLocal(t.fecha);return f>m?f:m;},'')};
}
// Avisos contables: mismo formato que avisos() de asistente.js.
function avisosConta(soc){
  var a=[],h=isoLocal(),L=libroDe(soc,h),r=regimen(soc),add=function(n,t,d,b){a.push({n:n,t:t,d:d||'',b:b});},ver=function(v,k,x){return "ASI.soc='"+soc+"';"+(k?'LIB.'+k+"='"+x+"';":'')+"asiVer('"+v+"')";};
  if(!L.A.length)return a;
  var b=CTB.situacion(L,h),rf=rentaForecast(soc).find(function(x){return x.y>=+h.slice(0,4);});
  if(r.falta)add(1,'Confirmar el régimen de IVA de '+socNombre(soc),'De eso depende si se declara cada mes o cada cuatro meses.',['Confirmar',ver('impuestos')]);
  obligacionesDe(soc,45,90).forEach(function(o){if(o.ok||!o.form)return;add(o.d<=10?0:1,o.n+(o.monto?' · '+colones(o.monto)+' estimado':''),(o.d<0?'Venció hace '+-o.d+' días':o.d===0?'Vence hoy':'Vence el '+fmtFechaCorta(o.f)+', faltan '+o.d+' días')+'. '+o.que,['Impuestos',ver('impuestos')]);});
  if(b.identificar>0)add(1,'Faltan aportes por anotar: '+cl(b.identificar),'Según los registros, de '+socNombre(soc)+' salió más plata de la que entró. Alguien la puso y no está anotado.',['Ver flujo',ver('estados','est','flujo')]);
  if(rf&&rf.imp-rf.impCon>1000)add(1,'Los gastos sin factura costarían '+colones(rf.imp-rf.impCon)+' más de renta','Hay '+colones(rf.sin)+' sin número de factura en los proyectos que se cosechan en '+rf.y+'. Sin comprobante no rebajan el impuesto.',['Ver',ver('impuestos')]);
  var ve=CTB.abiertos(L,'P').filter(function(d){return d.vence<h;});if(ve.length)add(0,ve.length+(ve.length===1?' factura vencida':' facturas vencidas')+' por pagar: '+cl(ve.reduce(function(s,d){return s+d.debe;},0)),ve.slice(0,3).map(function(d){return d.t.proveedor||d.t.desc;}).join(' · '),['Ver',ver('cuentas')]);
  cierresDe(soc).forEach(function(c){var v=CTB.verificarCierre(libroDe(soc,c.hasta),c);if(!v.ok)add(0,'Cambió algo en un período cerrado','El cierre al '+fmtFechaCorta(c.hasta)+' ya no coincide'+(c.meses&&v.meses.length?': '+v.meses.map(function(m){return mesTxt(fechaLocal(m+'-01'));}).join(', '):'')+'.',['Ver',ver('libros','lib','cierre')]);});
  var vis={};L.alertas.forEach(function(x){if(!vis[x.k]){vis[x.k]=1;add(1,x.t,'',['Ver libros',ver('libros','lib','diario')]);}});
  if(CTB.revisar(L,null,h).some(function(x){return !x[1];}))add(0,'Los libros no cuadran','Hay que revisarlo antes de usar los estados.',['Ver',ver('estados')]);
  return a;
}

// ── Descarga en Excel ──
function hojasLibros(soc,p){
  var L=libroDe(soc,p.hasta),a=anterior(p,L),B=function(f){f.b=true;return f;},cab=function(t){return [B([socNombre(soc)]),B([t]),[perTxt(p)+' · en colones'],[]];},N=function(v){return typeof v==='number'?v/100:v;},adm=soyAdmin();
  var est=function(t,f,c){return cab(t).concat([B([''].concat(c))],f.map(function(x){return x.k==='h'?B([x.t]):x.k==='tot'?B([x.t].concat(x.v.map(N))):[x.t].concat(x.v.map(N));}));},yy=a?[p.hasta.slice(0,4),a.hasta.slice(0,4)]:[p.hasta.slice(0,4)];
  var en=L.A.filter(function(x){return !p.desde||x.f>=p.desde;}),ter=function(l){return l.c==='3-01-02'&&!adm?'':l.t||'';},h=[];
  h.push({n:'Portada',w:[60,30],f:[B([socNombre(soc)]),B(['Estados financieros y libros contables']),[perTxt(p)],['Generado el '+fmtFechaCorta(isoLocal())+' con Costa Piña'],[],B(['Revisión automática'])].concat(CTB.revisar(L,p.desde,p.hasta).map(function(x){return [x[0],x[1]?'Correcto':'Revisar'];}),[[],['Preparados a partir de los registros del panel. Para presentarlos a terceros los firma un contador público autorizado.'],[],['Representante legal: ______________________________'],[],['Contador: ______________________________']])});
  h.push({n:'Resultados',w:[46,18,18],f:est(EST_T.resultados,datResultados(L,p,a),yy)});
  h.push({n:'Situación financiera',w:[46,18,18],f:est(EST_T.situacion,datSituacion(L,p.hasta,a&&a.hasta),yy)});
  h.push({n:'Flujo de efectivo',w:[46,18,18],f:est(EST_T.flujo,datFlujo(L,p,a),yy)});
  h.push({n:'Patrimonio',w:[34,18,18,18,18,18],f:est(EST_T.patrimonio,datPatrimonio(L,p),PAT_CAB)});
  h.push({n:'Notas',w:[90,20,18],f:cab(EST_T.notas).concat(notasEstados(L,p).reduce(function(r,n){return r.concat([B([n.t])],n.x.map(function(x){return [x];}),n.f&&n.f.length?[B(n.cab)].concat(n.f.map(function(f){return f.map(N);})):[],[[]]);},[]))});
  h.push({n:'Diario',w:[12,12,44,12,34,18,20,16,16],f:cab('Libro diario').concat([B(['Asiento','Fecha','Detalle','Cuenta','Nombre','Proyecto','Tercero','Debe','Haber'])],en.reduce(function(r,x){return r.concat(x.l.map(function(l){return [x.n,x.f,x.g,l.c,CTB.nombre(l.c),nomProy(l.p),ter(l),l.v>0?l.v/100:'',l.v<0?-l.v/100:''];}));},[]))});
  h.push({n:'Mayor',w:[12,34,12,12,44,18,16,16,16],f:cab('Libro mayor').concat([B(['Cuenta','Nombre','Fecha','Asiento','Detalle','Proyecto','Debe','Haber','Saldo'])],CTB.comprobacion(L,null,p.hasta).reduce(function(r,c){return r.concat(CTB.mayor(L,c.c,p.desde,p.hasta).map(function(m){return [c.c,CTB.nombre(c.c),m.a.f,m.a.n,m.a.g,nomProy(m.p),m.v>0?m.v/100:'',m.v<0?-m.v/100:'',m.s/100];}));},[]))});
  var co=CTB.comprobacion(L,p.desde,p.hasta);
  h.push({n:'Comprobación',w:[12,40,18,18,18,18],f:cab('Balance de comprobación').concat([B(['Cuenta','Nombre','Saldo inicial','Debe','Haber','Saldo final'])],co.map(function(x){return [x.c,CTB.nombre(x.c),x.ini/100,x.d/100,x.h/100,x.fin/100];}),[B(['','Total','',co.reduce(function(s,x){return s+x.d;},0)/100,co.reduce(function(s,x){return s+x.h;},0)/100,''])])});
  h.push({n:'Inventarios y balances',w:[40,34,20,20],f:cab('Inventarios al '+fmtFechaCorta(p.hasta)).concat(inventarioCierre(L,p).reduce(function(r,s){return r.concat([B([s.t]),B(s.cab)],s.f.map(function(f){return f.map(N);}),[[]]);},[]))});
  h.push({n:'Compras y ventas',w:[12,10,34,18,24,16,10,16,16],f:cab('Registro de compras y ventas').concat([B(['Fecha','Tipo','Contraparte','Cédula','Comprobante','Monto sin IVA','Tarifa %','IVA','Total'])],comprasVentas(L,p).map(function(x){return [x.f,x.v?'Venta':'Compra',x.n,x.ced,x.fact,x.base/100,x.tar,x.iva/100,x.tot/100];}))});
  h.push({n:'Informativa 270',w:[12,30,20,34,16,16,20,16,16,16],f:cab('Operaciones sin factura electrónica').concat([B(['Período','Tipo identificación','Número de identificación','Nombre o razón social','Ventas (V)','Compras (C)','Servicios profesionales (SP)','Alquileres (A)','Comisiones (M)','Intereses (I)'])],hoja270(soc,p))});
  h.push({n:'Conciliación fiscal',w:[12,18,18,18,18,18,18],f:cab('Conciliación fiscal').concat([B(['Período','Utilidad contable','No deducibles','Pérdidas usadas','Base imponible','Impuesto','Pérdida por usar'])],Object.keys(L.fiscal).map(function(y){var x=L.fiscal[y];return [y+(x.completo?'':' (parcial)'),x.antes/100,x.noDed/100,x.perdidas/100,x.base/100,x.imp/100,x.queda/100];}))});
  h.push({n:'Catálogo',w:[12,46],f:[B(['Código','Cuenta'])].concat(CTB.CUENTAS.map(function(c){return [c[0],c[1]];}))});
  return h;
}
function bajarArchivo(datos,tipo,nombre){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([datos],{type:tipo}));a.download=nombre;a.click();setTimeout(function(){URL.revokeObjectURL(a.href);},4000);}
function bajarLibros(){
  var soc=socConta(),p=perISO();
  bajarArchivo(CTB.xlsx(hojasLibros(soc,p)),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','libros-'+(esJorisu({sociedad:soc})?'jorisu':'kendall-jonathan')+'-'+p.hasta+'.xlsx');
}
