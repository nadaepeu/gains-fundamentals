const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution'}});
vm.runInContext(code.slice(0,code.indexOf("$('update').onclick=")),ctx);
vm.runInContext(`(()=>{
 const addr=n=>'0x'+String(n).padStart(40,'0'),hash=n=>'0x'+String(n).padStart(64,'0'),check=(x,m)=>{if(!x)throw Error(m)};
 const snapshot={observed_at:'2026-12-14T15:00:00Z',chains:[{chain:'arbitrum',token:addr(1),block:20,block_hash:hash(20)}]};data=snapshot;
 const row={venue:'bitvavo',chain:'arbitrum',owner:addr(2),token:addr(1),from_block:10,to_block:20,from_block_hash:hash(10),to_block_hash:hash(20),status:'retained_receipts_reconciled',source_gns:'118058.293',opening_gns:'9',closing_gns:'118058.293',incoming_gns:'118058.293',outgoing_gns:'9',source_remaining_lower_gns:'118049.293',source_remaining_upper_gns:'118058.293',source_transactions:[hash(1)],onward:[{address:addr(3),gns:'9',transactions:[hash(2)]}]};
 const report={schema:1,status:'local_evidence_review',interval_observed_at:snapshot.observed_at,rows:[row]},read=r=>cexRecipientRows({...report,rows:r},snapshot);
 check(read([row]).length===1,'valid mixed inventory');
 check(read([row,row]).length===0,'duplicate recipient');
 for(const change of [{closing_gns:'0'},{source_remaining_lower_gns:'118058.293'},{to_block_hash:hash(21)},{to_block:21},{token:addr(99)},{onward:[]},{source_transactions:['bad']},{onward:[row.onward[0],row.onward[0]]}])check(!read([{...row,...change}]).length,'reject '+JSON.stringify(change));
 const pass={...row,venue:'binance',owner:addr(4),source_gns:'5',opening_gns:'0',closing_gns:'0',incoming_gns:'5',outgoing_gns:'5',source_remaining_lower_gns:'0',source_remaining_upper_gns:'0',onward:[{address:addr(5),gns:'5',transactions:[hash(3)]}]};
 check(read([row,pass]).length===2,'two independent recipients');
 const html=cexRecipientPanel({...report,rows:[row,pass]},snapshot);check(html.includes('118,049.293–118,058.293 GNS')&&html.includes('No source inventory remained')&&html.includes('Sale not established')&&html.includes(hash(3)),'bounds, forwarding and receipts rendered');
 check(!cexRecipientPanel(undefined,snapshot),'legacy snapshot');check(!cexRecipientRows({...report,interval_observed_at:'2027-01-01'},snapshot).length,'future evidence');
 check(cexRecipientPanel({...report,rows:[]},snapshot).includes('unavailable'),'missing not zero');
})()`,ctx);console.log('Exchange recipient research: exact balances, bounds, duplicate suppression, block pins, onward receipts, unavailable and historical scope passed.');
