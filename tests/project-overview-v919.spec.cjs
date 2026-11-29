const {submitSheet}=require('./sheet-helper.cjs');

'use strict';
const {test,expect}=require('@playwright/test');
const base='http://127.0.0.1:8765/';
test.use({browserName:process.env.BLUEPRINT_PREVIEW_BROWSER||'chromium'});
async function create(page,name='QA Project'){
  await page.goto(base);await page.locator('[data-tab="brainstorm"]').click();
  await page.locator('#newProject').click();
  await submitSheet(page, name);
  await expect(page.locator('#projectOverview')).toBeVisible();
}
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4////fwAJ+wP+ZJRdGAAAAABJRU5ErkJggg==','base64');

test('project opens to overview, with three cards and no tabs; Notes remains editable',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await create(page);
  await expect(page.locator('#projectTabs')).toBeHidden();
  await expect(page.locator('#projectOverview .card')).toHaveCount(3);
  await expect(page.locator('#v919NotesHeading')).toHaveText('Notes');
  await expect(page.locator('#v919TodoHeading')).toHaveText('To-Do');
  await expect(page.locator('#v919LibraryHeading')).toHaveText('Library');
  await page.locator('[data-v919-project-open="notes"]').click();
  await expect(page.locator('#v76Editor')).toBeVisible();
  expect(await page.locator('#v76Surface').evaluate(e=>e.getBoundingClientRect().width)).toBeGreaterThan(150);
  await page.locator('#v919BackOverview').click();
  await page.locator('[data-v919-project-open="library"]').click();
  await expect(page.locator('#projectLibrary')).toBeVisible();
  expect(errors).toEqual([]);
});
test('note preview and linked to-do completion use the original project data',async({page})=>{
  await create(page);
  await page.evaluate(()=>{
    const p=v6Project();
    p.notePages=[{id:'q-page',title:'Research Notes',height:820,objects:[{id:'txt',type:'text',html:'Catalysis results',x:10,y:20,width:240}],strokes:[]}];
    p.activeNotePageId='q-page';
    p.actions=[{id:'qa-action',title:'Prepare figures',done:false,taskId:'qa-task'}];
    state.tasks.push({id:'qa-task',title:'Prepare figures',done:false,priority:false,priorityRank:0,projectId:p.id,projectActionId:'qa-action'});
    save();v6Render();
  });
  await expect(page.locator('#v919NotesPreview')).toContainText('Catalysis results');
  await page.locator('[data-v919-check="qa-action"]').check();
  expect(await page.evaluate(()=>[v6Project().actions[0].done,state.tasks.find(t=>t.id==='qa-task').done])).toEqual([true,true]);
  await page.locator('[data-v919-project-open="notes"]').click();
  await expect(page.locator('#v76PageSelect')).toHaveValue('q-page');
  await page.locator('#v919BackOverview').click();
  await expect(page.locator('#v919NotesPreview')).toContainText('Research Notes');
});
test('first three Library resources are previewed in saved order, and images open the existing viewer',async({page})=>{
  await create(page);
  await page.evaluate(async()=>{
    const p=v6Project();
    for(let i=0;i<5;i++){
      const key='qa-fig-'+i;
      await v6Blob('put',key,new Blob([Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4////fwAJ+wP+ZJRdGAAAAABJRU5ErkJggg=='),x=>x.charCodeAt(0))],{type:'image/png'}));
      p.library.push({id:'figure-'+i,title:'Figure '+i,type:'file',mime:'image/png',key,created:new Date(2026,0,i+1).toISOString()});
    }
    save();v6Render();
  });
  await expect(page.locator('#v919LibraryPreview .v919-gallery-item')).toHaveCount(3);
  await expect(page.locator('#v919LibraryPreview')).toContainText('Figure 0');
  await expect(page.locator('#v919LibraryPreview')).not.toContainText('Figure 3');
  await expect.poll(()=>page.locator('#v919LibraryPreview img[src^="blob:"]').count()).toBe(3);
  await page.locator('#v919LibraryPreview [data-v6-view-image="figure-0"]').click();
  await expect(page.locator('#v6ImageViewer')).toBeVisible();
});
test('Shortcut URL fragment opens reviewed capture and saves only once',async({page})=>{
  await create(page);
  const url='https://example.com/manuscript?paper=1';
  await page.goto(base+'#bp-share?url='+encodeURIComponent(url)+'&title=Paper');
  await expect(page.locator('#v919CaptureBack')).toBeVisible();
  await expect(page.locator('#v919CaptureURL')).toHaveValue(url);
  expect(await page.evaluate(()=>location.hash)).toBe('');
  await page.locator('#v919CaptureSave').click();
  await expect(page.locator('#v919CaptureBack')).toBeHidden();
  await page.evaluate(u=>BlueprintProjectCapture.open({url:u}),url);
  await page.locator('#v919CaptureSave').click();
  await expect(page.locator('#v919CaptureStatus')).toContainText('already saved');
  expect(await page.evaluate(()=>state.projects[0].library.filter(x=>x.type==='link').length)).toBe(1);
});
test('photo import saves verified binary and retries after simulated storage failure',async({page})=>{
  await create(page);
  await page.locator('[data-v919-capture-open]').click();
  await page.locator('[data-v919-mode="photo"]').click();
  await page.locator('#v919CaptureFiles').setInputFiles({name:'research.png',mimeType:'image/png',buffer:png});
  await page.evaluate(()=>{
    window.originalSet=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key===STORAGE_KEY)throw Error('Test quota');
      return window.originalSet.call(this,key,value);
    };
  });
  await page.locator('#v919CaptureSave').click();
  await expect(page.locator('#v919CaptureStatus')).toContainText('Retry save');
  const size=await page.evaluate(async()=>{
    const item=v6Project().library.find(x=>x.title==='research.png');
    return (await v6Blob('get',item.key)).size;
  });
  expect(size).toBe(png.length);
  await page.evaluate(()=>{Storage.prototype.setItem=window.originalSet;});
  await page.locator('#v919CaptureSave').click();
  await expect(page.locator('#v919CaptureBack')).toBeHidden();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem(STORAGE_KEY)).projects[0].library.filter(x=>x.title==='research.png').length)).toBe(1);
});
test('stale browser window cannot overwrite a newer shared link',async({page,context})=>{
  await create(page);
  const other=await context.newPage();await other.goto(base);
  await other.evaluate(()=>BlueprintProjectCapture.open({url:'https://example.org/newer'}));
  await other.locator('#v919CaptureSave').click();
  await expect(other.locator('#v919CaptureBack')).toBeHidden();
  await page.evaluate(()=>BlueprintProjectCapture.open({url:'https://example.org/stale'}));
  await page.locator('#v919CaptureSave').click();
  await expect(page.locator('#v919CaptureStatus')).toContainText('Another Blueprint window');
  await expect(page.locator('#canvasSaveRecovery')).toBeVisible();
  const urls=await page.evaluate(()=>JSON.parse(localStorage.getItem(STORAGE_KEY)).projects[0].library.filter(r=>r.type==='link').map(r=>r.url));
  expect(urls).toEqual(['https://example.org/newer']);
  await other.close();
});
test('Notes toolbar remains inside its layout at nine iPhone and iPad sizes',async({page})=>{
  await create(page);await page.locator('[data-v919-project-open="notes"]').click();
  for(const [width,height] of [[320,700],[375,812],[390,844],[430,932],[768,1024],[834,1194],[1024,768],[1194,834],[1366,1024]]){
    await page.setViewportSize({width,height});
    const m=await page.locator('#projectNotes .v76-toolbar').evaluate(el=>{
      const t=el.getBoundingClientRect();
      const visible=[...el.querySelectorAll('button,select')].filter(b=>b.getClientRects().length>0&&getComputedStyle(b).visibility!=='hidden');
      const bad=visible.filter(b=>{const r=b.getBoundingClientRect();return r.left<t.left-2||r.right>t.right+2||r.height<42;}).map(b=>b.id||b.getAttribute('aria-label'));
      const a=el.querySelector('#v819SaveSketch').getBoundingClientRect(),b=el.querySelector('#v815ZoomReset').getBoundingClientRect();
      return {bad,overflow:el.scrollWidth-el.clientWidth,pageOverflow:document.documentElement.scrollWidth-innerWidth,
        overlap:Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top))};
    });
    const label=String(width)+'x'+String(height);
    expect(m.bad,label).toEqual([]);
    expect(m.overflow,label).toBeLessThanOrEqual(3);
    expect(m.pageOverflow,label).toBeLessThanOrEqual(4);
    expect(m.overlap,label).toBeLessThan(1);
  }
});

test('project resource capture uses compact 44px modes and an aligned file chooser on narrow phones and iPad',async({page})=>{
  await create(page,'Capture layout QA');
  await page.locator('[data-v919-capture-open]').click();
  await expect(page.locator('#v919CaptureBack')).toBeVisible();
  for(const [width,height] of [[320,700],[375,812],[390,844],[430,932],[834,1194]]){
    await page.setViewportSize({width,height});
    for(const mode of ['link','photo']){
      await page.locator('[data-v919-mode="'+mode+'"]').click();
      const m=await page.evaluate(()=>{
        const box=selector=>document.querySelector(selector).getBoundingClientRect();
        const sheet=box('.v919-capture-sheet'),switcher=box('.v919-capture-switch');
        const actions=box('.v919-capture-actions');
        const buttons=[...document.querySelectorAll('[data-v919-mode]')].map(el=>{
          const r=el.getBoundingClientRect();return {left:r.left,right:r.right,height:r.height,pressed:el.getAttribute('aria-pressed')};
        });
        const file=document.querySelector('#v919CaptureFiles');
        return {sheet:{left:sheet.left,right:sheet.right,bottom:sheet.bottom},
          switcher:{left:switcher.left,right:switcher.right,height:switcher.height},
          actions:{left:actions.left,right:actions.right,bottom:actions.bottom},
          buttons, fileFont:parseFloat(getComputedStyle(file).fontSize),
          fileVisible:!!file.getClientRects().length};
      });
      const label=width+'x'+height+' '+mode;
      expect(m.sheet.left,label).toBeGreaterThanOrEqual(-1);
      expect(m.sheet.right,label).toBeLessThanOrEqual(width+1);
      expect(m.switcher.height,label).toBeLessThanOrEqual(60);
      expect(m.switcher.left,label).toBeGreaterThanOrEqual(m.sheet.left-1);
      expect(m.switcher.right,label).toBeLessThanOrEqual(m.sheet.right+1);
      for(const button of m.buttons){
        expect(button.height,label).toBeGreaterThanOrEqual(43);
        expect(button.height,label).toBeLessThanOrEqual(49);
        expect(button.left,label).toBeGreaterThanOrEqual(m.switcher.left-1);
        expect(button.right,label).toBeLessThanOrEqual(m.switcher.right+1);
      }
      expect(m.buttons.filter(x=>x.pressed==='true')).toHaveLength(1);
      expect(m.actions.left,label).toBeGreaterThanOrEqual(m.sheet.left-1);
      expect(m.actions.right,label).toBeLessThanOrEqual(m.sheet.right+1);
      if(width<=760)expect(m.sheet.bottom-m.actions.bottom,label).toBeLessThanOrEqual(50);
      expect(m.fileVisible,label).toBe(mode==='photo');
      if(mode==='photo')expect(m.fileFont,label).toBeGreaterThanOrEqual(14);
    }
  }
  await page.locator('#v919CaptureCancel').click();
  expect(await page.evaluate(()=>v6Project().library.length)).toBe(0);
});

test('Notes card shows three newest native pages left to right and opens the selected page',async({page})=>{
  await create(page);
  await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=500;canvas.height=800;
    const c=canvas.getContext('2d');c.fillStyle='#2463eb';c.fillRect(40,40,380,450);
    window.__previewRequests=[];
    window.Capacitor={isNativePlatform:()=>true,nativePromise:async(plugin,method,args)=>{
      if(method==='exportDrawing'){
        window.__previewRequests.push(args.pageId);
        return {base64:'original-native-ink',preview:{base64:canvas.toDataURL().split(',')[1],width:500,height:800}};
      }
      return {available:false};
    }};
    const p=v6Project();p.notePages=Array.from({length:4},(_,i)=>({id:'native-'+i,title:'Sketch '+i,height:900,objects:[],strokes:[]}));
    p.activeNotePageId='native-0';save();v6Render();
  });
  const cards=page.locator('[data-v919-note-page]');
  await expect(cards).toHaveCount(3);
  await expect.poll(()=>cards.evaluateAll(els=>els.map(e=>e.dataset.v919NotePage))).toEqual(['native-3','native-2','native-1']);
  await expect(page.locator('[data-preview-ready="true"]')).toHaveCount(3);
  expect(await page.evaluate(()=>window.__previewRequests.includes('native-0'))).toBe(false);
  expect(await cards.first().locator('canvas').evaluate(el=>{
    const bytes=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
    return bytes.some((v,i)=>i%4===0&&v<100&&bytes[i+2]>180);
  })).toBe(true);
  const before=await page.evaluate(()=>JSON.stringify(v6Project().notePages));
  for(const width of [320,834,1194]){
    await page.setViewportSize({width,height:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
    const boxes=await cards.evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width};}));
    expect(boxes[1].x).toBeGreaterThan(boxes[0].x);expect(boxes[2].y).toBe(boxes[0].y);
  }
  await page.locator('#v919NotesPreview').screenshot({path:require('node:path').join(__dirname,'../test-results/notes-thumbnails.png')});
  // Use the original web editor for navigation; drawing mock remains a preview source only.
  await page.evaluate(()=>{window.Capacitor.isNativePlatform=()=>false;});
  await cards.nth(1).click();
  await expect(page.locator('#v76PageSelect')).toHaveValue('native-2');
  expect(await page.evaluate(()=>JSON.stringify(v6Project().notePages))).toBe(before);
});

test('Notes thumbnails read synced browser ink and ignore late native previews after project changes',async({page})=>{
  await create(page);
  await page.evaluate(async()=>{
    const c=document.createElement('canvas');c.width=400;c.height=800;c.getContext('2d').fillRect(30,30,200,400);
    const blob=await new Promise(resolve=>c.toBlob(resolve));await v6Blob('put','qa-preview',blob);
    const p=v6Project();p.notePages=[{id:'synced',title:'Synced sketch',height:900,objects:[],strokes:[],blueprintBrowserInk:{key:'editable-ink',preview:{key:'qa-preview',width:400,height:800}}}];
    save();v6Render();
  });
  await expect(page.locator('[data-preview-ready]')).toHaveCount(1);
  expect(await page.locator('[data-v919-note-page] canvas').evaluate(c=>c.getContext('2d').getImageData(100,100,1,1).data[0])).toBeLessThan(50);
  await page.evaluate(()=>{
    window.__latePreview=null;
    window.Capacitor={isNativePlatform:()=>true,nativePromise:()=>new Promise(resolve=>{window.__latePreview=resolve;})};
    v919RenderProjectOverview(v6Project());
  });
  await expect.poll(()=>page.evaluate(()=>typeof window.__latePreview)).toBe('function');
  await page.evaluate(()=>{
    const old=v6Project();const next={...structuredClone(old),id:'other-project',title:'Other project',notePages:[]};
    state.projects.push(next);v6ActiveProjectId=next.id;v6Render();
    window.__latePreview({preview:{base64:'not-a-png',width:10,height:10}});
  });
  await expect(page.locator('[data-v919-note-page]')).toHaveCount(0);
  await expect(page.locator('#v919NotesPreview')).toContainText('Your notes will appear here');
});
