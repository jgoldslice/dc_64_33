const {test,expect}=require('@playwright/test');
const folded={width:466,height:678};
const mobile={viewport:folded,isMobile:true,hasTouch:true,
  userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'};

for(const engine of ['chromium','webkit']){
  test(engine+' keeps four Duo worlds accessible across fold boundaries',async({playwright,baseURL})=>{
    test.setTimeout(90000);
    const browser=await playwright[engine].launch();
    try{
      const page=await browser.newPage({...mobile,baseURL});
      await page.goto('/');
      await expect(page.locator('#openingOverlay')).toBeHidden();
      const signals=await page.evaluate(()=>({
        points:navigator.maxTouchPoints,touch:'ontouchstart' in window,
        coarse:matchMedia('(any-pointer: coarse)').matches,ua:navigator.userAgent,
        width:innerWidth,height:innerHeight
      }));
      console.log(engine,'Duo inputs',JSON.stringify(signals));
      await expect(page.locator('html')).toHaveAttribute('data-duo','compact');
      await page.evaluate(()=>{
        const dock=document.querySelector('.bottom-nav');
        window.dockMoves=0;
        const animate=dock.animate.bind(dock);
        dock.animate=(...args)=>{window.dockMoves++;return animate(...args)};
      });
      for(const environment of ['ocean','mountain','solar','forest']){
        await page.evaluate(environment=>{
          state.appStyle={environment,intensity:'still'};
          BlueprintAppStyle.apply();
        },environment);
        for(const [width,height,mode] of [[740,500,'rail'],[890,626,'rail'],[626,890,'portrait'],[589,700,'compact'],[350,630,'compact']]){
          await page.setViewportSize({width,height});
          await expect(page.locator('html')).toHaveAttribute('data-duo',mode);
          await expect(page.locator(mode==='compact'?'#today':'#week')).toBeVisible();
          await expect(page.locator('#bpWorld svg')).toHaveCount(1);
          await expect.poll(()=>page.evaluate(()=>{
            const box=el=>el.getBoundingClientRect();
            const nav=box(document.querySelector('.bottom-nav'));
            const plus=box(document.querySelector('#bpQuickAdd'));
            const main=box(document.querySelector('main'));
            return {fits:document.documentElement.scrollWidth<=innerWidth+1,
              reachable:plus.width>=44 && plus.height>=44 && plus.right<=innerWidth+1 && plus.bottom<=innerHeight+1 && plus.top>=0,
              clear:document.documentElement.dataset.duo!=='rail'||main.right<=nav.left+1,
              moves:window.dockMoves};
          }),{message:[environment,width,height].join(' '),timeout:2500}).toEqual({fits:true,reachable:true,clear:true,moves:0});
        }
      }
    }finally{await browser.close()}
  });
}

for(const engine of ['chromium','webkit']){
  test(engine+' applies each glass preset on unfolded Duo and hides tab captions independently',async({playwright,baseURL})=>{
    test.setTimeout(90000);
    const browser=await playwright[engine].launch();
    try{
      const page=await browser.newPage({...mobile,baseURL,viewport:{width:948,height:667}});
      await page.goto('/');
      await expect(page.locator('#openingOverlay')).toBeHidden();
      await page.evaluate(()=>{
        state.appStyle={environment:'solar',intensity:'still'};
        state.appearance='light';applyTheme();
      });
      const nav=page.locator('.bottom-nav');
      await nav.locator('#paletteLauncher').click();
      await page.locator('#bpCardGlass summary').click();
      const alpha=selector=>page.locator(selector).first().evaluate(el=>{
        const ctx=document.createElement('canvas').getContext('2d');
        ctx.fillStyle=getComputedStyle(el).backgroundColor;
        ctx.fillRect(0,0,1,1);
        return ctx.getImageData(0,0,1,1).data[3]/255;
      });
      expect(await alpha('#customize > .view-header')).toBe(0);
      for(const opacity of [100,55,30]){
        await page.locator('#bpCardGlass [data-opacity="'+opacity+'"]').click();
        await expect.poll(()=>alpha('#bpAppStylePanel')).toBeCloseTo(opacity/100,2);
        await page.locator('#closeCustomize').click();
        await expect(page.locator('#week')).toBeVisible();
        for(const selector of ['.v4-week-calendar','.duo-day','.v4-week-priorities']){
          await expect.poll(()=>alpha('#week '+selector)).toBeCloseTo(opacity/100,2);
        }
        for(const selector of ['#weekGrid .day-card:not(.today)','.week-controls','#prevWeek','#nextWeek','#wbWeekLaunch']){
          expect(await alpha(selector),selector).toBe(0);
        }
        await nav.locator('#paletteLauncher').click();
      }
      await page.locator('#bpTabLabels').click();
      await page.locator('#duoLabels').click();
      await expect(nav.locator('[data-tab=week] span')).toBeVisible();
      await page.setViewportSize(folded);
      await expect(nav.locator('[data-tab=plan] span')).toBeHidden();
      await expect(nav.locator('#paletteLauncher span')).toBeHidden();
      await expect(nav.getByRole('button',{name:'Plan',exact:true})).toBeVisible();
      await page.reload();
      await expect(page.locator('#bpTabLabels')).toHaveAttribute('aria-checked','false');
      await expect(nav.locator('[data-tab=plan] span')).toBeHidden();
    }finally{await browser.close()}
  });
}
