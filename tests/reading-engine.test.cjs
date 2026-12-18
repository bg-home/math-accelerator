const assert=require("node:assert/strict");
global.window=global;
require("../reading-bank.js");
require("../reading-engine.js");
const E=ReadingEngine, bank=E.catalog(READING_BANK);
assert.equal(bank.length,20);
const all=bank.flatMap(p=>p.questions);
assert.equal(all.length,120);
assert.equal(new Set(all.map(q=>q.id)).size,120);
for(const p of bank)for(const q of p.questions){
  assert.equal(new Set(q.options).size,4);
  assert.ok(q.options.includes(q.answer));
  assert.ok(q.explanation);
  if(q.part==="A")assert.ok(p.questions[p.questions.indexOf(q)+1].part==="B");
}
let runs=0;
for(const mode of ["practice","map","target"]){
  for(const target of mode==="target"?Object.keys(E.priorities):[null]){
    for(let i=0;i<100;i++){
      const s=E.start(bank,[],mode,target), seen=new Set();
      let item;while(item=E.next(s)){
        assert.ok(!seen.has(item.q.id));
        seen.add(item.q.id);
        E.answer(s,i%3===0?item.q.answer:i%3===1?item.q.options.find(x=>x!==item.q.answer):Math.random()<.7?item.q.answer:item.q.options[1]);
      }
      assert.equal(s.answers.length,mode==="map"?43:mode==="practice"?25:12);
      for(let j=0;j<s.answers.length;j++){
        const a=s.answers[j];
        if(a.part==="A"){assert.equal(s.answers[j+1].part,"B");assert.equal(s.answers[j+1].passageId,a.passageId);}
        if(a.part==="B"){assert.equal(s.answers[j-1].part,"A");assert.equal(s.answers[j-1].passageId,a.passageId);}
      }
      if(i%3===0)assert.equal(s.level,5);
      if(i%3===1)assert.equal(s.level,2);
      if(target)assert.ok(s.answers.filter(a=>a.skill===target).length>=6);
      runs++;
    }
  }
}
const m=E.mastery([],bank);assert.ok(Object.values(m).every(x=>x.pct===null));
const h=[{answers:[0,1,2].map(x=>({skill:"RI.3.1",correct:true,passageId:"p"+x}))},{answers:[3,4,5].map(x=>({skill:"RI.3.1",correct:true,passageId:"p"+x}))}];
assert.equal(E.mastery(h,bank)["RI.3.1"].label,"Advanced");
assert.equal(E.readiness(E.mastery(h,bank)),100);
console.log("PASS:",runs,"adaptive sessions, exact counts, unique items, intact evidence pairs, level adjustment, target coverage, bank integrity and mastery.");
