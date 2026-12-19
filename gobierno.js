'use strict';
globalThis.Gobierno=(()=>{
  const find=(w,id)=>w.groups.find(g=>g.id===id);
  const home=w=>find(w,w.game?.active);
  const limited=w=>w.game && !w.game.ended && !w.game.omni;
  const days=g=>Math.floor(g.stock/Math.max(1,g.people));
  const available=g=>g.econ.goods-g.econ.held;
  const clamp=n=>Math.max(0,Math.min(100,n));
  const offices=['Abastecimiento','Enlaces','Obras'];
  const goals=['Mantener 30 días de reserva','Abrir un pacto comercial','Ampliar el conocimiento','Completar una obra de riego'];
  const areas=['Nacional','Internacional','Civilización','Gobierno'];
  const requireThat=(ok,msg)=>{if(!ok)throw Error(msg)};
  function note(w,g,text,kind='Gobierno',other=null){
    Intercambio.record(w,g,kind,text,other);
    g.civic.last=text;
  }
  function install(w,g){
    if(g.civic)return;
    g.civic={support:56,cabinet:0,delegate:false,law:null,tax:0,treasury:0,collected:0,
      spent:0,sessions:0,water:0,care:0,served:0,project:null,envoy:null,review:null,
      audit:null,terms:[],work:0,last:'Asumiste el gobierno. Elegí una medida o avanzá el calendario.',
      money:null,services:0};
    beginTerm(w,g);
  }
  function beginTerm(w,g){
    const c=g.civic;
    c.term={leader:g.politics.leader,start:w.day,initial:g.people,missing:g.missing,
      support:c.support,spent:c.spent,trade:g.econ.bought+g.econ.sold,
      priorities:[2,1,1,1],changes:[],due:Math.min(CivilSim.next(w.day,'year'),g.politics.until),
      skills:g.society.skills.length,pacts:g.politics.pacts,water:c.water,months:0,safe:0,result:null};
    c.delegate=false;
  }
  function score(g){
    const c=g.civic,t=c.term;
    const progress=[t.months?t.safe/t.months:Number(days(g)>=30),
      Number(g.politics.pacts>t.pacts||g.politics.pact!==null),
      Number(g.society.skills.length>t.skills),Number(c.water>t.water)];
    return {progress,total:Math.round(100*progress.reduce((n,x,i)=>n+x*t.priorities[i],0)/
      t.priorities.reduce((n,x)=>n+x,0))};
  }
  function finish(w,g){
    const c=g.civic,t=c.term;
    t.result??=score(g);
    c.terms.push({...t,end:w.day,final:score(g),people:g.people-t.initial,
      gap:g.missing-t.missing,cost:c.spent-t.spent,approval:c.support,
      exchanged:g.econ.bought+g.econ.sold-t.trade});
    note(w,g,t.leader+' dejó el cargo. Cumplimiento al vencimiento '+t.result.total+' %, apoyo '+c.support+' %.','Balance');
  }
  function start(w,mode,id,modern=!!globalThis.Actores,strict=false){
    requireThat(!w.game&&w.day===0&&['campaign','sandbox'].includes(mode),'Inicio no válido');
    const g=find(w,id);requireThat(g?.people,'Elegí una sociedad inicial');
    w.game={mode,origin:id,active:id,omni:mode==='sandbox',actions:[],pending:null,ended:false,lastSwap:-1};
    if(strict&&mode==='campaign')w.game.strict=true;
    if(modern){w.game.modern=true;Actores.activate(w)}
    install(w,g);
    note(w,g,'Asumiste en '+g.name+'. El mandato de '+g.politics.leader+' queda abierto.');
  }
  function nextMonth(day){
    return CivilSim.next(day-CivilSim.dateAt(day).getUTCDate()+1,'month');
  }
  function pause(w,kind,choices=[]){
    w.game.pending={kind,choices,day:w.day};delete w.anchor;
  }
  function transfer(w,id){
    const game=w.game,g=find(w,id);
    requireThat(g?.people,'La comunidad dejó de estar activa');
    game.active=id;game.pending=null;game.exile=false;game.lastSwap=w.day;
    install(w,g);note(w,g,'La representación continúa en '+g.name+'.','Continuidad');
  }
  // Las sucesoras conservan sus depósitos, proyectos y autoridades. Solo cambia la representación.
  function continuity(w){
    const game=w.game,g=home(w);
    if(!game||game.ended||game.pending)return;
    if(!g.people&&!game.exile)finish(w,g);
    const linked=w.groups.filter(x=>x.people&&x.society.origin===g.society.origin);
    const known=linked.filter(x=>x.id===g.id||g.econ.routes.some(r=>r.id===x.id));
    const division=known.some(x=>x.society.split===w.day&&x.society.parent===g.id);
    if(g.people&&!division)return;
    const choices=known.filter(x=>x.id===g.id||x.society.split===w.day||!g.people).map(x=>x.id);
    if(!linked.length&&w.trips.some(t=>find(w,t.from).society.origin===g.society.origin)){game.exile=true;return}
    if(!linked.length){
      game.ended=true;game.omni=true;
      note(w,g,'La última comunidad vinculada desapareció. Seguís como observador.','Legado');
    }else if(!choices.length)game.exile=true;
    else if(choices.length===1)transfer(w,choices[0]);
    else pause(w,g.people?'division':'exile',choices);
  }
  function capacity(g){return Math.min(4,1+Math.floor(g.adults/400))}
  function seats(g,kind){
    const [families,trade,reserve]=g.politics.seats;
    const c=g.civic;
    if(kind==='open')return trade+(days(g)>45?families:0)+(c.cabinet===1&&days(g)<=45&&families?1:0);
    if(kind==='protect')return families+reserve+(c.cabinet===0&&trade?1:0);
    if(kind==='coin')return trade+families;
    return families+reserve;
  }
  function use(c,cost){c.treasury-=cost;c.spent+=cost}
  function levy(g,n){
    const c=g.civic,value=Math.min(available(g),n);
    g.econ.goods-=value;g.econ.used+=value;
    c.collected+=value;c.treasury+=value;
    if(value)c.support=clamp(c.support-Math.ceil(value/2));
    return value;
  }
  // Un mercado local representa sólo diez hogares dentro de la población.
  function market(stock,price,policy='none',draw=i=>i/10){
    let left=stock,treasury=0;
    const households=Array.from({length:10},(_,i)=>({cash:i<4?9:18,max:i<4?6:7,got:0,id:i,key:draw(i)}));
    const transfer=()=>{for(const h of households.slice(0,4)){h.cash+=3;treasury-=3}};
    if(policy!=='none'){
      if(policy==='issue')treasury+=12;
      else for(const h of households.slice(4)){h.cash-=2;treasury+=2}
      if(policy==='early'||policy==='issue')transfer();
    }
    const order=households.slice().sort((a,b)=>b.max-a.max||a.key-b.key||a.id-b.id);
    for(const max of [7,6])for(let round=0;round<2;round++)
      for(const h of order)if(left>0&&h.max===max&&h.max>=price&&h.cash>=price){
        h.cash-=price;h.got++;left--;
      }
    if(policy==='late')transfer();
    const sold=stock-left;
    return {stock,price,policy,sold,left,unmet:20-sold,receipts:sold*price,
      poor:households.slice(0,4).reduce((n,h)=>n+h.got,0),treasury,
      cash:households.reduce((n,h)=>n+h.cash,0),tax:['none','issue'].includes(policy)?0:12,...(policy==='issue'?{issued:12}:{})};
  }
  function localMarket(w,g){
    const c=g.civic,m=c.money;
    if(!m)return;
    if(w.era&&c.plaza&&g.people>=20)return;
    if(g.people<20){if(c.plaza)Plaza.release(g);if(c.finance)Credito.monthly(w,g,null);return}
    // El productor vuelve a pagar salarios a los hogares antes de abrir la ronda.
    const stock=Math.min(g.stock,days(g)<15?16:20);
    const r=market(stock,g.plan.drought||days(g)<40?6:4,c.finance?.bond&&!c.finance.bond.funded?'early':m.policy,
      i=>CivilSim.random(w.seed+61,g.id,w.day+i));
    if(c.finance)Credito.monthly(w,g,r);
    m.last={...r,day:w.day};m.turnover+=r.receipts;m.transfers+=r.tax;
    m.lost+=r.unmet;
    // Las 20 raciones son parte de la demanda diaria. Un hogar excluido no compra dos veces.
    c.excluded=r.unmet;c.support=clamp(c.support-(r.unmet?2:0));
  }
  function recommend(g){
    const c=g.civic;
    return c.cabinet===1?45:c.cabinet===2?60:70;
  }
  function termsDue(w,g){
    const c=g.civic;
    if(!c||!g.people)return;
    const t=c.term;
    t.months++;if(days(g)>=30)t.safe++;
    c.sessions=0;c.appealed=false;
    // Los hogares excluidos ya descontaron apoyo en la rueda del molino.
    // Conservar las raciones faltantes en el balance físico y aislar el resto de la escasez.
    let gap=g.lastMonth?.gap??0;
    if(c.plaza?.coverage){
      gap=Math.max(0,gap-(c.plaza.denied??0));
      c.plaza.denied=0;
    }
    c.support=clamp(c.support+(gap?-6:days(g)>=30?1:-1));
    if(t.due<=w.day&&!t.result)t.result=score(g);
    if(g.politics.leader!==t.leader){
      finish(w,g);beginTerm(w,g);
      if(home(w)===g&&!w.game.ended)pause(w,'succession');
    }
    if(c.support<25&&!c.caretaker){
      c.caretaker=true;c.tax=0;c.delegate=false;
      note(w,g,'Se retiró el apoyo. El consejo asumió la administración hasta recuperar 40 de apoyo.','Crisis');
    }
    if(c.caretaker&&c.support>=40){
      c.caretaker=false;
      note(w,g,'Se recuperó el apoyo y se restableció la autoridad.','Continuidad');
    }
    if(g.region?.council)c.law=g.region.council.law;
    else if(c.law!==null)g.politics.reserve=c.law;
    else if(c.delegate)g.politics.reserve=recommend(g);
    if(c.tax&&CivilSim.dateAt(w.day).getUTCMonth()%3===0){levy(g,c.tax);c.levied=nextMonth(w.day)}
    if(c.delegate&&days(g)<15&&c.treasury<1&&home(w)===g&&!w.game.pending)
      pause(w,'exception');
  }
  function work(w,g){
    const c=g.civic;
    if(!c||!g.people)return;
    const project=c.project;
    if(project && project.due<=w.day && c.work===10){
      project.remaining--;
      if(project.remaining===0){
        if(project.kind==='canal')c.water++;
        if(project.kind==='school'){
          const s=g.society;
          if(!s.skills.includes(project.skill))s.skills.push(project.skill);
          if(s.project?.id===project.skill)s.project=null;
        }
        w.trace?.work(w,g,project);
        note(w,g,'Terminó '+project.title+'. Responsable inicial · '+project.author+'.','Obra');
        c.project=null;
      }
    }
    c.work=Math.min(g.adults,c.project?10:0);
    c.services=0;
    if(c.care&&c.treasury&&g.adults>c.work+4){
      c.services=4;c.served+=4;use(c,1);
      c.support=clamp(c.support+2);
    }
  }
  function effects(g){
    const c=g.civic;
    if(!c)return {busy:0,bonus:0};
    return {busy:Math.min(g.adults,c.work+c.services),bonus:Math.min(12,c.water*4)};
  }
  function orders(w,g){
    const c=g.civic,e=c.envoy;
    if(c.treaty)Actores.transit(w,g);
    if(c.inquiry)Actores.inspect(w,g);
    if(c.file)Expediente.tick(w,g);
    if(c.audit?.due===w.day){
      const amount=Math.max(0,g.stock-g.people*g.politics.reserve);
      c.review={day:w.day,amount,law:g.politics.reserve};
      note(w,g,'El registro certificó '+amount+' raciones disponibles para exportar.','Verificación');
      c.audit=null;
    }
    if(!e||w.day!==e.due)return;
    const other=find(w,e.to),route=g.econ.routes.find(r=>r.id===e.to);
    const valid=other?.people&&route&&!(other.politics.bans[g.id]>w.day)&&!(g.politics.bans[e.to]>w.day);
    if(e.stage==='offer'){
      const base=other.politics.reserve;
      const free=other.stock-base*other.people;
      const price=free<1000?null:free<other.people*10?2:1;
      e.reply=valid&&price!==null?price:0;
      e.due=w.day+e.delay;e.stage='reply';return;
    }
    if(e.stage==='reply'&&e.reply>e.limit&&valid){
      e.stage='counter';e.due=null;
      if(w.game.active===g.id&&g.people&&!w.game.ended&&!c.delegate&&!w.game.pending){
        pause(w,'counter');note(w,g,other.name+' pide dos bienes por el lote.','Negociación',other.id);return;
      }
      e.reply=0;
    }
    if(g.people&&e.reply&&valid&&e.reply<=e.limit&&other.stock-other.people*other.politics.reserve>=1000&&
      Intercambio.ship(w,other,g,1000,100,e.reply,2*route.path.length,route.path.slice().reverse())){
      g.econ.held-=e.limit-e.reply;
      Sociedades.exchange(w,other,g,1);
      note(w,g,'Acuerdo con '+other.name+' por '+(e.reply===1?'un bien':'dos bienes')+'. Viajan 900 raciones netas.','Acuerdo',other.id);
    }else{
      g.econ.held-=e.limit;
      note(w,g,'No prosperó el acuerdo con '+other.name+'. Se liberó el pago.','Negociación',other.id);
    }
    c.envoy=null;
  }
  function boundary(w,end){
    for(const g of w.groups){
      const c=g.civic;if(!c)continue;
      if(c.excluded)end=Math.min(end,w.day+1);
      for(const d of [c.finance?.bond?.offer?.due,c.envoy?.due,c.audit?.due,c.treaty?.due,c.inquiry?.due,c.file?.start+3,c.file?.start+5,c.file?.probe])if(d>w.day)end=Math.min(end,d);
    }
    return end;
  }
  function tick(w){
    for(const g of w.groups)if(g.civic){
      if(g.civic.finance?.bond?.offer)Capitales.tick(w,g);
      orders(w,g);
    }
    continuity(w);
  }
  function measure(w,g,type,value){
    const c=g.civic,p=g.politics;
    requireThat(c.sessions<capacity(g),'No quedan sesiones. Avanzá al mes siguiente.');
    let text;
    const vote=kind=>Math.min(5,seats(g,kind));
    const valid=list=>requireThat(list.includes(value),'Medida inválida');
    const pay=n=>{requireThat(c.treasury>=n,'Faltan bienes públicos. Recaudá primero.');use(c,n)};
    if(w.era&&['offer','treaty'].includes(type))requireThat(!Historia.closed(g),'Hace falta reabrir la oficina.');
    if(c.caretaker){
      requireThat(type==='petition'&&!c.appealed,'El consejo administra los recursos. Podés pedir una revisión por mes.');
      c.support=clamp(c.support+5);c.sessions++;c.appealed=true;
      note(w,g,'Audiencia ante el consejo. El apoyo subió cinco puntos.','Revisión');return;
    }
    if(type==='levy'){
      requireThat(c.levied!==nextMonth(w.day),'El tributo de este mes ya se cobró.');
      valid([1,2,3]);requireThat(available(g)>=value,'No hay tantos bienes libres.');
      c.tax=value;c.levied=nextMonth(w.day);const amount=levy(g,value);
      text='Se recaudaron '+amount+' bienes. El tributo se repite al abrir cada trimestre.';
    }else if(type==='stopTax'){
      c.tax=0;text='Se suspendió el tributo en especie.';
    }else if(type==='reserve'&&g.region?.council){
      text=Instituciones.ordinary(w,g,value);
    }else if(type==='reserve'){
      valid([35,55,75]);const n=vote(value===35?'open':'protect');
      const approved=p.regime==='Jefatura hereditaria'||n>=3;
      if(approved){c.delegate=false;c.law=value;p.reserve=value;c.support=clamp(c.support+(n>=3?2:-5))}
      else c.support=clamp(c.support-2);
      text=(approved?'Se fijó':'Se rechazó')+' la reserva de '+value+' días. Apoyos · '+n+'/5.';
    }else if(type==='cabinet'){
      valid([0,1,2]);c.cabinet=value;text='Asumió la asesoría de '+offices[value]+'.';
    }else if(type==='delegate'){
      requireThat(!g.region?.council,'Las competencias de reserva requieren trámite institucional.');
      if(!c.delegate)pay(1);
      c.delegate=!c.delegate;
      if(c.delegate){c.law=null;p.reserve=recommend(g)}
      text=c.delegate?'Se delegó la reserva mensual en '+offices[c.cabinet]+'. Costo · un bien.':'Volviste a decidir sobre reservas.';
    }else if(type==='audit'){
      requireThat(!c.audit&&!c.inquiry,'Ya hay una verificación pendiente.');
      requireThat(g.adults>=1,'No hay personal.');
      pay(1);c.audit={day:w.day,due:w.day+2,author:p.leader};
      text='Se encargó el control del depósito. Dos jornadas y un bien público.';
    }else if(type==='canal'||type==='school'){
      requireThat(!c.project,'Ya hay una obra en curso.');
      requireThat(g.adults>=10,'Se necesitan diez adultos.');
      requireThat(type!=='canal'||c.water<3,'La red llegó al límite local.');
      const s=g.society;
      const skill=Array.from({length:w.large?100:50},(_,i)=>i).find(i=>!s.skills.includes(i));
      requireThat(type!=='school'||skill!==undefined,'Se agotó el catálogo de prácticas.');
      const cost=type==='canal'?3:2;
      pay(cost);
      const title=type==='canal'?'el canal de riego':'el taller de '+Sociedades.skill(skill);
      c.project={kind:type,title,author:p.leader,due:nextMonth(nextMonth(w.day)),
        remaining:type==='canal'?3:2,cost,skill:skill??null};
      text='Se aprobó '+title+' por '+cost+' bienes. El trabajo empieza el mes próximo.';
    }else if(type==='care'){
      c.care=!c.care;text=c.care?'Atención comunitaria al abrir el mes si hay recursos.':'Se suspendió la atención comunitaria.';
    }else if(type==='coin'){
      requireThat(!c.money,'Ya hay mercado monetario.');
      const n=vote('coin');
      requireThat(g.people>=20&&g.econ.routes.length,'Hacen falta veinte habitantes y un contacto comercial.');
      if(n<3)text='La propuesta de mercado recibió '+n+' apoyos. Necesita tres.';
      else{
        pay(2);c.money={policy:'none',turnover:0,transfers:0,lost:0,last:null};
        text='Se habilitó un mercado con moneda local. El productor controla los sacos durante la ronda.';
      }
    }else if(type==='subsidy'){
      requireThat(c.money,'No hay mercado monetario.');valid(['none','early','late']);
      c.money.policy=value;text='Se cambió la política para la próxima ronda del mercado.';
    }else if(type==='offer'){
      requireThat(!c.envoy&&!c.treaty,'Hay una negociación en curso.');
      const route=g.econ.routes.find(r=>r.id===value);
      requireThat(route&&!(p.bans[value]>w.day),'No hay ruta habilitada.');
      requireThat(available(g)>=1,'No queda un bien para garantizar el pago.');
      g.econ.held++;c.envoy={to:value,limit:1,stage:'offer',delay:route.path.length,due:w.day+route.path.length};
      text='Viajó la oferta a '+find(w,value).name+'. Se apartó un bien para el pago.';
    }else if(type==='priority'){
      valid([0,1,2,3]);
      requireThat(!c.term.result,'Ya vencieron las metas del mandato.');
      const t=c.term,old=t.priorities.slice();
      t.priorities=goals.map((_,i)=>i===value?3:1);
      t.changes.push({day:w.day,author:p.leader,old,current:t.priorities,reason:g.lastMonth?.gap?'Crisis de consumo':'Cambio de programa'});
      text='Se priorizó la meta de '+areas[value]+'. Se conservó el programa previo.';
    }else if(globalThis.Actores?.active(w)){
      if(['file','probe'].includes(type))text=Expediente.order(w,g,type);
      else if(w.era&&type.startsWith('region.'))text=Historia.order(w,g,type.slice(7),value);
      else text=Actores.order(w,g,type,value);
    }else throw Error('Medida desconocida.');
    c.sessions++;
    note(w,g,p.leader+' · '+text,'Decisión');
  }
  // La autorización viene del contenedor local de la rama. Nunca de una orden o de un archivo importado.
  const intervention=type=>typeof type==='string'&&type.startsWith('lab.');
  function intervene(w,type,value){
    const g=find(w,value?.id),amount=value?.amount;
    requireThat(g?.people>0,'Elegí una sociedad habitada.');
    if(type==='lab.food'){
      requireThat(Number.isSafeInteger(amount)&&amount!==0&&Math.abs(amount)<=1000000000&&
        Number.isSafeInteger(g.stock+amount)&&g.stock+amount>=0,'Revisá la cantidad. El depósito no puede quedar en negativo.');
      g.stock+=amount;
      Intercambio.record(w,g,'Laboratorio','Ajuste externo de '+amount+' raciones. Saldo '+g.stock+'.');
    }else{
      const policy=type.slice(4);
      requireThat(['reserve','levy','care','stopTax'].includes(policy),'Intervención desconocida.');
      const installed=!!g.civic;
      if(!installed)install(w,g);
      try{measure(w,g,policy,amount)}
      catch(error){if(!installed)delete g.civic;throw error}
    }
    return {id:g.id,amount};
  }
  function command(w,action,trial=false){
    const game=w.game,g=home(w);
    requireThat(game&&g&&!game.ended,'Esta partida no permite intervenir.');
    const {type,value=null}=action;
    requireThat(action.actor===g.id&&action.day===w.day&&action.sequence===game.actions.length,'La orden ya se resolvió o cambió el gobierno.');
    const pending=game.pending;
    if(intervention(type)){
      requireThat(trial&&!game.strict,'Las intervenciones requieren una rama de laboratorio.');
      requireThat(!pending&&!game.exile,'Resolvé primero la consulta del gobierno.');
      const entry=intervene(w,type,value);
      game.actions.push({day:w.day,actor:g.id,sequence:game.actions.length,type,value:entry});
      return;
    }
    if(pending){
      if(['division','exile'].includes(pending.kind)){
        requireThat(type==='choose'&&pending.choices.includes(value),'Elegí una sucesora vinculada.');
        transfer(w,value);
      }else if(pending.kind==='file'){
        requireThat(type==='resolveFile','Hay que responder a Malta.');
        Expediente.decide(g.civic.file,value);game.pending=null;
        note(w,g,g.civic.file.result,'Siracusa');
      }else if(pending.kind==='treaty'){
        requireThat(type==='ratify','La versión nueva requiere respuesta.');
        Actores.reply(w,g,value);game.pending=null;
      }else if(pending.kind==='counter'){
        const e=g.civic.envoy;
        requireThat(type==='reply'&&[0,1].includes(value),'La contrapropuesta requiere respuesta.');
        if(value){
          requireThat(available(g)>=1,'Falta un segundo bien.');
          g.econ.held++;e.limit=2;e.stage='accepted';e.due=w.day+e.delay;
        }else{g.econ.held-=e.limit;g.civic.envoy=null}
        note(w,g,value?'Se aceptó la contrapropuesta. Se revisará el stock al despacho.':'Se retiró la oferta.');
        game.pending=null;
      }else{
        requireThat(type==='continue','Hay un asunto pendiente.');
        if(pending.kind==='exception')g.civic.delegate=false;
        game.pending=null;note(w,g,'Asumiste la decisión con '+g.politics.leader+'.');
      }
    }else if(type==='era'&&globalThis.Actores?.active(w)){
      Historia.begin(w,value);
    }else if(type==='upgrade'&&globalThis.Actores&&!Actores.active(w)){
      game.activated=true;Actores.activate(w);note(w,g,'Se incorporaron las instituciones del MVP 2.');
    }else if(type==='switch'||type==='vision'){
      requireThat(game.mode==='sandbox','La campaña conserva su identidad y perspectiva.');
      if(type==='switch'){
        requireThat(game.lastSwap!==w.day&&g.id!==value&&!g.civic.envoy,'Esperá al próximo turno o resolvé la oferta.');
        transfer(w,value);
      }else game.omni=!game.omni;
    }else{
      requireThat(g.people&&!game.exile,'No hay autoridad con control del depósito.');
      measure(w,g,type,value);
    }
    game.actions.push({day:w.day,actor:g.id,sequence:game.actions.length,type,value});
  }
  function replay(source,coasts,until=source.day,trial=false,trace=null){
    const w=CivilSim.create(source.seed,coasts,source.large,source.stress,trace);
    if(source.game){
      start(w,source.game.mode,source.game.origin,!!source.game.modern,source.game.strict);
      for(const action of source.game.actions){
        if(action.day>until)break;
        CivilSim.advance(w,action.day);command(w,action,trial);
      }
    }
    CivilSim.advance(w,until);
    requireThat(w.day===until,'El registro deja una decisión pendiente.');
    if(until===source.day)w.anchor=source.anchor;
    return w;
  }
  const restricted=w=>!!(w.game?.strict&&!w.game.ended);
  function recoverable(action){
    // El inicio de escenario no es una decisión de gobierno.
    return !(action.type==='era'&&action.sequence===0&&action.day===0);
  }
  function beforeDecision(source,coasts,index,trial=false){
    requireThat(!restricted(source),'La campaña estricta sigue activa.');
    const game=source.game,action=game?.actions[index];
    requireThat(Number.isInteger(index)&&index>=0&&action?.sequence===index&&recoverable(action)&&
      Number.isInteger(action.day)&&action.day>=0&&action.day<=source.day,'Decisión no recuperable.');
    // Solo la trayectoria anterior. El ancla de calendario del presente no pertenece al pasado.
    const {seed,large,stress}=source;
    const {mode,origin,modern}=game;
    const w=replay({seed,large,stress,day:action.day,game:{mode,origin,modern,actions:game.actions.slice(0,index)}},coasts,action.day,trial);
    requireThat(!w.game.ended&&w.game.active===action.actor&&w.game.actions.length===index,
      'La decisión ya no coincide con el registro.');
    return w;
  }
  return {start,command,replay,intervention,restricted,recoverable,beforeDecision,limited,home,find,days,available,offices,areas,goals,
    market,localMarket,capacity,score,termsDue,work,effects,boundary,tick,seats,continuity};
})();
