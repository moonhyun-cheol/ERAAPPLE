import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadGameSource } from './game-source.mjs';

const { files } = await loadGameSource(fileURLToPath(new URL('../에라마왕 개조판 1.28/', import.meta.url)));
files.set('ERB/TITLE.ERB', `@SYSTEM_TITLE
ADDCHARA 0
ADDCHARA 17
ADDCHARA 24
FLAG:837 = 2
FLAG:840 = 1
FLAG:841 = 1
FLAG:842 = 1
FLAG:844 = 4095
MONEY = 10000
ITEM:101 = 20
ITEM:61 = 0
DAY = 27
FLAG:1152 = 35
MONEY = 0
CALL ABYSS_MORNING
PRINTFORML HELD:{FLAG:1152},{FLAG:1151}
MONEY = 10000
DAY += 1
CALL ABYSS_MORNING
PRINTFORML STILL:{FLAG:1152},{FLAG:1151}
FLAG:1152 = 0
REPEAT 52
    DAY += 1
    CALL ABYSS_MORNING
    CALL ABYSS_MORNING
REND
PRINTFORML DONE:{FLAG:1151},{FLAG:1153},{FLAG:1155}
CALL DEPTH_REPORT
CALL DEPTH_INCOME
PRINTFORML FUNDS:{MONEY},{ITEM:101},{ITEM:61}
PRINTFORML SCORE:{FLAG:1160+FLAG:1161+FLAG:1162+FLAG:1163+FLAG:1164+FLAG:1165+FLAG:1166+FLAG:1167}
FLAG:1160 = 0
FLAG:1161 = 0
FLAG:1163 = 0
FLAG:1165 = 0
CALL DEPTH_VERDICT
CALL DEPTH_ENDING
LOCAL:9 = FLAG:1137
FLAG:1137 = 1
DAY:2 = 1
ITEM:101 = 5
ITEM:61 = 97
CALL DEPTH_DAWN
CALL DEPTH_DAWN
PRINTFORML MONTH:{ITEM:101},{ITEM:61}
DAY += 28
CALL DEPTH_DAWN
PRINTFORML FULL:{ITEM:101},{ITEM:61}
FLAG:1137 = LOCAL:9
INPUT`);

for (const engine of ['engine-legacy', 'engine']) {
  for (const route of [1, 2]) {
    test(`${engine} all 50 depth encounters, route ${route}`, async () => {
      const { compile } = await import(`../tools/web-engine-probe/dist/${engine}.mjs`);
      const vm = compile(files);
      vm.random.state = 1234 + route;
      const game = vm.start({getTime: () => 1700000000000, getFont: () => false});
      let output = '', input = null;
      const seen = new Set();
      const flag = index => Number(vm.getValue('FLAG').get(vm, [index]));
      let prompts = 0;
      try {
        for (let i = 0; i < 8000; i++) {
          const {done, value} = await game.next(input);
          if (done) break;
          input = null;
          if (value.type === 'content') output += value.children.map(c => c.text).join('') + '\n';
          if (value.type === 'wait') input = '';
          if (value.type !== 'input') continue;
          if (output.includes('FULL:')) break;
          prompts++;
          if (prompts <= 2) {
            input = prompts === 1 ? '1' : '0';
            continue;
          }
          const id = flag(1152);
          assert.ok(id > 0 && id <= 50 && !seen.has(id), output.slice(-300));
          if (id === 50) assert.equal(seen.size, 49);
          seen.add(id);
          input = String(route);
        }
        assert.match(output, /HELD:35,0/);
        assert.match(output, /STILL:35,0/);
        assert.equal(seen.size, 50, output.slice(-650));
        assert.equal(output.split('어젯밤의 소식 ·').length - 1, 50);
        assert.ok(output.includes(`DONE:50,0,${route}`));
        assert.ok(output.includes('가라앉은 왕좌'));
        assert.ok(output.includes('MONTH:4,99'));
        assert.ok(output.includes('FULL:4,99'));
        assert.ok(output.includes('SCORE:52'));
        assert.ok(output.includes('FUNDS:'));
        for (let id = 1; id <= 50; id++) assert.equal(flag(1100 + id), route);
      } finally {
        await game.return();
      }
    });
  }
}
