'use strict';
// El comprador ve la constancia de su orden hasta que llega la respuesta.
// La carga ya despachada se concilia en tránsito aunque nadie en origen lo sepa.
globalThis.Acuerdos=(()=>{
  const requireRule=(ok,msg)=>{if(!ok)throw Error(msg)};
  const report=(w,g,kind,text,other=null)=>{
    Intercambio.record(w,g,kind,text,other);
    if(g.civic)g.civic.last=text;
  };
  const unit=g=>'UM-'+(g.id+1);
  const open=(w,g,h)=>g.people>0&&h.people>0&&!Historia.closed(g)&&!Historia.closed(h)&&
    !(g.politics.bans[h.id]>w.day)&&!(h.politics.bans[g.id]>w.day);
  const canSell=h=>h.stock-1000>=h.people*h.politics.reserve;
  const accepts=(g,h)=>h.politics.pact===g.id||h.econ.routes.some(r=>r.id===g.id&&r.capacity===2);
  const fee=delay=>Math.ceil(delay/5);
  const cost=(q,direct)=>direct?12:q.rate*6+q.fee;
  function charter(g){
    g.region.fx={cash:48,held:0,accounts:{},pending:null,history:[]};
  }
  function deal(w,g,type,id){
    const f=g.region.fx;
    if(type==='charter'){
      requireRule(!f&&g.civic?.money&&Gobierno.seats(g,'coin')>=3&&Gobierno.available(g)>=2&&!Historia.closed(g),
        'La licencia requiere mercado monetario, oficina abierta, tres apoyos y dos bienes.');
      g.econ.goods-=2;g.econ.used+=2;charter(g);
      return 'El gremio comprometió 48 UM propias. La licencia usó dos bienes.';
    }
    const route=g.econ.routes.find(r=>r.id===id);
    requireRule(f&&route&&!f.pending&&!Historia.closed(g)&&!(g.politics.bans[id]>w.day),'Necesitás una ruta habilitada y la mesa libre.');
    const delay=route.path.length,a=f.accounts[id],q=a?.quote;
    const p={id,day:w.day,due:w.day+delay,delay,type,author:g.politics.leader};
    if(type==='quote'){
      requireRule(Gobierno.available(g)>=1,'Hace falta un bien para el correo.');
      g.econ.goods--;g.econ.used++;f.pending=p;
      return 'Salió el pedido de cotización. El correo consumió un bien.';
    }
    requireRule(q&&q.until>=p.due,'Pedí una cotización que siga vigente al llegar la orden.');
    if(type==='export'){
      requireRule(a.seller>=6&&a.local>=12&&Gobierno.available(g)>0,'Falta contrapartida para el canje.');
      g.econ.goods--;g.econ.paid++;f.pending=p;
      return 'Salió un bien para venderlo a cambio de seis unidades externas.';
    }
    const direct=type==='direct';
    requireRule(direct?q.direct:q.available,'La vía de pago no figura en la oferta.');
    const total=cost(q,direct);
    requireRule(f.cash>=total,'El gremio no cubre la operación.');
    f.cash-=total;f.held=total;f.pending=p;
    return 'El gremio inmovilizó '+total+' '+unit(g)+' hasta recibir la respuesta.';
  }
  function answer(w,g,h,f,p){
    const a=f.accounts[h.id],ok=open(w,g,h);
    p.sent=w.day;p.due+=p.delay;
    if(p.type==='quote'){
      if(!ok||h.politics.seats[2]>=3){p.refusal='La contraparte no habilitó el intercambio.';return}
      const reserve=a?.reserve??12;
      p.offer={day:w.day,until:w.day+45,rate:reserve>=12?2:3,fee:fee(p.delay),direct:accepts(g,h),
        available:reserve>=6,stock:canSell(h)};
      return;
    }
    if(!ok||h.politics.seats[2]>=3){p.refusal='Ruta cerrada o veto de la reserva.';return}
    if(p.type==='export'){
      h.econ.goods++;h.econ.earned++;
      report(w,h,'Cambio','Se recibió un bien de '+g.name+' por seis unidades locales.',g.id);
      return;
    }
    if(p.type==='direct'&&!accepts(g,h)){p.refusal='Ya no se acepta la moneda de origen.';return}
    if(!canSell(h)){p.refusal='El proveedor protegió su reserva.';return}
    h.stock-=1000;h.econ.sold+=1000;
    p.shipped=1000;p.authority=h.politics.leader;
    report(w,h,'Cambio','Se despacharon 1.000 raciones a '+g.name+' por '+(p.type==='direct'?'12 '+unit(g):'6 '+unit(h))+'.',g.id);
  }
  function settle(w,g,h,f,p){
    let a=f.accounts[h.id],text;
    if(p.refusal){
      if(p.type==='export'){g.econ.goods++;g.econ.paid--}
      f.cash+=f.held;
      if(a)a.quote=null;
      text=p.refusal+' Se liberaron las garantías.';
    }else if(p.type==='quote'){
      a??=f.accounts[h.id]={reserve:12,seller:0,local:0,direct:0,fees:0};
      a.quote=p.offer;
      text='Llegó la cotización de '+h.name+'. '+(p.offer.stock?'Había excedente al cotizar.':'Sin excedente al cotizar.');
    }else if(p.type==='export'){
      const charge=fee(p.delay);
      a.seller-=6;a.reserve+=6;a.local-=12;a.fees+=charge;f.cash+=12-charge;a.quote=null;
      text='El corresponsal repuso seis divisas. El gremio recibió '+(12-charge)+' UM por el bien.';
    }else{
      if(p.type==='direct')a.direct+=f.held;
      else {a.reserve-=6;a.seller+=6;a.local+=f.held-a.quote.fee;a.fees+=a.quote.fee}
      a.quote=null;
      const path=h.econ.routes.find(r=>r.id===g.id).path;
      w.market.cargo.push({from:h.id,to:g.id,quantity:p.shipped,loss:100,price:0,path,day:p.sent,
        due:p.sent+2*p.delay,authority:p.authority,orderedBy:p.author,paidIn:p.type==='direct'?unit(g):unit(h)});
      w.market.exchanges++;
      text='Despacho confirmado por '+f.held+' '+unit(g)+'. Carga neta prevista · 900 raciones.';
    }
    f.held=0;f.pending=null;
    f.history.unshift({day:w.day,peer:h.id,author:p.author,text});f.history.length=Math.min(f.history.length,8);
    report(w,g,'Cambio',text,h.id);
  }
  function currencyTick(w,g){
    const f=g.region.fx,p=f.pending;
    if(p?.due!==w.day)return;
    const h=Gobierno.find(w,p.id);
    if(!p.sent)answer(w,g,h,f,p);
    else {
      settle(w,g,h,f,p);
      if(p.type==='quote')autonomous(w,g);
    }
  }
  // Cada tesorería custodia 50. Un recibo acredita una decisión, no la anticipa.
  const offices=['Ribera norte','Ribera sur'];
  function bridge(g){
    g.region.bridge={funds:[50,50],provider:0,wages:0,paid:[0,0],returned:[0,0],receipts:[],
      opened:null,order:null,decision:null,claim:0,review:null,authorized:false,history:[]};
  }
  function record(w,g,text){
    g.region.bridge.history.unshift({day:w.day,text});
    report(w,g,'Puente',text);
  }
  function instruction(w,g,type){
    const b=g.region.bridge;
    requireRule(b&&!b.review&&(!b.opened||type==='inspect'||type==='ratifyBridge'||type==='returnFunds'),'No hay un expediente disponible.');
    if(['vote','insist','rush','stay'].includes(type)){
      requireRule(!b.order,'El giro ya se cursó.');
      const delay=type==='rush'?1:3;
      if(type==='rush'){
        requireRule(Gobierno.available(g)>0,'Falta un bien para el correo urgente.');
        g.econ.goods--;g.econ.used++;
      }
      b.order={day:w.day,author:g.politics.leader,type,notice:w.day+2,due:w.day+(type==='vote'?7:delay)};
      return type==='stay'?'Se instruyó acatar la suspensión antes de girar fondos.':type==='vote'?'Se pidió autorización a la asamblea. Votación en siete días.':
        'Se ordenaron dos giros de 30. El tribunal despachó la suspensión.';
    }
    requireRule(b.receipts.length===2,'Todavía faltan constancias.');
    if(type==='inspect'){
      requireRule(!b.inspected,'La revisión ya se realizó.');
      b.review={type,due:w.day+1,index:0};return 'El único escribiente revisará una oficina por día.';
    }
    requireRule(!b.authorized&&(!b.restitution||type==='ratifyBridge'),'El expediente ya tiene resolución.');
    requireRule(type==='ratifyBridge'||(type==='returnFunds'&&b.provider+b.wages>0),'No hay pagos reclamables.');
    b.review={type,due:w.day+(type==='ratifyBridge'?7:2)};
    return type==='ratifyBridge'?'La asamblea tratará la obra y los giros previos.':'Se pidió al tribunal la restitución de los giros.';
  }
  function pay(b,i){
    const amount=30-b.paid[i]+b.returned[i];
    b.funds[i]-=amount;b.provider+=amount;b.paid[i]+=amount;
    return amount;
  }
  function hearing(w,g,b){
    const votes=g.politics.seats[0]+g.politics.seats[1];
    b.authorized=votes>=3;
    if(b.authorized){
      b.claim=0;b.restitution=null;
      for(let i=0;i<2;i++)pay(b,i);
    }
    record(w,g,'Asamblea · '+votes+'/5 votos. '+(b.authorized?'Obra autorizada. Se completaron los giros hasta 60.':'Sin autorización. El fondo no se movió.'));
  }
  function bridgeTick(w,g){
    const b=g.region.bridge,o=b.order;
    if(!o)return;
    if(o.notice===w.day&&o.type!=='vote')record(w,g,'Las oficinas recibieron la suspensión del tribunal.');
    if(o.due===w.day){
      const prior=o.notice<=w.day,pressure=Number(Gobierno.days(g)<30)+Number(g.politics.seats[1]>=2);
      if(o.type==='vote')hearing(w,g,b);
      b.decision=offices.map((_,i)=>{
        // El norte responde al tribunal. El sur depende más de la autoridad que solicitó la obra.
        const dependence=i+Number(g.politics.regime==='Jefatura hereditaria')+pressure;
        const defied=prior&&dependence>=2&&o.type==='insist';
        if(o.type!=='vote'&&(!prior||defied))pay(b,i);
        return {index:i,paid:b.paid[i],day:w.day,knew:prior&&o.type!=='vote',defied,due:w.day+(i?5:1)};
      });
    }
    for(const d of b.decision||[])if(d.due===w.day){
      b.receipts.push({...d});
      const outcome=d.defied?'pagó pese a la suspensión':d.paid?(d.knew?'pagó':'giró con la información disponible'):'retuvo el giro';
      record(w,g,offices[d.index]+' · '+outcome+' · '+d.paid+' UM. Orden de '+o.author+'.');
      if(d.defied&&g.civic)g.civic.support=Math.max(0,g.civic.support-3);
    }
    const r=b.review;
    if(r?.due!==w.day)return;
    b.review=null;
    if(r.type==='inspect'){
      const d=b.decision[r.index];
      record(w,g,offices[r.index]+' · '+(d.defied?'desacato documentado':d.knew?'acató la suspensión':o.type==='vote'?'respondió a la asamblea':'sentencia recibida después del giro')+'.');
      if(!r.index)b.review={...r,index:1,due:w.day+1};else b.inspected=true;
    }else if(r.type==='ratifyBridge')hearing(w,g,b);
    else if(r.type==='returnFunds'){
      b.claim=b.provider+b.wages;b.restitution=w.day;b.review={type:'recover',due:w.day+3};
      record(w,g,'El tribunal reclamó '+b.claim+' UM. El fondo sigue sin cobrar.');
    }else{
      const available=b.provider;
      for(let i=0;i<2;i++){
        const n=Math.min(b.provider,b.paid[i]-b.returned[i]);
        b.funds[i]+=n;b.returned[i]+=n;b.provider-=n;b.claim-=n;
      }
      record(w,g,'Reintegro efectivo de '+available+' UM. Saldo reclamado · '+b.claim+' UM.');
    }
  }
  function work(w,g){
    const b=g.region.bridge;
    if(!b||b.opened||b.restitution||b.provider<15||b.receipts.length!==2||!g.people)return;
    const free=g.adults-g.region.duty-(g.civic?Gobierno.effects(g).busy:0);
    if(free<4)return;
    g.region.duty+=4;b.provider-=15;b.wages+=15;
    record(w,g,'El proveedor pagó 15 UM por cuatro jornadas. Avance · '+b.wages*100/60+' %.');
    if(b.wages===60){
      b.opened=w.day;
      if(g.civic)g.civic.support=Math.min(100,g.civic.support+4);
      record(w,g,'Se habilitó el puente. Se reanudan los despachos.');
    }
  }
  function autonomous(w,g){
    if(g.id===w.game?.active||!g.people)return;
    const {bridge:b,fx:f}=g.region;
    if(b&&!b.order)instruction(w,g,Gobierno.days(g)<30?'insist':'vote');
    if(b&&!b.review&&b.receipts.length===2&&!b.authorized&&!b.opened&&g.politics.seats[2]<3)
      instruction(w,g,'ratifyBridge');
    if(!f||f.pending||Historia.closed(g)||Gobierno.days(g)>=45)return;
    const routes=g.econ.routes.filter(a=>!(g.politics.bans[a.id]>w.day));
    const offer=routes.find(a=>{
      const q=f.accounts[a.id]?.quote;
      return q?.stock&&q.until>=w.day+a.path.length&&(q.direct||q.available)&&cost(q,q.direct)<=f.cash;
    });
    if(offer)deal(w,g,f.accounts[offer.id].quote.direct?'direct':'buy',offer.id);
    else if(Gobierno.available(g)>0&&f.cash>=12&&routes.length){
      // Presupuesto móvil de tres correos por 90 días. Se priorizan noticias ya recibidas.
      const recent=(f.mail||[]).filter(x=>x.day>w.day-90);
      if(recent.length>=3)return;
      const score=r=>g.econ.news[r.id]?.days??35;
      const route=routes.filter(r=>!recent.some(x=>x.id===r.id)&&
        (f.accounts[r.id]?.reserve!==0||g.politics.pact===r.id||r.capacity===2));
      const next=route.sort((a,b)=>score(b)-score(a)||a.id-b.id)[0];
      if(next){
        deal(w,g,'quote',next.id);
        f.mail=[...recent,{id:next.id,day:w.day}];
      }
    }
  }
  function boundary(g,end,now){
    const b=g.region.bridge,o=b?.order;
    if(!b&&!g.region.fx)return end;
    for(const day of [o?.notice,o?.due,b?.review?.due,b?.decision?.[0]?.due,b?.decision?.[1]?.due,g.region.fx?.pending?.due])
      if(day>now)end=Math.min(end,day);
    return end;
  }
  function audit(g){
    const {bridge:b,fx:f}=g.region;
    const natural=x=>Number.isSafeInteger(x)&&x>=0;
    if(b&&(![...b.funds,...b.paid,...b.returned,b.provider,b.wages,b.claim].every(natural)||
      b.funds.some((x,i)=>x+b.paid[i]-b.returned[i]!==50)||b.funds[0]+b.funds[1]+b.provider+b.wages!==100||
      b.wages>60||!!b.opened!==(b.wages===60)||(b.restitution&&b.claim!==b.provider+b.wages)))return false;
    if(!f)return true;
    let local=f.cash+f.held;
    for(const a of Object.values(f.accounts)){
      if(![a.reserve,a.seller,a.local,a.direct,a.fees].every(natural)||a.reserve+a.seller!==12)return false;
      local+=a.local+a.direct+a.fees;
    }
    const p=f.pending,quote=p&&f.accounts[p.id]?.quote;
    const held=p&&['buy','direct'].includes(p.type)&&quote?cost(quote,p.type==='direct'):0;
    return natural(f.cash)&&f.held===held&&local===48;
  }
  return {charter,bridge,autonomous,deal,instruction,work,bridgeTick,currencyTick,offices,boundary,audit,cost,unit};
})();
