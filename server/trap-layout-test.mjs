import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadGameSource } from './game-source.mjs';

const {files} = await loadGameSource(fileURLToPath(new URL('../에라마왕 개조판 1.28/', import.meta.url)));
files.set('ERB/TITLE.ERB', `@SYSTEM_TITLE
ADDCHARA 0
BOUGHT = -1
FLAG:300 = 64
FLAG:309 = 99
FLAG:328 = -1
CALL FILL_TRAP_SLOTS
PRINTFORML EMPTY:{RESULT}
ITEM:60 = 5
ITEM:61 = 5
ITEM:85 = 5
RESULT = 517
CALL USERSHOP
CALL FILL_TRAP_SLOTS
PRINTFORML AGAIN:{RESULT}
INPUT`);

for (const engine of ['engine-legacy','engine']) {
  test(engine + ' auto placement respects manual traps, stock and all nine floors', async () => {
    const {compile} = await import(`../tools/web-engine-probe/dist/${engine}.mjs`);
    const vm = compile(files);
    const game = vm.start({getTime:()=>1700000000000,getFont:()=>false});
    let input=null, output='';
    for(let i=0;i<300;i++){
      const {value,done}=await game.next(input);
      if(done) break;
      input=null;
      if(value.type==='content') output+=value.children.map(c=>c.text).join('');
      if(value.type==='wait') input='';
      if(value.type==='input'){
        if(output.includes('AGAIN:')) break;
        input='2';
      }
    }
    await game.return();
    assert.match(output,/EMPTY:-1/);
    assert.match(output,/26곳에 함정/);
    assert.match(output,/AGAIN:0/);
    const flag=id=>Number(vm.getValue('FLAG').get(vm,[id]));
    assert.equal(flag(1170),1);
    assert.equal(flag(300),64);
    assert.equal(flag(309),99);
    for(let floor=0;floor<9;floor++){
      const traps=[300,310,320].map(id=>flag(id+floor));
      assert.equal(new Set(traps).size,3);
      for(const id of traps) assert.ok([60,61,85,64].includes(id));
    }
    for(const id of [60,61,85]) assert.equal(vm.getValue('ITEM').get(vm,[id]),5n);
  });
}
