const assert=require("node:assert/strict");
const {PDFDocument}=require("pdf-lib");
const fs=require("node:fs");
const Module=require("node:module");
const old=Module._load;
let sent=[];
Module._load=function(name,...args){return name==="nodemailer"?{createTransport:()=>({sendMail:async mail=>sent.push(mail)})}:old.call(this,name,...args)};
process.env.GMAIL_USER="test@example.invalid";process.env.GMAIL_APP_PASSWORD="fake";process.env.PARENT_EMAIL_1="parent1@example.invalid";process.env.PARENT_EMAIL_2="parent2@example.invalid";
const handler=require("../api/send-report");
const call=async body=>{let response;const res={status(code){this.code=code;return this},json(x){response=x;return this}};await handler({method:"POST",body},res);assert.equal(res.code,200);assert.equal(response.success,true);assert.equal(response.pdfAttached,true);const mail=sent.at(-1);assert.equal(mail.attachments.length,1);assert.equal(mail.attachments[0].contentType,"application/pdf");assert.ok(Buffer.isBuffer(mail.attachments[0].content));assert.ok((await PDFDocument.load(mail.attachments[0].content)).getPageCount()>=1);return mail;};
(async()=>{
 const session={date:"2026-12-18T02:00:00Z",mode:"practice",correct:2,total:3,firstAttempt:2,seconds:10,endLevel:4,answers:[{skill:"RI.3.1",question:"Example",studentAnswer:"Wrong",answer:"Right",correct:false,explanation:"The text supports the answer."}]};
 const math=await call({studentName:"Test",session,readiness:66,mastery:{addition:80}});
 assert.match(math.subject,/Math Practice Report/);assert.match(math.text,/Accelerated Math Readiness: 66%/);
 const reading=await call({subject:"reading",studentName:"Test",session,readiness:null,mastery:{"RI.3.1":66},mathSummary:{sessions:2,readiness:66}});
 assert.match(reading.subject,/Reading Practice Report/);assert.match(reading.text,/not a MAP RIT score/);assert.match(reading.text,/Building evidence/);assert.match(reading.text,/Math sessions: 2/);assert.match(reading.text,/Right/);
 assert.equal(reading.to,"parent1@example.invalid, parent2@example.invalid");
 assert.equal(reading.attachments[0].filename,"Test_Reading_Report_2026-12-17.pdf");
 assert.equal(math.attachments[0].filename,"Test_Math_Report_2026-12-17.pdf");
 const test=await call({test:true});assert.match(test.subject,/Academic Accelerator/);
 assert.equal(test.attachments[0].filename,"Academic_Accelerator_Test_Report.pdf");
 const stress=await call({subject:"reading",studentName:"Sample",session:{...session,total:43,correct:0,answers:Array.from({length:43},(_,i)=>({number:i+1,skill:"RI.3.7 · Visual & text comprehension",question:"Long question "+i+" "+("Read the passage and table carefully. ".repeat(7)),studentAnswer:"★ 11",answer:"▲ 3",correct:false,explanation:"Look at the table and compare the two values. ".repeat(4)}))}});
 assert.ok((await PDFDocument.load(stress.attachments[0].content)).getPageCount()>5);
 if(process.env.PDF_TEST_DIR){for(const mail of [math,reading,test,stress])fs.writeFileSync(process.env.PDF_TEST_DIR+"/"+mail.attachments[0].filename,mail.attachments[0].content);}

 console.log("PASS: math report, reading report, test report, original Gmail recipients and no actual mail sent.");
})().catch(e=>{console.error(e);process.exit(1)});
