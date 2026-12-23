
'use strict';
/* Blueprint v9.18: Weekly Blueprint.
   A draft-first, local/offline, five-stage review and planning workspace.
   Never mutates the planner until an explicit verified Apply. */
(function(){
  const DRAFT_KEY='blueprint-weekly-v918-draft';
  const UNDO_KEY='blueprint-weekly-v918-undo';
  const STEPS=['Report','Goals','Schedule','Prioritize','Review','Adjust'];
  // Stable stage IDs preserve drafts saved before Adjust was inserted.
  const STAGE_ORDER=[0,5,1,2,3,4];
  const FIELDS=['tasks','habits','goals','events','ideas'];
  const GOAL_FIELDS={title:'Name',category:'Area',motivation:'Motivation',actions:'Steps'};
  const E=id=>document.getElementById(id);
  const clone=value=>structuredClone(value);
  const dateObject=s=>new Date(String(s)+'T12:00:00');
  const add=(s,n)=>iso(plusDays(dateObject(s),n));
  const dayName=s=>dateObject(s).toLocaleDateString('en-US',{weekday:'short'});
  const niceDate=s=>dateObject(s).toLocaleDateString('en-US',{month:'short',day:'numeric'});
  const dateRange=s=>niceDate(s)+' – '+niceDate(add(s,6));
  const idString=id=>String(id);
  const attr=value=>esc(value);
  const clean=value=>String(value==null?'':value).trim();
  const read=key=>{try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}};
  const newDraft=(start)=>({
    version:1,weekStart:start,step:0,selectedDay:start,
    taskDone:{},habitDays:{},carry:{},carryToCalendar:{},taskSchedule:{},goals:{},goalBases:{},newGoals:[],
    newEvents:[],eventEdits:{},eventForm:{title:'',date:start,time:'09:00'},
    editingEvent:null,priority:null,priorityTouched:false,
    newTasks:[],taskForm:{title:'',dueDate:'',goalId:'',area:''},
    created:Date.now()
  });
  // Unreadable weekly drafts are user data too: never silently replace their
  // original bytes with a fresh draft. Offer an explicit recovery path.
  let draft=null,rawDraft=null,draftLoadError=null,draftSaveTimer=null,draftSavePending=false,draftUnsaved=false;
  try{
    rawDraft=localStorage.getItem(DRAFT_KEY);
    if(rawDraft!==null)draft=JSON.parse(rawDraft);
    if(draft!==null&&(!draft||draft.version!==1||!draft.weekStart||
       !draft.taskDone||!draft.habitDays||!draft.goals))
      throw Error('Saved weekly draft has an invalid structure');
  }catch(error){draftLoadError=error;draft=null;console.error('Blueprint weekly draft could not be read',error);}
  let returnFocus=null,originalOverflow='',goalOpen=new Set(),dragged=null,pointerDrag=null,showEventForm=false;
  const background=document.querySelector('.shell');
  const overlay=document.createElement('div');
  overlay.id='wbOverlay';
  overlay.className='wb-back';
  overlay.hidden=true;
  overlay.innerHTML=
    '<section class="wb-sheet" role="dialog" aria-modal="true" aria-labelledby="wbTitle">'+
      '<header class="wb-header"><div class="wb-titlebar"><div><span class="eyebrow" id="wbPosition">Weekly Blueprint</span><h2 id="wbTitle">Design your week</h2></div>'+
      '<button type="button" data-wb-close aria-label="Close weekly planning">×</button></div>'+
      '<nav class="wb-progress-nav" id="wbProgress" aria-label="Planning stages"></nav></header>'+
      '<div class="wb-main" id="wbMain" tabindex="-1"></div>'+
      '<footer class="wb-footer"><span id="wbStatus" class="wb-error" role="status"></span><div class="wb-footer-actions">'+
      '<button type="button" id="wbBackButton" data-wb-back>Back</button>'+
      '<button type="button" id="wbNextButton" data-wb-next class="wb-primary">Continue</button>'+
      '</div></footer></section>';
  document.body.append(overlay);
  const recovery=document.createElement('span');
  recovery.id='wbDraftRecovery';recovery.hidden=true;
  recovery.innerHTML='<button type="button" id="wbDownloadBadDraft">Export original draft</button>'+
    '<button type="button" id="wbResetBadDraft">Start fresh…</button>';
  overlay.querySelector('.wb-footer-actions').prepend(recovery);
  function storeDraft(){
    clearTimeout(draftSaveTimer);draftSaveTimer=null;draftSavePending=false;
    if(draftLoadError){
      E('wbStatus').textContent='Unrecognized weekly draft. Export the original before starting fresh.';
      return false;
    }
    if(!draft){draftUnsaved=false;return true;}
    try{localStorage.setItem(DRAFT_KEY,JSON.stringify(draft));draftUnsaved=false;
      if(E('wbStatus').textContent.startsWith('Draft could not be saved'))E('wbStatus').textContent='';
      return true;}
    catch(e){draftUnsaved=true;E('wbStatus').textContent='Draft could not be saved on this device. Check storage before leaving.';console.error('Weekly Blueprint draft save failed',e);return false;}
  }
  function queueDraftSave(){
    if(!draft||draftLoadError)return;
    draftSavePending=true;draftUnsaved=true;
    clearTimeout(draftSaveTimer);
    draftSaveTimer=setTimeout(storeDraft,220);
  }
  function flushDraftSave(){
    return (draftSavePending||draftUnsaved)?storeDraft():!draftLoadError;
  }
  overlay.addEventListener('focusout',e=>{
    if(e.target?.matches?.('input,textarea'))flushDraftSave();
  },true);
  window.addEventListener('pagehide',flushDraftSave);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flushDraftSave();});
  window.addEventListener('beforeunload',event=>{
    if(!flushDraftSave()){event.preventDefault();event.returnValue='';}
  });
  recovery.querySelector('#wbDownloadBadDraft').addEventListener('click',()=>{
    if(rawDraft===null)return;
    const u=URL.createObjectURL(new Blob([rawDraft],{type:'text/plain'}));
    const a=document.createElement('a');a.href=u;a.download='blueprint-original-weekly-draft.txt';
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(u),30000);
  });
  recovery.querySelector('#wbResetBadDraft').addEventListener('click',()=>{
    if(!draftLoadError||!confirm('Discard the unreadable weekly draft? Export the original first if you may need to recover it.'))return;
    try{localStorage.removeItem(DRAFT_KEY);}
    catch(error){E('wbStatus').textContent='Could not clear the unreadable draft: '+error.message;return;}
    draftLoadError=null;rawDraft=null;draft=newDraft(draftStart());
    recovery.hidden=true;
    E('wbNextButton').disabled=false;E('wbBackButton').disabled=false;
    storeDraft();renderSheet(true);
  });
  function draftStart(){return iso(plusDays(startOfWeek(new Date()),7));}
  function previousWeek(){return add(draft.weekStart,-7);}
  function current(id){return state.tasks.find(t=>idString(t.id)===idString(id));}
  function doneTask(t){return Object.hasOwn(draft.taskDone,idString(t.id))?!!draft.taskDone[idString(t.id)]:!!t.done;}
  function completedHabit(h,date){
    const row=draft.habitDays[idString(h.id)];
    return row&&Object.hasOwn(row,date)?!!row[date]:!!h.days?.[date];
  }
  function goalFor(id){return draft.goals[idString(id)]||(draft.newGoals||[]).find(g=>idString(g.id)===idString(id))||state.goals.find(g=>idString(g.id)===idString(id));}
  function priorityTaskArea(area,goal){
    const category=goal?.category||area;
    return state.categories.includes(category)?category:'';
  }
  function editableGoal(id){
    const key=idString(id);
    const added=(draft.newGoals||[]).find(g=>idString(g.id)===key);
    if(added)return added;
    if(!draft.goals[key]){
      const existing=state.goals.find(g=>idString(g.id)===key);
      if(!existing)return null;
      (draft.goalBases||(draft.goalBases={}))[key]=clone(Object.fromEntries(
        Object.keys(GOAL_FIELDS).map(field=>[field,goalValue(existing,field)])));
      draft.goals[key]=clone(existing);
    }
    return draft.goals[key];
  }
  function goalValue(goal,field){
    return goal[field]??(field==='actions'?[]:'');
  }
  const sameGoalValue=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function goalEdits(id,update,saved){
    const base=draft.goalBases?.[id];
    return Object.keys(GOAL_FIELDS).flatMap(field=>{
      const value=goalValue(update,field),current=goalValue(saved,field);
      if(sameGoalValue(value,current))return [];
      const tracked=base&&Object.hasOwn(base,field);
      if(tracked&&sameGoalValue(value,goalValue(base,field)))return [];
      return [{field,value,conflict:!tracked||!sameGoalValue(current,goalValue(base,field))}];
    });
  }
  function goalConflicts(){
    return Object.entries(draft.goals).flatMap(([id,update])=>{
      const saved=state.goals.find(g=>idString(g.id)===id);
      return saved?goalEdits(id,update,saved).filter(edit=>edit.conflict)
        .map(({field,value})=>({id,title:saved.title,field,value,saved:goalValue(saved,field)})):[];
    });
  }
  function describeGoalValue(field,value){
    if(field==='actions')return value.map(step=>(step.done?'✓ ':'○ ')+(step.title||'Untitled step')).join(' · ')||'No steps';
    return value||'Blank';
  }
  function unfinishedEvent(){
    const form=draft.eventForm;
    if(!form)return false;
    if(!draft.editingEvent)return !!clean(form.title)||form.time!=='09:00';
    const event=effectiveEvents().find(item=>item.wbKey===draft.editingEvent);
    return !event||['title','date','time'].some(field=>form[field]!==(event[field]||(field==='time'?'09:00':'')));
  }
  function unfinishedForms(){
    return [unfinishedEvent()&&['event',2],clean(draft.taskForm?.title)&&['task',3]].filter(Boolean);
  }
  function discardForm(kind){
    if(kind==='event'){
      draft.editingEvent=null;showEventForm=false;
      draft.eventForm={title:'',date:draft.selectedDay,time:'09:00'};
    }else{
      draft.taskForm={title:'',dueDate:'',goalId:'',area:''};
    }
  }
  function priorityIds(tasks=allAvailableTasks()){
    const eligible=new Set(tasks.filter(t=>!doneTask(t)).map(t=>idString(t.id)));
    const order=Array.isArray(draft.priority)?draft.priority:ranked().map(t=>t.id);
    return [...new Set(order.map(idString))].filter(id=>eligible.has(id));
  }
  function allAvailableTasks(){
    return [...state.tasks,...draft.newTasks];
  }
  function effectiveEvents(){
    return [...state.events.map(e=>Object.assign({},e,draft.eventEdits[idString(e.id)]||{}, {wbKey:'existing:'+idString(e.id)})),
      ...draft.newEvents.map(e=>Object.assign({},e,{wbKey:'new:'+e.id}))];
  }
  function datesForWeek(){return Array.from({length:7},(_,i)=>add(draft.weekStart,i));}
  function scheduleChanges(){
    const changes=new Map();
    for(const id of Object.keys(draft.carryToCalendar||{}))changes.set(id,draft.weekStart);
    for(const [id,date] of Object.entries(draft.taskSchedule||{}))changes.set(id,date);
    return changes;
  }
  function taskSchedule(t){
    const id=idString(t.id);
    return draft.taskSchedule?.[id]??(draft.carryToCalendar?.[id]?draft.weekStart:t.scheduledDate||'');
  }
  function stepAlreadyTask(goal,step){
    const index=goal.actions.indexOf(step);
    return allAvailableTasks().some(t=>idString(t.goalId)===idString(goal.id)&&
      (t.actionId?idString(t.actionId)===idString(step.id):t.actionIndex!=null&&t.actionIndex!==''&&Number(t.actionIndex)===index));
  }
  function meaningfulChanges(){
    let n=Object.keys(draft.deadlines||{}).length+Object.keys(draft.habitAdjust||{}).length;
    for(const [id,val] of Object.entries(draft.taskDone)){
      const t=current(id);if(t&&!!t.done!==!!val)n++;
    }
    for(const [id,days] of Object.entries(draft.habitDays)){
      const h=state.habits.find(x=>idString(x.id)===id);
      if(h)for(const [date,val] of Object.entries(days))if(!!h.days?.[date]!==!!val)n++;
    }
    for(const [id,g] of Object.entries(draft.goals)){
      const old=state.goals.find(x=>idString(x.id)===id);
      if(old&&goalEdits(id,g,old).length)n++;
    }
    for(const [id,ed] of Object.entries(draft.eventEdits)){
      const old=state.events.find(e=>idString(e.id)===id);
      if(old&&['title','date','time'].some(k=>old[k]!==ed[k]))n++;
    }
    n+=draft.newEvents.length+draft.newTasks.length+(draft.newGoals||[]).length;
    for(const [id,date] of Object.entries(draft.carry)){
      const t=current(id);if(t&&date&&t.dueDate!==date)n++;
    }
    for(const [id,date] of scheduleChanges()){
      const t=current(id);
      if(t&&!doneTask(t)&&(t.scheduledDate||'')!==date)n++;
    }
    if(draft.priorityTouched)n++;
    return n;
  }
  function setStep(next){
    draft.step=STAGE_ORDER.includes(next)?next:0;
    storeDraft();
    renderSheet(true);
  }
  function open(fromWeek){
    returnFocus=document.activeElement;
    const targetStart=draftStart();
    showEventForm=!!draft&&(!!draft.editingEvent||unfinishedEvent());
    if(!draft&&!draftLoadError)draft=newDraft(targetStart);
    else if(draft&&draft.weekStart!==targetStart&&!meaningfulChanges()&&!Object.keys(draft.carry).length&&
      !unfinishedForms().length){
      // A blank, previously browsed draft must not override the intended week
      // on the next launch. Preserve the current stage, not an obsolete date.
      const step=draft.step;
      draft=newDraft(targetStart);
      draft.step=step;
    }
    if(draft&&!draft.selectedDay)draft.selectedDay=draft.weekStart;
    originalOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    if(background)background.inert=true;
    overlay.hidden=false;
    if(draftLoadError){
      recovery.hidden=false;
      E('wbMain').innerHTML='<p>Blueprint could not read a saved Weekly Blueprint draft. Its original contents have not been modified. Export the original draft before deciding whether to start fresh.</p>';
      E('wbProgress').replaceChildren();
      E('wbBackButton').disabled=true;E('wbNextButton').disabled=true;
      E('wbStatus').textContent='Draft recovery required: automatic saving is blocked.';
      E('wbMain').focus({preventScroll:true});return;
    }
    recovery.hidden=true;
    E('wbBackButton').disabled=false;E('wbNextButton').disabled=false;
    storeDraft();renderSheet(true);E('wbMain').focus({preventScroll:true});
    if(draft.step===3&&clean(draft.taskForm?.title))openTaskForm(E('wbMain').querySelector('[data-wb-task-toggle]'));
  }
  function close(){
    if(overlay.hidden)return;
    storeDraft();
    overlay.hidden=true;
    document.body.style.overflow=originalOverflow;
    if(background)background.inert=false;
    renderOverview();
    if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
  }
  function weekChange(by){
    const discard=meaningfulChanges()||Object.keys(draft.carry).length||!!draft.editingEvent;
    if(discard&&!confirm('Start a different week? Discard the un-applied changes in this planning draft?'))return;
    const old=draft,next=newDraft(add(old.weekStart,by*7));
    // Paging dates is not stage navigation. Keep the Schedule screen open.
    next.step=old.step;
    const offset=Math.round((dateObject(old.selectedDay||old.weekStart)-dateObject(old.weekStart))/86400000);
    next.selectedDay=add(next.weekStart,Math.max(0,Math.min(6,Number.isFinite(offset)?offset:0)));
    if(!discard){
      // Unsaved text in an entry field is not yet a planner change: keep it
      // while browsing weeks, but use a date in the newly displayed week.
      next.eventForm={title:old.editingEvent?'':old.eventForm?.title||'',
        date:next.selectedDay,time:old.eventForm?.time||'09:00'};
      next.taskForm={title:old.taskForm?.title||'',dueDate:old.taskForm?.dueDate?next.weekStart:'',
        goalId:old.taskForm?.goalId||'',area:old.taskForm?.area||'',reminderAt:old.taskForm?.reminderAt||''};
    }
    draft=next;
    goalOpen.clear();storeDraft();renderSheet(true);
    E('wbMain').querySelector('[data-wb-week="'+by+'"]')?.focus({preventScroll:true});
  }
  function changeNotice(){E('wbStatus').textContent='';}
  function reportCheckins(){
    const label=E('wbCheckins');
    if(!label)return;
    const boxes=E('wbMain').querySelectorAll('[data-wb-habit]');
    let done=0,total=0;
    const today=localToday();
    for(const box of boxes){
      if(box.dataset.wbDate>today)continue;
      total++;
      if(box.checked)done++;
    }
    label.textContent=total?done+' of '+total+' check-ins so far':'';
  }
  function reportMarkup(){
    const first=previousWeek(),last=add(first,6);
    const tasks=state.tasks.filter(t=>{
      const due=t.dueDate||t.date||'';
      const scheduled=t.scheduledDate||'';
      const completed=t.done?taskCompletionDay(t):'';
      return (completed>=first&&completed<=last)||
        [due,scheduled].some(date=>date&&(date>=first&&date<=last||date<first&&!doneTask(t)))||
        Object.hasOwn(draft.carry,idString(t.id));
    }).sort((a,b)=>(a.dueDate||'').localeCompare(b.dueDate||''));
    let taskRows='';
    for(const t of tasks){
      const key=idString(t.id),done=doneTask(t);
      taskRows+='<div class="wb-row"><input type="checkbox" data-wb-task-done="'+attr(key)+'" aria-label="Completed '+attr(t.title)+'" '+(done?'checked':'')+'>'+
        '<span class="wb-row-main">'+attr(t.title)+'<small>'+(t.dueDate?'Due '+niceDate(t.dueDate):'')+'</small></span>'+
        (!done?'<label class="wb-hint"><input type="checkbox" data-wb-carry="'+attr(key)+'" '+(Object.hasOwn(draft.carry,key)?'checked':'')+'> Carry forward</label>':'')+'</div>';
      if(Object.hasOwn(draft.carry,key)&&!done)taskRows+='<div class="wb-row wb-carry-options"><span class="wb-hint">'+
        (draft.carry[key]?'Change the deadline':'Schedule '+niceDate(taskSchedule(t)||draft.weekStart)+' · Keep the deadline')+
        '</span><label>New deadline (optional)<input class="wb-carry-date" aria-label="New deadline for '+attr(t.title)+
        '" type="date" data-wb-carry-date="'+attr(key)+'" value="'+attr(draft.carry[key])+'"></label></div>';
    }
    let habits='<div class="wb-habit-table"><div class="wb-habit-row"><span></span>';
    for(let i=0;i<7;i++)habits+='<span class="wb-habit-head">'+['M','T','W','T','F','S','S'][i]+'</span>';
    habits+='</div>';
    for(const h of state.habits){
      const hid=idString(h.id);
      habits+='<div class="wb-habit-row"><span>'+attr(h.title)+'</span>';
      for(let i=0;i<7;i++){
        const date=add(first,i);
        if(isScheduled(h,date)){
          habits+='<label><input type="checkbox" data-wb-habit="'+attr(hid)+'" data-wb-date="'+date+'" aria-label="'+attr(h.title+' '+date)+'" '+(completedHabit(h,date)?'checked':'')+'></label>';
        }else habits+='<span class="wb-off">·</span>';
      }
      habits+='</div>';
    }
    habits+='</div>';
    const done=tasks.filter(doneTask).length;
    const report='Review '+dateRange(first);
    return '<h3 class="wb-section-heading">'+report+'</h3>'+
      '<p class="wb-subtext">Check off what you finished. Carry forward what still matters.</p>'+
      '<section class="wb-block"><div class="wb-block-title"><h3>Tasks</h3><small>'+done+' of '+tasks.length+' complete</small></div>'+
      (tasks.length?'<div class="wb-mini-track"><span style="width:'+100*done/tasks.length+'%"></span></div>':'')+
      (taskRows||'<p class="wb-empty">No tasks to review.</p>')+'</section>'+
      '<section class="wb-block"><div class="wb-block-title"><h3>Habits</h3><small><span id="wbCheckins"></span></small></div>'+
      (state.habits.length?habits:'<p class="wb-empty">No habits to report.</p>')+'</section>';
  }
  function goalsMarkup(){
    const goals=[...state.goals,...(draft.newGoals||[])];
    let output='<h3 class="wb-section-heading">Update your goals</h3>'+
      '<p class="wb-subtext">Open a goal to check steps, edit its details, or add new steps. No changes are applied until Review.</p>'+
      '<button type="button" class="wb-input-button wb-add-goal" data-wb-add-goal>+ Add goal</button>';
    if(!goals.length)return output+'<p class="wb-empty">No goals yet.</p>';
    for(const original of goals){
      const key=idString(original.id),g=goalFor(key);
      const acts=g.actions||[],done=acts.filter(a=>a.done).length;
      const isNew=(draft.newGoals||[]).some(item=>idString(item.id)===key);
      output+='<details class="wb-goal" data-wb-goal-details="'+attr(key)+'" '+(goalOpen.has(key)?'open':'')+'>'+
        '<summary><span class="wb-goal-summary"><strong>'+attr(g.title||'New goal')+'</strong><small>'+attr(g.category||'Personal')+' · '+done+' of '+acts.length+' steps</small></span><span aria-hidden="true">⌄</span></summary>'+
        '<div class="wb-goal-editor">'+
        '<label>Goal name<input type="text" maxlength="160" placeholder="What do you want to achieve?" data-wb-goal-field="title" data-wb-goal="'+attr(key)+'" value="'+attr(g.title)+'"></label>'+
        '<label>Category<select data-wb-goal-field="category" data-wb-goal="'+attr(key)+'">'+
        state.categories.map(c=>'<option value="'+attr(c)+'" '+(g.category===c?'selected':'')+'>'+attr(c)+'</option>').join('')+'</select></label>'+
        '<label>Motivation<textarea maxlength="3000" rows="2" data-wb-goal-field="motivation" data-wb-goal="'+attr(key)+'" placeholder="Why it matters (optional)">'+attr(g.motivation||'')+'</textarea></label>'+
        '<div class="wb-block-title"><h3>Steps</h3><small>'+done+' / '+acts.length+'</small></div>';
      for(let i=0;i<acts.length;i++){
        const a=acts[i];
        output+='<div class="wb-step goal-step-row"><input type="checkbox" data-wb-step-check="'+attr(key)+'" data-wb-step="'+attr(a.id)+'" aria-label="Complete '+attr(a.title)+'" '+(a.done?'checked':'')+'>'+
          '<input type="text" maxlength="160" value="'+attr(a.title)+'" data-wb-step-title="'+attr(key)+'" data-wb-step="'+attr(a.id)+'" aria-label="Step '+(i+1)+'">'+
          '<button type="button" data-wb-step-move="'+attr(key)+'" data-wb-step="'+attr(a.id)+'" data-wb-dir="-1" aria-label="Move step up" '+(i===0?'disabled':'')+'>↑</button>'+
          '<button type="button" data-wb-step-move="'+attr(key)+'" data-wb-step="'+attr(a.id)+'" data-wb-dir="1" aria-label="Move step down" '+(i===acts.length-1?'disabled':'')+'>↓</button>'+
          '<button type="button" data-wb-step-delete="'+attr(key)+'" data-wb-step="'+attr(a.id)+'" aria-label="Remove step">×</button></div>'+
          (!a.done&&!stepAlreadyTask(g,a)?'<button type="button" class="wb-inline-action wb-step-task" data-wb-step-task="'+attr(key)+
            '" data-wb-step="'+attr(a.id)+'">+ Make task</button>':'');
      }
      output+='<button type="button" class="wb-add-step goal-step-add" data-wb-step-add="'+attr(key)+'">+ Add Step</button>'+
        (isNew?'<button type="button" class="wb-remove-goal" data-wb-remove-goal="'+attr(key)+'">Remove new goal</button>':'')+'</div></details>';
    }
    return output;
  }
  function selectDayMarkup(){
    const dates=datesForWeek();
    let output='<div class="wb-days-strip" aria-label="Select a day">';
    for(const date of dates)output+='<button type="button" data-wb-select-day="'+date+'" aria-pressed="'+String(draft.selectedDay===date)+'">'+dayName(date).slice(0,1)+'<strong>'+dateObject(date).getDate()+'</strong></button>';
    return output+'</div>';
  }
  function eventMarkup(event){
    return '<button type="button" class="wb-event" data-wb-edit-event="'+attr(event.wbKey)+'">'+
      attr(event.title)+'<time>'+attr(timeText(event.time)||'No time')+'</time></button>';
  }
  function scheduleMarkup(){
    const all=effectiveEvents(),dates=datesForWeek();
    const byDay=date=>all.filter(e=>e.date===date).sort((a,b)=>String(a.time||'').localeCompare(String(b.time||'')));
    let calendar='<div class="wb-calendar" aria-label="Weekly calendar">';
    for(const date of dates){
      calendar+='<div class="wb-day '+(draft.selectedDay===date&&showEventForm?'wb-selected':'')+'" data-wb-day-card="'+date+'">'+
        '<button type="button" class="wb-day-select" data-wb-select-day="'+date+'">'+dayName(date)+' '+dateObject(date).getDate()+'</button>'+
        (byDay(date).map(eventMarkup).join('')||'<span class="wb-hint">—</span>')+
        '</div>';
    }
    calendar+='</div>';
    const daily='<div class="wb-day-detail wb-block"><div class="wb-block-title"><h3>'+attr(dateObject(draft.selectedDay).toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'}))+'</h3>'+
      '<small>'+byDay(draft.selectedDay).length+' events</small></div>'+
      (byDay(draft.selectedDay).length?'<div class="wb-list">'+byDay(draft.selectedDay).map(eventMarkup).join('')+'</div>':'<p class="wb-empty">Nothing scheduled yet.</p>')+'</div>';
    const f=draft.eventForm;
    return '<h3 class="wb-section-heading">Schedule your week</h3><p class="wb-subtext">Tap a day to add an event. While editing, tap another day to move it.</p>'+
      '<div class="wb-week-pager"><button type="button" data-wb-week="-1" aria-label="Previous planning week">‹</button><strong>'+dateRange(draft.weekStart)+'</strong>'+
      '<button type="button" data-wb-week="1" aria-label="Next planning week">›</button></div>'+
      selectDayMarkup()+calendar+daily+
      '<section class="wb-block" '+(showEventForm?'':'hidden')+'><div class="wb-block-title"><h3>'+(draft.editingEvent?'Edit event':'Add event')+'</h3><small>'+niceDate(f.date||draft.selectedDay)+'</small></div>'+
      '<form id="wbEventForm" class="wb-event-editor"><label>Event name<input name="title" maxlength="160" required placeholder="Meeting, class, appointment…" value="'+attr(f.title||'')+'"></label>'+
      '<input type="hidden" name="date" value="'+attr(f.date||draft.selectedDay)+'">'+
      '<label>Time<input type="time" name="time" required value="'+attr(f.time||'09:00')+'"></label>'+
      '<div class="wb-event-actions">'+(draft.editingEvent?'<button class="wb-secondary-action" type="button" data-wb-event-cancel>Cancel edit</button>':'')+
      '<button class="wb-input-button" type="submit">'+(draft.editingEvent?'Save event change':'+ Add event')+'</button></div></form></section>';
  }
  function taskDeadline(t){
    const edit=draft.deadlines?.[idString(t.id)];
    return edit?edit.value:{date:draft.carry[idString(t.id)]||t.dueDate||'',time:t.dueTime||''};
  }
  function deadlineLabel(t){
    const {date,time}=taskDeadline(t);
    return date?'Due '+niceDate(date)+(time?' · '+timeText(time):''):'';
  }
  function savedDeadline(t){return {date:t.dueDate||'',time:t.dueTime||''};}
  async function openDeadlineForm(anchor,id){
    const task=allAvailableTasks().find(t=>idString(t.id)===id);
    if(!task||doneTask(task))return;
    const initial=taskDeadline(task),opened=draft,base=savedDeadline(task);
    const result=await BlueprintSheet.open({title:'Task deadline',message:task.title,anchor,formId:'wbDeadlineForm',
      fields:[{label:'Day',type:'date',value:initial.date,required:false},{label:'Time (optional)',type:'time',value:initial.time,required:false}]});
    if(!result||draft!==opened)return;
    const value={date:result[0],time:result[0]?result[1]:''};
    const changes=draft.deadlines||(draft.deadlines={});
    if(!changes[id]&&value.date===initial.date&&value.time===initial.time)return;
    const original=changes[id]?.base||base;
    if(value.date===original.date&&value.time===original.time&&!draft.carry[id])delete changes[id];
    else changes[id]={base:original,value};
    storeDraft();renderSheet(false);
    [...E('wbMain').querySelectorAll('[data-wb-deadline]')].find(x=>x.dataset.wbDeadline===id)?.focus({preventScroll:true});
  }
  const habitSettings=h=>({title:h.title||'',schedule:[...(h.schedule||[0,1,2,3,4,5,6])].sort((a,b)=>a-b),weeklyTarget:h.weeklyTarget??null});
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function adjustMarkup(){
    const cards=state.habits.map(h=>{
      const id=idString(h.id),edit=draft.habitAdjust?.[id],v=edit?.value||habitSettings(h);
      return '<article class="wb-task-entry"><div class="wb-task-card-title"><strong>'+attr(v.title)+'</strong><small>'+
        (edit?.remove?'Removal pending':attr([1,2,3,4,5,6,0].filter(d=>v.schedule.includes(d)).map(d=>['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d]).join(' · ')||'No repeat days')+
        (v.weeklyTarget?' · '+v.weeklyTarget+'/week':''))+'</small></div><div class="wb-task-card-actions">'+
        (edit?'<button type="button" class="wb-inline-action" data-wb-reset-habit="'+attr(id)+'">Undo change</button>':'')+
        (!edit?.remove?'<button type="button" class="wb-inline-action" data-wb-edit-habit="'+attr(id)+'">Edit</button><button type="button" class="wb-inline-action" data-wb-remove-habit="'+attr(id)+'">Delete</button>':'')+
        '</div></article>';
    }).join('');
    return '<h3 class="wb-section-heading">Adjust your habits</h3><p class="wb-subtext">Review your routines before planning next week. Changes take effect when you apply.</p>'+
      '<section class="wb-block"><div class="wb-block-title"><h3>Habits</h3></div>'+(cards?'<div class="wb-task-grid">'+cards+'</div>':'<p class="wb-empty">No habits to adjust.</p>')+'</section>';
  }
  async function editHabit(anchor,id,remove=false){
    const h=state.habits.find(h=>idString(h.id)===id);
    if(!h)return;
    const opened=draft,existing=draft.habitAdjust?.[id],base=existing?.base||habitSettings(h),initial=existing?.value||habitSettings(h);
    let value=initial;
    if(remove){
      if(!await BlueprintSheet.confirm('Remove '+h.title+' and its recorded checkoffs when you apply this weekly plan? You can undo the plan before further planner edits.','Delete','Delete habit',anchor)||draft!==opened)return;
    }else{
      const content=draftEntryFields('<label>Habit name<input name="title" required maxlength="160" value="'+attr(initial.title)+'"></label>'+
        '<fieldset class="wb-habit-picker"><legend>Repeat on</legend>'+[1,2,3,4,5,6,0].map(d=>'<label><input type="checkbox" name="schedule" value="'+d+'" '+(initial.schedule.includes(d)?'checked':'')+'>'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d]+'</label>').join('')+
        '</fieldset><label>Weekly target (optional)<input name="weeklyTarget" type="number" min="1" max="7" value="'+attr(initial.weeklyTarget??'')+'"></label>');
      if(!await BlueprintSheet.open({title:'Edit habit',content,anchor,formId:'wbHabitForm'})||draft!==opened)return;
      const fields=new FormData(content.closest('form')),title=clean(fields.get('title'));
      if(!title)return;
      value={title,schedule:fields.getAll('schedule').map(Number).sort((a,b)=>a-b),weeklyTarget:fields.get('weeklyTarget')?Number(fields.get('weeklyTarget')):null};
    }
    const edits=draft.habitAdjust||(draft.habitAdjust={});
    if(!remove&&same(base,value))delete edits[id];
    else edits[id]={base,value,remove, ...(remove?{deleteBase:clone(h)}:{})};
    storeDraft();renderSheet(false);
    [...E('wbMain').querySelectorAll('[data-wb-edit-habit],[data-wb-reset-habit]')].find(x=>x.dataset.wbEditHabit===id||x.dataset.wbResetHabit===id)?.focus({preventScroll:true});
  }
  function adjustmentConflicts(){
    const conflicts=[];
    for(const [id,edit] of Object.entries(draft.deadlines||{})){
      const t=allAvailableTasks().find(t=>idString(t.id)===id);
      if(!t||!same(savedDeadline(t),edit.base)&&!same(savedDeadline(t),edit.value))conflicts.push({kind:'deadline',id,title:t?.title||'Missing task'});
    }
    for(const [id,edit] of Object.entries(draft.habitAdjust||{})){
      const h=state.habits.find(h=>idString(h.id)===id);
      if(!h||(edit.remove?!same(h,edit.deleteBase):!same(habitSettings(h),edit.base)&&!same(habitSettings(h),edit.value)))conflicts.push({kind:'habit',id,title:h?.title||'Missing habit'});
    }
    return conflicts;
  }
  function prioritiesMarkup(){
    const tasks=allAvailableTasks();
    const ids=priorityIds(tasks),selected=new Set(ids);
    const byId=new Map(tasks.map(t=>[idString(t.id),t]));
    const deadline=t=>deadlineLabel(t);
    let ordered='<div class="wb-order" id="wbPriorityOrder">';
    for(let i=0;i<ids.length;i++){
      const t=byId.get(ids[i]);
      ordered+='<div class="wb-priority" data-wb-priority-row="'+attr(ids[i])+'" draggable="true">'+
        '<button type="button" data-wb-drag="'+attr(ids[i])+'" aria-label="Drag to reorder '+attr(t.title)+'">⠿</button>'+
        '<span class="wb-priority-num">'+roman(i+1)+'</span>'+
        '<span class="wb-priority-title">'+attr(t.title)+(deadline(t)?'<small>'+attr(deadline(t))+'</small>':'')+'</span>'+
        '<span class="wb-order-actions">'+
        '<button type="button" data-wb-move-priority="'+attr(ids[i])+'" data-wb-dir="-1" aria-label="Move priority up" '+(i===0?'disabled':'')+'>↑</button>'+
        '<button type="button" data-wb-move-priority="'+attr(ids[i])+'" data-wb-dir="1" aria-label="Move priority down" '+(i===ids.length-1?'disabled':'')+'>↓</button>'+
        '<button type="button" data-wb-remove-priority="'+attr(ids[i])+'" aria-label="Remove from priorities">×</button></span></div>';
    }
    ordered+='</div>';
    const taskRows=tasks.filter(t=>!doneTask(t)||!isTaskArchived(t,draft.weekStart)).sort((a,b)=>Number(doneTask(a))-Number(doneTask(b))).map(t=>{
      const status=doneTask(t)?'Completed':selected.has(idString(t.id))?'Prioritized':'';
      const action=status?'<span class="wb-chip">'+status+'</span>':
        '<button type="button" class="wb-inline-action" data-wb-add-priority="'+attr(t.id)+'">+ Prioritize</button>';
      const label=deadline(t);
      const picker=doneTask(t)?'':'<button type="button" class="wb-inline-action wb-deadline-action" data-wb-deadline="'+attr(t.id)+'" aria-label="'+(label?'Edit':'Add')+' deadline for '+attr(t.title)+'">'+(label?'Edit deadline':'+ Add deadline')+'</button>';
      return '<article class="wb-task-entry"><div class="wb-task-card-title"><strong>'+attr(t.title)+'</strong>'+(label?'<small>'+attr(label)+'</small>':'')+'</div>'+
        '<div class="wb-task-card-actions">'+picker+action+'</div></article>';
    }).join('');
    return '<h3 class="wb-section-heading">Set your priorities</h3><p class="wb-subtext">Rank what matters this week. Drag to reorder, or use the arrows.</p>'+
      '<section class="wb-block"><div class="wb-block-title"><h3>Priority order</h3><small>'+ids.length+' selected</small></div>'+
      (ids.length?ordered:'<p class="wb-empty">No priorities selected.</p>')+'</section>'+
      '<section class="wb-block" aria-labelledby="wbAllTasksTitle"><div class="wb-block-title"><h3 id="wbAllTasksTitle">All tasks</h3>'+
      '<button type="button" class="wb-input-button" data-wb-task-toggle>+ Add task</button></div>'+
      (taskRows?'<div class="wb-task-grid">'+taskRows+'</div>':'<p class="wb-empty">No tasks to show for this week.</p>')+'</section>';
  }
  function categoryOptions(selected,unassigned){
    return (unassigned?'<option value="">Unassigned</option>':'')+
      state.categories.map(category=>'<option value="'+attr(category)+'" '+(category===selected?'selected':'')+'>'+attr(category)+'</option>').join('');
  }
  function draftEntryFields(markup){
    const content=document.createElement('div');
    content.className='wb-draft-fields';
    content.innerHTML=markup;
    const title=content.querySelector('[name="title"]');
    title.addEventListener('input',()=>title.setCustomValidity(title.value&&!clean(title.value)?'Enter a name.':''));
    return content;
  }
  async function openTaskForm(anchor){
    const entry=draft.taskForm;
    const goal=goalFor(entry.goalId),area=priorityTaskArea(entry.area,goal);
    const content=draftEntryFields(
      '<label>Task name<input name="title" autofocus required maxlength="160" value="'+attr(entry.title)+'"></label>'+
      '<label>Deadline (optional)<input name="dueDate" type="date" value="'+attr(entry.dueDate||'')+'"></label>'+
      '<label>Connected goal<select name="goalId"><option value="">None</option>'+
      [...state.goals,...(draft.newGoals||[])].map(g=>'<option value="'+attr(g.id)+'" '+(idString(entry.goalId)===idString(g.id)?'selected':'')+'>'+attr(g.title||'New goal')+'</option>').join('')+
      '</select></label><label>Area<select name="area" '+(goal?'disabled':'')+'>'+categoryOptions(area,true)+'</select></label>'+
      (window.BlueprintReminders?.fields('task',entry)||''));
    window.BlueprintReminders?.mount(content);
    const openedDraft=draft;
    content.addEventListener('input',e=>{
      const fields=content.closest('form').elements;
      const selectedArea=fields.area;
      draft.taskForm={title:fields.title.value,dueDate:fields.dueDate.value,goalId:fields.goalId.value,
        area:selectedArea.disabled?draft.taskForm.area||'':selectedArea.value,reminderAt:fields.reminderAt?.value||''};
      if(e.target===fields.goalId){
        const linkedGoal=goalFor(fields.goalId.value);
        selectedArea.disabled=!!linkedGoal;
        selectedArea.value=priorityTaskArea(draft.taskForm.area,linkedGoal);
      }
      queueDraftSave();
    });
    const result=await BlueprintSheet.open({title:'Add task',action:'+ Add task',formId:'wbNewTaskForm',content,anchor,
      onCancel:()=>{if(draft===openedDraft){discardForm('task');storeDraft();}}});
    if(draft!==openedDraft)return;
    if(!result){flushDraftSave();return;}
    const fields=new FormData(content.closest('form'));
    const title=clean(fields.get('title'));
    if(!title)return;
    const task={id:'wbt-'+uid(),title,dueDate:String(fields.get('dueDate')||''),
      goalId:String(fields.get('goalId')||''),area:priorityTaskArea(fields.get('area')),reminderAt:String(fields.get('reminderAt')||'')};
    draft.newTasks.push(task);
    draft.priority=priorityIds().concat(idString(task.id));
    draft.priorityTouched=true;
    draft.taskForm={title:'',dueDate:'',goalId:task.goalId,area:draft.taskForm.area||''};
    storeDraft();renderSheet(false);
    E('wbMain').querySelector('[data-wb-task-toggle]')?.focus({preventScroll:true});
  }
  async function openGoalForm(anchor){
    const content=draftEntryFields(
      '<label>Goal name<input name="title" autofocus required maxlength="160"></label>'+
      '<label>Category<select name="category">'+categoryOptions(state.categories[0],false)+'</select></label>'+
      '<label>Motivation<textarea name="motivation" maxlength="3000" rows="2"></textarea></label>');
    const openedDraft=draft;
    if(!await BlueprintSheet.open({title:'Add goal',action:'Add goal',formId:'wbNewGoalForm',content,anchor})||draft!==openedDraft)return;
    const fields=new FormData(content.closest('form'));
    const title=clean(fields.get('title'));
    if(!title)return;
    (draft.newGoals||(draft.newGoals=[])).push({id:'wbg-'+uid(),title,category:String(fields.get('category')||'Personal'),
      motivation:clean(fields.get('motivation')),actions:[]});
    storeDraft();renderSheet(false);
    E('wbMain').querySelector('[data-wb-add-goal]')?.focus({preventScroll:true});
  }
  function reviewMarkup(){
    const taskChanges=Object.entries(draft.taskDone).filter(([id,val])=>{const t=current(id);return t&&t.done!==val;});
    const habitChanges=[];
    for(const [id,days] of Object.entries(draft.habitDays)){
      const h=state.habits.find(h=>idString(h.id)===id);
      if(h)for(const [date,val] of Object.entries(days))if(!!h.days?.[date]!==!!val)habitChanges.push((val?'✓ ':'○ ')+h.title+' · '+niceDate(date));
    }
    const habitAdjustments=Object.entries(draft.habitAdjust||{}).map(([id,e])=>e.remove?'Delete '+e.value.title:'Adjust '+e.value.title+' · '+e.value.schedule.length+' repeat days'+(e.value.weeklyTarget?' · '+e.value.weeklyTarget+'/week':''));
    const goalChanges=Object.entries(draft.goals).filter(([id,g])=>{
      const orig=state.goals.find(x=>idString(x.id)===id);
      return orig&&goalEdits(id,g,orig).length;
    }).map(([,g])=>g.title+' · '+g.actions.filter(a=>a.done).length+'/'+g.actions.length+' steps');
    const eventChanges=draft.newEvents.map(e=>'+ '+e.title+' · '+niceDate(e.date)+' '+timeText(e.time));
    for(const [id,e] of Object.entries(draft.eventEdits)){
      const old=state.events.find(x=>idString(x.id)===id);
      if(old&&['title','date','time'].some(k=>e[k]!==old[k]))eventChanges.push('Edit '+e.title+' · '+niceDate(e.date)+' '+timeText(e.time));
    }
    const carry=Object.entries(draft.carry).filter(([id,date])=>!draft.deadlines?.[id]&&date&&current(id)?.dueDate!==date)
      .map(([id,date])=>current(id)?.title+' · Deadline → '+niceDate(date));
    for(const [id,e] of Object.entries(draft.deadlines||{})){
      const task=current(id);if(task)carry.push(task.title+' · '+(e.value.date?'Deadline → '+niceDate(e.value.date)+(e.value.time?' '+timeText(e.value.time):''):'Remove deadline'));
    }
    for(const [id,date] of scheduleChanges()){
      const task=current(id);
      if(task&&!doneTask(task)&&(task.scheduledDate||'')!==date)
        carry.push(task.title+' · '+(date?'On calendar '+niceDate(date):'Removed from calendar'));
    }
    const priorityRows=draft.priorityTouched?priorityIds().map((id,i)=>{
      const t=allAvailableTasks().find(x=>idString(x.id)===id);
      return t?(i+1)+'. '+t.title:'';
    }).filter(Boolean):[];
    const newTasks=draft.newTasks.map(t=>{
      const area=priorityTaskArea(t.area,goalFor(t.goalId));
      const date=taskSchedule(t);
      return '+ '+t.title+(deadlineLabel(t)?' · '+deadlineLabel(t):'')+
        (date?' · On calendar '+niceDate(date):'')+(area?' · '+area:'');
    });
    const groups=[
      ['Goals',1,goalChanges.concat((draft.newGoals||[]).map(g=>'+ '+(clean(g.title)||'Unnamed goal')))],
      ['Events',2,eventChanges],
      ['Tasks',3,taskChanges.map(([id,val])=>(val?'✓ ':'○ ')+current(id).title).concat(carry,newTasks)],
      ['Habits',0,habitChanges],['Habit adjustments',5,habitAdjustments]
    ];
    if(draft.priorityTouched)groups.push(['Priority order',3,priorityRows.length?priorityRows:['Clear the priority order']]);
    let markup='<h3 class="wb-section-heading">Review your weekly blueprint</h3>'+
      '<p class="wb-subtext">'+dateRange(draft.weekStart)+' · Changes go into your planner when you apply.</p>';
    for(const [kind,stage] of unfinishedForms()){
      markup+='<section class="wb-review-group"><h3>Unfinished '+kind+'</h3>'+
        '<p>Finish adding it to the draft or discard the entry before applying.</p>'+
        '<button type="button" class="wb-inline-action" data-wb-stage="'+stage+'" data-wb-finish-form="'+kind+'">Finish '+kind+'</button>'+
        '<button type="button" class="wb-inline-action" data-wb-discard-form="'+kind+'">Discard '+kind+' entry</button></section>';
    }
    for(const {id,title,field,value,saved} of goalConflicts()){
      markup+='<section class="wb-review-group"><h3>'+attr(title+' · '+GOAL_FIELDS[field])+'</h3>'+
        '<p>Saved: '+attr(describeGoalValue(field,saved))+'</p>'+
        '<p>Draft: '+attr(describeGoalValue(field,value))+'</p>'+
        '<button type="button" class="wb-inline-action" data-wb-goal-resolve="saved" data-wb-goal-id="'+attr(id)+
        '" data-wb-field="'+field+'">Keep saved '+GOAL_FIELDS[field].toLowerCase()+'</button>'+
        '<button type="button" class="wb-inline-action" data-wb-goal-resolve="draft" data-wb-goal-id="'+attr(id)+
        '" data-wb-field="'+field+'">Use draft '+GOAL_FIELDS[field].toLowerCase()+'</button></section>';
    }
    for(const conflict of adjustmentConflicts())markup+='<section class="wb-review-group"><h3>'+attr(conflict.title)+' changed outside this draft</h3><p>Keep the saved version and edit again if needed.</p><button type="button" class="wb-inline-action" data-wb-reset-adjustment="'+conflict.kind+'" data-wb-id="'+attr(conflict.id)+'">Keep saved version</button></section>';
    for(const [name,stage,items] of groups){
      markup+='<section class="wb-review-group"><div class="wb-block-title"><h3>'+attr(name)+
        ' <span class="wb-hint">('+items.length+')</span></h3><button type="button" class="wb-inline-action" data-wb-stage="'+stage+
        '" aria-label="Edit '+attr(name.toLowerCase())+'">Edit</button></div>'+
        (name==='Tasks'&&(taskChanges.length||Object.keys(draft.carry).length)?
          '<button type="button" class="wb-inline-action" data-wb-stage="0">Edit report tasks</button>':'')+
        (items.length?items.map(item=>'<p>'+attr(item)+'</p>').join(''):'<p>No changes</p>')+'</section>';
    }
    const conflicts=[];
    const events=effectiveEvents();
    for(const e of events){
      if(!e.time)continue;
      if(events.some(x=>x.wbKey!==e.wbKey&&x.date===e.date&&x.time===e.time&&x.title!==e.title)){
        const label=niceDate(e.date)+' · '+timeText(e.time);
        if(!conflicts.includes(label))conflicts.push(label);
      }
    }
    if(conflicts.length)markup+='<p class="wb-subtext">Potential calendar overlaps: '+attr(conflicts.join(', '))+'. Review the times before applying.</p>';
    if(!meaningfulChanges())markup+='<p class="wb-empty">No changes yet. You can finish without modifying your planner.</p>';
    return markup;
  }
  const renderers=[reportMarkup,goalsMarkup,scheduleMarkup,prioritiesMarkup,reviewMarkup,adjustMarkup];
  function renderSheet(resetScroll){
    if(!draft)return;
    E('wbPosition').textContent=dateRange(draft.weekStart)+' · '+(STAGE_ORDER.indexOf(draft.step)+1)+' of '+STAGE_ORDER.length;
    E('wbTitle').textContent=STEPS[draft.step];
    E('wbProgress').innerHTML=STAGE_ORDER.map(i=>
      '<button type="button" data-wb-stage="'+i+'" data-wb-step="'+i+'" '+(i===draft.step?'aria-current="step"':'')+
      ' class="'+(STAGE_ORDER.indexOf(i)<STAGE_ORDER.indexOf(draft.step)?'wb-done':'')+'">'+STEPS[i]+'</button>').join('');
    const main=E('wbMain'),top=resetScroll?0:main.scrollTop;
    main.innerHTML=renderers[draft.step]();
    if(draft.step===0)reportCheckins();
    main.scrollTop=top;
    E('wbBackButton').disabled=draft.step===0;
    E('wbNextButton').textContent=draft.step===4?'Apply Weekly Blueprint':'Continue';
    E('wbNextButton').disabled=draft.step===4&&(!meaningfulChanges()||unfinishedForms().length>0||goalConflicts().length>0||adjustmentConflicts().length>0);
    E('wbStatus').textContent='';
  }
  function editEvent(key){
    const e=effectiveEvents().find(e=>e.wbKey===key);
    if(!e)return;
    if(showEventForm&&draft.editingEvent===key)return;
    if(showEventForm&&unfinishedEvent()&&!confirm('Discard the event changes you are editing?'))return;
    draft.editingEvent=key;
    showEventForm=true;
    draft.selectedDay=e.date;
    draft.eventForm={title:e.title,date:e.date,time:e.time||'09:00'};
    storeDraft();renderSheet(false);
  }
  function saveEvent(){
    const form=E('wbEventForm');
    if(!form||!form.reportValidity())return;
    const raw=new FormData(form);
    const info={title:clean(raw.get('title')).slice(0,160),date:String(raw.get('date')||''),time:String(raw.get('time')||'')};
    if(!info.title||!/^\d{4}-\d{2}-\d{2}$/.test(info.date)||!/^\d{2}:\d{2}$/.test(info.time))return;
    if(draft.editingEvent?.startsWith('existing:')){
      draft.eventEdits[draft.editingEvent.slice(9)]=info;
    }else if(draft.editingEvent?.startsWith('new:')){
      const old=draft.newEvents.find(e=>idString(e.id)===draft.editingEvent.slice(4));
      if(old)Object.assign(old,info);
    }else{
      const duplicate=effectiveEvents().some(e=>e.title.toLocaleLowerCase()===info.title.toLocaleLowerCase()&&e.date===info.date&&e.time===info.time);
      if(duplicate){E('wbStatus').textContent='This event already exists on that day at that time.';return;}
      draft.newEvents.push({id:'wbe-'+uid(),...info});
    }
    draft.editingEvent=null;draft.selectedDay=info.date;
    showEventForm=false;
    draft.eventForm={title:'',date:info.date,time:'09:00'};
    storeDraft();renderSheet(false);
  }
  function priorityMove(from,to){
    const ids=priorityIds().slice(),i=ids.indexOf(from),j=ids.indexOf(to);
    if(i<0||j<0||i===j)return;
    ids.splice(i,1);ids.splice(j,0,from);
    draft.priority=ids;draft.priorityTouched=true;storeDraft();renderSheet(false);
  }
  function apply(){
    if(draftLoadError)return;
    if(!draft||draft.step!==4||!meaningfulChanges()||unfinishedForms().length||goalConflicts().length||adjustmentConflicts().length)return;
    const fields=[...FIELDS];
    const before={};for(const key of fields)before[key]=clone(state[key]);
    const next=clone(before),find=(key,id)=>next[key].find(x=>idString(x.id)===idString(id));
    const fail=message=>{E('wbStatus').textContent=message;return false;};
    try{
      for(const id of Object.keys(draft.taskDone))if(!find('tasks',id))throw Error('A task was removed while this plan was open. Review your draft first.');
      for(const id of Object.keys(draft.goals))if(!find('goals',id))throw Error('A goal was removed while this plan was open. Review your draft first.');
      for(const id of Object.keys(draft.eventEdits))if(!find('events',id))throw Error('An event was removed while this plan was open. Review your draft first.');
      for(const id of Object.keys(draft.habitDays))if(!find('habits',id))throw Error('A habit was removed while this plan was open. Review your draft first.');
      for(const g of draft.newGoals||[]){
        if(!clean(g.title))throw Error('Give each new goal a name before applying.');
        if(find('goals',g.id))throw Error('A new goal ID already exists.');
        next.goals.push({...clone(g),title:clean(g.title).slice(0,160),actions:(g.actions||[]).filter(a=>clean(a.title)).map(a=>({...a,title:clean(a.title)}))});
      }
      // Apply goal edits, keeping task and habit links to unchanged step IDs.
      for(const [id,update] of Object.entries(draft.goals)){
        const g=find('goals',id),oldActions=g.actions||[];
        const edits=new Map(goalEdits(id,update,g).map(({field,value})=>[field,value]));
        if(edits.has('title'))g.title=clean(edits.get('title')).slice(0,160)||g.title;
        if(state.categories.includes(edits.get('category')))g.category=edits.get('category');
        if(edits.has('motivation'))g.motivation=String(edits.get('motivation')).slice(0,3000);
        if(!edits.has('actions'))continue;
        g.actions=clone(edits.get('actions')).filter(a=>clean(a.title))
          .map(a=>({...a,title:clean(a.title).slice(0,160),done:!!a.done}));
        const retained=new Set(g.actions.map(a=>idString(a.id)));
        for(const t of next.tasks){
          if(idString(t.goalId||'')!==id)continue;
          const old=oldActions.find(a=>idString(a.id)===idString(t.actionId||''))||(t.actionIndex!==''?oldActions[Number(t.actionIndex)]:undefined);
          if(old&&!retained.has(idString(old.id))){t.goalId='';t.actionId='';t.actionIndex='';}
          else if(old){t.actionId=old.id;t.actionIndex=g.actions.findIndex(a=>idString(a.id)===idString(old.id));}
        }
        for(const h of next.habits){
          if(idString(h.goalId||'')===id&&h.actionId&&!retained.has(idString(h.actionId))){h.actionId='';}
        }
        for(const t of next.tasks){
          if(idString(t.goalId||'')!==id)continue;
          const step=g.actions.find(a=>idString(a.id)===idString(t.actionId||''));
          if(step)t.done=!!step.done;
        }
      }
      for(const [id,done] of Object.entries(draft.taskDone)){
        const t=find('tasks',id);t.done=!!done;
        const g=find('goals',t.goalId);
        const step=g?.actions?.find(a=>idString(a.id)===idString(t.actionId||''));
        if(step)step.done=!!done;
        const idea=next.ideas.find(i=>idString(i.id)===idString(t.ideaId));
        const ia=idea?.actions?.find(a=>idString(a.id)===idString(t.ideaActionId));
        if(ia)ia.done=!!done;
      }
      for(const [id,dates] of Object.entries(draft.habitDays)){
        const h=find('habits',id);if(!h.days||typeof h.days!=='object')h.days={};
        for(const [date,val] of Object.entries(dates)){
          if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!isScheduled(h,date))throw Error('An invalid habit date was supplied.');
          h.days[date]=!!val;
        }
      }
      for(const [id,edit] of Object.entries(draft.habitAdjust||{})){
        const h=find('habits',id);
        if(!h)throw Error('A habit was removed while planning.');
        if(edit.remove)next.habits=next.habits.filter(x=>idString(x.id)!==id);
        else Object.assign(h,clone(edit.value));
      }
      for(const [id,date] of Object.entries(draft.carry)){
        const t=find('tasks',id);
        if(!t||(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date)))throw Error('Invalid carry-forward task.');
        if(date&&!t.done&&!draft.deadlines?.[id]){t.dueDate=date;t.date=date;}
      }
      for(const [id,edit] of Object.entries(draft.deadlines||{})){
        const {date,time}=edit.value;
        if((date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))||(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))throw Error('Invalid deadline.');
        const t=find('tasks',id);
        if(t&&!t.done){t.dueDate=date;t.date=date;t.dueTime=date?time:'';}
      }
      for(const [id,date] of scheduleChanges()){
        if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Invalid scheduled task date.');
        const task=find('tasks',id);
        if(!task&& !draft.newTasks.some(t=>idString(t.id)===id))throw Error('A scheduled task was removed while this plan was open.');
        if(task&&!task.done&&date!==(task.scheduledDate||'')){
          task.scheduledDate=date;
          task.scheduledTime='';
        }
      }
      for(const [id,update] of Object.entries(draft.eventEdits)){
        const event=find('events',id);
        Object.assign(event,{title:clean(update.title).slice(0,160),date:update.date,time:update.time});
      }
      for(const e of draft.newEvents){
        if(!clean(e.title)||!/^\d{4}-\d{2}-\d{2}$/.test(e.date)||!/^\d{2}:\d{2}$/.test(e.time))throw Error('Invalid event in draft.');
        const duplicate=next.events.some(old=>old.title.toLocaleLowerCase()===e.title.toLocaleLowerCase()&&old.date===e.date&&old.time===e.time);
        if(!duplicate)next.events.push({id:uid(),title:e.title.slice(0,160),date:e.date,time:e.time});
      }
      const newTaskIds={};
      let enabledReminder=false;
      for(const t of draft.newTasks){
        const newId=uid();newTaskIds[idString(t.id)]=idString(newId);
        const goal=find('goals',t.goalId);
        const index=t.actionId?(goal?.actions?.findIndex(a=>idString(a.id)===idString(t.actionId))??-1):-1;
        const step=index>=0?goal.actions[index]:null;
        if(step&&next.tasks.some(task=>idString(task.goalId)===idString(goal.id)&&idString(task.actionId)===idString(step.id)))
          throw Error('A task is already linked to '+step.title+'. Review your goal tasks first.');
        const deadline=taskDeadline(t);
        const reminder=t.reminderAt?{reminderAt:t.reminderAt}:{};
        if(t.reminderAt&&!step?.done)enabledReminder=true;
        next.tasks.push({id:newId,title:t.title,dueDate:deadline.date,date:deadline.date,...(deadline.time?{dueTime:deadline.time}:{}),...reminder,scheduledDate:taskSchedule(t),
          scheduledTime:'',done:!!step?.done,priority:false,priorityRank:0,goalId:goal?idString(goal.id):'',
          area:priorityTaskArea(t.area,goal),actionId:step?.id||'',actionIndex:step?index:''});
      }
      if(draft.priorityTouched){
        const order=priorityIds().map(id=>newTaskIds[id]||id);
        for(const t of next.tasks){t.priority=false;t.priorityRank=0;}
        let count=0;
        for(const id of order){
          const t=find('tasks',id);
          if(t&&!t.done){t.priority=true;t.priorityRank=++count;}
        }
      }
      // Stamp the final completion state once, after linked changes and Report checkoffs.
      const reportEnd=add(previousWeek(),6),today=localToday();
      const originalTasks=new Map(before.tasks.map(task=>[idString(task.id),task]));
      for(const task of next.tasks){
        const prior=originalTasks.get(idString(task.id)),done=!!task.done;
        if(!!prior?.done===done)continue;
        task.done=!!prior?.done;
        const checkoff=Object.hasOwn(draft.taskDone,idString(task.id));
        setTaskCompletion(task,done,checkoff&&reportEnd<today?reportEnd:today);
      }
      // Use the same project completion update as the main task checkbox.
      for(const task of next.tasks){
        if(!task.projectId||!task.projectActionId||current(task.id)?.done===task.done)continue;
        const project=state.projects.find(p=>idString(p.id)===idString(task.projectId));
        if(!project?.actions.some(a=>idString(a.id)===idString(task.projectActionId)))continue;
        if(!next.projects){
          fields.push('projects');
          before.projects=clone(state.projects);
          next.projects=clone(before.projects);
        }
        v6SyncTaskAction(task,next.projects);
      }
      // Persist a precise undo snapshot, then commit all affected collections
      // together through the app's verified, existing storage writer.
      const snapshot={version:1,before,after:clone(next),weekStart:draft.weekStart,created:Date.now()};
      try{localStorage.setItem(UNDO_KEY,JSON.stringify(snapshot));}
      catch{throw Error('Not enough space to prepare an undo. Nothing has been applied.');}
      for(const key of fields)state[key]=next[key];
      if(!save(true)){
        for(const key of fields)state[key]=before[key];
        localStorage.removeItem(UNDO_KEY);
        throw Error('Unable to save the plan. Your draft is still available.');
      }
      window.BlueprintWorlds?.signal('planned');
      selectedWeek=dateObject(draft.weekStart);
      localStorage.removeItem(DRAFT_KEY);
      draft=null;
      close();
      render();
      if(enabledReminder)window.BlueprintReminders?.enabledReminder();
      renderOverview();
      return true;
    }catch(error){
      if(error?.message)fail(error.message);
      console.error('Weekly Blueprint apply failed',error);
      return false;
    }
  }
  function undo(){
    const snapshot=read(UNDO_KEY);
    if(!snapshot||snapshot.version!==1)return;
    const fields=Array.isArray(snapshot.before?.projects)?[...FIELDS,'projects']:FIELDS;
    for(const key of fields){
      if(JSON.stringify(state[key])!==JSON.stringify(snapshot.after[key])){
        alert('Other planner changes were made after Weekly Blueprint. Undo is unavailable to protect newer edits.');
        return;
      }
    }
    if(!confirm('Undo the last Weekly Blueprint? This restores your previous tasks, goals, habits and events.'))return;
    const now={};for(const key of fields)now[key]=state[key];
    for(const key of fields)state[key]=snapshot.before[key];
    if(!save(true)){
      for(const key of fields)state[key]=now[key];
      alert('Unable to save the undo. Your current planner is unchanged.');
      return;
    }
    localStorage.removeItem(UNDO_KEY);
    render();renderOverview();
  }
  function refreshLaunchButtons(){
    const canResume=draft&&(meaningfulChanges()||Object.keys(draft.carry).length||draft.editingEvent||
      unfinishedForms().length);
    const label=canResume?'Continue planning':'Design Next Week';
    const range=canResume?dateRange(draft.weekStart):'';
    E('wbDraftStatus').textContent=canResume?'Unfinished plan · '+range:'Five short steps · Changes stay in draft until applied';
    for(const button of document.querySelectorAll('[data-wb-launch],[data-wb-launch-week]')){
      const text=button.querySelector('[data-wb-launch-label]');
      if(!text)continue;
      text.textContent=label;
      const dates=button.querySelector('[data-wb-launch-dates]');
      dates.textContent=range;
      dates.hidden=!range;
      button.title=range?label+' · '+range:'Design next week';
      if(button.hasAttribute('aria-label'))button.setAttribute('aria-label',button.title);
    }
  }
  function renderOverview(){
    const goals=E('wbOverviewGoals'),upcoming=E('wbOverviewUpcoming'),status=E('wbDraftStatus'),undoRegion=E('wbUndoRegion');
    if(!goals||!upcoming||!status||!undoRegion)return;
    refreshLaunchButtons();
    goals.innerHTML=state.goals.length?state.goals.slice(0,5).map(g=>{
      const total=(g.actions||[]).length,complete=(g.actions||[]).filter(a=>a.done).length;
      const pct=total?Math.round(complete/total*100):0;
      return '<button type="button" class="wb-overview-goal" data-wb-open-goal="'+attr(g.id)+'"><strong>'+attr(g.title)+'</strong>'+
        '<div class="wb-mini-track"><span style="width:'+pct+'%"></span></div>'+
        '<small>'+complete+' of '+total+' steps · '+attr(g.category||'Personal')+'</small></button>';
    }).join(''):'<p class="wb-empty">Create your first goal in Goals.</p>';
    const start=iso(startOfWeek(new Date())),end=add(start,13);
    const upcomingEvents=state.events.filter(e=>e.date>=start&&e.date<=end).map(e=>({date:e.date,title:e.title,time:e.time,type:'Event'}));
    const upcomingTasks=state.tasks.filter(t=>!t.done&&t.dueDate>=start&&t.dueDate<=end).map(t=>({date:t.dueDate,title:t.title,time:'',type:'Task'}));
    const lines=[...upcomingEvents,...upcomingTasks].sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||'')).slice(0,7);
    upcoming.innerHTML=lines.length?lines.map(x=>'<div class="wb-upcoming-line"><span>'+niceDate(x.date)+'</span><span>'+attr(x.title)+' <small class="wb-hint">· '+x.type+'</small></span></div>').join(''):'<p class="wb-empty">No commitments in the next two weeks.</p>';
    const record=read(UNDO_KEY);
    undoRegion.innerHTML=record?'<div class="wb-undo"><span class="wb-hint">A Weekly Blueprint was applied. Undo is available until further planner changes.</span><button type="button" data-wb-undo>Undo last plan</button></div>':'';
  }
  function changePriority(key,delta){
    const ids=priorityIds().slice(),i=ids.indexOf(key),j=i+delta;
    if(i<0||j<0||j>=ids.length)return;
    [ids[i],ids[j]]=[ids[j],ids[i]];
    draft.priority=ids;draft.priorityTouched=true;storeDraft();renderSheet(false);
  }
  overlay.addEventListener('submit',function(e){
    if(e.target.id==='wbEventForm'){e.preventDefault();saveEvent();}
  });
  overlay.addEventListener('input',function(e){
    const x=e.target;
    if(x.dataset.wbGoalField){
      const g=editableGoal(x.dataset.wbGoal);if(!g)return;
      g[x.dataset.wbGoalField]=x.value;
    }else if(x.dataset.wbStepTitle){
      const g=editableGoal(x.dataset.wbStepTitle),step=g?.actions.find(a=>idString(a.id)===x.dataset.wbStep);
      if(step)step.title=x.value;
    }else if(x.closest('#wbEventForm')){
      const f=x.closest('form');
      draft.eventForm={title:f.elements.title.value,date:f.elements.date.value,time:f.elements.time.value};
    }else return;
    queueDraftSave();
  });
  overlay.addEventListener('change',function(e){
    const x=e.target;
    if(x.dataset.wbTaskDone){
      draft.taskDone[x.dataset.wbTaskDone]=x.checked;
      if(x.checked){
        delete draft.carry[x.dataset.wbTaskDone];
        if(draft.carryToCalendar)delete draft.carryToCalendar[x.dataset.wbTaskDone];
      }
      storeDraft();renderSheet(false);
    }else if(x.dataset.wbHabit){
      const hid=x.dataset.wbHabit;
      if(!draft.habitDays[hid])draft.habitDays[hid]={};
      draft.habitDays[hid][x.dataset.wbDate]=x.checked;
      reportCheckins();
      storeDraft();
    }else if(x.dataset.wbCarry){
      const id=x.dataset.wbCarry;
      const carryToCalendar=draft.carryToCalendar||(draft.carryToCalendar={});
      if(x.checked){draft.carry[id]='';carryToCalendar[id]=true;}
      else {delete draft.carry[id];delete carryToCalendar[id];}
      storeDraft();renderSheet(false);
    }else if(x.dataset.wbCarryDate){
      draft.carry[x.dataset.wbCarryDate]=x.value;
      storeDraft();renderSheet(false);
    }else if(x.dataset.wbScheduleTask){
      const id=x.dataset.wbScheduleTask;
      const task=allAvailableTasks().find(t=>idString(t.id)===id);
      if(!task||doneTask(task))return;
      const schedule=draft.taskSchedule||(draft.taskSchedule={});
      const initial=draft.carryToCalendar?.[id]?draft.weekStart:task.scheduledDate||'';
      if(x.value===initial)delete schedule[id];
      else schedule[id]=x.value;
      storeDraft();
    }else if(x.dataset.wbStepCheck){
      const g=editableGoal(x.dataset.wbStepCheck),step=g?.actions.find(a=>idString(a.id)===x.dataset.wbStep);
      if(step){step.done=x.checked;storeDraft();renderSheet(false);}
    }else if(x.dataset.wbGoalField||x.dataset.wbStepTitle)storeDraft();
  });
  overlay.addEventListener('toggle',function(e){
    const detail=e.target.closest?.('[data-wb-goal-details]');
    if(!detail)return;
    if(detail.open)goalOpen.add(detail.dataset.wbGoalDetails);
    else goalOpen.delete(detail.dataset.wbGoalDetails);
  },true);
  overlay.addEventListener('click',function(e){
    const day=e.target.closest('[data-wb-day-card]');
    if(day&&!e.target.closest('button')){
      draft.selectedDay=day.dataset.wbDayCard;draft.eventForm.date=draft.selectedDay;
      showEventForm=true;storeDraft();renderSheet(false);return;
    }
    const button=e.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-wb-close')){close();return;}
    if(button.dataset.wbDiscardForm){
      discardForm(button.dataset.wbDiscardForm);storeDraft();renderSheet(false);return;
    }
    if(button.dataset.wbGoalResolve){
      const id=button.dataset.wbGoalId,field=button.dataset.wbField;
      const saved=state.goals.find(g=>idString(g.id)===id),update=draft.goals[id];
      if(!saved||!update||!Object.hasOwn(GOAL_FIELDS,field))return;
      const bases=draft.goalBases||(draft.goalBases={});
      const base=bases[id]||(bases[id]={});
      base[field]=clone(goalValue(saved,field));
      if(button.dataset.wbGoalResolve==='saved')update[field]=clone(base[field]);
      storeDraft();renderSheet(false);return;
    }

    if(button.dataset.wbStage!==undefined){
      setStep(Number(button.dataset.wbStage));
      if(button.dataset.wbFinishForm==='task')openTaskForm(E('wbMain').querySelector('[data-wb-task-toggle]'));
      return;
    }
    if(button.hasAttribute('data-wb-back')){setStep(STAGE_ORDER[STAGE_ORDER.indexOf(draft.step)-1]);return;}
    if(button.hasAttribute('data-wb-next')){if(draft.step===4)apply();else setStep(STAGE_ORDER[STAGE_ORDER.indexOf(draft.step)+1]);return;}
    if(button.dataset.wbWeek){weekChange(Number(button.dataset.wbWeek));return;}
    if(button.dataset.wbSelectDay){draft.selectedDay=button.dataset.wbSelectDay;draft.eventForm.date=draft.selectedDay;showEventForm=true;storeDraft();renderSheet(false);return;}
    if(button.dataset.wbDeadline){openDeadlineForm(button,button.dataset.wbDeadline);return;}
    if(button.dataset.wbEditHabit){editHabit(button,button.dataset.wbEditHabit);return;}
    if(button.dataset.wbRemoveHabit){editHabit(button,button.dataset.wbRemoveHabit,true);return;}
    if(button.dataset.wbResetHabit){delete draft.habitAdjust[button.dataset.wbResetHabit];storeDraft();renderSheet(false);return;}
    if(button.dataset.wbResetAdjustment){const edits=button.dataset.wbResetAdjustment==='habit'?draft.habitAdjust:draft.deadlines;delete edits[button.dataset.wbId];storeDraft();renderSheet(false);return;}
    if(button.hasAttribute('data-wb-task-toggle')){openTaskForm(button);return;}
    if(button.hasAttribute('data-wb-add-goal')){openGoalForm(button);return;}
    if(button.dataset.wbRemoveGoal){
      const id=button.dataset.wbRemoveGoal;
      const goal=(draft.newGoals||[]).find(g=>idString(g.id)===id);
      if(!goal)return;
      const linked=draft.newTasks.some(t=>idString(t.goalId||'')===id)||idString(draft.taskForm?.goalId||'')===id;
      const hasContent=!!clean(goal.title)||!!clean(goal.motivation)||(goal.actions||[]).some(a=>clean(a.title));
      if((hasContent||linked)&&!confirm('Remove this new goal from the draft?'+(linked?' Linked tasks will be kept and unlinked.':'')))return;
      draft.newGoals=draft.newGoals.filter(g=>idString(g.id)!==id);
      for(const task of draft.newTasks)if(idString(task.goalId||'')===id)task.goalId='';
      if(idString(draft.taskForm?.goalId||'')===id)draft.taskForm.goalId='';
      goalOpen.delete(id);storeDraft();renderSheet(false);return;
    }
    if(button.dataset.wbEditEvent){editEvent(button.dataset.wbEditEvent);return;}
    if(button.hasAttribute('data-wb-event-cancel')){
      discardForm('event');storeDraft();renderSheet(false);return;
    }
    if(button.dataset.wbStepTask){
      const g=goalFor(button.dataset.wbStepTask);
      const step=g?.actions.find(a=>idString(a.id)===button.dataset.wbStep);
      if(!step||step.done||stepAlreadyTask(g,step))return;
      if(!clean(step.title)){
        E('wbStatus').textContent='Give the step a name before making it a task.';
        return;
      }
      draft.newTasks.push({id:'wbt-'+uid(),title:clean(step.title),goalId:idString(g.id),
        actionId:step.id,area:g.category,scheduledDate:draft.weekStart});
      storeDraft();renderSheet(false);
      E('wbStatus').textContent='Task added to the draft for '+niceDate(draft.weekStart)+'.';
      return;
    }
    if(button.dataset.wbStepAdd){
      const g=editableGoal(button.dataset.wbStepAdd);
      if(!g)return;
      const id='a-wb-'+uid();
      g.actions.push({id,title:'',done:false});
      goalOpen.add(idString(g.id));
      storeDraft();renderSheet(false);
      const focus=[...overlay.querySelectorAll('[data-wb-step-title]')].find(x=>x.dataset.wbStep===id);
      if(focus)focus.focus({preventScroll:true});
      return;
    }
    if(button.dataset.wbStepMove){
      const g=editableGoal(button.dataset.wbStepMove);
      const i=g?.actions.findIndex(a=>idString(a.id)===button.dataset.wbStep);
      const j=i+Number(button.dataset.wbDir);
      if(i>=0&&j>=0&&j<g.actions.length){
        [g.actions[i],g.actions[j]]=[g.actions[j],g.actions[i]];
        storeDraft();renderSheet(false);
      }
      return;
    }
    if(button.dataset.wbStepDelete){
      const g=editableGoal(button.dataset.wbStepDelete);
      if(g){g.actions=g.actions.filter(a=>idString(a.id)!==button.dataset.wbStep);storeDraft();renderSheet(false);}
      return;
    }
    if(button.dataset.wbMovePriority){changePriority(button.dataset.wbMovePriority,Number(button.dataset.wbDir));return;}
    if(button.dataset.wbRemovePriority){
      draft.priority=priorityIds().filter(id=>id!==button.dataset.wbRemovePriority);
      draft.priorityTouched=true;storeDraft();renderSheet(false);return;
    }
    if(button.dataset.wbAddPriority){
      draft.priority=priorityIds().concat(button.dataset.wbAddPriority);
      draft.priorityTouched=true;storeDraft();renderSheet(false);return;
    }
  });
  overlay.addEventListener('dragstart',e=>{
    const row=e.target.closest('[data-wb-priority-row]');if(!row)return;
    dragged=row.dataset.wbPriorityRow;
    e.dataTransfer.effectAllowed='move';
    try{e.dataTransfer.setData('text/plain',dragged);}catch{}
  });
  overlay.addEventListener('dragover',e=>{
    const row=e.target.closest('[data-wb-priority-row]');if(!row||!dragged)return;
    e.preventDefault();e.dataTransfer.dropEffect='move';
    overlay.querySelectorAll('.wb-drag-target').forEach(x=>x.classList.remove('wb-drag-target'));
    row.classList.add('wb-drag-target');
  });
  overlay.addEventListener('drop',e=>{
    const row=e.target.closest('[data-wb-priority-row]');if(!row||!dragged)return;
    e.preventDefault();priorityMove(dragged,row.dataset.wbPriorityRow);dragged=null;
  });
  overlay.addEventListener('dragend',()=>{
    dragged=null;
    overlay.querySelectorAll('.wb-drag-target').forEach(x=>x.classList.remove('wb-drag-target'));
  });
  overlay.addEventListener('pointerdown',e=>{
    const handle=e.target.closest('[data-wb-drag]');
    if(!handle||e.pointerType==='mouse')return;
    pointerDrag={id:handle.dataset.wbDrag,pointerId:e.pointerId,startX:e.clientX,startY:e.clientY};
    try{handle.setPointerCapture(e.pointerId);}catch{}
  });
  overlay.addEventListener('pointerup',e=>{
    if(!pointerDrag||pointerDrag.pointerId!==e.pointerId)return;
    const moved=Math.hypot(e.clientX-pointerDrag.startX,e.clientY-pointerDrag.startY);
    const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-wb-priority-row]');
    if(moved>12&&target)priorityMove(pointerDrag.id,target.dataset.wbPriorityRow);
    pointerDrag=null;
  });
  overlay.addEventListener('pointercancel',()=>{pointerDrag=null;});
  overlay.addEventListener('keydown',function(e){
    if(e.key==='Escape'){e.preventDefault();close();return;}
    if(e.key!=='Tab')return;
    const controls=[...overlay.querySelectorAll('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href]')].filter(x=>x.getClientRects().length);
    if(!controls.length)return;
    const first=controls[0],last=controls[controls.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  });
  overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
  document.addEventListener('click',e=>{
    const launch=e.target.closest('[data-wb-launch],[data-wb-launch-week]');
    if(launch){open(launch.hasAttribute('data-wb-launch-week'));return;}
    if(e.target.closest('[data-wb-view-goals]')){planTab('goals');return;}
    if(e.target.closest('[data-wb-view-week]')){tab('week');return;}
    const goal=e.target.closest('[data-wb-open-goal]');
    if(goal){expandedGoals.add(goal.dataset.wbOpenGoal);selectedCategory='All';planTab('goals');render();return;}
    if(e.target.closest('[data-wb-undo]'))undo();
  });
  const oldRender=render;
  render=function(scope){oldRender(scope);renderOverview();};
  renderOverview();
  window.BlueprintWeekly={open:()=>open(false),close,refreshLaunchButtons,getDraft:()=>draft?clone(draft):null,hasDraft:()=>!!draft};
})();
