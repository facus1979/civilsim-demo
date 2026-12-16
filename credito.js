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
    for(let i=0;i<6;i++){
      const n=Math.min(d.claims[i],left);left-=n;d.claims[i]-=n;
    }
    d.paid+=cash;f.publicCash-=cash;d.arrears=!!(d.principal+d.interest);
    d.payments.push({day,leader,cash,fee});
    if(!d.arrears){f.history.push(d);f.bond=null}
    return cash;
  }
  function audit(f){
    const b=f.bank,a=f.firm,debts=f.history.concat(f.bond||[]);
    return [b.cash,b.pending,b.deposits,b.principal,a.cash,a.principal,a.wages,a.interest,a.workers,f.publicCash,...b.holders]
      .every(n=>Number.isSafeInteger(n)&&n>=0)&&b.pending<=b.deposits&&
      b.holders.every((n,i)=>n+b.receipts[i]===55)&&b.deposits===sum(b.holders)&&
      b.deposits+b.withdrawn===110&&equity(b)===b.capital+b.interest-b.loss&&
      b.principal===a.principal-(a.impaired||0)&&a.turnover===a.cash+a.workers+f.levies+a.paid+(a.inputs||0)&&
      a.paid===a.suppliers-a.principal+b.interest&&a.suppliers===100*f.loans&&
      a.workers+a.wages+f.levies-sum((f.businessTaxes||[]).map(x=>x.amount))===12*f.loans&&
      b.interest+a.interest===8*f.loans&&
      debts.every(d=>d.principal===sum(d.claims)&&d.paid+d.principal+d.interest===13&&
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
  function order(w,g,type){
    const c=g.civic,f=c.finance;
    if(type==='bank'){
      check(!f&&c.money&&c.treasury>=1&&g.people>=20,'Se necesita mercado monetario, población y un bien público.');
      check(Gobierno.seats(g,'coin')>=3,'El consejo rechazó la carta bancaria.');
      c.treasury--;c.spent++;c.finance=open(w.day,g.politics.leader);report(c.finance,w.day);
      return 'Carta bancaria aprobada. El molino recibió 100 UM para proveedores. Vence al próximo mercado.';
    }
    check(f,'Primero habilitá el banco.');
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
