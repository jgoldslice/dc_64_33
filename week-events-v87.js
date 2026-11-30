'use strict';
/* Canvas v8.7: lightweight event entry from Week. Same state.events storage. */
(function(){
  const grid=document.getElementById('weekGrid');
  const add=document.getElementById('addWeekEvent');
  if(!grid||!add)return;
  const overlay=document.createElement('div');
  overlay.id='v87EventBack';
  overlay.className='v87-event-back';
  overlay.hidden=true;
  overlay.innerHTML=[
    '<form id="v87EventForm" class="v87-event-sheet" role="dialog" aria-modal="true" aria-labelledby="v87EventTitle">',
      '<div class="v87-event-heading"><h2 id="v87EventTitle">Add event</h2>',
        '<button type="button" id="v87EventClose" class="v87-event-close" aria-label="Close event form">×</button></div>',
      '<div class="v87-event-content">',
      '<p id="v87EventDate" class="v87-event-date"></p>',
      '<div class="v816-modal-week-controls v817-date-heading" aria-label="Selected event week">'+
        '<span id="v816EventWeek" aria-live="polite"></span>'+
      '</div>',
      '<div id="v87EventDates" class="v87-event-days v817-date-scroller" tabindex="0" role="group" aria-label="Swipe horizontally to see calendar weeks and choose a day"></div>',
      '<label class="v87-event-label" for="v87EventName">Event name',
        '<input id="v87EventName" name="title" type="text" maxlength="160" placeholder="What\'s happening?" autocomplete="off" required></label>',
      '<label class="v87-event-label" for="v87EventTime">Time',
        '<input id="v87EventTime" name="time" type="time" value="09:00" required></label>',
      '</div>',
      '<div class="v87-event-actions">',
        '<button type="button" id="v87EventCancel" class="secondary-button">Cancel</button>',
        '<button type="submit" class="primary-button">Add event</button>',
      '</div>',
    '</form>'
  ].join('');
  document.body.append(overlay);
  const form=overlay.querySelector('#v87EventForm');
  const label=overlay.querySelector('#v87EventDate');
  const dates=overlay.querySelector('#v87EventDates');
  const name=overlay.querySelector('#v87EventName');
  const time=overlay.querySelector('#v87EventTime');
  const cancel=overlay.querySelector('#v87EventCancel');
  const x=overlay.querySelector('#v87EventClose');
  const eventWeek=overlay.querySelector('#v816EventWeek');
  const previousGrid=document.getElementById('v817WeekPrev');
  const nextGrid=document.getElementById('v817WeekNext');
  const weekWindow=document.getElementById('v817WeekViewport');
  let chosen='',previous=null,modalWeek=null,trackWeek=null;
  let dateScrollTimer=null,dateScrollLocked=false,calendarScrollTimer=null;
  let calendarScrollLocked=false,calendarGesture=null,dateGesture=null;
  const weekDates=()=>Array.from({length:7},(_,i)=>iso(plusDays(modalWeek||startOfWeek(selectedWeek),i)));
  const friendly=date=>new Date(date+'T12:00:00').toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'});
  function valid(date){return /^\d{4}-\d{2}-\d{2}$/.test(date)&&weekDates().includes(date);}
  const stamp=day=>new Date(day+'T12:00:00');
  const weekdayIndex=date=>(stamp(date).getDay()+6)%7;
  function weekLabelText(week){
    const a=plusDays(week,0),b=plusDays(week,6);
    const short=d=>d.toLocaleDateString('en-US',{month:'short',day:'numeric'});
    return short(a)+' – '+short(b)+(a.getFullYear()!==b.getFullYear()?' '+b.getFullYear():'');
  }
  function displayChosen(){
    if(chosen)label.textContent=friendly(chosen);
    if(modalWeek)eventWeek.textContent=weekLabelText(modalWeek);
    dates.querySelectorAll('[data-v87-date]').forEach(button=>{
      const on=button.dataset.v87Date===chosen;
      button.setAttribute('aria-pressed',String(on));
    });
  }
  function centerDates(){
    if(overlay.hidden||!dates.clientWidth)return;
    dateScrollLocked=true;
    dates.style.scrollSnapType='none';
    dates.scrollLeft=dates.clientWidth;
    // Restore native snap after the recenter operation has taken effect.
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      dates.style.scrollSnapType='';
      dateScrollLocked=false;
    }));
  }
  function renderDays(){
    if(!modalWeek)return;
    // An old scrollend or fallback must never override a freshly selected
    // day when the 3-week strip is replaced and recentered.
    clearTimeout(dateScrollTimer);
    dateScrollLocked=true;
    trackWeek=startOfWeek(modalWeek);
    const track=document.createElement('div');
    track.className='v817-date-track';
    for(let offset=-1;offset<=1;offset++){
      const week=plusDays(trackWeek,offset*7);
      const page=document.createElement('div');
      page.className='v817-date-week';
      page.dataset.weekStart=iso(week);
      for(let i=0;i<7;i++){
        const day=iso(plusDays(week,i));
        const chip=document.createElement('button');
        chip.type='button';chip.className='v87-day-option';
        chip.dataset.v87Date=day;
        chip.textContent=stamp(day).toLocaleDateString('en-US',{weekday:'short',day:'numeric'});
        chip.setAttribute('aria-label',friendly(day));
        chip.setAttribute('aria-pressed',String(day===chosen));
        chip.addEventListener('click',()=>choose(day));
        page.append(chip);
      }
      track.append(page);
    }
    dates.replaceChildren(track);
    displayChosen();
    requestAnimationFrame(centerDates);
  }
  function choose(date){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
    clearTimeout(dateScrollTimer);
    const nextWeek=startOfWeek(stamp(date));
    const switched=!modalWeek||iso(modalWeek)!==iso(nextWeek);
    chosen=date;modalWeek=nextWeek;
    if(switched&&!overlay.hidden)renderDays();
    else displayChosen();
  }
  function shiftDateWeek(step){
    if(overlay.hidden||!modalWeek)return;
    const day=chosen?weekdayIndex(chosen):0;
    modalWeek=plusDays(modalWeek,7*step);
    chosen=iso(plusDays(modalWeek,day));
    renderDays();
  }
  function settleDateScroll(){
    if(dateScrollLocked||overlay.hidden||!dates.clientWidth||dateGesture)return;
    const page=Math.max(0,Math.min(2,Math.round(dates.scrollLeft/dates.clientWidth)));
    // A swipe is provisional until native scrolling settles. A partial drag
    // returning to the center must not silently change the selected date.
    if(page===1)return;
    dateScrollLocked=true;clearTimeout(dateScrollTimer);
    const day=chosen?weekdayIndex(chosen):0;
    modalWeek=plusDays(trackWeek,(page-1)*7);
    chosen=iso(plusDays(modalWeek,day));
    renderDays(); // Recenters while locked; one gesture commits exactly once.
  }
  dates.addEventListener('scroll',()=>{
    if(dateScrollLocked||overlay.hidden)return;
    clearTimeout(dateScrollTimer);
    // Preserve the conservative date-picker fallback. It deliberately waits
    // for delayed Safari momentum before deciding a selected event date;
    // selecting a day itself clears pending timers in choose().
    dateScrollTimer=setTimeout(settleDateScroll,280);
  },{passive:true});
  dates.addEventListener('scrollend',()=>{clearTimeout(dateScrollTimer);settleDateScroll();},{passive:true});
  dates.addEventListener('keydown',e=>{
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
    e.preventDefault();
    shiftDateWeek(e.key==='ArrowRight'?1:-1);
  });
  // Native momentum and CSS scroll-snap handle real iPad finger gestures.
  // Synthesized browser tests do not produce native scrolling, so keep a
  // small synthetic-only touch fallback; it never runs for trusted touches.
  dates.addEventListener('touchstart',e=>{
    if(e.touches.length!==1){dateGesture=null;return;}
    const t=e.touches[0];
    dateGesture={x:t.clientX,y:t.clientY,left:dates.scrollLeft};
  },{passive:true});
  dates.addEventListener('touchend',e=>{
    if(!dateGesture||e.changedTouches.length!==1)return;
    const g=dateGesture,t=e.changedTouches[0];dateGesture=null;
    const dx=t.clientX-g.x,dy=t.clientY-g.y;
    if(Math.abs(dx)>64&&Math.abs(dx)>Math.abs(dy)*1.5&&
      Math.abs(dates.scrollLeft-g.left)<6){
      // A fast flick can end before Safari moves the snap strip.
      // Commit once immediately rather than waiting for delayed momentum.
      dateScrollLocked=true;clearTimeout(dateScrollTimer);
      shiftDateWeek(dx<0?1:-1);
    }else{
      // If the finger was held still, scrollend/debounce may already have
      // fired while the gesture guard was active; settle after release.
      clearTimeout(dateScrollTimer);
      dateScrollTimer=setTimeout(settleDateScroll,280);
    }
  },{passive:true});
  dates.addEventListener('touchcancel',()=>{dateGesture=null;},{passive:true});

  // Calendar: a native three-week scroll-snap track shows preceding and
  // following dates as the user drags. Keep the original #weekGrid centered
  // so existing per-day click handlers, data selectors and saved events work.
  function weekMarkup(start){
    const days=Array.from({length:5},(_,i)=>dayCard(iso(plusDays(start,i)))).join('');
    const weekend=[5,6].map(i=>{
      const d=plusDays(start,i),date=iso(d);
      return '<div class="weekend-half" data-week-event-date="'+date+'">'+
        '<div class="day-top"><span>'+weekDay(d)+'</span>'+
        '<span class="day-date">'+format(d)+'</span></div>'+dayLines(date)+'</div>';
    }).join('');
    return days+'<div class="day-card weekend">'+weekend+'</div>';
  }
  function centerCalendar(){
    if(!weekWindow||!weekWindow.clientWidth)return;
    calendarScrollLocked=true;
    weekWindow.style.scrollSnapType='none';
    weekWindow.scrollLeft=weekWindow.clientWidth;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      weekWindow.style.scrollSnapType='';
      calendarScrollLocked=false;
    }));
  }
  function renderAdjacentWeeks(){
    if(!weekWindow||!previousGrid||!nextGrid)return;
    previousGrid.innerHTML=weekMarkup(plusDays(selectedWeek,-7));
    nextGrid.innerHTML=weekMarkup(plusDays(selectedWeek,7));
    requestAnimationFrame(centerCalendar);
  }
  function shiftCalendar(step){
    const button=document.getElementById(step>0?'nextWeek':'prevWeek');
    button?.click();
    // Week selection is controlled by the existing main calendar model.
  }
  document.getElementById('v94WeekBack')?.addEventListener('click',()=>shiftCalendar(-1));
  document.getElementById('v94WeekForward')?.addEventListener('click',()=>shiftCalendar(1));
  function settleCalendar(){
    if(calendarScrollLocked||calendarGesture||!weekWindow?.clientWidth)return;
    const page=Math.max(0,Math.min(2,Math.round(weekWindow.scrollLeft/weekWindow.clientWidth)));
    if(page!==1){
      // Lock before render() so a second scrollend/timer cannot skip a week.
      calendarScrollLocked=true;clearTimeout(calendarScrollTimer);
      shiftCalendar(page===2?1:-1);
    }
  }
  if(weekWindow && !weekWindow.classList.contains('v94-week-static')){
    const observer=new MutationObserver(renderAdjacentWeeks);
    observer.observe(grid,{childList:true});
    renderAdjacentWeeks();
    // Week is often hidden on launch. Recenter once it becomes visible,
    // otherwise the first tab visit could show the previous-week preview.
    if(typeof ResizeObserver==='function'){
      const weekSizeObserver=new ResizeObserver(()=>centerCalendar());
      weekSizeObserver.observe(weekWindow);
    }
    new MutationObserver(()=>requestAnimationFrame(centerCalendar))
      .observe(document.getElementById('week'),{attributes:true,attributeFilter:['class']});
    // Use native scroll-snap and scrollend first, with a bounded Safari
    // fallback after motion stops rather than a fixed 280ms wait.
    weekWindow.addEventListener('scroll',()=>{
      if(calendarScrollLocked)return;
      clearTimeout(calendarScrollTimer);
      calendarScrollTimer=setTimeout(settleCalendar,155);
    },{passive:true});
    weekWindow.addEventListener('scrollend',()=>{
      clearTimeout(calendarScrollTimer);
      settleCalendar();
    },{passive:true});
    weekWindow.addEventListener('touchstart',e=>{
      if(e.touches.length!==1){calendarGesture=null;return;}
      const t=e.touches[0];
      calendarGesture={x:t.clientX,y:t.clientY,left:weekWindow.scrollLeft};
    },{passive:true});
    weekWindow.addEventListener('touchend',e=>{
      if(!calendarGesture||e.changedTouches.length!==1)return;
      const g=calendarGesture,t=e.changedTouches[0];calendarGesture=null;
      const dx=t.clientX-g.x,dy=t.clientY-g.y;
      if(Math.abs(dx)>=65&&Math.abs(dx)>Math.abs(dy)*1.5&&
         Math.abs(weekWindow.scrollLeft-g.left)<6){
        calendarScrollLocked=true;clearTimeout(calendarScrollTimer);
        shiftCalendar(dx<0?1:-1);
      }else{
        clearTimeout(calendarScrollTimer);
        calendarScrollTimer=setTimeout(settleCalendar,155);
      }
    },{passive:true});
    weekWindow.addEventListener('touchcancel',()=>{calendarGesture=null;},{passive:true});
    weekWindow.addEventListener('keydown',e=>{
      if(e.target!==weekWindow||(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'))return;
      e.preventDefault();shiftCalendar(e.key==='ArrowRight'?1:-1);
    });
  }

  function close(restore=true){
    if(overlay.hidden)return;
    overlay.hidden=true;form.reset();chosen='';modalWeek=null;
    if(restore)(previous?.isConnected?previous:add).focus({preventScroll:true});
    previous=null;
  }
  function open(date,fromDay,trigger){
    if(!overlay.hidden)close(false);
    previous=trigger||document.activeElement;
    modalWeek=startOfWeek(selectedWeek);
    const week=weekDates();
    if(!week.includes(date))date=week.includes(localToday())?localToday():week[0];
    renderDays();
    form.reset();choose(date);overlay.hidden=false;
    // The strip needs a laid-out width before we scroll to its middle week.
    requestAnimationFrame(()=>{centerDates();});
  }
  // A single date sheet provides a complete, scrollable list without changing
  // the underlying task or event model. Checkoffs still use the app handler.
  const dayBack=document.createElement('div');
  dayBack.id='bpDayBack';dayBack.className='v87-event-back bp-day-back';dayBack.hidden=true;
  dayBack.innerHTML='<section class="v87-event-sheet bp-day-sheet" role="dialog" aria-modal="true" aria-labelledby="bpDayTitle">'+
    '<div class="v87-event-heading"><h2 id="bpDayTitle"></h2><button type="button" class="v87-event-close" data-bp-day-close aria-label="Close day">×</button></div>'+
    '<div id="bpDayContent" class="bp-day-content"></div><div class="bp-day-actions"><button type="button" class="secondary-button bp-day-add" data-bp-day-task>+ Add task</button><button type="button" class="primary-button bp-day-add" data-bp-day-add>+ Add event</button></div></section>';
  document.body.append(dayBack);
  const dayTitle=dayBack.querySelector('#bpDayTitle');
  const dayContent=dayBack.querySelector('#bpDayContent');
  let dayDate='',dayOrigin=null,showCompleted=false;
  function origin(){
    return [...grid.querySelectorAll('[data-week-event-date]')].find(el=>el.dataset.weekEventDate===dayDate)||add;
  }
  function closeDay(restore=true){
    if(dayBack.hidden)return;
    dayBack.hidden=true;
    if(restore)(dayOrigin?.isConnected?dayOrigin:origin()).focus({preventScroll:true});
  }
  function drawDay(){
    const {events,scheduled,due}=weekDayItems(dayDate);
    const tasks=[...scheduled,...due];
    const taskEntry=t=>{
      const project=state.projects.find(p=>String(p.id)===String(t.projectId||'')&&t.projectId);
      const goal=state.goals.find(g=>String(g.id)===String(t.goalId||'')&&t.goalId);
      const context=[goal?.category||project?.area||t.area||'',project?.title].filter(Boolean).join(' · ');
      const deadline=t.dueDate===dayDate?'Due'+(t.dueTime?' '+timeText(t.dueTime):''):'';
      const timing=t.scheduledDate===dayDate?(t.scheduledTime?timeText(t.scheduledTime):'Scheduled')+(deadline&&t.dueTime?' · '+deadline:''):deadline||'Due';
      return '<div class="bp-day-task '+(t.done?'done':'')+'">'+
        '<label class="bp-habit-check-label"><input type="checkbox" data-task-check="'+esc(t.id)+'" aria-label="Complete '+esc(t.title)+'" '+(t.done?'checked':'')+'></label>'+
        '<div class="bp-day-task-info"><button type="button" class="bp-day-task-title" data-bp-jump-task="'+esc(t.id)+'">'+esc(t.title)+'</button>'+
        '<small>'+esc(timing)+(context?' · '+esc(context):'')+'</small></div></div>';
    };
    const unfinished=tasks.filter(t=>!t.done),completed=tasks.filter(t=>t.done);
    const finished=completed.length>=3?'<details class="bp-day-completed" '+(showCompleted?'open':'')+'><summary>Completed ('+completed.length+')</summary>'+completed.map(taskEntry).join('')+'</details>':completed.map(taskEntry).join('');
    const eventRows=events.map(event=>'<button type="button" class="bp-day-event" data-edit-event="'+esc(event.id)+'">'+
      '<span aria-hidden="true" class="bp-day-event-icon">◷</span><span><strong>'+esc(event.title)+'</strong><small>'+esc(timeText(event.time))+'</small></span><span class="bp-day-chevron" aria-hidden="true">›</span></button>').join('');
    dayContent.innerHTML=events.length||tasks.length?
      (events.length?'<h3>Events</h3>'+eventRows:'')+(tasks.length?'<h3>Tasks</h3>'+unfinished.map(taskEntry).join('')+finished:''):
      '<p class="empty">Nothing scheduled for this day.</p>';
  }
  function openDay(date,trigger){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
    dayDate=date;dayOrigin=trigger;showCompleted=false;
    dayTitle.textContent=new Date(date+'T12:00:00').toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'});
    drawDay();dayBack.hidden=false;
    dayBack.querySelector('[data-bp-day-close]').focus({preventScroll:true});
  }
  dayBack.addEventListener('click',e=>{
    if(e.target===dayBack||e.target.closest('[data-bp-day-close]')){closeDay();return;}
    if(e.target.closest('[data-bp-day-add]')){
      const date=dayDate,trigger=origin();closeDay(false);open(date,true,trigger);return;
    }
    if(e.target.closest('[data-bp-day-task]')){
      closeDay(false);openModal('task',null,null,{scheduledDate:dayDate});return;
    }
    // The delegated app handler opens the existing Task or Event editor.
    if(e.target.closest('[data-bp-jump-task],[data-edit-event]'))closeDay(false);
  });
  dayBack.addEventListener('toggle',e=>{
    if(e.target.matches('.bp-day-completed'))showCompleted=e.target.open;
  },true);
  document.addEventListener('change',e=>{
    if(dayBack.hidden||!dayBack.contains(e.target)||!e.target.matches('[data-task-check]'))return;
    // The main listener has already committed or rolled back the checkoff.
    const id=e.target.dataset.taskCheck,scroll=dayContent.scrollTop;
    const sheet=dayBack.querySelector('.bp-day-sheet'),sheetScroll=sheet.scrollTop;
    if(state.tasks.find(t=>String(t.id)===id)?.done)showCompleted=true;
    drawDay();dayContent.scrollTop=scroll;sheet.scrollTop=sheetScroll;
    [...dayBack.querySelectorAll('[data-task-check]')].find(el=>el.dataset.taskCheck===id)?.focus({preventScroll:true});
  });
  document.addEventListener('keydown',e=>{
    if(dayBack.hidden)return;
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeDay();return;}
    if(e.key!=='Tab')return;
    const focusable=[...dayBack.querySelectorAll('button:not([disabled]),input:not([disabled]),summary')].filter(el=>el.getClientRects().length);
    if(!focusable.length)return;
    const first=focusable[0],last=focusable[focusable.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  },true);
  add.addEventListener('click',()=>open('',false,add));
  grid.addEventListener('click',e=>{
    const target=e.target instanceof Element?e.target:null;if(!target)return;
    const more=target.closest('[data-bp-week-more]');
    if(more){e.preventDefault();openDay(more.dataset.bpWeekMore,more);return;}
    if(target.closest('[data-edit-task],[data-task-check],.bp-cal-task-check,[data-bp-jump-task]'))return;
    const item=target.closest('[data-week-event-date]');
    if(item&&grid.contains(item))openDay(item.dataset.weekEventDate,item);
  });
  grid.addEventListener('keydown',e=>{
    if(e.key!=='Enter'&&e.key!==' ')return;
    const item=e.target;
    if(!(item instanceof Element)||!item.matches('[data-week-event-date]'))return;
    e.preventDefault();openDay(item.dataset.weekEventDate,item);
  });
  overlay.addEventListener('click',e=>{
    if(e.target===overlay||e.target===x||e.target===cancel)close();
  });
  document.addEventListener('keydown',e=>{
    if(overlay.hidden)return;
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return;}
    if(e.key!=='Tab')return;
    const focusable=[...form.querySelectorAll('button:not([disabled]),input:not([disabled])')]
      .filter(el=>el.getClientRects().length);
    if(!focusable.length)return;
    const first=focusable[0],last=focusable[focusable.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  },true);
  form.addEventListener('submit',e=>{
    e.preventDefault();
    const title=name.value.trim(),value=time.value;
    if(!title){name.focus();return;}
    if(!valid(chosen)){label.textContent='Choose a day in the displayed week.';return;}
    if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)){time.focus();return;}
    const date=chosen;
    state.events.push({id:uid(),title,date,time:value});
    save();
    close(false);
    // Show the newly scheduled week, even when it is weeks in the future.
    selectedWeek=startOfWeek(new Date(date+'T12:00:00'));
    render();
    const cell=[...grid.querySelectorAll('[data-week-event-date]')]
      .find(el=>el.dataset.weekEventDate===date);
    (cell||add).focus({preventScroll:true});
  });
})();
