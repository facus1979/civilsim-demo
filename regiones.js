'use strict';
globalThis.Regiones=(()=>{
  const H=Historia,D=CivilSim.label,free=Gobierno.available;
  const name=(w,id)=>Gobierno.find(w,id)?.name??'Sin datos';
  const row=(k,v)=>'<div class="row"><span>'+k+'</span><b>'+v+'</b></div>';
  const act=(type,label,value='',off=false)=>'<button class="choice" data-do="region.'+type+'" data-arg="'+value+'" '+(off?'disabled':'')+'>'+label+'</button>';
  const note=s=>'<div class="note">'+s+'</div>';
  const title=s=>'<h3>'+s+'</h3>';
  const stats=pairs=>'<div class="ledger">'+pairs.map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('')+'</div>';
  const progress=(n,max)=>'<progress value="'+n+'" max="'+max+'" aria-label="Avance"></progress>';
  function negotiation(w,g,a){
    const m=a.inbox,n=a.outbox,blocked=H.closed(g)||g.politics.bans[a.id]>w.day;
    let s=a.last?row('Último dictamen · '+D(a.last.day),a.last.result):'';
    if(a.capped!=null)s+=row('Último pedido limitado a un lote',D(a.capped));
    if(n)return s+note('Propuesta enviada el '+D(n.day)+' por '+n.author+'. Esperando la constancia de regreso.');
    if(m){
      s+=note(m.author+' pidió dos plazas por parte el '+D(m.day)+'. Recibido el '+D(m.arrival)+'. '+m.reason);
      if(m.due)return s+row(({yes:'Aceptación',no:'Rechazo',timeout:'Vencimiento'})[m.answer]+' en viaje',D(m.due));
      return s+'<p>Contestá antes del '+D(m.limit)+'. La respuesta tarda '+a.path.length+' días. Hasta entonces rige el reparto actual. El correo ya está pago.</p>'+
        act('acceptQuota','Aceptar · dos plazas por parte',a.id,blocked)+
        act('rejectQuota','Rechazar · conservar el reparto',a.id);
    }
    return s+(a.capacity!==2?act('reciprocity','Proponer dos plazas por parte · 1 bien',a.id,blocked||free(g)<1):'');
  }
  function explore(w,g){
    const r=g.region,m=r.mission,links=g.econ.routes.filter(a=>a.capacity);
    let s=title('Exploración · '+g.name)+row('Bienes libres de la comunidad',free(g));
    if(m)s+=note(H.modes[m.mode]+' · informe previsto el '+D(m.return))+progress(w.day-m.day,m.return-m.day)+row('Días de viaje',w.day-m.day+' / '+(m.return-m.day));
    else s+='<p>La delegación busca un contacto fuera de la red conocida. Los bienes se consumen al partir. En cada cierre durante el viaje, ocho adultos dejan las tareas locales.</p>'+
      act('explore','Explorar por tierra · 2 bienes · 36 días',0,free(g)<2||g.adults<8)+
      (r.maritime||g.society.skills.includes(8)?act('explore','Explorar costas e islas · 3 bienes · 48 días',1,free(g)<3||g.adults<8):
        r.training?note('Navegación · '+r.training.cycles+' de 2 ciclos y una prueba con la oficina abierta.'):act('sail','Aprender navegación costera · 2 bienes · 3 ciclos','',free(g)<2||g.adults<8));
    s+=title('Rutas descubiertas · '+links.length);
    if(r.talk)s+=note('Esperando respuesta de '+name(w,r.talk.to)+' sobre el reparto de plazas.');
    for(const link of links){
      const report=g.econ.news[link.id];
      s+='<div class="lane"><b>'+name(w,link.id)+'</b> · '+(link.sea?'Costa':'Tierra')+' · '+D(link.discovered)+
        row('Plazas para pedir · propias / ajenas',link.capacity+' / '+(4-link.capacity))+
        row('Informe de reservas',report?report.days+' días al '+D(report.day):'Sin noticias')+
        (w.era.protocol?negotiation(w,g,link):link.capacity===3?act('reciprocity','Proponer dos plazas por parte · 1 bien',link.id,!!r.talk||free(g)<1):'')+'</div>';
    }
    if(!links.length)s+='<p>Las plazas se reparten al abrir una ruta. La sociedad que financia el viaje recibe tres y la otra una.</p>';
    if(!w.era.protocol)s+=title('Revisión de cupos')+note('Podés habilitar pedidos de ambas partes en todo el mundo. Guardá una copia antes de cambiar las reglas.')+
      act('protocol','Activar negociación bilateral · una sesión','',!!r.talk);
    return s+(r.visits.length?title('Bitácora')+r.visits.map(v=>'<p>'+D(v.day)+' · '+v.author+' · '+v.result+'</p>').join(''):'');
  }
  function land(w,g){
    const r=g.region;
    return title(r.zone+' · '+r.band.toLowerCase())+
      row('Agua retenida · índice local',r.water+' / '+r.retention*2)+progress(r.water,r.retention*2)+
      row('Erosión acumulada',r.erosion+' / 8')+row('Estado del cultivo',g.plan.drought?'Sequía':'Lluvia variable')+
      row('Producción en curso',g.crop.toLocaleString('es-AR')+' raciones');
  }
  function bridge(w,g){
    const b=g.region.bridge,o=b.order;
    const known=!Gobierno.limited(w)||b.receipts.length===2;
    let s=title('El puente y la sentencia')+note(b.opened?'Paso abierto desde el '+D(b.opened):
      'Paso cortado · La obra necesita 60 UM. Cada oficina custodia 50 y recibió un pedido de 30. Los despachos nuevos esperan la reapertura.');
    s+=known||!o?stats([['Fondo',b.funds[0]+b.funds[1]],['Proveedor',b.provider],['Jornales',b.wages],['Reclamo',b.claim]]):
      note('Último saldo confirmado antes de la orden · 100 UM. Faltan constancias para conciliar el fondo.');
    if(!o)return s+'<p>La norma exige autorización de la asamblea. Sin ella, la suspensión del tribunal llega en dos días. Cada oficina responde según su dependencia política y la presión por alimentos.</p>'+
      act('vote','Pedir una votación · 7 días · mayoría de 3 sobre 5')+
      act('stay','Acatar la suspensión · mantener el fondo')+
      act('insist','Insistir con los giros · decisión en 3 días')+
      act('rush','Enviar la orden urgente · 1 día · 1 bien','',!free(g));
    s+=row('Orden de '+o.author,D(o.day))+row(o.type==='vote'?'Votación':'Resolución de las oficinas',D(o.due));
    if(o.type!=='vote')s+=row('Notificación judicial',D(o.notice));
    for(const [i,office] of Acuerdos.offices.entries()){
      const d=b.receipts.find(x=>x.index===i)??(known?b.decision?.[i]:null);
      s+=row(office,d?(d.paid?'Giró '+d.paid+' UM':'Retuvo el giro'):'Sin constancia');
    }
    if(known)s+=row('Avance de obra',b.wages*100/60+' %')+progress(b.wages,60)+
      (b.opened?'':'<p>El proveedor paga 15 UM por cuatro jornadas en cada cierre mensual con fondos, personal y ambas constancias. La restitución suspende los trabajos.</p>');
    if(b.review)s+=note(({inspect:'Revisión de constancias',ratifyBridge:'Sesión de la asamblea',returnFunds:'Dictamen judicial',recover:'Cobro al proveedor'})[b.review.type]+' · '+D(b.review.due));
    else if(b.receipts.length===2){
      if(!b.authorized)s+=act('ratifyBridge','Solicitar autorización para completar la obra · 7 días')+
        (!b.restitution&&b.provider+b.wages?act('returnFunds','Pedir restitución · 2 días para el fallo y 3 para cobrar'):'');
      if(!b.inspected)s+=act('inspect','Revisar ambas oficinas · 2 días del escribiente');
    }
    if(b.claim)s+=note('Quedan '+b.claim+' UM por recuperar. Los jornales abonados siguen en manos de los trabajadores.');
    if(b.history.length)s+=title('Actuaciones conocidas')+b.history.slice(0,10).map(x=>'<p>'+D(x.day)+' · '+x.text+'</p>').join('');
    return s;
  }
  function currency(w,g){
    const f=g.region.fx;
    if(!f)return g.civic.money?title('Comercio en divisas')+
      '<p>El gremio aporta 48 UM propias. La licencia requiere tres apoyos y dos bienes de la comunidad.</p>'+
      act('charter','Autorizar al gremio · 2 bienes','',free(g)<2||H.closed(g)||Gobierno.seats(g,'coin')<3):'';
    const p=f.pending,unit=Acuerdos.unit(g),accounts=Object.values(f.accounts);
    let s=title('Comercio en divisas · '+unit)+
      stats([['Caja',f.cash],['En garantía',f.held],['Comisiones',accounts.reduce((n,a)=>n+a.fees,0)],['Bienes libres',free(g)]]);
    if(p)s+=note(name(w,p.id)+' · Esperando respuesta hasta el '+D(p.day+2*p.delay)+'.');
    else if(f.history.length)s+=note(f.history[0].text);
    for(const c of w.market.cargo.filter(c=>c.to===g.id&&c.paidIn))
      s+=row('En camino · '+name(w,c.from),'900 raciones · '+D(c.due));
    s+='<p>Cada pedido es por 1.000 raciones. Llegan 900 después de la merma. El vendedor verifica el excedente al recibir la orden. El cambio cuesta más si al corresponsal le quedan pocas divisas.</p>';
    if(!g.econ.routes.length)s+=note('Explorá para abrir una ruta con otra sociedad.');
    const routes=[...g.econ.routes].sort((x,y)=>Number(!!f.accounts[y.id])-Number(!!f.accounts[x.id]));
    for(const r of routes){
      const a=f.accounts[r.id],q=a?.quote,unitPeer='UM-'+(r.id+1),delay=r.path.length;
      const blocked=!!p||H.closed(g)||g.politics.bans[r.id]>w.day;
      const fresh=q&&w.day+delay<=q.until;
      s+='<section class="lane"><b>'+name(w,r.id)+'</b> · '+unitPeer+
        row('Ida y vuelta del correo',2*delay+' días');
      if(a)s+=row('Reserva del corresponsal',a.reserve+' '+unitPeer)+
        row('Cobros del proveedor',a.seller+' '+unitPeer+' · '+a.direct+' '+unit);
      if(q)s+=row('Informe del '+D(q.day),q.stock?'Había excedente':'Sin excedente')+
        row('Vence en destino',D(q.until))+
        (fresh?'':note('La orden ya no llega a tiempo. Pedí otro precio.'));
      if(fresh){
        if(q.available){
          const total=Acuerdos.cost(q,false);
          s+=row('6 divisas × '+q.rate+' + '+q.fee+' de comisión',total+' '+unit)+
            act('buy','Importar con cambio · '+total+' UM',r.id,blocked||f.cash<total);
        }else s+=note('Sin divisas. Una exportación permite reponerlas.');
        if(q.direct)s+=act('direct','Pagar en moneda propia · 12 UM sin comisión',r.id,blocked||f.cash<12);
        else s+='<p>Para pagar en moneda propia hace falta un pacto o un reparto de dos plazas por parte.</p>';
        if(a.seller>=6&&a.local>=12)s+=act('export','Exportar 1 bien · recibir '+(12-q.fee)+' UM y reponer 6 divisas',r.id,blocked||free(g)<1);
      }
      if(!fresh)s+=act('quote','Pedir cotización a '+name(w,r.id)+' · 1 bien',r.id,blocked||free(g)<1);
      s+='</section>';
    }
    if(f.history.length)s+='<details><summary>Libro del gremio</summary>'+f.history.map(x=>'<p>'+D(x.day)+' · '+name(w,x.peer)+' · '+x.author+' · '+x.text+'</p>').join('')+'</details>';
    return s;
  }
  function province(w,g){
    const r=g.region,o=r.office,t=r.traditions.find(x=>x.living);
    let s=(r.bridge?bridge(w,g):'')+row('Bienes disponibles',free(g));
    if(o){
      s+=title('Oficina comercial · '+(o.opened?'abierta':'cerrada'))+progress(o.done,5)+
        row('Reconstrucción',o.done*20+' %')+row('Bienes / jornadas consumidas',o.used+' / '+o.labor);
      if(!o.opened){
        s+=note(o.ready?'Obra completa. Se necesita autorización y personal en el próximo cierre.':'Cada tramo usa dos jornadas y un bien. Con la oficina cerrada se suspenden los nuevos despachos.')+
          H.authorities.map((x,i)=>act('authority',(i===r.authority?'A cargo · ':'Asignar · ')+x+' · hasta '+[2,1,3][i]+' tramos por mes',i,
            r.authority===i||!free(g)||(i===1&&g.politics.regime!=='Jefatura hereditaria')||(i===2&&!g.society.skills.length))).join('')+
          '<p>Cambiar de autoridad cuesta un bien. La regencia requiere una jefatura hereditaria, el consejo necesita mayoría de familias y comerciantes, y la delegación técnica requiere una práctica local.</p>'+
          (o.done<5?act('pauseOffice',o.suspended?'Reanudar los trabajos':'Suspender la reconstrucción'):'');
      }else s+=row('Reabrió',D(o.opened));
    }
    s+=land(w,g)+'<p>La lluvia recarga el suelo. Cuando el agua se agota, otra sequía erosiona el terreno y afecta la cosecha siguiente.</p>'+
      title('Escuelas y memoria');
    if(!r.traditions.length)s+=note('Promové el juramento en Actores o esperá que llegue una tradición por una ruta.');
    for(const item of r.traditions.slice(0,8)){
      const source=item.ancestors.length?'Dos tradiciones combinadas':item.via==null?'Origen local':'Vía '+name(w,item.via);
      s+=row(H.interpretations[item.school]+(item.living?'':' · interrumpida'),source+' · '+D(item.day));
    }
    if(t)s+=H.interpretations.map((x,i)=>r.traditions.some(a=>a.living&&a.origin===t.origin&&a.school===i)?'':act('interpret','Formar escuela · '+x+' · 1 bien',i,!free(g))).join('')+
      (r.traditions.some(a=>a.living&&a.origin!==t.origin)&&!r.traditions.some(x=>x.ancestors.length&&x.living)?act('combine','Combinar dos tradiciones · 2 bienes','',free(g)<2):'')+
      act('archive','Preservar una práctica en el archivo · 1 bien','',!free(g)||!g.society.skills.length);
    if(r.school)s+=row('Ciclos de aprendizaje',r.school.cycles+' / 3')+(H.closed(g)?note('El curso espera la reapertura de la oficina.'):'');
    else s+=r.archives.map((x,i)=>act('teach','Enseñar '+Sociedades.skill(x.skill)+' · 2 bienes · 3 ciclos',i,free(g)<2)).join('');
    return s;
  }
  function recovery(c){
    const f=c.finance,p=c.plaza,t=p.plan,a=f.firm;
    let s=title('Continuidad del molino')+row('Caja de la empresa',a.cash+' UM')+
      row('Deuda legal',a.principal+a.interest+' UM')+row('Pérdida bancaria pendiente',f.bank.loss+' UM');
    if(t)s+=note('Convenio de '+t.author+' del '+D(t.day)+' · '+(t.active?'vigente':'terminado')+' · '+t.rounds+' de 6 ruedas. Caja protegida hasta '+t.buffer+' UM.')+
      row('Cobrado sobre deuda original',t.paid+' / '+t.debt+' UM')+row('Capital recuperado',t.principal+' UM');
    if(a.impaired&&!t?.active)s+='<p>Con tres apoyos podés reservar caja propia para insumos. El excedente paga primero intereses y después capital. Solo lo cobrado reduce la deuda. El convenio dura hasta seis ruedas y cuesta dos puntos de apoyo.</p>'+
      (f.bank.pending?note('Primero hay que atender los retiros en espera.'):'')+
      [10,20].map(n=>act('workout','Proteger hasta '+n+' UM · '+n/5+' sacos por rueda',n,!!f.bank.pending)).join('');
    return s;
  }
  function economy(w,g){
    const c=g.civic,p=c.plaza,f=c.finance;
    const exchange=currency(w,g);
    if(!p)return exchange+title('Mercado regional')+
      note('En Hacienda habilitá el mercado con moneda local. Después podés autorizar al molino a revisar su precio cada mes.')+
      '<p>El costo de reposición es de 5 UM por saco. Cada cuatro sacos demandan un puesto de trabajo. Con ventas bajas quedan existencias y baja el margen. La falta de crédito puede reducir la producción.</p>'+
      act('prices','Habilitar precios variables','coverage',!c.money);
    const last=p.history[0];
    let s=exchange+title('Molino · '+p.unit)+
      (last?stats([['Precio',last.price],['Producción',last.produced],['Ventas',last.sold],['Puestos',last.jobs]])+
        note(last.reason+' · '+last.finance+' UM disponibles al planificar. Se usaron '+last.cost+' UM.')+
        row('Sacos en depósito',last.left)+row('Canasta de dos sacos y tela',last.index+' UM')+
        row('Variación mensual',last.inflation===null?'Sin comparación':last.inflation.toLocaleString('es-AR')+' %')+
        (p.plan?'<details><summary>Pagos y puestos por rueda</summary>'+p.history.filter(x=>x.recovery).map(x=>'<p>'+D(x.day)+' · '+x.jobs+' puestos · pago '+x.recovery.payment+' UM · deuda '+x.recovery.remaining+' UM · patrimonio '+x.recovery.equity+' UM</p>').join('')+'</details>':'')+
        '<details><summary>Últimos cierres</summary><table><thead><tr><th>Fecha</th><th>Precio</th><th>Sacos</th><th>Cobro</th></tr></thead><tbody>'+
        p.history.map(x=>'<tr><td>'+D(x.day)+'</td><td>'+x.price+'</td><td>'+x.sold+'</td><td>'+x.receipts+'</td></tr>').join('')+'</tbody></table></details>':
        note('Primera revisión al abrir el próximo mes.'))+
      title('Moneda y circulación')+row('Emisión acumulada',p.issued+' UM')+
      '<p>El consejo puede financiar por única vez la próxima transferencia con emisión. La autorización requiere mayoría y un banco solvente.</p>'+
      act('issue',p.issue?'Transferencia autorizada':'Emitir 12 UM para cuatro hogares','',p.issue||!f||Credito.equity(f.bank)<=0);
    const news=Object.values(g.econ.news).filter(n=>n.quote);
    s+=news.length?news.map(n=>row(name(w,n.from)+' · '+D(n.quote.day),n.quote.price+' '+n.quote.unit+' por saco')).join(''):'<p>Sin precios externos confirmados. Los informes viajan por las rutas comerciales.</p>';
    if(!f)return s+note('En Crédito podés autorizar un banco local.');
    const eq=Credito.equity(f.bank),off=!(eq<0||f.bank.pending)||!!p.aid;
    return s+recovery(c)+title('Estabilidad bancaria')+stats([['Caja',f.bank.cash],['Depósitos',f.bank.deposits],['Patrimonio',eq],['Mutual',p.sponsor]])+
      (p.aid?note(p.aid==='capital'?'La mutual recibió participación por 8 UM.':'El banco le debe 8 UM a la mutual.'):
        '<p>Ante retiros pendientes o patrimonio negativo, la mutual dispone de ocho UM. El préstamo crea una deuda. El aporte de capital cambia la propiedad. Cada intervención cuesta dos puntos de apoyo.</p>'+
        act('liquidity','Aceptar préstamo de la mutual · 8 UM','',off)+act('capital','Incorporar a la mutual como socia · 8 UM','',off));
  }
  return {explore,province,economy,land};
})();
