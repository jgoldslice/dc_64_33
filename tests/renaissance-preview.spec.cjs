const {test,expect}=require('@playwright/test');
test.use({isMobile:true,hasTouch:true,serviceWorkers:'block'});
for(const [device,width,height] of [['phone',390,844],['pad',1194,834],['ipad',1194,834],['ipad-portrait',834,1194]]){
  test('workspace preview on '+device,async({page},info)=>{
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.setViewportSize({width,height});
    if(device.startsWith('ipad'))await page.addInitScript(()=>{
      Object.defineProperty(navigator,'platform',{value:'MacIntel'});
      Object.defineProperty(navigator,'maxTouchPoints',{value:5});
    });
    await page.clock.setFixedTime(new Date('2026-12-09T10:00:00'));
    await page.goto('/');
    await page.evaluate(()=>{
      const today=localToday();
      state.tasks=['Finish reactor model','Outline the paper','Book a study room'].map((title,i)=>({
        title,id:'t'+i,dueDate:today,priority:true,priorityRank:i+1,done:i===2,completedOn:i===2?today:''}));
      state.events=['Research meeting','Design review','Soccer practice'].map((title,i)=>({title,id:'e'+i,date:today,time:['09:00','13:30','18:00'][i]}));
      state.habits=['Morning run','Read','Practice guitar'].map((title,i)=>({id:'h'+i,title,createdOn:'2026-12-01',schedule:[0,1,2,3,4,5,6],days:{'2026-12-08':true,[today]:!i}}));
      state.projects=['Lab notebook','Capstone','Garden'].map((title,i)=>({id:'p'+i,title,notes:[],actions:[],library:[]}));
      state.appearance='light';state=normalize(state);save(true);render();v6Render();
    });
    async function shot(name){
      await page.evaluate(async()=>{
        await document.fonts.ready;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      });
      expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(4);
      const data=await page.screenshot({animations:'disabled',type:'jpeg',quality:60,path:info.outputPath(device+'-'+name+'.jpg')});
      if(process.env.GITHUB_HEAD_REF==='design/renaissance'||process.env.BLUEPRINT_VISUAL_LOG==='1')console.log('DESIGN-'+device+'-'+name+' '+data.toString('base64')+' ENDIMAGE');
    }
    await shot('today');
    if(device==='phone'){
      await page.locator('#bpTodayProgress').click();
      await expect(page.locator('.bp-week-result')).toContainText('1 of 3');
      await expect(page.locator('#bpSheet')).toHaveCSS('opacity','1');
      await shot('history');
      await page.locator('#bpSheet .primary-button').click();
    }
    const palette=device==='pad'?page.getByRole('button',{name:'Customize colors',exact:true}):page.locator('#paletteLauncher');
    await palette.click();await shot('themes');
    await page.locator('[data-environment="forest"]').click();
    await page.locator('#closeCustomize').click();
    await page.locator('.bottom-nav [data-tab="week"]').click();
    await expect(page.locator('#weekLabel')).toHaveCount(0);
    await expect(page.locator('#weekGrid .bp-cal-event')).toHaveCount(3);
    await shot('week');
    await page.locator('#wbWeekLaunch').click();await shot('review');
    await page.locator('[data-wb-close]').click();
    await page.evaluate(()=>{state.appearance='dark';applyTheme();tab('brainstorm');v6OpenProject('p0');});
    await shot('studio');
  });
}
