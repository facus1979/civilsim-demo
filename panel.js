'use strict';
globalThis.PanelGobierno=(()=>{
  const $=id=>document.getElementById(id),gov=Gobierno;
  // Se conserva el texto original en las huellas de campañas ya exportadas.
  const display=text=>text?.replace('Seis hogares vendió a Fondo local','Los seis hogares vendieron al fondo local')
    .replace('Seis hogares vendió a Inversor local','Los seis hogares vendieron al inversor local')
    .replace('Seis hogares vendió a Inversor de','Los seis hogares vendieron al inversor de');
  const date=CivilSim.label,fmt=n=>n.toLocaleString('es-AR');
  const row=(name,v)=>'<div class="row"><span>'+name+'</span><b>'+v+'</b></div>';
  const note=text=>'<div class="note">'+text+'</div>';
  const action=(type,text,value='',off=false)=>'<button class="choice" data-do="'+type+'" data-arg="'+value+'" '+(off?'disabled':'')+'>'+text+'</button>';
  const name=(w,id)=>gov.find(w,id)?.name??'Sin contacto';
  const titles=['Consejo','Hacienda','Obras','Diplomacia','Mandato'];
  let tab=0,world,selected,submit,locked=false;
  function showPending(w,g){
    const q=w.game.pending,c=g.civic;
    if(['file','treaty'].includes(q.kind))return Mesa.pending(w,g,q.kind);
    if(q.kind==='counter'){
      return '<h3>Contraoferta de '+name(w,c.envoy.to)+'</h3><p>Piden dos bienes por mil raciones. Ya se reservó uno. Se revisará la disponibilidad antes de despachar.</p>'+
        action('reply','Aceptar por dos bienes',1,gov.available(g)<1)+action('reply','Retirar la oferta',0);
    }
    if(q.choices.length)return '<h3>Continuidad de la sociedad</h3><p>Elegí una única trayectoria vinculada. Los depósitos y los contratos quedan con sus titulares.</p>'+
      q.choices.map(id=>action('choose','Continuar con '+name(w,id),id)).join('');
    return q.kind==='exception'?'<h3>La delegación llegó a su límite</h3><p>Quedan menos de 15 días de alimento y el tesoro está vacío.</p>'+action('continue','Retomar la decisión'):
      '<h3>Relevo de autoridad</h3><p>'+g.politics.leader+' asume el gobierno. Se conservan las leyes, obras y obligaciones. Revisá el balance del mandato anterior al asumir.</p>'+action('continue','Asumir el nuevo mandato');
  }
  function cabinet(w,g){
    const c=g.civic,p=g.politics;
    if(g.region?.council)return institutions(w,g);
    const forecast=gov.days(g)<30?'La reserva es baja. Protegerla limita las exportaciones.':'Una reserva más baja habilita mayores ventas si llegan pedidos.';
    return '<h3>Política de reservas</h3>'+row('Protección vigente',p.reserve+' días')+
      row('Familias · Comercio · Reserva',p.seats.join(' / '))+
      '<p>'+forecast+' '+(p.regime==='Jefatura hereditaria'?'La jefatura puede actuar sin mayoría. Pierde apoyo si lo hace.':'Necesitás tres de cinco votos.')+'</p>'+
      [35,55,75].map((v,i)=>action('reserve',['Abrir el comercio','Equilibrar','Proteger el consumo'][i]+' · '+v+' días · '+Math.min(5,gov.seats(g,v===35?'open':'protect'))+'/5',v,c.law===v)).join('')+
      '<h3>Gabinete</h3><p>Delegar sustituye la regla de reserva hasta el relevo o una crisis sin fondos. El asesor de Enlaces puede sumar un voto para abrir el comercio.</p>'+
      gov.offices.map((x,i)=>action('cabinet',(i===c.cabinet?'En funciones · ':'Designar · ')+x+' · '+[70,45,60][i]+' días',i,i===c.cabinet)).join('')+
      action('delegate',c.delegate?'Recuperar la decisión':'Delegar reservas · 1 bien','',!c.delegate&&!c.treasury)+
      (w.era?'<h3>Procedimiento de reservas</h3><p>Activarlo en todo el mundo mantiene los umbrales actuales y finaliza las delegaciones de gabinete. Guardá una copia antes de cambiar las reglas.</p>'+
        action('region.institutions','Activar competencias de reserva'):'');
  }
  function institutions(w,g){
    const I=Instituciones,a=g.region.council,p=g.politics,d=a.dispute,t=a.grant,q=a.proposal;
    const royal=I.royal(g),free=gov.available(g),n=I.votes(g,a.technical?'return':'technical');
    let s='<h3>Reservas · '+g.name+'</h3>'+row('Alimento disponible',gov.days(g)+' días')+
      row('Norma de fondo',a.law+' días')+row('Protección aplicada',p.reserve+' días')+
      row('Autoridad legal',I.authority(g))+row('Control efectivo',I.effective(g))+
      row('Bienes libres / usados en trámites',free+' / '+a.spent);
    if(!royal)s+=row('Familias · Comercio · Reserva',p.seats.join(' / '));
    if(t)s+=note('La delegación vence el '+date(t.until)+'. '+(t.insist?'Hay una orden de continuidad sin aval.':'El custodio devolverá el control.'))+
      (!t.insist?'<p>Si sigue la escasez, el custodio puede mantener una orden que proteja al menos la reserva de fondo.</p>'+
        action('region.insistReserve','Insistir después del vencimiento · −5 de apoyo'):'');
    if(d)s+=note(d.recognized?'El dictamen reconoce la competencia. Aprobá una orden para recuperar el control.':
      d.review?'Dictamen previsto el '+date(d.review)+'.':'El custodio sigue la orden vencida. Las votaciones pueden cambiar la norma sin lograr que se cumpla.')+
      (!d.review&&!d.recognized?action('region.reviewReserve','Impugnar · 1 bien · 7 días','',!free):'');
    if(!a.technical){
      s+='<p>'+(royal?'Cada cambio por orden de la jefatura cuesta un punto de apoyo.':t?'La presidencia decide durante la delegación.':'Una norma ordinaria requiere tres votos.')+' La reserva limita los nuevos despachos al exterior.</p>'+
        [35,55,75].map(v=>action('reserve','Proteger '+v+' días'+(royal||t?'':' · '+I.votes(g,v)+'/5'),v,
          !d?.recognized&&v===(t?.value??a.law))).join('');
    }else s+=note('Cálculo mensual auditable · 75 días con faltantes o menos de 35 disponibles, 35 con al menos 80 y 55 en el resto de los casos.');
    if(!royal&&!t&&!d){
      if(!a.technical&&!q)s+='<p>Con menos de 35 días de alimento y tres votos podés delegar por diez días. La presidencia empieza protegiendo 75 días.</p>'+
        action('region.emergency','Delegar por emergencia · 1 bien · '+I.votes(g,'emergency')+'/5','',!free||I.votes(g,'emergency')<3);
      s+='<h3>Reforma de competencias</h3><p>Cuatro votos en dos sesiones. Cada sesión consume un bien, aun si fracasa. La transferencia técnica requiere dos prácticas locales. La norma ratificada sobrevive al relevo.</p>'+
        (q?note('Ratificá desde el '+date(q.ready)+'. El expediente caduca el '+date(q.expires)+'.'):'')+
        action('region.reformReserve',(q?'Ratificar':'Proponer')+(a.technical?' la devolución al órgano electivo':' el cálculo técnico')+' · '+n+'/5','',!free||q?.ready>w.day);
    }
    s+='<h3>Gabinete</h3>'+gov.offices.map((x,i)=>action('cabinet',(i===g.civic.cabinet?'En funciones · ':'Designar · ')+x,i,i===g.civic.cabinet)).join('');
    return s+(a.log.length?'<h3>Últimas actas</h3>'+a.log.map(x=>'<p>'+date(x.day)+' · '+x.author+' · '+x.text+'</p>').join(''):'');
  }
  function finance(w,g){
    const c=g.civic,m=c.money;
    return '<h3>Propiedad y tributos</h3>'+row('Bienes locales libres',fmt(gov.available(g)))+row('Apartados para pagos',fmt(g.econ.held))+
      row('Tributo trimestral',c.tax)+row('Recaudado / gastado',c.collected+' / '+c.spent)+
      '<p>El tributo pasa bienes de la comunidad al tesoro. Se cobra ahora y al inicio de cada trimestre. La recaudación reduce el apoyo.</p>'+
      [1,2,3].map(n=>action('levy','Cobrar '+n+(n===1?' bien':' bienes')+' · −'+Math.ceil(n/2)+' de apoyo',n,gov.available(g)<n||c.levied>w.day)).join('')+
      (c.tax?action('stopTax','Suspender el tributo'):'')+
      '<h3>Mercado monetario</h3>'+(m?'<p>Diez hogares compran hasta dos sacos cada uno. El productor conserva el remanente. Con redistribución, seis hogares aportan 2 UM y cuatro reciben 3 UM.</p>'+
        (m.last?row('Última ronda',date(m.last.day))+row('Precio por saco',m.last.price+' UM')+
          row('Ventas / oferta',m.last.sold+' / '+m.last.stock)+row('Cobro privado',m.last.receipts+' UM')+
          row('Cobertura de menores ingresos',m.last.poor+' de 8')+row('Necesidad sin cubrir',m.last.unmet)+
          row('Tributo transferido',m.last.tax+' UM'):'<p>Primera ronda al abrir el próximo mes.</p>')+
        ['none','early','late'].map((x,i)=>action('subsidy',(m.policy===x?'Vigente · ':'')+['Sin subsidio','Transferir antes de comprar','Transferir después del cierre'][i],x,x===m.policy)).join(''):
        '<p>La apertura requiere dos bienes públicos, un contacto, veinte habitantes y tres apoyos. La moneda local convive con el trueque exterior.</p>'+
        action('coin','Proponer mercado · '+gov.seats(g,'coin')+'/5 apoyos','',c.treasury<2||!g.econ.routes.length||g.people<20));
  }
  function projects(w,g){
    const c=g.civic,q=c.project;
    return '<h3>Trabajo y desarrollo</h3>'+row('Adultos',fmt(g.adults))+row('Trabajo en alimentos',fmt(g.plan.workers))+
      row('Obras / atención',c.work+' / '+c.services)+row('Canales terminados',c.water+' de 3')+
      (q?note(q.title+' · '+(q.remaining===1?'Queda un mes':'Quedan '+q.remaining+' meses')+' de trabajo. Inició la obra '+q.author+'.'):
      '<p>Cada proyecto ocupa diez adultos desde el próximo mes. Los canales mejoran el rendimiento y el taller incorpora la próxima práctica disponible.</p>'+
      action('canal','Construir canal · 3 bienes · 3 meses','',c.treasury<3||c.water>=3)+
      action('school','Abrir taller · 2 bienes · 2 meses','',c.treasury<2))+
      '<h3>Atención comunitaria</h3><p>Cuatro adultos y un bien público por mes. Suma dos puntos de apoyo cuando hay personal y fondos.</p>'+
      row('Atenciones acumuladas',c.served)+action('care',c.care?'Suspender atención':'Habilitar atención')+
      '<h3>Verificación del depósito</h3>'+
      (c.review?note(date(c.review.day)+' · '+fmt(c.review.amount)+' raciones exportables con '+c.review.law+' días protegidos.'):'')+
      (c.audit?'<p>Informe previsto para el '+date(c.audit.due)+'</p>':action('audit','Verificar existencias · 1 bien · 2 días','',!c.treasury));
  }
  function diplomacy(w,g){
    if(g.civic.treaty)return '<p>Hay un mandato abierto. Consultá su versión en Pactos.</p>';
    const e=g.civic.envoy;
    if(e)return '<h3>'+name(w,e.to)+'</h3>'+row('Garantía',e.limit)+row('Próxima noticia',date(e.due))+
      note(e.stage==='accepted'?'Se aceptó la contrapropuesta.':'Esperando respuesta. El pago sigue reservado.');
    return '<h3>Negociar abastecimiento</h3><p>Ofrecé un bien local por mil raciones. Si aceptan, viajan 900 netas. La otra parte puede rechazar o pedir dos bienes. La delegación rechaza sobrecostos.</p>'+
      row('Bienes disponibles',gov.available(g))+
      (g.econ.routes.length?g.econ.routes.map(r=>{
        const report=g.econ.news[r.id],closed=g.politics.bans[r.id]>w.day;
        return '<div class="peer">'+action('offer',(closed?'Ruta suspendida · ':'Ofertar a ')+name(w,r.id),r.id,closed||!gov.available(g))+
          '<p>'+(report?report.days+' días de reserva al '+date(report.day):'Sin informe de reservas')+' · Respuesta en '+2*r.path.length+' días</p></div>';
      }).join(''):'<p>Sin contactos terrestres. El aislamiento limita los acuerdos.</p>');
  }
  function mandate(w,g){
    const c=g.civic,t=c.term,current=gov.score(g);
    return '<h3>'+t.leader+' · '+g.politics.regime+'</h3>'+row('Inicio',date(t.start))+row('Revisión',date(t.due))+
      row('Relevo previsto',date(g.politics.until))+row('Avance actual',current.total+' %')+
      (t.result?row('Al vencimiento',t.result.total+' %'):'<p>Podés priorizar una meta. Pesará tres veces más que las demás. El cambio queda registrado.</p>')+
      gov.goals.map((goal,i)=>'<p>'+gov.areas[i]+' · '+Math.round(100*current.progress[i])+' %</p>'+
        action('priority',goal+' · peso '+t.priorities[i],i,!!t.result||t.priorities[i]===3)).join('')+
      t.changes.map(x=>'<p>'+date(x.day)+' · '+x.author+' · '+x.reason+' · '+x.old.join('/')+' → '+x.current.join('/')+'</p>').join('')+
      '<h3>Mandatos anteriores</h3>'+(c.terms.slice().reverse().map(x=>'<details><summary>'+x.leader+' · '+date(x.end)+'</summary>'+
        row('Al vencimiento / al salir',x.result.total+' % / '+x.final.total+' %')+row('Variación de población',fmt(x.people))+
        row('Raciones sin cubrir',fmt(x.gap))+row('Intercambio en raciones',fmt(x.exchanged))+
        row('Gasto en bienes',fmt(x.cost))+row('Apoyo inicial / final',x.support+' / '+x.approval)+'</details>').join('')||'<p>Primer mandato.</p>');
  }
  function render(){
    Lenguaje.cancel();
    const w=world,game=w.game,g=gov.home(w),c=g.civic;
    $('seat').textContent=g.name+' · '+date(w.day);
    const days=gov.days(g);
    $('indicators').innerHTML=[['Reserva',days+(days===1?' día':' días')],['Apoyo',c.support+' %'],['Tesoro',c.treasury],['Sesiones',Math.max(0,gov.capacity(g)-c.sessions)+' / '+gov.capacity(g)]]
      .map(([key,x])=>'<div><b>'+x+'</b>'+key+'</div>').join('');
    $('decision').textContent=display(c.last);
    $('council').querySelector('small').textContent=w.era?'Gobierno · MVP 4':Actores.active(w)?'Gobierno · MVP 2':'Gobierno · MVP 1';
    const pending=game.pending;
    $('domains').hidden=!!pending||!!game.exile;
    const modern=Actores.active(w);
    const names=modern?titles.concat(['Pactos','Informes','Actores','Crédito']):titles;
    if(w.era)names.push('Explorar','Región','Mercado');
    $('domains').classList.toggle('expanded',!!w.era);
    if(tab>=names.length)tab=0;
    $('domains').innerHTML=names.map((name,i)=>'<button data-tab="'+i+'" aria-pressed="'+(i===tab)+'">'+name+'</button>').join('');
    let body;
    if(pending)body=showPending(w,g);
    else if(game.exile)body=note('La representación quedó sin territorio. El mundo sigue hasta recuperar contacto con una continuadora.');
    else if(c.caretaker&&tab!==4)body=note('El consejo tiene el control efectivo. Necesitás recuperar 40 de apoyo al abrir el mes.')+action('petition','Solicitar una audiencia · +5 de apoyo','',c.appealed);
    else body=[cabinet,finance,projects,diplomacy,mandate,Mesa.treaty,Mesa.reports,Mesa.actors,Mesa.bank,Regiones.explore,Regiones.province,Regiones.economy][tab](w,g,selected);
    if(!modern&&!pending&&!game.exile)body=note('Partida del MVP 1. Guardá una copia antes de cambiar las reglas.')+action('upgrade','Activar el MVP 2 en esta partida')+body;
    if(modern&&!w.era&&!pending&&!game.exile)body=note('Esta partida conserva las reglas del MVP 2. Guardá una copia antes de actualizarlas.')+action('era','Activar escenarios regionales en esta partida','world')+body;
    const full=c.sessions>=gov.capacity(g)&&!pending;
    $('policy').innerHTML=(full?note('Sin sesiones disponibles. Avanzá al próximo mes.'):'')+body;
    if(full||locked)for(const b of $('policy').querySelectorAll('button:not([data-do="upgrade"]):not([data-do="era"])'))b.disabled=true;
    else Mesa.bind(w,g);
    $('oneDay').disabled=locked||!!pending;
    $('modes').innerHTML=game.mode==='sandbox'&&!pending?
      action('vision',game.omni?'Usar información local':'Ver el mundo completo')+
      (game.omni&&selected!==g.id&&gov.find(w,selected)?.people?action('switch','Pasar a '+name(w,selected),selected,game.lastSwap===w.day||!!c.envoy):''):'';
    $('turn').disabled=locked||!!pending;
  }
  function update(w,id,busy){
    world=w;selected=id;locked=busy;
    const game=w.game,g=gov.home(w),playing=game&&!game.ended;
    if(game?.pending)$('policy').scrollTop=0;
    $('govern').textContent=playing?(game.pending?'Resolver':'Gobierno'):'Gobernar';
    document.querySelector('.mode').textContent=playing?(game.mode==='campaign'?'Campaña':'Sandbox')+' · '+g.name:'Observador mundial';
    $('office').hidden=!playing;
    $('expansion').hidden=!w.era;
    if(w.era){
      const [title,,desc]=Historia.scenarios[w.era.scenario];
      $('sceneName').textContent=title+' · MVP 4';
      const r=g?.region;
      const routes=playing?g.econ.routes.filter(x=>x.capacity).length:0;
      const request=playing&&g.econ.routes.find(a=>a.inbox&&!a.inbox.due);
      $('sceneInfo').textContent=!playing?desc:request?'Pedido de cupos en Explorar · vence el '+date(request.inbox.limit):r.mission?'Delegación en viaje hasta el '+date(r.mission.return):
        r.bridge&&!r.bridge.opened?'Puente cerrado · Revisá los giros y las constancias en Región.':
        r.fx?.pending?'Gestión comercial en curso · Consultá Mercado.':
        Historia.closed(g)?'Oficina cerrada · '+r.office.done*20+' % de avance':
        routes?(routes===1?'1 ruta descubierta':routes+' rutas descubiertas')+'. Revisá los permisos en Explorar.':
        r.visits[0]?.result||desc;
      $('expansion').querySelector('div').hidden=!playing||!!game.pending;
      for(const b of $('expansion').querySelectorAll('button'))b.disabled=busy;
    }
    if(!playing){if($('council').open)$('council').close();return}
    $('officeTitle').textContent=g.name+' · '+g.politics.leader;
    $('brief').textContent=game.pending?'Decisión pendiente. El tiempo está en pausa.':display(g.civic.last);
    $('officeButton').textContent=game.pending?'Resolver ahora':'Tomar decisiones';
    $('officeButton').disabled=busy;
    if($('council').open)render();
  }
  function open(onCommand,initial=0){
    submit=onCommand;tab=initial;render();$('policy').scrollTop=0;$('council').showModal();
  }
  $('council').onclose=()=>{Lenguaje.cancel();$('policy').replaceChildren()};
  $('council').onclick=e=>{
    const d=e.target.dataset;
    if(d.tab!==undefined){tab=Number(d.tab);render();$('policy').scrollTop=0}
    if(d.do&&!locked){
      if(d.do==='era')tab=9;
      if(d.do==='resolveFile')tab=6;
      if(d.do==='ratify')tab=5;
      $('policy').scrollTop=0;
      const value=d.arg===''?null:/^\d+$/.test(d.arg)?Number(d.arg):d.arg;
      locked=true;render();submit(d.do,value);
    }
  };
  return {display,open,update,error:text=>{locked=false;render();$('decision').textContent=text}};
})();
