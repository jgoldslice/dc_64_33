const {test,expect}=require('@playwright/test');
test.use({viewport:{width:390,height:844},hasTouch:true,isMobile:true,
  userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'});

for(const [world,detail] of [['ocean','beam'],['mountain','flag'],['solar','comet']]){
  test(world+' follows time and viewport without changing the planner',async({page})=>{
    await page.clock.setFixedTime(new Date(2026,6,14,9));
    await page.goto('/');
    await expect(page.locator('#openingOverlay')).toBeHidden();
    const before=await page.evaluate(environment=>{
      state.appStyle={environment,intensity:'immersive'};
      state.tasks=[{id:'field',title:'Field study',priority:true,priorityRank:1,done:false,dueDate:localToday()}];
      save(true);render();BlueprintAppStyle.apply();
      return JSON.stringify(state.tasks);
    },world);
    const scene=page.locator('#bpWorld');
    await expect(scene).toHaveAttribute('data-phase','morning');
    await expect(scene.locator('.bp-'+detail)).toHaveCount(1);
    await page.locator('#bpQuickAdd').click();
    await page.locator('[data-bp-quick-kind=task]').click();
    const title=page.locator('#modalFields [name=title]');
    await title.fill('Keep this draft');
    await page.setViewportSize({width:890,height:626});
    await expect(page.locator('html')).toHaveAttribute('data-duo','rail');
    await expect(title).toHaveValue('Keep this draft');
    await page.locator('#cancelModal').click();
    await page.clock.setFixedTime(new Date(2026,11,14,23));
    await page.evaluate(()=>BlueprintAppStyle.apply());
    await expect(scene).toHaveAttribute('data-season','winter');
    await expect(scene).toHaveAttribute('data-phase','night');
    await expect(scene.locator('svg')).toHaveCount(1);
    expect(await page.evaluate(()=>JSON.stringify(state.tasks))).toEqual(before);
  });
  test(world+' reacts once on saved completion and respects Still and Reduce Motion',async({page})=>{
    await page.goto('/');
    await expect(page.locator('#openingOverlay')).toBeHidden();
    await page.evaluate(environment=>{
      state.appStyle={environment,intensity:'living'};
      state.tasks=[{id:'a',title:'Review',priority:true,priorityRank:1,done:false,dueDate:localToday()}];
      save(true);render();BlueprintAppStyle.apply();
    },world);
    const events=await page.evaluate(()=>{
      const seen=[];
      document.addEventListener('blueprint-world',e=>seen.push(e.detail));
      document.querySelector('#today [data-task-check=a]').click();
      render();BlueprintAppStyle.apply();
      return [seen.filter(x=>x==='priorities').length,state.tasks[0].done];
    });
    expect(events).toEqual([1,true]);
    await page.emulateMedia({reducedMotion:'reduce'});
    await expect(page.locator('html')).toHaveAttribute('data-world-motion','still');
    await expect.poll(()=>page.locator('#bpWorld').evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);
    await page.evaluate(()=>{state.appStyle.intensity='still';BlueprintAppStyle.apply()});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await expect(page.locator('html')).toHaveAttribute('data-world-motion','still');
    await page.evaluate(()=>{state.appStyle.artwork=false;BlueprintAppStyle.apply()});
    await expect(page.locator('#bpWorld svg')).toHaveCount(0);
    await expect(page.locator('#bpHorizon')).toBeHidden();
  });
}

test('Cosmos follows appearance without changing the saved Solar key',async({page})=>{
  await page.emulateMedia({colorScheme:'light'});
  await page.goto('/');
  await expect(page.locator('#openingOverlay')).toBeHidden();
  await page.evaluate(()=>{
    state.appStyle={environment:'solar',intensity:'still'};
    state.appearance='system';
    applyTheme();
  });
  await expect(page.locator('[data-environment=solar]')).toHaveText('Cosmos');
  const scene=page.locator('#bpWorld');
  await expect(scene).toHaveCSS('background-image',/world-solar\.webp/);
  await page.emulateMedia({colorScheme:'dark'});
  await expect(scene).toHaveCSS('background-image',/world-lunar\.webp/);
  await page.evaluate(()=>{state.appearance='light';applyTheme()});
  await expect(scene).toHaveCSS('background-image',/world-solar\.webp/);
  expect(await page.evaluate(()=>state.appStyle.environment)).toBe('solar');
});

test('art spans the viewport and glass leaves the scene when disabled',async({page})=>{
  await page.goto('/');
  await expect(page.locator('#openingOverlay')).toBeHidden();
  await page.evaluate(()=>{state.appStyle={environment:'forest'};BlueprintAppStyle.apply()});
  const scene=page.locator('#bpWorld');
  for(const [width,height] of [[390,844],[860,700]]){
    await page.setViewportSize({width,height});
    await expect(scene).toHaveCSS('position','fixed');
    await expect(scene).toHaveCSS('height',height+'px');
  }
  const card=page.locator('#today .card').first();
  const blur=()=>card.evaluate(el=>getComputedStyle(el).backdropFilter||getComputedStyle(el).webkitBackdropFilter||'none');
  expect(await blur()).toContain('blur');
  await page.evaluate(()=>{state.appStyle.artwork=false;BlueprintAppStyle.apply()});
  await expect(scene).toBeHidden();
  expect(await blur()).toBe('none');
});

test('glass controls preview, persist and keep tab opacity independent',async({page})=>{
  await page.goto('/');
  await expect(page.locator('#openingOverlay')).toBeHidden();
  await page.evaluate(()=>tab('customize'));
  await page.locator('[data-environment=solar]').click();
  const panel=page.locator('#bpCardGlass');
  await panel.locator('summary').click();
  const bar=page.locator('#bpGlassOpacity');
  const original=await bar.inputValue();
  const card=page.locator('#bpAppStylePanel');
  const opacity=panel.getByRole('slider',{name:'Card opacity'});
  await expect(opacity).toHaveValue('55');
  const fill=()=>card.evaluate(el=>{
    const ctx=document.createElement('canvas').getContext('2d');
    ctx.fillStyle=getComputedStyle(el).backgroundColor;
    ctx.fillRect(0,0,1,1);
    return ctx.getImageData(0,0,1,1).data[3]/255;
  });
  await expect.poll(fill).toBeCloseTo(.55,2);
  for(const [name,value] of [['Clear',30],['Solid',100],['Frosted',55]]){
    await panel.getByRole('button',{name,exact:true}).click();
    await expect(opacity).toHaveValue(String(value));
    await expect.poll(fill).toBeCloseTo(value/100,2);
  }
  await opacity.press('ArrowLeft');
  await panel.getByRole('slider',{name:'Background blur'}).press('Home');
  await panel.getByRole('slider',{name:'Environment brightness'}).press('End');
  await panel.getByRole('switch').click();
  await expect(card).toHaveCSS('border-top-color','rgba(0, 0, 0, 0)');
  await expect(page.locator('#bpWorld')).toHaveCSS('filter','brightness(1)');
  await expect(bar).toHaveValue(original);
  await page.reload();
  await expect(page.locator('#bp-glass-opacity')).toHaveValue('54');
  await expect(page.locator('#bp-glass-blur')).toHaveValue('0');
  await expect(page.locator('#bp-glass-brightness')).toHaveValue('100');
  await expect(page.locator('#bpCardEdges')).toHaveAttribute('aria-checked','false');
  await expect(bar).toHaveValue(original);
});

test('invalid glass preferences use safe defaults',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('blueprint-card-glass','{"opacity":0,"brightness":200,"blur":"bad"}'));
  await page.goto('/');
  await expect(page.locator('#bp-glass-opacity')).toHaveValue('55');
  await expect(page.locator('#bp-glass-brightness')).toHaveValue('85');
  await expect(page.locator('#bp-glass-blur')).toHaveValue('12');
});
