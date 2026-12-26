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
  await expect(page.locator('#bpEnvironments')).toBeVisible();
}
async function select(page,preset){
  // Simulate a saved preference from a pre-Renaissance installation.
  await page.evaluate(preset=>{state.appStyle={preset};save(true);applyTheme();},preset);
}
async function project(page){await page.locator('.bottom-nav [data-tab="brainstorm"]').click();await page.locator('[data-v6-project="style-project"]').click();}
async function data(page){return page.evaluate(()=>JSON.stringify({projects:state.projects,tasks:state.tasks,events:state.events,primary:state.primary,secondary:state.secondary}));}

test('environment selection is reversible, keeps custom colors and preserves offline legacy fonts',async({page})=>{
  await seed(page);await settings(page);
  expect(await page.evaluate(()=>state.appStyle)).toBeUndefined();
  const before=await data(page);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://**',route=>route.abort());
  await expect(page.locator('#bpEnvironments button')).toHaveCount(5);
  await expect(page.locator('#bpAppStyleFont')).toHaveCount(0);
  const legacy={preset:'draft-electric',font:'fraunces',cards:'soft',radius:9};
  await page.evaluate(old=>{state.appStyle=old;save(true);applyTheme();},legacy);
  await expect(page.locator('html')).toHaveAttribute('data-app-style',legacy.preset);
  await page.locator('[data-environment="forest"]').click();
  await expect(page.locator('#bpCustomPalette')).toHaveAttribute('aria-checked','false');
  await page.locator('#bpColors summary').click();
  await page.locator('#bpCustomPalette').click();
  await page.reload();await settings(page);
  await expect(page.locator('html')).toHaveAttribute('data-landscape','forest');
  await expect(page.locator('#bpCustomPalette')).toHaveAttribute('aria-checked','true');
  expect(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--primary'))).toBe('#6938ef');
  await page.locator('#bpPreviousStyle').click();
  await expect(page.locator('html')).toHaveAttribute('data-app-style',legacy.preset);
  expect(await page.evaluate(()=>state.appStyle)).toMatchObject(legacy);
  expect(await page.evaluate(async()=>{
    for(const name of ['BP Fraunces','BP Manrope','BP Space Grotesk','BP Outfit']){
      const faces=await document.fonts.load('20px "'+name+'"');
      if(!faces.length||faces.some(face=>face.status!=='loaded'))return false;
    }
    return true;
  })).toBe(true);
  expect(await data(page)).toBe(before);expect(errors).toEqual([]);
});

test('all five environments repaint in both modes with legible ink and no planner edits',async({page})=>{
  await seed(page);await settings(page);
  const before=await data(page),surfaces=new Set();
  for(const mode of ['dark','light']){
    await page.locator('[data-appearance="'+mode+'"]').click();
    for(const name of ['blueprint','forest','mountain','ocean','solar']){
      const choice=page.locator('[data-environment="'+name+'"]');
      await choice.click();
      await expect(choice).toHaveAttribute('aria-pressed','true');
      const result=await page.evaluate(()=>{
        const style=getComputedStyle(document.documentElement);
        const read=k=>style.getPropertyValue('--'+k).trim();
        function lum(hex){
          const c=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
          return .2126*c[0]+.7152*c[1]+.0722*c[2];
        }
        const bg=lum(read('surface'));
        return {surface:read('surface'),ratios:['ink','muted','primary','secondary'].map(k=>{
          const value=lum(read(k));return (Math.max(value,bg)+.05)/(Math.min(value,bg)+.05);
        })};
      });
      expect(Math.min(...result.ratios)).toBeGreaterThanOrEqual(4.5);
      surfaces.add(result.surface);
    }
  }
  expect(surfaces.size).toBe(10);
  expect(await data(page)).toBe(before);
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

test('optional preferences survive full backup and restore; backups without a style use Blueprint',async({page})=>{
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
  })).toEqual({style:'blueprint',enabled:false});
});

test('failed saves and unknown style preferences cannot replace the current style or planner',async({page})=>{
  await seed(page);await settings(page);const before=await data(page);
  await page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='jgold-planner-v1')throw Error('Simulated unavailable storage');return original.call(this,key,value);};});
  await page.locator('[data-environment="ocean"]').click();
  await expect(page.locator('#bpAppStyleStatus')).toContainText('Could not save');
  expect(await page.evaluate(()=>document.documentElement.dataset.appStyle)).toBe('blueprint');expect(await data(page)).toBe(before);
  await page.evaluate(()=>{state.appStyle={preset:'__proto__',font:'url(unsafe)',radius:999,cards:'invalid'};BlueprintAppStyle.apply();});
  expect(await page.evaluate(()=>document.documentElement.dataset.appStyle)).toBe('blueprint');
});

test('style controls and populated screens fit small phones and iPad widths',async({page})=>{
  test.setTimeout(120000);await seed(page);await project(page);
  for(const preset of ['studio-pop','paper-cut','playroom',null]){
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

test('task and habit renders keep notebook canvases alive and project progress current',async({page})=>{
  await seed(page);await project(page);
  const counts=await page.evaluate(()=>{
    const canvas=document.querySelector('#v919NotesPreview canvas');
    if(!canvas)throw Error('Expected a mounted preview');
    let replaced=0;
    for(let i=0;i<20;i++){
      state.tasks[0].done=i%2===1;
      render('tasks');render('habits');
      if(canvas!==document.querySelector('#v919NotesPreview canvas'))replaced++;
    }
    return {replaced,done:document.querySelector('#v951ProjectPulse strong').textContent};
  });
  expect(counts).toEqual({replaced:0,done:'1 / 1'});
});

test('Custom colors disclosure keeps both palettes and the switch independent of visibility',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await seed(page);await settings(page);
  const summary=page.locator('#bpColors summary');
  const controls=page.locator('#bpColors :is(.swatches,input[type=color],.bp-switch)');
  await expect(controls).toHaveCount(5);
  const visible=()=>controls.evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().height>0));
  expect(await visible()).toEqual(Array(5).fill(false));
  await summary.press('Enter');
  expect(await visible()).toEqual(Array(5).fill(true));
  await page.locator('#secondarySwatches [title="Copper"]').click();
  const chosen=await data(page);
  await summary.press('Space');
  expect(await visible()).toEqual(Array(5).fill(false));
  await page.reload();await settings(page);
  expect(await data(page)).toBe(chosen);
  expect(await visible()).toEqual(Array(5).fill(false));
});

test('environment layouts follow reading order on phones and tablets and preserve manual placement',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'platform',{value:'MacIntel'});
    Object.defineProperty(navigator,'maxTouchPoints',{value:5});
  });
  await page.setViewportSize({width:390,height:844});await seed(page);
  const before=await data(page);
  const cards=page.locator('#today [data-bp-today-card]');
  const order=()=>cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.bpTodayCard));
  for(const [name,names] of Object.entries({
    forest:['habits','priorities','schedule','projects'],ocean:['schedule','priorities','projects','habits'],
    mountain:['priorities','projects','schedule','habits'],solar:['priorities','habits','schedule','projects']
  })){
    await page.evaluate(id=>{state.appStyle={environment:id};applyTheme();},name);
    for(const [width,height] of [[320,667],[834,1194],[1194,834],[390,844]]){
      await page.setViewportSize({width,height});
      const wide=width>600;
      const expected=wide&&name==='forest'?['habits','projects','priorities','schedule']:names;
      await expect.poll(order).toEqual(expected);
      const boxes=await cards.evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
      for(const [i,b] of boxes.entries()){
        expect(b.right).toBeLessThanOrEqual(width+1);
        if(wide&&i%2){
          expect(b.left).toBeGreaterThan(boxes[i-1].right);
          expect(b.top).toBeCloseTo(boxes[i-1].top,0);
        }else if(i)expect(b.top).toBeGreaterThan(boxes[i-1].bottom);
      }
    }
  }
  expect(await page.evaluate(()=>state.todayCardOrder)).toBeUndefined();
  await cards.first().press('Alt+ArrowDown');
  const manual=await order();
  expect(manual).toEqual(['habits','priorities','schedule','projects']);
  await page.locator('#paletteLauncher').click();
  await page.locator('[data-environment=ocean]').click();
  expect(await order()).toEqual(manual);
  await page.locator('#bpThemeLayout').click();
  expect((await order())[0]).toBe('schedule');
  await page.reload();
  expect((await order())[0]).toBe('schedule');
  await page.locator('#paletteLauncher').click();
  await page.locator('#bpThemeLayout').click();
  expect(await order()).toEqual(manual);
  expect(await data(page)).toEqual(before);
});

test('illustrations follow the active environment across planner views and Quick Add',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await seed(page);
  const pictures=new Set();
  for(const environment of ['forest','ocean','mountain','solar','blueprint']){
    await page.evaluate(environment=>{state.appStyle={environment};state.appearance='dark';applyTheme();tab('week');},environment);
    const launch=page.locator('#wbWeekLaunch');
    if(environment!=='blueprint'){
      const ink=await page.locator('#weekTitle').evaluate(el=>getComputedStyle(el).color);
      await expect(launch.locator('span')).toHaveCSS('color',ink);
      for(const selector of ['#wbWeekLaunch','#prevWeek','#nextWeek']){
        await expect(page.locator(selector)).toHaveCSS('color',ink);
        await expect(page.locator(selector)).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
      }
    }
    const images=await page.evaluate(()=>{
      const read=(selector,pseudo='::before')=>getComputedStyle(document.querySelector(selector),pseudo).backgroundImage;
      const week=read('.v4-week-focus .card-heading');
      tab('myplan');planTab('overview');
      const plan=read('.bp-areas-header');
      tab('brainstorm');
      const projects=read('#projectHome .card-heading');
      tab('today');
      return [week,plan,projects,read('#bpQuickAddMenu p','::after')];
    });
    expect(new Set(images).size).toBe(1);
    if(environment==='blueprint'){expect(images[0]).toBe('none');continue;}
    expect(images[0]).toContain('data:image/svg+xml');
    pictures.add(images[0]);
    await page.locator('#bpQuickAdd').click();
    await expect(page.locator('#bpQuickAddMenu button')).toHaveCount(4);
    await page.keyboard.press('Escape');
  }
  expect(pictures.size).toBe(4);
});
