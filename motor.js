// El motor no depende del navegador, del mapa visible ni del reloj de la máquina.
globalThis.CivilSim = (() => {
  'use strict';
  const dayMs = 86400000;
  const start = Date.UTC(-2999, 0, 1);
  const dateAt = day => new Date(start + day * dayMs);
  const months = 'ene feb mar abr may jun jul ago sep oct nov dic'.split(' ');
  function label(day) {
    const d = dateAt(day), year = d.getUTCFullYear();
    return d.getUTCDate() + ' ' + months[d.getUTCMonth()] + ' · ' +
      (year > 0 ? year + ' d. C.' : 1 - year + ' a. C.');
  }
  function next(day, unit, anchor) {
    if (unit === 'day') return day + 1;
    const d = dateAt(day);
    const year = d.getUTCFullYear() + (unit === 'year' ? 1 : 0);
    const month = d.getUTCMonth() + (unit === 'month' ? 1 : 0);
    // setUTCFullYear evita que Date.UTC interprete los años 0–99 como 1900–1999.
    const end = new Date(0);
    end.setUTCFullYear(year, month + 1, 0);
    end.setUTCFullYear(year, month, Math.min(anchor ?? d.getUTCDate(), end.getUTCDate()));
    return (end.getTime() - start) / dayMs;
  }

  // Sorteos independientes por lugar, proceso e instante.
  function random(seed, id, index) {
    let x = seed ^ Math.imul(id + 1, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca77);
    x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
    x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
    return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
  }
  const resources = ['Arcilla','Piedra','Madera','Fibras','Sílex','Sal','Cobre','Estaño',
    'Oro','Obsidiana','Juncos','Frutos','Grano','Pastos','Agua dulce','Resinas',
    'Pigmentos','Caza','Pesca','Algas','Lino','Caña','Tierra fértil','Basalto','Caliza','Lana','Ámbar','Arena','Cedro','Ocre'];
  const regions = [
    ['Baja Mesopotamia',45,32],['Valle del Nilo',31,26],['Cuenca del Indo',71,29],
    ['Río Amarillo',112,35],['Valle de Oaxaca',-96,17],['Andes centrales',-76,-11],
    ['Cuenca del Níger',-4,14],['Nueva Guinea',144,-6],['Gran Chaco',-61,-23],
    ['Cuenca del Danubio',20,45],['Lago Victoria',33,-1],['Cuenca del Mekong',104,15]
  ];
  const delta = (x, y) => ((x - y + 540) % 360) - 180;
  const distance = (a,b) => delta(a.x,b.x)**2 + (a.y-b.y)**2;
  function ringsOf(coasts) {
    return coasts.map(r => {
      const points = r.map(([x,y]) => [180+x/100,90-y/100]);
      const xs = points.map(p=>p[0]), ys = points.map(p=>p[1]);
      return {points,left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)};
    });
  }
  function onLand(rings,x,y) {
    let inside = false;
    for (const r of rings) {
      if (x<r.left || x>r.right || y<r.top || y>r.bottom) continue;
      for (let i=1;i<r.points.length;i++) {
        const [a,b]=r.points[i-1], [c,d]=r.points[i];
        if ((b>y)!==(d>y) && x < a+(c-a)*(y-b)/(d-b)) inside=!inside;
      }
    }
    return inside;
  }

  // Voronoi plano con longitud periódica. La misma geometría sirve para inspección y vecindad.
  function territory(cell, cells, rows, cols) {
    const step = 360/cols, height = 180/rows;
    const x=cell.x, y=cell.y;
    let polygon=[[x-10,0],[x+10,0],[x+10,180],[x-10,180]];
    const nearby=[];
    for(let j=-2;j<=2;j++) for(let i=-2;i<=2;i++) {
      const row=Math.floor(y/height)+j, col=(Math.floor(x/step)+i+cols)%cols;
      const other=cells[row*cols+col];
      if (!other || other===cell) continue;
      const dx=delta(other.x,x), dy=other.y-y, limit=(dx*dx+dy*dy)/2;
      const side=([u,v])=>(u-x)*dx+(v-y)*dy-limit;
      nearby.push({id:other.id,side});
      const result=[];
      for(let k=0;k<polygon.length;k++) {
        const a=polygon[k], b=polygon[(k+1)%polygon.length], sa=side(a), sb=side(b);
        if(sa<=0) result.push(a);
        if((sa<=0)!==(sb<=0)) {
          const t=sa/(sa-sb);
          result.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
        }
      }
      polygon=result;
    }
    cell.polygon=polygon;
    cell.neighbors=nearby.filter(n=>polygon.filter(p=>Math.abs(n.side(p))<1e-7).length>=2).map(n=>n.id);
  }
  function create(seed,coasts,large=false,stress=false,trace=null) {
    const cols=large?125:100, rows=large?80:50, rings=ringsOf(coasts);
    const cells=Array.from({length:rows*cols},(_,id)=>{
      const x=(id%cols+.27+.46*random(19,id,0))*360/cols;
      const y=(Math.floor(id/cols)+.27+.46*random(19,id,1))*180/rows;
      const land=onLand(rings,x,y);
      const resource=resources[(land?0:18)+Math.floor(random(seed,id,2)*(land?18:2))];
      return {id,x,y,land,resource:large&&land&&random(seed,id,57)<.34?resources[20+Math.floor(random(seed,id,58)*10)]:resource};
    });
    for(const cell of cells) territory(cell,cells,rows,cols);
    const pool=cells.filter(c=>c.land && c.y>21 && c.y<147);
    const sites=[];
    for (const [name,lon,lat] of regions) {
      const target={x:lon+180,y:90-lat};
      const site=pool.reduce((a,b)=>distance(a,target)<distance(b,target)?a:b);
      sites.push({site,name});
    }
    pool.sort((a,b)=>random(seed,a.id,3)-random(seed,b.id,3)||a.id-b.id);
    for (const site of pool) {
      if (sites.length===(large?200:100)) break;
      if(sites.every(s=>distance(s.site,site)>36))
        sites.push({site,name:'Comunidad '+String(sites.length+1).padStart(3,'0')});
    }
    const groups=sites.map(({site,name})=>{
      const people=100+Math.floor(4900*random(seed,site.id,4));
      const initial=people*(20+Math.floor(70*random(seed,site.id,5)));
      return settlement(seed,site.id,name,people,initial,0);
    });
    const world={seed,large,stress,day:0,cells,groups,focus:groups[0].id,
      trips:[],moves:[],travelConsumed:0};
    // Solo en la reconstrucción de la enciclopedia. Nunca se serializa.
    if(trace)Object.defineProperty(world,'trace',{value:trace});
    Intercambio.init(world);
    for(const g of groups)Intercambio.join(world,g);
    for(const g of groups)Sociedades.start(world,g);
    review(world);
    return world;
  }

  function settlement(seed,id,name,people,initial,founded) {
    const children=Math.floor(people*.32), adults=Math.ceil(people*.58);
    return {id,name,people,initialPeople:people,children,adults,elders:people-children-adults,
      capacity:2500+Math.floor(3500*random(seed,id,7)),founded,
      births:0,deaths:0,demand:0,monthlyDemand:0,monthlyGap:0,
      sent:0,received:0,emigrants:0,immigrants:0,
      initial,stock:initial,produced:0,consumed:0,missing:0,
      crop:0,harvested:0,waterUsed:0,harvest:null,
      yieldBase:95+Math.floor(25*random(seed,id,6)),history:[]};
  }

  // Una ración por persona y día. Se registra la necesidad aunque el depósito esté vacío.
  function consume(g,interval) {
    const demand=interval*g.people;
    const excluded=g.civic?.excluded||0;
    const used=Math.min(Math.max(0,demand-excluded),g.stock);
    if(excluded)g.civic.excluded=0;
    g.stock-=used;
    g.consumed+=used;
    g.demand+=demand;
    g.missing+=demand-used;
    g.monthlyDemand+=demand;
    g.monthlyGap+=demand-used;
  }

  // La cosecha solo se acredita al cierre del ciclo. Los cultivos pendientes
  // no se pueden consumir. El agua de cada jornada sirve para una sola extracción.
  function irrigate(water,plots) {
    const used=Math.min(water,plots);
    return {used,remaining:water-used,food:2*used};
  }
  function harvest(g,day) {
    g.harvest={day,food:g.crop,water:g.waterUsed};
    g.produced+=g.crop;
    g.stock+=g.crop;
    g.harvested+=g.crop;
    g.crop=0;
    g.waterUsed=0;
  }

  // Valores sintéticos. Los sorteos por cohorte evitan redondear siempre a cero
  // en asentamientos chicos. Cambiar el orden de los grupos no cambia el azar.
  function demographics(world,g,period) {
    const gap=g.monthlyGap/Math.max(1,g.monthlyDemand);
    const pressure=Math.max(0,g.people/g.capacity-1);
    function count(expected,stream) {
      return Math.floor(expected+random(world.seed+stream,g.id,period));
    }
    const births=count(g.adults*.056*(1-gap)/(12*(1+pressure)),11);
    const childLoss=Math.min(g.children,count(g.children*(.028+.32*gap)/12,12));
    const adultLoss=Math.min(g.adults,count(g.adults*(.012+.16*gap)/12,13));
    const elderLoss=Math.min(g.elders,count(g.elders*(.112+.40*gap)/12,14));
    const mature=count((g.children-childLoss)/(15*12),15);
    const age=count((g.adults-adultLoss)/(40*12),16);
    g.children+=births-mature-childLoss;
    g.adults+=mature-age-adultLoss;
    g.elders+=age-elderLoss;
    const deaths=childLoss+adultLoss+elderLoss;
    g.people=g.children+g.adults+g.elders;
    g.births+=births;
    g.deaths+=deaths;
    g.lastMonth={births,deaths,gap:g.monthlyGap};
    g.monthlyDemand=g.monthlyGap=0;
    if(!g.people)g.abandoned=world.day;
  }

  const season=[-14,-10,-6,0,6,10,14,10,6,0,-6,-10];
  function weather(world,site,period) {
    const region=Math.floor(site.x/12)+30*Math.floor(site.y/12);
    const test=world.stress && world.day<90 && site.id===world.focus;
    const drought=test||random(world.seed+31,region,Math.floor(period/3))<.065;
    const rain=Math.floor(31*random(world.seed,site.id,period+100000))-15;
    return world.era?Historia.weather(world,site,{rain,drought}):{rain,drought};
  }
  function planWork(world,g,m,period) {
    const site=world.cells[g.id];
    const climate=Math.round(season[m]*(90-site.y)/70)||0;
    const {rain,drought}=weather(world,site,period);
    const days=Math.floor(g.stock/Math.max(1,g.people));
    const effort=days<30?100:days>75?65:85;
    const {busy,bonus}=g.civic?Gobierno.effects(g):{busy:0,bonus:0};
    const regional=world.era?Historia.environment(world,g,period,rain,drought):{soil:0,irrigation:0};
    const duty=world.era?Math.min(g.adults-busy,g.region.duty||0):0;
    const workers=Math.round((g.adults-busy-duty)*effort/100);
    const experience=Math.floor(g.society.skills.length/10);
    const potential=Math.min(g.capacity*1.15,workers*(g.yieldBase+climate+rain+experience+bonus+regional.soil)/49);
    const daily=Math.floor(potential*(drought?.46:.72));
    const plots=Math.floor(potential*.14);
    const water=Math.round(plots*(drought?.22+regional.irrigation:1+rain/100));
    const crop=irrigate(water,plots);
    g.plan={day:world.day,period,days,effort,workers,daily,climate,rain,drought,
      water,used:crop.used,growth:crop.food,people:g.people,stock:g.stock};
    if(world.era)Object.assign(g.plan,{duty,soil:regional.soil,retained:g.region.water});
    if(g.history[0]?.period===period)g.history.shift();
    g.history.unshift(g.plan);
    g.history.length=Math.min(g.history.length,12);
  }

  // El contingente y sus provisiones tienen un único dueño en cada instante.
  function dispatch(world,g,to,people,duration,reserve) {
    const stock=people*(duration+reserve);
    if(people<=0 || people>=g.people || stock>g.stock || duration<1 ||
       !world.cells[g.id].neighbors.includes(to) || !world.cells[to].land ||
       world.trips.some(t=>t.to===to))return false;
    const children=Math.floor(g.children*people/g.people);
    const elders=Math.floor(g.elders*people/g.people);
    const adults=people-children-elders;
    if(adults>=g.adults)return false;
    g.children-=children;g.elders-=elders;g.adults-=adults;
    g.people-=people;g.emigrants+=people;g.sent+=stock;g.stock-=stock;
    const trip={from:g.id,to,people,children,elders,adults,stock,
      day:world.day,arrival:world.day+duration};
    g.lastDeparture={...trip};
    world.trips.push(trip);
    Intercambio.record(world,g,"Migración",people+" personas partieron con "+stock+" raciones.",to);
    return true;
  }
  function travel(world,interval) {
    for(const t of world.trips) {
      const food=t.people*interval;
      t.stock-=food;
      world.travelConsumed+=food;
    }
  }
  function arrive(world) {
    const date=dateAt(world.day),m=date.getUTCMonth();
    for(const t of world.trips) {
      if(t.arrival!==world.day)continue;
      let host=world.groups.find(g=>g.id===t.to);
      const founded=!host;
      if(!host) {
        host=settlement(world.seed,t.to,'Asentamiento '+(t.to+1),0,0,world.day);
        world.groups.push(host);
      }
      host.immigrants+=t.people;host.people+=t.people;
      host.children+=t.children;host.adults+=t.adults;host.elders+=t.elders;
      host.stock+=t.stock;host.received+=t.stock;
      if(founded){
        Intercambio.join(world,host);
        Sociedades.start(world,host,world.groups.find(g=>g.id===t.from));
      }
      if(globalThis.Actores?.active(world))Actores.setup(world,host);
      if(world.era)Historia.init(world,host);
      host.lastArrival={...t,founded};
      world.moves.unshift(host.lastArrival);
      Intercambio.record(world,host,founded?"Fundación":"Llegada",t.people+" personas llegaron con "+t.stock+" raciones.",t.from);
      if(world.moves.length>12)world.moves.pop();
      planWork(world,host,m,date.getUTCFullYear()*12+m);
    }
    world.trips=world.trips.filter(t=>t.arrival>world.day);
  }
  function migrate(world,period) {
    const sites=new Map(world.groups.map(g=>[g.id,g])), offers=[];
    for(const g of world.groups) {
      if(g.people<100 || g.stock<g.people*4 || g.stock>=g.people*24 ||
         world.day-(g.lastDeparture?.day??-Infinity)<365 ||
         world.day-g.founded<(g.founded?1826:0))continue;
      let choice;
      for(const to of world.cells[g.id].neighbors) {
        const site=world.cells[to],host=sites.get(to);
        if(!site.land || site.y<=21 || site.y>=147 || weather(world,site,period).drought)continue;
        const count=Math.floor(g.people/10);
        // Un vecino acepta solo si conserva capacidad y 45 días de alimento.
        if(host) {
          if(!host.people || host.people+count>host.capacity ||
             host.stock<45*(host.people+count))continue;
        } else if(g.people<600 || random(world.seed,to,71)>.18 ||
                   g.stock<33*count+3*(g.people-count))continue;
        const score=host?host.stock/(host.people+count):random(world.seed,to,72);
        if(!choice || score>choice.score)choice={g,to,count,score,reserve:host?0:30};
      }
      if(choice)offers.push(choice);
    }
    // Todas las propuestas leen la misma foto. Un destino admite un grupo por ronda.
    offers.sort((a,b)=>b.score-a.score || a.g.id-b.g.id);
    for(const o of offers)dispatch(world,o.g,o.to,o.count,3,o.reserve);
  }
  function review(world) {
    const date=dateAt(world.day), m=date.getUTCMonth(), period=date.getUTCFullYear()*12+m;
    for(const g of world.groups) {
      if(world.day && g.people) {
        if(m%3===0)harvest(g,world.day);
        demographics(world,g,period);
        Sociedades.monthly(world,g);
        if(globalThis.Actores?.active(world))Actores.monthly(world,g);
        if(g.civic)Gobierno.termsDue(world,g);
      }
    }
    if(world.day)migrate(world,period);
    for(const g of world.groups){
      if(g.civic)Gobierno.work(world,g);
      if(world.era&&world.day)Historia.monthly(world,g);
      planWork(world,g,m,period);
    }
    if(world.day && m===0){
      const sites=new Map(world.groups.map(g=>[g.id,g]));
      for(const g of [...world.groups].sort((a,b)=>a.id-b.id))Sociedades.annual(world,g,sites);
    }
    if(world.day && m%3===0)Intercambio.open(world,random);
    if(world.game)for(const g of world.groups)if(g.civic)Gobierno.localMarket(world,g);
  }
  function advance(world,target) {
    if (!Number.isSafeInteger(target) || target<world.day || !Number.isFinite(+dateAt(target)))
      throw new RangeError('Fecha de destino inválida');
    while(world.day<target&&!world.game?.pending) {
      const d=dateAt(world.day);
      const boundary=next(world.day-d.getUTCDate()+1,'month');
      let end=Number.isFinite(boundary)?Math.min(boundary,target):target;
      for(const t of world.trips)end=Math.min(end,t.arrival);
      end=Intercambio.boundary(world,end);
      if(world.game)end=Gobierno.boundary(world,end);
      if(world.era)end=Historia.boundary(world,end);
      const interval=end-world.day;
      for(const g of world.groups) {
        const production=interval*g.plan.daily;
        g.stock+=production;
        g.produced+=production;
        g.crop+=interval*g.plan.growth;
        g.waterUsed+=interval*g.plan.used;
        consume(g,interval);
      }
      travel(world,interval);
      world.day+=interval;
      if(world.trips.length)arrive(world);
      if(world.era?.institutions)for(const g of world.groups)Instituciones.open(world,g);
      Intercambio.due(world,random);
      if(world.day===boundary) review(world);
      if(world.era)Historia.tick(world);
      if(world.game)Gobierno.tick(world);
    }
    return world;
  }
  // Al repetir el avance por mes se conserva el día elegido, incluso tras febrero.
  function step(world,unit) {
    const anchor=unit==='day'?undefined:(world.anchor??dateAt(world.day).getUTCDate());
    const target=next(world.day,unit,anchor);
    advance(world,target);
    world.anchor=world.game?.pending?undefined:anchor;
    return world;
  }
  function replan(world){
    const d=dateAt(world.day),m=d.getUTCMonth();
    for(const g of world.groups)planWork(world,g,m,d.getUTCFullYear()*12+m);
  }
  return {replan,random,create,advance,step,dateAt,next,label,distance,resources,irrigate,harvest,consume,dispatch,travel,arrive};
})();
