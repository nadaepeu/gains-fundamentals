const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#treasury/previous-team'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),addr='0x211999e5ee74af3e8dacbcd5c4e608cd7d8086fa';
ctx.e={h:{retained_candidates:1,recipient_totals:[{role:'development',address:addr,claims:1,dai_raw:'1000000000000000000'},{role:'governance',address:null,claims:1,dai_raw:'0'}]},summary:{full:true,months:[{development_dai_raw:'1000000000000000000',governance_dai_raw:'0'}]},rows:[{development_recipient:addr,development_dai_raw:'1000000000000000000',governance_dai_raw:'0'}]};
run('developmentFeeEvidence=()=>e; selectedChain="polygon"');
assert.equal(run('teamClaimRecipientEvidence("polygon").length'),2);
assert.match(run('teamClaimRecipientsPanel()'),/Seb-associated/);assert.match(run('teamClaimRecipientsPanel()'),/Unattributed legacy receipt/);
ctx.e.h.recipient_totals[0].dai_raw='2';assert.equal(run('teamClaimRecipientEvidence("polygon")'),null);
ctx.e.h.recipient_totals[0].dai_raw='1000000000000000000';ctx.e.h.recipient_totals.push(ctx.e.h.recipient_totals[0]);assert.equal(run('teamClaimRecipientEvidence("polygon")'),null);
console.log('Team recipient reconciliation: exact amounts, known and unattributed recipients, inconsistent totals and duplicates passed.');
ctx.e.rows[0].timestamp=Date.parse('2026-01-15T00:00:00Z')/1000;
assert.equal(run('teamMonthlyReceiptRows(e,"polygon")[0].raw.toString()'),'1000000000000000000');
assert.equal(run('teamMonthlyReceiptRows(e,"polygon")[0].month'),'2026-01');
assert.match(run('teamMonthlyReceiptPanel()'),/1 \/ 1 retained claim details/);
ctx.e.rows[0].development_recipient='bad';assert.equal(run('teamMonthlyReceiptRows(e,"polygon")'),null);

ctx.e.h.recipient_totals.pop();ctx.e.rows[0].development_recipient=addr;
assert.match(run('teamClaimRecipientsPanel()'),/Recipient identification coverage/);
assert.match(run('teamClaimRecipientsPanel()'),/1 \/ 1/);
assert.match(run('teamClaimRecipientsPanel()'),/0 \/ 1/);
assert.match(run('teamClaimRecipientsPanel()'),/does not establish full historical scan coverage/);

ctx.e.summary.months[0].month='2026-01';ctx.e.summary.months[0].claims=1;
ctx.e.h.recipient_monthly=ctx.e.h.recipient_totals.map(r=>({...r,month:'2026-01'}));
assert.equal(run('teamMonthlyReceiptRows(e,"polygon").length'),2);
assert.match(run('teamMonthlyReceiptPanel()'),/All retained claims · reconciled monthly partition/);
ctx.e.h.recipient_monthly[0].dai_raw='2';assert.equal(run('teamMonthlyReceiptRows(e,"polygon")'),null);
