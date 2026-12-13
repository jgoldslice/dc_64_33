'use strict';
// Compare the actual markup builders from two trusted local revisions.
// Run from the repository root: node scripts/benchmark-task-rows.cjs <base> [candidate]
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const [base,candidate]=process.argv.slice(2);
if(!base)throw Error('Provide a local baseline commit');
const tasks=Array.from({length:500},(_,i)=>({
  id:i,title:'Design study '+i,dueDate:'2026-12-'+String(i%27+1).padStart(2,'0'),
  scheduledDate:'2026-12-10',scheduledTime:i%2?'08:30':'17:00',
  done:i%3===0,priority:i%10===0
}));
function builder(ref){
  const html=ref?execFileSync('git',['show',ref+':index.html'],{encoding:'utf8'}):fs.readFileSync('index.html','utf8');
  function section(start,end){
    const i=html.indexOf(start),j=html.indexOf(end,i);
    assert(i>=0&&j>i,'Expected planner source boundaries');
    return html.slice(i,j);
  }
  return vm.runInNewContext([
    section('const pad =','const palettes ='),
    section('const roman=','function eventRow('),
    'const ranks=new Map(ranked().map((t,i)=>[String(t.id),i+1]));',
    '()=>state.tasks.map(t=>taskRow(t,ranks)).join("")'
  ].join('\n'),{state:{tasks,projects:[],goals:[]}});
}
const render=[builder(base),builder(candidate)],samples=[[],[]];
assert.equal(render[0](),render[1](),'Task row markup changed');
for(let i=0;i<25;i++){
  for(const j of [i%2,1-i%2]){
    const start=performance.now();
    render[j]();
    if(i>=5)samples[j].push(performance.now()-start);
  }
}
for(const [i,list] of samples.entries()){
  list.sort((a,b)=>a-b);
  console.log([base,candidate||'working tree'][i],tasks.length,'rows',list.length,'runs',
    'median',((list[9]+list[10])/2).toFixed(2),'ms, p95',list[18].toFixed(2),'ms');
}
