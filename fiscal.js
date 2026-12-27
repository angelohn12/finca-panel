/* Costa Piña · Impuestos y calendario fiscal de Costa Rica (26/12/2026)
   Repo PÚBLICO: solo reglas y fuentes públicas. Lo propio de cada sociedad (régimen de IVA,
   PYMPA, planilla) vive en la llave 'listas' de Config. Sin DOM: se prueba en Node.
   Cada diciembre: agregar a RENTA los tramos del año que sigue (decreto de Hacienda). */
var FIS=(function(){
  // Persona jurídica con renta bruta hasta el umbral paga por tramos; arriba del umbral, 30 % plano.
  var RENTA={
    2026:{umbral:119174000,t:[[5621000,.05],[8433000,.10],[11243000,.15],[Infinity,.20]],d:'Decreto 45333-H'},
    2027:{umbral:119829000,t:[[5652000,.05],[8479000,.10],[11305000,.15],[Infinity,.20]],d:'Decreto 46032-H'}
  };
  var SALARIO={2026:462200,2027:462200},RETENCION=.15;
  function delAnio(T,y){var k=Object.keys(T).map(Number).sort();return T[y]||T[y<k[0]?k[0]:k[k.length-1]];}
  function tramos(y){return delAnio(RENTA,y);}
  function renta(neta,bruta,y){
    var r=tramos(y),s=0,a=0;if(!(neta>0))return 0;if(bruta>r.umbral)return neta*.30;
    r.t.forEach(function(x){if(neta>a)s+=(Math.min(neta,x[0])-a)*x[1];a=x[0];});return s;
  }
  function vigente(y){return !!RENTA[y];}
  function juridicas(bruta,y){var b=delAnio(SALARIO,y);return b*(bruta<120*b?.25:bruta<280*b?.30:.50);}
  function activoMenor(y){return delAnio(SALARIO,y)*.25;}

  // ── Días hábiles ──
  function iso(y,m,d){return new Date(Date.UTC(y,m-1,d)).toISOString().slice(0,10);}
  function mas(f,n){return iso(+f.slice(0,4),+f.slice(5,7),+f.slice(8,10)+n);}
  function pascua(y){var a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,g=Math.floor((8*b+13)/25),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),q=h+l-7*m+114;return iso(y,Math.floor(q/31),q%31+1);}
  function feriado(f){var y=+f.slice(0,4),p=pascua(y);return ['01-01','04-11','05-01','07-25','08-02','08-15','08-31','09-15','12-01','12-25'].indexOf(f.slice(5))!==-1||f===mas(p,-3)||f===mas(p,-2);}
  function finde(f){var d=new Date(f+'T00:00:00Z').getUTCDay();return d===0||d===6;}
  function habil(f){while(finde(f)||feriado(f))f=mas(f,1);return f;}

  // ── IVA por período de declaración ──
  function periodoIVA(reg,f){
    var y=+f.slice(0,4),m=+f.slice(5,7);
    if(reg==='mensual')return {id:f.slice(0,7),desde:f.slice(0,7)+'-01',hasta:iso(y,m+1,0),vence:habil(iso(y,m+1,15)),n:null};
    var c=Math.ceil(m/4);return {id:y+'-C'+c,desde:iso(y,c*4-3,1),hasta:iso(y,c*4+1,0),vence:habil(iso(y,c*4+1,15)),n:['I','II','III'][c-1]+' cuatrimestre '+y};
  }
  // Débito fiscal − crédito fiscal, con el saldo a favor que se arrastra. Montos en céntimos.
  function declaracionesIVA(L,reg,hasta){
    if(reg==='no'||!L.A.length)return [];
    var r=[],k={},p=periodoIVA(reg,L.A[0].f),fav=0;
    while(p.desde<=hasta){r.push(k[p.id]=Object.assign(p,{deb:0,cre:0,n1:0,n2:0}));p=periodoIVA(reg,mas(p.hasta,1));}
    L.A.forEach(function(a){if(!a.doc||a.doc.k!=='tx'||a.iva==null)return;var q=k[periodoIVA(reg,a.f).id];if(!q)return;if(a.iva<0){q.deb-=a.iva;q.n1++;}else if(a.iva>0){q.cre+=a.iva;q.n2++;}});
    r.forEach(function(q){q.antes=fav;var s=q.deb-q.cre-fav;q.pagar=Math.max(0,s);fav=q.favor=Math.max(0,-s);});
    return r;
  }

  /* Obligaciones entre dos fechas. c: {iva, pympa:'AAAA-MM-DD', planilla, retenciones:[{f,monto}], sinFactura:['AAAA-MM']}
     m: {iva:{id:₡}, renta:{año:₡}, bruta:{año:₡}} montos estimados. */
  function obligaciones(c,desde,hasta,m){
    c=c||{};m=m||{};var r=[],reg=c.iva||'mensual',y0=+desde.slice(0,4)-1,y1=+hasta.slice(0,4)+1;
    function add(id,f,n,form,que,monto,cond){if(f>=desde&&f<=hasta)r.push({id:id,f:f,n:n,form:form,que:que,monto:monto,cond:cond||''});}
    for(var y=y0;y<=y1;y++){
      if(reg==='rea'){
        [1,2,3].forEach(function(q){var p=periodoIVA('rea',iso(y,q*4,1));add('iva-'+p.id,p.vence,'IVA agropecuario · '+p.n,'151','Se declara aunque dé cero o saldo a favor.',(m.iva||{})[p.id]);});
        add('rea-'+y,habil(iso(y+1,1,31)),'Resumen anual del régimen agropecuario '+y,'152','Resume las tres declaraciones del año.');
      }else if(reg==='mensual')for(var k=1;k<=12;k++){var p=periodoIVA('mensual',iso(y,k,1));add('iva-'+p.id,p.vence,'IVA de '+MES[k-1]+' '+y,'150','Se declara aunque no haya ventas.',(m.iva||{})[p.id]);}
      add('renta-'+y,habil(iso(y+1,3,15)),'Impuesto sobre la renta '+y,'102','Actividad agropecuaria exclusiva: un solo pago, sin pagos parciales.',(m.renta||{})[y]);
      add('juridicas-'+y,habil(iso(y,1,31)),'Impuesto a las personas jurídicas '+y,'169',c.pympa&&c.pympa>=y+'-01-01'?'Exonerado para PYMPA inscrita ante Tributación. Conviene confirmar que aparezca exonerada.':'25 % del salario base si vende menos de 120 salarios base.',c.pympa&&c.pympa>=y+'-01-01'?0:juridicas((m.bruta||{})[y-1]||0,y));
      add('rtbf-'+y,habil(iso(y,4,30)),'Registro de beneficiarios finales '+y,'RTBF','Banco Central, del 1 al 30 de abril, con firma digital del representante.');
      add('tec-'+y,habil(iso(y+1,3,31)),'Timbre de educación y cultura '+y,'TEC','De ₡5.000 a ₡18.000, según el capital declarado en la renta. Se paga en TRIBU-CR o en ventanilla del BCR o el BAC.');
      if(c.planilla){for(k=1;k<=12;k++)add('ccss-'+y+'-'+k,habil(iso(y,k,18)),'Planilla CCSS de '+MES[(k+10)%12],'CCSS','La fecha exacta la publica la CCSS cada mes.');add('aguinaldo-'+y,iso(y,12,20),'Aguinaldo '+y,'','Un mes de salario por año trabajado.');}
      add('cierre-'+y,iso(y,12,31),'Cierre del período fiscal '+y,'','Conteo de bodega, conciliación del banco y cierre del período en Libros.');
    }
    // Informativa 270: una por cada mes con operaciones sin factura electrónica. Las de 2026 vencen juntas (transitorio).
    var sf=(c.sinFactura||[]).slice().sort(),v6=sf.filter(function(k){return k<'2027';}).map(function(k){return MES[+k.slice(5)-1];});
    if(v6.length)add('270-2026','2027-01-25','Informativa de operaciones sin factura 2026','270','Una por cada mes que las tuvo: '+v6.join(', ').replace(/, ([^,]*)$/,' y $1')+'. Solo informa, no se paga nada.');
    sf.slice(v6.length).forEach(function(k){add('270-'+k,habil(iso(+k.slice(0,4),+k.slice(5)+1,25)),'Informativa de operaciones sin factura, '+MES[+k.slice(5)-1]+' '+k.slice(0,4),'270','Lo que se compró o vendió sin factura electrónica ese mes. Solo informa, no se paga nada.');});
    if(c.pympa)add('pympa',c.pympa,'Vence el carné PYMPA','MAG','Renovarlo antes: sostiene el IVA reducido en insumos y la exoneración de personas jurídicas.');
    (c.retenciones||[]).forEach(function(x){add('ret-'+x.id,habil(iso(+x.f.slice(0,4),+x.f.slice(5,7)+1,15)),'Retención sobre utilidades distribuidas','103','15 % de lo distribuido a personas físicas.',x.monto);});
    return r.sort(function(a,b){return a.f<b.f?-1:a.f>b.f?1:0;});
  }
  var MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','setiembre','octubre','noviembre','diciembre'];
  function tarifa(imp,base){var t=base>0?imp/base*100:0;return [0,1,2,4,13].reduce(function(a,b){return Math.abs(b-t)<Math.abs(a-t)?b:a;});}
  var FUENTES=[
    ['Tramos de renta 2027','Decreto 46032-H, La Gaceta 241 del 21/12/2026','https://blog.alegra.com/costa-rica/impuesto-sobre-las-utilidades-2027/'],
    ['Renta agropecuaria: un solo pago, comprobantes y pérdidas a 5 años','Ley 7092, arts. 8, 9 y 22','https://oaf.ucr.ac.cr/sites/default/files/2026-05/Ley%207092.pdf'],
    ['Costos de una cosecha, libros y conciliación fiscal','Reglamento de la Ley de Renta, arts. 27 y 53 a 58','https://costarica.eregulations.org/media/Reglamento%20a%20la%20ley%207092%20del%20impuesto%20sobre%20la%20renta.pdf'],
    ['Libros contables digitales, sin legalizar','Código de Comercio, arts. 251 y 252','https://bufetedecostarica.com/codigo-de-comercio-de-costa-rica/'],
    ['Repartir solo utilidades aprobadas, y reserva legal del 5 % hasta el 10 % del capital','Código de Comercio, arts. 27 y 99','https://bufetedecostarica.com/codigo-de-comercio-de-costa-rica/'],
    ['Retención del 15 % sobre utilidades a personas físicas','Ley 7092, art. 18','https://oaf.ucr.ac.cr/sites/default/files/2026-05/Ley%207092.pdf'],
    ['Régimen Especial Agropecuario','IVA cada cuatro meses','https://observador.cr/el-abc-del-regimen-especial-agropecuario/'],
    ['Personas jurídicas 2027','Ley 9428','https://blog.alegra.com/costa-rica/impuesto-personas-juridicas/'],
    ['Operaciones sin factura electrónica: declaración informativa 270','Resolución MH-DGT-RES-0055-2025, art. 3','https://www.imprentanacional.go.cr/pub/2025/11/03/ALCA140_03_11_2025.pdf'],
    ['La 270 vence el día 25, y todo 2026 el 25 de enero de 2027','Resolución MH-DGT-RES-0010-2026','https://www.imprentanacional.go.cr/pub/2026/03/20/ALCA30_20_03_2026.pdf'],
    ['Timbre de educación y cultura','Ley 5923','https://siemprealdia.co/costa-rica/impuestos/timbre-fiscal-en-costa-rica/'],
    ['Fechas de 2027','Calendario tributario','https://siemprealdia.co/costa-rica/impuestos/calendario-tributario-2027/']
  ];
  return {RENTA:RENTA,RETENCION:RETENCION,tramos:tramos,renta:renta,vigente:vigente,juridicas:juridicas,activoMenor:activoMenor,habil:habil,feriado:feriado,pascua:pascua,mas:mas,periodoIVA:periodoIVA,declaracionesIVA:declaracionesIVA,obligaciones:obligaciones,tarifa:tarifa,MES:MES,FUENTES:FUENTES};
})();
if(typeof module!=='undefined')module.exports=FIS;
