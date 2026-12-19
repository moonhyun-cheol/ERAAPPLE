import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadGameSource } from './game-source.mjs';

const { files } = await loadGameSource(fileURLToPath(new URL('../에라마왕 개조판 1.28/', import.meta.url)));
files.set('ERB/TITLE.ERB', `@SYSTEM_TITLE
ADDCHARA 0
ADDCHARA 17
ADDCHARA 24
CFLAG:1:1 = 0
CFLAG:2:1 = 0
FLAG:797 = 3
FLAG:800 = 1
FLAG:1151 = 49
FLAG:837 = 2
MONEY = 100000
BOUGHT = -1
REPEAT 49
    FLAG:(1101 + COUNT) = 1
REND
RESULT = 515
CALL USERSHOP
DAY += 1
CALL RETAINER_HALL
CALL DEPTH_INCOME
RESULT = 511
CALL USERSHOP
PRINTFORML DONE:{CHARANUM},{CFLAG:3:9},{FLAG:1160},%NAME:3%
SAVEDATA 3, "retainers"
FLAG:1201 = 0
LOADDATA 3
INPUT`);
files.set('ERB/SYSTEM.ERB', files.get('ERB/SYSTEM.ERB').replace('@EVENTLOAD', `@EVENTLOAD
PRINTFORML RESTORED:{FLAG:1201},{GETCHARA(301)},{CFLAG:3:9},%NAME:3%
INPUT
RETURN 0`));

for (const engine of ['engine-legacy','engine']) {
  test(engine + ' recruits, daily training, oaths, income and reload', async () => {
    const {compile} = await import(`../tools/web-engine-probe/dist/${engine}.mjs`);
    const vm = compile(files);
    const store = new Map();
    const game = vm.start({getTime:()=>1700000000000,getFont:()=>false,
      getSavedata:k=>store.get(k),setSavedata:(k,v)=>store.set(k,v)});
    const answers = [];
    for (let i=1;i<=49;i++) answers.push(i,1,1,1,0);
    answers.push(0);
    for (let i=1;i<=49;i++) answers.push(i,1,i%2+1,0);
    answers.push(0,0);
    let output='', input=null;
    try {
      for(let n=0;n<40000;n++){
        const {value,done}=await game.next(input);
        if(done) break;
        input=null;
        if(value.type==='content') output+=value.children.map(c=>c.text).join('')+'\n';
        if(value.type==='wait') input='';
        if(value.type==='input'){
          if(!answers.length) break;
          input=String(answers.shift());
        }
      }
    } catch(e){throw Error(output.slice(-300)+' '+e.message+' '+JSON.stringify(e.trace));}
    assert.ok(output.includes('DONE:50,3,0,엘루네'),output.slice(-450));
    assert.ok(output.includes('RESTORED:3,3,3,엘루네'),output.slice(-250));
    assert.ok(output.includes('총 49명'),output.slice(-550));
    assert.match(output,/심층 수입 · 160G .*낙하 2/);
    const flag = i=>Number(vm.getValue('FLAG').get(vm,[i]));
    for(let i=1;i<=49;i++){
      assert.equal(flag(1200+i),3);
      assert.equal(flag(1400+i),i%2+1);
      assert.equal(flag(1500+i),1);
    }
  });
}
