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
async function change(page,environment,hour,month=6){
 await page.clock.setFixedTime(new Date(2026,month,24,hour));
 await page.evaluate(environment=>{state.appStyle={environment,intensity:'living'};BlueprintAppStyle.apply()},environment);
}
const snap=async(page,name)=>{await page.waitForTimeout(400);emit(name,await page.screenshot({type:'jpeg',quality:85}))};
for(const theme of ['ocean','mountain','solar']){
 test(theme+' light',async({page})=>{
  await page.clock.setFixedTime(new Date(2026,6,24,9));await seed(page);
  await change(page,theme,9);await snap(page,theme+'day');
  await page.setViewportSize(wide);await change(page,theme,17,9);await snap(page,theme+'gold');
  await page.locator('#duoView').selectOption('today');await snap(page,theme+'spread');
  await page.locator('#duoView').selectOption('auto');
  await page.setViewportSize({width:390,height:844});await page.evaluate(()=>{state.appearance='dark';applyTheme()});await change(page,theme,23,11);await snap(page,theme+'night');
 });
}
test('Duo cost',async({page})=>{
 await seed(page);await page.setViewportSize(wide);
 for(const environment of ['forest','ocean','mountain','solar']){
  await page.evaluate(environment=>{
   if(state.tasks.length<600)state.tasks.push(...Array.from({length:600},(_,i)=>({id:'q'+i,title:'Task '+i,done:false})));
   state.appStyle={environment,intensity:'ambient'};BlueprintAppStyle.apply();render();
  },environment);
  await page.waitForTimeout(450);
  console.log('ATLAS bench',JSON.stringify(await page.evaluate(()=>{
   const sample=(n,fn)=>Array.from({length:n},(_,i)=>{const t=performance.now();fn(i);document.body.offsetHeight;return performance.now()-t}).sort((a,b)=>a-b)[n>>1];
   return [state.appStyle.environment,document.querySelectorAll('#bpWorld *').length,sample(7,()=>render()),sample(24,i=>tab(i%2?'week':'today'))];
  })));
 }
});
test('responsive tour',async({browser},info)=>{
 test.setTimeout(100000);
 const ctx=await browser.newContext({viewport:folded,isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',recordVideo:{dir:info.outputDir,size:{width:890,height:678}}});
 const page=await ctx.newPage();
 page.setDefaultTimeout(4200);
 try{
  await page.clock.setFixedTime(new Date(2026,11,24,9));await seed(page);
  for(const [theme,hour] of [['ocean',17],['mountain',9],['solar',23]]){
   await page.setViewportSize(folded);
   await change(page,theme,hour,11);
   await page.evaluate(()=>{
     for(const task of state.tasks){task.done=false;delete task.completedOn}
     state.habits[0].days={};render();tab('today');window.scrollTo(0,0);
   });
   await page.waitForTimeout(850);
   await page.evaluate(()=>document.querySelector('#today [data-habit-check=h0]').click());
   await page.waitForTimeout(650);
   for(const id of ['t0','t1','t2']){
    await page.evaluate(id=>document.querySelector('#today [data-task-check='+id+']').click(),id);
    await page.waitForTimeout(430);
   }
   await page.waitForTimeout(640);await page.setViewportSize(wide);await page.waitForTimeout(1150);
   await page.locator('#bpQuickAdd').click();await page.waitForTimeout(800);await page.keyboard.press('Escape');
   await page.waitForTimeout(300);
  }
 }finally{
  await ctx.close();const buf=require('fs').readFileSync(await page.video().path());
  console.log('ATLAS video',buf.length);emit('tour',buf);
 }
});
