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
function explore(direction){
 const sprig='<path d="M0 46Q30 15 86 11M17 31Q10 24 12 7Q29 19 17 31M27 25Q39 29 51 24Q34 38 27 25M37 20Q29 13 37 1Q46 12 37 20M54 15Q61 20 72 19Q61 28 54 15M62 14Q72 2 89 5Q79 13 62 14" stroke="#598157" fill="#96b074"/>';
 const pine='<path d="M0 0l-4 12 2-1-6 11 4-1-7 12 10-2v5h2v-5l10 2-7-12 4 1-6-11 2 1Z"/>';
 const stand=Array.from({length:98},(_,i)=>'<g transform="translate('+i*10+' '+(48+Math.sin(i*.19)*9+Math.sin(i*7)*6)+') scale('+(1+.36*Math.cos(i))+')" fill="#23564e">'+pine+'</g>').join('');
 const scene=direction==='valley'?'<svg viewBox="0 0 960 100" preserveAspectRatio="xMidYMid slice"><rect width="960" height="100" fill="#ffdfaa"/><circle cx="520" cy="36" r="24" fill="#fffade"/><path fill="#cba593" d="M0 30L240 54 370 6 440 42 480 37 543 56 680 4 960 36V100H0Z"/><path fill="#678e84" d="M0 13L200 35 310 21 500 71 570 54 601 56 750 20 960 49V100H0Z"/>'+stand+'<path fill="#133e39" d="M0 33Q350 104 500 77T960 34V100H0Z"/></svg>':
 direction==='botany'?'<svg viewBox="0 0 210 56"><g transform="translate(16 6)">'+sprig+'</g><g transform="translate(194 50) rotate(180)">'+sprig+'</g></svg>':
 '<svg viewBox="0 0 140 90"><circle cx="74" cy="34" r="31" fill="#f6cd84"/><path fill="#496556" d="M4 56L67 31 136 55 78 87Z"/><path fill="#92bb84" d="M4 56L67 26 136 55 78 78Z"/><path d="M74 77Q119 59 64 55T64 28" stroke="#f9e5a8" stroke-width="5" fill="none"/><g fill="#174c40" transform="translate(48 4) scale(1.3)">'+pine+'</g><g fill="#376b4b" transform="translate(29 26)">'+pine+'</g><g fill="#19564c" transform="translate(99 15)">'+pine+'</g></svg>';
 const url='url("data:image/svg+xml,'+encodeURIComponent(scene.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '))+'")';
 const style=document.createElement('style');style.id='trial';document.querySelector('#trial')?.remove();
 style.textContent='.shell>.app-header{background:'+url+' center / '+(direction==='valley'?'cover':direction==='botany'?'auto 86%':'auto 100%')+' no-repeat!important;border-radius:16px}'+(direction==='valley'?'.app-header .brand{background:var(--surface);border-radius:10px;padding:3px 8px}':'.card-heading{background:'+url+' 70% center/auto 100% no-repeat}');
 document.head.append(style);
}
for(const direction of ['valley','botany','island']){
 await page.evaluate(explore,direction);
 await page.setViewportSize(folded);await snap(direction+'F');
 await page.setViewportSize(wide);await snap(direction+'W');
}
});
