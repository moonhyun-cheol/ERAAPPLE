import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadGameSource} from './game-source.mjs';

const {files} = await loadGameSource(fileURLToPath(new URL('../에라마왕 개조판 1.28/', import.meta.url)));
files.set('ERB/TITLE.ERB', `@SYSTEM_TITLE
ADDCHARA 0
ADDCHARA 17
ADDCHARA 24
BOUGHT = -1
MONEY = 500
CFLAG:1:1 = 0
CFLAG:1:9 = 1
ABL:1:10 = 0
CFLAG:2:1 = 2
CFLAG:2:501 = 1
CALL WAR_CAPTURE, 1
CALL WAR_CAPTURE, 1
RESULT = 518
CALL USERSHOP
CALL WAR_ATTACK, 2, 100
PRINTFORML COMMAND:{RESULT},{FLAG:1711},{CFLAG:1:1701},{FLAG:1705},{MONEY}
CALL WAR_EXECUTION
CALL WAR_EXECUTION
CALL WAR_DAWN
PRINTFORML REFUSED:{CFLAG:1:1701},{FLAG:1700},{FLAG:1701}
CFLAG:2:12 = 1
CALL WAR_RAID, 2
PRINTFORML RESCUE:{CFLAG:2:12}
CFLAG:2:11 = 1
CALL WAR_RAID, 2
PRINTFORML REVENGE:{CFLAG:2:11}
FLAG:1703 = 1
CALL WAR_RAID, 2
PRINTFORML SPY:{CFLAG:2:1706}
FLAG:1700 = 30
CALL WAR_RAID, 2
PRINTFORML ARMY:{CFLAG:2:11},{CFLAG:2:12}
FLAG:1711 = 1
BASE:2:0 = 600
MAXBASE:2:1 = 1000
BASE:2:1 = 150
CALL DEATH_CHECK, 2
PRINTFORML CAPTURE:{RESULT},{CFLAG:2:1}
ITEM:77 = 1
ITEM:78 = 2
CALL FILL_TRAP_SLOTS
PRINTFORML OIL:{FLAG:300},{FLAG:310}
CALL WAR_PRISON
CALL WAR_PRISON
PRINTFORML LABOR:{MONEY},{CFLAG:1:1704}
DAY += 1
MONEY = 150
CALL WAR_PRISON
PRINTFORML RATION:{MONEY},{CFLAG:1:1704}
SAVEDATA 3, "council"
FLAG:1700 = 0
LOADDATA 3
INPUT`);
files.set('ERB/SYSTEM.ERB', files.get('ERB/SYSTEM.ERB').replace('@EVENTLOAD', `@EVENTLOAD
PRINTFORML RESTORE:{FLAG:1700},{FLAG:1711},{CFLAG:1:1704},{FLAG:1705}
INPUT
RETURN 0`));

for (const engine of ['engine-legacy','engine']) {
  test(engine+' war council, captains, revenge and capture',async()=>{
    const {compile}=await import(`../tools/web-engine-probe/dist/${engine}.mjs`);
    const saves=new Map();
    const game=compile(files).start({getTime:()=>1700000000000,getFont:()=>false,
      getSavedata:key=>saves.get(key),setSavedata:(key,value)=>saves.set(key,value)});
    const answers=['1','2','1','6','1','10','1','0','1','2','1','1','1'];
    let output='',input=null;
    for(let i=0;i<1500;i++){
      const {value,done}=await game.next(input);
      if(done) break;
      input=null;
      if(value.type==='content') output+=value.children.map(c=>c.text).join('')+'\n';
      if(value.type==='wait') input='';
      if(value.type==='input'){
        if(!answers.length) break;
        input=answers.shift();
      }
    }
    await game.return();
    assert.match(output,/LABOR:100,25/);
    assert.match(output,/RATION:0,15/);
    assert.match(output,/RESTORE:30,1,15,1/);
    for(const expected of ['COMMAND:140,2,1,1,0','REFUSED:0,12,1','RESCUE:5','REVENGE:5','SPY:1','ARMY:10,10','CAPTURE:2,0','OIL:77,78']){
      assert.ok(output.split('\n').includes(expected),expected+'\n'+output.slice(-550));
    }
  });
}
