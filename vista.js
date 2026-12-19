'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const canvas=$('map'), ctx=canvas.getContext('2d'), sim=CivilSim;
  const lab=Laboratorio,workerURL='trabajador.js?v=4g';
  let view='base',db,revision=0,blocked=false,saving=Promise.resolve();
  let slot='auto',branch,changing=false;
  const fmt=n=>n.toLocaleString('es-AR');
  const stockDays=g=>g.people?Math.floor(g.stock/g.people):0;
  const label=id=>'Territorio '+(id+1);
  let world, selected, running=false, busy=true, worker, fallback=false;
  let width,height,scale,zoom=1, cx=180,cy=90,drag;
  let oldLayers;
  const gov=Gobierno,panel=PanelGobierno;
  const limited=()=>world&&gov.limited(world);
  const foreign=id=>limited()&&id!==world.game.active;
  const roster=()=>!limited()?world.groups:world.groups.filter(g=>!foreign(g.id)||gov.home(world).econ.routes.some(r=>r.id===g.id));
  const known=id=>roster().find(g=>g.id===id);
  function doAction(type,value){
    if(blocked||busy)return;
    const action={day:world.day,actor:world.game.active,sequence:world.game.actions.length,type,value};
    busy=true;controls();
    if(fallback){
      try{gov.command(world,action,!!branch);receive(lab.state(world))}
      catch(err){busy=false;controls();if(applyingTrial)finishTrial(err.message);else panel.error(err.message)}
    }else worker.postMessage({action});
  }
  function openGovernment(){
    if(!world||busy||blocked)return;
    pause();
    if(!world.game||world.game.ended)return setup('campaign');
    panel.open(doAction);
  }
  $('govern').onclick=$('officeButton').onclick=openGovernment;
  $('expansion').onclick=e=>{
    if(!busy&&!blocked&&e.target.dataset.area){pause();panel.open(doAction,+e.target.dataset.area)}
  };
  $('oneDay').onclick=()=>{if(!busy)step('day')};
  $('turn').onclick=()=>{if(!busy)step('month')};

  const offsetX=()=>width/2-cx*scale, offsetY=()=>height/2-cy*scale;
  const point=c=>[c.x*scale+offsetX(),c.y*scale+offsetY()];
  const screenToWorld=(x,y)=>({x:(x-offsetX())/scale,y:(y-offsetY())/scale});
  const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
  function resize() {
    const rect=canvas.getBoundingClientRect(), dpr=devicePixelRatio||1;
    width=rect.width;height=rect.height;
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    draw();
  }
  const coast=new Path2D();
  for(const ring of coasts) {
    ring.forEach(([x,y],i)=>coast[i?'lineTo':'moveTo'](180+x/100,90-y/100));
    coast.closePath();
  }
  function polygon(path,cell,shift=0) {
    cell.polygon.forEach(([x,y],i)=>path[i?'lineTo':'moveTo'](x+shift,y));
    path.closePath();
    if(!shift && cell.x<4) polygon(path,cell,360);
    if(!shift && cell.x>356) polygon(path,cell,-360);
  }
  function draw() {
    if(!world||!width) return;
    scale=Math.min((width-14)/360,(height-6)/180)*zoom;
    const dx=Math.min(180,width/(2*scale)),dy=Math.min(90,height/(2*scale));
    cx=clamp(cx,dx,360-dx);cy=clamp(cy,dy,180-dy);
    ctx.clearRect(0,0,width,height);
    const ocean=ctx.createRadialGradient(width/2,height/2,0,width/2,height/2,width*.64);
    ocean.addColorStop(0,'#123745');ocean.addColorStop(1,'#071821');
    ctx.fillStyle=ocean;ctx.fillRect(0,0,width,height);
    ctx.save();ctx.translate(offsetX(),offsetY());ctx.scale(scale,scale);
    ctx.beginPath();ctx.rect(0,0,360,180);ctx.clip();
    ctx.beginPath();
    for(let x=0;x<=360;x+=15){ctx.moveTo(x,0);ctx.lineTo(x,180)}
    for(let y=0;y<=180;y+=15){ctx.moveTo(0,y);ctx.lineTo(360,y)}
    ctx.lineWidth=.6/scale;ctx.strokeStyle='#86bfd329';ctx.stroke();
    const terrain=ctx.createLinearGradient(0,0,0,180);
    ['#829c9c','#3e6766','#63705b','#325e56','#5d715d','#527073','#8ea6aa'].forEach((c,i)=>terrain.addColorStop(i/6,c));
    ctx.fillStyle=terrain;ctx.fill(coast,'evenodd');
    ctx.strokeStyle='#b4d0b4';ctx.lineWidth=.85/scale;ctx.stroke(coast);
    const layer=$('layer').selectedIndex;
    if (!oldLayers) {
      const paths=Array.from({length:sim.resources.length},()=>new Path2D());
      for(const cell of world.cells) polygon(paths[sim.resources.indexOf(cell.resource)],cell);
      oldLayers=paths;
    }
    ctx.save();
    if(layer!==3) ctx.clip(coast,'evenodd');
    oldLayers.forEach((p,i)=>{
      if((i===18||i===19)&&layer!==3) return;
      if(layer===2) {
        ctx.fillStyle=[0,1,4,5,6,7,8,9,16].includes(i)?'#d6ab69':i===14?'#70bfc1':'#a7c392';ctx.globalAlpha=.68;ctx.fill(p);
      } else if(layer!==3) {
        ctx.fillStyle=i%2?'#dbe4c0':'#031b20';ctx.globalAlpha=.025*(1+i%5);ctx.fill(p);
      }
      ctx.globalAlpha=1;ctx.strokeStyle=layer===3?'#b0cfcc77':'#0d242536';
      ctx.lineWidth=(layer===3?.8:.48)/scale;ctx.stroke(p);
    });
    ctx.restore();
    const focus=new Path2D();polygon(focus,world.cells[selected]);
    ctx.fillStyle='#56e4c650';ctx.strokeStyle='#8effe0';ctx.lineWidth=1.5/scale;
    ctx.fill(focus);ctx.stroke(focus);
    ctx.restore();
    if(width>580 && zoom<2) {
      ctx.font='11px Georgia,serif';ctx.fillStyle='#a2bdc699';
      ctx.textAlign='center';
      for(const [name,lon,lat] of [['P A C Í F I C O',32,88],['A T L Á N T I C O',143,77],['Í N D I C O',260,111]]) {
        const [x,y]=point({x:lon,y:lat});ctx.fillText(name,x,y);
      }
      ctx.textAlign='start';
    }
    if(layer===5){
      const links=new Path2D(),selectedLinks=new Path2D(),cargo=new Path2D(),discovered=new Path2D();
      const line=(path,ids)=>{
        ids.forEach((id,i)=>{
          const cell=world.cells[id];
          const jump=!i||Math.abs(cell.x-world.cells[ids[i-1]].x)>180;
          path[jump?'moveTo':'lineTo'](...point(cell));
        });
      };
      for(const g of roster())for(const r of g.econ.routes)if(limited()?!foreign(g.id):g.id<r.id)
        line(r.capacity?discovered:[r.id,g.id].includes(selected)?selectedLinks:links,r.path);
      for(const c of world.market.cargo)if(!foreign(c.from)||!foreign(c.to))line(cargo,c.path);
      for(const [path,color,size] of [[links,'#c5ebe75c',1],[selectedLinks,'#8bf5d4',2],[discovered,'#d2a8ff',3],[cargo,'#ffbf65',3]]){
        ctx.strokeStyle=color;ctx.lineWidth=size;ctx.stroke(path);
      }
    }
    for(const t of world.trips) {
      if(foreign(t.from)&&foreign(t.to))continue;
      const a=world.cells[t.from],b=world.cells[t.to];
      if(Math.abs(a.x-b.x)>180)continue;
      ctx.beginPath();ctx.moveTo(...point(a));ctx.lineTo(...point(b));
      ctx.strokeStyle='#fff4be';ctx.lineWidth=2;ctx.stroke();
    }
    for(const group of roster()) {
      if(!group.people&&!foreign(group.id))continue;
      const [x,y]=point(world.cells[group.id]);
      if(foreign(group.id)){
        ctx.beginPath();ctx.rect(x-3,y-3,6,6);ctx.fillStyle='#cee6f3';ctx.fill();
        ctx.strokeStyle='#062331';ctx.stroke();continue;
      }
      const warning=layer===4?group.plan.drought:layer===5?!group.econ.routes.length:layer===6?false:stockDays(group)<30;
      const radius=layer===1?2+Math.min(8,stockDays(group)/12):width<500?2.6:3.5;
      ctx.beginPath();
      if(warning) {
        ctx.moveTo(x,y-radius-1);ctx.lineTo(x+radius+1,y);ctx.lineTo(x,y+radius+1);ctx.lineTo(x-radius-1,y);ctx.closePath();
      } else ctx.arc(x,y,radius,0,2*Math.PI);
      ctx.fillStyle=layer===4?(warning?'#ff916a':'#8bd5ff'):(warning?'#ffbe6c':'#81f6d4');ctx.fill();
      if(layer===6){
        ctx.fillStyle=({'Consejo':'#81f6d4','Asamblea':'#8bd5ff','Jefatura hereditaria':'#efb8ff'})[group.politics.regime];
        ctx.fill();
      }
      ctx.strokeStyle='#05232c';ctx.lineWidth=1.2;ctx.stroke();
    }
    const [x,y]=point(world.cells[selected]), g=known(selected);
    if(x<0||x>width||y<0||y>height)return;
    ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.strokeStyle='#ecfff7';ctx.lineWidth=1.6;ctx.stroke();
    ctx.font='bold 12px system-ui';
    const title=g?g.name:label(selected), w=ctx.measureText(title).width+18;
    const left=clamp(x-w/2,2,width-w-2), top=y<45?y+15:y-42;
    ctx.fillStyle='#071b23f5';ctx.fillRect(left,top,w,25);
    ctx.fillStyle='#edfff7';ctx.fillText(title,left+9,top+17);
  }
  function zoomTo(factor,x=width/2,y=height/2) {
    if(!world) return;
    const before=screenToWorld(x,y), next=clamp(zoom*factor,1,16);
    cx=before.x-(x-width/2)/(scale*next/zoom);
    cy=before.y-(y-height/2)/(scale*next/zoom);
    zoom=next; draw();
  }
  function hit(x,y) {
    if(!world)return;
    const pos=screenToWorld(x,y);
    let closest=null,limit=100;
    for(const g of roster()) {
      if(!g.people&&!foreign(g.id))continue;
      const [a,b]=point(world.cells[g.id]), dist=(a-x)**2+(b-y)**2;
      if(dist<limit){limit=dist;closest=g.id}
    }
    if(closest!==null) return closest;
    if(pos.x<0||pos.y<0||pos.x>360||pos.y>180)return;
    return world.cells.reduce((a,b)=>sim.distance(pos,a)<sim.distance(pos,b)?a:b).id;
  }
  canvas.onpointerdown=e=>{
    if(!world) return;
    canvas.setPointerCapture(e.pointerId);drag={x:e.offsetX,y:e.offsetY,cx,cy,moved:false};$('tip').hidden=true;
  };
  canvas.onpointermove=e=>{
    if(drag) {
      const dx=e.offsetX-drag.x,dy=e.offsetY-drag.y;
      if(Math.hypot(dx,dy)>4)drag.moved=true;
      if(drag.moved){cx=drag.cx-dx/scale;cy=drag.cy-dy/scale;draw()}
    } else if(e.pointerType==='mouse') {
      const id=hit(e.offsetX,e.offsetY), tip=$('tip');tip.hidden=id===undefined;
      if(id===undefined)return;
      const g=known(id);
      tip.textContent=foreign(id)?(g?.name??label(id))+' · '+(g?'Contacto':'Sin informe'):g?.people?g.name+' · '+stockDays(g)+' días'+(g.plan.drought?' · Sequía':''):label(id)+' · '+world.cells[id].resource;
      tip.style.left=clamp(e.offsetX+12,0,width-tip.offsetWidth)+'px';
      tip.style.top=Math.max(0,e.offsetY-38)+'px';
    }
  };
  canvas.onpointerleave=()=>$('tip').hidden=true;
  canvas.onpointercancel=()=>{drag=null};
  canvas.onpointerup=e=>{
    if(drag&&!drag.moved)select(hit(e.offsetX,e.offsetY));
    drag=null;
  };
  canvas.onwheel=e=>{e.preventDefault();zoomTo(e.deltaY>0?.8:1.25,e.offsetX,e.offsetY)};
  canvas.onkeydown=e=>{
    if(!world)return;
    if(e.key==='+'||e.key==='=')zoomTo(1.5);
    else if(e.key==='-')zoomTo(1/1.5);
    else if(['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault();cx+=60/scale*((e.key==='ArrowRight')-(e.key==='ArrowLeft'));
      cy+=60/scale*((e.key==='ArrowDown')-(e.key==='ArrowUp'));draw();
    }
  };
  $('minus').onclick=()=>zoomTo(1/1.5);
  $('plus').onclick=()=>zoomTo(1.5);
  $('home').onclick=()=>{zoom=1;draw()};
  $('layer').onchange=()=>{
    const dots='<span><i class="dot"></i>30 días o más</span><span><i class="dot warn"></i>Menos de 30</span>';
    $('key').innerHTML=[dots,dots+' · Tamaño según reserva',
      'Ocre · minerales y suelo / Verde · flora y fauna / Celeste · agua dulce',
      'Límites de simulación · Sin fronteras políticas',
      '<span><i class="dot wet"></i>Sin sequía</span><span><i class="dot dry"></i>En sequía</span>',
      'Violeta, exploración · Verde, selección · Ámbar, carga en viaje · Rombo, sin ruta',
      '<span><i class="dot"></i>Consejo</span><span><i class="dot wet"></i>Asamblea</span><span><i class="dot crown"></i>Jefatura</span>'][$('layer').selectedIndex];
    if(limited())$('key').textContent=$('layer').selectedIndex===5?'Verde · conexión local   Violeta · ruta descubierta   Ámbar · carga':'Punto · tu sociedad     □ Contacto conocido';
    if(world)setView(layerView());
    draw();
  };
  function select(id) {
    if(!world||!world.cells[id])return;
    selected=id;cx=world.cells[id].x;cy=world.cells[id].y;
    render();if(!busy)persist();
  }
  $('place').onchange=e=>{if(e.target.value!=='')select(Number(e.target.value))};
  $('lookup').onsubmit=e=>{e.preventDefault();select(Number($('cell').value)-1)};
  $('flows').onclick=$('info').onclick=e=>{
    if(e.target.hasAttribute('data-talk')&&!busy&&!blocked){pause();panel.open(doAction,Actores.active(world)?5:3)}
    if(e.target.dataset.id)select(+e.target.dataset.id);
  };
  function route(id,text) {
    const name=known(id)?.name??label(id);
    return '<button class="route" data-id="'+id+'">'+text+' '+name+' ↗</button>';
  }
  function nextHarvest(day) {
    const date=sim.dateAt(day);
    let first=day-date.getUTCDate()+1;
    for(let i=date.getUTCMonth()%3;i<3;i++)first=sim.next(first,'month');
    return sim.label(first);
  }
  function row(name,v){return '<div class="row"><span>'+name+'</span><b>'+v+'</b></div>'}
  function render() {
    const {groups,day,cells}=world, cell=cells[selected];
    $('date').textContent=sim.label(day);
    const active=groups.filter(g=>g.people);
    const traveling=world.trips.reduce((n,t)=>n+t.people,0);
    $('stats').innerHTML=[[active.length,'Grupos'],[groups.reduce((n,g)=>n+g.people,traveling),'Habitantes'],
      [active.filter(g=>stockDays(g)<30).length,'En alerta']].map(([n,t])=>'<div><strong>'+fmt(n)+'</strong>'+t+'</div>').join('');
    const move=world.trips[0]??world.moves[0];
    $('flows').innerHTML='<b>'+fmt(traveling)+'</b> en viaje · <b>'+active.filter(g=>g.plan.drought).length+
      '</b> grupos en sequía'+(move?route(move.to,world.trips.length?'En camino a':'Última llegada a'):'');
    const g=known(selected);
    $('areaLabel').textContent=limited()?'Situación local':'Panorama global';
    if(limited()){
      const current=gov.home(world);
      $('stats').innerHTML=[[current.people,'Habitantes'],[current.civic.support+' %','Apoyo'],[current.civic.treasury,'Tesoro']]
        .map(([n,t])=>'<div><strong>'+fmt(n)+'</strong>'+t+'</div>').join('');
      $('flows').innerHTML=route(current.id,'Tu sociedad ·');
    }
    panel.update(world,selected,busy||blocked);
    $('place').value=g?String(selected):'';
    if(document.activeElement!==$('cell')) $('cell').value=selected+1;
    const info=$('info');
    const expanded=info.querySelector('details')?.open;
    const focused=info.contains(document.activeElement)?document.activeElement:null;
    let html='';
    $('sections').hidden=!g||!!foreign(selected);
    if(foreign(selected)){
      const report=gov.home(world).econ.news[selected];
      html='<h3>'+(g?.name??label(selected))+'</h3><p>'+(report?report.days+' días de reserva al '+sim.label(report.day)+' · Informe recibido el '+sim.label(report.due):'Sin información local disponible.')+'</p>';
      const lane=gov.home(world).econ.routes.find(x=>x.id===selected);
      if(lane?.capacity)html+=row('Cupo propio / contraparte',lane.capacity+' / '+(4-lane.capacity));
      if(report?.quote)html+=row('Saco al '+sim.label(report.quote.day),report.quote.price+' '+report.quote.unit);
      if(g)html+='<button data-talk class="route">Negociar abastecimiento</button>';
      html+=route(world.game.active,'Volver a');
    }else if(g&&view==='trade'){
      const e=g.econ;
      html='<h3>Intercambio en especie</h3><div class="note">'+e.reason+'</div>'+
        row('Bienes de trueque',fmt(e.goods))+row('Comprometidos',fmt(e.held))+
        row('Bienes producidos / usados',fmt(e.made)+' / '+fmt(e.used))+
        row('Bienes cobrados / pagados',fmt(e.earned)+' / '+fmt(e.paid))+
        row('Raciones despachadas',fmt(e.sold))+row('Raciones recibidas',fmt(e.bought));
      for(const c of world.market.cargo.filter(c=>[c.from,c.to].includes(g.id)))
        html+=route(c.from===g.id?c.to:c.from,fmt(c.quantity-c.loss)+' netas · '+sim.label(c.due)+(c.from===g.id?' hacia':' desde'));
      html+='<h3>Contactos y rutas</h3><p>La cobertura corresponde al último informe recibido y puede haber cambiado.</p>';
      for(const r of e.routes){
        const news=e.news[r.id];
        if(r.inbox)html+=row('Revisión con '+known(r.id)?.name,r.inbox.due?'Respuesta en viaje hasta '+sim.label(r.inbox.due):'Resolver antes del '+sim.label(r.inbox.limit));
        if(r.outbox)html+=row('Propuesta enviada a '+known(r.id)?.name,sim.label(r.outbox.day));
        if(r.last)html+=row('Cupos · '+sim.label(r.last.day),r.last.result);
        if(r.capacity)html+=row((r.sea?'Costa':'Tierra')+' · '+sim.label(r.discovered),r.capacity+' de 4 plazas');
        html+=route(r.id,r.path.length===2?'1 tramo ·':(r.path.length-1)+' tramos ·')+
          '<div class="muted">'+(g.politics.bans[r.id]>day?'Suspendida hasta '+sim.label(g.politics.bans[r.id]):
          news?news.days+' días al '+sim.label(news.day)+' · recibido el '+sim.label(news.due):'Sin informe')+'</div>';
      }
    }else if(g&&view==='polity'){
      const p=g.politics,s=g.society;
      html='<h3>'+p.regime+'</h3>'+row('Dirigente',p.leader)+row('Prioridad',p.block)+
        row('Desde',sim.label(p.since))+row('Relevo previsto',sim.label(p.until))+
        row('Reserva protegida',p.reserve+' días')+row('Pactos / disputas',p.pacts+' / '+p.conflicts)+
        (g.region?.council&&Instituciones.royal(g)?'':'<p>Representación sobre 5 · familias '+p.seats[0]+', intercambio '+p.seats[1]+', reserva '+p.seats[2]+'.</p>');
      if(g.social&&world.game?.omni){
        const a=g.social.person;
        html+=row('Carácter',a.trait)+row('Casa',a.house)+row('Convicción de rendir cuentas',a.conviction+'/100');
        if(g.social.idea)html+=row('Adhesión al juramento',g.social.idea.convinced+' de 100');
        if(g.civic?.finance)html+=row('Patrimonio bancario',Credito.equity(g.civic.finance.bank)+' UM');
      }
      if(p.pact!==null)html+=route(p.pact,'Pacto vigente con');
      if(s.union!==g.id)html+=route(s.union,'Unión con');
      if(s.split!==null)html+=row('Separación',sim.label(s.split));
      if(s.parent!==null)html+=route(s.parent,'Grupo de origen ·');
      html+='<h3>Saberes · '+s.skills.length+'</h3>';
      if(s.project)html+='<div class="note">'+Sociedades.skill(s.project.id)+' · '+s.project.cycles+' de 2 prácticas. Luego se requiere una prueba local.</div>';
      html+='<p>'+s.skills.map(Sociedades.skill).join('<br>')+'</p><h3>Últimos relevos</h3>'+
        (p.leaders.map(l=>row(l.leader,sim.label(l.to))).join('')||'<p>Todavía no hubo relevos.</p>');
    }else if(g) {
      const days=stockDays(g), plan=g.plan;
      html+=g.people?'<div class="metric '+(days<30?'risk':'')+'">'+(plan.drought?'<span class="badge">Sequía</span>':'')+'<strong>'+days+' días</strong> de reserva'+
        '<div class="bar"><div style="width:'+Math.min(100,days)+'%"></div></div></div>':'<p>Sin habitantes desde '+sim.label(g.abandoned)+'.</p>';
      html+=row('Población',fmt(g.people))+row('Raciones disponibles',fmt(g.stock))+
        row('Alimento diario',fmt(plan.daily))+row('Demanda diaria',fmt(g.people));
      if(g.people) {
        html+=row('Cultivo pendiente',fmt(g.crop))+row('Próxima cosecha',nextHarvest(day));
        if(g.harvest)html+=row('Última cosecha',fmt(g.harvest.food)+' raciones');
        if(g.lastMonth)html+=row('Faltante del mes anterior',fmt(g.lastMonth.gap));
      }
      const out=g.lastDeparture,inc=g.lastArrival;
      if(out)html+=route(out.to,sim.label(out.day)+' · Salieron '+fmt(out.people)+' hacia');
      if(inc)html+=route(inc.from,sim.label(inc.arrival)+' · Llegaron '+fmt(inc.people)+' desde');
      const reason=plan.days<30?'intensificó la producción':plan.days>75?'liberó tiempo para otras tareas':'mantuvo el esfuerzo habitual';
      if(g.people)html+='<h3>Decisión local</h3><div class="note">Con '+plan.days+' días de reserva al evaluar el trabajo, la comunidad '+reason+'. Destina el '+plan.effort+' % de sus jornadas al alimento.'+(plan.drought?' La sequía reduce el agua de riego y el alimento diario.':'')+'</div>';
      html+='<details '+(expanded?'open':'')+'><summary>Balance e historial</summary>'+
        row('Inicio',sim.label(g.founded))+row('Población inicial',fmt(g.initialPeople))+
        row('Menores / adultos / mayores',[g.children,g.adults,g.elders].map(fmt).join(' / '))+
        row('Nacimientos / muertes',fmt(g.births)+' / '+fmt(g.deaths))+
        row('Llegadas / salidas',fmt(g.immigrants)+' / '+fmt(g.emigrants))+
        row('Trabajo en alimento',fmt(plan.workers))+row('Agua usada por día',fmt(plan.used))+
        row('Reserva inicial',fmt(g.initial))+row('Producción acumulada',fmt(g.produced))+
        row('Raciones recibidas',fmt(g.received))+row('Raciones enviadas',fmt(g.sent))+
        row('Comercio recibido',fmt(g.econ.bought))+row('Comercio enviado',fmt(g.econ.sold))+
        row('Consumo acumulado',fmt(g.consumed))+row('Demanda sin cubrir',fmt(g.missing))+
        row('Rendimiento base',g.yieldBase)+row('Ajuste estacional',plan.climate)+row('Variación de lluvias',plan.rain)+
        '<p>Últimas decisiones · jornadas para alimento</p>'+g.history.map(p=>row(sim.label(p.day),p.effort+' %')).join('')+'</details>';
    } else html+='<p>Territorio sin asentamiento.</p>';
    if(g?.region&&!foreign(g.id)){
      html+=Regiones.land(world,g);
      if(g.region.council){
        html+=row('Competencia de reserva',Instituciones.authority(g))+row('Control efectivo',Instituciones.effective(g))+
          row('Norma de fondo / aplicación',g.region.council.law+' / '+g.politics.reserve+' días');
        for(const x of g.region.council.log.slice(0,3))html+=row(sim.label(x.day),x.text);
      }
      if(g.region.bridge){
        const b=g.region.bridge;
        html+=row('Puente',b.opened?'Habilitado':'Cerrado');
        if(!limited()||!b.order||b.receipts.length===2)
          html+=row('Fondo / proveedor / jornales',[b.funds[0]+b.funds[1],b.provider,b.wages].join(' / '));
        else html+=row('Constancias recibidas',b.receipts.length+' / 2');
      }
      if(g.region.fx){
        const f=g.region.fx;
        html+=row('Gremio · caja / garantía',f.cash+' / '+f.held+' UM');
        if(!limited()&&f.pending?.shipped)html+=row('Despacho aún sin aviso',f.pending.shipped+' raciones');
        if(!limited())for(const [id,a] of Object.entries(f.accounts))
          html+=row('Divisas · '+known(+id)?.name,a.reserve+' en reserva · '+a.seller+' del vendedor');
      }
      if(g.region.office)html+=row('Oficina comercial',Historia.closed(g)?g.region.office.done*20+' % reconstruido':'Abierta');
      if(g.civic?.plaza)html+=row('En el molino',g.civic.plaza.store+' sacos');
      for(const t of g.region.traditions.slice(0,3))html+=row(Historia.interpretations[t.school],t.living?'Vigente':'Interrumpida');
    }
    const incoming=world.trips.find(t=>t.to===selected);
    if(incoming&&(!foreign(incoming.from)||!foreign(incoming.to))) html+='<p>Se esperan '+fmt(incoming.people)+' personas el '+sim.label(incoming.arrival)+' Quedan '+fmt(incoming.stock)+' raciones en viaje.</p>'+route(incoming.from,'Origen ·');
    html+='<h3>'+label(selected)+'</h3>'+row(cell.land?'Tierra · recurso':'Agua · recurso',foreign(selected)?'Sin informe':cell.resource)+
      '<div class="muted">Vecinos</div><div class="neighbors">'+cell.neighbors.map(n=>'<button data-id="'+n+'">'+(n+1)+'</button>').join('')+'</div>';
    info.innerHTML=html;
    if(focused) info.querySelector(focused.dataset.id?'button[data-id="'+focused.dataset.id+'"]':'summary')?.focus({preventScroll:true});
    $('seedLabel').textContent=(branch?'Rama · '+branch.name+' · ':'')+(world.era?'MVP 4':world.game?'Partida anterior':'Observador')+' · Semilla '+world.seed+' · '+fmt(cells.length)+' territorios'+(world.stress?' · Sequía inicial':'');
    draw();
  }
  function layerView(){
    return ['base','base','base','base','base','trade','polity'][$('layer').selectedIndex];
  }
  function setView(name){
    view=name;
    for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===name));
    render();
  }
  for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>setView(b.dataset.view);
  function pause(){running=false;controls()}
  function halt(message){
    busy=false;blocked=true;pause();
    $('save').textContent=message;
    if(applyingTrial)finishTrial(message);
  }
  function persist(){
    if(blocked)return;
    if(!db){$('save').textContent='Solo en memoria · exportá tu partida';return}
    let pending;
    try{pending=lab.pack(lab.checkpoint(world,selected))}
    catch(err){halt(err.message);return}
    $('save').textContent='Guardando…';
    saving=saving.then(async()=>{
      if(blocked)return;
      revision=await lab.write(db,slot,revision,await pending);
      $('save').textContent='Avance guardado';
    }).catch(err=>halt(err.message));
  }
  function receive(data,save=true){
    const former=world?.game?.active,wasLimited=limited();
    if(data.error){busy=false;pause();$('save').textContent=data.error;return}
    if(data.cells) {
      world=data;oldLayers=null;zoom=1;
      if(!world.cells[selected])selected=world.era?.target??world.focus;
      $('cell').max=world.cells.length;
    }else Object.assign(world,data);
    if(world.game?.pending)running=false;
    if(world.era&&data.cells&&['islands','exchange','quotas'].includes(world.era.scenario))$('layer').selectedIndex=5;
    if(world.game&&!data.cells&&former!==world.game.active)selected=world.game.active;
    if(limited()&&!known(selected))selected=world.game.active;
    const choices=roster();
    if(data.cells||former!==world.game?.active||wasLimited!==limited()||$('place').options.length!==choices.length+1)
      $('place').replaceChildren(new Option('Elegir comunidad…',''),...choices.map(g=>new Option(g.name,g.id)));
    busy=false;controls();
    $('layer').options[2].disabled=!!limited();
    if(limited()&&$('layer').selectedIndex===2)$('layer').selectedIndex=0;
    if(data.cells||wasLimited!==limited())$('layer').onchange();else render();
    if(world.game?.pending&&!$('council').open&&!document.querySelector('dialog[open]'))openGovernment();
    if(save)persist();
    if(applyingTrial)finishTrial();
  }
  function start(options,save=true,message=''){
    running=false;busy=true;controls();worker?.terminate();selected=options.selected;
    fallback=false;
    function ready(data){
      receive(data,save);
      if(message&&!blocked)$('save').textContent=message;
    }
    function local(){
      fallback=true;
      try{
        if(options.point)return ready(lab.restore(options.point,coasts));
        const state=sim.create(options.seed,coasts,options.large,options.stress);
        if(options.mode)gov.start(state,options.mode,options.actor,undefined,options.strict);
        Historia.configure(state,options.scenario);
        state.anchor=options.anchor;
        ready(sim.advance(state,options.day));
      }catch(err){halt(err.message)}
    }
    if(location.protocol==='file:'||!window.Worker)return local();
    try{
      worker=new Worker(workerURL);
      let initialized=false;
      worker.onmessage=e=>{
        if(e.data.rejected){busy=false;controls();if(applyingTrial)finishTrial(e.data.error);else panel.error(e.data.error);return}
        if(e.data.error){worker.terminate();fallback=true;halt(e.data.error);return}
        if(initialized)receive(e.data);else ready(e.data);
        initialized=true;
      };
      worker.onerror=()=>{
        worker.terminate();
        if(!initialized)return local();
        fallback=true;busy=false;pause();$('save').textContent='Cálculo local activado';
        if(applyingTrial)finishTrial('No se pudo aplicar la intervención. Volvé a intentar.');
      };
      worker.postMessage({...options,start:true,trial:!!branch});
    }catch{local()}
  }
  function step(unit,years=0){
    if(busy||blocked||world.game?.pending)return;
    const target=sim.next(world.day,unit,world.anchor);
    if(!Number.isFinite(+sim.dateAt(target))){
      pause();$('save').textContent='Fecha fuera del calendario del navegador.';return;
    }
    busy=true;controls();
    if(fallback){
      try{for(let n=0;n<(years||1)&&!world.game?.pending;n++)sim.step(world,unit);receive(lab.state(world))}
      catch(err){halt(err.message)}
    }else worker.postMessage({unit,years});
  }
  function controls(){
    $('layer').disabled=!world;
    const pending=!!world?.game?.pending;
    $('oneDay').disabled=$('turn').disabled=busy||blocked||pending;
    $('play').disabled=pending||blocked||!world||(busy&&!running);
    $('play').textContent=running?'Ⅱ':'▶';
    $('play').setAttribute('aria-label',running?'Pausar':'Reproducir');
    $('status').textContent=running?'En marcha':busy?'Calculando…':'En pausa';
    for(const b of document.querySelectorAll('[data-step]'))b.disabled=pending||blocked||busy||running;
    for(const b of document.querySelectorAll('nav button'))b.disabled=busy||!world;
    $('new').disabled=!!branch||busy||blocked||!world;
    $('accelerate').disabled=blocked||pending;
    $('lab').hidden=!!limited();
    $('govern').disabled=$('officeButton').disabled=!!branch&&(!world?.game||world.game.ended)||busy||blocked||!world;
  }
  $('play').onclick=()=>{running=!running;controls()};
  setInterval(()=>{if(running&&!busy)step($('speed').value)},1000);
  document.onvisibilitychange=()=>{if(document.hidden)pause()};
  for(const b of document.querySelectorAll('[data-step]'))b.onclick=()=>step(b.dataset.step);
  let candidates;
  $('scenario').replaceChildren(...Object.entries(Historia.scenarios).map(([id,data])=>new Option(data[0],id)));
  function scene(){
    const [title,index,desc]=Historia.scenarios[$('scenario').value];
    $('setting').textContent=desc+' Escenario sintético.';
    const [period,comparison,source,url]=Historia.context($('scenario').value);
    $('period').textContent=period;
    $('comparison').textContent=comparison;
    $('reference').textContent=source+' ↗';
    $('reference').href=url;
    $('climate').disabled=$('scenario').value!=='world';
    if($('climate').disabled)$('climate').value='base';
    if($('mode').value&&index>=0){$('society').selectedIndex=index;preview()}
  }
  function preview(){
    const g=candidates.groups.find(g=>g.id===+$('society').value);
    $('preview').textContent=g?g.politics.regime+' · '+fmt(g.people)+' habitantes · '+stockDays(g)+' días de reserva · '+g.econ.routes.length+' contactos':'';
  }
  function choose(){
    const mode=$('mode').value;
    $('strictField').hidden=mode!=='campaign';
    $('modeDescription').textContent=mode==='campaign'?'Una civilización, información local y continuidad al cambiar de gobernante.':mode==='sandbox'?'Cambiá de sociedad entre turnos y alterná información local o completa.':'Observá el mundo sin intervenir.';
    $('societyField').hidden=$('preview').hidden=!mode;
    if(!mode)return;
    const seed=+$('seed').value,large=$('size').value==='large';
    if(!candidates||candidates.seed!==seed||candidates.large!==large){
      const index=Math.max(0,$('society').selectedIndex);
      candidates=sim.create(seed,coasts,large);
      $('society').replaceChildren(...candidates.groups.map(g=>new Option(g.name,g.id)));
      $('society').selectedIndex=Math.min(index,candidates.groups.length-1);
    }
    preview();
  }
  function setup(mode){
    if(branch)return;
    pause();$('seed').value=world.seed;$('size').value=world.large?'large':'base';
    $('climate').value=world.stress?'dry':'base';$('mode').value=mode;$('strict').checked=false;
    $('scenario').value=world.era?.scenario??'world';
    choose();scene();
    if(mode&&$('scenario').value==='world'){$('society').value=candidates.groups.some(g=>g.id===selected)?selected:candidates.focus;preview()}
    $('setup').showModal();
  }
  $('seed').onchange=$('size').onchange=choose;
  $('scenario').onchange=$('mode').onchange=()=>{choose();scene()};
  $('society').onchange=preview;
  $('new').onclick=()=>setup(world.game?'campaign':'');
  $('restart').onsubmit=e=>{
    e.preventDefault();choose();$('setup').close();
    const mode=$('mode').value,actor=mode?+$('society').value:undefined;
    start({scenario:$('scenario').value,seed:+$('seed').value,large:$('size').value==='large',stress:$('climate').value==='dry',day:0,mode,actor,strict:mode==='campaign'&&$('strict').checked,selected:actor});
  };
  $('about').onclick=()=>{pause();$('help').showModal()};
  for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
  new ResizeObserver(resize).observe($('surface'));
  $('layer').onchange();

  // Las consultas históricas y comparaciones usan otro mundo, sin escribir en la partida.
  function independent(options){
    if(!window.Worker||location.protocol==='file:'){
      if(options.book)return Promise.resolve(Enciclopedia.consult(options.book,coasts,options.day,!!branch));
      if(options.before!==undefined)return Promise.resolve(gov.beforeDecision(options.history,coasts,options.before,!!branch));
      if(options.history)return Promise.resolve(gov.replay(options.history,coasts,options.day,!!branch));
      if(options.paired)return Promise.resolve(lab.paired(options.paired,coasts));
      if(options.experiment)return Promise.resolve(lab.run(options,coasts));
      if(options.point)return Promise.resolve(lab.restore(options.point,coasts,true));
      const state=sim.create(options.seed,coasts,options.large,options.stress);
      Historia.configure(state,options.scenario);
      return Promise.resolve(sim.advance(state,options.day));
    }
    return new Promise((resolve,reject)=>{
      const job=new Worker(workerURL);
      job.onerror=()=>{job.terminate();reject(Error('No se pudo calcular la corrida'))};
      job.onmessage=({data})=>{
        job.terminate();
        if(data.error)reject(Error(data.error));else resolve(data.result??data);
      };
      job.postMessage({...options,start:true,trial:!!branch&&!!(options.history||options.book)});
    });
  }
  const profile=()=>({seed:world.seed,stress:world.stress,large:world.large,scenario:world.era?.scenario});
  let historical;
  function showHistory(w){
    historical=w;
    const g=w.groups.find(g=>g.id===(limited()?w.game.active:selected)),all=!limited()&&$('scope').selectedIndex===1;
    const log=all?w.journal:g?.log??[];
    $('stamp').textContent=sim.label(w.day)+' · '+(all?fmt(lab.metrics(w).people)+' habitantes':
      g?g.name+' · '+fmt(g.people)+' personas · '+fmt(g.stock)+' raciones · '+g.politics.leader:'Sin asentamiento en esta fecha');
    $('events').replaceChildren();
    for(const event of log){
      const b=document.createElement('button'),place=w.groups.find(g=>g.id===event.id);
      b.className='event';
      const head=document.createElement('strong');
      head.textContent=sim.label(event.day)+' · '+event.kind+' · '+place.name;
      b.append(head,panel.display(event.text));
      b.onclick=()=>{$('timeline').close();select(event.id)};
      $('events').append(b);
    }
    if(!log.length)$('events').textContent='No hay hechos registrados en este corte.';
  }
  let book,reading=false,request=0;
  const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function bookButton(text,run){
    const b=document.createElement('button');
    b.textContent=text;b.className='event';b.onclick=run;
    $('events').append(b);
    return b;
  }
  function browse(offset=0){
    if(!book)return;
    const query=normalize($('bookQuery').value.trim()),kind=$('bookKind').value;
    const all=!book.local&&$('scope').selectedIndex===1;
    const rows=book.rows.filter(r=>(all||r.id===(book.local?book.active:selected))&&(!kind||r.kind===kind)&&
      (!query||normalize([r.place,r.title,r.source,r.kind].join(' ')).includes(query)));
    const box=$('events'),page=30;
    box.replaceChildren();box.scrollTop=0;
    $('stamp').textContent=sim.label(book.day)+' · '+(book.local?'Perspectiva local':'Visión completa')+' · '+
      (rows.length?(offset+1)+'–'+Math.min(rows.length,offset+page)+' de '+fmt(rows.length)+' fichas':'Sin coincidencias');
    const name=r=>sim.label(r.day)+' · '+r.place+' · '+r.kind;
    function card(row,trail=[]){
      box.replaceChildren();box.scrollTop=0;
      const back=bookButton('← Volver a los resultados',()=>browse(offset));
      if(trail.length)bookButton('← Ficha anterior',()=>card(trail.at(-1),trail.slice(0,-1)));
      const head=document.createElement('h3'),body=document.createElement('p');
      head.textContent=row.title;body.textContent=name(row)+' · '+row.source;
      box.append(head,body);
      for(const [title,links] of [['Fuentes y participantes',row.links.map(k=>book.byKey.get(k))],
        ['Registros derivados',book.children.get(row.key)??[]]]){
        if(!links.length)continue;
        const h=document.createElement('strong');h.textContent=title;box.append(h);
        for(const r of links)bookButton(name(r)+' · '+r.title,()=>card(r,[...trail,row]));
      }
      back.focus({preventScroll:true});
    }
    if(offset)bookButton('← Anteriores',()=>browse(offset-page));
    for(const r of rows.slice(offset,offset+page)){
      const b=bookButton(r.title,()=>card(r)),h=document.createElement('strong');
      h.textContent=name(r);b.prepend(h);
    }
    if(offset+page<rows.length)bookButton('Siguientes →',()=>browse(offset+page));
  }
  function openBook(result){
    book=result;
    book.byKey=new Map(book.rows.map(r=>[r.key,r]));
    book.children=new Map();
    for(const r of book.rows)for(const key of r.links){
      if(!book.children.has(key))book.children.set(key,[]);
      book.children.get(key).push(r);
    }
    const kind=$('bookKind'),old=kind.value;
    const types=[...new Set(book.rows.map(r=>r.kind))].sort();
    kind.replaceChildren(new Option('Todas las fichas',''),...types.map(t=>new Option(t,t)));
    kind.value=types.includes(old)?old:'';
    $('scope').disabled=book.local;
    if(book.local)$('scope').selectedIndex=0;
    browse();
  }
  function clearHistory(){
    request++;book=null;historical=null;
    $('inspect').disabled=false;$('events').replaceChildren();
    $('stamp').textContent='Consultar al '+sim.label(+$('past').value);
  }
  function modeBook(value){
    reading=value;clearHistory();
    $('catalog').hidden=!value;
    $('journalMode').setAttribute('aria-pressed',String(!value));
    $('bookMode').setAttribute('aria-pressed',String(value));
    $('scope').disabled=!!limited();
  }
  $('chronicle').onclick=()=>{
    pause();$('past').max=world.day;$('past').value=world.day;
    $('scope').selectedIndex=limited()||world.groups.some(g=>g.id===selected)?0:1;
    $('bookQuery').value='';$('bookKind').replaceChildren();
    modeBook(false);showHistory(world);$('timeline').showModal();
  };
  $('timeline').onclose=clearHistory;
  $('scope').onchange=()=>{if(reading)browse();else if(historical)showHistory(historical)};
  $('bookQuery').oninput=$('bookKind').onchange=()=>browse();
  $('past').oninput=clearHistory;
  async function consultHistory(){
    clearHistory();
    const day=+$('past').value,ticket=request,source={...profile(),game:world.game,day:world.day};
    $('inspect').disabled=true;$('stamp').textContent='Reconstruyendo…';
    try{
      if(reading){
        const result=await independent({day,book:source});
        if(ticket===request)openBook(result);
      }else{
        const w=day===world.day?world:await independent({...profile(),day,history:world.game?source:null});
        if(ticket===request)showHistory(w);
      }
    }catch(err){if(ticket===request)$('stamp').textContent=err.message}
    finally{if(ticket===request)$('inspect').disabled=false}
  }
  $('inspect').onclick=consultHistory;
  $('bookMode').onclick=()=>{modeBook(true);return consultHistory()};
  $('journalMode').onclick=()=>{modeBook(false);return consultHistory()};
  const metrics={contacts:'Rutas descubiertas',people:'Población',groups:'Grupos activos',created:'Fundaciones',empty:'Abandonos',polities:'Entidades políticas',
    largest:'Máximo de territorios por entidad',splits:'Separaciones',deals:'Envíos',delivered:'Raciones recibidas',lost:'Merma de transporte',
    missing:'Demanda sin cubrir',goods:'Bienes de trueque',gini:'Gini de bienes por habitante entre grupos',
    terms:'Mandatos cerrados',termYears:'Duración media en años',pacts:'Pactos',disputes:'Disputas',skills:'Saberes distintos',
    shared:'Aprendizajes por contacto',ms:'Tiempo de cálculo en ms'};
  function showMetrics(list){
    const table=document.createElement('table'),header=table.createTHead().insertRow();
    for(const name of ['Indicador',...list.map(x=>x.title)])header.insertCell().textContent=name;
    const body=table.createTBody();
    for(const [key,name] of Object.entries(metrics)){
      if(list[0][key]===undefined)continue;
      const row=body.insertRow();row.insertCell().textContent=name;
      for(const item of list)row.insertCell().textContent=item[key]===null?'—':fmt(item[key]);
    }
    $('results').replaceChildren(table);
  }
  $('lab').onclick=()=>{
    if(limited())return;
    pause();$('otherSeed').value=world.seed;$('otherClimate').value=world.stress?'base':'dry';
    $('profile').textContent='Semilla '+world.seed+' · '+(world.large?'Escala ampliada':'Escala base')+' · '+
      (world.stress?'Sequía inicial':'Clima natural')+'. Comparar conserva tu partida. Avanzar suma el horizonte elegido a la fecha actual.';
    const current=lab.metrics(world);
    $('progress').textContent=current.errors.join(' · ')||'Balances conciliados al '+sim.label(world.day);
    showMetrics([{...current,title:'Actual'}]);$('research').showModal();
  };
  $('accelerate').onclick=()=>{$('research').close();step('year',+$('horizon').value)};
  $('compare').onclick=async()=>{
    if(!$('otherSeed').reportValidity())return;
    const years=+$('horizon').value,a={...profile(),experiment:true,years};
    const b={...a,seed:+$('otherSeed').value,stress:$('otherClimate').value==='dry'};
    $('compare').disabled=true;$('accelerate').disabled=true;
    try{
      const list=[];
      for(const options of [a,b]){
        $('progress').textContent='Calculando mundo '+(list.length+1)+' de 2…';
        const r=await independent(options);
        list.push({...r,title:String(r.seed)+(options.stress?' · sequía':' · natural')});
      }
      showMetrics(list);
      const errors=list.flatMap(r=>r.checks.flatMap(c=>c.errors));
      $('progress').textContent=errors.join(' · ')||'Balances conciliados en ambos mundos · '+fmt(years)+' años';
    }catch(err){$('progress').textContent=err.message}
    finally{$('compare').disabled=false;$('accelerate').disabled=blocked}
  };
  const describe=point=>(point.world.game?.mode==='campaign'?'Campaña · ':point.world.game?'Sandbox · ':'Observador · ')+sim.label(point.world.day)+' · Semilla '+point.world.seed+
    (point.world.large?' · Ampliada':' · Base')+(point.world.stress?' · Sequía':'');
  // El editor trabaja sobre el mismo mundo y el mismo autoguardado que el gobierno de la rama.
  let applyingTrial=false;
  function trialLabel(action){
    const {id,amount}=action.value;
    const title={food:'ajuste externo de '+amount+' raciones',reserve:'reserva de '+amount+' días',
      levy:'tributo de '+amount,stopTax:'suspender tributo',care:'atención comunitaria'};
    return (gov.find(world,id)?.name??label(id))+' · '+title[action.type.slice(4)];
  }
  function trialState(){
    if(!branch||!world.game)return;
    const g=gov.find(world,+$('trialSociety').value);
    if(!g)return;
    const c=g.civic;
    $('trialState').textContent=fmt(g.people)+' habitantes · '+fmt(g.stock)+' raciones · '+g.politics.reserve+
      ' días de protección · '+fmt(gov.available(g))+' bienes libres · tesoro '+fmt(c?.treasury??0)+
      ' · sesiones usadas '+(c?.sessions??0)+' de '+gov.capacity(g)+(c?.care?' · atención activa':'');
    const recent=world.game.actions.filter(a=>gov.intervention(a.type)).slice(-12).reverse();
    $('trialLog').textContent=recent.map(a=>sim.label(a.day)+' · '+trialLabel(a)).join('\n')||'Sin intervenciones.';
  }
  function trialOptions(){
    const type=$('trialKind').value;
    $('foodField').hidden=type!=='food';
    $('policyField').hidden=!['levy','reserve'].includes(type);
    const opts=type==='levy'?[1,2,3]:[35,55,75];
    $('trialPolicy').replaceChildren(...opts.map(n=>new Option(n+(type==='levy'?(n===1?' bien':' bienes'):' días'),n)));
    $('trialReason').textContent=type==='food'?'Es una variación externa registrada. No es cosecha ni comercio. No usa sesiones.':
      'Usa una sesión de esta sociedad. Su consejo puede rechazar la medida.';
    $('trialStatus').textContent='';
  }
  function trialSetup(){
    const box=$('trialPanel');
    box.open=false;box.hidden=!branch||!world.game||world.game.ended||gov.restricted(world)||world.game.exile||!!world.game.pending;
    $('trialSociety').replaceChildren();$('trialState').textContent=$('trialLog').textContent=$('trialStatus').textContent='';
    if(box.hidden)return;
    $('trialSociety').replaceChildren(...world.groups.filter(g=>g.people).map(g=>new Option(g.name,g.id)));
    $('trialSociety').value=String(world.game.active);
    $('trialKind').value='reserve';$('trialFood').value='';
    $('trialApply').disabled=blocked;
    trialOptions();trialState();
  }
  $('trialSociety').onchange=()=>{trialState();$('trialStatus').textContent=''};
  $('trialKind').onchange=trialOptions;
  $('trialApply').onclick=()=>{
    if(!branch||$('trialPanel').hidden||busy||blocked||changing||!$('library').open)return;
    const type=$('trialKind').value;
    const amount=type==='food'?Number($('trialFood').value):['levy','reserve'].includes(type)?Number($('trialPolicy').value):null;
    applyingTrial=changing=true;$('library').inert=true;
    $('trialStatus').textContent='Aplicando en la rama…';
    doAction('lab.'+type,{id:+$('trialSociety').value,amount});
  };
  async function finishTrial(error){
    if(!applyingTrial)return;
    applyingTrial=false;
    try{
      if(error){$('trialStatus').textContent=error;return}
      await saving;
      if(blocked){$('trialStatus').textContent=$('save').textContent;return}
      const a=world.game.actions.at(-1),g=gov.find(world,a.value.id);
      $('trialStatus').textContent=g.name+' · '+(a.type==='lab.food'?g.log[0].text:g.civic.last);
      $('trialFood').value='';
      trialState();decisionPicker();await slots();
    }catch(err){$('trialStatus').textContent=err.message}
    finally{changing=false;$('library').inert=false}
  }
  const decisionNames={
    levy:'Recaudar',stopTax:'Suspender cobro',reserve:'Reserva de alimentos',cabinet:'Cambiar gabinete',
    delegate:'Delegar',audit:'Auditar',canal:'Construir canal',school:'Taller',care:'Atención comunitaria',
    coin:'Mercado monetario',subsidy:'Subsidio',offer:'Oferta comercial',priority:'Prioridad del mandato',
    choose:'Sucesión',continue:'Retomar gobierno',reply:'Responder oferta',ratify:'Ratificar acuerdo',
    petition:'Pedir revisión',file:'Abrir Siracusa',probe:'Investigar en Siracusa',upgrade:'Activar instituciones',
    era:'Activar escenario',vision:'Cambiar información',switch:'Cambiar sociedad',
    emergency:'Delegar por emergencia',insistReserve:'Retener el poder',reviewReserve:'Impugnar la orden',
    reformReserve:'Reformar la reserva',institutions:'Activar consejo',explore:'Explorar',sail:'Navegación',
    acceptQuota:'Aceptar cupos',rejectQuota:'Rechazar cupos',protocol:'Protocolo de cupos',reciprocity:'Reciprocidad',
    treaty:'Proponer tratado',inquire:'Consultar',publish:'Publicar',oath:'Juramento',teach:'Transmitir práctica',
    archive:'Archivar',interpret:'Interpretar tradición',combine:'Combinar tradiciones',authority:'Autoridad local',
    pauseOffice:'Suspender oficina',rush:'Acelerar obra',stay:'Suspender giro',vote:'Pedir votación',
    insist:'Insistir con el giro',inspect:'Inspeccionar',ratifyBridge:'Ratificar obra',returnFunds:'Reclamar fondos',
    bank:'Abrir banco',bond:'Emitir deuda',tradeBond:'Negociar título',collect:'Cobrar',withdraw:'Retirar fondos',repay:'Pagar deuda',
    exempt:'Eximir',profitTax:'Gravar ganancias',loss:'Reconocer pérdida',charter:'Carta',
    prices:'Cambiar precios',workout:'Reestructurar',capital:'Aportar capital',liquidity:'Prestar al banco',
    issue:'Emitir',renew:'Renovar crédito',quote:'Cotizar',buy:'Comprar',direct:'Giro directo',export:'Exportar'
  };
  function orderTitle(a){
    if(gov.intervention(a.type))return trialLabel(a);
    if(a.type==='resolveFile')return 'Siracusa · '+Expediente.choices[a.value];
    const title=decisionNames[a.type.replace(/^region\./,'')]??'Decisión de gobierno';
    return a.type==='reserve'?title+' · '+a.value+' días':title;
  }
  function decisionPicker(){
    const days=new Map();
    for(const a of world.game?.actions??[]){
      if(!gov.recoverable(a))continue;
      if(!days.has(a.day))days.set(a.day,[]);
      days.get(a.day).push(a);
    }
    $('rewind').open=false;
    $('rewind').hidden=!days.size;
    $('noOrders').hidden=!!days.size||!world.game;
    const date=$('decisionDate'),order=$('decisionOrder');
    date.replaceChildren(...Array.from(days.keys()).reverse().map(d=>new Option(sim.label(d),d)));
    date.onchange=()=>{
      const choices=days.get(+date.value)??[];
      order.replaceChildren(...choices.map((a,i)=>new Option((i+1)+' · '+orderTitle(a),a.sequence)));
      $('forkBefore').disabled=!choices.length||blocked;
    };
    date.onchange();
  }
  function enterSlot(id,item,point){
    if(item.branch&&gov.restricted(world))return;
    slot=id;branch=item.branch;revision=item.revision;
    $('saves').textContent=branch?'Partidas · Rama':'Partidas';
    $('branchName').value='';
    $('library').close();
    start({point,selected:point.selected},false,branch?'Rama · '+branch.name:'Partida principal');
  }
  async function createBranch(sibling,source){
    if(blocked||!db||busy||changing||gov.restricted(world))return;
    changing=true;
    $('library').inert=true;
    try{
      await saving;
      if(blocked)return;
      const parent=source?.id??(sibling?branch.parent:slot);
      if(!$('branchName').value.trim())throw Error('Elegí un nombre para la rama.');
      let origin=source?.raw;
      if(source?.before!==undefined){
        const before=source.before,action=world.game?.actions[before];
        if(!action||action.day!==source.day)throw Error('Elegí una orden de la fecha seleccionada.');
        $('notice').textContent='Reconstruyendo la partida anterior a la orden…';
        const {mode,origin:initial,modern,strict,ended,actions}=world.game;
        const history={...profile(),day:world.day,game:{mode,origin:initial,modern,strict,ended,actions:actions.slice(0,before+1)}};
        const past=await independent({history,before});
        origin=await lab.pack(lab.checkpoint(past,past.game.active));
      }
      origin??=sibling?branch.origin:await packed();
      const copy=await lab.fork(db,parent,$('branchName').value,origin);
      enterSlot(copy.id,copy,copy.point);
    }catch(err){$('notice').textContent=err.message}
    finally{changing=false;$('library').inert=false}
  }
  $('forkBefore').onclick=()=>createBranch(false,{before:+$('decisionOrder').value,day:+$('decisionDate').value});
  $('fork').onclick=()=>createBranch(false);
  $('sibling').onclick=()=>createBranch(true);
  $('library').oncancel=e=>{if(changing)e.preventDefault()};
  const indicators={people:'Habitantes',goods:'Bienes',stock:'Raciones',support:'Apoyo en puntos',treasury:'Tesoro'};
  const peers=new Map();
  let comparison=0;
  function resetReport(){
    comparison++;
    $('pairReport').textContent='';
    const days=$('pairedDays'),valid=days.value!==''&&Number.isInteger(+days.value)&&+days.value>=0&&+days.value<=+days.max;
    $('pairedDate').textContent=valid?'Comparar al '+sim.label(branch.day+Number(days.value))+' · máximo '+days.max+(days.max==='1'?' día':' días'):
      'Ingresá entre 0 y '+days.max+' días enteros.';
    $('runPairs').disabled=!valid||blocked;
  }
  $('pairedDays').oninput=$('pairedIndicator').onchange=$('pairedCount').onchange=resetReport;
  $('pairedPeer').onchange=()=>{
    const other=peers.get($('pairedPeer').value);
    if(!other)return;
    const days=$('pairedDays');
    days.value=days.max=String(Math.min(world.day,other.day)-branch.day);
    resetReport();
  };
  function pairPicker(){
    const box=$('pairedPanel');box.hidden=!peers.size;box.open=false;
    if(box.hidden)return;
    $('pairedPeer').replaceChildren(...Array.from(peers,([id,p])=>new Option(p.name+' · '+sim.label(p.day),id)));
    const keys=world.game?Object.keys(indicators):['people','goods'];
    $('pairedIndicator').replaceChildren(...keys.map(k=>new Option(indicators[k],k)));
    $('pairedPeer').onchange();
  }
  function pairReport(result,name){
    const {n,mean,deviation,samples,indicator,target}=result;
    const status={ok:'presente',lost:'sin continuidad local',unavailable:'orden o control incompatible'};
    const lines=[indicators[indicator]+' al '+sim.label(target),'Diferencia = rama actual menos '+name];
    for(const p of samples){
      const values=p.delta===undefined?status[p.left]+' / '+status[p.right]:
        fmt(p.current)+' − '+fmt(p.other)+' = '+fmt(p.delta);
      lines.push('Semilla '+p.seed+' · '+values);
    }
    lines.push('Pares comparables '+n+' de '+samples.length);
    if(n)lines.push('Diferencia media '+fmt(mean));
    if(n>1)lines.push('Desvío estándar '+fmt(deviation));
    if(n<samples.length)lines.push('Los pares sin datos comparables se excluyen del cálculo.');
    lines.push('Resultados del modelo para estas órdenes. Otras decisiones pueden cambiar el resultado.');
    return lines.join('\n');
  }
  $('runPairs').onclick=async()=>{
    if(blocked||!branch||!$('library').open||$('runPairs').disabled)return;
    const request=++comparison,peer=$('pairedPeer').value;
    const days=$('pairedDays').value,metric=$('pairedIndicator').value,count=+$('pairedCount').value;
    const current={branch,world},valid=()=>request===comparison&&$('library').open&&world===current.world;
    $('runPairs').disabled=true;$('pairReport').textContent='Reproduciendo alternativas…';
    try{
      const item=await lab.read(db,peer);
      if(!valid())return;
      if(item.revision!==peers.get(peer).revision)throw Error('La otra rama cambió. Volvé a abrir Partidas.');
      const point=await lab.unpack(item.raw);
      const paired=await lab.pairedInput(current,{branch:item.branch,world:point.world},Number(days),metric,count);
      if(!valid())return;
      const result=await independent({paired});
      if(valid())$('pairReport').textContent=pairReport(result,item.branch.name);
    }catch(err){if(valid())$('pairReport').textContent=err.message}
    finally{if(valid())$('runPairs').disabled=false}
  };
  function branchRow(id,item,point,b){
    const other=item.branch;
    b.textContent=other?other.name+' · desde '+sim.label(other.day)+' → '+sim.label(point.world.day):
      'Volver a la principal · '+describe(point);
    b.onclick=()=>enterSlot(id,item,point);
    $('branchList').append(b);
    if(!branch||!other)return;
    const result=lab.compareBranches({branch,world},{branch:other,world:point.world});
    if(!result)return;
    peers.set(id,{name:other.name,day:point.world.day,revision:item.revision});
    const p=document.createElement('p');
    const pair=k=>fmt(result.current[k])+' / '+fmt(result.other[k]);
    p.textContent=result.reason||result.scope+' · actual / '+other.name+' · habitantes '+pair('people')+' · bienes '+pair('goods');
    if(result.capital){
      const {current:a,other:b}=result.capital;
      const desk=r=>r?r.holder+' · saldo '+r.balance+' · precio '+(r.price??'sin venta')+
        ' · cobro de hogares '+r.households+' · cuota '+fmt(r.units)+' · flujo externo '+r.flow:'Sin título';
      p.textContent+=' · Capitales en UM · actual '+desk(a)+' / '+other.name+' '+desk(b);
    }
    if(result.siracusa){
      const {current,other}=result.siracusa;
      p.textContent+=' · Siracusa · toneladas incumplidas '+current.breach+' / '+other.breach+
        ' · documentos recibidos '+current.documents+' / '+other.documents+
        ' · jornadas del escribiente '+current.work+' / '+other.work;
    }
    $('branchList').append(p);
  }
  async function slots(){
    comparison++;peers.clear();$('pairedPanel').hidden=true;
    $('slots').replaceChildren();
    $('branchList').replaceChildren();
    if(!db)return;
    const keys=await new Promise((resolve,reject)=>{
      const req=db.transaction('partidas').objectStore('partidas').getAllKeys();
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    for(const id of keys.reverse()){
      if(gov.restricted(world)&&id.startsWith('rama-'))continue;
      if(branch&&(id===slot||id.startsWith('copia-')))continue;
      const item=await lab.read(db,id);
      const raw=id==='auto'&&!branch?item.previous:item.raw;
      if(!raw)continue;
      const b=document.createElement('button');b.className='route';b.disabled=blocked;
      try{
        const point=await lab.unpack(raw);
        if(item.branch||id==='auto'&&branch){
          branchRow(id,item,point,b);continue;
        }
        b.textContent=(id==='auto'?'Anterior · ':'Cargar · ')+describe(point);
        b.onclick=()=>{$('library').close();start({point,selected:point.selected})};
        if(gov.restricted(world)||gov.restricted(point.world)){$('slots').append(b);continue}
        const fork=document.createElement('button');
        fork.textContent='Crear rama desde '+(id==='auto'?'el punto anterior':'esta copia');
        fork.onclick=()=>createBranch(false,{id,raw});fork.disabled=blocked;
        $('slots').append(b,fork);continue;
      }catch{b.disabled=true;b.textContent='Copia dañada · se conservó el original'}
      $('slots').append(b);
    }
    pairPicker();
  }
  $('saves').onclick=async()=>{
    pause();
    $('current').textContent=(branch?'Rama · '+branch.name+' · origen '+sim.label(branch.day):'Principal')+' · '+sim.label(world.day)+' · Semilla '+world.seed;
    $('notice').textContent=blocked?'Solo lectura. Recargá antes de continuar.':branch?
      'Para iniciar o importar una partida, volvé a la principal. Las ramas no se fusionan.':db?
      'Cargar o importar reemplaza el autoguardado principal. Las copias y las ramas se conservan.':'Almacenamiento local no disponible. Exportá antes de cerrar.';
    $('branches').hidden=!db||gov.restricted(world);
    if(gov.restricted(world))$('current').textContent+=' · Campaña estricta. Las ramas se habilitan al finalizar.';
    trialSetup();
    if(!$('branches').hidden)decisionPicker();
    $('sibling').hidden=!branch;
    $('manual').disabled=!db||blocked||!!branch;
    $('export').disabled=!!branch;
    $('import').disabled=blocked||!!branch;
    $('library').showModal();
    $('library').inert=true;changing=true;
    try{await saving;await slots()}catch(err){$('notice').textContent=err.message}
    finally{changing=false;$('library').inert=false;$('fork').disabled=$('sibling').disabled=blocked}
  };
  const packed=()=>lab.pack(lab.checkpoint(world,selected));
  $('manual').onclick=async()=>{
    $('manual').disabled=true;changing=true;$('library').inert=true;
    try{
      await lab.write(db,'copia-'+Date.now(),0,await packed());
      await slots();$('notice').textContent='Copia guardada en este navegador.';
    }catch(err){$('notice').textContent=err.message}
    finally{changing=false;$('library').inert=false;$('manual').disabled=blocked}
  };
  $('export').onclick=async()=>{
    try{
      const blob=new Blob([await lab.portable(world,selected)],{type:'application/json'});
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);
      a.download='CivilSim-'+(world.era?'3-':world.game?(Actores.active(world)?'2-':'1-'):'0E-')+world.seed+'-'+world.day+'.json';a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }catch(err){$('notice').textContent=err.message}
  };
  $('import').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    e.target.value='';$('notice').textContent='Comprobando integridad y reproduciendo la trayectoria…';
    const original=world,day=world.day;
    try{
      if(file.size>32000000)throw Error('El archivo supera 32 MB.');
      const point=await lab.unpack(await file.text());
      const copy=await lab.verifyCopy(point,await independent({point,verify:true}));
      if(branch||!$('library').open||world!==original||world.day!==day||blocked)return;
      $('library').close();start({point:lab.checkpoint(copy,point.selected),selected:point.selected});
    }catch(err){$('notice').textContent='Se conservó la partida actual. '+err.message}
  };
  async function boot(){
    const initial={scenario:'world',seed:1979,large:false,stress:false,day:0};
    controls();
    try{
      db=await lab.database();
      const item=await lab.read(db,'auto');
      if(item){
        revision=item.revision;
        for(const raw of [item.raw,item.previous]){
          if(!raw)continue;
          let point;
          try{point=await lab.unpack(raw)}catch{continue}
          const message=raw===item.raw?'Partida recuperada':'Recuperado el punto anterior · '+sim.label(point.world.day);
          start({point,selected:point.selected},false,message);return;
        }
        blocked=true;$('save').textContent='Autoguardado dañado · se conservó sin cambios';
        start(initial,false);return;
      }
    }catch{db=null}
    start(initial);
  }
  boot();
})();
