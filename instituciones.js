'use strict';
// Competencia sobre la reserva, separada del régimen general y del saldo físico.
globalThis.Instituciones=(()=>{
  const royal=g=>g.politics.regime==='Jefatura hereditaria';
  const days=g=>Math.floor(g.stock/Math.max(1,g.people));
  const free=g=>g.econ.goods-g.econ.held;
  const need=(ok,text)=>{if(!ok)throw Error(text)};
  const council=g=>g.region.council;
  function init(g){
    const p=g.politics;
    g.region.council={law:p.reserve,technical:false,grant:null,dispute:null,proposal:null,
      scarcity:0,surplus:0,log:[],spent:0};
    if(g.civic){g.civic.delegate=false;g.civic.law=p.reserve}
  }
  function enable(w){
    need(!w.era.institutions,'El procedimiento ya está vigente.');
    w.era.institutions=true;
    for(const g of w.groups)init(g);
    return 'Cada sociedad conserva su reserva actual. Terminaron las delegaciones de gabinete.';
  }
  function spend(g){
    need(free(g)>=1,'Falta un bien libre para registrar el trámite.');
    g.econ.goods--;g.econ.used++;council(g).spent++;
  }
  function record(w,g,text,author=g.politics.leader){
    const a=council(g);
    a.log.unshift({day:w.day,author,text,law:a.law,effective:g.politics.reserve});
    if(a.log.length>12)a.log.pop();
    Intercambio.record(w,g,'Reservas',author+' · '+text);
    if(g.civic)g.civic.last=text;
    return text;
  }
  function authority(g){
    const a=council(g);
    return royal(g)?'Jefatura':a.grant?'Presidencia temporal':a.technical?'Equipo técnico':g.politics.regime;
  }
  function effective(g){
    return council(g).dispute?'Presidencia de hecho':authority(g);
  }
  function sync(g){
    const a=council(g);
    if(g.civic)g.civic.law=a.law;
    g.politics.reserve=a.dispute?.value??a.grant?.value??a.law;
  }
  function votes(g,kind){
    const [families,trade,stores]=g.politics.seats,d=days(g);
    if(kind==='emergency')return d<35?families+stores:0;
    if(kind==='technical')return g.society.skills.length>=2?families+stores+(d>=60?trade:0):0;
    if(kind==='return')return families+trade+(d<35?stores:0);
    return kind===35?trade+(d>45?families:0)+(g.civic?.cabinet===1&&d<=45&&families?1:0):
      families+stores+(g.civic?.cabinet===0&&trade?1:0);
  }
  function adjust(g,delta){
    if(g.civic)g.civic.support=Math.max(0,Math.min(100,g.civic.support+delta));
  }
  function ordinary(w,g,value){
    const a=council(g);
    need([35,55,75].includes(value)&&!a.technical,'La reserva está sujeta al cálculo técnico.');
    if(a.grant){
      need(a.grant.author===g.politics.leader,'El mandato cambió.');
      a.grant.value=value;sync(g);
      return record(w,g,'Orden temporal de '+value+' días. La norma de fondo sigue en '+a.law+'.');
    }
    const n=royal(g)?null:votes(g,value);
    if(n!==null&&n<3){adjust(g,-2);return record(w,g,'Moción rechazada · '+n+'/5.')}
    const changed=value!==a.law;
    a.law=value;
    if(a.dispute?.recognized)a.dispute=null;
    sync(g);
    if(changed&&royal(g))adjust(g,-1);
    return record(w,g,(n===null?'Orden de la jefatura':'Norma aprobada · '+n+'/5')+' · '+value+' días. '+
      (a.dispute?'El custodio sigue desobedeciendo.':'El custodio acató.'));
  }
  function calculate(w,g,force=false){
    const a=council(g),old=a.law;
    a.law=days(g)<35||g.lastMonth?.gap?75:days(g)>=80?35:55;sync(g);
    if(force||old!==a.law)record(w,g,'Auditoría · '+days(g)+' días disponibles. Protección de '+a.law+' días.','Equipo técnico');
  }
  function order(w,g,type,value){
    if(type==='institutions')return enable(w);
    const a=council(g);
    need(a&&!royal(g),'Hace falta una autoridad colegiada.');
    const idle=!a.grant&&!a.dispute;
    if(type==='emergency'){
      need(idle&&!a.technical&&!a.proposal&&votes(g,type)>=3,'Se necesitan menos de 35 días de alimento y tres votos.');
      spend(g);
      a.grant={until:w.day+10,author:g.politics.leader,value:75,insist:false};sync(g);
      return record(w,g,'Delegación por diez días · '+votes(g,type)+'/5. Protección inicial de 75 días.');
    }
    if(type==='insistReserve'){
      need(a.grant&&!a.grant.insist&&a.grant.author===g.politics.leader,'No hay delegación para prolongar.');
      a.grant.insist=true;adjust(g,-5);
      return record(w,g,'La presidencia pidió continuar sin autorización. Perdió cinco puntos de apoyo.');
    }
    if(type==='reviewReserve'){
      const d=a.dispute;
      need(d&&!d.review&&!d.recognized,'No hay impugnación pendiente de revisión.');
      spend(g);d.review=w.day+7;
      return record(w,g,'El consejo impugnó la orden. Dictamen en siete días.');
    }
    need(type==='reformReserve'&&idle,'Hay que resolver primero la excepción.');
    const kind=a.technical?'return':'technical',n=votes(g,kind);
    need(!a.proposal||a.proposal.ready<=w.day,'La segunda sesión requiere siete días de deliberación.');
    spend(g);
    if(n<4){
      a.proposal=null;
      return record(w,g,'La reforma obtuvo '+n+'/5. Se archivó el expediente.');
    }
    if(!a.proposal){
      a.proposal={author:g.politics.leader,ready:w.day+7,expires:w.day+61};
      return record(w,g,'Primera sesión · '+n+'/5. Hace falta ratificar con cuatro votos.');
    }
    a.proposal=null;a.technical=!a.technical;
    if(a.technical)calculate(w,g,true);
    return record(w,g,'Segunda sesión · '+n+'/5. La competencia pasó a '+authority(g)+'.');
  }
  function boundary(g,end,day){
    const a=council(g);
    for(const d of [a.grant?.until,a.dispute?.review,a.proposal?.expires])if(d>day)end=Math.min(end,d);
    return end;
  }
  // Resolver el vencimiento antes de usar la reserva en el despacho de ese día.
  function open(w,g){
    const a=council(g),t=a.grant,d=a.dispute;
    if(t?.until===w.day){
      a.grant=null;
      const defies=g.people&&t.insist&&days(g)<35&&t.value>=a.law&&t.author===g.politics.leader&&!g.civic?.caretaker;
      if(defies)a.dispute={author:t.author,value:t.value,since:w.day,review:null,recognized:null};
      sync(g);
      record(w,g,'Rendición · venció la delegación. '+(defies?'El custodio mantuvo la orden ante la escasez. El consejo objetó.':'Volvió a regir la reserva anterior.'),t.author);
    }
    if(d?.review===w.day){
      d.review=null;d.recognized=w.day;
      record(w,g,'Competencia reconocida. Falta que el custodio acate una orden válida.','Revisión');
    }
    if(a.proposal?.expires===w.day){
      a.proposal=null;record(w,g,'Caducó la primera votación sin ratificación.');
    }
  }
  function succession(w,g){
    const a=council(g);
    if(a.proposal||a.grant){
      a.proposal=null;a.grant=null;record(w,g,'El relevo extinguió el trámite personal.');
    }
    sync(g);
  }
  function monthly(w,g){
    const a=council(g),d=days(g);
    a.scarcity=d<35?a.scarcity+1:0;
    a.surplus=d>=80?a.surplus+1:0;
    if(a.technical)calculate(w,g);
    if((g.id===w.game?.active&&!w.game.ended)||!g.people)return;
    if(royal(g)){
      const target=a.scarcity>=2?75:a.surplus>=3?35:55;
      if(target!==a.law)ordinary(w,g,target);
      return;
    }
    if(a.dispute){
      if(a.dispute.recognized)ordinary(w,g,55);
      else if(!a.dispute.review&&free(g))order(w,g,'reviewReserve');
      return;
    }
    if(a.grant||free(g)<1)return;
    if(a.proposal){
      if(w.day>=a.proposal.ready)order(w,g,'reformReserve');
    }else if((a.technical?a.surplus>=3:a.scarcity>=2)&&votes(g,a.technical?'return':'technical')>=4)
      order(w,g,'reformReserve');
    else if(a.scarcity===1&&!a.technical&&votes(g,'emergency')>=3){
      order(w,g,'emergency');
      if(g.lastMonth?.gap&&g.politics.stress>=2)order(w,g,'insistReserve');
    }
  }
  function audit(w,g){
    const a=g.region?.council;
    return !!a&&Number.isSafeInteger(a.law)&&a.law>0&&a.spent<=g.econ.used&&
      g.politics.reserve===(a.dispute?.value??a.grant?.value??a.law)&&
      (!g.civic||(!g.civic.delegate&&(g.civic.law===a.law||g.civic.law===null)))&&
      [a.grant,a.dispute,a.proposal].filter(Boolean).length<=1&&
      !(a.technical&&(a.grant||a.dispute))&&
      ![a.grant?.until,a.dispute?.review,a.proposal?.expires].some(d=>d!=null&&d<=w.day);
  }
  return {init,royal,authority,effective,votes,ordinary,order,boundary,open,succession,monthly,audit};
})();
