const {test,expect}=require('@playwright/test');
test.use({isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
for(const [device,width,height] of [['phone',390,844],['pad',1194,834]]){
  test('workspace preview on '+device,async({page},info)=>{
    await page.setViewportSize({width,height});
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
      await page.evaluate(()=>document.fonts.ready);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(4);
      const data=await page.screenshot({type:'jpeg',quality:60,path:info.outputPath(device+'-'+name+'.jpg')});
      console.log('DESIGN-'+device+'-'+name+' '+data.toString('base64')+' ENDIMAGE');
    }
    await shot('today');
    if(!await page.locator('#bpEnvironments').count()){
      const common=':root body h1,:root body .card h2,:root body .brand{font:600 18px system-ui!important}';
      const a=await page.addStyleTag({content:common+':root{--bg:#f2f5f9;--surface:white;--ink:#122c4a;--primary:#265aa8;--primary-ui:#265aa8;--secondary:#059487;--line:#e2e8f0}body .view .card{border:none!important;box-shadow:0 6px 19px #22416d0d!important;border-radius:20px!important}body #today .v917-priorities{background:#e3efff!important}'});
      await shot('porcelain');await a.evaluate(el=>el.remove());
      await page.addStyleTag({content:':root{--bg:#fcf6eb;--surface:#fcf6eb;--ink:#342a22;--primary:#915624;--primary-ui:#854117;--secondary:#917350}body .view .card{border:0!important;border-top:2px solid #a86030!important;box-shadow:none!important;border-radius:0!important}'});
      await shot('ledger');
    }else{
      await page.locator('#paletteLauncher').click();await shot('themes');
      await page.locator('[data-environment="forest"]').first().click();
      await page.locator('#closeCustomize').click();await page.locator('.bottom-nav [data-tab="week"]').click();await shot('week');
    }
  });
}
