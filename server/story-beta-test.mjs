import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadGameSource} from './game-source.mjs';
const {files}=await loadGameSource(fileURLToPath(new URL('../에라마왕 개조판 1.28/',import.meta.url)));
// Force only the entry roll and use a local template instead of importing a visitor.
const entry='ERB/ENTER_ENEMY.ERB';
files.set(entry,files.get(entry).replace('IF RAND(2) == 1','IF 1').replace('CALL CHAR_MAKE_INPORT','RESULT = 0').replace('CHARA = RAND(1, 17) + RAND(2)*30','CHARA = 1'));
const title='ERB/TITLE.ERB';
files.set(title,files.get(title).replace('@SYSTEM_TITLE',`@SYSTEM_TITLE
ADDCHARA 0
MASTER = 0
TARGET = 0
FLAG:8 = 64
CALL ENTER_ENEMY, 0
PRINTFORML BLOCKED:{FLAG:798},{CHARANUM}
FLAG:8 = 0
${[0,3,4].map(choice=>`FLAG:797 = ${choice}
FLAG:798 = 0
CALL ENTER_ENEMY, 0
CALL ENTER_ENEMY, 0`).join('\n')}
PRINTFORML ENTERED:{CHARANUM}
CALL ENDING_1
FLAG:92 = 1
CALL ARCANA_FORT
PRINTFORML MAP:{FLAG:92}
FLAG:92 = 7
CALL ARCANA_FORT
PRINTFORML MAP:{FLAG:92}
FLAG:92 = 15
CALL ARCANA_FORT
CALL ARCANA_FORT
PRINTFORML FINISHED:{FLAG:97}
INPUT`));
for (const engine of ['engine-legacy','engine']) test(engine+' first entry and fortress letters',async()=>{
 const {compile}=await import('../tools/web-engine-probe/dist/'+engine+'.mjs');
 const vm=compile(files), game=vm.start({getTime:()=>1700000000000,getFont:()=>false,getSavedata:()=>undefined,setSavedata:()=>{}});
 const choices=['0','5','4','5','4','1'];
 let text='', input=null;
 for(let i=0;i<900;i++){
  const {value:e,done}=await game.next(input);
  if(done)break;
  input=null;
  if(e.type==='content')text+=e.children.map(c=>c.text).join('');
  if(text.includes('FINISHED:'))break;
  if(e.type==='wait')input='';
  if(e.type==='input'){assert.ok(choices.length,text.slice(-300));input=choices.shift();}
 }
 await game.return();
 for(const phrase of ['BLOCKED:0,1','ENTERED:7','양손으로 창','종줄을 같이','경종을 울리는 발판','인간계를 장악했다','MAP:1','MAP:7','귀퉁이의 먹점','세 개의 문양','벽을 부숴','FINISHED:2'])assert.ok(text.includes(phrase),phrase+': '+text.slice(-300));
 assert.equal(text.split('초소 기록 |').length-1,3);
 assert.equal(text.split('벽을 부숴').length-1,1);
 assert.equal(text.split('의식서 83쪽').length-1,2);
});
