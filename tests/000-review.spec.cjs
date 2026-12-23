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
test('sample-only Duo visual evidence',async({page,browser},info)=>{
 test.setTimeout(90000);
 await seed(page);
 const snap=async name=>{await page.waitForTimeout(370);emit(name,await page.screenshot({type:'jpeg',quality:79}))};
 const size=async v=>{await page.setViewportSize(v);await page.waitForTimeout(100)};
 const click=s=>page.locator(s).first().click({timeout:3500});
 await snap('folded');await size(wide);await snap('week');
 await click('#duoLabels');await snap('labels');await click('#bpQuickAdd');await snap('quick');
 await size(portrait);console.log('DUOMETRIC rotateQuick',await page.locator('#bpQuickAddMenu').isVisible());
 await page.keyboard.press('Escape');await snap('portrait');
 await size({width:350,height:630});await snap('split');await size(wide);await click('#duoLabels');
 await click('[data-tab=myplan]');await click('[data-plan-tab=tasks]');await snap('plan');
 await click('#duoAction');await snap('design');await page.evaluate(()=>BlueprintWeekly.close());
 await click('[data-tab=brainstorm]');await click('[data-v6-project=lab]');await snap('project');
 await click('[data-v919-project-open=notes]');await snap('notes');await click('#v928Focus');await snap('focus');await click('#v928FocusExit');
 await page.evaluate(()=>tab('week'));
 for(const environment of ['ocean','mountain','solar']){
  await page.evaluate(environment=>{state.appStyle={environment};BlueprintAppStyle.apply()},environment);await snap(environment);
 }
 await page.evaluate(()=>{state.tasks.push(...Array.from({length:600},(_,i)=>({id:'q'+i,title:'Task '+i,done:false})));render()});
 const metrics=await page.evaluate(()=>{
  const times=[];for(let i=0;i<24;i++){const t=performance.now();tab(i%2?'week':'today');document.body.offsetHeight;times.push(performance.now()-t)}
  return [performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,document.querySelectorAll('*').length,times.sort((a,b)=>a-b)[12]];
 });
 console.log('DUOMETRIC startup-dom-tab',JSON.stringify(metrics));
 const videoContext=await browser.newContext({viewport:folded,isMobile:true,hasTouch:true,userAgent:await page.evaluate(()=>navigator.userAgent),recordVideo:{dir:info.outputDir,size:{width:900,height:700}}});
 const p=await videoContext.newPage();await seed(p);
 for(const v of [folded,wide,folded,wide]){
  await p.setViewportSize(v);await p.waitForTimeout(1150);
 }
 await p.locator('#duoLabels').click();await p.waitForTimeout(800);
 await p.locator('#bpQuickAdd').click();await p.waitForTimeout(850);
 await videoContext.close();emit('video',require('fs').readFileSync(await p.video().path()));
});
