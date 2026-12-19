'use strict';
// Dos libros separados. Las UM de los ahorristas no son bienes de trueque.
globalThis.Credito=(()=>{
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  const sum=a=>a.reduce((v,n)=>v+n,0);
  const equity=b=>b.cash+b.principal-b.deposits-b.assistance;
  function open(day,owner){
    // 110 de ahorros + 10 de capital. El productor ya pagó 100 a proveedores.
    return {day,owner,bank:{cash:20,principal:100,deposits:110,pending:0,withdrawn:0,assistance:0,
      capital:10,interest:0,loss:0,holders:[55,55],receipts:[0,0]},
      firm:{cash:0,principal:100,interest:8,wages:12,workers:0,suppliers:100,paid:0,turnover:0,arrears:false},
      loans:1,report:null,publicCash:0,levies:0,bond:null,history:[],rounds:0};
  }
  function settle(f,revenue){
    const b=f.bank,a=f.firm;
    check(Number.isSafeInteger(revenue)&&revenue>=0,'Ingreso inválido.');
    f.rounds++;a.turnover+=revenue;a.cash+=revenue;
    const wages=Math.min(a.cash,a.wages);
    a.wages-=wages;a.workers+=wages;a.cash-=wages;
    if(!a.impaired&&(a.principal||a.interest)){
      const interest=Math.min(a.cash,a.interest),principal=Math.min(a.cash-interest,a.principal);
      a.interest-=interest;a.principal-=principal;a.cash-=interest+principal;a.paid+=interest+principal;
      b.interest+=interest;b.principal-=principal;b.cash+=principal+interest;
      a.arrears=!!(a.principal+a.interest);
    }
    withdraw(f,0);
  }
  function withdraw(f,n){
    const b=f.bank;
    check(Number.isSafeInteger(n)&&n>=0&&n<=b.deposits-b.pending,'El pedido supera los depósitos libres.');
    b.pending+=n;
    const paid=Math.min(b.pending,b.cash);
    b.cash-=paid;b.pending-=paid;b.deposits-=paid;b.withdrawn+=paid;
    let left=paid;
    for(let i=0;i<2;i++){
      const x=Math.min(b.holders[i],left);left-=x;b.holders[i]-=x;b.receipts[i]+=x;
    }
    return paid;
  }
  function resolution(f){
    const a=f.firm,b=f.bank;
    check(a.arrears&&b.principal>0,'No hay un saldo vencido para resolver.');
    b.loss+=b.principal;b.principal=0;
    // La baja contable no otorga por sí sola la liberación legal.
    a.impaired=a.principal;
  }
  function renew(f,expected){
    const b=f.bank,a=f.firm;
    check(!a.principal&&!a.interest&&!a.wages,'La empresa tiene obligaciones sin cancelar.');
    check(equity(b)>0&&b.cash>=100&&!b.pending,'El banco no puede respaldar el desembolso.');
    check(expected>=120&&a.cash<100,'La empresa o el banco rechazó la operación según ventas y caja.');
    b.cash-=100;b.principal+=100;a.principal=100;a.interest=8;a.wages=12;a.suppliers+=100;f.loans++;
  }
  function issue(f,day,due,leader,consent){
    check(!f.bond&&consent,'Los hogares rechazaron prestar o ya hay un título en curso.');
    f.bond={day,due,leader,principal:12,interest:1,paid:0,funded:false,arrears:false,
      claims:[2,2,2,2,2,2],payments:[],beneficiaries:0};
  }
  function fund(f){
    const d=f.bond;
    check(d&&!d.funded,'El programa ya se liquidó.');
    d.funded=true;d.beneficiaries=12;
  }
  function collect(f){
    check(f.bond?.funded&&f.publicCash<13,'No hay un vencimiento que financiar.');
    // Retención sobre salarios ya cobrados, sin tocar el presupuesto de la próxima rueda.
    const n=Math.min(8,f.firm.workers,f.bond.principal+f.bond.interest-f.publicCash);
    check(n>0,'No quedan salarios disponibles para la retención.');
    f.firm.workers-=n;f.levies+=n;f.publicCash+=n;
    return n;
  }
  function taxRoom(f){
    const a=f.firm,d=f.bond;
    const free=a.cash-a.wages-a.interest-a.principal;
    return d?.funded?Math.max(0,Math.min(8,free,d.principal+d.interest-f.publicCash)):0;
  }
  function pay(f,day,leader){
    const d=f.bond;
    check(d?.funded&&day>=d.due,'El título todavía no venció.');
    const cash=Math.min(f.publicCash,d.principal+d.interest);
    const fee=Math.min(cash,d.interest);
    let left=cash-fee;d.interest-=fee;d.principal-=left;
    if(d.owner!==undefined)Capitales.credit(f,d,cash);
    else for(let i=0;i<6;i++){
      const n=Math.min(d.claims[i],left);left-=n;d.claims[i]-=n;
    }
    d.paid+=cash;f.publicCash-=cash;d.arrears=!!(d.principal+d.interest);
    d.payments.push({day,leader,cash,fee,...(d.owner!==undefined?{to:d.owner}:{})});
    if(!d.arrears){f.history.push(d);f.bond=null}
    return cash;
  }
  function audit(f,g,day){
    const b=f.bank,a=f.firm,debts=f.history.concat(f.bond||[]);
    return [b.cash,b.pending,b.deposits,b.principal,a.cash,a.principal,a.wages,a.interest,a.workers,f.publicCash,...b.holders]
      .every(n=>Number.isSafeInteger(n)&&n>=0)&&b.pending<=b.deposits&&
      b.holders.every((n,i)=>n+b.receipts[i]===55)&&b.deposits===sum(b.holders)&&
      b.deposits+b.withdrawn===110&&equity(b)===b.capital+b.interest-b.loss&&
      b.principal===a.principal-(a.impaired||0)&&a.turnover===a.cash+a.workers+f.levies+a.paid+(a.inputs||0)&&
      a.paid===a.suppliers-a.principal+b.interest&&a.suppliers===100*f.loans&&
      a.workers+a.wages+f.levies-sum((f.businessTaxes||[]).map(x=>x.amount))===12*f.loans&&
      b.interest+a.interest===8*f.loans&&
      Capitales.audit(f,g,day)&&
      debts.every(d=>d.paid+d.principal+d.interest===13&&
        d.paid===sum(d.payments.map(p=>p.cash))&&d.beneficiaries===(d.funded?12:0))&&
      f.levies===f.publicCash+sum(debts.map(d=>d.paid));
  }
  function report(f,day){
    const b=f.bank;
    f.report={day,cash:b.cash,loan:b.principal,equity:equity(b),deposits:b.deposits,pending:b.pending,
      status:equity(b)<0?'Patrimonio negativo':b.pending?'Retiros en espera':f.firm.arrears?'Crédito en mora':'Al día'};
  }
  function monthly(w,g,market){
    const c=g.civic,f=c.finance;if(!f)return;
    const d=f.bond;
    if(market){
      if(d&&!d.funded){fund(f);market.tax=0;market.borrowed=12}
      settle(f,market.receipts);
    }
    if(d?.funded&&!d.arrears&&w.day>=d.due){
      const paid=pay(f,w.day,g.politics.leader);
      Intercambio.record(w,g,'Vencimiento',g.politics.leader+' pagó '+paid+' UM. Saldo vencido · '+(13-d.paid)+' UM.');
      if(d.arrears)c.support=Math.max(0,c.support-4);
    }
    report(f,w.day);
  }
  function order(w,g,type,value){
    const c=g.civic,f=c.finance;
    if(type==='bank'){
      check(!f&&c.money&&c.treasury>=1&&g.people>=20,'Se necesita mercado monetario, población y un bien público.');
      check(Gobierno.seats(g,'coin')>=3,'El consejo rechazó la carta bancaria.');
      c.treasury--;c.spent++;c.finance=open(w.day,g.politics.leader);report(c.finance,w.day);
      return 'Carta bancaria aprobada. El molino recibió 100 UM para proveedores. Vence al próximo mercado.';
    }
    check(f,'Primero habilitá el banco.');
    if(type==='tradeBond')return Capitales.order(w,g,value);
    if(type==='bond'){
      check(g.people>=20&&Gobierno.seats(g,'coin')>=3,'Faltan hogares o mayoría.');
      const month=CivilSim.next(w.day-CivilSim.dateAt(w.day).getUTCDate()+1,'month');
      issue(f,w.day,CivilSim.next(month,'month'),g.politics.leader,c.support>=40&&equity(f.bank)>=0&&!f.bank.pending);
      return 'Seis hogares acordaron financiar la próxima transferencia. El Estado deberá 13 UM.';
    }
    if(type==='collect')return 'Se retuvieron '+collect(f)+' UM de salarios para pagar el título.';
    if(type==='profitTax'){
      const n=taxRoom(f);
      check(n>0&&Gobierno.seats(g,'coin')>=3,'Se requiere mayoría y caja libre después de salarios y deuda.');
      f.firm.cash-=n;f.publicCash+=n;f.levies+=n;
      (f.businessTaxes??=[]).push({day:w.day,leader:g.politics.leader,amount:n});
      c.support=Math.max(0,c.support-1);
      return 'El molino aportó '+n+' UM para el título. El apoyo bajó un punto.';
    }
    if(type==='repay'){
      check(f.bond?.arrears&&f.publicCash,'No hay fondos o deuda atrasada.');
      return 'El gobierno pagó '+pay(f,w.day,g.politics.leader)+' UM a los acreedores.';
    }
    if(type==='withdraw'){
      const paid=withdraw(f,30);
      report(f,w.day);return 'Los ahorristas pidieron 30 UM. Se pagaron '+paid+' UM.';
    }
    if(type==='renew'){
      renew(f,c.money.last?.receipts||0);report(f,w.day);return 'Se concedieron 100 UM al molino. Debe 108 más salarios.';
    }
    if(type==='loss'){
      check(f.firm.arrears&&!f.firm.impaired&&Gobierno.seats(g,'protect')>=3,'Se requiere mora y resolución de tres representantes.');
      resolution(f);report(f,w.day);return 'El consejo dictaminó la pérdida del crédito. El deudor conserva su obligación legal.';
    }
    throw Error('Operación desconocida.');
  }
  return {report,taxRoom,open,settle,withdraw,resolution,renew,issue,fund,collect,pay,equity,audit,monthly,order};
})();

// Mercado de títulos en UM del emisor. Cada plaza tiene cuentas de custodia
// propias. Los fondos iniciales declarados se aportan una sola vez por cuenta.
globalThis.Capitales=(()=>{
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  const sum=xs=>xs.reduce((a,b)=>a+b,0);
  const total=d=>d.principal+d.interest;
  const holder=d=>d?.owner??'hogares';
  const external=id=>Number.isInteger(id);
  const label=(w,id)=>external(id)?'Inversor de '+Gobierno.find(w,id).name:
    ({hogares:'Seis hogares',fondo:'Fondo local',directa:'Inversor local'})[id];
  const account=id=>({id,cash:12});
  const cash=(f,id)=>f.capital?.accounts.find(a=>a.id===id)?.cash??12;
  const last=f=>f.bond??f.history.at(-1);
  // Descuento por riesgo de cobro. En mora se reconoce la caja afectada
  // y la mitad (redondeada hacia abajo) de lo que todavía falta recaudar.
  function quote(f){
    const d=f.bond;
    if(!d)return 0;
    const covered=Math.min(f.publicCash,total(d));
    return d.arrears?covered+Math.floor((total(d)-covered)/2):
      Math.min(total(d),9+Math.floor(covered/4));
  }
  function portfolio(f,id){
    const d=f.bond,owns=!!d&&holder(d)===id;
    const money=cash(f,id),face=owns?total(d):0,value=owns?quote(f):0;
    return {cash:money,face,value,equity:money+value};
  }
  function summary(w,g){
    const f=g.civic?.finance,d=f&&last(f);
    if(!d)return null;
    const trades=d.trades??[],held=holder(d),first=trades[0];
    return {holder:total(d)?label(w,held):'Cancelado',balance:total(d),paid:d.paid,
      price:trades.at(-1)?.price??null,value:quote(f),flow:f.capital?.net??0,
      households:first?first.price:d.paid,units:portfolio(f,'fondo').equity/2};
  }
  function register(f,id){
    const book=f.capital??={accounts:[],net:0};
    let a=book.accounts.find(a=>a.id===id);
    if(!a){a=account(id);book.accounts.push(a)}
    return a;
  }
  // La orden habilita la rueda. El vendedor exige liquidez o una ganancia.
  function eligible(f,to,price){
    const d=f.bond;
    return !!d?.funded&&!d.arrears&&holder(d)!==to&&price>0&&price<total(d)&&
      cash(f,to)>=price&&(holder(d)==='hogares'?price>=9:price>d.trades.at(-1).price);
  }
  function settle(w,g,to,price){
    const f=g.civic.finance,d=f.bond,from=holder(d);
    check(eligible(f,to,price),'No hay acuerdo de precio o saldo suficiente.');
    const buyer=register(f,to);
    buyer.cash-=price;
    if(from==='hogares'){
      // Seis pagos iguales expresados en sextos de UM, incluso si no son enteros.
      d.proceeds6=d.claims.map(()=>price);
      d.claims.fill(0);
    }else register(f,from).cash+=price;
    const net=price*(Number(external(to))-Number(external(from)));
    f.capital.net+=net;
    (d.trades??=[]).push({day:w.day,from,to,price,net});
    d.owner=to;
    return label(w,from)+' vendió a '+label(w,to)+' por '+price+' UM. El tesoro conserva su caja.';
  }
  function order(w,g,to){
    const f=g.civic.finance,d=f?.bond;
    check(w.era&&d?.funded&&!d.arrears&&w.day<d.due&&!d.offer,'Hace falta un título financiado, vigente y libre.');
    const price=quote(f);
    check(['directa','fondo'].includes(to)||external(to),'Contraparte inválida.');
    check(eligible(f,to,price),'La rueda no reúne precio, tenencia y caja compatibles.');
    if(!external(to))return settle(w,g,to,price);
    const lane=g.econ.routes.find(r=>r.id===to);
    check(lane&&!(g.politics.bans[to]>w.day)&&!Historia.closed(g),'Hace falta una ruta habilitada.');
    const delay=lane.path.length;
    check(w.day+2*delay<d.due,'No hay tiempo para recibir la respuesta antes del vencimiento.');
    d.offer={to,price,delay,sent:w.day,due:w.day+delay};
    return 'Orden enviada a '+Gobierno.find(w,to).name+'. El título queda reservado hasta el regreso.';
  }
  function tick(w,g){
    const f=g.civic.finance,d=f?.bond,o=d?.offer;
    if(!o||o.due!==w.day)return;
    const peer=Gobierno.find(w,o.to);
    if(o.accept===undefined){
      // El inversor usa el precio remitido y las condiciones de su propia plaza.
      o.accept=peer.people>=20&&Gobierno.days(peer)>=20&&peer.society.union!==g.society.union&&
        !(peer.politics.bans[g.id]>w.day)&&!Historia.closed(peer)&&cash(f,o.to)>=o.price;
      o.due+=o.delay;
      return;
    }
    const ok=o.accept&&!Historia.closed(g)&&!(g.politics.bans[o.to]>w.day)&&eligible(f,o.to,o.price);
    delete d.offer;
    const text=ok?settle(w,g,o.to,o.price):'La orden internacional volvió sin liquidar. Se liberó el título.';
    (d.responses??=[]).push({sent:o.sent,day:w.day,to:o.to,price:o.price,ok});
    Intercambio.record(w,g,'Capitales',text,o.to);g.civic.last=text;
  }
  function credit(f,d,amount){
    register(f,d.owner).cash+=amount;
    if(external(d.owner))f.capital.net-=amount;
  }
  function audit(f,g,day){
    const accounts=new Map();
    let net=0;
    const valid=id=>id==='directa'||id==='fondo'||(external(id)&&id>=0&&id<10000&&
      (!g||g.econ.routes.some(r=>r.id===id)));
    for(const d of f.history.concat(f.bond||[])){
      if(d.claims?.length!==6||d.claims.some(n=>!Number.isInteger(n)||n<0||n>2)||
        !(d===f.bond?total(d)>0:total(d)===0))return false;
      let principal=12,interest=1,paidAt=d.due;
      for(const p of d.payments){
        if(!d.funded||!Number.isSafeInteger(p.cash)||p.cash<0||p.cash>principal+interest||
          !Number.isSafeInteger(p.day)||p.day<paidAt||p.day>day||
          p.fee!==Math.min(interest,p.cash)||p.to!==d.owner)return false;
        interest-=p.fee;principal-=p.cash-p.fee;paidAt=p.day;
      }
      if(principal!==d.principal||interest!==d.interest||d.arrears!==!!(d.payments.length&&total(d)))return false;
      const o=d.offer;
      if(o&&(!external(o.to)||!valid(o.to)||d!==f.bond||!d.funded||d.arrears||
        !Number.isSafeInteger(o.delay)||o.delay<1||o.sent<d.day||o.sent+2*o.delay>=d.due||
        (o.accept!==undefined&&typeof o.accept!=='boolean')||
        o.due!==o.sent+(o.accept===undefined?1:2)*o.delay||o.due<=day||o.sent>day||
        (g&&o.delay!==g.econ.routes.find(a=>a.id===o.to).path.length)||
        (o.accept!==undefined&&o.sent+o.delay>day)||
        ![9,10,11,12].includes(o.price)||!eligible(f,o.to,o.price)))return false;
      const responses=d.responses??[];
      if(responses.filter(r=>r.ok).length!==(d.trades??[]).filter(t=>external(t.to)).length)return false;
      for(const r of responses){
        if(!external(r.to)||!valid(r.to)||typeof r.ok!=='boolean'||!Number.isInteger(r.sent)||
          !Number.isInteger(r.day)||r.sent<d.day||r.day<=r.sent||r.day>day||r.day>=d.due||
          ![9,10,11,12].includes(r.price))return false;
        if(g&&r.day-r.sent!==2*g.econ.routes.find(a=>a.id===r.to).path.length)return false;
      }
      if(!d.trades){
        if(d.owner!==undefined||d.proceeds6||sum(d.claims)!==d.principal)return false;
        continue;
      }
      if(!d.funded||!d.trades.length||d.claims.length!==6||d.claims.some(n=>n!==0)||
        d.proceeds6?.length!==6||d.proceeds6.some(n=>n!==d.trades[0].price))return false;
      let owner='hogares',previous=8,when=d.day;
      for(const t of d.trades){
        if(t.from!==owner||!valid(t.to)||t.to===owner||!Number.isInteger(t.price)||
          !Number.isSafeInteger(t.day)||t.price<=previous||t.price>12||t.day<when||t.day>=d.due||t.day>day||
          t.net!==t.price*(Number(external(t.to))-Number(external(owner))))return false;
        if(external(t.to)&&!d.responses?.some(r=>r.ok&&r.day===t.day&&r.to===t.to&&r.price===t.price))return false;
        accounts.set(t.to,(accounts.get(t.to)??12)-t.price);
        if(accounts.get(t.to)<0)return false;
        if(owner!=='hogares')accounts.set(owner,accounts.get(owner)+t.price);
        net+=t.net;owner=t.to;previous=t.price;when=t.day;
      }
      if(d.owner!==owner)return false;
      for(const p of d.payments){
        accounts.set(owner,accounts.get(owner)+p.cash);
        if(external(owner))net-=p.cash;
      }
    }
    const book=f.capital;
    if(!book)return accounts.size===0;
    if(book.net!==net||book.accounts.length!==accounts.size||!accounts.size)return false;
    for(const a of book.accounts){
      if(!accounts.has(a.id)||accounts.get(a.id)!==a.cash||!Number.isSafeInteger(a.cash)||a.cash<0)return false;
      accounts.delete(a.id);
    }
    return accounts.size===0;
  }
  return {portfolio,summary,quote,holder,label,eligible,order,tick,credit,audit};
})();
