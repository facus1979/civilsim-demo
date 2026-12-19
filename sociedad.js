'use strict';
globalThis.Sociedades=(()=>{
  const tell=Intercambio.record;
  const branches=['Riego','Cultivo','Conservación','Alfarería','Tejido','Carpintería','Cestería','Cantería','Transporte','Contabilidad'];
  const practices=['Preparación','Herramientas','Mantenimiento','Especialización','Enseñanza',
    'Medición','Organización','Normalización','Coordinación','Transmisión escrita'];
  const skill=id=>branches[id%10]+' · '+practices[Math.floor(id/10)];
  const blocks=['Familias','Intercambio','Reserva'];
  function seats(votes,draw) {
    const total=votes.reduce((s,x)=>s+x,0);
    const rows=votes.map((n,id)=>({id,n:Math.floor(5*n/total),rest:(5*n)%total,key:draw(id)}));
    const left=5-rows.reduce((s,x)=>s+x.n,0);
    rows.sort((a,b)=>b.rest-a.rest||a.key-b.key||a.id-b.id);
    for(let i=0;i<left;i++)rows[i].n++;
    return rows.sort((a,b)=>a.id-b.id).map(x=>x.n);
  }
  function vote(counts,surplus,protectedStock,need,payment,unit=6){
    const max=Math.min(need,Math.max(0,surplus-protectedStock));
    const gift=counts[0]>=3;
    const sale=counts[0]+counts[1]>=3;
    const lots=Math.min(Math.floor(max/unit),gift?Infinity:sale?payment:0);
    return {quantity:lots*unit,price:gift?0:lots};
  }
  function learn(project,tutor,equipment,passed=true) {
    if(!equipment||!passed)return false;
    if(project.cycles>=2)return true;
    if(tutor)project.cycles++;
    return false;
  }
  function start(w,g,parent) {
    const rng=CivilSim.random;
    g.society={origin:parent?.society.origin??g.id,union:parent?.society.union??g.id,
      parent:parent?.id??null,split:null,skills:parent?parent.society.skills.slice(0,2):
      [g.id%10,(g.id+3)%10],project:null,attempts:0,uptake:0};
    const royal=rng(w.seed+130,g.id,0)<.2 && g.people>=2000;
    g.politics={regime:royal?'Jefatura hereditaria':g.people>999?'Consejo':'Asamblea',
      terms:0,closedDays:0,leaders:[],bans:{},pact:null,failed:{},pacts:0,conflicts:0,
      stress:0,since:w.day,lastTrade:0};
    succession(w,g);
    w.trace?.foundation(w,g,parent);
  }
  function succession(w,g) {
    const p=g.politics,rand=i=>CivilSim.random(w.seed+140+i,g.id,p.terms);
    if(p.terms) {
      p.closedDays+=w.day-p.since;
      p.leaders.unshift({leader:p.leader,from:p.since,to:w.day,regime:p.regime,reserve:p.reserve});
      if(p.leaders.length>8)p.leaders.pop();
      if(p.stress>=9)p.regime='Consejo';
      else if(g.people<500)p.regime='Asamblea';
      else if(p.regime==='Asamblea'&&g.people>=1200)p.regime='Consejo';
    }
    const trade=g.econ.bought+g.econ.sold;
    const royal=p.regime==='Jefatura hereditaria';
    const votes=[350+Math.round(rand(1)*220),150+(trade>p.lastTrade?220:0)+Math.round(rand(2)*140),
      120+Math.min(500,p.stress*24)+Math.round(rand(3)*180)];
    p.seats=seats(votes,i=>rand(5+i));
    const lead=royal?Math.floor(rand(9)*3):votes.indexOf(Math.max(...votes));
    const years=royal?12+Math.floor(rand(10)*45):p.regime==='Asamblea'?3:5;
    p.leader=['Ala','Uru','Mar','Ina','Tal','En','Aru','Nara'][Math.floor(rand(11)*8)]+' '+(p.terms+1);
    p.block=blocks[lead];p.terms++;p.since=w.day;p.lastTrade=trade;
    if(g.region?.council)Instituciones.succession(w,g);
    else p.reserve=[50,45,70][lead]+(p.seats[2]>=2?5:0);
    p.until=w.day-CivilSim.dateAt(w.day).getUTCDate()+1;
    for(let i=0;i<years;i++)p.until=CivilSim.next(p.until,'year');
    p.stress=0;
    w.trace?.leader(w,g);
    tell(w,g,'Gobierno',p.leader+' · '+p.regime+' · '+p.block+'. Protege '+p.reserve+' días de reserva.');
  }
  function split(w,g,reason) {
    const s=g.society;
    if(s.union===g.id)return;
    const old=s.union;
    s.union=g.id;s.split=w.day;
    tell(w,g,'Separación',reason+' Conserva su depósito, sus deudas y los envíos en camino.',old);
  }
  function monthly(w,g) {
    if(!g.people){
      if(g.abandoned===w.day)tell(w,g,'Abandono','El asentamiento quedó sin población.');
      return;
    }
    const p=g.politics;
    if(g.lastMonth?.gap)p.stress++;
    if(p.until<=w.day)succession(w,g);
    if(p.pact!==null&&w.day>=p.expiry){
      tell(w,g,'Acuerdo','Venció la prioridad de intercambio.',p.pact);p.pact=null;
    }
  }
  // Los contactos traen indicios, nunca competencia instantánea.
  function annual(w,g,sites) {
    if(!g.people)return;
    const s=g.society,p=g.politics;
    if(s.union!==g.id){
      const head=sites.get(s.union);
      if(!head?.people)split(w,g,'Se perdió la sede común.');
      else if(w.day-g.founded>3*365 && (p.stress>=3 || p.bans[s.union]>w.day))
        split(w,g,'La escasez o la disputa rompió la unión.');
    }
    const limit=w.large?100:50;
    if(!s.project && s.skills.length<limit){
      const news=Object.values(g.econ.news).filter(r=>w.day-r.due<=365 && r.skill!==null &&
        !s.skills.includes(r.skill) && (r.skill<10||s.skills.includes(r.skill-10)));
      const id=news[0]?.skill??Array.from({length:10},(_,i)=>(g.id+i+s.attempts)%10)
        .map(b=>b+10*s.skills.filter(k=>k%10===b).length).find(k=>k<limit);
      s.project={id,cycles:0,from:news[0]?.from??null,started:w.day};
      w.trace?.project(s.project,news[0]);
    }
    const project=s.project;
    if(!project || g.adults-g.plan.workers-(g.plan.duty||0)-(g.civic?Gobierno.effects(g).busy:0)<2 || g.econ.goods-g.econ.held<1)return;
    // Un bien de práctica y dos jornadas de trabajo por ciclo.
    g.econ.goods--;g.econ.used++;s.attempts++;
    const success=CivilSim.random(w.seed+180,g.id,w.day)<(project.from===null?.58:.85);
    if(learn(project,true,true,success)){
      s.skills.push(project.id);
      w.trace?.learn(w,g,project);
      if(project.from!==null)s.uptake++;
      tell(w,g,'Aprendizaje',skill(project.id)+' · prueba local aprobada.',project.from);
      s.project=null;
    }
  }
  function exchange(w,g,buyer,lots) {
    const p=buyer.politics;
    if(!p)return;
    if(lots){
      p.failed[g.id]=0;
      if(g.politics.pact===null && p.pact===null && g.politics.seats[2]<3 && p.seats[2]<3){
        for(const [a,b] of [[g,buyer],[buyer,g]]){
          a.politics.pact=b.id;a.politics.expiry=w.day+730;a.politics.pacts++;
          tell(w,a,'Pacto','Prioridad recíproca con '+b.name+' por dos años.',b.id);
        }
      }
    }else if(!(p.bans[g.id]>w.day)){
      p.failed[g.id]=(p.failed[g.id]??0)+1;
      if(p.failed[g.id]>=3 && p.stress>0){
        p.bans[g.id]=w.day+365;p.failed[g.id]=0;p.conflicts++;
        tell(w,buyer,'Disputa','Tras tres rechazos con escasez suspende pedidos a '+g.name+' por un año.',g.id);
      }
    }
  }
  return {start,monthly,annual,exchange,split,skill,learn,seats,vote,succession};
})();
