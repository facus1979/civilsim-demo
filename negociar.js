'use strict';
globalThis.Mesa=(()=>{
  const $=id=>document.getElementById(id);
  const date=CivilSim.label;
  const name=(w,id)=>Gobierno.find(w,id)?.name??'Sin contacto';
  const row=(k,v)=>'<div class="row"><span>'+k+'</span><b>'+v+'</b></div>';
  const act=(type,label,value='',off=false)=>'<button class="choice" data-do="'+type+'" data-arg="'+value+'" '+(off?'disabled':'')+'>'+label+'</button>';
  const note=s=>'<div class="note">'+s+'</div>';
  const title=s=>'<h3>'+s+'</h3>';
  const pay=n=>n===1?'1 bien':'2 bienes';
  function version(w,t){
    return title(name(w,t.to))+
      t.versions.map((v,i)=>row('V'+(i+1)+' · '+v.author+' · '+date(v.day),pay(v.price))).join('')+
      (t.vote?row('Ratificación V'+t.vote.version+' · '+t.vote.leader,t.vote.yes+'/5'):'')+
      (t.result?note(t.result):row('Garantía',pay(t.held))+(t.due?row('Próxima novedad',date(t.due)):''));
  }
  function compose(file){
    return '<div class="compose"><label>Encargo por menú<select id="terms">'+
      (file?Expediente.choices.map((x,i)=>'<option value="'+i+'">'+x+'</option>').join(''):
        '<option value="1">Ofrecer un bien</option><option value="2">Ofrecer dos bienes</option>')+
      '</select></label><button id="prepare">Revisar propuesta</button></div>'+
      '<details><summary>Escribir con tus palabras</summary><label>Pedido para la contraparte elegida<input id="words" autocomplete="off" maxlength="200" placeholder="'+
      (file?'Pedí una prórroga y verificá el acuerdo':'Ofrecé un bien por mil raciones')+'"></label>'+
      '<button id="interpret">Interpretar en este equipo</button>'+
      (file?'':'<details><summary>Intérprete externo opcional · OpenRouter</summary>'+
      '<p>Solo al tocar Consultar se envían tu pedido y la instrucción de abajo a OpenRouter y al modelo gratuito seleccionado. No incluyas datos privados.</p>'+
      '<p>'+Lenguaje.prompt+'</p><p>Tope de gasto USD 0 · quedan <span id="quota">'+Lenguaje.remaining()+'</span> consultas en esta página. Sin reintentos. La clave se borra del campo al enviar o cerrar.</p>'+
      '<label>Clave de OpenRouter<input id="providerKey" type="password" autocomplete="off" spellcheck="false"></label>'+
      '<button id="ask">Consultar una vez</button> <button id="abort">Cancelar consulta</button></details>')+
      '</details><div id="draft" role="status" tabindex="-1"></div>';
  }
  function treaty(w,g,selected){
    const c=g.civic,t=c.treaty;
    let html=title('Mandato comercial');
    if(t)html+=version(w,t)+note(t.stage==='ratificado'?'Aprobado. Falta comprobar los derechos al despachar.':'La respuesta viaja por la ruta conocida.');
    else if(c.envoy)html+=note('Hay una oferta simple pendiente.');
    else if(!g.econ.routes.length)html+=note('Todavía no hay rutas conocidas.');
    else html+='<p>Un lote de 1.000 raciones deja 900 al llegar. Cada versión necesita tres votos. Enlaces puede sumar el apoyo de las familias a un pago mayor.</p>'+
      '<label>Contraparte<select id="peer">'+g.econ.routes.map(r=>'<option value="'+r.id+'" '+(selected===r.id?'selected':'')+'>'+name(w,r.id)+' · '+r.path.length+' días de ida</option>').join('')+'</select></label>'+
      compose(false);
    if(c.treaties?.length)html=(!t?version(w,c.treaties[0]):'')+html+(t?version(w,c.treaties[0]):'')+
      (c.treaties.length>1?'<details><summary>Acuerdos y rechazos anteriores</summary>'+c.treaties.slice(1).map(x=>version(w,x)).join('')+'</details>':'');
    return html;
  }
  function renderFile(x,day){
    const v=Expediente.view(x,day);
    return title('Siracusa · día '+v.day)+note('Ensayo independiente · Malta pide 12 t de trigo hasta el día 4. El despacho vence el día 5.')+
      v.messages.map((m,i)=>'<p>Día '+(i+1)+' · '+m+'</p>').join('')+
      (v.messages.length>=3&&!v.docs.length?note('Dos mensajes comparten origen. El tercero requiere verificación.'):'')+
      v.statements.map(a=>'<div class="opinion"><b>'+a.author+' · día '+a.day+'</b><p>Credibilidad '+a.rating.toLowerCase()+' para las 20 t libres. '+a.why+'</p>'+a.proposal+'</div>').join('')+
      (v.result?note(v.result):'')+v.docs.map(a=>'<p>Día '+a.day+' · '+a.text+'</p>').join('')+
      (v.docs.length?row('Disponibilidad declarada · tres mensajes','1 origen refutado')+row('Trabajo del escribiente',x.work+' jornadas')+
        row('Comercio · disponibilidad','1 refutación')+row('Abasto · disponibilidad','1 acierto')+
        row('Conducta del administrador',v.docs.length<2?'Sin determinar':x.hidden?'Omisión documentada':'Aviso posterior'):'');
  }
  function reports(w,g){
    const c=g.civic,x=c.file;
    let html=x?renderFile(x,w.day):title('Los tres informes de Siracusa')+
      '<p>Compará dictámenes opuestos y decidí qué prometer antes de que venza la oferta. El reloj de la partida avanza. Las toneladas del ensayo quedan fuera de tu depósito.</p>';
    if(x?.docs.length&&!x.probe)html+=act('probe','Investigar qué sabía el administrador · 2 días');
    if(x?.probe>w.day)html+=row('Revisión institucional',date(x.probe));
    if(!x||(w.day>=x.start+5&&!(x.probe>w.day)))html+=act('file',x?'Repetir el ensayo':'Abrir el caso de Siracusa');
    if(x&&w.day>x.start+2)html+='<details><summary>Consultar qué se sabía el día 3</summary>'+renderFile(x,x.start+2)+'</details>';
    if(c.files?.length)html+='<details><summary>Expedientes cerrados</summary>'+c.files.slice(-4).map(y=>renderFile(y,Math.max(y.start+5,y.probe||0))).join('')+'</details>';
    html+=title('Certificados comerciales');
    if(c.inquiry)html+=note('Esperando al custodio de '+name(w,c.inquiry.id)+' · '+date(c.inquiry.day+2*c.inquiry.delay));
    else html+=g.econ.routes.map(r=>act('inquire','Consultar a '+name(w,r.id)+' · 1 bien · '+2*r.path.length+' días',r.id,!c.treasury||!!c.audit)).join('');
    for(const r of (c.reports||[]).slice(0,8))html+=title(name(w,r.id))+
      row('Informe del '+date(r.sent),r.value===null?'Sin respuesta':r.value+' raciones libres')+row('Recibido',date(r.received));
    return html;
  }
  function actors(w,g){
    const s=g.social,a=s.person,i=s.idea;
    return title(a.name+' · '+g.politics.block)+row('Casa',a.house)+row('Desde',date(a.from))+
      (a.parent?row('Vínculo hereditario',s.archive.find(p=>p.id===a.parent)?.name??a.parent):'')+
      row('Actividad diplomática',s.office.filter(e=>e.to!=null).length+' registros recientes')+
      (w.game.omni?row('Carácter',a.trait)+row('Reacción actual',Actores.stance(a,w.day))+row('Convicción de rendir cuentas',a.conviction+'/100')+
        Object.entries(a.trust).map(([id,v])=>row('Confianza personal · '+name(w,+id),v+'/100')).join(''):
        '<p>Conocés los actos públicos. La confianza y las convicciones privadas quedan fuera del informe.</p>')+
      '<details><summary>Linaje y relevos · '+s.archive.length+'</summary>'+s.archive.map(h=>row(h.name+' · '+h.house,date(h.end))+
        (w.game.omni?h.memory.map(m=>'<p>'+date(m.day)+' · '+m.event+'</p>').join(''):'')).join('')+'</details>'+
      title('Juramento del granero')+
      (i?row('Interpretación',i.reading)+row('Ceremonia',i.attendance+' de 100 hogares')+
        (w.game.omni?row('Adhesión / alcance',i.convinced+' / '+i.reach):'')+
        (i.via!=null?row('Transmitido por',name(w,i.via)):'')+
        (i.request?note('Las familias reclaman una inspección de la autoridad.')+act('exempt','Eximir al gobierno · −8 de apoyo'):'')+
        (i.opened?note('La autoridad abrió sus cuentas.'):act('publish','Publicar las cuentas · 1 bien · +3 de apoyo','',!g.civic.treasury)):
        '<p>Exigí que quienes custodian el grano rindan cuentas. Las familias pueden extender la obligación a tu gobierno.</p>'+act('oath','Promover el juramento · 1 bien','',!g.civic.treasury))+
      title('Memoria institucional')+(s.office.map(m=>'<p>'+date(m.day)+' · '+m.author+' · '+m.event+'</p>').join('')||'<p>No hay antecedentes registrados.</p>');
  }
  function investments(w,g,f){
    const C=Capitales,d=f.bond,s=C.summary(w,g);
    if(!s||!w.era)return '';
    const amount=n=>n.toLocaleString('es-AR',{maximumFractionDigits:2})+' UM';
    const name=id=>C.label(w,id);
    const series=f.history.concat(d||[]),recent=series.at(-1);
    let html=title('Capitales · título público')+
      row('Titular',s.holder)+row('Saldo contractual',amount(s.balance))+
      row('Cobros a la fecha',amount(s.paid))+
      row('Última compraventa',s.price===null?'Sin operaciones':amount(s.price))+
      row('Flujo internacional neto de la plaza',amount(s.flow));
    if(d?.funded){
      html+=row(d.arrears?'Recuperable estimado':'Precio de referencia',amount(s.value))+
        note(d.arrears?'Se estima cobrar la caja afectada y la mitad entera del faltante. El resto sigue exigible.':
          'El precio sube 1 UM por cada 4 de cobertura, desde 9. Los hogares aceptan desde 9 y los inversores revenden con ganancia. La venta no financia al gobierno.');
      if(d.offer)html+=note('Título reservado · respuesta de '+name(d.offer.to)+' el '+
        date(d.offer.sent+2*d.offer.delay)+' · precio pactado si acepta '+amount(d.offer.price)+'.');
      else if(!d.arrears){
        const button=(id,label,off=false)=>act('tradeBond',label+' · '+amount(s.value),id,off||!C.eligible(f,id,s.value));
        html+=button('directa','Negociar con el inversor local')+button('fondo','Negociar con el fondo')+
          '<p>El inversor externo decide al recibir la propuesta. La ida y la vuelta deben terminar antes del vencimiento.</p>';
        for(const r of g.econ.routes){
          const end=w.day+2*r.path.length;
          html+=button(r.id,'Proponer a '+Gobierno.find(w,r.id).name+' · regreso '+date(end),
            end>=d.due||g.politics.bans[r.id]>w.day||Historia.closed(g));
        }
      }
    }
    if(recent.proceeds6)html+=row('Cobro de cada hogar por venta',recent.proceeds6[0]+' / 6 UM ≈ '+amount(s.households/6));
    html+=title('Carteras en custodia')+
      '<p>Supuesto de la plaza · cada inversor abre con 12 UM propias. Dos ahorristas aportan 6 UM cada uno al fondo.</p>';
    const accounts=['directa','fondo',...(f.capital?.accounts??[]).filter(a=>Number.isInteger(a.id)).map(a=>a.id)];
    for(const id of accounts){
      const a=C.portfolio(f,id);
      html+=row(name(id),amount(a.equity)+' de patrimonio')+
        '<p>Caja '+amount(a.cash)+' · derecho '+amount(a.face)+' · valuación '+amount(a.value)+'</p>';
      if(id==='fondo')html+=row('Dos cuotas · valor de cada una',amount(s.units));
    }
    for(const x of series.slice(-5).reverse()){
      html+='<details><summary>Movimientos del título del '+date(x.day)+'</summary>'+
        row('Emisión · seis hogares','12 UM + 1 de interés');
      for(const t of x.trades??[])html+=row(date(t.day)+' · '+name(t.from)+' → '+name(t.to),amount(t.price));
      for(const r of x.responses??[])if(!r.ok)html+=row(date(r.day)+' · '+name(r.to),'Sin liquidación');
      for(const p of x.payments)html+=row(date(p.day)+' · Tesoro → '+name(p.to??'hogares'),amount(p.cash));
      html+='</details>';
    }
    return html;
  }
  function bank(w,g){
    const c=g.civic,f=c.finance;
    if(!f)return title('Crédito y banca')+'<p>Habilitá el mercado monetario en Hacienda. La carta bancaria cuesta un bien y requiere tres apoyos. En este ensayo, los ahorristas aportan 110 UM en depósitos y los socios 10 de capital.</p>'+
      note('El molino recibe 100 UM para proveedores. De su próxima venta salen primero 12 de salarios, después 8 de intereses y el principal.')+
      act('bank','Autorizar el banco · 1 bien','',!c.money||!c.treasury);
    const r=f.report,d=f.bond,a=f.firm;
    return title('Banco local · '+date(r.day))+note(r.status+' · importes en UM')+
      '<div class="ledger">'+[['Caja',r.cash],['Crédito',r.loan],['Depósitos',r.deposits],['Patrimonio',r.equity]].map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('')+'</div>'+
      row('Retiros pendientes',r.pending)+
      act('withdraw','Tramitar retiros por 30 UM','',r.deposits-r.pending<30)+
      title('Molino · informe de la empresa')+row('Ventas acumuladas',a.turnover)+row('Caja del molino',a.cash)+row('Salarios pendientes',a.wages)+
      row('Capital e intereses exigibles',a.principal+a.interest)+row('Pagado al banco',a.paid)+
      (a.impaired?note('Crédito dado de baja. Se mantiene el reclamo legal.'+(c.plaza?' Revisá el convenio de pagos en Mercado.':'')):a.arrears?
        act('loss','Dictaminar pérdida sin recupero · requiere mayoría'):act('renew','Evaluar otro préstamo de 100 UM','',!!a.principal))+
      title('Tesoro · deuda pública')+row('Caja para vencimientos',f.publicCash)+
      (d?row('Autorizó',d.leader)+row('Vencimiento',date(d.due))+row(d.arrears?'En mora':'Por pagar',d.principal+d.interest)+
        note(d.funded?'Se transfirieron 12 UM a cuatro hogares.':'La próxima rueda usará crédito en lugar del tributo.')+
        act('collect','Retener hasta 8 UM de salarios','',!d.funded||!a.workers||f.publicCash>=d.principal+d.interest)+
        act('profitTax','Gravar caja libre del molino · '+Credito.taxRoom(f)+' UM · −1 de apoyo','',!Credito.taxRoom(f))+
        (d.owner!==undefined?'':row('Acreedores · saldos de capital',d.claims.join(' / ')))+
        (d.arrears?act('repay','Pagar saldo vencido','',!f.publicCash):''):
        '<p>Seis hogares pueden prestar dos UM cada uno para una transferencia anticipada. Se deben 13 al mes siguiente de la compra. La caja disponible se aplica al vencer.</p>'+
        act('bond','Solicitar 12 UM para la próxima ronda'))+
      investments(w,g,f)+
      (f.businessTaxes||[]).slice(-4).map(x=>row(date(x.day)+' · '+x.leader,'Molino aportó '+x.amount)).join('')+
      f.history.concat(d||[]).slice(-5).flatMap(x=>x.payments).map(p=>row(date(p.day)+' · '+p.leader,'Pagó '+p.cash)).join('');
  }
  function pending(w,g,kind){
    if(kind==='file')return renderFile(g.civic.file,w.day)+compose(true);
    return version(w,g.civic.treaty)+note('La versión 2 requiere dos bienes y tres votos. Si no hay mayoría se devuelve toda la garantía.')+
      act('ratify','Aceptar y someter a votación',1,Gobierno.available(g)<1)+act('ratify','Retirar el mandato',0);
  }
  function bind(w,g){
    const field=$('words');if(!field)return;
    const file=w.game.pending?.kind==='file',box=$('draft');
    const clear=()=>{Lenguaje.cancel();box.replaceChildren()};
    const status=s=>{box.textContent=s;box.focus()};
    const preview=n=>{
      if(n===null)return status('Falta precisión. Revisá la cantidad o usá el menú. No se envió ninguna orden.');
      const id=file?null:Number($('peer').value);
      const label=file?Expediente.choices[n]:name(w,id)+' · '+pay(n)+' por 1.000 raciones. La garantía queda apartada hasta resolver el acuerdo.';
      box.innerHTML=note('Borrador · '+label)+act(file?'resolveFile':'treaty',file?'Confirmar respuesta':'Confirmar y enviar',file?n:Actores.draft(g,id,n))+
        '<button id="discard">Descartar</button>';
      $('discard').onclick=clear;box.focus();
    };
    field.oninput=clear;$('terms').onchange=clear;
    $('prepare').onclick=()=>{clear();preview(Number($('terms').value))};
    $('interpret').onclick=()=>{clear();preview(Lenguaje.parse(field.value,file))};
    if(file)return;
    $('peer').onchange=clear;
    $('abort').onclick=()=>{clear();$('providerKey').value='';status('Consulta cancelada. Podés seguir por menú.')};
    $('ask').onclick=async()=>{
      const key=$('providerKey').value;$('providerKey').value='';
      if(!window.isSecureContext)return status('El proveedor requiere una conexión segura.');
      const token=document.createElement('p');token.textContent='Consultando una vez…';box.replaceChildren(token);
      try{
        const request=Lenguaje.suggest(field.value,key);
        $('quota').textContent=Lenguaje.remaining();
        const result=await request;
        if(token.isConnected)preview(result);
      }catch(err){if(token.isConnected)status(err.message)}
    };
  }
  return {treaty,reports,actors,bank,pending,bind};
})();
