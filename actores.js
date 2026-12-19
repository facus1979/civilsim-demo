'use strict';
globalThis.Actores=(()=>{
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  const clamp=x=>Math.min(100,Math.max(0,x));
  const gov=()=>Gobierno;
  const traits=['prudente','negociador','solidario'];
  const active=w=>w.game?.modern||w.game?.activated;
  function leader(w,g){
    const p=g.politics,s=g.social,old=s.person;
    const n=p.terms,heritage=old&&p.regime==='Jefatura hereditaria';
    if(old){s.archive.unshift({...old,end:w.day});s.archive.length=Math.min(12,s.archive.length)}
    const id=g.id+'-'+n,house=heritage?old.house:g.society.origin+' · '+p.block;
    s.person={id,name:p.leader,house,parent:heritage?old.id:null,from:p.since,
      trait:traits[Math.floor(CivilSim.random(w.seed+287,g.id,n)*3)],
      conviction:Math.round(CivilSim.random(w.seed+288,g.id,n)*60)+20,memory:[],trust:{}};
  }
  function setup(w,g){
    if(g.social)return;
    g.social={archive:[],office:[],person:null,idea:null,contacts:{}};
    leader(w,g);
  }
  function activate(w){
    for(const g of w.groups)setup(w,g);
  }
  function remember(w,g,event,to,change=0){
    const s=g.social,a=s.person;
    const entry={day:w.day,event,to,author:a.name};
    a.memory.unshift(entry);a.memory.length=Math.min(8,a.memory.length);
    s.office.unshift(entry);s.office.length=Math.min(12,s.office.length);
    if(to!=null){
      a.trust[to]=clamp((a.trust[to]??50)+change);
      s.contacts[to]=clamp((s.contacts[to]??50)+change);
    }
    Intercambio.record(w,g,'Memoria',event,to);
  }
  function stance(person,day,window=30){
    const recent=person.memory.find(x=>x.shock&&day>=x.day&&day-x.day<window);
    return recent?.shock?'en alerta':person.trait;
  }
  function petition(idea){return idea.organized&&idea.convinced>=50&&idea.reach>=idea.convinced}
  function idea(w,g,via=null){
    const s=g.social;
    if(s.idea)return;
    s.idea={origin:via?.origin??g.id,via:via?.from??null,day:w.day,reach:via?40:100,attendance:via?0:80,
      convinced:via?15:20,organized:false,opened:false,request:false,reading:'Revisar a los administradores'};
    w.trace?.idea(w,g,via);
    remember(w,g,via?'Llegó el juramento por una ruta comercial.':'Se proclamó el juramento del granero.',via?.from??null);
  }
  function experience(w,g,fact){
    const s=g.social,i=s.idea,a=s.person;
    if(fact==='gap'){
      remember(w,g,'Escasez registrada durante el mandato.',null);
      a.memory[0].shock=true;a.conviction=clamp(a.conviction+5);
    }
    if(!i)return;
    i.reach=clamp(i.reach+20);i.convinced=Math.min(i.reach,i.convinced+20);
    if(i.convinced>=50)i.reading='Revisar también a la autoridad';
    if(i.convinced>=50&&g.politics.seats[0]>=2)i.organized=true;
    if(petition(i)&&!i.opened&&!i.request){
      i.request=true;remember(w,g,'Las familias piden revisar las cuentas de la autoridad.',null);
    }
  }
  function monthly(w,g){
    if(!active(w))return;
    setup(w,g);
    if(g.social.person.name!==g.politics.leader)leader(w,g);
    if(g.lastMonth?.gap){
      if(!g.social.idea&&g.politics.stress>=2)idea(w,g);
      experience(w,g,'gap');
    }
    const i=g.social.idea;
    if(i?.request&&g.id!==w.game.active&&g.social.person.conviction>=50){
      i.opened=true;i.request=false;remember(w,g,'Se abrieron las cuentas por decisión local.',null);
    }
  }
  function receive(w,g,r){
    if(!r.idea||!active(w))return;
    if(!g.social.idea)idea(w,g,{origin:r.idea.origin,from:r.from,report:r});
    else if(g.social.idea.origin===r.idea.origin&&r.idea.opened&&!g.social.idea.learned){
      g.social.idea.learned=true;experience(w,g,'news');
    }
  }
  // La autoridad conserva el texto y la garantía. El vendedor decide sobre sus existencias al recibirlo.
  function draft(g,to,price){
    check(g.econ.routes.some(r=>r.id===to)&&[1,2].includes(price),'Elegí un contacto y un pago de uno o dos bienes.');
    return to*10+price;
  }
  function propose(w,g,value){
    const to=Math.floor(value/10),price=value%10,c=g.civic;
    check(Number.isSafeInteger(value)&&draft(g,to,price)===value,'Borrador inválido.');
    check(!c.envoy&&!c.treaty&&!(g.politics.bans[to]>w.day),'Hay otro encargo o la ruta está cerrada.');
    check(gov().available(g)>=price,'Faltan bienes libres para la garantía.');
    const delay=g.econ.routes.find(r=>r.id===to).path.length;
    g.econ.held+=price;
    c.treaty={to,author:g.politics.leader,delay,held:price,stage:'ida',due:w.day+delay,
      versions:[{day:w.day,price,author:g.politics.leader}],limit:price,opened:w.day};
    return 'Viajó la versión 1. Garantía de '+price+' sobre un lote de mil raciones.';
  }
  function close(w,g,result,paid=false){
    const c=g.civic,t=c.treaty;
    if(!paid)g.econ.held-=t.held;
    t.held=0;t.end=w.day;t.result=result;t.stage='cerrado';t.due=null;
    (c.treaties??=[]).unshift(t);c.treaty=null;
    c.last=gov().find(w,t.to).name+' · '+result;
    remember(w,g,c.last,t.to,paid?10:-5);
  }
  function ratify(w,g,t){
    const [family,trade,reserve]=g.politics.seats,price=t.versions.at(-1).price;
    const yes=trade+(price===1||gov().days(g)<25||g.civic.cabinet===1?family:0)+
      (gov().days(g)<15?reserve:0);
    t.vote={day:w.day,leader:g.politics.leader,yes,version:t.versions.length};
    if(yes<3||g.civic.caretaker)return close(w,g,'Sin ratificación · '+yes+'/5 votos. Se liberó la garantía.');
    t.stage='ratificado';t.due=w.day+t.delay;
    g.civic.last='Versión '+t.vote.version+' ratificada por '+yes+'/5. Se comprobará la entrega en origen.';
    remember(w,g,g.civic.last,t.to);
  }
  function reply(w,g,accept){
    const t=g.civic.treaty;
    check(t?.stage==='consulta'&&[0,1].includes(accept),'No hay una contrapropuesta abierta.');
    if(!accept)return close(w,g,'La autoridad retiró el mandato.');
    check(gov().available(g)>=1,'Falta un bien adicional.');
    g.econ.held++;t.held++;t.limit=2;t.acceptedBy=g.politics.leader;
    ratify(w,g,t);
  }
  function transit(w,g){
    const c=g.civic,t=c.treaty;if(!t||t.due!==w.day)return;
    const seller=gov().find(w,t.to),r=g.econ.routes.find(r=>r.id===t.to);
    const valid=r&&seller?.people&&g.people&&!(seller.politics.bans[g.id]>w.day)&&!(g.politics.bans[t.to]>w.day);
    const free=seller.stock-seller.people*seller.politics.reserve;
    if(t.stage==='ida'){
      const a=seller.social.person,trust=a.trust[g.id]??seller.social.contacts[g.id]??50;
      const margin=stance(a,w.day)==='en alerta'?25:a.trait==='solidario'?12:a.trait==='prudente'?20:15;
      const min=free<margin*seller.people||trust<45?2:1;
      t.response=!valid||free<1000?0:Math.max(min,t.limit);
      t.representative=a.name;t.sent=w.day;t.stage='vuelta';t.due=w.day+t.delay;
      return;
    }
    if(t.stage==='vuelta'){
      if(!t.response||!g.people)return close(w,g,'La contraparte rechazó el pedido.');
      if(t.response>t.limit){
        t.versions.push({day:t.sent,price:t.response,author:t.representative});t.due=null;t.stage='consulta';
        if(w.game.active!==g.id||c.delegate||w.game.ended||c.caretaker||w.game.pending)
          return close(w,g,'La contrapropuesta excedía el mandato delegado.');
        w.game.pending={kind:'treaty',choices:[],day:w.day};delete w.anchor;
        c.last=seller.name+' propone dos bienes. Hace falta una nueva autorización.';return;
      }
      return ratify(w,g,t);
    }
    if(t.stage==='ratificado'){
      const price=t.versions[t.vote.version-1].price;
      if(!valid||free<1000||!Intercambio.ship(w,seller,g,1000,100,price,2*t.delay,r.path.slice().reverse()))
        return close(w,g,'El custodio impidió el despacho. Se restituyó la garantía.');
      Sociedades.exchange(w,seller,g,1);
      remember(w,seller,'Despacho ratificado a '+g.name+'.',g.id,10);
      close(w,g,'Despacho confirmado · 900 raciones netas en camino.',true);
    }
  }
  // Una investigación sobre un socio requiere dos viajes. El dato es una foto fechada.
  function inspect(w,g){
    const c=g.civic,r=c.inquiry;
    if(!r||r.due!==w.day)return;
    if(!r.sent){
      const x=gov().find(w,r.id);
      r.value=x.people&&!(x.politics.bans[g.id]>w.day)?Math.max(0,x.stock-x.people*x.politics.reserve):null;
      r.sent=w.day;r.due=w.day+r.delay;return;
    }
    const result=r.value===null?'Sin respuesta':r.value+' raciones exportables';
    (c.reports??=[]).unshift({...r,received:w.day});c.inquiry=null;
    c.last=gov().find(w,r.id).name+' · '+result+' al '+CivilSim.label(r.sent);
    remember(w,g,c.last,r.id);
  }
  function order(w,g,type,value){
    const c=g.civic,s=g.social;
    if(type==='treaty')return propose(w,g,value);
    if(type==='inquire'){
      const route=g.econ.routes.find(r=>r.id===value);
      check(!c.audit&&!c.inquiry&&route&&c.treasury&&g.adults,'Hace falta un contacto, un bien y el escribiente libre.');
      c.treasury--;c.spent++;c.inquiry={id:value,delay:route.path.length,due:w.day+route.path.length,day:w.day};
      return 'Se pidió un certificado al custodio de '+gov().find(w,value).name+'.';
    }
    if(type==='oath'){
      check(!s.idea&&c.treasury,'Hace falta un bien y no debe haber un juramento vigente.');
      c.treasury--;c.spent++;idea(w,g);return 'Los administradores deben mostrar sus cuentas.';
    }
    if(type==='publish'){
      check(s.idea&&!s.idea.opened&&c.treasury,'Hace falta un bien y cuentas por abrir.');
      c.treasury--;c.spent++;s.idea.opened=true;s.idea.request=false;
      c.support=clamp(c.support+3);s.person.conviction=clamp(s.person.conviction+10);
      experience(w,g,'audit');return 'Se publicaron las cuentas del gobierno. El apoyo subió tres puntos.';
    }
    if(type==='exempt'){
      check(s.idea?.request,'No hay petición.');
      s.idea.request=false;c.support=clamp(c.support-8);s.person.conviction=clamp(s.person.conviction-10);
      remember(w,g,'La autoridad se eximió del juramento.',null);return 'La exención costó ocho puntos de apoyo.';
    }
    return Credito.order(w,g,type,value);
  }
  return {active,setup,activate,monthly,receive,petition,experience,remember,stance,draft,reply,transit,inspect,order};
})();
