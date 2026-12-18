(function(){
  "use strict";
  const E=window.ReadingEngine, bank=E.catalog(window.READING_BANK);
  const KEY="readingAcceleratorStateV1";
  let readingHistory=[], active=null, lastRecord=null, startedAt=0, timer=null, pendingA=null;
  try {
    const saved=JSON.parse(localStorage.getItem(KEY)||"null");
    readingHistory=Array.isArray(saved?.history)?saved.history:[];
  } catch {}
  const byId=id=>document.getElementById(id);
  const html=v=>escapeHtml(v);
  const percent=r=>r.total?Math.round(r.correct/r.total*100):0;
  const modeName=r=>r.mode==="map"?"MAP-style simulation":r.mode==="target"?"Targeted practice":"Practice";
  const stats=()=>E.mastery(readingHistory,bank);
  const skillName=s=>E.names[s]||s;
  const countQuestions=()=>bank.reduce((n,p)=>n+p.questions.length,0);
  function go(id){showView(id);document.querySelector("#"+id+" h1")?.setAttribute("tabindex","-1");}
  function showAcademic(){
    byId("academicMathSummary").textContent=state.history.length?state.history.length+" completed sessions · "+overallReadiness()+"% math readiness":"Ready for your first math session";
    byId("academicReadingSummary").textContent=readingHistory.length?readingHistory.length+" completed sessions · Last score "+percent(readingHistory[0])+"%":countQuestions()+" original questions · Grades 2–5";
    go("academicView");
  }
  function showReadingHome(){
    const recent=readingHistory[0];
    const panel=byId("readingHomeView");
    panel.innerHTML=`
      <header class="hero"><div><button id="readingBack" class="ghost">← All subjects</button><div class="eyebrow">Reading Accelerator</div><h1>Read, reason, discover.</h1><p>Practice understanding passages, finding evidence and figuring out what unfamiliar words mean.</p></div><button id="readingParentBtn" class="secondary">Parent Dashboard</button></header>
      <div class="reading-modes">
        <section class="card"><h2>Practice Mode</h2><p class="muted">25 adaptive questions. Learn with explanations after each answer or evidence pair.</p><button class="primary reading-primary" id="readingPractice">Start 25-question practice</button></section>
        <section class="card"><h2>MAP-style Simulation</h2><p class="muted">43 adaptive questions, untimed. Review your results after the test.</p><button class="secondary" id="readingMap">Start 43-question simulation</button></section>
      </div>
      <section class="card reading-target"><h2>Targeted practice</h2><p class="muted">Choose a school reporting standard. Supporting evidence questions stay with their partners.</p>
      <label for="readingTargetSkill">Reading skill</label><select id="readingTargetSkill">${Object.keys(E.priorities).map(s=>`<option value="${s}">${s} · ${html(skillName(s))}</option>`).join("")}</select>
      <button id="readingTargetBtn" class="primary reading-primary">Start targeted practice</button></section>
      <section class="card"><h2>Recent reading practice</h2>${recent?`<p><strong>${html(modeName(recent))}</strong> · ${recent.correct}/${recent.total} (${percent(recent)}%)</p>`:"<p class='muted'>No reading sessions completed yet.</p>"}<p class="reading-note">Original practice questions. Grade ranges and adaptive levels are estimates, not official MAP Growth or RIT scores.</p></section>`;
    byId("readingBack").onclick=showAcademic;
    byId("readingParentBtn").onclick=showParent;
    byId("readingPractice").onclick=()=>startReading("practice");
    byId("readingMap").onclick=()=>startReading("map");
    byId("readingTargetBtn").onclick=()=>startReading("target",byId("readingTargetSkill").value);
    go("readingHomeView");
  }
  function startReading(mode,target){
    if(active)return;
    active=E.start(bank,readingHistory,mode,target);pendingA=null;startedAt=Date.now();
    clearInterval(timer);timer=setInterval(()=>{const t=byId("readingTimer");if(t)t.textContent=formatTime(Math.floor((Date.now()-startedAt)/1000));},1000);
    nextReading();
  }
  function table(p){
    if(!p.visual)return "";
    return `<table class="reading-table"><caption>${html(p.visual.caption)}</caption><thead><tr>${p.visual.headers.map(x=>`<th scope="col">${html(x)}</th>`).join("")}</tr></thead><tbody>${p.visual.rows.map(row=>`<tr>${row.map(x=>`<td>${html(x)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  }
  function nextReading(){
    const item=E.next(active);
    if(!item){finishReading();return;}
    const {p,q,options}=item;
    const testing=active.mode==="map";
    const panel=byId("readingQuizView");
    panel.innerHTML=`
      <header class="quiz-header"><div><div class="eyebrow">${testing?"MAP-style Reading":"Reading Practice"}</div><strong>Question ${active.answers.length+1} of ${active.total}</strong>${testing?"":`<div class="skill-tag">${html(skillName(q.skill))} · ${q.skill}</div>`}</div><div id="readingTimer" class="timer">${formatTime(Math.floor((Date.now()-startedAt)/1000))}</div></header>
      <div class="progress" role="progressbar" aria-label="Session progress" aria-valuemin="0" aria-valuemax="${active.total}" aria-valuenow="${active.answers.length}"><div style="width:${active.answers.length/active.total*100}%"></div></div>
      <div class="reading-layout">
      <article class="card passage" aria-label="Reading passage"><div class="eyebrow">${html(p.type)}</div><h2>${html(p.title)}</h2>${p.paragraphs.map(x=>`<p>${html(x)}</p>`).join("")}${table(p)}</article>
      <section class="card reading-question"><h2 tabindex="-1" id="readingPrompt">${html(q.prompt)}</h2>
        ${q.part==="B"&&pendingA?`<p class="reading-note">Your Part A answer: ${html(pendingA.studentAnswer)}. Choose the best supporting evidence.</p>`:""}
        <fieldset style="border:0;margin:0;padding:0" aria-labelledby="readingPrompt">${options.map((o,i)=>`<label class="reading-option"><input type="radio" name="readingChoice" value="${i}"><span>${html(o)}</span></label>`).join("")}</fieldset>
        <div id="readingFeedback" role="status" aria-live="polite"></div>
        <div class="reading-actions"><button class="primary reading-primary" id="readingCheck">${testing||q.part==="A"?"Next Question":"Check Answer"}</button><button class="primary reading-primary hidden" id="readingNext">Continue</button><button class="secondary" id="readingQuit">Exit</button></div>
      </section></div>`;
    function handleSubmit(){
      const selected=panel.querySelector('input[name="readingChoice"]:checked');
      if(!selected){byId("readingFeedback").textContent="Choose an answer first.";return;}
      byId("readingCheck").disabled=true;panel.querySelectorAll('input[name="readingChoice"]').forEach(x=>x.disabled=true);
      const result=E.answer(active,options[Number(selected.value)]);
      if(q.part==="A"){pendingA=result;nextReading();return;}
      const pair=q.part==="B"?pendingA:null;pendingA=null;
      if(testing){nextReading();return;}
      const reviews=pair?[pair,result]:[result];
      byId("readingFeedback").innerHTML=reviews.map(r=>`<div class="reading-answer-feedback ${r.correct?"":"incorrect"}"><strong>${r.part?"Part "+r.part+": ":""}${r.correct?"Correct!":"Not quite."}</strong><br>Correct answer: ${html(r.answer)}<br>${html(r.explanation)}</div>`).join("");
      byId("readingCheck").classList.add("hidden");byId("readingNext").classList.remove("hidden");byId("readingNext").focus();
    }
    byId("readingCheck").onclick=handleSubmit;
    byId("readingNext").onclick=nextReading;
    byId("readingQuit").onclick=()=>{if(confirm("Exit this reading session? Unfinished answers will not be saved.")){clearInterval(timer);active=null;pendingA=null;showReadingHome();}};
    go("readingQuizView");
    byId("readingPrompt").focus({preventScroll:true});
  }
  function skillRows(values){
    return Object.entries(values).map(([skill,v])=>`<div class="reading-skill"><strong>${skill} · ${html(skillName(skill))}</strong><div class="muted">${v.pct===null?"Not yet assessed":v.correct+"/"+v.attempted+" ("+v.pct+"%)"} · ${html(v.label)}${v.sessions===undefined?"":" · "+v.sessions+" session"+(v.sessions===1?"":"s")}</div>${v.pct===null?"":`<div class="progress"><div style="width:${v.pct}%;background:#22744f"></div></div>`}</div>`).join("");
  }
  function sessionRows(record){
    const result={};for(const a of record.answers){const x=result[a.skill]||={attempted:0,correct:0};x.attempted++;x.correct+=a.correct?1:0;}
    for(const x of Object.values(result)){x.pct=Math.round(x.correct/x.attempted*100);x.label=x.pct>=80?"Strong this session":"Review";}
    return result;
  }
  function finishReading(){
    clearInterval(timer);const record=E.finish(active);active=null;pendingA=null;
    readingHistory.unshift(record);readingHistory=readingHistory.slice(0,50);
    let saved=true;try{localStorage.setItem(KEY,JSON.stringify({history:readingHistory}));}catch{saved=false;}
    lastRecord=record;showReadingResults(record,saved);
    if(state.settings.autoEmail)emailReading(record);
  }
  function showReadingResults(record,saved,historical=false){
    const missed=record.answers.filter(a=>!a.correct);
    byId("readingResultsView").innerHTML=`
      <header class="hero"><div><div class="eyebrow">Reading · Session Complete</div><h1>${percent(record)>=80?"Wonderful work!":"Keep growing!"}</h1><p class="muted">${html(modeName(record))} · ${record.correct} correct out of ${record.total}</p></div></header>
      <div class="reading-result-grid"><div class="card reading-stat">Score<strong>${percent(record)}%</strong></div><div class="card reading-stat">Time<strong>${formatTime(record.seconds)}</strong></div><div class="card reading-stat">Estimated ending level<strong>Grade ${record.endLevel}</strong></div></div>
      <section class="card"><h2>Skill performance</h2>${skillRows(sessionRows(record))}</section>
      <section class="card reading-review"><h2>Questions to review</h2>${missed.length?missed.map(a=>`<details><summary>${html(a.passage)} · Q${a.number} · ${a.skill}</summary><p>${html(a.question)}</p><p>Your answer: ${html(a.studentAnswer)}<br>Correct answer: ${html(a.answer)}</p><p>${html(a.explanation)}</p></details>`).join(""):"<p>All answers correct!</p>"}</section>
      <section class="card"><p id="readingEmailStatus" class="muted">${historical?"Saved session · No new email will be sent.":state.settings.autoEmail?"Preparing parent report…":"Automatic email is turned off."}</p>${!saved?"<p role='alert'>Progress could not be saved to this browser. Keep this page open to review the results.</p>":""}<p class="reading-note">This is a practice score, not an official MAP Growth RIT score. A single session does not establish grade-level mastery.</p></section>
      <button id="readingDone" class="primary reading-primary">${historical?"Back to Dashboard":"Back to Reading"}</button>`;
    byId("readingDone").onclick=historical?showParent:showReadingHome;go("readingResultsView");
  }
  async function emailReading(record){
    const values=stats();const payload={subject:"reading",studentName:state.settings.studentName||"Student",
      session:{...record,answers:record.answers.map(a=>({...a,skill:a.skill+" · "+skillName(a.skill),question:a.passage+": "+a.question}))},
      readiness:E.readiness(values),mastery:Object.fromEntries(Object.entries(values).filter(([,v])=>v.attempted>0).map(([s,v])=>[s+" · "+skillName(s),v.pct])),
      mathSummary:{sessions:state.history.length,readiness:overallReadiness()}};
    const message=byId("readingEmailStatus");
    try{const r=await fetch("/api/send-report",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const data=await r.json();if(!r.ok||!data.success)throw Error(data.error||"Unable to send email");if(message)message.textContent="Parent report sent.";
    }catch(e){if(message)message.textContent="Email could not be sent. Results remain available on this device.";}
  }
  function renderReadingParent(){
    const v=stats(),count=readingHistory.reduce((sum,h)=>sum+h.total,0),correct=readingHistory.reduce((sum,h)=>sum+h.correct,0);
    byId("readingParentPanel").innerHTML=`
      <section class="card"><div class="eyebrow" style="color:#22744f">Reading Accelerator</div><h2>Reading progress</h2><div class="reading-result-grid"><div class="reading-stat">Sessions<strong>${readingHistory.length}</strong></div><div class="reading-stat">Questions<strong>${count}</strong></div><div class="reading-stat">Accuracy<strong>${count?Math.round(correct/count*100)+"%":"—"}</strong></div></div><p class="reading-note">Mastery labels require at least six answers across three passages and two sessions in the latest 12 sessions. Prior school results guide practice priorities, not starting mastery.</p></section>
      <section class="card"><h2>Reading mastery by standard</h2>${skillRows(v)}</section>
      <section class="card"><h2>Reading session history</h2>${readingHistory.length?readingHistory.map((r,i)=>`<div class="reading-history-row"><div><strong>${new Date(r.date).toLocaleDateString()}</strong> · ${html(modeName(r))}${r.target?" · "+html(r.target):""}<br><span class="muted">${r.correct}/${r.total} · ${percent(r)}% · ${formatTime(r.seconds)}</span></div><button class="secondary" data-reading-review="${i}">Review</button></div>`).join(""):"<p class='muted'>No reading sessions yet.</p>"}</section>`;
    byId("readingParentPanel").querySelectorAll("[data-reading-review]").forEach(b=>b.onclick=()=>showReadingResults(readingHistory[Number(b.dataset.readingReview)],true,true));
  }
  // Wrap the original math render function, preserving its data and behavior.
  const originalDashboard=renderDashboard;
  renderDashboard=function(){originalDashboard();renderReadingParent();};
  function showParent(){renderDashboard();go("parentView");}
  byId("academicMathBtn").onclick=()=>{renderHome();go("homeView");};
  byId("academicReadingBtn").onclick=showReadingHome;
  byId("academicParentBtn").onclick=showParent;
  byId("mathAcademicBack").onclick=showAcademic;
  // Existing parent handler first refreshes the math view; this returns to the unified hub.
  byId("parentBackBtn").addEventListener("click",showAcademic);
  showAcademic();
})();
