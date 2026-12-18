const assert=require("node:assert/strict");
const Module=require("node:module");
const old=Module._load;
let sent=[];
Module._load=function(name,...args){return name==="nodemailer"?{createTransport:()=>({sendMail:async mail=>sent.push(mail)})}:old.call(this,name,...args)};
process.env.GMAIL_USER="test@example.invalid";process.env.GMAIL_APP_PASSWORD="fake";process.env.PARENT_EMAIL_1="parent1@example.invalid";process.env.PARENT_EMAIL_2="parent2@example.invalid";
const handler=require("../api/send-report");
const call=async body=>{let response;const res={status(code){this.code=code;return this},json(x){response=x;return this}};await handler({method:"POST",body},res);assert.equal(res.code,200);assert.equal(response.success,true);return sent.at(-1);};
(async()=>{
 const session={correct:2,total:3,firstAttempt:2,seconds:10,endLevel:4,answers:[{skill:"RI.3.1",question:"Example",studentAnswer:"Wrong",answer:"Right",correct:false}]};
 const math=await call({studentName:"Test",session,readiness:66,mastery:{addition:80}});
 assert.match(math.subject,/Math Practice Report/);assert.match(math.text,/Accelerated Math Readiness: 66%/);
 const reading=await call({subject:"reading",studentName:"Test",session,readiness:null,mastery:{"RI.3.1":66},mathSummary:{sessions:2,readiness:66}});
 assert.match(reading.subject,/Reading Practice Report/);assert.match(reading.text,/not a MAP RIT score/);assert.match(reading.text,/Building evidence/);assert.match(reading.text,/Math sessions: 2/);assert.match(reading.text,/Right/);
 assert.equal(reading.to,"parent1@example.invalid, parent2@example.invalid");
 const test=await call({test:true});assert.match(test.subject,/Academic Accelerator/);
 console.log("PASS: math report, reading report, test report, original Gmail recipients and no actual mail sent.");
})().catch(e=>{console.error(e);process.exit(1)});
