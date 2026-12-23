const {test,expect}=require('@playwright/test');
const {submitSheet}=require('./sheet-helper.cjs');
const folded={width:466,height:678}, wide={width:890,height:626}, portrait={width:626,height:890};
test.use({viewport:folded,hasTouch:true,isMobile:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'});
function emit(name,buf){
 const s=buf.toString('base64');
 for(let i=0;i<s.length;i+=3000)console.log('DUOFILE_'+name+'_'+i+'_'+s.slice(i,i+3000)+'_END');
}
async function seed(page){
 await page.goto('/');
 await expect(page.locator('#openingOverlay')).toBeHidden();
 await page.evaluate(()=>{
  const today=localToday();
  state.tasks=['Review catalyst data','Draft results section','Reserve the instrument'].map((title,i)=>({title,id:'t'+i,priority:true,priorityRank:i+1,done:false,dueDate:today,projectId:'lab'}));
  state.events=['Research meeting','Process design','Guitar practice'].map((title,i)=>({title,id:'e'+i,date:today,time:['09:00','13:00','18:00'][i]}));
  state.habits=['Read','Exercise','Journal'].map((title,i)=>({id:'h'+i,title,days:{},createdOn:today,schedule:[0,1,2,3,4,5,6]}));
  state.projects=['Catalysis study','Plant design','Reading list'].map((title,i)=>({id:i?'p'+i:'lab',title,actions:[],library:[],notes:[],notePages:[{id:'n'+i,title:'Research notes',height:900,objects:[{id:'x',type:'text',html:'Compare conversion and selectivity across the three trials.',x:30,y:60,width:280}],strokes:[]}]}));
  state.appStyle={environment:'forest'};state=normalize(state);save(true);render();v6Render();BlueprintAppStyle.apply();
 });
}
async function metrics(page){
 const c=await page.context().newCDPSession(page);await c.send('Performance.enable');
 const cpu=async()=> (await c.send('Performance.getMetrics')).metrics.find(m=>m.name==='TaskDuration').value;
 let t=await cpu();await page.waitForTimeout(1000);
 console.log('WORLD idle-ms',1000*((await cpu())-t));
 console.log('WORLD bench',JSON.stringify(await page.evaluate(async()=>{
 const med=a=>a.sort((x,y)=>x-y)[a.length>>1],measure=f=>{const t=performance.now();f();document.body.offsetHeight;return performance.now()-t};
 const frames=[];let last=performance.now();
 for(let i=0;i<30;i++){await new Promise(requestAnimationFrame);frames.push(performance.now()-last);last=performance.now()}
 const check=measure(()=>document.querySelector('#today .entry input[type=checkbox]')?.click());
 state.tasks.push(...Array.from({length:600},(_,i)=>({id:'q'+i,title:'Task '+i,done:false})));
 state.projects[0].notePages.push(...Array.from({length:100},(_,i)=>({id:'p'+i,title:'Page '+i,objects:[],strokes:[]})));
 const renderMs=measure(()=>render());
 return {startup:performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,check,renderMs,frame:med(frames),tab:med(Array.from({length:24},(_,i)=>measure(()=>tab(i%2?'week':'today')))),heap:performance.memory.usedJSHeapSize};
 })));
 t=Date.now();await page.setViewportSize(folded);await page.waitForSelector('#today:visible',{timeout:1500}).catch(()=>{});console.log('WORLD fold',Date.now()-t)
}
test('review',async({page})=>{
 test.setTimeout(110000);await seed(page);
 const snap=async name=>{await page.waitForTimeout(380);emit(name,await page.screenshot({type:'jpeg',quality:75}))};
 const season=async (month,hour,name)=>{
  await page.clock.setFixedTime(new Date(2026,month,23,hour));
  await page.evaluate(()=>{state.appStyle={environment:'forest',seasons:true,intensity:'living'};BlueprintAppStyle.apply()});
  await snap(name);
 };
 await season(5,8,'morning');await page.setViewportSize(wide);await snap('week');
 await season(9,17,'gold');await season(11,23,'night');
 await page.setViewportSize(folded);await season(3,6,'spring');
 await page.setViewportSize(wide);
 await page.evaluate(()=>{state.appStyle={environment:'forest'};BlueprintAppStyle.apply()});
 await metrics(page);
});
