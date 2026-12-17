'use strict';
// Mercado parcial de veinte sacos. El depósito del molino queda fuera del stock comunitario.
globalThis.Plaza=(()=>{
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  const basket=price=>price*2+4;
  const rate=(now,before)=>before?Math.round(1000*(now/before-1))/10:null;
  function plan(last,available,financing,stock=last?.left??0){
    const change=!last?0:last.left?-1:last.solvent>0?1:0;
    const price=Math.max(5,(last?.price??6)+change);
    const produced=Math.min(20-stock,available,Math.floor(financing/5));
    return {price,produced,cost:produced*5,offered:stock+produced,jobs:Math.ceil(produced/4),
      reason:!last?'Oferta inicial':change<0?'Sobraron sacos':change>0?'Pedidos solventes sin cubrir':'Sin presión de precio'};
  }
  function launch(g,day){
    const c=g.civic,f=c.finance;
    check(c.money&&!c.plaza,'Primero abrí el mercado monetario en Hacienda.');
    check(Gobierno.seats(g,'coin')>=3,'El mercado necesita tres apoyos.');
    const credit=f&&f.rounds===0?100:0;
    c.plaza={day,cash:f?0:100,initial:f?0:100,used:0,earned:0,store:0,issued:0,
      rounds:0,history:[],sponsor:8,aid:null,prepaid:credit,loans:f?.loans??0,received:credit,unit:'UM-'+(g.id+1)};
  }
  function quote(g){
    const c=g.civic;
    return {unit:c.plaza?.unit??'UM-'+(g.id+1),day:c.money.last.day,price:c.money.last.price};
  }
  function release(g){
    const p=g.civic?.plaza;
    if(p){g.stock+=p.store;p.store=0}
  }
  // El banco mantiene la baja hasta cobrar. El molino solo reinvierte caja propia.
  function reschedule(w,g,buffer){
    const c=g.civic,p=c.plaza,f=c.finance;
    check(p&&f?.firm.impaired&&f.firm.arrears&&!p.plan?.active,'Hace falta una deuda dada de baja y sin convenio vigente.');
    check([10,20].includes(buffer)&&Gobierno.seats(g,'protect')>=3,'Se necesitan tres apoyos y un límite de 10 o 20 UM.');
    check(!f.bank.pending,'Hay retiros sin atender. La entidad no puede diferir el cobro.');
    const a=f.firm;
    if(!p.coverage){
      p.coverage=true;
      p.denied=g.people>=20?c.money.last?.unmet??0:0;
    }
    p.plan={day:w.day,author:g.politics.leader,active:true,buffer,rounds:0,
      debt:a.principal+a.interest,initialLoss:f.bank.loss,paid:0,principal:0,loan:f.loans};
    c.support=Math.max(0,c.support-2);
    return 'El convenio reserva hasta '+buffer+' UM para insumos durante seis ruedas. El banco recibe el excedente. Costo político · dos puntos.';
  }
  function recover(w,g){
    const c=g.civic,f=c.finance,a=f.firm,b=f.bank,t=c.plaza.plan;
    t.rounds++;
    const cash=Math.max(0,a.cash-t.buffer);
    const interest=Math.min(a.interest,cash),principal=Math.min(a.impaired,cash-interest);
    const payment=interest+principal;
    a.cash-=payment;a.paid+=payment;a.principal-=principal;a.interest-=interest;a.impaired-=principal;
    a.arrears=!!(a.interest+a.principal);
    b.cash+=payment;b.interest+=interest;b.loss-=principal;
    t.paid+=payment;t.principal+=principal;
    if(!a.arrears||t.rounds===6){t.active=false;t.end=w.day}
    Credito.withdraw(f,0);Credito.report(f,w.day);
    Intercambio.record(w,g,'Convenio','Rueda '+t.rounds+' · el banco cobró '+payment+' UM. Deuda legal restante · '+(a.principal+a.interest)+' UM.');
    return {payment,remaining:a.principal+a.interest,equity:Credito.equity(b)};
  }
  function validPlan(p,f){
    const t=p.plan;
    if(!t)return true;
    if(!f||![10,20].includes(t.buffer)||![t.rounds,t.debt,t.initialLoss,t.paid,t.principal].every(x=>Number.isSafeInteger(x)&&x>=0))return false;
    return t.rounds<=6&&t.principal<=t.paid&&t.principal<=t.initialLoss&&t.paid<=t.debt&&
      t.active===(t.rounds<6&&t.paid<t.debt)&&
      (t.loan<f.loans&&!t.active||t.loan===f.loans&&(t.debt===t.paid+f.firm.principal+f.firm.interest&&t.initialLoss===t.principal+f.bank.loss));
  }
  function round(w,g){
    const c=g.civic,m=c.money,p=c.plaza,f=c.finance;
    const prior=p.history[0];
    if(f&&f.loans>p.loans){
      const draw=100*(f.loans-p.loans);
      p.prepaid+=draw;p.received+=draw;p.loans=f.loans;
    }
    const planActive=p.plan?.active;
    const working=f?Math.max(0,f.firm.cash-f.firm.wages):0;
    const budget=p.prepaid+p.cash+(planActive?Math.min(working,p.plan.buffer):
      f?Math.max(0,working-f.firm.principal-f.firm.interest):0);
    const slots=Math.max(0,g.adults-Gobierno.effects(g).busy-g.region.duty);
    const supply=Math.min(g.stock,slots*4,Math.max(0,(Gobierno.days(g)<15?16:20)-p.store));
    const next=plan(prior,supply,budget,p.store);
    const paid=Math.min(p.prepaid,next.cost);
    p.prepaid-=paid;
    const local=Math.min(next.cost-paid,p.cash);
    p.cash-=local;p.used+=next.cost;
    const corporate=next.cost-paid-local;
    if(corporate){
      f.firm.cash-=corporate;f.firm.inputs=(f.firm.inputs||0)+corporate;
      p.received+=corporate;
    }
    g.region.duty+=next.jobs;
    const credit=f?.bond&&!f.bond.funded;
    const policy=credit?'early':p.issue?'issue':m.policy;
    const sale=Gobierno.market(next.offered,next.price,policy,i=>CivilSim.random(w.seed+61,g.id,w.day+i));
    if(p.issue&&!credit){p.issue=false;p.issued+=12}
    // El remanente no puede venderse ni consumirse dos veces.
    g.stock+=p.store-sale.left;p.store=sale.left;
    if(f)Credito.monthly(w,g,sale);
    else {p.cash+=sale.receipts;p.earned+=sale.receipts}
    const potential=Gobierno.market(20,next.price,policy).sold;
    const index=basket(next.price);
    const entry={...next,day:w.day,left:sale.left,sold:sale.sold,solvent:potential-sale.sold,index,
      inflation:rate(index,prior?.index),receipts:sale.receipts,finance:budget,policy};
    if(planActive)entry.recovery=recover(w,g);
    p.history.unshift(entry);p.history.length=Math.min(12,p.history.length);p.rounds++;
    m.last={...sale,day:w.day};m.turnover+=sale.receipts;m.transfers+=sale.tax;m.lost+=sale.unmet;
    c.excluded=sale.unmet;
    if(p.coverage)p.denied=sale.unmet;
    if(sale.unmet)c.support=Math.max(0,c.support-2);
    Intercambio.record(w,g,'Mercado',entry.reason+' · '+next.produced+' sacos nuevos, '+sale.sold+' vendidos a '+sale.price+' '+p.unit+'.');
  }
  function rescue(f,p,kind){
    check(f&&!p.aid&&p.sponsor>=8&&['capital','liquidity'].includes(kind),'Sin aportante o asistencia ya comprometida.');
    const b=f.bank;
    check(b.pending||Credito.equity(b)<0,'No hay retiros pendientes ni déficit patrimonial.');
    p.sponsor-=8;p.aid=kind;b.cash+=8;
    if(kind==='capital')b.capital+=8;else b.assistance+=8;
    Credito.withdraw(f,0);
  }
  function order(w,g,type,value){
    if(type==='workout')return reschedule(w,g,value);
    const c=g.civic,p=c.plaza,f=c.finance;
    if(type==='prices'){
      launch(g,w.day);
      if(value==='coverage')c.plaza.coverage=true;
      return 'El molino revisará producción y precios desde la próxima ronda.';
    }
    check(p,'Habilitá la revisión de precios.');
    if(type==='issue'){
      check(!p.issue&&f&&Credito.equity(f.bank)>0&&Gobierno.seats(g,'coin')>=3,'Hace falta una carta bancaria solvente, mayoría y una orden libre.');
      check(!f.bond||f.bond.funded,'Primero tiene que liquidarse la transferencia con deuda.');
      p.issue=true;return 'El consejo autorizó 12 UM fiduciarias para la próxima transferencia sin deuda.';
    }
    if(['capital','liquidity'].includes(type)){
      rescue(f,p,type);Credito.report(f,w.day);
      c.support=Math.max(0,c.support-2);
      return type==='capital'?'La mutual aportó 8 UM y recibió una participación en el banco.':'La mutual prestó 8 UM. El banco conserva el pasivo.';
    }
    throw Error('Medida regional desconocida.');
  }
  function audit(g){
    const c=g.civic,p=c.plaza,f=c.finance;
    return validPlan(p,f)&&[p.cash,p.prepaid,p.used,p.earned,p.store,p.sponsor,p.issued].every(x=>Number.isSafeInteger(x)&&x>=0)&&
      p.store<=20&&p.initial+p.earned+p.received===p.used+p.cash+p.prepaid&&
      p.sponsor+(p.aid?8:0)===8&&(!p.aid||(p.aid==='capital'?f.bank.capital===18:f.bank.assistance===8));
  }
  return {basket,rate,plan,quote,release,round,rescue,order,audit};
})();
