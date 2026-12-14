const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const address='0x392ef17CB622baC53defc62B654f5BCc2770aB2c';
const section=html.match(/<details class="research-support" id="researchSupport">([\s\S]*?)<\/details>/);
assert.ok(section,'Support section must be collapsed initially');
assert.ok(section[1].includes(`<code>${address}</code>`));
assert.ok(section[1].includes(`data-address="${address}"`));
assert.match(section[1],/Verify the recipient, network and token/);
assert.deepEqual([...section[1].matchAll(/href="([^"]+)"/g)].map(m=>m[1]),['https://gains.trade/trading?ref=nadaepeu']);
assert.match(section[1],/<a href="https:\/\/gains\.trade\/trading\?ref=nadaepeu" target="_blank" rel="noopener noreferrer sponsored" class="research-referral">Trade on Gains trade \(referral link\)<\/a>/);
assert.match(section[1],/may earn the dashboard creator referral rewards/);
assert.match(section[1],/Trading involves risk/);
assert.doesNotMatch(section[1],/onclick=|<form/);
assert.match(fs.readFileSync(path.join(__dirname,'../src/06-ui-runtime.js'),'utf8'),/navigator\.clipboard\.writeText\(b\.dataset\.address\)/);

assert.match(html,/<header class="top">[\s\S]*?<button type="button" id="supportJump" class="support-jump" aria-controls="researchSupport">♡ Donate directly<\/button>[\s\S]*?<\/header>/);
const runtime=fs.readFileSync(path.join(__dirname,'../src/06-ui-runtime.js'),'utf8');
const handler=runtime.split('\n').find(line=>line.startsWith("$('supportJump')?.addEventListener"));
assert.ok(handler);
let click,focused=false,scrolled=false;
const target={open:false,querySelector:s=>{assert.equal(s,'summary');return {focus:opts=>{assert.equal(opts.preventScroll,true);focused=true;}}},scrollIntoView:opts=>{assert.equal(opts.block,'start');scrolled=true;}};
new Function('$',handler)(id=>id==='supportJump'?{addEventListener:(event,fn)=>{assert.equal(event,'click');click=fn;}}:target);
click();assert.ok(target.open&&focused&&scrolled);

const header=html.match(/<header class="top">([\s\S]*?)<\/header>/)[1];
assert.match(header,/aria-label="Two ways to support independent research"/);
assert.match(header,/<a class="support-trade" href="https:\/\/gains\.trade\/trading\?ref=nadaepeu" target="_blank" rel="noopener noreferrer sponsored" aria-describedby="headerReferralDisclosure">Trade on Gains trade ↗<\/a>/);
assert.match(header,/id="headerReferralDisclosure">Referral link · I may earn rewards\. Trading involves risk\./);
assert.match(section[1],/1\. Donate directly/);assert.match(section[1],/2\. Support through trading/);
