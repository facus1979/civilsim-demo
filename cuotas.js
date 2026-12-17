'use strict';
// Un expediente por sentido. La parte emisora conserva solo su copia hasta la vuelta.
globalThis.Cuotas=(()=>{
  const link=(g,id)=>g.econ.routes.find(a=>a.id===id&&a.capacity);
  const active=(w,g)=>w.game?.active===g.id&&!w.game.ended;
  const open=(w,g,id)=>g.people>0&&!Historia.closed(g)&&!(g.politics.bans[id]>w.day);
  const need=(ok,msg)=>{if(!ok)throw Error(msg)};
  const notice=(w,g,a,text)=>{
    Intercambio.record(w,g,'Cupos',text,a.id);
    if(g.civic)g.civic.last=text;
    return text;
  };
  function send(w,g,a,reason){
    need(a&&a.capacity!==2&&!a.outbox&&!a.inbox&&g.region.talk?.to!==a.id,'La ruta ya tiene un acuerdo o una gestión en curso.');
    need(open(w,g,a.id)&&Gobierno.available(g)>=1,'Necesitás un bien libre y una ruta habilitada.');
    const peer=Gobierno.find(w,a.id);
    g.econ.goods--;g.econ.used++;
    a.outbox={day:w.day,arrival:w.day+a.path.length,author:g.politics.leader,reason};
    return notice(w,g,a,'Salió una propuesta de dos plazas por parte hacia '+peer.name+'. El correo de ida y vuelta costó un bien.');
  }
  function reply(w,g,a,answer){
    const m=a?.inbox;
    need(m&&!m.due&&(answer==='timeout'?w.day===m.limit:w.day<m.limit),'El pedido ya venció o fue respondido.');
    if(answer==='yes')need(open(w,g,a.id),'La oficina está cerrada o hay un veto.');
    m.answer=answer;m.signed=w.day;m.signedBy=g.politics.leader;m.due=w.day+a.path.length;
    return notice(w,g,a,(answer==='yes'?'Aceptación':answer==='no'?'Rechazo':'Vencimiento')+
      ' en viaje hacia '+Gobierno.find(w,a.id).name+'. El reparto sigue vigente hasta el regreso.');
  }
  function order(w,g,type,id){
    if(type==='protocol'){
      need(!w.era.protocol&&!w.groups.some(x=>x.region.talk),'El procedimiento ya está activo o queda una negociación anterior en curso.');
      w.era.protocol=true;
      return 'Cada parte puede proponer dos plazas por sociedad. Revisá las respuestas en Explorar.';
    }
    need(w.era.protocol,'Activá la negociación bilateral.');
    const a=link(g,id);
    if(type==='reciprocity')return send(w,g,a,'Solicitud del gobierno.');
    need(type==='acceptQuota'||type==='rejectQuota','Respuesta desconocida.');
    return reply(w,g,a,type==='acceptQuota'?'yes':'no');
  }
  function monthly(w,g){
    if(active(w,g)||g.civic?.caretaker||Gobierno.available(g)<2)return;
    // Solo se conocen los propios pedidos y los informes efectivamente recibidos.
    for(const a of g.econ.routes){
      if(a.capacity!==1||a.inbox||a.outbox||!open(w,g,a.id))continue;
      const n=g.econ.news[a.id];
      if(!n||n.due>w.day||n.day<a.discovered||w.day-n.day>100||n.days<=45)continue;
      if(a.last&&(w.day-a.last.day<180||n.day<=a.last.day))continue;
      const constrained=a.capped>=n.day-90&&a.capped>w.day-100;
      if(!constrained&&45*g.people-g.stock<=900)continue;
      send(w,g,a,constrained?'Un pedido superó el cupo local.':'Un lote no cubre nuestra necesidad de abastecimiento.');
      break;
    }
  }
  function boundary(g,end,day){
    for(const a of g.econ.routes){
      const d=a.outbox?.arrival,m=a.inbox;
      if(d>day)end=Math.min(end,d);
      if(m)end=Math.min(end,m.due??m.limit);
    }
    return end;
  }
  function settle(w,g,a,h,b,answer){
    // Convenio entre sociedades. El relevo personal conserva el mandato ratificado.
    const valid=open(w,g,a.id)&&open(w,h,b.id);
    const outcome=answer==='yes'&&!valid?'blocked':answer;
    if(outcome==='yes')a.capacity=b.capacity=2;
    const result={yes:'Dos plazas por parte desde ahora.',no:'Rechazo. Se conserva el reparto.',
      timeout:'Venció sin respuesta. Se conserva el reparto.',blocked:'Sin vigencia por interrupción del paso.'}[outcome];
    for(const [x,r,y] of [[g,a,h],[h,b,g]]){
      const from=r.outbox??r.inbox;
      r.last={day:w.day,outcome,result,proposed:from.day,proposer:from.author};
      delete r.outbox;delete r.inbox;
      notice(w,x,r,y.name+' · '+result);
    }
  }
  function tick(w,g){
    for(const a of g.econ.routes){
      if(a.outbox?.arrival===w.day){
        const h=Gobierno.find(w,a.id),b=link(h,g.id);
        if(b.outbox){
          // Dos textos idénticos en viaje. Esperar a que ambos consten recibidos.
          if(b.outbox.arrival<=w.day)settle(w,g,a,h,b,'yes');
          continue;
        }
        b.inbox={...a.outbox,limit:w.day+45};
        notice(w,h,b,g.name+' pide dos plazas por parte. Hay 45 días para contestar en Explorar.');
        if(!active(w,h)){
          const willing=b.capacity===1||h.politics.pact===g.id||
            (Gobierno.days(h)>=h.politics.reserve&&h.politics.seats[2]<3);
          reply(w,h,b,willing&&open(w,h,g.id)&&!h.civic?.caretaker?'yes':'no');
        }
      }
      const m=a.inbox;
      if(!m)continue;
      if(!m.due&&m.limit===w.day)reply(w,g,a,'timeout');
      if(m.due===w.day){
        const h=Gobierno.find(w,a.id);
        settle(w,g,a,h,link(h,g.id),m.answer);
      }
    }
  }
  function audit(w,a,b){
    const x=a.outbox,m=a.inbox;
    if(![1,2,3].includes(a.capacity)||!b||a.sponsor!==b.sponsor||
      (a.capacity!==2&&(a.capacity===1)!==(a.id===a.sponsor)))return false;
    if(!w.era.protocol)return !(x||m);
    if(a.capacity===2&&(x||m)||x&&m)return false;
    if(x&&(x.day>w.day||x.arrival!==x.day+a.path.length||
      (x.arrival<=w.day&&!b.inbox&&!(b.outbox?.arrival>w.day))))return false;
    if(m&&(!b.outbox||m.day!==b.outbox.day||m.arrival!==b.outbox.arrival||m.arrival>w.day||
      m.limit!==m.arrival+45||(m.due??m.limit)<=w.day||
      (m.due&&(m.due!==m.signed+a.path.length||!['yes','no','timeout'].includes(m.answer)))))return false;
    return true;
  }
  return {monthly,order,boundary,tick,audit};
})();
