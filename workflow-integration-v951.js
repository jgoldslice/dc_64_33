'use strict';
/* Blueprint: shared Task priority actions and Project dashboards.
   Uses only existing state.tasks, state.habits, state.goals and state.projects.
   All edits use the guarded planner save; no duplicate collections or keys. */
(function(){
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const findTask=id=>state.tasks.find(t=>String(t.id)===String(id));
  const safeDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||''))?String(value):'';
  const formatDate=value=>safeDate(value)?new Date(value+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'}):'';
  const progress=document.getElementById('bpTodayProgress');
  const arc=document.getElementById('bpTodayArc');
  const count=document.getElementById('bpTodayCount');
  function updateTodayProgress(){
    const today=localToday();
    let done=0,total=0;
    // Count each Today task once. A starred or overdue task can leave the
    // list on checkoff; retain that win until tomorrow without saving a tally.
    for(const task of state.tasks){
      const dated=task.dueDate===today||task.scheduledDate===today;
      const extra=task.priority||(task.dueDate&&task.dueDate<today);
      if(!dated&&!(extra&&(!task.done||task.completedOn===today)))continue;
      total++;
      if(task.done)done++;
    }
    for(const habit of state.habits){
      if(!isScheduled(habit,today))continue;
      total++;
      if(habit.days?.[today])done++;
    }
    const label=total?done+' of '+total+' done':'Progress';
    if(total&&count.textContent===label)return;
    progress.hidden=!total&&!state.tasks.some(t=>t.done&&t.completedOn)&&!state.habits.some(h=>Object.values(h.days||{}).some(Boolean));
    count.textContent=label;
    progress.setAttribute('aria-label',label+'. View four weeks of progress');
    progress.classList.toggle('is-complete',total>0&&done===total);
    arc.style.strokeDashoffset=total?100-100*done/total:100;
  }

  // Reconstruct activity only on demand. Never substitute deadlines for
  // completion dates or count an event as an accomplishment.
  function history(){
    const today=localToday(),monday=startOfWeek(new Date());
    const weeks=Array.from({length:4},(_,i)=>{
      const start=plusDays(monday,(i-3)*7);
      return {start:iso(start),label:format(start),tasks:0,checks:0};
    });
    const days=new Map();
    for(const week of weeks){
      for(let i=0;i<7;i++){
        const date=iso(plusDays(new Date(week.start+'T12:00:00'),i));
        if(date<=today)days.set(date,week);
      }
    }
    for(const t of state.tasks){
      const week=t.done&&days.get(t.completedOn);
      if(week)week.tasks++;
    }
    for(const habit of state.habits)for(const [date,week] of days){
      if(habit.days?.[date])week.checks++;
    }
    const peak=Math.max(1,...weeks.flatMap(w=>[w.tasks,w.checks]));
    const content=document.createElement('div');
    content.className='bp-history';
    const rows=weeks.map((w,i)=>'<div class="bp-history-row"><span>'+(i===3?'This week':w.label)+'</span>'+
      ['tasks','checks'].map(k=>'<span><i aria-hidden="true" style="--fill:'+100*w[k]/peak+'%"></i>'+w[k]+'</span>').join('')+'</div>').join('');
    // A task due and scheduled this week still represents one commitment.
    const first=weeks.at(-1).start,last=iso(plusDays(monday,6));
    const inWeek=d=>d>=first&&d<=last;
    const planned=state.tasks.filter(t=>inWeek(t.scheduledDate)||inWeek(t.dueDate));
    const achieved=planned.filter(t=>t.done).length;
    const summary=planned.length?'<p class="bp-week-result"><strong>'+achieved+' of '+planned.length+'</strong> tasks due or scheduled this week are complete.</p>':'';
    content.innerHTML=summary+'<div class="bp-history-row"><strong>Week of</strong><strong>Tasks</strong><strong>Habits</strong></div>'+rows+
      '<p class="muted">Completed tasks with a recorded finish date and habit check-ins through today.</p>';
    return content;
  }
  progress.addEventListener('click',()=>BlueprintSheet.open({
    title:'Four weeks of progress',content:history(),action:'Done',readOnly:true,anchor:progress
  }));

  // Read the original checkbox before save/render can reorder or remove its
  // row. Only a successful direct checkoff invokes the returned callback.
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let burst,sweep,pulse;
  function stopCheckoff(){
    burst?.remove();
    burst=null;
    sweep?.cancel();
    pulse?.cancel();
  }
  reduced.addEventListener?.('change',stopCheckoff);
  window.addEventListener('resize',stopCheckoff,{passive:true});
  window.addEventListener('pagehide',stopCheckoff);
  function prepareCheckoff(input,wasDone){
    stopCheckoff();
    if(!input.checked||wasDone||reduced.matches||state.appStyle?.feedback===false)return;
    const goalId=input.dataset.actionCheck||(input.dataset.taskCheck&&findTask(input.dataset.taskCheck)?.goalId);
    const goal=goalId&&state.goals.find(g=>String(g.id)===String(goalId));
    const finalStep=goal?.actions?.filter(a=>!a.done).length===1;
    const box=input.getBoundingClientRect();
    if(!box.width||!box.height)return;
    const onToday=!!input.closest('#today');
    const before=arc.style.strokeDashoffset;
    return ()=>{
      const advanced=onToday&&before!==arc.style.strokeDashoffset;
      const reachedGoal=finalStep&&goal.actions.every(a=>a.done);
      const finished=reachedGoal||(advanced&&progress.classList.contains('is-complete'));
      const bridge=window.Capacitor;
      if(typeof bridge?.nativePromise==='function'&&bridge.isPluginAvailable?.('BlueprintFeedback')){
        bridge.nativePromise('BlueprintFeedback','complete',{finished}).catch(()=>{});
      }
      if(reachedGoal)BlueprintSheet.toast('Goal complete · '+goal.title);
      if(document.documentElement.dataset.worldMotion==='still')return;
      const task=input.dataset.taskCheck&&findTask(input.dataset.taskCheck);
      const finale=task?.priority&&!state.tasks.some(t=>t.priority&&!t.done);
      window.BlueprintWorlds?.signal(finale?'priorities':reachedGoal||input.dataset.v6Check?'milestone':input.dataset.habitCheck?'habit':'task');
      if(advanced){
        sweep=arc.animate?.([{strokeDashoffset:before},{strokeDashoffset:arc.style.strokeDashoffset}],
          {duration:420,easing:'cubic-bezier(.18,.78,.24,1)'});
        pulse=progress.animate?.([{transform:'scale(1)'},{transform:finished?'scale(1.12)':'scale(1.05)',offset:.38},
          {transform:'scale(1)'}],{duration:finished?540:320,easing:'ease-out'});
      }
      const mark=document.createElement('span');
      mark.className='bp-check-burst'+(finished?' is-finale':'');
      if(input.dataset.habitCheck)mark.classList.add('is-habit');
      mark.setAttribute('aria-hidden','true');
      // Today re-sorts priorities on save. Never draw a tick over the next
      // unchecked task. If the original left the list, only emit particles.
      let anchor=box;
      if(onToday&&input.dataset.taskCheck){
        const list=document.getElementById('v77TodayPriorities');
        const saved=list.querySelector('[data-task-check="'+CSS.escape(input.dataset.taskCheck)+'"]:checked');
        const row=saved?.getBoundingClientRect();
        if(row?.width&&document.elementFromPoint(row.left+row.width/2,row.top+row.height/2)===saved)anchor=row;
        else mark.classList.add('particles-only');
      }
      mark.style.left=anchor.left+anchor.width/2+'px';
      mark.style.top=anchor.top+anchor.height/2+'px';
      const scene=document.documentElement.dataset.landscape;
      const rays=scene==='ocean'?2:scene==='solar'?(finished?16:10):(finished?12:6);
      mark.innerHTML='<svg viewBox="0 0 28 28"><path d="m7 14 5 5 9-10" pathLength="1"/></svg>'+
        Array.from({length:rays},(_,i)=>'<i style="--angle:'+i*360/rays+'deg"></i>').join('');
      mark.onanimationend=mark.onanimationcancel=e=>{
        if(e.target!==mark)return;
        mark.remove();
        if(mark===burst)burst=null;
      };
      document.body.append(mark);
      burst=mark;
    };
  }
  window.BlueprintCheckoff={prepare:prepareCheckoff,cancel:stopCheckoff};

  function updateTask(task,fields){
    if(!task)return false;
    const before=Object.fromEntries(Object.keys(fields).map(k=>[k,task[k]]));
    const project=state.projects.find(p=>String(p.id)===String(task.projectId||''));
    const action=project?.actions?.find(a=>String(a.id)===String(task.projectActionId||''));
    const previousAction=action?{...action}:null;
    Object.assign(task,fields);
    if('done' in fields)v6SyncTaskAction(task);
    if(!save(true)){
      Object.assign(task,before);
      if(action&&previousAction)Object.assign(action,previousAction);
      render('tasks');
      return false;
    }
    render('tasks');
    return true;
  }
  document.addEventListener('click',e=>{
    if(!(e.target instanceof Element))return;
    const edit=e.target.closest('[data-bp-edit-task]');
    if(edit){e.preventDefault();openModal('task',edit.dataset.bpEditTask);return;}
    const star=e.target.closest('[data-bp-task-star]');
    if(star){
      e.preventDefault();const t=findTask(star.dataset.bpTaskStar);
      if(!t)return;
      const priority=!t.priority;
      const priorityRank=priority?Math.max(0,...state.tasks.filter(t=>t.priority).map(t=>t.priorityRank||0))+1:0;
      updateTask(t,{priority,priorityRank});return;
    }
    const projectAdd=e.target.closest('[data-bp-project-add]');
    if(projectAdd){
      const project=v6Project();
      if(!project)return;
      window.blueprintProjectCreationContext=project.id;
      openModal(projectAdd.dataset.bpProjectAdd);
      return;
    }
  });

  // One Quick Add for every tab. It opens the existing forms rather than
  // creating competing task/goal/habit/event entry paths or storage models.
  const quickTrigger=document.getElementById('bpQuickAdd');
  if(quickTrigger){
    // Keep a single Quick Add in the visible navigation layout.
    const appHeader=document.querySelector('.app-header');
    const rail=document.querySelector('.bottom-nav');
    const railMode=matchMedia('(min-width:740px) and (min-height:600px)');
    quickTrigger.innerHTML='<svg class="icon" aria-hidden="true"><use href="#i-plus"></use></svg><span class="bp-quick-label">New</span>';
    function mountQuick(){
      const mode=document.documentElement.dataset.duo;
      const inRail=mode ? mode==='rail' : railMode.matches && !document.documentElement.classList.contains('bp-glass-tabs');
      if(mode){
        if(quickTrigger.parentElement!==rail)rail.append(quickTrigger);
        quickTrigger.classList.toggle('bp-quick-in-rail',inRail);
        return;
      }
      const destination=inRail?rail:appHeader;
      if(!destination)return;
      if(inRail){
        const footer=rail.querySelector('.canvas-ipad-nav-footer');
        if(footer)footer.before(quickTrigger);
        else rail.append(quickTrigger);
      }else destination.append(quickTrigger);
      quickTrigger.classList.toggle('bp-quick-in-rail',inRail);
    }
    document.addEventListener('blueprint-layout',mountQuick);
    mountQuick();
    if(typeof railMode.addEventListener==='function')
      railMode.addEventListener('change',mountQuick);
    const quick=document.createElement('div');
    quick.id='bpQuickAddMenu';quick.className='bp-quick-menu';
    quick.setAttribute('role','dialog');
    quick.setAttribute('aria-label','Create in Blueprint');
    quick.hidden=true;
    quick.innerHTML='<p>Create</p>'+
      '<button type="button" data-bp-quick-kind="task"><svg class="icon" aria-hidden="true"><use href="#i-nav-plan"/></svg>Task</button>'+
      '<button type="button" data-bp-quick-kind="event"><svg class="icon" aria-hidden="true"><use href="#i-calendar"/></svg>Event</button>'+
      '<button type="button" data-bp-quick-kind="habit"><svg class="icon" aria-hidden="true"><use href="#i-habit"/></svg>Habit</button>'+
      '<button type="button" data-bp-quick-kind="goal"><svg class="icon" aria-hidden="true"><use href="#i-goal"/></svg>Goal</button>';
    document.body.append(quick);
    const hideQuick=(focus=false)=>{
      if(quick.hidden)return;
      quick.hidden=true;
      quickTrigger.setAttribute('aria-expanded','false');
      if(focus)quickTrigger.focus({preventScroll:true});
    };
    const positionQuick=()=>{
      if(quick.hidden)return;
      const r=quickTrigger.getBoundingClientRect(),width=Math.min(240,innerWidth-24);
      quick.style.width=width+'px';
      const inRail=quickTrigger.classList.contains('bp-quick-in-rail');
      quick.style.transformOrigin=inRail?'left 22px':'calc(100% - 22px) top';
      const dock=document.documentElement.dataset.duo ? rail.getBoundingClientRect() : null;
      const preferred=dock && inRail ? dock.left-width-8 : inRail?r.right+8:r.right-width;
      if(dock){
        quick.style.maxHeight=Math.max(44,(inRail?innerHeight-12:dock.top-8)-12)+'px';
        quick.style.overflowY='auto';
      }
      quick.style.left=Math.max(12,Math.min(preferred,innerWidth-width-12))+'px';
      const top=inRail?r.top:rail.contains(quickTrigger)?(dock?.top??r.top)-quick.offsetHeight-8:r.bottom+7;
      quick.style.top=Math.max(12,Math.min(top,innerHeight-quick.offsetHeight-12))+'px';
    };
    const showQuick=()=>{
      quick.hidden=false;
      quickTrigger.setAttribute('aria-expanded','true');
      positionQuick();
      quick.querySelector('[data-bp-quick-kind]')?.focus({preventScroll:true});
    };
    quickTrigger.setAttribute('aria-keyshortcuts','Meta+k Control+k');
    quickTrigger.title='Quick add (⌘K / Ctrl+K)';
    quickTrigger.addEventListener('click',()=>{if(quick.hidden)showQuick();else hideQuick(true);});
    quick.addEventListener('click',event=>{
      const option=event.target.closest('[data-bp-quick-kind]');
      if(!option)return;
      const kind=option.dataset.bpQuickKind;
      const view=document.querySelector('.view.active')?.id;
      const project=view==='brainstorm'?v6Project():null;
      const area=view==='myplan'&&activePlanTab==='overview'?window.blueprintAreas?.currentArea?.():'';
      if(project)window.blueprintProjectCreationContext=project.id;
      else if(state.categories.includes(area))window.blueprintAreaCreationContext=area;
      hideQuick();
      openModal(kind);
    });
    document.addEventListener('click',event=>{
      if(!quick.hidden&&!quick.contains(event.target)&&!quickTrigger.contains(event.target))hideQuick();
    });
    document.addEventListener('keydown',event=>{
      if(!quick.hidden&&event.key==='Escape'){event.preventDefault();hideQuick(true);return;}
      if(event.defaultPrevented||event.repeat||event.isComposing||event.altKey||event.shiftKey||
         !(event.metaKey||event.ctrlKey)||event.key.toLowerCase()!=='k')return;
      if(event.target.closest?.('input,textarea,select,[contenteditable],#projectNotes,#projectSketch')||
         [...document.querySelectorAll('dialog[open],.modal-back.open,[aria-modal="true"],#projectNotes,#projectSketch')].some(el=>el.getClientRects().length)||
         !quickTrigger.getClientRects().length)return;
      event.preventDefault();
      quickTrigger.click();
    },true);
    let positionFrame=0;
    function resizeQuick(){
      if(quick.hidden)return;
      if(!document.documentElement.dataset.duo){hideQuick();return;}
      if(!positionFrame)positionFrame=requestAnimationFrame(()=>{
        positionFrame=0;
        positionQuick();
      });
    }
    window.addEventListener('resize',resizeQuick,{passive:true});
    document.addEventListener('blueprint-layout',resizeQuick);
  }

  function projectPulse(p){
    const target=document.getElementById('v951ProjectPulse');
    const linked=document.getElementById('v951ProjectConnections');
    if(!target||!linked||!p)return;
    const projectTasks=state.tasks.filter(t=>String(t.projectId||'')===String(p.id));
    const goals=state.goals.filter(g=>String(g.projectId||'')===String(p.id));
    const relatedGoalIds=new Set(goals.map(g=>String(g.id)));
    const habits=state.habits.filter(h=>String(h.projectId||'')===String(p.id)||
      relatedGoalIds.has(String(h.goalId||'')));
    const completed=projectTasks.filter(t=>t.done).length;
    const next=projectTasks.filter(t=>!t.done&&(t.scheduledDate||t.dueDate))
      .sort((a,b)=>String(a.scheduledDate||a.dueDate).localeCompare(String(b.scheduledDate||b.dueDate)))[0];
    const pageCount=p.notePages?.length||0,resources=p.library?.length||0;
    target.innerHTML='<div class="v951-pulse-stat bp-project-meter" style="--fill:'+(projectTasks.length?100*completed/projectTasks.length:0)+'%"><strong>'+completed+' / '+projectTasks.length+'</strong><span>Tasks done</span></div>'+
      '<div class="v951-pulse-stat"><strong>'+habits.length+'</strong><span>Linked habits</span></div>'+
      '<div class="v951-pulse-stat"><strong>'+goals.length+'</strong><span>Linked goals</span></div>'+
      '<div class="v951-pulse-stat"><strong>'+pageCount+' · '+resources+'</strong><span>Pages · Library</span></div>'+
      (next?'<div class="v951-pulse-next"><span>Up next</span><button type="button" data-edit-task="'+esc(next.id)+'">'+esc(next.title)+
        ' <small>'+esc(formatDate(next.scheduledDate||next.dueDate))+'</small></button></div>':'');
    const goalRows=goals.map(g=>{
      const steps=g.actions||[],done=steps.filter(a=>a.done).length;
      return '<button type="button" class="v951-connection" data-edit-goal="'+esc(g.id)+'"><svg class="icon" aria-hidden="true"><use href="#i-habit"/></svg><span>'+esc(g.title)+'</span><small>'+done+'/'+steps.length+' steps</small></button>';
    });
    const habitRows=habits.map(h=>{
      const week=habitWeekSummary(h);
      return '<button type="button" class="v951-connection" data-edit-habit="'+esc(h.id)+'"><span aria-hidden="true">◷</span><span>'+esc(h.title)+'</span><small>'+esc(week)+'</small></button>';
    });
    linked.innerHTML=goalRows.concat(habitRows).slice(0,6).join('')||
      '<span class="v951-no-links">Connect a goal or habit to keep it in this project.</span>';
  }
  const projectBoard=document.querySelector('#projectOverview .v919-project-grid');
  let orderedProject;
  const projectOrder=projectBoard&&window.BlueprintCardReorder?.({
    board:projectBoard,
    names:['notes','todo','stats','connections','library'],
    dataset:'bpProjectCard',
    selector:id=>'[data-bp-project-card="'+id+'"]',
    cardSelector:'[data-bp-project-card]',
    classPrefix:'bp-project',
    isActive:()=>document.getElementById('brainstorm').classList.contains('active')&&
      !document.getElementById('projectWorkspace').hidden&&v6ProjectTab==='overview',
    savedMessage:'Project card order saved.',
    saveOrder(order){
      const project=v6Project();
      if(!project||project!==orderedProject)return false;
      const previous=project.overviewCardOrder;
      project.overviewCardOrder=order;
      if(save(true))return true;
      if(previous===undefined)delete project.overviewCardOrder;
      else project.overviewCardOrder=previous;
      return false;
    }
  });
  const previousOverview=window.v919RenderProjectOverview;
  if(typeof previousOverview==='function'){
    window.v919RenderProjectOverview=function(p){
      previousOverview(p);
      projectPulse(p);
      if(p!==orderedProject){
        orderedProject=p;
        projectOrder?.sync(p.overviewCardOrder);
      }
    };
  }
  const previousRender=render;
  render=function(...args){
    const result=previousRender(...args);
    updateTodayProgress();
    const project=v6Project();
    if(v6ProjectTab==='overview'&&project){
      const scope=args[0];
      if(scope==='tasks'||scope==='habits'){
        if(scope==='tasks')window.v919RenderProjectTodos(project);
        projectPulse(project);
      }else window.v919RenderProjectOverview?.(project);
    }
    return result;
  };
  updateTodayProgress();
  if(v6ProjectTab==='overview'&&v6Project())window.v919RenderProjectOverview?.(v6Project());
})();
