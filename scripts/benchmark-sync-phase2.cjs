'use strict';
const {performance}=require('node:perf_hooks');
const {join,resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const {createHash}=require('node:crypto');

const scales=[
  {name:'small',tasks:40,projects:2,pages:6,files:2,fileBytes:16*1024},
  {name:'medium',tasks:350,projects:6,pages:24,files:12,fileBytes:128*1024},
  {name:'large',tasks:1500,projects:15,pages:40,files:32,fileBytes:256*1024},
];
const key=(...parts)=>JSON.stringify(parts);
const median=values=>Math.round(values.sort((a,b)=>a-b)[Math.floor(values.length/2)]*100)/100;

function fixture(scale){
  const attachments=Array.from({length:scale.files},(_,index)=>{
    const bytes=Buffer.alloc(scale.fileBytes,index);
    return {key:'file-'+index,mime:'application/octet-stream',base64:bytes.toString('base64'),
      sha256:createHash('sha256').update(bytes).digest('hex'),size:bytes.length};
  });
  const drawings=[];
  const projects=Array.from({length:scale.projects},(_,index)=>{
    const id='p'+index;
    const notePages=Array.from({length:scale.pages},(_,page)=>{
      const pageId='page'+page;
      // Placeholder payloads for timing, with no native PencilKit decode.
      drawings.push({projectId:id,pageId,base64:page%5===0?Buffer.from(id+pageId).toString('base64'):null});
      return {id:pageId,title:'Notes '+page,objects:[{id:'text',type:'text',html:'Research notes. '.repeat(8)}],strokes:[]};
    });
    return {id,title:'Project '+index,notePages,library:index===0?attachments.map(asset=>({id:asset.key,key:asset.key})):[]};
  });
  const tasks=Array.from({length:scale.tasks},(_,index)=>({id:String(index),title:'Task '+index,done:false,projectId:projects[index%projects.length].id}));
  return {format:'canvas-complete-backup',version:3,state:{projects,tasks,habits:[{id:'h',title:'Study'}]},attachments,drawings};
}

async function bench(root,scale){
  const load=path=>import(pathToFileURL(join(resolve(root),'sync',path)).href);
  const [{archiveToGraph,graphToArchive,jsonBytes},{createFullSyncStore},{createFullSyncEngine}]=await Promise.all([
    load('full-sync-codec.mjs'),load('full-sync-store.mjs'),load('full-sync-engine.mjs'),
  ]);
  const archive=fixture(scale),localWire=JSON.stringify(archive);
  const files=new Map(),account={uid:'synthetic'};
  let remote=null,prior=null,snapshotJSON=localWire,downBytes=0,upBytes=0,down=0,up=0,targetMs=0,snapshotMs=0,checkpointWrites=0;
  const makeStore=()=>createFullSyncStore({auth:{currentUser:account},firestore:{
    doc:()=>{},getDocFromServer:async()=>({exists:()=>remote!==null,data:()=>remote}),serverTimestamp:()=>0,
    runTransaction:async(_,work)=>work({get:async()=>({exists:()=>remote!==null,data:()=>remote}),set:(_,value)=>{remote=value;}}),
  },storageApi:{
    ref:(_,path)=>path,
    getMetadata:async path=>{
      const bytes=files.get(path);
      if(!bytes)throw Object.assign(Error('missing'),{code:'storage/object-not-found'});
      return {size:bytes.byteLength,contentType:'application/json'};
    },
    getBytes:async path=>{const bytes=files.get(path);down++;downBytes+=bytes.byteLength;return bytes;},
    uploadBytesResumable:(path,bytes)=>{up++;upBytes+=bytes.byteLength;files.set(path,bytes);return Promise.resolve();},
  }});
  const store=makeStore();
  const local={
    snapshot:async()=>{const start=performance.now();const data=await archiveToGraph(JSON.parse(snapshotJSON));snapshotMs+=performance.now()-start;return data;},
    assertSnapshot:async()=>{},assertSnapshotSync:()=>{},keepRecovery:async()=>{},
    validate:async(graph,readObject)=>{
      const start=performance.now();
      const result=await graphToArchive(graph,readObject);
      const bytes=Buffer.byteLength(JSON.stringify(result));
      targetMs+=performance.now()-start;
      return bytes;
    },
    apply:async()=>{throw Error('Unexpected incoming change during local edit benchmark');},
  };
  const engine=createFullSyncEngine({store,local,checkpoint:{
    read:async()=>structuredClone(prior),write:async value=>{checkpointWrites++;prior=structuredClone(value);},
  },assertActive:()=>{}});
  await engine.start('source');
  const follower=makeStore();
  await follower.read();
  const samples={idle:[],task:[],habit:[],project:[]};
  for(let iteration=0;iteration<7;iteration++){
    for(const operation of Object.keys(samples)){
      if(operation==='task')archive.state.tasks[0].done=!archive.state.tasks[0].done;
      if(operation==='habit')archive.state.habits[0].title='Study '+iteration;
      if(operation==='project')archive.state.projects[0].title='Project '+iteration;
      snapshotJSON=JSON.stringify(archive);
      downBytes=upBytes=down=up=targetMs=snapshotMs=checkpointWrites=0;
      const start=performance.now();
      await engine.cycle();
      const localMs=performance.now()-start,sourceDownloads=down;
      if(operation!=='idle')await follower.read();
      if(iteration>=2)samples[operation].push({localMs,snapshotMs,targetMs,sourceDownloads,peerDownloads:down-sourceDownloads,downBytes,up,upBytes,checkpointWrites});
    }
  }
  return Object.fromEntries(Object.entries(samples).map(([op,rows])=>[
    op,Object.fromEntries(Object.keys(rows[0]).map(metric=>[metric,median(rows.map(row=>row[metric]))])),
  ]));
}

(async()=>{
  const roots=process.argv.slice(2);
  if(!roots.length||roots.length>2)throw Error('Usage: node scripts/benchmark-sync-phase2.cjs BASELINE_DIR [CANDIDATE_DIR]');
  const report={runtime:process.version,platform:process.platform,arch:process.arch,measuredSamples:5,results:[]};
  // Keep process startup and synthetic fixture generation outside timed runs.
  for(const scale of scales){
    const result={scale};
    for(let index=0;index<roots.length;index++)result[index===0?'baseline':'candidate']=await bench(roots[index],scale);
    report.results.push(result);
  }
  console.log(JSON.stringify(report,null,2));
})().catch(error=>{console.error(error);process.exitCode=1;});
