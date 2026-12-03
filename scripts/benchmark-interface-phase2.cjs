'use strict';
const {chromium}=require('@playwright/test');

const sizes=[
  {name:'small',tasks:40,pages:12,backupBytes:32*1024},
  {name:'medium',tasks:350,pages:144,backupBytes:1536*1024},
  {name:'large',tasks:1500,pages:600,backupBytes:8*1024*1024},
];
const viewports=[{width:390,height:844},{width:834,height:1194}];
const percentile=(values,p)=>Number(values.sort((a,b)=>a-b)[Math.ceil(values.length*p)-1].toFixed(2));

function seed({tasks,pages}){
  if(localStorage.getItem('jgold-planner-v1'))return;
  // Illustrate a mature planner with mostly completed tasks and one large notebook.
  localStorage.setItem('jgold-planner-v1',JSON.stringify({openingMode:'none',
    goals:[],habits:[],events:[],tasks:Array.from({length:tasks},(_,index)=>({
      id:'task-'+index,title:'Task '+index,done:index%5!==0,completedOn:index%5!==0?'2024-01-01':undefined,
    })),projects:[{id:'bench-project',title:'Synthetic notebook',notes:[],actions:[],library:[],contentBlocks:[],
      activeNotePageId:'page-0',notePages:Array.from({length:pages},(_,index)=>({
        id:'page-'+index,title:'Page '+index,height:900,objects:[
          {id:'text',type:'text',html:'Synthetic notebook text. '.repeat(6),x:18,y:20,width:280},
        ],strokes:[],
      })),
    }],
  }));
}

async function measure(browser,url,size,viewport){
  const samples=[];
  for(let i=0;i<6;i++){
    const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,serviceWorkers:'block'});
    try{
      const page=await context.newPage();
      // Leave HTTP caching available for the warm reload.
      await page.addInitScript(seed,size);
      const ready=async()=>page.evaluate(async()=>{
        await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
        if(!document.querySelector('#today.view.active'))throw Error('Today did not initialize');
        return {ms:performance.now(),archiveRows:document.querySelector('#archivedTasks').childElementCount};
      });
      await page.goto(url,{waitUntil:'domcontentloaded'});
      const cold=await ready();
      await page.reload({waitUntil:'domcontentloaded'});
      const warm=await ready();
      const data=await page.evaluate(async({pages,backupBytes})=>{
        const frame=()=>new Promise(requestAnimationFrame);
        const activate=selector=>{
          const element=document.querySelector(selector);
          if(!element)throw Error('Missing benchmark control '+selector);
          element.click();
        };
        const timed=async(selector,result)=>{
          const start=performance.now();
          activate(selector);
          await frame();await frame();
          if(!document.querySelector(result)?.getClientRects().length)throw Error('View did not render '+result);
          return performance.now()-start;
        };
        const weekMs=await timed('[data-tab="week"]','#weekGrid');
        const planMs=await timed('[data-tab="myplan"]','#myplan.view.active');
        await timed('[data-tab="brainstorm"]','[data-v6-project="bench-project"]');
        const projectMs=await timed('[data-v6-project="bench-project"]','[data-v919-project-open="notes"]');
        const libraryMs=await timed('[data-v919-project-open="library"]','#projectLibrary');
        const image=document.createElement('canvas');
        image.width=image.height=256;
        image.getContext('2d').fillRect(10,10,150,150);
        const bytes=await new Promise(resolve=>image.toBlob(resolve,'image/png'));
        await v6Blob('put','synthetic-note-photo',bytes);
        for(const note of state.projects[0].notePages.filter((_,index)=>index%5===0)){
          note.objects.push({id:'photo',type:'image',key:'synthetic-note-photo',x:20,y:110,width:200,height:200});
        }
        // Return through the existing project Overview before opening Notes.
        activate('#v919BackOverview');
        const notebookMs=await timed('[data-v919-project-open="notes"]','#v76Surface');
        const select=document.querySelector('#v76PageSelect'),firstRow=document.querySelector('#v811PageList .v811-page-row');
        const start=performance.now();
        select.value='page-1';select.dispatchEvent(new Event('change',{bubbles:true}));
        const pageSwitchHandlerMs=performance.now()-start;
        if(!document.querySelector('[data-v811-page-id="page-1"][aria-current="page"]'))throw Error('Notebook page did not change');
        const retainedRail=firstRow===document.querySelector('#v811PageList .v811-page-row');
        const intervals=[],initialHeap=performance.memory?.usedJSHeapSize;
        let previous=await frame();
        for(let j=0;j<20;j++){
          select.value='page-'+(j%pages);
          select.dispatchEvent(new Event('change',{bubbles:true}));
          const stamp=await frame();
          intervals.push(stamp-previous);
          previous=stamp;
        }
        const finalHeap=performance.memory?.usedJSHeapSize;
        const backupKey='synthetic-backup-file';
        await v6Blob('put',backupKey,new Blob([new Uint8Array(backupBytes)],{type:'application/octet-stream'}));
        state.projects[0].library.push({id:backupKey,key:backupKey});
        const exportStart=performance.now();
        const archive=await window.v74BuildCompleteBackup();
        const validationStart=performance.now();
        const inspected=await window.v74InspectBackup(JSON.parse(await archive.text()));
        const backupValidationMs=performance.now()-validationStart;
        if(inspected.media.get(backupKey)?.size!==backupBytes)throw Error('Backup attachment did not round-trip');
        return {weekMs,planMs,projectMs,libraryMs,notebookMs,pageSwitchHandlerMs,
          backupExportMs:validationStart-exportStart,backupValidationMs,backupFileBytes:archive.size,
          retainedRail:Number(retainedRail),frameIntervalP95:percentileInPage(intervals),
          heapDeltaBytes:initialHeap===undefined?null:finalHeap-initialHeap};
        function percentileInPage(values){
          return values.sort((a,b)=>a-b)[Math.ceil(values.length*.95)-1];
        }
      },size);
      if(i>0)samples.push({coldMs:cold.ms,warmMs:warm.ms,closedArchiveRows:cold.archiveRows,...data});
    }finally{await context.close();}
  }
  return Object.fromEntries(Object.keys(samples[0]).map(metric=>{
    const values=samples.map(sample=>sample[metric]).filter(value=>value!==null);
    return [metric,values.length?{p50:percentile(values,.5),p95:percentile(values,.95)}:null];
  }));
}

(async()=>{
  const urls=process.argv.slice(2);
  if(urls.length!==2)throw Error('Usage: node scripts/benchmark-interface-phase2.cjs BASELINE_URL CANDIDATE_URL');
  const browser=await chromium.launch();
  try{
    const results=[];
    for(const size of sizes)for(const viewport of viewports){
      results.push({size,viewport,baseline:await measure(browser,urls[0],size,viewport),
        candidate:await measure(browser,urls[1],size,viewport)});
    }
    console.log(JSON.stringify({chromium:browser.version(),serviceWorkers:'blocked',samples:5,results},null,2));
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
