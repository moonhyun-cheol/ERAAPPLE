import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadGameSource } from './game-source.mjs';

const {files} = await loadGameSource(fileURLToPath(new URL('../에라마왕 개조판 1.28/', import.meta.url)));
// Only in memory: expose the event body as a callable function and simulate a paid purchase.
const shop = 'ERB/SHOP_ITEM.ERB';
files.set(shop, files.get(shop).replace('@EVENTBUY', '@TEST_BUY'));
const title = 'ERB/TITLE.ERB';
files.set(title, files.get(title).replace('@SYSTEM_TITLE', `@SYSTEM_TITLE
ADDCHARA 0
${[2,3].flatMap(div => [0,1,2,3,5,17,18,27,999].map(n => `ITEM:100 = ${n}
CALL INVASION_DEPLOY, 100, ${div}, 10
PRINTFORML DEPLOY ${n}/${div}: {ITEM:100},{RESULT}`)).join('\n')}
ITEM:100 = 599
ITEM:101 = 1
CALL INVASION
ITEM:100 = 0
ITEM:101 = 0
FLAG:81 = 10000
FLAG:86 = 10000
FLAG:88 = 10000
FLAG:90 = 10000
CALL GATE_JOURNAL
CALL GATE_JOURNAL
CALL GATE_JOURNAL
CALL INVASION_EVENT, 1
CALL INVASION_EVENT, 2
CALL INVASION_EVENT, 3
CALL INVASION_EVENT, 4
CALL INVASION_EVENT, 4
MONEY = 8000
ITEM:41 = 3
BOUGHT = 41
CALL TEST_BUY
SAVEDATA 99, "checkpoint"
FLAG:797 = 0
MONEY = 0
LOADGAME`));
for (const engine of ['engine-legacy', 'engine']) test(engine + ' campaign milestones, refund and recovery', async () => {
  const {compile} = await import('../tools/web-engine-probe/dist/' + engine + '.mjs');
  const vm = compile(files), store = new Map();
  const game = vm.start({getTime:()=>1700000000000, getFont:()=>false,
    getSavedata:key=>store.get(key), setSavedata:(key,data)=>store.set(key,data)});
  const get = (name,...indices) => vm.getValue(name).get(vm,indices);
  let text = '', input = null;
  for (let i=0; i<1200; i++) {
    const {value:e,done} = await game.next(input);
    input = null;
    if (done || get('LASTLOAD_NO') === 99n) break;
    if (e.type === 'content') text += e.children.map(c=>c.text).join('');
    if (e.type === 'input') input = text.includes('[99] 자동 저장') ? '99' : text.includes('인간계 1/5') ? '100' : '999';
    if (e.type === 'input' && text.includes('직접 서명한다') && !text.includes('인간계 1/5')) input = '2';
    if (e.type === 'wait') input = '';
  }
  await game.return();
  assert.ok(text.includes('출격 299체 / 잔류 301체'));
  assert.ok(text.includes('출격 199체 / 잔류 401체'));
  for (const div of [2,3]) for (const n of [0,1,2,3,5,17,18,27,999]) {
    const sent = Math.floor(n/div);
    const power = sent ? 10*(1+Math.floor(sent/9)) : 0;
    assert.ok(text.includes(`DEPLOY ${n}/${div}: ${n-sent},${power}`), `deploy ${n}/${div}: ${text.slice(0,500)}`);
  }
  assert.equal(text.split('이불 속에서 두 번째 종').length,2);
  assert.equal(text.match(/\/5 \|/g)?.length,20);
  assert.ok(text.includes('[99] 자동 저장'));
  assert.equal(get('LASTLOAD_NO'),99n);
  assert.equal(get('FLAG',797),4n);
  assert.equal(text.split('벽 너머에서 웃음').length,2);
  assert.match(text,/답은 어디서 오나요/);
  assert.equal(get('MONEY'),10000n);
  assert.equal(get('ITEM',41),2n);
  for (const id of [93,94,95,96]) assert.equal(get('FLAG',id),5n);
});
