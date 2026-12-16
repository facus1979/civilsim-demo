'use strict';
// Ensayo cerrado. Sus toneladas y jornadas nunca se suman al inventario de la campaña.
globalThis.Expediente=(()=>{
  const messages=[
    'Administrador · 20 t libres. Resumen firmado del depósito.',
    'Gremio · 20 t libres. Cita el resumen del administrador.',
    'Emisario · 20 t libres. Contacto comercial sin identificar.',
    'Barrios · 14 t reservadas para el reparto. La copia parcial no identifica el depósito.'
  ];
  const choices=['Prórroga y verificación','Prometer 12 t','Ofrecer 6 t condicionales','Dejar vencer'];
  function start(day,hidden=false){
    return {start:day,hidden,decision:null,breach:0,obligation:0,delivered:0,work:0,docs:[],statements:[]};
  }
  function advice(d){
    return [{day:d,author:'Comercio',rating:'Alta',why:'El resumen está firmado. La copia no identifica el depósito.',proposal:'Prometer 12 t.'},
      {day:d,author:'Abasto',rating:'Baja',why:'El gremio repite al administrador y falta la fuente del emisario.',proposal:'Ofrecer 6 t y condicionar el resto.'}];
  }
  function decide(x,n){
    if(x.decision!==null||!Number.isInteger(n)||!choices[n])throw Error('Elegí una sola respuesta.');
    x.decision=n;
    if(n===0){x.work=2;x.result='Malta rechazó la prórroga. El escribiente posterga otro trámite dos días.'}
    if(n===1){x.obligation=12;x.result='Malta aceptó las 12 t. El despacho vence al cierre del día 5.'}
    if(n===2)x.result='Malta rechazó la entrega parcial. No hay obligación.';
    if(n===3)x.result='La oferta venció sin compromiso.';
  }
  function tick(w,g){
    const x=g.civic.file;if(!x)return;
    const d=w.day-x.start+1;
    if(d===4&&x.decision===null){
      x.statements=advice(d);
      if(w.game.active===g.id&&g.people&&!w.game.pending&&!w.game.ended&&!g.civic.caretaker){
        w.game.pending={kind:'file',choices:[],day:w.day};delete w.anchor;
        g.civic.last='Siracusa · hoy vence el pedido de Malta.';
      }else decide(x,0);
    }
    if(d===6){
      if(x.decision===0){
        x.docs.push({day:6,text:'Acuerdo íntegro · 14 t protegidas del mismo depósito. Quedan 6 t libres. El emisario citó al gremio.'});
        x.statements.push({day:6,author:'Comercio y Abasto',rating:'Baja',why:'El acuerdo refuta la disponibilidad de las 20 t.',proposal:'Respetar la reserva.'});
      }
      if(x.obligation){
        x.breach=x.obligation;x.result='El custodio invocó la reserva. Malta no admite fraccionar. Quedaron 12 t incumplidas.';
      }
      g.civic.last='Siracusa · '+(x.docs[0]?.text||x.result);
    }
    if(x.probe===w.day){
      x.docs.push({day:d,text:x.hidden?'Registro y carta · el administrador conocía la reserva y pidió omitirla para favorecer a un socio.':'Libro de entradas · el administrador recibió la reserva después de firmar el resumen.'});
      g.civic.last=x.docs.at(-1).text;
    }
  }
  function view(x,day){
    const d=day-x.start+1;
    return {day:d,messages:messages.slice(0,Math.min(4,d)),statements:x.statements.filter(a=>a.day<=d),
      docs:x.docs.filter(a=>a.day<=d),decision:d>=4?x.decision:null,
      result:d<4?'':d<6&&x.decision===1?'Malta aceptó las 12 t. El despacho vence al cierre del día 5.':x.result||'',
      breach:d>=6?x.breach:0};
  }
  function order(w,g,type){
    const c=g.civic,x=c.file;
    if(type==='file'){
      if(x&&(w.day<x.start+5||x.probe>w.day))throw Error('Hay una investigación en curso.');
      if(x)(c.files??=[]).push(x);
      c.file=start(w.day,CivilSim.random(w.seed+291,g.id,w.day)<.5);
      return 'Siracusa · se abrió el ejercicio. Malta exige 12 t antes del cierre del día 4.';
    }
    if(!x?.docs.length||x.probe)throw Error('Hace falta el acuerdo íntegro y el escribiente libre.');
    x.probe=w.day+2;x.work+=2;
    return 'El consejo pidió el registro de entradas. Demora dos jornadas.';
  }
  return {start,tick,view,decide,choices,order};
})();
