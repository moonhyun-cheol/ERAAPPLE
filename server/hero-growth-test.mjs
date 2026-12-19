import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadGameSource} from './game-source.mjs';

const {files} = await loadGameSource(fileURLToPath(new URL('../에라마왕 개조판 1.28/', import.meta.url)));
files.set('ERB/TITLE.ERB', `@SYSTEM_TITLE
ADDCHARA 0
ADDCHARA 17
ADDCHARA 24
CFLAG:0:9 = 20
CFLAG:1:1 = 2
CFLAG:1:9 = 1
CFLAG:2:1 = 3
CFLAG:2:9 = 1
EXP:1:80 = MONSTER_KILL_EXP(1, 5, 10)
PRINTFORML KILL:{EXP:1:80},{MONSTER_KILL_EXP(2,5,10)}
CALL LVUP, 1
PRINTFORML LEVEL:{CFLAG:1:9},{EXP:1:80},{LEVEL_EXP_REQUIRED(1)},{LEVEL_EXP_REQUIRED(2)},{LEVEL_EXP_REQUIRED(0)}
FLAG:5 = 2
FLAG:60 = 4
FOR DAY, 1, 15
    CALL WEEKLY_HERO_GROWTH
    PRINTFORML WEEK:{DAY},{FLAG:60}
NEXT
FLAG:5 = 0
DAY = 21
CALL WEEKLY_HERO_GROWTH
FLAG:5 = 2
CFLAG:0:9 = 6
DAY = 28
CALL WEEKLY_HERO_GROWTH
PRINTFORML STOP:{FLAG:60}
INPUT`);

for (const name of ['engine-legacy','engine']) {
  test(name+' hero experience, party roles and weekly reinforcement',async()=>{
    const {compile}=await import(`../tools/web-engine-probe/dist/${name}.mjs`);
    const game=compile(files).start({getTime:()=>1700000000000,getFont:()=>false});
    let output='';
    for(let i=0;i<200;i++){
      const {value,done}=await game.next();
      if(done || value.type==='input') break;
      if(value.type==='content') output+=value.children.map(c=>c.text).join('')+'\n';
    }
    await game.return();
    assert.match(output,/KILL:100,750/);
    assert.match(output,/LEVEL:3,0,80,20,2010/);
    for(let day=1;day<=14;day++) assert.ok(output.includes(`WEEK:${day},${4+Math.floor(day/7)}\n`),output);
    assert.match(output,/STOP:6/);
  });
}
