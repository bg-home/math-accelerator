const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");

const mathNames = {addition:"Addition & Subtraction",multiplication:"Multiplication",division:"Division",placeValue:"Place Value",fractions:"Fractions",measurement:"Measurement",time:"Time",geometry:"Geometry",multiStep:"Multi-Step Problems",largeNumbers:"Larger Numbers",fractionCompare:"Fraction Comparison",patterns:"Patterns & Reasoning"};
const ink=rgb(.12,.18,.26), muted=rgb(.35,.40,.47), rule=rgb(.83,.87,.90);
const green=rgb(.10,.40,.29), amber=rgb(.53,.31,.06), blue=rgb(.12,.34,.57);
const W=612,H=792,M=48,R=W-M,WIDTH=W-2*M;
const color=p=>p>=80?green:p>=60?amber:rgb(.65,.20,.20);

function dateLabel(value){
  const candidate=new Date(value||Date.now());
  const date=Number.isFinite(candidate.getTime())?candidate:new Date();
  const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
  const part=name=>parts.find(p=>p.type===name).value;
  return {iso:part("year")+"-"+part("month")+"-"+part("day"),display:new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",year:"numeric",month:"long",day:"numeric"}).format(date)};
}
function skillName(skill,isReading){return isReading?skill:(mathNames[skill]||skill);}
function cleanFilename(value){return String(value).normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-zA-Z0-9_-]+/g,"_").replace(/^_+|_+$/g,"").slice(0,60)||"Student";}
function safeText(value,font){
  const translated=String(value??"").replace(/−/g,"-").replace(/★/g,"[star]").replace(/●/g,"[circle]").replace(/▲/g,"[triangle]").replace(/[\r\n\t]+/g," ");
  return Array.from(translated).map(c=>{try{font.encodeText(c);return c;}catch{return c.normalize("NFKD").replace(/[^\x20-\x7e]/g,"")||"?";}}).join("");
}
function wrap(value,font,size,width){
  const words=safeText(value,font).split(/\s+/).filter(Boolean), lines=[];
  let line="";
  for(const word of words){
    if(font.widthOfTextAtSize(word,size)>width){
      if(line){lines.push(line);line="";}
      for(const char of word){
        if(line&&font.widthOfTextAtSize(line+char,size)>width){lines.push(line);line="";}
        line+=char;
      }
    }else{
      const next=line?line+" "+word:word;
      if(line&&font.widthOfTextAtSize(next,size)>width){lines.push(line);line=word;}
      else line=next;
    }
  }
  if(line)lines.push(line);
  return lines.length?lines:[""];
}
async function makeReportPdf({studentName="Student",subjectName="Math",session,readiness,mastery={},mathSummary,skillResults={},test=false}){
  const isReading=subjectName==="Reading", accent=isReading?green:blue;
  const date=dateLabel(session?.date);
  const doc=await PDFDocument.create();
  doc.setTitle(test?"Academic Accelerator - Sample PDF":subjectName+" Practice Report");
  doc.setAuthor("Academic Accelerator");
  const normal=await doc.embedFont(StandardFonts.Helvetica), bold=await doc.embedFont(StandardFonts.HelveticaBold);
  let page,y;
  function draw(value,x,baseline,size=11,font=normal,fill=ink){
    page.drawText(safeText(value,font),{x,y:baseline,size,font,color:fill});
  }
  function newPage(){
    page=doc.addPage([W,H]);y=H-M;
    draw("ACADEMIC ACCELERATOR",M,y,10,bold,accent);
    const label=test?"SAMPLE REPORT":subjectName.toUpperCase()+" REPORT";
    draw(label,R-bold.widthOfTextAtSize(label,10),y,10,bold,muted);
    y-=12;page.drawLine({start:{x:M,y},end:{x:R,y},thickness:1,color:rule});y-=28;
  }
  function ensure(space){if(y-space<64)newPage();}
  function paragraph(value,{font=normal,size=11,fill=ink,indent=0,after=5}={}){
    for(const line of wrap(value,font,size,WIDTH-indent)){
      ensure(size+6);draw(line,M+indent,y,size,font,fill);y-=size+5;
    }
    y-=after;
  }
  function section(title){ensure(64);y-=12;draw(title,M,y,14,bold,accent);y-=21;}
  function metric(label,value){paragraph(label+": "+value,{after:2});}
  function skillRow(name,count,pct){
    const labelLines=wrap(name,bold,10,WIDTH-135);
    const labelHeight=labelLines.length*14;
    ensure(Math.max(labelHeight,16)+8);
    const start=y;
    for(const line of labelLines){draw(line,M,y,10,bold);y-=14;}
    const value=(count?count+"  ·  ":"")+pct+"%";
    draw(value,R-normal.widthOfTextAtSize(value,10),start,10,normal,color(pct));
    y=Math.min(y,start-13);
    page.drawRectangle({x:M,y:y-1,width:WIDTH,height:3,color:rule});
    const ratio=Math.max(0,Math.min(100,Number(pct)||0));
    if(ratio)page.drawRectangle({x:M,y:y-1,width:WIDTH*ratio/100,height:3,color:color(pct)});
    y-=13;
  }
  newPage();
  paragraph(test?"PDF attachment test":subjectName+" Practice Report",{font:bold,size:25,after:4});
  paragraph("Student: "+studentName+"  |  "+date.display,{fill:muted,after:8});
  if(test){
    paragraph("Sample only - not a completed student assessment.",{font:bold,fill:accent});
    paragraph("This confirms that Academic Accelerator can generate and attach a printable PDF to your parent email.");
    section("Example skill performance");skillRow("Sample skill", "4/5",80);
    paragraph("Actual session reports include scores, practice time, skills, missed answers and cumulative progress.");
  }else if(session){
    const score=session.correct||0,total=session.total||25,pct=Math.round(score/total*100);
    const mode=session.mode==="map"?"MAP-style simulation":session.mode==="target"?"Targeted practice":"Adaptive practice";
    paragraph(mode+(session.target?" · "+session.target:""),{fill:muted,after:9});
    ensure(96);
    page.drawRectangle({x:M,y:y-74,width:WIDTH,height:82,color:rgb(.94,.96,.98)});
    draw(pct+"%",M+15,y-27,30,bold,accent);
    draw(score+" / "+total+" correct",M+15,y-52,12,bold);
    const seconds=session.seconds||0;
    draw("First-attempt correct: "+(session.firstAttempt||0)+"/"+total,M+220,y-22,11,bold);
    draw("Practice time: "+Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0"),M+220,y-43,11);
    y-=94;
    if(isReading){
      metric("Estimated grade-band level",session.endLevel??"Not available");
      paragraph("Practice estimate only; not an official MAP RIT score or grade-level mastery determination.",{size:10,fill:muted});
      metric("Reading mastery accuracy (sufficient evidence)",readiness==null?"Building evidence":readiness+"%");
      metric("Math sessions",mathSummary?.sessions??0);
      metric("Math readiness",(mathSummary?.readiness??0)+"%");
    }else metric("Accelerated Math Readiness",(readiness??session.readiness??0)+"%");
    section("Skill performance");
    const skills=Object.entries(skillResults);
    if(!skills.length)paragraph("No skill data available.");
    for(const [name,data] of skills)skillRow(skillName(name,isReading),data.correct+"/"+data.attempted,Math.round(data.correct/data.attempted*100));
    section("Recommended practice");
    const priorities=skills.filter(([,d])=>d.correct<d.attempted).sort((a,b)=>a[1].correct/a[1].attempted-b[1].correct/b[1].attempted).slice(0,3);
    if(priorities.length)paragraph(priorities.map(([name])=>skillName(name,isReading)).join("; ")+". Review these skills using new questions; this is based on the current session, not a diagnosis of mastery.");
    else paragraph("Continue regular adaptive practice with new questions.");
    section("Questions missed");
    const missed=(session.answers||[]).filter(a=>!a.correct);
    if(!missed.length)paragraph("None recorded.");
    for(const a of missed){
      ensure(85);
      paragraph((a.number?"Q"+a.number+" · ":"")+skillName(a.skill,isReading),{font:bold,size:10,fill:accent,after:2});
      paragraph(a.question,{font:bold});
      paragraph("Student answer: "+(a.studentAnswer??"—"),{indent:10,after:2});
      paragraph("Correct answer: "+(a.answer??"—"),{indent:10,after:2});
      if(a.explanation)paragraph("Explanation: "+a.explanation,{indent:10,fill:muted});
      y-=9;
    }
    section("Overall skill mastery");
    const cumulative=Object.entries(mastery);
    if(!cumulative.length)paragraph("No mastery data available.");
    if(isReading)paragraph("Cumulative accuracy from the app's recent practice history; percentages with limited evidence are provisional.",{size:10,fill:muted});
    else paragraph("Adaptive math mastery estimates from the app, not standardized assessment scores.",{size:10,fill:muted});
    for(const [name,pct] of cumulative)skillRow(name,"",pct);
    paragraph("Academic Accelerator automatically adjusts future practice based on performance.",{size:10,fill:muted});
  }else{
    paragraph("No completed practice session is available yet.");
    metric("Current readiness",(readiness??0)+"%");
  }
  const pages=doc.getPages();
  for(let i=0;i<pages.length;i++){
    page=pages[i];
    page.drawLine({start:{x:M,y:49},end:{x:R,y:49},thickness:.7,color:rule});
    draw("Parent report · Private student information",M,33,9,normal,muted);
    const footer="Page "+(i+1)+" of "+pages.length;
    draw(footer,R-normal.widthOfTextAtSize(footer,9),33,9,normal,muted);
  }
  return {filename:test?"Academic_Accelerator_Test_Report.pdf":cleanFilename(studentName)+"_"+subjectName+"_Report_"+date.iso+".pdf",content:Buffer.from(await doc.save()),contentType:"application/pdf"};
}
module.exports={makeReportPdf};
