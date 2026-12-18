import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadGameSource} from './game-source.mjs';
const {files}=await loadGameSource(fileURLToPath(new URL('../에라마왕 개조판 1.28/',import.meta.url)));
const scenarios = [ // A B C, attempts, stock, auto, avoidance, expected stock
  [60,-1,-1,2,5,0,0,3], [-1,60,-1,1,5,0,0,4], [-1,-1,60,1,5,0,0,4],
  [60,-1,60,1,5,0,0,3], [60,-1,-1,1,0,64,0,0], [60,-1,-1,1,5,64,100,5],
  [60,-1,-1,1,5,0,100,5], [-1,-1,-1,1,5,0,0,5]
];
files.set('ERB/TITLE.ERB',files.get('ERB/TITLE.ERB').replace('@SYSTEM_TITLE',`@SYSTEM_TITLE
ADDCHARA 0
MASTER = 0
TARGET = 0
CALL SUMMON_MONSTER, 0
A = 0
CFLAG:A:1 = 2
CFLAG:A:501 = 1
TALENT:A:314 = 5
MAXBASE:A:0 = 100
MAXBASE:A:1 = 100
${scenarios.map(([a,b,c,n,stock,auto,avoid],i)=>`FLAG:300 = ${a}
FLAG:310 = ${b}
FLAG:320 = ${c}
FLAG:5 = ${auto}
MONEY = 500
ITEM:60 = ${stock}
CFLAG:A:512 = ${avoid}
CFLAG:A:513 = 0
D:4 = ${n}
CALL DUNGEON_TRAP
PRINTFORML CHECK${i}:{ITEM:60},{MONEY},{CFLAG:A:860},{CFLAG:A:513};`).join('\n')}
PRINTL FINISHED
INPUT`));
for (const engine of ['engine-legacy','engine']) test(engine+' summon and trap accounting',async()=>{
  const {compile}=await import(`../tools/web-engine-probe/dist/${engine}.mjs`);
  const vm=compile(files), game=vm.start({getTime:()=>1700000000000,getFont:()=>false,getSavedata:()=>undefined,setSavedata:()=>{}});
  let text='';
  for(let i=0;i<500;i++){
    const {value:e,done}=await game.next(null);
    if(done || e.type==='input') break;
    if(e.type==='content') text+=e.children.map(c=>c.text).join('');
  }
  await game.return();
  assert.ok(text.includes('FINISHED'),text);
  assert.equal(text.split('소환했습니다').length-1,5,text);
  scenarios.forEach((s,i)=>assert.ok(text.includes(`CHECK${i}:${s[7]},500,0,${s[7]<s[4]?60:0}`),text));
});
