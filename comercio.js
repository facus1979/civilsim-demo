'use strict';
globalThis.Intercambio=(()=>{
  // El solicitante declara su cobertura al pedir y bloquea el pago en origen.
  // El proveedor solo conoce los pedidos recibidos. Un lote viaja por vez.
  function allocate(stock,orders,random) {
    const rows=orders.map(o=>({...o,limit:Math.min(o.request,o.payment,o.capacity),lots:0}))
      .sort((a,b)=>a.id-b.id);
    const comparable=rows.every(o=>Number.isFinite(o.coverage));
    for(let i=0;i<stock;i++){
      const eligible=rows.filter(o=>o.lots<o.limit &&
        (!comparable || o.coverage+o.lots*o.netDays<o.goal));
      if(!eligible.length)break;
      const score=o=>comparable?o.coverage+o.lots*o.netDays:o.lots;
      eligible.sort((a,b)=>Number(b.pact)-Number(a.pact)||score(a)-score(b)||a.id-b.id);
      const best=eligible[0];
      const tied=eligible.filter(o=>!!o.pact===!!best.pact && score(o)===score(best));
      tied[Math.floor(random(i)*tied.length)].lots++;
    }
    return rows;
  }
  function record(w,g,kind,text,other=null) {
    const event={day:w.day,id:g.id,other,kind,text};
    g.log.unshift(event);if(g.log.length>20)g.log.pop();
    w.journal.unshift(event);if(w.journal.length>100)w.journal.pop();
  }
  function init(w) {
    w.market={orders:[],cargo:[],reports:[],lost:0,delivered:0,exchanges:0};
    w.journal=[];
  }
  function join(w,g) {
    const initial=g.founded?0:Math.ceil(g.people/100);
    g.econ={initial,used:0,goods:initial,made:0,paid:0,earned:0,held:0,sold:0,bought:0,
      routes:[],news:{},reason:'A la espera del primer cierre trimestral'};
    g.log=[];
    // Reconocimiento de proximidad. Los trayectos solo atraviesan tierra.
    const seen=new Set([g.id]),queue=[[g.id]],sites=new Map(w.groups.map(x=>[x.id,x]));
    const reach=w.large?5:4;
    for(const path of queue){
      if(path.length>reach)continue;
      for(const id of w.cells[path.at(-1)].neighbors){
        if(seen.has(id)||!w.cells[id].land)continue;
        seen.add(id);
        const trail=path.concat(id);
        queue.push(trail);
        const peer=sites.get(id);
        if(!peer?.econ)continue;
        g.econ.routes.push({id,path:trail});
        peer.econ.routes.push({id:g.id,path:trail.slice().reverse()});
        peer.econ.routes.sort((a,b)=>a.id-b.id);
      }
    }
    g.econ.routes.sort((a,b)=>a.id-b.id);
  }
  function open(w,random) {
    const m=w.market;
    const byId=new Map(w.groups.map(g=>[g.id,g]));
    const sorted=[...w.groups].sort((a,b)=>a.id-b.id);
    for(const g of sorted){
      if(!g.people)continue;
      const e=g.econ,days=g.stock/g.people;
      const made=Math.floor((Math.max(0,g.adults-g.plan.workers-(g.plan.duty||0)-(g.civic?Gobierno.effects(g).busy:0)))/25);
      e.made+=made;e.goods+=made;
      if(w.era&&Historia.closed(g)){e.reason='Oficina cerrada por reconstrucción';continue}
      const routes=e.routes.filter(r=>byId.get(r.id).people>0);
      if(!routes.length){e.reason='Sin conexión terrestre con otro grupo activo';continue}
      const options=routes.filter(r=>!g.politics?.bans[r.id] || g.politics.bans[r.id]<=w.day);
      if(!options.length){e.reason='Rutas suspendidas por disputas';continue}
      const available=e.goods-e.held;
      const request=Math.min(available,Math.ceil((45*g.people-g.stock)/900));
      if(request<=0)e.reason=days>=45?'La reserva cubre 45 días':'Sin bienes libres para ofrecer';
      // Los informes salen con fecha y tardan en llegar. Nunca se lee el depósito ajeno.
      const score=r=>(e.news[r.id]?.days??35)-r.path.length+
        (g.politics?.pact===r.id?10:0)+random(w.seed+75,g.id+r.id,w.day);
      let best=options[0];
      for(const r of options)if(score(r)>score(best))best=r;
      const report={from:g.id,to:best.id,day:w.day,due:w.day+best.path.length,
        days:Math.floor(days),skill:g.society?.skills.at(-1)??null};
      const i=g.social?.idea;
      if(i)report.idea={origin:i.origin,opened:i.opened};
      if(w.era){
        report.heritage=Historia.sample(g);
        if(g.civic?.money?.last)report.quote=Plaza.quote(g);
      }
      w.trace?.send(g,report,report.heritage);
      m.reports.push(report);
      if(request<=0)continue;
      const capacity=best.capacity??Math.max(1,Math.floor(120/best.path.length));
      const held=Math.min(capacity,request);
      if(w.era?.protocol&&best.capacity===1&&request>held)best.capped=w.day;
      e.held+=held;e.reason='Pedido en viaje · '+held+' lotes';
      m.orders.push({id:g.id,seller:best.id,request,payment:held,capacity,
        path:best.path,day:w.day,due:w.day+(best.capacity?Math.max(7,best.path.length):7),coverage:days,goal:45,netDays:900/g.people});
    }
  }
  function ship(w,from,to,quantity,loss,price,duration,path) {
    const a=from.econ,b=to.econ;
    if(w.era&&(Historia.closed(from)||Historia.closed(to)))return false;
    if(!Number.isSafeInteger(quantity)||quantity<=0||loss<0||loss>=quantity||price<0||duration<1||
       from.stock<quantity||b.held<price||b.goods<price)return false;
    from.stock-=quantity;a.sold+=quantity;
    b.held-=price;b.goods-=price;b.paid+=price;
    a.goods+=price;a.earned+=price;
    w.market.exchanges++;
    w.market.cargo.push({from:from.id,to:to.id,quantity,loss,price,path,day:w.day,
      due:w.day+duration,authority:from.politics?.leader??null});
    record(w,from,'Trueque','Despachó '+quantity+' raciones a '+to.name+' por '+price+' bienes.',to.id);
    return true;
  }
  function clear(w,orders,byId,random){
    const grouped=new Map();
    for(const o of orders){
      if(!grouped.has(o.seller))grouped.set(o.seller,[]);
      grouped.get(o.seller).push(o);
    }
    for(const [id,list] of grouped){
      const g=byId.get(id),p=g.politics;
      const protectedDays=p?.reserve??55;
      const lots=Math.max(0,Math.floor((g.stock-g.people*protectedDays)/1000));
      for(const o of list){
        o.pact=p?.pact===o.id || byId.get(o.id).society.union===g.society.union;
        if(w.era){
          const buyer=byId.get(o.id);
          o.capacity=Math.min(o.capacity,buyer.econ.routes.find(r=>r.id===g.id)?.capacity??o.capacity);
          if(Historia.closed(g)||Historia.closed(buyer))o.capacity=0;
        }
        if(p?.bans[o.id]>w.day)o.capacity=0;
      }
      const allocations=allocate(lots,list,i=>random(w.seed+81,id,w.day*257+i));
      for(const o of allocations){
        const buyer=byId.get(o.id),b=buyer.econ;
        const sold=o.lots;
        Sociedades.exchange(w,g,buyer,sold);
        if(sold && !ship(w,g,buyer,sold*1000,sold*100,sold,2*o.path.length,o.path.slice().reverse()))
          throw Error('Despacho sin respaldo');
        b.held-=o.payment-sold;
        b.reason=sold?'Envío confirmado · '+sold*900+' raciones netas':
          !o.capacity?'Ruta bloqueada':!lots?'Proveedor sin excedente libre':'Otros pedidos tuvieron prioridad';
        if(sold)g.econ.reason='Reservó '+protectedDays+' días antes de vender';
        record(w,buyer,'Pedido',b.reason+' · '+g.name,g.id);
      }
    }
  }
  function due(w,random) {
    const m=w.market;
    if(!m.reports.length&&!m.orders.length&&!m.cargo.length)return;
    const byId=new Map(w.groups.map(g=>[g.id,g]));
    for(const r of m.reports)if(r.due===w.day){
      const receiver=byId.get(r.to);
      receiver.econ.news[r.from]=r;
      w.trace?.receive(w,receiver,r,r.heritage);
      if(r.idea)Actores.receive(w,receiver,r);
      if(w.era)Historia.receive(w,receiver,r);
    }
    m.reports=m.reports.filter(r=>r.due>w.day);
    for(const c of m.cargo)if(c.due===w.day){
      const g=byId.get(c.to),net=c.quantity-c.loss;
      g.stock+=net;g.econ.bought+=net;m.lost+=c.loss;m.delivered+=net;
      const text='Recibió '+net+' raciones de '+byId.get(c.from).name+'. Merma de '+c.loss+'.';
      record(w,g,'Entrega',text,c.from);
      if(c.paidIn&&g.region?.fx){
        const log=g.region.fx.history;
        log.unshift({day:w.day,peer:c.from,author:c.orderedBy??'Gremio',text});
        log.length=Math.min(log.length,8);
        if(g.civic)g.civic.last=text;
      }
    }
    m.cargo=m.cargo.filter(c=>c.due>w.day);
    const orders=m.orders.filter(o=>o.due===w.day);
    if(orders.length)clear(w,orders,byId,random);
    m.orders=m.orders.filter(o=>o.due>w.day);
  }
  function boundary(w,end){
    for(const list of [w.market.reports,w.market.orders,w.market.cargo])
      for(const event of list)end=Math.min(end,event.due);
    return end;
  }
  return {init,join,open,allocate,ship,due,boundary,record};
})();
