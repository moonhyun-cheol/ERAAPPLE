import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadGameSource } from './game-source.mjs';

const { files } = await loadGameSource(fileURLToPath(new URL('../에라마왕 개조판 1.28/', import.meta.url)));
const councilFiles = new Map(files);
const morningFiles = new Map(files);
morningFiles.set('ERB/TITLE.ERB', `@SYSTEM_TITLE
ADDCHARA 0
DAY = 1
CALL ABYSS_MORNING
PRINTFORML QUIET:{FLAG:851}
FLAG:852 = 1
CALL ABYSS_MORNING
CALL ABYSS_MORNING
PRINTFORML PENDING:{FLAG:835 > 0},{FLAG:833}
REPEAT 6
    DAY += 1
    CALL ABYSS_MORNING
    CALL ABYSS_MORNING
REND
PRINTFORML TAX:{FLAG:833},{FLAG:837},{FLAG:840}
DAY += 1
FLAG:86 += 100
CALL ABYSS_MORNING
PRINTFORML BORDER:{FLAG:841}
DAY += 1
FLAG:800 += 1
CALL ABYSS_MORNING
PRINTFORML WITNESS:{FLAG:842}
DAY += 1
CALL ABYSS_MORNING
PRINTFORML PETITION:{FLAG:844 > 0}
INPUT`);
const mixedFiles = new Map(files);
mixedFiles.set('ERB/TITLE.ERB', `@SYSTEM_TITLE
ADDCHARA 0
ADDCHARA 17
ADDCHARA 24
FLAG:837 = 2
FLAG:844 = 19
FLAG:845 = 19
FLAG:800 = 1
FLAG:794 = 1
CFLAG:1:1 = 3
CFLAG:1:500 = 4
CALL ABYSS_TAX
PRINTFORML NEXT:{FLAG:843}
DAY = 2
CALL ABYSS_CHAIR
PRINTFORML NEXT:{FLAG:843}
DAY = 3
CALL ABYSS_WITNESS
PRINTFORML ATTENTION:{FLAG:803}
CFLAG:1:1 = 0
CFLAG:2:1 = 0
CALL ABYSS_CHAIR
CALL ABYSS_WITNESS
PRINTL END_TEST
INPUT`);

async function playCouncil(engine, source, answers) {
  const { compile } = await import(`../tools/web-engine-probe/dist/${engine}.mjs`);
  const vm = compile(source);
  vm.random.state = 123;
  const game = vm.start({ getTime: () => 1700000000000, getFont: () => false });
  let input = null;
  let output = '';
  try {
    for (let i = 0; i < 2000; i++) {
      const { done, value } = await game.next(input);
      if (done) break;
      input = null;
      if (value.type === 'content') output += value.children.map(c => c.text).join('') + '\n';
      if (value.type === 'wait') input = '';
      if (value.type === 'input') {
        if (!answers.length) break;
        input = answers.shift();
      }
    }
  } finally {
    await game.return();
  }
  assert.equal(answers.length, 0);
  return output;
}

for (const engine of ['engine-legacy', 'engine']) {
  test(`${engine} morning progression without archive or council inputs`, async () => {
    const output = await playCouncil(engine, morningFiles, ['0','1','1','1','1','1','2','1','2','2']);
    for (const marker of ['QUIET:0','PENDING:1,0','TAX:15,1,2','원정대가 수레','BORDER:1',
      '쿠델리아가 돌아온 순간','WITNESS:2','PETITION:1']) {
      assert.ok(output.includes(marker), marker + '\n' + output.slice(-500));
    }
  });
  test(`${engine} petitions, infiltrator and sisters affect mixed routes`, async () => {
    const output = await playCouncil(engine, mixedFiles, ['2','2','1','1','2']);
    for (const marker of ['NEXT:2','NEXT:3','잠입 중인 마오','두 자매','쿠델리아가 돌아올 때마다',
      'ATTENTION:1','빈 관의 행렬','이름 없는 여관','END_TEST']) assert.ok(output.includes(marker), marker);
  });
}
councilFiles.set('ERB/TITLE.ERB', `@SYSTEM_TITLE
ADDCHARA 0
BOUGHT = -1
FLAG:837 = 1
FLAG:838 = 1
FLAG:846 = 1
MONEY = 0
CALL ABYSS_PETITION
PRINTFORML HELD:{FLAG:846},{FLAG:844}
MONEY = 1000
ITEM:61 = 10
ITEM:101 = 10
RESULT = 514
CALL USERSHOP
PRINTFORML TAX:{FLAG:840},{FLAG:841}
DAY = 3
CALL ABYSS_COUNCIL
DAY = 5
CALL ABYSS_COUNCIL
REPEAT 11
    DAY += 1
    CALL ABYSS_COUNCIL
REND
CALL ABYSS_REPORT
PRINTFORML END:{FLAG:840},{FLAG:841},{FLAG:842},{FLAG:844},{FLAG:845},{FLAG:803}
PRINTFORML RATES:{FLAG:848},{FLAG:849},{FLAG:850}
ITEM:61 = 98
MONEY = 0
ITEM:101 = 0
CALL ABYSS_ESTATE
CALL ABYSS_ESTATE
PRINTFORML SETTLED:{MONEY},{ITEM:101},{ITEM:61}
INPUT`);

for (const engine of ['engine-legacy', 'engine']) {
  for (const choice of ['1', '2']) {
    test(`${engine} chapters 2–4 and all petitions, route ${choice}`, async () => {
      const answers = ['1', '2','0','2',choice,'2','1',choice,'1','0',
        '1',choice,'0','1',choice,'1','0', ...Array(11).fill(['2',choice,'0']).flat()];
      const output = await playCouncil(engine, councilFiles, answers);
      const markers = choice === '1'
        ? ['END:1,1,1,4095,4095,2', 'RATES:1060,18,5', 'SETTLED:1660,18,99', '세 번째 의자']
        : ['END:2,2,2,4095,0,0', 'RATES:1270,0,13', 'SETTLED:1870,0,99', '왕의 뒷문'];
      for (const marker of ['HELD:1,0', `TAX:${choice},0`, '접이식 의자', ...markers]) {
        assert.ok(output.includes(marker), marker + '\n' + output.slice(-480));
      }
      assert.equal(output.split('결정을 영지 장부에 기록했다').length - 1, 12);
    });
  }
}
files.set('ERB/TITLE.ERB', `@SYSTEM_TITLE
ADDCHARA 0
DAY = 26
BOUGHT = -1
RESULT = 513
CALL USERSHOP
PRINTFORML FIRST:{FLAG:833}
REPEAT 3
    DAY += 1
    CALL ABYSS_ARCHIVE
REND
PRINTFORML BUILT:{FLAG:833},{FLAG:836},{FLAG:837}
MONEY = 0
ITEM:101 = 0
DAY += 2
CALL ABYSS_ESTATE
PRINTFORML EARLY:{MONEY},{ITEM:101}
DAY += 1
CALL ABYSS_ESTATE
CALL ABYSS_ESTATE
PRINTFORML PAID:{MONEY},{ITEM:101}
INPUT`);

for (const engine of ['engine-legacy', 'engine']) {
  for (const choice of ['1', '2']) {
    test(`${engine} abyss estate ${choice}`, async () => {
      const { compile } = await import(`../tools/web-engine-probe/dist/${engine}.mjs`);
      const vm = compile(files);
      vm.random.state = 32;
      const game = vm.start({ getTime: () => 1700000000000, getFont: () => false });
      const answers = ['1','2','3','0','3',choice,'3','0',
        '3',choice,'0','3',choice,'0','3',choice,'3',choice,'0'];
      let input = null;
      let output = '';
      try {
        for (let i = 0; i < 1200; i++) {
          const { value, done } = await game.next(input);
          if (done) break;
          input = null;
          if (value.type === 'content') output += value.children.map(c => c.text).join('') + '\n';
          if (value.type === 'wait') input = '';
          if (value.type === 'input') {
            if (!answers.length) break;
            input = answers.shift();
          }
        }
      } finally {
        await game.return();
      }
      assert.match(output, /FIRST:(1|2|4|8)\n/);
      assert.match(output, /EARLY:0,0/);
      assert.ok(output.includes(choice === '1' ? 'BUILT:15,15,1' : 'BUILT:15,0,2'), output.slice(-600));
      assert.ok(output.includes(choice === '1' ? 'PAID:600,0' : 'PAID:0,6'));
      const scenes = output.match(/^(별을 가린 연회장|녹슨 종의 공방|지도에 없는 계단|내일의 서명)$/gm);
      assert.equal(scenes.length, 5);
      assert.equal(scenes[0], scenes[1]);
      assert.equal(new Set(scenes).size, 4);
    });
  }
}
