// Prints a real MazeMath 15.2 save that stands in front of the golem of chapter N with the field done.
// Built from the exact shipped runtime (games/mazemath/quiz/build.cjs), so the browser test then plays
// the golem questions through the real UI instead of writing a finished save by hand.
const vm=require('node:vm'),os=require('node:os'),fs=require('node:fs'),path=require('node:path');
const {build}=require('../games/mazemath/quiz/build.cjs');
const chapter=Number(process.argv[2]);
if(!Number.isInteger(chapter)||chapter<1||chapter>15)throw Error('usage: node tests/game-fixture.cjs <chapter 1-15>');
const ctx={console};ctx.globalThis=ctx;vm.createContext(ctx);
for(const code of build(undefined,fs.mkdtempSync(path.join(os.tmpdir(),'mm-fixture-'))).scripts){if(code.includes('Mobile UI for'))break;vm.runInContext(code,ctx);}
const C=ctx.MM,D=ctx.MMChapters,s=C.fresh(39214),list=D.list();
s.completedChapters=list.filter(d=>d.order<chapter).map(d=>d.id);
s.unlockedChapters=list.filter(d=>d.order<=chapter).map(d=>d.id);
C.startChapter(s,list[chapter-1].id);
s.inventory.owned.fill(true);s.inventory.equipped.fill(true);s.inventory.items.fill(20);
const st=C.session(s);st.flags=C.definition(s).tasks.map(t=>t.id);st.x=53;st.y=16;
process.stdout.write(C.serialize(s));
