'use strict';
// Canvas v7.4 — progressive project-workspace enhancements. No external dependencies.
(function(){
 const escapeHtml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const getProject=()=>v6Project();
 const blockTypes=['paragraph','heading','checklist','code','image'];
 function actionStatus(a){return a.done?'done':a.status==='progress'?'progress':'todo';}
 function setActionStatus(id,status){
   const p=getProject(),a=p?.actions.find(a=>String(a.id)===String(id));
   if(!a)return;
   a.status=status;a.done=status==='done';
   const task=state.tasks.find(t=>String(t.id)===String(a.taskId));
   if(task)setTaskCompletion(task,a.done);
   save();v6RenderActions(p);render();
 }
 const oldNotes=v6RenderNotes;
 v6RenderNotes=function(p){oldNotes(p);renderBlocks(p);};
 const oldActions=v6RenderActions;
 v6RenderActions=function(p){oldActions(p);
   const switcher=document.getElementById('v74ActionView');
   if(!switcher)return;
   const board=p.actionView==='board';
   switcher.querySelectorAll('button').forEach(b=>{b.classList.toggle('selected',b.dataset.actionView===(board?'board':'list'));b.setAttribute('aria-pressed',String(b.dataset.actionView===(board?'board':'list')));});
   const list=document.getElementById('projectActionsList');
   if(!board){
     list.classList.remove('v74-board');
     [...list.querySelectorAll('[data-v6-check]')].forEach(checkbox=>{
       const a=p.actions.find(a=>String(a.id)===String(checkbox.dataset.v6Check));
       if(!a)return;
       const select=document.createElement('select');
       select.className='v74-list-status';select.dataset.v74Status=a.id;
       select.setAttribute('aria-label','Status of '+a.title);
       [['todo','To Do'],['progress','In Progress'],['done','Done']].forEach(([id,label])=>{
         const option=document.createElement('option');option.value=id;option.textContent=label;select.appendChild(option);
       });
       select.value=actionStatus(a);checkbox.closest('.v6-action-row')?.appendChild(select);
     });
     return;
   }
   list.classList.add('v74-board');
   list.innerHTML=['todo','progress','done'].map(status=>{
     const label={todo:'To Do',progress:'In Progress',done:'Done'}[status];
     const actions=p.actions.filter(a=>actionStatus(a)===status);
     return '<section class="v74-lane"><h3>'+label+' <small>'+actions.length+'</small></h3>'+
       (actions.map(a=>'<div class="v74-action-card"><span>'+escapeHtml(a.title)+'</span><select data-v74-status="'+escapeHtml(a.id)+'" aria-label="Status of '+escapeHtml(a.title)+'">'+
         ['todo','progress','done'].map(s=>'<option value="'+s+'" '+(status===s?'selected':'')+'>'+({todo:'To Do',progress:'In Progress',done:'Done'}[s])+'</option>').join('')+
         '</select><div class="v74-action-tools"><button class="bp-project-priority" type="button" data-v6-priority="'+escapeHtml(a.id)+'" aria-pressed="'+!!v6LinkedTask(p,a)?.priority+'" aria-label="'+(v6LinkedTask(p,a)?.priority?'Remove priority from ':'Make priority: ')+escapeHtml(a.title)+'">'+(v6LinkedTask(p,a)?.priority?'★':'☆')+'</button><button class="text-button" type="button" data-v6-task="'+escapeHtml(a.id)+'">Edit task</button><button class="text-button" type="button" data-v6-remove-action="'+escapeHtml(a.id)+'">Remove</button></div></div>').join('')||'<p class="muted small">No actions</p>')+
       '</section>';
   }).join('');
 };
 // Keep linked tasks and the completion-only existing model compatible with a third status.
 document.addEventListener('change',e=>{
   const x=e.target,p=getProject();if(!p)return;
   if(x.matches('[data-v74-status]'))setActionStatus(x.dataset.v74Status,x.value);
   if(x.matches('[data-v6-check]')){const a=p.actions.find(a=>String(a.id)===String(x.dataset.v6Check));if(a){a.status=x.checked?'done':'todo';save();}}
   if(x.matches('[data-task-check]')){const t=state.tasks.find(t=>String(t.id)===String(x.dataset.taskCheck));const a=state.projects.find(p=>String(p.id)===String(t?.projectId))?.actions.find(a=>String(a.id)===String(t?.projectActionId));if(a){a.status=t.done?'done':'todo';save();}}
 });
 document.addEventListener('click',e=>{if(!(e.target instanceof Element))return;
   const button=e.target.closest('[data-action-view]');
   if(button){const p=getProject();if(!p)return;p.actionView=button.dataset.actionView;save();v6RenderActions(p);return;}
   const add=e.target.closest('#v74AddBlock');
   if(add){const p=getProject();if(!p)return;const type=document.getElementById('v74BlockType').value;if(type==='image'){document.getElementById('v74BlockImage').click();return;}addBlock(p,type);return;}
   const del=e.target.closest('[data-v74-delete-block]');
   if(del){
     const p=getProject();if(!p||!confirm('Delete this block?'))return;
     const block=p.contentBlocks.find(b=>String(b.id)===String(del.dataset.v74DeleteBlock));
     if(!block)return;
     const previous=p.contentBlocks;
     p.contentBlocks=previous.filter(b=>String(b.id)!==String(block.id));
     // Never delete file bytes until the revised manifest is durably saved.
     if(!save(true)){p.contentBlocks=previous;renderBlocks(p);return;}
     renderBlocks(p);
     // Multiple saved pages can reference the same image key.
     if(block.type==='image'&&block.key&&!attachmentKeys(state).required.has(String(block.key)))
       v6Blob('delete',block.key).catch(error=>console.warn('Could not delete orphan image',error));
     return;
   }
   const move=e.target.closest('[data-v74-move-block]');
   if(move){const p=getProject();if(!p)return;const i=p.contentBlocks.findIndex(b=>String(b.id)===move.dataset.v74MoveBlock),next=i+(move.dataset.direction==='up'?-1:1);if(i<0||next<0||next>=p.contentBlocks.length)return;[p.contentBlocks[i],p.contentBlocks[next]]=[p.contentBlocks[next],p.contentBlocks[i]];save();renderBlocks(p);return;}
 });
 function addBlock(p,type,content='',key=''){
   if(!blockTypes.includes(type))return;
   if(!Array.isArray(p.contentBlocks))p.contentBlocks=[];
   p.contentBlocks.push({id:v6Id(),type,text:content,checked:false,key});
   save();renderBlocks(p);
 }
 function renderBlocks(p){
   const root=document.getElementById('v74Blocks');if(!root)return;
   if(!Array.isArray(p.contentBlocks))p.contentBlocks=[];
   root.innerHTML=p.contentBlocks.map((b,i)=>{
     const controls='<div class="v74-block-actions"><button type="button" data-v74-move-block="'+escapeHtml(b.id)+'" data-direction="up" '+(i===0?'disabled':'')+' aria-label="Move block up">↑</button><button type="button" data-v74-move-block="'+escapeHtml(b.id)+'" data-direction="down" '+(i===p.contentBlocks.length-1?'disabled':'')+' aria-label="Move block down">↓</button><button type="button" data-v74-delete-block="'+escapeHtml(b.id)+'" aria-label="Delete block">×</button></div>';
     let editor='';
     if(b.type==='image') editor='<img class="v74-block-image" data-v74-image="'+escapeHtml(b.key)+'" alt="Project note image"><input data-v74-block-text="'+escapeHtml(b.id)+'" placeholder="Image caption" value="'+escapeHtml(b.text)+'">';
     else if(b.type==='checklist')editor='<label class="v74-check-row"><input type="checkbox" data-v74-block-check="'+escapeHtml(b.id)+'" '+(b.checked?'checked':'')+'><input data-v74-block-text="'+escapeHtml(b.id)+'" placeholder="Checklist item" value="'+escapeHtml(b.text)+'"></label>';
     else if(b.type==='code')editor='<textarea spellcheck="false" class="v74-code" data-v74-block-text="'+escapeHtml(b.id)+'" placeholder="Code snippet">'+escapeHtml(b.text)+'</textarea>';
     else editor='<textarea class="'+(b.type==='heading'?'v74-heading':'')+'" data-v74-block-text="'+escapeHtml(b.id)+'" rows="'+(b.type==='heading'?1:2)+'" placeholder="'+(b.type==='heading'?'Heading':'Write a note...')+'">'+escapeHtml(b.text)+'</textarea>';
     return '<div class="v74-block" data-block-id="'+escapeHtml(b.id)+'"><span class="v74-block-label">'+escapeHtml(b.type)+'</span>'+controls+editor+'</div>';
   }).join('');
   const projectId=String(p.id);
   p.contentBlocks.filter(b=>b.type==='image'&&b.key).forEach(b=>v6Blob('get',b.key).then(blob=>{
     if(!blob||String(getProject()?.id)!==projectId)return;
     const img=[...root.querySelectorAll('[data-v74-image]')].find(img=>img.dataset.v74Image===b.key);
     if(img){const url=URL.createObjectURL(blob);img.onload=()=>URL.revokeObjectURL(url);img.src=url;}
   }).catch(()=>{}));
 }
 document.addEventListener('input',e=>{
   const x=e.target,id=x.dataset?.v74BlockText;if(!id)return;
   const block=getProject()?.contentBlocks?.find(b=>String(b.id)===String(id));if(!block)return;
   block.text=x.value;save();
 });
 document.addEventListener('change',e=>{
   const x=e.target,id=x.dataset?.v74BlockCheck;if(!id)return;
   const block=getProject()?.contentBlocks?.find(b=>String(b.id)===String(id));if(!block)return;
   block.checked=x.checked;save();
 });
 document.getElementById('v74BlockImage').addEventListener('change',async e=>{
   const p=getProject(),file=e.target.files?.[0];e.target.value='';
   if(!p||!file)return;
   if(!file.type.startsWith('image/')||file.size>40*1024*1024){alert('Select an image under 40 MB.');return;}
   const key='v74-note-'+v6Id();
   try{await v6Blob('put',key,file);addBlock(p,'image',file.name,key);}
   catch(err){alert('Could not store the image: '+err.message);}
 });
 // Library already provides a thumbnail gallery and full-screen viewer. Offer a compact file list mode.
 const oldLibrary=v6RenderLibrary;
 v6RenderLibrary=function(p){oldLibrary(p);const root=document.getElementById('projectLibraryList');if(root)root.classList.toggle('v74-library-list',p.libraryView==='list');const switcher=document.getElementById('v74LibraryView');if(switcher)switcher.querySelectorAll('button').forEach(b=>{b.classList.toggle('selected',b.dataset.libraryView===(p.libraryView==='list'?'list':'gallery'));b.setAttribute('aria-pressed',String(b.dataset.libraryView===(p.libraryView==='list'?'list':'gallery')));});};
 document.addEventListener('click',e=>{if(!(e.target instanceof Element))return;const button=e.target.closest('[data-library-view]');if(!button)return;const p=getProject();if(!p)return;p.libraryView=button.dataset.libraryView;save();v6RenderLibrary(p);});
 // Canvas v8.5: portable, integrity-checked and rollback-safe complete backups.
 // v1 backups stay importable. v2 adds SHA-256 for state and every attachment.
 const blobToBase64=blob=>new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>resolve(String(reader.result).split(',')[1]);
   reader.onerror=()=>reject(reader.error||Error('Could not read an attachment'));
   reader.readAsDataURL(blob);
 });
 const base64ToBlob=(data,mime)=>{
   if(typeof data!=='string'||data.length%4!==0)
     throw Error('Corrupted attachment encoding');
   // A repeated four-character regexp can exhaust WebKit's match budget (or
   // Chromium's stack) on valid large media. Validate bounded alphabet slices
   // instead, while retaining the same strict trailing-padding requirements.
   const padding=data.endsWith('==')?2:data.endsWith('=')?1:0;
   const end=data.length-padding;
   for(let offset=0;offset<end;offset+=32768)
     if(/[^A-Za-z0-9+/]/.test(data.slice(offset,Math.min(offset+32768,end))))
       throw Error('Corrupted attachment encoding');
   const binary=atob(data),parts=[];
   for(let i=0;i<binary.length;i+=32768){
     const slice=binary.slice(i,i+32768),bytes=new Uint8Array(slice.length);
     for(let j=0;j<slice.length;j++)bytes[j]=slice.charCodeAt(j);
     parts.push(bytes);
   }
   return new Blob(parts,{type:mime||'application/octet-stream'});
 };
 const hashBytes=async bytes=>{
   if(!globalThis.crypto?.subtle)throw Error('A secure browser context is required to verify complete backups');
   return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))]
     .map(b=>b.toString(16).padStart(2,'0')).join('');
 };
 const hashState=stateData=>hashBytes(new TextEncoder().encode(JSON.stringify(stateData)));
 const hashBlob=blob=>blob.arrayBuffer().then(hashBytes);
 async function readInkPreview(reference){
   if(!reference||typeof reference.key!=='string'||!/^v85-ink-preview-[a-f0-9-]{36}$/i.test(reference.key)||
      typeof reference.sha256!=='string'||!/^[a-f0-9]{64}$/.test(reference.sha256)||
      !Number.isSafeInteger(reference.width)||!Number.isSafeInteger(reference.height)||
      reference.width<1||reference.height<1||reference.width>20000||reference.height>20000)
     throw Error('Invalid local handwriting preview reference');
   const blob=await v6Blob('get',reference.key);
   if(!blob||blob.type!=='image/png'||await hashBlob(blob)!==reference.sha256)
     throw Error('Preserved handwriting preview is missing or damaged.');
   return {blob,width:reference.width,height:reference.height};
 }
 window.v74ReadBrowserInkPreview=readInkPreview;
 function attachmentKeys(data){
   const keys=new Set(),drafts=new Set();
   for(const p of data.projects||[]){
     for(const r of p.library||[])if(r.key)keys.add(String(r.key));
     for(const b of p.contentBlocks||[])if(b.key)keys.add(String(b.key));
     for(const page of p.notePages||[])
       for(const obj of page.objects||[])
         if(obj.type==='image'&&obj.key)keys.add(String(obj.key));
     drafts.add('v6-draft-'+p.id);
   }
   return {required:keys,drafts};
 }
 function validatePlannerShape(data){
   if(!data||typeof data!=='object'||Array.isArray(data)||
     !Array.isArray(data.tasks)||!Array.isArray(data.goals)||!Array.isArray(data.habits)||
     (data.projects!==undefined&&!Array.isArray(data.projects)))throw Error('Unrecognized Blueprint backup data');
   // A checksum-valid archive may still contain structurally damaged
   // records. Reject it before staging IndexedDB bytes or replacing planner.
   const records=(value,label)=>{
     if(value===undefined)return [];
     if(!Array.isArray(value))throw Error('Invalid '+label+' in backup');
     for(const item of value)if(!item||typeof item!=='object'||Array.isArray(item))
       throw Error('Damaged '+label+' record in backup');
     return value;
   };
   for(const field of ['tasks','goals','habits','events','ideas','projects','weeklyGoals'])
     records(data[field],field);
   for(const goal of data.goals||[])records(goal.actions,'goal actions');
   for(const idea of data.ideas||[])records(idea.actions,'idea actions');
   for(const habit of data.habits||[]){
     if(habit.days!==undefined&&(!habit.days||typeof habit.days!=='object'||Array.isArray(habit.days)))
       throw Error('Invalid habit history in backup');
     if(habit.schedule!==undefined&&!Array.isArray(habit.schedule))
       throw Error('Invalid habit schedule in backup');
   }
   for(const p of data.projects||[]){
     if(p.notes!==undefined&&!Array.isArray(p.notes))throw Error('Invalid project notes in backup');
     for(const field of ['actions','library','notePages','contentBlocks'])
       records(p[field],'project '+field);
     for(const page of p.notePages||[]){
       if(Object.prototype.hasOwnProperty.call(page,'blueprintBrowserInk'))
         throw Error('Backup contains a device-local handwriting reference');
       records(page.objects,'note page objects');
       for(const stroke of records(page.strokes,'note page strokes'))
         records(stroke.points,'stroke points');
     }
   }
   const ids=new Set();
   for(const p of data.projects||[]){
     if(!p||typeof p!=='object'||Array.isArray(p)||p.id==null)throw Error('Invalid project in backup');
     const id=String(p.id);
     if(ids.has(id))throw Error('Duplicate project ID in backup');
     ids.add(id);
     for(const prop of ['library','contentBlocks','notePages'])
       if(p[prop]!==undefined&&!Array.isArray(p[prop]))throw Error('Invalid project '+prop+' in backup');
     for(const page of p.notePages||[])
       if(!page||typeof page!=='object'||(page.objects!==undefined&&!Array.isArray(page.objects)))
         throw Error('Invalid notebook page in backup');
   }
 }
 // Validate all source bytes BEFORE asking permission or writing to this device.
 async function inspectBackup(source){
   const complete=source?.format==='canvas-complete-backup';
   if(!complete){
     if(source&&typeof source==='object'&&'format' in source)
       throw Error('Unsupported backup format');
     validatePlannerShape(source);
     return {complete:false,data:source,media:new Map()};
   }
   if(![1,2,3].includes(source.version))throw Error('Unsupported complete backup version');
   if(source.version<3 && ('drawings' in source || 'drawingsSha256' in source))
     throw Error('Native drawing manifest requires backup version 3');
   validatePlannerShape(source.state);
   if(!Array.isArray(source.attachments))throw Error('Backup has no attachment manifest');
   if(source.version>=2){
     if(!/^[a-f0-9]{64}$/i.test(source.stateSha256||''))
       throw Error('Backup state checksum is missing');
     if(await hashState(source.state)!==source.stateSha256.toLowerCase())
       throw Error('Backup state checksum mismatch: backup is corrupted');
   }
   const {required,drafts}=attachmentKeys(source.state),media=new Map();
   for(const entry of source.attachments){
     if(!entry||typeof entry!=='object'||typeof entry.key!=='string'||!entry.key||
       typeof entry.base64!=='string'||typeof entry.mime!=='string')
       throw Error('Invalid attachment entry');
     if(media.has(entry.key))throw Error('Duplicate attachment key: '+entry.key);
     if(!required.has(entry.key)&&!drafts.has(entry.key))
       throw Error('Unreferenced attachment in backup: '+entry.key);
     const blob=base64ToBlob(entry.base64,entry.mime);
     if(blob.size>100*1024*1024)throw Error('Attachment exceeds safe import size: '+entry.key);
     if(source.version>=2){
       if(!Number.isSafeInteger(entry.size)||entry.size!==blob.size||
         !/^[a-f0-9]{64}$/i.test(entry.sha256||''))
         throw Error('Missing or incorrect attachment integrity data: '+entry.key);
       if(await hashBlob(blob)!==entry.sha256.toLowerCase())
         throw Error('Attachment checksum mismatch: '+entry.key);
     }else if(entry.size!=null&&entry.size!==blob.size){
       throw Error('Attachment size mismatch: '+entry.key);
     }
     media.set(entry.key,blob);
   }
   for(const key of required)
     if(!media.has(key))throw Error('Backup is missing saved attachment: '+key);
   if(source.version===3){
     if(!Array.isArray(source.drawings)||await hashState(source.drawings)!==source.drawingsSha256)
       throw Error('Drawing manifest checksum mismatch');
     await BlueprintDrawingArchive.validate(source.state,source.drawings,{allowBrowserInk:!window.Capacitor?.isNativePlatform?.()});
   }
   return {complete:true,data:source.state,media,drawings:source.version===3?source.drawings:null};
 }
 async function buildCompleteBackup(){
   if(canvasLoadError)throw Error('Saved planner data could not be loaded; export the untouched original using the recovery warning instead');
   // Snapshot first, so an export consistently refers to one planner version.
   // Keep the v2 format unchanged while avoiding a second giant JSON string
   // (and an all-attachments array) in addition to the base64 media.
   const snapshot=structuredClone(state);
   delete snapshot.blueprintSyncGeneration;
   const {required,drafts}=attachmentKeys(snapshot);
   const draftKeys=new Map();
   for(const project of snapshot.projects||[]){
     draftKeys.set('v6-draft-'+project.id,v6SketchDraftKey(project));
     delete project.sketchDraftId;
   }
   const drawings=await BlueprintDrawingArchive.collect(snapshot,{readBrowserInk:async reference=>{
     if(!reference||typeof reference.key!=='string'||!/^v85-ink-[a-f0-9-]{36}$/i.test(reference.key)||
       typeof reference.sha256!=='string'||!/^[a-f0-9]{64}$/.test(reference.sha256))
       throw Error('Invalid local handwriting reference');
     const blob=await v6Blob('get',reference.key);
     if(!blob||await hashBlob(blob)!==reference.sha256)
       throw Error('Preserved iPad handwriting is missing or damaged. Restore the original backup before exporting.');
     return blob.text();
   },readBrowserPreview:async reference=>{
     const {blob,width,height}=await readInkPreview(reference);
     return {base64:await blobToBase64(blob),width,height};
   }});
   // Portable archives contain the original drawing manifest, never browser-local keys.
   for(const project of snapshot.projects||[])
     for(const page of project.notePages||[])delete page.blueprintBrowserInk;
   const header={format:'canvas-complete-backup',version:2,
     exportedAt:new Date().toISOString(),state:snapshot,
     stateSha256:await hashState(snapshot)};
   if(drawings){
     header.version=3;
     header.drawings=drawings;
     header.drawingsSha256=await hashState(drawings);
   }
   const pieces=[JSON.stringify(header).slice(0,-1)+',"attachments":['];
   let count=0;
   for(const key of new Set([...required,...drafts])){
     const blob=await v6Blob('get',draftKeys.get(key)??key);
     if(!blob){if(required.has(key))throw Error('Missing saved attachment: '+key);continue;}
     const entry={key,mime:blob.type||'application/octet-stream',
       size:blob.size,sha256:await hashBlob(blob),base64:await blobToBase64(blob)};
     if(count++)pieces.push(',');
     pieces.push(JSON.stringify(entry));
   }
   pieces.push(']}');
   // Browser Blob parts can be assembled without concatenating the entire
   // archive and every encoded attachment into a second JS string.
   const archive=new Blob(pieces,{type:'application/json'});
   return {archive, hasDrawings: !!drawings};
 }
 async function exportCompleteBackup(){
   const {archive, hasDrawings}=await buildCompleteBackup();
   const u=URL.createObjectURL(archive);
   const a=document.createElement('a');
   a.href=u;a.download='canvas-complete-'+new Date().toISOString().slice(0,10)+'.json';
   document.body.appendChild(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(u),30000);
   return hasDrawings ? 'Backup file prepared, including native handwriting.' : 'Planner and attachment backup file prepared.';
 }
 async function importCompleteBackup(file, assertSourceAccount = () => {}, options = {}){
   const syncing=options.sync===true;
   if(!syncing)window.dispatchEvent(new Event('blueprint:before-import'));
   if(syncing){
     if(typeof options.guard!=='function'||options.expectedManifest!==canvasLastManifest)
       throw Error('The local planner changed before sync.');
     options.guard();
   }
   assertSourceAccount();
   const source=JSON.parse(await file.text());
   const inspected=await inspectBackup(source);
   assertSourceAccount();
   if(canvasUnsaved||canvasTextSavePending)throw Error('Some current edits have not been saved. Export your current work before importing');
   if(!inspected.complete &&
     !confirm('This is an older text-only backup; it may not contain files, sketches or images. Continue?'))return false;
   const hasBrowserInk=!window.Capacitor?.isNativePlatform?.()&&inspected.drawings?.some(entry=>entry.base64!==null);
   const inkNotice=hasBrowserInk?' Original iPad handwriting is preserved for iOS. Where available, its preview will be displayed but cannot be edited on the web.':'';
   if(!syncing&&!confirm('Replace your current Blueprint data with this backup? Export a complete backup of your current data first.'+inkNotice))return false;

   assertSourceAccount();
   const originalState=state,created=[];
   const originalManifest=canvasLastManifest, originalSnapshot=JSON.stringify(state);
   let attemptedCommit=false,previousManifest,next;
   try{
     next=normalize(inspected.data);
     delete next.blueprintSyncGeneration;
     const reusablePages=new Map(),reusableMedia=new Map();
     if(syncing){
       options.guard();next.blueprintSyncGeneration=state.blueprintSyncGeneration;
       for(const asset of options.previousArchive.attachments)
         reusableMedia.set(asset.sha256+':'+asset.mime,asset.key);
       const previousInk=new Map((options.previousArchive.drawings||[]).map(d=>[JSON.stringify([d.projectId,d.pageId]),d]));
       for(const project of state.projects||[]){
         for(const page of project.notePages||[]){
           const identity=String(page.blueprintSyncPageId||page.id);
           reusablePages.set(JSON.stringify([String(project.id),identity]),{page,
             drawing:previousInk.get(JSON.stringify([String(project.id),String(page.id)]))});
         }
         const target=next.projects.find(p=>String(p.id)===String(project.id));
         const active=project.notePages?.find(p=>String(p.id)===String(project.activeNotePageId));
         if(target&&active)target.activeNotePageId=String(active.blueprintSyncPageId||active.id);
       }
     }
     if(inspected.drawings)await BlueprintDrawingArchive.stage(next,inspected.drawings,{storeBrowserInk:async (base64,preview)=>{
       const key='v85-ink-'+crypto.randomUUID();
       const blob=new Blob([base64],{type:'text/plain'});
       const sha256=await hashBlob(blob);
       await v6Blob('put',key,blob);
       created.push(key);
       const reference={key,sha256};
       if(preview){
         const previewKey='v85-ink-preview-'+crypto.randomUUID();
         const png=base64ToBlob(preview.base64,'image/png');
         const checksum=await hashBlob(png);
         await v6Blob('put',previewKey,png);
         created.push(previewKey);
         reference.preview={key:previewKey,sha256:checksum,width:preview.width,height:preview.height};
       }
       return reference;
     },reusePage:syncing?(projectId,pageId,entry)=>{
       const old=reusablePages.get(JSON.stringify([projectId,pageId]));
       if(old&&(old.drawing?.base64??null)===entry.base64&&
          ((!old.drawing?.preview&&!entry.preview)||old.drawing?.preview&&entry.preview&&
           old.drawing.preview.base64===entry.preview.base64&&old.drawing.preview.width===entry.preview.width&&
           old.drawing.preview.height===entry.preview.height))
         return {id:String(old.page.id),blueprintBrowserInk:old.page.blueprintBrowserInk};
       return null;
     }:undefined});
     const remap=new Map();
     const {required}=attachmentKeys(next);
     // Stage newly imported media under unique keys, never overwriting existing keys.
     for(const [sourceKey,blob] of inspected.media){
       if(!required.has(sourceKey))continue;
       const descriptor=source.attachments.find(a=>a.key===sourceKey);
       const reuse=syncing&&reusableMedia.get(descriptor.sha256+':'+descriptor.mime);
       if(reuse){remap.set(sourceKey,reuse);continue;}
       const key='v85-import-'+crypto.randomUUID();
       await v6Blob('put',key,blob);
       created.push(key);remap.set(sourceKey,key);
     }
     for(const p of next.projects||[]){
       for(const item of p.library||[])if(item.key)item.key=remap.get(String(item.key))||item.key;
       for(const item of p.contentBlocks||[])if(item.key)item.key=remap.get(String(item.key))||item.key;
       for(const page of p.notePages||[])
         for(const item of page.objects||[])
           if(item.type==='image'&&item.key)item.key=remap.get(String(item.key))||item.key;
     }
     // Stage drafts before publishing their keys. Give empty drafts a fresh
     // identity too, so an old draft cannot reappear under a reused project ID.
     for(const project of next.projects||[]){
       project.sketchDraftId=crypto.randomUUID();
       const draft=inspected.media.get('v6-draft-'+project.id);
       if(!draft)continue;
       const key=v6SketchDraftKey(project);
       await v6Blob('put',key,draft);
       created.push(key);
     }
     if(canvasUnsaved||canvasTextSavePending||state!==originalState||canvasLastManifest!==originalManifest||JSON.stringify(state)!==originalSnapshot)
       throw Error('Local planner changed during restore. Review the backup again.');
     assertSourceAccount();
     if(syncing)options.guard();
     previousManifest=canvasLastManifest;
     attemptedCommit=true;
     state=next;
     if(!save(true))throw Error('Planner storage is full or unavailable');
   }catch(error){
     const recoveryErrors=[];
     if(attemptedCommit)state=originalState;
     // If rollback cannot be verified, the persisted planner might still
     // reference staged bytes. Retain them for recovery.
     if(attemptedCommit){
       let recorded;
       try{recorded=localStorage.getItem(STORAGE_KEY);}catch{/* Keep staged bytes if storage is unreadable. */}
       if(recorded===previousManifest){
         canvasLastManifest=previousManifest;
         canvasExternalChange=false;
         canvasUnsaved=canvasLoadError!==null||JSON.stringify(originalState)!==previousManifest;
         canvasSaveStatus(canvasUnsaved);
       }else if(recorded!==JSON.stringify(next)||!save(true)){
         throw Error('Could not verify planner recovery. Staged files were preserved. '+error.message);
       }
     }
     for(const key of created){
       try{await v6Blob('delete',key);}catch(e){recoveryErrors.push('Temporary attachment: '+key);}
     }
     if(recoveryErrors.length)
       throw Error('Import failed and automatic recovery was incomplete ('+
         recoveryErrors.join(', ')+'). Do not clear browser storage. '+error.message);
     throw error;
   }
   // Rendering errors must never roll back a successfully committed import.
   if(!syncing)window.v6ActiveProjectId=null;
   try{v6Normalize();render();v6Render();}
   catch(error){console.error('Imported data saved, but the view needs refresh',error);
     if(!syncing)alert('Blueprint backup restored, but the view needs a reload. Your imported data was saved.');return true;}
   if(!syncing)alert('Blueprint backup restored. '+(inspected.complete?'All attachment checks passed.':'This was a text-only backup.')+inkNotice);
   return true;
 }
 document.getElementById('exportData').onclick=async()=>{
   const button=document.getElementById('exportData');
   if(button.disabled)return;
   button.disabled=true;button.setAttribute('aria-busy','true');
   try{BlueprintSheet.toast(await exportCompleteBackup());}
   catch(err){alert('Backup failed. No incomplete backup was downloaded. '+err.message);}
   finally{button.disabled=false;button.removeAttribute('aria-busy');}
 };
 window.v74ImportBackup=importCompleteBackup;
 window.v74InspectBackup=inspectBackup;
 let syncEpoch=0,lastSyncInput=0;
 const noteInput=()=>{syncEpoch++;lastSyncInput=Date.now();window.dispatchEvent(new Event('blueprint:sync-dirty'));};
 document.addEventListener('input',noteInput,true);
 document.addEventListener('pointerdown',event=>{if(event.target.closest?.('#v76Editor'))noteInput();},true);
 window.addEventListener('blueprint:pencil-dirty',noteInput);
 function syncIdle(){
   return !canvasLoadError&&!canvasUnsaved&&!canvasTextSavePending&&!canvasExternalChange&&
     Date.now()-lastSyncInput>1500&&
     !document.activeElement?.matches?.('input,textarea,[contenteditable="true"]')&&
     ![...document.querySelectorAll('dialog[open],[role="dialog"]')].some(el=>!el.hidden&&el.getClientRects().length);
 }
 function syncToken(){return {manifest:canvasLastManifest,epoch:syncEpoch,state:JSON.stringify(state)};}
 function assertSyncToken(token){
   if(!syncIdle()||token.manifest!==canvasLastManifest||token.epoch!==syncEpoch||
      localStorage.getItem(STORAGE_KEY)!==canvasLastManifest||JSON.stringify(state)!==token.state)
     throw Error('Local changes are still saving. Sync will retry.');
 }
 window.BlueprintFullSyncLocal={
   idle:syncIdle,token:syncToken,assert:assertSyncToken,
   prepare:()=>BlueprintSyncLocal.prepare().generation,
   generation:()=>state.blueprintSyncGeneration,
   inspect:inspectBackup,
   saved:()=>!canvasLoadError&&!canvasUnsaved&&!canvasTextSavePending&&!canvasExternalChange,
 };

 window.v74BuildCompleteBackup=async()=>{
   if(canvasUnsaved||canvasTextSavePending)throw Error('Wait for your edits to save before creating a cloud backup.');
   return (await buildCompleteBackup()).archive;
 };

})();
