'use strict';
/* Optional planner settings: no load-time migration or separate preference store. */
(() => {
  const fonts={
    system:{label:'System sans',css:'-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif'},
    rounded:{label:'Rounded',css:'ui-rounded,"Arial Rounded MT Bold","Trebuchet MS",sans-serif'},
    serif:{label:'Classic serif',css:'Baskerville,"Palatino Linotype",Georgia,serif'},
    manrope:{label:'Manrope',css:'"BP Manrope",-apple-system,sans-serif'},
    fraunces:{label:'Fraunces',css:'"BP Fraunces",Georgia,serif'},
    space:{label:'Space Grotesk',css:'"BP Space Grotesk",-apple-system,sans-serif'},
    outfit:{label:'Outfit',css:'"BP Outfit",-apple-system,sans-serif'}
  };
  const presets={
    original:{name:'Original',font:'serif',radius:19,cards:'original',look:'original'},
    studio:{name:'Studio',font:'rounded',radius:20,cards:'soft',look:'studio'},
    paper:{name:'Paper',font:'serif',radius:7,cards:'soft',look:'paper'},
    draft:{name:'Draft',font:'space',radius:3,cards:'soft',look:'draft'},
    'studio-pop':{name:'Studio Pop',font:'manrope',radius:24,cards:'vivid',look:'studio'},
    'studio-bloom':{name:'Studio Bloom',font:'rounded',radius:28,cards:'vivid',look:'bloom'},
    'paper-cut':{name:'Paper Cut',font:'fraunces',radius:3,cards:'vivid',look:'paper'},
    'ink-citrus':{name:'Ink & Citrus',font:'serif',radius:0,cards:'vivid',look:'editorial'},
    'draft-electric':{name:'Draft Electric',font:'space',radius:3,cards:'vivid',look:'draft'},
    colorblock:{name:'Colorblock',font:'space',radius:0,cards:'vivid',look:'colorblock'},
    playroom:{name:'Playroom',font:'rounded',radius:22,cards:'vivid',look:'playroom'},
    prism:{name:'Prism',font:'outfit',radius:27,cards:'vivid',look:'prism'}
  };
  const own=(obj,key)=>Object.hasOwn(obj,key);
  function settings(){
    const raw=state.appStyle;
    const saved=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
    const preset=own(presets,saved.preset)?saved.preset:'original';
    const font=own(fonts,saved.font)?saved.font:'style';
    const cards=['soft','vivid'].includes(saved.cards)?saved.cards:'style';
    const radius=Number.isInteger(saved.radius)&&saved.radius>=0&&saved.radius<=30?saved.radius:null;
    return {preset,font,cards,radius};
  }
  function luminance(hex){
    const channels=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255)
      .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
  }
  const ink=hex=>luminance(hex)>.179?'#000000':'#ffffff';
  const root=document.documentElement;
  // Keep old styles readable and reversible. Environment colors are derived
  // for display only. They never replace the user's colors or sketch inks.
  const environments={
    blueprint:{label:'Blueprint',radius:18,light:['#eef4fb','#ffffff','#142944','#53677f','#225aca','#077786'],
      dark:['#0b1526','#15253a','#ecf5ff','#adc2da','#8ebaff','#5ed6cf'],
      art:'M4 47H96M12 51V21L42 5L74 21V51M42 5V47M52 47V20H89V47M21 47V28H33V47M1 21H99M65 12V54'},
    forest:{label:'Forest',radius:22,light:['#eef2e7','#fffef6','#173b30','#536a59','#236049','#796023'],
      dark:['#0c1e19','#19352b','#f1f5e8','#b3cab7','#90d7ac','#e0c580'],
      art:'M0 49Q19 37 52 46T102 38M25 47V11M13 33L25 11L37 33M10 43L25 20L40 43M56 46V4M42 31L56 4L70 31M38 41L56 15L74 41M72 39L82 20L92 39M82 22V44'},
    ocean:{label:'Ocean',radius:24,light:['#e3f4f6','#f9feff','#0c324e','#446678','#065b91','#00756b'],
      dark:['#051d2d','#0b3044','#e6fcff','#a3cadc','#7fcfff','#4ee1c8'],
      art:'M-5 30Q10 17 27 30T60 30T95 30T130 30M-5 38Q10 25 27 38T60 38T95 38T130 38M-5 46Q10 33 27 46T60 46T95 46T130 46M52 25A14 14 0 1 1 80 25'},
    mountain:{label:'Mountain',radius:12,light:['#eaeff2','#fcfdff','#202e40','#516476','#365779','#865132'],
      dark:['#131b25','#222f40','#f3f8ff','#bbcadb','#9ec8f7','#edb493'],
      art:'M-2 49L29 15L45 31M19 49L59 4L100 49M39 27L52 23L58 29L66 20L79 26M59 4L51 23M5 49H96M64 49L84 25L107 50'},
    solar:{label:'Solar',radius:20,light:['#faf1df','#fffdf7','#39291e','#745c45','#95420c','#8b6108'],
      dark:['#211913','#37281d','#fff5df','#debf9b','#ffb566','#f6d573'],
      art:'M3 39H97M27 39A23 23 0 0 1 73 39M50 9V2M30 16L24 8M16 27L7 24M70 16L76 8M84 27L93 24M16 45H84M27 51H73'}
  };
  const $id=id=>document.getElementById(id);
  const choices=$id('bpEnvironments'),custom=$id('bpCustomPalette'),feedback=$id('bpFeedback');
  const previous=$id('bpPreviousStyle'),status=$id('bpAppStyleStatus');
  for(const [id,theme] of Object.entries(environments)){
    const button=document.createElement('button');
    button.type='button';
    button.dataset.environment=id;
    button.innerHTML='<svg viewBox="0 0 100 56" aria-hidden="true"><path d="'+theme.art+'"/></svg><span>'+theme.label+'</span>';
    choices.append(button);
  }
  const illustration=document.createElementNS('http://www.w3.org/2000/svg','svg');
  illustration.setAttribute('viewBox','0 0 100 56');
  illustration.setAttribute('aria-hidden','true');
  illustration.id='bpHorizon';
  illustration.append(document.createElementNS(illustration.namespaceURI,'path'));
  $id('todayTitle').after(illustration);
  function apply(){
    const prefs=settings(),raw=state.appStyle||{},dark=root.dataset.theme==='dark';
    const legacy=prefs.preset!=='original'||prefs.font!=='style'||prefs.cards!=='style'||prefs.radius!==null;
    const id=own(environments,raw.environment)?raw.environment:legacy?'':'blueprint';
    const env=environments[id],mode=dark?'dark':'light';
    const personal=raw.personalColors??(!raw.environment&&(state.primary!==defaults.primary||state.secondary!==defaults.secondary));
    const useMine=!env||personal;
    const primary=useMine?state.primary:env[mode][4],secondary=useMine?state.secondary:env[mode][5];
    const preset=presets[prefs.preset];
    const font=prefs.font==='style'?preset.font:prefs.font;
    const cards=env?'environment':prefs.cards==='style'?preset.cards:prefs.cards;
    const enabled=!env&&legacy;
    root.classList.toggle('bp-styled',enabled);
    root.classList.toggle('bp-card-colors',enabled&&cards!=='original');
    root.dataset.appStyle=id||prefs.preset;
    root.dataset.appLook=env?'environment':preset.look;
    root.dataset.appCards=cards;
    const set=(name,value)=>root.style.setProperty('--'+name,value);
    if(env){
      root.dataset.landscape=id;
      illustration.firstChild.setAttribute('d',env.art);
      set('env-banner',environments[id].light[4]);
      set('env-edge',environments[id].light[5]);
      ['bg','surface','ink','muted'].forEach((key,i)=>set('env-'+key,env[mode][i]));
      document.querySelector('meta[name="theme-color"]').content=env[mode][0];
    }else delete root.dataset.landscape;
    for(const [name,color] of [['primary',primary],['secondary',secondary]]){
      set(name,color);
      set(name+'-ui',useMine?secondaryContrast(color,dark):color);
    }
    set('bp-primary-on-color',ink(primary));
    set('bp-card-radius',(env?.radius??prefs.radius??preset.radius)+'px');
    previous.hidden=!legacy||!env;
    custom.disabled=!env;
    custom.setAttribute('aria-checked',String(!!useMine));
    feedback.setAttribute('aria-checked',String(raw.feedback!==false));
    for(const button of choices.children){
      const key=button.dataset.environment,colors=environments[key][mode];
      button.setAttribute('aria-pressed',String(id===key));
      button.style.setProperty('--scene',colors[4]);
      button.style.setProperty('--scene-ink',ink(colors[4]));
      button.style.setProperty('--horizon',colors[5]);
    }
    if(env)return;
    root.style.setProperty('--bp-heading-font',prefs.preset==='original'&&prefs.font==='style'?'Georgia,serif':fonts[font].css);
    root.style.setProperty('--bp-body-font',['system','rounded','serif'].includes(preset.font)?fonts.system.css:fonts.manrope.css);
    root.style.setProperty('--bp-heading-weight',['serif','fraunces'].includes(font)?'400':'600');
    root.style.setProperty('--bp-card-radius',(prefs.radius??preset.radius)+'px');
    for(const [tone,color,mix] of [['p',state.primary,9],['s',state.secondary,14]]){
      const vivid=cards==='vivid';
      root.style.setProperty('--bp-'+tone+'-bg',vivid?color:'color-mix(in srgb, '+color+' '+mix+'%, var(--bp-base-surface))');
      root.style.setProperty('--bp-'+tone+'-ink',vivid?ink(color):'var(--bp-base-ink)');
      root.style.setProperty('--bp-'+tone+'-line','color-mix(in srgb, var(--bp-'+tone+'-ink) 23%, var(--bp-'+tone+'-bg))');
      const wash=vivid?(ink(color)==='#ffffff'?'black':'white'):'var(--bp-'+tone+'-ink)';
      root.style.setProperty('--bp-'+tone+'-wash','color-mix(in srgb, '+wash+' 9%, var(--bp-'+tone+'-bg))');
    }
    root.style.setProperty('--bp-primary-on-color',ink(state.primary));
    root.style.setProperty('--bp-p-end',cards==='vivid'?'color-mix(in srgb, '+state.primary+' 86%, '+(ink(state.primary)==='#000000'?'white':'black')+')':'var(--bp-p-bg)');
  }
  function update(patch,colors={}){
    const before=state.appStyle,had=own(state,'appStyle');
    const saved=before&&typeof before==='object'&&!Array.isArray(before)?before:{};
    const oldColors={primary:state.primary,secondary:state.secondary};
    Object.assign(state,colors,{appStyle:{...saved,...patch}});
    const ok=save(true);
    if(!ok){
      Object.assign(state,oldColors);
      if(had)state.appStyle=before;else delete state.appStyle;
    }
    applyTheme();
    if(Object.keys(colors).length)renderPalette();
    status.textContent=ok?'':'Could not save changes. Your previous settings are still selected.';
  }
  choices.addEventListener('click',event=>{
    const button=event.target.closest('button[data-environment]');
    if(button)update({environment:button.dataset.environment,personalColors:false});
  });
  previous.addEventListener('click',()=>update({environment:null,personalColors:true}));
  custom.addEventListener('click',()=>update({personalColors:custom.getAttribute('aria-checked')!=='true'}));
  feedback.addEventListener('click',()=>update({feedback:feedback.getAttribute('aria-checked')!=='true'}));
  function setColor(name,color){
    if(['primary','secondary'].includes(name)&&/^#[a-f0-9]{6}$/i.test(color))
      update({personalColors:true},{[name]:color});
  }
  window.BlueprintAppStyle={apply,setColor};
  apply();
})();
