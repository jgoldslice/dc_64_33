'use strict';
// Canvas project notes v7.6: a simple, per-project, multi-page freeform notebook.
// The old notebookText/contentBlocks and saved sketch resources are retained.
(function(){
  const pane=document.getElementById('projectNotes');
  if(!pane)return;
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const editorHtml='<div id="v76Editor" class="v76-notebook-ui">'+
    '<div class="v76-page-controls"><label for="v76PageSelect" class="v76-sr">Note page</label><select id="v76PageSelect" aria-label="Select note page"></select>'+
    '<button type="button" id="v76NewPage" class="secondary-button">+ Page</button>'+
    '<button type="button" id="v76PageMore" class="v76-icon" aria-label="Page options" aria-expanded="false" aria-controls="v76PageMenu" title="Page options">•••</button>'+
    '<div id="v76PageMenu" class="v76-page-menu" hidden><button type="button" id="v76RenamePage">Rename page</button>'+
    '<button type="button" id="v76PaperAppearance">Paper appearance</button>'+
    '<button type="button" id="v76DeletePage">Delete page</button>'+ 
    '<button type="button" id="v947SavePageImage">Save image to Library</button></div></div>'+
    '<p id="v76BrowserInkNotice" class="muted small" role="status" hidden>iPad handwriting is preserved in this backup. Open in the iOS app to view or edit it.</p>'+
    '<div class="v76-toolbar" role="toolbar" aria-label="Notebook tools">'+
      '<div class="v93-layout-tools"><button type="button" id="v93TogglePageRail" aria-label="Expand notes, hide Pages panel" title="Expand notes" aria-pressed="false">'+
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5"/><path d="M9 9h6v6H9z"/></svg></button></div>'+
      '<div class="v79-tool-group" role="group" aria-label="Text"><div class="v79-tool-buttons">'+
        '<button type="button" data-v76-mode="text" class="v812-textbox-button" aria-label="Textbox: tap the page to insert a text box" aria-pressed="false" title="Insert textbox">'+
          '<svg class="v79-tool-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="19" height="16" rx="2.5"/><path d="M7 9h10M12 9v7"/></svg></button>'+
        '<button type="button" data-v76-format="insertUnorderedList" aria-label="Add or remove bullet list" title="Bullet list">'+
          '<svg class="v79-tool-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><g fill="var(--secondary)" stroke="none"><circle cx="5" cy="6" r="1.3"/><circle cx="5" cy="12" r="1.3"/><circle cx="5" cy="18" r="1.3"/></g><path d="M9.5 6h9.5M9.5 12h9.5M9.5 18h9.5"/></svg>'+
        '</button><select id="v80TextSize" class="v80-text-size" aria-label="Text size" title="Text size">'+
          '<option value="small">Small</option><option value="medium" selected>Medium</option><option value="large">Large</option>'+
        '</select></div></div>'+
      '<div class="v79-tool-group" role="group" aria-label="Pen"><div class="v79-tool-buttons">'+
        '<button type="button" data-v76-mode="pen" aria-label="Draw; tap again to stop drawing" aria-pressed="false" title="Draw"><svg class="v79-tool-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4.2 19.7 1.5-5.3L16.2 3.9a2.1 2.1 0 0 1 3 3L8.7 17.4l-4.5 2.3Z"/><path d="m14.2 5.9 3.9 3.9"/></svg></button>'+
        '<button type="button" data-v76-mode="erase" aria-label="Erase drawing strokes; tap again to stop erasing" aria-pressed="false" title="Eraser">'+
          '<svg class="v79-tool-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 13.5 13.3 4.7a2.1 2.1 0 0 1 3 0l3 3a2.1 2.1 0 0 1 0 3l-8.8 8.8a2.1 2.1 0 0 1-3 0l-3-3a2.1 2.1 0 0 1 0-3Z"/><path d="m9 9.1 5.9 5.9"/></svg></button>'+
        '<button type="button" id="v818InkColor" class="v818-color-trigger" aria-label="Pen color: Black" aria-expanded="false" aria-haspopup="true" aria-controls="v818InkPalette" title="Choose drawing color"><span id="v818ColorPreview" class="v818-color-preview" aria-hidden="true"></span><span class="v818-color-chevron" aria-hidden="true">⌄</span></button>'+
        '<button type="button" id="v76UndoInk" aria-label="Undo last drawing stroke" title="Undo drawing"><svg class="v79-tool-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5-5 5 5 5"/><path d="M4.5 10h10a6 6 0 1 1-5.7 8"/></svg></button>'+
      '</div></div>'+
      '<div class="v79-tool-group" role="group" aria-label="Misc"><div class="v79-tool-buttons">'+
        '<button type="button" id="v76AddImage" aria-label="Insert picture" title="Insert picture">'+
          '<svg class="v79-tool-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></svg></button>'+
      '</div></div>'+
      '<div class="v79-tool-group" role="group" aria-label="Save drawing"><div class="v79-tool-buttons"><button type="button" id="v819SaveSketch" aria-label="Add drawing to project library" title="Save drawing to Library">Save sketch</button></div></div>'+
      '<div class="v79-tool-group v815-zoom-tools" role="group" aria-label="Notebook zoom">'+
        '<div class="v79-tool-buttons">'+
          '<button type="button" id="v815ZoomOut" aria-label="Zoom out" title="Zoom out">−</button>'+
          '<button type="button" id="v815ZoomReset" aria-label="Reset note zoom to 100 percent" title="Reset zoom to 100%">100%</button>'+
          '<button type="button" id="v815ZoomIn" aria-label="Zoom in" title="Zoom in">+</button>'+
        '</div></div>'+
    '</div><div class="v811-note-body"><aside class="v811-page-rail" aria-label="Notebook pages"><div class="v811-pages-heading"><strong>Pages</strong><button type="button" id="v811NewPage" aria-label="Add note page" title="Add page">+</button></div><div id="v811PageList" class="v811-page-list"></div></aside><div id="v815ZoomViewport" class="v76-page-wrap"><div id="v815ZoomStage" class="v815-zoom-stage"><div id="v76Surface" class="v76-page-surface" aria-label="Freeform notebook page"><svg id="v76Ink" xmlns="http://www.w3.org/2000/svg"></svg></div></div></div></div>'+
    '<input type="file" id="v76ImageInput" accept="image/*" hidden></div>';
  pane.insertAdjacentHTML('beforeend',editorHtml);
  const root=document.getElementById('v76Editor'),surface=document.getElementById('v76Surface'),ink=document.getElementById('v76Ink');
  // The paper's appearance is independent of surrounding world/card colors.
  // Only an explicit override is persisted; switching device appearance never saves a note.
  const noteSystemMode=window.matchMedia('(prefers-color-scheme: dark)');
  const paperModes=['auto','light','dark','custom'];
  const noteMode=page=>paperModes.includes(page?.paperAppearance)?page.paperAppearance:'auto';
  const validPaperColor=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
  const isDarkPaper=color=>{
    const components=color.slice(1).match(/../g).map(hex=>{
      const v=parseInt(hex,16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
    });
    return .2126*components[0]+.7152*components[1]+.0722*components[2]<.179;
  };
  let nativePaperSupported=null;
  function applyNoteAppearance(page=current()?.page){
    let mode=noteMode(page);
    // Old native builds already adapt ink to iOS but cannot override their trait.
    if(nativePaperSupported===false)mode='auto';
    // Legacy raster handwriting previews have no editable ink colors. Keep
    // their paper light instead of applying a destructive/unreliable inversion.
    if(page?.blueprintBrowserInk)mode='light';
    const color=mode==='custom'&&validPaperColor(page?.paperColor)?page.paperColor:
      (mode==='dark'||((mode==='auto'||mode==='custom')&&noteSystemMode.matches)?'#171b22':'#ffffff');
    const appearance=isDarkPaper(color)?'dark':'light';
    if(root.dataset.noteAppearance===appearance&&root.dataset.noteMode===mode&&root.style.getPropertyValue('--note-paper')===color)return;
    root.dataset.noteAppearance=appearance;root.dataset.noteMode=mode;
    root.style.setProperty('--note-paper',color);
    refreshInkColor();
    window.dispatchEvent(new Event('blueprint:notes-appearance-change'));
  }
  function noteAppearance(){
    return {paperAppearance:root.dataset.noteAppearance||'light',paperMode:root.dataset.noteMode||'auto',
      paperColor:root.style.getPropertyValue('--note-paper')||'#ffffff'};
  }
  const neutralInk=color=>!color||/^(#111111|#000000|#000|black|#ffffff|#fff|white)$/i.test(color);
  const pageList=document.getElementById('v811PageList');
  const pageRows=new Map();
  const zoomViewport=document.getElementById('v815ZoomViewport');
  const zoomStage=document.getElementById('v815ZoomStage');
  const zoomOutButton=document.getElementById('v815ZoomOut');
  const zoomInButton=document.getElementById('v815ZoomIn');
  const zoomResetButton=document.getElementById('v815ZoomReset');
  const pageSelect=document.getElementById('v76PageSelect');
  const textSizeSelect=document.getElementById('v80TextSize');
  // A split Textbox control: tap T to place a text box, or the small chevron
  // to choose its size. The original select/event handler is retained and
  // moved to an unclipped body popover rather than keeping a wide selector
  // in the horizontally scrolling Notes toolbar.
  const textboxButton=root.querySelector('.v812-textbox-button');
  const textTool=document.createElement('span');
  textTool.className='v938-text-tool';
  textboxButton.before(textTool);
  textTool.append(textboxButton);
  const textSizeTrigger=document.createElement('button');
  textSizeTrigger.type='button';
  textSizeTrigger.id='v938TextSizeTrigger';
  textSizeTrigger.className='v938-text-size-trigger';
  textSizeTrigger.setAttribute('aria-label','Choose text box font size');
  textSizeTrigger.setAttribute('aria-haspopup','dialog');
  textSizeTrigger.setAttribute('aria-controls','v938TextSizeMenu');
  textSizeTrigger.setAttribute('aria-expanded','false');
  textSizeTrigger.title='Text size';
  textSizeTrigger.textContent='A';
  textTool.append(textSizeTrigger);
  const textSizeMenu=document.createElement('div');
  textSizeMenu.id='v938TextSizeMenu';
  textSizeMenu.className='v938-text-size-menu';
  textSizeMenu.setAttribute('role','dialog');
  textSizeMenu.setAttribute('aria-label','Text box size');
  textSizeMenu.hidden=true;
  const textSizeLabel=document.createElement('span');
  textSizeLabel.className='v938-text-size-caption';
  textSizeLabel.textContent='Font size';
  // Do not focus a native <select> inside a custom popover: iPadOS opens
  // its own picker over ours. Keep the select as the existing save/model API.
  textSizeSelect.hidden=true;
  textSizeSelect.tabIndex=-1;
  textSizeSelect.setAttribute('aria-hidden','true');
  const textSizeChoices=document.createElement('div');
  textSizeChoices.className='v938-text-size-choices';
  textSizeChoices.setAttribute('role','group');
  textSizeChoices.setAttribute('aria-label','Font size');
  const sizeButtons=['small','medium','large'].map(size=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=size.charAt(0).toUpperCase()+size.slice(1);
    button.dataset.v938Size=size;
    button.setAttribute('aria-pressed','false');
    button.addEventListener('click',()=>{
      textSizeSelect.value=size;
      textSizeSelect.dispatchEvent(new Event('change',{bubbles:true}));
      hideTextSizeMenu(true);
    });
    textSizeChoices.append(button);
    return button;
  });
  textSizeMenu.append(textSizeLabel,textSizeChoices,textSizeSelect);
  document.body.append(textSizeMenu);
  function hideTextSizeMenu(restoreFocus=false){
    if(textSizeMenu.hidden)return;
    textSizeMenu.hidden=true;
    textSizeTrigger.setAttribute('aria-expanded','false');
    if(restoreFocus)textSizeTrigger.focus({preventScroll:true});
  }
  function toggleTextSizeMenu(){
    if(!textSizeMenu.hidden){hideTextSizeMenu(true);return;}
    const rect=textSizeTrigger.getBoundingClientRect();
    const width=184,estimatedHeight=195;
    const left=Math.max(8,Math.min(innerWidth-width-8,rect.left-125));
    const top=rect.bottom+8+estimatedHeight>innerHeight
      ?Math.max(8,rect.top-estimatedHeight-8):rect.bottom+8;
    textSizeMenu.style.left=Math.round(left)+'px';
    textSizeMenu.style.top=Math.round(top)+'px';
    textSizeMenu.hidden=false;
    textSizeTrigger.setAttribute('aria-expanded','true');
    sizeButtons.forEach(button=>button.setAttribute('aria-pressed',
      String(button.dataset.v938Size===textSizeSelect.value)));
    (sizeButtons.find(button=>button.dataset.v938Size===textSizeSelect.value)||sizeButtons[1])
      .focus({preventScroll:true});
  }
  textSizeTrigger.addEventListener('click',toggleTextSizeMenu);
  // The primary T action must still select text placement in one tap.
  textboxButton.addEventListener('click',()=>hideTextSizeMenu());
  // Size buttons close the custom menu after the original change/persist handler.
  document.addEventListener('pointerdown',event=>{
    if(!textSizeMenu.hidden&&!textSizeMenu.contains(event.target)&&
       !textTool.contains(event.target))hideTextSizeMenu();
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!textSizeMenu.hidden){
      event.preventDefault();hideTextSizeMenu(true);
    }
  });
  window.addEventListener('resize',()=>hideTextSizeMenu());
  document.addEventListener('scroll',()=>hideTextSizeMenu(),true);
  const validSizes=new Set(['small','medium','large']);
  const sizeName=value=>validSizes.has(value)?value:'medium';
  // Retain original stored stroke colors. Neutral ink adapts only at render time.
  const inkColors=[
    {name:'White',hex:'#ffffff'}, {name:'Black',hex:'#111111'},
    {name:'Red',hex:'#d73537'}, {name:'Yellow',hex:'#e5b900'},
    {name:'Blue',hex:'#2362dd'}, {name:'Green',hex:'#16834b'}
  ];
  const colorButton=document.getElementById('v818InkColor');
  const colorPreview=document.getElementById('v818ColorPreview');
  const colorPalette=document.createElement('div');
  colorPalette.id='v818InkPalette';
  colorPalette.className='v818-ink-palette';
  colorPalette.setAttribute('role','group');
  colorPalette.setAttribute('aria-label','Drawing colors');
  colorPalette.hidden=true;
  colorPalette.innerHTML='<div class="v818-palette-caption">Pen color</div>'+
    '<div class="v818-palette-colors">'+inkColors.map(item=>
      '<button type="button" data-ink-color="'+item.hex+'" aria-label="'+item.name+
      '" aria-pressed="false" title="'+item.name+'" style="--ink-swatch:'+item.hex+
      '"><span aria-hidden="true"></span></button>').join('')+'</div>';
  // A body-level popover is not clipped by the horizontally scrolling toolbar.
  document.body.append(colorPalette);
  let selectedInkColor='#111111';
  try{
    const remembered=localStorage.getItem('canvas:penColor');
    if(inkColors.some(item=>item.hex===remembered))selectedInkColor=remembered;
  }catch(_){}
  function refreshInkColor(){
    const current=inkColors.find(item=>item.hex===selectedInkColor)||inkColors[1];
    colorPreview.style.background=neutralInk(current.hex)&&root.dataset.noteAppearance==='dark'?'#f4f5f7':neutralInk(current.hex)?'#111111':current.hex;
    colorButton.setAttribute('aria-label','Pen color: '+current.name);
    colorButton.title='Pen color: '+current.name;
    colorPalette.querySelectorAll('[data-ink-color]').forEach(button=>
      button.setAttribute('aria-pressed',String(button.dataset.inkColor===selectedInkColor)));
  }
  function toggleInkPalette(open){
    colorPalette.hidden=!open;
    colorButton.setAttribute('aria-expanded',String(open));
    if(!open)return;
    const rect=colorButton.getBoundingClientRect();
    const width=250, gap=8;
    colorPalette.style.left=Math.max(10,Math.min(window.innerWidth-width-10,rect.left))+'px';
    const height=98;
    colorPalette.style.top=(rect.bottom+gap+height>window.innerHeight
      ?Math.max(10,rect.top-height-gap):rect.bottom+gap)+'px';
  }
  colorButton.addEventListener('click',()=>toggleInkPalette(colorPalette.hidden));
  colorPalette.addEventListener('click',event=>{
    const button=event.target.closest('[data-ink-color]');
    if(!button)return;
    selectedInkColor=button.dataset.inkColor;
    try{localStorage.setItem('canvas:penColor',selectedInkColor);}catch(_){}
    refreshInkColor();
    toggleInkPalette(false);
    applyMode('pen');
    colorButton.focus({preventScroll:true});
  });
  document.addEventListener('pointerdown',event=>{
    if(!colorPalette.hidden && !colorPalette.contains(event.target) &&
       !colorButton.contains(event.target))toggleInkPalette(false);
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!colorPalette.hidden){
      toggleInkPalette(false);colorButton.focus({preventScroll:true});
    }
  });
  window.addEventListener('resize',()=>{if(!colorPalette.hidden)toggleInkPalette(false);});
  refreshInkColor();
  // These remain in the DOM for backwards compatibility, but are no longer the UI.
  for(const id of ['projectNotebook','v74Blocks','v74BlockImage','projectNotesList']){
    const el=document.getElementById(id);if(el)el.hidden=true;
  }
  const oldToolbar=pane.querySelector('.v74-block-toolbar');if(oldToolbar)oldToolbar.hidden=true;
  const sketchTab=document.querySelector('[data-project-tab="sketch"]');if(sketchTab)sketchTab.hidden=true;
  const todoTab=document.querySelector('[data-project-tab="actions"]');if(todoTab)todoTab.textContent='To-Do';
  const todoHeading=document.querySelector('#projectActions h2');if(todoHeading)todoHeading.textContent='To-Do';
  const todoInput=document.getElementById('projectActionInput');if(todoInput){todoInput.placeholder='Add a to-do...';todoInput.setAttribute('aria-label','New project to-do');}
  let mode='select',lastKey='',lastProjectRef=null,lastPageRef=null,selectedText=null,selectedItemId=null;
  // Notebook zoom is a viewing preference, NOT a data transformation.
  let noteZoom=1,activePinch=null,suppressPageClickUntil=0;
  const ZOOM_MIN=.5,ZOOM_MAX=5;
  const ZOOM_STEPS=[.5,.75,1,1.25,1.5,1.75,2,2.5,3,4,5];
  const newId=()=>v6Id();
  function plainHTML(txt){return esc(txt).replace(/\r\n?/g,'\n').replace(/\n/g,'<br>');}
  function cleanHTML(html){
    const tmp=document.createElement('template');tmp.innerHTML=String(html||'');
    const allowed=new Set(['B','STRONG','I','EM','UL','LI','DIV','P','BR','SPAN']);
    function traverse(node){
      if(node.nodeType===3)return esc(node.textContent);
      if(node.nodeType!==1)return '';
      const inner=[...node.childNodes].map(traverse).join('');
      if(node.tagName==='BR')return '<br>';
      if(!allowed.has(node.tagName))return inner;
      return '<'+node.tagName.toLowerCase()+'>'+inner+'</'+node.tagName.toLowerCase()+'>';
    }
    return [...tmp.content.childNodes].map(traverse).join('');
  }
  function initializePages(p){
    if(Array.isArray(p.notePages)&&p.notePages.length){
      if(!p.notePages.some(pg=>String(pg.id)===String(p.activeNotePageId)))p.activeNotePageId=p.notePages[0].id;
      return;
    }
    let y=22,objects=[];
    const addText=(html,width=360)=>{
      objects.push({id:newId(),type:'text',x:14,y,width,html});y+=Math.max(100,Math.ceil(html.replace(/<[^>]*>/g,'').length/34)*33+45);
    };
    if(String(p.notebookText||'').trim())addText(plainHTML(p.notebookText));
    for(const b of p.contentBlocks||[]){
      if(b.type==='image'&&b.key){objects.push({id:newId(),type:'image',x:14,y,width:250,key:b.key,alt:b.text||'Note image'});y+=230;}
      else if(b.text){
        const prefix=b.type==='heading'?'<b>':'',suffix=b.type==='heading'?'</b>':'';
        const content=(b.type==='checklist'?(b.checked?'☑ ':'☐ '):'')+b.text;
        addText(prefix+plainHTML(content)+suffix);
      }
    }
    if(!objects.length)addText('');
    const page={id:newId(),title:'Page 1',height:Math.max(740,y+200),objects,strokes:[]};
    p.notePages=[page];p.activeNotePageId=page.id;
    save(); // The older notebook fields remain as a separate recovery copy.
  }
  function current(){
    const p=v6Project();if(!p)return null;
    initializePages(p);
    return {p,page:p.notePages.find(pg=>String(pg.id)===String(p.activeNotePageId))||p.notePages[0]};
  }
  function syncSummary(p){
    // Keep the existing "Develop in ChatGPT" handoff useful with new note pages.
    p.notebookText=p.notePages.map(pg=>pg.title+'\n'+pg.objects.filter(o=>o.type==='text').map(o=>{
      const t=document.createElement('div');t.innerHTML=cleanHTML(o.html);return t.textContent||'';
    }).join('\n')).join('\n\n').trim();
  }
  function persist(){const x=current();if(!x)return;syncSummary(x.p);save();}
  function selectionInEditor(){
    const el=document.activeElement?.closest?.('.v76-rich');
    if(el)selectedText=el;
    return selectedText&&surface.contains(selectedText)?selectedText:null;
  }
  function applyMode(next){
    mode=next;if(next!=='select')selectBox(null);root.querySelectorAll('[data-v76-mode]').forEach(btn=>{
      const on=btn.dataset.v76Mode===next;btn.classList.toggle('v76-on',on);btn.setAttribute('aria-pressed',String(on));
    });
    surface.classList.toggle('v76-is-drawing',next==='pen'||next==='erase'||next==='lasso');
    surface.classList.toggle('v928-lasso-mode',next==='lasso');
    ink.style.pointerEvents=(next==='pen'||next==='erase'||next==='lasso')?'auto':'none';
    window.BlueprintNotesWorkspace?.onModeChange?.(next);
  }
  // v8.15: a bounded, whole-page visual zoom (50%–500%). The note's x/y,
  // dimensions, strokes and attachment keys always stay in unscaled units.
  function updateZoomControls(){
    zoomResetButton.textContent=Math.round(noteZoom*100)+'%';
    zoomResetButton.setAttribute('title','Reset note zoom to 100%');
    zoomOutButton.disabled=noteZoom<=ZOOM_MIN+.0001;
    zoomInButton.disabled=noteZoom>=ZOOM_MAX-.0001;
  }
  // Native ink can extend beyond this device's viewport. These are local
  // display bounds, not edits to the saved page or its original strokes.
  const nativeInkExtents=new Map();
  const extentKey=(projectId,pageId)=>JSON.stringify([String(projectId),String(pageId)]);
  function setNativeInkExtent(projectId,pageId,width,height){
    if(![width,height].every(value=>Number.isSafeInteger(value)&&value>=0&&value<=20000))return false;
    const key=extentKey(projectId,pageId),prior=nativeInkExtents.get(key);
    if(prior?.width===width&&prior?.height===height)return false;
    nativeInkExtents.set(key,{width,height});
    const ctx=current();
    if(String(ctx?.p?.id)===String(projectId)&&String(ctx?.page?.id)===String(pageId)){
      syncZoomLayout();window.dispatchEvent(new Event('blueprint:notes-viewport-change'));
    }
    return true;
  }
  function syncZoomLayout(){
    if(!zoomViewport.clientWidth)return; // An inactive project may be hidden.
    const ctx=current();
    // At reduced zoom, the complete visible white area must STILL be ink:
    // expand the logical sheet rather than painting unwritable margins.
    // A saved width also preserves ink placed beyond the original right edge.
    const preview=ctx?.page.blueprintBrowserInk?.preview;
    const previewExtent=value=>Number.isSafeInteger(value)&&value>0&&value<=20000?value:0;
    const nativeExtent=nativeInkExtents.get(extentKey(ctx?.p?.id,ctx?.page?.id));
    const savedWidth=Math.max(0,Number(ctx?.page.width)||0,previewExtent(preview?.width),nativeExtent?.width||0);
    const baseWidth=Math.ceil(Math.max(zoomViewport.clientWidth,savedWidth,
      zoomViewport.clientWidth/noteZoom));
    const cssMinHeight=parseFloat(getComputedStyle(surface).minHeight)||0;
    const baseHeight=Math.ceil(Math.max(740,cssMinHeight,Number(ctx?.page.height)||740,
      previewExtent(preview?.height),nativeExtent?.height||0,zoomViewport.clientHeight/Math.min(1,noteZoom)));
    const priorWidth=surface.clientWidth,priorHeight=surface.clientHeight;
    const width=baseWidth+'px',height=baseHeight+'px';
    if(surface.style.width!==width)surface.style.width=width;
    if(surface.style.height!==height)surface.style.height=height;
    zoomStage.style.width=Math.ceil(baseWidth*noteZoom)+'px';
    zoomStage.style.height=Math.ceil(baseHeight*noteZoom)+'px';
    surface.style.transform=Math.abs(noteZoom-1)<.0005?'none':'scale('+noteZoom+')';
    // Keep SVG pointer coordinates 1:1 with the logical notebook sheet.
    if(priorWidth!==surface.clientWidth||priorHeight!==surface.clientHeight){
      if(ctx&&activeStroke?.page===ctx.page){
        // Preserve the live path during a rotation/viewport resize rather
        // than rebuilding every saved stroke before the Pencil lifts.
        ink.setAttribute('viewBox','0 0 '+Math.max(1,surface.clientWidth)+' '+Math.max(1,surface.clientHeight));
      }else if(ctx)strokesView(ctx.page);
    }
  }
  function zoomAnchor(){
    const rect=zoomViewport.getBoundingClientRect();
    const left=Math.max(rect.left,0),right=Math.min(rect.right,innerWidth);
    const top=Math.max(rect.top,0),bottom=Math.min(rect.bottom,innerHeight);
    return {
      x:left<right?(left+right)/2:rect.left+rect.width/2,
      y:top<bottom?(top+bottom)/2:rect.top+Math.min(rect.height/2,200)
    };
  }
  function setNoteZoom(value,anchor){
    const next=Math.round(Math.max(ZOOM_MIN,Math.min(ZOOM_MAX,value))*1000)/1000;
    if(!Number.isFinite(next)||Math.abs(next-noteZoom)<.0005)return;
    const before=surface.getBoundingClientRect();
    const focus=anchor||zoomAnchor();
    // Preserve the local point below the pinch center or the toolbar's
    // viewport center, even if the scrolled sheet was previously zoomed.
    const x=(focus.x-before.left)/noteZoom;
    const y=(focus.y-before.top)/noteZoom;
    noteZoom=next;
    syncZoomLayout();
    updateZoomControls();
    const after=surface.getBoundingClientRect();
    zoomViewport.scrollLeft+=after.left+x*noteZoom-focus.x;
    const deltaY=after.top+y*noteZoom-focus.y;
    // Zoom is confined to the notebook window. Never scroll the entire app:
    // that felt like Safari was enlarging and shifting the whole page.
    if(Math.abs(deltaY)>1&&Number.isFinite(deltaY))zoomViewport.scrollTop+=deltaY;
  }
  function changeZoomStep(direction){
    const next=direction>0
      ?ZOOM_STEPS.find(value=>value>noteZoom+.002)
      :ZOOM_STEPS.slice().reverse().find(value=>value<noteZoom-.002);
    if(next!==undefined)setNoteZoom(next);
  }
  zoomOutButton.addEventListener('click',()=>changeZoomStep(-1));
  zoomInButton.addEventListener('click',()=>changeZoomStep(1));
  zoomResetButton.addEventListener('click',()=>setNoteZoom(1));
  // The in-page PencilKit canvas sits above this WKWebView and intercepts
  // touch events. Native Swift forwards finger navigation here so PencilKit
  // and the HTML page share ONE bounded zoom and scroll transform. The
  // editable strokes, their page-local coordinates, and backup formats do
  // not change. phase=start/change/end/cancel, scale is relative to start.
  let pencilViewportGesture=null;
  function handlePencilViewportGesture(detail){
    if(!detail||!surface.getClientRects().length)return false;
    const phase=String(detail.phase||'');
    if(phase==='end'||phase==='cancel'){
      pencilViewportGesture=null;
      suppressPageClickUntil=Date.now()+400;
      return true;
    }
    const x=Number(detail.x),y=Number(detail.y);
    if(!Number.isFinite(x)||!Number.isFinite(y))return false;
    if(phase==='start'){
      pencilViewportGesture={startZoom:noteZoom,lastX:x,lastY:y,
        pageId:String(current()?.page?.id||'')};
      cancelDrawingForPinch();
      suppressPageClickUntil=Date.now()+400;
      return true;
    }
    if(phase!=='change')return false;
    const currentPage=String(current()?.page?.id||'');
    if(!pencilViewportGesture||pencilViewportGesture.pageId!==currentPage)return false;
    // Zoom around the PREVIOUS contact center, then translate to the new
    // center. Updating both in one frame avoids cumulative finger drift.
    const old=pencilViewportGesture;
    const rawScale=Number(detail.scale);
    const scale=Number.isFinite(rawScale)&&rawScale>0?rawScale:1;
    setNoteZoom(old.startZoom*scale,{x:old.lastX,y:old.lastY});
    zoomViewport.scrollLeft-=x-old.lastX;
    zoomViewport.scrollTop-=y-old.lastY;
    old.lastX=x;old.lastY=y;
    suppressPageClickUntil=Date.now()+400;
    // ResizeObserver does not fire for CSS transform changes. Explicitly
    // signal the native overlay to realign after the zoom/pan frame.
    window.dispatchEvent(new Event('blueprint:notes-viewport-change'));
    return true;
  }
  // Ctrl/Command+wheel includes common trackpad pinch gestures on desktop.
  zoomViewport.addEventListener('wheel',e=>{
    if(!e.ctrlKey&&!e.metaKey)return;
    e.preventDefault();
    setNoteZoom(noteZoom*Math.exp(-e.deltaY*.006),{x:e.clientX,y:e.clientY});
  },{passive:false});
  function cancelDrawingForPinch(){
    // iPad fingers should navigate the page without leaving stray Pencil marks
    // or moving a selected image while a second finger joins the gesture.
    if(activeStroke){
      // A second finger ends this Pencil mark; keep it undoable.
      const pending=activeStroke;
      flushInkRender();activeStroke=null;
      pushInkUndo(pending.page,{type:'draw',id:pending.stroke.id});
      persist();
    }
    if(activeErase){
      const pending=activeErase;activeErase=null;
      pending.page.strokes=pending.originalStrokes;
      strokesView(pending.page);
      persist();
    }
    window.BlueprintNotesWorkspace?.cancelGesture?.();
    if(interaction){
      const d=interaction;interaction=null;
      for(const key of ['x','y','width','height']){
        if(d.original[key]===undefined)delete d.obj[key];
        else d.obj[key]=d.original[key];
      }
      d.box.classList.remove('v76-moving','v76-resizing');
      placeBox(d.box,d.obj);
    }
  }
  const touchDistance=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  const touchMid=(a,b)=>({x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2});
  // Apple devices identify Pencil contacts as touchType=stylus.
  // These contacts MUST never be mistaken for finger-pan or pinch input.
  const fingerTouches=e=>Array.from(e.touches||[]).filter(t=>t.touchType!=='stylus');
  const isInkMode=()=>mode==='pen'||mode==='erase'||mode==='lasso';
  let fingerPan=null;
  zoomViewport.addEventListener('touchstart',e=>{
    const fingers=fingerTouches(e);
    if(fingers.length===2){
      const d=touchDistance(fingers[0],fingers[1]);
      if(d<10)return;
      if(e.cancelable)e.preventDefault();
      fingerPan=null;
      cancelDrawingForPinch();
      activePinch={startDistance:d,startZoom:noteZoom};
      suppressPageClickUntil=Date.now()+400;
      return;
    }
    // Native scrolling is intentionally disabled under the ink SVG so that
    // the Pencil can draw. Only an ordinary FINGER may manually pan the sheet.
    if(fingers.length===1&&isInkMode()&&!activeStroke&&!activeErase&&!activePinch){
      const touch=fingers[0];
      fingerPan={id:touch.identifier,x:touch.clientX,y:touch.clientY,
        scrollLeft:zoomViewport.scrollLeft,scrollTop:zoomViewport.scrollTop};
    }
  },{passive:false});
  zoomViewport.addEventListener('touchmove',e=>{
    const fingers=fingerTouches(e);
    if(activePinch&&fingers.length===2){
      if(e.cancelable)e.preventDefault();
      setNoteZoom(activePinch.startZoom*
        touchDistance(fingers[0],fingers[1])/activePinch.startDistance,
        touchMid(fingers[0],fingers[1]));
      suppressPageClickUntil=Date.now()+400;
      return;
    }
    // Some Safari builds report Pencil contacts without touchType.
    // A live pen stroke always wins over a pending finger-pan candidate.
    if(activeStroke||activeErase){fingerPan=null;return;}
    if(!fingerPan||fingers.length!==1||!isInkMode())return;
    const touch=fingers[0];
    if(touch.identifier!==fingerPan.id)return;
    if(e.cancelable)e.preventDefault();
    zoomViewport.scrollLeft=fingerPan.scrollLeft+fingerPan.x-touch.clientX;
    zoomViewport.scrollTop=fingerPan.scrollTop+fingerPan.y-touch.clientY;
    suppressPageClickUntil=Date.now()+400;
  },{passive:false});
  function endPinch(e){
    const fingers=fingerTouches(e);
    if(fingers.length<2&&activePinch){
      activePinch=null;
      suppressPageClickUntil=Date.now()+400;
    }
    if(!fingers.length||fingers.length!==1||fingers[0].identifier!==fingerPan?.id)
      fingerPan=null;
  }
  zoomViewport.addEventListener('touchend',endPinch,{passive:true});
  zoomViewport.addEventListener('touchcancel',endPinch,{passive:true});
  // iPad Safari exposes GestureEvents on some builds. Prevent its native page
  // magnification inside the notebook and use the same bounded zoom.
  let safariGesture=null;
  zoomViewport.addEventListener('gesturestart',e=>{
    e.preventDefault();
    if(!activePinch)cancelDrawingForPinch();
    safariGesture={zoom:noteZoom};
    suppressPageClickUntil=Date.now()+400;
  },{passive:false});
  zoomViewport.addEventListener('gesturechange',e=>{
    if(!safariGesture)return;
    e.preventDefault();
    if(!activePinch)setNoteZoom(safariGesture.zoom*e.scale,{x:e.clientX,y:e.clientY});
    suppressPageClickUntil=Date.now()+400;
  },{passive:false});
  zoomViewport.addEventListener('gestureend',e=>{
    e.preventDefault();safariGesture=null;
    suppressPageClickUntil=Date.now()+400;
  },{passive:false});
  // Safari can dispatch native gesture events at the document capture phase
  // before the note's normal event handlers run. Constrain browser pinch to
  // the notebook only, leaving browser zoom outside the notebook untouched.
  document.addEventListener('gesturestart',e=>{
    if(zoomViewport.contains(e.target)&&e.cancelable)e.preventDefault();
  },{capture:true,passive:false});
  document.addEventListener('gesturechange',e=>{
    if(zoomViewport.contains(e.target)&&e.cancelable)e.preventDefault();
  },{capture:true,passive:false});
  // Page content or container dimensions may change after text editing,
  // rotation, Stage Manager resizing, or an iPad split-screen transition.
  if(typeof ResizeObserver==='function'){
    const observer=new ResizeObserver(()=>syncZoomLayout());
    observer.observe(zoomViewport);
    observer.observe(surface);
  }
  updateZoomControls();
  const pageRailToggle=document.getElementById('v93TogglePageRail');
  pageRailToggle.addEventListener('click',()=>{
    const expanded=root.classList.toggle('v93-notes-expanded');
    pageRailToggle.setAttribute('aria-pressed',String(expanded));
    pageRailToggle.setAttribute('aria-label',
      expanded?'Show Pages panel':'Expand notes, hide Pages panel');
    pageRailToggle.title=expanded?'Show Pages':'Expand notes';
    requestAnimationFrame(syncZoomLayout);
  });

  // Quadratic mid-point curves make Pencil handwriting fluid without
  // rewriting its saved raw points (which erasing, backups and undo use).
  function smoothInkPath(points){
    if(!points?.length)return '';
    const first=points[0],last=points[points.length-1];
    let path='M'+first.x+' '+first.y;
    if(points.length===1 || (points.length===2&&
      Math.hypot(last.x-first.x,last.y-first.y)<.01)){
      // A tiny capped segment renders a tap as a visible round dot.
      return path+' l0.01 0';
    }
    if(points.length===2)return path+' L'+last.x+' '+last.y;
    for(let i=1;i<points.length-1;i++){
      const p=points[i],n=points[i+1];
      path+=' Q'+p.x+' '+p.y+' '+((p.x+n.x)/2)+' '+((p.y+n.y)/2);
    }
    return path+' Q'+last.x+' '+last.y+' '+last.x+' '+last.y;
  }
  // Older strokes with {x,y} remain unmodified. Pencil contact points may
  // carry p in [0,1], rendered as a filled SVG ribbon with rounded endpoints.
  function variableInkPath(stroke){
    const points=stroke.points||[];
    if(!points.length)return '';
    const width=(Number(stroke.width)||2.5);
    const readPressure=p=>{
      const n=Number(p?.p);
      return Number.isFinite(n)?Math.max(0,Math.min(1,n)):.5;
    };
    const radius=p=>width*(.5+readPressure(p))/2;
    const first=points[0],last=points.at(-1);
    if(points.length===1||points.every(p=>Math.hypot(p.x-first.x,p.y-first.y)<.01)){
      const r=radius(first);
      return 'M'+(first.x-r)+' '+first.y+' a'+r+' '+r+' 0 1 0 '+2*r+' 0 a'+r+' '+r+' 0 1 0 '+(-2*r)+' 0 Z';
    }
    const left=[],right=[],tangents=[];
    for(let i=0;i<points.length;i++){
      let lo=i-1,hi=i+1;
      while(lo>=0&&Math.hypot(points[i].x-points[lo].x,points[i].y-points[lo].y)<.01)lo--;
      while(hi<points.length&&Math.hypot(points[hi].x-points[i].x,points[hi].y-points[i].y)<.01)hi++;
      const a=points[Math.max(0,lo)],b=points[Math.min(points.length-1,hi)];
      const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
      const tx=dx/len,ty=dy/len,nx=-ty,ny=tx;
      const before=points[Math.max(0,i-1)],after=points[Math.min(points.length-1,i+1)];
      const p=(readPressure(before)+2*readPressure(points[i])+readPressure(after))/4;
      const r=width*(.5+Math.max(0,Math.min(1,p)))/2;
      left.push({x:points[i].x+nx*r,y:points[i].y+ny*r});
      right.push({x:points[i].x-nx*r,y:points[i].y-ny*r});
      tangents.push({x:tx,y:ty});
    }
    function trace(pts){
      let d='M'+pts[0].x+' '+pts[0].y;
      for(let i=1;i<pts.length-1;i++){
        const p=pts[i],n=pts[i+1];
        d+=' Q'+p.x+' '+p.y+' '+((p.x+n.x)/2)+' '+((p.y+n.y)/2);
      }
      const p=pts.at(-1);
      return d+' Q'+p.x+' '+p.y+' '+p.x+' '+p.y;
    }
    const endRadius=radius(last),startRadius=radius(first);
    let d=trace(left);
    d+=' Q'+(last.x+tangents.at(-1).x*endRadius)+' '+(last.y+tangents.at(-1).y*endRadius)+
       ' '+right.at(-1).x+' '+right.at(-1).y;
    const back=right.slice().reverse();
    for(let i=1;i<back.length-1;i++){
      const p=back[i],n=back[i+1];
      d+=' Q'+p.x+' '+p.y+' '+((p.x+n.x)/2)+' '+((p.y+n.y)/2);
    }
    d+=' Q'+back.at(-1).x+' '+back.at(-1).y+' '+back.at(-1).x+' '+back.at(-1).y;
    d+=' Q'+(first.x-tangents[0].x*startRadius)+' '+(first.y-tangents[0].y*startRadius)+
       ' '+left[0].x+' '+left[0].y+' Z';
    return d;
  }
  const pressureStroke=stroke=>(stroke.points||[]).some(p=>typeof p.p==='number');
  const strokePath=stroke=>pressureStroke(stroke)?variableInkPath(stroke):smoothInkPath(stroke.points||[]);
  function inkSample(e,last,penContact=false,inverseMatrix=null){
    const point=inkPosition(e,inverseMatrix);
    if(e.pointerType==='pen'||penContact){
      const pressure=Number(e.pressure);
      // At lift-off iOS reports 0: retain the final contact pressure.
      point.p=Math.round((Number.isFinite(pressure)&&pressure>.01?
        Math.min(1,pressure):(last?.p??.5))*1000)/1000;
    }
    return point;
  }
  function makeInkElement(stroke){
    const el=document.createElementNS('http://www.w3.org/2000/svg','path');
    el.classList.add('v818-ink-stroke');
    if(neutralInk(stroke.color))el.classList.add('v1001-neutral-ink');
    el.setAttribute('d',strokePath(stroke));
    el.setAttribute('fill',pressureStroke(stroke)?(stroke.color||'#111111'):'none');
    el.setAttribute('stroke',pressureStroke(stroke)?'none':(stroke.color||'#111111'));
    el.setAttribute('stroke-width',String(stroke.width||2.5));
    el.setAttribute('stroke-linecap','round');
    el.setAttribute('stroke-linejoin','round');
    return el;
  }
  function strokesView(page){
    ink.replaceChildren();
    // Match the displayed sheet, including iPad sizing and notebook zoom.
    ink.setAttribute('preserveAspectRatio','none');
    ink.setAttribute('viewBox','0 0 '+Math.max(1,surface.clientWidth)+' '+Math.max(1,surface.clientHeight));
    for(const stroke of page.strokes||[])ink.append(makeInkElement(stroke));
    window.BlueprintNotesWorkspace?.onInkRedraw?.(page);
  }
  function visibleWidth(item){
    // Responsive fallback is temporary: moving an object never alters its saved width.
    return Math.min(Math.max(135,Number(item.width)||250),Math.max(135,surface.clientWidth-18));
  }
  function placeBox(el,item){
    const width=visibleWidth(item);
    const maxX=Math.max(0,surface.clientWidth-width-8);
    el.style.left=Math.min(Math.max(0,Number(item.x)||0),maxX)+'px';
    el.style.top=Math.max(0,Number(item.y)||0)+'px';
    el.style.width=width+'px';
    const height=Number(item.height);
    const sized=Number.isFinite(height)&&height>=52;
    el.style.height=sized?height+'px':'';
    el.dataset.v811Sized=String(sized);
    el.classList.toggle('v811-near-top',(Number(item.y)||0)<62);
    // Keep existing images in their natural aspect ratio until explicitly resized.
  }
  function selectBox(id){
    selectedItemId=id==null?null:String(id);
    for(const box of surface.querySelectorAll('.v76-item')){
      const selected=box.dataset.v76Item===selectedItemId;
      box.classList.toggle('v811-selected',selected);
      box.setAttribute('aria-selected',String(selected));
      if(!selected){
        const rich=box.querySelector('.v76-rich');
        if(rich){rich.contentEditable='false';box.classList.remove('v811-editing');}
      }
    }
  }
  function enterTextEdit(box,point){
    if(!box?.classList.contains('v76-text'))return;
    selectBox(box.dataset.v76Item);
    box.classList.add('v811-editing');
    const rich=box.querySelector('.v76-rich');
    if(!rich)return;
    rich.contentEditable='true';
    rich.focus({preventScroll:true});
    selectedText=rich;
    const ctx=current(),obj=ctx?.page.objects.find(o=>String(o.id)===String(box.dataset.v76Item));
    if(obj)textSizeSelect.value=sizeName(obj.fontSize);
    if(point){
      const range=document.caretRangeFromPoint?.(point.x,point.y);
      if(range&&rich.contains(range.startContainer)){
        const selection=window.getSelection();
        selection?.removeAllRanges();selection?.addRange(range);
      }
    }
  }
  function addRenderedObject(item,p,page){
    const box=document.createElement('div');
    box.className='v76-item v76-'+item.type;
    box.dataset.v76Item=item.id;
    box.setAttribute('role','group');
    box.setAttribute('aria-label',item.type==='image'?'Notebook picture':'Notebook text');
    box.setAttribute('aria-selected','false');
    placeBox(box,item);
    if(item.type==='text'){
      const el=document.createElement('div');
      el.className='v76-rich';
      el.dataset.v76Text=item.id;
      el.contentEditable='false';
      el.spellcheck=true;el.setAttribute('role','textbox');
      el.setAttribute('aria-label','Editable note text');
      el.dataset.fontSize=sizeName(item.fontSize);
      el.innerHTML=cleanHTML(item.html);
      el.addEventListener('focus',()=>{
        selectedText=el;
        textSizeSelect.value=sizeName(item.fontSize);
        applyMode('select');
      });
      box.append(el);
    }else if(item.type==='image'){
      const img=document.createElement('img');
      img.className='v76-photo';
      img.alt=item.alt||'Note picture';
      img.draggable=false;
      img.dataset.v76ImageKey=item.key;
      box.append(img);
      const projectId=String(p.id),pageId=String(page.id),key=item.key;
      v6Blob('get',key).then(blob=>{
        if(!blob||String(v6Project()?.id)!==projectId||
           String(current()?.page.id)!==pageId||!box.isConnected)return;
        const url=URL.createObjectURL(blob);
        img.onload=()=>URL.revokeObjectURL(url);
        img.onerror=()=>URL.revokeObjectURL(url);
        img.src=url;
      }).catch(()=>{});
    }
    // A single tap selects; these 8 handles then resize in *both* directions.
    // The center control can move the selected item without a long-press.
    for(const edge of ['nw','n','ne','e','se','s','sw','w']){
      const handle=document.createElement('button');
      handle.type='button';
      handle.className='v811-resize-handle v811-handle-'+edge;
      handle.dataset.v811Resize=edge;
      handle.setAttribute('aria-label','Resize '+item.type+' from '+({
        nw:'top left',n:'top',ne:'top right',e:'right',
        se:'bottom right',s:'bottom',sw:'bottom left',w:'left'
      }[edge]));
      handle.title='Drag to resize';
      box.append(handle);
    }
    const move=document.createElement('button');
    move.type='button';move.className='v811-move-control';
    move.dataset.v811Move=String(item.id);
    move.title='Drag to move';move.setAttribute('aria-label','Move '+item.type);
    move.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M2 12h20M12 2l-3 3m3-3 3 3M12 22l-3-3m3 3 3-3M2 12l3-3m-3 3 3 3M22 12l-3-3m3 3-3 3"/></svg>';
    box.append(move);
    const actions=document.createElement('div');
    actions.className='v811-object-actions';
    if(item.type==='text'){
      const edit=document.createElement('button');
      edit.type='button';edit.textContent='Edit';
      edit.dataset.v811Edit=String(item.id);
      edit.setAttribute('aria-label','Edit selected note text');
      actions.append(edit);
    }
    const remove=document.createElement('button');
    remove.type='button';remove.className='v811-delete';
    remove.dataset.v76Remove=item.id;
    remove.textContent='Delete';
    remove.setAttribute('aria-label','Delete selected '+item.type);
    actions.append(remove);
    box.append(actions);
    surface.append(box);
    if(selectedItemId===String(item.id))selectBox(selectedItemId);
  }
  let inkPreviewGeneration=0,inkPreviewUrl=null;
  function renderBrowserInk(page){
    const generation=++inkPreviewGeneration;
    const notice=document.getElementById('v76BrowserInkNotice');
    surface.querySelector('[data-browser-ink-preview]')?.remove();
    if(inkPreviewUrl){URL.revokeObjectURL(inkPreviewUrl);inkPreviewUrl=null;}
    const reference=page.blueprintBrowserInk;
    notice.hidden=!reference;
    if(!reference)return;
    notice.textContent='iPad handwriting is preserved. Back up again from an updated iPad to see its preview on the web.';
    if(!reference.preview)return;
    notice.textContent='Loading iPad handwriting preview…';
    window.v74ReadBrowserInkPreview(reference.preview).then(({blob,width,height})=>{
      if(generation!==inkPreviewGeneration)return;
      const image=document.createElement('img');
      image.dataset.browserInkPreview='';
      image.alt='Read-only iPad handwriting';
      image.draggable=false;
      image.style.width=width+'px';image.style.height=height+'px';
      image.onload=()=>{if(generation===inkPreviewGeneration)
        notice.textContent='iPad handwriting is visible as a read-only preview. Edit the original in the iOS app.';};
      image.onerror=()=>{if(generation===inkPreviewGeneration){
        image.remove();notice.textContent='iPad handwriting preview could not be displayed. Original ink remains preserved.';}};
      inkPreviewUrl=URL.createObjectURL(blob);image.src=inkPreviewUrl;surface.append(image);
    }).catch(()=>{if(generation===inkPreviewGeneration)
      notice.textContent='iPad handwriting preview is unavailable. Original ink remains preserved.';});
  }
  function drawPage(p,page){
    surface.querySelectorAll('.v76-item').forEach(el=>el.remove());
    const height=Math.max(740,Number(page.height)||740);page.height=height;surface.style.height=height+'px';
    for(const item of page.objects||[])addRenderedObject(item,p,page);
    strokesView(page);
    renderBrowserInk(page);
    syncZoomLayout();
  }
  function pagePreview(page){
    let words='';
    for(const item of page.objects||[]){
      if(item.type!=='text')continue;
      const text=String(item.html||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
      if(text)words+=(words?' ':'')+text;
      if(words.length>=62)break;
    }
    return words.slice(0,62)||'No additional text';
  }
  function updatePageRow(page,active){
    const entry=pageRows.get(String(page.id));
    if(!entry)return;
    entry.row.classList.toggle('v811-current',active);
    entry.open.setAttribute('aria-current',active?'page':'false');
    entry.preview.textContent=pagePreview(page);
  }
  function renderPageList(p){
    if(!pageList)return;
    closePageMenu();
    pageList.replaceChildren();
    pageRows.clear();
    for(const page of p.notePages||[]){
      const row=document.createElement('div');
      row.className='v811-page-row';
      const open=document.createElement('button');
      open.type='button';
      open.className='v811-page-link';
      open.dataset.v811PageId=String(page.id);
      const icon=document.createElement('span');
      icon.className='v811-page-icon';icon.setAttribute('aria-hidden','true');
      icon.textContent='▤';
      const copy=document.createElement('span');copy.className='v811-page-labels';
      const title=document.createElement('strong');
      title.textContent=page.title||'Untitled page';
      const preview=document.createElement('small');
      pageRows.set(String(page.id),{row,open,preview});
      updatePageRow(page,String(page.id)===String(p.activeNotePageId));
      copy.append(title,preview);open.append(icon,copy);
      const rename=document.createElement('button');
      rename.type='button';rename.className='v811-page-rename';
      rename.dataset.v811RenameId=String(page.id);
      rename.textContent='•••';
      rename.title='Page options';
      rename.setAttribute('aria-haspopup','menu');
      rename.setAttribute('aria-expanded','false');
      rename.setAttribute('aria-label','Options for '+(page.title||'page'));
      row.append(open,rename);
      pageList.append(row);
    }
  }
  function renderPage(p,force=false,{selectionOnly=false}={}){
    initializePages(p);
    const page=p.notePages.find(pg=>String(pg.id)===String(p.activeNotePageId))||p.notePages[0];
    applyNoteAppearance(page);
    const key=String(p.id)+':'+String(page.id);
    // After a full backup import, ids may be identical even though the
    // underlying page objects (including attachment keys) have changed.
    if(!force&&key===lastKey&&page===lastPageRef)return;
    if(key!==lastKey){noteZoom=1;zoomViewport.scrollLeft=0;zoomViewport.scrollTop=0;pencilViewportGesture=null;updateZoomControls();}
    if(selectionOnly&&p===lastProjectRef&&pageRows.has(String(page.id))){
      closePageMenu();
      updatePageRow(lastPageRef,false);
      updatePageRow(page,true);
    }else{
      pageSelect.replaceChildren();
      p.notePages.forEach(pg=>{
        const opt=document.createElement('option');opt.value=pg.id;opt.textContent=pg.title;pageSelect.append(opt);
      });
      renderPageList(p);
    }
    lastKey=key;lastProjectRef=p;lastPageRef=page;selectedText=null;selectedItemId=null;
    pageSelect.value=String(page.id);
    textSizeSelect.value=sizeName(page.defaultTextSize);
    drawPage(p,page);applyMode('select');
    window.BlueprintNotesWorkspace?.onPageChange?.(p,page);
  }
  // v74 already wraps this function. Retain its existing save/import/backup behavior.
  const oldRenderNotes=v6RenderNotes;
  v6RenderNotes=function(p){oldRenderNotes(p);renderPage(p);};
  function growPage(page,needed){
    if(needed<=page.height)return;
    page.height=Math.ceil((needed+160)/180)*180;surface.style.height=page.height+'px';strokesView(page);syncZoomLayout();
  }
  function growPageWidth(page,needed){
    const available=Math.max(zoomViewport.clientWidth,Number(page.width)||0);
    if(needed<=available)return;
    page.width=Math.ceil((needed+80)/100)*100;
    syncZoomLayout();
  }
  function createText(x,y){
    const ctx=current();if(!ctx)return;
    const {page}=ctx;
    const width=Math.max(170,Math.min(360,surface.clientWidth-Math.max(0,x)-20));
    const o={id:newId(),type:'text',x:Math.max(0,Math.round(x)),y:Math.max(0,Math.round(y)),width,html:'',fontSize:sizeName(page.defaultTextSize)};
    page.objects.push(o);growPageWidth(page,x+width+30);growPage(page,y+150);persist();drawPage(ctx.p,page);
    const box=surface.querySelector('[data-v76-item="'+o.id+'"]');
    if(box)enterTextEdit(box);
    applyMode('select');
  }
  function position(e){
    const rect=surface.getBoundingClientRect();
    const sx=surface.clientWidth/Math.max(1,rect.width);
    const sy=surface.clientHeight/Math.max(1,rect.height);
    return {x:Math.round((e.clientX-rect.left)*sx),y:Math.round((e.clientY-rect.top)*sy)};
  }
  surface.addEventListener('click',e=>{
    if(Date.now()<suppressPageClickUntil)return;
    if(e.target!==surface&&e.target!==ink)return; // Existing objects never insert text.
    if(mode==='text'){
      const pt=position(e);
      createText(Math.max(8,pt.x-10),Math.max(8,pt.y-20));
      // createText returns to Select, preventing accidental extra boxes.
    }else if(mode==='select'){
      selectBox(null);
      // Dismiss the keyboard when tapping empty paper while editing text.
      const active=document.activeElement;
      if(active?.classList?.contains('v76-rich'))active.blur();
      selectedText=null;
    }
  });
  pageSelect.addEventListener('change',()=>{
    const ctx=current();if(!ctx)return;ctx.p.activeNotePageId=pageSelect.value;persist();renderPage(ctx.p,true,{selectionOnly:true});
  });
  // The iPad page rail and compact top selector use the same page data and
  // the existing New/Rename actions, so backups and notes remain unchanged.
  document.getElementById('v811NewPage').addEventListener('click',()=>{
    document.getElementById('v76NewPage').click();
  });
  pageList.addEventListener('click',e=>{
    const button=e.target.closest('button');if(!button)return;
    if(button.dataset.v811PageId){
      const id=button.dataset.v811PageId;
      if(id===pageSelect.value)return;
      pageSelect.value=id;
      pageSelect.dispatchEvent(new Event('change',{bubbles:true}));
      return;
    }
    if(button.dataset.v811RenameId){
      showPageMenu(button,button.dataset.v811RenameId);
    }
  });

  document.getElementById('v76NewPage').addEventListener('click',()=>{
    const ctx=current();if(!ctx)return;
    let n=ctx.p.notePages.length+1;
    while(ctx.p.notePages.some(pg=>pg.title==='Page '+n))n++;
    const pg={id:newId(),title:'Page '+n,height:740,defaultTextSize:'medium',objects:[{id:newId(),type:'text',x:14,y:22,width:320,html:'',fontSize:'medium'}],strokes:[]};
    ctx.p.notePages.push(pg);ctx.p.activeNotePageId=pg.id;persist();renderPage(ctx.p,true);
  });
  const pageMore=document.getElementById('v76PageMore');
  const pageMenu=document.getElementById('v76PageMenu');
  // The Pages rail scrolls. Portaling its menu to the body prevents clipping
  // at the rail/card boundary while keeping one menu for every page.
  document.body.append(pageMenu);
  let pageMenuTarget=null,pageMenuTrigger=null;
  BlueprintSheet.menuKeyboard(pageMenu,()=>{
    const trigger=pageMenuTrigger;
    closePageMenu();
    trigger?.focus({preventScroll:true});
  });
  function closePageMenu(){
    pageMenu.hidden=true;pageMore.setAttribute('aria-expanded','false');
    pageMenuTrigger?.setAttribute('aria-expanded','false');
    pageMenuTarget=null;pageMenuTrigger=null;
  }
  function positionPageMenu(button){
    const rect=button.getBoundingClientRect();
    const margin=8;
    pageMenu.style.left='0px';pageMenu.style.top='0px';
    const width=pageMenu.offsetWidth,height=pageMenu.offsetHeight;
    const viewportWidth=window.visualViewport?.width||window.innerWidth;
    const viewportHeight=window.visualViewport?.height||window.innerHeight;
    const offsetLeft=window.visualViewport?.offsetLeft||0;
    const offsetTop=window.visualViewport?.offsetTop||0;
    const left=Math.max(offsetLeft+margin,Math.min(
      rect.right-width,offsetLeft+viewportWidth-width-margin));
    const below=rect.bottom+6;
    const above=rect.top-height-6;
    const top=below+height<=offsetTop+viewportHeight-margin?below:
      above>=offsetTop+margin?above:
      Math.max(offsetTop+margin,offsetTop+viewportHeight-height-margin);
    pageMenu.style.left=Math.round(left)+'px';
    pageMenu.style.top=Math.round(top)+'px';
  }
  function showPageMenu(button,id){
    const repeat=!pageMenu.hidden&&pageMenuTarget===String(id);
    closePageMenu();
    if(repeat)return;
    pageMenuTarget=String(id);pageMenuTrigger=button;
    pageMenu.hidden=false;
    positionPageMenu(button);
    button.setAttribute('aria-expanded','true');
    pageMenu.firstElementChild.focus({preventScroll:true});
  }
  let holdTimer,heldLink,holdStart,suppressLink;
  function clearPageHold(){
    clearTimeout(holdTimer);heldLink=null;
  }
  function openLinkOptions(link){
    const button=link.closest('.v811-page-row')?.querySelector('[data-v811-rename-id]');
    if(button && (pageMenu.hidden || pageMenuTarget!==button.dataset.v811RenameId))
      showPageMenu(button,button.dataset.v811RenameId);
  }
  pageList.addEventListener('pointerdown',event=>{
    clearPageHold();suppressLink=null;
    if(!event.isPrimary || event.button!==0)return;
    heldLink=event.target.closest('[data-v811-page-id]');
    if(!heldLink)return;
    holdStart={x:event.clientX,y:event.clientY,id:event.pointerId};
    holdTimer=setTimeout(()=>{
      if(!heldLink?.isConnected)return;
      suppressLink=heldLink;openLinkOptions(heldLink);clearPageHold();
    },520);
  });
  pageList.addEventListener('pointermove',event=>{
    if(heldLink && (event.pointerId!==holdStart.id ||
       Math.hypot(event.clientX-holdStart.x,event.clientY-holdStart.y)>10))clearPageHold();
  });
  for(const type of ['pointerup','pointercancel','pointerleave','scroll'])
    pageList.addEventListener(type,clearPageHold);
  pageList.addEventListener('click',event=>{
    if(suppressLink && suppressLink.contains(event.target)){
      event.preventDefault();event.stopImmediatePropagation();suppressLink=null;
    }
  },true);
  pageList.addEventListener('contextmenu',event=>{
    const link=event.target.closest('[data-v811-page-id]');
    if(!link)return;
    event.preventDefault();clearPageHold();openLinkOptions(link);
  });
  pageMore.addEventListener('click',()=>{
    const wasOpen=!pageMenu.hidden;
    closePageMenu();
    if(wasOpen)return;
    pageMenuTarget=String(current()?.page.id||'');pageMenuTrigger=pageMore;
    pageMenu.hidden=false;positionPageMenu(pageMore);
    pageMore.setAttribute('aria-expanded','true');
    pageMenu.firstElementChild.focus({preventScroll:true});
  });
  document.addEventListener('click',e=>{
    if(!(e.target instanceof Element))return;
    if(!e.target.closest('.v76-page-controls,.v811-page-rename,.v76-page-menu'))closePageMenu();
  });
  document.addEventListener('scroll',()=>{if(!pageMenu.hidden)closePageMenu();},true);
  window.addEventListener('resize',()=>{if(!pageMenu.hidden)closePageMenu();});
  document.getElementById('v76PaperAppearance').addEventListener('click',async()=>{
    const target=pageMenuTarget,trigger=pageMenuTrigger;closePageMenu();
    const ctx=current();if(!ctx)return;
    const pg=ctx.p.notePages.find(p=>String(p.id)===target)||ctx.page;
    const content=document.createElement('div');
    const label=document.createElement('label');label.textContent='Paper';
    const select=document.createElement('select');select.setAttribute('aria-label','Paper appearance');
    for(const [value,name] of [['auto','Automatic (device)'],['light','Light'],['dark','Dark'],['custom','Custom color']]){
      const option=document.createElement('option');option.value=value;option.textContent=name;select.append(option);
    }
    select.value=noteMode(pg);
    const colorLabel=document.createElement('label');colorLabel.className='v1001-paper-color';colorLabel.textContent='Paper color';
    const color=document.createElement('input');color.type='color';color.value=validPaperColor(pg.paperColor)?pg.paperColor:'#f5eddc';
    color.setAttribute('aria-label','Paper color');colorLabel.append(color);
    const sync=()=>{colorLabel.hidden=select.value!=='custom';};select.addEventListener('change',sync);sync();
    label.append(select);content.append(label,colorLabel);
    const unavailable=nativePaperSupported===false||!!pg.blueprintBrowserInk;
    select.disabled=unavailable;color.disabled=unavailable;
    const result=await BlueprintSheet.open({title:'Paper appearance',content,anchor:trigger,
      message:pg.blueprintBrowserInk?'Read-only handwriting previews use light paper.':nativePaperSupported===false?
        'Update the native PencilKit plugin to enable manual paper colors. Automatic follows your device.':undefined});
    if(!result||unavailable||current()?.p!==ctx.p||!ctx.p.notePages.includes(pg))return;
    if(select.value==='auto'){delete pg.paperAppearance;delete pg.paperColor;}
    else{pg.paperAppearance=select.value;if(select.value==='custom')pg.paperColor=color.value;else delete pg.paperColor;}
    persist();if(current()?.page===pg)applyNoteAppearance(pg);
  });
  document.getElementById('v76RenamePage').addEventListener('click',async()=>{
    const target=pageMenuTarget,trigger=pageMenuTrigger;closePageMenu();
    const ctx=current();if(!ctx)return;
    const pg=ctx.p.notePages.find(p=>String(p.id)===target)||ctx.page;
    const entered=await BlueprintSheet.name('Rename page',pg.title,'page:'+ctx.p.id+':'+pg.id,trigger);
    if(entered===null)return;
    const title=entered.trim().slice(0,80);if(!title)return;
    pg.title=title;persist();renderPage(ctx.p,true);
  });
  document.getElementById('v76DeletePage').addEventListener('click',async()=>{
    const target=pageMenuTarget,trigger=pageMenuTrigger;closePageMenu();
    const ctx=current();if(!ctx)return;
    const pg=ctx.p.notePages.find(p=>String(p.id)===target)||ctx.page;
    if(ctx.p.notePages.length<2){alert('Keep at least one page in each project.');return;}
    if(!await BlueprintSheet.confirm('Delete "'+pg.title+'" including its text, pictures and handwriting? Export a backup first if you need a copy. This cannot be undone.','Delete','Delete page',trigger))return;
    const index=ctx.p.notePages.indexOf(pg);
    ctx.p.notePages=ctx.p.notePages.filter(page=>page!==pg);
    if(String(ctx.p.activeNotePageId)===String(pg.id)){
      ctx.p.activeNotePageId=ctx.p.notePages[Math.min(index,ctx.p.notePages.length-1)].id;
    }
    persist();renderPage(ctx.p,true);
  });

  // Export a flattened page image without altering its editable text, photos,
  // SVG strokes, or native PencilKit sidecar. Use the same verified IndexedDB
  // blob + project-library manifest transaction as Save sketch.
  let pendingPageImage=null,pageImageBusy=false;
  const pageImageButton=document.getElementById('v947SavePageImage');
  function updatePageImageButton(){
    pageImageButton.disabled=pageImageBusy;
    pageImageButton.textContent=pendingPageImage?'Retry image save':'Save image to Library';
  }
  function loadImage(src){
    return new Promise((resolve,reject)=>{
      const image=new Image();
      image.onload=()=>resolve(image);
      image.onerror=()=>reject(Error('Could not render a note image'));
      image.src=src;
    });
  }
  async function drawBlobImage(ctx,blob,x,y,width,height){
    const url=URL.createObjectURL(blob);
    try{
      const image=await loadImage(url);
      // CSS uses object-fit:contain, so retain the same aspect ratio in PNGs.
      const ratio=Math.min(width/image.naturalWidth,height/image.naturalHeight);
      const w=image.naturalWidth*ratio,h=image.naturalHeight*ratio;
      ctx.drawImage(image,x+(width-w)/2,y+(height-h)/2,w,h);
    }finally{URL.revokeObjectURL(url);}
  }
  async function notePagePNG(project,page){
    const width=Math.max(1,Math.round(surface.clientWidth));
    const height=Math.max(1,Math.round(surface.clientHeight));
    const scale=Math.min(2,Math.sqrt(12000000/(width*height)));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(width*scale));
    canvas.height=Math.max(1,Math.round(height*scale));
    const ctx=canvas.getContext('2d');
    if(!ctx)throw Error('Image export is unavailable in this browser');
    ctx.scale(canvas.width/width,canvas.height/height);
    // A saved PNG is a fixed light-paper document, not a theme-dependent screenshot.
    ctx.fillStyle='#ffffff';
    ctx.fillRect(0,0,width,height);
    if(surface.dataset.paper==='graph'){
      for(const [step,color] of [[24,'#dce6f1'],[120,'#b5c8e1']]){
        ctx.strokeStyle=color;ctx.lineWidth=.6;ctx.beginPath();
        for(let x=0;x<=width;x+=step){ctx.moveTo(x,0);ctx.lineTo(x,height);}
        for(let y=0;y<=height;y+=step){ctx.moveTo(0,y);ctx.lineTo(width,y);}
        ctx.stroke();
      }
    }
    const rect=surface.getBoundingClientRect();
    const sx=rect.width/width,sy=rect.height/height;
    if(!sx||!sy)throw Error('Open the note page before exporting it');
    const coordinate=box=>({
      x:(box.left-rect.left)/sx,y:(box.top-rect.top)/sy,
      width:box.width/sx,height:box.height/sy
    });
    const boxes=new Map([...surface.querySelectorAll('[data-v76-item]')]
      .map(box=>[String(box.dataset.v76Item),box]));
    // Draw placed photographs first and text over them, as on the page.
    for(const item of page.objects||[]){
      if(item.type!=='image')continue;
      const box=boxes.get(String(item.id));
      const image=box?.querySelector('.v76-photo');
      if(!image||!item.key)throw Error('A page image could not be located');
      const blob=await v6Blob('get',item.key);
      if(!blob)throw Error('A page image attachment is missing');
      const bounds=coordinate(image.getBoundingClientRect());
      await drawBlobImage(ctx,blob,bounds.x,bounds.y,bounds.width,bounds.height);
    }
    // DOM Range measurements preserve the current line wraps and per-span
    // bold/italic styling without rendering editing handles into the PNG.
    const range=document.createRange();
    ctx.textBaseline='top';
    for(const item of page.objects||[]){
      if(item.type!=='text')continue;
      const rich=boxes.get(String(item.id))?.querySelector('.v76-rich');
      if(!rich)throw Error('A text object could not be located');
      const walker=document.createTreeWalker(rich,NodeFilter.SHOW_TEXT);
      let node;
      while((node=walker.nextNode())){
        const value=node.textContent||'';
        const style=getComputedStyle(node.parentElement);
        ctx.font=style.fontStyle+' '+style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
        ctx.fillStyle=style.color===getComputedStyle(rich).color?'#111111':(style.color||'#111111');
        for(let i=0;i<value.length;){
          const character=String.fromCodePoint(value.codePointAt(i));
          const length=character.length;
          range.setStart(node,i);range.setEnd(node,i+length);i+=length;
          if(!character.trim())continue;
          const bounds=range.getBoundingClientRect();
          if(!bounds.width||!bounds.height)continue;
          const p=coordinate(bounds);
          ctx.fillText(character,p.x,p.y);
        }
      }
    }
    // Include legacy web ink. Native PKCanvasView is a separate UIKit view,
    // so a web screenshot would omit its strokes unless requested explicitly.
    const clone=ink.cloneNode(true);
    for(const path of clone.querySelectorAll('.v1001-neutral-ink')){
      for(const attr of ['stroke','fill'])if(path.getAttribute(attr)!=='none')path.setAttribute(attr,'#111111');
    }
    clone.setAttribute('xmlns','http://www.w3.org/2000/svg');
    clone.setAttribute('width',String(width));
    clone.setAttribute('height',String(height));
    clone.setAttribute('viewBox','0 0 '+width+' '+height);
    const inkURL=URL.createObjectURL(new Blob(
      [new XMLSerializer().serializeToString(clone)],{type:'image/svg+xml'}));
    try{ctx.drawImage(await loadImage(inkURL),0,0,width,height);}
    finally{URL.revokeObjectURL(inkURL);}
    const native=window.Capacitor;
    if(native?.isNativePlatform?.()&&typeof native.nativePromise==='function'){
      let capabilities=null;
      try{capabilities=await native.nativePromise('BlueprintPencil','capabilities',{});}
      catch(_){} // Web-only/older wrappers have no native PencilKit data.
      if(capabilities?.embeddedAvailable===true){
        if(capabilities.imageExportVersion!==1)
          throw Error('Update the iOS PencilKit plugin to include native handwriting in page images.');
        const result=await native.nativePromise('BlueprintPencil','exportImage',{
          projectId:String(project.id),pageId:String(page.id),width,height
        });
        if(!result?.missing){
          if(!result?.base64)throw Error('PencilKit returned an empty image');
          ctx.drawImage(await loadImage('data:image/png;base64,'+result.base64),0,0,width,height);
        }
      }
    }
    if(page.blueprintBrowserInk){
      if(!page.blueprintBrowserInk.preview)throw Error('This page has iPad handwriting without a preview. Save the page image from iOS.');
      const preview=await window.v74ReadBrowserInkPreview(page.blueprintBrowserInk.preview);
      const url=URL.createObjectURL(preview.blob);
      try{ctx.drawImage(await loadImage(url),0,0,preview.width,preview.height);}
      finally{URL.revokeObjectURL(url);}
    }
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob)throw Error('Could not encode page image');
    return blob;
  }
  pageImageButton.addEventListener('click',async()=>{
    if(pageImageBusy)return;
    const target=pageMenuTarget;
    const ctx=current();
    closePageMenu();
    if(!ctx)return;
    if(pendingPageImage&&pendingPageImage.project!==ctx.p){
      alert('Return to '+pendingPageImage.project.title+' and retry that image save first.');
      return;
    }
    pageImageBusy=true;updatePageImageButton();
    try{
      if(!pendingPageImage){
        const page=ctx.p.notePages.find(pg=>String(pg.id)===target)||ctx.page;
        if(String(page.id)!==String(ctx.page.id)){
          ctx.p.activeNotePageId=page.id;
          persist();renderPage(ctx.p,true);
          await new Promise(resolve=>requestAnimationFrame(resolve));
        }
        if(activeStroke){flushInkRender();activeStroke=null;persist();}
        const blob=await notePagePNG(ctx.p,page);
        if(!state.projects?.includes(ctx.p)||current()?.page!==page)
          throw Error('The note page changed during export. Reopen it and try again.');
        const id=newId(),key='v6-'+id;
        await v6Blob('put',key,blob);
        pendingPageImage={project:ctx.p,record:{
          id,type:'file',title:(page.title||'Note page')+' image',
          key,mime:'image/png',size:blob.size,created:Date.now()
        }};
      }
      const {project,record}=pendingPageImage;
      if(!state.projects?.includes(project))
        throw Error('The project was removed; image bytes were retained on this device.');
      if(!Array.isArray(project.library))project.library=[];
      const existed=project.library.some(entry=>String(entry.id)===String(record.id));
      if(!existed)project.library.push(record);
      if(!save(true)){
        if(!existed)project.library=project.library.filter(entry=>String(entry.id)!==String(record.id));
        throw Error('Planner storage could not be verified. The image is retained for retry.');
      }
      pendingPageImage=null;
      v6RenderLibrary(project);
      const status=document.getElementById('v81A11yStatus');
      if(status)status.textContent='Page image saved to this project Library.';
    }catch(error){alert('Could not save page image: '+error.message);}
    finally{pageImageBusy=false;updatePageImageButton();}
  });
  textSizeSelect.addEventListener('change',()=>{
    const next=sizeName(textSizeSelect.value),ctx=current();
    if(!ctx)return;
    // The chosen size is remembered for newly created boxes on this page.
    ctx.page.defaultTextSize=next;
    const rich=selectionInEditor();
    const item=rich&&ctx.page.objects.find(o=>String(o.id)===String(rich.dataset.v76Text));
    if(item&&item.type==='text'){
      item.fontSize=next;
      rich.dataset.fontSize=next; // No redraw or loss of the editing caret.
      growPage(ctx.page,rich.closest('.v76-item').offsetTop+rich.closest('.v76-item').offsetHeight+70);
    }
    persist();
  });
  root.addEventListener('pointerdown',e=>{
    const format=e.target.closest('[data-v76-format]');
    if(format)e.preventDefault(); // preserve the selected text on iPhone
  });
  root.addEventListener('click',e=>{
    const format=e.target.closest('[data-v76-format]');
    if(format){
      // Formatting an existing box must never create a new one implicitly.
      const el=selectionInEditor();
      if(!el)return;
      el.focus();
      document.execCommand(format.dataset.v76Format,false,null);
      const ctx=current(),item=ctx?.page.objects.find(o=>o.id===el.dataset.v76Text);
      if(item){item.html=cleanHTML(el.innerHTML);persist();}
      return;
    }
    const modeButton=e.target.closest('[data-v76-mode]');
    if(modeButton){
      const next=modeButton.dataset.v76Mode;
      applyMode(mode===next?'select':next);
      return;
    }
    const rem=e.target.closest('[data-v76-remove]');
    if(rem){
      const ctx=current();if(!ctx)return;
      ctx.page.objects=ctx.page.objects.filter(o=>String(o.id)!==String(rem.dataset.v76Remove));selectedItemId=null;persist();drawPage(ctx.p,ctx.page);return;
    }
  });
  surface.addEventListener('focusin',e=>{if(e.target.matches('.v76-rich'))selectedText=e.target;});
  surface.addEventListener('input',e=>{
    const el=e.target.closest('.v76-rich');if(!el)return;
    const ctx=current(),item=ctx?.page.objects.find(o=>String(o.id)===el.dataset.v76Text);if(!item)return;
    item.html=cleanHTML(el.innerHTML);
    const container=el.closest('.v76-item');growPage(ctx.page,container.offsetTop+container.offsetHeight+60);
    persist(); // do not redraw: preserve caret and keyboard position
  });
  surface.addEventListener('paste',async e=>{
    const image=[...(e.clipboardData?.items||[])].find(item=>item.kind==='file'&&item.type.startsWith('image/'));
    if(image){e.preventDefault();const file=image.getAsFile();if(file)await insertImage(file);return;}
    if(e.target.closest('.v76-rich')){e.preventDefault();document.execCommand('insertText',false,e.clipboardData?.getData('text/plain')||'');}
  });
  async function insertImage(file){
    const ctx=current();if(!ctx||!file)return;
    if(!file.type.startsWith('image/')||file.size>40*1024*1024){alert('Choose an image under 40 MB.');return;}
    const key='v76-note-'+newId();
    try{
      await v6Blob('put',key,file);
      const y=Math.max(28,...ctx.page.objects.map(o=>(o.y||0)+(o.type==='image'?240:100)+16));
      ctx.page.objects.push({id:newId(),type:'image',x:16,y,width:260,key,alt:file.name||'Photo'});
      // Mirror the reference into the legacy attachment manifest for complete exports.
      if(!Array.isArray(ctx.p.contentBlocks))ctx.p.contentBlocks=[];
      ctx.p.contentBlocks.push({id:newId(),type:'image',text:'',checked:false,key});
      growPage(ctx.page,y+300);persist();drawPage(ctx.p,ctx.page);
    }catch(err){alert('Could not save image on this device: '+err.message);}
  }
  // An unverified manifest write must not leave a phantom Library row. Keep
  // the already-written PNG in IndexedDB and reuse its id/key when retried.
  // Editable notebook strokes are never removed by this export operation.
  let pendingSketchSave=null,sketchSaveBusy=false;
  const sketchSaveButton=document.getElementById('v819SaveSketch');
  function updateSketchSaveButton(){
    sketchSaveButton.disabled=sketchSaveBusy;
    sketchSaveButton.textContent=pendingSketchSave?'Retry sketch save':'Save sketch';
  }
  sketchSaveButton.addEventListener('click',async()=>{
    if(sketchSaveBusy)return; // Double taps cannot stage duplicate PNGs.
    const ctx=current();if(!ctx)return;
    if(pendingSketchSave&&pendingSketchSave.project!==ctx.p){
      alert('Return to '+pendingSketchSave.project.title+' and retry that sketch before saving a different one.');
      return;
    }
    let sketchTitle='';
    if(!pendingSketchSave){
      if(activeStroke){flushInkRender();activeStroke=null;persist();}
      if(!ctx.page.strokes?.length){alert('Draw something first to save a sketch.');return;}
      const entered=prompt('Sketch name','Sketch '+((ctx.p.library||[]).filter(r=>r.type==='sketch').length+1));
      if(!entered?.trim())return;
      sketchTitle=entered.trim().slice(0,160);
    }
    sketchSaveBusy=true;updateSketchSaveButton();
    try{
      if(!pendingSketchSave){
        // Snapshot the ink before awaiting image encoding; never touch
        // the source stroke array or the editable notebook SVG.
        const width=Math.max(1,Math.round(surface.clientWidth));
        const height=Math.max(1,Math.round(surface.clientHeight));
        const clone=ink.cloneNode(true);
        clone.setAttribute('xmlns','http://www.w3.org/2000/svg');
        clone.setAttribute('width',String(width));
        clone.setAttribute('height',String(height));
        clone.setAttribute('viewBox','0 0 '+width+' '+height);
        clone.setAttribute('preserveAspectRatio','none');
        const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)],{type:'image/svg+xml'}));
        let blob;
        try{
          const image=new Image();
          await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('Could not render sketch'));image.src=url;});
          // Export crisp PNGs on Retina displays without changing editable ink.
          // Cap output to about 12 MP for unusually large notebook pages.
          const pixels=Math.max(1,width*height);
          const exportScale=Math.max(1,Math.min(window.devicePixelRatio||1,3,Math.sqrt(12000000/pixels)));
          const canvas=document.createElement('canvas');
          canvas.width=Math.round(width*exportScale);canvas.height=Math.round(height*exportScale);
          canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
          blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
          if(!blob)throw Error('Could not encode sketch');
        }finally{URL.revokeObjectURL(url);}
        const id=newId(),key='v6-'+id;
        await v6Blob('put',key,blob); // IndexedDB transaction must complete first.
        pendingSketchSave={
          project:ctx.p,
          record:{id,type:'sketch',title:sketchTitle,key,mime:'image/png',created:Date.now()}
        };
      }
      const pending=pendingSketchSave,project=pending.project,record=pending.record;
      if(!state.projects?.includes(project))
        throw Error('The original project is no longer available. The sketch bytes have not been deleted.');
      if(!Array.isArray(project.library))project.library=[];
      const exists=project.library.some(item=>String(item.id)===String(record.id));
      if(!exists)project.library.push(record);
      if(!save(true)){
        // save(true) might have written but failed verification. Keep the
        // *same* record and bytes pending, yet remove its unverified UI row.
        // A retry recommits the same ID, never another duplicate.
        if(!exists)project.library=project.library.filter(item=>String(item.id)!==String(record.id));
        throw Error('Planner storage is unavailable. The sketch PNG is retained on this device; tap Retry sketch save when storage is available.');
      }
      pendingSketchSave=null;
      v6RenderLibrary(project);
    }catch(err){alert('Could not add sketch to Library: '+err.message);}
    finally{sketchSaveBusy=false;updateSketchSaveButton();}
  });
  document.getElementById('v76AddImage').addEventListener('click',()=>document.getElementById('v76ImageInput').click());
  document.getElementById('v76ImageInput').addEventListener('change',async e=>{
    const file=e.target.files?.[0];e.target.value='';if(file)await insertImage(file);
  });
  // OneNote-style object manipulation. Tap once to reveal selection handles.
  // Drag the selected object or center control to move. Drag any edge/corner
  // to resize in either direction. Tap selected text again to edit its content.
  let interaction=null;
  function startManipulation(e,box,obj,page,kind,edge=''){
    const capture=e.target.closest('button[data-v811-resize],button[data-v811-move]')||box;
    const scale=surface.getBoundingClientRect();
    const session={
      pointerId:e.pointerId,capture,box,obj,page,kind,edge,
      x:e.clientX,y:e.clientY,
      scaleX:surface.clientWidth/Math.max(1,scale.width),
      scaleY:surface.clientHeight/Math.max(1,scale.height),
      startX:parseFloat(box.style.left)||0,
      startY:parseFloat(box.style.top)||0,
      startWidth:box.offsetWidth,
      startHeight:box.offsetHeight,
      original:{x:obj.x,y:obj.y,width:obj.width,height:obj.height},
      changed:false
    };
    interaction=session;
    box.classList.add(kind==='resize'?'v76-resizing':'v76-moving');
    e.preventDefault();
    try{capture.setPointerCapture(e.pointerId);}catch(_){}
  }
  root.addEventListener('pointerdown',e=>{
    if(mode==='pen'||mode==='erase'||mode==='lasso'||interaction||
      (e.pointerType==='mouse'&&e.button!==0))return;
    const el=e.target instanceof Element?e.target:e.target?.parentElement;
    if(!el)return;
    if(el.closest('[data-v76-remove],[data-v811-edit]'))return;
    const box=el.closest('.v76-item');
    if(!box||!surface.contains(box)){
      if(el===surface||el===ink)selectBox(null);
      return;
    }
    const ctx=current();
    const obj=ctx?.page.objects.find(o=>String(o.id)===box.dataset.v76Item);
    if(!obj)return;
    const wasSelected=selectedItemId===String(obj.id);
    selectBox(obj.id);
    const resize=el.closest('[data-v811-resize]');
    if(resize){
      startManipulation(e,box,obj,ctx.page,'resize',resize.dataset.v811Resize);
      return;
    }
    const move=el.closest('[data-v811-move]');
    if(move||wasSelected&&!box.classList.contains('v811-editing')){
      startManipulation(e,box,obj,ctx.page,'move');
      return;
    }
    if(!box.classList.contains('v811-editing'))e.preventDefault();
  });
  root.addEventListener('pointermove',e=>{
    const d=interaction;if(!d||e.pointerId!==d.pointerId)return;
    e.preventDefault();
    const dx=(e.clientX-d.x)*d.scaleX;
    const dy=(e.clientY-d.y)*d.scaleY;
    if(d.kind==='move'){
      if(!d.changed&&Math.hypot(dx,dy)<3)return;
      const maxX=Math.max(0,surface.clientWidth-d.startWidth-8);
      const x=Math.min(maxX,Math.max(0,Math.round(d.startX+dx)));
      const y=Math.max(0,Math.round(d.startY+dy));
      if(x!==Number(d.obj.x)||y!==Number(d.obj.y)){d.obj.x=x;d.obj.y=y;d.changed=true;}
    }else{
      const edge=d.edge;
      const minW=Math.min(120,Math.max(70,surface.clientWidth-18));
      const minH=52;
      const right=d.startX+d.startWidth,bottom=d.startY+d.startHeight;
      let x=d.startX,y=d.startY,w=d.startWidth,h=d.startHeight;
      if(edge.includes('w')){
        x=Math.min(right-minW,Math.max(0,Math.round(d.startX+dx)));
        w=right-x;
      }else if(edge.includes('e')){
        w=Math.min(Math.max(minW,Math.round(d.startWidth+dx)),
          Math.max(minW,surface.clientWidth-d.startX-8));
      }
      if(edge.includes('n')){
        y=Math.min(bottom-minH,Math.max(0,Math.round(d.startY+dy)));
        h=bottom-y;
      }else if(edge.includes('s')){
        h=Math.max(minH,Math.round(d.startHeight+dy));
      }
      if(x!==Number(d.obj.x)||y!==Number(d.obj.y)||
        w!==Number(d.obj.width)||h!==Number(d.obj.height)){
        d.obj.x=x;d.obj.y=y;d.obj.width=w;d.obj.height=h;
        d.changed=true;
      }
    }
    if(d.changed){
      placeBox(d.box,d.obj);
      growPage(d.page,(parseFloat(d.box.style.top)||0)+d.box.offsetHeight+90);
    }
  });
  function finishManipulation(e){
    const d=interaction;
    if(!d||e.pointerId!==d.pointerId)return;
    interaction=null;
    d.box.classList.remove('v76-moving','v76-resizing');
    if(d.changed)persist();
    else if(d.kind==='move'&&d.obj.type==='text'&&
      !e.target.closest('[data-v811-move]')&&e.type==='pointerup'){
      enterTextEdit(d.box,{x:e.clientX,y:e.clientY});
    }
  }
  root.addEventListener('pointerup',finishManipulation);
  root.addEventListener('pointercancel',finishManipulation);
  root.addEventListener('click',e=>{
    const edit=e.target.closest('[data-v811-edit]');
    if(edit){
      const box=edit.closest('.v76-item');
      enterTextEdit(box);
      return;
    }
  });
  root.addEventListener('dblclick',e=>{
    const box=e.target.closest('.v76-item.v76-text');
    if(box&&mode==='select')enterTextEdit(box,{x:e.clientX,y:e.clientY});
  });
  // The selected object's handles own touch input; normal text editing and
  // vertical page scrolling remain native when no object is selected.
  const gestureElement=e=>e.target instanceof Element?e.target:e.target?.parentElement;
  root.addEventListener('touchstart',e=>{
    if(mode==='pen'||mode==='erase'||e.touches.length!==1)return;
    const el=gestureElement(e);
    if(el?.closest('.v811-selected')&&!el.closest('.v811-editing .v76-rich')&&
      !el.closest('.v811-object-actions'))e.preventDefault();
  },{passive:false});
  root.addEventListener('contextmenu',e=>{
    if(gestureElement(e)?.closest('.v811-selected')&&!gestureElement(e)?.closest('.v811-editing .v76-rich'))e.preventDefault();
  });
  root.addEventListener('selectstart',e=>{
    if(gestureElement(e)?.closest('.v811-selected')&&
      !gestureElement(e)?.closest('.v811-editing .v76-rich'))e.preventDefault();
  });
  root.addEventListener('dragstart',e=>{
    if(gestureElement(e)?.closest('.v76-item'))e.preventDefault();
  });
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&selectedItemId){
      const active=surface.querySelector('.v811-selected .v76-rich');
      if(active?.isContentEditable)active.blur();
      selectBox(null);
    }
  });
  // Convert the Pencil's screen contact into actual SVG user coordinates.
  // getScreenCTM covers scrolling, Safari zoom, responsive sizing and CSS
  // transforms; unlike simple rect subtraction it also handles SVG scaling.
  function inkPosition(e,inverseMatrix=null){
    const inverse=inverseMatrix || ink.getScreenCTM?.()?.inverse();
    if(inverse&&typeof DOMPoint==='function'){
      const local=new DOMPoint(e.clientX,e.clientY).matrixTransform(inverse);
      return {x:Math.round(local.x*100)/100,y:Math.round(local.y*100)/100};
    }
    // Fallback for browser versions lacking DOMPoint.
    const box=ink.getBoundingClientRect(),view=ink.viewBox.baseVal;
    return {x:Math.round((e.clientX-box.left)*view.width/Math.max(1,box.width)*100)/100,
      y:Math.round((e.clientY-box.top)*view.height/Math.max(1,box.height)*100)/100};
  }
  // Stroke eraser: continuously sweep a circular contact area along the
  // Pencil / finger path, removing every intersected stroke, not just strokes
  // with a saved point close to the initial tap. Crossing long sparse line
  // segments must also work (many drawn strokes have widely spaced points).
  const ERASER_RADIUS=18;
  const sqDistance=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
  function pointSegmentDistanceSq(point,start,end){
    const dx=end.x-start.x,dy=end.y-start.y,lenSq=dx*dx+dy*dy;
    if(lenSq===0)return sqDistance(point,start);
    const t=Math.max(0,Math.min(1,((point.x-start.x)*dx+(point.y-start.y)*dy)/lenSq));
    return sqDistance(point,{x:start.x+t*dx,y:start.y+t*dy});
  }
  function segmentsCross(a,b,c,d){
    const cross=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
    const ab1=cross(a,b,c),ab2=cross(a,b,d),cd1=cross(c,d,a),cd2=cross(c,d,b);
    // Collinear/endpoint contact is also handled by the distance checks.
    return (ab1*ab2<0&&cd1*cd2<0);
  }
  function crossesStroke(stroke,from,to){
    const points=stroke.points||[];
    if(!points.length)return false;
    const radiusSq=(ERASER_RADIUS+Math.max(0,Number(stroke.width)||2.5)/2)**2;
    if(points.length===1)return pointSegmentDistanceSq(points[0],from,to)<=radiusSq;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      if(segmentsCross(from,to,a,b)
        ||pointSegmentDistanceSq(a,from,to)<=radiusSq
        ||pointSegmentDistanceSq(b,from,to)<=radiusSq
        ||pointSegmentDistanceSq(from,a,b)<=radiusSq
        ||pointSegmentDistanceSq(to,a,b)<=radiusSq)return true;
    }
    return false;
  }
  function eraseSweep(page,from,positions){
    let previous=from;
    if(!positions.length)return previous;
    // Convert a coalesced packet using ONE inverse transform, avoiding
    // repeated SVG geometry queries for every Pencil sample.
    const inverse=ink.getScreenCTM?.()?.inverse();
    const path=positions.map(sample=>inkPosition(sample,inverse));
    const passes=[previous,...path];
    const oldCount=(page.strokes||[]).length;
    page.strokes=page.strokes.filter(stroke=>{
      for(let i=1;i<passes.length;i++){
        if(crossesStroke(stroke,passes[i-1],passes[i]))return false;
      }
      return true;
    });
    previous=path[path.length-1];
    if(page.strokes.length!==oldCount){
      strokesView(page);
      persist(); // Save during a drag, not just at pointerup.
    }
    return previous;
  }
  // One chronological Undo stack per note page, shared by pen/eraser/lasso.
  // Each command stores only affected ink; legacy notes remain readable.
  const inkUndoHistory=new WeakMap();
  function pushInkUndo(page,command){
    if(!page||!command)return;
    let stack=inkUndoHistory.get(page);
    if(!stack){stack=[];inkUndoHistory.set(page,stack);}
    stack.push(command);
    if(stack.length>40)stack.shift();
  }
  function undoInk(){
    const ctx=current(),page=ctx?.page,stack=page&&inkUndoHistory.get(page);
    if(!stack?.length)return;
    const op=stack.pop();
    if(op.type==='draw'){
      page.strokes=page.strokes.filter(s=>String(s.id)!==String(op.id));
    }else if(op.type==='erase'||op.type==='delete'){
      const existing=new Set(page.strokes.map(s=>String(s.id)));
      for(const item of op.removed.slice().sort((a,b)=>a.index-b.index)){
        if(existing.has(String(item.stroke.id)))continue;
        page.strokes.splice(item.index,0,item.stroke);
        existing.add(String(item.stroke.id));
      }
    }else if(op.type==='paste'){
      const ids=new Set(op.ids.map(String));
      page.strokes=page.strokes.filter(s=>!ids.has(String(s.id)));
    }else if(op.type==='move'){
      const originals=new Map(op.before.map(x=>[String(x.id),x.points]));
      for(const stroke of page.strokes)if(originals.has(String(stroke.id)))
        stroke.points=structuredClone(originals.get(String(stroke.id)));
    }
    persist();strokesView(page);
  }
  function finishEraseHistory(pending){
    const remaining=new Set(pending.page.strokes.map(s=>String(s.id)));
    const removed=pending.originalStrokes.map((stroke,index)=>({index,stroke}))
      .filter(x=>!remaining.has(String(x.stroke.id)));
    if(removed.length)pushInkUndo(pending.page,{type:'erase',removed});
  }
  const pointerSamples=e=>{
    const coalesced=e.getCoalescedEvents?.();
    return coalesced?.length?coalesced:[e];
  };
  let activeStroke=null,activeErase=null,inkFrame=0;
  // Rendering full pressure ribbons on every move unnecessarily rebuilt all
  // previous points and their joins. During contact, append *only new points*
  // to a light SVG centerline; refine to the original pressure-aware vector
  // ribbon exactly once when the Pencil is lifted.
  function renderLiveInk(){
    const drawing=activeStroke;if(!drawing)return;
    const points=drawing.stroke.points;
    for(let i=drawing.previewCount;i<points.length;i++){
      const p=points[i];
      drawing.previewPath+=' L'+p.x+' '+p.y;
    }
    drawing.previewCount=points.length;
    // Prediction is DISPLAY-ONLY: WebKit can estimate the tip's near-future
    // positions, but they must never enter the saved points or undo history.
    let visiblePath=drawing.previewPath;
    for(const p of drawing.predictedPoints||[])visiblePath+=' L'+p.x+' '+p.y;
    drawing.element.setAttribute('d',visiblePath);
  }
  function queueInkRender(){
    if(!activeStroke)return;
    // Make the FIRST actual movement visible in the same input turn rather
    // than waiting an extra requestAnimationFrame callback to schedule it.
    if(!activeStroke.firstMoveRendered){
      activeStroke.firstMoveRendered=true;
      renderLiveInk();return;
    }
    if(inkFrame)return;
    inkFrame=requestAnimationFrame(()=>{inkFrame=0;renderLiveInk();});
  }
  function flushInkRender(){
    if(inkFrame){cancelAnimationFrame(inkFrame);inkFrame=0;}
    if(!activeStroke)return;
    const drawing=activeStroke;
    drawing.element.setAttribute('d',strokePath(drawing.stroke));
    const pressure=pressureStroke(drawing.stroke);
    drawing.element.setAttribute('fill',pressure?(drawing.stroke.color||'#111111'):'none');
    drawing.element.setAttribute('stroke',pressure?'none':(drawing.stroke.color||'#111111'));
  }
  ink.addEventListener('pointerdown',e=>{
    const ctx=current();if(!ctx||(mode!=='pen'&&mode!=='erase'))return;
    // On iPad, only Apple Pencil (pointerType=pen) makes ink. Fingers and palms
    // belong to navigation/pinch, even while Pen or Eraser is selected.
    // Keep a primary mouse path for desktop testing and accessibility.
    if(e.pointerType!=='pen'&&!(e.pointerType==='mouse'&&e.button===0))return;
    if(activePinch||activeStroke||activeErase)return;
    window.BlueprintNotesWorkspace?.onDirectInkEdit?.();
    e.preventDefault();ink.setPointerCapture(e.pointerId);
    const pt=inkSample(e);
    if(mode==='erase'){
      activeErase={id:e.pointerId,page:ctx.page,last:pt,
        originalStrokes:(ctx.page.strokes||[]).slice()};
      eraseSweep(ctx.page,pt,[e]); // A tap is also an eraser gesture.
      return;
    }
    const stroke={id:newId(),points:[pt,{...pt}],width:2.5,color:selectedInkColor};
    ctx.page.strokes.push(stroke);
    const element=makeInkElement(stroke);
    // A round-capped contact dot appears on pointerdown itself; the fast
    // preview stays one editable path (no canvas snapshot or extra ink model).
    const previewPath='M'+pt.x+' '+pt.y+' l0.01 0';
    element.setAttribute('d',previewPath);
    element.setAttribute('fill','none');
    element.setAttribute('stroke',selectedInkColor);
    ink.append(element);
    activeStroke={id:e.pointerId,stroke,page:ctx.page,element,isPen:e.pointerType==='pen',
      previewPath,previewCount:stroke.points.length,firstMoveRendered:false,predictedPoints:[]};
  });
  ink.addEventListener('pointermove',e=>{
    if(activeErase&&e.pointerId===activeErase.id){
      e.preventDefault();
      activeErase.last=eraseSweep(activeErase.page,activeErase.last,pointerSamples(e));
      return;
    }
    if(!activeStroke||e.pointerId!==activeStroke.id)return;
    if(e.cancelable)e.preventDefault(); // Never allow Safari to steal Pencil motion.
    // One transform per packet. On iPad a single pointermove can contain
    // several coalesced samples; every pressure and coordinate is retained.
    const inverse=ink.getScreenCTM?.()?.inverse();
    let changed=false;
    for(const sample of pointerSamples(e)){
      const last=activeStroke.stroke.points.at(-1);
      const point=inkSample(sample,last,activeStroke.isPen,inverse);
      if(Math.hypot(point.x-last.x,point.y-last.y)>.12){
        activeStroke.stroke.points.push(point);changed=true;
      }
    }
    // Safari 18.2+ optionally exposes a small set of future Pencil positions.
    // Limit extrapolation to ~16 logical pixels to avoid visible overshoot,
    // and completely replace it on every new confirmed event.
    const previousPredicted=activeStroke.predictedPoints.length;
    activeStroke.predictedPoints=[];
    if(activeStroke.isPen&&typeof e.getPredictedEvents==='function'){
      const predictions=e.getPredictedEvents()||[];
      const tip=activeStroke.stroke.points.at(-1);
      let accepted=0;
      for(const future of predictions){
        if(accepted>=3)break;
        const point=inkPosition(future,inverse);
        const distance=Math.hypot(point.x-tip.x,point.y-tip.y);
        if(!Number.isFinite(distance)||distance>16)break;
        if(distance<=.12)continue;
        activeStroke.predictedPoints.push(point);
        accepted++;
      }
    }
    if(changed||previousPredicted||activeStroke.predictedPoints.length)queueInkRender();
  });
  const finishStroke=e=>{
    if(activeErase&&e.pointerId===activeErase.id){
      const pending=activeErase;activeErase=null;
      if(e.type==='pointercancel'){
        // A cancelled pinch/gesture must not commit a partial eraser sweep.
        pending.page.strokes=pending.originalStrokes;
        strokesView(pending.page);persist();
      }else if(e.type==='pointerup'){
        eraseSweep(pending.page,pending.last,[e]);
        finishEraseHistory(pending);
      }
    }
    if(activeStroke&&activeStroke.id===e.pointerId){
      if(e.type==='pointercancel'){
        // Safari cancels a pen pointer during a pinch; keep the existing mark.
        const pending=activeStroke;
        flushInkRender();activeStroke=null;
        pushInkUndo(pending.page,{type:'draw',id:pending.stroke.id});
        persist();return;
      }
      if(e.type==='pointerup'){
        const last=activeStroke.stroke.points.at(-1),point=inkSample(e,last,activeStroke.isPen);
        if(Math.hypot(point.x-last.x,point.y-last.y)>.12)activeStroke.stroke.points.push(point);
      }
      const completed=activeStroke;
      flushInkRender();
      activeStroke=null;
      pushInkUndo(completed.page,{type:'draw',id:completed.stroke.id});
      // Avoid allocating two arrays/spreading potentially thousands of
      // points into function arguments on long handwritten strokes.
      let maxX=0,maxY=0;
      for(const point of completed.stroke.points){
        if(point.y>maxY)maxY=point.y;
        if(point.x>maxX)maxX=point.x;
      }
      growPage(completed.page,maxY+70);
      growPageWidth(completed.page,maxX+60);
      persist();
    }
  };
  ink.addEventListener('pointerup',finishStroke);
  ink.addEventListener('pointercancel',finishStroke);
  document.getElementById('v76UndoInk').addEventListener('click',undoInk);
  window.addEventListener('resize',()=>{
    syncZoomLayout();
    const ctx=current();
    if(ctx&&activeStroke?.page!==ctx.page)strokesView(ctx.page);
    // The ResizeObserver / syncZoomLayout path already updates ink's viewBox
    // if dimensions change during an active Pencil gesture.
  });
  // Narrow bridge for optional workspace enhancements; all edits still use
  // the original page records, SVG rendering, undo control and verified save.
  window.BlueprintNotesBridge={current,persist,strokesView,growPage,growPageWidth,
    setMode:applyMode,getMode:()=>mode,inkPosition,getZoom:()=>noteZoom,
    handlePencilViewportGesture,setNativeInkExtent,pushInkUndo,
    root,surface,ink,zoomViewport,noteAppearance,
    setNativePaperSupported(value){nativePaperSupported=value;applyNoteAppearance();}};
  if(noteSystemMode.addEventListener)noteSystemMode.addEventListener('change',()=>applyNoteAppearance());
  else noteSystemMode.addListener(()=>applyNoteAppearance());
  applyNoteAppearance();
  applyMode('select');
  if(v6Project())renderPage(v6Project(),true);
})();
