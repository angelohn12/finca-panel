/* Costa Piña · Ontología (26/12/2026): qué cosas hay en el negocio, cómo se relacionan y qué registros las respaldan.
   Cada cosa tiene su ficha: datos, relaciones, registros y acciones. Repo PÚBLICO: acá no van datos propios. */
var ONT_T={sociedad:'Sociedad',proyecto:'Proyecto',socio:'Socio',tercero:'Proveedor o cliente',factura:'Factura',insumo:'Insumo',obligacion:'Obligación',categoria:'Categoría',cuenta:'Cuenta contable',mes:'Mes',producto:'Precio de insumo',mov:'Movimiento'},FI_PILA=[];
// En palabras simples: qué es cada cuenta.
var QUE={
  '1-01-01':'Plata en efectivo de la sociedad.','1-01-02':'Lo que debería haber en la cuenta del banco según los registros.','1-02-01':'Ventas hechas que todavía no han pagado.','1-02-05':'Plata de la sociedad que un socio debe devolver.',
  '1-03-01':'Fertilizante, herbicida y demás insumos comprados que siguen en bodega.','1-05-01':'IVA pagado en compras con factura. Se rebaja del IVA de las ventas.','1-06-03':'Equipo que dura varios años. Su costo se reparte en su vida útil.','1-06-98':'La parte del equipo que ya se gastó por uso.',
  '1-07-01':'Todo lo invertido en la siembra que todavía no se ha cosechado. No es pérdida: se vuelve costo cuando se vende la fruta.','1-08-01':'Pagos hechos por adelantado, como un alquiler de meses futuros.',
  '2-01-01':'Facturas de compras que no se han pagado.','2-02-01':'Salarios y cargas sociales pendientes.','2-03-01':'IVA cobrado en ventas que hay que entregar a Hacienda.','2-03-02':'Impuesto sobre la utilidad del año.','2-03-03':'El 15 % que se le retiene a un socio al repartir utilidades.',
  '2-04-01':'Plata que la sociedad le debe devolver a un socio.','2-04-09':'Plata que entró y no se sabe quién la puso.','2-05-01':'Préstamos del banco o de terceros.',
  '3-01-01':'El capital con que se inscribió la sociedad.','3-01-02':'Lo que han puesto los socios para trabajar, aparte del capital inscrito. No es un ingreso ni una deuda.','3-01-03':'El 5 % de la utilidad de cada año que la ley obliga a guardar, hasta llegar al 10 % del capital.',
  '3-02-01':'Ganancias o pérdidas de años anteriores que siguen en la sociedad.','3-02-03':'Utilidades ya entregadas a los socios.','4-01-01':'Ventas de piña, sin IVA.','4-01-02':'Ventas de semilla, coronas o hijos.','4-01-03':'Otros ingresos de la finca.',
  '5-01-01':'Lo que costó producir la fruta que ya se vendió.','5-01-02':'Insumos perdidos o diferencias al contar la bodega.','5-03-01':'El desgaste del equipo en el período.','5-04-01':'Alquiler que no es de un cultivo.','5-05-02':'Contador, abogado y otros profesionales.','5-05-99':'Multas e impuestos que Hacienda no deja rebajar.','5-06-01':'Impuesto sobre la utilidad, por tramos.'};
var GLOSARIO=[['270','Informe a Hacienda de las compras y ventas sin factura electrónica: a quién, su cédula y cuánto. No se paga nada con él y no vuelve deducible el gasto.'],['timbre de educacion','Pago anual de toda sociedad, de ₡5.000 a ₡18.000 según su capital. Vence el 31 de marzo.'],['forecast','Proyección de lo que se espera vender, gastar o ganar, con los precios, el rendimiento y las fechas que hay hoy.'],['flujo de efectivo','Cuánta plata entra y sale cada mes. Se puede tener utilidad y aun así quedarse sin efectivo antes de cosechar.'],['utilidad bruta','Lo vendido menos lo que costó producir esa fruta.'],['utilidad neta','Lo que queda después de todos los gastos y el impuesto.'],['punto de equilibrio','El precio o las toneladas con que se recupera el costo, sin ganar ni perder.'],['margen de seguridad','Cuánto puede bajar el ingreso antes de tener pérdida.'],['depreciacion','Reparto del costo de un equipo entre los años que dura.'],['partida doble','Cada registro tiene dos caras: de dónde sale la plata y en qué se convierte. Por eso los libros siempre cuadran.'],['kardex','Registro de lo que entra y sale de bodega, con su costo promedio.'],['capital de trabajo','La plata que hace falta para llegar a la cosecha.'],['rea','Régimen Especial Agropecuario: declarar el IVA cada cuatro meses en lugar de cada mes.'],['pympa','Pequeño o mediano productor agropecuario inscrito en el MAG. Da IVA reducido en insumos y exonera el impuesto a personas jurídicas.'],['devengo','Registrar cada cosa cuando ocurre, no cuando se paga.'],['no deducible','Gasto que Hacienda no deja rebajar del impuesto, por ejemplo uno sin factura.'],['fob','Precio de la fruta puesta en el puerto, lista para exportar.'],['cenada','Mercado mayorista de Heredia donde compran verdulerías y ferias. Es la referencia oficial del precio nacional.'],['conciliacion fiscal','Pasar de la utilidad de los libros a la que cobra impuesto Hacienda.']];

function ontTodos(){
  var r=[],vis={},A=function(k,id,n,s,x){r.push({k:k,id:String(id),n:n,s:s||'',x:' '+sinTildes([n,s,x,ONT_T[k]].join(' '))});};
  SOCIEDADES.forEach(function(s){A('sociedad',s.v,s.n,'',s.v);});
  todosProy().forEach(function(p){A('proyecto',p.id,p.nombre,p.siembra&&APP.proyectos.indexOf(p)!==-1?p.ha.toLocaleString('es-CR')+' ha':'archivado');});
  sociosDe().forEach(function(n){A('socio',n,n);});
  proveedores().forEach(function(p){A('tercero',p.n,p.n,p.c+(p.c===1?' movimiento':' movimientos'));});
  existencias('').forEach(function(e){A('insumo',e.k,e.n,cantTxt(e.cant)+' '+e.u);});
  APP.tx.forEach(function(t){if(t.factura&&!vis[t.factura+'|'+t.proveedor]){vis[t.factura+'|'+t.proveedor]=1;A('factura',t.factura+'|'+t.proveedor,'Factura '+t.factura,t.proveedor);}});
  if(APP.tx.length)obligacionesDe(socConta(),400,90).forEach(function(o){A('obligacion',o.k,o.n,fmtFechaCorta(o.f),'formulario '+o.form+' impuesto');});
  categorias().forEach(function(c){A('categoria',c.n,c.n);});
  CTB.CUENTAS.forEach(function(c){A('cuenta',c[0],c[1],c[0]);});
  uniq(APP.tx.map(function(t){return isoLocal(t.fecha).slice(0,7);})).sort().reverse().forEach(function(m){if(m)A('mes',m,mesTxt(fechaLocal(m+'-01')));});
  Object.keys(MERCADO.ins).forEach(function(n){A('producto',n,n,'Huetar Norte');});
  movs().forEach(function(t){A('mov',t.id,t.desc||t.cat,fmtFechaCorta(t.fecha)+' · '+colones(txCRC(t)),t.proveedor);});
  return r;
}
function ontBuscar(q,n){
  var w=sinTildes(q).trim().split(/\s+/).filter(Boolean),ks=Object.keys(ONT_T);if(!w.length)return [];
  return ontTodos().filter(function(o){return w.every(function(x){return o.x.indexOf(x)!==-1;});}).map(function(o){o.p=(sinTildes(o.n)===w.join(' ')?-50:o.x.indexOf(' '+w[0])===0?-20:o.x.indexOf(' '+w[0])!==-1?-8:0)+ks.indexOf(o.k);return o;}).sort(function(a,b){return a.p-b.p;}).slice(0,n||7);
}

// ── Fichas ── {t:título, q:qué es, d:[[dato,html]], e:[[relación,[html]]], m:[movimientos], h:html extra, a:[[botón,código]]}
function porMonto(l,campo,n){return agrupar(l,campo).filter(function(x){return x.n;}).slice(0,n||8);}
function provsDe(l){return porMonto(l,'proveedor').map(function(x){return lk('tercero',x.n,x.n)+' <small>'+corto(x.v)+'</small>';});}
function proysDe(l){return uniq(l.map(function(t){return t.projId;}).filter(Boolean)).map(function(i){return lk('proyecto',i,nomProy(i));});}
function socsDe(l){return uniq(l.map(socDe).filter(Boolean)).map(function(s){return lk('sociedad',s,socNombre(s));});}
function catsDe(l){return porMonto(l,'cat').map(function(x){return lk('categoria',x.n,x.n)+' <small>'+corto(x.v)+'</small>';});}
function factsDe(l){return uniq(l.filter(function(t){return t.factura;}).map(function(t){return t.factura+'|'+t.proveedor;})).slice(0,12).map(function(f){return lk('factura',f,f.split('|')[0]);});}
// Costo y equilibrio por unidad de un proyecto.
function unitario(x){
  var c=canales(x.p),kg=c.ton*1000;
  return {ha:x.costo/x.p.ha,kg:kg?x.costo/kg:0,fruta:c.frutas?x.costo/c.frutas:0,venta:kg?x.ingreso/kg:0,ton:x.ingreso?c.ton*x.costo/x.ingreso:0,prod:c.ton};
}
var FICHAS={
  sociedad:function(id){
    var L=libroDe(id,isoLocal()),b=CTB.situacion(L,isoLocal()),r=regimen(id),l=movs({soc:id}),xs=lotesDe(id).map(forecastLote),S=function(k){return xs.reduce(function(s,x){return s+x[k];},0);},rf=rentaForecast(id),ir=function(v){return "ASI.soc='"+id+"';cerrarModal('modal-ficha');asiVer('"+v+"')";};
    return {t:socNombre(id),d:[['Efectivo en libros',cl(b.efectivo)],['Invertido en cultivos',cl(b.cultivo)],['Por pagar a proveedores',cl(b.proveedores)],['Aportes de socios',cl(b.aportes)],['Ingresos proyectados',colones(S('ingreso'))],['Utilidad proyectada',colones(S('ingreso')-S('costo'))],['Renta proyectada',colones(rf.reduce(function(s,x){return s+x.imp;},0))],['Régimen de IVA',r.falta?'sin confirmar':r.iva==='rea'?'Especial Agropecuario':r.iva==='no'?'no declara':'general, mensual'],['PYMPA',r.pympa?'vence el '+fmtFechaCorta(r.pympa):'sin anotar']],
      e:[['Proyectos',xs.map(function(x){return lk('proyecto',x.p.id,x.p.nombre);})],['Proveedores',provsDe(gastosDe(l))],['Próximas obligaciones',obligacionesDe(id,200).filter(function(o){return !o.ok;}).slice(0,3).map(function(o){return lk('obligacion',o.k,o.n)+' <small>'+fmtFechaCorta(o.f)+'</small>';})]],m:l,
      a:[['Estados financieros',ir('estados')],['Libros',ir('libros')],['Impuestos',ir('impuestos')]]};
  },
  proyecto:function(id){
    var p=todosProy().find(function(x){return String(x.id)===String(id);});if(!p)return null;
    var l=movs({proj:p.id}),f=fincaFechas(p),x=forecastLote(p),d=[['Área y plantas',p.ha.toLocaleString('es-CR')+' ha · '+Math.round((p.plantas||0)*p.ha).toLocaleString('es-CR')+' plantas']],pl=fzDatos().planos.find(function(q){return sinTildes(q.nombre)===sinTildes(p.nombre);}),iv=uniq((APP.inventario||[]).filter(function(i){return i.proyecto===p.nombre;}).map(function(i){return claveIns(i.insumo,i.u,i.soc);})),lab=(APP.labores||[]).filter(function(q){return q.proyecto===p.nombre;});
    if(f){
      var u=unitario(x),r=rentaDe(p),mr=merRef(f.cosecha.getMonth()),n=function(v){return v.toLocaleString('es-CR',{maximumFractionDigits:1});};
      d.push(['Sembrado',mesTxt(f.siembra)+' · '+f.etapa.toLowerCase()],['Forzamiento',f.forzaReal?fmtFechaCorta(isoLocal(f.forza)):mesTxt(f.forza)+' (estimado)'],['Cosecha',mesTxt(f.cosecha)],['Gastado hasta hoy',colones(x.gastado)+(p.inv?' · '+Math.round(x.gastado/(p.inv*TC_MERCADO)*100)+' % del presupuesto':'')],['Costo proyectado',colones(x.costo)],['Costo por hectárea',colones(u.ha)],['Costo por kilo y por fruta',colones(u.kg)+' · '+colones(u.fruta)],['Ingreso proyectado',colones(x.ingreso)],['Utilidad antes de renta',colones(x.ingreso-x.costo)],['Utilidad después de renta',colones(x.ingreso-x.costo-r)],['Punto de equilibrio',n(u.ton)+' t de '+n(u.prod)+' t, o '+colones(u.kg)+' /kg'],['CENADA esperado en '+MES_LARGO[f.cosecha.getMonth()],colones(mr.min)+' a '+colones(mr.max)+' por piña']);
    }
    return {t:p.nombre,d:d,e:[['Sociedad',p.sociedad&&socLista().indexOf(p.sociedad)!==-1?[lk('sociedad',p.sociedad,socNombre(p.sociedad))]:[]],['Socios',(p.socios||[]).map(function(s){return lk('socio',s.nombre,s.nombre)+' <small>'+s.pctGanancia+' %</small>';})],['Proveedores',provsDe(gastosDe(l))],['Clientes',provsDe(ingresosDe(l))],['Insumos usados',iv.map(function(k){return lk('insumo',k,k.split('|')[0]);})],['Plano',pl?['<button type="button" class="asi-lk" onclick="cerrarModal(\'modal-ficha\');pg(\'forza\')">'+pl.bloques.length+' bloques</button> <small>forzas '+uniq(pl.bloques.map(function(b){return b.forza;})).join(', ')+'</small>']:[]],['Labores',lab.length?[lab.length+' anotadas · última '+fmtFechaCorta(lab.map(function(q){return isoLocal(q.fecha);}).sort().pop())]:[]]],
      m:l,a:f?[['Forecast',"ASI.soc='"+(p.sociedad||'')+"';cerrarModal('modal-ficha');asiVer('forecast')"],['Campo',"cerrarModal('modal-ficha');asiVer('campo')"]]:[]};
  },
  tercero:function(id){
    var l=movs({prov:id}),g=gastosDe(l),i=ingresosDe(l),sf=g.filter(function(t){return !t.factura;}),deb=0,fs=l.map(function(t){return isoLocal(t.fecha);}).sort(),ced=((listas().provDatos||{})[id]||{}).cedula||'';
    socLista().forEach(function(s){var L=libroDe(s,isoLocal());CTB.abiertos(L,'P').forEach(function(d){if(d.t.proveedor===id)deb+=d.debe;});});
    return {t:id,d:[g.length?['Comprado',colones(suma(g))+' · '+g.length+(g.length===1?' vez':' veces')]:null,i.length?['Vendido',colones(suma(i))+' · '+i.length+(i.length===1?' vez':' veces')]:null,fs.length?['Primera y última vez',fmtFechaCorta(fs[0])+' · '+fmtFechaCorta(fs[fs.length-1])]:null,g.length?['Sin factura',sf.length?sf.length+' por '+colones(suma(sf)):'nada']:null,['Se le debe',cl(deb)],
        ['Cédula',soyAdmin()?'<input class="fi asi-mini" style="width:150px" value="'+esc(ced)+'" aria-label="Cédula" placeholder="Sin anotar" data-n="'+esc(id)+'" onchange="ontCedula(this.dataset.n,this.value)">':esc(ced)||'sin anotar']].filter(Boolean),
      e:[['Proyectos',proysDe(l)],['Sociedades',socsDe(l)],['Categorías',catsDe(l)],['Facturas',factsDe(l)]],m:l};
  },
  socio:function(id){
    var ps=APP.proyectos.filter(function(p){return (p.socios||[]).some(function(s){return s.nombre===id;});}),clave=usuarioActual?usuarioActual.id:'',suyo=soyAdmin()||sinTildes(id).indexOf(clave)!==-1;
    var c=sinTildes(id).split(' ')[0],ap=suyo?APP.tx.filter(function(t){return (t.tipo==='Aporte'||t.tipo==='Distribución'||t.cat==='Aporte de socios')&&sinTildes(t.socio).split(' ')[0]===c;}):[],A=ap.filter(function(t){return t.tipo!=='Distribución';}),D=ap.filter(function(t){return t.tipo==='Distribución';});
    return {t:id,d:suyo?[['Aportado',colones(suma(A))+' · '+A.length+(A.length===1?' aporte':' aportes')],['Utilidades recibidas',colones(suma(D))]]:[['Aportes','solo los ve el administrador']],
      e:[['Participa en',ps.map(function(p){var s=p.socios.find(function(s){return s.nombre===id;});return lk('proyecto',p.id,p.nombre)+' <small>'+s.pctGanancia+' % de la utilidad</small>';})]],m:ap};
  },
  insumo:function(id){
    var e=forecastInsumos('').find(function(x){return x.k===id;});if(!e)return null;
    var mv=(APP.inventario||[]).filter(function(i){return claveIns(i.insumo,i.u,i.soc)===id;}),n=sinTildes(e.n),pm=Object.keys(MERCADO.ins).find(function(k){var a=sinTildes(k);return a.indexOf(n)===0||n.indexOf(a.split(' ')[0]==='mezcla'?a.split(' ')[1]:a.split(' ')[0]==='urea'?'urea':a)!==-1;});
    return {t:e.n,d:[['Existencia',cantTxt(e.cant)+' '+esc(e.u)],['Costo promedio',colones(e.prom)+' por '+esc(e.u)],['Valor en bodega',colones(e.valor)],['Consumo mensual',e.mensual?cantTxt(e.mensual)+' '+esc(e.u):'sin datos'],['Se agota',e.agota?fmtFechaCorta(isoLocal(e.agota)):'—'],['Compra sugerida',e.comprar>0?cantTxt(e.comprar)+' '+esc(e.u)+' · '+colones(e.costo):'ninguna']],
      e:[['Sociedad',[lk('sociedad',e.soc,socNombre(e.soc))]],['Proveedores',uniq(mv.map(function(i){return i.proveedor;}).filter(Boolean)).map(function(p){return lk('tercero',p,p);})],['Usado en',uniq(mv.map(function(i){return i.proyecto;}).filter(Boolean)).map(function(q){var p=todosProy().find(function(x){return x.nombre===q;});return p?lk('proyecto',p.id,q):esc(q);})],['Precio de mercado',pm?[lk('producto',pm,pm)+' <small>'+colones(MERCADO.ins[pm].slice(-1)[0][1])+' /saco 45 kg</small>']:[]]],
      h:'<b class="lib-sub">Kardex</b>'+mv.slice().sort(function(a,b){return fechaLocal(b.fecha)-fechaLocal(a.fecha);}).slice(0,12).map(function(x){return '<div class="soc-lin"><span>'+fmtFechaCorta(x.fecha)+' · '+(x.cat==='Ajuste'?'ajuste':x.cant>0?'entrada':'salida')+(x.proyecto?' · '+esc(x.proyecto):'')+'</span><b>'+(x.cant>0?'+':'−')+cantTxt(Math.abs(x.cant))+'</b></div>';}).join(''),a:[['Inventario',"cerrarModal('modal-ficha');asiVer('inventario')"]]};
  },
  cuenta:function(id){
    var soc=socConta(),h=isoLocal(),L=libroDe(soc,h),s=CTB.sumas(L,h.slice(0,4)+'-01-01',h)[id]||{d:0,h:0,fin:0},ac=/^[234]/.test(id),priv=id==='3-01-02'&&!soyAdmin();
    return {t:CTB.nombre(id),q:QUE[id],d:[['Saldo hoy',cl(ac?-s.fin:s.fin)],['Debe de este año',cl(s.d)],['Haber de este año',cl(s.h)],['Código',id]],e:[['Sociedad',[lk('sociedad',soc,socNombre(soc))]],['Categorías que llegan acá',categorias().filter(function(c){return CTB.cuentaDe(c.n,c.n==='Aporte de socios'?'Ingreso':c.t||'Gasto',{cuentaCat:listas().cuentaCat,aliasCat:listas().aliasCat},true)===id;}).map(function(c){return lk('categoria',c.n,c.n);})]],
      h:priv?'<p class="asi-nota">El detalle por socio solo lo ve el administrador.</p>':'<b class="lib-sub">Últimas líneas del mayor</b>'+tablaMayor(CTB.mayor(L,id).slice(-20)),a:[['Ver el mayor completo',"LIB.lib='mayor';LIB.cta='"+id+"';cerrarModal('modal-ficha');asiVer('libros')"]]};
  },
  categoria:function(id){
    var l=movs({cat:id}),c=categorias().find(function(x){return x.n===id;})||{t:'Gasto'},t=id==='Aporte de socios'?'Ingreso':c.t||'Gasto',cta=CTB.cuentaDe(id,t,{cuentaCat:listas().cuentaCat,aliasCat:listas().aliasCat},true);
    return {t:id,d:[['Total registrado',colones(suma(l))+' · '+l.length+(l.length===1?' movimiento':' movimientos')],['Tipo',t]],e:[['Cuenta contable',[lk('cuenta',cta,CTB.nombre(cta))]],['Proyectos',proysDe(l)],[t==='Ingreso'?'Clientes':'Proveedores',provsDe(l)]],m:l};
  },
  factura:function(id){
    var i=id.indexOf('|'),n=id.slice(0,i),pv=id.slice(i+1),l=APP.tx.filter(function(t){return t.factura===n&&t.proveedor===pv;});if(!l.length)return null;
    var pg=APP.tx.filter(function(t){return l.some(function(x){return t.ref&&String(t.ref)===String(x.id);});}),tot=suma(l),cr=l.some(function(t){return t.pago==='credito';}),deb=cr?tot-suma(pg):0,iva=l.reduce(function(s,t){return s+(t.imp||0);},0);
    return {t:'Factura '+n,d:[['Total',colones(tot)],['IVA',iva?colones(iva):'sin anotar'],['Fecha',fmtFechaCorta(l[0].fecha)],['Estado',cr?(deb>0?'debe '+colones(deb)+', vence '+fmtFechaCorta(l[0].vence):'pagada'):'pagada al registrarla']],e:[['Proveedor',pv?[lk('tercero',pv,pv)]:[]],['Proyecto',proysDe(l)],['Sociedad',socsDe(l)]],m:l.concat(pg)};
  },
  mov:function(id){
    var t=APP.tx.find(function(x){return String(x.id)===String(id);});if(!t)return {t:'Movimiento '+id,d:[['Estado','ya no está en los registros: se corrigió o se borró']],e:[]};
    var s=socDe(t),L=s?libroDe(s,isoLocal(t.fecha)>isoLocal()?isoLocal(t.fecha):isoLocal()):{A:[]},as=L.A.filter(function(a){return a.doc&&a.doc.k==='tx'&&String(a.doc.id)===String(t.id)&&a.auto!=='dep';}),op=esOperativo(t),priv=(t.tipo==='Aporte'||t.tipo==='Distribución')&&!soyAdmin();
    if(priv)return {t:t.tipo,d:[['Detalle','solo lo ve el administrador']],e:[]};
    var chk=op?[['Factura',t.factura],['Proveedor',t.proveedor],['Sociedad',s],['Proyecto',t.projId]]:[],pagoT=t.pago==='credito'?'a crédito, vence '+fmtFechaCorta(t.vence):/^socio/.test(t.pago||'')?'lo pagó '+t.pago.slice(6):'de la cuenta de la sociedad',fac=t.ref&&APP.tx.find(function(x){return String(x.id)===String(t.ref);});
    return {t:t.desc||t.cat,d:[['Monto',colones(txCRC(t))+' <small>US$ '+(+t.monto).toLocaleString('es-CR',{minimumFractionDigits:2,maximumFractionDigits:2})+'</small>'],['Fecha',fmtFechaCorta(t.fecha)],['Tipo',t.tipo],op?['Cómo se pagó',esc(pagoT)]:null,t.imp?[t.tipo==='Distribución'?'Retención':'IVA',colones(t.imp)]:null,['Registro','n.º '+t.id+(t.creadoPor?', por '+esc(t.creadoPor):'')+(t.pend?' · sin subir':'')],notaLimpia(t)?['Notas',esc(notaLimpia(t))]:null].filter(Boolean),
      e:[['Proyecto',proysDe([t])],['Sociedad',s?[lk('sociedad',s,socNombre(s))]:[]],['Proveedor o cliente',t.proveedor?[lk('tercero',t.proveedor,t.proveedor)]:[]],['Socio',t.tipo==='Aporte'||t.tipo==='Distribución'?[lk('socio',t.socio,t.socio)]:[]],['Categoría',op?[lk('categoria',t.cat,t.cat)]:[]],['Factura',t.factura?[lk('factura',t.factura+'|'+t.proveedor,t.factura)]:fac?[lk('mov',fac.id,fac.factura?'Factura '+fac.factura:fac.desc)]:[]],['Mes',[lk('mes',isoLocal(t.fecha).slice(0,7),mesTxt(fechaLocal(t.fecha)))]]],
      h:(chk.length?'<b class="lib-sub">Respaldo</b><div class="lib-chk">'+chk.map(function(c){return '<span class="'+(c[1]?'':'no')+'">'+(c[1]?'✓ ':'✗ falta ')+c[0].toLowerCase()+'</span>';}).join('')+'</div>':'')+(as.length?'<b class="lib-sub">Así queda en los libros</b>'+as.map(function(a){return '<p class="asi-nota" style="margin:8px 0 2px">Asiento '+a.n+(a.auto?' · '+esc(a.g):'')+'</p>'+tablaAsiento(a.l);}).join(''):s?'':'<p class="asi-nota">Sin sociedad no entra en ningún libro.</p>'),
      a:op?[['Corregir','cerrarModal(\'modal-ficha\');editarTx('+(+t.id)+')']]:soyAdmin()||t.tipo==='Pago'||t.tipo==='Cobro'?[['Quitar','cerrarModal(\'modal-ficha\');eliminarTx('+(+t.id)+')']]:[]};
  },
  obligacion:function(id){
    var i=id.indexOf('|'),s=id.slice(0,i),o=obligacionesDe(s,800,400).find(function(x){return x.k===id;});if(!o)return null;
    return {t:o.n,q:o.que,d:[['Vence',fmtFechaCorta(o.f)+(o.d>=0?' · faltan '+o.d+' días':' · hace '+-o.d+' días')],['Formulario',o.form||'—'],['Monto estimado',o.monto==null?'—':colones(o.monto)],['Estado',o.ok?'presentada el '+fmtFechaCorta(o.ok.en)+' por '+esc(o.ok.por):'pendiente']],e:[['Sociedad',[lk('sociedad',s,socNombre(s))]]],h:'<p class="asi-nota">Si el plazo cae en fin de semana o feriado, la fecha ya está corrida al siguiente día hábil.</p>'+(o.form==='270'?'<b class="lib-sub">Lo que se reporta</b>'+tabla270(informativa270(s,o.id.slice(4))):''),a:[['Ir a Impuestos',"ASI.soc='"+esc(s)+"';cerrarModal('modal-ficha');asiVer('impuestos')"]]};
  },
  mes:function(id){
    var d=fechaLocal(id+'-01'),l=movs({rango:[d,masMeses(d,1)]}),sm=merSem().filter(function(x){return merMes(x[0])===id&&x[1];}),lab=(APP.labores||[]).filter(function(q){return isoLocal(q.fecha).slice(0,7)===id;});
    return {t:mesTxt(d),d:[['Ingresos',colones(suma(ingresosDe(l)))],['Gastos',colones(suma(gastosDe(l)))],['Piña en CENADA',sm.length?colones(merProm(sm,1))+' por unidad':'sin dato'],['Labores de campo',String(lab.length)]],e:[['Proyectos',proysDe(l)],['Categorías',catsDe(gastosDe(l))],['Proveedores',provsDe(l)]],m:l,h:lab.map(function(q){return '<div class="soc-lin"><span>'+fmtFechaCorta(q.fecha)+' · '+esc(q.proyecto)+'</span><b>'+esc(q.actividad)+'</b></div>';}).join('')};
  },
  producto:function(id){
    var s=MERCADO.ins[id];if(!s)return null;
    return {t:id,q:'Precio al productor en la zona Huetar Norte, por saco de 45 kg. Fuente: CNP.',d:[['Último',colones(s[s.length-1][1])+' · '+mesTxt(fechaLocal(s[s.length-1][0]+'-01'))]],e:[],h:tabla(['Mes','Precio'],s.slice(-24).reverse().map(function(x){return [mesTxt(fechaLocal(x[0]+'-01')),colones(x[1])];}))};
  }
};
function ontCedula(n,v){v=v.trim();document.activeElement.blur();cambiarListas(function(l){l.provDatos=l.provDatos||{};if(v)l.provDatos[n]={cedula:v};else delete l.provDatos[n];},'Cédula guardada');}
function verFicha(k,id,volver){
  LIB_MEMO={};var f=FICHAS[k]&&FICHAS[k](id),m=document.getElementById('modal-ficha');
  if(!f){toast('⚠ No encontré esa ficha',true);return;}
  if(!m){
    m=document.createElement('div');m.className='overlay';m.id='modal-ficha';
    m.innerHTML='<div class="modal lib-ficha" role="dialog" aria-modal="true" aria-labelledby="fi-t" tabindex="-1"></div>';
    m.addEventListener('click',function(e){if(e.target===m)cerrarModal('modal-ficha');});document.body.appendChild(m);
  }
  if(!m.classList.contains('open'))FI_PILA=[];
  if(!volver)FI_PILA.push([k,id]);
  var e=f.e.filter(function(x){return x[1].length;}),mv=(f.m||[]).slice().sort(function(a,b){return fechaLocal(b.fecha)-fechaLocal(a.fecha);}),c=m.firstChild;
  c.innerHTML='<div class="modal-title"><span><small>'+ONT_T[k]+'</small><span id="fi-t">'+esc(f.t)+'</span></span><button class="modal-close" aria-label="Cerrar" onclick="cerrarModal(\'modal-ficha\')">✕</button></div>'+
    (FI_PILA.length>1?'<button type="button" class="asi-lk" style="margin:-8px 0 12px" onclick="FI_PILA.pop();var x=FI_PILA[FI_PILA.length-1];verFicha(x[0],x[1],true)">← Volver</button>':'')+(f.q?'<p class="asi-nota">'+f.q+'</p>':'')+
    f.d.map(function(x){return '<div class="soc-lin"><span>'+x[0]+'</span><b>'+x[1]+'</b></div>';}).join('')+
    (e.length?'<b class="lib-sub">Relacionado con</b>'+e.map(function(x){return '<div class="lib-rel"><span>'+x[0]+'</span><div>'+x[1].map(function(y){return '<span>'+y+'</span>';}).join('')+'</div></div>';}).join(''):'')+(f.h||'')+
    (mv.length?'<b class="lib-sub">Registros que lo respaldan ('+mv.length+')</b>'+mv.slice(0,12).map(function(t){return '<div class="soc-lin"><span>'+fmtFechaCorta(t.fecha)+' · '+(k==='mov'?esc(t.desc):lk('mov',t.id,t.desc||t.cat))+'</span><b>'+colones(txCRC(t))+'</b></div>';}).join('')+(mv.length>12?'<p class="asi-nota" style="margin:6px 0 0">Y '+(mv.length-12)+' más, en Movimientos.</p>':''):'')+
    (f.a&&f.a.length?'<div class="lib-bot">'+f.a.map(function(x,i){return '<button class="btn '+(i?'btn-ghost':'btn-primary')+'" onclick="'+esc(x[1])+'">'+x[0]+'</button>';}).join('')+'</div>':'');
  m.classList.add('open');apilar();c.scrollTop=0;c.focus();
}

// ── Buscador: nombres primero; si no es un nombre, se responde como consulta ──
function ontSugerir(){
  var q=document.getElementById('asi-q').value,el=document.getElementById('asi-sug'),l=q.trim().length>1?ontBuscar(q):[];
  el.innerHTML=l.map(function(o){return '<button type="button" data-k="'+o.k+'" data-id="'+esc(o.id)+'" onclick="ontAbrir(this)"><b>'+esc(o.n)+'</b><span>'+ONT_T[o.k]+(o.s?' · '+esc(o.s):'')+'</span></button>';}).join('');
}
function ontAbrir(b){document.getElementById('asi-sug').innerHTML='';verFicha(b.dataset.k,b.dataset.id);}
document.addEventListener('keydown',function(e){
  var a=document.activeElement,m=document.getElementById('modal-ficha'),s=document.getElementById('asi-sug');
  if(e.key==='Escape'){if(m&&m.classList.contains('open'))cerrarModal('modal-ficha');if(s)s.innerHTML='';return;}
  if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&usuarioActual&&API_KEY&&!/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)&&!a.isContentEditable&&!document.querySelector('.overlay.open')){e.preventDefault();if(paginaActiva()!=='asistente')pg('asistente');document.getElementById('asi-q').focus();return;}
  if((e.key==='ArrowDown'||e.key==='ArrowUp')&&s&&s.children.length&&(a.id==='asi-q'||s.contains(a))){
    var l=[].slice.call(s.children),i=l.indexOf(a)+(e.key==='ArrowDown'?1:-1);e.preventDefault();(i<0?document.getElementById('asi-q'):l[Math.min(i,l.length-1)]).focus();
  }
});
document.addEventListener('click',function(e){var s=document.getElementById('asi-sug');if(s&&!e.target.closest('.asi-busca'))s.innerHTML='';});

// Consultas nuevas en palabras normales. Devuelve null si no es de esto.
function responderConta(n,o){
  var soc=o.soc||socConta(),h=isoLocal(),L=libroDe(soc,h),b=CTB.situacion(L,h),R=function(t,l,nota){return {t:t,l:l||[],nota:nota||socNombre(soc)};},g;
  if(/que (es|significa|son)|explica/.test(n)){
    g=GLOSARIO.find(function(x){return n.indexOf(x[0])!==-1;});if(g)return R(g[0].replace(/^./,function(c){return c.toUpperCase();}),[],g[1]);
    g=CTB.CUENTAS.find(function(c){return QUE[c[0]]&&n.indexOf(sinTildes(c[1]))!==-1;});if(g)return R(g[1],[],QUE[g[0]]);
  }
  var ins=/precio|cuesta|vale|costo/.test(n)&&Object.keys(MERCADO.ins).find(function(k){return new RegExp('\\b'+sinTildes(k).split(' ')[0]+'\\b').test(n)&&(!/^Mezcla/.test(k)||n.indexOf(k.split(' ')[1])!==-1);});
  if(ins){g=MERCADO.ins[ins];g=g[g.length-1];return R(ins+': '+colones(g[1])+' el saco de 45 kg',[],'Zona Huetar Norte, '+mesTxt(fechaLocal(g[0]+'-01'))+'. Fuente: CNP.');}
  if(/precio|cenada|supermercado|borbon|\bferias?\b/.test(n)||/mercado/.test(n)&&!/vend|ingres|gast|pag|compr/.test(n)){
    var x=merHoy(),s=merSem(),ul=function(i){var z=s.filter(function(y){return y[i];}).pop();return [MER_S[i-1][0],colones(z[i])+' · '+fmtFechaCorta(isoLocal(merD(z[0])))];};
    return R('Piña mediana en CENADA: '+colones(x.v),[ul(2),ul(3),ul(4),['Promedio de 12 meses en CENADA',colones(merProm(merDesde(12,1),1))]],'Por unidad, '+fmtFechaCorta(isoLocal(x.f))+'. Fuente: '+x.q+'.');
  }
  if(/dolar|tipo de cambio/.test(n)){var td=parseFloat(configExtraValor('tipo_cambio_usd_crc'));return R('El panel calcula a ₡'+TC_MERCADO+' por dólar',tcValido(td)?[['Del día','₡'+td.toLocaleString('es-CR')]]:[],'Se cambia en Portafolio o al registrar un movimiento.');}
  if(/\biva\b/.test(n)){var q=FIS.declaracionesIVA(L,regimen(soc).iva,h).pop(),fv=(CTB.sumas(L)['1-05-01']||{}).fin||0;return R('IVA a favor: '+cl(fv),q?[['Período actual',q.n||mesTxt(fechaLocal(q.desde))],['IVA de ventas',cl(q.deb)],['IVA de compras',cl(q.cre)],['Vence',fmtFechaCorta(q.vence)]]:[]);}
  if(/\brenta\b|impuesto/.test(n))return R('Impuesto sobre la renta proyectado',rentaForecast(soc).map(function(x){return ['Cosecha '+x.y+' (se paga en marzo de '+(x.y+1)+')',colones(x.imp)];}),'Por tramos, sobre la utilidad proyectada de '+socNombre(soc)+'.');
  if(/venc|obligacion|declara|hacienda|tributacion/.test(n))return R('Próximas obligaciones',obligacionesDe(soc,200).filter(function(o){return !o.ok;}).slice(0,6).map(function(o){return [o.n,fmtFechaCorta(o.f)];}));
  if(/por pagar|debemos|le debo|se debe/.test(n)){g=CTB.abiertos(L,'P');return R('Por pagar: '+cl(g.reduce(function(s,d){return s+d.debe;},0)),g.slice(0,8).map(function(d){return [(d.t.proveedor||d.t.desc)+' · '+fmtFechaCorta(d.vence),cl(d.debe)];}));}
  if(/por cobrar|nos deben|me deben/.test(n)){g=CTB.abiertos(L,'C');return R('Por cobrar: '+cl(g.reduce(function(s,d){return s+d.debe;},0)),g.slice(0,8).map(function(d){return [(d.t.proveedor||d.t.desc)+' · '+fmtFechaCorta(d.vence),cl(d.debe)];}));}
  if(/situacion financiera|activos?\b|pasivos?\b|patrimonio|balance general/.test(n))return R('Situación financiera',[['Activo',cl(b.activo)],['Pasivo',cl(b.pasivo)],['Patrimonio',cl(b.patrimonio)]]);
  if(/\b(efectivo|banco|caja|plata hay)\b/.test(n)&&!/flujo/.test(n))return R('Efectivo en libros: '+cl(b.efectivo),b.identificar>0?[['Aportes sin anotar',cl(b.identificar)]]:[]);
  if(/costo (por|de cada) (kilo|kg|fruta|pina)|costo unitario/.test(n))return R('Costo proyectado por unidad',lotesDe(o.soc).filter(function(p){return !o.proj||p.id===o.proj;}).map(function(p){var u=unitario(forecastLote(p));return [p.nombre,colones(u.kg)+' /kg · '+colones(u.fruta)+' /fruta'];}),'Costo proyectado entre la producción esperada.');
  return null;
}
