'use strict';
/* Blueprint v9.4 — direct, finger-following navigation.
   One gesture owner: nested scrollers, buttons and Notes are excluded at
   touchstart and NEVER transfer control to tab navigation mid-gesture.
   Existing live views are moved, not cloned or remounted. */
(function(){
  const tabs=['today','week','myplan','brainstorm'];
  const main=document.querySelector('.shell main');
  if(!main)return;
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const paneProperties=['--v94-left','--v94-top','--v94-width','--v94-height'];
  const translate=x=>'translate3d('+x+'px,0,0)';
  const debug=window.__blueprintMotionDebug={
    prepares:0,snapshots:0,lastPrepareMs:0,lastSettleMs:0,interruptions:0,
    owner:null,liveTranslation:0
  };
  let gesture=null,motion=null,frame=0;
  const owners='.v817-date-scroller,#todayHabits,'+
    '#v815ZoomViewport,.v76-notebook-ui,.v81-project-rail,'+
    // Reorderable Library entries and editable project lists own their gestures.
    '#projectLibraryList,#projectActionsList,.week-table,[data-no-swipe],.bottom-nav,'+
    'input,textarea,select,button,canvas,video,a,summary,details,'+
    '[contenteditable],[role="slider"],[role="tablist"],[role="textbox"]';
  function protectedTarget(target){
    if(!(target instanceof Element)||target.closest(owners))return true;
    // Only nested horizontal scrollers own a swipe. The main view itself can
    // report incidental scrollWidth from long titles; do not block all tabs.
    for(let n=target;n&&n!==main;n=n.parentElement){
      if(!(n instanceof HTMLElement))continue;
      const style=getComputedStyle(n);
      if((style.overflowX==='auto'||style.overflowX==='scroll')&&
        n.scrollWidth>n.clientWidth+8)return true;
    }
    return false;
  }
  function overlayOpen(){
    if(document.querySelector('.modal-back.open'))return true;
    for(const el of document.querySelectorAll('dialog[open],[role="dialog"],.opening-overlay')){
      // Most dialogs stay mounted inside hidden backdrops. Skip their geometry.
      if(el.closest('[hidden],#modalBack:not(.open)'))continue;
      if(el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden')return true;
    }
    return false;
  }
  function cancelFrame(){
    if(frame){cancelAnimationFrame(frame);frame=0;}
  }
  function cleanup(){
    cancelFrame();
    const m=motion;motion=null;
    if(!m)return;
    m.lens?.remove();
    if(m.timer)clearTimeout(m.timer);
    for(const animation of m.animations)animation.cancel();
    for(const {node,transform,priority} of m.panes){
      node.classList.remove('v94-live-pane','v94-live-source','v94-live-target');
      for(const property of paneProperties)node.style.removeProperty(property);
      node.style.setProperty('transform',transform,priority);
    }
    m.parent.style.minHeight=m.parentMinHeight;
    m.target.inert=m.targetInert;
    if(m.targetAria===null)m.target.removeAttribute('aria-hidden');
    else m.target.setAttribute('aria-hidden',m.targetAria);
    document.body.classList.remove('v94-sliding-tabs');
    debug.liveTranslation=0;
  }
  function finish(commit){
    if(!motion)return;
    const {source,to}=motion;
    cleanup();
    if(commit&&source.classList.contains('active'))tab(to,{swiped:true});
  }
  function prepare(from,to,direction){
    if(motion)return;
    const start=performance.now();
    const source=document.getElementById(from),target=document.getElementById(to);
    if(!source||!target)return;
    const rect=source.getBoundingClientRect(),parent=source.parentElement;
    if(!rect.width)return;
    const easing=getComputedStyle(document.documentElement).getPropertyValue('--blueprint-motion-ease').trim()||'ease-out';
    const parentMinHeight=parent.style.minHeight;
    const height=Math.max(parent.getBoundingClientRect().height,source.offsetHeight);
    const lens=window.BlueprintGlass?.track(from,to);
    parent.style.minHeight=Math.ceil(height)+'px';
    const current={
      source,target,to,direction,lens,width:rect.width,parent,parentMinHeight,easing,
      targetInert:target.inert,targetAria:target.getAttribute('aria-hidden'),
      panes:[source,target].map(node=>({node,transform:node.style.transform,
        priority:node.style.getPropertyPriority('transform')})),
      timer:0,animations:[],commit:false
    };
    for(const node of [source,target]){
      node.style.setProperty('--v94-left',rect.left+'px');
      node.style.setProperty('--v94-top',rect.top+'px');
      node.style.setProperty('--v94-width',rect.width+'px');
      node.style.setProperty('--v94-height',Math.max(rect.height,innerHeight-rect.top)+'px');
      node.classList.add('v94-live-pane');
    }
    source.classList.add('v94-live-source');
    target.classList.add('v94-live-target');
    target.inert=true;
    target.setAttribute('aria-hidden','true');
    document.body.classList.add('v94-sliding-tabs');
    motion=current;
    debug.prepares++;
    debug.lastPrepareMs=performance.now()-start;
    paint(0);
  }
  function paint(px){
    if(!motion)return;
    const m=motion;
    const travel=clamp(px*m.direction,0,m.width)*m.direction;
    if(travel===m.travel)return;
    m.travel=travel;
    m.source.style.transform=translate(travel);
    m.target.style.transform=translate(travel-m.direction*m.width);
    m.lens?.paint(Math.abs(travel)/m.width);
    debug.liveTranslation=travel;
  }
  function paintSoon(px){
    if(!motion)return;
    motion.nextPixels=px;
    if(frame)return;
    frame=requestAnimationFrame(()=>{frame=0;if(motion)paint(motion.nextPixels);});
  }
  function settle(commit,velocity,releasePixels=motion?.nextPixels){
    const m=motion;
    if(!m)return;
    cancelFrame();
    if(Number.isFinite(releasePixels))paint(releasePixels);
    const position=Math.abs(m.travel)/m.width;
    const remaining=commit?1-position:position;
    const duration=reducedMotion.matches||!remaining?0:Math.round(clamp(
      70+remaining*165/(1+Math.min(Math.abs(velocity),1)),70,235));
    debug.lastSettleMs=duration;
    m.commit=commit;
    if(!duration||typeof m.source.animate!=='function'){finish(commit);return;}
    // Explicit endpoints let the browser settle transforms without forcing layout.
    const width=m.direction*m.width,end=commit?width:0;
    const animate=(node,offset)=>node.animate([
      {transform:translate(m.travel-offset)}, {transform:translate(end-offset)}
    ],{duration,easing:m.easing,fill:'both'});
    m.animations.push(animate(m.source,0),animate(m.target,width));
    m.lens?.settle(commit,duration,m.easing);
    const complete=()=>{if(motion===m)finish(commit);};
    m.animations[0].onfinish=complete;
    m.timer=setTimeout(complete,duration+75);
  }
  function interrupt(){
    if(!motion)return;
    debug.interruptions++;
    finish(motion.commit===true);
  }
  main.addEventListener('touchstart',e=>{
    interrupt();
    gesture=null;debug.owner=null;
    if(e.touches.length!==1||protectedTarget(e.target)||overlayOpen()||
      window.getSelection()?.toString().trim())return;
    const active=document.querySelector('.view.active');
    if(!active||!tabs.includes(active.id)||!active.contains(e.target))return;
    // A workspace Overview is still navigable. Only drawing/editing modes
    // are protected wholesale; the Library/list/controls are guarded by owners.
    if(active.id==='brainstorm'&&!document.getElementById('projectWorkspace')?.hidden){
      const notes=document.getElementById('projectNotes');
      const sketch=document.getElementById('projectSketch');
      if((notes&&!notes.hidden)||(sketch&&!sketch.hidden))return;
    }
    const touch=e.touches[0];
    if(touch.touchType==='stylus'||touch.clientX<28||
      touch.clientX>innerWidth-28)return;
    gesture={id:touch.identifier,from:active.id,x:touch.clientX,y:touch.clientY,
      direction:0,to:null,locked:false,vertical:false,
      points:[{x:touch.clientX,t:performance.now()}]};
  },{passive:true});
  main.addEventListener('touchmove',e=>{
    const g=gesture;
    if(!g||e.touches.length!==1||e.touches[0].identifier!==g.id)return;
    const touch=e.touches[0],dx=touch.clientX-g.x,dy=touch.clientY-g.y;
    const now=performance.now();
    g.points.push({x:touch.clientX,t:now});
    while(g.points.length>10||now-g.points[0].t>=140)g.points.shift();
    if(!g.locked){
      if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)*1.2){
        g.vertical=true;gesture=null;return;
      }
      if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(dy)*1.3)return;
      const direction=dx<0?-1:1;
      // Follow the same live destinations as the dock, including manual overrides.
      const order=document.documentElement.dataset.duo
        ? tabs.filter(id=>!document.querySelector('.bottom-nav [data-tab="'+id+'"]')?.hidden)
        : tabs;
      const next=order.indexOf(g.from)+(direction<0?1:-1);
      if(next<0||next>=order.length){gesture=null;return;}
      g.locked=true;g.direction=direction;g.to=order[next];
      debug.owner='tabs';
      if(!reducedMotion.matches)prepare(g.from,g.to,direction);
    }
    if(e.cancelable)e.preventDefault();
    if(motion)paintSoon(dx);
  },{passive:false});
  main.addEventListener('touchend',e=>{
    if(!gesture)return;
    const g=gesture;gesture=null;debug.owner=null;
    if(!g.locked||e.changedTouches.length!==1||
      e.changedTouches[0].identifier!==g.id||overlayOpen()){
      if(motion)settle(false,0);
      return;
    }
    const touch=e.changedTouches[0],dx=touch.clientX-g.x,dy=touch.clientY-g.y;
    const now=performance.now();
    const sample=g.points.find(p=>now-p.t>=12);
    const dt=sample?now-sample.t:0;
    const velocity=dt?(touch.clientX-sample.x)*g.direction/dt:0;
    const distance=dx*g.direction;
    const threshold=Math.min(95,Math.max(70,innerWidth*.21));
    const commit=(distance>=threshold||(distance>=36&&velocity>=.5))&&
      Math.abs(dx)>Math.abs(dy)*1.3;
    if(motion)settle(commit,velocity,dx);
    else if(commit)tab(g.to);
  },{passive:true});
  main.addEventListener('touchcancel',()=>{
    gesture=null;debug.owner=null;if(motion)settle(false,0);
  },{passive:true});
  const nav=document.querySelector('.bottom-nav');
  function cancelForNavigation(){gesture=null;debug.owner=null;cleanup();}
  nav?.addEventListener('pointerdown',cancelForNavigation,true);
  nav?.addEventListener('click',cancelForNavigation,true);
  reducedMotion.addEventListener('change',event=>{
    if(event.matches&&motion)finish(motion.commit);
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){gesture=null;if(motion)finish(motion.commit);}
  });
  window.addEventListener('pagehide',()=>{gesture=null;if(motion)finish(motion.commit);});
  window.addEventListener('resize',()=>{gesture=null;if(motion)cleanup();},{passive:true});
})();
