import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadGameSource } from './game-source.mjs';

const { files } = await loadGameSource(fileURLToPath(new URL('../에라마왕 개조판 1.28/', import.meta.url)));
files.set('ERB/TITLE.ERB', `@SYSTEM_TITLE
ADDCHARA 0
ADDCHARA 17
ADDCHARA 12
ADDCHARA 14
CFLAG:2:1 = 2
CFLAG:2:531 = 1
CFLAG:2:532 = 3
CFLAG:1:1 = 3
CFLAG:1:500 = 4
CFLAG:1:530 = 1
CFLAG:1:533 = 2
CALL SELECT_ATKER, 2, 0
PRINTFORML SPY_A:{RESULT}
CALL SELECT_ATKER, 2, 1
PRINTFORML LEADER:{RESULT}
CFLAG:2:531 = 3
CFLAG:2:532 = 1
CALL SELECT_ATKER, 2, 0
PRINTFORML SPY_B:{RESULT}
CFLAG:2:531 = 0
CALL SELECT_ATKER, 2, 0
PRINTFORML ONLY_LEADER:{RESULT}
CFLAG:1:500 = 0
CALL SELECT_ATKER, 2, 0
PRINTFORML ORDINARY:{RESULT}
CFLAG:1:500 = 4
CALL CHECK_TEMPTATION_ODDS
MAXBASE:2:0 = 1000
MAXBASE:2:1 = 300
BASE:2:0 = 20
BASE:2:1 = 0
TALENT:1:83 = 0
CFLAG:1:151 = 0
CFLAG:1:9 = 10
CALL DUNGEON, 1
PRINTFORML CAPTURED:{CFLAG:2:1}
PRINTL DONE
INPUT

@CHECK_TEMPTATION_ODDS
MAXBASE:2:0 = 1000
MAXBASE:2:1 = 300
BASE:2:0 = 20
BASE:2:1 = 0
CFLAG:2:9 = 7
CALL PREPARE_TEMPTATION(2)
PRINTFORML ODDS:{RESULT:0},{RESULT:1}
`);

for (const engine of ['engine-legacy', 'engine']) {
  test(`${engine} excludes infiltrators from attack rotation and preserves betrayal and temptation odds`, async () => {
    const { compile } = await import(`../tools/web-engine-probe/dist/${engine}.mjs`);
    const vm = compile(files);
    vm.random.state = 0x51ed;
    const game = vm.start({ getTime: () => 1700000000000, getFont: () => false });
    let input = null;
    let output = '';
    try {
      for (let index = 0; index < 500; index++) {
        const { done, value } = await game.next(input);
        if (done) break;
        input = null;
        if (value.type === 'content') output += value.children.map(child => child.text).join('') + '\n';
        if (value.type === 'input' && output.includes('DONE')) break;
        if (value.type === 'input') input = '1';
        if (value.type === 'wait') input = '';
      }
    } finally {
      await game.return();
    }
    for (const marker of ['SPY_A:3', 'LEADER:2', 'SPY_B:3', 'ONLY_LEADER:2', 'ORDINARY:1',
      'CAPTURED:0', 'ODDS:3564,57', 'DONE']) {
      assert.ok(output.split('\n').includes(marker), output);
    }
  });
}
