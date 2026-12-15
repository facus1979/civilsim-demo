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
    'Pigmentos','Caza','Pesca','Algas'];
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
  function create(seed,coasts,large=false) {
    const cols=large?125:100, rows=large?80:50, rings=ringsOf(coasts);
    const cells=Array.from({length:rows*cols},(_,id)=>{
      const x=(id%cols+.27+.46*random(19,id,0))*360/cols;
      const y=(Math.floor(id/cols)+.27+.46*random(19,id,1))*180/rows;
      const land=onLand(rings,x,y);
      const resource=resources[(land?0:18)+Math.floor(random(seed,id,2)*(land?18:2))];
      return {id,x,y,land,resource};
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
      const id=site.id, people=100+Math.floor(4900*random(seed,id,4));
      const initial=people*(20+Math.floor(70*random(seed,id,5)));
      return {id,name,people,initial,stock:initial,produced:0,consumed:0,missing:0,
        yieldBase:95+Math.floor(25*random(seed,id,6)),history:[]};
    });
    const world={seed,large,day:0,cells,groups};
    review(world);
    return world;
  }

  function review(world) {
    const date=dateAt(world.day), m=date.getUTCMonth();
    const period=date.getUTCFullYear()*12+m;
    for(const g of world.groups) {
      const site=world.cells[g.id];
      const season=[-14,-10,-6,0,6,10,14,10,6,0,-6,-10][m];
      const climate=Math.round(season*(90-site.y)/70);
      const rain=Math.floor(51*random(world.seed,g.id,100000+period))-25;
      const supply=g.yieldBase+climate+rain;
      const days=Math.floor(g.stock/g.people);
      // Priorizar alimento desvía jornadas de otras tareas. Sin comercio entre comunidades.
      const effort=days<30?100:days>75?65:85;
      const daily=Math.floor(g.people*supply*effort/8500);
      g.plan={day:world.day,days,effort,daily,climate,rain};
      g.history.unshift(g.plan);
      g.history.length=Math.min(g.history.length,12);
    }
  }

  function advance(world,target) {
    if (!Number.isSafeInteger(target) || target<world.day || !Number.isFinite(+dateAt(target)))
      throw new RangeError('Fecha de destino inválida');
    while(world.day<target) {
      const d=dateAt(world.day);
      const boundary=next(world.day-d.getUTCDate()+1,'month');
      const interval=(Number.isFinite(boundary)?Math.min(boundary,target):target)-world.day;
      for(const g of world.groups) {
        const production=interval*g.plan.daily, demand=interval*g.people;
        const used=Math.min(demand,g.stock+production);
        g.stock+=production-used;
        g.produced+=production;
        g.consumed+=used;
        g.missing+=demand-used;
      }
      world.day+=interval;
      if(world.day===boundary) review(world);
    }
    return world;
  }
  // Al repetir el avance por mes se conserva el día elegido, incluso tras febrero.
  function step(world,unit) {
    const anchor=unit==='day'?undefined:(world.anchor??dateAt(world.day).getUTCDate());
    const target=next(world.day,unit,anchor);
    advance(world,target);
    world.anchor=anchor;
    return world;
  }
  return {create,advance,step,dateAt,next,label,distance,resources};
})();
