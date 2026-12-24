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
      dark:['#0c1e19','#19352b','#f1f5e8','#b3cab7','#90d7ac','#e0c580']},
    ocean:{label:'Ocean',radius:24,light:['#e3f4f6','#f9feff','#0c324e','#446678','#065b91','#00756b'],
      dark:['#051d2d','#0b3044','#e6fcff','#a3cadc','#7fcfff','#4ee1c8']},
    mountain:{label:'Mountain',radius:12,light:['#eaeff2','#fcfdff','#202e40','#516476','#365779','#865132'],
      dark:['#131b25','#222f40','#f3f8ff','#bbcadb','#9ec8f7','#edb493']},
    solar:{label:'Solar',radius:20,light:['#faf1df','#fffdf7','#39291e','#745c45','#95420c','#8b6108'],
      dark:['#211913','#37281d','#fff5df','#debf9b','#ffb566','#f6d573']}
  };
  // One miniature landscape for the picker and the live dashboard. No
  // network images or SVG IDs that could collide with a drag preview.
  function pines(positions,color){
    return positions.map(([x,y,size])=>`<path transform="translate(${x} ${y}) scale(${size})" fill="${color}"
      d="M-1 0v-6h-10l6-10h-4l6-10h-3l6-15 6 15H3l6 10H5l6 10H1v6Z"/>`).join('');
  }
  const scenes={
    forest:{
      sky:'#164838',glow:'#94b997',
      shapes:`<circle cx="170" cy="27" r="14" fill="#ffe6a4"/>
        <path fill="#639b7e" d="M0 23Q70 4 138 40T268 24L360 0V84H0Z"/>
        <path fill="#37765d" d="M0 13Q80 67 155 48T272 44L360 22V84H0Z"/>
        ${pines([[108,68,.8],[124,67,1.3],[142,64,.7],[154,68,1],[172,68,.6],[186,70,.9],[201,69,1.1],[224,65,1.4],[241,63,.9]],'#245e4d')}
        <path fill="#144837" d="M0 33Q105 37 162 65Q200 76 242 48L360 32V84H0Z"/>
        ${pines([[73,78,1.5],[94,80,1.1],[115,78,1.65],[134,84,1.25],[155,86,.83],[198,86,1.22],[218,86,1.88],[239,84,1.32],[259,77,1.5]],'#103d32')}`
    },
    mountain:{
      sky:'#233e59',glow:'#8aaec1',
      shapes:`<circle cx="209" cy="26" r="13" fill="#ffce9e"/>
        <path fill="#6c8ca3" d="M0 62L89 33 111 48 145 21 174 50 217 36 251 57 278 37 360 71V84H0Z"/>
        <path fill="#355674" d="M53 84L134 45 151 51 184 7 213 44 224 40 289 84Z"/>
        <path fill="#98bbcc" d="M184 7L170 54 145 66 118 84 141 54 151 51Z"/>
        <path fill="#f5fcff" d="M160 39L184 7 207 37 190 26 188 32 181 25 172 37 172 30Z"/>
        <path fill="#1c3954" d="M0 34L124 58 157 78 197 61 226 56 245 41 263 57 360 34V84H0Z"/>
        <path fill="#112d45" d="M0 58L105 53 185 84H0ZM202 84L307 45 360 55V84Z"/>`
    },
    ocean:{
      sky:'#07466b',glow:'#56b8c9',
      shapes:`<circle cx="159" cy="28" r="13" fill="#ffdfa6"/>
        <path fill="#3895b2" d="M0 42Q89 34 155 45T280 38L360 42V84H0Z"/>
        <path fill="#d8f9fb" d="M184 43L200 16V43ZM203 23L212 43H203Z"/>
        <path fill="#073859" d="M180 46H216L208 53H188Z"/>
        <path fill="#64d6cd" d="M0 57Q90 35 153 50T247 48 360 44V84H0Z"/>
        <path fill="#147c94" d="M0 54Q109 38 165 56T267 49 360 57V84H0Z"/>
        <path fill="#09567b" d="M0 60Q112 77 174 62T274 65 360 69V84H0Z"/>
        <path fill="#053d60" d="M0 54Q68 49 146 71T264 66 360 61V84H0Z"/>
        <path fill="none" stroke="#e2ffff" stroke-width="1.6" stroke-linecap="round" d="M149 44h17m-12 4h9m-3 4h8m51-27q5-3 8 1 2-5 7-5m-8-6q3-2 6 1 2-4 5-4"/>`
    },
    solar:{
      sky:'#833311',glow:'#f39138',
      shapes:`<circle cx="180" cy="43" r="37" fill="#ffb33d" opacity=".5"/>
        <circle cx="180" cy="43" r="28" fill="#ffcb55"/>
        <circle cx="180" cy="43" r="19" fill="#fff3b1"/>
        <g fill="none" stroke="#ffdb7b" opacity=".7">
          <circle cx="180" cy="43" r="46"/><circle cx="180" cy="43" r="59"/>
        </g>
        <path fill="#db6727" d="M0 42Q78 24 150 47T270 34L360 35V84H0Z"/>
        <path fill="#ae421b" d="M0 67Q65 77 154 54T294 61L360 48V84H0Z"/>
        <path fill="#772a19" d="M0 43Q78 36 151 64T274 52L360 58V84H0Z"/>
        <path fill="none" stroke="#f8b55e" d="M179 48Q116 58 178 63T160 84"/>`
    }
  };
  // Decorative cutouts leave the surrounding card surface visible. Generate
  // the two background images only when switching to a new environment.
  const figures={
    forest:`<circle cx="65" cy="16" r="12" fill="#ffc96c"/>
      <path fill="#72b486" d="M2 37Q23 12 64 31T108 36Q54 49 2 37"/>
      ${pines([[21,40,.91],[35,44,.7],[88,40,.85]],'#28634b')}
      <path fill="#c87e44" d="M42 38V24l14-13 14 13v14Z"/>
      <path fill="#864926" d="M70 24h12v14H70z"/>
      <path fill="#523f38" d="M37 26l19-17h16l14 17H68L56 15 44 26Z"/>
      <path fill="#ffdf83" d="M52 38V27h8v11M73 28h6v6h-6z"/>
      ${pines([[15,44,.56],[94,42,.61]],'#49936c')}`,
    ocean:`<circle cx="79" cy="14" r="11" fill="#ffca77"/>
      <path fill="#42bac3" d="M3 29Q26 19 49 29T107 25Q76 51 3 29"/>
      <path fill="#2879aa" d="M22 24Q31 8 51 15Q66 22 77 21Q78 12 67 9Q78 6 83 15Q88 7 99 10Q95 19 86 20Q72 43 37 38Q23 35 22 24"/>
      <path fill="#d2fbf7" d="M23 28Q46 38 69 30Q50 44 30 36Z"/>
      <path fill="#10597f" d="M45 27q5 14 19 11L53 26"/>
      <circle cx="32" cy="23" r="2" fill="#082f4e"/>
      <path fill="none" stroke="#61cedb" stroke-width="3" stroke-linecap="round" d="M42 10q-1-7-8-7m12 7q2-6 7-5"/>
      <path fill="#2dabae" d="M6 34q18-5 36 2t61-3Q62 54 6 34"/>`,
    mountain:`<circle cx="34" cy="14" r="11" fill="#ffb77d"/>
      <path fill="#82a9c6" d="M3 37L31 11l15 14L66 2l38 35Z"/>
      <path fill="#436582" d="M66 2l-8 34h46ZM31 11l-6 25H59Z"/>
      <path fill="#effaff" d="M53 17L66 2l15 14-12-5-3 5-4-4Z"/>
      <ellipse fill="#55768e" cx="54" cy="38" rx="49" ry="4"/>
      <path fill="#ffb65c" d="M27 39l16-23h18l18 23Z"/>
      <path fill="#d57239" d="M43 16l16 23h20L61 16Z"/>
      <path fill="#364e68" d="M35 39l8-15 8 15Z"/>`,
    solar:`<circle fill="#ffbf42" cx="53" cy="22" r="19"/>
      <path fill="#e77639" d="M35 16Q55 22 70 13Q64 0 48 4ZM36 29Q55 36 71 27Q65 44 47 40Z"/>
      <ellipse cx="53" cy="22" rx="40" ry="8" transform="rotate(-16 53 22)" fill="none" stroke="#ff9956" stroke-width="3"/>
      <path fill="#ffe091" d="M34 22a19 19 0 0 1 34-11Q46 10 34 22"/>
      <path fill="#ffb24b" d="M16 5l2 6 6 2-6 2-2 6-2-6-6-2 6-2ZM91 26l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/>
      <circle fill="#e67e4a" cx="98" cy="15" r="4"/>`
  };
  function backgroundImage(viewBox,shapes){
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+viewBox+'">'+shapes+'</svg>';
    return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
  }
  function landscape(id){
    const scene=scenes[id];
    if(!scene)return '<svg viewBox="0 0 100 56" aria-hidden="true"><path d="'+environments.blueprint.art+'"/></svg>';
    return '<svg aria-hidden="true" viewBox="0 0 360 84">'+scene.shapes+'</svg>';
  }
  const $id=id=>document.getElementById(id);
  const choices=$id('bpEnvironments'),custom=$id('bpCustomPalette'),feedback=$id('bpFeedback');
  const previous=$id('bpPreviousStyle'),status=$id('bpAppStyleStatus');
  for(const [id,theme] of Object.entries(environments)){
    const button=document.createElement('button');
    button.type='button';
    button.dataset.environment=id;
    const scene=scenes[id];
    if(scene){
      button.style.setProperty('--sky',scene.sky);
      button.style.setProperty('--glow',scene.glow);
    }
    button.innerHTML=landscape(id)+'<span>'+theme.label+'</span>';
    choices.append(button);
  }
  const illustration=document.createElement('div');
  illustration.setAttribute('aria-hidden','true');
  illustration.id='bpHorizon';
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
      if(illustration.dataset.scene!==id){
        illustration.dataset.scene=id;
        illustration.innerHTML=landscape(id);
        if(scenes[id]){
          set('figure',backgroundImage('0 0 110 46',figures[id]));
          set('panorama',backgroundImage('0 0 360 84',scenes[id].shapes));
          set('sky',scenes[id].sky);
          set('glow',scenes[id].glow);
        }
      }
      set('env-banner',environments[id].light[4]);
      set('env-edge',environments[id].light[5]);
      ['bg','surface','ink','muted'].forEach((key,i)=>set('env-'+key,env[mode][i]));
      document.querySelector('meta[name="theme-color"]').content=env[mode][0];
    }else delete root.dataset.landscape;
    refreshWorld();
    window.BlueprintTodayLayout?.sync();
    for(const [name,color] of [['primary',primary],['secondary',secondary]]){
      set(name,color);
      set(name+'-ui',useMine?secondaryContrast(color,dark):color);
    }
    set('bp-primary-on-color',ink(primary));
    set('bp-card-radius',(env?.radius??prefs.radius??preset.radius)+'px');
    previous.hidden=!legacy||!env;
    $id('bpColors').style.setProperty('--saved-primary',state.primary);
    $id('bpColors').style.setProperty('--saved-secondary',state.secondary);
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
  $id('bpThemeLayout').addEventListener('click',()=>update({themeLayout:!state.appStyle?.themeLayout}));
  feedback.addEventListener('click',()=>update({feedback:feedback.getAttribute('aria-checked')!=='true'}));
  function setColor(name,color){
    if(['primary','secondary'].includes(name)&&/^#[a-f0-9]{6}$/i.test(color))
      update({personalColors:true},{[name]:color});
  }
  // The action fires immediately. Animate the existing control only, without
  // inserting overlays or taking pointer events away from scrolling and drag.
  const taps={
    forest:['rotate(-3deg) scale(.94)','rotate(1.5deg) scale(1.025)','none'],
    ocean:['scale(1.02,.89)','scale(.97,1.065)','scale(1.015,.985)','none'],
    mountain:['translateY(3px) scale(.98)','translateY(-3px)','none'],
    solar:['scale(.91)','scale(1.045)','none']
  };
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let response;
  reduce.addEventListener?.('change',()=>response?.cancel());
  document.addEventListener('click',event=>{
    const button=event.target.closest?.('button');
    if(!button||root.dataset.worldMotion==='still'||reduce.matches||!button.matches('#wbWeekLaunch,.v94-week-arrow,#addWeekEvent,[data-bpa-new],.plan-tabs button,#bpQuickAdd,#bpTodayProgress,#bpEnvironments button,.v77-project-folder,.bp-plan-heading-link,.primary-button,.wb-primary,.wb-progress-nav button,#today .text-button,#week .text-button,.bp-quick-menu button,.segmented button'))return;
    const id=button.dataset.environment||root.dataset.landscape;
    const frames=taps[id];
    if(!frames)return;
    response?.cancel();
    const glow='0 0 0 6px color-mix(in srgb,var(--secondary-ui) 28%,transparent)';
    response=button.animate?.(frames.map((transform,i)=>id==='solar'?
      {transform,boxShadow:i===1?glow:'0 0 0 0 transparent'}:{transform}),
      {duration:id==='mountain'?210:320,easing:'ease-out'});
  },true);
  // The central gorge survives a narrow crop. Outer headlands, a lookout
  // and a cascade enter the frame as Duo gains width. All units are SVG units.
  const lightBands=[
    [5,'night','10213f 407088 587192 2d526d 16364b 0b2536 c6f9ee',35],
    [7,'dawn','857dac ffd4ae c48d91 7e808f 42616a 183d46 fff0c4',63],
    [12,'morning','7fc5cb ffe7ac e1b390 859f94 427b73 103f40 fff8d5',40],
    [16,'afternoon','60adce fff2bc abb7b0 709a9b 307468 103f38 fffff0',26],
    [19,'golden','ed8465 ffda82 df8860 a65f53 573e48 24293a fff8bb',52],
    [21,'evening','584785 f0a796 ac7890 63527c 2d4262 122942 fff3d2',65]
  ];
  function valley([,phase,colors,y],season){
    const [sky,haze,far,hill,wood,deep,light]=colors.split(' ').map(c=>'#'+c);
    const night=phase==='night',snow=season==='winter';
    const leaves={winter:'#deeff0',spring:'#ffccc2',autumn:'#f49c42',summer:'#adc85d'}[season];
    const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
    const path=(fill,d)=>'<path fill="'+fill+'" d="'+d+'"/>';
    // Combine the distant tree lines into single paths, with uneven crowns.
    function ridge(color,start,count,step,floor,size){
      return path(color,repeat(count,i=>{
        const x=start+i*step,b=Math.round(floor(x)),h=Math.round(size*(.76+.31*Math.sin(i*17)+.22*Math.cos(i*3)));
        const w=Math.max(step,Math.round(h*.21));
        return 'M'+x+' '+(b-h)+'l-'+w+' '+h+'h'+2*w+'Z';
      }));
    }
    function fir(x,b,h,color){
      return '<g transform="translate('+x+' '+b+') scale('+h/100+')" fill="'+color+'">'+
        '<path d="M-1 0v-16l-19 5 6-6-11 1 12-10-6 1 12-12-14 4 7-6-4 1 11-12-9 2 9-10-4 1 7-11-7 3 7-14-3 2 5-12 2-11 4 18 5 8-4-1 8 13-7-2 11 15-5-1 7 8-12-4 15 17-8-2 12 12-10-2 8 9-21-6L2 0Z"/>'+
        path(snow?'#dce9ec':wood,'M0-96l-8 23 5-4-8 12 9-5-12 20 8-5-13 19 13-7-15 24 14-12-4 1 12-20-5 1 6-15-4 2 4-12Z')+'</g>';
    }
    const near=repeat(15,i=>fir([38,87,141,185,226,282,330,366,399,713,749,793,851,923,1030][i],
      152,[166,128,193,104,145,117,170,103,79,84,121,98,169,139,200][i],deep));
    const spray=repeat(42,i=>'<path transform="translate('+(i%2?649+i*5:450-i*5)+' '+(109+Math.round(8*Math.sin(i*4)-i*.5))+') rotate('+(i*53)+')" d="M0 0Q4-10 14-6Q11 2 0 0"/>');
    // Branch tips pick up reflected light, blossoms and the first snow.
    const branches=repeat(2,i=>'<g transform="translate('+(i?715:385)+' 124) scale('+(i?-1:1)+' 1)">'+
      '<path fill="none" stroke="'+deep+'" stroke-width="3" d="M0 6Q7-20 44-25M12-9L8-32M29-21l6-18M10-12L-19-22"/>'+
      repeat(32,j=>'<g transform="translate('+Math.round(12+32*Math.sin(j*12))+' '+Math.round(-26+11*Math.cos(j*7))+') rotate('+(j*51)+')">'+
        path(j%4?leaves:light,season==='spring'?'M0 0Q-9-3-4-6Q-1-8 0-3Q4-9 6-4Q7 0 0 0Q3 6-2 5Z':'M0 0Q-2-8 9-6Q8 2 0 0')+'</g>')+'</g>');
    const stars=repeat(36,i=>'<path transform="translate('+((i*137+i*i*43)%1099)+' '+((i*31+i*i*13)%61)+') scale('+(i%4 ? .45 : 1)+')" d="M0-3L.8-1 3 0 1 1 0 3-1 1-3 0-1-1Z"/>');
    // Rasterize the static tree line as a single SVG image. Keep only
    // independently moving layers in the planner's live layout tree.
    const foreground=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 180">
      ${near}
      <g fill="${leaves}" opacity="${night ? .37 : .85}">${spray}${branches}</g>
      <path fill="${deep}" d="M0 130Q370 104 474 146L400 180H0ZM1100 118Q739 101 610 143L677 180H1100Z"/>
    </svg>`;
    return `<svg viewBox="0 0 1100 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="bpSky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".52" stop-color="${haze}"/></linearGradient>
        <radialGradient id="bpHalo"><stop stop-color="${light}"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient>
        <linearGradient id="bpRiver" x2=".1" y2="1"><stop stop-color="${light}"/><stop offset="1" stop-color="${hill}"/></linearGradient>
      </defs>
      <path fill="url(#bpSky)" d="M0 0h1100v180H0z"/>
      <g fill="${light}">${night?stars:''}<circle cx="586" cy="${y}" r="83" fill="url(#bpHalo)" opacity=".67"/>
        <circle cx="586" cy="${y}" r="${night?16:22}"/></g>
      <path opacity=".49" fill="${light}" d="M260 39l110-6 33-7 39 2 20 6 86 3ZM598 48l70-5 43-11 18 3 50 2 61 11Z"/>
      ${path(far,'M0 60L150 30 225 50 312 12 356 46 398 38 425 18 447 28 463 27 495 55 510 51 554 77 599 67 641 35 662 39 735 4 778 34 802 30 890 53 942 18 1100 56V180H0Z')}
      <g fill="${light}" opacity=".62"><path d="M373 42l25-4 27-20 22 10 16-1 32 28-36-21-14 3-20-13-14 16 4-10ZM599 67l42-32 21 4 73-35-36 28 7-10-44 26-19-8Z"/></g>
      ${path(hill,'M0 5L181 63 267 19 312 66 346 60 377 73 445 56 491 76 520 75 566 93 664 64 687 68 780 36 879 79 1100 16V180H0Z')}
      ${ridge(hill,0,220,5,x=>99-45*Math.abs(Math.sin((x-563)/135)),16)}
      <g class="bp-mist" opacity=".46" fill="${haze}"><path d="M280 79Q440 74 554 93L760 70Q658 112 516 107ZM360 66Q414 63 461 77Z"/></g>
      ${ridge(wood,0,185,6,x=>114-45*Math.abs(Math.sin((x-547)/162)),28)}
      ${path(wood,'M0 82L312 67Q461 82 543 105Q610 98 793 65L1100 90V180H0Z')}
      <path fill="url(#bpRiver)" d="M495 103h125q-75 6-38 13t-19 20q-42 8 98 44H408q13-34 114-47t-5-17q-47-5 16-9Z"/>
      <path fill="${light}" d="M529 112h45l-35 2ZM559 122h33l-21 2ZM522 141h38l-30 2ZM185 75h17l-4 43h-15z"/>
      <g class="bp-rays" fill="${light}" opacity=".16"><path d="M568 30L370 145H260ZM577 34L420 144H396ZM593 38l-4 104h-39Z"/></g>
      ${path(deep,'M0 89Q281 79 373 114L465 134 405 180H0ZM1100 71Q842 92 745 112L639 124 710 180H1100Z')}
      <image width="1100" height="180" href="data:image/svg+xml,${encodeURIComponent(foreground)}"/>
      <path class="bp-trail" d="M819 175Q624 147 719 136T704 117" fill="none" stroke="${light}" stroke-width="3" stroke-linecap="round" pathLength="1"/>
      <g class="bp-lights" fill="#fff5a2" opacity="${night ? .83 : 0}">${repeat(12,i=>'<circle cx="'+(352+i*36)+'" cy="'+(85+i*29%52)+'" r="'+(1+i%3*.55)+'"/>')}</g>
      ${snow?'<g fill="white" opacity=".8">'+stars+'</g>':''}
    </svg>`;
  }
  // Only explicit UI commits publish reactions. Rendering, sync and restore
  // can refresh the scene but never infer an accomplishment.
  const worlds={forest:{draw:valley,react:forestReaction}};
  const stage=document.createElement('div');
  stage.id='bpWorld';stage.setAttribute('aria-hidden','true');
  document.body.prepend(stage);
  const controls=document.createElement('details');
  controls.id='bpWorldSettings';
  controls.innerHTML=`<summary>Landscape & motion</summary>
    <label>Intensity<select id="bpIntensity">
      <option value="still">Still</option><option value="ambient">Ambient</option>
      <option value="living">Living</option><option value="immersive">Immersive</option>
    </select></label>
    <label>Show artwork<input id="bpArtwork" type="checkbox"></label>
    <label>Follow local time<input id="bpClock" type="checkbox"></label>
    <label>Seasonal foliage<input id="bpSeasons" type="checkbox"></label>`;
  $id('bpAppStyleStatus').before(controls);
  const fields={bpArtwork:'artwork',bpClock:'daylight',bpSeasons:'seasons'};
  controls.addEventListener('change',({target})=>{
    if(target.id==='bpIntensity')update({intensity:target.value});
    else if(own(fields,target.id))update({[fields[target.id]]:target.checked});
  });
  let key='',timer,world,visible=true,away=false,mode='still',layout=root.dataset.duo;
  const effects=new Map();
  const levels=['still','ambient','living','immersive'];
  function stop(){
    for(const effect of effects.values())effect.cancel();
    effects.clear();
  }
  function play(target,frames,duration){
    if(!target?.animate)return;
    effects.get(target)?.cancel();
    const effect=target.animate(frames,{duration,easing:'ease-out'});
    effects.set(target,effect);
    effect.onfinish=()=>{if(effects.get(target)===effect)effects.delete(target)};
  }
  function forestReaction(event){
    const layer=name=>stage.querySelector('.bp-'+name);
    if(event==='created'){
      if(state.appStyle?.feedback===false)return;
      play($id('bpQuickAdd'),[{transform:'scale(.9) rotate(-14deg)'},{transform:'scale(1.14) rotate(6deg)'},{transform:'none'}],460);
    }
    if(!visible||!key)return;
    if(event==='planned'){
      play(stage.firstElementChild,[{transform:'scale(1.14)'},{transform:'none'}],900);
    }
    if(event==='priorities'||event==='milestone'){
      play(layer('lights'),[{opacity:0},{opacity:1,transform:'translateY(-7px)',offset:.32},{opacity:0,transform:'translateY(-18px)'}],1600);
    }else if(['project','planned'].includes(event)){
      play(layer('trail'),[{strokeDasharray:'1',strokeDashoffset:1},{strokeDasharray:'1',strokeDashoffset:0}],820);
    }else if(['expand','collapse'].includes(event)){
      play(stage.firstElementChild,[{transform:'scale(1.11)'},{transform:'none'}],520);
    }else if(event!=='navigate'||mode==='immersive'){
      play(layer('rays'),[{opacity:.03},{opacity:mode==='ambient' ? .22 : .41,offset:.42},{opacity:.16}],event==='open'?1100:620);
    }
  }
  function signal(event){
    if(!world)return;
    if(event==='navigate'&&(mode==='still'||$id('brainstorm').classList.contains('active')))refreshWorld();
    document.dispatchEvent(new CustomEvent('blueprint-world',{detail:event}));
    if(mode!=='still')world.react(event);
  }
  function refreshWorld(){
    const raw=state.appStyle||{},id=root.dataset.landscape;
    if(!world&&!own(worlds,id)&&controls.hidden)return;
    world=own(worlds,id)?worlds[id]:null;
    if(controls.hidden===!!world)controls.hidden=!world;
    const chosen=levels.includes(raw.intensity)?raw.intensity:'ambient';
    $id('bpIntensity').value=chosen;
    for(const [field,pref] of Object.entries(fields))$id(field).checked=raw[pref]!==false;
    const wasStill=mode==='still';
    const paused=away||document.hidden||document.body.classList.contains('v928-notes-focus')||
      ($id('brainstorm').classList.contains('active')&&!$id('projectWorkspace').hidden&&!$id('projectNotes').hidden);
    mode=!world||paused||reduce.matches?'still':navigator.connection?.saveData&&chosen!=='still'?'ambient':chosen;
    if(!wasStill&&mode==='still')window.BlueprintCheckoff?.cancel();
    if(!world)delete root.dataset.worldMotion;
    else if(root.dataset.worldMotion!==mode)root.dataset.worldMotion=mode;
    if(mode==='still'||!visible)stop();
    clearTimeout(timer);
    const now=new Date(),hour=raw.daylight===false?9:now.getHours();
    const band=lightBands.find(([end])=>hour<end)||lightBands[0];
    const season=raw.seasons===false?'summer':['winter','spring','summer','autumn'][Math.floor((now.getMonth()+1)%12/3)];
    const next=world&&raw.artwork!==false?[id,band[1],season].join('-'):'';
    if(stage.hidden===!!next)stage.hidden=!next;
    root.toggleAttribute('data-world-art',!!next);
    if(next!==key){
      stop();key=next;
      stage.innerHTML=next?world.draw(band,season):'';
      stage.dataset.phase=band[1];stage.dataset.season=season;
    }
    if(next&&!paused&&(raw.daylight!==false||raw.seasons!==false)){
      timer=setTimeout(refreshWorld,3600000-(now.getMinutes()*60+now.getSeconds())*1000+60);
    }
  }
  // One observer per surface, never per card or render.
  if(window.IntersectionObserver)new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;stage.toggleAttribute('data-offscreen',!visible);
    if(!visible)stop();
  }).observe(stage);
  let focused=false;
  const observe=new MutationObserver(records=>{
    const next=document.body.classList.contains('v928-notes-focus');
    if(next!==focused||records.some(r=>r.attributeName==='hidden'))refreshWorld();
    focused=next;
  });
  observe.observe(document.body,{attributes:true,attributeFilter:['class']});
  for(const name of ['projectNotes','projectWorkspace'])observe.observe($id(name),{attributes:true,attributeFilter:['hidden']});
  reduce.addEventListener('change',refreshWorld);
  document.addEventListener('visibilitychange',refreshWorld);
  window.addEventListener('pagehide',()=>{away=true;refreshWorld()});
  window.addEventListener('pageshow',()=>{away=false;refreshWorld()});
  document.addEventListener('blueprint-layout',()=>{
    const next=root.dataset.duo;
    if(layout&&layout!==next)signal(next==='compact'?'collapse':'expand');
    layout=next;
  });
  window.BlueprintWorlds={signal};
  window.BlueprintAppStyle={apply,setColor};
  apply();
  signal('open');
})();
