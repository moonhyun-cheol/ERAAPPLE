import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadGameSource} from './game-source.mjs';
const {files}=await loadGameSource(fileURLToPath(new URL('../에라마왕 개조판 1.28/',import.meta.url)));
// Force only the entry roll and use a local template instead of importing a visitor.
const entry='ERB/ENTER_ENEMY.ERB';
files.set(entry,files.get(entry).replace('IF RAND(2) == 1','IF 1').replace('CALL CHAR_MAKE_INPORT','RESULT = 0').replace('CHARA = RAND(1, 17) + RAND(2)*30','CHARA = 1'));
const title='ERB/TITLE.ERB';
// Exercise floor routing, stopping before unrelated loot, encounters or ending effects.
const dungeon='ERB/DUNGEON.ERB';
files.set(dungeon,files.get(dungeon)
 .replace('CALL CAMPAIGN_ROOM,FLOOR','RESULT = 777')
 .replace('CALL CAMPAIGN_QUEST,ARG:0','RESULT = FLAG:401')
 .replace('CALL ADD_EX_ITEM, -1, ARG:0, 0','PRINTFORML ROOMCHECK:{ROOM}')
 .replace('CALL CAMPAIGN_ENDING,ARG:0','PRINTL ROUTE:ENDING\nRETURN 0')
 .replace('ELSEIF FLOOR >= 9','ELSEIF FLOOR == 6\nPRINTFORML ROUTE:CONTINUE:{D:20 >= 100}\nRETURN 0\nELSEIF FLOOR >= 9'));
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
E:99 = 0
E:199 = 0
E:299 = 0
A = 1
CFLAG:1:570 = 100
E:300 = 100
CALL SLAVE_MONSTER_ATTACK
PRINTFORML EMPTY:{RESULT}
CFLAG:1:570 = 0
CALL SELECT_SLAVE, 99, 1
PRINTFORML SOLO:{RESULT}
E:199 = 2
E:299 = 1
${[0,1,2,3].map(turn=>`CALL SELECT_SLAVE, 100, ${turn}
PRINTFORML SLOT${turn}:{RESULT}`).join('\n')}
FLAG:798 = 0
CALL FIRST_GUARD_REPORT, 1
PRINTFORML BEFORE:{FLAG:795}
FLAG:798 = 1
CALL FIRST_GUARD_REPORT, 2
CALL FIRST_GUARD_REPORT, 1
PRINTFORML KEPT:{FLAG:795}
FLAG:795 = 0
FLAG:797 = 3
CALL FIRST_GUARD_REPORT, 1
PRINTFORML LOSS:{FLAG:795}
CALL ENDING_1
FLAG:92 = 1
CALL ARCANA_FORT
PRINTFORML MAP:{FLAG:92}
FLAG:92 = 7
CALL ARCANA_FORT
PRINTFORML MAP:{FLAG:92}
FLAG:92 = 15
;아르카나 요새 종결부는 이제 광왕 미등장 복선만 출력하고 안전히 반환한다(광왕 결판은 최종장으로 이동).
CALL ARCANA_FORT_COMPLETE
PRINTFORML ARCANADONE:{FLAG:97}
;최종장: 4세력(인간 FLAG:82 / 엘프 87 / 드래곤 89 / 천계 91) 정복 완료 후에만 열린다.
;완료 전에는 진입하지 않는다.
FLAG:806 = 0
FLAG:82 = 1
FLAG:87 = 0
CALL FINAL_KOWAO
PRINTFORML EARLYFINAL:{FLAG:806}
;복속 지름길 경로로 광왕 결판을 끝까지 통과시킨다.
FLAG:87 = 1
FLAG:89 = 1
FLAG:91 = 1
FLAG:802 = 1
RESULT = 0
CALL FINAL_KOWAO
PRINTFORML FINALDONE:{FLAG:806},{FLAG:97}
FLAG:802 = 0
ADDCHARA 17
X = GETCHARA(17)
CFLAG:X:1 = 0
TALENT:X:85 = 1
DAY = 49
CALL K_11_LILY
PRINTFORML EARLY:{GETCHARA(24)}
DAY = 50
CFLAG:X:497 = 1
CALL K_11_LILY
PRINTFORML EXCLUDED:{GETCHARA(24)}
CFLAG:X:497 = 0
FLAG:8 = 64
CALL ENTER_ENEMY, 0
PRINTFORML CLOSED:{GETCHARA(24)},{FLAG:223}
FLAG:8 = 0
WHILE CHARANUM < 100
 ADDCHARA 1
WEND
CALL K_11_LILY
PRINTFORML FULL:{GETCHARA(24)},{FLAG:223}
DELCHARA 99
CALL K_11_LILY
CALL K_11_LILY
Y = GETCHARA(24)
PRINTFORML SISTER:{FLAG:223},{CFLAG:Y:501},{CFLAG:Y:1}
FLAG:502 = 0
BOUGHT = -1
CALL SISTERS_AT_BASE, 0
CFLAG:Y:1 = 0
CALL SISTERS_AT_BASE, 0
RESULT = 508
CALL USERSHOP
PRINTFORML CANCEL:{FLAG:794}
RESULT = 508
CALL USERSHOP
CALL SISTERS_AT_BASE, 1
PRINTFORML TODAY:{FLAG:794},{FLAG:793}
CALL SISTERS_AT_BASE, 0
DAY = 51
CALL SISTERS_AT_BASE, 0
CALL SISTERS_AT_BASE, 1
CALL SISTERS_AT_BASE, 1
DAY = 52
FLAG:795 = 0
CALL SISTERS_AT_BASE, 1
PRINTFORML PENDING:{FLAG:794}
FLAG:795 = 1
RESULT = 508
CALL USERSHOP
CALL SISTERS_AT_BASE, 1
PRINTFORML GUIDE:{FLAG:794}
FLAG:794 = 0
CALL SISTERS_AT_BASE, 1
DAY = 53
CALL SISTERS_AT_BASE, 1
DAY = 54
FLAG:795 = 2
CALL SISTERS_AT_BASE, 0
CALL SISTERS_AT_BASE, 1
PRINTFORML ENDROOM:{FLAG:794}
FLAG:794 = 3
CALL SISTERS_AT_BASE, 1
PRINTFORML LEGACY:{FLAG:794}
FLAG:400 = 1
FLAG:355 = 555
CFLAG:Y:501 = 6
CFLAG:Y:502 = 100
CFLAG:Y:530 = 0
CFLAG:Y:507 = 0
CFLAG:Y:1 = 2
CALL DUNGEON, Y
CFLAG:Y:1 = 12
FLAG:401 = 1
CALL DUNGEON, Y
FLAG:401 = 0
CALL DUNGEON, Y
PRINTFORML RETREAT:{CFLAG:Y:501},{CFLAG:Y:502},{CFLAG:Y:507}
FLAG:502 = 0
FLAG:82 = 0
RESULT = 512
CALL USERSHOP
FLAG:82 = 1
${[1, 2, 3].map(choice => `
FLAG:831 = 0
RESULT = 512
CALL USERSHOP
CALL POSTWAR_COUNCIL
PRINTFORML SENT${choice}:{FLAG:831}
DAY += 1
CALL POSTWAR_COUNCIL
CALL POSTWAR_COUNCIL
PRINTFORML REPLIED${choice}:{FLAG:831}
`).join('\n')}
PRINTFORML FINISHED:{FLAG:97}
INPUT`));
for (const engine of ['engine-legacy','engine']) test(engine+' first entry and fortress letters',async()=>{
 const {compile}=await import('../tools/web-engine-probe/dist/'+engine+'.mjs');
 const vm=compile(files), game=vm.start({getTime:()=>1700000000000,getFont:()=>false,getSavedata:()=>undefined,setSavedata:()=>{}});
 const choices=['0','5','4','5','4','1','0','1','2','1','2','3'];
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
 // 최종장 재배치: 아르카나 요새 종결부는 복선만(FLAG:97 미변경=0), 4세력 완료 전 최종장 미진입(806=0), 완료 후 결판(806=2).
 for(const phrase of ['ARCANADONE:0','EARLYFINAL:0','FINALDONE:2'])assert.ok(text.includes(phrase),phrase+': '+text.slice(-400));
 assert.equal(text.split('초소 기록 |').length-1,3);
 for(const marker of ['EMPTY:1','SOLO:99','SLOT0:100','SLOT1:-1','SLOT2:-1','SLOT3:100','BEFORE:0','KEPT:2','LOSS:1','발소리가 몇 개인지','깃발 하나네요','잉크 한 방울','서명만으론']) assert.ok(text.includes(marker),marker);
 assert.equal(text.split('당직일지 | 첫 교전').length-1,2);
 assert.equal(text.split('벽을 부숴').length-1,1);
 assert.equal(text.split('의식서 83쪽').length-1,2);
 for(const phrase of ['EARLY:-1','EXCLUDED:-1','두 쪽짜리 집 | 부활 50일차','SISTER:1,1,2'])assert.ok(text.includes(phrase),phrase+text.slice(-350));
 assert.equal(text.split('두 쪽짜리 집').length-1,1);
 assert.ok(text.includes('CLOSED:-1,0'));
 assert.deepEqual(text.match(/ROOMCHECK:\d+|ROUTE:ENDING|ROUTE:CONTINUE:\d/g),['ROOMCHECK:555','ROUTE:CONTINUE:1','ROOMCHECK:777','ROUTE:ENDING']);
 assert.ok(text.includes('RETREAT:6,95,1'),text.slice(-300));
 for(const marker of ['FULL:-1,0','CANCEL:0','TODAY:1,50','PENDING:4','GUIDE:6','ENDROOM:7','LEGACY:3','내일 첫 손님','적에게도 보이는 길','누가 베껴 갔어','장갑을 뒤집었다','초소가 무너진 날','첫 싸움에서 쓰러진','[508] 마오와 릴리 · 지도에 없는 방','[508] 마오와 릴리 · 첫 손님','면접 보러 왔네','넌 내가 찾았잖아'])assert.equal(text.split(marker).length-1,1,marker+text.slice(-250));
 for (const marker of ['SENT1:1','SENT2:2','SENT3:3','REPLIED1:4','REPLIED2:5','REPLIED3:6',
   '양측 입회인이 함께 수문','광왕군의 요새였다','상속 판정 보류']) {
   assert.equal(text.split(marker).length - 1, 1, marker + ': ' + text.slice(-250));
 }
 assert.equal(text.split('전후 회의 · 세 통의 서신').length - 1, 3);
});
