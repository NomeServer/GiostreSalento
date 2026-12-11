// Senza ritardo aggiunto: lo stato del comando cambia DENTRO lo stesso evento pointerdown (stesso compito JS, nessun fotogramma in mezzo)
import { open, sleep } from "./cdp.mjs";
const { ev, close } = await open({ ride: "crazy", port: +(process.argv[2] || 9631) });
await ev("document.querySelector('[data-tc=si]').click()");
await ev("(__cds.goAuto(),1)");
await sleep(12000);
await ev("(()=>{try{__cds.menu(false)}catch(e){};__cds.setCam('drone');document.querySelector('#tcmd').click()})()");
await sleep(1000);
console.log(
  await ev(`(()=>{const cv=__cds.renderer.domElement,out=[];
  for(const id of ['frenoP','frenoS','dir','luci','emerg','potP','gen','mot','crociA','crociB']){
    const p=__cds.mini.at(id),c=__cds.ctl[id],get=()=>c.type==='pot'?c.v:c.on,v0=get(),f0=__cds.renderer.info.render.frame;
    const o={clientX:p.x,clientY:p.y,pointerId:7,pointerType:'touch',isPrimary:true,button:0,buttons:1,bubbles:true};
    cv.dispatchEvent(new PointerEvent('pointerdown',o));
    if(c.type==='pot')cv.dispatchEvent(new PointerEvent('pointermove',{...o,clientY:p.y-20}));
    const v1=get(),stesso=__cds.renderer.info.render.frame===f0;
    cv.dispatchEvent(new PointerEvent('pointerup',{...o,buttons:0}));
    const v2=get();
    out.push(id.padEnd(6)+' dentro il pointerdown: '+(v1!==v0?'CAMBIATO':'invariato')+' (stesso fotogramma '+stesso+'), dopo il rilascio: '+(v2!==v0?'cambiato':'invariato'));
    // rimesso com'era
    if(c.type==='pot'){cv.dispatchEvent(new PointerEvent('pointerdown',o));cv.dispatchEvent(new PointerEvent('pointermove',{...o,clientY:p.y+20}));cv.dispatchEvent(new PointerEvent('pointerup',{...o,buttons:0}))}
    else if(v2!==v0){cv.dispatchEvent(new PointerEvent('pointerdown',o));cv.dispatchEvent(new PointerEvent('pointerup',{...o,buttons:0}))}
  }return out.join('\\n')})()`),
);
await close();
