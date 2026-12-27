/* Costa Piña · Precios de mercado (26/12/2026)
   Datos públicos de mercado_datos.js (CNP y PIMA-CENADA) más los precios que se anoten en el panel. */
var MER={r:'3'},MER_S=[['CENADA','#257de0','mayorista'],['Mercado Borbón','#f47230','mayorista'],['Ferias del agricultor','#00b894','al cliente'],['Supermercados','#f2a600','al cliente']];
var MER_F=[['CNP, informe semanal de frutas','https://www.cnp.go.cr/sim/Precios_Nac_Mensuales.aspx'],['CNP, exportación e insumos','https://www.cnp.go.cr/sim/frutas.aspx'],['PIMA-CENADA, boletín diario','https://bpm.pima.go.cr/cm.aspx?id=4'],['PIMA, índices estacionales','https://www.pima.go.cr/reporte-indices-estacionales/']];
function merD(n){n=String(n);return new Date(+n.slice(0,4),+n.slice(4,6)-1,+n.slice(6,8));}
function merMes(n){n=String(n);return n.slice(0,4)+'-'+n.slice(4,6);}
// Semanas: [AAAAMMDD, CENADA, Borbón, Ferias, Supermercados]; lo anotado en el panel completa o corrige.
function merSem(){
  var m={};MERCADO.sem.concat(listas().mercado||[]).forEach(function(x){var y=m[x[0]]||(m[x[0]]=[x[0],0,0,0,0]);for(var i=1;i<5;i++)if(x[i])y[i]=x[i];});
  return Object.keys(m).sort().map(function(k){return m[k];});
}
function merDesde(meses,i){var d=masMeses(hoyD(),-meses);return merSem().filter(function(x){return merD(x[0])>=d&&(!i||x[i]);});}
function merProm(l,i){return l.length?l.reduce(function(s,x){return s+x[i];},0)/l.length:0;}
// Último precio de la piña mediana en CENADA (el tamaño que reporta el CNP): el más nuevo entre el boletín diario y la serie semanal.
function merHoy(){
  var d=MERCADO.dia[MERCADO.dia.length-1],s=merSem().filter(function(x){return x[1];}).pop(),a={v:d[2][2],f:fechaLocal(d[0]),q:'PIMA'},b={v:s[1],f:merD(s[0]),q:(listas().mercado||[]).some(function(x){return x[0]===s[0]&&x[1];})?'anotado':'CNP'};
  return b.f>a.f?b:a;
}
// Índice estacional calculado con la serie del CNP (años con 10 meses o más; sin los meses dudosos). 1 = promedio del año.
function merEstac(){
  var a={},r=[];
  merSem().forEach(function(x){var k=merMes(x[0]),y=k.slice(0,4),m=+k.slice(5);if(!x[1]||MERCADO.dudosos[k])return;a[y]=a[y]||{};(a[y][m]=a[y][m]||[]).push(x[1]);});
  for(var i=0;i<12;i++)r.push([]);
  Object.keys(a).forEach(function(y){var ms=Object.keys(a[y]);if(ms.length<10)return;var pm={};ms.forEach(function(m){pm[m]=a[y][m].reduce(function(s,v){return s+v;},0)/a[y][m].length;});var t=ms.reduce(function(s,m){return s+pm[m];},0)/ms.length;ms.forEach(function(m){r[m-1].push(pm[m]/t);});});
  return r.map(function(l){return l.length?l.reduce(function(s,v){return s+v;},0)/l.length:null;});
}
// Precio mayorista que cabría esperar en un mes: promedio de 12 meses por el índice de cada fuente.
function merRef(mes){
  var b=merProm(merDesde(12,1),1),l=[MERCADO.ind[mes],merEstac()[mes]].filter(Boolean).map(function(i){return b*i;});
  return {min:Math.min.apply(null,l),max:Math.max.apply(null,l),base:b};
}
function merFob(){var k=Object.keys(MERCADO.fob).filter(function(x){return x.length===7;}).sort(),s=0,t=0;k.forEach(function(x){s+=MERCADO.fob[x][0]*MERCADO.fob[x][1];t+=MERCADO.fob[x][1];});return {v:s/t,ult:MERCADO.fob[k[k.length-1]][0],mes:k[k.length-1],desde:k[0]};}
function merNacional(){return (APP_CALIBRES||CALIBRES_NACIONAL_DEFAULT).reduce(function(s,c){return s+c.pct/100*c.precioCRC;},0);}
// Cuánto está el precio sobre o bajo el promedio.
function merFrase(v,p){var r=Math.round((v/p-1)*100);return r?Math.abs(r)+' % '+(r>0?'sobre':'bajo')+' el promedio del año':'igual al promedio del año';}
function usKg(v,d){return 'US$ '+v.toLocaleString('es-CR',{minimumFractionDigits:d,maximumFractionDigits:d})+'/kg';}
function merPct(a,b){var v=Math.round((a/b-1)*100);return v===0?'igual':(v>0?'+':'−')+Math.abs(v)+' %';}
function anchoG(){var e=document.getElementById('asi-cuerpo'),w=e?e.clientWidth-34:640;return Math.max(300,Math.min(760,w||640));}

function merLineas(l){
  if(l.length<2)return vacio('No hay suficientes semanas en ese rango.');
  var W=anchoG(),H=240,x0=40,x1=W-10,y0=14,y1=H-24,vs=[],h='',t0=+merD(l[0][0]),t1=+merD(l[l.length-1][0]);
  l.forEach(function(x){for(var i=1;i<5;i++)if(x[i])vs.push(x[i]);});
  var lo=Math.floor(Math.min.apply(null,vs)/200)*200,hi=Math.ceil(Math.max.apply(null,vs)/200)*200,X=function(n){return x0+(merD(n)-t0)/(t1-t0)*(x1-x0);},Y=function(v){return y1-(v-lo)/(hi-lo)*(y1-y0);},paso=hi-lo>1000?400:200;
  for(var g=lo;g<=hi;g+=paso)h+='<line x1="'+x0+'" x2="'+x1+'" y1="'+Y(g)+'" y2="'+Y(g)+'" stroke="var(--border)"/><text x="'+(x0-6)+'" y="'+(Y(g)+3.5)+'" style="text-anchor:end">'+g.toLocaleString('es-CR')+'</text>';
  var largo=(t1-t0)/864e5>500,ant='';
  l.forEach(function(x){var d=merD(x[0]),k=largo?String(d.getFullYear()):merMes(x[0]);if(k===ant)return;var pr=!ant;ant=k;if(pr&&largo&&d.getMonth()>8||!largo&&d.getMonth()%2)return;h+='<text x="'+Math.max(x0+12,Math.min(x1-12,X(x[0])))+'" y="'+(H-6)+'">'+(largo?k:MESES_CORTOS[d.getMonth()])+'</text>';});
  MER_S.forEach(function(s,i){
    var p='',antes=null;l.forEach(function(x){if(!x[i+1])return;p+=(antes===null||merD(x[0])-antes>30*864e5?'M':'L')+X(x[0]).toFixed(1)+' '+Y(x[i+1]).toFixed(1);antes=+merD(x[0]);});
    if(p)h+='<path d="'+p+'" fill="none" stroke="'+s[1]+'" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
  });
  l.forEach(function(x,j){
    var a=j?(X(l[j-1][0])+X(x[0]))/2:x0,b=j<l.length-1?(X(x[0])+X(l[j+1][0]))/2:x1,k=merMes(x[0]);
    h+='<rect x="'+a.toFixed(1)+'" y="'+y0+'" width="'+Math.max(1,b-a).toFixed(1)+'" height="'+(y1-y0)+'" fill="transparent" data-tip="'+esc(fmtFechaCorta(isoLocal(merD(x[0])))+' · '+MER_S.map(function(s,i){return x[i+1]?s[0]+' ₡'+x[i+1].toLocaleString('es-CR'):'';}).filter(Boolean).join(' · ')+(MERCADO.dudosos[k]?' · dato dudoso':''))+'"/>';
  });
  var pm={};l.forEach(function(x){(pm[merMes(x[0])]=pm[merMes(x[0])]||[]).push(x);});
  return '<div class="lib-ley">'+MER_S.map(function(s,i){return '<span><i style="background:'+s[1]+'"></i>'+s[0]+' <small>'+s[2]+'</small></span>';}).join('')+'</div><svg class="asi-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Precio de la piña por unidad en cuatro mercados">'+h+'</svg>'+
    '<details class="asi-tabla"><summary>Ver en tabla (promedio por mes)</summary><div class="asi-scroll"><table><tr><th>Mes</th>'+MER_S.map(function(s){return '<th>'+s[0]+'</th>';}).join('')+'</tr>'+Object.keys(pm).sort().reverse().map(function(k){return '<tr><td>'+mesTxt(fechaLocal(k+'-01'))+(MERCADO.dudosos[k]?' *':'')+'</td>'+MER_S.map(function(s,i){var c=pm[k].filter(function(x){return x[i+1];});return '<td>'+(c.length?colones(merProm(c,i+1)):'—')+'</td>';}).join('')+'</tr>';}).join('')+'</table></div></details>';
}
// Barras por mes sobre o bajo el promedio del año, una por fuente.
function merBarras(cos){
  var W=anchoG(),H=190,a=[MERCADO.ind,merEstac()],mx=Math.max.apply(null,a[0].concat(a[1]).filter(Boolean).map(function(v){return Math.abs(v-1);})),y0=82,e=58/mx,paso=W/12,an=Math.min(16,paso*.32),h='<line x1="0" x2="'+W+'" y1="'+y0+'" y2="'+y0+'" stroke="var(--ink4)"/>';
  for(var m=0;m<12;m++){
    var cx=m*paso+paso/2;
    a.forEach(function(f,i){var v=f[m];if(!v)return;var al=Math.max(1.5,Math.abs(v-1)*e),x=cx+(i?1:-an-1);h+='<rect x="'+x+'" y="'+(v>=1?y0-al:y0)+'" width="'+an+'" height="'+al+'" rx="2" fill="'+MER_S[i][1]+'"/>';
      if(!i&&(v===Math.max.apply(null,f)||v===Math.min.apply(null,f)))h+='<text x="'+cx+'" y="'+(v>=1?y0-al-5:y0+al+12)+'" class="v">'+merPct(v,1)+'</text>';});
    var c=cos.indexOf(m)!==-1;
    h+='<text x="'+cx+'" y="'+(H-22)+'"'+(c?' class="v"':'')+'>'+MESES_CORTOS[m]+'</text>'+(c?'<circle cx="'+cx+'" cy="'+(H-10)+'" r="3.5" fill="var(--forest)"/>':'')+
      '<rect x="'+m*paso+'" y="0" width="'+paso+'" height="'+(H-34)+'" fill="transparent" data-tip="'+esc(MES_LARGO[m]+' · PIMA '+merPct(a[0][m],1)+(a[1][m]?' · CNP '+merPct(a[1][m],1):'')+' frente al promedio del año')+'"/>';
  }
  return '<div class="lib-ley"><span><i style="background:'+MER_S[0][1]+'"></i>PIMA, 2018 a 2025</span><span><i style="background:'+MER_S[1][1]+'"></i>Calculado con el CNP, 2021 a hoy</span>'+(cos.length?'<span><i style="background:var(--forest);width:8px;height:8px;border-radius:50%"></i>mes de cosecha</span>':'')+'</div><svg class="asi-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Precio de cada mes frente al promedio del año">'+h+'</svg>'+
    '<details class="asi-tabla"><summary>Ver en tabla</summary><table><tr><th>Mes</th><th>PIMA</th><th>CNP</th></tr>'+MES_LARGO.map(function(n,i){return '<tr><td>'+n+'</td><td>'+merPct(a[0][i],1)+'</td><td>'+(a[1][i]?merPct(a[1][i],1):'—')+'</td></tr>';}).join('')+'</table></details>';
}
function chispa(vs){var W=90,H=22,lo=Math.min.apply(null,vs),hi=Math.max.apply(null,vs),d=hi-lo||1;return '<svg width="'+W+'" height="'+H+'" aria-hidden="true"><polyline fill="none" stroke="'+MER_S[0][1]+'" stroke-width="1.5" points="'+vs.map(function(v,i){return (i/(vs.length-1)*(W-4)+2).toFixed(1)+','+(H-3-(v-lo)/d*(H-6)).toFixed(1);}).join(' ')+'"/></svg>';}
function vMercado(){
  var h=merHoy(),u=merDesde(12,1),p12=merProm(u,1),vs=u.map(function(x){return x[1];}),fob=merFob(),nac=merNacional(),xs=lotesDe('').filter(function(p){return fincaFechas(p);}),cos=uniq(xs.map(function(p){return fincaFechas(p).cosecha.getMonth();}));
  var ex=(listas().mercado||[]).length,l=MER.r==='0'?merSem():merDesde(12*MER.r),td=parseFloat(configExtraValor('tipo_cambio_usd_crc')),bol=MERCADO.dia[MERCADO.dia.length-1];
  return kpis([['Piña mediana en CENADA',colones(h.v),fmtFechaCorta(isoLocal(h.f))+' · '+h.q],['Promedio de 12 meses',colones(p12),'hoy está '+merFrase(h.v,p12).replace(' el promedio del año','').replace(' al promedio del año','')],['Rango de 12 meses',colones(Math.min.apply(null,vs))+' a '+colones(Math.max.apply(null,vs)),'por unidad, CENADA'],['Exportación',usKg(fob.ult,3),'FOB, '+mesTxt(fechaLocal(fob.mes+'-01'))]].concat(tcValido(td)?[['Dólar del día','₡'+td.toLocaleString('es-CR',{maximumFractionDigits:2}),'el panel calcula a ₡'+TC_MERCADO]]:[]))+
    tarjeta('Precio de la piña mediana en el mercado nacional','₡ por unidad','<div class="cb"><div class="lib-chips" style="margin-top:0">'+[['1','1 año'],['3','3 años'],['0','Desde 2021']].map(function(x){return '<button type="button" class="'+(MER.r===x[0]?'on':'')+'" aria-pressed="'+(MER.r===x[0])+'" onclick="MER.r=\''+x[0]+'\';asiPintar()">'+x[1]+'</button>';}).join('')+'</div>'+merLineas(l)+'<p class="asi-nota" style="margin:10px 0 0">Boletín de CENADA del '+fmtFechaCorta(bol[0])+': grande '+colones(bol[1][2])+', mediana '+colones(bol[2][2])+', pequeña '+colones(bol[3][2])+'. La serie del CNP es de piña mediana.</p></div>')+
    tarjeta('Mejor época para vender','frente al promedio del año','<div class="cb">'+merBarras(cos)+'<p class="asi-nota" style="margin:10px 0 0">Las dos fuentes coinciden en que agosto es de los mejores meses y noviembre de los más flojos. En marzo, abril, mayo y julio no coinciden: ahí conviene no confiarse.</p></div>')+
    (xs.length?tarjeta('Tu cosecha frente al mercado','',tabla(['Proyecto','Cosecha','CENADA esperado ese mes','Tu precio nacional','Tu precio de exportación'],xs.map(function(p){var c=fincaFechas(p).cosecha,r=merRef(c.getMonth()),pr=(p.precios||PRECIOS_BASE),x=pr.find(function(y){return y.key==='exp';}),n=pr.find(function(y){return y.key==='nac';});
      return [lk('proyecto',p.id,p.nombre),mesTxt(c),colones(r.min)+(Math.round(r.min)===Math.round(r.max)?'':' a '+colones(r.max)),n&&n.pct>0?colones(nac)+'<small>'+Math.round(nac/r.base*100)+' % del mayorista</small>':'no vende ahí',x&&x.pct>0?usKg(+x.precio,2)+'<small>'+Math.round(x.precio/fob.v*100)+' % del FOB</small>':'no vende ahí'];}))+
      nota('Son precios en puntos distintos de la cadena. CENADA es venta al por mayor de piña mediana en Heredia y el FOB ya incluye empaque, transporte y el margen de la exportadora. En finca se paga menos; sirven para negociar y para ver la tendencia.')):'')+
    tarjeta('Insumos en la zona Huetar Norte','saco de 45 kg',tabla(['Insumo','Último precio','Cambio','Rango del último año','Tendencia'],Object.keys(MERCADO.ins).map(function(n){
      // El CNP dejó de publicar entre 2018 y 2025: solo se compara dentro del último tramo.
      var s=MERCADO.ins[n],z=s[s.length-1],m=function(x){return +x[0].slice(0,4)*12+ +x[0].slice(5);},c=s.filter(function(x){return m(z)-m(x)<=12;}),v=c.map(function(x){return x[1];}),lo=Math.min.apply(null,v),hi=Math.max.apply(null,v);
      return [esc(n),colones(z[1])+'<small>'+mesTxt(fechaLocal(z[0]+'-01'))+'</small>',merPct(z[1],c[0][1])+'<small>desde '+mesTxt(fechaLocal(c[0][0]+'-01'))+'</small>',lo===hi?colones(lo):colones(lo)+' a '+colones(hi),c.length>2?chispa(v):'—'];})))+
    tarjeta('Anotar un precio','','<div class="cb"><div class="asi-form"><div class="field"><label>Fecha</label><input class="fi" type="date" id="me-f" value="'+isoLocal()+'"></div><div class="field"><label>Mercado</label><select class="fi" id="me-s">'+MER_S.map(function(s,i){return '<option value="'+(i+1)+'">'+s[0]+'</option>';}).join('')+'</select></div><div class="field"><label>₡ por piña mediana</label><input class="fi" type="number" min="100" max="5000" id="me-v"></div><button class="btn btn-ghost" onclick="merAnotar()">Anotar</button></div><p class="asi-nota" style="margin:10px 0 0">Para sumar el del reporte de Gobierno Mercados cuando llega.'+(ex?' Hay '+ex+(ex===1?' semana anotada.':' semanas anotadas.'):'')+'</p></div>')+
    tarjeta('Fuentes','','<div class="cb">'+MER_F.map(function(f){return '<div class="soc-lin"><span>'+f[0]+'</span><a href="'+f[1]+'" target="_blank" rel="noopener">abrir</a></div>';}).join('')+'<p class="asi-nota" style="margin:10px 0 0">Datos al '+fmtFechaCorta(MERCADO.hecho)+'. '+Object.keys(MERCADO.dudosos).map(function(k){return mesTxt(fechaLocal(k+'-01'))+': '+MERCADO.dudosos[k].replace(/^El/,'el');}).join('. ')+'. '+Object.keys(MERCADO.faltan).map(function(k){return mesTxt(fechaLocal(k+'-01'))+': '+MERCADO.faltan[k].replace(/^El/,'el');}).join('. ')+'.</p></div>');
}
function merAnotar(){
  var f=document.getElementById('me-f').value,s=+document.getElementById('me-s').value,v=Math.round(parseFloat(document.getElementById('me-v').value));
  if(!f||!(v>=100&&v<=5000)){toast('⚠ Poné la fecha y un precio entre ₡100 y ₡5.000',true);return;}
  var n=+f.replace(/-/g,'');
  cambiarListas(function(l){l.mercado=l.mercado||[];var x=l.mercado.find(function(y){return y[0]===n;});if(!x)l.mercado.push(x=[n,0,0,0,0]);x[s]=v;},'Precio anotado');
}
