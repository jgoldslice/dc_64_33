const {test,expect}=require('@playwright/test');
test.use({browserName:process.env.BLUEPRINT_STYLE_BROWSER||'chromium'});
const presets=['studio','paper','draft','studio-pop','studio-bloom','paper-cut','ink-citrus','draft-electric','colorblock','playroom','prism'];
async function seed(page){
  await page.goto('/');
  await page.evaluate(()=>{
    state.primary='#6938ef';state.secondary='#c7f464';state.appearance='light';
    state.tasks=[{id:'style-task',title:'Sketch final concept',priority:true,priorityRank:1,done:false,projectId:'style-project',dueDate:localToday()}];
    state.events=[{id:'style-event',title:'Design review',date:localToday(),time:'14:00'}];
    state.habits=[];state.ideas=[];state.goals=[];
    state.projects=[{id:'style-project',title:'Design study',notes:[],actions:[{id:'a',title:'Sketch final concept',taskId:'style-task',done:false}],library:[],notePages:[{id:'style-page',title:'Original ink',height:900,objects:[{id:'text',type:'text',html:'Keep original contents',x:20,y:20,width:200}],strokes:[{id:'stroke',color:'#ff0000',width:3,points:[{x:10,y:70},{x:150,y:170}]}]}]}];
    delete state.appStyle;state=normalize(state);save(true);render();v6Render();
  });
}
async function settings(page){
  await page.getByRole('button',{name:'Customize colors',exact:true}).click();
  await expect(page.locator('#bpAppStylePreset')).toBeVisible();
}
async function select(page,preset){await settings(page);await page.locator('#bpAppStylePreset').selectOption(preset);await page.locator('#closeCustomize').click();}
async function project(page){await page.locator('.bottom-nav [data-tab="brainstorm"]').click();await page.locator('[data-v6-project="style-project"]').click();}
async function data(page){return page.evaluate(()=>JSON.stringify({projects:state.projects,tasks:state.tasks,events:state.events,primary:state.primary,secondary:state.secondary}));}

test('style and independent font/color/corner choices persist without changing planner contents; fonts work offline',async({page})=>{
  await seed(page);await settings(page);
  expect(await page.evaluate(()=>state.appStyle)).toBeUndefined();
  const before=await data(page);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://**',route=>route.abort());
  await expect(page.locator('#bpAppStylePreset option')).toHaveCount(12);
  await page.locator('#bpAppStylePreset').selectOption('studio-pop');
  await page.locator('#bpAppStyleFont').selectOption('fraunces');
  await page.locator('#bpAppStyleCards').selectOption('soft');
  await page.locator('#bpAppStyleRadius').fill('9');await page.locator('#bpAppStyleRadius').dispatchEvent('change');
  await page.locator('#bpAppStylePreset').selectOption('draft-electric');
  expect(await data(page)).toBe(before);
  await page.reload();await settings(page);
  await expect(page.locator('#bpAppStylePreset')).toHaveValue('draft-electric');
  await expect(page.locator('#bpAppStyleFont')).toHaveValue('fraunces');await expect(page.locator('#bpAppStyleCards')).toHaveValue('soft');
  await expect(page.locator('#bpAppStyleRadius')).toHaveValue('9');
  expect(await page.evaluate(async()=>{
    for(const name of ['BP Fraunces','BP Manrope','BP Space Grotesk','BP Outfit']){
      const faces=await document.fonts.load('20px "'+name+'"');
      if(!faces.length||faces.some(face=>face.status!=='loaded'))return false;
    }
    return true;
  })).toBe(true);
  await page.locator('#bpAppStyleDefaults').click();
  await expect(page.locator('#bpAppStyleFont')).toHaveValue('style');await expect(page.locator('#bpAppStyleRadius')).toHaveValue('3');
  expect(await data(page)).toBe(before);expect(errors).toEqual([]);
});

test('every preset styles the actual Week, Tasks and Project cards in both appearances without tinting note paper',async({page})=>{
  test.setTimeout(120000);await page.setViewportSize({width:1194,height:1000});await seed(page);await project(page);
  const note=await page.evaluate(()=>JSON.stringify(state.projects[0].notePages));
  for(const preset of presets){
    await select(page,preset);
    for(const appearance of ['light','dark']){
      await page.evaluate(appearance=>{state.appearance=appearance;applyTheme();},appearance);
      await page.locator('.bottom-nav [data-tab="week"]').click();
      expect(await page.locator('.v4-week-focus h2').evaluate(e=>getComputedStyle(e).fontFamily)).not.toBe('Georgia, serif');
      await page.locator('.bottom-nav [data-tab="myplan"]').click();await page.locator('[data-plan-tab="tasks"]').click();
      expect(await page.locator('#tasks .card').first().evaluate(e=>getComputedStyle(e).borderRadius)).toMatch(/px/);
      await page.locator('.bottom-nav [data-tab="brainstorm"]').click();
      await expect(page.locator('#v919NotesPreview canvas')).toHaveCount(1);
      expect(await page.locator('#v919NotesPreview canvas').evaluate(e=>getComputedStyle(e).backgroundColor)).toBe('rgb(255, 255, 255)');
      expect(await page.evaluate(()=>JSON.stringify(state.projects[0].notePages))).toBe(note);
    }
  }
  await page.locator('#projectOverview').screenshot({path:require('node:path').join(__dirname,'../test-results/app-style-project.png')});
});

test('full-color card text remains readable for white, black and saturated custom colors',async({page})=>{
  // Weekday cards carry the today class; weekends use a shared card.
  await page.clock.setFixedTime(new Date('2026-11-23T12:00:00'));
  await seed(page);await select(page,'prism');await page.locator('.bottom-nav [data-tab="week"]').click();
  const results=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=c.height=1;const ctx=c.getContext('2d');
    const lum=rgb=>{const a=rgb.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return a[0]*.2126+a[1]*.7152+a[2]*.0722;};
    const read=(el,color)=>{const probe=document.createElement('span');probe.style.color=color;el.append(probe);ctx.fillStyle=getComputedStyle(probe).color;ctx.fillRect(0,0,1,1);const rgb=[...ctx.getImageData(0,0,1,1).data];probe.remove();return lum(rgb);};
    const ratios=[];
    for(const appearance of ['light','dark'])for(const [primary,secondary] of [['#ffffff','#000000'],['#000000','#ffffff'],['#ffcc23','#2258ed'],['#d82e91','#2acdd4']]){
      Object.assign(state,{appearance,primary,secondary});applyTheme();
      for(const [selector,tone] of [['.v4-week-focus','p'],['.v4-week-priorities','s']]){
        const card=document.querySelector(selector),foreground=read(card,getComputedStyle(card.querySelector('h2')).color);
        const backgrounds=['var(--bp-'+tone+'-bg)','var(--bp-'+tone+'-wash)'];if(tone==='p')backgrounds.push('var(--bp-p-end)');
        for(const bg of backgrounds){const background=read(card,bg);ratios.push((Math.max(foreground,background)+.05)/(Math.min(foreground,background)+.05));}
      }
      const today=document.querySelector('.day-card.today');
      const date=today.querySelector('.day-top span:last-child');
      const foreground=read(today,getComputedStyle(date).color),background=read(today,getComputedStyle(today).backgroundColor);
      ratios.push((Math.max(foreground,background)+.05)/(Math.min(foreground,background)+.05));
    }
    return ratios;
  });
  expect(Math.min(...results)).toBeGreaterThanOrEqual(4.5);
});

test('optional preferences survive full backup and restore; legacy backups return to Original',async({page})=>{
  await seed(page);await select(page,'paper-cut');
  const restored=await page.evaluate(async()=>{
    const archive=JSON.parse(await (await v74BuildCompleteBackup()).text());
    const expected=structuredClone(state.appStyle);state.appStyle={preset:'prism'};save(true);applyTheme();
    window.confirm=()=>true;window.alert=()=>{};
    const ok=await v74ImportBackup(new Blob([JSON.stringify(archive)]));
    return {ok,expected,actual:state.appStyle,style:document.documentElement.dataset.appStyle};
  });
  expect(restored.ok).toBe(true);expect(restored.actual).toEqual(restored.expected);expect(restored.style).toBe('paper-cut');
  expect(await page.evaluate(async()=>{
    const archive=JSON.parse(await (await v74BuildCompleteBackup()).text());delete archive.state.appStyle;
    archive.stateSha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(archive.state)))),b=>b.toString(16).padStart(2,'0')).join('');
    if(!await v74ImportBackup(new Blob([JSON.stringify(archive)])))throw Error('Import failed');
    return {style:document.documentElement.dataset.appStyle,enabled:document.documentElement.classList.contains('bp-styled')};
  })).toEqual({style:'original',enabled:false});
});

test('failed saves and unknown style preferences cannot replace the current style or planner',async({page})=>{
  await seed(page);await settings(page);const before=await data(page);
  await page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='jgold-planner-v1')throw Error('Simulated unavailable storage');return original.call(this,key,value);};});
  await page.locator('#bpAppStylePreset').selectOption('prism');
  await expect(page.locator('#bpAppStyleStatus')).toContainText('not saved');
  expect(await page.evaluate(()=>document.documentElement.dataset.appStyle)).toBe('original');expect(await data(page)).toBe(before);
  await page.evaluate(()=>{state.appStyle={preset:'__proto__',font:'url(unsafe)',radius:999,cards:'invalid'};BlueprintAppStyle.apply();});
  expect(await page.evaluate(()=>document.documentElement.dataset.appStyle)).toBe('original');
});

test('style controls and populated screens fit small phones and iPad widths',async({page})=>{
  test.setTimeout(120000);await seed(page);await project(page);
  for(const preset of ['studio-pop','paper-cut','playroom']){
    for(const width of [320,390,834,1194]){
      await page.setViewportSize({width,height:950});
      await expect.poll(() => page.locator('html').evaluate(root =>
        root.classList.contains('bp-glass-tabs')
      )).toBe(width < 740);
      await select(page,preset);
      for(const view of ['week','myplan','brainstorm']){
        await page.locator('.bottom-nav [data-tab="'+view+'"]').click();
        if(view==='myplan')await page.locator('[data-plan-tab="tasks"]').click();
        expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),preset+' '+width+' '+view).toBeLessThanOrEqual(4);
      }
      await settings(page);
      expect(await page.locator('#bpAppStylePanel').evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);
      await page.locator('#closeCustomize').click();
    }
  }
});
