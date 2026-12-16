'use strict';
globalThis.Regiones=(()=>{
  const H=Historia,D=CivilSim.label,free=Gobierno.available;
  const name=(w,id)=>Gobierno.find(w,id)?.name??'Sin datos';
  const row=(k,v)=>'<div class="row"><span>'+k+'</span><b>'+v+'</b></div>';
  const act=(type,label,value='',off=false)=>'<button class="choice" data-do="region.'+type+'" data-arg="'+value+'" '+(off?'disabled':'')+'>'+label+'</button>';
  const note=s=>'<div class="note">'+s+'</div>';
  const title=s=>'<h3>'+s+'</h3>';
  const stats=pairs=>'<div class="ledger">'+pairs.map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('')+'</div>';
  const progress=(n,max)=>'<progress value="'+n+'" max="'+max+'" aria-label="Avance"></progress>';
  function explore(w,g){
    const r=g.region,m=r.mission,links=g.econ.routes.filter(a=>a.capacity);
    let s=title('Exploración · '+g.name)+row('Bienes libres de la comunidad',free(g));
    if(m)s+=note(H.modes[m.mode]+' · informe previsto el '+D(m.return))+progress(w.day-m.day,m.return-m.day)+row('Días de viaje',w.day-m.day+' / '+(m.return-m.day));
    else s+='<p>La delegación busca un contacto fuera de la red conocida. Los bienes se consumen al partir. En cada cierre durante el viaje, ocho adultos dejan las tareas locales.</p>'+
      act('explore','Explorar por tierra · 2 bienes · 36 días',0,free(g)<2||g.adults<8)+
      (r.maritime||g.society.skills.includes(8)?act('explore','Explorar costas e islas · 3 bienes · 48 días',1,free(g)<3||g.adults<8):
        r.training?note('Navegación · '+r.training.cycles+' de 2 ciclos y una prueba con la oficina abierta.'):act('sail','Aprender navegación costera · 2 bienes · 3 ciclos','',free(g)<2||g.adults<8));
    s+=title('Rutas descubiertas · '+links.length);
    if(r.talk)s+=note('Esperando respuesta de '+name(w,r.talk.to)+' sobre el reparto de plazas.');
    for(const link of links){
      const report=g.econ.news[link.id];
      s+='<div class="lane"><b>'+name(w,link.id)+'</b> · '+(link.sea?'Costa':'Tierra')+' · '+D(link.discovered)+
        row('Plazas para pedir · propias / ajenas',link.capacity+' / '+(4-link.capacity))+
        row('Informe de reservas',report?report.days+' días al '+D(report.day):'Sin noticias')+
        (link.capacity===3?act('reciprocity','Proponer dos plazas por parte · 1 bien',link.id,!!r.talk||free(g)<1):'')+'</div>';
    }
    if(!links.length)s+='<p>Las plazas se reparten al abrir una ruta. La sociedad que financia el viaje recibe tres y la otra una.</p>';
    return s+(r.visits.length?title('Bitácora')+r.visits.map(v=>'<p>'+D(v.day)+' · '+v.author+' · '+v.result+'</p>').join(''):'');
  }
  function land(w,g){
    const r=g.region;
    return title(r.zone+' · '+r.band.toLowerCase())+
      row('Agua retenida · índice local',r.water+' / '+r.retention*2)+progress(r.water,r.retention*2)+
      row('Erosión acumulada',r.erosion+' / 8')+row('Estado del cultivo',g.plan.drought?'Sequía':'Lluvia variable')+
      row('Producción en curso',g.crop.toLocaleString('es-AR')+' raciones');
  }
  function province(w,g){
    const r=g.region,o=r.office,t=r.traditions.find(x=>x.living);
    let s=row('Bienes disponibles',free(g));
    if(o){
      s+=title('Oficina comercial · '+(o.opened?'abierta':'cerrada'))+progress(o.done,5)+
        row('Reconstrucción',o.done*20+' %')+row('Bienes / jornadas consumidas',o.used+' / '+o.labor);
      if(!o.opened){
        s+=note(o.ready?'Obra completa. Se necesita autorización y personal en el próximo cierre.':'Cada tramo usa dos jornadas y un bien. Con la oficina cerrada se suspenden los nuevos despachos.')+
          H.authorities.map((x,i)=>act('authority',(i===r.authority?'A cargo · ':'Asignar · ')+x+' · hasta '+[2,1,3][i]+' tramos por mes',i,
            r.authority===i||!free(g)||(i===1&&g.politics.regime!=='Jefatura hereditaria')||(i===2&&!g.society.skills.length))).join('')+
          '<p>Cambiar de autoridad cuesta un bien. La regencia requiere una jefatura hereditaria, el consejo necesita mayoría de familias y comerciantes, y la delegación técnica requiere una práctica local.</p>'+
          (o.done<5?act('pauseOffice',o.suspended?'Reanudar los trabajos':'Suspender la reconstrucción'):'');
      }else s+=row('Reabrió',D(o.opened));
    }
    s+=land(w,g)+'<p>La lluvia recarga el suelo. Cuando el agua se agota, otra sequía erosiona el terreno y afecta la cosecha siguiente.</p>'+
      title('Escuelas y memoria');
    if(!r.traditions.length)s+=note('Promové el juramento en Actores o esperá que llegue una tradición por una ruta.');
    for(const item of r.traditions.slice(0,8)){
      const source=item.ancestors.length?'Dos tradiciones combinadas':item.via==null?'Origen local':'Vía '+name(w,item.via);
      s+=row(H.interpretations[item.school]+(item.living?'':' · interrumpida'),source+' · '+D(item.day));
    }
    if(t)s+=H.interpretations.map((x,i)=>r.traditions.some(a=>a.living&&a.origin===t.origin&&a.school===i)?'':act('interpret','Formar escuela · '+x+' · 1 bien',i,!free(g))).join('')+
      (r.traditions.some(a=>a.living&&a.origin!==t.origin)&&!r.traditions.some(x=>x.ancestors.length&&x.living)?act('combine','Combinar dos tradiciones · 2 bienes','',free(g)<2):'')+
      act('archive','Preservar una práctica en el archivo · 1 bien','',!free(g)||!g.society.skills.length);
    if(r.school)s+=row('Ciclos de aprendizaje',r.school.cycles+' / 3')+(H.closed(g)?note('El curso espera la reapertura de la oficina.'):'');
    else s+=r.archives.map((x,i)=>act('teach','Enseñar '+Sociedades.skill(x.skill)+' · 2 bienes · 3 ciclos',i,free(g)<2)).join('');
    return s;
  }
  function economy(w,g){
    const c=g.civic,p=c.plaza,f=c.finance;
    if(!p)return title('Mercado regional')+
      note('En Hacienda habilitá el mercado con moneda local. Después podés autorizar al molino a revisar su precio cada mes.')+
      '<p>El costo de reposición es de 5 UM por saco. Cada cuatro sacos demandan un puesto de trabajo. Con ventas bajas quedan existencias y baja el margen. La falta de crédito puede reducir la producción.</p>'+
      act('prices','Habilitar precios variables','',!c.money);
    const last=p.history[0];
    let s=title('Molino · '+p.unit)+
      (last?stats([['Precio',last.price],['Producción',last.produced],['Ventas',last.sold],['Puestos',last.jobs]])+
        note(last.reason+' · '+last.finance+' UM disponibles al planificar. Se usaron '+last.cost+' UM.')+
        row('Sacos en depósito',last.left)+row('Canasta de dos sacos y tela',last.index+' UM')+
        row('Variación mensual',last.inflation===null?'Sin comparación':last.inflation.toLocaleString('es-AR')+' %')+
        '<details><summary>Últimos cierres</summary><table><thead><tr><th>Fecha</th><th>Precio</th><th>Sacos</th><th>Cobro</th></tr></thead><tbody>'+
        p.history.map(x=>'<tr><td>'+D(x.day)+'</td><td>'+x.price+'</td><td>'+x.sold+'</td><td>'+x.receipts+'</td></tr>').join('')+'</tbody></table></details>':
        note('Primera revisión al abrir el próximo mes.'))+
      title('Moneda y circulación')+row('Emisión acumulada',p.issued+' UM')+
      '<p>El consejo puede financiar por única vez la próxima transferencia con emisión. La autorización requiere mayoría y un banco solvente.</p>'+
      act('issue',p.issue?'Transferencia autorizada':'Emitir 12 UM para cuatro hogares','',p.issue||!f||Credito.equity(f.bank)<=0);
    const news=Object.values(g.econ.news).filter(n=>n.quote);
    s+=news.length?news.map(n=>row(name(w,n.from)+' · '+D(n.quote.day),n.quote.price+' '+n.quote.unit+' por saco')).join(''):'<p>Sin precios externos confirmados. Los informes viajan por las rutas comerciales.</p>';
    if(!f)return s+note('En Crédito podés autorizar un banco local.');
    const eq=Credito.equity(f.bank),off=!(eq<0||f.bank.pending)||!!p.aid;
    return s+title('Estabilidad bancaria')+stats([['Caja',f.bank.cash],['Depósitos',f.bank.deposits],['Patrimonio',eq],['Mutual',p.sponsor]])+
      (p.aid?note(p.aid==='capital'?'La mutual recibió participación por 8 UM.':'El banco le debe 8 UM a la mutual.'):
        '<p>Ante retiros pendientes o patrimonio negativo, la mutual dispone de ocho UM. El préstamo crea una deuda. El aporte de capital cambia la propiedad. Cada intervención cuesta dos puntos de apoyo.</p>'+
        act('liquidity','Aceptar préstamo de la mutual · 8 UM','',off)+act('capital','Incorporar a la mutual como socia · 8 UM','',off));
  }
  return {explore,province,economy,land};
})();
