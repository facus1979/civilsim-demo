'use strict';
globalThis.Laboratorio=(()=>{
  const version='CivilSim/0E.1',phase='apertura resuelta';
  const format=w=>w?.era?'CivilSim/3.0':w?.game?(globalThis.Actores?.active(w)?'CivilSim/2.0':'CivilSim/1.0'):version;
  function audit(w) {
    const errors=[];
    let food=0,people=0,goods=0,payments=0;
    const adjustments=new Map();
    for(const action of w.game?.actions??[]){
      if(action.type!=='lab.food')continue;
      const {id,amount}=action.value;
      adjustments.set(id,(adjustments.get(id)??0)+amount);
    }
    for(const g of w.groups){
      const e=g.econ,c=g.civic;
      if(w.era){
        const r=g.region,o=r?.office;
        if(!r||r.water<0||r.water>r.retention*2||r.erosion<0||r.erosion>8||
          (o&&(o.done!==o.used||o.labor!==o.done*2||o.done>5||o.materials<0))||
          (r.mission&&r.mission.due<=w.day))errors.push('Región · '+g.name);
        for(const a of e.routes)if(a.capacity){
          const b=w.groups.find(x=>x.id===a.id)?.econ.routes.find(t=>t.id===g.id);
          if((w.era.protocol&&!Cuotas.audit(w,a,b))||!b||b.capacity+a.capacity!==4||a.path[0]!==g.id||a.path.at(-1)!==a.id)errors.push('Ruta · '+g.name);
        }
        if(w.era.institutions&&!Instituciones.audit(w,g))errors.push('Competencia de reserva · '+g.name);
        if(r?.bridge||r?.fx){
          if(!Acuerdos.audit(g))errors.push('Fondo o cambio · '+g.name);
          const p=r.fx?.pending;
          if(p?.type==='export'&&(!p.sent||p.refusal))goods++;
          if(p?.shipped)food-=p.shipped;
          if(p?.due<=w.day||r.bridge?.review?.due<=w.day)errors.push('Trámite vencido · '+g.name);
        }
        if(c?.plaza&&!Plaza.audit(g))errors.push('Mercado · '+g.name);
      }
      if(c){
        payments-=(c.envoy?.limit??0)+(c.treaty?.held??0);
        if(c.finance&&!Credito.audit(c.finance,g,w.day))errors.push('Crédito · '+g.name);
        const sale=c.money?.last;
        if(c.collected!==c.spent+c.treasury||c.treasury<0||c.collected>e.used||
          (sale&&(sale.cash+sale.receipts+sale.treasury!==144+(sale.issued||0)||sale.left+sale.sold!==sale.stock)))
          errors.push('Tesorería · '+g.name);
      }
      if(g.people!==g.children+g.adults+g.elders ||
        g.people!==g.initialPeople+g.births-g.deaths+g.immigrants-g.emigrants ||
        g.stock+(c?.plaza?.store||0)!==g.initial+g.produced+g.received+e.bought-g.sent-e.sold-g.consumed+(adjustments.get(g.id)??0) ||
        g.demand!==g.consumed+g.missing || e.goods!==e.initial+e.made+e.earned-e.paid-e.used ||
        ![g.children,g.adults,g.elders,g.stock,g.crop,e.goods,e.held,e.goods-e.held]
          .every(n=>Number.isSafeInteger(n)&&n>=0))errors.push('Balance local · '+g.name);
      food+=g.sent-g.received+e.sold-e.bought;
      people+=g.emigrants-g.immigrants;
      goods+=e.earned-e.paid;payments+=e.held;
    }
    for(const t of w.trips){
      people-=t.people;food-=t.stock;
      if(t.arrival<=w.day||t.stock<0||t.people!==t.adults+t.elders+t.children)errors.push('Viaje inválido');
    }
    for(const c of w.market.cargo)food-=c.quantity;
    for(const o of w.market.orders)payments-=o.payment;
    if([w.market.orders,w.market.cargo,w.market.reports].some(list=>list.some(o=>o.due<=w.day)))
      errors.push('Evento vencido');
    if(food!==w.travelConsumed+w.market.lost)errors.push('Alimentos en viaje');
    if(people)errors.push('Población en viaje');
    if(goods||payments)errors.push('Bienes o pagos');
    return errors;
  }
  function metrics(w) {
    const active=w.groups.filter(g=>g.people);
    const sum=f=>w.groups.reduce((n,g)=>n+f(g),0);
    const terms=sum(g=>g.politics.terms-1);
    const unions=new Map();
    for(const g of active)unions.set(g.society.union,(unions.get(g.society.union)||0)+1);
    const assets=active.map(g=>g.econ.goods/g.people).sort((a,b)=>a-b);
    const total=assets.reduce((n,x)=>n+x,0);
    const gini=total?assets.reduce((n,x,i)=>n+(2*i+1-assets.length)*x,0)/(assets.length*total):null;
    return {contacts:w.era?.contacts,day:w.day,seed:w.seed,people:sum(g=>g.people)+w.trips.reduce((n,t)=>n+t.people,0),
      groups:active.length,created:w.groups.filter(g=>g.founded).length,empty:w.groups.length-active.length,
      polities:unions.size,largest:Math.max(0,...unions.values()),splits:sum(g=>Number(g.society.split!==null)),
      goods:sum(g=>g.econ.goods),gini,delivered:w.market.delivered,lost:w.market.lost,
      deals:w.market.exchanges,missing:sum(g=>g.missing),terms,termYears:terms?sum(g=>g.politics.closedDays)/365.2425/terms:null,
      skills:new Set(active.flatMap(g=>g.society.skills)).size,shared:sum(g=>g.society.uptake),
      pacts:sum(g=>g.politics.pacts)/2,disputes:sum(g=>g.politics.conflicts),errors:audit(w)};
  }
  function run({seed,large,stress,years,scenario},coasts) {
    const start=performance.now(),w=CivilSim.create(seed,coasts,large,stress),checks=[];
    if(scenario)Historia.begin(w,scenario);
    for(let year=1,day=0;year<=years;year++){
      day=CivilSim.next(day,'year');
      if(year%100===0||year===years){
        CivilSim.advance(w,day);
        const sample=metrics(w);
        checks.push({year,people:sample.people,errors:sample.errors});
      }
    }
    return {...metrics(w),checks,ms:Math.round(performance.now()-start)};
  }
  // La geometría es inmutable para esta versión. Se reconstruye con el perfil inicial.
  function state(w) {
    const {cells,anchor,...mutable}=w;
    if(anchor!==undefined)mutable.anchor=anchor;

    return mutable;
  }
  function checkpoint(w,selected) {
    const errors=audit(w);
    if(errors.length)throw Error(errors.join(' · '));
    return {version:format(w),phase:w.game?.pending?'consulta':phase,selected,world:state(w)};
  }
  async function checksum(body){
    const bytes=new TextEncoder().encode(body);
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  }
  async function pack(save){
    const body=JSON.stringify(save);
    return JSON.stringify({body,hash:await checksum(body)});
  }
  async function portable(w,selected){
    if(w.game?.actions.some(a=>Gobierno.intervention(a.type)))throw Error('Las intervenciones quedan en la rama local.');
    const point=checkpoint(w,selected);
    if(!w.game)return pack(point);
    const {seed,day,stress,large,anchor}=w;
    const {mode,origin,actions,modern}=w.game;
    // El intercambio de archivos lleva las órdenes, sin exponer depósitos ni informes ajenos.
    const fingerprint=await checksum(JSON.stringify(point.world));
    return pack({...point,world:{seed,day,stress,large,anchor,game:{mode,origin,actions,modern,...(w.game.strict?{strict:true}:{})}},fingerprint});
  }
  async function unpack(raw){
    const data=JSON.parse(raw);
    if(typeof data?.body!=='string'||await checksum(data.body)!==data.hash)throw Error('Archivo incompleto o alterado');
    const point=JSON.parse(data.body);
    if(point.fingerprint){
      const {world:w}=point;
      if(!w?.game||typeof point.fingerprint!=='string'||!['CivilSim/1.0','CivilSim/2.0','CivilSim/3.0'].includes(point.version)||
         !Number.isInteger(w.seed)||w.seed<0||w.seed>4294967295||
         !Number.isInteger(w.day)||w.day<0||w.day>3652500||typeof w.large!=='boolean'||typeof w.stress!=='boolean'||
         !Array.isArray(w.game.actions)||w.game.actions.length>100000||
         w.game.actions.some(a=>!Number.isInteger(a.day)||a.day<0||a.day>w.day)||
         (w.anchor!==undefined&&(!Number.isInteger(w.anchor)||w.anchor<1||w.anchor>31))||
         !Number.isInteger(point.selected)||point.selected<0||point.selected>=(w.large?10000:5000))throw Error('Registro de órdenes inválido');
      return point;
    }
    if(point.version!==format(point.world)||point.phase!==(point.world?.game?.pending?'consulta':phase))throw Error('Formato de partida incompatible');
    const w=point.world;
    if(!Number.isInteger(w.seed)||w.seed<0||w.seed>4294967295||typeof w.large!=='boolean'||
      typeof w.stress!=='boolean'||!Number.isInteger(w.day)||w.day<0||!Number.isFinite(+CivilSim.dateAt(w.day))||
      !Number.isInteger(point.selected)||point.selected<0||point.selected>=(w.large?10000:5000)||
      (w.anchor!==undefined && (!Number.isInteger(w.anchor)||w.anchor<1||w.anchor>31))||
      audit(w).length)throw Error('Punto de recuperación inválido');
    return point;
  }
  function restore(point,coasts,verify=false) {
    const source=point.world;
    if(verify&&source.game){
      if(source.day>3652500||source.game.actions.length>100000)throw Error('La partida supera el límite de verificación');
      const rebuilt=Gobierno.replay(source,coasts);
      if(point.fingerprint)return rebuilt;
      if(JSON.stringify(state(rebuilt))!==JSON.stringify(state(source)))throw Error('Las decisiones no reproducen la partida');
      return rebuilt;
    }
    const initial=CivilSim.create(source.seed,coasts,source.large,source.stress);
    if(verify){
      // Un archivo externo no introduce textos, eventos ni reglas en el mundo.
      if(source.day>3652500)throw Error('La importación admite hasta 10.000 años');
      if(source.era)Historia.begin(initial,source.era.scenario);
      CivilSim.advance(initial,source.day);
      initial.anchor=source.anchor;
      if(JSON.stringify(state(initial))!==JSON.stringify(source))throw Error('El archivo no reproduce la trayectoria');
      return initial;
    }
    return {...initial,...source};
  }
  function database(){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('civilsim-observador-0e',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('partidas');
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
      req.onblocked=()=>reject(Error('Otra pestaña tiene una versión anterior'));
    });
  }
  function read(db,id) {
    return new Promise((resolve,reject)=>{
      const req=db.transaction('partidas').objectStore('partidas').get(id);
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
  }
  // La identidad y la instantánea de origen quedan fuera de la simulación y del archivo portable.
  async function fork(db,parent,name,origin){
    name=name.trim();
    if(!name||name.length>40)throw Error('Elegí un nombre de hasta 40 caracteres.');
    const point=await unpack(origin);
    if(point.world.game&&Gobierno.restricted(point.world))throw Error('La campaña estricta sigue activa.');
    const id='rama-'+crypto.randomUUID();
    const branch={parent,name,origin,day:point.world.day};
    const revision=await write(db,id,0,origin,branch);
    return {id,branch,revision,point};
  }
  function compareBranches(a,b){
    if(!a.branch||!b.branch||a.branch.origin!==b.branch.origin)return null;
    const x=a.world,y=b.world;
    if((x.game&&Gobierno.restricted(x))||(y.game&&Gobierno.restricted(y)))return null;
    if(x.day!==y.day)return {reason:'Para comparar, avanzá hasta la misma fecha.'};
    if(!x.game&&!y.game){
      const totals=w=>{const {people,goods}=metrics(w);return {people,goods}};
      return {scope:'Mundo',current:totals(x),other:totals(y)};
    }
    if(!x.game||!y.game||x.game.ended||y.game.ended||x.game.active!==y.game.active)
      return {reason:'Sin una sociedad activa en común.'};
    const local=w=>{
      const g=w.groups.find(g=>g.id===w.game.active);
      return g?.people?{people:g.people,goods:g.econ.goods}:null;
    };
    const current=local(x),other=local(y);
    if(!current||!other)return {reason:'Sociedad sin población.'};
    const result={scope:'Sociedad propia',current,other};
    const desk=w=>Capitales.summary(w,Gobierno.home(w));
    if(x.era&&y.era&&(Gobierno.home(x).civic?.finance||Gobierno.home(y).civic?.finance))
      result.capital={current:desk(x),other:desk(y)};
    const file=w=>Gobierno.home(w).civic?.file;
    const left=file(x),right=file(y);
    if(left&&right&&left.start===right.start&&x.day>=left.start+5){
      const outcome=(f,day)=>{
        const v=Expediente.view(f,day);
        return {breach:v.breach,documents:v.docs.length,work:f.work};
      };
      result.siracusa={current:outcome(left,x.day),other:outcome(right,y.day)};
    }
    return result;
  }
  // Comparación de sólo lectura. Conserva la geografía, el estado y las órdenes previas al corte.
  async function pairedInput(a,b,days,indicator,count){
    if(!a.branch||!b.branch||a.branch.origin!==b.branch.origin)throw Error('Elegí dos ramas del mismo origen.');
    const {world:base}=await unpack(a.branch.origin);
    if(Gobierno.restricted(base)||Gobierno.restricted(a.world)||Gobierno.restricted(b.world))
      throw Error('La campaña estricta sigue activa.');
    const target=base.day+days;
    if(!Number.isSafeInteger(days)||days<0||target>Math.min(a.world.day,b.world.day))
      throw Error('Elegí una fecha alcanzada por las dos ramas.');
    if(![1,4,8].includes(count)||!(base.game?['people','goods','stock','support','treasury']:['people','goods']).includes(indicator))
      throw Error('Revisá el indicador y la cantidad de pares.');
    const prior=base.game?.actions??[];
    const plans=[a,b].map(({world:w})=>{
      const actions=w.game?.actions??[];
      if(w.seed!==base.seed||w.large!==base.large||w.stress!==base.stress||w.game?.mode!==base.game?.mode||
        w.game?.origin!==base.game?.origin||JSON.stringify(actions.slice(0,prior.length))!==JSON.stringify(prior))
        throw Error('El historial no coincide con el origen guardado.');
      return actions.slice(prior.length).filter(o=>o.day<=target);
    });
    return {base,plans,target,indicator,count};
  }
  function paired({base,plans,target,indicator,count},coasts){
    const cells=CivilSim.create(base.seed,coasts,base.large,base.stress).cells;
    function measure(plan,seed){
      const w={...structuredClone(base),cells,seed};
      const gone=()=>w.game&&(w.game.ended||!Gobierno.home(w)?.people);
      for(const order of plan){
        CivilSim.advance(w,order.day);
        if(gone()&&order.type!=='choose')return {status:'lost'};
        if(w.day!==order.day||w.game.active!==order.actor)return {status:'unavailable'};
        try{Gobierno.command(w,order,true)}
        catch(error){
          // En la semilla de referencia un fallo al reproducir es un error, no una muestra descartable.
          if(seed===base.seed)throw error;
          return {status:'unavailable'};
        }
      }
      CivilSim.advance(w,target);
      const errors=audit(w);
      if(errors.length)throw Error(errors.join(' · '));
      if(!w.game)return {status:'ok',value:metrics(w)[indicator]};
      if(gone())return {status:'lost'};
      if(w.day!==target||w.game.active!==base.game.active)return {status:'unavailable'};
      const g=Gobierno.home(w);
      const value={people:g.people,goods:g.econ.goods,stock:g.stock,support:g.civic.support,treasury:g.civic.treasury}[indicator];
      if(!Number.isFinite(value))throw Error('Indicador sin dato.');
      return {status:'ok',value};
    }
    const samples=[];
    for(let i=0;i<count;i++){
      // Las semillas alternativas sólo afectan los sorteos posteriores al punto común.
      const seed=(base.seed+i)>>>0;
      const [a,b]=plans.map(plan=>measure(plan,seed));
      const pair={seed,left:a.status,right:b.status};
      if(a.status==='ok'&&b.status==='ok'){
        pair.current=a.value;pair.other=b.value;pair.delta=a.value-b.value;
      }
      samples.push(pair);
    }
    const deltas=samples.filter(p=>p.delta!==undefined).map(p=>p.delta);
    const n=deltas.length,mean=n?deltas.reduce((x,y)=>x+y,0)/n:null;
    const deviation=n>1?Math.sqrt(deltas.reduce((s,x)=>s+(x-mean)**2,0)/n):null;
    return {target,indicator,samples,n,mean,deviation};
  }
  function write(db,id,revision,raw,branch){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('partidas','readwrite'),store=tx.objectStore('partidas');
      const req=store.get(id);
      let stale=false;
      req.onsuccess=()=>{
        const old=req.result;
        if((old?.revision??0)!==revision){stale=true;tx.abort();return}
        const record={revision:revision+1,raw,previous:old?.raw};
        if(old?.branch||branch)record.branch=old?.branch??branch;
        store.put(record,id);
      };
      tx.oncomplete=()=>resolve(revision+1);
      tx.onabort=()=>reject(Error(stale?'Hay otra revisión abierta. Recargá para continuar.':'No se pudo guardar. Exportá tu avance.'));
    });
  }
  async function verifyCopy(point,copy){
    if(point.fingerprint&&await checksum(JSON.stringify(state(copy)))!==point.fingerprint)
      throw Error('Las órdenes no reproducen el estado exportado');
    return copy;
  }
  return {fork,compareBranches,pairedInput,paired,audit,metrics,run,state,checkpoint,pack,unpack,restore,database,read,write,portable,verifyCopy};
})();
