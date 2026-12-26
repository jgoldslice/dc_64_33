const {test,expect}=require('@playwright/test');
const {submitSheet}=require('./sheet-helper.cjs');
const folded={width:466,height:678}, wide={width:890,height:626}, portrait={width:626,height:890};
test.use({viewport:folded,hasTouch:true,isMobile:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'});
test.beforeEach(async({page})=>{
  await page.goto('/');
  await expect(page.locator('#openingOverlay')).toBeHidden();
});
test('one dock, remembered labels and independent view choices',async({page})=>{
  const nav=page.locator('.bottom-nav');
  await expect(page.locator('#today')).toBeVisible();
  await page.setViewportSize(wide);
  await expect(page.locator('#week')).toBeVisible();
  await expect(nav).toHaveCSS('flex-direction','column');
  await expect(nav.locator('[data-tab]:visible')).toHaveCount(3);
  await expect(nav.locator('#duoLabels,#duoAction')).toHaveCount(0);
  await expect(page.locator('.app-header')).toBeHidden();
  await nav.locator('#paletteLauncher').click();
  await expect(page.locator('#customize #duoView')).toBeVisible();
  await page.locator('#customize #duoLabels').click();
  await page.locator('#closeCustomize').click();
  await expect(nav.locator('[data-tab=week] span')).toBeVisible();
  await expect.poll(async()=> (await nav.boundingBox()).x >=
    await page.locator('main').evaluate(el=>el.getBoundingClientRect().right)).toBe(true);
  await nav.locator('#paletteLauncher').click();
  await page.locator('#duoView').selectOption('today');
  await page.locator('#closeCustomize').click();
  await expect(page.locator('#today')).toBeVisible();
  await page.setViewportSize(portrait);
  await expect(nav).toHaveCSS('flex-direction','row');
  await page.setViewportSize({width:350,height:630});
  await expect(page.locator('#duoView')).toHaveValue('auto');
  await page.setViewportSize(wide);
  await expect(page.locator('#duoView')).toHaveValue('today');
  await expect(page.locator('#duoLabels')).toHaveAttribute('aria-checked','true');
});
test('Quick Add draft survives folding, cancel resumes auto without a task write',async({page})=>{
  const before=await page.evaluate(()=>JSON.stringify(state.tasks));
  await page.locator('#bpQuickAdd').click();
  await page.locator('[data-bp-quick-kind=task]').click();
  const title=page.locator('#modalFields [name=title]');
  await title.fill('Keep my draft');
  await page.setViewportSize(wide);
  await expect(title).toHaveValue('Keep my draft');
  await expect(page.locator('#today')).toHaveClass(/active/);
  await page.locator('#cancelModal').click();
  await expect(page.locator('#week')).toBeVisible();
  expect(await page.evaluate(()=>JSON.stringify(state.tasks))).toBe(before);
});
test('context and immersive chrome survive resize under reduced motion',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize(wide);
  await expect(page.locator('#weekLabel')).toHaveCount(0);
  await page.locator('#wbWeekLaunch').click();
  await expect(page.locator('.wb-sheet')).toBeVisible();
  await page.setViewportSize(folded);
  await expect(page.locator('.wb-sheet')).toBeVisible();
  await page.evaluate(()=>BlueprintWeekly.close());
  await page.setViewportSize(wide);
  await expect(page.locator('#week')).toHaveClass(/active/);
  await page.locator('[data-tab=brainstorm]').click();
  await expect(page.locator('#duoAction')).toHaveCount(0);
  await page.locator('#newProject').click();
  await submitSheet(page,'Fold notebook');
  await page.locator('[data-v919-project-open="notes"]').click();
  await page.locator('#v928Focus').click();
  const before=await page.evaluate(()=>JSON.stringify(BlueprintNotesBridge.current().page));
  await page.setViewportSize(folded);
  await page.setViewportSize(wide);
  expect(await page.evaluate(()=>JSON.stringify(BlueprintNotesBridge.current().page))).toBe(before);
  await expect(page.locator('.bottom-nav')).toBeHidden();
  await page.locator('#v928FocusExit').click();
  await expect(page.locator('.bottom-nav')).toBeVisible();
});
test('completions survive repeated expansion and an unfinished event',async({page})=>{
  await page.evaluate(()=>{
    const today=localToday();
    state.tasks=[{id:'lab',title:'Lab report',priority:true,done:false,dueDate:today}];
    state.habits=[{id:'music',title:'Music',days:{},createdOn:today,schedule:[0,1,2,3,4,5,6]}];
    render();
  });
  const habit=page.locator('#todayHabits [data-habit-check="music"]');
  await habit.check();
  await page.locator('#v77TodayPriorities [data-task-check="lab"]').check();
  await page.setViewportSize(wide);
  await page.locator('#addWeekEvent').click();
  await page.locator('#v87EventName').fill('Meeting draft');
  await page.setViewportSize(folded);
  await expect(page.locator('#v87EventName')).toHaveValue('Meeting draft');
  await page.locator('#v87EventClose').click();
  await expect(habit).toBeChecked();
  expect(await page.evaluate(()=>state.tasks[0].done)).toBe(true);
});

test('Quick Add stays anchored and keyboard focus survives rotation',async({page})=>{
  await page.locator('#bpQuickAdd').click();
  const choice=page.locator('[data-bp-quick-kind=habit]');
  await choice.focus();
  for(const viewport of [wide,portrait,folded,wide]){
    await page.setViewportSize(viewport);
    await expect(page.locator('#bpQuickAddMenu')).toBeVisible();
    await expect(choice).toBeFocused();
    await expect.poll(()=>page.evaluate(()=>{
      const menu=document.querySelector('#bpQuickAddMenu').getBoundingClientRect();
      const nav=document.querySelector('.bottom-nav').getBoundingClientRect();
      if (!(menu.right<=nav.left || menu.bottom<=nav.top)) return [innerWidth,innerHeight,menu.toJSON(),nav.toJSON()];
      return menu.left>=0 && menu.top>=0 && menu.right<=innerWidth && menu.bottom<=innerHeight;
    })).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('#bpQuickAdd')).toBeFocused();
  await expect(page.locator('#bpQuickAdd')).toHaveCount(1);
});

test('a folded swipe skips the hidden Week destination',async({page})=>{
  await page.locator('#today h1').first().evaluate(el=>{
    const point=clientX=>({identifier:1,clientX,clientY:145});
    for(const [name,x] of [['touchstart',350],['touchmove',160],['touchend',80]]){
      const event=new Event(name,{bubbles:true,cancelable:true});
      Object.defineProperties(event,{touches:{value:name==='touchend'?[]:[point(x)]},changedTouches:{value:[point(x)]}});
      el.dispatchEvent(event);
    }
  });
  await expect(page.locator('#myplan')).toHaveClass(/active/);
});

test('offline edits survive a fold, cached launch and reconnect exactly once',async({page,context})=>{
  // The production bootstrap registers only on HTTPS. Loopback supports
  // service workers, so exercise the same worker explicitly in this context.
  await page.evaluate(async()=>{
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
  });
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
  await page.setViewportSize(wide);
  await context.setOffline(true);
  await page.evaluate(()=>{
    state.tasks.push({id:'offline-duo',title:'Offline check',priority:true,done:false,dueDate:localToday()});
    save(true);
    render();
  });
  await page.setViewportSize(folded);
  await page.locator('#v77TodayPriorities [data-task-check="offline-duo"]').check();
  for(const offline of [true,false]){
    await context.setOffline(offline);
    await page.reload({waitUntil:'domcontentloaded'});
    await expect(page.locator('#openingOverlay')).toBeHidden();
    await expect(page.locator('#bpQuickAdd')).toBeVisible();
    expect(await page.evaluate(()=>state.tasks.filter(t=>t.id==='offline-duo').map(t=>t.done))).toEqual([true]);
  }
});

test('Plan shows only the selected section across a fold',async({page})=>{
  await page.setViewportSize(wide);
  await page.locator('[data-tab=myplan]').click();
  for(const name of ['tasks','habits']){
    await page.locator('[data-plan-tab="'+name+'"]').click();
    for(const size of [wide,folded,wide]){
      await page.setViewportSize(size);
      await expect(page.locator('#'+name)).toBeVisible();
      await expect(page.locator('#'+(name==='tasks'?'habits':'tasks'))).toBeHidden();
    }
  }
});

test('side dock and weekly close respect system insets',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addStyleTag({content:':root[data-duo]{--duo-safe-top:54px;--duo-safe-right:83px}'});
  await page.setViewportSize(wide);
  await expect(page.locator('#week')).toBeVisible();
  await expect.poll(()=>page.locator('.bottom-nav').evaluate(el=>innerWidth-el.getBoundingClientRect().right)).toBe(16);
  await page.locator('#wbWeekLaunch').click();
  const close=page.locator('[data-wb-close]');
  for(const size of [wide,folded,portrait,{width:740,height:500}]){
    await page.setViewportSize(size);
    await expect(close).toBeVisible();
    const box=await close.boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(54);
    expect(box.x+box.width).toBeLessThanOrEqual(size.width-83);
    await close.click({trial:true});
  }
  await close.click();
  await expect(page.locator('.wb-sheet')).toBeHidden();
});

test('Duo reclaims the header and keeps Customize reachable below the status cluster',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addStyleTag({content:':root[data-duo]{--duo-safe-right:83px}'});
  const palette=page.locator('.bottom-nav #paletteLauncher');
  for(const size of [{width:960,height:667},{width:740,height:500},portrait,folded,{width:350,height:630}]){
    await page.setViewportSize(size);
    await expect(page.locator('.app-header')).toBeHidden();
    await expect(palette).toBeVisible();
    await expect.poll(()=>page.evaluate(()=>{
      const nav=document.querySelector('.bottom-nav').getBoundingClientRect();
      const p=document.querySelector('#paletteLauncher').getBoundingClientRect();
      const rail=document.documentElement.dataset.duo==='rail';
      return p.width>=44 && p.height>=44 && p.right<=innerWidth+1 &&
        (!rail || (nav.top>=111 && Math.abs(innerWidth-nav.right-16)<1 &&
          document.querySelector('main').getBoundingClientRect().right<=nav.left+1));
    })).toBe(true);
    await palette.click();
    await expect(palette).toHaveAttribute('aria-current','page');
    await expect(page.locator('#customize #duoView')).toBeVisible();
    await palette.click();
    await expect(page.locator('#customize')).toBeHidden();
  }
});

async function keyboard(page,height,top=0){
  await page.evaluate(({height,top})=>{
    Object.defineProperties(window.visualViewport,{
      height:{configurable:true,value:height},offsetTop:{configurable:true,value:top}
    });
    visualViewport.dispatchEvent(new Event('resize'));
    visualViewport.dispatchEvent(new Event('scroll'));
  },{height,top});
}
async function aboveKeyboard(locator,height,top=0){
  await expect.poll(async()=>{
    const r=await locator.boundingBox();
    return !!r && r.y>=top-1 && r.y+r.height<=top+height+1;
  }).toBe(true);
}
test('project name and library fields follow the keyboard and the workspace uses the project column',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize(wide);
  await page.locator('[data-tab=brainstorm]').click();
  await page.locator('#newProject').click();
  const name=page.locator('#bpSheet input');
  await name.fill('Design study');
  await keyboard(page,270,22);
  await aboveKeyboard(name,270,22);
  await aboveKeyboard(page.locator('#bpSheet [type=submit]'),270,22);
  await page.setViewportSize(folded);
  await expect(name).toHaveValue('Design study');
  await aboveKeyboard(name,270,22);
  await submitSheet(page);
  await keyboard(page,wide.height);
  await page.setViewportSize(wide);
  await expect(page.locator('#projectHome')).toBeHidden();
  await expect(page.locator('#v814ProjectSelect')).toBeVisible();
  await expect(page.locator('#projectTitle')).toHaveCSS('position','absolute');
  await expect.poll(()=>page.evaluate(()=>document.querySelector('#projectWorkspace').clientWidth /
    document.querySelector('#brainstorm').clientWidth)).toBeGreaterThan(.95);
  await page.locator('[data-v919-capture-open]:visible').first().click();
  await page.locator('#v919CaptureName').focus();
  await keyboard(page,280);
  await aboveKeyboard(page.locator('#v919CaptureName'),280);
  await keyboard(page,wide.height);
  await page.locator('#v919CaptureCancel').click();
  await page.locator('#backProjects').click();
  await expect(page.locator('#projectHome')).toBeVisible();
});
test('Quick Add and Week event title fields stay above a simulated keyboard',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const kind of ['task','habit','goal','event']){
    await page.locator('#bpQuickAdd').click();
    await page.locator('[data-bp-quick-kind="'+kind+'"]').click();
    const title=page.locator('#modalFields [name=title]');
    await title.fill('Keep my draft');
    await keyboard(page,300,10);
    await aboveKeyboard(title,300,10);
    await aboveKeyboard(page.locator('#modalForm [type=submit]'),300,10);
    await expect(title).toHaveValue('Keep my draft');
    await keyboard(page,folded.height);
    await page.locator('#cancelModal').click();
  }
  await page.setViewportSize(wide);
  await page.locator('#addWeekEvent').click();
  await page.locator('#v87EventName').focus();
  await keyboard(page,280);
  await aboveKeyboard(page.locator('#v87EventName'),280);
  await aboveKeyboard(page.locator('#v87EventForm [type=submit]'),280);
});

test('Notes uses the project header to switch pages and restores projects on exit',async({page})=>{
  await page.setViewportSize(wide);
  await page.locator('[data-tab=brainstorm]').click();
  await page.locator('#newProject').click();
  await submitSheet(page,'Page switching');
  await page.locator('[data-v919-project-open="notes"]').click();
  const picker=page.locator('.v814-project-tools #v76PageSelect');
  const project=page.locator('#v814ProjectSelect');
  await expect(picker).toBeVisible();
  await expect(project).toBeHidden();
  const first=await picker.inputValue();
  await page.locator('#v76NewPage').click();
  await expect(picker).not.toHaveValue(first);
  await picker.selectOption(first);
  for(const size of [wide,portrait,folded,{width:350,height:630},wide]){
    await page.setViewportSize(size);
    await expect(page.locator('.v811-page-rail')).toBeHidden();
    await expect(picker).toBeVisible();
    await expect(picker).toHaveValue(first);
    expect(await page.evaluate(()=>String(BlueprintNotesBridge.current().page.id))).toBe(first);
    await expect(page.locator('#v76PageMore')).toBeVisible();
  }
  await page.locator('#v919BackOverview').click();
  await expect(project).toBeVisible();
  await expect(picker).toBeHidden();
});

test('folded status corner clears header controls without narrowing Plan cards',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  const clear=async selector=>{
    const item=page.locator(selector);
    await expect(item).toBeVisible();
    await expect.poll(()=>item.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.top>=156 || r.right<=innerWidth-76;
    }),{message:selector}).toBe(true);
  };
  await page.evaluate(()=>{state.tasks.push({id:'corner',title:'Corner',priority:true,done:false,dueDate:localToday()});render()});
  await clear('#bpTodayProgress');
  await page.locator('[data-tab=myplan]').click();
  for(const width of [466,400,350,320]){
    await page.setViewportSize({width,height:650});
    await clear('[data-plan-tab=habits]');
    const tabs=page.locator('#myplan > .plan-tabs');
    expect(await tabs.evaluate(el=>Array.from(el.children).every(b=>
      b.clientHeight>=44 && b.scrollWidth<=b.clientWidth+1))).toBe(true);
    await page.locator('[data-plan-tab=habits]').click();
    await expect(page.locator('#habits')).toBeVisible();
    const card=await page.locator('#habits .card').first().boundingBox();
    const plan=await page.locator('#myplan').boundingBox();
    expect(card.width).toBeGreaterThanOrEqual(plan.width-2);
  }
  await page.setViewportSize(folded);
  await page.locator('#paletteLauncher').click();
  await expect(page.locator('#customTitle')).toBeHidden();
  await clear('#closeCustomize');
  await page.locator('#duoView').selectOption('week');
  await page.locator('.bottom-nav [data-tab=week]').click();
  await clear('#wbWeekLaunch');
  await page.locator('#wbWeekLaunch').click();
  await clear('[data-wb-close]');
  await page.locator('[data-wb-close]').click();
  await page.locator('[data-tab=brainstorm]').click();
  await expect(page.locator('#brainstormTitle')).toBeHidden();
  await clear('#newProject');
  await page.locator('#newProject').click();
  await submitSheet(page,'Folded workspace');
  await clear('#renameProject');
  await page.locator('[data-v919-project-open="notes"]').click();
  await clear('#v76PageMore');
  await page.locator('#v928Focus').click();
  await clear('#v928FocusExit');
  await page.locator('#v928FocusExit').click();
  await page.setViewportSize(wide);
  await page.locator('[data-tab=myplan]').click();
  await expect(page.locator('#myplan > .plan-tabs')).toHaveCSS('margin-right','0px');
});
