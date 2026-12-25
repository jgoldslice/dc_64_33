const {test,expect}=require('@playwright/test');
test.use({viewport:{width:466,height:678},isMobile:true,hasTouch:true,
  userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'});
test.beforeEach(async({page})=>{
  await page.goto('/');
  await expect(page.locator('#openingOverlay')).toBeHidden();
  await page.evaluate(()=>{
    state.appStyle={environment:'forest',intensity:'living',personalColors:true};
    state.tasks=[{id:'oak',title:'Field notes',priority:true,priorityRank:1,dueDate:localToday(),done:false}];
    save(true);render();BlueprintAppStyle.apply();
  });
});
test('a saved priority celebrates once and a render cannot replay it',async({page})=>{
  const result=await page.evaluate(()=>{
    const events=[];
    document.addEventListener('blueprint-world',e=>events.push(e.detail));
    document.querySelector('#today [data-task-check=oak]').click();
    render();render();BlueprintAppStyle.apply();
    return [state.tasks[0].done,events.filter(x=>x==='priorities').length];
  });
  expect(result).toEqual([true,1]);
});
test('artwork follows the viewport without touching drafts or data',async({page})=>{
  const before=await page.evaluate(()=>JSON.stringify(state.tasks));
  await page.locator('#bpQuickAdd').click();
  await page.locator('[data-bp-quick-kind=task]').click();
  const title=page.locator('#modalFields [name=title]');
  await title.fill('Unfinished');
  await page.setViewportSize({width:890,height:626});
  await expect(page.locator('html')).toHaveAttribute('data-duo','rail');
  await expect(page.locator('#bpWorld svg')).toHaveCount(1);
  await expect(title).toHaveValue('Unfinished');
  expect(await page.evaluate(()=>JSON.stringify(state.tasks))).toBe(before);
});
test('motion and art settings survive reload and respect system preferences',async({page})=>{
  await page.evaluate(()=>tab('customize'));
  await page.locator('#bpWorldSettings summary').click();
  await page.locator('#bpIntensity').selectOption('still');
  await page.locator('#bpArtwork').uncheck();
  await page.reload();
  await expect(page.locator('#bpWorld')).toBeHidden();
  expect(await page.evaluate(()=>state.appStyle)).toMatchObject({personalColors:true,artwork:false,intensity:'still'});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>{state.appStyle={environment:'forest',intensity:'immersive'};BlueprintAppStyle.apply()});
  await expect(page.locator('html')).toHaveAttribute('data-world-motion','still');
  expect(await page.evaluate(()=>document.querySelector('#bpWorld').getAnimations({subtree:true}).length)).toBe(0);
});
test('background and switching away release decorative work',async({page})=>{
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  await expect(page.locator('html')).toHaveAttribute('data-world-motion','still');
  await page.evaluate(()=>{
    window.dispatchEvent(new Event('pageshow'));
    for(const environment of ['ocean','forest','solar','forest','mountain']){
      state.appStyle={environment};BlueprintAppStyle.apply();
    }
  });
  await expect(page.locator('#bpWorld svg')).toHaveCount(1);
  await page.evaluate(()=>{state.appStyle={environment:'blueprint'};BlueprintAppStyle.apply()});
  await expect(page.locator('#bpWorld svg')).toHaveCount(0);
  await expect(page.locator('#bpWorldSettings')).toBeHidden();
});
test('the active notebook and focus mode suspend the valley until returning',async({page})=>{
  await page.setViewportSize({width:890,height:626});
  await page.locator('[data-tab=brainstorm]').click();
  await page.locator('#newProject').click();
  await require('./sheet-helper.cjs').submitSheet(page,'Forest notes');
  await page.locator('[data-v919-project-open=notes]').click();
  await expect(page.locator('html')).toHaveAttribute('data-world-motion','still');
  await page.locator('#v928Focus').click();
  await expect(page.locator('.bottom-nav')).toBeHidden();
  await page.locator('#v928FocusExit').click();
  await page.locator('[data-tab=myplan]').click();
  await expect(page.locator('html')).toHaveAttribute('data-world-motion','living');
});
test('Quick Add reacts to creation, never to cancel, and clock changes preserve tasks',async({page})=>{
  await page.evaluate(()=>{
    window.eventsSeen=[];
    document.addEventListener('blueprint-world',e=>eventsSeen.push(e.detail));
  });
  for(const action of ['#cancelModal','#modalForm [type=submit]']){
    await page.locator('#bpQuickAdd').click();
    await page.locator('[data-bp-quick-kind=task]').click();
    await page.locator('#modalFields [name=title]').fill('Lookout');
    await page.locator(action).click();
  }
  expect(await page.evaluate(()=>eventsSeen.filter(x=>x==='created').length)).toBe(1);
  const tasks=await page.evaluate(()=>JSON.stringify(state.tasks));
  for(const [month,hour,phase,season] of [[3,8,'morning','spring'],[9,17,'golden','autumn'],[11,23,'night','winter']]){
    await page.clock.setFixedTime(new Date(2026,month,14,hour));
    await page.evaluate(()=>BlueprintAppStyle.apply());
    await expect(page.locator('#bpWorld')).toHaveAttribute('data-phase',phase);
    await expect(page.locator('#bpWorld')).toHaveAttribute('data-season',season);
  }
  expect(await page.evaluate(()=>JSON.stringify(state.tasks))).toBe(tasks);
});
