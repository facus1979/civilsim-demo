'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const canvas=$('map'), ctx=canvas.getContext('2d'), sim=CivilSim;
  const storage='civilsim.0b.inicio.v1';
  const fmt=n=>n.toLocaleString('es-AR');
  const stockDays=g=>g.people?Math.floor(g.stock/g.people):0;
  const label=id=>'Territorio '+(id+1);
  let world, selected, running=false, busy=true, worker, fallback=false;
  let width,height,scale,zoom=1, cx=180,cy=90,drag;
  let oldLayers;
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
      const paths=Array.from({length:20},()=>new Path2D());
      for(const cell of world.cells) polygon(paths[sim.resources.indexOf(cell.resource)],cell);
      oldLayers=paths;
    }
    ctx.save();
    if(layer!==3) ctx.clip(coast,'evenodd');
    oldLayers.forEach((p,i)=>{
      if(i>=18&&layer!==3) return;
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
    for(const t of world.trips) {
      const a=world.cells[t.from],b=world.cells[t.to];
      if(Math.abs(a.x-b.x)>180)continue;
      ctx.beginPath();ctx.moveTo(...point(a));ctx.lineTo(...point(b));
      ctx.strokeStyle='#fff4be';ctx.lineWidth=2;ctx.stroke();
    }
    for(const group of world.groups) {
      if(!group.people)continue;
      const [x,y]=point(world.cells[group.id]);
      const warning=layer===4?group.plan.drought:stockDays(group)<30;
      const radius=layer===1?2+Math.min(8,stockDays(group)/12):width<500?2.6:3.5;
      ctx.beginPath();
      if(warning) {
        ctx.moveTo(x,y-radius-1);ctx.lineTo(x+radius+1,y);ctx.lineTo(x,y+radius+1);ctx.lineTo(x-radius-1,y);ctx.closePath();
      } else ctx.arc(x,y,radius,0,2*Math.PI);
      ctx.fillStyle=layer===4?(warning?'#ff916a':'#8bd5ff'):(warning?'#ffbe6c':'#81f6d4');ctx.fill();
      ctx.strokeStyle='#05232c';ctx.lineWidth=1.2;ctx.stroke();
    }
    const [x,y]=point(world.cells[selected]), g=world.groups.find(g=>g.id===selected);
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
    for(const g of world.groups) {
      if(!g.people)continue;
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
      const g=world.groups.find(g=>g.id===id);
      tip.textContent=g?.people?g.name+' · '+stockDays(g)+' días'+(g.plan.drought?' · Sequía':''):label(id)+' · '+world.cells[id].resource;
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
      '<span><i class="dot wet"></i>Sin sequía</span><span><i class="dot dry"></i>En sequía</span>'][$('layer').selectedIndex];
    draw();
  };
  function select(id) {
    if(!world||!world.cells[id])return;
    selected=id;cx=world.cells[id].x;cy=world.cells[id].y;
    render();persist();
  }
  $('place').onchange=e=>{if(e.target.value!=='')select(Number(e.target.value))};
  $('lookup').onsubmit=e=>{e.preventDefault();select(Number($('cell').value)-1)};
  $('flows').onclick=$('info').onclick=e=>{if(e.target.dataset.id)select(+e.target.dataset.id)};
  function route(id,text) {
    const name=world.groups.find(g=>g.id===id)?.name??label(id);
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
    const g=groups.find(g=>g.id===selected);
    $('place').value=g?String(selected):'';
    if(document.activeElement!==$('cell')) $('cell').value=selected+1;
    const info=$('info');
    const expanded=info.querySelector('details')?.open;
    const focused=info.contains(document.activeElement)?document.activeElement:null;
    let html='';
    if(g) {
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
        row('Consumo acumulado',fmt(g.consumed))+row('Demanda sin cubrir',fmt(g.missing))+
        row('Rendimiento base',g.yieldBase)+row('Ajuste estacional',plan.climate)+row('Variación de lluvias',plan.rain)+
        '<p>Últimas decisiones · jornadas para alimento</p>'+g.history.map(p=>row(sim.label(p.day),p.effort+' %')).join('')+'</details>';
    } else html+='<p>Territorio sin asentamiento.</p>';
    const incoming=world.trips.find(t=>t.to===selected);
    if(incoming) html+='<p>Se esperan '+fmt(incoming.people)+' personas el '+sim.label(incoming.arrival)+'. Quedan '+fmt(incoming.stock)+' raciones en viaje.</p>'+route(incoming.from,'Origen ·');
    html+='<h3>'+label(selected)+'</h3>'+row(cell.land?'Tierra · recurso':'Agua · recurso',cell.resource)+
      '<div class="muted">Vecinos</div><div class="neighbors">'+cell.neighbors.map(n=>'<button data-id="'+n+'">'+(n+1)+'</button>').join('')+'</div>';
    info.innerHTML=html;
    if(focused) info.querySelector(focused.dataset.id?'button[data-id="'+focused.dataset.id+'"]':'summary')?.focus({preventScroll:true});
    $('seedLabel').textContent='0B · Semilla '+world.seed+' · '+fmt(cells.length)+' territorios'+(world.stress?' · Sequía inicial':'');
    draw();
  }
  function persist(){
    try{
      const {seed,large,stress,day,anchor}=world;
      localStorage.setItem(storage,JSON.stringify({seed,large,stress,day,selected,anchor}));
      $('save').textContent='Avance guardado';
    }catch{$('save').textContent='Sin guardado local'}
  }
  function receive(data) {
    if(data.cells) {
      world=data;oldLayers=null;zoom=1;
      if(!world.cells[selected]) selected=world.groups[0].id;
      $('cell').max=world.cells.length;
    } else Object.assign(world,data);
    if(data.cells || $('place').options.length!==world.groups.length+1)
      $('place').replaceChildren(new Option('Elegir comunidad…',''),...world.groups.map(g=>new Option(g.name,g.id)));
    busy=false;controls();render();persist();
  }
  function start(options) {
    busy=true;controls();worker?.terminate();selected=options.selected;
    fallback=false;
    function local(){
      fallback=true;
      const state=sim.create(options.seed,coasts,options.large,options.stress);
      state.anchor=options.anchor;
      receive(sim.advance(state,options.day));
    }
    if(location.protocol==='file:'||!window.Worker) return local();
    try {
      worker=new Worker('trabajador.js?v=0b1');
      let initialized=false;
      worker.onmessage=e=>{initialized=true;receive(e.data)};
      worker.onerror=()=>{
        worker.terminate();
        if(!initialized) return local();
        fallback=true;busy=false;running=false;controls();
        $('save').textContent='Avance interrumpido. Reintentá en modo local.';
      };
      worker.postMessage({...options,start:true});
    } catch {local()}
  }
  function step(unit) {
    if(busy)return;
    const target=sim.next(world.day,unit,world.anchor);
    if(!Number.isFinite(+sim.dateAt(target))){
      running=false; controls();
      $('save').textContent='Fecha fuera del calendario del navegador.';
      return;
    }
    busy=true;controls();
    if(fallback)receive(sim.step(world,unit));
    else worker.postMessage({unit});
  }
  function controls(){
    $('play').disabled=!world||(busy&&!running);
    $('play').textContent=running?'Ⅱ':'▶';
    $('play').setAttribute('aria-label',running?'Pausar':'Reproducir');
    $('status').textContent=running?'En marcha':'En pausa';
    for(const b of document.querySelectorAll('[data-step]')) b.disabled=busy||running;
    $('new').disabled=busy;
  }
  $('play').onclick=()=>{running=!running;controls()};
  setInterval(()=>{if(running&&!busy)step($('speed').value)},1000);
  document.onvisibilitychange=()=>{if(document.hidden){running=false;controls()}};
  for(const b of document.querySelectorAll('[data-step]')) b.onclick=()=>step(b.dataset.step);
  $('new').onclick=()=>{
    running=false;controls();$('seed').value=world.seed;
    $('climate').value=world.stress?'dry':'base';
    $('size').value=world.large?'large':'base';$('setup').showModal();
  };
  $('restart').onsubmit=e=>{
    e.preventDefault();$('setup').close();
    start({seed:+$('seed').value,large:$('size').value==='large',stress:$('climate').value==='dry',day:0});
  };
  $('about').onclick=()=>{running=false;controls();$('help').showModal()};
  for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
  new ResizeObserver(resize).observe($('surface'));
  $('layer').onchange();
  let saved;
  try{saved=JSON.parse(localStorage.getItem(storage))}catch{}
  const valid=saved && Number.isInteger(saved.seed)&&saved.seed>=0&&saved.seed<=4294967295&&
    Number.isInteger(saved.day)&&saved.day>=0&&Number.isFinite(+sim.dateAt(saved.day))&&
    (saved.anchor===undefined||(Number.isInteger(saved.anchor)&&saved.anchor>0&&saved.anchor<=31))&&typeof saved.large==='boolean'&&Number.isInteger(saved.selected);
  start(valid?saved:{seed:1979,large:false,day:0});
})();
