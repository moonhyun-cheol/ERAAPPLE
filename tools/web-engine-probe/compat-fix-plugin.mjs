// Fingerprint-checked isolated overlays for two upstream eraJS compatibility
// gaps. The pinned eraJS checkout stays untouched; each transform verifies the
// source hash and the exact match count so a future engine bump fails loudly
// instead of silently skipping the fix.
//
//   1. SELECTCASE never executed its CASEELSE (`this.def`) branch: when no CASE
//      matched, `run` returned null and dropped the default body. This broke any
//      `#FUNCTIONS` inline call whose value came from a CASEELSE (surfacing as
//      "Inline call should return a value") and silently skipped default
//      handling everywhere SELECTCASE is used.
//   2. A runtime string used as a variable index (Emuera resolves e.g.
//      `TALENT:MASTER:(LOCALS:LOCAL)` through the matching CSV name table) threw
//      "Index of variable should be an integer". We resolve the string via the
//      variable's *NAME table / registered CSV constant, matching Emuera.
//   3. GAMEBASE.CSV with an empty コード/バージョン value: eraJS parseInt('')->NaN
//      throws "Code/Version in GAMEBASE.CSV should be an integer". Emuera treats a
//      missing metadata value as 0; we default blank to 0 (verified against
//      '에라마왕 개조판 1.28' whose コード/バージョン rows are empty).
//   4. File-scope declarations (e.g. `#DIM GLOBAL` before the first @function):
//      eraJS's parseFn treats the first line as an `@definition` and throws
//      "Expected one of ('@')". Emuera registers such leading properties as globals
//      like an .ERH header entry. parseERB now collects them and compile() merges
//      them into the header (proven path: the discovery run reached the intro).
//   5. Built-in autosave scene emitted a malformed synthetic
//      `SAVEDATA 99 SAVEDATA_TEXT` Slice with two defects: it omitted the
//      argument offset (so the SaveData PARSER, arg2R2 == WS1 then args, saw the
//      "SAVEDATA" keyword) and used space instead of the comma separator that
//      real ERB uses (`SAVEDATA 999, "..."`). Every other synthetic scene
//      statement passes the keyword length as the Slice offset. Only reachable
//      when the game lacks @SYSTEM_AUTOSAVE (the main game defines it, so it
//      never fired; '에라마왕 개조판 1.28' does not, so its very first shop autosave
//      crashed). We insert the comma and the missing "SAVEDATA".length offset.
//   6. eraJS never implemented the manual save/load scenes: the `SAVEGAME` /
//      `LOADGAME` commands (and `BEGIN SAVEGAME/LOADGAME`) return a `begin`
//      keyword the VM dispatcher (vm.js start() switch) has no case for, so it
//      throws `Scene SAVEGAME not found` the instant a game reaches its manual
//      save/load UI. The main game routes these through its own functions so it
//      never hit the gap; '에라마왕 개조판 1.28' calls bare SAVEGAME (shop option
//      200) and LOADGAME (shop option 300 / title continue), so its save menu was
//      unreachable. We add faithful SAVEGAME/LOADGAME slot-menu scenes (scene.js)
//      plus their two dispatch cases (vm.js). Slot labels reuse the same JSON
//      savedata comment CHKDATA reads, rendered as printer-auto-detected [n]
//      buttons; selecting a slot runs SAVEDATA (save) or LOADDATA -> DATALOADED
//      (load). Cancel returns to the natural caller (SHOP for save, TITLE for load).
//
//   7. REDRAW's argument guard was `value > 0 && value <= 3`, rejecting REDRAW 0
//      even though the command's own switch has an explicit `case 0n` (draw off).
//      An off-by-one typo left `case 0n` dead and made every `REDRAW 0` throw
//      "Argument of REDRAW must be between 0 and 3". '에라마왕 개조판 1.28'
//      DUNGEON_INFO2 (reached via USERSHOP) uses REDRAW 0, so its dungeon info
//      screen crashed on entry. We relax the guard to `value >= 0` (range 0..3).
//   8. SHOP MAIN never auto-bought: emuera, after SHOW_SHOP→INPUT, purchases when
//      RESULT is in 0..(shopItemCount-1) (ITEMSALES≠0 and MONEY≥ITEMPRICE), sets
//      BOUGHT, ITEM++, MONEY--, calls @EVENTBUY, and skips @USERSHOP. eraJS always
//      called USERSHOP. '에라마왕 개조판 1.28' relies on that for item numbers while
//      routing 999/998/997 through USERSHOP — so exit worked and buy did nothing.
//   9. PRINT_SHOPITEM listed every non-empty ITEMNAME; emuera only lists ITEMSALES≠0.
//  10. JUMP was implemented as CALL: after the target returned, the caller kept
//      running. In SHOW_SHOP that meant JUMP ITEM_SHOP still fell through into
//      DRAW_MAINMENU, stacking the command menu under/over the item shop. Save
//      (200) then hit USERSHOP's `BOUGHT >= 0 → RETURN 0` and redrawing looked
//      like "Save sends me back to the shop". Emuera JUMP exits the caller too.
//      Same fall-through broke TRAIN COM chains (e.g. COM8 JUMP COM84 then still
//      ran COM8's PRINTL/SOURCE body). JumpForm/TryJump* share Jump.exec.
//  11. shopInputDispatch must propagate non-return results from EVENTBUY and
//      USERSHOP (BEGIN SAVEGAME / TRAIN / etc.); discarding `begin` left Save
//      looking like a no-op that redraw the shop/menu.
//  12. WAITANYKEY was a notImpl stub (throw). Emuera blocks until any key,
//      identical to WAIT with the forced flag. '에라마왕 개조판 1.28' DUNGEON_INFO2
//      (reached via USERSHOP) issues WAITANYKEY on its trap-setup notice, so the
//      dungeon info screen threw on entry. We mirror WAIT (wait.js) with
//      force=true, reusing the same printer wait event the host already handles.
//  13. BARSTR computed filled = length*value/max without clamping, so a value
//      above max (e.g. HP over MAXHP after a buff) made length-filled negative and
//      ".".repeat(Number(negative)) threw the native RangeError
//      "Invalid count value: -15". Emuera clamps the filled cell count to
//      0..length (and treats max<=0 as an empty bar). '에라마왕 개조판 1.28'
//      CHARA_INFO (SHOW_CHARA_INFO_LIST via USERSHOP) draws HP/기력 bars, so the
//      character list crashed on open.
//
//  Systematic sweep (user request: audit every path sharing the two failing
//  logic classes, not one-off patches). Two classes were checked across the
//  whole eraJS build tree and cross-referenced against the '에라마왕 개조판 1.28'
//  ERB (274 files):
//    A) Unclamped String.repeat bar math. Besides method/barstr.js (#13), the
//       identical defect lives in command/bar.js (BAR/BARL — 43+7 sites), and
//       command/barstr.js. PRINT_PALAM is used by TRAIN_MAIN and can receive a
//       negative PALAM after SYSTEM_SOURCE subtracts DOWN, producing repeat(-n).
//       Fixes #14-#16 clamp every bar renderer. expr/binary.js string `*` was
//       also inspected: this game uses it only with the positive constant 18,
//       so changing its general semantics would be speculative and is omitted.
//    B) notImpl stubs. Of 25 stubs, lexical command-site intersection finds only
//       WAITANYKEY (1 site), FORCEWAIT (5 sites, including DUNGEON.ERB:60), and
//       ADDVOIDCHARA (CHAR_MAKE.ERB:2123). The other 22 are not referenced by
//       this game and remain untouched. Fix #17 implements FORCEWAIT through the
//       existing forced printer wait path. Fix #18 appends a template-less blank
//       Character for ADDVOIDCHARA; Character already allocates every configured
//       character variable, then skips template initialization for this one case.
//    C) TRAIN command work values. eraJS reset NOWEX before a command and SOURCE
//       afterward, but left UP, DOWN, LOSEBASE, and per-character DOWNBASE alive.
//       The main game's SOURCE_CHECK subtracts DOWNBASE from BASE, while the 1.28
//       game uses LOSEBASE, so stale HP/stamina costs from either game were charged
//       again—even after recovery or loading a save. Fix #19 resets every work value
//       before EVENTCOM and COM execution, matching Emuera command boundaries.
//    D) Duplicate event-handler static scope. eraJS keyed #DIM storage only by the
//       event name and recreated that map for every same-name handler, so only the
//       final handler's declarations survived reset. Once the #PRI EVENTTURNEND no
//       longer exited early, SYSTEM.ERB's later EVENTTURNEND reached TARGET_POOL
//       and failed with "Invalid assignment expression". Fix #20 merges #DIM
//       declarations from all handlers sharing an event name into that event scope.

import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const caseHash = '7c17c9eeb8e9d86e719b975736333b36f73394b709eeb6aa8b307bf69617750c';
const variableHash = 'e2d3c846c7ed6d3c0991e7464cb7445e4f4e29ea497b2023bf36690d5b5cc6df';
const gamebaseHash = '29f75dddc12429bd140ddb052e0cf6f0c9413a52d918eaa1f5466bdd2564a095';
const erbHash = '4bdcd4db383fed0413279507eb8e25e237bffa2490a016efc87a5176a15b6227';
const indexHash = 'c80f7eff1a62dcb6b57949a1a337437443ca2b0b316e92b38fc7f8766fd32913';
const dimHash = 'ad6796e361d6f5be9749a95f4244f258f16c04c3ad735e32d78d81a36dcf263e';
const sceneHash = '074903852ba7a8dc24c89fbfc46f5b157f1c54435c9be3d592002e92dcb9154c';
const vmHash = '18fe5bb4ebe0d48a588a410f71472d5d629bfd95c54c200e09b4d36b960779f1';
const redrawHash = '70235a17b2e8fb3224b1d9858bf63e16870d0a9a5814af7c7aa1f21fbca6792e';
const printShopItemHash = 'ee1437554e5bdbcdb5627e7a825976f16f0902439335adf62f9ed63c7a1f2a0f';
const jumpHash = '44be9d80708a3eaf772cf1c78ef17ab5e009c6e05f2fdaab0cd50138ba6d72c8';
const waitAnyKeyHash = 'e13d474af3c246f088602c5ccafbf50934e9bcbdd9581eb8396846cb4ad739dc';
const barStrHash = '495219343ac8322953b35f2136b90f58c49772270f82df716e8086912a80841f';
const barCmdHash = 'c42c14d970197806043ae91ff9eb07f067dd223f968cd2584391d63116f3ff0c';
const barStrCmdHash = 'e35c701eeb472eb85b681748e16ce7bff811a4d1b0f3549e271201d31c377a33';
const forceWaitHash = 'd229047195a23d38a4b407c1311011ded1d055afeea78928822ffba038868f3f';
const printPalamHash = '4367780c0d4571c8a6cd33dc91fa8869ccff6f4a57be170027b5dd59a41f8d07';
const characterHash = '793716d4e5b3970c3944948c79e262a072323202b3e4a2dfe593e25930043b49';
const addVoidCharaHash = '3e5bf82b5438046b0b93ab3e694782715907281886d997151d866b1f47d4abcc';

// Manual save/load scenes appended to scene.js (see fix #6). Kept as a literal so
// the generated source stays plain concatenation (no nested template/backticks)
// and references only scene.js module scope (runScene, FILE, Slice) plus the
// imports injected below (Input, Call, SaveData, dayjs, savefile, LoadData).
const SAVE_LOAD_SCENES = `
// --- era-compat-fix-v1: manual SAVEGAME / LOADGAME slot-menu scenes (fix #6) ---
const SAVE_SLOT_COUNT = 20;
const SAVE_CANCEL = 100;
function beginScene(keyword) {
    return {
        raw: new Slice(FILE, 0, "BEGIN " + keyword, "BEGIN".length),
        run: async function* () {
            return { type: "begin", keyword };
        },
    };
}
function slotMenu(vm, title) {
    return {
        raw: new Slice(FILE, 0, "PRINTL " + title, "PRINTL".length),
        run: async function* () {
            yield* vm.printer.print("------------------------", new Set(["L"]));
            yield* vm.printer.print(title, new Set(["L"]));
            const slots = Array.from({length: SAVE_SLOT_COUNT}, (_, i) => i);
            if (title === "LOAD GAME") slots.unshift(99);
            for (const i of slots) {
                const raw = await vm.external.getSavedata(savefile.game(i));
                if (i === 99 && raw == null) continue;
                let label = "----";
                if (raw != null) {
                    try {
                        const parsed = JSON.parse(raw);
                        const comment = parsed && parsed.data ? parsed.data.comment : null;
                        label = typeof comment === "string" && comment.length > 0 ? comment : "----";
                    }
                    catch (e) {
                        label = "(손상된 데이터)";
                    }
                }
                yield* vm.printer.print("[" + i + "] " + (i === 99 ? "자동 저장 · " : "") + label, new Set(["L"]));
            }
            yield* vm.printer.print("[" + SAVE_CANCEL + "] 취소", new Set(["L"]));
            return null;
        },
    };
}
function saveSlot(vm, slot) {
    return {
        raw: new Slice(FILE, 0, "SAVEDATA " + slot, "SAVEDATA".length),
        run: async function* () {
            const now = dayjs(vm.external.getTime());
            vm.getValue("SAVEDATA_TEXT").set(vm, now.format("YYYY/MM/DD HH:mm:ss"), []);
            if (vm.fnMap.has("SAVEINFO")) {
                yield* vm.run(new Call(new Slice(FILE, 0, "CALL SAVEINFO", "CALL".length)));
            }
            yield* vm.run(new SaveData(new Slice(FILE, 0, "SAVEDATA " + slot + ", SAVEDATA_TEXT", "SAVEDATA".length)));
            yield* vm.printer.print("슬롯 " + slot + "에 저장했습니다.", new Set(["L"]));
            return null;
        },
    };
}
function loadSlot(vm, slot) {
    return {
        raw: new Slice(FILE, 0, "LOADDATA " + slot, "LOADDATA".length),
        run: async function* () {
            const raw = await vm.external.getSavedata(savefile.game(slot));
            if (raw == null) {
                yield* vm.printer.print("슬롯 " + slot + "은(는) 비어 있습니다.", new Set(["L"]));
                return null;
            }
            return yield* vm.run(new LoadData(new Slice(FILE, 0, "LOADDATA " + slot, "LOADDATA".length)));
        },
    };
}
export async function* SAVEGAME(vm) {
    return yield* runScene(vm, function* () {
        yield slotMenu(vm, "SAVE GAME");
        yield new Input(new Slice(FILE, 0, "INPUT", "INPUT".length));
        const input = Number(vm.getValue("RESULT").get(vm, [0]));
        if (Number.isInteger(input) && input >= 0 && input < SAVE_SLOT_COUNT) {
            yield saveSlot(vm, input);
        }
        yield beginScene("SHOP");
    });
}
export async function* LOADGAME(vm) {
    return yield* runScene(vm, function* () {
        while (true) {
            yield slotMenu(vm, "LOAD GAME");
            yield new Input(new Slice(FILE, 0, "INPUT", "INPUT".length));
            const input = Number(vm.getValue("RESULT").get(vm, [0]));
            if (Number.isInteger(input) && input >= 0 && (input < SAVE_SLOT_COUNT || input === 99)) {
                yield loadSlot(vm, input);
            }
            else {
                yield beginScene("TITLE");
                return;
            }
        }
    });
}
`;

function makeReplace(label, source) {
  const state = { source };
  return {
    apply(oldText, newText, expected = 1) {
      const count = state.source.split(oldText).length - 1;
      if (count !== expected) throw new Error(`${label} match count: ${count} != ${expected}`);
      state.source = state.source.split(oldText).join(newText);
    },
    result: () => state.source,
  };
}

export function transformCaseSource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== caseHash) throw new Error(`Compat fix source fingerprint mismatch: case.js (${digest})`);
  const r = makeReplace('Compat case.js', source);
  // Honour a GOTO label that lands inside the CASEELSE body.
  r.apply(
    `                    return yield* thunk.run(vm, label);
                }
            }
        }
        const value = await this.arg.get().reduce(vm);`,
    `                    return yield* thunk.run(vm, label);
                }
            }
            if (this.def.labelMap.has(label)) {
                return yield* this.def.run(vm, label);
            }
        }
        const value = await this.arg.get().reduce(vm);`);
  // Run the CASEELSE body when no CASE branch matched (empty Thunk when absent,
  // so this stays a no-op returning null for SELECTCASE without CASEELSE).
  r.apply(
    `            if (satisfied) {
                return yield* expr.run(vm);
            }
        }
        return null;
    }`,
    `            if (satisfied) {
                return yield* expr.run(vm);
            }
        }
        return yield* this.def.run(vm);
    }`);
  return r.result();
}

export function transformVariableSource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== variableHash) throw new Error(`Compat fix source fingerprint mismatch: variable.js (${digest})`);
  const r = makeReplace('Compat variable.js', source);
  r.apply(
    `import * as assert from "../../assert";
export default class Variable {`,
    `import * as assert from "../../assert";
function resolveNameIndex(vm, name, key) {
    // Emuera maps a string variable index to an integer through the variable's
    // CSV name table (e.g. TALENT -> TALENTNAME) or a registered CSV constant.
    if (key === "")
        return key;
    const nameVar = vm.globalMap.get(name + "NAME");
    if (nameVar != null && Array.isArray(nameVar.value)) {
        const index = nameVar.value.indexOf(key);
        if (index >= 0)
            return BigInt(index);
    }
    const konst = vm.globalMap.get(key);
    if (konst != null && typeof konst.value === "bigint")
        return konst.value;
    return key;
}
export default class Variable {`);
  r.apply(
    `            for (const i of this.index) {
                const value = await i.reduce(vm);
                assert.bigint(value, "Index of variable should be an integer");
                result.push(Number(value));
            }`,
    `            for (const i of this.index) {
                let value = await i.reduce(vm);
                if (typeof value === "string") {
                    value = resolveNameIndex(vm, this.name, value);
                }
                assert.bigint(value, "Index of variable should be an integer");
                result.push(Number(value));
            }`);
  return r.result();
}

export function transformDimSource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== dimHash) throw new Error(`Compat fix source fingerprint mismatch: dim.js (${digest})`);
  const r = makeReplace('Compat dim.js', source);
  // eraJS only sized #DIM(S) initializers of length 0 or 1; a multi-element list with
  // no explicit size fell through to the size-based branch and became a 0D scalar
  // (VARSIZE => 1). Emuera sizes the array to the initializer count (or the declared
  // size, whichever is larger). e.g. `#DIMS ARR_HAIRCOLOR = "","..",..` (8 elems) must
  // report VARSIZE 8 so `RAND(VARSIZE(..)-1)` is not RAND(0) (Division by zero).
  r.apply(
    `        else if (this.value != null && this.value.length === 1 && this.type === "string") {
            const value = await Promise.all(this.value.map((v) => v.reduce(vm)));
            assert.strArray(value, "Default value for 1D #DIMS must be a string array");
            return new Str1DValue(this.name, [value.length]).reset(value);
        }
        else if (this.size.length === 0 && this.type === "number" && !this.isChar()) {`,
    `        else if (this.value != null && this.value.length === 1 && this.type === "string") {
            const value = await Promise.all(this.value.map((v) => v.reduce(vm)));
            assert.strArray(value, "Default value for 1D #DIMS must be a string array");
            return new Str1DValue(this.name, [value.length]).reset(value);
        }
        else if (this.value != null && this.value.length > 1 && this.type === "number" && this.size.length <= 1 && !this.isChar()) {
            const value = await Promise.all(this.value.map((v) => v.reduce(vm)));
            assert.bigintArray(value, "Default value for 1D #DIM must be a number array");
            let length = value.length;
            if (this.size.length === 1) {
                const size = await this.size[0].reduce(vm);
                assert.bigint(size, "Size of an array must be an integer");
                length = Math.max(Number(size), value.length);
            }
            return new Int1DValue(this.name, [length]).reset(value);
        }
        else if (this.value != null && this.value.length > 1 && this.type === "string" && this.size.length <= 1 && !this.isChar()) {
            const value = await Promise.all(this.value.map((v) => v.reduce(vm)));
            assert.strArray(value, "Default value for 1D #DIMS must be a string array");
            let length = value.length;
            if (this.size.length === 1) {
                const size = await this.size[0].reduce(vm);
                assert.bigint(size, "Size of an array must be an integer");
                length = Math.max(Number(size), value.length);
            }
            return new Str1DValue(this.name, [length]).reset(value);
        }
        else if (this.size.length === 0 && this.type === "number" && !this.isChar()) {`);
  return r.result();
}

export function transformSceneSource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== sceneHash) throw new Error(`Compat fix source fingerprint mismatch: scene.js (${digest})`);
  const r = makeReplace('Compat scene.js', source);
  // Two defects in one synthetic statement, both only reachable without
  // @SYSTEM_AUTOSAVE: (a) the Slice omits the argument offset, so the PARSER
  // (arg2R2 == WS1 then args) saw the "SAVEDATA" keyword; (b) the argument text
  // is space-separated ("99 SAVEDATA_TEXT") but SAVEDATA's PARSER is comma-
  // separated exactly like real ERB (`SAVEDATA 999, "..."`). Fix both: insert the
  // comma and pass "SAVEDATA".length as the offset, matching every other scene
  // statement and the real command syntax.
  r.apply(
    'new Slice(FILE, 0, "SAVEDATA 99 SAVEDATA_TEXT")',
    'new Slice(FILE, 0, "SAVEDATA 99, SAVEDATA_TEXT", "SAVEDATA".length)');
  // Fix #6: inject the two imports the appended save/load scenes need, then
  // append the SAVEGAME/LOADGAME scene bodies at module scope.
  r.apply(
    `import Wait from "./statement/command/wait";
const FILE = "BUILTIN.ERB";`,
    `import Wait from "./statement/command/wait";
import LoadData from "./statement/command/loaddata";
import { savefile } from "./savedata";
const FILE = "BUILTIN.ERB";`);
  // Fix #8: emulate emuera SHOP purchase between INPUT and USERSHOP.
  // Shop item count defaults to 100 (판매アイテム数 unset in _Replace.csv).
  r.apply(
    `function* MAIN() {
    while (true) {
        yield new Call(new Slice(FILE, 0, "CALL SHOW_SHOP", "CALL".length));
        yield new Input(new Slice(FILE, 0, "INPUT", "INPUT".length));
        yield new Call(new Slice(FILE, 0, "CALL USERSHOP", "CALL".length));
        // TODO: Check isLineTemp
    }
}`,
    `function shopInputDispatch() {
    return {
        raw: new Slice(FILE, 0, "SHOP_INPUT", 0),
        run: async function* (vm) {
            const result = Number(vm.getValue("RESULT").get(vm, [0]));
            const shopItemCount = 100;
            if (Number.isInteger(result) && result >= 0 && result < shopItemCount) {
                const sales = vm.getValue("ITEMSALES").get(vm, [result]);
                const price = vm.getValue("ITEMPRICE").get(vm, [result]);
                const money = vm.getValue("MONEY").get(vm, []);
                if (sales !== 0n && money >= price) {
                    vm.getValue("BOUGHT").set(vm, BigInt(result), []);
                    const item = vm.getValue("ITEM");
                    item.set(vm, item.get(vm, [result]) + 1n, [result]);
                    vm.getValue("MONEY").set(vm, money - price, []);
                    if (vm.eventMap.has("EVENTBUY")) {
                        for (const fn of vm.eventMap.get("EVENTBUY") ?? []) {
                            const ev = yield* fn.run(vm, []);
                            if (ev != null && ev.type !== "return") return ev;
                        }
                    } else if (vm.fnMap.has("EVENTBUY")) {
                        const ev = yield* vm.run(new Call(new Slice(FILE, 0, "CALL EVENTBUY", "CALL".length)));
                        if (ev != null) return ev;
                    }
                }
                return null;
            }
            return yield* vm.run(new Call(new Slice(FILE, 0, "CALL USERSHOP", "CALL".length)));
        },
    };
}
function* MAIN() {
    while (true) {
        yield new Call(new Slice(FILE, 0, "CALL SHOW_SHOP", "CALL".length));
        yield new Input(new Slice(FILE, 0, "INPUT", "INPUT".length));
        yield shopInputDispatch();
    }
}`);
  // Fix #19: Emuera clears command work values before each TRAIN command.
  // The main game subtracts per-character DOWNBASE from BASE; the 1.28 game uses
  // global LOSEBASE. Retaining either charges stale HP/stamina after recovery/load.
  r.apply(
    `                if (selectCom >= 0) {
                    for (const character of vm.characterList) {
                        character.getValue("NOWEX").reset([]);
                    }
                    yield* eventStatement(vm, "EVENTCOM");`,
    `                if (selectCom >= 0) {
                    vm.getValue("UP").reset([]);
                    vm.getValue("DOWN").reset([]);
                    vm.getValue("LOSEBASE").reset([]);
                    for (const character of vm.characterList) {
                        character.getValue("DOWNBASE").reset([]);
                        character.getValue("SOURCE").reset([]);
                        character.getValue("NOWEX").reset([]);
                    }
                    yield* eventStatement(vm, "EVENTCOM");`);
  return r.result() + SAVE_LOAD_SCENES;
}

export function transformPrintShopItemSource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== printShopItemHash) throw new Error(`Compat fix source fingerprint mismatch: print_shopitem.js (${digest})`);
  const r = makeReplace('Compat print_shopitem.js', source);
  // Fix #9: only list items with ITEMSALES ≠ 0 (emuera PRINT_SHOPITEM behavior).
  r.apply(
    `        for (let i = 0; i < itemName.length(0); ++i) {
            const name = itemName.get(vm, [i]);
            if (name !== "") {
                validItem.push(i);
            }
        }`,
    `        const itemSales = vm.getValue("ITEMSALES");
        for (let i = 0; i < itemName.length(0); ++i) {
            const name = itemName.get(vm, [i]);
            if (name !== "" && itemSales.get(vm, [i]) !== 0n) {
                validItem.push(i);
            }
        }`);
  return r.result();
}

export function transformJumpSource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== jumpHash) throw new Error(`Compat fix source fingerprint mismatch: jump.js (${digest})`);
  const r = makeReplace('Compat jump.js', source);
  // Fix #10: JUMP must exit the caller when the target finishes (emuera). eraJS
  // previously returned the target's result unchanged, so a normal completion
  // (undefined) let SHOW_SHOP continue into DRAW_MAINMENU after JUMP ITEM_SHOP.
  r.apply(
    `        return yield* vm.fnMap.get(realTarget).run(vm, arg);
    }`,
    `        const result = yield* vm.fnMap.get(realTarget).run(vm, arg);
        switch (result?.type) {
            case "begin": return result;
            case "goto": return result;
            case "break": return result;
            case "continue": return result;
            case "throw": return result;
            case "quit": return result;
            case "return": {
                for (let i = 0; i < result.value.length; ++i) {
                    vm.getValue("RESULT").set(vm, result.value[i], [i]);
                }
                return result;
            }
            case undefined: {
                vm.getValue("RESULT").set(vm, 0n, [0]);
                return { type: "return", value: [0n] };
            }
        }
    }`);
  return r.result();
}

export function transformVmSource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== vmHash) throw new Error(`Compat fix source fingerprint mismatch: vm.js (${digest})`);
  const r = makeReplace('Compat vm.js', source);
  // Fix #6: register the SAVEGAME/LOADGAME scenes (added in scene.js) in the
  // begin-dispatch switch so bare SAVEGAME/LOADGAME no longer throw notFound.
  r.apply(
    `                case "DATALOADED":
                    result = yield* scene.DATALOADED(this);
                    break;
                default: throw E.notFound("Scene", begin);`,
    `                case "DATALOADED":
                    result = yield* scene.DATALOADED(this);
                    break;
                case "SAVEGAME":
                    result = yield* scene.SAVEGAME(this);
                    break;
                case "LOADGAME":
                    result = yield* scene.LOADGAME(this);
                    break;
                default: throw E.notFound("Scene", begin);`);
  // Fix #20: eventMap intentionally contains multiple Fn objects for the same
  // event name. reset() used to recreate staticMap[name] for every object, so each
  // handler erased the previous handler's #DIM declarations. All handlers execute
  // under context.fn.name, therefore collect their declarations in the shared event
  // scope instead of replacing it. This preserves ordinary one-definition function
  // behavior while making later EVENTTURNEND handlers parse and run like Emuera.
  r.apply(
    `        for (const fn of fnList) {
            this.staticMap.set(fn.name, new Map());
            this.staticMap.get(fn.name).set("LOCAL", new Int1DValue("LOCAL", varSize.get("LOCAL")));
            this.staticMap.get(fn.name).set("LOCALS", new Str1DValue("LOCALS", varSize.get("LOCALS")));
            for (const property of fn.property) {`,
    `        for (const fn of fnList) {
            if (!this.staticMap.has(fn.name)) {
                this.staticMap.set(fn.name, new Map());
                this.staticMap.get(fn.name).set("LOCAL", new Int1DValue("LOCAL", varSize.get("LOCAL")));
                this.staticMap.get(fn.name).set("LOCALS", new Str1DValue("LOCALS", varSize.get("LOCALS")));
            }
            for (const property of fn.property) {`);
  return r.result();
}

export function transformRedrawSource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== redrawHash) throw new Error(`Compat fix source fingerprint mismatch: redraw.js (${digest})`);
  const r = makeReplace('Compat redraw.js', source);
  // Fix #7: REDRAW's argument guard rejected 0 (`value > 0`), but the switch below
  // has an explicit `case 0n` (REDRAW 0 = suppress redraw, a valid Emuera mode).
  // The guard is an off-by-one typo: 0 is in-range, so the dead case never ran and
  // any `REDRAW 0` (e.g. '에라마왕 개조판 1.28' DUNGEON_INFO2 line 12, reached via
  // USERSHOP) threw "Argument of REDRAW must be between 0 and 3". Relax to `>= 0`
  // so the range matches the switch (0..3).
  r.apply(
    'assert.cond(value > 0 && value <= 3, "Argument of REDRAW must be between 0 and 3");',
    'assert.cond(value >= 0 && value <= 3, "Argument of REDRAW must be between 0 and 3");');
  return r.result();
}

export function transformGamebaseSource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== gamebaseHash) throw new Error(`Compat fix source fingerprint mismatch: gamebase.js (${digest})`);
  const r = makeReplace('Compat gamebase.js', source);
  // Emuera allows an empty/missing コード value; default blank to 0 instead of NaN.
  r.apply(
    ['            case "\u30b3\u30fc\u30c9": {',
     '                const code = parseInt(row[1]);'].join('\n'),
    ['            case "\u30b3\u30fc\u30c9": {',
     '                const rawCode = row[1];',
     '                const code = rawCode == null || rawCode.trim() === "" ? 0 : parseInt(rawCode);'].join('\n'));
  // Same for an empty/missing バージョン value.
  r.apply(
    ['            case "\u30d0\u30fc\u30b8\u30e7\u30f3": {',
     '                const version = parseInt(row[1]);'].join('\n'),
    ['            case "\u30d0\u30fc\u30b8\u30e7\u30f3": {',
     '                const rawVersion = row[1];',
     '                const version = rawVersion == null || rawVersion.trim() === "" ? 0 : parseInt(rawVersion);'].join('\n'));
  return r.result();
}

export function transformErbSource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== erbHash) throw new Error(`Compat fix source fingerprint mismatch: erb.js (${digest})`);
  const r = makeReplace('Compat erb.js', source);
  r.apply(
    `export default function parseERB(files, macros) {
    const result = [];
    for (const [name, content] of files) {`,
    `export default function parseERB(files, macros) {
    const result = [];
    const globals = [];
    for (const [name, content] of files) {`);
  r.apply(
    `        let index = 0;
        while (lines.length > index) {
            const [fn, consumed] = parseFn(lines, index);
            result.push(fn);
            index += consumed;
        }
    }
    return result;
}`,
    `        let index = 0;
        // Emuera registers file-scope declarations (e.g. #DIM GLOBAL) that appear
        // before the first @function as globals, exactly like an .ERH header entry.
        while (lines.length > index && lines[index].content.startsWith("#")) {
            globals.push(U.tryParse(prop, lines[index]));
            index += 1;
        }
        while (lines.length > index) {
            const [fn, consumed] = parseFn(lines, index);
            result.push(fn);
            index += consumed;
        }
    }
    result.globals = globals;
    return result;
}`);
  return r.result();
}

export function transformIndexSource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== indexHash) throw new Error(`Compat fix source fingerprint mismatch: index.js (${digest})`);
  const r = makeReplace('Compat index.js', source);
  r.apply(
    `    const fnList = parseERB(erbFiles, macros);
    return new VM({ header, fnList, csv });`,
    `    const fnList = parseERB(erbFiles, macros);
    const mergedHeader = fnList.globals != null ? header.concat(fnList.globals) : header;
    return new VM({ header: mergedHeader, fnList, csv });`);
  return r.result();
}

export function transformWaitAnyKeySource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== waitAnyKeyHash) throw new Error(`Compat fix source fingerprint mismatch: waitanykey.js (${digest})`);
  const r = makeReplace('Compat waitanykey.js', source);
  // Fix #12: implement WAITANYKEY as WAIT with force=true (blocks for any key).
  r.apply(
    `    async *run() {
        throw E.notImpl("WAITANYKEY");
        return null;
    }`,
    `    async *run(vm) {
        yield* vm.printer.wait(true);
        return null;
    }`);
  return r.result();
}

export function transformBarStrSource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== barStrHash) throw new Error(`Compat fix source fingerprint mismatch: barstr.js (${digest})`);
  const r = makeReplace('Compat barstr.js', source);
  // Fix #13: clamp the filled cell count to 0..length (and empty bar for max<=0)
  // so an out-of-range value no longer produces a negative String.repeat count.
  r.apply(
    `    const filled = length * value / max;
    return "[" + "*".repeat(Number(filled)) + ".".repeat(Number(length - filled)) + "]";`,
    `    const safeLength = length < 0n ? 0n : length;
    let filled = max <= 0n ? 0n : safeLength * value / max;
    if (filled < 0n) filled = 0n;
    if (filled > safeLength) filled = safeLength;
    return "[" + "*".repeat(Number(filled)) + ".".repeat(Number(safeLength - filled)) + "]";`);
  return r.result();
}

export function transformBarCommandSource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== barCmdHash) throw new Error(`Compat fix source fingerprint mismatch: command/bar.js (${digest})`);
  const r = makeReplace('Compat command/bar.js', source);
  // Fix #14: BAR and BARL share this class. Clamp the rendered cell range just
  // like BARSTR so over-max/negative state cannot reach native String.repeat.
  r.apply(
    `        const filled = length * value / max;
        const text = "[" + "*".repeat(Number(filled)) + ".".repeat(Number(length - filled)) + "]";`,
    `        const safeLength = length < 0n ? 0n : length;
        let filled = max <= 0n ? 0n : safeLength * value / max;
        if (filled < 0n) filled = 0n;
        if (filled > safeLength) filled = safeLength;
        const text = "[" + "*".repeat(Number(filled)) + ".".repeat(Number(safeLength - filled)) + "]";`);
  return r.result();
}

export function transformBarStrCommandSource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== barStrCmdHash) throw new Error(`Compat fix source fingerprint mismatch: command/barstr.js (${digest})`);
  const r = makeReplace('Compat command/barstr.js', source);
  // Fix #15: statement-form BARSTR writes RESULTS but uses the same bar math.
  r.apply(
    `        const filled = length * value / max;
        const result = "[" + "*".repeat(Number(filled)) + ".".repeat(Number(length - filled)) + "]";`,
    `        const safeLength = length < 0n ? 0n : length;
        let filled = max <= 0n ? 0n : safeLength * value / max;
        if (filled < 0n) filled = 0n;
        if (filled > safeLength) filled = safeLength;
        const result = "[" + "*".repeat(Number(filled)) + ".".repeat(Number(safeLength - filled)) + "]";`);
  return r.result();
}

export function transformPrintPalamSource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== printPalamHash) throw new Error(`Compat fix source fingerprint mismatch: print_palam.js (${digest})`);
  const r = makeReplace('Compat print_palam.js', source);
  // Fix #16: SYSTEM_SOURCE can subtract DOWN past zero before TRAIN_MAIN calls
  // PRINT_PALAM. Keep every ten-cell branch inside 0..10.
  r.apply(
    `        for (let i = 0; i < validName.length; ++i) {`,
    `        const clampCells = (filled) => Math.max(0, Math.min(10, filled));
        for (let i = 0; i < validName.length; ++i) {`);
  r.apply('const filled = Number(10n * value / palamLv[4]);', 'const filled = clampCells(Number(10n * value / palamLv[4]));');
  r.apply('const filled = Number(10n * value / palamLv[3]);', 'const filled = clampCells(Number(10n * value / palamLv[3]));');
  r.apply('const filled = Number(10n * value / palamLv[2]);', 'const filled = clampCells(Number(10n * value / palamLv[2]));');
  r.apply('const filled = Number(10n * value / palamLv[1]);', 'const filled = clampCells(Number(10n * value / palamLv[1]));');
  return r.result();
}

export function transformForceWaitSource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== forceWaitHash) throw new Error(`Compat fix source fingerprint mismatch: forcewait.js (${digest})`);
  const r = makeReplace('Compat forcewait.js', source);
  // Fix #17: FORCEWAIT is the forced form of WAIT (the same path as TWAIT's
  // non-zero force argument), used at five actual game sites.
  r.apply(
    `    async *run() {
        throw E.notImpl("FORCEWAIT");
        return null;
    }`,
    `    async *run(vm) {
        yield* vm.printer.wait(true);
        return null;
    }`);
  return r.result();
}

export function transformCharacterSource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== characterHash) throw new Error(`Compat fix source fingerprint mismatch: character.js (${digest})`);
  const r = makeReplace('Compat character.js', source);
  // Fix #18 support: a void character owns all configured character variables,
  // initialized to their normal zero/empty defaults, but has no CSV template.
  r.apply(
    `        }
        this.getValue("NO").reset(template.no);`,
    `        }
        if (template == null) {
            return;
        }
        this.getValue("NO").reset(template.no);`);
  return r.result();
}

export function transformAddVoidCharaSource(source) {
  source = source.replaceAll('\r\n', '\n');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== addVoidCharaHash) throw new Error(`Compat fix source fingerprint mismatch: addvoidchara.js (${digest})`);
  const r = makeReplace('Compat addvoidchara.js', source);
  r.apply(
    `import * as E from "../../error";
import * as U from "../../parser/util";`,
    `import Character from "../../character";
import * as U from "../../parser/util";`);
  r.apply(
    `    async *run() {
        throw E.notImpl("ADDVOIDCHARA");
        return null;
    }`,
    `    async *run(vm) {
        vm.characterList.push(new Character(vm, null));
        return null;
    }`);
  return r.result();
}

export function compatFixPlugin(engine) {
  return { name: 'era-compat-fix-v1', setup(build) {
    // Optimized builds own this loader in save-build-plugin.
    if (!build.initialOptions.plugins.some(p => p.name === 'era-save-memory-v1')) {
      build.onLoad({ filter: /[\\/]build[\\/]statement[\\/]command[\\/]loaddata\.js$/ }, async args => {
        const patch = makeReplace('LASTLOAD_NO', await readFile(args.path, 'utf8'));
        const marker = 'vm.getValue("LASTLOAD_VERSION").set(vm, BigInt(parsed.version), []);';
        patch.apply(marker, marker + '\n            vm.getValue("LASTLOAD_NO").set(vm, index, []);');
        return { contents: patch.result(), loader: 'js', resolveDir: path.dirname(args.path) };
      });
    }
    build.onLoad({ filter: /[\\/]build[\\/]statement[\\/]command[\\/]case\.js$/ }, async args => ({
      contents: transformCaseSource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
    build.onLoad({ filter: /[\\/]build[\\/]statement[\\/]expr[\\/]variable\.js$/ }, async args => ({
      contents: transformVariableSource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
    build.onLoad({ filter: /[\\/]build[\\/]csv[\\/]gamebase\.js$/ }, async args => ({
      contents: transformGamebaseSource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
    build.onLoad({ filter: /[\\/]build[\\/]parser[\\/]erb\.js$/ }, async args => ({
      contents: transformErbSource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
    build.onLoad({ filter: /eraJS[\\/]build[\\/]index\.js$/ }, async args => ({
      contents: transformIndexSource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
    build.onLoad({ filter: /[\\/]build[\\/]property[\\/]dim\.js$/ }, async args => ({
      contents: transformDimSource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
    build.onLoad({ filter: /[\\/]build[\\/]scene\.js$/ }, async args => ({
      contents: transformSceneSource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
    build.onLoad({ filter: /[\\/]build[\\/]vm\.js$/ }, async args => ({
      contents: transformVmSource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
    build.onLoad({ filter: /[\\/]build[\\/]statement[\\/]command[\\/]redraw\.js$/ }, async args => ({
      contents: transformRedrawSource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
    build.onLoad({ filter: /[\\/]build[\\/]statement[\\/]command[\\/]print_shopitem\.js$/ }, async args => ({
      contents: transformPrintShopItemSource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
    build.onLoad({ filter: /[\\/]build[\\/]statement[\\/]command[\\/]jump\.js$/ }, async args => ({
      contents: transformJumpSource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
    build.onLoad({ filter: /[\\/]build[\\/]statement[\\/]command[\\/]waitanykey\.js$/ }, async args => ({
      contents: transformWaitAnyKeySource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
    build.onLoad({ filter: /[\\/]build[\\/]statement[\\/]method[\\/]barstr\.js$/ }, async args => ({
      contents: transformBarStrSource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
    build.onLoad({ filter: /[\\/]build[\\/]statement[\\/]command[\\/]bar\.js$/ }, async args => ({
      contents: transformBarCommandSource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
    build.onLoad({ filter: /[\\/]build[\\/]statement[\\/]command[\\/]barstr\.js$/ }, async args => ({
      contents: transformBarStrCommandSource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
    build.onLoad({ filter: /[\\/]build[\\/]statement[\\/]command[\\/]print_palam\.js$/ }, async args => ({
      contents: transformPrintPalamSource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
    build.onLoad({ filter: /[\\/]build[\\/]statement[\\/]command[\\/]forcewait\.js$/ }, async args => ({
      contents: transformForceWaitSource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
    build.onLoad({ filter: /[\\/]build[\\/]character\.js$/ }, async args => ({
      contents: transformCharacterSource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
    build.onLoad({ filter: /[\\/]build[\\/]statement[\\/]command[\\/]addvoidchara\.js$/ }, async args => ({
      contents: transformAddVoidCharaSource(await readFile(args.path, 'utf8')),
      loader: 'js', resolveDir: path.dirname(args.path)
    }));
  } };
}
