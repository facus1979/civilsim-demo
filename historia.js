'use strict';
// Geografía sintética y procesos regionales. El mapa base nunca se vuelve a generar.
globalThis.Historia=(()=>{
  const scenarios={
    world:['Mundo abierto',0,'Cada región responde al agua, a sus intercambios y a sus instituciones.'],
    islands:['Primer contacto',7,'Nueva Guinea · La comunidad conoce la navegación costera. Explorá para encontrar socios.'],
    quotas:['Una plaza en disputa',7,'Nueva Guinea · Explorá las costas. Tus socios pueden pedir más capacidad cuando un lote ya no les alcance.'],
    monsoon:['Monzón débil',2,'Cuenca del Indo · Menos lluvias durante seis meses. Compará cosechas y reservas.'],
    exchange:['Dos monedas',0,'Baja Mesopotamia · En Mercado, pedí una cotización e importá alimentos con el capital del gremio.'],
    bridge:['El puente y la sentencia',0,'Baja Mesopotamia · En Región, decidí cómo financiar la reparación frente a una suspensión judicial.'],
    assembly:['Diez días de poder',1,'Valle del Nilo · En Consejo, delegá la reserva durante la escasez o negociá una reforma duradera.'],
    port:['El puerto cerrado',0,'Baja Mesopotamia · Una crecida inutilizó la oficina comercial. Elegí cómo recuperar el paso.']
  };
  // Notas editoriales. No forman parte del estado, la semilla ni los informes diplomáticos.
  const parallels={
    cities:['Mesopotamia · III milenio a. C.',
      'En Ur se usaron materiales llegados de lejos. El mapa simplifica esa diversidad de rutas. El puente, sus tribunales, la crecida y las escuelas son casos inventados.',
      'The Met · Primeras ciudades','https://www.metmuseum.org/de/essays/art-of-the-first-cities-in-the-third-millennium-b-c'],
    islands:['Nueva Guinea y Bismarck · hace unos 3300 a 3000 años',
      'La cerámica ofrece indicios de contactos y transmisión de prácticas. Son posteriores al inicio del juego. Comunidad 072, el viaje de 48 días y los cupos son ficticios.',
      'PLOS ONE · Cerámica de Wañelek','https://pmc.ncbi.nlm.nih.gov/articles/PMC4557931/'],
    monsoon:['Indo · unos 4400 a 3400 años antes de 1950',
      'Se investigan períodos secos prolongados. Acá ensayás seis meses de menor lluvia para observar el suelo y la cosecha. El resultado político queda abierto.',
      'Communications Earth & Environment · Sequías fluviales','https://www.nature.com/articles/s43247-025-02901-1.pdf'],
    assembly:['Valle del Nilo · hacia 3100 a. C.',
      'La unificación de Egipto se asocia a una monarquía. En esta prueba contrafactual la semilla 1979 a escala base propone un consejo de cinco integrantes.',
      'Ashmolean Museum · Orígenes de Egipto','https://www.ashmolean.org/egypt-and-its-origins-gallery'],
    exchange:['Anatolia · siglos XX y XIX a. C.',
      'Hay registros posteriores de deudas en plata y pagos por etapas. Las dos monedas, el corresponsal y las tasas del juego son supuestos para comparar formas de pago.',
      'The Met · Préstamo de plata en Kanesh','https://www.metmuseum.org/art/collection/search/325858']
  };
  parallels.world=parallels.bridge=parallels.port=parallels.cities;
  parallels.quotas=parallels.islands;
  function context(scenario){
    return parallels[scenario];
  }
  const authorities=['Consejo','Regencia','Delegación técnica'];
  const modes=['Tierra adentro','Costas e islas'];
  const valid=(ok,msg)=>{if(!ok)throw Error(msg)};
  const tell=(w,g,kind,message,other=null)=>{
    Intercambio.record(w,g,kind,message,other);
    if(g.civic)g.civic.last=message;
  };
  const free=g=>g.econ.goods-g.econ.held;
  function spend(g,n){
    valid(free(g)>=n,'No alcanzan los bienes libres de la comunidad.');
    g.econ.goods-=n;g.econ.used+=n;
  }
  function terrain(w,cell){
    const lat=Math.abs(90-cell.y),coast=cell.neighbors.some(i=>!w.cells[i].land);
    const altitude=Math.floor(CivilSim.random(w.seed+715,cell.id,2)*3);
    const moisture=lat<15?3:lat<35?1:2;
    return {zone:coast?'Litoral':altitude===2?'Sierra':'Llanura',coast,
      moisture,retention:Math.max(1,moisture+2-altitude),band:['','Seca','Templada','Húmeda'][moisture]};
  }
  function init(w,g){
    if(g.region)return;
    const land=terrain(w,w.cells[g.id]);
    g.region={...land,water:land.retention,erosion:0,prior:null,visits:[],mission:null,attempts:0,
      maritime:g.society.skills.includes(8),authority:0,office:null,traditions:[],archives:[],school:null,
      founder:g.politics.leader};
    if(w.era.institutions)Instituciones.init(g);
  }
  function begin(w,scenario){
    valid(!w.era&&typeof scenario==='string'&&Object.hasOwn(scenarios,scenario),'Escenario inválido.');
    valid(w.day===0||scenario==='world','Los escenarios regionales requieren una partida nueva.');
    const target=w.groups[scenarios[scenario][1]];
    w.era={scenario,start:w.day,target:target.id,contacts:0};
    for(const g of w.groups)init(w,g);
    if(scenario==='quotas')w.era.protocol=true;
    if(scenario==='assembly'||w.era.protocol)Instituciones.order(w,target,'institutions');
    if(scenario==='islands'||scenario==='quotas')target.region.maritime=true;
    if(scenario==='exchange')Acuerdos.charter(target);
    if(scenario==='bridge')Acuerdos.bridge(target);
    if((scenario==='bridge'||scenario==='exchange')&&target.id!==w.game?.active)Acuerdos.autonomous(w,target);
    if(scenario==='port'){
      damage(w,target);
      const skill=target.society.skills.pop();
      tradition(w,target,target.id,0);
      const t=target.region.traditions[0];
      target.region.archives.push({...t,skill,saved:w.day});t.living=false;t.end=w.day;
      w.trace?.archive(w,target,t,skill,true);
      tell(w,target,'Archivo','Se conservó un manual de '+Sociedades.skill(skill)+'. La práctica quedó sin taller.');
    }
    if(!w.day)CivilSim.replan(w);
    if(w.game)tell(w,Gobierno.home(w),'Escenario',scenarios[scenario][0]+' · '+scenarios[scenario][2]);
  }
  function weather(w,site,base){
    const affected=w.era.scenario==='monsoon'&&w.day<181&&CivilSim.distance(site,w.cells[w.era.target])<100;
    return affected?{rain:base.rain-14,drought:true}:base;
  }
  function environment(w,g,period,rain,drought){
    const r=g.region;
    if(r.prior!==period){
      r.water=Math.max(0,Math.min(r.retention*2,r.water+(drought?-2:rain>=0?2:0)));
      if(drought&&!r.water)r.erosion=Math.min(8,r.erosion+1);
      else if(!drought&&rain>0&&r.water>=r.retention)r.erosion=Math.max(0,r.erosion-1);
      r.prior=period;
    }
    return {soil:r.water-r.retention-r.erosion,irrigation:drought?Math.min(.45,.04*r.water):0};
  }
  // La exploración cubre un radio de marcha. El destino no se publica hasta el regreso.
  function survey(w,g,mode){
    const max=w.large?10:7,queue=[[g.id]],seen=new Set([g.id]),sites=new Map(w.groups.map(x=>[x.id,x]));
    const known=new Set(g.econ.routes.map(r=>r.id));
    for(const path of queue){
      if(path.length>max)continue;
      const last=w.cells[path.at(-1)];
      for(const id of last.neighbors){
        if(seen.has(id))continue;
        const cell=w.cells[id];
        if(!cell.land&&!mode)continue;
        if(mode&&!cell.land&&!last.land&&!w.cells[path.at(-2)]?.land)continue;
        const trail=path.concat(id);
        if(sites.get(id)?.people&&!known.has(id)&&(!mode||trail.some(k=>!w.cells[k].land)))return trail;
        seen.add(id);queue.push(trail);
      }
    }
    return null;
  }
  function launch(w,g,mode){
    const r=g.region;
    valid(mode===0||mode===1,'Trayecto inválido.');
    valid(!r.mission&&g.adults>=8,'Necesitás ocho adultos y una delegación libre.');
    valid(!mode||r.maritime||g.society.skills.includes(8),'Hace falta navegación costera.');
    spend(g,mode?3:2);
    const duration=mode?24:18;
    r.mission={mode,day:w.day,due:w.day+duration,return:w.day+duration*2,author:g.politics.leader};
    r.attempts++;
    return modes[mode]+' · se equipó una expedición. Informe el '+CivilSim.label(r.mission.return);
  }
  function mission(w,g,sites){
    const m=g.region.mission;
    if(!m||m.due!==w.day)return;
    if(m.due!==m.return){
      m.path=survey(w,g,m.mode);m.due=m.return;
      if(m.path){
        const host=sites.get(m.path.at(-1));
        m.report={day:w.day,from:host.id,to:g.id,days:Math.floor(host.stock/host.people),due:m.return,skill:host.society.skills.at(-1)??null};
        if(host.social?.idea)m.report.idea={origin:host.social.idea.origin,opened:host.social.idea.opened};
        m.heritage=sample(host);
        w.trace?.send(host,m.report,m.heritage);
        tell(w,host,'Visita','Llegó una delegación de '+g.name+'. Todavía no hay ruta regular.',g.id);
      }
      return;
    }
    const h=m.report&&sites.get(m.report.from);
    let result='La exploración volvió sin abrir otra ruta.';
    if(h&&g.people&&h.people&&!g.econ.routes.some(r=>r.id===h.id)){
      // La delegación conserva el transporte, el anfitrión dispone de una plaza por ronda.
      for(const [a,b,path,capacity] of [[g,h,m.path,3],[h,g,[...m.path].reverse(),1]]){
        a.econ.routes.push({id:b.id,path,capacity,discovered:w.day,sponsor:g.id,sea:!!m.mode});
        a.econ.routes.sort((x,y)=>x.id-y.id);
      }
      g.econ.news[h.id]=m.report;
      w.trace?.receive(w,g,m.report,m.heritage,true);
      if(m.report.idea)Actores.receive(w,g,m.report);
      receive(w,g,m.report,m.heritage);
      w.era.contacts++;
      result='Primer contacto con '+h.name+'. Disponés de tres lotes por ronda y la contraparte de uno.';
      tell(w,h,'Contacto','Ruta con '+g.name+'. Tenés capacidad para pedir un lote por ronda.',g.id);
    }
    g.region.visits.unshift({day:w.day,mode:m.mode,author:m.author,result});
    g.region.visits.length=Math.min(8,g.region.visits.length);
    g.region.mission=null;tell(w,g,'Exploración',result,h?.id??null);
  }
  function damage(w,g){
    g.region.office={done:0,materials:0,used:0,labor:0,ready:null,opened:null,history:[],suspended:false};
    tell(w,g,'Crecida','La oficina perdió sus registros de tránsito. Se suspendieron nuevos despachos.');
  }
  const closed=g=>(!!g.region?.office&&!g.region.office.opened)||(!!g.region?.bridge&&!g.region.bridge.opened);
  function repair(o,workers,lots){
    o.materials+=lots;
    const built=Math.min(Math.floor(workers/2),o.materials,5-o.done);
    o.done+=built;o.materials-=built;o.used+=built;o.labor+=built*2;
    return built;
  }
  function rebuild(w,g){
    const r=g.region,o=r.office;if(!o||!closed(g))return;
    const available=Math.max(0,g.adults-r.duty-(g.civic?Gobierno.effects(g).busy:0));
    const mandate=r.authority===1?g.politics.regime==='Jefatura hereditaria':
      r.authority===2?g.society.skills.length>=1:g.politics.seats[0]+g.politics.seats[1]>=3;
    const authorized=mandate&&!g.civic?.caretaker&&available>0;
    if(o.ready!==null){
      if(authorized&&w.day>o.ready){
        o.opened=w.day;tell(w,g,'Reconstrucción','Se reabrió la oficina con autorización de '+authorities[r.authority]+'.');
      }
      return;
    }
    if(!authorized||o.suspended)return;
    const speed=[4,2,6][r.authority],workers=Math.min(speed,available);
    const lots=Math.min(free(g),Math.max(0,Math.min(Math.floor(workers/2),5-o.done)-o.materials));
    spend(g,lots);const added=repair(o,workers,lots);
    if(!added)return;
    r.duty+=added*2;
    o.history.push({day:w.day,built:added,authority:r.authority});
    if(o.done===5)o.ready=w.day;
    tell(w,g,'Reconstrucción',authorities[r.authority]+' · '+o.done*20+' % reconstruido. Se usaron '+o.used+' bienes en total.');
  }
  function sample(g){
    const r=g.region;
    if(!r)return null;
    const t=r.traditions.find(x=>x.living);
    return t?{origin:t.origin,school:t.school,from:g.id,ancestors:t.ancestors}:null;
  }
  const interpretations=['Custodia local','Cuentas abiertas','Custodios elegibles'];
  function tradition(w,g,origin,school,via=null,ancestors=[],sources=[]){
    const r=g.region;
    if(r.traditions.some(t=>t.origin===origin&&t.school===school&&t.living))return false;
    const t={origin,school,via,ancestors:[...ancestors],day:w.day,living:true,teacher:g.politics.leader};
    r.traditions.unshift(t);
    w.trace?.school(w,g,t,sources);
    tell(w,g,'Tradición',interpretations[school]+(via===null?' · surgió una escuela local.':' · transmisión desde '+Gobierno.find(w,via).name+'.'),via);
    return true;
  }
  function receive(w,g,report,h=report.heritage){
    if(!h||!g.region||!g.people||report.due>w.day)return;
    const r=g.region;
    if(r.traditions.some(t=>t.origin===h.origin&&t.school===h.school))return;
    if(r.traditions.length<8)tradition(w,g,h.origin,h.school,h.from,h.ancestors,[report]);
  }
  function culture(w,g){
    const r=g.region,i=g.social?.idea;
    if(!w.game&&g.politics.stress>=2&&!r.traditions.length)tradition(w,g,g.id,0);
    if(i&&!r.traditions.length)tradition(w,g,i.origin,i.opened?1:0,i.via,[],[i]);
    if(r.founder!==g.politics.leader){
      r.founder=g.politics.leader;
      const t=r.traditions.find(x=>x.living);
      if(t&&i?.request&&t.school!==1)tradition(w,g,t.origin,1,t.via,t.ancestors,[t]);
      if(t&&g.politics.stress===0&&g.lastMonth?.gap&&r.traditions.length>1){
        t.living=false;t.end=w.day;
        w.trace?.end(w,g,t);
        tell(w,g,'Tradición','Tras el relevo se interrumpió la enseñanza de '+interpretations[t.school]+'.');
      }
    }
    if(r.school&&r.school.due<=w.day&&g.adults-(g.civic?Gobierno.effects(g).busy:0)-r.duty>=2&&!closed(g)){
      const lesson=r.school;r.duty+=2;
      if(++lesson.cycles>=3){
        const t=r.archives[lesson.index];
        if(!g.society.skills.includes(t.skill))g.society.skills.push(t.skill);
        if(g.society.project?.id===t.skill)g.society.project=null;
        if(!r.traditions.some(a=>a.living&&a.origin===t.origin&&a.school===t.school))
          tradition(w,g,t.origin,t.school,t.via,t.ancestors,[t]);
        w.trace?.teach(w,g,t);
        tell(w,g,'Escuela','Prueba práctica aprobada · '+Sociedades.skill(t.skill)+'.');r.school=null;
      }
    }
  }
  function order(w,g,type,value){
    const r=g.region;
    if(['institutions','emergency','insistReserve','reviewReserve','reformReserve'].includes(type))
      return Instituciones.order(w,g,type,value);
    if(['charter','quote','buy','export','direct'].includes(type))return Acuerdos.deal(w,g,type,value);
    if(['insist','vote','rush','stay','inspect','ratifyBridge','returnFunds'].includes(type))return Acuerdos.instruction(w,g,type);
    if(type==='explore')return launch(w,g,value);
    if(type==='sail'){
      valid(!r.maritime&&!r.training&&g.adults>=8,'Ya hay un curso, se conoce la navegación o falta personal.');
      spend(g,2);r.training={cycles:0};return 'Se equipó el taller de navegación. Faltan dos ciclos y una prueba.';
    }
    if(['protocol','acceptQuota','rejectQuota'].includes(type)||(w.era.protocol&&type==='reciprocity'))
      return Cuotas.order(w,g,type,value);
    if(type==='reciprocity'){
      const a=g.econ.routes.find(x=>x.id===value&&x.sponsor===g.id&&x.capacity===3);
      valid(a&&!r.talk,'No hay una ruta propia para negociar o ya hay un pedido.');
      spend(g,1);r.talk={to:value,due:w.day+a.path.length,delay:a.path.length};
      return 'Se propuso compartir las cuatro plazas en partes iguales. Costo de gestión · un bien.';
    }
    if(type==='authority'){
      valid(r.office&&closed(g)&&[0,1,2].includes(value)&&value!==r.authority,'No corresponde cambiar el mandato.');
      valid(value!==1||g.politics.regime==='Jefatura hereditaria','Hace falta una jefatura hereditaria.');
      valid(value!==2||g.society.skills.length>=1,'Faltan prácticas locales.');
      spend(g,1);r.authority=value;return 'La reconstrucción quedó a cargo de '+authorities[value]+'.';
    }
    if(type==='pauseOffice'){
      valid(r.office&&closed(g)&&r.office.done<5,'La obra ya terminó.');
      r.office.suspended=!r.office.suspended;
      return r.office.suspended?'Se reservarán los bienes para otros usos.':'Se reanuda la obra en el próximo cierre.';
    }
    if(type==='interpret'){
      const t=r.traditions.find(x=>x.living);
      valid(t&&[0,1,2].includes(value)&&!r.traditions.some(x=>x.origin===t.origin&&x.school===value&&x.living),'Hace falta una tradición y una interpretación distinta.');
      spend(g,1);tradition(w,g,t.origin,value,t.via,t.ancestors,[t]);
      if(value===2&&g.social?.idea){g.social.idea.organized=true;Actores.experience(w,g,'association')}
      return 'Se organizó otra escuela. La anterior conserva su identidad.';
    }
    if(type==='combine'){
      const a=r.traditions.find(x=>x.living),b=a&&r.traditions.find(x=>x.living&&x.origin!==a.origin);
      valid(b&&!r.traditions.some(t=>t.ancestors.length&&t.living),'Se necesitan dos linajes de ideas y ninguna síntesis vigente.');
      spend(g,2);tradition(w,g,'mix-'+g.id+'-'+w.day,2,null,[a.origin,b.origin],[a,b]);
      return 'La nueva escuela reúne dos tradiciones. Los custodios pueden elegirse.';
    }
    if(type==='archive'){
      const t=r.traditions.find(x=>x.living);
      valid(t&&g.society.skills.length,'No hay práctica para preservar.');
      const skill=g.society.skills.at(-1);
      valid(!r.archives.some(x=>x.skill===skill&&x.origin===t.origin&&x.school===t.school),'Ese documento ya está archivado.');
      spend(g,1);r.archives.push({...t,skill,saved:w.day});
      w.trace?.archive(w,g,t,skill,false);
      return 'Quedó una copia de la práctica y su tradición en el archivo local.';
    }
    if(type==='teach'){
      valid(Number.isInteger(value)&&r.archives[value]&&!r.school,'Elegí un archivo y liberá el taller.');
      spend(g,2);r.school={index:value,cycles:0,due:w.day+1};
      return 'Dos meses de preparación y una comprobación práctica con la oficina abierta.';
    }
    return Plaza.order(w,g,type,value);
  }
  function monthly(w,g){
    const r=g.region;r.duty=0;if(!g.people)return;
    if(r.council)Instituciones.monthly(w,g);
    if(r.mission)r.duty=Math.min(8,Math.max(0,g.adults-(g.civic?Gobierno.effects(g).busy:0)));
    if(r.bridge)Acuerdos.work(w,g);
    if(r.bridge||r.fx)Acuerdos.autonomous(w,g);
    rebuild(w,g);culture(w,g);
    if(w.era.protocol)Cuotas.monthly(w,g);
    if(g.civic?.plaza&&g.people>=20)Plaza.round(w,g);
    if(!r.maritime&&g.society.skills.includes(8)){r.maritime=true;r.training=null}
    if(r.training&&!closed(g)&&g.adults-r.duty-(g.civic?Gobierno.effects(g).busy:0)>=2){
      r.duty+=2;
      if(Sociedades.learn(r.training,true,true)){
        r.training=null;r.maritime=true;
        w.trace?.sail(w,g);
        tell(w,g,'Navegación','La tripulación completó dos ciclos y aprobó la prueba costera.');
      }
    }
    if(g.id!==w.game?.active&&r.attempts<3&&!r.mission&&g.adults>=8&&free(g)>=3&&
      !closed(g)&&g.econ.routes.length<3&&g.stock>=g.people*35&&CivilSim.dateAt(w.day).getUTCMonth()===0){
      const mode=r.maritime&&r.coast?1:0;
      if(!mode&&!g.econ.routes.length&&r.attempts>0&&!r.training){spend(g,2);r.training={cycles:0}}
      else launch(w,g,mode);
    }
  }
  function boundary(w,end){
    for(const g of w.groups){
      if(w.era.protocol)end=Cuotas.boundary(g,end,w.day);
      if(g.region.council)end=Instituciones.boundary(g,end,w.day);
      if(g.region.bridge||g.region.fx)end=Acuerdos.boundary(g,end,w.day);
      for(const d of [g.region.mission?.due,g.region.talk?.due])if(d>w.day)end=Math.min(end,d);
    }
    return end;
  }
  function tick(w){
    let sites;
    for(const g of w.groups){
      const r=g.region;
      if(r.bridge)Acuerdos.bridgeTick(w,g);
      if(r.fx)Acuerdos.currencyTick(w,g);
      if(r.mission?.due===w.day){
        sites??=new Map(w.groups.map(a=>[a.id,a]));mission(w,g,sites);
      }
      if(w.era.protocol)Cuotas.tick(w,g);
      const t=r.talk;if(t?.due!==w.day)continue;
      const host=Gobierno.find(w,t.to);
      if(!t.sent){
        t.accept=host.people>0&&!closed(host)&&!(host.politics.bans[g.id]>w.day)&&host.politics.seats[2]<3;
        t.sent=w.day;t.due+=t.delay;
      }else{
        if(t.accept){
          g.econ.routes.find(x=>x.id===t.to).capacity=2;
          host.econ.routes.find(x=>x.id===g.id).capacity=2;
          tell(w,host,'Tránsito','Se acordaron dos plazas por parte con '+g.name+'.',g.id);
        }
        tell(w,g,'Tránsito',host.name+(t.accept?' aceptó dos plazas por parte.':' rechazó modificar las plazas.'),host.id);r.talk=null;
      }
    }
  }
  function configure(w,scenario){
    if(!scenario)return;
    if(!w.game)begin(w,scenario);
    else Gobierno.command(w,{type:'era',value:scenario,actor:w.game.active,day:w.day,sequence:w.game.actions.length});
  }
  return {configure,scenarios,context,authorities,interpretations,modes,begin,init,terrain,weather,environment,repair,closed,
    order,monthly,sample,receive,boundary,tick};
})();

// Índice efímero. Las fuentes de un envío se fijan cuando sale, aunque al
// llegar ya haya otro docente o el remitente haya cambiado de escuela.
globalThis.Enciclopedia=(()=>{
  function index(){
    const rows=[],sites=new Map(),refs=new WeakMap(),outbox=new WeakMap(),received=new WeakMap();
    const skill=Sociedades.skill,schoolName=t=>Historia.interpretations[t.school];
    function site(g){
      if(!sites.has(g.id))sites.set(g.id,{n:0,skills:new Map(),actors:new Map(),reports:new Map()});
      return sites.get(g.id);
    }
    function add(w,g,kind,title,source,links=[]){
      const key=g.id+'-'+(++site(g).n);
      rows.push({key,id:g.id,place:g.name,day:w.day,kind,title,source,
        links:[...new Set(links.filter(Boolean))]});
      return key;
    }
    function institution(w,g,name){
      const s=site(g);
      return s[name]??=add(w,g,'Institución',name,'Primera actividad registrada en esta comunidad.');
    }
    function discovery(w,g,id,source,links){
      const k=add(w,g,'Descubrimiento',skill(id),source,links);
      site(g).skills.set(id,k);
    }
    const school=g=>g.region?.traditions.find(t=>t.living);
    const trace={
      leader(w,g){
        const p=g.politics;
        site(g).actors.set(p.leader,add(w,g,'Actor',p.leader,'Inicio de mandato · '+p.regime+' · '+p.block));
      },
      foundation(w,g,parent){
        for(const id of g.society.skills){
          const origin=parent?'Fundación desde '+parent.name:'Supuesto inicial del escenario';
          site(g).skills.set(id,add(w,g,'Práctica',skill(id),origin,parent?[site(parent).skills.get(id)]:[]));
        }
      },
      send(g,r,h){
        outbox.set(r,[site(g).skills.get(r.skill),h&&refs.get(school(g)),r.idea&&refs.get(g.social.idea)]);
      },
      receive(w,g,r,h,visit=false){
        if(r.due>w.day||r.to!==g.id)return;
        const s=site(g),from=Gobierno.find(w,r.from);
        const label=(visit?'Expedición':'Informe comercial')+' desde '+from.name;
        const source=label+' · observado el '+CivilSim.label(r.day)+' · recibido el '+CivilSim.label(w.day);
        // Un mismo mensaje puede traer tres afirmaciones con antecedentes distintos.
        // Se indexa la primera noticia de cada contenido por vía y remitente.
        const first=(item,title,index)=>{
          const key=label+' '+item;
          if(!s.reports.has(key))s.reports.set(key,add(w,g,'Transmisión',title,source+
            (index===0?' · El aviso por sí solo no acredita dominio local.':''),[outbox.get(r)?.[index]]));
          return s.reports.get(key);
        };
        const packet={};
        if(r.skill!=null)packet.skill=first('práctica '+r.skill,skill(r.skill),0);
        if(h)packet.school=first('escuela '+h.school+' '+h.origin,schoolName(h),1);
        if(r.idea)packet.idea=first('juramento '+r.idea.origin,'Juramento del granero',2);
        received.set(r,packet);
      },
      idea(w,g,via){
        refs.set(g.social.idea,add(w,g,'Idea','Juramento del granero',
          via?'Testimonio recibido':'Proclamación local', [received.get(via?.report)?.idea]));
      },
      school(w,g,t,sources){
        refs.set(t,add(w,g,'Escuela',schoolName(t),
          (sources.length>1?'Síntesis de dos tradiciones':sources[0]?.due!=null?'Enseñanza recibida':
            sources[0]?.saved!=null?'Reapertura desde el archivo':sources[0]?.teacher?'Reinterpretación local':'Formación local')+
            ' · docente '+t.teacher,[site(g).actors.get(t.teacher),...sources.map(x=>received.get(x)?.school??refs.get(x))]));
      },
      end(w,g,t){
        add(w,g,'Escuela',schoolName(t),'Enseñanza interrumpida tras el relevo.',[refs.get(t)]);
      },
      archive(w,g,t,id,initial){
        const s=site(g),doc=g.region.archives.at(-1);
        refs.set(doc,add(w,g,'Obra','Manual de '+skill(id),
          (initial?'Supuesto inicial · enseñanza interrumpida':'Copia local')+
          ' · autoría sin acreditar. Docente de la tradición · '+t.teacher,
          [institution(w,g,'Archivo local'),refs.get(t),s.skills.get(id)]));
        if(initial)s.skills.delete(id);
      },
      teach(w,g,doc){
        discovery(w,g,doc.skill,'Prueba aprobada a partir del manual.',
          [refs.get(doc),institution(w,g,'Taller de enseñanza'),refs.get(g.region.traditions.find(t=>
            t.living&&t.origin===doc.origin&&t.school===doc.school))]);
      },
      project(p,report){
        if(report)refs.set(p,{first:received.get(report)?.skill,due:report.due});
      },
      learn(w,g,p){
        const news=refs.get(p);
        discovery(w,g,p.id,'Prueba local aprobada · '+(news?'aviso usado del '+CivilSim.label(news.due):'investigación propia')+
          ' · inicio el '+CivilSim.label(p.started),[news?.first,institution(w,g,'Taller de enseñanza')]);
      },
      work(w,g,p){
        const k=add(w,g,'Obra',p.title,'Obra terminada · responsable inicial '+p.author,[site(g).actors.get(p.author)]);
        if(p.kind==='school')discovery(w,g,p.skill,'Formación en el taller construido.',[k,institution(w,g,'Taller de enseñanza')]);
      },
      sail(w,g){
        add(w,g,'Descubrimiento','Navegación costera','Prueba de tripulación aprobada.',[institution(w,g,'Taller de navegación')]);
      }
    };
    return {rows,trace};
  }
  function consult(source,coasts,day,trial=false){
    if(!Number.isInteger(day)||day<0||day>source.day)throw Error('Fecha fuera de la partida.');
    const {rows,trace}=index();
    let w;
    if(source.game)w=Gobierno.replay(source,coasts,day,trial,trace);
    else{
      w=CivilSim.create(source.seed,coasts,source.large,source.stress,trace);
      Historia.configure(w,source.scenario);
      CivilSim.advance(w,day);
    }
    // La consulta del pasado no concede visión global a quien hoy tiene vista local.
    const local=!!(Gobierno.limited(source)||Gobierno.limited(w));
    const active=w.game?.active;
    const visible=local?rows.filter(r=>r.id===active):rows;
    const allowed=new Set(visible.map(r=>r.key));
    for(const r of visible)r.links=r.links.filter(k=>allowed.has(k));
    return {day,local,active,rows:visible.reverse()};
  }
  return {consult};
})();
