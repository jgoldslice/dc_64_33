'use strict';
/* Today card order is an optional preference in the existing planner. */
(function(){
  const board=document.querySelector('#today > .v917-today-grid');
  if(!board||!window.BlueprintCardReorder)return;
  const compact=matchMedia('(max-width:649px),(max-height:599px)');
  const wideOrder=['schedule','habits','priorities','projects'];
  const phoneOrder=['priorities','schedule','habits','projects'];
  // Theme layouts are defaults. Keep the stored order available when previewing
  // a different layout, and switch back to manual placement on the next drag.
  const arrangements={
    forest:['habits','priorities','schedule','projects'],
    ocean:['schedule','priorities','projects','habits'],
    mountain:['priorities','projects','schedule','habits'],
    solar:['priorities','habits','schedule','projects']
  };
  const layout=document.getElementById('bpThemeLayout');
  let lastLayout;
  const reorder=window.BlueprintCardReorder({
    board,
    names:wideOrder,
    defaultOrder:()=>compact.matches?phoneOrder:wideOrder,
    // Saved five-card orders remain readable; the removed Tasks ID is ignored.
    dataset:'bpTodayCard',
    selector:id=>'.v917-'+id,
    cardSelector:'[data-bp-today-card]',
    classPrefix:'bp-today',
    isActive:()=>document.getElementById('today').classList.contains('active'),
    savedMessage:'Today card order saved.',
    saveOrder(order){
      const previous=state.todayCardOrder;
      const style=state.appStyle;
      state.todayCardOrder=order;
      if(style?.themeLayout)state.appStyle={...style,themeLayout:false};
      if(save(true)){
        lastLayout=JSON.stringify([compact.matches,order]);
        layout.hidden=false;
        layout.setAttribute('aria-checked','false');
        return true;
      }
      if(style)state.appStyle=style;
      if(previous===undefined)delete state.todayCardOrder;
      else state.todayCardOrder=previous;
      return false;
    }
  });
  if(!reorder)return;
  function sync(){
    const id=document.documentElement.dataset.landscape;
    const manual=Array.isArray(state.todayCardOrder);
    const useTheme=!manual||state.appStyle?.themeLayout===true;
    layout.hidden=!manual;
    layout.setAttribute('aria-checked',String(useTheme));
    const arrangement=id==='forest'&&!compact.matches?
      ['habits','projects','priorities','schedule']:arrangements[id];
    const order=useTheme?arrangement:state.todayCardOrder;
    // applyTheme also runs on ordinary planner refreshes. Leave an active
    // gesture alone unless the effective layout has actually changed.
    const key=JSON.stringify([compact.matches,order]);
    if(key===lastLayout)return;
    lastLayout=key;
    reorder.sync(order);
  }
  window.BlueprintTodayLayout={sync};
  sync();
  compact.addEventListener('change',sync);
  // Imports replace the planner in place.
  const importBackup=window.v74ImportBackup;
  if(typeof importBackup==='function'){
    window.v74ImportBackup=async function(...args){
      try{return await importBackup(...args);}
      finally{lastLayout=null;sync();}
    };
  }
})();
