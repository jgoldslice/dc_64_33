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
  const panel=document.getElementById('bpAppStylePanel');
  const presetSelect=document.getElementById('bpAppStylePreset');
  const fontSelect=document.getElementById('bpAppStyleFont');
  const colorSelect=document.getElementById('bpAppStyleCards');
  const radiusInput=document.getElementById('bpAppStyleRadius');
  const radiusOutput=document.getElementById('bpAppStyleRadiusValue');
  const status=document.getElementById('bpAppStyleStatus');
  function options(select,rows){
    for(const [value,label] of rows){const option=document.createElement('option');option.value=value;option.textContent=label;select.append(option);}
  }
  options(presetSelect,Object.entries(presets).map(([key,value])=>[key,value.name]));
  options(fontSelect,[['style','Use style font'],...Object.entries(fonts).map(([key,value])=>[key,value.label])]);
  function apply(){
    const prefs=settings(),preset=presets[prefs.preset];
    const font=prefs.font==='style'?preset.font:prefs.font;
    const cards=prefs.cards==='style'?preset.cards:prefs.cards;
    const radius=prefs.radius??preset.radius;
    const enabled=prefs.preset!=='original'||prefs.font!=='style'||prefs.cards!=='style'||prefs.radius!==null;
    root.classList.toggle('bp-styled',enabled);
    root.classList.toggle('bp-card-colors',enabled&&cards!=='original');
    root.dataset.appStyle=prefs.preset;root.dataset.appLook=preset.look;root.dataset.appCards=cards;
    root.style.setProperty('--bp-heading-font',prefs.preset==='original'&&prefs.font==='style'?'Georgia,serif':fonts[font].css);
    root.style.setProperty('--bp-body-font',['system','rounded','serif'].includes(preset.font)?fonts.system.css:fonts.manrope.css);
    root.style.setProperty('--bp-heading-weight',['serif','fraunces'].includes(font)?'400':'600');
    root.style.setProperty('--bp-card-radius',radius+'px');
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
    presetSelect.value=prefs.preset;fontSelect.value=prefs.font;colorSelect.value=prefs.cards;
    radiusInput.value=String(radius);radiusOutput.value=radius+' px';
    panel.querySelector('[data-bp-style-preview-name]').textContent=presets[prefs.preset].name;
  }
  function update(patch){
    const previous=state.appStyle,had=own(state,'appStyle');
    // Persist only chosen fields. Writing inferred defaults would turn a
    // concurrent font choice on another device into a false preset conflict.
    const saved=previous&&typeof previous==='object'&&!Array.isArray(previous)?previous:{};
    state.appStyle={...saved,...patch};
    if(!save(true)){
      if(had)state.appStyle=previous;else delete state.appStyle;
      apply();status.textContent='Style was not saved. Your previous style is still selected.';return;
    }
    apply();status.textContent='Style saved. Your colors are unchanged.';
  }
  presetSelect.addEventListener('change',()=>update({preset:presetSelect.value}));
  fontSelect.addEventListener('change',()=>update({font:fontSelect.value}));
  colorSelect.addEventListener('change',()=>update({cards:colorSelect.value}));
  radiusInput.addEventListener('input',()=>{
    root.style.setProperty('--bp-card-radius',radiusInput.value+'px');radiusOutput.value=radiusInput.value+' px';
  });
  radiusInput.addEventListener('change',()=>update({radius:Number(radiusInput.value)}));
  document.getElementById('bpAppStyleDefaults').addEventListener('click',()=>update({font:'style',cards:'style',radius:null}));
  // Full render, restored/synced settings and system appearance all use applyTheme.
  window.BlueprintAppStyle={apply};
  apply();
})();
