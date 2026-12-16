'use strict';
// El intérprete produce candidatos. Solo el motor acepta órdenes.
globalThis.Lenguaje=(()=>{
  const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[.,;!¡]/g,' ').trim().replace(/\s+/g,' ');
  const offers=[
    /^(?:quiero |podemos |vamos a )?(?:ofrece|ofrecer|ofrezco|ofertar|oferta|paga|pagar|pago|dar|da|propone|proponer|negocia|negociar) (?:hasta )?(1|un|uno|dos|2) (?:bien|bienes)(?: (?:locales|local))?(?: (?:a cambio de|por) (?:1000|mil) raciones)?$/,
    /^(?:pedi|pedir|solicita|solicitar|comprar|compra|quiero|trae|consegui) (?:1000|mil) raciones (?:por|a cambio de|a|ofreciendo) (?:hasta )?(1|un|uno|dos|2) (?:bien|bienes)$/,
    /^(1|un|uno|dos|2) (?:bien|bienes) (?:por|a cambio de) (?:1000|mil) raciones$/
  ];
  const cases=[
    /^(?:pedi|pedir|solicita|solicitar|pido|quiero) (?:una )?prorroga y (?:verifica|verificar|revisa|revisar)(?: el acuerdo)?$/,
    /^(?:promete|prometer|prometo|confirma|confirmar) (?:las )?(?:doce|12) (?:t|toneladas)(?: a malta)?$/,
    /^(?:ofrece|ofrecer|ofrezco|propone|proponer) (?:solo )?(?:6|seis) (?:t|toneladas)(?: condicionales)?$/,
    /^(?:deja|dejar) vencer(?: la oferta)?$/
  ];
  function parse(text,file=false){
    const input=clean(text);
    if(file){const i=cases.findIndex(r=>r.test(input));return i>=0?i:null}
    for(const r of offers){
      const match=r.exec(input);if(match)return ['dos','2'].includes(match[1])?2:1;
    }
    return null;
  }
  // Las reservas se concilian incluso si la persona ya descartó la respuesta.
  function budget(limit=0){return {limit,spent:0,pending:{},calls:0}}
  function available(b){return b.limit-b.spent-Object.values(b.pending).reduce((s,n)=>s+n,0)}
  function reserve(b,id,max){
    if(!Number.isSafeInteger(max)||max<0||max>available(b)||b.calls>=10||Object.hasOwn(b.pending,id))
      throw Error('Falta cupo o un máximo verificable.');
    b.pending[id]=max;b.calls++;
  }
  function settle(b,id,cost){
    if(!Object.hasOwn(b.pending,id)||!Number.isSafeInteger(cost)||cost<0||cost>b.pending[id])
      throw Error('Cargo pendiente de conciliación.');
    b.spent+=cost;delete b.pending[id];
  }
  const prompt='Interpretá un pedido de compra de exactamente mil raciones. Respondé solo 1 o 2 según los bienes ofrecidos. Devolvé 0 si hay dudas, otra cantidad, condiciones, negación, órdenes adicionales o falta el pago.';
  let count=0,current;
  const ledger=budget();
  function cancel(){current?.abort();current=null}
  async function suggest(text,key,request=globalThis.fetch){
    if(!key.trim()||!text.trim()||new TextEncoder().encode(text).length>480)throw Error('Ingresá una clave y un pedido breve.');
    if(current)throw Error('Ya hay una consulta en curso.');
    const id=++count;reserve(ledger,id,0);
    const job=new AbortController();current=job;
    const timer=setTimeout(()=>job.abort(),15000);
    try{
      const response=await request('https://openrouter.ai/api/v1/chat/completions',{
        method:'POST',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:job.signal,
        headers:{Authorization:'Bearer '+key.trim(),'Content-Type':'application/json'},
        body:JSON.stringify({model:'openrouter/free',provider:{max_price:{prompt:0,completion:0,request:0},data_collection:'deny'},
          messages:[{role:'system',content:prompt},{role:'user',content:text}],max_completion_tokens:32,stream:false})});
      if(!response.ok)throw Error();
      const data=await response.json();
      if(data.usage?.cost===0)settle(ledger,id,0);
      const candidate=data.choices?.[0]?.message?.content?.trim();
      if(current!==job||job.signal.aborted||!['1','2'].includes(candidate)||data.usage?.cost!==0)return null;
      return Number(candidate);
    }catch{return null}
    finally{clearTimeout(timer);if(current===job)current=null}
  }
  return {parse,budget,reserve,settle,available,suggest,cancel,prompt,remaining:()=>10-ledger.calls};
})();
