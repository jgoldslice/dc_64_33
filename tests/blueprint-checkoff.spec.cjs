'use strict';
const {test,expect}=require('@playwright/test');
test.use({viewport:{width:390,height:844},isMobile:true,hasTouch:true});

test.beforeEach(async({page})=>{
  await page.goto('/');
  await page.evaluate(()=>{
    const today=localToday();
    state.tasks=[{id:'report',title:'Report',dueDate:today,scheduledDate:today,priority:true,done:false}];
    state.habits=[{id:'guitar',title:'Guitar',schedule:[0,1,2,3,4,5,6],createdOn:today,days:{}}];
    if(!save(true))throw Error('Could not prepare checkoff fixture');
    render();
  });
});

// Sample in the same event turn, before short animations can finish in CI.
async function checkoff(input){
  return input.evaluate(el=>{
    const {left,top,width,height}=el.getBoundingClientRect();
    el.click();
    const marks=document.querySelectorAll('.bp-check-burst'),mark=marks[0];
    if(!mark)return null;
    return {
      count:marks.length,finale:mark.classList.contains('is-finale'),
      decorative:mark.getAttribute('aria-hidden')==='true'&&getComputedStyle(mark).pointerEvents==='none',
      // WebKit can move the input a few pixels when the native check appears.
      anchored:Math.abs(parseFloat(mark.style.left)-left-width/2)<width/4&&
        Math.abs(parseFloat(mark.style.top)-top-height/2)<height/4
    };
  });
}
const ordinary={count:1,finale:false,decorative:true,anchored:true};

test('Today counts each obligation once and celebrates the last saved checkoff, without replay',async({page})=>{
  await page.setViewportSize({width:320,height:667});
  const counter=page.getByRole('button',{name:/View four weeks of progress/});
  const task=page.locator('#v77TodayPriorities [data-task-check="report"]');
  const habit=page.locator('#todayHabits [data-habit-check="guitar"]');
  await expect(counter).toHaveText('0 of 2 done');
  expect(await counter.evaluate(el=>el.getBoundingClientRect().right<=innerWidth)).toBe(true);
  expect(await checkoff(task)).toEqual(ordinary);
  await expect(counter).toHaveText('1 of 2 done');
  expect(await checkoff(habit)).toEqual({...ordinary,finale:true});
  await expect(counter).toHaveText('2 of 2 done');
  await expect(counter.locator('path')).toBeVisible();
  await expect(page.locator('.bp-check-burst')).toHaveCount(0);
  await page.evaluate(()=>{render('habits');render('tasks');render();});
  expect(await counter.evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);
  await page.reload();
  await expect(counter).toHaveText('2 of 2 done');
  await expect(page.locator('.bp-check-burst')).toHaveCount(0);
  expect(await checkoff(habit)).toBeNull();
  await expect(counter).toHaveText('1 of 2 done');
  await expect(counter.locator('path')).toBeHidden();
});

test('starred and overdue wins survive leaving Today, unrelated work and days off stay out',async({page})=>{
  await page.evaluate(()=>{
    const old=iso(plusDays(new Date(),-2)),future=iso(plusDays(new Date(),2));
    state.tasks=[
      {id:'star',title:'Priority',priority:true},
      {id:'late',title:'Overdue',dueDate:old},
      {id:'past',title:'Earlier win',priority:true,done:true,completedOn:old},
      {id:'soon',title:'Later',dueDate:future}
    ];
    state.habits[0].schedule=[];
    render();
  });
  const counter=page.locator('#bpTodayProgress');
  await expect(counter).toHaveText('0 of 2 done');
  const list=page.locator('#v77TodayPriorities');
  expect(await checkoff(list.locator('[data-task-check="star"]'))).toEqual(ordinary);
  expect(await checkoff(list.locator('[data-task-check="late"]'))).toEqual({...ordinary,finale:true});
  await expect(list.locator('[data-task-check]')).toHaveCount(0);
  await page.reload();
  await expect(counter).toHaveText('2 of 2 done');
  await page.evaluate(()=>{state.tasks=[];render('tasks');});
  await expect(counter).toBeHidden();
});

test('Week and Plan checkoffs stay local, and Reduce Motion cancels current and future effects',async({page})=>{
  await page.setViewportSize({width:834,height:1194});
  await page.locator('[data-tab="week"]').click();
  expect(await checkoff(page.locator('#weekGrid [data-task-check="report"]'))).toEqual(ordinary);
  expect(await page.evaluate(()=>{tab('myplan');return !!document.querySelector('.bp-check-burst');})).toBe(false);
  await page.locator('[data-plan-tab="habits"]').click();
  const date=await page.evaluate(()=>localToday());
  expect(await checkoff(page.locator('#habitsTracker [data-habit-check="guitar"][data-date="'+date+'"]'))).toEqual(ordinary);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(page.locator('.bp-check-burst')).toHaveCount(0);
  await page.locator('[data-tab="today"]').click();
  const counter=page.locator('#bpTodayProgress');
  await expect(counter).toHaveText('2 of 2 done');
  const task=page.locator('#v77TodayPriorities [data-task-check="report"]');
  await task.uncheck();
  // Inspect the same change event, before even a sub-frame CSS transition
  // on a WebKit SVG pseudo-element can finish.
  await counter.evaluate(el=>document.addEventListener('change',()=>{
    el.dataset.motionCount=String(el.getAnimations({subtree:true}).length);
  },{once:true}));
  await task.press('Space');
  await expect(counter).toHaveAttribute('data-motion-count','0');
  await expect(counter).toHaveText('2 of 2 done');
  await expect(page.locator('.bp-check-burst')).toHaveCount(0);
  expect(await counter.evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);
});

test('failed planner saves never play success feedback or bypass task rollback',async({page})=>{
  await page.evaluate(()=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key===STORAGE_KEY)throw Error('Simulated storage full');
      return write.call(this,key,value);
    };
  });
  const task=page.locator('#v77TodayPriorities [data-task-check="report"]');
  expect(await checkoff(task)).toBeNull();
  await expect(task).not.toBeChecked();
  await expect(page.locator('#bpTodayProgress')).toHaveText('0 of 2 done');
  expect(await checkoff(page.locator('#todayHabits [data-habit-check="guitar"]'))).toBeNull();
  await expect(page.locator('#canvasSaveWarning')).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem(STORAGE_KEY)).habits[0].days)).toEqual({});
});

test('history counts recorded dates, excludes future work and preserves the planner',async({page})=>{
  const before=await page.evaluate(()=>{
    state.tasks.push({id:'legacy',title:'No date',done:true,dueDate:localToday()});
    state.tasks.push({id:'future',title:'Future',done:true,completedOn:iso(plusDays(new Date(),1))});
    state.tasks[0].done=true;state.tasks[0].completedOn=localToday();
    state.habits[0].days[localToday()]=true;
    render();
    return JSON.stringify(state);
  });
  await page.locator('#bpTodayProgress').click();
  await expect(page.locator('.bp-history-row')).toHaveCount(5);
  await expect(page.locator('.bp-history-row').last().locator('span')).toHaveText(['This week','1','1']);
  await page.locator('#bpSheet .primary-button').click();
  await expect(page.locator('#bpSheet')).toHaveCount(0);
  expect(await page.evaluate(()=>JSON.stringify(state))).toBe(before);
});

test('haptic bridge is optional, opt-out prevents feedback and history still advances',async({page})=>{
  await page.evaluate(()=>{
    window.calls=[];
    window.Capacitor={...window.Capacitor,isPluginAvailable:n=>n==='BlueprintFeedback',nativePromise:async(n,m,d)=>calls.push([n,m,d.finished])};
  });
  await page.locator('#v77TodayPriorities [data-task-check="report"]').check();
  expect(await page.evaluate(()=>calls)).toEqual([['BlueprintFeedback','complete',false]]);
  await page.evaluate(()=>{state.appStyle={feedback:false};});
  expect(await checkoff(page.locator('#todayHabits input'))).toBeNull();
  await expect(page.locator('#bpTodayProgress')).toHaveText('2 of 2 done');
  expect(await page.evaluate(()=>calls.length)).toBe(1);
});

test('keyboard Quick Add opens from the dashboard and leaves text entry alone',async({page})=>{
  await page.keyboard.press('Control+k');
  await expect(page.locator('#bpQuickAddMenu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#bpQuickAddMenu')).toBeHidden();
  await page.locator('#today [data-open="event"]').click();
  await page.locator('#modalFields input[name="title"]').focus();
  await page.keyboard.press('Control+k');
  await expect(page.locator('#bpQuickAddMenu')).toBeHidden();
});

test('four landscapes give distinct button releases and saved checkoffs, with silent undo and Reduce Motion',async({page})=>{
  const styles=new Set();
  for(const [environment,animation] of Object.entries({forest:'bp-leaf',ocean:'bp-ripple',mountain:'bp-peak',solar:'bp-ray'})){
    const result=await page.evaluate(environment=>{
      state.appStyle={environment};applyTheme();
      const trigger=document.getElementById('bpQuickAdd');
      trigger.click();
      const motion=trigger.getAnimations().find(a=>a.constructor.name==='Animation');
      const tap=motion?.effect.getKeyframes()[0].transform;
      trigger.click();
      const task=()=>document.querySelector('#today input[data-task-check]');
      task().click();
      const particle=document.querySelector('.bp-check-burst i');
      const effect=particle&&getComputedStyle(particle).animationName;
      task().click();
      return {tap,effect,undo:!!document.querySelector('.bp-check-burst')};
    },environment);
    expect(result.effect).toBe(animation);
    expect(result.undo).toBe(false);
    expect(result.tap).toBeTruthy();
    styles.add(result.tap);
  }
  expect(styles.size).toBe(4);
  // WebKit can update a newly queried media value before dispatching the
  // change to existing listeners. Wait for that dispatch, as on device.
  await page.evaluate(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    window.motionChanged=new Promise(resolve=>media.addEventListener('change',e=>resolve(e.matches),{once:true}));
  });
  await page.emulateMedia({reducedMotion:'reduce'});
  expect(await page.evaluate(()=>window.motionChanged)).toBe(true);
  expect(await checkoff(page.locator('#todayHabits input'))).toBeNull();
  expect(await page.evaluate(()=>{
    const button=document.querySelector('#bpQuickAdd');
    button.click();return button.getAnimations().filter(a=>a.constructor.name==='Animation').length;
  })).toBe(0);
});

test('the check follows a re-sorted Today task and never ticks its replacement',async({page})=>{
  const result=await page.evaluate(()=>{
    state.appStyle={environment:'solar'};
    state.tasks.push({id:'next',title:'Still open',dueDate:localToday(),priority:true,done:false});
    render();
    const first=()=>document.querySelector('#today [data-task-check]');
    const task=first();
    const id=task.dataset.taskCheck;
    task.click();
    const saved=document.querySelector('#today [data-task-check]:checked').getBoundingClientRect();
    const tick=document.querySelector('.bp-check-burst');
    return {moved:first().dataset.taskCheck!==id,visible:getComputedStyle(tick.querySelector('svg')).visibility,
      delta:Math.abs(parseFloat(tick.style.top)-saved.top-saved.height/2)};
  });
  expect(result.moved).toBe(true);
  expect(result.visible).toBe('visible');
  expect(result.delta).toBeLessThan(1);
  await page.evaluate(()=>{
    state.tasks=[{id:'star',title:'No deadline',priority:true},{id:'other',title:'Keep open',priority:true}];
    render();
    document.querySelector('#today [data-task-check="star"]').click();
    window.tickHidden=getComputedStyle(document.querySelector('.bp-check-burst svg')).visibility;
  });
  expect(await page.evaluate(()=>window.tickHidden)).toBe('hidden');
});
