(function(root){
  "use strict";
  const names={
    "RI.3.1":"Informational comprehension & evidence","RI.3.2":"Main idea & details","RI.3.3":"Sequence & cause/effect",
    "RI.3.4":"Academic vocabulary","RI.3.5":"Text features","RI.3.6":"Point of view","RI.3.7":"Visual & text comprehension",
    "RI.3.8":"Logical connections","RI.3.9":"Compare texts","RL.3.1":"Literary comprehension & evidence",
    "RL.3.2":"Theme & central message","RL.3.3":"Characters & actions","RL.3.4":"Words & figurative language",
    "RL.3.5":"Story & poem structure","RL.3.6":"Perspective","RL.3.7":"Illustrations & story","RL.3.9":"Compare stories",
    "L.3.4":"Context clues & word meaning","L.3.5":"Word relationships","L.3.6":"Vocabulary use"
  };
  const priorities={"RI.3.1":5,"RI.3.3":4,"RI.3.4":5,"RI.3.7":2,"RI.3.8":5,"L.3.4":4};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function shuffle(items,rng=Math.random){
    const a=[...items]; for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;
  }
  function catalog(bank){
    return bank.map(p=>({...p,questions:p.questions.map((q,i)=>({
      id:p.id+"-"+i,skill:q[0],prompt:q[1],answer:q[2],options:q.slice(2,6),explanation:q[6],part:q[7]||null
    }))}));
  }
  function mastery(history,bank){
    const skills=[...new Set(bank.flatMap(p=>p.questions.map(q=>q.skill)))]; 
    const stats=Object.fromEntries(skills.map(s=>[s,{attempted:0,correct:0,passages:new Set(),sessions:0}]));
    for(const session of history.slice(0,12)){
      const seen=new Set();
      for(const a of session.answers||[]){
        if(!stats[a.skill])continue;
        const x=stats[a.skill];x.attempted++;x.correct+=a.correct?1:0;x.passages.add(a.passageId);seen.add(a.skill);
      }
      for(const s of seen)stats[s].sessions++;
    }
    return Object.fromEntries(Object.entries(stats).map(([s,x])=>{
      const pct=x.attempted?Math.round(100*x.correct/x.attempted):null;
      const enough=x.attempted>=6 && x.passages.size>=3 && x.sessions>=2;
      return [s,{attempted:x.attempted,correct:x.correct,passages:x.passages.size,sessions:x.sessions,pct,
        label:!enough?"Building evidence":pct<60?"Needs practice":pct<80?"Developing":pct<95?"Proficient":"Advanced"}];
    }));
  }
  function readiness(stats){
    const values=Object.values(stats).filter(s=>s.attempted>=6&&s.passages>=3&&s.sessions>=2);
    return values.length?Math.round(values.reduce((sum,s)=>sum+s.pct,0)/values.length):null;
  }
  function start(bank,history,mode,target=null,rng=Math.random){
    const stats=mastery(history,bank);
    const prior=history.find(h=>h.mode!=="target");
    const level=prior?clamp(prior.endLevel||3,2,5):3;
    const count=mode==="map"?43:mode==="target"?12:25;
    const eligible=target?bank.reduce((sum,p)=>sum+targetGroups(p,target).flat().length,0):count;
    return {mode,target,total:Math.min(count,eligible),answers:[],usedPassages:new Set(),queue:[],level,startLevel:level,
      stats,started:Date.now(),history,rng,bank,counts:{},current:null};
  }
  function groups(p){
    const out=[];for(let i=0;i<p.questions.length;i++){
      const q=p.questions[i];if(q.part==="A" && p.questions[i+1]?.part==="B"){out.push([q,p.questions[++i]]);}
      else out.push([q]);
    }return out;
  }
  function targetGroups(p,target){return groups(p).filter(g=>g.some(q=>q.skill===target));}
  function next(s){
    if(s.answers.length>=s.total)return null;
    if(!s.queue.length){
      const left=s.total-s.answers.length;
      const usedRecently=new Set(s.history.slice(0,2).flatMap(h=>(h.answers||[]).map(a=>a.passageId)));
      const targetLevel=Math.round(s.level);
      const candidates=s.bank.filter(p=>!s.usedPassages.has(p.id)&&(!s.target||targetGroups(p,s.target).length))
      .map(p=>{
        let g=s.target?targetGroups(p,s.target):groups(p);
        let weight=g.flat().reduce((sum,q)=>{
          const m=s.stats[q.skill];const weak=m?.pct==null?1:(100-m.pct)/100;
          return sum+((s.mode==="map"?1:(priorities[q.skill]||1)/3)*(1+weak))/(1+(s.counts[q.skill]||0)*.35);
        },0)/g.flat().length;
        let score=weight*2-Math.abs(p.grade-targetLevel)*3-(usedRecently.has(p.id)?1.7:0)+s.rng()*1.7;
        return {p,g,score};
      }).filter(x=>x.g.some(g=>g.length<=left)).sort((a,b)=>b.score-a.score);
      if(!candidates.length){s.total=s.answers.length;return null;}
      const {p,g}=candidates[0];s.usedPassages.add(p.id);
      // Choose only groups whose lengths leave a feasible remainder across unseen passages.
      const futureGroups=s.bank.filter(x=>!s.usedPassages.has(x.id)).flatMap(x=>s.target?targetGroups(x,s.target):groups(x));
      const canFill=(n,gs)=>{
        if(n<0)return false;
        const possible=new Set([0]);
        for(const group of gs)for(const v of [...possible])if(v+group.length<=n)possible.add(v+group.length);
        return possible.has(n);
      };
      // Keep the paired evidence questions together. Select standalone items only when a pair won't fit.
      let remaining=left;
      for(let i=0;i<g.length;i++){
        const group=g[i];
        if(group.length>remaining || !canFill(remaining-group.length,[...g.slice(i+1),...futureGroups]))continue;
        for(const q of group)s.queue.push({p,q,options:shuffle(q.options,s.rng)});
        remaining-=group.length;
      }
    }
    if(!s.queue.length)return next(s);
    s.current=s.queue.shift();return s.current;
  }
  function answer(s,value){
    if(!s.current)throw Error("No active reading question");
    const {p,q}=s.current;
    if(!q.options.includes(value))throw Error("Invalid answer");
    const record={number:s.answers.length+1,id:q.id,skill:q.skill,question:q.prompt,passage:p.title,
      passageId:p.id,grade:p.grade,part:q.part,studentAnswer:value,answer:q.answer,
      correct:value===q.answer,explanation:q.explanation,elapsedSeconds:Math.max(0,Math.round((Date.now()-s.started)/1000))};
    s.answers.push(record);s.current=null;s.counts[q.skill]=(s.counts[q.skill]||0)+1;
    s.level=clamp(s.level+(record.correct?.32:-.4),2,5);
    return record;
  }
  function finish(s){
    const correct=s.answers.filter(a=>a.correct).length;
    return {subject:"reading",date:new Date().toISOString(),mode:s.mode,target:s.target,total:s.answers.length,correct,
      firstAttempt:correct,seconds:Math.round((Date.now()-s.started)/1000),answers:s.answers,startLevel:s.startLevel,
      endLevel:Math.round(s.level)};
  }
  root.ReadingEngine={names,priorities,catalog,mastery,readiness,start,next,answer,finish,groups};
})(typeof window!=="undefined"?window:globalThis);
