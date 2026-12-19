import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { loadGameSource } from '../game-source.mjs';

const [engine = 'engine-legacy', seedArg = '0x51ed', turnsArg = '1', mode = 'continuous'] = process.argv.slice(2);
const seed = Number(seedArg), turns = Number(turnsArg);
if (!['engine-legacy', 'engine'].includes(engine) || !Number.isSafeInteger(seed) ||
    !Number.isSafeInteger(turns) || turns < 1 || !['continuous', 'step'].includes(mode)) {
  throw new Error('Usage: node server/scripts/replay-trap.mjs [engine-legacy|engine] [seed] [rests] [continuous|step] [00|03|99]');
}
const slot = process.argv[6] ?? '00';
if (!['00', '03', '99'].includes(slot)) throw new Error('Slot must be 00, 03 or 99');
const loadSlot = slot === '99' ? '00' : slot;
const raw = await readFile('server-data/save' + slot + '.sav.json');
const save = JSON.parse(raw.toString());
const { files } = await loadGameSource('에라마왕 개조판 1.28');
const { compile } = await import('../../tools/web-engine-probe/dist/' + engine + '.mjs');
const vm = compile(files);
vm.random.state = seed;
const store = new Map([['save' + loadSlot + '.sav', save]]);
const game = vm.start({
  getSavedata: key => store.get(key),
  setSavedata: async (key, value) => { store.set(key, value); },
  getTime: () => 1700000000000, getFont: () => false
});
const report = { engine, seed, slot, mode, sha256: createHash('sha256').update(raw).digest('hex'),
  rests: 0, waits: 0, pickups: 0, rewards: 0, resisted: 0, repeatAvoid: 0, warnings: 0, story: [] };
const read = (name, ...indices) => Number(vm.getValue(name).get(vm, indices));
let input = null, screen = '', loaded = false, step = 0, complete = false;
const initial = ['0', String(Number(loadSlot))];
if (mode === 'step') initial.push('507');
try {
  for (let i = 0; i < 200000; i++) {
    const { done, value: e } = await game.next(input);
    input = null;
    if (done) throw new Error('Unexpected game end');
    if (e.type === 'content') {
      const line = e.children.map(c => c.text).join('');
      screen += line;
      if (line.includes('비싼 보석을 줍게')) report.pickups++;
      if (line.includes('가치가 있는 보석')) report.rewards++;
      if (line.includes('유혹을 이긴 것')) report.resisted++;
      if (line.includes('동일 함정 발동 제한')) report.repeatAvoid++;
      if (/오류|에러|Error/.test(line)) report.warnings++;
    }
    if (e.type === 'wait') { report.waits++; input = ''; continue; }
    if (!['input', 'tinput'].includes(e.type)) continue;
    if (step >= 2) {
      if ((screen.includes('[0] 아무것도 안 한다') && screen.includes('징계를 하시겠습니까')) ||
          (screen.includes('[0] 아무것도 안한다') && screen.includes('포상을 주세요'))) {
        input = '0';
        screen = '';
        continue;
      }
      if (screen.includes('귀환시키겠습니까?') && screen.includes('[1] - 아니오')) {
        input = '1';
        screen = '';
        continue;
      }
      const morning = screen.match(/심연 연대기 · (아침 탐사 보고|재건 회의|성문 보고|국경 보고|천계의 답신|아침 청원|심층의 손님|영지에서 생긴 일)/);
      if (morning) {
        input = screen.includes('[1]') ? '1' : '2';
        report.story.push([read('DAY', 0) + 1, morning[1], input]);
        screen = '';
        continue;
      }
      if (!screen.includes('[199]') || !screen.includes('[509]')) throw new Error('Unexpected menu');
      report.day = read('DAY', 0) + 1;
      report.depthEvents = read('FLAG', 1151);
      report.stock = read('ITEM', read('FLAG', 300));
      if (!loaded) {
        if (report.day !== 27 || read('FLAG', 300) !== (slot === '00' ? 81 : 64) || !screen.includes('연속 진행')) {
          throw new Error('Expected day 27, matching trap and continuous combat');
        }
        loaded = true;
      }
      if (report.rests === turns) { complete = true; break; }
    }
    input = initial[step++] ?? '199';
    if (input === '199') report.rests++;
    screen = '';
  }
  if (!complete) throw new Error('Event limit reached');
} catch (e) {
  report.error = { message: e.message, file: e.line?.file, line: e.line ? e.line.line + 1 : null,
    trace: e.trace ?? vm.contextStack.map(c => c.fn.name) };
  process.exitCode = 1;
} finally {
  console.log(JSON.stringify(report));
  await game.return();
}
