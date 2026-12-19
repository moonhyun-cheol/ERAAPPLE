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
BOUGHT = -1
FLAG:300 = 60
FLAG:310 = 60
FLAG:327 = 61
FLAG:320 = 64
TALENT:0:327 = 0
ITEMSALES:64 = 1
ITEM:60 = 2
ITEM:61 = 4
ITEM:64 = 0
P = 123
${[79,80,80,80].map((cash,i)=>`MONEY = ${cash}
RESULT = 509
CALL USERSHOP
PRINTFORML ORDER${i}:{MONEY},{ITEM:60},{ITEM:61},{ITEM:64},{P},{ITEMSALES:64},{ITEMSALES:60};`).join('\n')}
ADDCHARA 17
ADDCHARA 24
CFLAG:1:1 = 3
CFLAG:1:501 = 2
CFLAG:2:1 = 12
DAY = 12
CALL BASE_DEFENSE, 1
ITEM:100 += 7
ITEM:61 -= 5
DAY = 13
CALL BASE_DEFENSE, 1
ITEM:100 += 3
CALL BASE_DEFENSE, 1
RESULT = 510
CALL USERSHOP
PRINTFORML REPORT:{FLAG:785},{FLAG:788},{FLAG:789},{ITEM:61},{MONEY};
; Gas trap on the second party member used to abort in PARTY_FIND.
A = 0
CFLAG:A:1 = 2
CFLAG:A:501 = 1
CFLAG:A:503 = 0
MAXBASE:A:0 = 100
MAXBASE:A:1 = 100
BASE:A:0 = 100
BASE:A:1 = 100
CFLAG:A:533 = 1
CFLAG:1:531 = 2
CFLAG:1:532 = A
FLAG:300 = 64
FLAG:310 = 0
FLAG:320 = 0
FLAG:5 = 32
ITEM:64 = 2
CFLAG:A:512 = 0
CFLAG:A:513 = 0
D:4 = 1
CALL DUNGEON_TRAP
PRINTFORML GAS_CHECK:{ITEM:64},{CFLAG:A:513};
PRINTL FINISHED
INPUT`));
for (const engine of ['engine-legacy','engine']) test(engine+' summon and trap accounting',async()=>{
  const {compile}=await import(`../tools/web-engine-probe/dist/${engine}.mjs`);
  const vm=compile(files);
  vm.random.state=0x51ed;
  const game=vm.start({getTime:()=>1700000000000,getFont:()=>false,getSavedata:()=>undefined,setSavedata:()=>{}});
  let text='', input=null;
  const answers=['5','5','0','5','1','5','509','0'];
  for(let i=0;i<500;i++){
    const {value:e,done}=await game.next(input);
    input=null;
    if(done) break;
    if(e.type==='input') {
      if(!answers.length) break;
      input=answers.shift();
    }
    if(e.type==='content') text+=e.children.map(c=>c.text).join('');
  }
  await game.return();
  assert.ok(text.includes('FINISHED'),text);
  assert.ok(text.includes('핑크빛 가스가 짙게 깔리기 시작했다'),text.slice(-500));
  assert.match(text,/GAS_CHECK:(1,64|2,0)/);
  for(const line of ['침입 0명 · 요격 1명','이후 순변동 3체','8층 · 화살형함정 재고 소진','REPORT:13,7,-5,0,80'])
    assert.ok(text.includes(line),text.slice(-700));
  assert.equal(text.split('일반 던전 · 함정 창고').length-1,5);
  assert.ok(text.includes('총 80포인트 · 구매 후 잔액 0'),text);
  ['79,2,4','80,2,4','0,5,5','80,5,5'].forEach((s,i)=>
    assert.ok(text.includes(`ORDER${i}:${s},0,123,1,0`),text));
  assert.equal(text.split('소환했습니다').length-1,5,text);
  scenarios.forEach((s,i)=>assert.ok(text.includes(`CHECK${i}:${s[7]},500,0,${s[7]<s[4]?60:0}`),text));
});

for (const engine of ['engine-legacy','engine']) test(engine+' roster paging, filters and individual routing',async()=>{
  const {compile}=await import(`../tools/web-engine-probe/dist/${engine}.mjs`);
  const source=new Map(files);
  source.set('ERB/TITLE.ERB',`@SYSTEM_TITLE
ADDCHARA 0
REPEAT 105
 ADDCHARA 17
REND
CALLNAME:100 = 별빛
CFLAG:100:1 = 3
CFLAG:100:501 = 4
CFLAG:101:1 = 2
CFLAG:105:1 = 0
TALENT:102:애정 = 1
BOUGHT = -1
RESULT = 511
CALL USERSHOP
PRINTL ROSTER_END
INPUT`);
  const key='ERB/CHARA_INFO.ERB';
  source.set(key,source.get(key).replace('@CHARA_INFO_INDIVIDUAL(ARG)',`@CHARA_INFO_INDIVIDUAL(ARG)
PRINTFORML PICK:{ARG};
RETURN 0
@ORIGINAL_INDIVIDUAL(ARG)`));
  const game=compile(source).start({getTime:()=>1700000000000,getFont:()=>false,getSavedata:()=>undefined,setSavedata:()=>{}});
  const answers='21 1 20 6 13 2 1 12 1 14 1 15 별빛 1 15 없음 1 11 1 0'.split(' ');
  let text='',input=null;
  for(let i=0;i<3000;i++){
    const {value:e,done}=await game.next(input);
    if(done) break;
    input=null;
    if(e.type==='content') text+=e.children.map(c=>c.text).join('');
    if(e.type==='input'||e.type==='inputs'){
      if(!answers.length) break;
      input=answers.shift();
    }
  }
  await game.return();
  assert.ok(text.includes('ROSTER_END'),text.slice(-300));
  assert.ok(text.includes('4F요격중') && text.includes('총 0명'));
  assert.deepEqual([...text.matchAll(/PICK:(\d+)/g)].map(m=>Number(m[1])),[97,100,100,101,102,100,105]);
});

for (const engine of ['engine-legacy','engine']) test(engine+' favorites survive rename, deletion and reload',async()=>{
  const {compile}=await import(`../tools/web-engine-probe/dist/${engine}.mjs`);
  const source=new Map(files), store=new Map();
  source.set('ERB/TITLE.ERB',`@SYSTEM_TITLE
ADDCHARA 0
ADDCHARA 17
ADDCHARA 24
ADDCHARA 17
SAVESTR:2 = 릴리
CALL BASE_ROSTER
CALLNAME:2 = 별빛
DELCHARA 1
PRINTL AFTER_DELETE
CALL BASE_ROSTER
SAVEDATA 99, "favorite"
CALL SET_FAVORITES, 1
PRINTFORML CLEARED:{CFLAG:1:700}
LOADGAME`);
  const vm=compile(source);
  const game=vm.start({getTime:()=>1700000000000,getFont:()=>false,getSavedata:k=>store.get(k),setSavedata:(k,v)=>store.set(k,v)});
  const get=(name,...idx)=>vm.getValue(name).get(vm,idx);
  const answers=['2','6','2','0','16','1','999','0','99'];
  let text='',input=null;
  for(let i=0;i<3000;i++){
    const {value:e,done}=await game.next(input);
    if(done || get('LASTLOAD_NO')===99n) break;
    input=null;
    if(e.type==='content') text+=e.children.map(c=>c.text).join('');
    if(e.type==='wait') input='';
    if(e.type==='input') input=answers.shift() ?? '999';
  }
  await game.return();
  assert.match(text.split('AFTER_DELETE')[1]??'',/별빛 · #1 Lv\.\d+ ·[^]*즐겨찾기 ★[^]*총 1명/);
  assert.ok(text.includes('CLEARED:0'),text.slice(-250));
  assert.equal(get('LASTLOAD_NO'),99n);
  assert.equal(get('CFLAG',1,700),2n);
  assert.equal(get('CALLNAME',1),'별빛');
  assert.equal(get('CFLAG',2,700),0n);
});

for (const engine of ['engine-legacy','engine']) test(engine+' progress: family, level threshold and story hints',async()=>{
  const {compile}=await import(`../tools/web-engine-probe/dist/${engine}.mjs`);
  const source=new Map(files);
  source.set('ERB/TITLE.ERB',`@SYSTEM_TITLE
ADDCHARA 0
ADDCHARA 17
ADDCHARA 24
CALLNAME:1 = 별빛
CFLAG:2:9 = 29
TALENT:2:291 = 1
EXP:2:80 = 299
FLAG:223 = 1
FLAG:794 = 4
DAY = 52
FLAG:793 = 52
CALL CHARA_INFO_INDIVIDUAL, 2
CFLAG:1:1 = 0
CFLAG:2:1 = 0
CALL CHARA_PROGRESS, 2
DAY += 1
CALL CHARA_PROGRESS, 2
FLAG:795 = 1
EXP:2:80 += 1
CALL CHARA_PROGRESS, 2
CALL LVUP, 2
PRINTFORML CHECK:{CFLAG:2:9}/{EXP:2:80}/{TALENT:2:291}/{FLAG:794}/{FLAG:793}
FLAG:794 = 3
CALL CHARA_PROGRESS, 1
PRINTL PROGRESS_END
INPUT`);
  const game=compile(source).start({getTime:()=>1700000000000,getFont:()=>false,getSavedata:()=>undefined,setSavedata:()=>{}});
  const answers=['12','999'];
  let text='',input=null;
  for(let i=0;i<2000;i++){
    const {value:e,done}=await game.next(input);
    if(done || text.includes('PROGRESS_END')) break;
    input=null;
    if(e.type==='content') text+=e.children.map(c=>c.text).join('');
    if(e.type==='wait') input='';
    if(e.type==='input') input=answers.shift()??'999';
  }
  await game.return();
  for(const hint of ['다음 레벨까지 1 필요','가족 · 별빛','다음 날 다시','첫 교전 결과가 필요','경험치 충족','거점 508번','CHECK:30/0/0/4/52','자매 이야기 · 완료','PROGRESS_END'])
    assert.ok(text.includes(hint),hint+': '+text.slice(-450));
});
