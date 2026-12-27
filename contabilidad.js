/* Costa Piña · Motor contable de partida doble (26/12/2026)
   Convierte cada registro del panel (gasto, ingreso, aporte, pago, inventario) en su
   asiento, y de esos asientos salen TODOS los libros y estados. Nada se guarda aparte:
   si cambia un registro, cambia el asiento. Cada línea sabe de qué registro viene.
   Montos internos en céntimos enteros: débito +, crédito −; cada asiento suma cero.
   Repo PÚBLICO: acá no van nombres, montos ni cédulas. Sin DOM: se prueba en Node.
   Base: NIIF para PYMES (cultivo al costo, sección 34) y Reglamento de Renta art. 27
   (los costos de una sola cosecha se difieren hasta que entra su ingreso). */
var CTB=(function(){
  // [código, nombre, grupo en los estados]
  var CUENTAS=[
    ['1-01-01','Caja','efectivo'],['1-01-02','Bancos','efectivo'],
    ['1-02-01','Clientes','cxc'],['1-02-05','Cuentas por cobrar a socios','cxc'],
    ['1-03-01','Insumos en bodega','inventario'],
    ['1-05-01','IVA acreditable (a favor)','impfavor'],
    ['1-06-03','Maquinaria, equipo y herramienta','ppe'],['1-06-98','Depreciación acumulada','ppe'],
    ['1-07-01','Plantaciones en desarrollo','cultivo'],
    ['1-08-01','Gastos pagados por anticipado','anticipado'],
    ['2-01-01','Proveedores','proveedores'],['2-02-01','Salarios y cargas por pagar','laboral'],
    ['2-03-01','IVA por pagar','impuestos'],['2-03-02','Impuesto sobre la renta por pagar','impuestos'],['2-03-03','Retenciones por pagar','impuestos'],
    ['2-04-01','Cuentas por pagar a socios','socios'],['2-04-09','Fondos por identificar','identificar'],
    ['2-05-01','Préstamos por pagar','prestamos'],
    ['3-01-01','Capital social','capital'],['3-01-02','Aportes adicionales de capital','aportes'],['3-01-03','Reserva legal','reserva'],
    ['3-02-01','Utilidades acumuladas','acumuladas'],['3-02-03','Utilidades distribuidas','distribuidas'],
    ['4-01-01','Venta de fruta','ventas'],['4-01-02','Venta de semilla','ventas'],['4-01-03','Otros ingresos agrícolas','ventas'],
    ['4-02-01','Diferencial cambiario ganado','finin'],['4-02-02','Ingresos financieros','finin'],
    ['5-01-01','Costo de la fruta vendida','costo'],['5-01-02','Merma y ajustes de insumos','costo'],
    ['5-02-01','Salarios','operacion'],['5-02-02','Cargas sociales','operacion'],['5-03-01','Depreciación','operacion'],
    ['5-04-01','Arrendamiento','operacion'],['5-04-02','Combustible y transporte','operacion'],['5-04-03','Mantenimiento y herramienta menor','operacion'],
    ['5-04-04','Servicios y oficina','operacion'],['5-04-05','Seguros','operacion'],
    ['5-05-02','Honorarios profesionales','admin'],['5-05-03','Gastos legales, timbres y permisos','admin'],
    ['5-05-98','Otros gastos','admin'],['5-05-99','Gastos no deducibles','admin'],
    ['5-05-01','Comisiones bancarias','fingas'],['5-05-04','Intereses','fingas'],['5-05-05','Diferencial cambiario perdido','fingas'],
    ['5-06-01','Impuesto sobre la renta','renta']
  ].sort(function(a,b){return a[0]<b[0]?-1:1;}),CTA={};
  CUENTAS.forEach(function(c){CTA[c[0]]={c:c[0],n:c[1],g:c[2]};});
  function nombre(c){return CTA[c]?CTA[c].n:c;}
  function sinT(v){return String(v==null?'':v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');}
  var CULTIVO=['Alquiler terreno','Preparación terreno','Compra semilla + Siembra Integral','Aplicaciones Paquete Técnico','Mantenimiento Finca + Boom','Cosecha'];
  // Lo que se puede elegir para una categoría, en palabras normales.
  var DESTINOS={Gasto:[['1-07-01','Costo del cultivo (se acumula hasta la cosecha)'],['5-04-01','Arrendamiento'],['5-04-02','Combustible y transporte'],['5-04-03','Mantenimiento y herramienta menor'],['5-04-04','Servicios y oficina'],['5-04-05','Seguros'],['5-02-01','Salarios'],['5-02-02','Cargas sociales (CCSS)'],['5-05-02','Honorarios profesionales'],['5-05-03','Gastos legales, timbres y permisos'],['5-05-01','Comisiones bancarias'],['5-05-04','Intereses'],['1-06-03','Equipo que dura años (activo, se deprecia)'],['2-05-01','Abono a un préstamo'],['2-03-02','Pago del impuesto sobre la renta'],['2-03-01','Pago del IVA a Hacienda'],['2-03-03','Pago de retenciones a Hacienda'],['5-05-99','Multas e impuesto a personas jurídicas (no deducible)'],['5-05-98','Otros gastos']],
    Ingreso:[['4-01-01','Venta de fruta'],['4-01-02','Venta de semilla'],['4-01-03','Otros ingresos agrícolas'],['4-02-02','Ingresos financieros'],['3-01-02','Aporte de capital de un socio'],['2-05-01','Préstamo recibido']]};
  var PISTAS=[[/prestamo|credito/,'2-05-01'],[/impuesto.*renta|renta.*impuesto/,'2-03-02'],[/\biva\b/,'2-03-01'],[/retencion/,'2-03-03'],[/multa|recargo|personas? juridica/,'5-05-99'],
    [/maquinaria|equipo|vehiculo|tractor/,'1-06-03'],[/ccss|cargas sociales/,'5-02-02'],[/planilla|salario|jornal|peon|mano de obra/,'5-02-01'],[/honorario|contador|contabilidad|abogad|notari|asesor/,'5-05-02'],
    [/legal|timbre|registro|patente|permiso/,'5-05-03'],[/interes/,'5-05-04'],[/banc|comision/,'5-05-01'],[/seguro|poliza/,'5-04-05'],[/alquiler|arrend/,'5-04-01'],
    [/combust|gasolin|diesel|transporte|flete/,'5-04-02'],[/mantenimiento|reparacion|herramienta|repuesto/,'5-04-03'],[/servicio|electric|agua|internet|telefon|oficina|papeleria/,'5-04-04']];
  // A qué cuenta va una categoría. Con proyecto, lo que se usa en el campo es costo del cultivo.
  function cuentaDe(cat,tipo,conf,conProyecto){
    conf=conf||{};
    var m=(conf.cuentaCat||{})[cat],ac=conf.aliasCat||{},n=sinT(cat);
    if(m)return m;
    if(tipo==='Ingreso')return /aporte/.test(n)?'3-01-02':/prestamo/.test(n)?'2-05-01':/semilla|corona|hijo/.test(n)?'4-01-02':/interes|financier/.test(n)?'4-02-02':/venta|fruta|pina/.test(n)?'4-01-01':'4-01-03';
    if(CULTIVO.some(function(c){return (ac[c]||c)===cat;}))return '1-07-01';
    var p=PISTAS.find(function(x){return x[0].test(n);}),c=p?p[1]:conProyecto?'1-07-01':'5-05-98';
    return conProyecto&&/^5-0(2|4)/.test(c)?'1-07-01':c;
  }
  function ct(v){return Math.round((parseFloat(v)||0)*100);}
  function iso(y,m,d){var x=new Date(Date.UTC(y,m-1,d));return x.toISOString().slice(0,10);}
  function finMes(y,m){return iso(y,m+1,0);}
  function masMes(f,n){return iso(+f.slice(0,4),+f.slice(5,7)+n,1);}

  /* x:{soc, corte:'AAAA-MM-DD', tx, inv, proy, conf, crc(t)→₡, socDe(t), esperado(p)→₡ de venta de la
     cosecha, cosecha(p)→ISO, renta(neta,bruta,año)→₡} */
  function libro(x){
    var conf=x.conf||{},A=[],AL=[],P={},docs={},acts=[],nd={},FISC={},iv={},ivSin={},fin=conf.fin||{},conIVA=((conf.fiscal||{})[x.soc]||{}).iva!=='no';
    var proy={};x.proy.forEach(function(p){proy[p.id]=p;});
    var suyos=x.proy.filter(function(p){return p.sociedad===x.soc&&p.siembra;}),cierres=((conf.cierres||{})[x.soc]||[]).slice().sort(function(a,b){return a.hasta<b.hasta?-1:1;});
    function pr(id){return P[id]||(P[id]={pool:0,sin:0,rec:0,ven:0});}
    function alerta(k,t,id){AL.push({k:k,t:t,id:id});}
    function terminado(id,f){return !!fin[id]&&f>=fin[id];}
    function asiento(f,g,l,o){
      l=l.filter(function(y){return y.v;});if(!l.length)return null;
      var a=Object.assign({f:f,g:g,l:l},o||{});A.push(a);return a;
    }
    // Un costo común se reparte por hectárea entre los proyectos activos de la sociedad.
    function repartir(v,f){
      var l=suyos.filter(function(p){return !terminado(p.id,f)&&f>=masMes(p.siembra+'-01',-6)&&f<=masMes(x.cosecha(p)||'2999-01-01',3);});
      if(!l.length)l=suyos.filter(function(p){return !terminado(p.id,f);});
      var ha=l.reduce(function(s,p){return s+(+p.ha||0);},0),q=v;
      if(!ha)return [];
      return l.map(function(p,i){var y=i===l.length-1?q:Math.round(v*p.ha/ha);q-=y;return [p.id,y];});
    }
    function esperado(id,f){
      var c=cierres.find(function(c){return f<=c.hasta&&c.esp&&c.esp[id]!=null;});
      return c?ct(c.esp[id]):proy[id]?ct(x.esperado(proy[id])):0;
    }
    // Costo de ventas: la misma proporción que lleva vendida la cosecha (art. 27); todo, si ya terminó.
    function reconocer(id,f,doc){
      var s=pr(id);if(!s.ven&&!terminado(id,f))return;
      var e=esperado(id,f),q=terminado(id,f)?1:e>0?Math.min(1,s.ven/e):1,d=Math.round(s.pool*q)-s.rec;
      if(!d)return;
      s.rec+=d;noDed(f,s.pool?d*s.sin/s.pool:0);
      asiento(f,'Costo de la fruta vendida · '+(proy[id]?proy[id].nombre:''),[{c:'5-01-01',v:d,p:id},{c:'1-07-01',v:-d,p:id}],{auto:'costo',doc:doc});
    }
    function noDed(f,v){var y=f.slice(0,4);nd[y]=(nd[y]||0)+v;}
    function quien(t){return t.proveedor||'';}
    function gasto(t,f){
      var tot=ct(x.crc(t)),imp=conIVA&&t.factura?Math.min(tot,ct(t.imp)):0,base=tot-imp,c=cuentaDe(t.cat,'Gasto',conf,!!t.projId),l=[],toca=[],sin=!t.factura;
      if(c==='1-06-03'&&base<=ct(x.menor||0))c=t.projId?'1-07-01':'5-04-03';
      if(c==='1-07-01'){
        var pa=t.projId?[[t.projId,base]]:repartir(base,f);
        if(!pa.length)c='5-05-98';
        else pa.forEach(function(y){
          if(terminado(y[0],f)){l.push({c:'5-01-01',v:y[1],p:y[0]});if(sin)noDed(f,y[1]);}
          else{var s=pr(y[0]);s.pool+=y[1];if(sin)s.sin+=y[1];l.push({c:'1-07-01',v:y[1],p:y[0]});toca.push(y[0]);}
        });
      }
      if(c!=='1-07-01'){
        l.push({c:c,v:base,p:t.projId||null});
        if(c==='1-06-03')acts.push({id:t.id,n:t.desc,f:f,v:base,vida:((conf.activos||{})[t.id]||{}).vida||10,sin:sin});
        else if(c==='5-05-99'||(sin&&/^5/.test(c)&&c!=='5-05-01'))noDed(f,base);
      }
      l.push({c:'1-05-01',v:imp});
      if(t.pago==='credito'){l.push({c:'2-01-01',v:-tot,t:quien(t)});docs[t.id]={t:t,tot:tot,pag:0,tipo:'P'};}
      else if(/^socio/.test(t.pago||''))l.push({c:'3-01-02',v:-tot,t:t.pago.slice(6)||t.socio});
      else l.push({c:'1-01-02',v:-tot});
      asiento(f,t.desc||t.cat,l,{doc:{k:'tx',id:t.id},fact:t.factura||'',ter:quien(t),iva:imp});
      toca.forEach(function(id){reconocer(id,f,{k:'tx',id:t.id});});
    }
    function ingreso(t,f){
      var tot=ct(x.crc(t)),imp=conIVA?Math.min(tot,ct(t.imp)):0,base=tot-imp,c=cuentaDe(t.cat,'Ingreso',conf,!!t.projId),l=[];
      if(c==='3-01-02')return aporte(t,f);
      if(t.pago==='credito'){l.push({c:'1-02-01',v:tot,t:quien(t)});docs[t.id]={t:t,tot:tot,pag:0,tipo:'C'};}else l.push({c:'1-01-02',v:tot});
      l.push({c:c,v:-base,p:t.projId||null},{c:'2-03-01',v:-imp});
      asiento(f,t.desc||t.cat,l,{doc:{k:'tx',id:t.id},fact:t.factura||'',ter:quien(t),iva:-imp});
      if(c!=='4-01-01')return;
      if(!t.projId){alerta('ventaSinProyecto','Una venta de fruta no dice de qué proyecto es: no se le puede calcular el costo.',t.id);return;}
      pr(t.projId).ven+=base;reconocer(t.projId,f,{k:'tx',id:t.id});
    }
    function aporte(t,f){var v=ct(x.crc(t));asiento(f,t.desc||'Aporte de capital',[{c:'1-01-02',v:v},{c:'3-01-02',v:-v,t:t.socio||'',p:t.projId||null}],{doc:{k:'tx',id:t.id},ter:t.socio||''});}
    function pago(t,f){
      var v=ct(x.crc(t)),d=docs[t.ref],co=t.tipo==='Cobro';
      if(!d||d.tipo!==(co?'C':'P'))alerta('pagoSuelto','Un '+(co?'cobro':'pago')+' no está amarrado a ninguna factura a crédito.',t.id);
      else{d.pag+=v;if(d.pag>d.tot)alerta('pagoDemas','Una factura tiene pagos por más de su monto.',t.id);}
      asiento(f,t.desc||(co?'Cobro de factura':'Pago de factura'),co?[{c:'1-01-02',v:v},{c:'1-02-01',v:-v,t:quien(t)}]:[{c:'2-01-01',v:v,t:quien(t)},{c:'1-01-02',v:-v}],{doc:{k:'tx',id:t.id},ter:quien(t)});
    }
    function distribucion(t,f){
      var v=ct(x.crc(t)),r=Math.min(v,ct(t.imp));
      asiento(f,t.desc||'Distribución de utilidades',[{c:'3-02-03',v:v,t:t.socio||''},{c:'2-03-03',v:-r},{c:'1-01-02',v:-(v-r)}],{doc:{k:'tx',id:t.id},ter:t.socio||''});
    }
    function ajuste(t,f){
      var q=String(t.cat).split('>'),v=ct(x.crc(t));
      if(!CTA[q[0]]||!CTA[q[1]]||q[0]===q[1]){alerta('ajusteMalo','Un ajuste no tiene cuentas válidas.',t.id);return;}
      asiento(f,t.desc||'Ajuste',[{c:q[0],v:v,p:t.projId||null},{c:q[1],v:-v,p:t.projId||null}],{doc:{k:'tx',id:t.id},ajuste:true});
    }
    // Kardex a costo promedio. La compra ya está en el cultivo: lo que entra a bodega sale de ahí y vuelve al usarse.
    function kardex(i,f){
      var k=sinT(i.insumo).trim()+'|'+sinT(i.u).trim(),e=iv[k]||(iv[k]={c:0,v:0,s:0}),q=i.cant,v,l=[],doc={k:'inv',id:i.id},o=proy[i.projId],tx=i.ref&&x.tx.find(function(t){return String(t.id)===String(i.ref);});
      if(!q)return;
      if(q>0)v=i.monto?ct(x.crc(i)):Math.round(e.c>0?e.v/e.c*q:0);
      else v=e.c+q<=1e-9?e.v:Math.min(e.v,Math.round(e.v/e.c*-q));
      if(!(v>0)){e.c+=q;if(e.c<1e-9){e.c=0;e.v=0;e.s=0;}return;}
      if(i.cat==='Ajuste'){
        asiento(f,'Conteo de '+i.insumo,q<0?[{c:'5-01-02',v:v},{c:'1-03-01',v:-v}]:[{c:'1-03-01',v:v},{c:'5-01-02',v:-v}],{doc:doc,auto:'kardex'});
        if(q<0&&e.v){var m=v*e.s/e.v;noDed(f,m);e.s-=m;}
      }else{
        var pa=o?[[o.id,v]]:tx&&tx.projId?[[tx.projId,v]]:repartir(v,f);
        if(!pa.length)pa=[[null,v]];
        if(q>0){
          l.push({c:'1-03-01',v:v});
          pa.forEach(function(y){var s=pr(y[0]),z=s.pool>0?y[1]*Math.min(1,s.sin/s.pool):0;s.pool-=y[1];s.sin-=z;e.s+=z;l.push({c:'1-07-01',v:-y[1],p:y[0]});if(s.pool<0)alerta('bodegaSinCompra','Hay insumos en bodega sin su compra registrada en Movimientos.',i.id);});
        }else{
          l.push({c:'1-03-01',v:-v});var ms=e.v?v*e.s/e.v:0;e.s-=ms;
          pa.forEach(function(y){
            if(y[0]!=null&&terminado(y[0],f)){l.push({c:'5-01-01',v:y[1],p:y[0]});noDed(f,ms*y[1]/v);}
            else{var s=pr(y[0]);s.pool+=y[1];s.sin+=ms*y[1]/v;l.push({c:'1-07-01',v:y[1],p:y[0]});}
          });
        }
        asiento(f,(q>0?'Entrada a bodega: ':'Uso en campo: ')+i.insumo,l,{doc:doc,auto:'kardex'});
        pa.forEach(function(y){if(y[0]!=null)reconocer(y[0],f,doc);});
      }
      e.c+=q;e.v+=q>0?v:-v;if(e.c<1e-9){e.c=0;e.v=0;e.s=0;}
    }
    function saldo(c){return A.reduce(function(s,a){return s+a.l.reduce(function(z,y){return z+(y.c===c?y.v:0);},0);},0);}
    // El IVA a favor se compensa contra el IVA por pagar al cierre de cada período de declaración.
    function liquidarIVA(f){var a=saldo('1-05-01'),b=-saldo('2-03-01'),m=Math.min(a,b);if(m>0)asiento(f,'Liquidación del IVA del período',[{c:'2-03-01',v:m},{c:'1-05-01',v:-m}],{auto:'iva'});}
    function depreciar(f){
      acts.forEach(function(a){
        var n=(+f.slice(0,4)-+a.f.slice(0,4))*12+ +f.slice(5,7)-+a.f.slice(5,7),T=a.vida*12;
        if(n<1||n>T)return;
        var v=Math.round(a.v*n/T)-Math.round(a.v*(n-1)/T);a.dep=(a.dep||0)+v;
        if(a.sin)noDed(f,v);
        asiento(f,'Depreciación · '+a.n,[{c:'5-03-01',v:v},{c:'1-06-98',v:-v}],{auto:'dep',doc:{k:'tx',id:a.id}});
      });
    }
    function resultado(y){
      var r={ing:0,gas:0};
      A.forEach(function(a){if(a.f.slice(0,4)!==String(y)||a.cierre)return;a.l.forEach(function(l){if(l.c[0]==='4')r.ing-=l.v;else if(l.c[0]==='5'&&l.c!=='5-06-01')r.gas+=l.v;});});
      return r;
    }
    // Conciliación fiscal: utilidad contable + no deducibles − pérdidas de los 5 períodos anteriores.
    function renta(y,f){
      var r=resultado(y),u=r.ing-r.gas,n=Math.round(nd[y]||0),base=u+n,usa=0;
      if(base>0)for(var k=y-5;k<y&&usa<base;k++){var pz=FISC[k];if(pz&&pz.queda>0){var z=Math.min(pz.queda,base-usa);pz.queda-=z;usa+=z;}}
      var im=x.renta&&base-usa>0?ct(x.renta((base-usa)/100,r.ing/100,y)):0;
      FISC[y]={ing:r.ing,gas:r.gas,antes:u,noDed:n,perdidas:usa,base:Math.max(0,base-usa),imp:im,queda:base<0?-base:0,completo:f.slice(5)==='12-31'};
      if(im)asiento(f,'Impuesto sobre la renta '+y+(FISC[y].completo?'':' (estimado a la fecha)'),[{c:'5-06-01',v:im},{c:'2-03-02',v:-im}],{auto:'renta'});
    }
    function cerrarAnio(y,f){
      var s={},l=[],t=0;
      A.forEach(function(a){if(a.f.slice(0,4)!==String(y)||a.cierre)return;a.l.forEach(function(q){if(/^[45]/.test(q.c)||q.c==='3-02-03')s[q.c]=(s[q.c]||0)+q.v;});});
      Object.keys(s).sort().forEach(function(c){if(s[c]){l.push({c:c,v:-s[c]});t+=s[c];}});
      l.push({c:'3-02-01',v:t});asiento(f,'Cierre del período fiscal '+y,l,{auto:'cierre',cierre:true});
      // Código de Comercio art. 99: 5 % de la utilidad del año a reserva legal, hasta el 10 % del capital social.
      var u=(s['3-02-03']||0)-t,q=Math.min(Math.round(u*.05),Math.round(-saldo('3-01-01')*.10)+saldo('3-01-03'));
      if(q>0)asiento(f,'Reserva legal '+y+' (5 % de la utilidad)',[{c:'3-02-01',v:q},{c:'3-01-03',v:-q}],{auto:'reserva'});
    }
    // ── Eventos en orden ──
    var ev=[],OR={Ajuste:0,Aporte:1,Gasto:2,Ingreso:4,Pago:5,Cobro:5,'Distribución':6},FN={Ajuste:ajuste,Aporte:aporte,Gasto:gasto,Ingreso:ingreso,Pago:pago,Cobro:pago,'Distribución':distribucion};
    x.tx.forEach(function(t){
      if(x.socDe(t)!==x.soc||!FN[t.tipo])return;
      var f=String(t.fecha).slice(0,10);if(!/^\d{4}-\d\d-\d\d$/.test(f)||f>x.corte)return;
      ev.push([f,OR[t.tipo],+t.id||0,FN[t.tipo],t]);
    });
    (x.inv||[]).forEach(function(i){var f=String(i.fecha).slice(0,10);if(i.soc===x.soc&&f<=x.corte)ev.push([f,3,+i.id||0,kardex,i]);});
    Object.keys(fin).forEach(function(id){if(proy[id]&&proy[id].sociedad===x.soc&&fin[id]<=x.corte)ev.push([fin[id],7,+id,function(p,f){reconocer(p.id,f,{k:'proy',id:p.id});},proy[id]]);});
    if(ev.length){
      var ini=ev.reduce(function(a,b){return a[0]<b[0]?a:b;})[0],y0=+ini.slice(0,4),y1=+x.corte.slice(0,4),mens=((conf.fiscal||{})[x.soc]||{}).iva==='mensual';
      for(var y=y0;y<=y1;y++)for(var m=1;m<=12;m++){var fm=finMes(y,m);if(fm<ini||fm>x.corte)continue;ev.push([fm,8,0,function(a,f){depreciar(f);},null]);if(conIVA&&(mens||m%4===0))ev.push([fm,9,0,function(a,f){liquidarIVA(f);},null]);}
      ev.sort(function(a,b){return a[0]<b[0]?-1:a[0]>b[0]?1:a[1]-b[1]||a[2]-b[2];});
      var j=0;
      for(y=y0;y<=y1;y++){
        for(;j<ev.length&&+ev[j][0].slice(0,4)===y;j++)ev[j][3](ev[j][4],ev[j][0]);
        var fe=y+'-12-31';if(fe>x.corte)fe=x.corte;
        renta(y,fe);if(fe.slice(5)==='12-31')cerrarAnio(y,fe);
      }
    }
    var c={};A.forEach(function(a){var y=a.f.slice(0,4);c[y]=(c[y]||0)+1;a.n=y+'-'+String(c[y]).padStart(4,'0');});
    return {soc:x.soc,corte:x.corte,A:A,P:P,docs:docs,activos:acts,alertas:AL,fiscal:FISC,noDed:nd,bodega:iv};
  }

  // ── Consultas sobre los asientos ──
  function sumas(L,desde,hasta,sinCierre){
    var s={};
    L.A.forEach(function(a){
      if(hasta&&a.f>hasta||sinCierre&&a.cierre)return;
      a.l.forEach(function(l){var e=s[l.c]||(s[l.c]={c:l.c,ini:0,d:0,h:0,fin:0});if(desde&&a.f<desde)e.ini+=l.v;else if(l.v>0)e.d+=l.v;else e.h-=l.v;e.fin+=l.v;});
    });
    return s;
  }
  function comprobacion(L,desde,hasta){var s=sumas(L,desde,hasta);return Object.keys(s).sort().map(function(c){return s[c];});}
  function mayor(L,c,desde,hasta,proj){
    var v=0,r=[];
    L.A.forEach(function(a){if(hasta&&a.f>hasta)return;a.l.forEach(function(l){if(l.c!==c||proj!=null&&l.p!==proj)return;v+=l.v;if(!desde||a.f>=desde)r.push({a:a,v:l.v,s:v,p:l.p,t:l.t});});});
    return r;
  }
  var enCRC=function(v){return v/100;};
  // Estado de resultados del rango.
  function resultados(L,desde,hasta){
    var g={},sel={};
    L.A.forEach(function(a){if(a.cierre||desde&&a.f<desde||hasta&&a.f>hasta)return;a.l.forEach(function(l){if(/^[45]/.test(l.c))sel[l.c]=(sel[l.c]||0)-l.v;});});
    Object.keys(sel).sort().forEach(function(c){var k=CTA[c].g;(g[k]||(g[k]=[])).push({c:c,n:nombre(c),v:sel[c]});});
    var S=function(k){return (g[k]||[]).reduce(function(t,y){return t+y.v;},0);};
    var r={g:g,ventas:S('ventas'),costo:-S('costo'),operacion:-S('operacion'),admin:-S('admin'),finin:S('finin'),fingas:-S('fingas'),renta:-S('renta')};
    r.bruta=r.ventas-r.costo;r.operativa=r.bruta-r.operacion-r.admin;r.antes=r.operativa+r.finin-r.fingas;r.neta=r.antes-r.renta;
    return r;
  }
  // Estado de situación financiera a una fecha. El efectivo no puede ser negativo: lo que falta
  // es plata que alguien puso y no está registrada, y se muestra como «fondos por identificar».
  function situacion(L,f){
    var s=sumas(L,null,f),v=function(c){return s[c]?s[c].fin:0;},G=function(g){return CUENTAS.filter(function(c){return c[2]===g;}).reduce(function(t,c){return t+v(c[0]);},0);};
    var caja=G('efectivo'),falta=Math.max(0,-caja),b={efectivo:Math.max(0,caja),identificar:falta-G('identificar'),cxc:G('cxc'),inventario:G('inventario'),cultivo:G('cultivo'),impfavor:G('impfavor'),anticipado:G('anticipado'),ppe:G('ppe'),
      proveedores:-G('proveedores'),laboral:-G('laboral'),impuestos:-G('impuestos'),socios:-G('socios'),prestamos:-G('prestamos'),capital:-G('capital'),aportes:-G('aportes'),reserva:-G('reserva'),acumuladas:-G('acumuladas'),distribuidas:-G('distribuidas')};
    b.periodo=-Object.keys(s).reduce(function(t,c){return t+(/^[45]/.test(c)?s[c].fin:0);},0);
    b.actCorr=b.efectivo+b.cxc+b.inventario+b.cultivo+b.impfavor+b.anticipado;b.activo=b.actCorr+b.ppe;
    b.pasCorr=b.proveedores+b.laboral+b.impuestos+b.socios+b.identificar;b.pasivo=b.pasCorr+b.prestamos;
    b.patrimonio=b.capital+b.aportes+b.reserva+b.acumuladas+b.distribuidas+b.periodo;b.dif=b.activo-b.pasivo-b.patrimonio;b.caja=caja;
    return b;
  }
  var FLUJO=[['ventas','Cobros por ventas','op'],['produccion','Pagos por producción, insumos y proveedores','op'],['personal','Pagos al personal','op'],['gastos','Pagos por gastos de operación y administración','op'],['impuestos','Impuestos pagados y cobrados','op'],['otros','Otros movimientos de operación','op'],
    ['equipo','Compra de maquinaria y equipo','inv'],['aportes','Aportes de socios','fin'],['prestamos','Préstamos recibidos menos abonos','fin'],['utilidades','Utilidades distribuidas','fin'],['identificar','Fondos por identificar (aportes sin registrar)','fin']];
  function claseFlujo(c){return /^4|^1-02-01/.test(c)?'ventas':/^1-0[37]|^5-01|^2-01/.test(c)?'produccion':/^5-02|^2-02/.test(c)?'personal':/^5-0[34]|^5-05/.test(c)?'gastos':/^1-05|^2-03|^5-06/.test(c)?'impuestos':/^1-06/.test(c)?'equipo':/^3-01/.test(c)?'aportes':/^2-05/.test(c)?'prestamos':/^3-02/.test(c)?'utilidades':'otros';}
  // Método directo: cada colón que entra o sale de caja se explica con la otra cara de su asiento.
  function flujos(L,desde,hasta){
    var r={},i=0,f=0;
    L.A.forEach(function(a){
      if(hasta&&a.f>hasta)return;
      var c=a.l.reduce(function(s,l){return s+(/^1-01/.test(l.c)?l.v:0);},0);if(!c)return;
      f+=c;if(desde&&a.f<desde){i+=c;return;}
      // El IVA sigue a su operación: el de una venta es cobro de ventas; el de una compra, pago de esa compra.
      var otras=a.l.filter(function(l){return !/^1-01/.test(l.c);}),imp=/^1-05|^2-03/,pr=otras.find(function(l){return !imp.test(l.c);}),kp=pr&&claseFlujo(pr.c);
      otras.forEach(function(l){var k=imp.test(l.c)&&kp||claseFlujo(l.c);r[k]=(r[k]||0)-l.v;});
    });
    var F=function(c){return Math.max(0,-c);};r.identificar=(r.identificar||0)+F(f)-F(i);
    var T=function(g){return FLUJO.reduce(function(s,y){return s+(y[2]===g?r[y[0]]||0:0);},0);};
    return {l:r,op:T('op'),inv:T('inv'),fin:T('fin'),ini:Math.max(0,i),final:Math.max(0,f)};
  }
  function patrimonio(L,desde,hasta){
    var ayer=desde?iso(+desde.slice(0,4),+desde.slice(5,7),+desde.slice(8,10)-1):'1900-01-01',a=situacion(L,ayer),b=situacion(L,hasta),r=resultados(L,desde,hasta),dis=0;
    L.A.forEach(function(q){if(q.cierre||desde&&q.f<desde||q.f>hasta)return;q.l.forEach(function(l){if(l.c==='3-02-03')dis+=l.v;});});
    var ac=function(z){return z.acumuladas+z.distribuidas+z.periodo;},res=b.reserva-a.reserva;
    return {ini:[a.capital,a.aportes,a.reserva,ac(a)],apo:[b.capital-a.capital,b.aportes-a.aportes,0,0],util:[0,0,0,r.neta],reserva:[0,0,res,-res],dis:[0,0,0,-dis],otros:[0,0,0,ac(b)-ac(a)-r.neta+dis+res],fin:[b.capital,b.aportes,b.reserva,ac(b)]};
  }
  function porTercero(L,c,hasta){var r={};L.A.forEach(function(a){if(hasta&&a.f>hasta)return;a.l.forEach(function(l){if(l.c===c)r[l.t||'']=(r[l.t||'']||0)-l.v;});});return Object.keys(r).map(function(k){return {n:k,v:r[k]};}).filter(function(y){return y.v;}).sort(function(a,b){return b.v-a.v;});}
  function porProyecto(L,c,hasta){var r={};L.A.forEach(function(a){if(hasta&&a.f>hasta)return;a.l.forEach(function(l){if(l.c===c)r[l.p]=(r[l.p]||0)+l.v;});});return r;}
  function abiertos(L,tipo){return Object.keys(L.docs).map(function(k){return L.docs[k];}).filter(function(d){return d.tipo===tipo&&d.tot-d.pag>0;}).map(function(d){return {t:d.t,tot:d.tot,pag:d.pag,debe:d.tot-d.pag,vence:d.t.vence||String(d.t.fecha).slice(0,10)};}).sort(function(a,b){return a.vence<b.vence?-1:1;});}
  // Lista de control: si algo no cuadra, se dice cuál y por cuánto.
  function revisar(L,desde,hasta){
    var mal=L.A.filter(function(a){return a.l.reduce(function(s,l){return s+l.v;},0)!==0;}),b=situacion(L,hasta),r=resultados(L,desde,hasta),e=flujos(L,desde,hasta),p=patrimonio(L,desde,hasta),t=comprobacion(L,desde,hasta),D=0,H=0;
    t.forEach(function(y){D+=y.d;H+=y.h;});var suma=function(v){return v.reduce(function(s,y){return s+y;},0);};
    return [['Cada asiento suma igual en el debe y el haber',!mal.length,L.A.length+' asientos'],['El balance de comprobación cuadra',D===H,D-H],['Activo = Pasivo + Patrimonio',b.dif===0,b.dif],
      ['El patrimonio del balance coincide con el estado de cambios',suma(p.fin)===b.patrimonio&&suma(p.otros)===0,b.patrimonio-suma(p.fin)],['El efectivo final coincide con el flujo de efectivo',e.ini+e.op+e.inv+e.fin===e.final&&e.final===b.efectivo,e.final-b.efectivo]];
  }

  // ── Cierre de períodos: huella SHA-256 de los asientos ──
  function sha256(s){
    var K=[],H=[],R=function(v,n){return v>>>n|v<<32-n;},i,j,b=unescape(encodeURIComponent(s)),w=[];
    for(i=2;K.length<64;i++){for(j=2;j*j<=i&&i%j;j++);if(j*j>i){if(H.length<8)H.push(Math.pow(i,.5)*4294967296|0);K.push(Math.pow(i,1/3)*4294967296|0);}}
    var L=b.length*8;b+='\x80';while(b.length%64!==56)b+='\x00';
    for(i=0;i<b.length;i++)w[i>>2]=(w[i>>2]||0)|b.charCodeAt(i)<<(3-i%4)*8;
    w.push(Math.floor(L/4294967296));w.push(L|0);
    for(j=0;j<w.length;j+=16){
      var W=w.slice(j,j+16),h=H.slice();
      for(i=0;i<64;i++){
        if(i>15){var a=W[i-15],e=W[i-2];W[i]=W[i-16]+(R(a,7)^R(a,18)^a>>>3)+W[i-7]+(R(e,17)^R(e,19)^e>>>10)|0;}
        var t1=h[7]+(R(h[4],6)^R(h[4],11)^R(h[4],25))+(h[4]&h[5]^~h[4]&h[6])+K[i]+W[i]|0,t2=(R(h[0],2)^R(h[0],13)^R(h[0],22))+(h[0]&h[1]^h[0]&h[2]^h[1]&h[2])|0;
        h=[t1+t2|0,h[0],h[1],h[2],h[3]+t1|0,h[4],h[5],h[6]];
      }
      for(i=0;i<8;i++)H[i]=H[i]+h[i]|0;
    }
    return H.map(function(v){return (v>>>0).toString(16).padStart(8,'0');}).join('');
  }
  function resumenCierre(L,hasta){
    var t=[],ms={},n=0,d=0;
    L.A.forEach(function(a){if(a.f>hasta)return;n++;var k=a.f.slice(0,7),q=0;a.l.forEach(function(l){if(l.v>0)q+=l.v;});d+=q;ms[k]=ms[k]||[0,0];ms[k][0]++;ms[k][1]+=q;
      t.push(a.f+'~'+(a.doc?a.doc.k+a.doc.id:a.auto)+'~'+a.l.map(function(l){return l.c+':'+l.v+':'+(l.p||'');}).join(','));});
    return {n:n,debe:d,meses:ms,huella:sha256(t.join('\n'))};
  }
  function verificarCierre(L,c){
    var r=resumenCierre(L,c.hasta);
    return {ok:r.huella===c.huella,r:r,meses:Object.keys(Object.assign({},r.meses,c.meses||{})).sort().filter(function(k){return JSON.stringify(r.meses[k])!==JSON.stringify((c.meses||{})[k]);})};
  }

  // ── Excel (.xlsx) sin librerías: un ZIP sin comprimir con sus hojas ──
  // hojas: [{n:nombre, w:[anchos], f:[fila,…]}]; una fila es una lista de textos y números; fila.b = negrita.
  function xlsx(hojas){
    var X=function(v){return String(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});};
    var col=function(i){var s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s;};
    var H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',M='http://schemas.openxmlformats.org/spreadsheetml/2006/main',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships',K='http://schemas.openxmlformats.org/package/2006/',S='application/vnd.openxmlformats-officedocument.spreadsheetml.',f=[];
    var cada=function(fn){return hojas.map(fn).join('');};
    f.push(['[Content_Types].xml',H+'<Types xmlns="'+K+'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+S+'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="'+S+'styles+xml"/>'+cada(function(h,i){return '<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="'+S+'worksheet+xml"/>';})+'</Types>']);
    f.push(['_rels/.rels',H+'<Relationships xmlns="'+K+'relationships"><Relationship Id="rId1" Type="'+R+'/officeDocument" Target="xl/workbook.xml"/></Relationships>']);
    f.push(['xl/workbook.xml',H+'<workbook xmlns="'+M+'" xmlns:r="'+R+'"><sheets>'+cada(function(h,i){return '<sheet name="'+X(h.n.replace(/[\[\]:*?\/\\]/g,' ').slice(0,31))+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>';})+'</sheets></workbook>']);
    f.push(['xl/_rels/workbook.xml.rels',H+'<Relationships xmlns="'+K+'relationships">'+cada(function(h,i){return '<Relationship Id="rId'+(i+1)+'" Type="'+R+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>';})+'<Relationship Id="rId'+(hojas.length+1)+'" Type="'+R+'/styles" Target="styles.xml"/></Relationships>']);
    var F='<sz val="10"/><name val="Calibri"/></font>',xf=function(n,b,w){return '<xf numFmtId="'+n+'" fontId="'+b+'" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"'+(w?' applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>':'/>');};
    f.push(['xl/styles.xml',H+'<styleSheet xmlns="'+M+'"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00;(#,##0.00);0.00"/></numFmts><fonts count="2"><font>'+F+'<font><b/>'+F+'</fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4">'+xf(0,0,1)+xf(0,1,1)+xf(164,0)+xf(164,1)+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>']);
    hojas.forEach(function(h,i){
      f.push(['xl/worksheets/sheet'+(i+1)+'.xml',H+'<worksheet xmlns="'+M+'">'+(h.w?'<cols>'+h.w.map(function(w,j){return '<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+w+'" customWidth="1"/>';}).join('')+'</cols>':'')+'<sheetData>'+h.f.map(function(fl,r){
        return '<row r="'+(r+1)+'">'+fl.map(function(v,c){if(v===''||v==null)return '';var d=col(c)+(r+1);return typeof v==='number'&&isFinite(v)?'<c r="'+d+'" s="'+(fl.b?3:2)+'"><v>'+v+'</v></c>':'<c r="'+d+'" s="'+(fl.b?1:0)+'" t="inlineStr"><is><t xml:space="preserve">'+X(v)+'</t></is></c>';}).join('')+'</row>';}).join('')+'</sheetData></worksheet>']);
    });
    var T=[],i,j,c;for(i=0;i<256;i++){for(c=i,j=0;j<8;j++)c=c&1?c>>>1^0xEDB88320:c>>>1;T[i]=c>>>0;}
    var out=[],cen=[],pos=0,E=new TextEncoder(),w=function(l){var b=[];l.forEach(function(x){for(var k=0;k<x[1];k++)b.push(x[0]>>>8*k&255);});return new Uint8Array(b);};
    f.forEach(function(a){
      var n=E.encode(a[0]),d=E.encode(a[1]),k=0xFFFFFFFF;for(var q=0;q<d.length;q++)k=T[(k^d[q])&255]^k>>>8;k=(k^0xFFFFFFFF)>>>0;
      var com=[[20,2],[0x800,2],[0,2],[0,2],[0x5821,2],[k,4],[d.length,4],[d.length,4],[n.length,2],[0,2]];
      out.push(w([[0x04034b50,4]].concat(com)),n,d);
      cen.push(w([[0x02014b50,4],[20,2]].concat(com,[[0,2],[0,2],[0,2],[0,4],[pos,4]])),n);
      pos+=30+n.length+d.length;
    });
    var tam=cen.reduce(function(s,b){return s+b.length;},0);
    out=out.concat(cen,[w([[0x06054b50,4],[0,2],[0,2],[f.length,2],[f.length,2],[tam,4],[pos,4],[0,2]])]);
    var R2=new Uint8Array(out.reduce(function(s,b){return s+b.length;},0)),o=0;out.forEach(function(b){R2.set(b,o);o+=b.length;});
    return R2;
  }
  return {CUENTAS:CUENTAS,xlsx:xlsx,CTA:CTA,DESTINOS:DESTINOS,CULTIVO:CULTIVO,FLUJO:FLUJO,nombre:nombre,cuentaDe:cuentaDe,libro:libro,sumas:sumas,comprobacion:comprobacion,mayor:mayor,resultados:resultados,situacion:situacion,flujos:flujos,patrimonio:patrimonio,porTercero:porTercero,porProyecto:porProyecto,abiertos:abiertos,revisar:revisar,sha256:sha256,resumenCierre:resumenCierre,verificarCierre:verificarCierre,enCRC:enCRC,finMes:finMes,masMes:masMes};
})();
if(typeof module!=='undefined')module.exports=CTB;
