// All 12 historical major-release links listed on the official changelog, checked 2026-12-08. Dates are article publication, not deployment.
const majorReleaseArchive=[
  [
    "v10",
    "2025-08-04",
    "Funding fees, counter trades and price discovery",
    "https://medium.com/gains-network/gtrade-v10-is-live-built-to-scale-22dbd635de20"
  ],
  [
    "v9.4",
    "2024-10-10",
    "Trading costs and leverage changes",
    "https://medium.com/gains-network/v9-4-new-innovations-returning-classics-37d3e105dcbf"
  ],
  [
    "v9.2",
    "2024-08-30",
    "Spread calculation and liquidation changes",
    "https://medium.com/gains-network/v9-2-enhanced-spread-formula-and-competitive-liquidations-9cd99ea3497e"
  ],
  [
    "v9.1",
    "2024-07-12",
    "Buyback and distribute tokenomics",
    "https://medium.com/gains-network/evolving-gains-network-tokenomics-introducing-buyback-and-distribute-c15ce1fa8fdb"
  ],
  [
    "v9",
    "2024-07-01",
    "Position size and collateral management",
    "https://medium.com/gains-network/v9-elevating-trade-management-19d9cd123f82"
  ],
  [
    "v8",
    "2024-05-24",
    "Diamond architecture and contract integration",
    "https://medium.com/gains-network/introducing-gtrade-v8-diamond-refactor-and-smart-contract-integration-a175b96ccb82"
  ],
  [
    "v7",
    "2024-01-27",
    "ETH and USDC collateral and vaults",
    "https://medium.com/gains-network/introducing-gtrade-v7-geth-gusdc-and-multi-collateral-deposits-b4dabcf9b991"
  ],
  [
    "v6.4.2",
    "2023-11-29",
    "Price impact expiration",
    "https://medium.com/gains-network/price-impact-expiration-v6-4-2-enhancing-altcoin-trading-8d84b039dcce"
  ],
  [
    "v6.4",
    "2023-08-07",
    "Guaranteed execution and holding fee changes",
    "https://medium.com/gains-network/gtrade-v6-4-lookbacks-guaranteed-order-execution-and-borrowing-fee-updates-a6fda8fbc4f8"
  ],
  [
    "v6.3",
    "2022-12-07",
    "Introduction of gToken vaults",
    "https://medium.com/gains-network/introducing-gtoken-vaults-ea98f10a49d5"
  ],
  [
    "v6.2",
    "2022-08-01",
    "GNS staking and referral system",
    "https://gainsnetwork-io.medium.com/gns-staking-a-new-referral-system-and-much-more-v6-1-1-b6c8166ad210"
  ],
  [
    "v6.1",
    "2022-06-25",
    "Price impact and trading fee methodology",
    "https://medium.com/gains-network/gtrade-v6-1-in-depth-b06c0b93fad1"
  ]
];
function officialReleases(n){const [from,to]=newsRange(),seen=new Map();for(const r of arr(n.official_releases)){const t=Date.parse(r.published_date),key=JSON.stringify([r.published_date,String(r.source||'').includes('#')?r.source:String(r.title||'').trim().toLowerCase(),String(r.source||'').includes('#')?'':r.source||'']);if(!Number.isFinite(t)||t<from||t>=to)continue;const old=seen.get(key);if(!old||arr(r.notes).length>arr(old.notes).length)seen.set(key,r);}return [...seen.values()].sort((a,b)=>String(b.published_date).localeCompare(String(a.published_date)));}
function releaseNotes(r){return arr(r.notes).filter(n=>n&&typeof n.text==='string'&&n.text.trim());}
function newsItemCount(r){return releaseNotes(r).length||1;}
function releaseNoteMarkup(r){const notes=releaseNotes(r);return notes.length?`<ul class="news-note-list">${notes.map(n=>`<li><strong>${esc(n.kind||'Update')}:</strong> ${esc(n.text)}</li>`).join('')}</ul>${r.notes_retrieved_at?`<p class="sub">Notes last fetched: ${esc(dt(r.notes_retrieved_at))}</p>`:''}`:r.kind==='Product update'?'<p class="sub">Only the release heading is retained. Read the source for full notes.</p>':'';}

function majorReleasePanel(){return panel('Historical major releases','Official archive · article publication dates, not confirmed activation dates.',table(['Version','Published','Main change','Official announcement'],majorReleaseArchive,r=>[esc(r[0]),esc(r[1]),esc(r[2]),link(r[3],'Read announcement')])+`<p class="sub">${link('https://docs.gains.trade/changelog#historical-major-releases','Official historical release index')} · All 12 entries listed there as checked 8 Dec 2026. Other announcements may exist outside that index.</p>`+researchDetails('news/technical','Technical contract changelogs',table(['Version','Technical documentation'],['v10.2','v10.1','v10','v9.2.1','v9.1.1','v9.1','v9'].map(v=>({v,source:'https://docs.gains.trade/developer/technical-reference/contracts/changelogs/'+v+'-update'})),r=>[esc(r.v),link(r.source,'Contract changes')])+ '<p class="sub">Technical documentation is not proof of deployment or activation on a particular chain.</p>'));}

function pairStatusPanel(n){
    const q=n.pair_status||{},rows=arr(q.rows),labels={available:'Listed',delisted:'Not listed / delisted',inactive:'Inactive / possible pause',unknown:'Unverified'},colors={available:'green',delisted:'red',inactive:'grey',unknown:'grey'},counts=q.counts||{},classes=[...new Set(rows.map(r=>r.asset_class).filter(Boolean))].sort(),query=pairSearch.trim().toLowerCase(),chosen=showAllPairs||query||pairStatusFilter!=='all'||pairAssetFilter!=='all',visible=chosen?rows.filter(r=>(pairStatusFilter==='all'||r.status===pairStatusFilter)&&(pairAssetFilter==='all'||r.asset_class===pairAssetFilter)&&(!query||[r.pair,r.index].some(v=>String(v??'').toLowerCase().includes(query)))):[];
    return panel('Pair registry','Documented listing status, not live tradability. Inactive with leverage may indicate a pause; the reason is not verified.',kpis(...Object.keys(labels).map(k=>kpi(labels[k],rows.length?fmt(counts[k],0):'—')))+`<p class="sub">${q.refresh_ok===true?'Documentation refreshed':q.refresh_ok===false&&q.retrieved_at?'Cached · refresh failed':'Awaiting documented status'} · ${dt(q.retrieved_at)} · ${link(q.source||'https://docs.gains.trade/gtrade-leveraged-trading/pair-list','Official pair list')} · ${link(n.pair_registry_source,'Registry API')}</p>`+selector('pairStatusFilter',[['all','All statuses'],...Object.entries(labels)],pairStatusFilter)+selector('pairAssetFilter',[['all','All asset classes'],...classes.map(c=>[c,c])],pairAssetFilter)+`<form id="pairSearchForm" class="filters"><label for="pairSearch">Pair or index</label><input id="pairSearch" type="search" value="${esc(pairSearch)}" placeholder="BTC/USD"><button type="submit">Find</button><button type="button" id="showAllPairs">${showAllPairs?'Hide full list':'Show all pairs'}</button><button type="button" id="resetPairs">Clear</button></form>`+(chosen?`<p class="sub">${visible.length} of ${rows.length} entries</p>`+table(['Pair','Index','Asset class','Max leverage','Status','Registry match'],visible,r=>[esc(r.pair),fmt(r.index,0),esc(r.asset_class),r.max_leverage!=null?fmt(r.max_leverage,0)+'×':'—',statusChip(colors[r.status],labels[r.status]||'Unverified'),yes(r.registry_match)]):'<p class="sub">Select a status or asset class, search for a pair, or choose Show all pairs.</p>'));
}
function newsDate(t){let n=Date.parse(t);return Number.isFinite(n)?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(n):'Date unavailable';}
function newsTimeline(items){
    if(!items.length)return '<p class="news-empty">No updates recorded for this period. Check source coverage below.</p>';
    const groups=new Map();for(const r of items.sort((a,b)=>String(b.date).localeCompare(String(a.date)))){const day=String(r.date||'').slice(0,10);if(!groups.has(day))groups.set(day,[]);groups.get(day).push(r);}
    return '<div class="news-timeline">'+[...groups].map(([day,rows])=>`<div class="news-day"><h3>${esc(newsDate(day))}<span class="news-day-count">${rows.reduce((sum,r)=>sum+newsItemCount(r),0)} recorded ${rows.reduce((sum,r)=>sum+newsItemCount(r),0)===1?'item':'items'}</span></h3><div>${rows.map(r=>`<article class="news-item"><span class="news-kind">${esc(r.kind)}</span><h4>${esc(r.title||'Untitled update')}</h4>${r.detail?`<p>${esc(r.detail)}</p>`:''}${releaseNoteMarkup(r)}${r.source?link(r.source,r.kind==='Product release'?'Read release':'Source'):''}</article>`).join('')}</div></div>`).join('')+'</div>';
}
// Vault-specific interpretation uses the known target address, not a selector alone.
const vaultTimelockActions={
    '0xc4c14169':{title:'Daily GNS mint limit',field:'mint_limit_pct',signature:'updateMaxGnsSupplyMintDailyP(uint256)',impact:'Changes the maximum GNS supply percentage the vault may mint per day under its backstop rules. It does not mint tokens by itself.'},
    '0xce9e1b21':{title:'Loss-burn percentage',field:'losses_burn_pct',signature:'updateLossesBurnP(uint256)',impact:'Changes the percentage of eligible trader losses used by the vault burn mechanism. It does not burn tokens by itself.'}
};
function timelockVault(o){return arr(data.vaults).find(v=>v.chain===o.chain&&String(v.contract||'').split('/').at(-1).toLowerCase()===String(o.target||'').toLowerCase());}
// Verified deployment addresses and selector mappings (Gains docs / Diamond louper).
const governanceDiamondTargets={megaeth:'0x2d5b1ba6e2093a5b927fe5bf8c049b107de31eaf',polygon:'0x209a9a01980377916851af2ca075c2b170452018',arbitrum:'0xff162c694eaa571f685030649814282ea457f169',base:'0x6cd5ac19a07518a8092eeffda4f1174c72704eeb'};
function multicallSelectors(calldata){
    // ABI bytes[] offsets are relative to the head immediately after the array length.
    if(typeof calldata!=='string'||!/^0xac9650d8(?:[a-f0-9]{2})+$/i.test(calldata)||calldata.length>200000)return null;
    const hex=calldata.slice(10),size=hex.length/2;
    const word=offset=>{if(!Number.isSafeInteger(offset)||offset<0||offset+32>size)throw Error('ABI bounds');const n=BigInt('0x'+hex.slice(offset*2,offset*2+64));if(n>BigInt(Number.MAX_SAFE_INTEGER))throw Error('ABI offset too large');return Number(n);};
    try{const start=word(0);if(start!==32)return null;const n=word(start),head=start+32;if(n<1||n>128||head+n*32>size)return null;let end=head+n*32;const out=[];for(let i=0;i<n;i++){const offset=word(head+i*32),pos=head+offset;if(offset%32||pos!==end)return null;const len=word(pos);if(len<4||pos+32+Math.ceil(len/32)*32>size)return null;out.push('0x'+hex.slice((pos+32)*2,(pos+36)*2).toLowerCase());end=pos+32+Math.ceil(len/32)*32;}return end===size?out:null;}catch{return null;}
}
// Strict ABI word readers for retained scheduled calldata; no transaction simulation.
function governanceABI(payload,selector){
    if(typeof payload!=='string'||!/^0x[0-9a-f]+$/i.test(payload)||payload.slice(0,10).toLowerCase()!==selector||payload.length>200000)return null;
    const hex=payload.slice(10).toLowerCase(),size=hex.length/2;
    if(size%32)return null;
    const word=p=>{if(!Number.isSafeInteger(p)||p<0||p+32>size)throw Error('ABI bounds');return hex.slice(p*2,p*2+64);};
    const number=p=>{const n=BigInt('0x'+word(p));if(n>BigInt(Number.MAX_SAFE_INTEGER))throw Error('ABI range');return Number(n);};
    const address=p=>{const w=word(p);if(!/^0{24}/.test(w))throw Error('ABI address');return '0x'+w.slice(24);};
    const bytes=(p)=>{const n=number(p),end=p+32+Math.ceil(n/32)*32;if(end>size)throw Error('ABI bytes');if(!/^0*$/.test(hex.slice((p+32+n)*2,end*2)))throw Error('ABI padding');return {value:'0x'+hex.slice((p+32)*2,(p+32+n)*2),end};};
    return {hex,size,word,number,address,bytes};
}
function governanceMulticall(payload){
    const a=governanceABI(payload,'0xac9650d8');if(!a)return null;
    try{if(a.number(0)!==32)return null;const n=a.number(32),head=64;if(n<1||n>128||head+n*32>a.size)return null;let end=head+n*32;const out=[];for(let i=0;i<n;i++){const pos=head+a.number(head+32*i);if(pos!==end)return null;const b=a.bytes(pos);if(b.value.length<10)return null;out.push(b.value);end=b.end;}return end===a.size?out:null;}catch{return null;}
}
function decodeDiamondCut(payload){
    const a=governanceABI(payload,'0x1f931c1c');if(!a)return null;
    try{const head=a.number(0),init=a.address(32),initOffset=a.number(64);if(head!==96)return null;const n=a.number(head),base=head+32;if(n>128||base+n*32>a.size)return null;let end=base+n*32;const cuts=[];for(let i=0;i<n;i++){const p=base+a.number(base+i*32);if(p!==end)return null;const facet=a.address(p),action=a.number(p+32);if(action>2||a.number(p+64)!==96)return null;const count=a.number(p+96);if(count<1||count>2048)return null;end=p+128+count*32;if(end>a.size)return null;const selectors=[];for(let j=0;j<count;j++){const w=a.word(p+128+j*32);if(!/^0{56}$/.test(w.slice(8)))return null;selectors.push('0x'+w.slice(0,8));}cuts.push({facet,action:['Add','Replace','Remove'][action],selectors});}if(initOffset!==end)return null;const b=a.bytes(initOffset);return b.end===a.size?{cuts,init,initData:b.value}:null;}catch{return null;}
}
function decodeFeeOverrideShape(payload){
    // Observed three parallel arrays. The full tuple ABI is not verified; do not assign fee semantics or units to its words.
    const a=governanceABI(payload,'0xbe2091dc');if(!a)return null;
    try{const p=a.number(0),q=a.number(32),r=a.number(64);if(p!==96)return null;const n=a.number(p);if(n<1||n>512||q!==p+32*(n+1)||r!==q+32*(n+1)||a.number(q)!==n||a.number(r)!==n||a.size!==r+32*(1+7*n))return null;const out=[];for(let i=0;i<n;i++){const first=a.number(p+32*(i+1)),pair=a.number(q+32*(i+1));if(first>255||pair>65535)return null;const words=Array.from({length:7},(_,j)=>BigInt('0x'+a.word(r+32*(1+7*i+j))).toString());out.push({first,pair,words});}return out;}catch{return null;}
}
// Module hints from matching selector sets in the published Polygon Diamond interface;
// do not identify new implementation bytecode or infer behavior from selector names.
function diamondModule(cuts){
    const s=new Set(cuts.flatMap(c=>c.selectors));
    const groups=[['Pairs, fees & leverage',['0x60283cba','0xbe2091dc','0x46956138']],['Trade storage & collateral',['0x25302af6','0x5c3ed7c3','0x4bfad7c0']],['Order execution & PnL actions',['0x5bfcc4f8','0x36ce736b','0x73c96d13']],['Trade callbacks & treasury fees',['0x36c3dba2','0x0a1cbdba','0x70c4e0c1']],['Oracle & price aggregation',['0xdf5dd1a5','0x09c48942','0x73b0d136']]];
    return groups.filter(([,ss])=>ss.every(k=>s.has(k))).map(([label])=>label).join(' / ')||'Unclassified selector group';
}
function diamondOperationDetails(x){
    if(x.feeRows){const pairs=new Map();for(const r of x.feeRows){const g=pairs.get(r.pair)||[];g.push(r);pairs.set(r.pair,g);}const registry=arr(a().news?.pair_status?.rows);return `<p class="sub">${x.feeRows.length} entries across ${pairs.size} candidate pair indices. The first array resembles collateral indices; the tuple ABI and meaning of zero are unverified.</p>`+table(['Pair / registry index','Candidate collateral indices','Proposed raw parameter words'],[...pairs],([id,rs])=>[esc((registry.find(r=>r.index===id&&r.registry_match===true)?.pair||'Unknown pair')+' · '+id),esc(rs.map(r=>{const v=arr(data.vaults).find(v=>v.chain===x.o.chain&&v.collateral_index===r.first);return r.first+(v?' ('+v.vault+')':'');}).join(', ')),esc(rs.every(r=>r.words.every(w=>w==='0'))?'All 7 words zero':rs.map(r=>r.first+': '+r.words.join('/')).join('; '))]);}
    if(x.decodedCuts){const groups=x.decodedCuts;const all=groups.flatMap((g,i)=>g?g.cuts.map(c=>({...c,call:i+1,module:diamondModule(g.cuts)})):[]);return `<p class="sub">${all.length} decoded facet entries; ${all.reduce((n,c)=>n+c.selectors.length,0)} selector assignments (not unique functions). ${groups.filter(g=>!g).length} undecoded inner calls. Module labels are selector matches against the published Polygon interface; implementation behavior is unverified. Add / Replace / Remove are EIP-2535 action codes; not proof of execution.</p>`+table(['Inner call','Likely module','Action','Facet','Selectors'],all,c=>[fmt(c.call,0),esc(c.module),esc(c.action),addressLink(x.o.chain,c.facet),fmt(c.selectors.length,0)])+`<details><summary>Function selectors and initializers</summary>${all.map(c=>'<p>'+esc('Call '+c.call+' · '+c.action+' · '+c.facet)+'</p><p class="sub" style="overflow-wrap:anywhere">'+esc(c.selectors.join(', '))+'</p>').join('')}${groups.map((g,i)=>g?'<p>'+esc('Call '+(i+1)+' initializer: '+g.init+' · '+(g.initData.length-2)/2+' calldata bytes')+'</p>':'').join('')}</details>`;}
    return '';
}

function knownDiamondAction(o){
    if(String(o.target||'').toLowerCase()!==governanceDiamondTargets[o.chain])return null;
    const selector=String(o.selector||'').toLowerCase();
    if(typeof o.calldata==='string'&&o.calldata.slice(0,10).toLowerCase()!==selector)return null;
    if(selector==='0xbe2091dc'&&['polygon','arbitrum','base'].includes(o.chain)){const feeRows=decodeFeeOverrideShape(o.calldata);return {feeRows,title:'Pair trading-fee overrides',vault:'Trading Diamond',summary:feeRows?feeRows.length+' entries · '+new Set(feeRows.map(r=>r.pair)).size+' candidate pairs':'Trading fee parameter update',signature:'setPairGlobalTradeFeeParamsOverrides · '+selector,impact:'Updates pair-specific global trading-fee parameters. The retained calldata exposes candidate pair indices and raw parameter words; full tuple ABI and effective fee changes are unverified. Not a scheduled vault withdrawal.',source:'https://louper.dev/diamond/'+governanceDiamondTargets[o.chain]+'?network='+({'arbitrum':'arbitrum','base':'base','polygon':'polygon','megaeth':'megaeth'}[o.chain])};}
    if(selector==='0xac9650d8'){
        const inner=multicallSelectors(o.calldata),cuts=inner?.filter(x=>x==='0x1f931c1c').length??0, decodedCuts=governanceMulticall(o.calldata)?.map(decodeDiamondCut);
        return {title:inner&&cuts===inner.length?'Diamond facet changes ('+cuts+' cuts)':'Trading Diamond multicall',vault:'Trading Diamond',summary:inner?inner.length+' nested call'+(inner.length===1?'':'s'):'Nested calls unverified',signature:'multicall(bytes[]) · '+selector,impact:inner?(cuts===inner.length?'All '+cuts+' inner calls are diamondCut operations; facet additions, replacements or removals may change protocol logic':'Nested selectors: '+inner.join(', '))+'. Scheduled calldata only; execution and final effects are not established.':'Nested calldata unavailable or not fully decoded.',source:'https://docs.gains.trade/what-is-gains-network/contract-addresses/'+o.chain+'-mainnet',inner,decodedCuts:decodedCuts?.some(Boolean)?decodedCuts:null};
    }
    return null;
}
function timelockAction(o){
    const v=timelockVault(o), spec=v&&vaultTimelockActions[o.selector];
    if(spec)return {...spec,vault:v.vault,current:o.current_pct??v[spec.field],proposed:o.proposed_pct};
    if(v&&['0x6ce7dcc9','0xe66a6e3b','0xb460af94','0xba087652'].includes(o.selector)){
        const titles={'0x6ce7dcc9':'Vault depletion','0xe66a6e3b':'Send vault collateral','0xb460af94':'Withdraw vault collateral','0xba087652':'Redeem vault shares'},raw=num(o.requested_raw),dec=o.requested_unit==='shares'?num(v.share_decimals):num(v.asset_decimals),amount=raw!==null&&dec!==null&&Number.isInteger(dec)&&dec>=0&&dec<=36?raw/10**dec:null;
        return {title:titles[o.selector],vault:v.vault,signature:o.action,flow:true,amount,unit:o.requested_unit==='shares'?v.vault+' shares':vaultCollateralUnit(v),raw:o.requested_raw,receiver:o.requested_receiver,owner:o.requested_owner,impact:'Scheduled call only; actual collateral movements require transaction evidence.'};
    }
    const diamond=knownDiamondAction(o);if(diamond)return diamond;
    const action=String(o.action||'');return {title:({mint:'Mint tokens',burn:'Burn tokens',burnFrom:'Burn tokens from account',grantRole:'Grant contract role',revokeRole:'Revoke contract role',diamondCut:'Change Diamond implementation',upgrade:'Upgrade contract',upgradeAndCall:'Upgrade contract and call',updateDelay:'Change timelock delay',transferOwnership:'Transfer ownership',updateManager:'Change vault manager',updateAdmin:'Change vault administrator',updateWithdrawLockThresholdsP:'Change withdrawal lock thresholds',updateMaxSupplyIncreaseDailyP:'Change vault share supply limit',updateMaxDailyAccPnlDelta:'Change daily PnL limit',updateMaxAccOpenPnlDelta:'Change open PnL limit',updateOpenTradesPnlFeed:'Change PnL feed',updatePnlHandler:'Change PnL handler'}[action.split('(')[0]])||(action&&!/^unknown/i.test(action)?action.split('(')[0]:'Unidentified contract call'),vault:v?.vault||o.target_label,signature:action};
}
function timelockGroups(){return Object.entries(a().timelocks||{});}
function timelockCalls(groups=timelockGroups()){return groups.flatMap(([c,v])=>arr(v.controllers).flatMap(r=>arr(r.operations).map(o=>({...o,chain:c,controller:r.address,controller_label:r.label}))));}
function timelockBatches(ops){const groups=new Map();for(const o of ops){let key=[o.chain,o.controller,o.id].join('/');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(o);}return [...groups.values()].map(rows=>rows.sort((a,b)=>Number(a.index)-Number(b.index)));}
const activeTimelock=o=>['waiting','ready','waiting for predecessor'].includes(o.status);
function lockWhen(t){return num(t)===null?'Unavailable':dt(new Date(Number(t)*1000).toISOString());}
function lockDelay(v){return num(v)===null?'Unavailable':Number(v)%86400===0?fmt(Number(v)/86400,0)+'d':fmt(Number(v)/3600,2)+'h';}
// Scheduled direct vault calls are not LP withdrawal requests or executed transfers.
// Decode retained ABI rather than trusting a rounded display amount or a label.
const pendingVaultSelectors={
    '0xe66a6e3b':{kind:'Asset removal',words:2,unit:'collateral'},
    '0x6ce7dcc9':{kind:'Depletion',words:1,unit:'collateral'},
    '0xb460af94':{kind:'Scheduled LP withdrawal',words:3,unit:'collateral'},
    '0xba087652':{kind:'Scheduled LP redemption',words:3,unit:'shares'}
};
function pendingVaultCall(o,v){
    const spec=pendingVaultSelectors[String(o.selector||'').toLowerCase()];
    if(!spec)return null;
    const base={o,v,kind:spec.kind,unit:spec.unit,amount:null,receiver:null,owner:null};
    const abi=governanceABI(o.calldata,String(o.selector).toLowerCase());
    const d=num(spec.unit==='shares'?v.share_decimals:v.asset_decimals);
    if(!abi||abi.size!==32*spec.words||d===null||!Number.isInteger(d)||d<0||d>36)return base;
    try{
        const raw=BigInt('0x'+abi.word(0)),receiver=spec.words>=2?abi.address(32):null,owner=spec.words===3?abi.address(64):null;
        if(o.requested_raw!=null&&String(o.requested_raw)!==raw.toString()||o.requested_unit!=null&&o.requested_unit!==spec.unit||o.requested_receiver!=null&&addressKey(o.requested_receiver)!==receiver||o.requested_owner!=null&&addressKey(o.requested_owner)!==owner)return base;
        const amount=exactVaultAmount(raw,d).replace(/,/g,'');
        return {...base,amount,raw,decimals:d,receiver,owner};
    }catch{return base;}
}
function pendingVaultRequests(vaultRows=filtered(data.vaults),groups=timelockGroups()){
    const vaultMap=new Map(vaultRows.map(v=>[v.chain+'/'+addressKey(v.contract),v])), unique=new Map(), conflicts=new Set();
    let unidentified=0;
    for(const o of timelockCalls(groups)){
        const v=vaultMap.get(o.chain+'/'+addressKey(o.target));
        if(!v||!pendingVaultSelectors[String(o.selector||'').toLowerCase()])continue;
        const id=String(o.id||'').toLowerCase(),controller=addressKey(o.controller),index=o.index;
        if(!/^0x[0-9a-f]{64}$/.test(id)||!controller||!Number.isSafeInteger(index)||index<0){if(activeTimelock(o))unidentified++;continue;}
        const key=[o.chain,controller,id,index].join('/');
        const fingerprint=JSON.stringify([o.status,addressKey(o.target),String(o.calldata||'').toLowerCase(),o.ready_at,o.requested_raw,o.requested_unit,o.requested_receiver,o.requested_owner]);
        if(unique.has(key)&&unique.get(key).fingerprint!==fingerprint){conflicts.add(key);continue;}
        unique.set(key,{o,v,fingerprint});
    }
    const rows=[...unique].filter(([key,x])=>!conflicts.has(key)&&activeTimelock(x.o)).map(([,x])=>pendingVaultCall(x.o,x.v));
    rows.sort((a,b)=>(num(a.o.ready_at)??Infinity)-(num(b.o.ready_at)??Infinity));
    return {rows,conflicts:conflicts.size,unidentified};
}
function pendingVaultRemovalPanel(){
    const vaultRows=filtered(data.vaults),groups=timelockGroups(),{rows,conflicts,unidentified}=pendingVaultRequests(vaultRows,groups);
    const sends=rows.filter(r=>r.kind==='Asset removal'),unknown=sends.filter(r=>r.amount===null).length;
    const totals=new Map();
    for(const r of sends){if(r.amount===null)continue;const unit=vaultCollateralUnit(r.v);if(unit==='collateral units')continue;const entry=totals.get(unit)||{raw:0n,decimals:r.decimals};const d=Math.max(entry.decimals,r.decimals);entry.raw=entry.raw*10n**BigInt(d-entry.decimals)+r.raw*10n**BigInt(d-r.decimals);entry.decimals=d;totals.set(unit,entry);}
    const totalLabel=[...totals].map(([unit,e])=>vaultAmount(exactVaultAmount(e.raw,e.decimals).replace(/,/g,''),unit)).join(' · ');
    const coverage=vaultRows.map(v=>{const g=groups.find(([c])=>c===v.chain)?.[1],q=arr(g?.vault_queue_coverage).find(x=>addressKey(x.address)===addressKey(v.contract));return {v,q,g};});
    const complete=coverage.filter(x=>x.q?.indexed_controller_history_complete===true).length;
    const observed=coverage.filter(x=>x.q&&arr(x.g?.controllers).length).length;
    const oc=r=>r.kind==='Asset removal'&&r.v.accounting?.status==='formula_matched'&&r.v.oc_basis==='validated_reward_inclusive_capital'&&num(r.v.oc_units)!==null&&Number(r.v.oc_units)>0?Number(r.v.oc_units):null;
    const ratios=new Map();for(const r of sends){const key=r.v.chain+'/'+addressKey(r.v.contract);const old=ratios.get(key)||{sum:0,unknown:false};if(r.amount===null)old.unknown=true;else old.sum+=Number(r.amount);ratios.set(key,old);}
    const status=o=>({'waiting':'Waiting for delay','ready':'Ready at snapshot','waiting for predecessor':'Waiting for predecessor'}[o.status]||o.status);
    const unit=r=>r.unit==='shares'?r.v.vault+' shares':vaultCollateralUnit(r.v);
    return panel('Pending withdrawals & fund removals','Known active direct timelock calls targeting vaults. Amounts are scheduled, not executed; ordinary LP requests are not indexed here.',
        `<div class="news-summary"><strong>${esc(sends.length?sends.length+' known active asset removal call(s)':observed?'No direct asset removal observed':'Queue evidence unavailable')}</strong><span>Published snapshot ${esc(dt(data.observed_at))}</span></div>`+
        (totalLabel?`<div class="counter"><span>Known requested asset removals · by token symbol</span><strong>${totalLabel}</strong></div>`:'')+
        (unknown||conflicts||unidentified?callout(`${unknown} asset removal amount(s) unavailable; ${conflicts} conflicting call identities and ${unidentified} unidentified active call(s) excluded. Totals are incomplete.`):'')+
        (rows.length?table(['Vault / network','Scheduled action','Requested amount','Accounting OC','Total requested / OC','Recipient / share owner','Status at snapshot','Earliest execution','Schedule'],rows,r=>{const capital=oc(r),g=ratios.get(r.v.chain+'/'+addressKey(r.v.contract));return [vaultLink(r.v),esc(r.kind),vaultAmount(r.amount,unit(r)),capital===null?'—':vaultAmount(r.v.oc_units,vaultCollateralUnit(r.v)),capital===null||!g||g.unknown||conflicts||unidentified?'—':pct(g.sum/capital*100),r.receiver?addressLink(r.o.chain,r.receiver)+(r.owner?' / '+addressLink(r.o.chain,r.owner):''):'—',esc(status(r.o)),esc(lockWhen(r.o.ready_at)),txLink(r.o.chain,r.o.transaction)];}):'<p class="sub">No known active direct vault asset calls displayed. Missing or partial indexes do not establish an empty queue.</p>')+
        '<p class="sub">OC comparison uses the published reward-inclusive accounting OC, not cash available or a forecast of the post-execution vault. Scheduled depletion and LP share redemption are not included in asset-removal totals. Cross-chain symbol totals are nominal token amounts, not USD values.</p>'+
        `<p class="sub">${observed}/${vaultRows.length} vaults with direct queue evidence; ${complete}/${vaultRows.length} with complete indexed direct controller history. Indirect or undiscovered routes may be missing.</p>`+
        researchDetails('vault/pending-removal-coverage','Queue coverage by vault',()=>table(['Vault','Direct index','Indirect routes','Reported active asset calls'],coverage,r=>[vaultLink(r.v),esc(!r.q?'Unavailable':r.q.indexed_controller_history_complete?'Complete direct index':'Partial direct index'),r.q?.indirect_routes_verified===true?'Verified':'Unverified',r.q?fmt(r.q.active_asset_calls,0):'—']))+
        '<h4>Ordinary LP withdrawal requests</h4>'+callout('Not indexed in this governance queue. Separate partial LP candidate and epoch evidence is available in the Withdrawals view; this is not a zero-request observation.')+'<p class="sub"><a href="#vaults/locks">LP withdrawal evidence and epoch timing →</a></p>'+
        '<p class="sub"><a href="#timelocks">All timelock operations &amp; lifecycle →</a> · <a href="#treasury">Executed vault receipts &amp; OC reconciliation →</a></p>');
}
function vaultTimelockPanel(){
    const groups=timelockGroups(),ops=timelockCalls(groups),rows=filtered(data.vaults);
    return panel('Vault governance & withdrawal locks','Governance delays and LP withdrawal epochs are different controls.',table(['Vault','Owner delay','Manager delay','Withdrawal epochs','Active governance calls'],rows,v=>{
        const g=groups.find(([c])=>c===v.chain)?.[1]||{}, target=String(v.contract||'').split('/').at(-1).toLowerCase(),control=getter=>{const p=arr(g.ownership_probes).find(r=>String(r.target).toLowerCase()===target&&r.getter===getter);const c=arr(g.controllers).find(r=>String(r.address).toLowerCase()===String(p?.address||'').toLowerCase());return p?.address?addressLink(v.chain,p.address,c?lockDelay(c.minimum_delay_seconds):'Controller · delay unverified'):'Unavailable';};
        const active=ops.filter(o=>o.chain===v.chain&&String(o.target).toLowerCase()===target&&activeTimelock(o));return [vaultLink(v),control('owner()'),control('manager()'),fmt(v.withdraw_epochs,0),active.length?active.map(o=>esc(timelockAction(o).title)+' · '+esc(lockWhen(o.ready_at))).join('<br>'):'None observed'];
    })+'<p class="sub">No observed calls is not proof of an empty queue. Proxy upgrades and indirect controls may have separate delays. '+link('https://docs.gains.trade/liquidity-farming-pools/gtoken-vaults','Vault mechanics')+' · <a href="#timelocks">Timelocks</a></p>');
}
function timelockLifecyclePanel(){
    const rows=timelockGroups().flatMap(([c,v])=>Array.isArray(v.retained_lifecycle)?v.retained_lifecycle.map(o=>({...o,chain:c,controller_label:arr(v.controllers).find(r=>r.address===o.controller)?.label})):arr(v.controllers).flatMap(r=>arr(r.lifecycle_history).map(o=>({...o,chain:c,controller:r.address,controller_label:r.label})))).sort((a,b)=>Number(b.observed_at??b.scheduled_at??0)-Number(a.observed_at??a.scheduled_at??0));
    const grouped=new Map();for(const r of rows){let k=[r.chain,r.controller,r.id,r.transaction,r.status,r.observed_at].join('/');if(!grouped.has(k))grouped.set(k,[]);grouped.get(k).push(r);}
    const groups=[...grouped.values()], terminal=groups.filter(g=>['executed','not queued'].includes(g[0].status));
    const show=g=>{const r=g[0],x=g.map(timelockAction),labels=[...new Set(x.map(v=>v.vault).filter(Boolean))],titles=[...new Set(x.map(v=>v.title))];return [esc(lockWhen(r.observed_at)),esc(lockWhen(r.scheduled_at)),esc(chain(r.chain)),esc(labels.join(', ')||'Contract'),esc(titles.join(' / ')),esc(r.terminal_kind==='cancelled'?'Cancelled (event)':r.status==='not queued'?'No longer queued (reason unverified)':r.status),esc(lockWhen(r.terminal_at)),txLink(r.chain,r.transaction),r.terminal_transaction?txLink(r.chain,r.terminal_transaction):'—',`<details><summary>${g.length} calls</summary>${g.map(o=>addressLink(o.chain,o.target)+' <code>'+esc(o.calldata)+'</code>').join('<br>')}</details>`];};
    const headers=['State observed','Scheduled','Chain','Targets','Action','State','Terminal event','Schedule','Terminal transaction','Call data'];
    return panel('Governance operation history','Retained state transitions and schedules, including formerly monitored controllers. Schedule-only records are not proof of a current queue. Historical records are last observations, not live permissions.',`<p class="sub">${groups.length} grouped observations shown · ${rows.length} exported call-state records across controllers. Older snapshots may contain only recent transitions.</p>`+(terminal.length?table(headers,terminal,show):'<p class="sub">No terminal state observations retained yet.</p>')+`<details class="holdings-detail" data-pref="news/timelock-history"><summary>All observed states (${groups.length})</summary>${table(headers,groups,show)}</details>`);
}
function ocExecutionEvidencePanel(){
    const rows=arr(data.vaults), ops=timelockCalls().filter(activeTimelock);
    const history=timelockGroups().flatMap(([c,g])=>arr(g.controllers).flatMap(r=>arr(r.vault_asset_history?.rows).map(o=>({...o,chain:c}))));
    const events=new Map(), conflicts=new Set();
    for(const o of history){
        if(!o.terminal_transaction||!o.vault_execution_events||!timelockVault(o))continue;
        for(const e of arr(o.vault_execution_events.events)){
            if(!Number.isSafeInteger(e.log_index)||e.log_index<0)continue;
            const key=[o.chain,o.terminal_transaction,e.log_index].join('/'), value={o,e};
            if(events.has(key)&&JSON.stringify(events.get(key).e)!==JSON.stringify(e))conflicts.add(key);
            else events.set(key,value);
        }
    }
    const units=(raw,d)=>num(raw)!==null&&Number.isInteger(d)&&d>=0&&d<=36?fmt(Number(raw)/10**d,6):'—';
    const queued=ops.filter(o=>timelockAction(o).flow);
    const observed=[...events.entries()].filter(([k])=>!conflicts.has(k)).map(([,v])=>v);
    return panel('Vault asset movements · OC evidence','Scheduled calls and vault-emitted execution events are distinct from confirmed treasury OC recovery.',
        '<h4>Currently displayed asset schedules</h4>'+(queued.length?table(['Vault','Action','Requested amount','Recipient','Ready','Schedule'],queued,o=>{const x=timelockAction(o);return [vaultLink(timelockVault(o)),esc(x.title),x.amount===null?'—':vaultAmount(x.amount,x.unit),x.receiver?addressLink(o.chain,x.receiver):'—',esc(lockWhen(o.ready_at)),txLink(o.chain,o.transaction)];}):'<p class="sub">No direct asset schedules displayed; queue coverage is incomplete.</p>')+
        '<h4>Vault-emitted events in indexed execution receipts</h4>'+(observed.length?table(['Vault','Event','Collateral units','GNS units / LP shares','Recipient / sender','Execution'],observed,({o,e})=>{const v=timelockVault(o);return [vaultLink(v),esc(({depletion:'Depletion',asset_send:'Asset send',lp_withdrawal:'LP withdrawal'})[e.kind]||e.kind),esc(units(e.assets_raw,v.asset_decimals)),esc(e.kind==='depletion'?units(e.gns_raw,18):e.kind==='lp_withdrawal'?units(e.shares_raw,v.share_decimals):'—'),addressLink(o.chain,e.receiver||e.sender),txLink(o.chain,o.terminal_transaction)];}):'<p class="sub">No decoded event evidence available in retained execution receipts.</p>')+
        (conflicts.size?'<p class="sub">Conflicting event records excluded: '+conflicts.size+'</p>':'')+
        '<p class="sub">Unique chain / transaction / log entries. Depletion, trading payouts and LP withdrawals are not automatically OC recovery. '+link('https://gov.gains.trade/t/make-gains-great-again/226','OC funding proposal')+' · <a href="#treasury">Wallet receipts and reconciliation</a></p>');
}
function ocQueueCoveragePanel(){
    const groups=timelockGroups(),ops=timelockCalls(groups),active=ops.filter(activeTimelock);
    const rows=arr(data.vaults).map(v=>{
        const g=groups.find(([c])=>c===v.chain)?.[1],target=String(v.contract||'').split('/').at(-1).toLowerCase();
        const reported=arr(g?.vault_queue_coverage).find(r=>String(r.address).toLowerCase()===target);
        const calls=active.filter(o=>o.chain===v.chain&&String(o.target||'').toLowerCase()===target).map(timelockAction);
        return {v,g,reported,parameter:reported?.active_parameter_calls??calls.filter(x=>x.field).length,asset:reported?.active_asset_calls??calls.filter(x=>x.flow).length,other:reported?.other_active_calls??calls.filter(x=>!x.field&&!x.flow).length};
    });
    const known=rows.filter(r=>r.g&&arr(r.g.controllers).length), asset=known.reduce((n,r)=>n+r.asset,0),parameters=known.reduce((n,r)=>n+r.parameter,0);
    const coverage=r=>!r.g||!arr(r.g.controllers).length?'No controller data':!r.reported?'Legacy snapshot · discovery unverified':r.reported.indexed_controller_history_complete?'Indexed direct controllers · indirect routes unverified':'Partial direct index';
    return panel('Vault OC recovery watch','Queued direct calls are candidates for review, not proof of an OC withdrawal.',
        `<div class="news-summary"><strong>${known.length?asset+' identified asset-related calls · '+parameters+' parameter calls':'Awaiting controller data'}</strong><span>${known.length} / ${rows.length} vaults with chain controller data</span></div>`+
        `<p class="sub">${known.length?(asset?'Inspect the queued asset calls below; purpose and actual movement require execution evidence.':'No direct asset-related call identified in the displayed active queue. This does not establish that no OC withdrawal is scheduled.'):'No queue observation available.'} <a href="#treasury">Observed receipts &amp; OC reconciliation</a></p>`+
        table(['Vault','Asset calls','Parameter calls','Other calls','Direct queue coverage'],rows,r=>[vaultLink(r.v),r.g&&arr(r.g.controllers).length?fmt(r.asset,0):'—',r.g&&arr(r.g.controllers).length?fmt(r.parameter,0):'—',r.g&&arr(r.g.controllers).length?fmt(r.other,0):'—',esc(coverage(r))+(r.reported?.unresolved_getters?.length?' · '+esc(r.reported.unresolved_getters.join(', '))+' unverified':'')])+
        '<p class="sub">Getter-discovered indirect candidates may be indexed; custom and undiscovered controllers are not ruled out. LP withdrawal locks are separate from governance timelocks.</p>');
}
function controllerEvidencePanel(){
    const rows=timelockGroups().flatMap(([c,g])=>arr(g.controllers).map(r=>({...r,chain:c})));
    return panel('Controller interface & roles','Pinned compatibility probes and observed role membership; not proof of vault withdrawal authority.',rows.length?table(['Controller','Interface evidence','Role observations'],rows,r=>{const e=r.interface_evidence;return [esc(chain(r.chain))+' · '+esc(r.label)+' '+addressLink(r.chain,r.address),esc(e?.status||'Not collected'),e?`<details><summary>Role details</summary>${table(['Role','Members','Zero address member'],arr(e.roles),x=>[esc(x.role),arr(x.members).map(a=>addressLink(r.chain,a)).join(' · ')+(x.enumeration_complete?'':' · incomplete enumeration'),x.zero_address_has_role==null?'Unknown':x.zero_address_has_role?'Yes':'No'])}</details>`:'—'];}):'<p class="sub">No controller observations available.</p>');
}
function vaultAuthorityPanel(){
    const groups=timelockGroups();
    const rows=arr(data.vaults).map(v=>{const g=groups.find(([c])=>c===v.chain)?.[1],address=String(v.contract||'').split('/').at(-1).toLowerCase();return {v,g,graph:arr(g?.vault_authority_graphs).find(x=>String(x.address).toLowerCase()===address)};});
    const available=rows.filter(r=>r.graph);
    const describe=r=>{if(!r.graph)return 'Not collected';const nodes=arr(r.graph.nodes),controllers=nodes.filter(n=>n.oz_delay_seconds!=null),custom=nodes.filter(n=>Object.keys(n.custom_delay_hints||{}).length);return `${controllers.length} controller candidate(s) · ${custom.length} custom delay hint(s)${r.graph.truncated?' · traversal limit reached':''}`;};
    return panel('Vault authority discovery','Observed getter relationships, not verified permissions. Custom delay hints do not establish a timelock or indexed queue.',
        `<p class="sub">${available.length} / ${rows.length} vaults with authority observations. Unresolved or unsupported getters and undiscovered routes remain possible.</p>`+
        (rows.length?table(['Vault','Discovery','Authority relationships & index status'],rows,r=>[vaultLink(r.v),esc(describe(r)),!r.graph?'—':`<details class="holdings-detail"><summary>${arr(r.graph.relationships).length} observed relationships</summary>${arr(r.graph.relationships).map(e=>`<p>${addressLink(r.v.chain,e.from)} → ${addressLink(r.v.chain,e.to)} · ${esc(e.getter)} · depth ${esc(e.depth)}</p>`).join('')}${table(['Authority','Delay evidence','Queue index'],arr(r.graph.nodes),n=>{const c=arr(r.g?.controllers).find(x=>String(x.address).toLowerCase()===String(n.address).toLowerCase());return [addressLink(r.v.chain,n.address),n.oz_delay_seconds!=null?esc(n.oz_delay_seconds)+' s · getMinDelay()':esc(Object.entries(n.custom_delay_hints||{}).map(([k,v])=>k+': '+v).join(', ')||'No delay getter resolved'),esc(c?(c.scan_error?'Index unavailable':c.full_history?'History indexed':'Partial index'):'Not indexed')];})}</details>`]):'<p class="sub">No vault data available.</p>'));
}
function vaultReceiptSummary(operations){
    const groups=new Map();
    for(const o of operations){
        const v=timelockVault(o),e=o.receipt_asset_movements;
        if(!v||!o.target)continue;
        const key=[o.chain,o.target.toLowerCase()].join('/');
        if(!groups.has(key))groups.set(key,{v,executed:new Set(),receipts:new Set(),transfers:new Map(),conflict:false,asset:null});
        const g=groups.get(key),tx=o.terminal_transaction;
        if(o.status!=='executed'||!tx)continue;
        g.executed.add(tx);
        if(!e||!e.asset||!Array.isArray(e.transfers))continue;
        const asset=e.asset.toLowerCase();
        if(g.asset&&g.asset!==asset){g.conflict=true;continue;}g.asset=asset;
        let valid=true;const entries=[];
        for(const t of e.transfers){
            if(!Number.isSafeInteger(t.log_index)||t.log_index<0||!/^\d+$/.test(String(t.raw))||typeof t.receiver!=='string'){valid=false;break;}
            const k=tx+'/'+t.log_index,raw=BigInt(t.raw),receiver=t.receiver.toLowerCase(),prior=g.transfers.get(k);
            if(prior&&(prior.raw!==raw||prior.receiver!==receiver)){g.conflict=true;valid=false;break;}
            entries.push([k,{raw,receiver}]);
        }
        if(valid){for(const [k,t] of entries)g.transfers.set(k,t);g.receipts.add(tx);}
    }
    return [...groups.values()];
}
// Incoming evidence is a separate coverage cohort: older snapshots only contain outflows.
function vaultIncomingSummary(operations){
    const groups=new Map();
    for(const o of operations){
        const v=timelockVault(o),e=o.receipt_asset_movements,tx=o.terminal_transaction;
        if(!v||o.status!=='executed'||!tx)continue;
        const key=o.chain+'/'+o.target.toLowerCase();
        if(!groups.has(key))groups.set(key,{v,executed:new Set(),receipts:new Set(),logs:new Map(),conflict:false});
        const g=groups.get(key);g.executed.add(tx);
        if(!Array.isArray(e?.incoming_transfers)||!e.asset||!v.asset||addressKey(e.asset)!==addressKey(v.asset))continue;
        const entries=new Map();let valid=true;
        for(const t of e.incoming_transfers){
            if(!Number.isSafeInteger(t.log_index)||t.log_index<0||typeof t.raw!=='string'||!/^\d+$/.test(t.raw)||!addressKey(t.sender)){valid=false;break;}
            const k=tx+'/'+t.log_index,signature=t.raw+'/'+addressKey(t.sender);
            if(entries.has(k)||(g.logs.has(k)&&g.logs.get(k)!==signature)){g.conflict=true;valid=false;break;}
            entries.set(k,signature);
        }
        if(!valid)continue;
        if([...entries.values()].reduce((n,t)=>n+BigInt(t.split('/')[0]),0n).toString()!==e.gross_in_raw){g.conflict=true;continue;}
        if(g.receipts.has(tx)&&[...g.logs.keys()].filter(k=>k.startsWith(tx+'/')).length!==entries.size){g.conflict=true;continue;}
        for(const [k,t] of entries)g.logs.set(k,t);g.receipts.add(tx);
    }
    return [...groups.values()];
}
function incomingReceiptTable(operations){
    const rows=vaultIncomingSummary(operations);
    if(!rows.length)return '';
    return '<h4>Incoming collateral evidence by vault</h4>'+table(['Vault','Receipts with incoming evidence','Gross incoming collateral'],rows,g=>{
        const raw=[...g.logs.values()].reduce((n,t)=>n+BigInt(t.split('/')[0]),0n);
        return [vaultLink(g.v),fmt(g.receipts.size,0)+' / '+fmt(g.executed.size,0),g.conflict?'Conflicting evidence':g.receipts.size?esc(exactVaultAmount(raw,g.v.asset_decimals))+' '+esc(vaultCollateralUnit(g.v)):'Unavailable'];
    })+'<p class="sub">Only indexed governance execution receipts; incoming transfers are not necessarily OC injections. Older receipts without incoming evidence are unavailable, not zero.</p>';
}
function receiptSummaryTable(operations){
    const rows=vaultReceiptSummary(operations);
    if(!rows.length)return '';
    return '<h4>Outgoing collateral evidence by vault</h4>'+table(['Vault','Execution transactions','Receipts observed','Gross outgoing collateral'],rows,g=>{
        const d=num(g.v.asset_decimals),raw=[...g.transfers.values()].reduce((n,t)=>n+t.raw,0n);
        const amount=g.conflict||!g.receipts.size||d===null||!Number.isInteger(d)||d<0||d>36?'—':fmt(Number(raw)/10**d,6);
        return [vaultLink(g.v),fmt(g.executed.size,0),fmt(g.receipts.size,0)+' / '+fmt(g.executed.size,0),esc(amount)+(g.conflict?' · conflicting evidence':'')];
    })+'<p class="sub">Unique transaction log entries within each vault; no cross-collateral total. Observed gross outgoing collateral is not confirmed OC recovery. Missing receipts and omitted history may understate the observed amount.</p>';
}
function vaultEventAmounts(rows){
    const groups=new Map(), seen=new Map(), conflicts=new Set();
    for(const r of rows){
        if(!r.address||!r.transaction||!Number.isSafeInteger(r.log_index)||r.log_index<0||!['asset_send','depletion','lp_withdrawal'].includes(r.kind))continue;
        const key=[r.chain,r.address.toLowerCase(),r.transaction.toLowerCase(),r.log_index].join('/');
        const signature=JSON.stringify([r.kind,r.assets_raw,r.recipient_classification]);
        if(seen.has(key)&&seen.get(key).signature!==signature)conflicts.add(key);
        else seen.set(key,{r,signature});
    }
    for(const [key,{r}] of seen){
        const v=timelockVault({...r,target:r.address}), groupKey=[r.chain,r.address.toLowerCase(),r.kind].join('/');
        if(!groups.has(groupKey))groups.set(groupKey,{r,v,total:0n,matched:0n,count:0,invalid:0,matchUnknown:0});
        const g=groups.get(groupKey);
        if(conflicts.has(key)||!/^\d+$/.test(String(r.assets_raw))||(typeof r.assets_raw==='number'&&!Number.isSafeInteger(r.assets_raw))){g.invalid++;continue;}
        const raw=BigInt(r.assets_raw);g.total+=raw;g.count++;
        if(['snapshot treasury match','reported operating wallet match'].includes(r.recipient_classification))g.matched+=raw;
        else if(!['other recipient','not applicable'].includes(r.recipient_classification))g.matchUnknown++;
    }
    return [...groups.values()];
}
function exactVaultAmount(raw,decimals){
    const d=num(decimals);if(d===null||!Number.isInteger(d)||d<0||d>36)return raw.toString()+' raw units';
    const base=10n**BigInt(d), whole=(raw/base).toLocaleString('en-US'), fraction=(raw%base).toString().padStart(d,'0').replace(/0+$/,'');
    return whole+(d&&fraction?'.'+fraction:'');
}
function vaultEventAmountSummary(rows){
    const groups=vaultEventAmounts(rows);
    if(!groups.length)return '';
    return '<h4>Collateral movements by vault and event type</h4>'+table(['Vault','Event type','Valid events','Observed collateral','Wallet-matched collateral'],groups,g=>[g.v?vaultLink(g.v):esc(chain(g.r.chain)+' / '+g.r.vault),esc(g.r.kind.replaceAll('_',' ')),fmt(g.count,0)+(g.invalid?' · '+g.invalid+' excluded':''),g.count?esc(exactVaultAmount(g.total,g.v?.asset_decimals)):'—',g.count&&g.r.kind!=='depletion'?esc(exactVaultAmount(g.matched,g.v?.asset_decimals))+(g.matchUnknown?' · partial':''):'—'])+'<p class="sub">Selected exported events only. Amounts are collateral units, not USD; different vaults and event types are not summed together. Wallet matches use snapshot addresses and are not confirmed OC recovery.</p>';
}
function retainedVaultDaily(scans){
    const rows=scans.flatMap(g=>arr(g.daily_aggregates?.rows).map(r=>({...r,chain:g.chain}))).filter(r=>vaultEventKind==='all'||r.kind===vaultEventKind).sort((a,b)=>String(b.day||'').localeCompare(String(a.day||'')));
    if(!scans.some(g=>g.daily_aggregates))return '';
    const amount=(r,key)=>{const v=timelockVault({...r,target:r.address});return /^\d+$/.test(String(r[key]))?esc(exactVaultAmount(BigInt(r[key]),v?.asset_decimals)):'—';};
    return '<h4>Daily collateral movements (all retained indexed events)</h4><p class="sub">UTC days; unknown dates retained separately. Current wallet matches are not confirmed OC recovery.</p>'+table(['Day','Vault','Event','Count','Collateral','Wallet matched'],rows,r=>[esc(r.day||'Undated'),esc(chain(r.chain)+' / '+r.vault),esc(String(r.kind||'unclassified').replaceAll('_',' ')),fmt(r.count,0),amount(r,'assets_raw'),amount(r,'wallet_matched_raw')]);
}
let vaultFlowPeriod='30';
function vaultTransferDailyPanel(scans){
    const all=scans.flatMap(g=>arr(g.daily_aggregates?.rows).map(r=>({...r,chain:g.chain})));
    if(!scans.some(g=>g.daily_aggregates))return '';
    const anchor=Date.parse(data.observed_at), cutoff=Number.isFinite(anchor)?new Date(anchor-(Number(vaultFlowPeriod)-1)*86400000).toISOString().slice(0,10):null;
    const rows=all.filter(r=>vaultFlowPeriod==='all'||(cutoff&&r.day&&r.day>=cutoff&&r.day<=new Date(anchor).toISOString().slice(0,10)));
    const groups=new Map();
    for(const r of rows){
        if(!['in_raw','out_raw','net_raw'].every(k=>typeof r[k]==='string'&&/^-?\d+$/.test(r[k])))continue;
        const k=[r.chain,r.address,r.asset].join('/'),g=groups.get(k)||{...r,in_raw:0n,out_raw:0n,net_raw:0n};
        for(const f of ['in_raw','out_raw','net_raw'])g[f]+=BigInt(r[f]); groups.set(k,g);
    }
    function amount(r,k){const v=timelockVault({...r,target:r.address}),raw=String(r[k]);if(!/^-?\d+$/.test(raw))return 'Unknown';const same=v&&addressKey(v.asset)===addressKey(r.asset),n=BigInt(raw);return (n<0n?'−':'')+exactVaultAmount(n<0n?-n:n,same?v.asset_decimals:null)+(same?' '+vaultCollateralUnit(v):'');}
    const totals=[...groups.values()];
    const charts=totals.map(r=>{const v=timelockVault({...r,target:r.address});const max=r.in_raw>r.out_raw?r.in_raw:r.out_raw;return '<h4>'+esc(chain(r.chain)+' / '+r.vault)+'</h4>'+[['Inflow','in_raw'],['Outflow','out_raw']].map(([label,k])=>'<div class="barrow"><span>'+label+'</span><div class="track" role="img" aria-label="'+esc(amount(r,k))+'"><div class="fill" style="width:'+(max>0n?Number(r[k]*10000n/max)/100:0)+'%"></div></div><b>'+esc(amount(r,k))+'</b></div>').join('');}).join('');
    return '<h4>Collateral flows · retained index</h4>'+selector('vaultFlowPeriod',[['7','7 days'],['30','30 days'],['365','365 days'],['all','All retained']],vaultFlowPeriod)+'<p class="sub">UTC calendar dates relative to snapshot; current day may be partial. Undated rows appear only under All retained. Totals cover indexed ranges, not necessarily the entire selected period.</p>'+table(['Vault','Inflow','Outflow','Net'],totals,r=>[esc(chain(r.chain)+' / '+r.vault),esc(amount(r,'in_raw')),esc(amount(r,'out_raw')),esc(amount(r,'net_raw'))])+'<details><summary>Flow charts</summary>'+charts+'</details><details><summary>Daily flow history</summary>'+table(['Day','Vault','Inflow','Outflow','Net'],rows.sort((a,b)=>String(b.day||'').localeCompare(String(a.day||''))),r=>[esc(r.day||'Undated'),esc(chain(r.chain)+' / '+r.vault),esc(amount(r,'in_raw')),esc(amount(r,'out_raw')),esc(amount(r,'net_raw'))])+'</details>';
}
function vaultBalanceEvidence(scans){
    const present=scans.filter(g=>g.scan_scope!=='protocol'&&g.balance_reconciliation&&Array.isArray(g.balance_reconciliation.rows));
    if(!present.length)return '';
    const rows=present.flatMap(g=>g.balance_reconciliation.rows.map(r=>({...r,chain:g.chain})));
    const labels={reconciled:'Reconciled',balance_mismatch:'Balance mismatch',coverage_gap:'Coverage gap',coverage_unavailable:'Coverage unavailable',anchor_unavailable:'Block anchor unavailable',historical_read_unavailable:'Historical read unavailable'};
    const amount=(r,k)=>{const v=timelockVault({...r,target:r.address}),same=v&&addressKey(v.asset)===addressKey(r.asset);if(typeof r[k]!=='string'||! /^-?\d+$/.test(r[k]))return 'Unknown';const n=BigInt(r[k]);return esc((n<0n?'−':'')+exactVaultAmount(n<0n?-n:n,same?v.asset_decimals:null))+(same&&num(v.asset_decimals)!==null?' '+esc(vaultCollateralUnit(v)):'');};
    return '<details><summary>Recent balance reconciliation · '+rows.filter(r=>r.status==='reconciled').length+' / '+rows.length+' vaults reconciled</summary><p class="sub">Bounded recent indexed ranges compared with underlying token balances at both endpoints. Not a PnL or OC calculation.</p>'+table(['Vault','Indexed blocks','Transfer net','Balance change','Difference','Status'],rows,r=>[esc(chain(r.chain)+' / '+r.vault),r.from_block!=null?fmt(r.from_block,0)+' – '+fmt(r.to_block,0):'Unknown',amount(r,'net_raw'),amount(r,'balance_change_raw'),amount(r,'difference_raw'),esc(labels[r.status]||r.status||'Unknown')])+'</details>';
}
function vaultIndexStatus(r){
    const q=r.range_integrity;
    const repair=r.gap_repair, suffix=repair?' · Gap repair: '+repair.status+' ('+fmt(repair.blocks,0)+' blocks)':'';
    if(q)return 'Stored index error · '+fmt(q.gaps,0)+' gaps · '+fmt(q.overlaps,0)+' overlaps · '+fmt(q.invalid_ranges,0)+' invalid ranges'+suffix;
    return (r.status||(r.complete?'Rolling scan complete':'Rolling scan gap'))+suffix;
}
function vaultTransferPreviewNote(scans){
    const bounded=scans.filter(g=>g.public_preview?.schema===1&&Number.isSafeInteger(g.public_preview.limit)&&g.public_preview.limit>0&&Array.isArray(g.rows)&&g.rows.length<=g.public_preview.limit&&Number.isSafeInteger(g.retained_count)&&Number.isSafeInteger(g.omitted)&&g.omitted>=0&&g.retained_count===g.rows.length+g.omitted);
    if(!bounded.length)return '';
    return '<p class="sub">'+esc(bounded.map(g=>chain(g.chain)+': newest '+fmt(g.rows.length,0)+' of '+fmt(g.retained_count,0)+' indexed transfers').join(' · '))+'. Older indexed transaction detail remains in the local monitor ledger; the daily aggregates and reconciliation are not restricted to this preview.</p>';
}
function vaultTokenTransfersPanel(protocolOnly=false){
    const scans=timelockGroups().filter(([c,g])=>(selectedChain==='all'||c===selectedChain)&&g.vault_token_transfers&&(!protocolOnly||g.vault_token_transfers.scan_scope==='protocol')).map(([c,g])=>({chain:c,...g.vault_token_transfers}));
    if(!scans.length)return '';
    const rows=scans.flatMap(g=>arr(g.rows).map(r=>({...r,chain:g.chain}))).sort((a,b)=>a.chain.localeCompare(b.chain)||b.block-a.block||b.log_index-a.log_index);
    const coverage=scans.flatMap(g=>arr(g.coverage).map(r=>({...r,chain:g.chain})));
    return panel(protocolOnly?'Protocol vault collateral transfers':'Vault collateral transfers',protocolOnly?'Transfers between vaults and identified protocol wallets only. Not a complete vault balance ledger.':'Underlying token transfers indexed independently of vault events. Do not add these amounts to vault-event totals.',
      '<p class="sub">'+esc(scans.map(g=>chain(g.chain)+': '+arr(g.rows).length+' displayed, '+(g.omitted??0)+' omitted').join(' · '))+'</p>'+vaultTransferPreviewNote(scans)+vaultTransferDailyPanel(scans)+vaultBalanceEvidence(scans)+table(['Vault','Block','Direction','Collateral','Counterparty','Vault event evidence','Transaction'],rows,r=>{
        const v=timelockVault({...r,target:r.address}), same=v&&addressKey(v.asset)===addressKey(r.asset), amount=/^\d+$/.test(String(r.assets_raw))&&typeof r.assets_raw==='string'?exactVaultAmount(BigInt(r.assets_raw),same?v.asset_decimals:null):'Unknown';
        return [v?vaultLink(v):esc(chain(r.chain)+' / '+r.vault),fmt(r.block,0),esc(({in:'Inflow',out:'Outflow',self:'Self-transfer'})[r.direction]||'Unknown'),esc(amount)+(same?' '+esc(vaultCollateralUnit(v)):' '+assetContractCell(r.chain,r.asset)),addressLink(r.chain,r.direction==='in'?r.sender:r.receiver),esc(r.matched_event_kind?r.matched_event_kind.replaceAll('_',' ')+' · '+r.vault_event_match:r.vault_event_match||'Not checked'),txLink(r.chain,r.transaction)];
      })+'<details><summary>Index coverage</summary>'+table(['Vault','First indexed block','Last indexed block','Status','Backfill'],coverage,r=>[esc(chain(r.chain)+' / '+r.vault),fmt(r.from_block,0),fmt(r.to_block,0),esc(vaultIndexStatus(r)),esc(r.backfill_status||'Not reported')])+'<p class="sub">Historical backfill is bounded; older snapshots may contain forward-only data. An amount/recipient match is evidence, not proof of OC recovery.</p></details>');
}

function recentVaultEventsPanel(protocolOnly=false){
    const scans=timelockGroups().filter(([c,g])=>(selectedChain==='all'||c===selectedChain)&&(g.persistent_vault_events||g.recent_vault_events)&&(!protocolOnly||g.persistent_vault_events?.scan_scope==='protocol')).map(([c,g])=>({chain:c,persistent:!!g.persistent_vault_events,...(g.persistent_vault_events||g.recent_vault_events)}));
    if(!scans.length)return '';
    const all=scans.flatMap(g=>arr(g.rows).map(r=>({...r,chain:g.chain}))), rows=all.filter(r=>vaultEventKind==='all'||r.kind===vaultEventKind);
    const coverage=scans.flatMap(g=>arr(g.coverage).map(r=>({...r,chain:g.chain,persistent:g.persistent})));
    const kinds=[['asset_send','Asset sends'],['depletion','Depletion'],['lp_withdrawal','LP withdrawals']];
    return panel(protocolOnly?'Protocol vault event history':'Independent vault event history',protocolOnly?'Depletion and identified protocol-recipient events only; ordinary trading and LP activity excluded.':'Exported events only; recipient matches use snapshot addresses, not historical ownership or confirmed OC recovery.',
      table(['Vault','Deployment block (configured)','First indexed block','Last indexed block','Forward index','Backfill'],coverage,r=>[esc(chain(r.chain)+' / '+r.vault),fmt(r.deployment_block,0),fmt(r.from_block,0),fmt(r.to_block,0),esc(vaultIndexStatus(r)),esc(r.backfill_status||'Not reported')])+ '<p class="sub">'+esc(scans.map(g=>chain(g.chain)+': '+arr(g.rows).length+' exported, '+(g.omitted??0)+' omitted').join(' · '))+'</p>'+bars(kinds.map(([k,l])=>[l,all.filter(r=>r.kind===k).length]),n=>fmt(n,0))+selector('vaultEventKind',[['all','All events'],...kinds],vaultEventKind)+retainedVaultDaily(scans)+vaultEventAmountSummary(rows)+table(['Vault','Block','Event','Collateral','Recipient','Recipient match','Known timelock match','Transaction'],rows,r=>{const v=timelockVault({...r,target:r.address}),d=num(v?.asset_decimals),n=num(r.assets_raw);return [v?vaultLink(v):esc(chain(r.chain)+' / '+r.vault),fmt(r.block,0),esc(r.event||r.kind||'Unknown'),/^\d+$/.test(String(r.assets_raw))&&(typeof r.assets_raw!=='number'||Number.isSafeInteger(r.assets_raw))?esc(exactVaultAmount(BigInt(r.assets_raw),d)):'—',(r.receiver?addressLink(r.chain,r.receiver):'—'),esc(r.recipient_classification||'Not collected'),r.known_timelock_execution?'Matched':'Not matched',txLink(r.chain,r.transaction)];}));
}

function assetOperationEvidenceLabel(status){return ({lp_operation:'LP operation',depletion_operation:'Depletion operation',scheduled_send:'Scheduled collateral send',unverified_send:'Unverified send',receipt_unavailable:'Receipt unavailable',send_parameters_unavailable:'Parameters unavailable',matched_send_candidate:'Matched send · OC purpose unverified',ambiguous_send:'Ambiguous send evidence',send_not_matched:'Send not matched',unknown_operation:'Unknown operation'})[status]||'Not collected';}
// These are receipt-matched send candidates, not an OC withdrawal ledger.
function governanceDailyPanel(){
    const h=a().governance_lifecycle_daily;
    if(h?.status!=='observed')return panel('Daily governance call history','Exported call evidence only.','<p class="sub">Not collected yet.</p>');
    const groups=new Map(), seen=new Map(), duplicates=new Set(), last=String(data.observed_at).slice(0,10);
    for(const r of arr(h.rows)){
        const d=Date.parse(r.day),k=JSON.stringify([r.chain,r.kind,r.day]);
        if(typeof r.chain!=='string'||!['scheduled','executed','cancelled'].includes(r.kind)||!Number.isFinite(d)||new Date(d).toISOString().slice(0,10)!==r.day||r.day>last||!Number.isSafeInteger(r.count)||r.count<=0)continue;
        if(seen.has(k))duplicates.add(k);else seen.set(k,r);
    }
    for(const [k,r] of seen){
        if(duplicates.has(k))continue;
        const g=JSON.stringify([r.chain,r.kind]);if(!groups.has(g))groups.set(g,[]);groups.get(g).push(r);
    }
    const charts=[...groups].map(([k,rows])=>{const [c,kind]=JSON.parse(k);return chart(chain(c)+' · '+kind+' calls',rows,'count',v=>fmt(v,0));});
    return panel('Daily governance call history','Exported calls, not unique operations. Missing days are not zero.',`<p class="sub">${esc(fmt(h.exported_rows,0))} exported rows · ${esc(fmt(h.omitted_rows,0))} reported omitted · ${esc(fmt(h.conflicting_events,0))} conflicting events · ${duplicates.size} duplicate daily keys excluded.</p>`+(charts.length?chartGroup(...charts):'<p class="sub">No dated event evidence.</p>'));
}
function collateralSendHistoryContent(){
    const h=a().collateral_send_history;
    const heading='<h4>Historical matched collateral sends</h4>';
    if(!h||h.status!=='observed')return heading+'<p class="sub">Not collected yet. Requires a fresh compatible Monitor publication.</p>';
    const end=Date.parse(data.observed_at), last=Number.isFinite(end)?new Date(end).toISOString().slice(0,10):null;
    const first=last&&ocHistoryPeriod!=='all'?new Date(Date.parse(last)-(Number(ocHistoryPeriod)-1)*86400000).toISOString().slice(0,10):null;
    const unique=new Map(),duplicates=new Set();let invalid=0;
    for(const r of arr(h.rows)){
        const address=addressKey(r.address),asset=addressKey(r.asset),d=Date.parse(r.day);
        if(!address||!asset||typeof r.chain!=='string'||!Number.isFinite(d)||new Date(d).toISOString().slice(0,10)!==r.day||!last||r.day>last||typeof r.assets_raw!=='string'||!/^[1-9][0-9]{0,89}$/.test(r.assets_raw)||!Number.isSafeInteger(r.count)||r.count<=0){invalid++;continue;}
        if(first&&r.day<first)continue;
        const key=[r.chain,address,asset,r.day].join('/');
        if(unique.has(key))duplicates.add(key);else unique.set(key,{...r,address,asset});
    }
    const rows=[...unique.entries()].filter(([k])=>!duplicates.has(k)).map(([,r])=>r).sort((a,b)=>b.day.localeCompare(a.day));
    const groups=new Map();
    for(const r of rows){
        const k=[r.chain,r.address,r.asset].join('/'),g=groups.get(k)||{...r,total:0n,transactions:0,days:[]};
        g.total+=BigInt(r.assets_raw);g.transactions+=r.count;g.days.push(r);groups.set(k,g);
    }
    const vault=r=>timelockVault({...r,target:r.address}), compatible=r=>{const v=vault(r);return v&&addressKey(v.asset)===r.asset?v:null;};
    const label=r=>{const v=vault(r);return v?vaultLink(v):addressLink(r.chain,r.address);};
    const amount=(r,raw)=>{const v=compatible(r),d=v?.asset_decimals;return exactVaultAmount(raw,d)+(v&&Number.isInteger(d)&&d>=0&&d<=36?' '+vaultCollateralUnit(v):'');};
    const totals=[...groups.values()];
    const charts=totals.filter(r=>{const d=compatible(r)?.asset_decimals;return Number.isInteger(d)&&d>=0&&d<=36;}).map(r=>{const v=compatible(r),d=v.asset_decimals;return chart(chain(r.chain)+' · '+v.vault+' matched sends (chart values rounded)',r.days.map(x=>({...x,amount:Number(x.assets_raw)/10**d})),'amount',n=>fmt(n,6)+' '+vaultCollateralUnit(v));});
    // Recipient totals must reconcile to each accepted daily vault/asset row.
    const recipientGroups=new Map(), recipientKeys=new Set(), badDays=new Set();
    const dailyKeys=new Map(rows.map(r=>[[r.chain,r.address,r.asset,r.day].join('/'),r]));
    for(const r of arr(h.recipient_rows)){
        const address=addressKey(r.address),asset=addressKey(r.asset),recipient=addressKey(r.recipient);
        const k=[r.chain,address,asset,r.day].join('/');
        if(!dailyKeys.has(k))continue;
        const rk=k+'/'+recipient;
        if(!recipient||recipientKeys.has(rk)||typeof r.assets_raw!=='string'||!/^[1-9][0-9]{0,89}$/.test(r.assets_raw)||!Number.isSafeInteger(r.count)||r.count<=0){badDays.add(k);continue;}
        recipientKeys.add(rk);
        if(!recipientGroups.has(k))recipientGroups.set(k,[]);
        recipientGroups.get(k).push({...r,address,asset,recipient});
    }
    const receiverTotals=new Map();let reconciledDays=0;
    for(const [k,r] of dailyKeys){
        const rr=recipientGroups.get(k)||[];
        if(badDays.has(k)||rr.reduce((n,x)=>n+BigInt(x.assets_raw),0n)!==BigInt(r.assets_raw)||rr.reduce((n,x)=>n+BigInt(x.count),0n)!==BigInt(r.count))continue;
        reconciledDays++;
        for(const x of rr){const key=[x.chain,x.address,x.asset,x.recipient].join('/'),g=receiverTotals.get(key)||{...x,total:0n,transactions:0};g.total+=BigInt(x.assets_raw);g.transactions+=x.count;receiverTotals.set(key,g);}
    }
    const receiverDetails=Array.isArray(h.recipient_rows)?`<details><summary>Matched send recipients (${reconciledDays}/${rows.length} daily vault/asset rows reconciled)</summary><p class="sub">Recipient ownership and OC purpose unverified. Only reconciled recipient totals are included.</p>${receiverTotals.size?table(['Vault','Recipient','Collateral asset','Transactions','Observed amount'],[...receiverTotals.values()],r=>[label(r),addressLink(r.chain,r.recipient),assetContractCell(r.chain,r.asset),fmt(r.transactions,0),esc(amount(r,r.total))]):'<p class="sub">No reconciled recipient observations in this selection.</p>'}</details>`:'<p class="sub">Recipient breakdown not collected in this publication.</p>';
    const coverage=`<p class="sub">All exported history: ${esc(fmt(h.matched_transactions,0))} matched transaction candidates · ${esc(fmt(h.excluded_transactions,0))} unmatched or incomplete · ${esc(fmt(h.ambiguous_transactions,0))} ambiguous · ${esc(fmt(h.invalid_send_rows,0))} invalid send rows. ${esc(fmt(h.controllers_with_history,0))} / ${esc(fmt(h.controllers,0))} controllers with history · ${esc(fmt(h.omitted_rows,0))} reported omitted rows${h.controllers_unknown_omission?' · '+esc(fmt(h.controllers_unknown_omission,0))+' controllers with unknown omissions':''}.</p>`;
    const excluded=invalid||duplicates.size?`<p class="sub">${invalid} invalid daily rows · ${duplicates.size} duplicate daily keys excluded by dashboard.</p>`:'';
    return heading+'<p class="sub">Matched requested amount, recipient, vault event and underlying transfer; OC purpose unverified. Exported calls only, not lifetime totals. Period selection uses UTC calendar dates; absent days are not zero.</p>'+coverage+excluded+receiverDetails+(charts.length?chartGroup(...charts):'')+
        (rows.length?table(['Vault','Collateral asset','Matched transactions','Observed amount'],totals,r=>[label(r),assetContractCell(r.chain,r.asset),fmt(r.transactions,0),esc(amount(r,r.total))])+`<details><summary>Daily matched send history (${rows.length} rows)</summary>${table(['Day','Vault','Asset','Transactions','Observed amount'],rows,r=>[esc(r.day),label(r),assetContractCell(r.chain,r.asset),fmt(r.count,0),esc(amount(r,BigInt(r.assets_raw)))])}</details>`:'<p class="sub">No matched send observations in this selection. This does not establish that no collateral was sent.</p>');
}
function ocAssetHistoryPanel(){
    const controllers=timelockGroups().flatMap(([c,g])=>arr(g.controllers).map(r=>({...r,chain:c})));
    const dedicated=controllers.filter(r=>r.vault_asset_history&&Array.isArray(r.vault_asset_history.rows));
    const rows=new Map();
    for(const r of controllers){
        const source=r.vault_asset_history?.rows??[...arr(r.lifecycle_history),...arr(r.operations)];
        for(const item of source){
            const o={...item,chain:r.chain,controller:r.address};if(!timelockAction(o).flow)continue;
            const key=[r.chain,r.address,o.transaction,o.log_index].join('/'),prior=rows.get(key);
            if(!prior||(o.observed_block??r.block??0)>=(prior.observed_block??r.block??0))rows.set(key,o);
        }
    }
    const allRows=[...rows.values()].sort((a,b)=>(b.terminal_at??b.observed_at??b.scheduled_at??0)-(a.terminal_at??a.observed_at??a.scheduled_at??0));
    const end=Date.parse(data.observed_at)/1000;
    const ordered=allRows.filter(o=>{if(ocHistoryPeriod==='all')return true;const t=num(o.terminal_at??o.scheduled_at);return t!==null&&t<=end&&t>=end-Number(ocHistoryPeriod)*86400;});
    const omitted=dedicated.reduce((n,r)=>n+Number(r.vault_asset_history.omitted||0),0);
    const amount=(raw,dec)=>{const n=num(raw),d=num(dec);return n!==null&&d!==null&&Number.isInteger(d)&&d>=0&&d<=36?fmt(n/10**d,6):'—';};
    const state=o=>o.terminal_kind==='cancelled'?'Cancelled (event)':o.status==='executed'?(o.terminal_transaction?'Executed (event)':'Executed (state only)'):o.status==='not queued'?'No longer queued · unverified':o.status==='waiting'?'Waiting for delay':o.status==='ready'?'Ready for execution':o.status==='waiting for predecessor'?'Waiting for predecessor':o.status||'Unknown';
    const evidence=o=>{const e=o.receipt_asset_movements,v=timelockVault(o);if(!e)return '—';return esc(amount(e.gross_out_raw,v?.asset_decimals))+' collateral'+(arr(e.transfers).length?`<details><summary>${arr(e.transfers).length} outgoing transfer(s)</summary>${arr(e.transfers).map(t=>`<p>${esc(amount(t.raw,v?.asset_decimals))} · ${addressLink(o.chain,t.receiver)}</p>`).join('')}</details>`:'');};
    return panel('Vault asset operation history','Direct asset-related schedules and observed execution evidence. Matched sends require matching requested amount, recipient, vault event and token transfer. OC purpose remains unverified. Gross transfers may repeat across batch calls.',
        selector('ocHistoryPeriod',[['all','All retained'],['7','Last 7 days'],['30','Last 30 days'],['365','Last 365 days']],ocHistoryPeriod)+'<p class="sub">Period uses terminal event date, otherwise schedule date, relative to snapshot time. Undated rows appear only in All retained.</p>'+
        `<div class="news-summary"><strong>${ordered.length} of ${allRows.length} retained asset call rows</strong><span>${dedicated.length} / ${controllers.length} controllers with dedicated history${omitted?' · '+omitted+' omitted rows':''}</span></div>`+
        receiptSummaryTable(ordered)+incomingReceiptTable(ordered)+collateralSendHistoryContent()+
        (ordered.length?table(['Vault','Action','State','Requested amount','Scheduled','Terminal','Gross outgoing collateral in tx','OC evidence','Schedule','Execution / cancellation'],ordered.slice(0,250),o=>{const x=timelockAction(o);return [esc(chain(o.chain)+' / '+x.vault),esc(x.title),esc(state(o)),x.amount===null?'—':vaultAmount(x.amount,x.unit),esc(lockWhen(o.scheduled_at)),esc(lockWhen(o.terminal_at)),evidence(o),esc(assetOperationEvidenceLabel(o.asset_operation_evidence)),txLink(o.chain,o.transaction),txLink(o.chain,o.terminal_transaction)];}):'<p class="sub">No direct asset schedules in this selection. Incomplete controller discovery and indexing prevent a conclusion that no OC recovery has occurred.</p>')+
        (ordered.length>250?'<p class="sub">Latest 250 rows shown; additional rows remain in the metrics JSON.</p>':'')+
        '<p class="sub">Missing execution receipt evidence is unknown. Historical states are last observed, not necessarily current. <a href="#treasury">Compare observed wallet receipts and OC reconciliation</a>.</p>');
}
// An absent call is not a zero value or a missing current reading.
function scheduledParameterCell(row,field){
    const changes=row.fields[field];
    if(changes?.length)return changes.join(' / ');
    const raw=timelockVault(row.x.o)?.[field];
    const current=(typeof raw==='number'||(typeof raw==='string'&&raw.trim()!==''))?num(raw):null;
    return `<span class="sub" title="No change scheduled in this operation">${current===null?'Unknown':esc(fmt(current,8)+'% · Unchanged')}</span>`;
}
// A terminal state is distinct from a recovered terminal event. Batch rows
// can have partial terminal evidence, so require a consistent event identity.
function timelockTerminalOverview(groups=timelockGroups()){
    const validHash=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/i.test(v);
    const snap=Date.parse(data.observed_at)/1000;
    const batches=timelockBatches(timelockCalls(groups).filter(o=>['executed','not queued'].includes(o.status)&&validHash(o.id)&&validHash(o.transaction)));
    const rows=batches.map(g=>{
        const first=g[0],sameState=g.every(o=>o.status===first.status),kind=first.status==='executed'?'executed':'cancelled';
        const event=sameState&&validHash(first.terminal_transaction)&&Number.isSafeInteger(first.terminal_at)&&first.terminal_at>0&&first.terminal_at<=snap&&g.every(o=>o.terminal_kind===kind&&o.terminal_transaction===first.terminal_transaction&&o.terminal_at===first.terminal_at);
        const label=!sameState?'Conflicting state':event?(kind==='executed'?'Executed · event matched':'Cancelled · event matched'):first.status==='executed'?'Executed · state only':'No longer queued · reason unverified';
        return {first,label,event,sort:event?first.terminal_at:(num(first.scheduled_at)??0),actions:[...new Set(g.map(o=>timelockAction(o).title))].join(' / '),count:g.length};
    }).sort((a,b)=>b.sort-a.sort).slice(0,20);
    return panel('Latest indexed terminal operations','Retained terminal batches, not a live execution feed. State-only observations have no verified execution transaction or time. Execution does not establish a collateral transfer.',rows.length?table(['Chain / controller','Action','State','Event time','Schedule','Terminal transaction'],rows,r=>[esc(chain(r.first.chain))+' · '+addressLink(r.first.chain,r.first.controller,r.first.controller_label||'Controller'),esc(r.actions)+' · '+fmt(r.count,0)+' calls',esc(r.label),r.event?esc(lockWhen(r.first.terminal_at)):'—',txLink(r.first.chain,r.first.transaction),r.event?txLink(r.first.chain,r.first.terminal_transaction):'—']):'<p class="sub">No terminal operation rows in the current publication.</p>');
}
// Contract configuration is independently observed, not proof of the
// transaction that changed it. Match only same-chain vault identities.
function vaultBurnConfigurationRows(){
    const groups=timelockGroups(),ops=timelockCalls(groups).concat(groups.flatMap(([c,v])=>Array.isArray(v.retained_lifecycle)?v.retained_lifecycle.map(o=>({...o,chain:c})):arr(v.controllers).flatMap(r=>arr(r.lifecycle_history).map(o=>({...o,chain:c,controller:r.address})))));
    const pins=new Map(arr(data.chains).map(r=>[r.chain,r])),hash=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/i.test(v);
    return arr(data.vaults).map(v=>{
        const pin=pins.get(v.chain),address=addressKey(v.contract),same=!!address&&hash(pin?.block_hash)&&pin.block===v.block&&pin.block_hash===v.block_hash;
        const setting=x=>(typeof x==='number'||typeof x==='string'&&x.trim()!=='')?num(x):null;
        const burn=same?setting(v.losses_burn_pct):null,mint=same?setting(v.mint_limit_pct):null;
        const validBurn=burn!==null&&burn>=0&&burn<=100?burn:null;
        const calls=ops.filter(o=>o.chain===v.chain&&addressKey(o.target)===address&&o.selector==='0xce9e1b21'&&setting(o.proposed_pct)===0);
        const latest=calls.slice().sort((a,b)=>(num(b.scheduled_at)??0)-(num(a.scheduled_at)??0)||(num(b.observed_at)??0)-(num(a.observed_at)??0)||Number(b.status==='executed')-Number(a.status==='executed'))[0];
        const event=latest?.status==='executed'&&latest.terminal_kind==='executed'&&hash(latest.terminal_transaction)&&Number.isSafeInteger(latest.terminal_at)&&latest.terminal_at>0&&latest.terminal_at<=Date.parse(pin?.utc)/1000;
        return {v,burn:validBurn,mint:mint!==null&&mint>=0?mint:null,latest,event};
    });
}
function vaultBurnConfigurationPanel(){
    const rows=vaultBurnConfigurationRows(),known=rows.filter(r=>r.burn!==null),zero=known.filter(r=>r.burn===0),nonzero=known.length-zero.length;
    return panel('Vault GNS loss-burn configuration','Pinned vault getter readings at the latest published snapshot. Zero loss-burn percentage is not proof that every possible token burn is disabled. Schedule, current setting and execution evidence are distinct.',kpis(kpi('Loss-burn set to zero',zero.length+'/'+rows.length+' vaults'),kpi('Nonzero loss-burn',String(nonzero)+' vaults'),kpi('Unknown setting',String(rows.length-known.length)+' vaults'))+table(['Vault','Loss-burn setting','Daily mint limit','Indexed zero-setting operation','Execution evidence'],rows,r=>[vaultLink(r.v),r.burn===null?'Unknown':r.burn===0?'0% · Disabled':pct(r.burn),r.mint===null?'Unknown':pct(r.mint),r.latest?esc(r.latest.status||'Unknown')+' · '+txLink(r.v.chain,r.latest.transaction):'No matching indexed call',r.event?txLink(r.v.chain,r.latest.terminal_transaction)+' · '+esc(lockWhen(r.latest.terminal_at)):r.latest?.status==='executed'?'Executed · state only':'Not verified'])+`<p class="sub">Snapshot: ${esc(dt(data.observed_at))}. A zero reading with no matching indexed event remains a confirmed setting at that block, not a confirmed execution transaction. A nonzero setting does not establish that burns actually occurred.</p>`);
}
function timelockNewsPanel(){
    const groups=timelockGroups(),controllers=groups.flatMap(([c,v])=>arr(v.controllers)),active=timelockCalls(groups).filter(activeTimelock);
    const complete=controllers.length>0&&groups.length===4&&controllers.every(r=>r.full_history&&!r.scan_error&&r.unavailable_operation_count===0&&r.omitted_active_call_rows===0&&r.scan_to!=null&&r.scan_to===r.head&&!r.omitted_active_call_rows);
    const status=o=>({'waiting':'Scheduled at snapshot','ready':'Ready at snapshot','waiting for predecessor':'Awaiting prerequisite'}[o.status]||'Unknown');
    const knownOc=new Set(['0xdd87f898864a867be3e795d9f7665cd7194227e5cfebb51ef1e850ced74dd682','0x8f7ef87f60f9e1cd1416268711b6b8242782ba6a5e072fb37bbf0ace8f6cb519']);
    const isOc=rows=>knownOc.has(rows[0].transaction)&&rows.every(o=>timelockAction(o).field);
    const change=x=>{const c=num(x.current),p=num(x.proposed);return esc((c===null?'Unknown':fmt(c,8)+'%')+' → '+(p===null?'Unknown':fmt(p,8)+'%'));};
    const amount=x=>x.amount===null?(x.raw!=null?'Raw amount '+esc(x.raw)+' (units unverified)':'Amount unavailable'):vaultAmount(x.amount,x.unit);
    const batch=(rows,grouped=false)=>{
        const first=rows[0],items=rows.map(o=>({o,...timelockAction(o)})),kinds=[...new Set(items.map(x=>x.title))];
        const parameterOnly=items.every(x=>x.field),flows=items.filter(x=>x.flow),singleFlow=flows.length===1;
        const vaultRows=new Map();
        if(parameterOnly)for(const x of items){const key=String(x.o.target).toLowerCase();if(!vaultRows.has(key))vaultRows.set(key,{x,fields:{}});const fields=vaultRows.get(key).fields;(fields[x.field]??=[]).push(change(x));}
        const parameterTable=()=>table(['Vault','Mint limit','Loss-burn'],[...vaultRows.values()],r=>[addressLink(r.x.o.chain,r.x.o.target,r.x.vault||'Contract'),scheduledParameterCell(r,'mint_limit_pct'),scheduledParameterCell(r,'losses_burn_pct')]);
        const heading=grouped?'':`<h3>${esc(singleFlow&&flows[0].title==='Send vault collateral'?'Scheduled vault collateral transfer':kinds.join(' / '))}</h3>`;
        const scheduled=[...new Set(rows.map(o=>lockWhen(o.scheduled_at)))].join(' / '),states=[...new Set(rows.map(status))].join(' / '),ready=[...new Set(rows.map(o=>lockWhen(o.ready_at??o.previous_ready_at)))].join(' / ');
        const header=`<div class="gov-operation-header"><div><strong>${esc(chain(first.chain))}${singleFlow?' · '+esc(flows[0].vault):''}</strong><div class="sub">Scheduled ${esc(scheduled)}</div><div class="sub">Executable from ${esc(ready)}</div></div><span class="gov-status">${esc(states)}</span></div>`;
        const body=parameterOnly?parameterTable():singleFlow?`<div class="gov-amount">${amount(flows[0])}</div>${flows[0].receiver?`<p>Recipient: ${addressLink(first.chain,flows[0].receiver)}</p>`:''}${flows[0].owner?`<p>Share owner: ${addressLink(first.chain,flows[0].owner)}</p>`:''}<p class="sub">${esc(items.map(x=>x.title).join(' → '))}</p>`:table(['Vault / target','Action','Amount / change'],items,x=>[addressLink(x.o.chain,x.o.target,x.vault||'Contract'),esc(x.title),x.flow?amount(x):x.field?change(x):esc(x.summary||'—')]);
        const decoded=items.map(diamondOperationDetails).join('');
        const details=`<details class="holdings-detail" data-pref="news/timelock/${esc(first.chain)}/${esc(first.controller)}/${esc(first.id)}"><summary>Operation details</summary><p>Controller: ${addressLink(first.chain,first.controller,first.controller_label||'Controller')}</p><p>Operation ID: ${esc(first.id)}</p>${items.map(x=>`<p>${esc(x.signature||x.o.selector)} · ${addressLink(x.o.chain,x.o.target)} · ${esc(x.impact||'Scheduled call')}${x.source?' · '+link(x.source,'Selector / deployment source'):''}${x.receiver?' · '+addressLink(x.o.chain,x.receiver,'Receiver'):''}${x.owner?' · '+addressLink(x.o.chain,x.owner,'Share owner'):''}</p>`).join('')}</details>`;
        return `<article class="gov-operation">${heading}${header}${body}${decoded}<div class="gov-operation-footer">${txLink(first.chain,first.transaction)}${details}</div></article>`;
    };
    const count=controllers.reduce((n,r)=>n+Number(r.active_operation_count||0),0),batches=timelockBatches(active).sort((a,b)=>(num(a[0].ready_at)??Infinity)-(num(b[0].ready_at)??Infinity));
    const related=batches.filter(isOc),other=batches.filter(r=>!isOc(r));
    const oc=related.length?`<section class="gov-plan"><h3>Reported OC recovery plan</h3>${related.map(r=>batch(r,true)).join('')}<p class="sub">These parameter changes do not withdraw collateral. Unchanged values are from the latest vault snapshot; Unknown means the current value is unavailable.</p></section>`:'';
    const networks=new Set(active.map(o=>o.chain)).size;
    const coverageRows=arr(a().governance_coverage?.chains),counted=coverageRows.length&&coverageRows.every(r=>Number.isSafeInteger(r.controllers)&&r.controllers>=0&&Number.isSafeInteger(r.complete_indexes)&&r.complete_indexes>=0&&r.complete_indexes<=r.controllers),indexSummary=counted?' · '+coverageRows.reduce((n,r)=>n+r.complete_indexes,0)+'/'+coverageRows.reduce((n,r)=>n+r.controllers,0)+' known indexes complete':'';
    return panel('Active governance operations','',`<p class="sub">Snapshot: ${esc(dt(data.observed_at))} · On-chain state at collection, not live. An elapsed delay does not prove execution.</p><div class="news-summary"><strong>${controllers.length?count+' known active operations · '+networks+' displayed network'+(networks===1?'':'s'):'Awaiting timelock collection'}</strong><span>${complete?'Indexed history complete for discovered controllers':'Partial coverage'+esc(indexSummary)}</span></div>`+(batches.length?oc+other.map(r=>batch(r)).join(''):'<p class="news-empty">No active calls found in the retained index. Incomplete coverage cannot establish an empty queue.</p>')+`<p class="sub"><a href="#history">Governance history</a> · <a href="#treasury">OC reconciliation</a></p>`);
}
function governanceCoveragePanel(){
    const rows=arr(a().governance_coverage?.chains);
    const labels={not_collected:'Not collected',no_controllers:'No indexed controllers',partial:'Partial index',indexed_known:'Known indexes complete'};
    const count=x=>Number.isSafeInteger(x)&&x>=0?fmt(x,0):'—';
    return panel('Governance coverage','Known controllers only; complete indexes do not establish complete authority discovery.',rows.length?table(['Chain','Index status','Complete / known','Active operations','Discovery gaps'],rows,r=>[esc(chain(r.chain)),esc(labels[r.status]||'Unknown'),r.status==='not_collected'?'—':count(r.complete_indexes)+' / '+count(r.controllers),count(r.active_operations),r.status==='not_collected'?'—':esc(count(r.unresolved_getters)+' unresolved getters · '+count(r.truncated_graphs)+' truncated graphs')+(arr(r.unindexed_candidates).length?'<details><summary>'+arr(r.unindexed_candidates).length+' unindexed candidates</summary>'+arr(r.unindexed_candidates).map(x=>addressLink(r.chain,x)).join(' · ')+'</details>':'')+(arr(r.custom_delay_candidates).length?'<details><summary>'+arr(r.custom_delay_candidates).length+' custom delay hints</summary>'+arr(r.custom_delay_candidates).map(x=>addressLink(r.chain,x)).join(' · ')+'</details>':'')]):'<p class="sub">Coverage summary not collected in this publication.</p>');
}
let timelockView='active';
const governanceTabs=[['active','Active timelocks'],['history','History'],['collateral','Collateral movements'],['proposals','Proposals & voting'],['contests','Contests'],['coverage','Coverage']];
function timelocks(){
    const heading=head('Governance','Timelock operations, public proposals, collateral movements and trading incentives.')+sectionTabs('timelock-view',timelockView,governanceTabs);
    if(timelockView==='contests')return heading+contestPanel();
    if(timelockView==='proposals')return heading+publicGovernancePanel();
    if(timelockView==='history')return heading+timelockTerminalOverview()+timelockLifecyclePanel()+researchDetails('governance/daily','Daily governance history',governanceDailyPanel);
    if(timelockView==='collateral')return heading+ocQueueCoveragePanel()+ocAssetHistoryPanel()+ocExecutionEvidencePanel();
    if(timelockView==='coverage')return heading+governanceCoveragePanel()+ocQueueCoveragePanel();
    return heading+timelockNewsPanel()+researchDetails('governance/burn-config','Current vault mint and loss-burn configuration',vaultBurnConfigurationPanel)+'<p class="sub"><a href="#timelocks/history">Executed and historical operations →</a></p>';
}
function publicGovernanceLink(kind,id){
    if(kind==='snapshot'&&typeof id==='string'&&/^(?:0x[0-9a-fA-F]{64}|Qm[1-9A-HJ-NP-Za-km-z]{44})$/.test(id))return 'https://snapshot.box/#/s:gains-network.eth/proposal/'+id;
    if(kind==='forum'&&Number.isSafeInteger(id)&&id>0)return 'https://gov.gains.trade/t/'+id;
    return '';
}
function publicGovernanceStatus(r){return ({refreshed:'Latest page refreshed',unavailable:'Unavailable — retained evidence only',disabled:'Forum checks disabled — retained evidence only'})[r?.status]||'Not collected';}
function publicGovernanceDate(x){return Number.isSafeInteger(x)&&x>0&&x<=253402300799?dt(new Date(x*1000).toISOString()):'—';}
function publicGovernancePanel(){
    const g=a().news?.public_governance||{},s=g.snapshot||{},f=g.forum||{};
    const meta=r=>esc(publicGovernanceStatus(r))+' · Last success: '+esc(dt(r.last_success_at));
    const rows=arr(s.rows),active=rows.filter(r=>r.state==='active');
    const voteTable=rs=>table(['Proposal','Last reported state','Start','Deadline','Votes','Voting power','Source quorum','Choice scores','Observed'],rs,r=>[link(publicGovernanceLink('snapshot',r.id),r.title),esc(r.state),esc(publicGovernanceDate(r.start)),esc(publicGovernanceDate(r.end)),r.votes==null?'—':fmt(r.votes,0),r.scores_total==null?'—':fmt(r.scores_total,2),r.quorum==null?'—':fmt(r.quorum,2),esc(arr(r.choices).map((c,i)=>c+': '+(arr(r.scores)[i]==null?'—':fmt(r.scores[i],2))).join(' · ')+' ('+(r.scores_state||'unknown')+')'),esc(dt(r.observed_at))]);
    return panel('Snapshot proposals','Reported voting power and quorum; no execution or independent pass/fail inference. Latest bounded page and retained history.',`<p class="sub">${meta(s)}</p><h3>Last reported active</h3>`+(active.length?voteTable(active):'<p class="sub">No retained active records; current availability depends on refresh status.</p>')+'<h3>Retained proposals</h3>'+voteTable(rows.filter(r=>r.state!=='active')))+panel('Governance discussions','Recent forum topics, not a complete proposal archive.',`<p class="sub">${meta(f)}</p>`+(arr(f.rows).length?table(['Topic','Last post','Posts','Observed'],arr(f.rows),r=>[link(publicGovernanceLink('forum',r.id),r.title),esc(dt(r.last_posted_at)),r.posts_count==null?'—':fmt(r.posts_count,0),esc(dt(r.observed_at))]):'<p class="sub">No retained forum topics available.</p>'));
}
function contestGovernanceCandidates(){
    const g=a().news?.public_governance||{};
    const rs=['snapshot','forum'].flatMap(k=>arr(g[k]?.rows).filter(r=>/\b(contest|competition|tradeathon)\b/i.test(r.title||'')).map(r=>({...r,kind:k})));
    return '<details><summary>Governance campaign discovery ('+rs.length+' retained matches)</summary><p class="sub">'+esc(publicGovernanceStatus(g.snapshot))+' · '+esc(publicGovernanceStatus(g.forum))+'; title matches are leads, not confirmed contests.</p>'+table(['Title','Source','Observed'],rs,r=>[link(publicGovernanceLink(r.kind,r.id),r.title),esc(r.kind),esc(dt(r.observed_at))])+'</details>';
}
let fundNewsDate='today',fundNewsChain='all',fundNewsWallet='all',fundNewsAsset='all',fundNewsKind='all';
function fundNewsToday(rows,now=Date.now(),observedAt=data?.observed_at,selected='today'){

    const end=Math.min(now,Date.parse(observedAt)),day=selected==='today'?localTimestamp(now).slice(0,10):selected;
    if(!Number.isFinite(end))return [];
    return rows.filter(r=>Number.isSafeInteger(r.timestamp)&&r.timestamp>0&&r.timestamp*1000<=end&&localTimestamp(r.timestamp*1000).slice(0,10)===day);
}
function fundNewsWalletRows(report){
    return protocolFlowRows(report,'all').filter(r=>walletKnownToken(r)&&Number.isInteger(r.decimals)&&[r.source,r.recipient].some(x=>['DAO treasury','Operating wallet'].includes(x)));
}
function fundNewsMerge(walletRows,receiptRows){
    const rows=new Map(),conflicts=new Set();
    for(const r of [...walletRows,...receiptRows]){
        if(!r.chain||!/^0x[0-9a-f]{64}$/i.test(r.transaction||'')||!Number.isSafeInteger(r.log_index)||r.log_index<0)continue;
        const k=[r.chain,r.transaction.toLowerCase(),r.log_index].join('/'),old=rows.get(k);
        if(old&&['from','to','token','raw','decimals','timestamp'].some(f=>old[f]!==r[f])){conflicts.add(k);continue;}
        rows.set(k,old?{...old,vault:r.vault||old.vault,receipt:r.receipt||old.receipt}:{...r});
    }
    return [...rows].filter(([k])=>!conflicts.has(k)).map(([,r])=>r).sort((a,b)=>b.timestamp-a.timestamp||b.log_index-a.log_index);
}
function fundNewsReceiptRecipient(r){
    const c=arr(data?.chains).find(c=>c.chain===r.chain),to=addressKey(r.to);
    if(!to)return null;
    if(r.role==='treasury'||to===addressKey(c?.configured_treasury))return 'DAO treasury';
    if(r.role==='operating'||to===addressKey(data?.aggregates?.operating_wallet?.address))return 'Operating wallet';
    return null;
}
function fundNewsDepletion(r){const e=r.vault_depletion_evidence;return e?.basis==='Receipt-matched vault depletion event; OC purpose unverified'&&Number.isSafeInteger(e.log_index)&&e.log_index>=0&&e.log_index!==r.log_index;}
function fundNewsMovementKind(r){return r.vault||String(r.source||'').startsWith('Vault: ')?'Vault transfer':r.scope||'Unclassified';}
function fundNewsAssetKey(r){return r.chain+'/'+String(r.token||'').toLowerCase();}
function fundNewsMovementFilter(rows,network='all',wallet='all',asset='all',kind='all'){
    return rows.filter(r=>(network==='all'||r.chain===network)&&(wallet==='all'||(wallet==='vault'?!!r.vault||String(r.source||'').startsWith('Vault: '):[r.source,r.recipient].includes(wallet)))&&(asset==='all'||fundNewsAssetKey(r)===asset)&&(kind==='all'||fundNewsMovementKind(r)===kind));
}
function fundNewsPeriodRows(rows,selected,days,now=Date.now(),observedAt=data?.observed_at){
    const end=Math.min(now,Date.parse(observedAt)),day=selected==='today'?localTimestamp(now).slice(0,10):selected;
    if(!Number.isFinite(end)||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isInteger(days)||days<1)return [];
    const start=new Date(Date.parse(day+'T00:00:00Z')-(days-1)*86400000).toISOString().slice(0,10);
    return rows.filter(r=>Number.isSafeInteger(r.timestamp)&&r.timestamp>0&&r.timestamp*1000<=end&&localTimestamp(r.timestamp*1000).slice(0,10)>=start&&localTimestamp(r.timestamp*1000).slice(0,10)<=day);
}
function fundNewsTotals(rows){
    const totals=new Map();
    for(const r of rows){if(!/^\d+$/.test(String(r.raw))||!Number.isInteger(r.decimals)||r.decimals<0||r.decimals>36)continue;
        for(const [role,side] of [[r.source,'out'],[r.recipient,'in']]){
            if(!['DAO treasury','Operating wallet'].includes(role))continue;
            const key=[r.chain,r.token,r.decimals,role].join('/'),g=totals.get(key)||{...r,role,in:0n,out:0n};g[side]+=BigInt(r.raw);totals.set(key,g);
        }
    }return [...totals.values()];
}
function fundNewsExternalRows(rows){const roles=new Set(['DAO treasury','Operating wallet']);return rows.filter(r=>roles.has(r.source)!==roles.has(r.recipient));}
function fundNewsExternalPanel(rows){const totals=fundNewsTotals(fundNewsExternalRows(rows));return totals.length?researchDetails('news/external-wallet','Movements outside the two tracked wallets',()=>'<p class="sub">Counterparties outside treasury and operating wallet only; may include vaults or other protocol contracts. Not verified revenue or expenses.</p>'+table(['Network','Wallet','Asset','Incoming','Outgoing','Net'],totals,r=>[esc(chain(r.chain)),esc(r.role),flowAssetCell(r),esc(signedWalletRawUnits(r.in.toString(),r.decimals)),esc(signedWalletRawUnits(r.out.toString(),r.decimals)),esc(signedWalletRawUnits((r.in-r.out).toString(),r.decimals))])):'';}
function fundNewsTotalsPanel(rows){const totals=fundNewsTotals(rows);return totals.length?'<h3>Observed wallet movement totals</h3><p class="sub">Native units by network, token and wallet role. Internal transfers appear on both wallet sides; do not sum them as protocol income or expenditure.</p>'+table(['Network','Wallet','Asset','Incoming','Outgoing','Net'],totals,r=>[esc(chain(r.chain)),esc(r.role),flowAssetCell(r),esc(signedWalletRawUnits(r.in.toString(),r.decimals)),esc(signedWalletRawUnits(r.out.toString(),r.decimals)),esc(signedWalletRawUnits((r.in-r.out).toString(),r.decimals))]):'';}
function fundNewsFilterSummary(dayRows,rows){return `<p class="sub">Showing ${rows.length} of ${dayRows.length} retained movements for the selected date. Filters apply to movement totals and seven-day summary, not separate claim, execution or supply evidence.</p>`;}
function fundNewsWeekPanel(retained,selected){
    const rows=fundNewsMovementFilter(fundNewsPeriodRows(retained,selected,7),fundNewsChain,fundNewsWallet,fundNewsAsset,fundNewsKind);
    const days=new Set(rows.map(r=>localTimestamp(r.timestamp*1000).slice(0,10))).size;
    return researchDetails('news/fund-week','Seven-day observed wallet movement summary',()=>`<p class="sub">Seven local calendar dates ending on the selected date. ${rows.length} retained movements on ${days}/7 dates; dates without observations are not confirmed inactive. Same movement filters as above. Native-unit totals; individual same-day USD estimates are shown separately when available.</p>`+fundNewsTotalsPanel(rows));
}
function fundNewsUsd(r){
    const m=r.usd_mark,v=r.usd_estimate;
    if(m?.basis!=='same_utc_day_snapshot_not_transaction_time'||!Number.isSafeInteger(m.price_timestamp)||!Number.isSafeInteger(r.timestamp)||Math.floor(m.price_timestamp/86400)!==Math.floor(r.timestamp/86400)||typeof v!=='string'||!/^\d+(?:\.\d+)?$/.test(v)||!/^\d+(?:\.\d+)?$/.test(String(m.price_usd))||!/^\d+$/.test(String(r.raw))||!Number.isInteger(r.decimals)||r.decimals<0||r.decimals>36)return null;
    const n=Number(v),price=Number(m.price_usd),expected=Number(r.raw)/10**r.decimals*price;
    return Number.isFinite(n)&&Number.isFinite(expected)&&price>0&&Math.abs(n-expected)<=Math.max(n,expected)*1e-10?n:null;
}
function fundNewsValuationCoverage(rows){const marked=rows.filter(r=>fundNewsUsd(r)!==null).length;return `<p class="sub">USD estimates: ${marked}/${rows.length} retained movements valued; ${rows.length-marked} unpriced. Same UTC-day marks, not execution prices. Missing values are not zero.</p>`;}
function fundNewsUsdCell(r){const v=fundNewsUsd(r);return v===null?'—':esc(usd(v))+'<br><small>Same-day estimate · '+esc(dt(new Date(r.usd_mark.price_timestamp*1000).toISOString()))+'</small>';}
function fundNewsMovementHeadline(r){
    const amount=signedWalletRawUnits(r.raw,r.decimals),asset=walletKnownToken(r)||'token';
    const value=fundNewsUsd(r);return `${r.source||'External address'} → ${r.recipient||'External address'}${amount===null?'':' · '+amount+' '+asset}${value===null?'':' (≈ '+usd(value)+', same-day mark)'}${fundNewsDepletion(r)?' · Receipt-matched depletion; OC purpose unverified':''}`;
}
function fundNewsTimelineRows(movements,claims,legacy,executions,supply){
    const groups=new Map();
    for(const [kind,rows] of [['Wallet / collateral movement',movements],['Governance claim',claims],['Development claim candidate',legacy],['Timelock executed',executions],['GNS supply movement',supply]])for(const r of rows){
        const tx=r.terminal_transaction||r.transaction;if(!r.chain||!/^0x[0-9a-f]{64}$/i.test(tx||'')||!Number.isSafeInteger(r.timestamp)||r.timestamp<=0)continue;
        const key=r.chain+'/'+tx.toLowerCase(),g=groups.get(key)||{chain:r.chain,transaction:tx.toLowerCase(),timestamp:r.timestamp,kinds:new Set(),movements:[],conflict:false};
        if(g.timestamp!==r.timestamp)g.conflict=true;g.kinds.add(kind);if(kind==='Wallet / collateral movement')g.movements.push(r);groups.set(key,g);
    }
    return [...groups.values()].filter(r=>!r.conflict).sort((a,b)=>b.timestamp-a.timestamp||a.transaction.localeCompare(b.transaction));
}
function fundNewsTimelinePanel(movements,selected){
    const rows=fundNewsToday(fundNewsTimelineRows(movements,fundNewsClaimRows(),fundNewsLegacyRows(),fundNewsExecutedRows(timelockGroups()),fundNewsSupplyRows(protocolFlowRows(recentFundGovernance,'all'))),Date.now(),data.observed_at,selected);
    return '<h3>Chronological protocol activity</h3><p class="sub">One row per chain and transaction, newest first. Multiple evidence categories may describe the same transaction; totals remain in the detailed sections. Conflicting timestamps excluded.</p>'+(rows.length?table(['Time','Network','Observed evidence','Transaction'],rows,r=>[esc(auditClaimTime(r)),esc(chain(r.chain)),esc([...r.kinds].join(' · '))+(r.movements.length?'<br>'+r.movements.map(x=>esc(fundNewsMovementHeadline(x))).join('<br>'):''),txLink(r.chain,r.transaction)]):'<p class="sub">No eligible retained activity for this date.</p>');
}
function dailyFundNewsPanel(){
    const report=recentFundGovernance,walletRows=fundNewsWalletRows(report);
    const evidence=ocTeamFundingEvidence(a().collateral_send_history,report,data.vaults,data.observed_at,'all');
    const receipts=evidence.rows.map(r=>({...r,source:'Vault: '+r.vault.vault,recipient:fundNewsReceiptRecipient(r),scope:'Vault collateral receipt · purpose unverified'}));
    const retained=fundNewsMerge(walletRows,receipts),selected=newsView==='funds'?fundNewsDate:'today';
    const dayRows=fundNewsToday(retained,Date.now(),data.observed_at,selected),rows=newsView==='funds'?fundNewsMovementFilter(dayRows,fundNewsChain,fundNewsWallet,fundNewsAsset,fundNewsKind):dayRows;
    const dateRows=newsView==='funds'?[...retained,...fundNewsClaimRows(),...fundNewsLegacyRows(),...fundNewsExecutedRows(timelockGroups()),...fundNewsSupplyRows(protocolFlowRows(report,'all'))]:retained;
    const dates=[...new Set(dateRows.filter(r=>Number.isSafeInteger(r.timestamp)&&r.timestamp*1000<=Math.min(Date.now(),Date.parse(data.observed_at))).map(r=>localTimestamp(r.timestamp*1000).slice(0,10)))].sort().reverse();
    const choices=[['today','Today'],...new Set([...dates,...(selected==='today'?[]:[selected])])].map(x=>Array.isArray(x)?x:[x,x]);
    const controls=newsView==='funds'?selector('fundNewsDate',choices,selected)+'<p class="sub">Filters below apply to the wallet movement table and totals only; the transaction timeline and separate event panels remain unfiltered.</p>'+selector('fundNewsChain',[['all','All networks'],...new Set([...retained.map(r=>r.chain),...(fundNewsChain==='all'?[]:[fundNewsChain])])].map(x=>Array.isArray(x)?x:[x,chain(x)]),fundNewsChain)+selector('fundNewsWallet',[['all','All wallets'],['DAO treasury','DAO treasury'],['Operating wallet','Operating wallet'],['vault','Vault receipts / transfers']],fundNewsWallet)+selector('fundNewsAsset',[['all','All assets'],...new Map(retained.map(r=>[fundNewsAssetKey(r),chain(r.chain)+' · '+(walletKnownToken(r)||r.token)])).entries(),...(fundNewsAsset!=='all'&&!retained.some(r=>fundNewsAssetKey(r)===fundNewsAsset)?[[fundNewsAsset,fundNewsAsset]]:[])],fundNewsAsset)+selector('fundNewsKind',[['all','All types'],...new Set([...retained.map(fundNewsMovementKind),...(fundNewsKind==='all'?[]:[fundNewsKind])])].map(x=>Array.isArray(x)?x:[x,x]),fundNewsKind):'';
    const endpoint=(r,side)=>addressLink(r.chain,r[side],(side==='from'?r.source:r.recipient)||r[side]);
    return panel(selected==='today'?"Today's fund movements":'Fund movements · '+selected,'Observed supported-token transfers involving identified DAO treasury or operating wallets, and retained vault collateral receipts, using your local calendar day. OC purpose and expenditure are not inferred.',
        controls+(newsView==='funds'?fundNewsFilterSummary(dayRows,rows)+fundNewsTimelinePanel(retained,selected):'')+`<p class="sub">Latest retained wallet scan: ${esc(dt(dailyLatestInterval))} · ${esc(dailyGovernanceMessage||'Retained evidence; coverage may be incomplete.')}</p>`+
        `<p class="sub">${rows.length} retained movements · ${evidence.conflicts} conflicting collateral log identities excluded · Wallet archive ${Array.isArray(report?.events)?'available':'unavailable'} · Collateral receipt archive ${evidence.receiptAvailable?'available':'unavailable'}. Availability does not imply full-day coverage.</p>`+fundNewsValuationCoverage(rows)+fundNewsTotalsPanel(rows)+(newsView==='funds'?fundNewsExternalPanel(rows):'')+(newsView==='funds'?fundNewsWeekPanel(retained,selected):'')+(rows.length?table(['Time','Network','Asset','Amount · exact','USD estimate','From','To','Classification','Transaction'],rows,r=>[esc(auditClaimTime(r)),esc(chain(r.chain)),flowAssetCell(r),esc(signedWalletRawUnits(r.raw,r.decimals)),fundNewsUsdCell(r),endpoint(r,'from'),endpoint(r,'to'),esc(fundNewsDepletion(r)?'Receipt-matched vault depletion · OC purpose unverified':r.vault?'Vault collateral receipt · OC purpose unverified':r.scope),txLink(r.chain,r.transaction)]):'<p class="empty">No eligible movements retained for the selected date. This does not establish zero activity.</p>')+'<p class="sub"><a href="#treasury/transactions">Wallet transaction evidence →</a></p>');
}
function fundNewsClaimRows(){return arr(recentFundGovernance?.events).filter(r=>r.kind==='claim'&&r.role==='governance_claim');}
function fundNewsLegacyRows(){return ['polygon','arbitrum'].flatMap(network=>arr(developmentFeeEvidence(network).rows).map(r=>({...r,chain:network})));}
function fundNewsClaimPanel(){
    const selected=newsView==='funds'?fundNewsDate:'today',filter=rows=>fundNewsToday(rows,Date.now(),data.observed_at,selected);
    const claims=filter(fundNewsClaimRows());
    const legacy=fundNewsLegacyRows();
    const dev=filter(legacy);
    return panel('Fee claim news','Retained claim evidence, separate from wallet transfer totals. Legacy development claims are candidates, not verified payroll.',(claims.length?table(['Time','Network','Collateral','Claimed units','Transaction'],claims,r=>[esc(auditClaimTime(r)),esc(chain(r.chain)),esc(r.vault||'Collateral '+r.collateral_index),vaultAmount(r.claimed_units),txLink(r.chain,r.transaction)]):'<p class="sub">No retained governance claims for this date; coverage may be incomplete.</p>')+(dev.length?table(['Time','Network','Development DAI','Governance DAI','Transaction'],dev,r=>[esc(auditClaimTime(r)),esc(chain(r.chain)),esc(signedWalletRawUnits(r.development_dai_raw,18)),esc(signedWalletRawUnits(r.governance_dai_raw,18)),txLink(r.chain,r.transaction)]):'<p class="sub">No retained legacy claim candidates for this date.</p>'));
}
function fundNewsExecutedRows(groups){
    return timelockBatches(timelockCalls(groups)).filter(g=>g.length&&g.every(o=>o.status==='executed'&&o.terminal_kind==='executed'&&/^0x[0-9a-f]{64}$/i.test(o.terminal_transaction||'')&&o.terminal_transaction===g[0].terminal_transaction&&Number.isSafeInteger(o.terminal_at)&&o.terminal_at===g[0].terminal_at)).map(g=>({...g[0],timestamp:g[0].terminal_at,calls:g.length}));
}
function fundNewsExecutionPanel(){const rows=fundNewsToday(fundNewsExecutedRows(timelockGroups()),Date.now(),data.observed_at,newsView==='funds'?fundNewsDate:'today');return panel('Executed timelock news','Only retained matched execution events; execution alone does not establish an OC withdrawal.',rows.length?table(['Time','Network','Controller','Calls','Transaction'],rows,r=>[esc(auditClaimTime(r)),esc(chain(r.chain)),addressLink(r.chain,r.controller,r.controller_label||'Controller'),fmt(r.calls,0),txLink(r.chain,r.terminal_transaction)]):'<p class="sub">No matched execution events retained for this date. Index coverage may be incomplete.</p>');}
function fundNewsSupplyRows(rows){const zero='0x'+'0'.repeat(40);return rows.filter(r=>walletKnownToken(r)==='GNS'&&(r.from===zero||r.to===zero)).map(r=>({...r,action:r.from===zero?'Mint':'Burn'}));}
function fundNewsSupplyPanel(){const rows=fundNewsToday(fundNewsSupplyRows(protocolFlowRows(recentFundGovernance,'all')),Date.now(),data.observed_at,newsView==='funds'?fundNewsDate:'today');return panel('Observed GNS mint & burn news','Only zero-address GNS transfers in the retained wallet ledger. Not full token supply history; sink transfers and possible buybacks are not classified as burns.',(rows.length?table(['Time','Network','Action','GNS units','Transaction'],rows,r=>[esc(auditClaimTime(r)),esc(chain(r.chain)),esc(r.action),esc(signedWalletRawUnits(r.raw,r.decimals)||'—'),txLink(r.chain,r.transaction)]):'<p class="sub">No eligible wallet-ledger mint or burn events retained for this date.</p>')+'<p class="sub"><a href="#history/mint">Full indexed mint and burn statistics →</a></p>');}
function news(){
    const n=a().news||{},url='https://docs.gains.trade/changelog',pairEvents=newsEvents(n).filter(r=>String(r.kind).startsWith('Pair registry')||String(r.kind).startsWith('Pair ')),releases=officialReleases(n);
    const tabs=`<div class="market-tabs" role="group" aria-label="News section">${[['news','Overview'],['funds','Fund movements'],['liquidity','Liquidity news'],['product','Product updates'],['releases','Major releases'],['pairs','Pairs'],['governance','Governance']].map(([v,label])=>`<button type="button" data-news-view="${v}" aria-pressed="${newsView===v}">${label}</button>`).join('')}</div>`;
    const coverage=`<details class="holdings-detail" data-pref="news/coverage"><summary>Sources &amp; coverage</summary><p class="sub">Changelog: ${n.docs_refresh_ok===true?'refreshed':'not confirmed current'} · Last successful fetch: ${dt(n.official_releases_retrieved_at)} · Pair registry: ${n.pairs_refresh_ok===true?'refreshed':'not confirmed current'} · Listed statuses: ${n.pair_status?.refresh_ok===true?'refreshed':'not confirmed current'}. Pair changes are first observations, not necessarily effective dates.</p><p>${link(n.changelog_source||url,'Official changelog')} · ${link(n.pair_status?.source||'https://docs.gains.trade/gtrade-leveraged-trading/pair-list','Official pair list')} · ${link(n.pair_registry_source,'Pair registry API')}</p></details>`;
    const heading=head('News & releases','Observed fund movements, product updates, major upgrades and market changes.')+`<p class="sub">Governance: ${link('https://gov.gains.trade/','Discussion forum')} · ${link('https://snapshot.box/#/s:gains-network.eth','Snapshot voting')} · ${link('https://gov.gains.trade/t/proposal-process-framework/133','Proposal process')}</p>`+tabs;
    if(newsView==='funds')return heading+dailyFundNewsPanel()+fundNewsClaimPanel()+fundNewsExecutionPanel()+fundNewsSupplyPanel();
    if(newsView==='liquidity')return heading+migrationNewsPanel()+migrationSignificantNews(a().delisting_watch?.liquidity_cohorts);
    if(newsView==='governance')return heading+publicGovernancePanel();
    if(newsView==='releases')return heading+majorReleasePanel();
    if(newsView==='pairs')return heading+pairStatusPanel(n)+selector('newsPeriod',newsPeriods,newsPeriod)+panel('Pair registry changes','Observed changes, not necessarily effective dates.',newsTimeline(pairEvents.map(r=>({date:r.observed_at,kind:pairTransitionLabel(r),title:r.title,detail:r.detail,source:r.source})))+coverage);
    const retained=arr(n.official_releases).map(r=>r.published_date).filter(t=>Number.isFinite(Date.parse(t))).sort();
    return heading+(newsView==='product'?'':'<div class="linklist"><a href="#news/funds">Fund movements →</a><a href="#news/liquidity">Liquidity news →</a><a href="#news/governance">Governance news →</a></div>')+legacySecurityBanner()+delistingBanner()+panel('Official product updates','All retained release notes grouped by UTC publication day. Older heading-only sections may be incomplete. Major releases and pair changes have separate tabs.',selector('newsPeriod',newsPeriods,newsPeriod)+`<div class="news-summary"><strong>${releases.reduce((sum,r)=>sum+newsItemCount(r),0)} recorded items · ${releases.length} release sections</strong><span>${retained.length?'Retained: '+esc(newsDate(retained[0]))+' – '+esc(newsDate(retained.at(-1))):'No dated entries retained'}</span></div>`+newsTimeline(releases.slice(0,5).map(r=>({date:r.published_date,kind:'Product update',title:r.title,notes:r.notes,notes_retrieved_at:r.notes_retrieved_at,source:r.source||url})))+(releases.length>5?researchDetails('news/older-product','Older release sections ('+(releases.length-5)+')',()=>newsTimeline(releases.slice(5).map(r=>({date:r.published_date,kind:'Product update',title:r.title,notes:r.notes,notes_retrieved_at:r.notes_retrieved_at,source:r.source||url})))):'')+coverage);
}

function sourceAgeState(stamp, now=Date.now()){
    const age=now-Date.parse(stamp);
    return !Number.isFinite(age)?'Unknown':age< -300000?'Clock mismatch':age>=10800000?'Stale':age>=5400000?'Delayed':'Fresh';
}
// Keep coverage, freshness and intentional exclusions independent. Older snapshots
// have only the coarse coverage field; never infer a fallback from free text.
const healthCoverageLabels=Object.freeze({available:'Available',alternative_source:'Alternative source',policy_excluded:'Policy excluded',scope_mismatch:'Scope mismatch',partial:'Partial',missing:'Missing',unknown:'Unknown'});
const healthFreshnessLabels=Object.freeze({fresh:'Fresh',delayed:'Delayed',stale:'Stale',provider_stale:'Provider stale',clock_mismatch:'Clock mismatch',unknown:'Unknown'});
function healthCoverage(r){
    const base=Object.hasOwn(healthCoverageLabels,r?.coverage)?r.coverage:'unknown';
    const classified=r?.coverage_status;
    if(['partial','missing'].includes(base))return base;
    return Object.hasOwn(healthCoverageLabels,classified)?classified:base;
}
function healthFreshness(r){const value=String(r?.freshness||'unknown').toLowerCase().replace(/ /g,'_');return Object.hasOwn(healthFreshnessLabels,value)?healthFreshnessLabels[value]:'Unknown';}
function healthNeedsAttention(r,atPublication=false){
    const status=healthCoverage(r);
    if(atPublication&&r?.attention_required===true)return true;
    if(!['available','alternative_source','policy_excluded','scope_mismatch'].includes(status))return true;
    // Intentional exclusions have no observation to age. Mixed rows retain their
    // actual freshness requirement, even when individual fields are excluded.
    if(['policy_excluded','scope_mismatch'].includes(status))return !['Unknown','Fresh'].includes(healthFreshness(r));
    return healthFreshness(r)!=='Fresh';
}
function healthCoverageCell(r){
    const status=healthCoverage(r),tone=['missing','partial','unknown'].includes(status)?'negative':status==='available'?'positive':'muted';
    return `<span class="${tone}">${esc(healthCoverageLabels[status])}</span>`;
}
function healthFieldDetails(r){
    const fields=Object.entries(r.field_coverage||{}).filter(([,v])=>v&&typeof v==='object');
    const valuations=Object.entries(r.valuation_status||{});
    if(!fields.length&&!valuations.length)return '';
    const fieldLabels={volume_7d:'7D volume',fees_7d:'7D fees',revenue_7d:'7D revenue',holder_revenue_7d:'7D holder revenue'};
    const label=v=>Object.hasOwn(healthCoverageLabels,v)?healthCoverageLabels[v]:String(v||'unknown').replace(/_/g,' ');
    return `<details class="health-field-detail"><summary>Field coverage</summary>`+fields.map(([k,v])=>`<div><strong>${esc(fieldLabels[k]||k)}</strong>: ${esc(label(v.status))}${v.reason&&v.reason!==v.status?' · '+esc(label(v.reason)):''}${v.source?' · '+link(v.source,'Source'):''}</div>`).join('')+valuations.map(([k,v])=>`<div><strong>Valuation · ${esc(k.replace(/_/g,' '))}</strong>: ${esc(label(v))}</div>`).join('')+'</details>';
}
function healthDetailCell(r){return esc(r.detail||'—')+(r.window_end?' · Window ends '+esc(r.window_end):'')+healthFieldDetails(r);}
function healthSummary(rows){return Object.keys(healthCoverageLabels).map(k=>[k,rows.filter(r=>healthCoverage(r)===k).length]).filter(([,n])=>n).map(([k,n])=>n+' '+healthCoverageLabels[k].toLowerCase()).join(' · ');}
function healthRowsTable(rows,atPublication=false){return table(['Dataset','Coverage',atPublication?'Freshness at collection':'Freshness','Observation','Details'],rows,r=>[esc([atPublication?r.group:null,r.dataset,r.chain?chain(r.chain):null].filter(Boolean).join(' · ')),healthCoverageCell(r),esc(healthFreshness(r)),esc(dt(r.observed_at)),healthDetailCell(r)]);}
function sourceHealthWarning(){
    const rows=[...arr(a().source_health).map(r=>({...r,freshness:sourceAgeState(r.observed_at)})),...arr(a().market_source_health).map(r=>({...r,freshness:marketHealthState(r)}))];
    const issues=rows.filter(r=>healthNeedsAttention(r));
    return issues.length?`<div class="callout">${issues.length} source health checks need attention. <a href="#sources">Review source coverage and freshness</a>.</div>`:'';
}
function publicationQualityPanel(){
    const q=a().quality_report;
    if(q?.schema!==1||!Array.isArray(q.rows)||!q.rows.length)return panel('Publication data quality','',callout('Quality report not collected in this publication.'));
    const rows=q.rows.filter(r=>r&&typeof r==='object');
    const issues=rows.filter(r=>healthNeedsAttention(r,true));
    const freshness=Object.values(healthFreshnessLabels).map(k=>[k,rows.filter(r=>healthFreshness(r)===k).length]).filter(([,n])=>n).map(([k,n])=>n+' '+k.toLowerCase()).join(' · ');
    return panel('Publication data quality','Evaluated '+dt(q.evaluated_at)+' · Coverage and freshness are independent; live freshness is shown below.',kpis(kpi('Source checks',fmt(rows.length,0)),kpi('Need attention',fmt(issues.length,0)),kpi('Integrity contradictions',q.integrity_available===true?fmt(q.integrity_counts?.fail??0,0):'—'))+'<p class="sub">Coverage: '+esc(healthSummary(rows))+'</p><p class="sub">Freshness: '+esc(freshness)+'</p><p class="sub">Alternative sources are not canonical. Policy exclusions and valuation scope mismatches are not missing observations. Unknown or stale freshness still requires attention for usable data.</p>'+(issues.length?healthRowsTable(issues,true):'<p class="sub">All reported source checks passed coverage and freshness criteria.</p>')+'<details class="holdings-detail"><summary>All source checks</summary>'+healthRowsTable(rows,true)+'</details>');
}
function collectionIntegrityPanel(){
    const report=a().collection_integrity;
    if(!Array.isArray(report?.checks)||!report.checks.length)return panel('Collection integrity','',callout('Not collected in this publication.'));
    const rows=report.checks.filter(r=>r&&typeof r==='object');
    const labels={pass:'Passed',partial:'Incomplete',unknown:'Unknown',fail:'Inconsistent'};
    const counts=Object.keys(labels).map(k=>rows.filter(r=>r.status===k).length+' '+labels[k].toLowerCase()).join(' · ');
    return panel('Collection integrity',counts+' · Internal consistency checks, not independent source verification.',table(['Check','Status','Details'],rows,r=>[esc(r.check),esc(labels[r.status]||'Unknown'),esc(r.detail)]));
}
function sourceHealthPanel(){
    const published=a().source_health;
    if(!Array.isArray(published)||!published.length)return panel('Source health','',callout('Source-level coverage diagnostics are not available in this publication.'));
    const rows=published.filter(r=>r&&typeof r==='object');
    return panel('Source health','Freshness and coverage are independent. Fresh observations can still be incomplete.',healthRowsTable(rows.map(r=>({...r,freshness:sourceAgeState(r.observed_at)}))));
}
function dataFreshnessPanel(){
    const records=[['Metrics observation',data.observed_at,'metrics.json',local?'Local file':'Published metrics'],['Collection completed',data.completed_at,'metrics.json','Collector timestamp'],['Latest interval audit',governanceReport?.after_utc,governanceOrigin==='published'?'governance_audit.json':null,governanceOrigin==='local'?'Local audit':governanceMessage||'Published audit'],['Latest retained wallet scan',dailyLatestInterval,'governance_daily.json',dailyGovernanceMessage||'Latest retained interval, not full coverage']];
    const archiveStatus=local?null:governancePublicationStatus;const status=archiveStatus==='retained_size_limit'?'Governance archive retained because the newest archive exceeded a publication limit. Metrics can be newer.':archiveStatus==='updated'?'Governance data supplied in this publication.':archiveStatus==='retained'?'Previously published governance data retained.':archiveStatus==='not_available'?'No governance archive in this publication.':'';
    return panel('Data freshness','Observation times are independent of GitHub deployment time.',(status?'<p class="sub">'+esc(status)+'</p>':'')+table(['Dataset','observation','Age','Source / status'],records,r=>{const age=(Date.now()-Date.parse(r[1]))/60000;return [esc(r[0]),esc(dt(r[1])),Number.isFinite(age)&&age>=0?esc(fmt(age,0)+' min'):'—',esc(r[3])+(r[2]&&!(local&&r[2]==='metrics.json')?` · <a href="${r[2]}" target="_blank" rel="noopener noreferrer">JSON ↗</a>`:'')];}));
}
function nativeVolumeCoverage(){
    const data=a().granular_volume||{}, rows=arr(data.chains),ids={arbitrum:42161,base:8453,polygon:137,megaeth:4326,apechain:33139};
    const labels={stats_changed:'Rolling statistics changed during collection',unsupported_schema:'Explicit USD notional / event ID schema unsupported',request_failed:'History request failed',reconciled:'Reconciled',empty_reconciled:'Empty history; zero reported records',trade_count_mismatch:'Record count differs from stats',volume_mismatch:'Calculated volume differs from stats'};
    return panel('Native volume reconciliation','Official aggregate stats are independent of raw-history reconciliation. Unavailable data is not zero.',table(['Chain','72h activity counts','72h USD volume status','Observed fields','Sources'],Object.keys(ids),c=>{const r=rows.find(x=>x.chain===c);return [esc(chain(c)),esc(['count_reconciled','empty_reconciled'].includes(r?.activity?.status)?fmt(r.activity.activity_records,0)+' · Reconciled':r?.activity?.status||'Not collected'),esc(labels[r?.status]||r?.status||'Not collected'),esc(arr(r?.observed_fields).join(', ')||'—')+(r?.diagnostics?`<details><summary>Parser diagnostics · ${esc(r.attempts??'—')} attempt(s)</summary><p>Records: ${esc(r.diagnostics.record_count)} · Invalid: ${esc(r.diagnostics.invalid_records)}</p>${r.diagnostics.window_comparison?`<p>Provider records: ${fmt(r.diagnostics.window_comparison.provider_count,0)} · Count difference: ${fmt(r.diagnostics.window_comparison.count_difference,0)} · Explicit USD fields: ${fmt(r.diagnostics.window_comparison.explicit_notional_rows,0)} / ${fmt(r.diagnostics.window_comparison.returned_rows,0)} · Stable stats: ${yes(r.diagnostics.window_comparison.stable_stats)}</p>${r.diagnostics.window_comparison.explicit_notional_difference!=null?`<p>Diagnostic explicit USD sum: ${esc(r.diagnostics.window_comparison.explicit_notional_sum)} · Difference from provider: ${esc(r.diagnostics.window_comparison.explicit_notional_difference)} (not reconciled volume)</p>`:''}`:''}<p>Actions: ${esc(JSON.stringify(r.diagnostics.action_counts||{}))}</p><p>Missing fields: ${esc(JSON.stringify(r.diagnostics.missing_fields||{}))}</p><p>Field types: ${esc(JSON.stringify(r.diagnostics.field_types||{}))}</p>${r.diagnostics.candidate_identity_rows!=null?`<p>Candidate transaction/address/trade identities: ${fmt(r.diagnostics.candidate_identity_rows,0)} rows · ${fmt(r.diagnostics.repeated_candidate_identity_rows,0)} repetitions (not confirmed duplicates).</p>`:''}${r.diagnostics.numeric_field_signs?table(['Numeric field','Positive','Negative','Zero','Missing','Invalid'],Object.entries(r.diagnostics.numeric_field_signs),([k,v])=>[esc(k),...['positive','negative','zero','missing','invalid'].map(n=>fmt(v[n]??0,0))]):''}${arr(r.diagnostics.pair_row_counts).length?'<details><summary>Raw record counts by pair index (not volume)</summary>'+table(['Pair index','Returned rows'],r.diagnostics.pair_row_counts,x=>[fmt(x.pair_index,0),fmt(x.rows,0)])+'<p class="sub">Unknown pair rows: '+esc(r.diagnostics.unknown_pair_rows??'—')+' · Omitted pair groups: '+esc(r.diagnostics.pair_row_groups_omitted??'—')+'</p></details>':''}</details>`:''),['24h','48h','72h'].map(w=>link('https://backend-global.gains.trade/api/trading-history/'+w+'/stats?chainId='+ids[c],w+' stats')).join(' · ')+' · '+link('https://backend-global.gains.trade/api/trading-history/72h?chainId='+ids[c],'Raw history')];})+'<p class="sub">Subgraph: '+esc(data.graph?.status||'not collected')+'</p>');
}
let sourceView='collection';
function sectionTabs(name,value,options){return `<div class="market-tabs dashboard-tabs" role="group" aria-label="Page section">${options.map(([k,label])=>`<button type="button" data-${name}="${esc(k)}" aria-pressed="${value===k}" id="section-${esc(name)}-${esc(k)}">${esc(label)}</button>`).join('')}</div>`;}
function stockBackfillPanel(){
    const b=a().stock_backfill;
    if(!b)return panel('Historical archive recovery','', '<p class="empty">Recovery status not collected.</p>');
    const days=(v)=>arr(v).length?esc(arr(v).join(', ')):'—';
    return panel('Historical archive recovery','Missing daily stock dates recovered from retained snapshots; individual metrics may still be unavailable.',table(['Retained recovered dates','Candidate dates this run','Attempted dates','Recovered dates','Failed dates'],[b],r=>[fmt(r.retained_recovered_days,0),fmt(r.candidate_days,0),fmt(r.attempted_days,0),days(r.recovered_days),days(r.failed_days)]));
}
function flowBackfillPanel(){
    const b=a().flow_backfill;
    if(!b)return panel('Historical financial recovery','', '<p class="empty">Recovery status not collected.</p>');
    const labels={fees:'Fees',revenue:'Revenue',reported_holder_revenue:'Provider-reported holder revenue',volume:'Volume'};
    return panel('Historical financial recovery','Completed provider chart days only; existing observations are preserved.',table(['Candidate snapshots','Scanned','Failed','Retained recovered fields'],[b],r=>[fmt(r.candidate_snapshots,0),fmt(r.scanned_snapshots,0),fmt(r.failed_snapshots,0),fmt(r.retained_recovered_fields,0)])+table(['Metric','Fields recovered this run'],Object.entries(b.recovered_fields||{}),([k,v])=>[esc(labels[k]||k),fmt(v,0)]));
}
function valuationBackfillPanel(){
    const b=a().valuation_backfill;
    if(!b)return panel('Historical valuation recovery','', '<p class="empty">Recovery status not collected.</p>');
    const labels={market_cap:'Market cap',gns_price_usd:'GNS price',valuation_effective_supply:'Valuation supply',p_revenue_1d:'P / revenue (daily)',p_revenue_7d:'P / revenue (weekly)'};
    return panel('Historical valuation recovery','Exact archived observation and matching supply basis required.',table(['Candidate dates','Scanned','Rejected','Retained recovered fields'],[b],r=>[fmt(r.candidate_dates,0),fmt(r.scanned_dates,0),fmt(arr(r.rejected_dates).length,0),fmt(r.retained_recovered_fields,0)])+table(['Metric','Fields recovered this run'],Object.entries(b.recovered_fields||{}),([k,v])=>[esc(labels[k]||k),fmt(v,0)])+(arr(b.rejected_dates).length?`<details><summary>Rejected dates</summary>${esc(arr(b.rejected_dates).join(', '))}</details>`:''));
}
function historicalStockCoverage(){
    const rows=arr(a().data_quality?.stock_coverage);
    const names={market_cap:'Market cap',protocol_assets_usd:'Protocol assets',gns_price_usd:'GNS price',p_revenue_1d:'P / revenue (daily)',effective_supply:'Effective GNS supply',effective_plus_identified_legacy_gns:'Effective GNS + legacy equivalent'};
    const cell=(r,period)=>{const w=arr(r.windows).find(x=>x.period===period);if(!w||!Number.isInteger(w.observed_days)||!Number.isInteger(w.expected_days)||w.expected_days<=0||w.observed_days<0||w.observed_days>w.expected_days)return '—';const count=fmt(w.observed_days,0)+' / '+fmt(w.expected_days,0),missing=arr(w.missing_days);return esc(count)+(missing.length?`<details><summary>${missing.length} missing</summary>${esc(missing.join(', '))}</details>`:'');};
    return panel('Historical stock coverage','Latest observation per UTC date, including today. Missing dates are not interpolated. Valuation observations require the current supply basis.',rows.length?table(['Metric','Retained dates','First day','Last day','7D','30D','365D'],rows,r=>[esc(names[r.metric]||r.metric),fmt(r.observed_days,0),esc(r.first_day||'—'),esc(r.last_day||'—'),cell(r,'7d'),cell(r,'30d'),cell(r,'365d')])+'<p class="muted">Period counts require Monitor v0.6.27 or later. A dash means not collected.</p>':'<p class="empty">Stock coverage not collected in this publication.</p>');
}
// Historical coverage is evaluated at the publication's observation, not the browser clock.
// A complete index range is not equivalent to independently reconciled event totals.
const historicalPeriods=['1d','7d','30d','365d','all'];
function historicalBlockCount(v){return Number.isSafeInteger(v)&&v>=0?v:null;}
function historicalCountPair(covered,requested){
    const n=historicalBlockCount(covered),d=historicalBlockCount(requested);
    return n!==null&&d!==null&&d>0&&n<=d?{covered:n,requested:d,missing:d-n,pct:100*n/d}:null;
}
function historicalIndexRows(snapshot){
    const h=snapshot?.history||{}, keys=[...new Set([...arr(snapshot?.chains).map(r=>r?.chain),...Object.keys(h.chains||{}),...arr(h.progress).map(r=>r?.chain)].filter(c=>typeof c==='string'&&c))];
    return keys.map(c=>{
        const row=h.chains?.[c]||{}, lo=historicalBlockCount(row.scanned_from),hi=historicalBlockCount(row.scanned_to),head=historicalBlockCount(row.head);
        const ranges=Object.fromEntries(historicalPeriods.map(p=>{const hits=arr(h.progress).filter(r=>r?.chain===c&&r.period===p),r=hits.length===1?hits[0]:null,n=historicalCountPair(r?.covered_blocks,r?.requested_blocks);return [p,n?{...n,validation:r.validation_status,complete:r.complete===true&&n.missing===0}:null];}));
        return {chain:c,lo,hi,head,forward:lo!==null&&hi!==null&&head!==null&&lo<=hi&&hi<=head?head-hi:null,chunk:historicalBlockCount(row.adaptive_chunk_blocks),status:row.scan_status,failed:row.last_failed_range,failure:row.last_failure_type,ranges};
    });
}
function historicalWindowCell(w){return !w?'—':`<span class="${w.complete&&w.validation!=='mismatch'?'positive':'negative'}" title="${esc(fmt(w.covered,0)+' / '+fmt(w.requested,0)+' blocks · '+(w.validation||'Not checked'))}">${esc(pct(w.pct))}</span><small class="history-window-detail">${esc(w.complete?(w.validation||'Indexed').replace(/_/g,' '):fmt(w.missing,0)+' blocks missing')}</small>`;}
function historicalIndexPanel(){
    const rows=historicalIndexRows(data), full=p=>rows.filter(r=>r.ranges[p]?.complete).length;
    return panel('Shared event index coverage','Configured GNS and vault events. Requested periods use the published block bounds; indexed-only is not independently reconciled.',
        kpis(kpi('30D indexed chains',rows.length?full('30d')+' / '+rows.length:'—'),kpi('365D indexed chains',rows.length?full('365d')+' / '+rows.length:'—'),kpi('At indexed head',rows.length?rows.filter(r=>r.forward===0).length+' / '+rows.length:'—','Published snapshot, not live RPC'))+
        table(['Chain','1D','7D','30D','365D','All blocks'],rows,r=>[esc(chain(r.chain)),...historicalPeriods.map(p=>historicalWindowCell(r.ranges[p]))])+
        '<details class="holdings-detail" data-pref="sources/index-checkpoints"><summary>Index checkpoints & RPC diagnostics</summary>'+table(['Chain','Oldest block','Newest block','Pinned head','Forward gap (blocks)','Adaptive chunk (blocks)','Scan status','Last failure'],rows,r=>[esc(chain(r.chain)),fmt(r.lo,0),fmt(r.hi,0),fmt(r.head,0),fmt(r.forward,0),fmt(r.chunk,0),esc(r.status?.replace(/_/g,' ')||'Not exported'),esc([r.failure,Array.isArray(r.failed)?r.failed.join(' – '):r.failed?JSON.stringify(r.failed):null].filter(Boolean).join(' · ')||'—')])+'</details>'+
        '<p class="sub">Recovery: run <code>./backfill_history.sh "" 5</code> during idle time. Block counts are not a runtime estimate; older blocks can predate protocol deployment.</p>');
}
function historicalIndependentPanel(){
    const rows=Object.entries(data.history?.chains||{}).flatMap(([c,r])=>[['Supply only',r.independent_supply_history],['Governance claims',r.independent_claim_history]].map(([label,v])=>({chain:c,label,v})));
    return panel('Independent event indexes','Separate queries can recover supply transfers or claims even when the shared index is incomplete. Missing exports are not zero events.',table(['Chain','Index','Status','Oldest block','Newest block','Adaptive chunk (blocks)','Last failure'],rows,r=>[esc(chain(r.chain)),esc(r.label),esc(r.v?.status?.replace(/_/g,' ')||'Not exported'),fmt(r.v?.indexed_from_block,0),fmt(r.v?.indexed_to_block,0),fmt(r.v?.adaptive_chunk_blocks,0),esc(r.v?.last_failure_type||'—')]));
}
const COVERAGE_HOUR=3600000;
function historicalHour(v){const t=typeof v==='string'?Date.parse(v):NaN;return Number.isFinite(t)?Math.floor(t/COVERAGE_HOUR)*COVERAGE_HOUR:null;}
function historicalHourSeries(snapshot){
    const ag=snapshot?.aggregates||{}, anchor=historicalHour(snapshot?.observed_at), result=[];
    const make=(name,source,valid,getStamp)=>{
        const marks=new Set(),exported=new Set();
        if(Array.isArray(source)&&anchor!==null)for(const r of source){const t=getStamp(r);if(t!==null&&t<=anchor){exported.add(t);if(valid(r))marks.add(t);}}
        const sorted=[...marks].sort((a,b)=>a-b);
        return {name,anchor,available:Array.isArray(source)&&anchor!==null,marks,exported,first:sorted[0]??null,last:sorted.at(-1)??null};
    };
    const vaults=ag.vault_coverage_history?.hourly??ag.vault_hourly_coverage;
    for(const v of arr(snapshot?.vaults)){
        const contract=addressKey(v.contract),asset=addressKey(v.asset);if(!contract||!asset||!v.chain)continue;
        const key=v.chain+'/'+contract+'/'+asset;
        result.push(make(chain(v.chain)+' / '+v.vault+' · evolving coverage',vaults,r=>{const p=r?.vaults?.[key],n=num(p?.evolving_coverage_pct);return n!==null&&n>=0&&historicalHour(p.block_utc)===historicalHour(r.hour);},r=>historicalHour(r?.hour)));
    }
    const d=ag.gns_distribution||{};
    for(const [id,label] of [['staking','Official staking'],['legacy_staking','Legacy staking'],['vault','GNS vault custody'],['cex','CEX custody'],['dex','DEX custody'],['lending','Lending custody'],['identified_holdings','Identified GNS holdings']]){
        const current=id==='identified_holdings'?d.identified_holdings:arr(d.totals).find(r=>r.scope==='four_chains'&&r.category===id),key=current?.coverage_key;
        result.push(make(label,key?d.hourly_history:null,r=>{const p=r?.totals?.[id],n=num(p?.gns);return p?.coverage_key===key&&n!==null&&n>=0&&historicalHour(r.observed_at)===historicalHour(r.hour);},r=>historicalHour(r?.hour)));
    }
    return result;
}
function historicalHourWindow(series,hours){
    if(!series.available||![24,168].includes(hours))return null;
    const missing=[];let observed=0;
    // Exclude the current publication hour, which may be incomplete on some chains.
    for(let i=hours;i>=1;i--){const t=series.anchor-i*COVERAGE_HOUR;if(series.marks.has(t))observed++;else missing.push(t);}
    return {observed,expected:hours,missing,noComparable:missing.filter(t=>series.exported.has(t)).length};
}
function historicalMissingHours(missing){
    const ranges=[];for(const t of missing){const prev=ranges.at(-1);if(prev&&t===prev[1]+COVERAGE_HOUR)prev[1]=t;else ranges.push([t,t]);}
    const stamp=t=>dt(new Date(t).toISOString());
    return ranges.map(([lo,hi])=>lo===hi?stamp(lo):stamp(lo)+' – '+stamp(hi)).join('; ');
}
function historicalHourCell(w){return !w?'Not exported / comparable':`<span class="${w.missing.length?'negative':'positive'}">${w.observed} / ${w.expected}</span>`+(w.missing.length?`<details class="history-hour-gaps"><summary>${w.missing.length} missing hours</summary><p>${esc(historicalMissingHours(w.missing))}</p><p>${w.noComparable} with an exported bucket but no comparable value · ${w.missing.length-w.noComparable} without an exported bucket.</p></details>`:'');}
function historicalHourlyPanel(){
    const rows=historicalHourSeries(data),stamp=t=>t===null?'—':dt(new Date(t).toISOString());
    return panel('Hourly history coverage','Completed UTC hour buckets before the publication hour. Vault observations use pinned block hours; holdings require the current address-set coverage key. Missing published hours may exist locally.',
        '<p class="sub">Current hour excluded. Gaps are not interpolated or treated as zero; earlier hours can predate the start of monitoring.</p>'+table(['Series','Last 24H','Last 7D','First comparable hour','Latest comparable hour'],rows,r=>[esc(r.name),historicalHourCell(historicalHourWindow(r,24)),historicalHourCell(historicalHourWindow(r,168)),esc(stamp(r.first)),esc(stamp(r.last))])+
        '<p class="sub">Recovery: prioritize <code>./run_hourly.sh</code>. Event backfills do not reconstruct historical orderbooks, price marks or missed snapshot observations.</p>');
}
function historicalOtherPanel(){
    const ag=a(), n=ag.legacy_nfts||{}, claims=n.multichain_claims||{}, custody=n.combined_retirement_custody||{};
    const rows=['arbitrum','polygon'].map(c=>{const r=claims.chains?.[c],w=historicalCountPair(r?.redemption_era_covered_blocks,r?.redemption_era_requested_blocks);return {chain:c,range:w,matched:claims.chain_totals?.[c]?.nfts,custody:custody[c+'_custody_count'],gap:r?.next_era_gap,span:r?.learned_span};});
    const health=arr(ag.source_health).filter(r=>typeof r?.dataset==='string'&&(/^(Historical APY|Timelock indexes|NFT backing)/.test(r.dataset)));
    const silo=ag.lending_markets?.silo_v1?.history;
    return panel('NFT and other historical recovery','Receipt counts, redemption-era search coverage and custody are separate evidence. A matched count does not prove cross-chain identity or redeemability.',table(['Chain','Receipt-matched NFTs','Retirement custody','Redemption-era blocks','Missing blocks','Next gap','Learned span'],rows,r=>[esc(chain(r.chain)),fmt(r.matched,0),fmt(r.custody,0),r.range?esc(r.range.pct>0&&r.range.pct<.1?r.range.pct.toFixed(4)+'%':pct(r.range.pct)):'—',fmt(r.range?.missing,0),esc(r.gap==null?'—':Array.isArray(r.gap)?r.gap.join(' – '):JSON.stringify(r.gap)),fmt(r.span,0)])+'<p class="sub">Recovery: <code>./backfill_nft_claims.sh --seconds 300 --chunks 128</code>; identities: <code>./backfill_nft_identity.sh</code>. Do not overlap collection jobs.</p>'+healthRowsTable(health.map(r=>({...r,freshness:sourceAgeState(r.observed_at)})))+
        table(['Dataset','Published history','Retained rows','Recovery'],[
            ['Treasury inventory','Daily',ag.treasury_inventory_history?.rows,'Hourly export needed'],['Operating wallets','Daily',ag.operating_wallet_history?.days,'Hourly export needed'],['Protocol stock metrics','Daily',ag.daily_history?.stocks,'Hourly export needed'],['NFT reconciliation','Daily',n.history,'Hourly export needed'],['Native rolling volume','Daily observations',ag.native_volume_history?.days,'Hourly event or source history needed'],['Silo V1','Retained market observations',silo,'Hourly export / cadence audit needed'],['Open positions & PnL','Current snapshot',null,'Hourly export and verified PnL needed'],['DEX tick/bin & CEX depth','Current snapshot',null,'Hourly export needed'],['Ordinary LP withdrawals','Not indexed',null,'Dedicated event index needed']
        ],r=>[esc(r[0]),esc(r[2]===undefined?'Not exported':r[1]),Array.isArray(r[2])?fmt(r[2].length,0):'—',esc(r[3])])+'<p class="sub">Published history only; absence of an hourly export does not establish absence of local archive evidence.</p>');
}
function historicalAlternativeFlowPanel(){
    const f=arr(data.financials).find(r=>r.protocol==='gains-network'),alt=f?.alternative_volume, periods=alt?.periods||{};
    if(!alt&&!f?.holder_revenue_policy)return '';
    const rows=['1d','7d','30d','365d'].map(p=>({p,w:historicalCountPair(periods[p]?.observed_days,periods[p]?.expected_days)}));
    return panel('Alternative financial history','Provider histories are not merged. Available source windows do not establish locally retained hourly observations.',
        (alt?table(['Period','Alternative volume provider','Daily observations','Coverage'],rows,r=>[esc(r.p.toUpperCase()),esc(alt.provider||'Alternative source'),r.w?fmt(r.w.covered,0)+' / '+fmt(r.w.requested,0):'—',r.w?pct(r.w.pct):'—']):'')+
        (f?.holder_revenue_policy?'<p class="sub">Holder revenue: intentionally excluded where distributions are not verified; missing provider values are not proof of zero distributions.</p>':''));
}
function recoveryProgressPanel(){
    const p=a().recovery_progress, count=v=>Number.isSafeInteger(v)&&v>=0, labels={compared:'Compared',not_comparable:'No comparable checkpoint',scope_changed:'Registry or scope changed',head_regressed:'Head regressed'};
    if(p?.schema!==1||p.observed_at!==data.observed_at)return panel('Historical recovery progress','', '<p class="sub">No matching progress report in this publication.</p>');
    const rows=arr(p.rows).filter(r=>r&&['arbitrum','base','polygon','megaeth'].includes(r.chain)), unique=new Set(rows.map(r=>r.chain));
    if(rows.length!==4||unique.size!==4)return panel('Historical recovery progress','',callout('Incomplete progress report.'));
    const valid=r=>r.status==='compared'&&['fixed_from_block','fixed_to_block','fixed_target_blocks','previous_indexed_blocks','current_fixed_indexed_blocks','added_blocks','lost_blocks'].every(k=>count(r[k]))&&r.fixed_to_block-r.fixed_from_block+1===r.fixed_target_blocks&&r.previous_indexed_blocks<=r.fixed_target_blocks&&r.current_fixed_indexed_blocks<=r.fixed_target_blocks&&r.lost_blocks<=r.previous_indexed_blocks&&r.added_blocks<=r.current_fixed_indexed_blocks&&r.current_fixed_indexed_blocks-r.previous_indexed_blocks===r.added_blocks-r.lost_blocks;
    return panel('Historical recovery progress','Previous publication’s fixed 365-day block range, not a moving-window percentage.',
        '<p class="sub">Baseline observation: '+esc(dt(p.baseline_at))+' · current: '+esc(dt(p.observed_at))+'</p>'+
        table(['Chain','Current 365D indexed','Current head gap','Previous fixed range','Added indexed blocks','Lost indexed blocks','Comparison'],rows,r=>[esc(chain(r.chain)),count(r.current_indexed_blocks)&&count(r.current_target_blocks)&&r.current_indexed_blocks<=r.current_target_blocks&&r.current_target_blocks>0?esc(fmt(r.current_indexed_blocks,0)+' / '+fmt(r.current_target_blocks,0)):'—',count(r.current_head_gap_blocks)?fmt(r.current_head_gap_blocks,0):'—',valid(r)?esc(fmt(r.previous_indexed_blocks,0)+' → '+fmt(r.current_fixed_indexed_blocks,0)+' / '+fmt(r.fixed_target_blocks,0)):'—',valid(r)?fmt(r.added_blocks,0):'—',valid(r)?fmt(r.lost_blocks,0):'—',esc(valid(r)?labels.compared:r.status==='compared'?'Invalid comparison':labels[r.status]||'Unknown')])+
        '<p class="sub">Indexed range changes are not verified recovered events and cannot be attributed to an individual worker. Forward blocks outside the previous target are excluded. No completion estimate is inferred.</p>');
}
// Coverage is a set of different denominators, never a blended completeness score.
const completionPeriods=['7d','30d','365d','all'];
function historicalCompletionRows(snapshot){
    const ag=snapshot?.aggregates||{},quality=ag.data_quality||{},today=activityDay(String(snapshot?.observed_at||'').slice(0,10));
    const rows=[],pair=historicalCountPair,unique=(xs,fn)=>{const hits=arr(xs).filter(fn);return hits.length===1?hits[0]:null;};
    const add=(category,name,unit,note,values)=>rows.push({category,name,unit,note,values});
    const windows=fn=>Object.fromEntries(completionPeriods.map(p=>[p,fn(p)]));
    const dated=(source,p,valid,includeToday=false)=>{
        if(!Array.isArray(source)||today===null||p==='all')return null;
        const days=Number.parseInt(p),end=today+(includeToday?86400000:0),start=end-days*86400000,seen=new Set();
        for(const r of source){const t=activityDay(r?.day);if(t!==null&&t>=start&&t<end&&valid(r))seen.add(t);}
        return pair(seen.size,days);
    };
    const target=(r,p)=>{const d=Number.parseInt(p);return p!=='all'&&r?.expected_days===d?pair(r.observed_days,r.expected_days):null;};
    for(const r of historicalIndexRows(snapshot))add('Event indexing',chain(r.chain),'blocks','Shared configured event index; indexed does not mean reconciled.',windows(p=>r.ranges[p]||null));
    for(const [c,r] of Object.entries(snapshot?.history?.chains||{}))for(const [key,name] of [['independent_supply_history','Independent supply'],['independent_claim_history','Governance claims']]){
        const h=r?.[key];
        add('Independent event indexing',chain(c)+' · '+name,'blocks','Source-defined requested range, not verified event totals or protocol lifetime.',windows(p=>pair(h?.windows?.[p]?.covered_blocks,h?.windows?.[p]?.requested_blocks)));
    }
    for(const r of specializedCoverageRows(snapshot))add('Specialized scan coverage',r.name,r.unit,r.note,windows(p=>r.values[p]||null));
    for(const [key,name] of [['protocol_assets_usd','Treasury gross assets'],['gns_price_usd','GNS reference price'],['market_cap','Calculated market cap'],['effective_supply','Effective GNS supply'],['effective_plus_identified_legacy_gns','Supply including identified legacy'],['p_revenue_1d','Price / revenue']]){
        const r=unique(quality.stock_coverage,x=>x?.metric===key);
        add('Daily stock history',name,'dates','Published stock coverage, including snapshot date; inventory scope may vary.',windows(p=>target(unique(r?.windows,x=>x?.period===p),p)));
    }
    const inventory=ag.treasury_inventory_history?.rows,stocks=ag.daily_history?.stocks,current=unique(stocks,r=>r?.day===String(snapshot?.observed_at||'').slice(0,10));
    const scope=financialTreasuryMark(current)!==null?current.treasury_inventory_scope:null;
    add('Daily stock history','Treasury · comparable inventory','dates','Same current inventory scope and reconciled components; includes snapshot date.',windows(p=>scope&&Array.isArray(inventory)?dated(financialHistoryRows(inventory,p,snapshot.observed_at),p,r=>r.treasury_inventory_scope===scope&&financialTreasuryMark(r)!==null,true):null));
    const composition=treasuryCompositionRows(snapshot,'all');
    for(const [field,name] of [['units','DAO wallet token balances'],['usd','DAO wallet USD marks']])add('Daily stock history',name,'dates','All observed current-registry DAO token contracts have usable marks; includes snapshot date.',windows(p=>composition?dated(composition.rows,p,r=>composition.registry.every(t=>financialNonnegative(r.assets[t.key]?.[field])!==null),true):null));
    const lpHistory=treasuryLpRows(snapshot,'all');
    for(const [fields,name] of [[['principal','collectible'],'DAO LP token balances'],[['principal_usd','collectible_usd'],'DAO LP USD marks']])add('Daily stock history',name,'dates','All matching DAO NFT position tokens; includes snapshot date.',windows(p=>lpHistory?dated(lpHistory.rows,p,r=>lpHistory.registry.every(t=>fields.every(field=>financialNonnegative(r.assets[t.key]?.[field])!==null)),true):null));
    const provider=ag.gns_market_history,providerRows=provider?.schema===1&&provider.source==='https://api.coingecko.com/api/v3/coins/gains-network/market_chart?vs_currency=usd&days=365'&&Array.isArray(provider.rows)?financialHistoryRows(provider.rows,'365d',snapshot.observed_at,false):null;
    for(const [field,name] of [['price_usd','CoinGecko GNS price'],['market_cap_usd','CoinGecko market cap']])add('Daily stock history',name,'completed dates','Independent provider series; excludes current date.',windows(p=>dated(providerRows,p,r=>financialPositive(r[field])!==null)));
    add('Daily stock history','CoinGecko implied circulating GNS','completed dates','Matching positive provider market-cap and price marks; inferred supply, not verified circulation.',windows(p=>dated(providerRows,p,r=>impliedCirculatingSupply(r)!==null)));
    for(const c of [...supplyCutoffChains,'total'])add('Reconciled supply cutoffs',c==='total'?'Four-chain reconciled supply':chain(c)+' · supply cutoffs','cutoff dates','Complete event windows and matching endpoint stock changes; includes current midnight cutoff.',windows(p=>dated(supplyCutoffRows(snapshot,c,'all'),p,()=>true,true)));
    for(const [key,name] of [['fees','Reported fees'],['revenue','Reported revenue'],['holder_revenue','Verified holder revenue'],['volume','Daily trading volume']])add('Daily financial flows',name,'completed dates','Published daily-flow coverage; not rolling 24h or independent accounting.',windows(p=>target(unique(quality.flow_coverage,r=>r?.metric===key&&r.period===p),p)));
    const proxy=ag.independent_revenue?.reference_history?.days;
    for(const [key,name] of [['fees','Independent fee proxy'],['revenue','Independent revenue proxy']])add('Daily financial flows',name,'completed dates','Any reported proxy value; partial chains or pricing possible.',windows(p=>p==='365d'?null:dated(proxy,p,r=>financialNonnegative(r[key])!==null)));
    add('Daily financial flows','Native rolling volume observations','dates','Latest retained rolling 24h per date, not additive calendar-day volume.',windows(p=>dated(ag.native_volume_history?.days,p,r=>financialNonnegative(r.volume_usd)!==null,true)));
    const daily=ag.trader_pnl_periods?.daily_history, vaultKeys=arr(snapshot?.vaults).map(r=>r?.chain+'/'+r?.vault+'/'+addressKey(r?.asset)),expected=vaultKeys.length&&new Set(vaultKeys).size===vaultKeys.length?vaultKeys.length:null;
    const settlement=(p,field,full=false)=>{
        if(today===null||daily?.schema!==1||!Array.isArray(daily.rows)||!expected||!['7d','30d'].includes(p))return null;
        const days=Number.parseInt(p),byDate=new Map();
        for(const r of daily.rows){const t=activityDay(r?.day);if(t===null||t<today-days*86400000||t>=today)continue;if(byDate.has(t))byDate.set(t,null);else byDate.set(t,r);}
        let n=0;
        for(const r of byDate.values()){
            if(!r||r.expected_vaults!==expected||!pair(r.observed_vaults,expected)||!pair(r.priced_vaults,expected)||r.priced_vaults>r.observed_vaults)continue;
            if(full)n+=r.priced_vaults===expected&&riskNumber(r.configured_scope_counter_change_end_mark_usd)!==null&&riskNumber(r.configured_scope_counter_change_end_mark_usd)===riskNumber(r.observed_counter_change_end_mark_usd)?1:0;
            else n+=r[field];
        }
        return pair(n,days*(full?1:expected));
    };
    add('Vault history','Settlement counter observations','vault-days','Observed counter pairs, not independent event settlement.',windows(p=>settlement(p,'observed_vaults')));
    add('Vault history','Priced settlement observations','vault-days','Counter pairs with end-boundary USD marks.',windows(p=>settlement(p,'priced_vaults')));
    add('Vault history','All vaults priced','completed dates','Fully priced configured scope; not verified after-fee trader P&L.',windows(p=>settlement(p,'priced_vaults',true)));
    add('Vault history','Historical APY endpoints','vaults','Vaults with endpoint-based return for the period, not daily observations.',windows(p=>{const r=ag.vault_yields?.coverage?.[p];return pair(r?.available,r?.expected);}));
    add('Liquidity history','DEX inventory profile history','dates','At least one retained pool profile; not all-pool coverage. Publication retains 30 days.',windows(p=>p==='365d'?null:dated(ag.dex_liquidity_history?.days,p,r=>Array.isArray(r.pools)&&r.pools.length>0,true)));
    return rows;
}
function specializedCoverageRows(snapshot){
    const report=snapshot?.aggregates?.specialized_scan_coverage, stamp=Date.parse(snapshot?.observed_at), names={dex_liquidity:'DEX liquidity events',dex_swaps:'DEX swaps',bridge:'Bridge contract events',vault_flows:'gUSDm owner flows'}, chains=['arbitrum','base','polygon','megaeth'];
    if(report?.schema!==1||report.observed_at!==snapshot?.observed_at||!Number.isFinite(stamp)||!Array.isArray(report.rows))return [];
    const keys=new Map();for(const r of report.rows){const key=r?.kind+'/'+r?.chain;keys.set(key,(keys.get(key)||0)+1);}
    return report.rows.flatMap(r=>{
        const key=r?.kind+'/'+r?.chain,dex=['dex_liquidity','dex_swaps'].includes(r?.kind);
        if(keys.get(key)!==1||!Object.hasOwn(names,r?.kind)||!chains.includes(r.chain)||r.unit!==(dex?'pool_blocks':'blocks')||!Number.isSafeInteger(r.members)||r.members<1||(!dex&&r.members!==1)||! /^[0-9a-f]{64}$/.test(r.scope_id||'')||!r.windows)return [];
        const values=Object.fromEntries(['7d','30d'].map(p=>{const x=r.windows[p];return [p,historicalCountPair(x?.covered,x?.requested)];}));
        const history=new Map();for(const h of arr(r.history_30d)){
            const t=Date.parse(h?.observed_at), day=activityDay(h?.day),pair=historicalCountPair(h?.covered,h?.requested);
            if(!Number.isFinite(t)||day===null||t>stamp||new Date(t).toISOString().slice(0,10)!==h.day||day<activityDay(new Date(stamp).toISOString().slice(0,10))-29*86400000||!pair)continue;
            if(history.has(h.day)){history.set(h.day,null);continue;}history.set(h.day,{day:h.day,pct:pair.pct});
        }
        const name=chain(r.chain)+' · '+names[r.kind];
        const note=dex?r.members+' supported pools; all retained scan windows, not just displayed windows.':r.kind==='bridge'?'Pinned bridge contract event scans, not verified deliveries.':'Treasury share-owner ERC-4626 events only, not cash flow or cost basis.';
        return [{name,unit:dex?'pool-blocks':'blocks',values,note,history:[...history.values()].filter(Boolean).sort((a,b)=>a.day.localeCompare(b.day))}];
    });
}
function specializedCoverageTrends(snapshot){
    const rows=specializedCoverageRows(snapshot).filter(r=>r.history.length);
    if(!rows.length)return '<p class="sub">No specialized scan coverage history published yet. Upgrade Monitor to v0.7.145 or later.</p>';
    return researchDetails('sources/specialized-coverage-trends','Specialized scan coverage trends · 30 observed dates',()=>'<p class="sub">Latest observation per date of the moving 30-day target. Registry changes reset the series. Changes are not a recovery throughput rate or estimated completion date. Targets can include blocks before deployment.</p>'+chartGroup(...rows.map(r=>chart(r.name,r.history,'pct',v=>fmt(v,4)+'%',null,86400000,false,100))));
}
function historicalCompletionOther(snapshot,archive){
    const ag=snapshot?.aggregates||{},rows=[],pair=historicalCountPair,add=(category,name,unit,value,note)=>rows.push({category,name,unit,value,note});
    for(const r of historicalHourSeries(snapshot)){
        const w=historicalHourWindow(r,168);add('Hourly observations',r.name,'hours · 7D',w?pair(w.observed,w.expected):null,'Comparable completed hourly buckets; see detailed gaps below.');
    }
    for(const c of ['arbitrum','polygon']){
        const r=ag.legacy_nfts?.multichain_claims?.chains?.[c];add('Legacy NFT recovery',chain(c)+' redemption-era claims','blocks',pair(r?.redemption_era_covered_blocks,r?.redemption_era_requested_blocks),'Indexed search range, not NFT claim completeness.');
    }
    for(const c of ['arbitrum','base','polygon','megaeth']){
        const hits=arr(ag.governance_coverage?.chains).filter(r=>r?.chain===c),r=hits.length===1?hits[0]:null;
        add('Governance',chain(c)+' controller indexes','controllers',pair(r?.complete_indexes,r?.controllers),'Configured / discovered controllers only.');
    }
    for(const [key,name] of [['dex_event_history','DEX liquidity events'],['dex_swap_history','DEX swaps & fees']]){
        const h=ag[key],pools=arr(h?.pools),ids=pools.map(r=>r?.chain+'/'+addressKey(r?.address));
        const valid=h?.schema===1&&pools.length&&new Set(ids).size===pools.length&&pools.every(r=>r?.chain&&addressKey(r.address)&&Array.isArray(r.windows));
        add('Liquidity event recovery',name,'supported pools',valid?pair(pools.filter(r=>r.windows.length>0).length,pools.length):null,'Pools with a published scan window, not complete historical spans.');
    }
    const e=ag.settlement_events,ev=arr(e?.rows),evKeys=ev.map(r=>r?.chain+'/'+r?.vault);
    add('Vault event recovery','Independent settlement events','configured vaults',e?.schema===1&&e.observed_at===snapshot?.observed_at&&ev.length&&new Set(evKeys).size===ev.length?pair(ev.filter(r=>r.status==='observed_window'&&r.window).length,ev.length):null,'Vaults with any retained event window; unsupported vaults remain in denominator.');
    const end=Date.parse(snapshot?.observed_at),scans=arr(archive?.intervals).filter(r=>['dao','treasury','operating'].includes(r?.role)||['DAO treasury','Operating wallet'].includes(r?.source_label));
    // Use only recorded intervals from the loaded archive; do not imply days or lifetime coverage.
    const byKey=new Map();for(const r of scans){const lo=Date.parse(r.before_utc),hi=Date.parse(r.after_utc),wallet=addressKey(r.wallet);if(!wallet||!r.chain||!Number.isFinite(end)||!Number.isFinite(lo)||!Number.isFinite(hi)||lo>hi||hi>end)continue;const k=JSON.stringify([r.chain,wallet,lo,hi]),ok=r.incoming_complete===true&&r.outgoing_complete===true;byKey.set(k,byKey.has(k)?byKey.get(k)&&ok:ok);}
    add('Treasury transactions','Wallet transfers / swap discovery','recorded intervals',archive?.schema===1?pair([...byKey.values()].filter(Boolean).length,byKey.size):null,'Both directions marked complete in loaded '+(archive?.archive_month&&/^\d{4}-\d{2}$/.test(archive.archive_month)?archive.archive_month:'recent')+' archive only; gaps and swap attribution remain unknown.');
    // No reliable requested-range denominator for these categories in the public schema.
    for(const [category,name,note] of [['Supply events','Independent mint/burn and bridge history','See separate independent event indexing and specialized bridge scans where exported; no global issuance completeness.'],['Legacy NFT recovery','NFT identity / burn history','Identity and burn recovery have different scopes; no comparable total.'],['Vault event recovery','Withdrawal requests and protocol vault flows','Withdrawal request history has no reliable common historical target; see specialized gUSDm owner-flow coverage above when exported.'],['Treasury transactions','Verified swap and cost-basis history','No complete lifetime transaction denominator; see Treasury → Swaps.'],['Governance','Forum, Snapshot and contest history','Provider catalogue/retained records are not a complete historical universe.'],['Market depth','CEX orderbooks and DEX historical ticks','Past snapshots cannot be inferred from current orderbooks.']])add(category,name,'—',null,note);
    return rows;
}
function historicalCompletionCell(w){
    if(!w)return '<span class="muted">—</span>';
    const label=w.covered>0&&w.pct<.0001?'<0.0001%':w.covered<w.requested&&w.pct>=99.995?'>99.99%':(w.pct>0&&w.pct<.01?w.pct.toFixed(4):w.pct.toFixed(2))+'%';
    return '<div class="history-completion-cell"><strong>'+esc(label)+'</strong><progress max="'+w.requested+'" value="'+w.covered+'" aria-label="'+esc(label+' covered')+'"></progress><small>'+esc(fmt(w.covered,0)+' / '+fmt(w.requested,0))+'</small></div>';
}
function dexRecoveryRows(snapshot){
    const end=Date.parse(snapshot?.observed_at),rows=[];
    if(!Number.isFinite(end))return rows;
    const keys=['windows','pool_blocks','historical_blocks','forward_blocks','seed_blocks','scan_ms'];
    for(const [key,label] of [['dex_event_history','Liquidity'],['dex_swap_history','Swaps']]){
        const report=snapshot?.aggregates?.[key]?.recovery;
        if(report?.schema!==1||Date.parse(report.observed_at)!==end)continue;
        const days=arr(report.days),counts=new Map();
        for(const r of days){const k=r?.chain+'/'+r?.day;counts.set(k,(counts.get(k)||0)+1);}
        for(const c of ['arbitrum','base','polygon','megaeth']){
            const valid=days.filter(r=>{
                if(r?.chain!==c||typeof r.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(r.day)||counts.get(c+'/'+r.day)!==1)return false;
                const t=Date.parse(r.day+'T00:00:00Z');
                return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===r.day&&t<=end&&t+86400000>end-7*86400000&&keys.every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)&&r.windows>0&&r.pool_blocks>=r.windows&&r.pool_blocks===r.historical_blocks+r.forward_blocks+r.seed_blocks;
            }).sort((a,b)=>a.day.localeCompare(b.day));
            if(!valid.length)continue;
            const totals=Object.fromEntries(keys.map(k=>[k,valid.reduce((sum,r)=>sum+r[k],0)]));
            if(!keys.every(k=>Number.isSafeInteger(totals[k])))continue;
            rows.push({name:chain(c)+' · '+label,days:valid,totals});
        }
    }
    return rows;
}
function dexRecoveryProductivity(snapshot){
    const rows=dexRecoveryRows(snapshot);
    if(!rows.length)return '<p class="sub">No DEX recovery productivity observations published yet (Monitor v0.7.148 or later). Older retained windows are not counted as new recovery.</p>';
    return researchDetails('sources/dex-recovery-productivity','DEX recovery productivity · last 7 days',()=>
        '<p class="sub">Newly retained qualifying pool-blocks, grouped by the date of recovery, not event date. Historical = backward extension and internal gap repair; forward and initial seed scans are separate. Missing days are unknown. Scan time excludes identity, pricing and other worker overhead; not wall-clock throughput or a completion estimate.</p>'+
        table(['Network / category','Observed dates','Windows','Historical blocks','Forward blocks','Seed blocks','Scan time'],rows,r=>[esc(r.name),fmt(r.days.length,0),fmt(r.totals.windows,0),fmt(r.totals.historical_blocks,0),fmt(r.totals.forward_blocks,0),fmt(r.totals.seed_blocks,0),fmt(r.totals.scan_ms/60000,1)+' min'])+
        chartGroup(...rows.map(r=>chart(r.name+' · historical pool-blocks',r.days.map(d=>({day:d.day,value:d.historical_blocks})), 'value',v=>fmt(v,0),null,86400000,false))));
}
function historicalCompletionPanel(){
    const rows=historicalCompletionRows(data),other=historicalCompletionOther(data,dailyGovernance),groups=[...new Set(rows.map(r=>r.category))];
    return panel('Historical retrieval statistics','Published snapshot · '+dt(data.observed_at)+' · Percentages use explicit dataset-specific targets. No combined score.',
        '<p class="sub">All networks. Daily stocks include the snapshot date; completed daily flows exclude it. A dash means not exported, not comparable or no defensible denominator. 0% means a known target with no qualifying observations. 100% indexed is not proof of financial completeness.</p>'+
        groups.map(g=>'<h3>'+esc(g)+'</h3>'+table(['Dataset','Unit','7D','30D','365D','All target','Scope'],rows.filter(r=>r.category===g),r=>[esc(r.name),esc(r.unit),...completionPeriods.map(p=>historicalCompletionCell(r.values[p])),esc(r.note)])).join('')+
        specializedCoverageTrends(data)+dexRecoveryProductivity(data)+
        '<h3>Other recovery targets &amp; hourly observations</h3>'+table(['Category','Dataset','Unit / target','Coverage','Scope'],other,r=>[esc(r.category),esc(r.name),esc(r.unit),historicalCompletionCell(r.value),esc(r.note)])+
        '<p class="sub">These statistics reflect the last published data, not a live view of local SQLite databases. Worker outcomes are under Collection; detailed block ranges and missing hours are below. All target means the source-defined requested range, never assumed protocol lifetime.</p>');
}

function historicalCoverageDashboard(){return historicalCompletionPanel()+researchDetails('sources/history-recovery','Recovery progress and indexes',()=>recoveryProgressPanel()+historicalIndexPanel())+researchDetails('sources/history-hourly','Hourly historical coverage',()=>historicalHourlyPanel())+researchDetails('sources/history-other','Other and independent historical evidence',()=>historicalOtherPanel()+historicalIndependentPanel());}
function recoverySchedulingPanel(rows,incomplete,names){
    const labels={review_lock_contention:'Review lock contention',review_failures:'Review failures',review_runtime:'Review runtime',review_consecutive_lock_skips:'Review consecutive lock skips'}, statuses={on_demand:'On demand',insufficient_evidence:'Insufficient evidence',no_flag:'No threshold crossed',review:'Review recommended'};
    const valid=v=>Number.isSafeInteger(v)&&v>=0, minute=v=>valid(v)?fmt(v/60,1)+' min':'—';
    const selected=rows.filter(r=>r.worker!=='publication'&&r.scheduling&&typeof r.scheduling==='object');
    if(!selected.length)return '';
    return '<details class="holdings-detail" data-pref="sources/recovery-scheduling"><summary>Scheduling review · seven-day journal evidence</summary>'+table(['Worker','Finished attempts','Success samples','Lock skipped','Consecutive skips','Failed','Success p90','Reference budget','Review'],selected,r=>{const s=r.scheduling,ok=!incomplete&&['finished_7d','success_samples_7d','skipped_lock_7d','failed_7d'].every(k=>valid(s[k]))&&s.success_samples_7d+s.skipped_lock_7d+s.failed_7d===s.finished_7d;const flags=arr(s.signals).filter(k=>Object.hasOwn(labels,k)).map(k=>labels[k]);return [esc(names[r.worker]),ok?fmt(s.finished_7d,0):'—',ok?fmt(s.success_samples_7d,0):'—',ok?fmt(s.skipped_lock_7d,0):'—',ok&&valid(s.consecutive_lock_skips)?fmt(s.consecutive_lock_skips,0):'—',ok?fmt(s.failed_7d,0):'—',ok&&s.success_samples_7d>0?minute(s.success_p90_seconds):'—',minute(s.reference_budget_seconds),esc(!ok?'Insufficient evidence':flags.length?flags.join(' · '):s.finished_7d<4?'Insufficient evidence':statuses[s.status]||'Unknown')];})+'<p class="sub">Advisory only: at least four finished attempts, 25% lock skips or failures, or success p90 at least 80% of the reference budget with four successes. Hourly budget is 30 minutes until the first shared recovery slot, not a timeout. Three consecutive lock skips also trigger review. No cron edits are made.</p></details>';
}
function workerScanProgressPanel(rows,names){
    const details=rows.flatMap(w=>arr(w.scan_progress?.rows).filter(r=>w.scan_progress?.status==='coverage_observed'&&['arbitrum','base','polygon','megaeth'].includes(r?.chain)&&['blocks','pool_blocks'].includes(r.unit)).map(r=>({w,r})));
    const cell=(r,p)=>{const x=historicalCountPair(r.windows?.[p]?.covered,r.windows?.[p]?.requested);return x?esc(fmt(x.covered,0)+' / '+fmt(x.requested,0)+' · '+fmt(x.pct,2)+'%'):'—';};
    return panel('Historical recovery coverage','Moving scan targets; not per-run throughput or completion forecasts.',(details.length?table(['Worker','Network','Unit','7-day coverage','30-day coverage'],details,({w,r})=>[esc(names[w.worker]),esc(chain(r.chain)),esc(r.unit.replace('_',' ')),cell(r,'7d'),cell(r,'30d')]):'<p class="sub">No associated scan coverage in this report.</p>')+'<p class="sub">Other workers: '+esc(rows.filter(w=>!details.some(x=>x.w===w)).map(w=>names[w.worker]).join(', ')||'None')+'. No associated coverage is not zero recovery.</p>');
}
function recoveryChainWorkerPanel(p){
    const names={development_fees:'Development fees',delisting_rpc_recovery:'Delisting outflows'};
    const outcomes={success:'Success',failed:'Failed',skipped_lock:'Lock skipped',unfinished:'Unfinished',not_observed:'Not observed'};
    const candidates=arr(p?.chain_workers).filter(r=>r&&Object.hasOwn(names,r.worker)&&['arbitrum','base','polygon','megaeth'].includes(r.chain));
    const rows=candidates.filter(r=>candidates.filter(q=>q.worker===r.worker&&q.chain===r.chain).length===1);
    return panel('Network-specific worker health','Only explicitly recorded network identities; older journal records are not reassigned.',rows.length?table(['Worker','Network','Attempts · 24h','Latest outcome','Last success'],rows,r=>[esc(names[r.worker]),esc(chain(r.chain)),Number.isSafeInteger(r.attempts_24h)&&r.attempts_24h>=0?fmt(r.attempts_24h,0):'—',esc(outcomes[r.latest_status]||'Unknown'),esc(dt(r.last_success_at))]):'<p class="sub">No network-specific worker observations.</p>');
}
function recoveryThroughputPanel(p){
    const report=p?.shared_index_throughput, hours=report?.elapsed_hours;
    const valid=v=>Number.isSafeInteger(v)&&v>=0;
    const rows=typeof hours==='number'&&Number.isFinite(hours)&&hours>0?arr(report.rows).filter(r=>r&&['arbitrum','base','polygon','megaeth'].includes(r.chain)&&valid(r.added_blocks)&&valid(r.lost_blocks)):[];
    const unique=rows.filter(r=>rows.filter(q=>q.chain===r.chain).length===1);
    return panel('Historical recovery throughput','Fixed previous shared-index target; snapshot interval rate, not per-worker output.',unique.length?'<p class="sub">Elapsed snapshot interval: '+esc(fmt(hours,2))+' h.</p>'+table(['Network','Added blocks','Lost blocks','Net blocks / hour','Remaining fixed-target blocks'],unique,r=>[esc(chain(r.chain)),fmt(r.added_blocks,0),fmt(r.lost_blocks,0),Number.isFinite((r.added_blocks-r.lost_blocks)/hours)?fmt((r.added_blocks-r.lost_blocks)/hours,1):'—',valid(r.remaining_fixed_blocks)?fmt(r.remaining_fixed_blocks,0):'—']):'<p class="sub">No comparable fixed-target recovery observations.</p>');
}
function recoveryAdvancementPanel(p){
    const review=p?.shared_index_review, report=p?.shared_index_throughput;
    const chains=[...new Set(arr(review?.chains).filter(c=>['arbitrum','base','polygon','megaeth'].includes(c)&&arr(report?.rows).some(r=>r?.chain===c&&r.added_blocks===0&&Number.isSafeInteger(r.remaining_fixed_blocks)&&r.remaining_fixed_blocks>0)))];
    const observed=Array.isArray(review?.chains)&&typeof report?.elapsed_hours==='number'&&Number.isFinite(report.elapsed_hours)&&report.elapsed_hours>0&&arr(report.rows).length>0;
    return panel('Recovery advancement review','A successful history attempt with no newly covered blocks inside an incomplete previous target warrants investigation; not proof of a stalled worker.',chains.length?table(['Network','Review'],chains,c=>[esc(chain(c)),'No advancement in incomplete fixed target']):'<p class="sub">'+(observed?'No qualifying review signal published; not proof of complete recovery.':'Insufficient comparable recovery evidence.')+'</p>');
}
function recoveryDevelopmentPanel(p){
    const candidates=arr(p?.development_fee_review?.rows);
    const rows=['arbitrum','polygon'].map(c=>{const hits=candidates.filter(r=>r?.chain===c);return hits.length===1?hits[0]:{chain:c};});
    return panel('Development fee discovery recovery','Explicit historical DAI discovery targets, not complete development expenditure or payroll.',table(['Network','Reviewed / requested blocks','Coverage','Remaining blocks','Net reviewed change'],rows,r=>{const n=['observed','compared'].includes(r.status)&&Number.isSafeInteger(r.reviewed_blocks)&&Number.isSafeInteger(r.requested_blocks)?historicalCountPair(r.reviewed_blocks,r.requested_blocks):null;return [esc(chain(r.chain)),n?fmt(n.covered,0)+' / '+fmt(n.requested,0):'—',n?fmt(n.pct,2)+'%':'—',n?fmt(n.missing,0):'—',n&&r.status==='compared'&&Number.isSafeInteger(r.net_reviewed_blocks)&&Math.abs(r.net_reviewed_blocks)<=n.requested?fmt(r.net_reviewed_blocks,0):'—'];}));
}
function claimOracleSummary(r){
    const a=r?.oracle_attempted,b=r?.oracle_stored,q=r?.oracle_rejection_counts;
    const labels={rpc_unavailable:'RPC unavailable',receipt_pin_mismatch:'Receipt pin mismatch',invalid_feed_identity:'Invalid feed identity',invalid_round:'Invalid round',stale_round:'Round older than one hour'};
    if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||b<0||b>a||a>1||!q||typeof q!=='object'||Array.isArray(q))return '—';
    const pairs=Object.entries(q);if(!pairs.every(([k,v])=>Object.hasOwn(labels,k)&&Number.isSafeInteger(v)&&v>=0)||pairs.reduce((n,[,v])=>n+v,0)!==a-b)return '—';
    return fmt(b,0)+' / '+fmt(a,0)+(a>b?' · '+esc(pairs.filter(([,v])=>v).map(([k,v])=>labels[k]+': '+fmt(v,0)).join(' · ')):'');
}
function claimPriceRecoveryPanel(p){
    const candidates=arr(p?.claim_price_runs?.rows), rows=['arbitrum','polygon'].map(c=>{const hits=candidates.filter(r=>r?.chain===c);return hits.length===1?hits[0]:{chain:c};});
    return panel('Historical claim price recovery','Last completed local recovery only; not evidence of failed or interrupted runs. Stored counts refer to requested keys; chart-seeded keys are additional previously empty cache entries. CoinGecko Demo access is limited to 365 days. Exact receipt-block Chainlink rounds are a separate fallback in alternating hourly slots when archive RPC is configured; market request counts exclude oracle attempts.',table(['Network','Status','Completed','Attempted','Stored','Providers','Chart-seeded keys','Oracle stored / attempted','Covered / total timestamps','Missing','Budget reached','Quote rejections'],rows,r=>{const valid=r.status==='completed_observed'&&typeof r.completed_at==='string'&&Number.isFinite(Date.parse(r.completed_at))&&['attempted','stored','total_timestamps','missing_timestamps'].every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)&&r.stored<=r.attempted&&r.missing_timestamps<=r.total_timestamps&&typeof r.time_budget_reached==='boolean';return [esc(chain(r.chain)),valid?'Completed':r.status==='invalid_or_unavailable'?'Unavailable':'Not observed',valid?esc(dt(r.completed_at)):'—',valid?fmt(r.attempted,0):'—',valid?fmt(r.stored,0):'—',valid?historicalProviderSummary(r.provider_requests,r.attempted):'—',valid&&Number.isSafeInteger(r.chart_seeded_keys)&&r.chart_seeded_keys>=0?fmt(r.chart_seeded_keys,0):'—',valid?claimOracleSummary(r):'—',valid?fmt(r.total_timestamps-r.missing_timestamps,0)+' / '+fmt(r.total_timestamps,0):'—',valid?fmt(r.missing_timestamps,0):'—',valid?yes(r.time_budget_reached):'—',valid?quoteRejectionSummary(r.rejection_counts,r.attempted-r.stored):'—'];}));
}
function recoveryWorkerPanel(){
    const p=a().recovery_health;
    if(p?.schema!==1)return panel('Recovery workers','Observed local wrapper outcomes.','<p class="sub">No worker report in this snapshot. Update Monitor and publish fresh metrics.</p>');
    const names={hourly:'Hourly collection',revenue:'Independent revenue',revenue_enrichment:'Collateral enrichment',vault_boundaries:'Vault boundaries',history:'General history',dex_liquidity:'DEX liquidity',dex_swaps:'DEX swaps and fees',withdrawals:'Vault withdrawals',nft_identity:'NFT identity',nft_claims:'NFT claims',vault_flows:'Protocol vault flows',vault_investment:'Vault reconciliation',publication:'On-demand publication',development_fees:'Development fees',cex_depth_samples:'CEX depth samples',delisting_rpc_recovery:'Delisting outflows',delisting_dex_baseline:'Delisting DEX baseline',dex_fees:'DEX fee recovery',capital_migration:'Capital migration',financial_refresh:'Financial refresh',settlement_events:'Settlement events'};
    const outcomes={success:'Success',failed:'Failed',skipped_lock:'Lock skipped',unfinished:'Unfinished',not_observed:'Not observed'};
    const cadence={recent_attempt:'Recent attempt',delayed_attempt:'Delayed attempt',not_observed:'Not observed',on_demand:'On demand'};
    const valid=v=>Number.isSafeInteger(v)&&v>=0;
    const rows=arr(p.workers).filter(r=>r&&Object.hasOwn(names,r.worker));
    const unique=new Set(rows.map(r=>r.worker));
    const registryOk=(rows.length===13&&Object.keys(names).slice(0,13).every(k=>unique.has(k))||rows.length===21&&Object.keys(names).every(k=>unique.has(k)))&&unique.size===rows.length&&arr(p.workers).length===rows.length;
    const available=p.directory_status==='available'&&registryOk;
    const countsOk=available&&rows.every(r=>valid(r.attempts_24h)&&['success','failed','skipped_lock','unfinished'].every(k=>valid(r.outcomes_24h?.[k]))&&['success','failed','skipped_lock','unfinished'].reduce((n,k)=>n+r.outcomes_24h[k],0)===r.attempts_24h);
    const incomplete=!available||p.unreadable_journals!==0||p.omitted_journals!==0||!countsOk;
    const scheduled=rows.filter(r=>valid(r.reference_attempts_24h)&&r.reference_attempts_24h>0);
    const reference=scheduled.reduce((n,r)=>n+r.reference_attempts_24h,0);
    const total=countsOk?scheduled.reduce((n,r)=>n+r.attempts_24h,0):null;
    const count=k=>countsOk?rows.reduce((n,r)=>n+r.outcomes_24h[k],0):null;
    const elapsed=v=>valid(v)?fmt(v/60,1)+' min':'—';
    const age=v=>valid(v)?fmt(v/3600,1)+' h':'—';
    return panel('Recovery workers','Seven-day retained wrapper observations; reference cadence is the example schedule, not the installed crontab.',
        '<p class="sub">Report built '+esc(dt(p.observed_at))+' · '+(incomplete?'Incomplete journal evidence':'Recent journals inspected')+' · '+esc(fmt(p.unreadable_journals,0))+' unreadable · '+esc(fmt(p.omitted_journals,0))+' omitted</p>'+
        kpis(kpi('Registered workers',registryOk?fmt(rows.length,0):'—','Recognized report registry'),kpi('Observed workers',available?fmt(rows.filter(r=>r.latest_status!=='not_observed').length,0):'—','Retained journals'),kpi('Scheduled worker attempts',total===null?'—':fmt(total,0)+' / '+fmt(reference,0),'Workers with reference cadence · rolling 24h'),kpi('Successful attempts',fmt(count('success'),0),'All workers · 24h'),kpi('Failed attempts',fmt(count('failed'),0),'All workers · 24h'),kpi('Lock-skipped attempts',fmt(count('skipped_lock'),0),'All workers · 24h'))+
        table(['Worker','Reference interval','Attempts / reference (24h)','OK / Failed / Locked / Unfinished','Latest attempt','Cadence at report','Latest started','Last success','Success age at report','Latest elapsed'],rows,r=>[esc(names[r.worker]),r.reference_interval_hours==null?'On demand':esc(fmt(r.reference_interval_hours,0)+' h'),countsOk?esc(fmt(r.attempts_24h,0)+(valid(r.reference_attempts_24h)?' / '+fmt(r.reference_attempts_24h,0):'')):'—',countsOk?esc(['success','failed','skipped_lock','unfinished'].map(k=>fmt(r.outcomes_24h[k],0)).join(' / ')):'—',esc((outcomes[r.latest_status]||'Unknown')+(r.latest_status==='unfinished'&&r.unfinished_over_reference_budget===true?' · Over reference budget':'')),esc(cadence[r.cadence]||'Unknown'),esc(dt(r.latest_started_at)),esc(dt(r.last_success_at)),esc(age(r.last_success_age_seconds)),esc(elapsed(r.latest_elapsed_seconds))])+
        recoverySchedulingPanel(rows,incomplete,names)+workerScanProgressPanel(rows,names)+
        '<p class="sub">An unfinished hourly attempt is expected during its own dashboard build; its final outcome appears on a later build. Unfinished may also mean interrupted. An absent journal is not proof of a missed cron invocation. Successful attempts do not establish recovered blocks or financial completeness. See <a href="#sources/history">Historical coverage</a> for data gaps.</p>');
}
function collectionRuntimePanel(){
    const p=a().collection_runtime;
    if(p?.schema!==1)return panel('Collector runtime','Per-task timings from Monitor v0.7.09+.','<p class="sub">No runtime profile in this snapshot. Update Monitor and publish a fresh collection.</p>');
    const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
    const duration=v=>valid(v)?fmt(v,2)+' s':'—';
    const tasks=arr(p.tasks).filter(r=>r&&typeof r.task==='string'&&valid(r.elapsed_seconds)).sort((a,b)=>b.elapsed_seconds-a.elapsed_seconds);
    const counters=Object.entries(p.counters||{}).filter(([,r])=>r&&Number.isSafeInteger(r.calls)&&r.calls>=0).map(([name,r])=>({name,...r}));
    return panel('Collector runtime','Current raw snapshot profile, not full hourly job duration.',
        kpis(kpi('Collector elapsed',duration(p.elapsed_seconds),'Task timings overlap'),kpi('Profiled tasks',fmt(tasks.length,0),'Returned does not imply full coverage'),kpi('Pinned read cache hits',fmt(p.counters?.pinned_cache_hit?.calls,0),'Identical successful reads within one snapshot'))+
        table(['Task','Start offset','Elapsed','Status'],tasks,r=>[esc(r.task),duration(r.start_seconds),duration(r.elapsed_seconds),esc(r.status)])+
        table(['Transport counter','Calls','Errors','Cumulative time'],counters,r=>[esc(r.name),fmt(r.calls,0),fmt(r.errors,0),duration(r.seconds)])+
        '<p class="sub">RPC calls are also counted as HTTP calls. Cumulative durations overlap; transport helpers do not include every external request. Full hourly stage timings (history, audit, backup and publication) remain local: <code>python3 src/runtime_status.py</code>.</p>');
}
function publicationTransferPanel(){
    const disk=diskCacheDiagnostics(),parts=metricsPartCacheDiagnostics(),r=renderTimingSummary(),t=publicationTransferStats(),size=v=>v===null?'—':fmt(v/1000000,2)+' MB';
    return panel('Publication transfer diagnostics','Logical JSON remains checksum verified; immutable gzip chunks are reused by the browser. Resource Timing transfer sizes may be zero for cached responses. Compressed payload counts are not total HTTP wire bytes.',kpis(kpi('Logical publication',size(t.logical||null)),kpi('Unique compressed chunks',size(t.compressed),t.chunks+' chunks'),kpi('Resource Timing transfer',size(t.resourceTransfer),t.requests+' recorded requests'),kpi('Compressed responses',size(t.networkBytes)),kpi('Verified disk reuse',size(t.cacheBytes)),kpi('Decoded logical data',size(t.logicalBytes)),kpi('Raw fallbacks',fmt(t.rawFallbacks,0)),kpi('Worker chunks decoded',fmt(t.workerChunks,0)),kpi('Verified cache hits',fmt(disk.hits,0),disk.misses+' misses · '+disk.invalid+' invalid entries'),kpi('Verified metric fragments',fmt(parts.entries,0),size(parts.bytes)+' · '+fmt(parts.evictions,0)+' evictions'),kpi('Metric fragment reuse',fmt(parts.hits,0),fmt(parts.residentHits,0)+' protected from eviction · '+fmt(parts.misses,0)+' loads'),kpi('Pending cache writes',fmt(disk.pending,0),size(disk.pendingBytes)+(disk.disabled?' · timed out / disabled':'')),kpi('Logical text cache',size(publicTextCacheBytes()),publicResponseCache.size+' entries · conservative string estimate'),kpi('Previous render',r.last===null?'—':fmt(r.last,1)+' ms','Synchronous DOM work; excludes paint'),kpi('Median render',r.median===null?'—':fmt(r.median,1)+' ms',r.count+' recent renders in this tab')));
}
function validPoolUniverseComparison(p){
    const validIds=v=>Array.isArray(v)&&v.every(k=>typeof k==='string'&&/^(arbitrum|base|polygon|megaeth|apechain)\/0x[0-9a-f]{40}$/.test(k))&&new Set(v).size===v.length;
    const validCount=v=>Number.isSafeInteger(v)&&v>0;
    return !(p?.status!=='compared'||!validIds(p.added)||!validIds(p.missing)||!validCount(p.before_count)||!validCount(p.after_count)||p.missing.length>p.before_count||p.added.length>p.after_count||p.added.some(k=>p.missing.includes(k))||p.before_count-p.missing.length!==p.after_count-p.added.length||!(Date.parse(p.after)>Date.parse(p.before)));
}
function poolUniversePanel(p){
    const title='Reported DEX pool universe changes', scope='Successive reported quote-custody observations only. Missing pools are not proof of closure or zero balances.';
    if(!validPoolUniverseComparison(p))return panel(title,scope,'<p class="sub">No comparable pool universe observations.</p>');
    const rows=[...p.added.map(id=>({id,status:'Added'})),...p.missing.map(id=>({id,status:'Missing'}))];
    return panel(title,scope,'<p class="sub">'+esc(dt(p.before))+' → '+esc(dt(p.after))+'</p>'+kpis(kpi('Previous pools',fmt(p.before_count,0)),kpi('Current pools',fmt(p.after_count,0)),kpi('Added',fmt(p.added.length,0)),kpi('Missing',fmt(p.missing.length,0)))+(rows.length?table(['Network','Pool address','Change'],rows,r=>[esc(chain(r.id.split('/')[0])),esc(r.id.split('/')[1]),esc(r.status)]):'<p class="sub">No identity changes observed.</p>'));
}
function poolUniverseHistoryPanel(history){
    const rows=arr(history).filter(p=>validPoolUniverseComparison(p)&&(p.added.length||p.missing.length)).sort((a,b)=>Date.parse(b.after)-Date.parse(a.after));
    const unique=[...new Map(rows.map(p=>[Date.parse(p.after),p])).values()].slice(0,180);
    return panel('Retained pool discovery changes','Up to 180 observed changes; not a continuous audit. Missing identities are not confirmed closures.',unique.length?table(['Previous observation','Current observation','Previous pools','Current pools','Added identities','Missing identities'],unique,p=>[esc(dt(p.before)),esc(dt(p.after)),fmt(p.before_count,0),fmt(p.after_count,0),esc(p.added.join(', ')||'—'),esc(p.missing.join(', ')||'—')]):'<p class="sub">No retained pool discovery changes available.</p>');
}
// Independent, passive benchmark. Never combine book API time with EVM block spacing.
const networkExperimentNames={arbitrum:'Arbitrum',base:'Base',hyperevm:'HyperEVM',sonic:'Sonic',megaeth:'MegaETH',hypercore:'HyperCore',lighter:'Lighter (shared public API)',extended:'Extended',nado:'Nado',aster:'Aster',atlas:'ATLAS'};
const networkExperimentEvm=['arbitrum','base','hyperevm','sonic','megaeth'];
let networkExperimentPeriod='1h',networkExperimentChoice='base',networkExperimentMetric='rpc_ms';
const networkExperimentMetrics={rpc_ms:'RPC read response',block_ms:'Standard block spacing',head_age_ms:'Head age',api_ms:'Public BTC book response',book_age_ms:'Book timestamp age',ws_first_ms:'WS first BTC book update',ws_gap_ms:'WS observed update interval',ws_age_ms:'WS book timestamp age',mini_spacing_ms:'Mini-block source timestamp spacing',mini_arrival_ms:'Mini-block local arrival spacing',mini_first_ms:'Mini-block first update',mini_age_ms:'Mini-block timestamp age'};
const networkExperimentValue=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=86400000?v:null;
const networkExperimentFormat=v=>networkExperimentValue(v)===null?'—':fmt(v,v>=100?0:1)+' ms';
function networkExperimentEvidence(d=data){const e=d?.aggregates?.network_performance;if(e?.schema!==1||e.experiment!=='passive-network-read-v1'||e.interval_seconds!==300||e.block_span!==128||!Array.isArray(e.chains)||e.chains.length!==Object.keys(networkExperimentNames).length||new Set(e.chains).size!==e.chains.length||e.chains.some(c=>!Object.hasOwn(networkExperimentNames,c)))return null;return e;}
function activeOrderExperimentPanel(d=data,period='24h'){
    const raw=d?.aggregates?.order_confirmation,e=raw?.schema===1&&raw.experiment==='hypercore-testnet-alo-ws-v1'&&raw.environment==='testnet'&&raw.venue==='hypercore'?raw:null;
    const w=e?.windows?.[period],count=v=>Number.isSafeInteger(v)&&v>=0?fmt(v,0):'—',summary=(label,m)=>[esc(label),count(m?.n),networkExperimentFormat(m?.mean),networkExperimentFormat(m?.median),networkExperimentFormat(m?.p95)];
    const cutoff=Date.parse(e?.through),seconds=({'1h':3600,'24h':86400,'7d':604800,'30d':2592000,'90d':7776000})[period]||86400;
    const daily=arr(e?.daily).filter(r=>Number.isFinite(Date.parse(r?.day))&&Date.parse(r.day)<cutoff&&Date.parse(r.day)+86400000>cutoff-seconds*1000).slice(-90);
    const series=k=>daily.map(r=>({day:r.day,value:networkExperimentValue(r[k]?.median)}));
    const status=e?.status==='observed'?'Testnet observations retained':e?.status==='unavailable'?'Data unavailable':'Awaiting first manually executed testnet trial';
    return panel('Active order confirmation experiment · HyperCore TESTNET', 'Separate from passive API latency. One manually authorized BTC post-only order per trial; no mainnet orders or automatic five-minute submissions.',`<p class="sub">${esc(status)}${e?.through?' · through '+esc(dt(e.through)):''}</p>`+table(['Measurement','Valid trials','Mean','Median','P95'],[['Matched open-order account update',w?.confirm_ms],['WebSocket post response',w?.ack_ms]],r=>summary(...r))+table(['Attempted','Completed','Matched open updates','Rejected','Fill detected','Cleanup unresolved / unsafe'],[w||{}],r=>[count(r.attempted),count(r.completed),count(r.confirmed),count(r.rejected),count(r.filled),count(r.cleanup_pending)])+`<p class="sub">Time origin: local WebSocket send() completion. End: local receive of the matching BTC order update by client order ID (or exact response-linked exchange order ID). Acknowledgement is recorded independently. Only confirmed orders with verified no-fill cleanup enter confirmation latency statistics. Includes local client and transport latency; not wire-level timestamps, mainnet performance or trade fills. Testnet and mainnet must never be ranked together.</p>`+chartGroup(chart('Testnet daily median · account confirmation',series('confirm_ms'),'value',networkExperimentFormat,null,86400000),chart('Testnet daily median · post response',series('ack_ms'),'value',networkExperimentFormat,null,86400000))+`<p class="sub">Daily charts use calendar-day buckets, including the latest partial day; the selected summary period uses actual trial times. Empty days are unavailable. Only anonymized aggregate counts and timing statistics are published.</p>`);
}
let networkPeer='';
function networkMatchedDays(e,choice,peer,metric,stat,days){
    const end=Math.floor(Date.parse(e?.through)/86400000)*86400000,seen=new Map();
    if(!Number.isFinite(end)||![7,30,90].includes(days)||!['mean','median','p95'].includes(stat))return [];
    for(const r of arr(e?.matched_daily)){
        const t=Date.parse(r?.day),reverse=r?.right===choice&&r?.left===peer;
        if(!reverse&&!(r?.left===choice&&r?.right===peer))continue;
        if(!Number.isFinite(t)||t%86400000||t<end-days*86400000||t>=end)continue;
        const rawPair=r.metrics?.[metric];
        const filtered=e.spike_filter==='daily-upper-mad-v1'?r.filtered_metrics?.[metric]:undefined;
        const pair=filtered??rawPair;
        if(!Array.isArray(pair)||pair.length!==2||seen.has(t)){seen.set(t,null);continue;}
        const a=pair[reverse?1:0],b=pair[reverse?0:1];
        const left=networkExperimentValue(a?.[stat]),right=networkExperimentValue(b?.[stat]);
        if(!Number.isSafeInteger(a?.n)||a.n<1||a.n>288||a.n!==b?.n||left===null||right===null){seen.set(t,null);continue;}
        const removed=filtered?rawPair?.[0]?.n-a.n:0;
        if(!Number.isSafeInteger(removed)||removed<0||removed+a.n>288){seen.set(t,null);continue;}
        seen.set(t,{left,right,n:a.n,removed});
    }
    return Array.from({length:days},(_,i)=>{
        const t=end-(days-i)*86400000;
        return {day:new Date(t).toISOString().slice(0,10),...seen.get(t)};
    });
}
function networkPairChart(rows,names){
    const peak=Math.max(0.001,...rows.filter(r=>r.n).flatMap(r=>[r.left,r.right]));
    const x=i=>76+536*i/(rows.length-1),y=v=>178-150*v/peak;
    const axis=[0,.5,1].map(f=>`<line x1="76" x2="612" y1="${y(f*peak)}" y2="${y(f*peak)}" stroke="currentColor" opacity=".18"/><text x="69" y="${y(f*peak)+4}" text-anchor="end">${esc(fmt(f*peak,peak<10?2:1))}</text>`).join('');
    const marks=['left','right'].map((key,j)=>rows.map((r,i)=>{
        if(!r.n)return '';
        const xx=x(i),yy=y(r[key]),color=j?'#e69b36':'#29b3ac';
        const line=rows[i-1]?.n?`<line x1="${x(i-1)}" y1="${y(rows[i-1][key])}" x2="${xx}" y2="${yy}" stroke="${color}" stroke-width="2" ${j?'stroke-dasharray="5 3"':''}/>`:'';
        const title=esc(r.day+' · '+names[j]+' · '+r[key]+' ms · '+r.n+' shared slots');
        return line+(j?`<rect x="${xx-3}" y="${yy-3}" width="6" height="6" fill="${color}"><title>${title}</title></rect>`:`<circle cx="${xx}" cy="${yy}" r="4" fill="${color}"><title>${title}</title></circle>`);
    }).join('')).join('');
    const ticks=[0,Math.floor(rows.length/2),rows.length-1].map(i=>`<text x="${x(i)}" y="201" text-anchor="middle">${rows[i].day.slice(5)}</text>`).join('');
    return `<div class="network-pair"><svg viewBox="0 0 658 214" role="img" aria-label="${esc(names.join(' versus '))} in milliseconds by UTC day"><text x="12" y="14">ms</text>${axis}${marks}${ticks}</svg></div>`;
}
function networkPairPanel(e,choice,peers,metric,stat,days,label){
    if(!peers.length||!Array.isArray(e?.matched_daily))return '';
    const options=peers.map(id=>({id,rows:networkMatchedDays(e,choice,id,metric,stat,days)}));
    const {id,rows}=options.find(x=>x.id===networkPeer)||options.find(x=>x.rows.some(r=>r.n))||options[0];
    const names=[networkExperimentNames[choice],networkExperimentNames[id]];
    const count=rows.reduce((s,r)=>s+(r.n||0),0),removed=rows.reduce((sum,r)=>sum+(r.removed||0),0),valid=rows.filter(r=>r.n);
    const controls=`<div class="dashboard-filter-row"><label>Compare with <select id="networkPeer">${options.map(x=>`<option value="${x.id}"${x.id===id?' selected':''}>${esc(networkExperimentNames[x.id])}</option>`).join('')}</select></label></div>`;
    const body=count?`<p><b style="color:#29b3ac">●</b> ${esc(names[0])} &nbsp; <b style="color:#e69b36">■</b> ${esc(names[1])} · ${valid.length}/${days} days · ${fmt(count,0)} shared slots${removed?' · '+fmt(removed,0)+' spikes excluded':''}</p>`+
        networkPairChart(rows,names)+researchDetails('network-benchmarks/paired','Daily comparison and coverage',()=>table(['UTC date','Shared slots',...names.map(n=>esc(n)+' (ms)')],rows.slice().reverse(),r=>[r.day,r.n?r.n+' / 288':'—',...['left','right'].map(k=>r.n?fmt(r[k],3):'—')])):
        '<p class="sub">No shared samples in this range. Try another system or a longer range.</p>';
    return panel('Daily comparison · '+networkExperimentMetrics[metric]+' · '+label,'Both series use the same scale and only five-minute UTC slots with valid readings from both systems. Partial days are included. Gaps indicate no paired data.',controls+body);
}
let networkDailyRange='auto',networkDailyStat='mean';
function networkCalendarRows(e,days){
    const end=Math.floor(Date.parse(e?.through)/86400000)*86400000,seen=new Map();
    if(!Number.isFinite(end))return [];
    for(const r of arr(e?.daily)){
        const t=Date.parse(r?.day);
        if(!Number.isFinite(t)||t%86400000||t<end-days*86400000||t>=end)continue;
        const id=r.chain+'/'+t;
        seen.set(id,seen.has(id)?null:r);
    }
    return [...seen.values()].filter(Boolean).sort((a,b)=>Date.parse(a.day)-Date.parse(b.day));
}
function networkDailyValue(row,metric,stat,filter=false){
    const cleaned=filter?row.filtered_distribution?.[metric]:undefined;
    const dist=cleaned??row.distribution?.[metric];
    if(dist!==undefined&&(!Number.isSafeInteger(dist?.n)||dist.n<1||dist.n>288))return null;
    return networkExperimentValue(stat==='mean'&&!cleaned?row[metric]:dist?.[stat]);
}
function networkExperimentPanel(d=data){
    const e=networkExperimentEvidence(d),ids=Object.keys(networkExperimentNames),windows={'1h':12,'24h':288,'7d':2016,'30d':8640,'90d':25920},period=Object.hasOwn(windows,networkExperimentPeriod)?networkExperimentPeriod:'24h';
    const methodology=panel('Experiment: network and exchange infrastructure','Hypothesis: lower read latency and shorter block spacing may improve a two-transaction trading architecture when other delays are held equal.',`<p>Passive, read-only tests from a single monitoring host every five minutes. Each EVM sample checks chain identity, times one latest-block RPC request (including transport overhead), and estimates mean standard block spacing across 128 consecutive heights. Head age uses the local clock and whole-second block timestamps. The standard block measurements do not measure Flashblocks, mini-blocks, preconfirmation, finality, inclusion, oracle, keeper or gTrade execution latency. Native exchange samples time a public BTC order-book HTTP response, not the matching engine. Timestamp age is shown only when supported. Each measurement has different semantics; do not rank them together.</p><p>Mean, median and P95 summarize successful observations; failures and missed schedule slots remain visible. History is collected locally every five minutes and published with hourly metrics. Time buckets use UTC; displayed timestamps use your local time. No wallet, order submission, gas or API secret required. Location, endpoint load and transport influence results. No synthetic results are mixed into these measurements.</p><p>Active follow-up: measure completed submit write to matching private account-feed event, separately from synchronous acknowledgment. ${link('https://latency.perps.trading/#infrastructure','Reference methodology')}. Lighter Standard (free) and Premium require separate account tests; their public endpoint is shared. ATLAS public adapter pending. HyperCore public BTC l2Book is sampled for six seconds after subscribing; first-update delay excludes connection setup, and update intervals are arrival spacing of distinct timestamped snapshots, not native block time. Averages summarize per-window means, not individual messages. MegaETH mini-blocks have a separate public WebSocket sample (up to three seconds or 256 frames); source spacing uses consecutive heights and microsecond timestamps, while arrival spacing and freshness include transport and local clock effects. Active trials and other fast-block variants remain separate.</p>`);
    const controls=`<div class="dashboard-filter-row"><label>Summary period <select id="networkExperimentPeriod">${Object.keys(windows).map(x=>`<option value="${x}"${x===period?' selected':''}>${x}</option>`).join('')}</select></label></div>`;
    const available=arr(e?.windows?.[period]);
    function rows(group,metric){return group.map(c=>{const r=available.find(x=>x.chain===c),m=r?.[metric]||{},latest=arr(e?.latest).find(x=>x.chain===c),expected=windows[period];const count=x=>Number.isSafeInteger(x)&&x>=0&&x<=expected?x:null;return {c,expected,attempted:count(r?.attempted),ok:count(m.n),mean:networkExperimentValue(m.mean),median:networkExperimentValue(m.median),p95:networkExperimentValue(m.p95),latest};});}
    function summary(title,group,metric){return panel(title,'Valid samples only. Expected slots include missed collections. Failure and absence are distinct.',table(['System','Mean','Median','P95','Valid / attempted / expected','Latest status'],rows(group,metric),r=>[esc(networkExperimentNames[r.c]),networkExperimentFormat(r.mean),networkExperimentFormat(r.median),networkExperimentFormat(r.p95),`${r.ok??'—'} / ${r.attempted??'—'} / ${r.expected}`,esc(r.c==='atlas'?'Adapter pending':r.latest?.status==='observed'?'Observed':r.latest?.status==='partial'?'Partial':r.latest?'Unavailable':'Awaiting collection')]));}
    const choice=ids.includes(networkExperimentChoice)?networkExperimentChoice:'base',allowed=networkExperimentEvm.includes(choice)?['rpc_ms','block_ms','head_age_ms',...(choice==='megaeth'?['mini_spacing_ms','mini_arrival_ms','mini_first_ms','mini_age_ms']:[])]:['api_ms','book_age_ms',...(choice==='hypercore'?['ws_first_ms','ws_gap_ms','ws_age_ms']:[])],metric=allowed.includes(networkExperimentMetric)?networkExperimentMetric:allowed[0];
    const override=['7','30','90'].includes(networkDailyRange),daily=override||['7d','30d','90d'].includes(period);
    const days=override?Number(networkDailyRange):parseInt(period,10),cadence=daily?86400000:period==='1h'?300000:3600000;
    const cutoff=Date.parse(e?.through),limit=windows[period]*300000;
    const history=daily?networkCalendarRows(e,days):arr(period==='1h'?e?.recent:e?.hourly).filter(r=>Date.parse(r?.day)>=Math.floor(cutoff/cadence)*cadence-limit&&Date.parse(r?.day)<cutoff);
    const labels={mean:'Mean',median:'Median',p95:'P95'},stat=Object.hasOwn(labels,networkDailyStat)?networkDailyStat:'mean';
    const filterSpikes=daily&&e?.spike_filter==='daily-upper-mad-v1';
    const seriesFor=(c,m)=>history.filter(r=>r?.chain===c).map(r=>({day:r.day,value:daily?networkDailyValue(r,m,stat,filterSpikes):networkExperimentValue(r[m])}));
    const dailyControls=`<div class="dashboard-filter-row"><label>Graph range <select id="networkDailyRange"><option value="auto">Follow summary</option>${[7,30,90].map(n=>`<option value="${n}"${override&&days===n?' selected':''}>Daily · ${n} days</option>`).join('')}</select></label>${daily?`<label>Daily statistic <select id="networkDailyStat">${Object.entries(labels).map(([k,v])=>`<option value="${k}"${stat===k?' selected':''}>${v}</option>`).join('')}</select></label>`:''}</div>`;
    const dailyInfo=daily?'<p class="sub">Last '+days+' completed UTC days · '+labels[stat]+' of valid five-minute samples. Partial days are included. Each system is plotted separately. Summary tables follow the summary period.</p>'+
        (filterSpikes?'<p class="sub">Daily graphs exclude high outliers when at least 12 samples are available. The cutoff is the highest of three times the median, the median plus eight median absolute deviations, or the median plus 25 ms. Paired graphs drop the full slot if either reading crosses its cutoff.</p>':'')+
        (!history.some(x=>x.distribution)?'<p class="sub">Daily medians, P95 and sample counts require a new monitor publication.</p>':'')+
        researchDetails('network-benchmarks/daily-values','Daily values and sample coverage · '+networkExperimentNames[choice],()=>table(['UTC date','Used / 288 slots','Excluded spikes','Mean','Median','P95'],history.filter(x=>x.chain===choice).reverse(),r=>{
            const rawCount=r.distribution?.[metric]?.n;
            const n=(filterSpikes?r.filtered_distribution?.[metric]?.n:undefined)??rawCount;
            const removed=filterSpikes&&Number.isSafeInteger(rawCount)&&Number.isSafeInteger(n)?rawCount-n:null;
            return [new Date(r.day).toISOString().slice(0,10),Number.isSafeInteger(n)&&n>0&&n<=288?n+' / 288':r.distribution&&n===undefined&&r[metric]===null?'0 / 288':'—',removed===null?'—':fmt(removed,0),...Object.keys(labels).map(k=>networkExperimentFormat(networkDailyValue(r,metric,k,filterSpikes)))];
        })):'';
    const series=seriesFor(choice,metric);
    const historyControls=`<div class="dashboard-filter-row"><label>System <select id="networkExperimentChoice">${ids.map(x=>`<option value="${x}"${x===choice?' selected':''}>${esc(networkExperimentNames[x])}</option>`).join('')}</select></label><label>Measurement <select id="networkExperimentMetric">${allowed.map(x=>`<option value="${x}"${x===metric?' selected':''}>${esc(networkExperimentMetrics[x])}</option>`).join('')}</select></label></div>`;
    const historyChart=(c,m)=>chart(networkExperimentNames[c]+' · '+networkExperimentMetrics[m]+(daily?' · Daily '+labels[stat]:''),seriesFor(c,m),'value',networkExperimentFormat,null,cadence).replace('Latest recorded observation per UTC',(daily?labels[stat]:'Mean')+' of successful samples per UTC');
    const historyBody=historyChart(choice,metric)+dailyInfo+(!daily&&period==='1h'?researchDetails('network-benchmarks/raw-samples','Raw five-minute observations',()=>table(['Sample time',networkExperimentMetrics[metric]],series.slice().reverse(),r=>[esc(dt(r.day)),networkExperimentFormat(r.value)])):'' );
    const comparisonGroup=metric.startsWith('ws_')||metric.startsWith('mini_')?[]:(networkExperimentEvm.includes(choice)?networkExperimentEvm:ids.filter(c=>!networkExperimentEvm.includes(c))).filter(c=>c!==choice);
    const comparisons=comparisonGroup.length?panel('Historical comparison · '+networkExperimentMetrics[metric],'Same measurement and time window; individual chart y-axes are independently scaled. Missing values are not zero.',chartGroup(...comparisonGroup.map(c=>historyChart(c,metric)))):'';
    const reliabilityRows=history.filter(r=>r?.chain===choice),expectedBucket=cadence/300000;
    const miniSelected=metric.startsWith('mini_'),attemptKey=miniSelected?'mini_attempted':'attempted',okKey=miniSelected?'mini_read_ok':'read_ok';
    const validCounts=r=>Number.isSafeInteger(r?.[attemptKey])&&Number.isSafeInteger(r?.[okKey])&&r[attemptKey]>=0&&r[okKey]>=0&&r[okKey]<=r[attemptKey]&&r[attemptKey]<=expectedBucket;
    const ratio=(r,coverage=false)=>validCounts(r)?(coverage?100*r[attemptKey]/expectedBucket:r[attemptKey]>0?100*r[okKey]/r[attemptKey]:null):null;
    const percent=v=>typeof v==='number'&&Number.isFinite(v)?fmt(v,1)+'%':'—';
    const reliability=panel('Historical reliability · '+networkExperimentNames[choice]+(miniSelected?' · mini-block feed':''),'Successful reads / attempted requests and attempted / scheduled slots are separate. Missing or older samples without counts remain unavailable.',chartGroup(chart('Successful reads / attempted',reliabilityRows.map(r=>({day:r.day,value:ratio(r)})),'value',percent,null,cadence),chart('Sampling coverage / scheduled',reliabilityRows.map(r=>({day:r.day,value:ratio(r,true)})),'value',percent,null,cadence)));
    const h=arr(e?.latest).find(x=>x.chain==='hypercore'),w=available.find(x=>x.chain==='hypercore');
    const feed=panel('HyperCore public WebSocket','Short public BTC book subscription · no orders. Distinct increasing source timestamps only; update cadence is not confirmation latency.',table(['Measurement','Mean','Median','P95','Valid samples'],['ws_first_ms','ws_gap_ms','ws_age_ms'].map(k=>({k,m:w?.[k]})),r=>[esc(networkExperimentMetrics[r.k]),networkExperimentFormat(r.m?.mean),networkExperimentFormat(r.m?.median),networkExperimentFormat(r.m?.p95),fmt(r.m?.n,0)])+`<p class="sub">Latest feed: ${esc(h?.ws_status==='observed'?'Observed':h?.ws_status==='partial'?'Partial':h?.ws_status==='unavailable'?'Unavailable':'Awaiting collection')} · ${Number.isSafeInteger(h?.ws_updates)?fmt(h.ws_updates,0)+' distinct updates':'—'}</p>`);
    const mini=arr(e?.latest).find(x=>x.chain==='megaeth'),mw=available.find(x=>x.chain==='megaeth'),miniCount=v=>Number.isSafeInteger(v)&&v>=0?fmt(v,0):'—';
    const miniFeed=panel('MegaETH mini-block experiment','Separate from standard EVM blocks and active order confirmations. Public subscription only; no transaction submission.',table(['Measurement','Mean','Median','P95','Valid samples'],['mini_spacing_ms','mini_arrival_ms','mini_first_ms','mini_age_ms'].map(k=>({k,m:mw?.[k]})),r=>[esc(networkExperimentMetrics[r.k]),networkExperimentFormat(r.m?.mean),networkExperimentFormat(r.m?.median),networkExperimentFormat(r.m?.p95),miniCount(r.m?.n)])+table(['Attempted subscriptions','Windows with updates','Expected slots','Latest distinct updates','Latest missing heights','Latest consecutive pairs'],[mw||{}],r=>[miniCount(r.mini_attempted),miniCount(r.mini_read_ok),miniCount(windows[period]),miniCount(mini?.mini_updates),miniCount(mini?.mini_missing),miniCount(mini?.mini_pairs)])+`<p class="sub">Latest feed: ${esc(mini?.mini_status==='observed'?'Observed':mini?.mini_status==='partial'?'Partial':mini?.mini_status==='unavailable'?'Unavailable':'Awaiting collection')} · ${esc(({dependency_unavailable:'Optional WebSocket dependency unavailable',connect_failed:'Connection failed',chain_identity:'Chain identity not verified',subscription_read:'No valid subscription updates',sequence_or_clock_gap:'Sequence or clock gap',single_update:'Single update',no_consecutive_pairs:'No consecutive pairs'})[mini?.mini_reason]||'—')}. Select MegaETH and a mini-block measurement above for historical charts. ${link('https://docs.megaeth.com/developer-docs/rpc/reference/eth_subscribe','Subscription methodology')}.</p>`);
    return controls+`<p class="sub">${e?.through?'Published coverage through '+esc(dt(e.through)):'Awaiting first successful collection and hourly publication.'}</p>`+historyControls+dailyControls+historyBody+(daily?networkPairPanel(e,choice,comparisonGroup,metric,stat,days,labels[stat]):'')+comparisons+reliability+feed+miniFeed+summary('EVM RPC response latency',networkExperimentEvm,'rpc_ms')+summary('Standard EVM block interval',networkExperimentEvm,'block_ms')+summary('EVM head freshness',networkExperimentEvm,'head_age_ms')+summary('Native venue public API response',ids.filter(c=>!networkExperimentEvm.includes(c)),'api_ms')+methodology+activeOrderExperimentPanel(d,period)+panel('Active order confirmation · venue plan','HyperCore testnet adapter available; all mainnet and other venue adapters remain unmeasured.',table(['Venue / tier','Instrument','Confirmation event'],[['Hyperliquid / HyperCore','BTC','Matching private order update'],['Lighter Standard (free)','BTC','Matching private order/trade event; sendTx ack separate'],['Lighter Premium','BTC','Matching private order/trade event; sendTx ack separate'],['Extended','BTC','Matching external order ID'],['Nado','BTC-PERP','Gateway private subscription; manual batch fanout'],['Aster','BTCUSDT','ORDER_TRADE_UPDATE; GTX'],['ATLAS','BTCUSDT-PERP','stream.orders confirmation; IOC separate']],r=>r.map(esc)));
}
function networkBenchmarkPage(){return head('Network benchmarks','Experimental passive network measurements · five-minute sampling · separate opt-in testnet order confirmation · hourly publication.')+networkExperimentPanel();}
function sources(){const heading=head('Sources & coverage','Audit trail for each pinned blockchain snapshot, data provenance and limitations.')+sectionTabs('source-view',sourceView,[['collection','Collection'],['monitoring','Monitoring & Recovery'],['history','Historical coverage'],['wallets','Wallets & contracts'],['governance','Governance'],['markets','Markets'],['methods','Methodology']]);if(sourceView==='performance')return networkBenchmarkPage();if(sourceView==='monitoring')return heading+recoveryWorkerPanel()+researchDetails('sources/worker-diagnostics','Worker and throughput diagnostics',()=>recoveryChainWorkerPanel(a().recovery_health)+recoveryThroughputPanel(a().recovery_health)+recoveryAdvancementPanel(a().recovery_health))+researchDetails('sources/recovery-detail','Development and claim price recovery',()=>recoveryDevelopmentPanel(a().recovery_health)+claimPriceRecoveryPanel(a().recovery_health))+researchDetails('sources/pool-diagnostics','Pool discovery and historical comparison',()=>poolUniversePanel(a().gns_distribution?.pool_universe_comparison)+poolUniverseHistoryPanel(a().gns_distribution?.pool_universe_history))+researchDetails('sources/runtime','Collection runtime',collectionRuntimePanel);if(sourceView==='history')return heading+historicalCoverageDashboard()+panel('Historical flow coverage','Completed UTC days; source-reported window availability is separate from locally retained daily history.',table(['Period','Metric','Daily observations','First day','Last day','Source window available','Missing UTC dates'],arr(a().data_quality?.flow_coverage),r=>[esc(r.period),esc(r.metric),fmt(r.observed_days,0)+' / '+fmt(r.expected_days,0),esc(r.first_day),esc(r.last_day),yes(r.current_source_value_available),arr(r.missing_days).length?`<details><summary>${arr(r.missing_days).length} missing</summary>${esc(arr(r.missing_days).join(', '))}</details>`:'—']))+historicalAlternativeFlowPanel()+historicalStockCoverage()+stockBackfillPanel()+flowBackfillPanel()+valuationBackfillPanel();if(sourceView==='wallets')return heading+walletRolePanel()+historicalDevelopmentRolePanel()+aliasDirectory()+aliasHistoryPanel();if(sourceView==='governance')return heading+timelockPanel()+ocQueueCoveragePanel()+vaultAuthorityPanel()+controllerEvidencePanel();if(sourceView==='markets')return heading+nativeVolumeCoverage();return heading+(sourceView==='methods'?'':publicationTransferPanel()+'<p class="sub"><a href="#sources/monitoring">Monitoring &amp; Recovery →</a></p>'+panel('Collection status','Chain block numbers, contract links and claim simulations',table(['Chain','Block','Time','Read errors','Claim simulation','Diamond','GNS'],arr(data.chains),r=>[esc(chain(r.chain)),fmt(r.block,0),esc(dt(r.utc)),fmt(r.error_count,0),yes(r.claim_simulation_succeeded),link(r.diamond),link(r.token)]))+panel('Pinned block hashes','Exact block identifiers',table(['Chain','Hash','Pricing source'],arr(data.chains),r=>[esc(chain(r.chain)),esc(r.block_hash),link(r.price_source,'Price marks')])))+(sourceView==='methods'?panel('Methodology and qualifications','Preserved from the collector',arr(data.notes).map(t=>`<p>${esc(t)}</p>`).join(''))+panel('Data sources','Primary contract data and Gains APIs are preferred. DefiLlama historical fee and revenue data and competitor valuations are fallbacks. External price marks and exchange discovery are retained where needed.',`<div class="linklist">${link('https://backend-global.gains.trade/api/total-supply','Gains supply API')}${link('https://backend-global.gains.trade/api/trading-history/24h/stats?chainId=42161','Gains volume API')}${arr(data.financials).map(r=>link(r.source,r.name)).join('')}${link('https://defillama.com/protocol/gains-network','Historical fee and revenue fallback')}${arr(data.benchmarks).map(r=>link(r.source,r.id)).join('')}</div>`):'');}
function labelMetricControls(root){
    for(const button of root.querySelectorAll('button.info')){
        const label=button.closest('.label')||button.closest('.panelhead')?.querySelector('h2');
        const name=label?.matches('.label')?[...label.childNodes].filter(n=>n!==button).map(n=>n.textContent).join('').trim():label?.textContent?.trim();
        if(name)button.setAttribute('aria-label','Explanation: '+name);
    }
}
function labelTableRegions(root){
    for(const wrap of root.querySelectorAll('.tablewrap')){
        const heading=wrap.closest('.panel')?.querySelector('.panelhead h2')?.textContent||'Data';
        wrap.setAttribute('role','region');wrap.setAttribute('aria-label',heading+' table; scroll horizontally when needed');
        wrap.tabIndex=0;
    }
}
function copyAddressButton(address){
    const b=document.createElement('button');b.type='button';b.className='copy-wallet-address';b.dataset.address=address;b.title='Copy address';b.setAttribute('aria-label','Copy address '+address);b.textContent='⧉';return b;
}
function addAddressCopyButtons(root){
    for(const el of root.querySelectorAll('a[href], [data-wallet-address]')){
        if(el.classList.contains('protocol-wallet-network-link'))continue;
        let address=addressKey(el.dataset.walletAddress);
        if(!address && el.tagName==='A'){try{const u=new URL(el.href);address=u.pathname.match(/\/(?:address|token|profile)\/(0x[0-9a-f]{40})(?:$|\/)/i)?.[1];}catch{}}
        if(address && !el.nextElementSibling?.matches('.copy-wallet-address'))el.after(copyAddressButton(address));
    }
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT), nodes=[];let n;
    while(n=walker.nextNode())if(!n.parentElement?.closest('a,button,svg,script,style,select,textarea,pre') && /\b0x[0-9a-f]{40}\b/i.test(n.nodeValue))nodes.push(n);
    for(const node of nodes){const frag=document.createDocumentFragment();let last=0;for(const match of node.nodeValue.matchAll(/\b0x[0-9a-f]{40}\b/gi)){frag.append(node.nodeValue.slice(last,match.index),match[0],copyAddressButton(match[0]));last=match.index+match[0].length;}frag.append(node.nodeValue.slice(last));node.replaceWith(frag);}
}
function cleanRendered(root){
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    let node;while(node=walker.nextNode())if(node.nodeValue.includes(';')||/\bggns\b/i.test(node.nodeValue)||redactIpText(node.nodeValue)!==node.nodeValue)node.nodeValue=cleanText(node.nodeValue);
    for(const el of root.querySelectorAll('[data-info],[title],[aria-label]'))for(const attr of ['data-info','title','aria-label'])if(el.hasAttribute(attr)&&(el.getAttribute(attr).includes(';')||/\bggns\b/i.test(el.getAttribute(attr))||redactIpText(el.getAttribute(attr))!==el.getAttribute(attr)))el.setAttribute(attr,cleanText(el.getAttribute(attr)));
    for(const el of root.querySelectorAll('a[href]'))if(privateSourceLink(el.getAttribute('href')))el.removeAttribute('href');
}
function detailsButton(entries){return `<button type="button" class="contract-details" data-details="${esc(entries.map(([label,html])=>`<div class="detail-entry"><span>${esc(label)}</span>${html}</div>`).join(''))}">Details</button>`;}
function showContractDetails(button){let dialog=$('contractDialog');const alias=button.dataset.walletChain?aliasFor(button.dataset.walletChain,button.dataset.walletAddress):null;$('contractDialogContent').innerHTML=alias?aliasDetails(alias):button.dataset.details||'<p>Wallet details unavailable in this snapshot.</p>';for(let a of $('contractDialogContent').querySelectorAll('a')){let m=new URL(a.href).pathname.match(/\/(?:address|token)\/(0x[0-9a-f]{40})(?:$|\/)/i);if(m)a.textContent=m[1]+' ↗';}cleanRendered($('contractDialogContent'));addAddressCopyButtons($('contractDialogContent'));enhanceMetricHelp($('contractDialogContent'));hideMetric();dialog.showModal();}
const withdrawalText=r=>r.withdrawal_policy?.withdrawal||({staking:'Regular stake: no fixed lock per FAQ. Applicable cooldown may apply. Vested: claim as schedule permits.',legacy_staking:'Legacy contract rules, timing unverified',vault:'Epoch-based withdrawal request and redemption window'}[r.category]||'—');
const stakingDoc='https://docs.gains.trade/developer/technical-reference/contracts/core/gnsstaking';
// The matrix is a partial replay of positive, deduplicated retained logs, not a balance change.
function exchangeTransferMatrixPanel(matrix,selected='all',anchor=Date.parse(data.completed_at||data.observed_at)){
    if(matrix?.schema!==1||matrix.days!==30)return '';
    const start=Date.parse(matrix.from_utc),end=Date.parse(matrix.to_utc),core=['arbitrum','base','polygon','megaeth'];
    const label=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9 _-]{0,47}$/.test(x);
    const valid=Number.isFinite(anchor)&&Number.isFinite(start)&&Number.isFinite(end)&&end<=anchor&&end-start===30*86400000&&matrix.status==='observed_partial';
    const items=new Map(),conflicts=new Set();
    for(const r of valid?arr(matrix.rows):[]){
        if(!core.includes(r.chain)||!label(r.sender)||!label(r.recipient))continue;
        const key=r.chain+'/'+r.sender.toLowerCase()+'/'+r.recipient.toLowerCase();
        if(items.has(key))conflicts.add(key);
        const raw=typeof r.raw_amount==='string'&&/^[0-9]{1,84}$/.test(r.raw_amount)?BigInt(r.raw_amount):null;
        items.set(key,{...r,raw});
        if(raw===null||raw<=0n||!Number.isSafeInteger(r.events)||r.events<=0)conflicts.add(key);
    }
    const rows=[...items.entries()].filter(([k,r])=>!conflicts.has(k)&&(selected==='all'||r.chain===selected)).map(([,r])=>r);
    const cov=arr(matrix.coverage).filter(r=>core.includes(r.chain)&&(selected==='all'||r.chain===selected)&&Number.isSafeInteger(r.reconciled_windows)&&r.reconciled_windows>=0);
    const coverage=table(['Network','Eligible retained windows'],cov,r=>[esc(chain(r.chain)),fmt(r.reconciled_windows,0)]);
    const amount=r=>vaultAmount(signedWalletRawUnits(String(r.raw),18));
    const cross=rows.filter(r=>r.sender.toLowerCase()!==r.recipient.toLowerCase()),internal=rows.filter(r=>r.sender.toLowerCase()===r.recipient.toLowerCase());
    const networks=core.filter(c=>cross.some(r=>r.chain===c));
    const matrixHtml=networks.map(c=>{
        const rs=cross.filter(r=>r.chain===c),venues=[...new Set(rs.flatMap(r=>[r.sender,r.recipient]))].sort();
        return '<h3>'+esc(chain(c))+' · GNS</h3>'+table(['From / to',...venues.map(esc)],venues,v=>[esc(v),...venues.map(to=>{const r=rs.find(x=>x.sender===v&&x.recipient===to);return r?amount(r)+' <span class="muted">('+fmt(r.events,0)+')</span>':'—';})]);
    }).join('');
    return researchDetails('cex/transfer-matrix/'+selected,'Observed exchange-to-exchange transfers · trailing 30 days',()=>
        '<p class="sub">Current public wallet labels applied to retained reconciled general CEX windows wholly inside the requested period. '+(Number.isFinite(start)&&Number.isFinite(end)?esc(dt(start))+' – '+esc(dt(end))+'. ':'')+'Gaps may exist. Dashes mean no eligible observation, not confirmed zero. Numbers in parentheses are transfer-log counts. Neither deposits nor internal sweeps establish sales. The separate Bitvavo fallback scan is not included.</p>'+coverage+
        (matrixHtml||'<p class="sub">'+esc(matrix.status==='archive_limit'?'Archive limit exceeded; totals withheld.':'No eligible cross-exchange transfers in this scope.')+'</p>')+
        (internal.length?'<h3>Same-exchange wallet movements (separate)</h3>'+table(['Network','Exchange','GNS','Logs'],internal,r=>[esc(chain(r.chain)),esc(r.sender),amount(r),fmt(r.events,0)]):'')+
        '<p class="sub">'+esc(fmt(matrix.rejected_events,0))+' conflicting or invalid candidate logs withheld. Do not combine these legs with the existing CEX boundary-flow totals.</p>');
}
function exchangeFlowsPanel(d, selected='all'){
    const history=arr(d.exchange_flow_history).filter(r=>selected==='all'||r.chain===selected).slice().reverse(), latest=arr(d.exchange_flows).filter(r=>selected==='all'||r.chain===selected).map(r=>history.find(h=>h.chain===r.chain&&h.from_block===r.from_block&&h.to_block===r.to_block&&h.status==='conflicting_observations')||r);
    const archive=d.exchange_flow_archive||{};
    const archiveNote=Number.isInteger(archive.retained_observations)?`<p class="muted">${esc(String(archive.retained_observations))} retained observations · Up to ${esc(String(archive.export_limit))} recent windows shown. Windows are not cumulative.</p>`:'';
    const archiveRange=Number.isFinite(archive.first_observed_epoch)&&Number.isFinite(archive.last_observed_epoch)&&archive.first_observed_epoch<=archive.last_observed_epoch?`<p class="muted">Retained observations: ${esc(dt(archive.first_observed_epoch*1000))} – ${esc(dt(archive.last_observed_epoch*1000))}. Gaps may exist within this range.</p>`:'';
    const coverage=arr(archive.chain_coverage).filter(r=>selected==='all'||r.chain===selected);
    const coverageTable=coverage.length?table(['Network','First observation','Latest observation','Distinct windows','Conflicting windows'],coverage,r=>[esc(chain(r.chain)),esc(Number.isFinite(r.first_observed_epoch)?dt(r.first_observed_epoch*1000):'Unknown'),esc(Number.isFinite(r.last_observed_epoch)?dt(r.last_observed_epoch*1000):'Unknown'),fmt(r.distinct_windows,0),fmt(r.conflicting_windows,0)]):'';
    const cells=r=>[esc(chain(r.chain)),esc(dt(r.from_utc))+' – '+esc(dt(r.to_utc)),fmt(r.status==='reconciled'?r.inflow_gns:null,4),fmt(r.status==='reconciled'?r.outflow_gns:null,4),fmt(r.status==='reconciled'?r.net_gns:null,4),esc(({reconciled:'Reconciled',scope_changed:'Address coverage changed',window_unavailable:'Window unavailable',balance_mismatch:'Balance mismatch',block_changed:'Blockchain changed during collection',rpc_or_log_unavailable:'Log read unavailable',conflicting_observations:'Conflicting observations'})[r.status]||'Not collected')];
    const columns=['Chain','Observation window','Inflow GNS','Outflow GNS','Net GNS','Status'];
    const periods=arr(archive.periods).filter(r=>selected==='all'||r.chain===selected);
    const stopLabels={ambiguous_endpoint:'Overlapping endpoint windows',missing_predecessor:'Earlier observations missing',ambiguous_predecessor:'Multiple preceding windows',scope_changed:'Address coverage changed',unreconciled_window:'Unreconciled window',invalid_boundary:'Invalid block or time boundary',window_exceeds_period:'Window exceeds requested period',overlapping_window:'Overlapping windows',invalid_amounts:'Invalid amounts'};
    const periodTable=periods.length?table(['Chain','Target','As of','Observed hours','Inflow GNS','Outflow GNS','Net GNS','Coverage'],periods,r=>[esc(chain(r.chain)),({24:'24h',168:'7d',720:'30d'})[r.target_hours]||'Unknown',esc(dt(r.to_utc)),fmt(num(r.covered_seconds)===null?null:r.covered_seconds/3600,2),fmt(['complete','partial'].includes(r.status)?r.inflow_gns:null,4),fmt(['complete','partial'].includes(r.status)?r.outflow_gns:null,4),fmt(['complete','partial'].includes(r.status)?r.net_gns:null,4),esc((r.status==='complete'?'Complete':r.status==='partial'?'Partial interval':'Unavailable')+(r.status!=='complete'&&stopLabels[r.stop_reason]?' · '+stopLabels[r.stop_reason]:'')+(r.stale===true||Number.isFinite(Date.parse(r.to_utc))&&Date.now()-Date.parse(r.to_utc)>7200000?' · Stale endpoint':''))]):'';

    return exchangeTransferMatrixPanel(d.exchange_transfer_matrix,selected)+panel('Identified CEX transfer activity','Transfers across the tracked CEX address boundary on each chain. Internal transfers are excluded; totals require balance reconciliation. Not total exchange deposits or withdrawals.',(periodTable?'<h3>Recent contiguous flows</h3>'+periodTable+'<p class="muted">Partial intervals cover only the observed hours shown. Stale endpoints describe historical activity, not the current period. Chain periods are not combined.</p>':'')+(latest.length?'<h3>Latest observed window</h3>'+table(columns,latest,cells):'<p class="empty">No comparable CEX transfer window yet.</p>'))+(history.length||coverage.length?`<details class="holdings-detail" data-pref="distribution/cex-flow-history"><summary>Transfer window history (${history.length})</summary>${selected==='all'?archiveNote+archiveRange:''}${coverageTable}${history.length?table(columns,history,cells):''}</details>`:'');
}
function vaultPriceDetails(rows){
    return `<details class="holdings-detail" data-pref="vaults/price-provenance"><summary>USD price sources &amp; timestamps</summary>${table(['Vault','USD mark','Price timestamp','Source'],rows,r=>[vaultLink(r),usd(r.price),esc(r.price_timestamp?dt(typeof r.price_timestamp==='number'?r.price_timestamp*1000:r.price_timestamp):'Unknown'),r.price_source?link(r.price_source,'Price source'):'Unavailable'])}</details>`;
}
// Only add unique observed markets/pools; conflicting duplicates are not silently summed.
function uniqueSpotObservations(rows,key,fields){
    const groups=new Map();for(const r of rows){const k=key(r);if(!k)continue;const g=groups.get(k)||[];g.push(r);groups.set(k,g);}
    return [...groups.values()].map(g=>g.every(r=>fields.every(f=>String(r[f]??'')===String(g[0][f]??'')))?g[0]:null).filter(Boolean);
}
function observedSpotSum(rows,get){const values=rows.map(get).map(num).filter(v=>v!==null&&v>=0);return {value:values.length?sum(...values):null,read:values.length,total:rows.length};}
function spotCustodySummary(rows){return observedSpotSum(uniqueSpotObservations(rows,r=>r.chain&&addressKey(r.address)?r.chain+'/'+addressKey(r.address):null,['balance_gns','status']),r=>r.status==='balance_read'?r.balance_gns:null);}
function spotSummaryDepth(selected){return liveDepthSummary(crossVenueDepthRows(arr(a().gns_distribution?.exchange_depth?.rows),dexPoolProfiles(rs=>dexScope(rs,selected)),Date.parse(data.observed_at),Date.parse(data.completed_at||data.observed_at))).find(r=>r.band===2);}
function spotActivitySummary(d,w,selected,kind,rows,price,supply,marketOnly=false){
    const scope=selected==='all'?'Four core chains':chain(selected), custody=spotCustodySummary(rows), amount=custody.value, coverage=`${custody.read}/${rows.length} identified ${kind==='cex'?'wallets':'pools'} read`, mark=amount!==null&&price!==null?amount*price:null;
    const inventory=[kpi('Identified GNS '+(kind==='cex'?'custody':'pool inventory'),fmt(amount,2),scope+' · '+coverage),kpi('GNS inventory value',usd(mark),'Reference price, not executable liquidity'),kpi('Share of four-chain supply',pct(amount!==null&&supply>0?100*amount/supply:null),'Identified inventory only')];
    if(kind==='cex'){
        const rawBooks=arr(d.exchange_depth?.rows), books=uniqueSpotObservations(rawBooks,r=>r.venue&&r.pair?r.venue+'/'+r.pair:null,['status','buy_gns','sell_gns','buy_quote','sell_quote','buy_usdt','sell_usdt','buy_band_covered','sell_band_covered']), rawTickers=arr(w.ticker_rows), tickers=uniqueSpotObservations(rawTickers,r=>r.venue&&r.quote_currency?r.venue+'/'+r.quote_currency:null,['status','volume_quote']);
        const valid=books.filter(r=>r.status==='observed'), currencies=[...new Set([...books.map(r=>r.quote_currency||(r.pair||'').split('/')[1]),...tickers.map(r=>r.quote_currency)].filter(Boolean))].sort(), currency=r=>r.quote_currency||(r.pair||'').split('/')[1];
        const bookSide=(rs,side)=>observedSpotSum(rs,r=>r.status==='observed'?(r[side+'_quote']??(currency(r)==='USDT'?r[side+'_usdt']:null)):null);
        const quoteTable=table(['Quote currency','24h spot volume','Volume reads','Bid depth (sell GNS)','Ask depth (buy GNS)','Order books'],currencies,c=>{const b=books.filter(r=>currency(r)===c),t=tickers.filter(r=>currency(r)===c),v=observedSpotSum(t,r=>r.status==='observed'?r.volume_quote:null),bid=bookSide(b,'sell'),ask=bookSide(b,'buy'),f=x=>x===null?'—':fmt(x,2)+' '+esc(c);return [esc(c),f(v.value),v.read+'/'+t.length,f(bid.value),f(ask.value),b.filter(r=>r.status==='observed').length+'/'+b.length];});
        const buys=observedSpotSum(valid,r=>r.buy_gns),sells=observedSpotSum(valid,r=>r.sell_gns);
        return panel('CEX summary',(marketOnly?'':'Custody follows the selected network. ')+'Spot markets are global, not chain-specific. Buy/sell capacity uses the same relative ±2% bands as the DEX summary. Quote currencies are not added together.',(marketOnly?spotMarketKpis('CEX',spotSummaryDepth(selected),d,w,selected):kpis(...inventory,kpi('GNS bid demand · ±2%',fmt(sells.value,2),sells.read+'/'+rawBooks.length+' books observed'),kpi('GNS offered · ±2%',fmt(buys.value,2),buys.read+'/'+rawBooks.length+' books observed')))+quoteTable+`<p class="sub">Global market observations · ${esc(dt(w.observed_at||data.observed_at))} · ${valid.length}/${rawBooks.length} order books · ${tickers.filter(r=>r.status==='observed'&&num(r.volume_quote)!==null).length}/${rawTickers.length} volume feeds. Missing markets excluded; bounded depth may be a lower bound.</p>`);
    }
    const rawPools=arr(w.dex_volume_pools).filter(r=>selected==='all'?['arbitrum','base','polygon','megaeth'].includes(r.chain):r.chain===selected), poolKey=r=>r.chain&&addressKey(r.address)?r.chain+'/'+addressKey(r.address):null, reports=uniqueSpotObservations(rawPools,poolKey,['reported_volume_24h_usd']), poolMap=new Map(reports.map(r=>[poolKey(r),r])), known=arr(d.rows).filter(r=>r.category==='dex'&&(selected==='all'?['arbitrum','base','polygon','megaeth'].includes(r.chain):r.chain===selected));for(const r of known){const k=poolKey(r);if(k&&!poolMap.has(k))poolMap.set(k,{...r,reported_volume_24h_usd:null});}const pools=[...poolMap.values()], volume=observedSpotSum(pools,r=>r.reported_volume_24h_usd), quotes=dexScope(d.dex_quotes?.rows,selected), profiles=dexScope(d.dex_liquidity_ranges?.rows,selected);
    const chainRows=[...new Set(pools.map(r=>r.chain))].map(c=>({chain:c,...observedSpotSum(pools.filter(r=>r.chain===c),r=>r.reported_volume_24h_usd)}));
    return panel('DEX summary','Buy/sell capacity uses relative ±2% bands at each pool spot price. Reported 24h pool volume is summed once per observed chain/pool; routed trades may repeat.'+(marketOnly?'':' GNS balances are inventory, not depth or TVL. Treasury LP positions are already inside pool inventory.'),`<div class="dex-compact-kpis">${marketOnly?spotMarketKpis('DEX',spotSummaryDepth(selected),d,w,selected):kpis(...([tokenKpi('Identified GNS pool inventory',amount,scope+' · '+coverage),dollarKpi('GNS inventory value',mark,'Reference price, not executable liquidity')]),dollarKpi('Reported DEX volume · 24h',volume.value,`${volume.read}/${pools.length} identified pools reporting · ${scope}`),kpi('Liquidity range coverage',profiles.length?profiles.filter(r=>r.status==='observed_window').length+'/'+pools.length:'—',profiles.filter(dexFullRange).length+' full-range · '+profiles.length+' attempted'))}</div>`+`<div class="dex-coverage-line">${marketOnly?'':`<span>Share of four-chain supply: <strong>${esc(pct((selected==='all'||['arbitrum','base','polygon','megaeth'].includes(selected))&&amount!==null&&supply>0?100*amount/supply:null))}</strong></span>`}<span>Swap simulations: <strong>${esc(quotes.length?quotes.filter(r=>r.status==='simulated').length+'/'+pools.length:'—')}</strong> · ${quotes.length} candidates attempted</span></div>`+'<details class="holdings-detail"><summary>Volume by network</summary>'+table(['Network','Reported volume · 24h','Pools reporting'],chainRows,r=>[esc(chain(r.chain)),usd(r.value),r.read+'/'+r.total])+'</details>'+`<p class="sub">Market snapshot · ${esc(dt(w.observed_at||data.observed_at))} · Missing reports are not zero volume.</p>`+'<details class="holdings-detail"><summary>Volume by pool ('+pools.length+')</summary>'+table(['Network / venue / pair','Reported 24h volume','Report'],pools,r=>[esc(chain(r.chain)+' · '+(r.venue||'DEX')+' · '+(r.pair||'Unknown pair'))+' '+addressLink(r.chain,r.address,'Pool'),usd(r.reported_volume_24h_usd),num(r.reported_volume_24h_usd)===null?'Not reported':'Reported'])+'</details>');
}
const SILO_MARKET_ADDRESS='0xfc6778a6955e1cecac448051de967f9b5ff4d647', SILO_GNS_ADDRESS='0x18c11fd286c5ec11c3b683caa813b77f5163a122';
function siloMarketVerified(m){return m?.market_identity_verified===true&&m.chain_id===42161&&String(m.address).toLowerCase()===SILO_MARKET_ADDRESS&&['ok','partial'].includes(m.status);}
function siloGnsAsset(m){return arr(m?.assets).find(r=>String(r.address).toLowerCase()===SILO_GNS_ADDRESS)||{};}
function siloNumber(v){const n=num(v);return n!==null&&n>=0?n:null;}
function siloRate(v){const n=siloNumber(v);return n===null?'—':(n>0&&n<0.0001?n.toExponential(2):fmt(n,n>0&&n<1?4:2))+'%';}
function siloDailyHistory(raw,observed){
    const byDay=new Map(),end=Date.parse(observed);
    for(const r of arr(raw)){const stamp=Date.parse(r?.timestamp);if(!siloMarketVerified(r)||!Number.isFinite(stamp)||!Number.isFinite(end)||stamp>end)continue;
        const day=new Date(stamp).toISOString().slice(0,10),prev=byDay.get(day);
        if(!prev||stamp>prev.stamp)byDay.set(day,{stamp,row:{...r,day}});
        else if(stamp===prev.stamp&&JSON.stringify(r)!==JSON.stringify(prev.raw??prev.row))byDay.set(day,{stamp,row:null});
        const current=byDay.get(day);if(current.row&&current.stamp===stamp&&!current.raw)current.raw=r;
    }return [...byDay.values()].map(x=>x.row).filter(Boolean).sort((a,b)=>a.day.localeCompare(b.day));
}
function siloMarketPanel(){
    const envelope=a().lending_markets?.silo_v1||{}, m=envelope.latest||{}, valid=siloMarketVerified(m), g=valid?siloGnsAsset(m):{};
    const history=siloDailyHistory(envelope.history,data.observed_at);
    const status=valid?`${m.status==='ok'?'Observed':'Partial'} · ${dt(m.timestamp)} · Block ${fmt(m.block,0)}`:m.status==='unavailable'?'Market read unavailable · '+(m.reason||'Unknown reason'):'Not collected in this published snapshot';
    const metric=(l,v)=>tokenKpi(l,siloNumber(v)===null?null:v);
    const inventory=arr(a().gns_distribution?.rows).find(r=>r.category==='lending'&&r.chain==='arbitrum'&&String(r.address).toLowerCase()===SILO_MARKET_ADDRESS&&r.status==='balance_read');
    const held=valid?siloNumber(m.gns_held):null;
    const reconcile=held!==null&&siloNumber(inventory?.balance_gns)!==null?Math.abs(held-Number(inventory.balance_gns))<=Math.max(1e-8,held*1e-12)?'Matches published custody balance.':'Custody balance differs; inspect pinned collection.':'Custody reconciliation unavailable.';
    return panel('Silo Finance · GNS lending market','Actual contract custody is separate from deposits, debt and staking. Market restrictions do not prove account-level borrowing eligibility.',`<p class="sub">Arbitrum · Silo V1 · ${link('https://v1.silo.finance/silo/'+SILO_MARKET_ADDRESS,'Market')} · ${addressLink('arbitrum',SILO_MARKET_ADDRESS,'Contract')}</p><p class="sub">${esc(status)}</p>`+
        (!valid?callout('No verified current Silo market data. Refresh Monitor v0.6.92 or newer and publish its metrics. Historical observations, if present, remain separate.'):'')+
        kpis(metric('GNS held in contract',held),metric('Total GNS deposited',g.total_deposits),metric('Protected GNS collateral',g.protected_deposits),metric('GNS borrowed',g.borrowed),metric('Available GNS liquidity',g.available_liquidity),kpi('Supply APY',siloRate(g.supply_apy_pct)),kpi('Borrow APY',siloRate(g.borrow_apy_pct)),kpi('Utilization',siloRate(g.utilization_pct)),kpi('Maximum LTV',siloRate(g.max_ltv_pct)),kpi('Liquidation threshold',siloRate(g.liquidation_threshold_pct)))+
        `<p class="sub">${esc(reconcile)} Actual GNS balances are included only through the Monitor identified holdings registry, never added again from this panel.</p>`+
        (valid?table(['Asset','Held','Deposited','Protected','Borrowed','Available','Supply APY','Borrow APY','Utilization','Max LTV','Liquidation threshold','Restriction'],arr(m.assets),r=>[esc(r.symbol||r.address),...['held','total_deposits','protected_deposits','borrowed','available_liquidity'].map(k=>vaultAmount(siloNumber(r[k])===null?null:r[k])),...['supply_apy_pct','borrow_apy_pct','utilization_pct','max_ltv_pct','liquidation_threshold_pct'].map(k=>siloRate(r[k])),esc(r.restriction||'Unknown')]):'')+
        (history.length?`<details class="holdings-detail"><summary>Daily lending observations (${history.length})</summary>${chart('Available GNS lending liquidity',history,r=>siloNumber(siloGnsAsset(r).available_liquidity),compactAmountLabel)}${chart('GNS utilization history',history,r=>siloNumber(siloGnsAsset(r).utilization_pct),pct)}${chart('GNS deposits history',history,r=>siloNumber(siloGnsAsset(r).total_deposits),fmt)}${chart('GNS debt history',history,r=>siloNumber(siloGnsAsset(r).borrowed),fmt)}${chart('Supply APY history',history,r=>siloNumber(siloGnsAsset(r).supply_apy_pct),pct)}${chart('Borrow APY history',history,r=>siloNumber(siloGnsAsset(r).borrow_apy_pct),pct)}${table(['day','GNS held','Deposited','Borrowed','Supply APY','Borrow APY'],history.slice(-30).reverse(),r=>[esc(r.day),vaultAmount(siloNumber(r.gns_held)===null?null:r.gns_held),vaultAmount(siloNumber(siloGnsAsset(r).total_deposits)===null?null:siloGnsAsset(r).total_deposits),vaultAmount(siloNumber(siloGnsAsset(r).borrowed)===null?null:siloGnsAsset(r).borrowed),siloRate(siloGnsAsset(r).supply_apy_pct),siloRate(siloGnsAsset(r).borrow_apy_pct)])}</details>`:'<p class="sub">No verified daily lending observations yet.</p>')+
        '<p class="sub">Deposit and withdrawal events, borrower rankings and liquidation exposure are not indexed.</p>');
}
const VIBE_POOL_ADDRESS='0xaadff8e4840098d4cccf6e267221190e7e832e7d';
function vibeCustodyVerified(m){return m?.token_pair_verified===true&&m.chain_id===42161&&String(m.address).toLowerCase()===VIBE_POOL_ADDRESS&&['ok','partial'].includes(m.status);}
function vibeProviderPanel(provider){
    const m=provider?.latest||{}, valid=m.identity_verified===true&&m.chain_id===42161&&m.symbol_id===68&&String(m.token_address).toLowerCase()==='0x18c11fd286c5ec11c3b683caa813b77f5163a122'&&['ok','partial'].includes(m.status);
    const v=valid?m.metrics||{}:{}, amount=k=>siloNumber(v[k]), rate=k=>num(v[k])===null?'—':pct(v[k]), count=k=>amount(k)===null?'—':fmt(v[k],0);
    const history=arr(provider?.history).filter(r=>typeof r.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.day)&&r.day<=String(data.observed_at||'').slice(0,10));
    const status=valid?('Provider report · '+dt(m.observed_at)+' · '+(m.status==='ok'?'All endpoints available':'Partial coverage')):'No current Vibe market API observation. Collect and publish Monitor v0.7.600 or newer.';
    return '<h3>Vibe market activity</h3><p class="sub">'+esc(status)+'</p>'+
        kpis(kpi('TVL (provider)',usd(amount('tvl_usd'))),kpi('30-day APY (provider)',rate('apy_30d_pct')),kpi('Lifetime APY (provider)',rate('apy_lifetime_pct')),kpi('24h volume',usd(amount('volume_24h_usd'))),kpi('Open interest',usd(amount('open_interest_usd'))),kpi('24h rewards',usd(amount('reward_24h_usd'))),kpi('30d rewards',usd(amount('reward_30d_usd'))),kpi('Lifetime rewards',usd(amount('reward_lifetime_usd'))),kpi('Max leverage',amount('max_leverage')===null?'—':count('max_leverage')+'×'),kpi('Buyback setting',rate('buyback_pct')),kpi('Active LPs',count('active_lps')),kpi('Market status',esc(v.market_status||'Unknown')))+
        table(['Provider pool / trading metric','Reported value'],[
            ['GNS in pool',compactAmountLabel(amount('pool_gns'))],['USDC in pool',vaultAmount(amount('pool_usdc')===null?null:v.pool_usdc)],
            ['Available long liquidity (GNS)',compactAmountLabel(amount('available_long_gns'))],['Available short liquidity (GNS)',compactAmountLabel(amount('available_short_gns'))],
            ['Long position value',usd(amount('long_value_usd'))],['Short position value',usd(amount('short_value_usd'))],
            ['Funding rate · long (raw per epoch)',num(v.funding_long_raw)===null?'—':esc(v.funding_long_raw)],['Funding rate · short (raw per epoch)',num(v.funding_short_raw)===null?'—':esc(v.funding_short_raw)],
            ['Funding epoch (seconds)',count('funding_epoch_seconds')],['Market locked',typeof v.locked==='boolean'?(v.locked?'Yes':'No'):'—']
        ],r=>[esc(r[0]),r[1]])+
        '<p class="sub">Provider APY values are reported percentages, not audited yields or promised returns. Buyback is the configured profit allocation, not executed buybacks. Funding is shown as the raw provider rate per epoch (not annualized). Provider pool balances are independent of pinned custody.</p>'+
        (history.length?'<details class="holdings-detail"><summary>Provider market history ('+history.length+' UTC days)</summary>'+
            chart('Vibe TVL',history,r=>siloNumber(r.tvl_usd),usd)+chart('Vibe daily trading volume',history,r=>siloNumber(r.volume_usd),usd)+chart('Vibe daily rewards',history,r=>siloNumber(r.reward_usd),usd)+chart('Vibe observed 30-day APY',history,r=>num(r.apy_30d_pct),pct)+
            table(['UTC day','TVL','Volume','Rewards','30d APY','Max leverage','Buyback','Active LPs'],history.slice(-30).reverse(),r=>[esc(r.day),usd(siloNumber(r.tvl_usd)),usd(siloNumber(r.volume_usd)),usd(siloNumber(r.reward_usd)),num(r.apy_30d_pct)===null?'—':pct(r.apy_30d_pct),siloNumber(r.max_leverage)===null?'—':fmt(r.max_leverage,0)+'×',siloRate(r.buyback_pct),fmt(siloNumber(r.active_lps),0)])+'</details>':'<p class="sub">No provider history collected yet.</p>');
}
function vibeMarketPanel(){
    const envelope=a().external_perp_markets?.vibe_gns||{},m=envelope.latest||{},valid=vibeCustodyVerified(m);
    const held=valid?siloNumber(m.gns_held):null,usdc=valid?siloNumber(m.usdc_held):null;
    const history=arr(envelope.history).filter(r=>typeof r.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.day)&&r.day<=String(data.observed_at||'').slice(0,10)&&siloNumber(r.gns_held)!==null&&siloNumber(r.usdc_held)!==null);
    return panel('Vibe Trading · GNS perpetual liquidity','External perpetual-market custody, not Silo lending, staking or spot liquidity.',
        `<p class="sub">Arbitrum · ${link('https://app.vibe.trading/pools/0x18c11FD286C5EC11c3b683Caa813B77f5163A122?from=discover','Market')} · ${addressLink('arbitrum',VIBE_POOL_ADDRESS,'Contract')}</p>`+
        (!valid?callout('No verified current Vibe custody observation. Refresh and publish Monitor v0.7.599 or newer.'): `<p class="sub">${esc(dt(m.timestamp))} · block ${esc(m.block)} · ${m.status==='partial'?'Partial observation':'Token pair checked at pinned block'}</p>`)+
        kpis(tokenKpi('GNS held in Vibe contract',held===null?null:m.gns_held),tokenKpi('USDC held in Vibe contract',usdc===null?null:m.usdc_held),kpi('Contract paused',valid&&typeof m.paused==='boolean'?(m.paused?'Yes':'No'):'—'))+
        '<p class="sub">Contract source is not verified; token-pair getter and actual ERC-20 custody are checked on-chain. No LP entitlement, actual buybacks or withdrawal eligibility is inferred from custody. Balances are not added to identified GNS distribution totals.</p>'+
        (history.length?`<details class="holdings-detail"><summary>Daily custody observations (${history.length})</summary>${chart('Vibe GNS custody',history,r=>siloNumber(r.gns_held),compactAmountLabel)}${table(['UTC day','GNS held','USDC held'],history.slice(-30).reverse(),r=>[esc(r.day),vaultAmount(r.gns_held),vaultAmount(r.usdc_held)])}</details>`:'<p class="sub">No complete daily custody observations yet.</p>')+vibeProviderPanel(envelope.provider));
}
const distributionTabs=[['all','Overview'],['staking','Direct staking & Earn'],['vault','Arbitrum / gGNS'],['cex','CEX'],['dex','DEX'],['comparison','CEX vs DEX'],['lending','Silo & Vibe'],['delisting','Delisting watch'],['delisting-cex','CEX liquidity'],['delisting-dex','DEX liquidity'],['capital-migration','Capital migration']];
const stakingDistributionView=view=>['staking','vault'].includes(view);
const distributionDomainLinks=(view=distributionView)=>{const group=stakingDistributionView(view)?'staking':['delisting','delisting-cex','delisting-dex','capital-migration'].includes(view)?'delisting':'all';return '<nav class="domain-links" aria-label="Liquidity and staking sections">'+[['all','Liquidity overview'],['staking','Staking'],['delisting','Exchange accessibility & delistings']].map(([key,label])=>`<a href="#distribution/${key}"${group===key?' aria-current="true" class="domain-active"':''}>${esc(label)}</a>`).join('')+'</nav>';};
const distributionSectionTabs=view=>distributionDomainLinks(view)+sectionTabs('distribution-view',view,distributionTabs.filter(([k])=>!['delisting','delisting-cex','delisting-dex','capital-migration'].includes(k)&&stakingDistributionView(k)===stakingDistributionView(view)));
// Keep current redemption claims distinct from the physical GNS balance.
function ggnsCapitalSeries(vault,dist,history,period,observed){
    const contract=addressKey(vault?.contract),asset=addressKey(vault?.asset),now=Date.parse(observed),step=86400000;
    if(vault?.chain!=='arbitrum'||!contract||!asset||vault.asset_decimals!==18||!Number.isFinite(now))return {claims:[],backing:[]};
    const key='arbitrum/'+contract+'/'+asset,last=Math.floor(now/step)*step,days=({'1d':1,'7d':7,'30d':30,'365d':365})[period],first=days?last-(days-1)*step:-Infinity;
    const validDay=(day,stamp)=>/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(stamp)&&stamp<=now&&Date.parse(day)>=first&&Date.parse(day)<=last&&Math.floor(stamp/step)*step===Date.parse(day);
    const claims=new Map(),backing=new Map();
    const amount=v=>{const n=num(v);return typeof v!=='boolean'&&n!==null&&n>=0?n:null;};
    function put(map,day,stamp,value){const prev=map.get(day);if(!prev||stamp>prev.stamp)map.set(day,{day,stamp,value});else if(stamp===prev.stamp&&value!==prev.value)prev.value=null;}
    // Legacy custody data is usable only if the current scope is exactly this one vault.
    const current=arr(dist?.totals).find(t=>t.scope==='four_chains'&&t.category==='vault'),members=arr(dist?.rows).filter(r=>r.category==='vault'&&['arbitrum','base','polygon','megaeth'].includes(r.chain));
    if(current?.complete_configured===true&&current.read_count===1&&current.expected_count===1&&current.coverage_key&&members.length===1&&members[0].chain==='arbitrum'&&addressKey(members[0].address)===contract&&addressKey(members[0].token)===asset){
        for(const r of arr(dist.history)){
            const stamp=Date.parse(r.observed_at),m=r.totals?.vault;
            if(validDay(r.day,stamp))put(backing,r.day,stamp,m?.coverage_key===current.coverage_key?amount(m.gns):null);
        }
    }
    function pinned(day,m){
        const stamp=Date.parse(m?.block_utc);
        if(!validDay(day,stamp)||m?.asset_decimals!==18||!Number.isSafeInteger(m.block)||m.block<0||!/^0x[0-9a-f]{64}$/i.test(m.block_hash||''))return;
        // Missing fields in old history are not inferred from coverage percentages.
        put(claims,day,stamp,amount(m.lp_claims_units));
        if(Object.prototype.hasOwnProperty.call(m,'cash_units'))put(backing,day,stamp,amount(m.cash_units));
    }
    for(const r of arr(history))pinned(r.day,r.vaults?.[key]);
    if(typeof vault.block_utc==='string')pinned(vault.block_utc.slice(0,10),{...vault,lp_claims_units:vault.lp_claims,cash_units:vault.cash});
    const result=m=>[...m.values()].filter(r=>r.value!==null).sort((a,b)=>a.day.localeCompare(b.day));
    return {claims:result(claims),backing:result(backing)};
}
function ggnsCapitalHistory(vault,dist,period){
    const series=ggnsCapitalSeries(vault,dist,a().vault_coverage_history?.daily,period,data.completed_at||data.observed_at),unit=v=>fmt(v,2)+' GNS';
    return panel('gGNS staked capital history','Current redemption claims are the LPs’ underlying GNS entitlement, not original deposited principal. Physical backing includes vault capital outside those claims. Latest daily observations; missing days are not zero.',chartGroup(chart('Staked GNS · LP redemption claims',series.claims,'value',unit),chart('GNS backing gGNS history',series.backing,'value',unit)));
}
const FIXED_SELL_TARGETS=[1000,5000,10000,25000,50000];
// Exact-output buy comparison: returned CEX asks vs existing pinned DEX
// quotes for identical whole-GNS quantities. No interpolation or routing.
const FIXED_BUY_GNS_SIZES=Object.freeze([100,1000,10000]);
function fixedQuantityComparison(d,observed,completed=observed,side='buy'){
    if(!['buy','sell'].includes(side))return null;
    const buy=side==='buy';
    const start=Date.parse(observed)/1000,end=Date.parse(completed)/1000;
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)return null;
    const fresh=t=>Number.isSafeInteger(t)&&t>=start-3600&&t<=end;
    const positive=v=>typeof v==='string'&&/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(v)&&Number.isFinite(Number(v))&&Number(v)>0?Number(v):null;
    const addr=v=>typeof v==='string'&&/^0x[0-9a-f]{40}$/i.test(v)?v.toLowerCase():null;
    const c=d.exchange_depth||{},dex=d.dex_quotes||{},ref=c.sell_comparison_reference,networks=['arbitrum','base','polygon','megaeth'];
    const groups=new Map();
    const add=(key,r,type,t)=>{const a=groups.get(key)||[];a.push({key,r,type,t});groups.set(key,a);};
    for(const r of arr(c.rows)){
        const venue=typeof r.venue==='string'?r.venue.trim():'',currency=r.quote_currency;
        if(!venue||!['EUR','USDT'].includes(currency)||r.pair!=='GNS/'+currency)continue;
        add('cex/'+venue.toLowerCase()+'/'+r.pair,r,'CEX',Math.floor(Date.parse(r.observed_at)/1000));
    }
    for(const r of arr(dex.rows))if(networks.includes(r.chain)&&addr(r.address))add('dex/'+r.chain+'/'+addr(r.address),r,'DEX',r.timestamp);
    const rows=[...groups.values()].map(g=>{
        const {key,r,type,t}=g[0],isCex=type==='CEX';
        const fx=isCex?(ref?.schema===1&&fresh(ref.timestamp)?ref.quote_marks?.[r.quote_currency]:null):{usd:r.quote_price_usd,timestamp:r.quote_price_timestamp};
        const mark=fresh(fx?.timestamp)&&Math.abs(fx.timestamp-t)<=3600?positive(fx.usd):null;
        const verified=isCex?r.status==='observed':r.status==='simulated'&&Number.isSafeInteger(r.block)&&r.block>0&&/^0x[0-9a-f]{64}$/i.test(r.block_hash||'')&&addr(r.factory)&&addr(r.gns_token)&&addr(r.quote_token)&&addr(r.gns_token)!==addr(r.quote_token);
        const cells=FIXED_BUY_GNS_SIZES.map(size=>{
            const missing=status=>({status,q:null,usd:null,average:null});
            if(g.length!==1)return missing('Duplicate identity');
            if(!fresh(t))return missing('Stale or missing observation');
            if(!verified)return missing(isCex?'Book unavailable':'Verified quote unavailable');
            const matches=arr(isCex?(buy?r.fixed_buy_quotes:r.fixed_quantity_sell_quotes):r.quotes).filter(x=>x.gns===size);
            if(matches.length!==1)return missing(matches.length?'Duplicate quantity':'Exact-output quote unavailable');
            const x=matches[0];
            if(isCex&&x.status==='insufficient_returned_depth')return missing('Not filled by returned '+(buy?'asks':'bids'));
            if(!isCex&&x[side+'_reason']==='insufficient_liquidity')return missing('Insufficient pool liquidity');
            // Require exact integer fill, not a rounded floating-point equality.
            if(isCex?(x.status!=='quoted'||typeof x.filled_gns!=='string'||!new RegExp('^'+size+'(?:\\.0+)?$').test(x.filled_gns)):x[side+'_status']!=='simulated')return missing(buy?'Full exact-output quote unavailable':'Full exact-input quote unavailable');
            const q=positive(isCex?(buy?x.quote_in:x.quote_out):x[side+'_quote']);
            if(q===null)return missing('Invalid quote amount');
            const cost=mark!==null&&Number.isFinite(q*mark)&&q*mark>0?q*mark:null;
            return {status:'Full',q,usd:cost,average:cost===null?null:cost/size};
        });
        return {key,type,identity:isCex?key:[key,addr(r.factory),addr(r.gns_token),addr(r.quote_token)].join('/'),network:isCex?null:r.chain,label:isCex?r.venue+' · '+r.pair:chain(r.chain)+' · '+(r.venue||'DEX')+' · '+(r.pair||r.address),address:isCex?null:r.address,currency:r.quote_currency||r.quote_token,cells};
    });
    const summarize=(label,group)=>({label,cells:FIXED_BUY_GNS_SIZES.map((_,i)=>{
        const full=group.filter(r=>r.cells[i].status==='Full'),priced=full.filter(r=>r.cells[i].usd!==null).sort((a,b)=>(buy?1:-1)*(a.cells[i].usd-b.cells[i].usd)||a.key.localeCompare(b.key));
        return {total:group.length,full:full.length,priced:priced.length,best:priced[0]||null};
    })});
    return {sizes:FIXED_BUY_GNS_SIZES,rows,summary:[summarize('CEX · global',rows.filter(r=>r.type==='CEX')),summarize('DEX · aggregated four core chains',rows.filter(r=>r.type==='DEX')),...networks.map(n=>summarize(chain(n)+' · DEX',rows.filter(r=>r.network===n)))]};
}
function fixedBuyComparison(d,observed,completed=observed){return fixedQuantityComparison(d,observed,completed,'buy');}
function fixedBuyComparisonPanel(d){
    const v=fixedBuyComparison(d,data.observed_at,data.completed_at||data.observed_at);
    const title='Equal-quantity buy execution';
    if(!v||!v.rows.length)return panel(title,'Exact GNS output across CEX and DEX.','<p class="empty">No eligible quote observations in this publication.</p>');
    const formatUsd=n=>n===null?'—':usd(n),cell=(x,r)=>x.status==='Full'?esc(fmt(x.q,8)+' '+(addressKey(r.currency)?r.currency.slice(0,8)+'…':r.currency||'counter-token'))+(x.usd===null?'<div class="sub">USD mark unavailable</div>':'<div><strong>'+esc(formatUsd(x.usd))+'</strong></div><div class="sub">$'+esc(dexPriceText(x.average))+' / GNS</div>'):esc(x.status);
    const summaryCell=(x,i)=>(x.best?cell(x.best.cells[i],x.best)+'<div class="sub">'+esc(x.best.label)+(x.best.address?' '+addressLink(x.best.network,x.best.address,'Pool'):'')+'</div>':'—')+'<div class="sub">'+x.priced+'/'+x.total+' USD-priced · '+x.full+' full</div>';
    return panel(title,'Same exact GNS output on each venue. Lowest observed USD-marked single-venue cost per network and aggregate, not a sum of pool quotes or an optimized route.',
        table(['Scope · lowest observed cost',...v.sizes.map(n=>fmt(n,0)+' GNS')],v.summary,r=>[esc(r.label),...r.cells.map(summaryCell)])+
        '<p class="sub">Coverage denominators are returned quote-candidate records, not all discovered pools. DEX pool fees included; CEX trading/account fees, gas, bridges and routing excluded. USD marks are contemporaneous observations, not assumed stablecoin parity. Only complete exact-output results enter rankings; unpriced results remain visible in native units. Older snapshots may lack CEX exact-output quotes (Monitor v0.7.551+).</p>'+
        researchDetails('comparison/fixed-buy-pools','Individual CEX books and DEX pool buy costs',()=>table(['Venue / pool',...v.sizes.map(n=>fmt(n,0)+' GNS')],v.rows,r=>[esc(r.label)+(r.address?' '+addressLink(r.network,r.address,'Pool'):''),...r.cells.map(x=>cell(x,r))])));
}
// Fixed-size sell amounts use the identical GNS quantities as the buy table.
// Keep the pre-existing USD-target sell comparison separate.
function fixedQuantitySellPanel(d){
    const v=fixedQuantityComparison(d,data.observed_at,data.completed_at||data.observed_at,'sell');
    const title='Equal-quantity sell execution';
    if(!v||!v.rows.length)return panel(title,'Same GNS inputs as the buy comparison.','<p class="empty">No eligible quote observations in this publication.</p>');
    const cell=(x,r)=>x.status==='Full'?esc(fmt(x.q,8)+' '+(addressKey(r.currency)?r.currency.slice(0,8)+'…':r.currency||'counter-token'))+(x.usd===null?'<div class="sub">USD mark unavailable</div>':'<div><strong>'+esc(usd(x.usd))+'</strong></div><div class="sub">$'+esc(dexPriceText(x.average))+' / GNS</div>'):esc(x.status);
    const summaryCell=(x,i)=>(x.best?cell(x.best.cells[i],x.best)+'<div class="sub">'+esc(x.best.label)+(x.best.address?' '+addressLink(x.best.network,x.best.address,'Pool'):'')+'</div>':'—')+'<div class="sub">'+x.priced+'/'+x.total+' USD-priced · '+x.full+' full</div>';
    return panel(title,'Same exact GNS input per venue. Highest observed USD-marked single-venue proceeds, not summed liquidity or a routed trade.',table(['Scope · highest observed proceeds',...v.sizes.map(n=>fmt(n,0)+' GNS')],v.summary,r=>[esc(r.label),...r.cells.map(summaryCell)])+'<p class="sub">DEX pool fees included; account fees, gas, bridges and routing excluded. Old snapshots may lack fixed-quantity CEX bids (Monitor 0.7.552+).</p>'+researchDetails('comparison/fixed-quantity-sell-pools','Individual CEX books and DEX pool sell proceeds',()=>table(['Venue / pool',...v.sizes.map(n=>fmt(n,0)+' GNS')],v.rows,r=>[esc(r.label)+(r.address?' '+addressLink(r.network,r.address,'Pool'):''),...r.cells.map(x=>cell(x,r))])));
}
// Latest current priced full-fill cohort, held fixed over the selected period.
// A different winning venue is allowed, but a missing cohort member cannot
// produce an apparently comparable best price. Scope includes all candidates
// with priced full fills at the current mark, not the whole pool registry.
function fixedQuantityHistory(d,archive,observed,completed,days,size,side){
    const end=Date.parse(observed),cutoff=Date.parse(completed||observed),step=86400000,i=FIXED_BUY_GNS_SIZES.indexOf(size);
    if(!Number.isFinite(end)||!Number.isFinite(cutoff)||cutoff<end||!Number.isSafeInteger(days)||days<1||days>365||i<0||!['buy','sell'].includes(side))return [];
    const latest=fixedQuantityComparison(d,observed,completed||observed,side);
    if(!latest)return [];
    const first=Math.floor(end/step)*step-(days-1)*step,marks=new Map();
    for(const row of archive?.schema===1?arr(archive.rows):[]){
        const t=Date.parse(row.observed_at),c=Date.parse(row.completed_at),day=Math.floor(t/step)*step;
        if(!Number.isFinite(t)||!Number.isFinite(c)||c<t||c>cutoff||t>end||day<first)continue;
        const old=marks.get(day);
        if(!old||t>old.t)marks.set(day,{t,row,conflict:false});
        else if(t===old.t&&JSON.stringify(row)!==JSON.stringify(old.row))old.conflict=true;
    }
    const daily=Array.from({length:days},(_,n)=>{const day=first+n*step,m=marks.get(day);return {day:new Date(day).toISOString().slice(0,10),comparison:day===Math.floor(end/step)*step?latest:m&&!m.conflict?fixedQuantityComparison(m.row,m.row.observed_at,m.row.completed_at,side):null};});
    const scopes=[['CEX · global',r=>r.type==='CEX'],['DEX · Aggregated (four core chains)',r=>r.type==='DEX'],...['arbitrum','base','polygon','megaeth'].map(n=>[chain(n)+' · DEX',r=>r.network===n])];
    return scopes.map(([label,filter])=>{
        const candidates=latest.rows.filter(filter),cohort=candidates.filter(r=>r.cells[i].usd!==null);
        const keys=cohort.map(r=>r.identity);
        const history=daily.map(({day,comparison})=>{
            const map=new Map(arr(comparison?.rows).filter(r=>r.cells[i].usd!==null).map(r=>[r.identity,r]));
            const matched=keys.map(k=>map.get(k)).filter(Boolean);
            const best=keys.length&&matched.length===keys.length?matched.sort((a,b)=>(side==='buy'?1:-1)*(a.cells[i].usd-b.cells[i].usd)||a.key.localeCompare(b.key))[0]:null;
            return {day,read:matched.length,value:best?best.cells[i].usd:null,best:best?.label||null};
        });
        return {label,candidates:candidates.length,keys,cohort:cohort.map(r=>r.label),history};
    });
}
function fixedQuantityHistoryPanel(d,w){
    const days=Number(spotExecutionPeriod),size=Number(spotExecutionSize),side=spotExecutionSide;
    const rows=fixedQuantityHistory(d,w.fixed_execution_history,data.observed_at,data.completed_at||data.observed_at,days,size,side);
    const direction=side==='buy'?'Buy cost':'Sell proceeds',rule=side==='buy'?'lowest':'highest';
    const controls=selector('spotExecutionPeriod',[['7','7 days'],['30','30 days'],['90','90 days'],['365','365 days']],spotExecutionPeriod)+selector('spotExecutionSize',FIXED_BUY_GNS_SIZES.map(x=>[String(x),fmt(x,0)+' GNS']),spotExecutionSize)+selector('spotExecutionSide',[['buy','Buy'],['sell','Sell']],spotExecutionSide);
    const points=rows.flatMap(r=>r.history.filter(x=>x.value!==null).map(x=>x.value)),max=Math.max(1,Math.ceil(Math.max(0,...points)));
    const rec=w.fixed_execution_history?.schema===1?w.fixed_execution_history.recovery:null;
    return panel('Historical equal-quantity spot execution','Fixed latest USD-priced full-fill cohort within each scope. '+direction+' for '+fmt(size,0)+' GNS; '+rule+' observed single-venue value each date. Venue may change within the cohort, but any missing member leaves a gap.',controls+(rec?'<p class="sub">Archive recovery: '+esc(fmt(rec.retained_days,0))+' retained dates · '+esc(fmt(rec.pending_days,0))+' known dates awaiting replay · '+esc(fmt(arr(rec.failed_sources).length,0))+' failed sources. Latest daily observations, not daily average prices.</p>':'<p class="sub">Historical exact-quantity archives require Monitor v0.7.552+. Current quotes are shown when available.</p>')+table(['Scope','Fixed cohort / latest candidates','Complete dates','Latest USD','Latest venue'],rows,r=>{const x=r.history.at(-1);return [esc(r.label),r.keys.length+' / '+r.candidates,r.history.filter(h=>h.value!==null).length+' / '+days,vaultDollar(x?.value),esc(x?.best||'—')];})+chartGroup(...rows.filter(r=>r.history.some(x=>x.value!==null)).map(r=>chart(r.label+' · '+direction+' · '+fmt(size,0)+' GNS (USD)',r.history,'value',vaultDollar,null,86400000,false,Number.isSafeInteger(max)?max:null)))+researchDetails('comparison/fixed-quantity-history-cohort','Historical execution cohort and coverage',()=>table(['Scope','Cohort members','Date','Observed / expected','USD','Best observed venue'],rows.flatMap(r=>r.history.filter(h=>h.read||h.value!==null).map(h=>({r,h}))),({r,h})=>[esc(r.label),esc(r.cohort.join('; ')),esc(h.day),h.read+'/'+r.keys.length,vaultDollar(h.value),esc(h.best||'—')]))+'<p class="sub">Pool fees included in DEX simulations; no CEX account fees, gas, bridges, routing, interpolation or assumed currency parity. The selected cohort may differ across quantities, sides or the latest snapshot.</p>');
}
function fixedSellComparison(d,observed){
    const c=d.exchange_depth||{},dex=d.dex_quotes||{},ref=dex.sell_comparison_reference??c.sell_comparison_reference;
    const now=Date.parse(observed)/1000,price=observedFeeAmount(ref?.price_usd),stamp=ref?.timestamp;
    if(ref?.schema!==1||!(price>0)||!Number.isSafeInteger(stamp)||!Number.isFinite(now)||Math.abs(stamp-now)>3600||!Array.isArray(ref.sizes)||ref.sizes.length!==5)return null;
    if(c.sell_comparison_reference&&dex.sell_comparison_reference&&JSON.stringify(c.sell_comparison_reference)!==JSON.stringify(dex.sell_comparison_reference))return null;
    const sizes=ref.sizes;
    if(sizes.some((s,i)=>s.target_usd!==FIXED_SELL_TARGETS[i]||!Number.isSafeInteger(s.gns)||s.gns<=0||Math.abs(s.gns-Math.floor(s.target_usd/price))>1)||new Set(sizes.map(s=>s.gns)).size!==5)return null;
    const rows=[],seen=new Set(),dupes=new Set();
    const put=(r,type)=>{
        const key=type==='CEX'?r.venue+'/'+r.pair:r.chain+'/'+addressKey(r.address),t=type==='CEX'?Date.parse(r.observed_at)/1000:r.timestamp;
        if(!key||!Number.isFinite(t)||Math.abs(t-stamp)>3600||Math.abs(t-now)>3600)return;
        if(type==='CEX'&&(!r.venue||!['EUR','USDT'].includes(r.quote_currency)||r.pair!=='GNS/'+r.quote_currency||r.status!=='observed'))return;
        if(type==='DEX'&&(!addressKey(r.address)||!addressKey(r.quote_token)||!Number.isSafeInteger(r.block)||r.block<1||!/^0x[0-9a-f]{64}$/i.test(r.block_hash||'')||r.status!=='simulated'))return;
        const k=type+'/'+key;if(seen.has(k)){dupes.add(k);return;}seen.add(k);
        const fx=type==='CEX'?ref.quote_marks?.[r.quote_currency]:{usd:r.quote_price_usd,timestamp:r.quote_price_timestamp};
        const mark=observedFeeAmount(fx?.usd),usdMark=mark>0&&Number.isSafeInteger(fx?.timestamp)&&Math.abs(fx.timestamp-t)<=3600&&Math.abs(fx.timestamp-stamp)<=3600?mark:null;
        const cells=sizes.map(s=>{const matches=arr(r.fixed_sell_quotes).filter(x=>x.target_usd===s.target_usd&&x.gns===s.gns);if(matches.length!==1)return {status:'unavailable'};const x=matches[0],q=observedFeeAmount(x.quote_out),full=type==='CEX'?x.status==='quoted'&&observedFeeAmount(x.filled_gns)===s.gns:x.status==='simulated';
            if(!full||!(q>0))return {status:['insufficient_returned_depth','insufficient_liquidity'].includes(x.status)?x.status:'unavailable'};
            const out=usdMark===null?null:q*usdMark,shortfall=out===null?null:100*(1-out/(s.gns*price));
            return {status:'full',q,out:Number.isFinite(out)?out:null,shortfall:Number.isFinite(shortfall)?shortfall:null};});
        rows.push({k,type,label:type==='CEX'?r.venue:chain(r.chain)+' · '+(r.venue||'DEX')+' · '+(r.pair||r.address.slice(0,10)),currency:r.quote_currency||r.quote_token,cells});
    };
    for(const r of arr(c.rows))put(r,'CEX');for(const r of arr(dex.rows))put(r,'DEX');
    const valid=rows.filter(r=>!dupes.has(r.k)),best=sizes.map((s,i)=>valid.filter(r=>r.type==='DEX'&&r.cells[i].out!==null&&Number.isFinite(r.cells[i].out)).sort((a,b)=>b.cells[i].out-a.cells[i].out)[0]||null);
    return {sizes,price,rows:valid,best};
}
function fixedSellComparisonPanel(d){
    const v=fixedSellComparison(d,data.observed_at);
    if(!v)return panel('Equal-input sell execution','Same GNS input across venues; existing native quote-target estimates remain separate.',callout('No fresh fixed-input comparison in this publication. Run the updated Monitor.'));
    const cell=(x,r)=>x?.status==='full'?esc(fmt(x.q,4)+' '+(addressKey(r.currency)?r.currency.slice(0,8)+'…':r.currency||'counter-token'))+(x.out===null?' · USD mark unavailable':'<br><strong>'+esc(usd(x.out))+'</strong> · '+esc(signed(x.shortfall,2))+'% shortfall'):esc(x?.status==='insufficient_returned_depth'?'Not filled by returned book':x?.status==='insufficient_liquidity'?'Insufficient pool liquidity':'Unavailable');
    const best=v.best.map((r,i)=>r?cell(r.cells[i],r)+'<br>'+esc(r.label):'—');
    return panel('Equal-input sell execution','Same whole-GNS input derived from the Arbitrum GNS USD mark. Shortfall = 1 − marked USD proceeds / reference input value; includes market price divergence, not pure price impact. DEX pool fees included; CEX account fees and gas excluded. USD conversion uses matching observed marks only, not assumed stablecoin parity. Not executable routing.',table(['Venue / pool',...v.sizes.map(s=>usd(s.target_usd,0)+' · '+fmt(s.gns,0)+' GNS')],v.rows,r=>[esc(r.label+' · '+r.type),...r.cells.map(x=>cell(x,r))])+table(['Single-pool comparison',...v.sizes.map(s=>usd(s.target_usd,0))],[best],r=>['Best observed modeled DEX pool (not a route)',...r]));
}
function dexRawQuotePanel(d){
    const dq=d.dex_quotes||{}, qr=dexScope(dq.rows), excluded=dexScope(dq.excluded), simulated=qr.filter(r=>r.status==='simulated');
    return panel('DEX swap quotes','Verified single-pool simulations at the pinned block. Buy = exact GNS output; sell = exact GNS input. Amounts are in each pool’s counter-token, not USD. Pool fee included; gas and multi-hop routing excluded.',
        kpis(kpi('Pools quoted',`${simulated.length}/${qr.length}`,'Verified candidates with a simulated side'),kpi('Unsupported / unverified pools',fmt(excluded.length,0),'Not included in quotes'))+
        (qr.length?table(['Chain / pair','GNS size','Buy cost (counter-token)','Sell proceeds (counter-token)','Fee','Block','Status / details'],qr.flatMap(r=>(arr(r.quotes).length?arr(r.quotes):[{}]).map(q=>({...r,...q}))),r=>[esc(chain(r.chain)+' · '+(r.pair||'Uniswap V3')),vaultAmount(r.gns),fmt(r.buy_quote,8),fmt(r.sell_quote,8),num(r.fee_pips)===null?'—':pct(Number(r.fee_pips)/10000),fmt(r.block,0),esc(r.buy_status||r.status)+' / '+esc(r.sell_status||r.status)+' '+detailsButton([['Pool',addressLink(r.chain,r.address)],['Counter-token',addressLink(r.chain,r.quote_token)],['Quoter',addressLink(r.chain,r.quoter)],['Deployment',link(r.deployment_source,'Deployment docs')],['Block hash',esc(r.block_hash)]])]):'')+
        (simulated.length?'':callout(dq.status==='not_collected'||!dq.status?'No swap quotes in this snapshot. Run the updated collector.':'No verified swap simulation succeeded.'))+
        (excluded.length?`<details class="holdings-detail"><summary>Excluded pools (${excluded.length})</summary>${table(['Chain / venue','Pool','Reason'],excluded,r=>[esc(chain(r.chain)+' · '+r.venue),addressLink(r.chain,r.address),esc(r.reason)])}</details>`:''));
}
// Dedicated DEX workbench. Keep both bin charts visible; lazy-build audit tables.
function dexMarketPage(){
    const d=a().gns_distribution||{},rows=arr(d.rows),price=num(audit().valuation?.price_usd),four=num(audit().four_chain_effective_supply),val=v=>num(v)!==null&&price!==null?Number(v)*price:null;
    const rowsFor=kind=>rows.filter(r=>r.category===kind&&(selectedChain==='all'?['arbitrum','base','polygon','megaeth'].includes(r.chain):r.chain===selectedChain));
    const chainDex=()=>{let cs=[...new Set([...arr(data.chains).map(r=>r.chain),...arr(d.discovery).map(r=>r.chain),...rows.map(r=>r.chain)])];return table(['Chain','Identified GNS','USD mark','Pools read','Discovery'],cs.filter(c=>selectedChain==='all'?['arbitrum','base','polygon','megaeth'].includes(c):selectedChain===c),c=>{let rs=rowsFor('dex').filter(r=>r.chain===c),good=rs.filter(r=>num(r.balance_gns)!==null),amount=good.length?sum(...good.map(r=>r.balance_gns)):null;return [esc(chain(c)),fmt(amount,4),usd(val(amount)),esc(good.length+'/'+rs.length),esc(arr(d.discovery).find(r=>r.chain===c)?.status||'Not collected')];});};
    const aggregate=dexAggregateInventoryPanel(true),qr=dexScope(d.dex_quotes?.rows);
    const jump=[['dex-depth','Price target & impact'],['dex-aggregate','Market bins'],['dex-pool','Pool explorer'],['dex-history','Liquidity history'],['dex-events','LP events'],['dex-turnover','Swap history'],['dex-fees','Trading fees'],['dex-ownership','Ownership'],['dex-markets','Markets & evidence']];
    const section=(id,body)=>`<section class="dex-workbench-section" id="${id}" tabindex="-1">${body}</section>`;
    return head('GNS markets','GNS liquidity across decentralized exchanges.')+distributionSectionTabs('dex')+
    (d.status!=='collected'?callout('No staking or exchange observations in this snapshot. Run the updated collector to populate this page.'):'')+
    `<div class="dex-workbench"><div class="dex-workbench-top">${selector('chainFilter',[['all','Four core chains'],...[...new Set([...arr(data.chains).map(r=>r.chain),...rows.map(r=>r.chain)])].map(c=>[c,chain(c)])],selectedChain)}<nav class="dex-workbench-nav" aria-label="DEX liquidity sections">${jump.map(([id,label])=>`<button type="button" data-dex-jump="${id}">${label}</button>`).join('')}</nav></div>`+
    `<div class="dex-market-summary">${spotActivitySummary(d,a().delisting_watch||{},selectedChain,'dex',rowsFor('dex'),price,four,true)}</div>`+
    section('dex-depth',(dexTargetDepthPanel()||panel('Modeled cumulative depth to target price','', '<p class="empty">No comparable pool price reference for target-depth estimates.</p>'))+researchDetails('dex/fixed-sell','Fixed-size sell comparison',()=>fixedSellComparisonPanel(d))+researchDetails('dex/cross-venue-depth','Cross-venue depth comparison',()=>crossVenueDepthPanel(arr(d.exchange_depth?.rows),dexPoolProfiles(),selectedChain==='all'?'Four core chains':chain(selectedChain)))+researchDetails('dex/depth-venues','Per-pool depth and coverage',()=>standardDepthPanel([],dexPoolProfiles())))+section('dex-aggregate',aggregate.inventory)+section('dex-pool',dexPoolLiquidity())+
    section('dex-history',researchDetails('dex/workbench/dex-history','Historical liquidity comparison',()=>dexHistoricalLiquidityPanel()))+section('dex-events',researchDetails('dex/workbench/dex-events','Historical liquidity additions & removals',()=>dexLiquidityEventsPanel()))+section('dex-turnover',dexVolumeByNetworkPanel(d,a().delisting_watch||{},selectedChain,'dex')+researchDetails('dex/workbench/dex-turnover','Historical swaps & volume',()=>dexSwapHistoryPanel()))+section('dex-fees',researchDetails('dex/workbench/dex-fees','Historical trading fees',()=>dexExplicitFeeHistoryPanel()))+section('dex-ownership',researchDetails('dex/ownership-evidence','Protocol-owned and third-party liquidity evidence',()=>dexOwnershipPanel()))+
    section('dex-markets',panel('Decentralized exchanges','Market execution and listing evidence. Pool custody is separate from executable liquidity.',researchDetails('dex/custody-by-network','Pool custody by network',chainDex)+`<p class="sub"><a href="#treasury/liquidity">Protocol-owned liquidity positions →</a></p>`+
      researchDetails('dex/venue','Venue breakdown',()=>dexVenueValueTable(dexPoolProfiles()))+
      researchDetails('dex/participant-directory','Pool addresses grouped by venue',()=>participantWalletDirectory(d,data,'dex',selectedChain,price,four))+
      researchDetails('dex/individual-pools','Individual modeled pools & full LP values',()=>table(['Chain / venue / pair','GNS balance','GNS-only USD mark','Full LP value (USD)','Coverage','Pool'],dexSortedPools(dexPoolProfiles()),r=>[esc(chain(r.chain)+' · '+(r.venue||r.name||'DEX')+' · '+(r.pair||'')),vaultAmount(r.balance_gns),usd(val(r.balance_gns)),vaultDollar(dexPoolFullValue(r)),esc(dexPoolStatus(r)),assetContractCell(r.chain,r.address,'Pool')]))+
      researchDetails('dex/execution','DEX execution prices · simulated',()=>dexExecutionPrices(qr))+
      researchDetails('distribution/raw-dex-quotes','Raw DEX swap quotes',()=>dexRawQuotePanel(d))+
      researchDetails('dex/contract-custody','DEX contract custody · known capital',aggregate.accounting)+
      researchDetails('distribution/market-discovery','Market listings & missing address coverage',()=>spotDiscoveryPanel(d,'dex',selectedChain))+
      researchDetails('dex/discovery','DEX discovery coverage',()=>panel('DEX discovery coverage','Configured pools and public discovery candidates; not exhaustive.',table(['Chain','Fresh block','Discovery','Candidates','Selected','Source'],dexScope(d.discovery),r=>[esc(chain(r.chain)),yes(r.fresh),esc(r.status),fmt(r.returned_candidates,0),fmt(r.selected,0),link(r.source,'Discovery')])))))+'</div>';
}

// Trader staking is a changing open-position cohort, not a transfer series.
function traderStakeHistoryPanel(scope='all'){
    const history=arr(a().gns_distribution?.trader_stake_history?.rows);
    const rows=history.map(r=>{const m=arr(r.chains).find(x=>x.chain===scope);return {...r, value:scope==='all'?num(r.complete_gns):m?.status==='complete_cohort'?num(m.gns):null};});
    const valid=rows.filter(r=>r.value!==null), latest=valid.at(-1), first=valid[0];
    const detail=history.slice(-30).reverse().flatMap(r=>arr(r.chains).filter(m=>scope==='all'||m.chain===scope).map(m=>({...m,day:r.day})));
    const partialRows=history.map(r=>{const marks=arr(r.chains).filter(m=>scope==='all'||m.chain===scope), usable=marks.length>0&&marks.every(m=>num(m.gns)!==null&&num(m.gns)>=0)&&new Set(marks.map(m=>m.observed_at)).size===1;return {...r,observed:usable?marks.reduce((total,m)=>total+Number(m.gns),0):null};});
    const partialChart=partialRows.some(r=>r.observed!==null&&num(r.complete_gns)===null)||scope!=='all'&&history.some(r=>arr(r.chains).some(m=>m.chain===scope&&m.status==='partial_cohort'));
    return panel('Historical GNS staked by traders','Daily snapshots of wallets with returned open positions. Cohorts change as traders open and close positions; changes are not staking deposits or withdrawals. Ordinary and vested GNS are included; gGNS discount deposits are excluded.',
        kpis(tokenKpi('Latest complete observation',latest?.value,latest?.day||'Not available'),kpi('Complete observation days',fmt(valid.length,0),scope==='all'?'Four networks at a common snapshot':chain(scope)),kpi('Observed change (GNS)',valid.length>1?fmt(latest.value-first.value,2):'—',valid.length>1?first.day+' → '+latest.day:'At least two complete days required'))+
        chart('Trader GNS stake · '+(scope==='all'?'Four core chains':chain(scope)),rows,'value',v=>fmt(v,2))+
        (partialChart?researchDetails('trader-stake-observed/'+scope,'Observed wallet subset (coverage varies)',()=>'<p class="sub">Amounts include partial wallet or network coverage. Not comparable as total stake or a fixed cohort; never extrapolated.</p>'+chart('Observed trader stake subset',partialRows,'observed',v=>fmt(v,2))):'')+
        researchDetails('trader-stake-history/'+scope,'Daily network evidence · last 30 observed dates',()=>table(['Date','Chain','Observed GNS','Ordinary GNS','Vested GNS','Wallets checked','Coverage'],detail,m=>[esc(m.day),esc(chain(m.chain)),vaultAmount(m.gns),vaultAmount(m.regular_gns),vaultAmount(m.vested_gns),esc(fmt(m.wallets_read,0)+' / '+fmt(m.cohort_wallets,0)),esc(m.status==='complete_cohort'?'Complete returned cohort':'Partial cohort')]))+
        (!history.length?'<p class="sub">No retained trader stake history yet. Publish a snapshot with Monitor v0.7.203 or later.</p>':''));
}

function identifiedHoldingsEvidencePanel(){
    const d=a().gns_distribution||{},rows=arr(d.rows),four=num(audit().four_chain_effective_supply),price=num(audit().valuation?.price_usd),p=v=>num(v)!==null&&four>0?Number(v)/four*100:null,val=v=>num(v)!==null&&price!==null?Number(v)*price:null;
    const h=arr(d.history),days=({'1d':1,'7d':7,'30d':30,'365d':365})[distributionPeriod],today=String(data.observed_at).slice(0,10),end=Date.parse(today),cutoff=days?end-days*86400000:-Infinity;
    const status=r=>({stake_read:'Stake verified on-chain',balance_read:'Balance verified on-chain',stale_or_missing_block:'Stale or missing block',staking_token_unverified:'Staking token unverified',stake_counter_unavailable_or_unbacked:'Stake counter unavailable or exceeds custody',token_decimals_unavailable:'GNS token decimals read failed',token_balance_unavailable:'GNS balance read failed',pool_membership_unverified:'Pool membership unverified',vault_token_unverified:'Vault asset unverified',lending_token_unverified:'Lending market asset unverified',category_conflict:'Conflicting address categories',unavailable:'Legacy snapshot: detailed reason not recorded'}[r.status]||r.status||'Not collected');
    const held=d.identified_holdings||{}, heldNames={staking:'Official staking contracts',legacy_staking:'Legacy staking contracts',vault:'gGNS collateral vault',cex:'Identified CEX wallets',dex:'Identified DEX pools',lending:'Lending markets'};
    const heldStatus=held.complete_identified?'All identified addresses read':num(held.gns)!==null?`${held.read_count??'?'} / ${held.expected_count??'?'} addresses read · incomplete`:'Not collected';
    const missingRows=rows.filter(r=>['arbitrum','base','polygon','megaeth'].includes(r.chain)&&(num(r.balance_gns)===null||['category_conflict','stale_or_missing_block'].includes(r.status)||arr(d.discovery).some(g=>g.chain===r.chain&&g.fresh===false)));
    const missingByChain=Object.entries(missingRows.reduce((out,r)=>(out[r.chain]=(out[r.chain]||0)+1,out),{}));
    const collectedAt=d.observed_at||data.observed_at, age=Date.now()-Date.parse(collectedAt);
    const custodyProvenance=`<p class="sub">Balance observation: ${esc(dt(collectedAt))} · Collector: ${esc(d.collector_version||'Unverified (legacy snapshot)')}${Number.isFinite(age)&&age>7200000?' · Stale (over 2 hours)':''}. Publication builder: ${esc(data.publisher_version||data.collector_version||'Unknown')}.</p>`;
    const coverageNotice=missingByChain.length?`<p class="sub">Unread addresses: ${missingByChain.map(([c,n])=>esc(chain(c))+' '+n).join(' · ')}. Missing balances are excluded, not treated as zero.</p>`:'';
    const observedHistory=h.filter(r=>Date.parse(r.day)>=cutoff&&Date.parse(r.day)<=end&&Date.parse(r.observed_at)<=Date.parse(data.observed_at)).map(r=>({...r,observed:r.identified_observation|| (r.totals?.identified_holdings?{gns:r.totals.identified_holdings.gns,complete_identified:true,coverage_key:r.totals.identified_holdings.coverage_key}:null)}));
    if(num(held.gns)!==null&&Number.isFinite(end)){
        const live={day:today,observed_at:data.observed_at,observed:held};
        const i=observedHistory.findIndex(r=>r.day===today);if(i<0)observedHistory.push(live);else observedHistory[i]=live;
    }
    const backfill=d.history_backfill;
    const recoveryNote=backfill?`<details class="holdings-detail"><summary>Historical archive recovery · ${fmt(backfill.retained_recovered_days,0)} retained dates</summary><p>Recovered this run: ${esc(arr(backfill.recovered_days).join(', ')||'None')} · Failed: ${esc(arr(backfill.failed_days).join(', ')||'None')} · Candidate dates: ${fmt(backfill.candidate_days,0)}</p><p class="muted">Recovered observations retain their original address registry and date. Different registries are excluded from the comparable trend.</p></details>`:'';
    const holdingsEvidence=recoveryNote+panel('Observed holdings · partial scope','Individual daily observations; coverage may change. Not a comparable balance trend. Missing addresses are not zero.',table(['day','Observed GNS','Addresses read','Coverage'],observedHistory.filter(r=>r.observed).slice().sort((a,b)=>b.day.localeCompare(a.day)),r=>[esc(r.day),fmt(r.observed.gns,2),r.observed.expected_count==null?'Not recorded':esc(r.observed.read_count+'/'+r.observed.expected_count),(r.observed.complete_identified?'Complete identified':'Partial')+(r.archive_recovered?' · Archive recovered':'')]));
    const registry=d.registry_history;
    const registryChanges=registry?`<details class="holdings-detail"><summary>Tracked address additions &amp; removals (${arr(registry.changes).length} retained observations)</summary><p class="muted">${registry.status==='current_unverified'?'Current discovery incomplete; previous comparable registry retained.':'Changes to the list of tracked addresses, not movements of GNS. Complete identified registries only.'} Removed means no longer selected, not closed or empty. Registry changes are not token flows.</p>${table(['Observed','Change','Chain / address','Category'],arr(registry.changes).slice().reverse().flatMap(c=>[...arr(c.added).map(r=>({...r,day:c.to,change:'Added'})),...arr(c.removed).map(r=>({...r,day:c.to,change:'No longer selected'})),...arr(c.recategorized).map(r=>({...r.after,day:c.to,change:'Category changed'}))]),r=>[esc(r.day),esc(r.change),esc(chain(r.chain))+' · '+addressLink(r.chain,r.address,r.name||r.address),esc(heldNames[r.category]||r.category)])}</details>`:'';
    const holdingsPanel=panel('Total identified GNS holdings','Actual GNS balances at distinct addresses on the four core chains. CEX wallets may not be smart contracts. Includes underlying GNS in gGNS vaults, not gGNS shares. No trader stake, treasury LP claim or bridge balance is added twice. This is identified coverage, not all market holdings.',
        kpis(tokenKpi('Total identified GNS holdings',held.gns,heldStatus,'Four core chains. Identified address coverage only.'),kpi('Share of effective supply',pct(p(held.gns)),'Four-chain effective supply'),kpi('Value of identified holdings',usd(val(held.gns)),num(held.expected_count)!==null?`${fmt(held.read_count,0)} / ${fmt(held.expected_count,0)} addresses read`:'Not collected'))+
        table(['Category','GNS held','Share of supply','USD value','Addresses read'],arr(held.categories),r=>[esc(heldNames[r.key]),vaultAmount(r.gns),pct(p(r.gns)),usd(val(r.gns)),esc(r.read_count+'/'+r.expected_count)])+
        `<details class="holdings-detail"><summary>Chain breakdown</summary>${table(['Chain','GNS held','Share of supply','Addresses read'],arr(held.chains),r=>[esc(chain(r.key)),vaultAmount(r.gns),pct(p(r.gns)),esc(r.read_count+'/'+r.expected_count)])}</details>`+ (missingRows.length?`<details class="holdings-detail"><summary>Unread addresses and reasons (${missingRows.length})</summary>${table(['Chain / address','Category','Reason'],missingRows,r=>[esc(chain(r.chain))+' · '+addressLink(r.chain,r.address,r.name||r.address),esc(heldNames[r.category]||r.category),esc(arr(d.discovery).some(g=>g.chain===r.chain&&g.fresh===false)?'Stale or missing block':status(r))])}</details>`:'')+custodyProvenance+coverageNotice+registryChanges+researchDetails('distribution/observation-evidence','Observed holdings (coverage evidence)',selector('distributionPeriod',periodOptions,distributionPeriod)+holdingsEvidence));
    return holdingsPanel;
}
function spotOverviewRows(){
    const books=arr(a().gns_distribution?.exchange_depth?.rows),profiles=dexPoolProfiles(rs=>dexScope(rs,'all'));
    return crossVenueDepthRows(books,profiles,Date.parse(data.observed_at),Date.parse(data.completed_at||data.observed_at));
}
function spotOverviewDepth(){return liveDepthSummary(spotOverviewRows());}
function spotOverviewVolume(type,d,w,scope='all'){
    const core=r=>scope==='all'?['arbitrum','base','polygon','megaeth'].includes(r.chain):r.chain===scope,key=r=>r.chain&&addressKey(r.address)?r.chain+'/'+addressKey(r.address):null;
    if(type==='CEX'){
        const raw=arr(w.ticker_rows),id=r=>r.venue&&r.quote_currency?r.venue+'/'+r.quote_currency:null,rows=uniqueSpotObservations(raw,id,['status','volume_quote']);
        const currencies=[...new Set(raw.map(r=>r.quote_currency).filter(Boolean))].sort();
        return {total:new Set(raw.map(id).filter(Boolean)).size,groups:currencies.map(currency=>({currency,...observedSpotSum(rows.filter(r=>r.quote_currency===currency),r=>r.status==='observed'?r.volume_quote:null)}))};
    }
    const raw=arr(w.dex_volume_pools).filter(core),rows=uniqueSpotObservations(raw,key,['reported_volume_24h_usd']),ids=new Set([...raw,...arr(d.rows).filter(r=>r.category==='dex'&&core(r))].map(key).filter(Boolean));
    return {total:ids.size,groups:[{currency:'USD',...observedSpotSum(rows,r=>r.reported_volume_24h_usd)}]};
}
function spotOverviewVolumeText(type,d,w,scope='all'){
    const v=spotOverviewVolume(type,d,w,scope),read=v.groups.reduce((n,r)=>n+r.read,0),text=v.groups.filter(r=>r.value!==null).map(r=>compactAmountLabel(r.value)+' '+r.currency).join(' · ')||'—';
    return kpi('Reported 24h volume',text,read+'/'+v.total+' feeds · '+(type==='CEX'?'native quotes; no assumed parity':'USD pool reports; routes may repeat'));
}
function spotMarketKpis(type,depth,d={},w={},scope='all'){
    const buy=depth[type+'buy'],sell=depth[type+'sell'],unit=type==='CEX'?'books':'pools';
    const hint=x=>x.count+'/'+x.total+' '+unit+' observed'+(x.count<x.total?' · partial coverage':'')+(x.limited?' · '+x.limited+' bounded':'');
    return kpis(spotOverviewVolumeText(type,d,w,scope),tokenKpi('GNS buy capacity · +'+depth.band+'%',buy.gns,hint(buy)),tokenKpi('GNS sell capacity · −'+depth.band+'%',sell.gns,hint(sell)));
}
function spotOverviewCard(type,depth,d={},w={}){
    const route=type.toLowerCase();
    return panel(type+' markets','CEX buys consume asks and sells consume bids. DEX depth stops at the first gap or verified boundary. Before fees; partial observations, not a routed quote.',spotMarketKpis(type,depth,d,w)+`<p class="sub"><a href="#distribution/${route}">Explore ${type} markets →</a></p>`);
}
function spotObservedShare(c,d){
    if(!Number.isFinite(c)||!Number.isFinite(d)||c<0||d<0||c+d<=0||!Number.isFinite(c+d))return null;
    return 100*c/(c+d);
}
function spotOverviewShare(depth){
    return panel('Share of observed GNS depth','Available subtotals only; bounded or missing observations can distort shares. Not global market share.',table(['Side','CEX share','DEX share','Books / pools observed'],['sell','buy'],side=>{const c=depth['CEX'+side],d=depth['DEX'+side],share=spotObservedShare(c.gns,d.gns);return [side==='buy'?'Buy +'+depth.band+'%':'Sell −'+depth.band+'%',pct(share),pct(share===null?null:100-share),c.count+'/'+c.total+' · '+d.count+'/'+d.total];}));
}
function spotVenueCoverage(rows,type,band){
    return rows.filter(r=>r.type===type).map(r=>({...r,buy:r.depth(band,'buy'),sell:r.depth(band,'sell')}));
}
function spotCoverageLine(rows,type,band){
    const group=spotVenueCoverage(rows,type,band),labels=side=>group.filter(r=>r[side]).map(r=>r.label).join(', ')||'None',missing=group.filter(r=>!r.buy&&!r.sell).map(r=>r.label).join(', ')||'None';
    return `<p class="sub"><strong>${esc(type)} coverage:</strong> Buy: ${esc(labels('buy'))} · Sell: ${esc(labels('sell'))} · Neither side: ${esc(missing)}.</p>`;
}
function spotDexCoverage(rows,band){
    const groups=new Map();for(const r of spotVenueCoverage(rows,'DEX',band)){const key=JSON.stringify([r.source.chain,r.source.venue||'Unknown DEX']),g=groups.get(key)||{chain:r.source.chain,venue:r.source.venue||'Unknown DEX',total:0,buy:0,sell:0};g.total++;if(r.buy)g.buy++;if(r.sell)g.sell++;groups.set(key,g);}
    return [...groups.values()].sort((a,b)=>a.chain.localeCompare(b.chain)||a.venue.localeCompare(b.venue));
}
function spotDexCoveragePanel(rows,band){const groups=spotDexCoverage(rows,band);return groups.length?'<h3>DEX coverage by network and venue</h3>'+table(['Network','Venue','Buy pools','Sell pools'],groups,r=>[esc(chain(r.chain)),esc(r.venue),r.buy+'/'+r.total,r.sell+'/'+r.total]):'<p class="sub">No identified DEX pool observations.</p>';}
function spotVenueContributions(rows,type,band){
    const group=spotVenueCoverage(rows,type,band),cell=(r,x)=>x?(vaultAmount(x.g,'GNS')+' · '+(type==='CEX'?vaultAmount(x.q,r.source.quote_currency):vaultDollar(x.usd))+' <span class="sub">'+esc(x.status)+'</span>'):'—';
    return table(['Venue / pair','Buy capacity / cost','Sell capacity / proceeds','Evidence'],group,r=>[esc(r.label)+(type==='DEX'?' '+addressLink(r.source.chain,r.source.address,'Pool'):''),cell(r,r.buy),cell(r,r.sell),esc(r.duplicate?'Duplicate excluded':!r.fresh?'Outside snapshot time or unavailable':r.buy||r.sell?'Observed / modeled':'No eligible depth at selected band')]);
}
function spotOverviewComparison(depth,rows=[]){
    const quotes=x=>Object.entries(x.quotes||{}).map(([k,v])=>vaultAmount(v,k)).join(' · ')||'—';
    return panel('Spot liquidity comparison','CEX native quote amounts are not converted at assumed parity. DEX USD amounts are modeled; priced subset coverage is shown. Neither is a simultaneous route.',table(['Metric','CEX','DEX'],['buy','sell'].flatMap(side=>[{side,quantity:true},{side,quantity:false}]),({side,quantity})=>{const c=depth['CEX'+side],d=depth['DEX'+side],band=(side==='buy'?' +':' −')+depth.band+'%';return quantity?[(side==='buy'?'GNS buy depth':'GNS sell depth')+band,vaultAmount(c.gns,'GNS'),vaultAmount(d.gns,'GNS')]:[(side==='buy'?'Buy cost':'Sale proceeds')+' ·'+band,quotes(c),vaultDollar(d.usd)+' ('+d.priced+'/'+d.count+' priced)'];})+(rows.length?spotCoverageLine(rows,'CEX',depth.band)+researchDetails('distribution/spot-cex-contributions','Individual CEX contributions',()=>spotVenueContributions(rows,'CEX',depth.band)):''));
}
// Fixed latest-report cohorts prevent changing market coverage from appearing as turnover changes.
// Rolling 24h snapshots are observations, never additive daily trading volume.
// Use the longer daily archive as well as recent hourly samples. The latest
// collection mark wins, even when that mark has an unavailable observation.
function spotVolumeMarks(w,anchor,days){
    const end=Date.parse(anchor), latest=Date.parse(w?.observed_at);
    if(!Number.isFinite(end)||!Number.isFinite(latest)||latest>end||!Number.isSafeInteger(days)||days<1||days>365)return [];
    const cutoff=Math.floor(end/86400000)*86400000-(days-1)*86400000;
    return delistingMarks([...arr(w.liquidity_daily),...arr(w.history),w],false,anchor).filter(r=>Date.parse(r.day)>=cutoff);
}
function individualSpotVolumeHistory(w,anchor,days=30){
    const marks=spotVolumeMarks(w,anchor,days), series=new Map();
    const types=[{type:'CEX',rows:m=>arr(m.ticker_rows),key:r=>typeof r?.venue==='string'&&r.venue&&typeof r.quote_currency==='string'&&r.quote_currency?JSON.stringify(['CEX',r.venue,r.quote_currency]):null,fields:['status','volume_quote'],currency:r=>r.quote_currency,label:r=>r.venue+' · GNS/'+r.quote_currency,get:r=>r.status==='observed'?num(r.volume_quote):null},
        {type:'DEX',rows:m=>arr(m.dex_volume_pools),key:r=>['arbitrum','base','polygon','megaeth'].includes(r?.chain)&&addressKey(r.address)?JSON.stringify(['DEX',r.chain,addressKey(r.address)]):null,fields:['reported_volume_24h_usd'],currency:()=> 'USD',label:r=>chain(r.chain)+' · '+(r.venue||'DEX')+' · '+(r.pair||'GNS pool')+' · '+addressKey(r.address).slice(0,8)+'…'+addressKey(r.address).slice(-4),get:r=>num(r.reported_volume_24h_usd)}];
    for(const mark of marks)for(const def of types){
        const raw=def.rows(mark).filter(r=>def.key(r));
        for(const row of raw){const key=def.key(row),prev=series.get(key);series.set(key,{key,type:def.type,currency:def.currency(row),label:def.label(row),chain:row.chain,address:row.address,observations:prev?.observations||new Map(),liquidity:prev?.liquidity||new Map()});}
        for(const row of uniqueSpotObservations(raw,def.key,def.fields)){const v=def.get(row);if(v!==null&&Number.isFinite(v)&&v>=0)series.get(def.key(row)).observations.set(mark.day,v);}
        if(def.type==='DEX')for(const row of uniqueSpotObservations(raw,def.key,['reported_volume_24h_usd','reported_liquidity_usd'])){const v=num(row.reported_liquidity_usd);if(v!==null&&v>=0&&Number.isFinite(v))series.get(def.key(row)).liquidity.set(mark.day,v);}
    }
    return [...series.values()].map(({observations,liquidity,...r})=>({...r,history:marks.map(m=>{const value=observations.get(m.day)??null,tvl=liquidity.get(m.day)??null,ratio=value!==null&&tvl>0?value/tvl:null;return {day:m.day,observed_at:m.observed_at,value,tvl,turnover_ratio:Number.isFinite(ratio)?ratio:null};})})).sort((a,b)=>a.type.localeCompare(b.type)||a.currency.localeCompare(b.currency)||((b.history.at(-1)?.value??-1)-(a.history.at(-1)?.value??-1))||a.label.localeCompare(b.label));
}
// Only completed calendar days backed by a producer-validated uninterrupted
// scan span. The all-retained summary is validated separately against detail.
function dexCalendarRows(p,anchor,days=30){
    const c=p?.calendar_coverage,s=p?.retainedDaily,end=Math.floor(Date.parse(anchor)/86400000)*86400;
    if(c?.schema!==1||c.status!=='available'||!s||!Array.isArray(c.days)||!Number.isFinite(end)||!Number.isSafeInteger(days)||days<1||days>365)return [];
    const dates=new Map(s.days.map(d=>[d.day,d.actions])),seen=new Set(),out=[];
    for(const d of c.days){
        const t=Date.parse(d.day)/1000;
        if(!Number.isFinite(t)||new Date(t*1000).toISOString().slice(0,10)!==d.day||t>=end||seen.has(d.day)||!['complete','partial','unscanned'].includes(d.status))return [];
        seen.add(d.day);
        if(t<end-days*86400)continue;
        const row={day:d.day,status:d.status,gns:null,quote:null,marked:null,logs:null,ambiguous:null};
        if(d.status==='complete'){
            const b=d.span;
            if(!b||!s.windows||![b.from_block,b.to_block,b.from_timestamp,b.to_timestamp].every(Number.isSafeInteger)||b.from_block<0||b.to_block<b.from_block||b.to_block>p.snapshot_block||b.from_timestamp<s.first_timestamp||b.to_timestamp>s.last_timestamp||b.from_timestamp>=t||b.to_timestamp<t+86400)return [];
            // Reject gaps or inconsistent boundaries in the visible detail.
            const visible=p.windows.filter(w=>w.from_block<=b.to_block&&w.to_block>=b.from_block);
            if(!visible.length){if(s.windows===p.windows.length||!p.windows.length||b.to_block>=p.windows[0].from_block||b.to_timestamp>p.windows[0].from_timestamp)return [];}
            else if(visible.at(-1).to_block!==b.to_block||visible.at(-1).to_timestamp!==b.to_timestamp||visible.some((w,i)=>w.from_block<b.from_block||w.to_block>b.to_block||(i>0&&w.from_block!==visible[i-1].to_block+1)))return [];
            if(visible.length&&visible[0].from_block===b.from_block&&visible[0].from_timestamp!==b.from_timestamp)return [];
            if(visible.length&&visible[0].from_block!==b.from_block&&(visible[0]!==p.windows[0]||s.windows===p.windows.length))return [];
            const actions=dates.get(d.day)||{},directed=['buy','sell'].flatMap(k=>actions[k]?[actions[k]]:[]);
            row.ambiguous=actions.ambiguous?.events??0;
            row.logs=directed.reduce((n,a)=>n+a.events,0)+row.ambiguous;
            if(!Number.isSafeInteger(row.logs))return [];
            if(!row.ambiguous){
                row.gns=dexEventAmount(directed,'gns');row.quote=dexEventAmount(directed,'quote');
                row.marked=directed.every(a=>a.priced_observations===a.observations)?dexEventAmount(directed,'quote_turnover_usd_estimate'):null;
            }
        }
        out.push(row);
    }
    return out.sort((a,b)=>a.day.localeCompare(b.day));
}
function selectedDexCalendarPanel(selected,anchor,days){
    const pool=dexEventPools('dex_swap_history').find(p=>p.chain===selected.chain&&addressKey(p.address)===addressKey(selected.address));
    const rows=dexCalendarRows(pool,anchor,days);
    if(!rows.length)return '<p class="empty">No validated completed-day swap calendar published for this pool yet.</p>';
    const complete=rows.filter(r=>r.status==='complete');
    return '<h3>Indexed daily swap turnover</h3><p class="sub">'+complete.length+' / '+days+' completed calendar days have a continuous retained block scan (midnight boundaries use UTC). Ambiguous swap legs suppress total turnover. USD amounts use historical quote reference marks, not execution prices. A fully scanned empty day is zero; unscanned or partial days remain unavailable.</p>'+chart('GNS turnover · complete scan days',rows,'gns',compactAmountLabel)+chart('Marked USD turnover · complete scan days',rows,'marked',compact)+researchDetails('comparison/individual-swap-calendar','Daily swap coverage and native amounts',()=>table(['Date','Scan coverage','GNS turnover','Quote turnover','Marked USD','Swap logs','Ambiguous logs'],[...rows].reverse(),r=>[esc(r.day),esc(r.status),vaultAmount(r.gns),vaultAmount(r.quote),vaultDollar(r.marked),fmt(r.logs,0),fmt(r.ambiguous,0)]));
}
function individualSpotVolumePanel(w,anchor,days){
    const series=individualSpotVolumeHistory(w,anchor,days),amount=(n,c)=>n===null||n===undefined?'—':compactAmountLabel(n)+' '+c;
    if(!series.length)return '<p class="empty">No retained individual spot market observations for this period.</p>';
    const selected=series.find(r=>r.key===spotVolumeMarket)||series[0];
    const groupTable=table(['Market / pool','Quote unit','Latest daily mark','Observed dates','Last available reading'],series,r=>{const latest=r.history.at(-1),last=r.history.filter(x=>x.value!==null).at(-1);return [esc(r.label)+(r.type==='DEX'?' '+addressLink(r.chain,r.address,'Pool'):''),esc(r.currency),esc(amount(latest?.value,r.currency)),r.history.filter(x=>x.value!==null).length+' / '+days,esc(last?amount(last.value,r.currency)+' · '+last.day.slice(0,10):'—')];});
    return '<p class="sub">Historical-only venues remain selectable, including delisted markets. Latest rows are ordered within each venue type and quote currency; no cross-currency ranking. A missing latest reading stays unavailable even if an older observation exists.</p>'+selector('spotVolumeMarket',series.map(r=>[r.key,r.type+' · '+r.label]),selected.key)+chart(selected.label+' · rolling 24h turnover',selected.history,'value',v=>amount(v,selected.currency))+(selected.type==='DEX'?'<h3>Reported liquidity and turnover efficiency</h3><p class="sub">Same provider observation only. Rolling volume divided by reported current USD liquidity, not average daily TVL or LP yield.</p>'+chart('Reported pool liquidity',selected.history,'tvl',compact)+chart('Rolling turnover / reported liquidity',selected.history,'turnover_ratio',v=>fmt(v,2)+'×')+selectedDexCalendarPanel(selected,anchor,days):'')+researchDetails('comparison/individual-volume-table','All historical CEX pairs and DEX pools',()=>groupTable)+researchDetails('comparison/individual-volume-dates','Selected market daily readings',()=>table(['Date','Collection time','Rolling 24h turnover',...(selected.type==='DEX'?['Reported liquidity','Turnover / liquidity']:[])],[...selected.history].reverse(),r=>[esc(r.day.slice(0,10)),esc(dt(r.observed_at)),esc(amount(r.value,selected.currency)),...(selected.type==='DEX'?[vaultDollar(r.tvl),r.turnover_ratio===null?'—':fmt(r.turnover_ratio,2)+'×']:[])]));
}
function spotVolumeHistory(w,anchor,days=30){
    const end=Date.parse(anchor);if(!Number.isFinite(end)||!Number.isSafeInteger(days)||days<1||days>365)return [];
    const core=r=>['arbitrum','base','polygon','megaeth'].includes(r?.chain);
    const cexKey=r=>typeof r?.venue==='string'&&r.venue&&typeof r.quote_currency==='string'&&r.quote_currency?JSON.stringify([r.venue,r.quote_currency]):null;
    const dexKey=r=>core(r)&&addressKey(r.address)?r.chain+'/'+addressKey(r.address):null;
    const latest=Date.parse(w?.observed_at),validLatest=Number.isFinite(latest)&&latest<=end;
    if(!validLatest)return [];
    const cex=arr(w.ticker_rows),dex=arr(w.dex_volume_pools).filter(core);
    const currencies=[...new Set(cex.filter(cexKey).map(r=>r.quote_currency))].sort();
    const definitions=[...currencies.map(currency=>({type:'CEX',currency,raw:cex.filter(r=>r.quote_currency===currency),key:cexKey,fields:['status','volume_quote'],get:r=>r.status==='observed'?r.volume_quote:null})),{type:'DEX',currency:'USD',raw:dex,key:dexKey,fields:['reported_volume_24h_usd'],get:r=>r.reported_volume_24h_usd}];
    const marks=spotVolumeMarks(w,anchor,days);
    return definitions.map(def=>{
        const keys=new Set(def.raw.map(def.key).filter(Boolean)),expected=keys.size;
        const history=marks.map(r=>{
            const raw=def.type==='CEX'?arr(r.ticker_rows):arr(r.dex_volume_pools).filter(core);
            const rows=uniqueSpotObservations(raw.filter(x=>keys.has(def.key(x))),def.key,def.fields),observed=observedSpotSum(rows,def.get);
            const complete=expected>0&&observed.read===expected&&Number.isFinite(observed.value);
            return {day:r.day,observed_at:r.observed_at,read:observed.read,expected,subtotal:Number.isFinite(observed.value)?observed.value:null,value:complete?observed.value:null};
        });
        return {type:def.type,currency:def.currency,expected,history};
    }).filter(r=>r.expected>0);
}
// Closed daily exchange candles are a separate series from rolling ticker marks.
function cexTakerVolumes(candle){
    const values=candle?.taker;
    const keys=['buy_gns','sell_gns','buy_quote','sell_quote'];
    const valid=value=>typeof value==='string'&&value.length<=240&&/^\d+(?:\.\d+)?$/.test(value);
    if(!keys.every(key=>valid(values?.[key]))||![candle.gns,candle.quote].every(valid))return null;
    const canonical=value=>value.includes('.')?value.replace(/0+$/,'').replace(/\.$/,''):value;
    for(const [unit,total] of [['gns',candle.gns],['quote',candle.quote]]){
        const combined=dexEventAmount([{v:values['buy_'+unit]},{v:values['sell_'+unit]}],'v');
        if(combined===null||canonical(combined)!==canonical(total.replace(/^0+(?=\d)/,'')))return null;
    }
    return Object.fromEntries(keys.map(key=>[key,canonical(values[key].replace(/^0+(?=\d)/,''))]));
}
function cexTakerPanel(markets,days){
    const binance=markets.find(m=>m.venue==='Binance');
    const history=binance?.history||[];
    const valid=history.filter(row=>row.taker);
    if(!valid.length)return '<p class="sub">Binance taker-side volumes are awaiting a successful candle refresh.</p>';
    const view=history.map(row=>({day:row.day,buy:row.taker?Number(row.taker.buy_gns):null,sell:row.taker?Number(row.taker.sell_gns):null}));
    return '<h3>Binance GNS/USDT · executed flow</h3>'+
        '<p class="sub">'+valid.length+'/'+days+' completed UTC days with taker-side data. Buy volume comes from Binance. Sell volume is the daily total minus buy volume. Gate, MEXC and Bitvavo show daily turnover only.</p>'+
        chartGroup(chart('Daily taker buys',view,'buy',v=>compactAmountLabel(v)+' GNS'),
            chart('Daily taker sells',view,'sell',v=>compactAmountLabel(v)+' GNS'))+
        researchDetails('comparison/cex-taker','Daily executed volume by taker side',()=>table(
            ['UTC day','Buy GNS','Sell GNS','Buy USDT','Sell USDT'],history.slice().reverse(),row=>
                [esc(row.day),...['buy_gns','sell_gns','buy_quote','sell_quote'].map(key=>row.taker?vaultAmount(row.taker[key]):'—')]));
}
function cexCandleRows(w,anchor,days){
    const h=w?.cex_candle_history,end=Math.floor(Date.parse(anchor)/86400000)*86400000;
    if(h?.schema!==1||!Number.isFinite(end)||!Number.isSafeInteger(days)||days<1||days>365)return [];
    const markets={Binance:'USDT',Gate:'USDT',MEXC:'USDT',Bitvavo:'EUR'},seen=new Set(),duplicates=new Set(),out=[];
    for(const m of arr(h.markets)){
        if(!Object.hasOwn(markets,m.venue)||m.quote_currency!==markets[m.venue]||m.pair!=='GNS/'+m.quote_currency)continue;
        if(seen.has(m.venue)){duplicates.add(m.venue);continue;}seen.add(m.venue);
        const marks=new Map(),bad=new Set(),sideConflicts=new Set();
        for(const d of arr(m.days)){
            const t=Date.parse(d.day);if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==d.day||t<end-days*86400000||t>=end)continue;
            const g=num(d.gns),q=num(d.quote);
            if((d.gns!=null&&(!Number.isFinite(g)||g<0))||(d.quote!=null&&(!Number.isFinite(q)||q<0))||(m.venue==='Bitvavo'&&d.quote!=null)||(g===null&&q===null)){bad.add(d.day);continue;}
            if(marks.has(d.day)&&(marks.get(d.day).gns!==g||marks.get(d.day).quote!==q))bad.add(d.day);
            let taker=m.venue==='Binance'?cexTakerVolumes(d):null;
            if(marks.has(d.day)&&JSON.stringify(marks.get(d.day).taker)!==JSON.stringify(taker))sideConflicts.add(d.day);
            if(sideConflicts.has(d.day))taker=null;
            marks.set(d.day,{day:d.day,gns:g,quote:q,taker});
        }
        const history=Array.from({length:days},(_,i)=>{const day=new Date(end-(days-i)*86400000).toISOString().slice(0,10);return !bad.has(day)&&marks.get(day)||{day,gns:null,quote:null};});
        out.push({...m,history});
    }
    return out.filter(m=>!duplicates.has(m.venue));
}
function cexCandleHistoryPanel(w,anchor,days){
    const rows=cexCandleRows(w,anchor,days);
    if(!rows.length)return '<p class="empty">No daily exchange candle history published yet.</p>';
    const m=rows.find(r=>r.venue===cexCandleMarket)||rows[0];
    const amount=(x,unit)=>x===null?'—':compactAmountLabel(x)+' '+unit;
    return '<h3>Completed-day CEX candles</h3><p class="sub">Exchange-reported daily volumes, not rolling ticker samples. Calendar boundaries use UTC; missing candles are unavailable, including after delisting. Quote turnover is never estimated using closing prices. Bitvavo reports base volume only.</p>'+table(['Market','GNS volume dates','Quote volume dates','Latest completed day · GNS','Latest completed day · quote','Last attempt'],rows,r=>[esc(r.venue+' · '+r.pair),r.history.filter(d=>d.gns!==null).length+'/'+days,r.history.filter(d=>d.quote!==null).length+'/'+days,esc(amount(r.history.at(-1).gns,'GNS')),esc(amount(r.history.at(-1).quote,r.quote_currency)),esc(r.status||'not attempted')])+selector('cexCandleMarket',rows.map(r=>[r.venue,r.venue+' · '+r.pair]),m.venue)+chart(m.venue+' · daily GNS turnover',m.history,'gns',v=>amount(v,'GNS'))+(m.venue==='Bitvavo'?'':chart(m.venue+' · daily quote turnover',m.history,'quote',v=>amount(v,m.quote_currency)))+cexTakerPanel(rows,days)+researchDetails('comparison/cex-candle-dates','Selected exchange daily candles',()=>table(['Date','GNS volume','Quote turnover'],[...m.history].reverse(),d=>[esc(d.day),esc(amount(d.gns,'GNS')),esc(amount(d.quote,m.quote_currency))]));
}
// Rolling provider reports, not the completed-day indexed Swap calendar.
// A chain/address pair is the identity; identical duplicates count once and
// conflicting amounts are unavailable. Registry-only pools remain in coverage.
function dexVolumePoolRows(d,w,anchor,scope='all'){
    const core=['arbitrum','base','polygon','megaeth'],key=r=>core.includes(r?.chain)&&addressKey(r.address)?r.chain+'/'+addressKey(r.address):null;
    const end=Date.parse(anchor),t=Date.parse(w?.observed_at),valid=Number.isFinite(t)&&Number.isFinite(end)&&t<=end;
    const raw=arr(w?.dex_volume_pools).filter(r=>key(r)),registry=arr(d?.rows).filter(r=>r.category==='dex'&&key(r)),ids=new Map();
    for(const r of [...registry,...raw]){const k=key(r),old=ids.get(k)||{};ids.set(k,{...old,chain:r.chain,address:addressKey(r.address),venue:r.venue||r.name||old.venue||'DEX',pair:r.pair||old.pair||'GNS pool'});}
    const fields=['reported_volume_24h_usd'],reports=new Map(uniqueSpotObservations(raw,key,fields).map(r=>[key(r),r])),reported=new Set(raw.map(key));
    return [...ids.entries()].filter(([,r])=>scope==='all'||r.chain===scope).map(([k,r])=>{const report=reports.get(k),v=valid?num(report?.reported_volume_24h_usd):null,volume=Number.isFinite(v)&&v>=0?v:null;return {...r,volume,status:volume!==null?'Reported':!reported.has(k)?'No volume report':!valid?'Invalid observation time':!report?'Conflicting reports':'Volume unavailable'};}).sort((a,b)=>core.indexOf(a.chain)-core.indexOf(b.chain)||(b.volume??-1)-(a.volume??-1)||a.address.localeCompare(b.address));
}
function dexVolumeChainRows(pools,scope='all'){
    const networks=scope==='all'?['arbitrum','base','polygon','megaeth']:[scope];
    const summarize=(chain,rows,is_total=false)=>{const observed=observedSpotSum(rows,r=>r.volume);return {chain,is_total,expected:rows.length,read:observed.read,volume:Number.isFinite(observed.value)?observed.value:null};};
    const groups=networks.map(c=>summarize(c,pools.filter(r=>r.chain===c)));
    return scope==='all'?[...groups,summarize('Aggregated',pools,true)]:groups;
}
function dexVolumeByNetworkPanel(d,w,scope='all',detailKey='comparison'){
    const pools=dexVolumePoolRows(d,w,data.observed_at,scope),groups=dexVolumeChainRows(pools,scope),total=groups.at(-1),coverage=(read,expected)=>expected?read+'/'+expected:'No identified pools',label=scope==='all'?'Aggregated · four core chains':chain(scope);
    return panel('DEX volume by chain and pool · '+label,'Reported rolling 24h USD pool turnover. Provider observations, not indexed completed-day volume. Each chain/pool counted once; routed trades may repeat. Unknown volume is not zero.',kpis(kpi('Observed 24h DEX turnover',total?.volume===null||total?.volume===undefined?'—':compact(total.volume),label),kpi('Reporting pools',coverage(total?.read??0,total?.expected??0),'Identified registry and provider reports'))+table(['Network','Reported 24h volume (USD)','Pools reporting','Share of observed total'],groups,r=>[esc(r.is_total?'Aggregated · four core chains':chain(r.chain)),vaultDollar(r.volume),esc(coverage(r.read,r.expected)),pct(r.volume!==null&&total?.volume>0?100*r.volume/total.volume:null)])+researchDetails(detailKey+'/dex-volume-pools','Volume by individual pool · '+label,()=>table(['Chain / DEX / pair','Pool','Reported 24h volume (USD)','Share of network subtotal','Status'],pools,r=>{const g=groups.find(g=>g.chain===r.chain);return [esc(chain(r.chain)+' · '+r.venue+' · '+r.pair),addressLink(r.chain,r.address,r.address.slice(0,8)+'…'+r.address.slice(-4)),vaultDollar(r.volume),pct(r.volume!==null&&g?.volume>0?100*r.volume/g.volume:null),esc(r.status)];}))+'<p class="sub">Report snapshot: '+esc(dt(w?.observed_at))+' · Shares refer only to reported subtotals. A network without identified pools has unknown coverage.</p>');
}
// Freeze the latest report cohort separately on each network and the aggregate.
// Do not sum rolling marks over dates or substitute a partial cohort total.
function dexVolumeNetworkHistory(w,anchor,days){
    const core=['arbitrum','base','polygon','megaeth'],key=r=>core.includes(r?.chain)&&addressKey(r.address)?r.chain+'/'+addressKey(r.address):null,marks=spotVolumeMarks(w,anchor,days);
    if(!marks.length)return [];
    return [...core,'all'].map(network=>{const raw=arr(w?.dex_volume_pools).filter(r=>key(r)&&(network==='all'||r.chain===network)),keys=new Set(raw.map(key)),expected=keys.size;
        const history=marks.map(m=>{const rows=uniqueSpotObservations(arr(m.dex_volume_pools).filter(r=>keys.has(key(r))),key,['reported_volume_24h_usd']),v=observedSpotSum(rows,r=>r.reported_volume_24h_usd),subtotal=Number.isFinite(v.value)?v.value:null;return {day:m.day,observed_at:m.observed_at,read:v.read,subtotal,value:expected>0&&v.read===expected?subtotal:null};});return {network,expected,history};}).filter(r=>r.expected>0);
}
function dexVolumeNetworkHistoryPanel(w,anchor,days){
    const series=dexVolumeNetworkHistory(w,anchor,days),name=r=>r.network==='all'?'Aggregated · four core chains':chain(r.network);
    if(!series.length)return panel('Historical DEX volume by network','Rolling 24h reports; missing is not zero.','<p class="empty">No eligible current reporting cohort.</p>');
    return panel('Historical DEX volume by network','Fixed latest report cohort per network and aggregate. Only complete cohort dates are plotted. Not the entire pool registry; rolling 24h observations are never summed across dates.',table(['Network','Latest reported subtotal','Reporting cohort','Complete dates'],series,r=>{const x=r.history.at(-1);return [esc(name(r)),vaultDollar(x?.subtotal),x?x.read+'/'+r.expected:'—',r.history.filter(d=>d.value!==null).length+'/'+r.history.length];})+chartGroup(...series.map(r=>chart(name(r)+' · rolling 24h DEX volume (USD)',r.history,'value',compact,'linear'))));
}
function spotVolumeHistoryPanel(w){
    const controls=selector('spotVolumePeriod',[['7','7 days'],['30','30 days'],['90','90 days'],['365','365 days']],spotVolumePeriod),series=spotVolumeHistory(w,data.observed_at,Number(spotVolumePeriod)),amount=(n,c)=>num(n)===null?'—':compactAmountLabel(n)+' '+c;
    if(!series.length)return panel('Historical CEX vs DEX turnover','Rolling 24h reports; not summed across days.',controls+'<p class="empty">No eligible current volume reporting cohort.</p>'+dexVolumeNetworkHistoryPanel(w,data.observed_at,Number(spotVolumePeriod))+individualSpotVolumePanel(w,data.observed_at,Number(spotVolumePeriod))+cexCandleHistoryPanel(w,data.observed_at,Number(spotVolumePeriod)));
    return panel('Historical CEX vs DEX turnover','Latest retained rolling 24h observation per date, last '+spotVolumePeriod+' calendar dates. Fixed latest-report cohort by currency or DEX pool; not the entire market.',
        controls+'<p class="sub">CEX quote currencies are not assumed to be USD. DEX reports may include routed trades more than once. No combined USD market share is calculated. Only fully observed cohort totals are plotted; missing readings are not zero.</p>'+table(['Series','Latest observation','Reporting coverage','Complete cohort dates','Complete amount','Observed subtotal'],series,r=>{const x=r.history.at(-1);return [esc(r.type+' · '+r.currency),esc(x?dt(x.observed_at):'—'),x?x.read+'/'+r.expected:'—',r.history.filter(d=>d.value!==null).length+'/'+r.history.length,esc(amount(x?.value,r.currency)),esc(amount(x?.subtotal,r.currency))];})+
        chartGroup(...series.map(r=>chart(r.type+' · rolling 24h volume ('+r.currency+')',r.history,'value',v=>amount(v,r.currency))))+dexVolumeNetworkHistoryPanel(w,data.observed_at,Number(spotVolumePeriod))+'<h3>Individual CEX pairs and DEX pools</h3>'+individualSpotVolumePanel(w,data.observed_at,Number(spotVolumePeriod))+cexCandleHistoryPanel(w,data.observed_at,Number(spotVolumePeriod))+
        researchDetails('comparison/volume-coverage','Historical volume reporting coverage',()=>table(['Date','Series','Markets / pools observed','Complete amount','Observed subtotal'],series.flatMap(r=>r.history.map(x=>({...x,type:r.type,currency:r.currency}))).sort((a,b)=>b.day.localeCompare(a.day)||a.type.localeCompare(b.type)||a.currency.localeCompare(b.currency)),r=>[esc(r.day.slice(0,10)),esc(r.type+' · '+r.currency),r.read+'/'+r.expected,esc(amount(r.value,r.currency)),esc(amount(r.subtotal,r.currency))])));
}
// Compare the same eligible DEX observations as the global market view, not
// custody balances. The network scope is fixed even if the global chain filter changes.
function dexNetworkDepthSummary(rows,{strict=false}={}){
    const networks=['arbitrum','base'];
    if(strict){const groups=networks.map(network=>crossVenueDepthSummary(rows.filter(r=>r.type==='DEX'&&r.source.chain===network)));return VENUE_DEPTH_BANDS.map((band,i)=>({band,...Object.fromEntries(networks.flatMap((network,j)=>['buy','sell'].map(side=>[chain(network)+side,groups[j][i]['DEX'+side]])))}));}
    const groups=Object.fromEntries(networks.map(network=>{const all=rows.filter(r=>r.type==='DEX'&&r.source.chain===network);return [network,{all,group:all.filter(r=>dexDepthPoolClass(r)==='Candidate')}];}));
    return VENUE_DEPTH_BANDS.map(band=>{const out={band};for(const network of networks)for(const side of ['buy','sell']){
        const {all,group}=groups[network],values=group.map(r=>dexRelativeBoundedDepth(r,band,side)).filter(r=>r.g!==null&&Number.isFinite(r.g)&&r.g>=0),priced=values.filter(r=>r.usd!==null&&Number.isFinite(r.usd));
        out[chain(network)+side]={gns:values.length?values.reduce((n,r)=>n+r.g,0):null,usd:priced.length?priced.reduce((n,r)=>n+r.usd,0):null,count:values.length,total:group.length,identified:all.length,excluded:all.length-group.length,limited:values.filter(r=>r.partial).length,unpriced:values.filter(r=>r.unpriced).length,zeroContinuous:values.filter(r=>r.status==='No continuous depth at spot').length,priced:priced.length};
    }return out;});
}
// Compare retained DEX observations without requiring a matching CEX book.
// A fixed endpoint cohort per network and side prevents changing pool coverage
// from being mistaken for a historical change in depth.
function dexNetworkHistoricalDepth(days,band,cutoff){
    const names=['arbitrum','base'],marks=days.map(d=>{const t=Date.parse(d.observed_at),pools=new Map(),seen=new Set();for(const p of arr(d.pools)){if(!names.includes(p.chain))continue;const k=dexHistoryPoolKey(p);if(!k)continue;if(seen.has(k)){pools.delete(k);continue;}seen.add(k);const pt=num(p.timestamp);if(!Number.isFinite(t)||t>cutoff||!Number.isSafeInteger(p.block)||p.block<1||!/^0x[0-9a-f]{64}$/i.test(p.block_hash||'')||pt===null||Math.abs(pt*1000-t)>3600000||pt*1000>cutoff)continue;pools.set(k,p);}return {day:d.day,pools};});
    const value=(p,side)=>{const r=p?.depth?.[band]?.[side],g=num(r?.gns),q=num(r?.quote_usd);return g!==null&&q!==null&&g>=0&&q>=0?g:null;};
    return ['buy','sell'].map(side=>{const valid=(m,k)=>value(m.pools.get(k),side)!==null,keysFor=(m,n)=>[...m.pools.keys()].filter(k=>m.pools.get(k).chain===n&&valid(m,k)),candidates=marks.filter(m=>names.every(n=>keysFor(m,n).length)),first=candidates[0],last=candidates.at(-1),keys=Object.fromEntries(names.map(n=>[n,first&&last?keysFor(first,n).filter(k=>valid(last,k)):[]]));const history=marks.map(m=>{const row={day:m.day};for(const n of names)row[n]=keys[n].length&&keys[n].every(k=>valid(m,k))?keys[n].reduce((sum,k)=>sum+value(m.pools.get(k),side),0):null;if(names.some(n=>row[n]===null))for(const n of names)row[n]=null;return row;});return {side,keys,history};});
}
function dexNetworkHistoricalDepthPanel(band){
    const end=Date.parse(data.observed_at),cutoff=Date.parse(data.completed_at||data.observed_at),days=venueHistoryWindow(dexHistoryDays(),end,venueHistoryPeriod),names=['arbitrum','base'],series=dexNetworkHistoricalDepth(days,band,cutoff),paired=r=>r.history.filter(x=>names.every(n=>x[n]!==null));
    return panel('Historical Arbitrum vs Base DEX depth','Selected price band and the historical period selector above. Fixed endpoint pool cohorts; both networks must have comparable depth on a date. Missing values are gaps, not zero. Lower bounds remain incomplete.',table(['Side','Arbitrum / Base pools','Paired dates','Latest paired day','Arbitrum GNS','Base GNS'],series,r=>{const pts=paired(r),x=pts.at(-1);return [esc(r.side+' '+(r.side==='buy'?'+':'−')+band+'%'),r.keys.arbitrum.length+' / '+r.keys.base.length,pts.length+' / '+days.length,esc(x?.day||'—'),vaultAmount(x?.arbitrum),vaultAmount(x?.base)];})+chartGroup(...series.flatMap(r=>{const pts=paired(r);if(!pts.length)return [];const max=Math.ceil(Math.max(1,...pts.flatMap(x=>names.map(n=>x[n]))));return names.map(n=>chart(chain(n)+' · '+r.side+' '+(r.side==='buy'?'+':'−')+band+'% · GNS',r.history,n,compactAmountLabel,'linear',86400000,false,Number.isSafeInteger(max)?max:null));})));
}
function dexNetworkDepthPanel(rows){
    const summary=dexNetworkDepthSummary(rows),names=['Arbitrum','Base'],selected=summary.find(r=>r.band===Number(spotOverviewBand))||summary.find(r=>r.band===2);
    const coverage=x=>x.count+'/'+x.total+' pools'+(x.excluded?' · '+x.excluded+' empty/dust excluded':'')+(x.limited?' · '+x.limited+' bounded':'')+(x.unpriced?' · '+x.unpriced+' unpriced':'')+(x.zeroContinuous?' · '+x.zeroContinuous+' zero continuous':'');
    const cell=x=>vaultAmount(x.gns,'GNS')+'<div class="sub">'+esc(coverage(x))+'</div>';
    const ratio=(a,b)=>a.gns>0&&Number.isFinite(b.gns)?fmt(b.gns/a.gns,2)+'×':'—';
    const varying=names.some(name=>['buy','sell'].some(side=>new Set(summary.map(r=>r[name+side].count)).size>1));
    const legend='<div class="dex-chart-legend"><span><i class="venue-depth-key arbitrum"></i> Arbitrum</span><span><i class="venue-depth-key base"></i> Base</span></div>';
    const headlines=['buy','sell'].flatMap(side=>names.map(name=>{const x=selected[name+side];return tokenKpi(name+' '+side+' depth · '+(side==='buy'?'+':'−')+selected.band+'%',x.gns,coverage(x));}));
    return panel('Arbitrum vs Base DEX liquidity depth','Fixed network comparison · each pool’s own spot price · gross modeled amounts before fees, gas and routing. Buy = GNS removed; sell = GNS absorbed. Native GNS depth to the target or nearest verified continuous boundary. Coverage excludes verified empty profiles and constant-product reserves below 0.01 GNS; unresolved pools remain in the denominator. USD marks are optional; missing evidence is not zero.',kpis(...headlines)+legend+'<div class="depth-target-grid">'+['buy','sell'].map(side=>crossVenueDepthChart(summary,side,null,names,'Arbitrum vs Base · DEX only · continuous / bounded bins')).join('')+'</div>'+table(['Relative band','Arbitrum buy','Base buy','Base / Arb buy','Arbitrum sell','Base sell','Base / Arb sell'],summary,r=>['±'+r.band+'%',cell(r.Arbitrumbuy),cell(r.Basebuy),ratio(r.Arbitrumbuy,r.Basebuy),cell(r.Arbitrumsell),cell(r.Basesell),ratio(r.Arbitrumsell,r.Basesell)])+(varying?'<p class="sub"><strong>Coverage changes by band:</strong> fewer modeled pools can cause a smaller observed subtotal at a wider band. Do not interpret that as a decline in actual liquidity.</p>':'')+researchDetails('comparison/network-quote','Gross USD cost and proceeds by network · priced subset',()=>table(['Band','Arbitrum buy cost','Base buy cost','Arbitrum sale proceeds','Base sale proceeds'],summary,r=>['±'+r.band+'%',...['buy','sell'].flatMap(side=>names.map(name=>{const x=r[name+side];return vaultDollar(x.usd)+'<div class="sub">'+x.priced+'/'+x.count+' priced</div>';}))]))+researchDetails('comparison/network-strict','Strict priced target-depth comparison (previous method)',()=>table(['Band','Arbitrum buy','Base buy','Arbitrum sell','Base sell'],dexNetworkDepthSummary(rows,{strict:true}),r=>['±'+r.band+'%',...['buy','sell'].flatMap(side=>names.map(name=>cell(r[name+side])))]))+'<p class="sub">Shared scale within each direction. A bounded tick estimate stops at the first gap or profile boundary; it is not proof of liquidity beyond it. Zero continuous means a verified empty interval at the spot, not zero pool inventory. Unpriced pools contribute native GNS only. Other panels and historical depth retain their strict priced method. Ratios compare observed subtotals, not executable routed liquidity. Liquidity Book lower bounds may use verified bounded bins; zero output reserves or a fully read empty target band are verified zero, not missing liquidity. Positive partial bin inventory is a lower bound, not proof of reaching the target.</p>');
}
// Explain exact inclusion decisions for the selected relative band. A partial
// movement to a gap is separate evidence, never added to strict graph totals.
function dexDepthPoolEvidence(rows,band){
    return rows.filter(r=>r.type==='DEX').map(r=>{
        const p=r.source,mark=dexQuoteMark(p),spot=p.profile_kind==='constant_product'?num(p.total_reserve_quote)/num(p.total_reserve_gns):num(p.spot_quote_per_gns);
        const side=s=>{
            const full=r.depth(band,s);
            if(full)return {status:full.status,full,partial:null};
            if(r.duplicate||!r.fresh)return {status:r.duplicate?'Duplicate identity':'Stale or missing observation',full:null,partial:null};
            if(!(mark>0))return {status:'Missing or stale quote USD mark',full:null,partial:null};
            if(!(spot>0&&Number.isFinite(spot)))return {status:'Missing or invalid spot',full:null,partial:null};
            const target=spot*mark*(1+(s==='buy'?1:-1)*band/100),strict=dexTargetDepth(p,target,s);
            const clipped=strict.status==='Zero-liquidity gap'?dexTargetDepth(p,target,s,{untilGap:true}):null;
            return {status:strict.status,full:null,partial:clipped?.status==='Until first gap'?clipped:null};
        };
        return {pool:p,buy:side('buy'),sell:side('sell')};
    });
}
function dexDepthPoolEvidencePanel(rows,band){
    const evidence=dexDepthPoolEvidence(rows,band),groups=new Map(),byPool=new Map(rows.filter(r=>r.type==='DEX').map(r=>[r.source,r]));
    for(const r of evidence){const p=r.pool,venue=participantVenue({...p,category:'dex'}),k=JSON.stringify([p.chain,venue]),g=groups.get(k)||{chain:p.chain,venue,rows:[]};g.rows.push(r);groups.set(k,g);}
    const subtotal=(g,s)=>{const eligible=g.rows.map(r=>byPool.get(r.pool)).filter(r=>dexDepthPoolClass(r)==='Candidate'),a=eligible.map(r=>dexRelativeBoundedDepth(r,band,s)).filter(r=>r.g!==null&&Number.isFinite(r.g)&&r.g>=0),excluded=g.rows.length-eligible.length,limited=a.filter(r=>r.partial).length;return (a.length?vaultAmount(a.reduce((n,r)=>n+r.g,0),'GNS'):'—')+'<div class="sub">'+a.length+'/'+eligible.length+' pools'+(excluded?' · '+excluded+' empty/dust excluded':'')+(limited?' · '+limited+' bounded':'')+'</div>';};
    const bounded=(r,side)=>{const row=byPool.get(r.pool),kind=dexDepthPoolClass(row);if(kind!=='Candidate')return 'Excluded<div class="sub">'+esc(kind)+'</div>';const d=dexRelativeBoundedDepth(row,band,side);return d.g===null?'—<div class="sub">'+esc(d.status)+'</div>':vaultAmount(d.g,'GNS')+' · '+vaultDollar(d.usd)+'<div class="sub">'+esc(d.status+(d.unpriced?' · no USD mark':''))+'</div>';};
    const cell=(x)=>x.full?vaultAmount(x.full.g,'GNS')+' · '+vaultDollar(x.full.usd)+'<div class="sub">'+esc(x.status)+'</div>':'—<div class="sub">'+esc(x.status)+'</div>'+(x.partial?'<div class="sub">Until first gap: '+vaultAmount(x.partial.g,'GNS')+' · '+vaultDollar(x.partial.usd)+' · boundary $'+esc(dexPriceText(x.partial.boundaryUsd))+'</div>':'');
    return panel('DEX depth by venue and pool · ±'+band+'%','Aggregated · four core chains. Same local-spot band, freshness and identity rules as the depth graphs. Live totals use the same continuous depth as the network graph. Verified empty and dust-only profiles are excluded. Venue subtotals use the continuous method; strict results remain in the individual pool details.',table(['Chain / DEX','Continuous buy capacity','Continuous sell capacity'],[...groups.values()].sort((a,b)=>a.chain.localeCompare(b.chain)||a.venue.localeCompare(b.venue)),g=>[esc(chain(g.chain)+' · '+g.venue),subtotal(g,'buy'),subtotal(g,'sell')])+researchDetails('comparison/depth-pool-evidence','Individual pool coverage and exclusion reasons',()=>table(['Chain / DEX / pair','Strict buy +'+band+'%','Strict sell −'+band+'%','Continuous buy','Continuous sell'],evidence,r=>[esc(chain(r.pool.chain)+' · '+(r.pool.venue||'DEX')+' · '+(r.pool.pair||r.pool.address))+' '+addressLink(r.pool.chain,r.pool.address,'Pool'),cell(r.buy),cell(r.sell),bounded(r,'buy'),bounded(r,'sell')]))+'<p class="sub">A zero-liquidity gap prevents a verified continuous path to the target. Where possible we show modeled movement to its near boundary; this is not routed execution or proof of depth beyond the gap.</p>');
}
// A common USD target is distinct from a percentage move around each pool's
// own spot. Retain the same observation freshness and duplicate exclusions.
function dexCommonReferenceDepth(rows,reference){
    const names=['Arbitrum','Base'],groups=names.map(n=>rows.filter(r=>r.type==='DEX'&&chain(r.source.chain)===n));
    return VENUE_DEPTH_BANDS.map(band=>{const out={band};for(const side of ['buy','sell']){
        const target=reference*(1+(side==='buy'?1:-1)*band/100);
        out[side+'Target']=target;
        groups.forEach((g,i)=>{const modeled=[],already=[];for(const r of g){if(r.duplicate||!r.fresh)continue;const d=dexTargetDepth(r.source,target,side);if(d.status==='Modeled')modeled.push({...d,pool:r.source});else if(d.status==='Already at or beyond target')already.push(r.source);}
            out[names[i]+side]={gns:modeled.length?modeled.reduce((n,r)=>n+r.g,0):null,usd:modeled.length?modeled.reduce((n,r)=>n+r.usd,0):null,count:modeled.length,total:g.length,limited:modeled.filter(r=>r.pool.profile_kind==='liquidity_book').length,already:already.length};});
    }return out;});
}
function dexCommonReferencePanel(rows,valuation=a().supply_audit?.valuation){
    const mark=num(valuation?.price_usd),ts=num(valuation?.price_timestamp),start=Date.parse(data.observed_at),end=Date.parse(data.completed_at||data.observed_at);
    if(!(mark>0&&ts!==null&&Number.isFinite(start)&&Number.isFinite(end)&&Math.abs(ts*1000-start)<=3600000&&ts*1000<=end))return panel('Common-reference DEX depth','Arbitrum vs Base · identical USD price targets.','<p class="empty">A contemporaneous GNS reference USD mark is unavailable.</p>');
    const names=['Arbitrum','Base'],summary=dexCommonReferenceDepth(rows,mark),cell=x=>vaultAmount(x.gns,'GNS')+' · '+vaultDollar(x.usd)+'<div class="sub">'+x.count+'/'+x.total+' modeled · '+x.already+' already at/beyond target'+(x.limited?' · '+x.limited+' bounded':'')+'</div>';
    return panel('Common-reference DEX depth','Arbitrum vs Base · identical USD price targets from the pinned-snapshot GNS reference, rather than a separate percentage of each pool’s spot.',kpis(kpi('GNS reference price','$'+dexPriceText(mark),dt(new Date(ts*1000).toISOString())))+'<p class="sub">Pool spots may differ from the reference. Pools already at or beyond a directional target require no movement to that target and are counted separately. Missing and gap-limited pools are excluded; discrete-bin lower bounds are marked. Before fees, gas or routing.</p><div class="depth-target-grid">'+['buy','sell'].map(side=>crossVenueDepthChart(summary,side,null,names,'Arbitrum vs Base · common GNS USD reference $'+dexPriceText(mark),true)).join('')+'</div>'+table(['Buy target USD','Arbitrum buy / cost','Base buy / cost','Sell target USD','Arbitrum sell / proceeds','Base sell / proceeds'],summary,r=>['$'+dexPriceText(r.buyTarget),cell(r.Arbitrumbuy),cell(r.Basebuy),'$'+dexPriceText(r.sellTarget),cell(r.Arbitrumsell),cell(r.Basesell)]));
}
function gnsSpotComparisonPage(){
    const d=a().gns_distribution||{},w=a().delisting_watch||{},rows=spotOverviewRows(),depth=liveDepthSummary(rows).find(r=>r.band===Number(spotOverviewBand));
    const books=arr(d.exchange_depth?.rows),profiles=dexPoolProfiles(rs=>dexScope(rs,'all'));
    return head('GNS markets','CEX vs DEX · Global observed CEX books and four core-chain DEX pools.')+distributionSectionTabs('comparison')+
        selector('spotOverviewBand',VENUE_DEPTH_BANDS.map(v=>[String(v),'±'+v+'%']),spotOverviewBand)+
        `<div class="spot-overview-grid">${spotOverviewCard('CEX',depth,d,w)}${spotOverviewCard('DEX',depth,d,w)}</div>`+spotOverviewShare(depth)+spotOverviewComparison(depth,rows)+dexNetworkDepthPanel(rows)+dexDepthPoolEvidencePanel(rows,Number(spotOverviewBand))+researchDetails('comparison/common-reference','Arbitrum vs Base · common reference price depth',()=>dexCommonReferencePanel(rows))+dexVolumeByNetworkPanel(d,w)+
        crossVenueDepthPanel(books,profiles,'Four core chains',false)+fixedBuyComparisonPanel(d)+fixedQuantitySellPanel(d)+researchDetails('comparison/fixed-quantity-history','Historical equal-quantity buy and sell execution',()=>fixedQuantityHistoryPanel(d,w))+researchDetails('comparison/legacy-fixed-sell','Reference-notional sell comparison',()=>fixedSellComparisonPanel(d))+selectedVenueHistoryPanel()+dexNetworkHistoricalDepthPanel(Number(spotOverviewBand))+spotVolumeHistoryPanel(w)+
        researchDetails('comparison/fixed-pool-history','Fixed-pool comparison · before Bitvavo and Binance delistings',()=>delistingImpactReport());
}
function gnsSpotMarketsOverview(){
    const d=a().gns_distribution||{},w=a().delisting_watch||{},rows=arr(d.rows),price=num(audit().valuation?.price_usd),supply=num(audit().four_chain_effective_supply);
    const coreRows=kind=>rows.filter(r=>r.category===kind&&['arbitrum','base','polygon','megaeth'].includes(r.chain));
    const silo=a().lending_markets?.silo_v1?.latest,valid=siloMarketVerified(silo),g=valid?siloGnsAsset(silo):{};
    const venueRows=spotOverviewRows(),depth=liveDepthSummary(venueRows).find(r=>r.band===Number(spotOverviewBand));
    const go=(route,label)=>`<p class="sub"><a href="#distribution/${route}">${label} →</a></p>`;
    return head('GNS markets','Spot exchange trading, executable-depth estimates, Silo lending and Vibe perpetual custody. Custody, staking and protocol ownership are separate accounting concepts.')+distributionSectionTabs('all')+
        selector('spotOverviewBand',VENUE_DEPTH_BANDS.map(v=>[String(v),'±'+v+'%']),spotOverviewBand)+`<div class="spot-overview-grid">${spotOverviewCard('CEX',depth,d,w)}${spotOverviewCard('DEX',depth,d,w)}</div>`+spotOverviewShare(depth)+go('comparison','Compare CEX vs DEX in detail')+researchDetails('distribution/spot-volume','Spot volume and market coverage',()=>spotActivitySummary(d,w,'all','cex',coreRows('cex'),price,supply,true)+spotActivitySummary(d,w,'all','dex',coreRows('dex'),price,supply,true))+
        panel('Silo Finance · GNS lending market','Arbitrum · lending balances and rates, not exchange liquidity.',kpis(tokenKpi('Available GNS liquidity',siloNumber(g.available_liquidity)),tokenKpi('GNS deposited',siloNumber(g.total_deposits)),tokenKpi('GNS borrowed',siloNumber(g.borrowed)),kpi('Supply APY',siloRate(g.supply_apy_pct)),kpi('Borrow APY',siloRate(g.borrow_apy_pct)),kpi('Utilization',siloRate(g.utilization_pct)))+(!valid?callout('No verified current Silo market data.'): `<p class="sub">${esc(dt(silo.timestamp))} · ${silo.status==='partial'?'Partial observation':'Observed'}</p>`))+go('lending','Explore Silo & Vibe')+vibeMarketPanel()+
        researchDetails('distribution/market-discovery','Market listings & missing address coverage',()=>spotDiscoveryPanel(d,'all','all'));
}
function delistingTabs(){return distributionDomainLinks()+sectionTabs('distribution-view',distributionView,[['delisting','Overview'],['delisting-cex','CEX liquidity'],['delisting-dex','DEX liquidity'],['capital-migration','Capital migration']]);}
// Group only observed public registry entries, never infer an entire participant portfolio.
function participantVenue(r){
    const label=typeof r?.venue==='string'&&r.venue.trim()?r.venue.trim():'Unidentified venue';
    if(r?.category!=='dex')return label;
    // Presentation aliases only: preserve the chain, address, pool type and raw source label.
    const aliases={uniswap:'Uniswap','uniswap-v3-base':'Uniswap',uniswap_v3_polygon_pos:'Uniswap',quickswap:'QuickSwap',quickswap_v3:'QuickSwap',traderjoe:'Trader Joe','traderjoe-v2-arbitrum':'Trader Joe','traderjoe-v2-1-arbitrum':'Trader Joe',camelot:'Camelot',chronos:'Chronos',ramses:'Ramses','aerodrome-base':'Aerodrome',aerodrome:'Aerodrome','pancakeswap-v3-arbitrum':'PancakeSwap',pancakeswap:'PancakeSwap',sushiswap:'SushiSwap'};
    return Object.hasOwn(aliases,label.toLowerCase())?aliases[label.toLowerCase()]:label;
}
function participantWalletGroups(d,report,kind,scope='all'){
    const rows=arr(d?.rows),pins=arr(report?.chains),groups=new Map(),counts=new Map(),seen=new Set();
    const core=['arbitrum','base','polygon','megaeth'];
    for(const r of rows){const a=addressKey(r.address);if(a){const k=r.chain+'/'+a;counts.set(k,(counts.get(k)||0)+1);}}
    for(const r of rows){
        if(r.category!==kind||(scope==='all'?!core.includes(r.chain):r.chain!==scope))continue;
        const address=addressKey(r.address);if(!address)continue;
        const name=participantVenue(r),venue=name.toLowerCase(),key=r.chain+'/'+address,identity=venue+'/'+key;
        if(seen.has(identity))continue;seen.add(identity);
        const pin=pins.filter(p=>p.chain===r.chain),fresh=arr(d.discovery).filter(p=>p.chain===r.chain),token=addressKey(r.token),raw=protocolGnsTradeRaw(r.balance_gns);
        const valid=counts.get(key)===1&&r.status==='balance_read'&&raw!==null&&raw<2n**256n&&token&&pin.length===1&&fresh.length===1&&fresh[0].fresh===true&&Number.isSafeInteger(r.block)&&r.block>0&&r.block===pin[0].block&&/^0x[0-9a-f]{64}$/i.test(r.block_hash||'')&&r.block_hash===pin[0].block_hash&&token===addressKey(pin[0].token);
        const g=groups.get(venue)||{name,venue,rows:[],raw:0n,read:0};
        g.rows.push({...r,address,token,key,venueKey:venue,raw:valid?raw:null,reason:counts.get(key)!==1?'Conflicting address observations':valid?'Balance verified on-chain':r.status==='balance_read'?'Pin / balance evidence unavailable':r.status||'Not collected'});
        if(valid){g.raw+=raw;g.read++;}groups.set(venue,g);
    }
    return [...groups.values()].sort((a,b)=>a.raw===b.raw?a.name.localeCompare(b.name):a.raw>b.raw?-1:1);
}
function participantWalletMark(day,wallet){
    const r=day?.wallets?.[wallet.key];if(!r||r.venue!==wallet.venueKey||r.token!==wallet.token)return null;
    const raw=protocolGnsTradeRaw(r.gns);return raw!==null&&raw<2n**256n?raw:null;
}
function participantWalletSeries(d,wallet,observed,days=30){
    const now=Date.parse(observed),end=Date.parse(String(observed).slice(0,10));if(!Number.isFinite(now)||!Number.isFinite(end))return [];
    const map=new Map(),conflicts=new Set();
    for(const r of arr(d.history)){
        const t=Date.parse(r.observed_at),date=Date.parse(r.day);
        if(!Number.isFinite(t)||!Number.isFinite(date)||t>now||date<end-(days-1)*86400000||new Date(t).toISOString().slice(0,10)!==r.day)continue;
        if(map.has(r.day)){conflicts.add(r.day);continue;}map.set(r.day,r);
    }
    return [...map.values()].filter(r=>!conflicts.has(r.day)).sort((a,b)=>a.day.localeCompare(b.day)).map(r=>({day:r.day,gns:delistingFlowNumber(participantWalletMark(r,wallet))}));
}
function participantWalletChanges(d,wallet,observed){
    const now=Date.parse(observed),day=Date.parse(String(observed).slice(0,10));
    if(wallet.raw===null||!Number.isFinite(now)||!Number.isFinite(day))return [null,null,null];
    return [1,7,30].map(days=>{
        // 24h uses a real hourly observation within 15 minutes; 7/30d compare exact daily dates.
        const source=days===1?arr(d.hourly_history):arr(d.history),target=now-days*86400000;
        const hits=source.filter(r=>{const t=Date.parse(r.observed_at);if(!Number.isFinite(t)||t>now||new Date(t).toISOString().slice(0,10)!==r.day)return false;
            return days===1?Math.abs(t-target)<=900000:Date.parse(r.day)===day-days*86400000;});
        if(hits.length!==1)return null;const before=participantWalletMark(hits[0],wallet);return before===null?null:wallet.raw-before;
    });
}
function participantWalletDirectory(d,report,kind,scope,price,supply){
    const groups=participantWalletGroups(d,report,kind,scope),isCex=kind==='cex',amount=raw=>raw===null?null:delistingFlowNumber(raw),mark=v=>v!==null&&price>0?v*price:null,share=v=>v!==null&&supply>0&&['all','arbitrum','base','polygon','megaeth'].includes(scope)?100*v/supply:null;
    const rawUnits=v=>v===null?null:signedWalletRawUnits(String(v),18),changes=r=>participantWalletChanges(d,r,report.observed_at).map(v=>vaultAmount(rawUnits(v),'',true));
    const headers=['Network / '+(isCex?'wallet':'pool'),'GNS balance','USD mark','Supply %',...(isCex?['24h Δ GNS','7d Δ GNS','30d Δ GNS']:[]),'Read status','Address / source'];
    const rowsTable=rs=>table(headers,rs,r=>[esc(chain(r.chain)+' · '+(r.name||r.address)+(r.pair?' / '+r.pair:'')+(!isCex&&r.venue!==participantVenue(r)?' · '+r.venue:'')),vaultAmount(rawUnits(r.raw)),vaultDollar(mark(amount(r.raw))),pct(share(amount(r.raw))),...(isCex?changes(r):[]),esc(r.reason),assetContractCell(r.chain,r.address,'Address')+' '+link(r.source,'Source')]);
    const detail=r=>researchDetails('participant/history/'+r.venueKey+'/'+r.key,(r.name||r.address)+' · '+chain(r.chain),()=>{const rows=participantWalletSeries(d,r,report.observed_at,30);return chart('GNS balance · last 30 days',rows,'gns',x=>compactAmountLabel(x)+' GNS')+table(['Date','GNS balance'],rows.slice(-10).reverse(),x=>[esc(x.day),vaultAmount(x.gns)]);});
    return '<p class="sub">Publicly attributed '+(isCex?'exchange wallets':'pool addresses')+' only. Known balances are not proof of total reserves or trading liquidity. Supply share uses four-chain effective GNS supply. '+(isCex?'24h changes require an hourly observation within 15 minutes of the target; 7d / 30d use the corresponding retained daily date. Missing or changed attribution is unavailable.':'GNS-only marks are not full LP values.')+'</p>'+(groups.length?groups.map(g=>{
        const v=g.read?amount(g.raw):null,zero=g.rows.filter(r=>r.raw===0n),other=g.rows.filter(r=>r.raw!==0n),sorted=rs=>rs.slice().sort((a,b)=>a.raw===b.raw?0:a.raw===null?1:b.raw===null?-1:a.raw>b.raw?-1:1);
        return researchDetails('participant/'+kind+'/'+scope+'/'+g.venue,g.name+' · '+g.read+'/'+g.rows.length+' read · '+(v===null?'Unavailable':compactAmountLabel(v)+' GNS · '+usd(mark(v))+' · '+pct(share(v))),()=>
            (other.length?rowsTable(sorted(other)):'')+(zero.length?researchDetails('participant/'+kind+'/'+scope+'/'+g.venue+'/zero','Zero balances ('+zero.length+')',()=>rowsTable(zero)):'')+(isCex?researchDetails('participant/'+kind+'/'+scope+'/'+g.venue+'/history','Individual wallet history',()=>g.rows.map(detail).join('')):''));
    }).join(''):'<p class="sub">No registered addresses in the selected scope.</p>');
}
function distribution(){
    if(distributionView==='all')return gnsSpotMarketsOverview();
    if(distributionView==='comparison')return gnsSpotComparisonPage();
    if(distributionView==='dex')return dexMarketPage();
    if(distributionView==='hourly')return head('GNS markets','Comparable hourly balances and supply shares.')+distributionSectionTabs(distributionView)+'<p class="sub"><a href="#distribution/all">Back to GNS markets overview</a> · <a href="#overview">Daily holdings history</a></p>'+hourlyCustodyPanel()+researchDetails('distribution/holdings-evidence','Identified holdings and registry evidence',()=>identifiedHoldingsEvidencePanel());
    if(distributionView==='lending')return head('GNS markets','External lending and perpetual-market custody are separate from spot exchange liquidity and staking.')+distributionSectionTabs(distributionView)+siloMarketPanel()+vibeMarketPanel();
    if(distributionView==='capital-migration')return head('Post-Delisting Capital Migration','Independent evidence of exchange funding, bridges and LP deployment.')+delistingTabs()+capitalMigrationPanel();
    if(['delisting','delisting-cex','delisting-dex'].includes(distributionView))return head('Delisting Watch','Independent liquidity and exchange event monitoring.')+delistingTabs()+delistingWatch();
    const d=a().gns_distribution||{}, rows=arr(d.rows), totals=arr(d.totals), core=totals.filter(t=>t.scope==='four_chains'), t=c=>core.find(r=>r.category===c)||{}, names={staking:'Staked GNS',legacy_staking:'GNS in legacy staking',vault:'GNS backing gGNS',cex:'Identified CEX wallets',dex:'Identified DEX pool balances',lending:'Lending markets'}, four=num(audit().four_chain_effective_supply),price=num(audit().valuation?.price_usd), p=v=>num(v)!==null&&four!==null&&four>0?Number(v)/four*100:null, val=v=>num(v)!==null&&price!==null?Number(v)*price:null;
    const cov=r=>r.expected_count?`${r.read_count}/${r.expected_count} reads`:'No configured addresses';
    const status=r=>({stake_read:'Stake verified on-chain',balance_read:'Balance verified on-chain',stale_or_missing_block:'Stale or missing block',staking_token_unverified:'Staking token unverified',stake_counter_unavailable_or_unbacked:'Stake counter unavailable or exceeds custody',token_decimals_unavailable:'GNS token decimals read failed',token_balance_unavailable:'GNS balance read failed',pool_membership_unverified:'Pool membership unverified',vault_token_unverified:'Vault asset unverified',lending_token_unverified:'Lending market asset unverified',category_conflict:'Conflicting address categories',unavailable:'Legacy snapshot: detailed reason not recorded'}[r.status]||r.status||'Not collected');
    const holdingsChain=distributionView==='all'?'all':selectedChain;
    const rowsFor=c=>rows.filter(r=>r.category===c&&(holdingsChain==='all'?['arbitrum','base','polygon','megaeth'].includes(r.chain):r.chain===holdingsChain)).sort((a,b)=>(num(b.balance_gns)??-1)-(num(a.balance_gns)??-1));
    const baseRow=r=>[esc(chain(r.chain))+' · '+esc(r.name)+(r.pair?' / '+esc(r.pair):''),vaultAmount(r.balance_gns),usd(val(r.balance_gns)),esc(status(r)),assetContractCell(r.chain,r.address,'Address')+' '+link(r.source,'Source')];
    let h=arr(d.history), days=({ '1d':1,'7d':7,'30d':30,'365d':365 })[distributionPeriod], today=String(data.observed_at).slice(0,10), end=Date.parse(today), cutoff=days?end-days*86400000:-Infinity;
    const amountFor=(c,field)=>{let rs=rowsFor(c).filter(r=>num(r[field])!==null);return rs.length?sum(...rs.map(r=>r[field])):null};
    const stakeSummary=()=>kpis(kpi('Staked GNS',fmt(amountFor('staking','staked_gns'),4),'Recorded by staking contracts'),kpi('GNS held in contracts',fmt(amountFor('staking','balance_gns'),4),'Actual token balances'));
    const traders=arr(d.trader_staking).filter(r=>holdingsChain==='all'||r.chain===holdingsChain), measured=traders.filter(r=>num(r.gns)!==null), traderTotal=measured.length?sum(...measured.map(r=>r.gns)):null, reads=traders.reduce((n,r)=>n+(num(r.wallets_read)||0),0), cohort=traders.reduce((n,r)=>n+(num(r.cohort_wallets)||0),0), allRead=traders.length===(holdingsChain==='all'?4:1)&&traders.every(r=>r.status==='complete_cohort');
    const split=measured.length>0&&measured.every(r=>num(r.regular_gns)!==null&&num(r.vested_gns)!==null&&Math.abs(Number(r.regular_gns)+Number(r.vested_gns)-Number(r.gns))<0.00001);
    const regularTotal=split?sum(...measured.map(r=>r.regular_gns)):null, vestedTotal=split?sum(...measured.map(r=>r.vested_gns)):null;
    const knownStake=amountFor('staking','staked_gns'), traderShare=knownStake>0&&traderTotal!==null&&traderTotal<=knownStake?100*traderTotal/knownStake:null;
    const traderStatus=r=>({complete_cohort:'All returned trader wallets read',partial_cohort:'Partial wallet coverage',backend_unavailable:'Open trades feed unavailable',stake_read_unavailable:'Stake reads unavailable',staking_unverified:'Staking not verified',exceeds_contract_stake:'Reconciliation failed',disabled:'Collection disabled'}[r.status]||'Not collected');
    const traderPanel=()=>panel('GNS staked by traders','Uses the Gains open-trades API to identify wallets with open market positions, then reads totalGnsStaked at the pinned block. The total includes vested GNS. The ordinary stake getter is checked separately, and the difference is vested stake. The split is only shown when it reconciles for all measured wallets. Bounded coverage is not extrapolated and staking purpose is not inferred.',
        kpis(kpi('Observed trader GNS stake',fmt(traderTotal,2),num(traderTotal)===null?'Not measured':allRead?'Complete returned open-position cohort':'Partial open-position cohort'),kpi('Trader wallets checked',traders.some(r=>num(r.cohort_wallets)!==null)?`${fmt(reads,0)} / ${fmt(cohort,0)}`:'—','Wallet-chain observations, not unique people'),kpi('Ordinary trader stake',fmt(regularTotal,2),'Non-vested GNS within measured wallets'),kpi('Vested trader stake',fmt(vestedTotal,2),'Vested GNS within measured wallets'),kpi('Share of observed official stake',pct(traderShare),'Observed trader subset, not a population estimate'))+
        `<p class="sub">Trading discount cooldown: 24h. Trader stake is a subset of the official staking balance. gGNS discount deposits are not independently measured. ${link('https://gains.trade/portfolio/gns-discounts','Discount rules')}</p>`+
        table(['Chain','Observed staked GNS','Ordinary GNS','Vested GNS','Wallets checked','Wallets with stake','Coverage','Details'],traders,r=>[esc(chain(r.chain)),vaultAmount(r.gns),vaultAmount(r.regular_gns),vaultAmount(r.vested_gns),esc(`${fmt(r.wallets_read,0)} / ${fmt(r.cohort_wallets,0)}`),fmt(r.wallets_with_stake,0),esc(traderStatus(r)),detailsButton([['Staking contract',addressLink(r.chain,r.contract,r.contract)],['Open trades',link(r.source,'Gains API')],['Method',link(r.documentation,'API docs')],['Staking interface',link(stakingDoc,'Technical docs')],['Ordinary stake ABI',link(r.staker_documentation,'Staker struct')],['Per-chain wallet limit',fmt(r.limit,0)],['Split reads',fmt(r.split_wallets_read,0)]])])) ;

    const visible=(c,body)=>distributionView===c?body():'';
    const ggnsVault=arr(data.vaults).find(v=>v.chain==='arbitrum'&&String(v.vault).toLowerCase()==='ggns');
    const ggnsInScope=selectedChain==='all'||selectedChain==='arbitrum';
    const ggnsAmount=amountFor('vault','balance_gns'), apy=ggnsInScope?vaultApy():null;
    const ggnsHistory=distributionView==='vault'?stockRows().filter(r=>Date.parse(r.day)>=cutoff&&Date.parse(r.day)<=end):[];
    const vaultChartsForGgns=()=>ggnsVault&&ggnsInScope?chartGroup(
        chart('gGNS share value (GNS)',ggnsHistory,r=>r.vault_share_marks?.[ggnsVault.contract],v=>fmt(v,6)),
        chart('gGNS collateralization',ggnsHistory,r=>r.vault_oc?.[ggnsVault.chain+'/'+ggnsVault.vault],pct,collateralScale)
    ):'';
    const ggnsPanel=()=>{const charts=vaultChartsForGgns();return !ggnsInScope&&!rowsFor('vault').length?panel('gGNS vault','','<p class="sub">No gGNS vault is tracked on the selected chain. Choose Arbitrum or Four core chains.</p>'):panel('gGNS vault','Current GNS collateral vault, separate from legacy and direct staking. The token balance is already included in total GNS in staking and exchanges. gGNS shares used for trading discounts do not add more underlying GNS. Historical annualized share return is not a guaranteed yield.',
        kpis(kpi('GNS backing gGNS',fmt(ggnsAmount,2),'Actual identified token balances'),kpi('Value of underlying GNS',usd(val(ggnsAmount))),kpi('Share of four-chain supply',pct(p(ggnsAmount))),kpi('Vault collateralization',pct(ggnsInScope?ggnsVault?.collateralization_pct:null),'Contract-defined OC', '',ggnsInScope&&num(ggnsVault?.collateralization_pct)!==null?Number(ggnsVault.collateralization_pct)-100:null),kpi('LP collateral claims',fmt(ggnsInScope?ggnsVault?.lp_claims:null,2),'GNS · current redemption claims'),kpi('LP claims value',usd(ggnsInScope&&num(ggnsVault?.lp_claims)!==null&&num(ggnsVault?.price_usd)>0?Number(ggnsVault.lp_claims)*Number(ggnsVault.price_usd):null),'Not original deposits'),kpi('gGNS share supply',fmt(ggnsInScope?ggnsVault?.share_supply:null,2),'Outstanding shares'),kpi('GNS per gGNS share',fmt(ggnsInScope?ggnsVault?.assets_per_share:null,6)),kpi('Historical share-return APY',apy?pct(apy.rate):'—',apy?apy.days+'d observation · '+apy.from+' to '+apy.to:'Insufficient comparable observations'))+
        (ggnsInScope&&ggnsVault?`<p class="sub">Arbitrum · Withdrawal: epoch-based${num(ggnsVault.withdraw_epochs)!==null?' · '+fmt(ggnsVault.withdraw_epochs,0)+' epoch timelock':''} · ${assetContractCell(ggnsVault.chain,ggnsVault.contract,'gGNS')+' · '+assetContractCell(ggnsVault.chain,ggnsVault.asset,'GNS')}</p>`:'')+
        (ggnsInScope&&ggnsVault?ggnsCapitalHistory(ggnsVault,d,distributionPeriod)+vaultWithdrawalTimingPanel(liveVaultRows([ggnsVault],'withdrawals')):'')+
        table(['Chain / vault','GNS held','USD value','Withdrawal','Status','Details'],rowsFor('vault'),r=>{let cells=baseRow(r);cells.splice(3,0,esc(withdrawalText(r)));return cells})+
        (charts?`<p class="sub">Daily history · ${esc((periodOptions.find(r=>r[0]===distributionPeriod)||[])[1]||distributionPeriod)}</p>`+collateralScaleControl()+charts:''));};
    const depth=d.exchange_depth||{}, books=arr(depth.rows), observed=books.filter(r=>r.status==='observed');
    const currency=r=>r.quote_currency||(r.pair||'').split('/')[1]||'—', quote=(r,side)=>r[side+'_quote']??(currency(r)==='USDT'?r[side+'_usdt']:null), amount=(r,side)=>num(quote(r,side))===null?'—':fmt(quote(r,side),4)+' '+currency(r);
    const depthPanel=()=>panel('CEX spot order-book liquidity','Visible bids and offers within ±2% of each venue midpoint. Up to 100 levels per side; fees excluded. Partial observations, not guaranteed fills. Quote currencies are kept separate.',
        table(['Exchange / pair','GNS to buy','GNS to sell','Buy depth','Sell depth','Spread','Observed','Status / details'],books,r=>[esc(r.venue+' · '+r.pair),fmt(r.buy_gns,2),fmt(r.sell_gns,2),esc(amount(r,'buy')),esc(amount(r,'sell')),pct(r.spread_pct),esc(dt(r.observed_at)),esc(r.status==='observed'?(r.buy_band_covered&&r.sell_band_covered?'Observed':'Bounded depth'):(r.failure_reason||'Unavailable'))+' '+detailsButton([['Market',link(r.market,'Spot market')],['Order book',link(r.source,'Public API')],['Ask levels',fmt(r.ask_levels,0)],['Bid levels',fmt(r.bid_levels,0)],...arr(r.attempts).map(x=>['Attempt: '+(x.status||'unknown'),link(x.source,'Public endpoint')])])])+
        (observed.length?'':callout('No public order-book readings available. Exchange wallets remain shown separately.')));

    const products=()=>panel('Direct staking & exchange Earn','No current live product APR is assumed from a landing page. gGNS share-return APY is shown in its own vault widget.',table(['Product','APR / APY','Status','Details'],[['Official GNS staking','—',statusChip('red','Fee-funded rewards paused')+' '+info('Actual yield unverified'),detailsButton([['Governance',link('https://gov.gains.trade/t/make-gains-great-again/226','BBB policy')]])],['Binance GNS Earn','—','Listing page exists · live product and APR unverified',detailsButton([['Binance',link('https://www.binance.com/en/earn/gns','Earn page')]])]],r=>[esc(r[0]),esc(r[1]),r[0]==='Official GNS staking'?r[2]:esc(r[2]),r[3]]));
    return head(stakingDistributionView(distributionView)?'Staking':'GNS markets',stakingDistributionView(distributionView)?'Official and legacy staking, trader staking and gGNS vault exposure.':'Spot market activity and order-book liquidity. Custody evidence is separate.')+
    (d.status!=='collected'?callout('No staking or exchange observations in this snapshot. Run the updated collector to populate this page.'): '')+
    distributionSectionTabs(distributionView)+
    (distributionView==='all'?'':selector('chainFilter',[['all','Four core chains'],...[...new Set([...arr(data.chains).map(r=>r.chain),...rows.map(r=>r.chain)])].map(c=>[c,chain(c)])],selectedChain))+(['cex','dex'].includes(distributionView)?spotActivitySummary(d,a().delisting_watch||{},selectedChain,distributionView,rowsFor(distributionView),price,four,true):'')+(distributionView==='vault'?selector('distributionPeriod',periodOptions,distributionPeriod):'')+visible('staking',()=>panel('Official staking contracts','The accounting counter gnsBalance is shown only when the token is verified and the counter is backed by the pinned token balance. Used for ordinary and vested staking, not exclusively traders. Fee-funded rewards are paused. Withdrawal timing depends on position type and deployed cooldown. A per-wallet unlock time has not been verified.',stakeSummary()+`<p class="sub"><strong>Trading discounts:</strong> GNS and gGNS can be staked for fee discounts (24h cooldown per Gains documentation). The separate trader widget measures observed trader wallets. Underlying GNS in gGNS is already included in vault balances. ${link('https://docs.gains.trade/liquidity-farming-pools/gns-staking','Staking rules')}</p>`+table(['Chain / contract','Staked GNS','GNS held in contracts','Staked value (USD)','When can I unstake?','Status','Details'],rowsFor('staking'),r=>[esc(chain(r.chain)+' · '+r.name),fmt(r.staked_gns,4),vaultAmount(r.balance_gns),usd(val(r.staked_gns)),esc(withdrawalText(r)),esc(status(r)),detailsButton([[r.name,addressLink(r.chain,r.address,r.address)],['Unreconciled GNS',esc(fmt(num(r.balance_gns)!==null&&num(r.staked_gns)!==null?Number(r.balance_gns)-Number(r.staked_gns):null,4))],['Registry',link(r.source,'Source')],['Withdrawal rules',link(r.withdrawal_policy?.source||stakingDoc,'Technical docs')],['Staking FAQ',link(r.withdrawal_policy?.faq_source||'https://docs.gains.trade/liquidity-farming-pools/gns-staking','FAQ')]])]))+
    '')+visible('vault',ggnsPanel)+visible('staking',()=>traderPanel()+panel('Legacy staking','Older staking contracts. Their token balances do not establish active rewards or current individual staking balances.',kpis(kpi('GNS held in legacy contracts',fmt(amountFor('legacy_staking','balance_gns'),4)))+table(['Chain / contract','GNS held','USD value','When can I unstake?','Status','Details'],rowsFor('legacy_staking'),r=>{let cells=baseRow(r);cells.splice(3,0,esc(withdrawalText(r)));return cells}))+researchDetails('staking/trader-evidence','Historical trader staking evidence',()=>traderStakeHistoryPanel(selectedChain))+products())+
    visible('cex',()=>depthPanel()+researchDetails('cex/relative-depth','All relative depth bands',()=>standardDepthPanel(books))+(distributionView==='cex'?researchDetails('cex/cross-venue','Cross-venue liquidity comparisons',()=>fixedSellComparisonPanel(d)+crossVenueDepthPanel(books,dexPoolProfiles(),selectedChain==='all'?'Four core chains':chain(selectedChain))):'')+researchDetails('cex/custody','Exchange custody and wallet flows (not trading liquidity)',()=>panel('Centralized exchanges','Publicly attributed addresses are a lower-bound observation, not proof of reserves or total customer balances.',participantWalletDirectory(d,data,'cex',holdingsChain,price,four))+exchangeFlowsPanel(d,selectedChain)))+

    (['all','cex','dex'].includes(distributionView)?researchDetails('distribution/market-discovery','Market listings & missing address coverage',()=>spotDiscoveryPanel(d,distributionView,selectedChain)):'')+
    researchDetails('distribution/discovery','ApeChain & DEX discovery evidence',()=>panel('ApeChain observations','ApeChain is separate from the four-chain figures. Stale blocks are not used.',totals.some(r=>r.scope==='apechain'&&r.expected_count)?table(['Category','Known GNS','Reads'],totals.filter(r=>r.scope==='apechain'&&r.expected_count),r=>[esc(names[r.category]),vaultAmount(r.gns),esc(cov(r))]):'<p class="sub">No eligible ApeChain holdings observations in this snapshot. See <a href="#supply">supply reconciliation</a> for block and backing status.</p>')+
    panel('DEX discovery coverage','Configured pools are always attempted. DexScreener and supported GeckoTerminal networks each contribute up to 12 candidates per chain, deduplicated by pool address. Not all pool architectures expose token0/token1. The table below reports the DexScreener counts; GeckoTerminal counts are in market discovery.',table(['Chain','Fresh block','Discovery','Candidates','Selected','Source'],arr(d.discovery),r=>[esc(chain(r.chain)),yes(r.fresh),esc(r.status),fmt(r.returned_candidates,0),fmt(r.selected,0),link(r.source,'Discovery')])));
}

// Market catalogue observations and address coverage are independent.
function spotDiscoveryPanel(d,view,selectedChain){
    const providers=arr(d.spot_discovery), pools=dexScope(d.discovery,selectedChain), rows=providers.flatMap(p=>arr(p.rows).map(r=>({...r,provider:p.provider}))), unmatched=rows.filter(r=>!r.matched_addresses);
    const addresses=arr(d.rows).filter(r=>['cex','dex'].includes(r.category)&&(selectedChain==='all'?['arbitrum','base','polygon','megaeth'].includes(r.chain):r.chain===selectedChain)&&(view==='all'||r.category===view));
    return panel('Spot market discovery & address coverage','Provider listings are leads, not proof of custody or currently executable markets. Venue-name matches do not establish wallet ownership or pair-level coverage. Listings are global; address table follows the chain filter.',
        (!providers.length?callout('Market discovery not collected in this snapshot. Update Monitor and publish a fresh snapshot.'): '')+
        kpis(kpi('Provider market rows',fmt(rows.length,0),'Non-additive across providers'),kpi('Without matched venue label',fmt(unmatched.length,0),'Research leads, not missing balances'),kpi('Address reads',`${addresses.filter(r=>r.status==='balance_read').length}/${addresses.length}`,'Identified addresses only'))+
        table(['Provider','Status','Market rows'],providers,p=>[esc(p.provider),esc(p.status),fmt(arr(p.rows).length,0)])+
        table(['Provider / venue','Pair','Venue-label address matches','Read addresses','Source update'],rows,r=>[esc(r.provider+' · '+r.venue),esc(r.pair),fmt(r.matched_addresses,0),fmt(r.read_addresses,0),esc(r.updated_at||'—')])+
        researchDetails('distribution/market-addresses','All identified addresses & read status',table(['Network / venue','Address','GNS balance','Status','Attribution'],addresses,r=>[esc(chain(r.chain)+' · '+(r.venue||r.name)),addressLink(r.chain,r.address,r.address),vaultAmount(r.balance_gns),esc(r.status),r.source?link(r.source,'Source'):esc(r.attribution||'—')]))+
        researchDetails('distribution/gt','GeckoTerminal pool discovery',table(['Network','Status','Candidates','Selected'],pools,r=>[esc(chain(r.chain)),esc(r.geckoterminal?.status||'not collected'),fmt(r.geckoterminal?.returned_candidates,0),fmt(r.geckoterminal?.selected,0)]))+
        researchDetails('distribution/market-sightings','Historical positive market sightings',table(['Provider / venue','Pair','First observed','Last observed'],arr(d.spot_discovery_history),r=>[esc(r.provider+' · '+r.venue),esc(r.pair),esc(dt(r.first_seen)),esc(dt(r.last_seen))])));
}

// Delisting watch: independent observations, no implicit recovery or asset accounting.
const bitvavoNotice='https://bitvavo.com/en/news/delist-gns',bitvavoHelp='https://support.bitvavo.com/hc/en-us/articles/53884015032337-Bitvavo-will-delist-Gains-Network-GNS';
const bitvavoSchedule=[{service:'Deposits close',cutoff_utc:'2026-12-14T12:00:00Z'},{service:'Trading stops',cutoff_utc:'2026-12-14T13:00:00Z'},{service:'Withdrawals close',cutoff_utc:'2026-12-14T14:00:00Z'},{service:'EUR conversion by',cutoff_utc:'2026-12-21'}];
const rekuNotice='https://reku.id/en/information/delisting-gns-hei-dan-movr',rekuStatusSource='https://reku.id/en/status',rekuSellCutoff='2026-12-21T11:00:00Z';
function rekuStatusValue(row,key){const v=row?.status==='observed'?row?.services?.[key]:null;return v==='active'?'Active':v==='offline'?'Offline':'Unavailable';}
function rekuWatchPanel(w){
    const r=w?.reku||{},latest=r.service_status,prior=r.last_observed_service_status,keys=['deposit','withdraw','buy','sell'];
    return panel('Reku GNS/IDR · delisting watch','Scheduled restrictions and reported service availability are separate. No verified custody or market-depth evidence.',
        '<p class="sub">'+link(rekuNotice,'Official announcement')+' · '+link(rekuStatusSource,'Official coin status')+'</p>'+table(['Service','Scheduled policy','Latest observation','Last successful observation'],keys,k=>[esc(({deposit:'Deposits',withdraw:'Withdrawals',buy:'Buying',sell:'Selling'})[k]),esc(k==='buy'?'8 December 2026 (date only)':k==='sell'?dt(rekuSellCutoff):k==='withdraw'?'Permitted after delisting; no final deadline announced':'Not specified'),esc(rekuStatusValue(latest,k)),esc(rekuStatusValue(prior,k))])+'<p class="sub">Latest check: '+esc(latest?.observed_at?dt(latest.observed_at):'Unavailable')+' · Last successful check: '+esc(prior?.observed_at?dt(prior.observed_at):'Unavailable')+'. Reported status may be cached by the source.</p>');
}
function rekuDailyAccessibility(w,now=Date.now()){
    const days=new Map(),conflicts=new Set(),keys=['deposit','withdraw','buy','sell'];
    for(const r of arr(w?.reku?.service_history).slice(-720)){
        const t=Date.parse(r?.observed_at);if(r?.status!=='observed'||!Number.isFinite(t)||t>now||keys.some(k=>!['active','offline'].includes(r.services?.[k])))continue;
        const day=new Date(t).toISOString().slice(0,10),prev=days.get(day);
        if(prev&&prev.t===t&&keys.some(k=>prev.services[k]!==r.services[k]))conflicts.add(day);
        if(!prev||t>prev.t){days.set(day,{day,t,services:r.services});conflicts.delete(day);}
    }
    return [...days.values()].filter(r=>!conflicts.has(r.day)).sort((a,b)=>a.t-b.t);
}
function rekuAccessibilityPanel(w){const rows=rekuDailyAccessibility(w);return researchDetails('delisting/reku/daily','Reku daily accessibility',()=>'<p class="sub">Last successful observation per UTC accounting day; not continuous uptime or historical exchange-wide coverage.</p>'+table(['Day (UTC)','Observed (local)','Deposit','Withdraw','Buy','Sell'],rows.slice().reverse(),r=>[esc(r.day),esc(dt(new Date(r.t).toISOString())),...['deposit','withdraw','buy','sell'].map(k=>esc(rekuStatusValue({status:'observed',services:r.services},k)))]));}
function rekuServiceHistory(w){
    const rows=arr(w?.reku?.service_history).filter(r=>r?.status==='observed'&&r.observed_at).slice(-720).reverse();
    return researchDetails('delisting/reku/history','Reku service observation history',()=>'<p class="sub">Successful source observations only; absent checks do not prove availability or downtime.</p>'+table(['Observed','Deposit','Withdraw','Buy','Sell'],rows,r=>[esc(dt(r.observed_at)),...['deposit','withdraw','buy','sell'].map(k=>esc(rekuStatusValue(r,k)))]));
}
function delistingBanner(){return `<div class="callout"><strong>GNS delistings</strong><p>Bitvavo · ${esc(dt(bitvavoSchedule[1].cutoff_utc))} · Binance · ${esc(dt(a().delisting_watch?.spot_cutoff||'2026-12-22T03:00:00Z'))} · Reku · ${esc(dt(rekuSellCutoff))}. Scheduled trading cutoffs. <a href="#distribution" data-delisting-open="1">Delisting watch →</a> · ${link(bitvavoNotice,'Bitvavo')} · ${link('https://www.binance.com/en/support/announcement/detail/a9b5f94d2f3b4c8c9acf1ce01aae75de','Binance')} · ${link(rekuNotice,'Reku')}</p></div>`;}
// Select the latest real observation in each UTC bucket; a failed later read
// replaces an earlier successful read. Never substitute missing data with zero.
function delistingMarks(rows,hourly,anchor){
    const cadence=hourly?3600000:86400000, end=Date.parse(anchor), marks=new Map();
    for(const r of rows){const t=Date.parse(r?.observed_at);if(!Number.isFinite(t)||!Number.isFinite(end)||t>end||hourly&&t<end-7*86400000)continue;const key=Math.floor(t/cadence)*cadence,old=marks.get(key);if(!old||t>=Date.parse(old.observed_at))marks.set(key,{...r,day:new Date(key).toISOString()});}
    return [...marks.values()].sort((a,b)=>a.day.localeCompare(b.day));
}
// Venue-boundary amounts are exact 18-decimal GNS quantities. No extrapolation,
// no cross-chain deduplication, and no counting overlapping observations twice.
function delistingFlowRaw(value,signedValue=false){
    const text=typeof value==='string'?value:typeof value==='number'&&Number.isSafeInteger(value)?String(value):'';
    if(signedValue&&text.startsWith('-')){const n=protocolGnsTradeRaw(text.slice(1));return n===null?null:-n;}
    return protocolGnsTradeRaw(text);
}
const delistingFlowNumber=raw=>raw===null?null:Number(raw)/1e18;
function delistingFlowWindow(r,anchor){
    const start=Date.parse(r?.from_utc),end=Date.parse(r?.to_utc),lo=r?.from_block,hi=r?.to_block;
    if(!Number.isFinite(anchor)||!Number.isFinite(start)||!Number.isFinite(end)||start>=end||end>anchor||!Number.isSafeInteger(lo)||!Number.isSafeInteger(hi)||lo<0||hi<=lo)return null;
    const incoming=delistingFlowRaw(r.inflow_gns),outgoing=delistingFlowRaw(r.outflow_gns),net=delistingFlowRaw(r.net_gns,true),before=delistingFlowRaw(r.balance_before_gns),after=delistingFlowRaw(r.balance_after_gns);
    const hasBalances=r.balance_before_gns!=null||r.balance_after_gns!=null;
    const valid=r.status==='reconciled'&&typeof r.scope_id==='string'&&r.scope_id.length>0&&Number.isSafeInteger(r.address_count)&&r.address_count>0&&incoming!==null&&outgoing!==null&&net!==null&&incoming-outgoing===net&&(!hasBalances||before!==null&&after!==null&&after-before===net);
    return {...r,start,end,lo,hi,incoming,outgoing,net,before,after,valid};
}
// Existing announcement research: Binance has a known 03:00 timestamp;
// Bitvavo has only a date (CET), so omit the announcement day itself.
const delistingFlowCutoffs={Binance:'2026-12-08T03:00:00Z',Bitvavo:'2026-12-08T23:00:00Z'};
const delistingDestinationLabels={other_cex:'Other identified exchange',dex:'Identified DEX pool',staking:'Staking contract',vault:'Vault contract',lending:'Lending market',configured_wallet:'Configured wallet',zero_address:'Zero address',unidentified:'Unidentified recipient'};
function delistingDestinationEvidence(r){
    const d=r?.destinations,keys=Object.keys(delistingDestinationLabels),rows=arr(d?.categories);
    if(d?.schema!==1||rows.length!==keys.length||!Number.isSafeInteger(d.recipient_count)||d.recipient_count<0)return null;
    const result={};let sum=0n,events=0;
    for(const x of rows){const raw=delistingFlowRaw(x.gns);if(!keys.includes(x.category)||Object.hasOwn(result,x.category)||raw===null||!Number.isSafeInteger(x.events)||x.events<0||x.events===0&&raw!==0n)return null;result[x.category]={raw,events:x.events};sum+=raw;events+=x.events;}
    if(!Number.isSafeInteger(events)||sum!==r.outgoing||d.recipient_count>events||events>0&&d.recipient_count===0)return null;
    return result;
}
function delistingDestinationTotals(rows){
    const result=Object.fromEntries(Object.keys(delistingDestinationLabels).map(k=>[k,{raw:0n,events:0}]));let covered=0n,windows=0,total=0n;
    for(const r of rows){total+=r.outgoing;const d=delistingDestinationEvidence(r);if(!d)continue;windows++;covered+=r.outgoing;for(const k of Object.keys(result)){result[k].raw+=d[k].raw;result[k].events+=d[k].events;}}
    return {result,covered,total,windows,expected:rows.length};
}
function delistingVenueFlowEvidence(w,d,venue,observed){
    const id=venue.toLowerCase(),field=id+'_windows',anchor=Date.parse(observed),current=arr(w[field]),balanceRows=arr(d.rows).filter(r=>r.category==='cex'&&String(r.venue).toLowerCase()===id),networks=[...new Set([...balanceRows.map(r=>r.chain),...current.map(r=>r.chain)].filter(c=>['arbitrum','base','polygon','megaeth','apechain','ethereum'].includes(c)))].sort();
    const original=[...arr(w.history).filter(m=>Number.isFinite(Date.parse(m.observed_at))&&Date.parse(m.observed_at)<=anchor).flatMap(m=>arr(m[field])),...arr(w.venue_flow_replay?.[field]),...current];
    const recovered=arr(w.venue_flow_rpc_recovery?.[field]).filter(r=>r.recovery_source==='historical_rpc'&&delistingFlowWindow(r,anchor)?.valid&&r.from_block_hash&&r.to_block_hash&&r.balance_before_gns!=null&&r.balance_after_gns!=null);
    // A failed observation can be replaced only on the same pins, scope and times.
    const same=(a,b)=>['chain','from_block','to_block','from_block_hash','to_block_hash','scope_id','address_count'].every(k=>a[k]===b[k])&&Date.parse(a.from_utc)===Date.parse(b.from_utc)&&Date.parse(a.to_utc)===Date.parse(b.to_utc);
    const repairable=r=>['rpc_or_log_unavailable','window_unavailable','balance_mismatch','unreconciled','unverified'].includes(r.status)&&recovered.some(x=>same(x,r)&&['balance_before_gns','balance_after_gns'].every(k=>r[k]==null||delistingFlowRaw(r[k])===delistingFlowRaw(x[k])));
    const retained=[...original.filter(r=>!repairable(r)),...recovered];
    return networks.map(network=>{
        const latest=current.filter(r=>r.chain===network),pin=latest.length===1?delistingFlowWindow(latest[0],anchor):null;
        const expected=balanceRows.filter(r=>r.chain===network),scopeRow=latest.length===1?latest[0]:null,scope=(pin?.valid||scopeRow?.scope_status==='current_cohort_verified')&&typeof scopeRow?.scope_id==='string'&&scopeRow.scope_id&&Number.isSafeInteger(scopeRow.address_count)&&scopeRow.address_count>0&&(!expected.length||expected.length===scopeRow.address_count&&expected.every(r=>r.status==='balance_read'))?scopeRow.scope_id:null;
        const distinct=new Map(),bad=new Set();let rejected=0;
        for(const row of retained.filter(r=>r.chain===network)){
            const r=delistingFlowWindow(row,anchor);if(!r)continue;
            const key=r.lo+'/'+r.hi, fingerprint=JSON.stringify([r.start,r.end,r.from_block_hash,r.to_block_hash,r.status,r.scope_id,r.address_count,...[r.incoming,r.outgoing,r.net,r.before,r.after].map(x=>x===null?null:String(x)),r.valid]);
            if(distinct.has(key)){
                const prior=distinct.get(key);if(prior.fingerprint!==fingerprint)bad.add(key);
                const a=delistingDestinationEvidence(prior),b=delistingDestinationEvidence(r),signature=x=>JSON.stringify(Object.keys(delistingDestinationLabels).map(k=>[String(x[k].raw),x[k].events]));
                if(a&&b&&signature(a)!==signature(b)){prior.destinations=null;prior.destinationConflict=true;}
                else if(!prior.destinationConflict&&!a&&b)prior.destinations=r.destinations;
                continue;
            }
            distinct.set(key,{...r,key,fingerprint});
        }
        const all=[...distinct.values()].sort((a,b)=>a.lo-b.lo||a.hi-b.hi);
        // Reject both sides of any overlapping block or collection-time interval.
        for(const [startKey,endKey] of [['lo','hi'],['start','end']]){
            const sorted=[...all].sort((a,b)=>a[startKey]-b[startKey]||a[endKey]-b[endKey]);
            let furthest=null;
            for(const r of sorted){if(furthest&&r[startKey]<furthest[endKey]){bad.add(r.key);bad.add(furthest.key);}if(!furthest||r[endKey]>furthest[endKey])furthest=r;}
        }
        const accepted=all.filter(r=>{const ok=scope&&r.valid&&r.scope_id===scope&&r.address_count===scopeRow.address_count&&!bad.has(r.key);if(!ok)rejected++;return ok;});
        const summarize=(hours,cutoff=anchor-hours*3600000)=>{
            const rows=accepted.filter(r=>r.start>=cutoff&&r.end<=anchor),total=k=>rows.length?rows.reduce((s,r)=>s+r[k],0n):null;
            return {hours,rows,covered:rows.reduce((s,r)=>s+r.end-r.start,0)/3600000,incoming:total('incoming'),outgoing:total('outgoing'),net:total('net')};
        };
        const cutoff=Date.parse(delistingFlowCutoffs[venue]),since=summarize(Math.max(0,(anchor-cutoff)/3600000),cutoff);
        let cumulative=0n;const cumulativeByHour=new Map();
        for(const r of [...since.rows].sort((a,b)=>a.end-b.end)){cumulative+=r.outgoing;const h=Math.floor(r.end/3600000)*3600000;cumulativeByHour.set(h,{day:new Date(h).toISOString(),value:delistingFlowNumber(cumulative)});}
        const periods=[summarize(24),summarize(168)],hourly=new Map();
        for(const r of periods[1].rows){const h=Math.floor(r.end/3600000)*3600000,old=hourly.get(h)||{day:new Date(h).toISOString(),incoming:0n,outgoing:0n,net:0n};for(const k of ['incoming','outgoing','net'])old[k]+=r[k];hourly.set(h,old);}
        return {network,scope,pin:scope&&pin?.valid&&accepted.some(r=>r.lo===pin.lo&&r.hi===pin.hi)?pin:null,periods,since,cumulative:[...cumulativeByHour.values()],rejected,history:[...hourly.values()].sort((a,b)=>a.day.localeCompare(b.day))};
    });
}
function delistingBalanceEvidence(d,venue,observed){
    const id='venue:cex:'+venue.toLowerCase(),cohorts=arr(d.custody_cohorts).filter(r=>r.id===id),c=cohorts.length===1?cohorts[0]:null,now=Date.parse(observed),key=c?.coverage_key;
    const current=c?.complete_configured===true&&key&&Number.isSafeInteger(c.read_count)&&c.read_count>0&&c.read_count===c.expected_count?delistingFlowRaw(c.gns):null;
    const value=r=>key&&r.cohorts?.[id]?.coverage_key===key?delistingFlowRaw(r.cohorts[id].gns):null;
    const rows=delistingMarks(arr(d.hourly_history),true,observed), series=rows.map(r=>({...r,value:delistingFlowNumber(value(r))}));
    // Use actual comparable observation times, not an interpolated 24h/7d anchor.
    const changes=[24,168].map(hours=>{
        const candidates=rows.filter(r=>Date.parse(r.observed_at)>=now-hours*3600000&&Date.parse(r.observed_at)<now&&value(r)!==null);
        const first=candidates[0],before=first?value(first):null;
        return {hours,first,delta:current!==null&&before!==null?current-before:null,pct:current!==null&&before!==null&&before>0n?100*Number(current-before)/Number(before):null};
    });
    return {current,cohort:c,series,changes};
}
function delistingOutflowPanel(venue,w,d,observed){
    const b=delistingBalanceEvidence(d,venue,observed), evidence=delistingVenueFlowEvidence(w,d,venue,observed),bit=venue==='Bitvavo';
    const amount=v=>v===null?'—':(v!==0n&&Math.abs(delistingFlowNumber(v))<.01?compactAmountLabel(delistingFlowNumber(v)):fmt(delistingFlowNumber(v),2))+' GNS', delta=v=>v===null?'—':(v>0n?'+':'')+amount(v);
    const period=hours=>{const rows=evidence.map(x=>x.periods.find(p=>p.hours===hours)),known=rows.filter(r=>r.rows.length);return {outgoing:known.length?known.reduce((s,r)=>s+r.outgoing,0n):null,net:known.length?known.reduce((s,r)=>s+r.net,0n):null,coverage:rows.length?`${known.length}/${rows.length} networks · ${rows.map((r,i)=>chain(evidence[i].network)+' '+fmt(r.covered,1)+'/'+hours+'h').join(' · ')}`:'No retained windows'};};
    const p24=period(24),p7=period(168),sinceRows=evidence.flatMap(x=>x.since.rows),sinceOut=sinceRows.length?sinceRows.reduce((s,r)=>s+r.outgoing,0n):null,sinceNet=sinceRows.length?sinceRows.reduce((s,r)=>s+r.net,0n):null;
    const cutoff=delistingFlowCutoffs[venue], sinceCoverage=evidence.map(x=>chain(x.network)+' '+fmt(x.since.covered,1)+'/'+fmt(x.since.hours,1)+'h').join(' · ')||'No retained windows';
    const destinations=delistingDestinationTotals(sinceRows);
    const destinationPanel=panel(venue+' GNS outflow destinations','Immediate recipients of reconciled outbound transfers; registry attribution is partial. Not proof of sales, staking deposits, customer withdrawals or ultimate destinations.',
        kpis(kpi('Outflow with destination evidence',destinations.windows?amount(destinations.covered):'—',destinations.windows+'/'+destinations.expected+' retained outflow windows'),kpi('Outflow without destination evidence',sinceOut===null?'—':amount(destinations.total-destinations.covered),'Older or invalid destination records; distinct from unidentified recipients'))+
        table(['Recipient category','Observed GNS','Transfer logs'],Object.entries(delistingDestinationLabels),([k,label])=>[esc(label),destinations.windows?amount(destinations.result[k].raw):'—',destinations.windows?fmt(destinations.result[k].events,0):'—'])+
        '<p class="sub">Category totals use valid summaries from retained post-cutoff windows only. No classification of earlier windows is inferred.</p>');
    const latest=table(['Network','Latest collection interval (reconciled)','Gross GNS out','GNS in','Net GNS'],evidence,x=>[esc(chain(x.network)),x.pin?esc(dt(x.pin.from_utc)+' → '+dt(x.pin.to_utc)):'Unavailable',amount(x.pin?.outgoing??null),amount(x.pin?.incoming??null),delta(x.pin?.net??null)]);
    const coverage=table(['Network','Period','Gross GNS out','GNS in','Net GNS','Observed hours / requested','Windows'],evidence.flatMap(x=>x.periods.map(p=>({...p,network:x.network}))),r=>[esc(chain(r.network)),r.hours===24?'24h':'7d',amount(r.outgoing),amount(r.incoming),delta(r.net),fmt(r.covered,2)+' / '+r.hours,fmt(r.rows.length,0)]);
    const charts=chartGroup(...evidence.map(x=>chart(venue+' cumulative observed gross outflow · '+chain(x.network),x.cumulative,'value',fmt,null,3600000)),chart('Identified '+venue+' GNS balances',b.series,'value',fmt,null,3600000),...evidence.flatMap(x=>[chart(venue+' gross GNS outflow · '+chain(x.network),x.history,r=>delistingFlowNumber(r.outgoing),fmt,null,3600000),chart(venue+' net GNS flow · '+chain(x.network),x.history,r=>delistingFlowNumber(r.net),signed,null,3600000)]));
    const summary=panel(venue+' on-chain GNS movements','Primary delisting monitor · identified address-boundary flows, not customer withdrawals or proven sales. Gross outflow is distinct from net flow (in minus out).',
        `<p class="sub">Balance snapshot: ${esc(dt(observed))} · Flow publication: ${esc(dt(w.observed_at))}</p>`+kpis(kpi('Identified '+venue+' GNS',amount(b.current),b.cohort?`${b.cohort.read_count}/${b.cohort.expected_count} address reads${bit?' · attribution partial':''}`:'No comparable cohort'),kpi('Gross GNS out · 24h',amount(p24.outgoing),p24.coverage),kpi('Net GNS flow · 24h',delta(p24.net),'Negative = net outflow · '+p24.coverage),kpi('Gross GNS out · 7d',amount(p7.outgoing),p7.coverage),kpi('Net GNS flow · 7d',delta(p7.net),'Negative = net outflow · '+p7.coverage))+
        kpis(kpi('Gross GNS out · since cutoff',amount(sinceOut),sinceCoverage),kpi('Net GNS flow · since cutoff',delta(sinceNet),sinceCoverage))+`<p class="sub">${esc(bit?'Post-announcement-day cutoff (exact publication time unknown; announcement day excluded): ':'Announcement cutoff: ')}${esc(dt(cutoff))}. Only whole retained windows are included.</p>`+
        kpis(...b.changes.map(c=>kpi('Balance change · '+(c.hours===24?'24h':'7d'),delta(c.delta),c.delta===null?'No comparable balance':`${signed(c.pct)}${c.pct===null?'':'%'} · from ${dt(c.first.observed_at)}`)))+
        '<p class="sub">'+esc(bit?'Bitvavo label attribution is partial: configured label sourced from Base, observed address on Arbitrum. ':'')+'Only non-overlapping reconciled intervals entirely within the requested period and matching the current network scope are summed. Network subtotals may include bridge movements; not unique withdrawals. Missing coverage is not zero. Balance changes use the earliest comparable retained mark within each period, not an exact cutoff.</p>'+latest);
    const history=panel(venue+' GNS outflow & balance history','Hourly retained observations; gross outflow and signed net flow are distinct. Missing intervals are not zero.',charts+researchDetails('delisting/'+venue.toLowerCase()+'/flow-coverage','Outflow coverage by network & period',coverage+`<p class="sub">${evidence.reduce((s,x)=>s+x.rejected,0)} distinct retained windows excluded for scope, conflicts or unavailable evidence. Hourly charts sum retained intervals ending within each hour; not hourly rates.</p>`));
    return {summary,history,destinations:destinationPanel};
}
function delistingVenueWatch(venue){
    const bit=venue==='Bitvavo',currency=bit?'EUR':'USDT',id=venue.toLowerCase(),cohortId='venue:cex:'+id;
    const w=a().delisting_watch||{},d=a().gns_distribution||{},history=arr(w.history),settings=bit?(w.bitvavo||{}):w,status=settings.spot_market_status||{},schedule=bit?(arr(settings.schedule).length?settings.schedule:bitvavoSchedule):arr(w.schedule),before=settings.pre_announcement_baseline;
    const book=r=>arr(r?.books).find(b=>b.venue===venue&&b.quote_currency===currency), ticker=r=>arr(r?.ticker_rows).find(b=>b.venue===venue&&b.quote_currency===currency);
    const bin=book(w),tick=ticker(w),pre=book(before),q=(b,k)=>b?.status==='observed'?num(b[k]):null;
    const amount=v=>num(v)===null?'—':fmt(v)+' '+currency, price=v=>num(v)===null?'—':fmt(v,6)+' '+currency;
    const change=(x,y)=>num(x)!==null&&num(y)!==null&&y>0?100*(x/y-1):null;
    const band=(b,k)=>q(b,k)===null?'Unavailable':b[k==='sell_quote'?'sell_band_covered':'buy_band_covered']===true?'Full returned band':'Lower bound / coverage unverified';
    const dataStatus=w.observed_at?`Snapshot: ${dt(w.observed_at)}`:'New Monitor collection required';
    const symbol=status.status==='observed'?(status.trading_status||status.symbol_status||'Unknown'):'Unavailable';
    const currentCohort=arr(d.custody_cohorts).find(r=>r.id===cohortId), key=currentCohort?.coverage_key;
    const balances=arr(d.rows).filter(r=>r.category==='cex'&&String(r.venue).toLowerCase()===id), balanceOK=currentCohort?.complete_configured===true&&key&&num(currentCohort.gns)!==null;
    const market=panel(venue+' GNS/'+currency+' · delisting watch','Scheduled deadlines do not establish actual service availability. Market readings are from public APIs.',`<p class="sub">${esc(dataStatus)} · ${link(settings.announcement||(bit?bitvavoNotice:'https://www.binance.com/en/support/announcement/detail/a9b5f94d2f3b4c8c9acf1ce01aae75de'),venue+' announcement')}</p>`+kpis(kpi('Spot trading cutoff',dt(bit?schedule.find(r=>r.service==='Trading stops')?.cutoff_utc:w.spot_cutoff||'2026-12-22T03:00:00Z'),'Scheduled'),kpi(bit?'Deposits close':'Deposit credit ends',dt(schedule.find(r=>r.service===(bit?'Deposits close':'Deposit credit ends'))?.cutoff_utc),'Scheduled'),kpi('Withdrawal cutoff',dt(schedule.find(r=>r.service===(bit?'Withdrawals close':'Scheduled withdrawal cutoff'))?.cutoff_utc),'Scheduled'),...(bit?[kpi('EUR conversion by',schedule.find(r=>r.service==='EUR conversion by')?.cutoff_utc||'—','Best effort')]:[]),kpi('Spot symbol status',symbol,status.status==='observed'?dt(status.observed_at):'No verified symbol reading'))+kpis(kpi('Midpoint',price(q(bin,'midpoint')),bin?.status==='observed'?dt(bin.observed_at):'Book unavailable'),kpi('24h quote volume',amount(q(tick,'volume_quote')),tick?.status==='observed'?dt(tick.observed_at):'Ticker unavailable'),kpi('Bid depth within 2%',amount(q(bin,'sell_quote')),band(bin,'sell_quote'),'Bid depth is the quote value of visible buy orders within 2% of midpoint. Zero can occur when the spread exceeds 4%.'),kpi('Ask depth within 2%',amount(q(bin,'buy_quote')),band(bin,'buy_quote'),'Ask depth is the quote value of visible sell orders within 2% of midpoint. Zero can occur when the spread exceeds 4%.'),kpi('Bid–ask spread',pct(q(bin,'spread_pct')),'Observed book'),kpi('Identified '+venue+' GNS',fmt(balanceOK?currentCohort.gns:null,2),currentCohort?`${currentCohort.read_count}/${currentCohort.expected_count} address reads${bit?' · attribution partial':''}`:'No comparable cohort','On-chain balances only; not all exchange holdings, customer balances or market-maker inventory. '+(bit?'The configured Bitvavo label is sourced from Base but the balance is on Arbitrum; ownership on Arbitrum is not independently verified.':''))));
    const metricRows=[['24h volume ('+currency+')','volume_quote',fmt],['Bid depth ('+currency+')','sell_quote',fmt],['Ask depth ('+currency+')','buy_quote',fmt],['Spread','spread_pct',pct],['Midpoint ('+currency+')','midpoint',v=>fmt(v,6)]];
    const marks=delistingMarks([...history,w],true,data.observed_at);
    const bookCharts=(rs,cadence)=>chartGroup(chart(venue+' bid depth ('+currency+')',rs,x=>q(book(x),'sell_quote'),fmt,null,cadence),chart(venue+' ask depth ('+currency+')',rs,x=>q(book(x),'buy_quote'),fmt,null,cadence),chart(venue+' spread',rs,x=>q(book(x),'spread_pct'),pct,null,cadence),chart(venue+' midpoint ('+currency+')',rs,x=>q(book(x),'midpoint'),v=>fmt(v,6),null,cadence),chart(venue+' rolling 24h volume ('+currency+')',rs,x=>q(ticker(x),'volume_quote'),fmt,null,cadence));
    const trends=panel('Delisting trends · '+venue+' · 7d','Hourly retained snapshots, not exchange candles. Depth is the returned book, potentially a lower bound. Rolling 24h volume observations must not be summed.',`<p class="sub">${marks.length} hourly marks · gaps ≠ zero</p>`)+bookCharts(marks,3600000)+(!bit?chart('GNS reference price (USD)',delistingMarks(arr(d.hourly_history),true,data.observed_at),'price_usd',v=>'$'+fmt(v,6),null,3600000):'');
    const windows=arr(bit?w.bitvavo_windows:w.binance_windows);
    const outflows=delistingOutflowPanel(venue,w,d,data.observed_at);
    const details=()=>{
    const baseline=panel(venue+' · since announcement','Compare like-for-like venue observations. A depth change is shown only when both returned bands are covered.',`<p class="sub">${pre?'Pre-announcement observation: '+esc(dt(before.observed_at)):'No pre-announcement '+venue+' book.'} · Not necessarily immediately before the announcement.</p>`+table(['Metric','Before announcement','Latest','Change'],metricRows,([label,k,format])=>{const x=q(k==='volume_quote'?tick:bin,k),y=q(k==='volume_quote'?ticker(before):pre,k),isDepth=k==='sell_quote'||k==='buy_quote',covered=!isDepth||[bin,pre].every(b=>b?.[k==='sell_quote'?'sell_band_covered':'buy_band_covered']===true),delta=covered?change(x,y):null;return [esc(label),esc(format(y)),esc(format(x)),esc(delta===null?'—':signed(delta)+'%')];}));
    const flows=panel(venue+' transfer windows','Reconciled address-boundary transfers; not account-level deposits or withdrawals.',table(['Network','From','To','GNS in','GNS out','Net GNS','To configured wallets','Status'],windows,x=>[esc(chain(x.chain)),esc(dt(x.from_utc)),esc(dt(x.to_utc)),fmt(x.status==='reconciled'?x.inflow_gns:null),fmt(x.status==='reconciled'?x.outflow_gns:null),fmt(x.status==='reconciled'?x.net_gns:null),fmt(x.status==='reconciled'?x.treasury_inflow_gns:null),esc(x.status)])+researchDetails(bit?'delisting/bitvavo/balances':'delisting/balances','Identified '+venue+' addresses',()=>table(['Network','Address','GNS balance','Status','Label source'],balances,r=>[esc(chain(r.chain)),addressLink(r.chain,r.address,r.address),fmt(r.status==='balance_read'?r.balance_gns:null,4),esc(r.status),r.source?link(r.source,'Source'):'—']))+researchDetails(bit?'delisting/bitvavo/transfers':'delisting/transfers','Direct transfers involving configured wallets',`<p class="sub">Direct observed transfers only; do not establish beneficial ownership or recovery of market-making capital.</p>`+table(['Network','Asset','Sender','Receiver','Raw units','Transaction'],[...windows.filter(x=>x.status==='reconciled').flatMap(x=>arr(x.treasury_candidates).map(t=>({...t,chain:x.chain,symbol:'GNS'}))),...arr(bit?[]:w.stablecoin_windows).filter(x=>x.status==='direct_logs_observed').flatMap(x=>arr(x.tokens).flatMap(t=>arr(t.events).map(e=>({...e,chain:x.chain,symbol:t.symbol}))))],x=>[esc(chain(x.chain)),esc(x.symbol),addressLink(x.chain,x.sender),addressLink(x.chain,x.recipient),esc(x.raw_amount),txLink(x.chain,x.tx)])+(bit?'':table(['Stablecoin scan network','Status','Start block','End block'],arr(bit?[]:w.stablecoin_windows),x=>[esc(chain(x.chain)),esc(x.status),fmt(x.from_block,0),fmt(x.to_block,0)]))));
    const fillStatus=x=>x.status==='quoted'?'Quoted':x.status==='insufficient_returned_depth'?'Insufficient returned depth':x.status||'Unavailable';
    const fills=panel(venue+' execution estimates',currency+' target; buy uses asks, sell uses bids. Partial fills do not publish average prices or impact. Excludes trading fees.',table(['Side','Target '+currency,'GNS','Average '+currency+'/GNS','Impact vs midpoint','Status'],bin?.status==='observed'?arr(bin.execution_quotes):[],x=>[esc(x.side),fmt(x.quote_target,0),fmt(x.status==='quoted'?x.gns:null),fmt(x.status==='quoted'?x.average_price:null,6),pct(x.status==='quoted'?x.impact_pct:null),esc(fillStatus(x))]));
    const timeline=bit?panel('Bitvavo deadlines','Scheduled deadlines, not observed service availability. Remaining balances are converted to EUR on a best-effort basis.',table(['Service','Deadline'],schedule,r=>[esc(r.service),esc(r.cutoff_utc?.length===10?r.cutoff_utc:dt(r.cutoff_utc))])+`<p class="sub">${link(bitvavoHelp,'Withdrawal & conversion instructions')}</p>`):delistingTimeline();
    return flows+timeline+baseline+fills+researchDetails(bit?'delisting/bitvavo/daily':'delisting/daily','Daily market history',()=>bookCharts(delistingMarks([...arr(w.liquidity_daily),...history,w],false,data.observed_at),86400000));
    };
    return {market,outflows,trends,details};
}
// Separate observed full-universe subtotals from a fixed, pinned cohort. A
// missing baseline or interior pool never becomes zero or a substitute date.
function delistingImpactDex(marks,requiredIndices=[0,marks.length-1],reference=null){
    const maps=marks.map(m=>{
        const map=new Map(),seen=new Set(),t=Date.parse(m?.observed_at);
        if(!Number.isFinite(t))return map;
        for(const p of dexScope(m.pools,'all')){const k=dexHistoryPoolKey(p),pt=num(p.timestamp);if(!k||!Number.isSafeInteger(p.block)||p.block<1||!/^0x[0-9a-f]{64}$/i.test(p.block_hash||'')||pt===null||Math.abs(pt*1000-t)>3600000)continue;if(seen.has(k)){map.delete(k);continue;}seen.add(k);map.set(k,p);}
        return map;
    });
    const value=(p,b)=>{const r=p?.depth?.[b]?.sell,g=num(r?.gns),q=num(r?.quote_usd);if(g!==null&&q!==null&&g>=0&&q>=0)return g;const native=p?.native_depth?.[b]?.sell,n=num(native?.gns),k=num(native?.quote);return n!==null&&k!==null&&n>=0&&k>=0?n:null;};
    const ids=new Map(),chains={arbitrum:42161,base:8453,polygon:137,megaeth:4326},duplicates=new Set();
    for(const p of arr(reference?.pools)){const a=addressKey(p.address),g=addressKey(p.gns_token),key=p.chain+'/'+a;if(!a||!g||chains[p.chain]!==p.chain_id)continue;if(ids.has(key)){duplicates.add(key);continue;}ids.set(key,g);}
    for(const k of duplicates)ids.delete(k);
    const referenceKeys=m=>{const found=new Map(),dupes=new Set();for(const [k,p] of m){const id=p.chain+'/'+addressKey(p.address);if(ids.get(id)!==addressKey(p.gns_token))continue;if(found.has(id)){dupes.add(id);continue;}found.set(id,k);}for(const id of dupes)found.delete(id);return [...found.values()];};
    return VENUE_DEPTH_BANDS.map(b=>{
        const valid=(m,k)=>value(m.get(k),b)!==null;
        const keys=maps.length>=2&&requiredIndices.every(i=>maps[i])?[...maps[0].keys()].filter(k=>requiredIndices.every(i=>valid(maps[i],k))):[];
        const sum=(m,ks)=>ks.length&&ks.every(k=>valid(m,k))?ks.reduce((s,k)=>s+value(m.get(k),b),0):null;
        const rows=maps.map(m=>{const full=[...m.keys()].filter(k=>valid(m,k)),reference=referenceKeys(m).filter(k=>valid(m,k));return {fixed:sum(m,keys),full:sum(m,full),count:full.length,reference:sum(m,reference),referenceCount:reference.length,referenceTotal:ids.size};});
        return {band:b,keys,rows};
    });
}
function delistingImpactMedian(marks,start,end,venue,currency){
    const slots=new Map(),conflicts=new Set();
    for(const m of marks){const t=Date.parse(m?.observed_at);if(!Number.isFinite(t)||t<start||t>=end)continue;const h=Math.floor(t/3600000),old=slots.get(h);if(!old||t>old.t){slots.set(h,{t,m});conflicts.delete(h);}else if(t===old.t){const relevant=x=>arr(x.books).filter(b=>b.venue===venue&&b.quote_currency===currency);const a=relevant(old.m),b=relevant(m);if(JSON.stringify(a)!==JSON.stringify(b))conflicts.add(h);}}
    const quotes=[],tokens=[];
    for(const [h,{t,m}] of slots){if(conflicts.has(h))continue;const bs=arr(m.books).filter(b=>b.venue===venue&&b.quote_currency===currency);if(bs.length!==1)continue;const b=bs[0],bt=Date.parse(b.observed_at),band=b.depth_bands?.[2]??b,q=num(band.sell_quote);if(b.status!=='observed'||(b.pair&&String(b.pair).toUpperCase()!=='GNS/'+currency)||!Number.isFinite(bt)||bt<t-3600000||bt>=Math.min(t+3600000,end)||bt<start||band.sell_band_covered!==true||q===null||q<0)continue;quotes.push(q);const n=cexStandardDepth(b,2,'sell');if(n?.status==='Returned band')tokens.push(n.g);}
    const median=xs=>{xs.sort((a,b)=>a-b);return xs.length?(xs[Math.floor((xs.length-1)/2)]+xs[Math.floor(xs.length/2)])/2:null;};
    return {quote:median(quotes),gns:median(tokens),quoteHours:quotes.length,gnsHours:tokens.length};
}
// Fixed CEX book identity at the same three point observations. Do not mix
// historical median quotes with point-in-time DEX GNS quantities.
function delistingImpactCex(marks){
    const maps=marks.map(m=>{const out=new Map(),seen=new Set(),t=Date.parse(m?.observed_at),cutoff=m?.cutoff??Infinity;if(!Number.isFinite(t))return out;for(const b of arr(m.books)){const venue=String(b.venue||''),currency=String(b.quote_currency||''),key=venue+'/'+currency,bt=Date.parse(b.observed_at);if(!venue||!currency||(b.pair&&String(b.pair).toUpperCase()!=='GNS/'+currency)||!Number.isFinite(bt)||bt<t-3600000||bt>t+3600000||bt>=cutoff)continue;if(seen.has(key)){out.delete(key);continue;}seen.add(key);out.set(key,b);}return out;});
    return VENUE_DEPTH_BANDS.map(b=>{const val=(m,k)=>{const r=cexStandardDepth(m.get(k),b,'sell');return r?.status==='Returned band'?r.g:null;};const keys=maps.length===3?[...maps[0].keys()].filter(k=>maps.every(m=>val(m,k)!==null)):[];return {band:b,keys,rows:maps.map(m=>keys.length?keys.reduce((s,k)=>s+val(m,k),0):null),primary:keys.some(k=>k==='Bitvavo/EUR')&&keys.some(k=>k==='Binance/USDT')};});
}
// Independent sampler uses completed five-minute slots, never mixed with
// legacy hourly snapshots or assumed zero for missed/truncated books.
function cexSampleWindow(w,anchor,hours=24){
    const from=Date.parse(w?.from),to=Date.parse(w?.to),expected=w?.expected_slots;
    if(!Number.isFinite(from)||!Number.isFinite(to)||!Number.isFinite(anchor)||to>anchor||from%300000!==0||to-from!==hours*3600000||expected!==hours*12)return null;
    const currencies={Binance:'USDT',Bitvavo:'EUR',Gate:'USDT',MEXC:'USDT'},rows=[];
    for(const [venue,currency] of Object.entries(currencies)){
        const matched=arr(w.venues).filter(r=>r?.venue===venue&&r.quote_currency===currency);if(matched.length!==1)continue;
        const r=matched[0],n=r.observed_slots,k=r.attempted_slots;
        if(!Number.isInteger(n)||!Number.isInteger(k)||n<0||k<n||k>expected)continue;
        rows.push({...r,expected});
    }
    return {from,to,expected,rows};
}
function cexSampleMetric(r,m){
    const n=m?.samples,v=num(m?.median);
    if(!Number.isInteger(n)||n<0||n>r.observed_slots||v===null||v<0||n===0)return {value:null,samples:0};
    return {value:v,samples:n};
}
function cexRollingStatistics(sample,anchor){
    const windows=[1,6,24,168].map(h=>({h,w:cexSampleWindow(sample.rolling?.[h],anchor,h)})).filter(x=>x.w);
    if(!windows.length)return '';
    const rows=windows.flatMap(({h,w})=>w.rows.map(r=>({h,r})));
    const stat=(r,m,k)=>{const n=m?.samples,v=num(m?.[k]);return Number.isInteger(n)&&n>0&&n<=r.observed_slots&&v!==null&&v>=0?v:null;};
    const frac=(r,m)=>Number.isInteger(m?.valid)&&m.valid>0&&m.valid<=r.observed_slots&&Number.isInteger(m.count)&&m.count>=0&&m.count<=m.valid?pct(100*m.count/m.valid)+' · '+m.valid+'/'+r.expected:'—';
    return researchDetails('delisting/sample-distributions','Rolling 1h / 6h / 24h / 7d liquidity statistics',()=>{
        const body=table(['Period','Venue','Valid −2% / expected','Bid p10 GNS','Bid median GNS','Bid p90 GNS','Min bid GNS','Max spread','Spread > 2%'],rows,({h,r})=>{const s=r.statistics?.bands?.[2]?.sell_gns,sp=r.statistics?.spread_pct;return [h===168?'7d':h+'h',esc(r.venue),stat(r,s,'median')!==null?s.samples+'/'+r.expected:'0/'+r.expected,vaultAmount(stat(r,s,'p10')),vaultAmount(stat(r,s,'median')),vaultAmount(stat(r,s,'p90')),vaultAmount(stat(r,s,'min')),pct(stat(r,sp,'max')),frac(r,r.statistics?.spread_exceeds_pct?.[2])];});
        return '<p class="sub">Percentiles use valid observations only, not time-weighted values. Spread thresholds are shares of valid samples, not elapsed time. Missing or truncated bands are not zero.</p>'+body;
    });
}
function cexPairedDepthPanel(sample,anchor){
    const currencies={Binance:'USDT',Gate:'USDT',MEXC:'USDT',Bitvavo:'EUR'};
    const windows=new Map();
    for(const window of arr(sample?.daily)){
        const valid=cexSampleWindow(window,anchor);
        if(!valid||valid.from%86400000||valid.to>Math.floor(anchor/86400000)*86400000)continue;
        windows.set(valid.from,windows.has(valid.from)?null:{...valid,changes:window.paired_depth_2pct});
    }
    const latest=[...windows.values()].filter(Boolean).sort((a,b)=>b.from-a.from)[0];
    const previous=latest&&windows.get(latest.from-86400000);
    if(!previous||!Array.isArray(latest.changes))return '';
    const counts=new Map();
    for(const row of latest.changes){
        const key=row?.venue+'/'+row?.side;
        counts.set(key,(counts.get(key)||0)+1);
    }
    const rows=latest.changes.filter(row=>{
        if(!row||!Object.hasOwn(currencies,row.venue)||row.quote_currency!==currencies[row.venue]||
            !['buy','sell'].includes(row.side)||counts.get(row.venue+'/'+row.side)!==1)return false;
        const max=Math.min(...[previous,latest].map(window=>window.rows.find(book=>book.venue===row.venue)?.observed_slots||0));
        return Number.isSafeInteger(row.samples)&&row.samples>0&&row.samples<=max&&
            typeof row.median==='string'&&/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(row.median)&&Number.isFinite(Number(row.median));
    });
    const date=ms=>new Date(ms).toISOString().slice(0,10);
    return '<h3>Daily CEX depth changes within 2%</h3>'+
        '<p class="sub">'+date(previous.from)+' → '+date(latest.from)+' UTC. Median of slot-by-slot changes in GNS capacity. Both days must have a fully covered depth band at the same five-minute UTC time. Fewer than 216 shared slots is partial coverage.</p>'+
        (rows.length?table(['Venue','Book side','Median change (GNS)','Shared slots'],rows,r=>
            [esc(r.venue),r.side==='buy'?'Asks':'Bids',vaultAmount(r.median,'',true),r.samples+'/288'+(r.samples<216?' · Partial':'')]):
            '<p class="empty">No fully covered bands at matching times.</p>');
}
function cexSamplePanel(w,anchor){
    const sample=w.cex_samples;
    if(sample?.schema!==1||sample.step_seconds!==300)return panel('Five-minute CEX monitoring','Independent public order-book samples; not mixed with hourly archive medians.','<p class="empty">No independent samples published yet.</p>');
    const latest=cexSampleWindow(sample.latest_24h,anchor),daily=new Map(),conflicts=new Set();
    for(const x of arr(sample.daily)){
        const m=cexSampleWindow(x,anchor);if(!m||m.from%86400000!==0||m.to>Math.floor(anchor/86400000)*86400000)continue;
        if(daily.has(m.from))conflicts.add(m.from);daily.set(m.from,m);
    }
    const days=[...daily.values()].filter(m=>!conflicts.has(m.from)).sort((a,b)=>a.from-b.from).slice(-45),rows=latest?.rows||[];
    const format=(r,m,unit='')=>{const x=cexSampleMetric(r,m);return vaultAmount(x.value,unit)+' <small class="sub">('+x.samples+'/'+r.expected+')</small>';};
    const bandRows=rows.flatMap(r=>[0.5,...VENUE_DEPTH_BANDS].map(b=>({r,b,d:r.bands?.[b]})));
    const history=(band)=>chartGroup(...['Binance','Bitvavo'].map(venue=>chart(venue+' · median sell capacity −'+band+'%',days.map(m=>{const r=m.rows.find(r=>r.venue===venue),x=r?cexSampleMetric(r,r.bands?.[band]?.sell_gns):null;return {day:new Date(m.from).toISOString(),gns:x&&x.samples>=216?x.value:null};}),'gns',compactAmountLabel,'linear')));
    return panel('Five-minute CEX monitoring','Latest completed 24h window'+(latest?' · '+dt(new Date(latest.from).toISOString())+' – '+dt(new Date(latest.to).toISOString()):' unavailable')+'. Each cell shows the median and valid samples / 288 scheduled slots. Native quote currencies stay separate; truncated bands and failed books are excluded.',
        table(['Venue','Observed / attempted / 288','Median spread','Median sell −2% GNS','Median sell −2% quote','Market availability evidence'],rows,r=>[esc(r.venue),r.observed_slots+' / '+r.attempted_slots+' / '+r.expected,format(r,r.spread_pct,'%'),format(r,r.bands?.[2]?.sell_gns,'GNS'),format(r,r.bands?.[2]?.sell_quote,r.quote_currency),r.venue==='MEXC'&&Number.isSafeInteger(r.market_not_returned_slots)&&r.market_not_returned_slots>0&&r.market_not_returned_slots<=r.attempted_slots-r.observed_slots?esc(`${r.market_not_returned_slots} market-not-returned samples`):'—'])+
        researchDetails('delisting/sample-bands','Median depth bands · including ±0.5%',()=>table(['Venue','Band','Sell GNS','Sell quote','Buy GNS','Buy quote'],bandRows,({r,b,d})=>[esc(r.venue),'±'+b+'%',format(r,d?.sell_gns),format(r,d?.sell_quote,r.quote_currency),format(r,d?.buy_gns),format(r,d?.buy_quote,r.quote_currency)]))+
        (rows.length&&rows.every(r=>r.attempted_slots===0)?'<p class="empty">No collection attempts retained for this window. Check collect_cex_depth.sh and the five-minute schedule.</p>':'')+cexRollingStatistics(sample,anchor)+cexPairedDepthPanel(sample,anchor)+
        '<p class="sub">Historical charts require at least 216 of 288 valid samples (75%) per venue and band per day. Partial latest-window medians remain visible with coverage; daily gaps are not zero.</p>'+
        (days.length?history(2)+researchDetails('delisting/sample-history','Other daily sell-depth bands',()=>[1,5,10,25].map(history).join('')):'<p class="empty">No completed daily sample history yet.</p>'));
}
function delistingBaselineQuality(base){
    const rows=base.flatMap(x=>arr(x.r?.quality).map(q=>({x,q})));
    if(!rows.length)return '';
    return researchDetails('delisting/baseline-quality','Announcement evidence & baseline sample distributions',()=>{
        const official=table(['Venue','Official publication label','Analysis cutoff','Trading cutoff','Window overlap','Shared retained archive hours'],base,x=>{const ev=x.r?.announcement_evidence,overlap=num(x.r?.overlap_hours),shared=num(x.r?.shared_archive_hours);return [esc(x.venue),esc(ev?.displayed_publication_time||ev?.published_date||'Unavailable')+(ev?.precision==='date_only'?' · time unknown':ev?.precision==='displayed_time_timezone_not_explicit'?' · timezone not explicit':''),esc(dt(new Date(x.c).toISOString())),esc(ev?.spot_cutoff?dt(ev.spot_cutoff):'—'),overlap!==null?fmt(overlap,0)+'h':'—',shared!==null?fmt(shared,0):'—'];});
        const bands=rows.flatMap(({x,q})=>[0.5,...VENUE_DEPTH_BANDS].map(b=>({x,q,b})));
        return official+'<p class="sub">The two 24-hour analysis windows overlap. They are not independent samples. This table covers retained archive replay, not all fallback observations. Publication labels and scheduled deadlines are separate.</p>'+table(['Baseline','Book','Band','Valid books / 24','Valid bid / 24','Bid GNS median','Bid GNS p10 / p90','First / last observed'],bands,({x,q,b})=>{const s=q.statistics?.bands?.[b]?.sell_gns,n=s?.samples,valid=Number.isInteger(n)&&n>=0&&n<=24;return [esc(x.venue),esc(q.venue),'−'+b+'%',fmt(q.valid_books,0)+'/24',valid?n+'/24':'—',valid&&n>0?vaultAmount(s.median):'—',valid&&n>0?vaultAmount(s.p10)+' / '+vaultAmount(s.p90):'—',esc(q.first_observed_at?dt(q.first_observed_at):'—')+' / '+esc(q.last_observed_at?dt(q.last_observed_at):'—')];});
    });
}
function delistingProfileProvenance(x){
    if(!x.profile)return 'Unavailable';
    const r=x.r||{},total=arr(x.profile.pools).length,count=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max?v:0;
    const recovered=count(r.rpc_recovered_pools,total),discovered=count(r.rpc_discovered_pin_pools,recovered),supplemental=count(r.rpc_supplemental_pools,recovered);
    return total+' pools'+(recovered-discovered>0?' · '+(recovered-discovered)+' reconstructed at original pins':'')+(discovered>0?' · '+discovered+' reconstructed at timestamp-discovered pins':'')+(supplemental>0?' · '+supplemental+' using earlier archive identities (state at target block)':'');
}
function delistingDiscoveredPins(base){
    const rows=base.flatMap(x=>arr(x.r?.rpc_discovered_pins).map(e=>({venue:x.venue,e}))).filter(({e})=>e?.method==='last_block_at_or_before_collection_start_v1'&&Number.isInteger(e.pin?.block)&&e.successor?.block===e.pin.block+1&&Number.isInteger(e.pin.timestamp)&&Number.isInteger(e.successor.timestamp)&&e.pin.timestamp*1000<=Date.parse(e.target_at)&&e.successor.timestamp*1000>Date.parse(e.target_at)&&/^0x[0-9a-f]{64}$/i.test(e.pin.block_hash||'')&&e.successor.parent_hash===e.pin.block_hash);
    return rows.length?researchDetails('delisting/discovered-pins','Timestamp-discovered historical block evidence',()=>'<p class="sub">Missing original pins are recovered from adjacent historical block headers. Pool state is measured at the discovered block; earlier and later archives are identity and search anchors, not substitute liquidity or USD marks.</p>'+table(['Baseline','Chain','Target collection','Discovered block','Block time','Next block time','Earlier / later anchor'],rows,({venue,e})=>[esc(venue),esc(e.chain),esc(dt(e.target_at)),esc(String(e.pin.block))+' <span title="'+esc(e.pin.block_hash)+'">'+esc(e.pin.block_hash.slice(0,12))+'…</span>',esc(dt(new Date(e.pin.timestamp*1000).toISOString())),esc(dt(new Date(e.successor.timestamp*1000).toISOString())),esc(e.reference?.snapshot||'—')+' / '+esc(e.anchor?.snapshot||'—')])):'';
}
function delistingImpactReport(){
    const w=a().delisting_watch||{},end=Date.parse(data.observed_at),days=dexHistoryDays(),latest=days.find(d=>Date.parse(d.observed_at)===end),archive=w.impact_baselines?.schema===1?arr(w.impact_baselines.baselines):[];
    const configs=[['Bitvavo','EUR','2026-12-07T23:00:00Z',w.bitvavo?.pre_announcement_baseline],['Binance','USDT','2026-12-08T03:00:00Z',w.pre_announcement_baseline]];
    const base=configs.map(([venue,currency,cutoff,b])=>{const t=Date.parse(b?.observed_at),c=Date.parse(cutoff),matches=archive.filter(r=>r.venue===venue&&Date.parse(r.cutoff)===c),r=matches.length===1?matches[0]:null,p=r?.dex_profile;return {venue,currency,c,t,b,r,profile:Number.isFinite(t)&&t<c&&t<=end?(p?.depth_version===2&&Date.parse(p.observed_at)===t?p:days.find(d=>Date.parse(d.observed_at)===t)):null};});
    // One universe for both baseline comparisons. Missing baseline evidence
    // suppresses the three-way cohort, but full observed subsets remain visible.
    const marks=[...base.map(x=>x.profile),...days.filter(d=>Date.parse(d.observed_at)>Math.max(...base.map(x=>Number.isFinite(x.t)?x.t:-Infinity))&&Date.parse(d.observed_at)<end),latest],series=delistingImpactDex(marks,[0,1,marks.length-1],w.impact_baselines?.reference_universe);
    const cex=delistingImpactCex([...base.map(x=>({observed_at:x.b?.observed_at,cutoff:x.c,books:arr(x.r?.baseline_books??x.b?.books)})),{observed_at:w.observed_at,cutoff:Date.parse(data.completed_at||data.observed_at)+1,books:arr(w.books)}]);
    const pre=base.flatMap(x=>{const from=x.c-86400000,original=arr(x.r?.pre_books),fallback=[...arr(w.history),...arr(w.liquidity_daily),x.b].filter(m=>m&&!original.some(r=>Math.floor(Date.parse(r.observed_at)/3600000)===Math.floor(Date.parse(m.observed_at)/3600000))),old=delistingImpactMedian([...original,...fallback],from,x.c,x.venue,x.currency),now=delistingImpactMedian([...arr(w.history),w],Math.floor(end/3600000)*3600000-86400000,Math.floor(end/3600000)*3600000,x.venue,x.currency);return [{...x,old,now}];});
    const status=base.every(x=>x.profile)&&latest?'Comparable pool evidence evaluated below':'Pre-announcement DEX baseline evidence missing';
    const cell=(r,k)=>vaultAmount(r?.[k]);
    const fmtHours=n=>n+' / 24';
    return panel('GNS Delisting Watch — Independent Liquidity Monitor','Can decentralized sell capacity offset deteriorating CEX depth? Same native GNS units, but order-book midpoint and pool-relative price targets differ. No claim of executable routed liquidity or market-wide replacement.',
        kpis(kpi('Baseline profiles',base.filter(x=>x.profile).length+' / 2',status),kpi('Current pinned profile',latest?latest.pools.length+' pools':'Unavailable',latest?dt(latest.observed_at):'No exact current historical mark'),kpi('Compensation assessment','Observed subset only','See fixed-cohort offset table; no market-wide verdict'))+
        table(['Baseline','Exact retained observation','DEX profile','Pre-cutoff archive hours'],base,x=>[esc(x.venue),esc(Number.isFinite(x.t)?dt(x.b.observed_at):'Unavailable'),delistingProfileProvenance(x),x.r?fmtHours(x.r.pre_books?.length||0):'Not replayed'])+
        delistingDiscoveredPins(base)+delistingBaselineQuality(base)+
        (w.impact_baselines?.reference_universe?.pools?.length?researchDetails('delisting/reference-universe','Frozen baseline pool registry · coverage and observed subset',()=>'<p class="sub">Registry frozen at '+esc(dt(w.impact_baselines.reference_universe.observed_at))+'. The subtotal is not a comparable percentage change unless the same measured pools and method are used.</p>'+table(['Price decline','Reference pools measured now','Observed reference subset GNS'],series,s=>['−'+s.band+'%',s.rows.at(-1).referenceCount+' / '+s.rows.at(-1).referenceTotal,cell(s.rows.at(-1),'reference')])):'<p class="sub">Frozen reference universe unavailable until the original Bitvavo baseline pool registry is recovered.</p>')+
        '<h3>Historical sell capacity · matched universe</h3><p class="sub">Same pool identities at both pre-announcement baselines and the current snapshot, independently per band. Missing interior observations remain gaps. Full-universe subtotals are displayed separately and are not comparable changes. Native GNS capacity does not require a USD mark; missing USD valuation is not estimated.</p>'+
        table(['Price decline','Fixed pools','Before Bitvavo','Before Binance','Latest fixed GNS','Before Bitvavo full','Before Binance full','Latest full GNS','Latest full pools'],series,s=>['−'+s.band+'%',s.keys.length,cell(s.rows[0],'fixed'),cell(s.rows[1],'fixed'),cell(s.rows.at(-1),'fixed'),cell(s.rows[0],'full'),cell(s.rows[1],'full'),cell(s.rows.at(-1),'full'),s.rows.at(-1)?.count??0])+
        (series.some(s=>s.keys.length)?chartGroup(...series.filter(s=>s.keys.length).map(s=>chart('Fixed DEX sell capacity · −'+s.band+'%',marks.map((m,i)=>({day:m?.observed_at,gns:s.rows[i].fixed})).filter(m=>m.day),'gns',compactAmountLabel,'linear',3600000))):'<p class="empty">Exact pre-announcement DEX profiles are required before computing this comparison. Original archived or block-pinned reconstructed profiles are accepted; later daily observations are not substituted.</p>')+
        researchDetails('delisting/impact-full','Full-universe sell-capacity trends (varying coverage)',()=>chartGroup(...series.filter(s=>s.rows.some(r=>r.full!==null)).map(s=>chart('Full observed DEX sell capacity · −'+s.band+'%',marks.map((m,i)=>({day:m?.observed_at,gns:s.rows[i].full})).filter(m=>m.day),'gns',compactAmountLabel,'linear',3600000))))+
        '<h3>Observed CEX loss versus DEX gain</h3><p class="sub">Fixed CEX books and fixed DEX pools across all three point observations. Offset = DEX capacity gain / CEX capacity loss; shown only when both primary CEX books are covered and CEX capacity fell. Relative-price capacity comparison, not a simultaneous executable route or market-wide verdict.</p>'+
        table(['Baseline','Price decline','CEX fixed books','DEX fixed pools','CEX change GNS','DEX change GNS','Observed offset'],base.flatMap((x,i)=>series.map((d,j)=>({x,i,d,c:cex[j]}))),({x,i,d,c})=>{const a=c.rows[i],z=c.rows[2],b=d.rows[i]?.fixed,y=d.rows.at(-1)?.fixed,dc=a!==null&&z!==null?z-a:null,dd=b!=null&&y!=null?y-b:null;return [esc(x.venue),'−'+d.band+'%',c.keys.length,d.keys.length,dc===null?'—':signed(dc),dd===null?'—':signed(dd),c.primary&&dc<0&&dd!==null?pct(100*dd/-dc):'—'];})+
        '<h3>CEX median bid depth · −2%</h3><p class="sub">One observed book per clock hour, using only fully covered returned bands. Before = 24 hours preceding each conservative collector cutoff; after = latest 24 completed clock hours. Native quote currencies stay separate. Partial medians describe observed hours only.</p>'+
        table(['Venue','Pre median quote','Pre hours','Latest median quote','Latest hours','Pre median GNS','Latest median GNS','GNS hours pre / latest'],pre,x=>[esc(x.venue),vaultAmount(x.old.quote)+' '+esc(x.currency),fmtHours(x.old.quoteHours),vaultAmount(x.now.quote)+' '+esc(x.currency),fmtHours(x.now.quoteHours),vaultAmount(x.old.gns),vaultAmount(x.now.gns),fmtHours(x.old.gnsHours)+' · '+fmtHours(x.now.gnsHours)])+
        researchDetails('delisting/impact-lp','Observed LP capital additions & removals',()=>dexLiquidityEventsPanel())+
        '<p class="sub">LP additions/removals are scanned-window event legs, not fresh external capital or complete periods. Swap inventory changes, range repositioning, valuation changes and beneficial ownership require separate reconciliation. No missing day is zero-filled.</p>');
}
const migrationCasePool='0x00d3fe80229af7dea696b6d9ddb861f528f4e7dc',migrationCaseWallet=provisionalTreasuryAddress;
function capitalMigrationSummary(r,ceiling){const fields=['transfer_rows','unavailable_receipts','bridge_candidates','pool_event_rows','factory_windows'];if(r?.status!=='local_case_summary'||r.chain!=='base'||addressKey(r.pool)!==migrationCasePool||addressKey(r.wallet)!==migrationCaseWallet||!Number.isSafeInteger(r.confirmed_ceiling)||r.confirmed_ceiling<0||(Number.isSafeInteger(ceiling)&&r.confirmed_ceiling>ceiling)||r.verified_cex_deployed_raw!==null||fields.some(k=>!Number.isSafeInteger(r[k])||r[k]<0))return null;return Object.fromEntries([...fields,'confirmed_ceiling'].map(k=>[k,r[k]]));}
function capitalMigrationEvidence(r){return r?kpis(kpi('Receipt transfer rows',fmt(r.transfer_rows,0),'Retained report rows'),kpi('Unavailable receipts',fmt(r.unavailable_receipts,0),'Not proof of no activity'),kpi('Bridge candidates',fmt(r.bridge_candidates,0),'Not verified CEX origin'),kpi('Pool event rows',fmt(r.pool_event_rows,0),'Targeted observations'),kpi('Factory windows',fmt(r.factory_windows,0),'Not complete factory history'))+'<p class="sub">Report confirmed block ceiling: '+esc(String(r.confirmed_ceiling))+'. Operator-supplied counts; not revalidated at publication. Verified CEX-deployed capital: unavailable.</p>':'<p class="sub">No eligible capital migration report. Missing evidence is not zero migration.</p>';}
function capitalMigrationCase(){return panel('Base GNS/USDC case',liquidityWalletConfirmed()?'Team-confirmed liquidity wallet role; funding origin unverified.':'Research targets supplied by the investigation; ownership and funding origin unverified.','<p class="sub">Pool: '+addressLink('base',migrationCasePool,migrationCasePool)+'<br>Protocol Treasury ('+esc(liquidityWalletLabel())+'): '+addressLink('base',migrationCaseWallet,migrationCaseWallet)+'</p><p class="sub">Reported Uniswap V3 position IDs (not current owner or inventory evidence): '+[6884687,6884688,6884689,6884690].map(id=>link('https://basescan.org/nft/0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1/'+id,String(id))).join(' · ')+'</p>');}
function capitalMigrationStages(){const stages=[['Exchange funding','Sender and exchange registry attribution required'],['Bridge message','Source burn, destination mint and message identity required'],['LP wallet funding','Exact token transfer receipts required'],['Pool deployment','Principal events and funding reconciliation required']];return panel('Capital pathway verification','Investigation stages, not confirmed links.','<ol>'+stages.map(([label,scope])=>'<li><strong>'+esc(label)+'</strong><p class="sub">'+esc(scope)+'</p></li>').join('')+'</ol><p class="sub">Do not add these stages together. A bridge mint is not necessarily global issuance; repositioning is not new capital. Funding relationships do not prove ownership.</p>');}
function capitalMigrationLeads(){const rows=[['2026-12-10T14:16:43Z','Reported pool creation','0x1cc1812412d3ecd006c83d70e9a6b78f6c4ca3c1d1da21bd59d0bce0ba81d481'],['2026-12-10T14:17:21Z','Reported repositioning','0xac3452b082305cfa4037312ef20033e60de66fc4d4fff50799636ee41530603a'],['2026-12-10T14:17:33Z','Reported liquidity deployment','0x55ba95a6c17342e83c5d9f526a72d2885b67488240f1d9d945f500add9165b05'],['2026-12-12T18:05:26Z','Reported additional wallet funding','0x647ced45b5534417c4557fec5bb49327358d656b55027819bd7c3ee19c577a13']];return researchDetails('delisting/capital-leads','Reported transaction leads · not verified',()=>'<p class="sub">Manually supplied investigation leads, not collector-verified history. Times shown locally. Additional wallet funding is not deployed capital.</p>'+table(['Reported time','Investigation lead','Transaction'],rows,r=>[esc(dt(r[0])),esc(r[1]),txLink('base',r[2])]));}
const migrationBaseGns=provisionalBaseGns,migrationBaseUsdc=provisionalBaseUsdc;
function migrationAsset(token){return token===migrationBaseGns?['GNS',18]:token===migrationBaseUsdc?['USDC',6]:null;}
function migrationRaw(v){return typeof v==='string'&&/^\d{1,78}$/.test(v)&&BigInt(v)<(1n<<256n);}
function migrationHash(v){return typeof v==='string'&&/^0x[0-9a-f]{64}$/.test(v);}
function migrationTimestamp(v){return Number.isSafeInteger(v)&&v>0&&v<=Math.floor(Date.now()/1000);}
function migrationFundingRows(report){const summary=capitalMigrationSummary(report);if(!summary)return [];const seen=new Map(),bad=new Set();for(const r of arr(report.funding_transfers).slice(0,2000)){if(!r||!migrationHash(r.tx)||!migrationHash(r.block_hash)||!Number.isSafeInteger(r.log_index)||r.log_index<0||!Number.isSafeInteger(r.block)||r.block<0||r.block>summary.confirmed_ceiling||!migrationTimestamp(r.timestamp)||!migrationRaw(r.raw_amount)||!migrationAsset(r.token)||addressKey(r.sender)!==r.sender||addressKey(r.recipient)!==r.recipient||![r.sender,r.recipient].includes(migrationCaseWallet))continue;const row=Object.fromEntries(['tx','log_index','block','block_hash','timestamp','token','sender','recipient','raw_amount'].map(k=>[k,r[k]])),key=r.tx+'/'+r.log_index;if(seen.has(key)&&JSON.stringify(seen.get(key))!==JSON.stringify(row))bad.add(key);seen.set(key,row);}return [...seen].filter(([k])=>!bad.has(k)).map(([,r])=>r).sort((a,b)=>b.timestamp-a.timestamp||b.block-a.block||b.log_index-a.log_index);}
function migrationFundingPanel(report){const rows=migrationFundingRows(report);return panel('Observed case wallet transfers','Retained local collector evidence; not proof of CEX origin or deployed capital.',rows.length?table(['Time','From','To','Amount','Transaction'],rows,r=>[esc(dt(new Date(r.timestamp*1000).toISOString())),addressLink('base',r.sender),addressLink('base',r.recipient),esc(signedWalletRawUnits(r.raw_amount,migrationAsset(r.token)[1])+' '+migrationAsset(r.token)[0]),txLink('base',r.tx)]):'<p class="sub">No eligible detailed transfer observations. Missing history is not zero funding.</p>');}
function migrationDecimal(v){return typeof v==='string'&&v.length<=220&&/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(v)&&Number.isFinite(Number(v))&&Number(v)>=0;}
function migrationPositionRows(report){const s=capitalMigrationSummary(report);if(!s)return [];const rows=arr(report.lp_positions).filter(r=>r&&['6884687','6884688','6884689','6884690'].includes(r.token_id)&&r.pool===migrationCasePool&&addressKey(r.owner)===r.owner&&Number.isSafeInteger(r.block)&&r.block>=0&&r.block<=s.confirmed_ceiling&&migrationRaw(r.liquidity)&&migrationAsset(r.token0)&&migrationAsset(r.token1)&&r.token0!==r.token1);return rows.filter(r=>rows.filter(x=>x.token_id===r.token_id).length===1);}
function migrationPositionsPanel(report){const rows=migrationPositionRows(report);return panel('Observed LP position inventory','Modeled principal, not original deposits or earned fees.',rows.length?table(['NFT','Owner','Block','Token 0 principal','Token 1 principal'],rows,r=>[esc(r.token_id),addressLink('base',r.owner),esc(String(r.block)),...([0,1].map(i=>migrationDecimal(r.modeled_principal?.[i])?esc(r.modeled_principal[i]+' '+migrationAsset(r['token'+i])[0]):'—'))])+researchDetails('delisting/capital-depth','Modeled position depth by band',()=>table(['NFT','Band','GNS buy','GNS sell','Quote cost','Quote proceeds'],rows.flatMap(r=>arr(r.modeled_depth).filter(b=>b&&['0.5','1','2','5','10','25'].includes(b.percent)&&['buy','sell'].every(s=>['gns','quote'].every(k=>migrationDecimal(b[s]?.[k])))).map(b=>({...b,id:r.token_id}))),b=>[esc(b.id),esc(b.percent+'%'),esc(b.buy.gns),esc(b.sell.gns),esc(b.buy.quote),esc(b.sell.quote)]))+'<p class="sub">Shared modeled pool price path, excluding fees and routing; not standalone executable quotes.</p>':'<p class="sub">No eligible position observations.</p>');}
function migrationPoolRows(report){if(!capitalMigrationSummary(report))return [];const rows=arr(report.discovered_pools).slice(0,2000).filter(r=>r&&['base','arbitrum','polygon','megaeth','apechain'].includes(r.chain)&&[r.pool,r.factory,r.token0,r.token1].every(v=>addressKey(v)===v)&&r.token0<r.token1&&migrationHash(r.tx)&&migrationHash(r.block_hash)&&Number.isSafeInteger(r.block)&&r.block>=0&&Number.isSafeInteger(r.fee)&&r.fee>0&&r.fee<2**24);return rows.filter(r=>rows.filter(x=>x.chain===r.chain&&x.pool===r.pool).length===1);}
function migrationPoolCohort(r){if(!migrationTimestamp(r.timestamp))return 'Unknown creation date';const start=Date.parse('2026-12-08T00:00:00Z')/1000;return r.timestamp<start?'Before announcement date':r.timestamp<start+86400?'Announcement date · order unknown':'After announcement date';}
function migrationPoolsPanel(report){const rows=migrationPoolRows(report);return panel('Discovered GNS pools','Creation events in retained factory scans; not exhaustive discovery or proof of delisting causation.',rows.length?table(['Network','Pool','Creation time','Cohort','Transaction'],rows,r=>[esc(chain(r.chain)),addressLink(r.chain,r.pool),migrationTimestamp(r.timestamp)?esc(dt(new Date(r.timestamp*1000).toISOString())):'—',esc(migrationPoolCohort(r)),txLink(r.chain,r.tx)]):'<p class="sub">No eligible pool creation observations.</p>');}
function migrationNewsRows(report,now=Date.now()){const transfers=migrationFundingRows(report).map(r=>({...r,chain:'base',headline:'Case wallet transfer · '+signedWalletRawUnits(r.raw_amount,migrationAsset(r.token)[1])+' '+migrationAsset(r.token)[0]})),pools=migrationPoolRows(report).filter(r=>migrationTimestamp(r.timestamp)).map(r=>({...r,headline:'Observed GNS pool creation'}));return [...transfers,...pools].filter(r=>r.timestamp*1000<=now&&new Date(r.timestamp*1000).toDateString()===new Date(now).toDateString()).sort((a,b)=>b.timestamp-a.timestamp).slice(0,100);}
function migrationSignificantRows(report,now=Date.now()){const threshold=report?.significant_lp_events?.threshold_gns;if(!Number.isFinite(threshold)||threshold<=0)return [];const day=new Date(now).toISOString().slice(0,10),seen=new Set();return arr(report.significant_lp_events.rows).filter(r=>{const key=[r.chain,r.pool,r.day,r.action].join('/');if(!['base','arbitrum','polygon','megaeth','apechain'].includes(r.chain)||!/^0x[0-9a-f]{40}$/.test(r.pool)||r.day!==day||!['add','remove'].includes(r.action)||!/^\d+(?:\.\d+)?$/.test(String(r.gns))||!Number.isFinite(Number(r.gns))||Number(r.gns)<threshold||!Number.isSafeInteger(r.events)||r.events<=0||seen.has(key))return false;seen.add(key);return true;});}
function migrationSignificantNews(report){const rows=migrationSignificantRows(report);return panel('Significant LP events · current accounting day','Daily gross retained additions and removals, not fresh capital. Accounting-day boundaries can differ from local dates.',rows.length?table(['Network','Pool','Action','GNS','Events'],rows,r=>[esc(chain(r.chain)),addressLink(r.chain,r.pool),esc(r.action),vaultAmount(r.gns),r.events]):'<p class="sub">No eligible retained significant events for this accounting day.</p>');}
function migrationNewsPanel(){const report=a().delisting_watch?.capital_migration,rows=migrationNewsRows(report);return panel('Today’s capital migration observations','Local calendar date. Funding is not deployed capital; pool creation is not proof of CEX migration.',(rows.length?table(['Time','Network','Observation','Transaction'],rows,r=>[esc(dt(new Date(r.timestamp*1000).toISOString())),esc(chain(r.chain)),esc(r.headline),txLink(r.chain,r.tx)]):'<p class="sub">No eligible retained observations today; coverage may be incomplete.</p>')+'<p class="sub"><a href="#distribution/capital-migration">Capital migration investigation →</a></p>');}
function migrationCoveragePanel(report){const s=capitalMigrationSummary(report);if(!s)return '';const transfers=migrationFundingRows(report),positions=migrationPositionRows(report),pools=migrationPoolRows(report);return panel('Detailed evidence coverage','Accepted detail rows, not completeness of chain history.',kpis(kpi('Wallet transfer details',String(transfers.length),'Report transfer rows: '+s.transfer_rows),kpi('LP positions observed',String(positions.length)+'/4','Targeted NFTs only'),kpi('Discovered pools',String(pools.length),'Retained factory windows: '+s.factory_windows),kpi('Dated pool observations',String(pools.filter(r=>migrationTimestamp(r.timestamp)).length)+'/'+pools.length,'Unknown dates remain unknown'))+'<p class="sub">Verified CEX-funded deployment remains unavailable. Report counts and filtered detail rows may differ due to scope, validation or publication limits.</p>');}
const migrationCohortLabels={historical:'Historical pools',new:'Newly created pools',unclassified:'Unclassified pools',all_observed:'All observed pools',excluding_main_camelot:'Excluding main Camelot'};
function migrationCohortDays(report,now=Date.now()){const seen=new Map(),bad=new Set();for(const r of arr(report?.days).slice(-30)){if(!r||typeof r.observed_at!=='string'||!Number.isFinite(Date.parse(r.observed_at))||Date.parse(r.observed_at)>now||!r.cohorts||typeof r.cohorts!=='object')continue;const day=new Date(r.observed_at).toISOString().slice(0,10),prev=seen.get(day);if(prev&&Date.parse(prev.observed_at)===Date.parse(r.observed_at)&&JSON.stringify(prev)!==JSON.stringify(r))bad.add(day);if(!prev||Date.parse(prev.observed_at)<Date.parse(r.observed_at))seen.set(day,r);}return [...seen].filter(([d])=>!bad.has(d)).sort(([a],[b])=>a.localeCompare(b)).map(([day,r])=>({...r,day}));}
function migrationCohortDepth(group,band,side){const r=group?.depth?.[band]?.[side],n=group?.pools;if(!r||!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(r.observed)||r.observed<0||r.expected!==n||r.observed>n)return null;const v=r.gns;if(r.observed===0)return v===null?{gns:null,observed:0,expected:n}:null;return typeof v==='number'&&Number.isFinite(v)&&v>=0?{gns:v,observed:r.observed,expected:n}:null;}
function migrationDepthCell(group,band,side){const r=migrationCohortDepth(group,band,side);return r?esc((r.gns===null?'—':compactAmountLabel(r.gns)+' GNS')+' · '+r.observed+'/'+r.expected):'—';}
function migrationCohortsPanel(report){const days=migrationCohortDays(report),last=days.at(-1);return panel('Historical versus newly created pools','Observed pool-relative depth; changing coverage is not evidence of fresh capital.',last?'<p class="sub">Latest retained observation: '+esc(dt(last.observed_at))+'</p>'+table(['Cohort','Pools','Buy +2% · coverage','Sell −2% · coverage'],['historical','new','unclassified','all_observed'],k=>[esc(migrationCohortLabels[k]),Number.isSafeInteger(last.cohorts[k]?.pools)&&last.cohorts[k].pools>=0?last.cohorts[k].pools:'—',migrationDepthCell(last.cohorts[k],'2','buy'),migrationDepthCell(last.cohorts[k],'2','sell')]):'<p class="sub">No eligible retained liquidity cohort observations.</p>');}
function migrationCohortSeries(days,key,band,side){return days.map(d=>({day:d.day,value:migrationCohortDepth(d.cohorts[key],band,side)?.gns??null}));}
function migrationCamelotPanel(report){const days=migrationCohortDays(report),last=days.at(-1);if(!last)return '';return panel('Liquidity with and without main Camelot','Excludes only the main Arbitrum GNS/WETH pool, not all Camelot pools. Values are observed modeled depth, not executable routed quotes.',table(['Band','All buy','Without buy','All sell','Without sell'],['1','2','5','10','25'],b=>[esc('±'+b+'%'),migrationDepthCell(last.cohorts.all_observed,b,'buy'),migrationDepthCell(last.cohorts.excluding_main_camelot,b,'buy'),migrationDepthCell(last.cohorts.all_observed,b,'sell'),migrationDepthCell(last.cohorts.excluding_main_camelot,b,'sell')])+researchDetails('delisting/capital-camelot-history','Historical ±2% depth with and without main Camelot',()=>'<p class="sub">Coverage may vary between dates. These are not fixed-cohort comparisons.</p>'+chartGroup(...['buy','sell'].flatMap(side=>['all_observed','excluding_main_camelot'].map(k=>chart(migrationCohortLabels[k]+' · '+side+' ±2%',migrationCohortSeries(days,k,'2',side),'value',compactAmountLabel))))));}
function migrationGroupKeys(days,field){return [...new Set(days.flatMap(d=>Object.keys(d.concentration?.[field]||{})))].filter(k=>k.length>0&&k.length<=100).sort().slice(0,50);}
function migrationGroupShare(day,field,key,band,side){const group=day?.concentration?.[field]?.[key],r=migrationCohortDepth(group,band,side),total=migrationCohortDepth(day?.cohorts?.all_observed,band,side),share=group?.depth?.[band]?.[side]?.share_pct;if(!r||!total||r.gns===null||!(total.gns>0)||!Number.isFinite(share)||share<0||share>100||Math.abs(share-100*r.gns/total.gns)>1e-6)return null;return share;}
function migrationGroupPanel(report,field){const days=migrationCohortDays(report),last=days.at(-1);if(!last)return '';const keys=migrationGroupKeys(days,field),label=field==='chain'?'network':'DEX';return panel('Liquidity distribution by '+label,'Observed ±2% depth and coverage, not capital ownership or transfers.',table([label,'Buy +2% · coverage','Buy share','Sell −2% · coverage','Sell share'],keys,k=>[esc(field==='chain'?chain(k):k),migrationDepthCell(last.concentration?.[field]?.[k],'2','buy'),migrationGroupShare(last,field,k,'2','buy')===null?'—':esc(fmt(migrationGroupShare(last,field,k,'2','buy'),2)+'%'),migrationDepthCell(last.concentration?.[field]?.[k],'2','sell'),migrationGroupShare(last,field,k,'2','sell')===null?'—':esc(fmt(migrationGroupShare(last,field,k,'2','sell'),2)+'%')])+researchDetails('delisting/capital-group-'+field,'Historical depth by '+label,()=>'<p class="sub">Missing group observations are gaps, not zeros. Group membership may change.</p>'+keys.map(k=>chartGroup(...['buy','sell'].map(side=>chart((field==='chain'?chain(k):k)+' · '+side+' ±2%',days.map(d=>({day:d.day,value:migrationCohortDepth(d.concentration?.[field]?.[k],'2',side)?.gns??null})),'value',compactAmountLabel)))).join('')));}
function migrationInventoryChanges(report){return arr(report?.latest_inventory_changes).filter(r=>r&&typeof r.chain==='string'&&addressKey(r.pool)===r.pool&&[r.before_gns,r.after_gns,r.relative_change].every(v=>typeof v==='number'&&Number.isFinite(v))&&r.before_gns>0&&r.after_gns>=0&&Math.abs(r.relative_change)>=0.1&&Math.abs((r.after_gns-r.before_gns)/r.before_gns-r.relative_change)<1e-8).sort((a,b)=>Math.abs(b.relative_change)-Math.abs(a.relative_change)).slice(0,200);}
function migrationInventoryPanel(report){const days=migrationCohortDays(report),rows=migrationInventoryChanges(report);return panel('Significant pool inventory changes','Latest two retained observations; inventory changes can reflect swaps, price movements or LP repositioning, not necessarily fresh funding.',(days.length>=2?'<p class="sub">'+esc(dt(days.at(-2).observed_at))+' → '+esc(dt(days.at(-1).observed_at))+'</p>':'<p class="sub">Fewer than two eligible dates.</p>')+(days.length>=2&&rows.length?table(['Network','Pool','Previous GNS','Latest GNS','Change'],rows,r=>[esc(chain(r.chain)),addressLink(r.chain,r.pool),esc(compactAmountLabel(r.before_gns)),esc(compactAmountLabel(r.after_gns)),esc(fmt(r.relative_change*100,2)+'%')]):'<p class="sub">No eligible significant changes published. This does not establish zero activity.</p>'));}
function migrationMatched(r,count='matched_pools'){if(!r||!Number.isSafeInteger(r[count])||r[count]<=0||![r.before_gns,r.after_gns,r.delta_gns].every(v=>typeof v==='number'&&Number.isFinite(v))||r.before_gns<0||r.after_gns<0||Math.abs(r.after_gns-r.before_gns-r.delta_gns)>1e-8*Math.max(1,r.before_gns,r.after_gns))return null;if(count==='matched_pools'&&(![r.before_pools,r.after_pools].every(v=>Number.isSafeInteger(v)&&v>=r[count])))return null;return r;}
function migrationMatchedHistoryRows(report){const days=migrationCohortDays(report);return days.flatMap((d,i)=>i>0&&d.matched_previous_at===days[i-1].observed_at?['buy','sell'].map(side=>({before:d.matched_previous_at,after:d.observed_at,side,r:migrationMatched(d.matched_previous?.['2']?.[side])})):[]);}
function migrationMatchedHistoryTable(report){const rows=migrationMatchedHistoryRows(report);return table(['Before','After','Side','Before GNS','After GNS','Change GNS','Change %','Matched / before / after'],rows.slice().reverse(),({before,after,side,r})=>[esc(dt(before)),esc(dt(after)),esc(side),r?esc(compactAmountLabel(r.before_gns)):'—',r?esc(compactAmountLabel(r.after_gns)):'—',r?esc(compactAmountLabel(r.delta_gns)):'—',r&&r.before_gns>0?esc(fmt(100*r.delta_gns/r.before_gns,2)+'%'):'—',r?esc(r.matched_pools+' / '+r.before_pools+' / '+r.after_pools):'—']);}
function migrationMatchedPanel(report){const days=migrationCohortDays(report),pairs=days.filter((d,i)=>i>0&&d.matched_previous_at===days[i-1].observed_at),bands=['1','2','5','10','25'];if(!pairs.length)return '';const last=pairs.at(-1),rows=bands.flatMap(b=>['buy','sell'].map(side=>({b,side,r:migrationMatched(last.matched_previous?.[b]?.[side])})));return panel('Matched historical pool depth changes','Each comparison uses the intersection of eligible pools at its two endpoints; not a fixed multi-day cohort.', '<p class="sub">'+esc(dt(last.matched_previous_at))+' → '+esc(dt(last.observed_at))+'</p>'+table(['Band','Side','Previous GNS','Current GNS','Change GNS','Matched pools'],rows,({b,side,r})=>[esc(b+'%'),esc(side),r?esc(compactAmountLabel(r.before_gns)):'—',r?esc(compactAmountLabel(r.after_gns)):'—',r?esc(compactAmountLabel(r.delta_gns)):'—',r?esc(r.matched_pools+' / '+r.before_pools+' / '+r.after_pools):'—'])+researchDetails('delisting/matched-depth','Historical pairwise ±2% changes',()=>migrationMatchedHistoryTable(report)+chartGroup(...['buy','sell'].map(side=>chart(side+' · matched GNS change',days.map(d=>({day:d.day,value:pairs.includes(d)?migrationMatched(d.matched_previous?.['2']?.[side])?.delta_gns??null:null})),'value',compactAmountLabel)))));}

function migrationPoolShareRows(day,band,side){const groups=arr(day?.pool_shares).filter(r=>r?.band===band&&r.side===side);if(groups.length!==1)return [];const g=groups[0];if(!Number.isFinite(g.total_gns)||g.total_gns<=0||!Number.isSafeInteger(g.observed)||!Number.isSafeInteger(g.expected)||g.observed>g.expected||g.observed<=0||!Array.isArray(g.shares)||g.shares.length!==g.observed)return [];const rows=g.shares,keys=new Set();for(const r of rows){const key=r.chain+'/'+r.pool;if(!['base','arbitrum','polygon','megaeth','apechain'].includes(r.chain)||!/^0x[0-9a-f]{40}$/.test(r.pool)||keys.has(key)||!Number.isFinite(r.gns)||r.gns<0||!Number.isFinite(r.share_pct)||Math.abs(r.share_pct-100*r.gns/g.total_gns)>1e-6)return [];keys.add(key);}if(Math.abs(rows.reduce((s,r)=>s+r.gns,0)-g.total_gns)>1e-8*g.total_gns)return [];return rows.slice().sort((a,b)=>b.share_pct-a.share_pct);}
let migrationCompareFrom='',migrationCompareTo='';
function migrationSelectedDepth(before,after,side){
    const a=migrationPoolShareRows(before,'2',side),b=migrationPoolShareRows(after,'2',side),index=new Map(b.map(r=>[r.chain+'/'+r.pool,r.gns]));
    const matched=a.filter(r=>index.has(r.chain+'/'+r.pool));if(!matched.length)return null;
    const before_gns=matched.reduce((s,r)=>s+r.gns,0),after_gns=matched.reduce((s,r)=>s+index.get(r.chain+'/'+r.pool),0);
    return migrationMatched({before_gns,after_gns,delta_gns:after_gns-before_gns,matched_pools:matched.length,before_pools:a.length,after_pools:b.length});
}
function migrationSelectedPanel(report){
    const days=migrationCohortDays(report);if(days.length<2)return '';
    const before=days.find(d=>d.observed_at===migrationCompareFrom)||days.at(-2),after=days.find(d=>d.observed_at===migrationCompareTo)||days.at(-1);
    const options=selected=>days.map(d=>'<option value="'+esc(d.observed_at)+'"'+(d===selected?' selected':'')+'>'+esc(dt(d.observed_at))+'</option>').join('');
    const controls='<p><label>Before <select id="migrationCompareFrom">'+options(before)+'</select></label> <label>After <select id="migrationCompareTo">'+options(after)+'</select></label></p>';
    return panel('Compare two retained liquidity snapshots','Matched observed pool depth at ±2%; unmatched or unpriced pools are excluded, not zero. Each endpoint uses its own spot price.',controls+(Date.parse(before.observed_at)>=Date.parse(after.observed_at)?'<p class="sub">Choose an end observation after the start.</p>':table(['Side','Before GNS','After GNS','Change GNS','Change %','Matched / before / after'],['buy','sell'],side=>{const r=migrationSelectedDepth(before,after,side);return [esc(side),r?esc(compactAmountLabel(r.before_gns)):'—',r?esc(compactAmountLabel(r.after_gns)):'—',r?esc(compactAmountLabel(r.delta_gns)):'—',r&&r.before_gns>0?esc(fmt(100*r.delta_gns/r.before_gns,2)+'%'):'—',r?esc(r.matched_pools+' / '+r.before_pools+' / '+r.after_pools):'—'];})));
}
function migrationPoolSharesPanel(report){const last=migrationCohortDays(report).at(-1);if(!last)return '';return panel('Pool liquidity concentration','Share of observed ±2% GNS depth; missing pools are not in the denominator.', ['buy','sell'].map(side=>'<h3>'+esc(side)+'</h3>'+table(['Network','Pool','Depth GNS','Observed share'],migrationPoolShareRows(last,'2',side),r=>[esc(chain(r.chain)),addressLink(r.chain,r.pool),esc(compactAmountLabel(r.gns)),esc(fmt(r.share_pct,2)+'%')])).join(''));}

function migrationCexBaselinePanel(report){const rows=arr(report?.cex_baseline_comparisons).filter(r=>r&&typeof r.venue==='string'&&Number.isFinite(Date.parse(r.observed_at))&&Date.parse(r.observed_at)<=Date.now()).slice(0,20).flatMap(b=>['1','2','5','10','25'].flatMap(band=>['buy','sell'].map(side=>({b,band,side,r:migrationMatched(b.depth?.[band]?.[side],'matched_books')}))));if(!rows.length)return '';return panel('Matched CEX baseline depth','Fully covered matching books only. Unavailable delisted markets are excluded, not assigned zero. CEX and DEX observation periods may differ.',table(['Baseline','Observed','Band','Side','Before GNS','After GNS','Change GNS','Matched venues'],rows,({b,band,side,r})=>[esc(b.venue),esc(dt(b.observed_at)),esc(band+'%'),esc(side),r?esc(compactAmountLabel(r.before_gns)):'—',r?esc(compactAmountLabel(r.after_gns)):'—',r?esc(compactAmountLabel(r.delta_gns)):'—',r?esc(r.matched_books+' · '+arr(r.venues).join(', ')):'—']));}

function migrationFixedRows(report,band,side,now=Date.now()){const f=report?.fixed_cohort,r=f?.depth?.[band]?.[side],days=f?.days;if(f?.status!=='available'||!Array.isArray(days)||days.length<2||days.length>30||!Number.isSafeInteger(r?.matched_pools)||r.matched_pools<=0||!Array.isArray(r.gns)||r.gns.length!==days.length||!Array.isArray(f.candidate_counts)||f.candidate_counts.length!==days.length||f.candidate_counts.some(n=>!Number.isSafeInteger(n)||n<r.matched_pools))return [];const times=days.map(x=>Date.parse(x));if(times.some((v,i)=>!Number.isFinite(v)||v>now||(i>0&&v<=times[i-1]))||r.gns.some(v=>!Number.isFinite(v)||v<0))return [];return days.map((d,i)=>({day:new Date(times[i]).toISOString().slice(0,10),value:r.gns[i],matched:r.matched_pools}));}
function migrationHhi(day,band,side){const rows=migrationPoolShareRows(day,band,side),g=arr(day?.pool_shares).find(r=>r.band===band&&r.side===side);if(!rows.length||!Number.isFinite(g?.hhi))return null;const h=rows.reduce((s,r)=>s+r.share_pct**2,0);return h>0&&Math.abs(h-g.hhi)<1e-5?h:null;}
function migrationFixedPanel(report){const days=migrationCohortDays(report);return researchDetails('delisting/fixed-history','Fixed cohort and observed concentration history',()=>'<p class="sub">Same eligible pools across the retained fixed cohort. HHI and effective pool count use observed depth only; coverage may vary.</p>'+chartGroup(...['buy','sell'].flatMap(side=>[chart(side+' · fixed ±2% GNS depth',migrationFixedRows(report,'2',side),'value',compactAmountLabel),chart(side+' · observed HHI',days.map(d=>({day:d.day,value:migrationHhi(d,'2',side)})),'value',compactAmountLabel),chart(side+' · effective pools',days.map(d=>{const h=migrationHhi(d,'2',side);return {day:d.day,value:h===null?null:10000/h};}),'value',compactAmountLabel)])));}
function migrationSynchronizedPanel(report){const rows=arr(report?.synchronized_baselines).filter(r=>r&&typeof r.venue==='string'&&Number.isFinite(Date.parse(r.before_at))&&Number.isFinite(Date.parse(r.after_at))&&Date.parse(r.before_at)<Date.parse(r.after_at)&&Date.parse(r.after_at)<=Date.now()).slice(0,20);return panel('Synchronized CEX and DEX comparison','Common snapshot collection starts, not simultaneous execution. Unavailable markets excluded; no replacement ratio.',rows.length?table(['Baseline','Before','After','Side','CEX change GNS','DEX change GNS','Matched books / pools'],rows.flatMap(r=>['buy','sell'].map(side=>({r,side}))),({r,side})=>{const c=r.status==='common_snapshot_starts'?migrationMatched(r.cex_depth?.['2']?.[side],'matched_books'):null,d=r.status==='common_snapshot_starts'?migrationMatched(r.dex_depth?.['2']?.[side]):null;return [esc(r.venue),esc(dt(r.before_at)),esc(dt(r.after_at)),esc(side),c?esc(compactAmountLabel(c.delta_gns)):'—',d?esc(compactAmountLabel(d.delta_gns)):'—',esc((c?.matched_books??'—')+' / '+(d?.matched_pools??'—'))];}):'<p class="sub">No eligible synchronized baseline observations.</p>');}
function migrationReconciliationPanel(report){
    const rows=arr(report?.reconciliation_summary?.baselines).filter(r=>r&&typeof r.venue==='string'&&Number.isFinite(Date.parse(r.before_at))&&Number.isFinite(Date.parse(r.after_at))&&Date.parse(r.before_at)<Date.parse(r.after_at)&&Date.parse(r.after_at)<=Date.now()).slice(0,20);
    const amount=v=>typeof v==='number'&&Number.isFinite(v)?esc(compactAmountLabel(v)):'—';
    const statuses={matched_subset_only:'Matched subset only',no_observed_cex_loss:'No observed CEX loss',missing_matched_depth:'Missing matched depth',unsynchronized:'Unsynchronized'};
    const availability={trading_observed:'Trading observed',spot_not_enabled_observed:'Spot not enabled',restricted_trading_observed:'Restricted trading',unavailable:'Unavailable',status_unclassified:'Unclassified'};
    return panel('Post-delisting liquidity reconciliation','Separate baseline periods; observed changes do not establish market-wide replacement or capital attribution.',(rows.length?table(['Baseline','Before / after','Band / side','CEX loss GNS','Matched DEX growth GNS','New pool depth GNS','Eligibility'],rows.flatMap(r=>['1','2','5','10','25'].flatMap(band=>['buy','sell'].map(side=>({r,band,side})))),({r,band,side})=>{const x=r.status==='common_snapshot_starts'?r.depth?.[band]?.[side]:null;return [esc(r.venue),esc(dt(r.before_at)+' / '+dt(r.after_at)),esc(band+'% '+side),amount(x?.cex_loss_gns),amount(x?.matched_dex_growth_gns),x?.new_pool_observed>0?amount(x.new_pool_depth_gns):'—',esc(statuses[x?.status]||'Unsynchronized')];}):'<p class="sub">No reconciliation observations.</p>')+'<p class="sub">Market-wide replacement percentage unavailable. Overlapping baselines must not be summed.</p>'+table(['Market','Observed availability','Observation'],arr(report?.market_availability).filter(r=>r&&typeof r.venue==='string'&&typeof r.pair==='string'),r=>[esc(r.venue+' · '+r.pair),esc(availability[r.status]||'Unknown'),esc(dt(r.observed_at))])+'<p class="sub">Unavailable or restricted trading does not establish permanent closure.</p>');
}
function migrationCoverageSeries(days,key,side){return days.map(d=>{const r=migrationCohortDepth(d.cohorts[key],'2',side);return {day:d.day,value:r&&r.expected>0?100*r.observed/r.expected:null};});}
function migrationConcentrationSeries(days,side){return days.map(d=>{const rows=migrationPoolShareRows(d,'2',side);return {day:d.day,value:rows.length?rows.reduce((s,r)=>s+(r.share_pct/100)**2,0):null};});}
function migrationDepthCoverageHistory(report){
    const days=migrationCohortDays(report);
    if(!days.length)return '';
    return researchDetails('delisting/depth-coverage-history','Daily liquidity depth coverage',()=>'<p class="sub">Observed pool counts relative to eligible candidates; changes in coverage can change reported depth without any capital migration.</p>'+chartGroup(...['buy','sell'].flatMap(side=>['all_observed','excluding_main_camelot'].map(k=>chart(migrationCohortLabels[k]+' · '+side+' coverage %',migrationCoverageSeries(days,k,side),'value',v=>fmt(v,1)+'%'))),...['buy','sell'].map(side=>chart(side+' observed pool concentration (HHI)',migrationConcentrationSeries(days,side),'value',v=>fmt(v,3))))+table(['Day','All buy +2%','All sell −2%','Without main Camelot buy','Without main Camelot sell'],days.slice().reverse(),d=>[esc(d.day),...['all_observed','excluding_main_camelot'].flatMap(k=>['buy','sell'].map(side=>migrationDepthCell(d.cohorts[k],'2',side)))]));
}
function capitalMigrationPanel(){const r=capitalMigrationSummary(a().delisting_watch?.capital_migration);return panel('Capital migration evidence','No automatic CEX-to-DEX attribution.',capitalMigrationEvidence(r))+migrationCohortsPanel(a().delisting_watch?.liquidity_cohorts)+migrationCamelotPanel(a().delisting_watch?.liquidity_cohorts)+migrationDepthCoverageHistory(a().delisting_watch?.liquidity_cohorts)+migrationGroupPanel(a().delisting_watch?.liquidity_cohorts,"chain")+migrationGroupPanel(a().delisting_watch?.liquidity_cohorts,"venue")+migrationInventoryPanel(a().delisting_watch?.liquidity_cohorts)+migrationCexBaselinePanel(a().delisting_watch?.liquidity_cohorts)+migrationSynchronizedPanel(a().delisting_watch?.liquidity_cohorts)+migrationReconciliationPanel(a().delisting_watch?.liquidity_cohorts)+migrationPoolSharesPanel(a().delisting_watch?.liquidity_cohorts)+migrationMatchedPanel(a().delisting_watch?.liquidity_cohorts)+migrationSelectedPanel(a().delisting_watch?.liquidity_cohorts)+migrationFixedPanel(a().delisting_watch?.liquidity_cohorts)+migrationCoveragePanel(a().delisting_watch?.capital_migration)+capitalMigrationCase()+migrationFundingPanel(a().delisting_watch?.capital_migration)+migrationPositionsPanel(a().delisting_watch?.capital_migration)+migrationPoolsPanel(a().delisting_watch?.capital_migration)+capitalMigrationStages()+capitalMigrationLeads();}
// Historical recipient research is separate from venue boundary flows and custody.
function cexRecipientRows(report,snapshot){
    const when=Date.parse(report?.interval_observed_at),now=Date.parse(snapshot?.observed_at);
    if(report?.schema!==1||report.status!=='local_evidence_review'||!Number.isFinite(when)||!Number.isFinite(now)||when>now||!Array.isArray(report.rows)||report.rows.length>16)return [];
    const hash=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/.test(v),addr=v=>typeof v==='string'&&/^0x[0-9a-f]{40}$/.test(v),amount=v=>typeof v==='string'&&/^\d{1,78}(?:\.\d{1,18})?$/.test(v)?delistingFlowRaw(v):null;
    const txs=v=>Array.isArray(v)&&v.length>0&&v.length<=2000&&v.every(hash)&&new Set(v).size===v.length;
    const counts=new Map(),rows=[];
    for(const r of report.rows){
        if(!r||!['bitvavo','binance'].includes(r.venue)||!Object.hasOwn(explorers,r.chain)||!addr(r.owner)||!addr(r.token))continue;
        const key=[r.venue,r.chain,r.owner].join('/');counts.set(key,(counts.get(key)||0)+1);
        const pins=arr(snapshot.chains).filter(c=>c.chain===r.chain),p=pins[0];
        if(pins.length!==1||addressKey(p.token)!==r.token||!Number.isSafeInteger(p.block)||!Number.isSafeInteger(r.from_block)||!Number.isSafeInteger(r.to_block)||r.from_block<0||r.to_block<=r.from_block||r.to_block>p.block||!hash(r.from_block_hash)||!hash(r.to_block_hash)||(r.to_block===p.block&&r.to_block_hash!==String(p.block_hash).toLowerCase())||r.status!=='retained_receipts_reconciled')continue;
        const values=['source_gns','opening_gns','closing_gns','incoming_gns','outgoing_gns','source_remaining_lower_gns','source_remaining_upper_gns'].map(k=>amount(r[k]));
        if(values.some(v=>v===null||v<0n||v>=2n**256n))continue;
        const [source,opening,closing,incoming,outgoing,lower,upper]=values;
        if(source<=0n||source>incoming||opening+incoming-outgoing!==closing||lower!==(source>outgoing?source-outgoing:0n)||upper!==(source<closing?source:closing)||lower>upper||!txs(r.source_transactions)||!Array.isArray(r.onward)||r.onward.length>2000)continue;
        const seen=new Set();let total=0n,valid=true;
        for(const x of r.onward){const n=amount(x?.gns);if(!x||!addr(x.address)||x.address===r.owner||seen.has(x.address)||n===null||n<0n||!txs(x.transactions)){valid=false;break;}seen.add(x.address);total+=n;}
        if(!valid||total!==outgoing)continue;
        rows.push({key,r,source,opening,closing,incoming,outgoing,lower,upper});
    }
    return rows.filter(x=>counts.get(x.key)===1);
}
// A second scan is a distinct wallet observation, not an additional venue outflow.
function cexFollowupRows(report,snapshot,original=cexRecipientRows(report,snapshot)){
    const f=report?.followup,when=Date.parse(f?.interval_observed_at),start=Date.parse(report?.interval_observed_at),now=Date.parse(snapshot?.observed_at);
    if(!['local_evidence_review','partial_or_unavailable'].includes(f?.status)||!Number.isFinite(when)||when<start||when>now||!Number.isSafeInteger(f.planned)||f.planned<0||f.planned>16||!Array.isArray(f.rows)||f.reviewed!==f.rows.length||f.reviewed>f.planned||(f.status==='local_evidence_review'&&(f.reviewed===0||f.reviewed!==f.planned)))return [];
    const amount=v=>typeof v==='string'&&/^\d{1,78}(?:\.\d{1,18})?$/.test(v)?delistingFlowRaw(v):null,hash=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/.test(v),addr=v=>typeof v==='string'&&/^0x[0-9a-f]{40}$/.test(v),txs=(v,empty=false)=>Array.isArray(v)&&(empty||v.length>0)&&v.length<=2000&&v.every(hash)&&new Set(v).size===v.length;
    const seen=new Map(),rows=[];
    for(const r of f.rows){
        if(!r||!Object.hasOwn(explorers,r.chain)||!addr(r.owner)||!addr(r.token)||!Number.isSafeInteger(r.from_block)||!Number.isSafeInteger(r.to_block))continue;
        const key=[r.chain,r.owner,r.token,r.from_block,r.to_block].join('/');seen.set(key,(seen.get(key)||0)+1);
        const pins=arr(snapshot.chains).filter(c=>c.chain===r.chain),p=pins[0];
        if(pins.length!==1||addressKey(p.token)!==r.token||!Number.isSafeInteger(p.block)||r.from_block<0||r.to_block<=r.from_block||r.to_block>p.block||!hash(r.from_block_hash)||!hash(r.to_block_hash)||(r.to_block===p.block&&r.to_block_hash!==String(p.block_hash).toLowerCase())||r.status!=='retained_receipts_reconciled'||typeof r.refresh!=='boolean')continue;
        const values=['opening_gns','closing_gns','incoming_gns','outgoing_gns','linked_incoming_gns'].map(k=>amount(r[k]));
        if(values.some(v=>v===null||v<0n||v>=2n**256n))continue;
        const [opening,closing,incoming,outgoing,linked]=values;
        if(opening+incoming-outgoing!==closing||linked>incoming||!txs(r.linked_transactions,true)||(!r.linked_transactions.length&&linked!==0n)||!Array.isArray(r.onward)||r.onward.length>2000)continue;
        const parents=original.filter(x=>x.r.chain===r.chain&&x.r.token===r.token&&r.to_block>=x.r.to_block&&(r.to_block!==x.r.to_block||r.to_block_hash===x.r.to_block_hash));
        const refreshed=parents.filter(x=>x.r.owner===r.owner&&x.r.to_block===r.from_block&&x.r.to_block_hash===r.from_block_hash);
        const next=parents.filter(x=>x.r.from_block===r.from_block&&x.r.from_block_hash===r.from_block_hash&&x.r.onward.some(y=>y.address===r.owner));
        if(r.refresh!==(refreshed.length>0)||refreshed.some(x=>x.closing!==opening)||(!refreshed.length&&!next.length))continue;
        const linkedSet=new Set(r.linked_transactions);
        if(next.some(x=>x.r.onward.filter(y=>y.address===r.owner).some(y=>y.transactions.some(t=>!linkedSet.has(t)))))continue;
        const addresses=new Set();let total=0n,valid=true;
        for(const x of r.onward){const n=amount(x?.gns);if(!x||!addr(x.address)||x.address===r.owner||addresses.has(x.address)||n===null||n<0n||!txs(x.transactions)){valid=false;break;}addresses.add(x.address);total+=n;}
        if(!valid||total!==outgoing)continue;
        rows.push({key,r,opening,closing,incoming,outgoing,linked});
    }
    return rows.filter(x=>seen.get(x.key)===1);
}
function cexFollowupPanel(report,snapshot,original){
    if(!report?.followup)return '';
    const f=report.followup,rows=cexFollowupRows(report,snapshot,original),title='Subsequent recipient observations';
    if(!rows.length)return panel(title,'Independent historical wallet observations.','<p class="sub">Follow-up evidence unavailable or not yet reconciled; balances and onward activity are unknown.</p>');
    const amount=n=>fmt(delistingFlowNumber(n),8)+' GNS',addr=(c,v)=>addressLink(c,v,v.slice(0,8)+'…'+v.slice(-4)),txs=(c,x)=>x.map(t=>txLink(c,t)).join(' · ');
    return panel(title,'Prior transfer logs matched in the retained scan. No automatic attribution of ownership or sale.',
        '<p class="sub">Historical interval ending '+esc(dt(f.interval_observed_at))+' · '+rows.length+'/'+esc(f.planned)+' planned wallet scans displayed. Linked incoming GNS is part of total inflow, not another exchange withdrawal. Do not sum successive hops.</p>'+
        table(['Network / wallet','Observation','Closing balance','Matched prior inflow','Total onward'],rows,x=>[esc(chain(x.r.chain))+' · '+addr(x.r.chain,x.r.owner),esc(x.r.refresh?'Refreshed recipient':'Next-hop recipient'),amount(x.closing),amount(x.linked),amount(x.outgoing)],true)+
        researchDetails('delisting/followup/details','Follow-up balances, linked receipts & onward transfers',()=>rows.map(x=>'<h4>'+addr(x.r.chain,x.r.owner)+'</h4>'+table(['Opening balance','Total incoming','Total outgoing','Closing balance'],[x],y=>[amount(y.opening),amount(y.incoming),amount(y.outgoing),amount(y.closing)])+'<p class="sub">Blocks '+fmt(x.r.from_block,0)+'–'+fmt(x.r.to_block,0)+' · Linked receipts: '+(txs(x.r.chain,x.r.linked_transactions)||'None')+'</p>'+(x.r.onward.length?table(['Recipient','GNS transferred','Receipts'],x.r.onward,y=>[addr(x.r.chain,y.address),amount(delistingFlowRaw(y.gns)),txs(x.r.chain,y.transactions)],true):'<p class="sub">No onward transfer in the reviewed interval.</p>')).join('')));
}
// Local incremental evidence is a latest interval per reviewed address, not cumulative flow.
function cexCheckpointRows(report,snapshot,original=cexRecipientRows(report,snapshot)){
    const c=report?.checkpoints,expected=new Map();
    const key=r=>[r.chain,r.owner,r.token].join('/'),hash=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/.test(v),addr=v=>typeof v==='string'&&/^0x[0-9a-f]{40}$/.test(v),amount=v=>typeof v==='string'&&/^\d{1,78}(?:\.\d{1,18})?$/.test(v)?delistingFlowRaw(v):null;
    for(const x of original)expected.set(key(x.r),{role:'original_recipient',anchor:x.r.to_block,anchorHash:x.r.to_block_hash,required:x.r.to_block,opening:x.closing});
    for(const x of original)for(const y of x.r.onward){
        if(y.address==='0x'+'0'.repeat(40))continue;const k=key({...x.r,owner:y.address});
        if(!expected.has(k))expected.set(k,{role:'initial_next_hop',anchor:x.r.from_block,anchorHash:x.r.from_block_hash,required:x.r.to_block});
    }
    if(c?.schema!==1||c.status!=='local_checkpoint_review'||!Array.isArray(c.rows)||c.rows.length!==expected.size||c.tracked!==expected.size||c.tracked<1||c.tracked>16)return [];
    const seen=new Set(),rows=[];
    for(const r of c.rows){
        if(!r)return [];const k=key(r),e=expected.get(k),pins=arr(snapshot.chains).filter(p=>p.chain===r.chain),p=pins[0];
        if(!e||seen.has(k)||r.role!==e.role||pins.length!==1||addressKey(p.token)!==r.token||!Number.isSafeInteger(p.block)||r.target_block!==p.block||!hash(r.target_block_hash)||r.target_block_hash!==String(p.block_hash).toLowerCase())return [];
        seen.add(k);
        if(r.status==='not_scanned'){rows.push({key:k,r});continue;}
        if(!['at_snapshot_pin','behind_snapshot_pin'].includes(r.status)||!Number.isSafeInteger(r.from_block)||!Number.isSafeInteger(r.to_block)||r.from_block<e.anchor||r.to_block<e.required||r.to_block<=r.from_block||r.to_block>p.block||!hash(r.from_block_hash)||!hash(r.to_block_hash)||(r.from_block===e.anchor&&r.from_block_hash!==e.anchorHash)||(r.to_block===p.block&&r.to_block_hash!==r.target_block_hash)||(r.status==='at_snapshot_pin')!==(r.to_block===p.block))return [];
        const values=['opening_gns','closing_gns','incoming_gns','outgoing_gns'].map(n=>amount(r[n]));
        if(values.some(v=>v===null||v<0n||v>=2n**256n))return [];
        const [opening,closing,incoming,outgoing]=values;
        if(opening+incoming-outgoing!==closing||(r.from_block===e.anchor&&e.opening!==undefined&&e.opening!==opening)||!Array.isArray(r.onward)||r.onward.length>2000)return [];
        const recipients=new Set();let total=0n;
        for(const y of r.onward){const n=amount(y?.gns);if(!y||!addr(y.address)||y.address===r.owner||recipients.has(y.address)||n===null||n<0n||!Array.isArray(y.transactions)||!y.transactions.length||y.transactions.length>2000||!y.transactions.every(hash)||new Set(y.transactions).size!==y.transactions.length)return [];recipients.add(y.address);total+=n;}
        if(total!==outgoing)return [];
        rows.push({key:k,r,opening,closing,incoming,outgoing});
    }
    if(c.scanned!==rows.filter(x=>x.r.status!=='not_scanned').length||c.at_snapshot_pin!==rows.filter(x=>x.r.status==='at_snapshot_pin').length)return [];
    return rows;
}
// A separate review of direct disposals within this exact checkpoint. Invalid or
// older classification must not hide an otherwise reconciled wallet balance.
function cexCheckpointSwapReview(x){
    const r=x.r,v=r.swap_review,amount=t=>typeof t==='string'&&/^\d{1,78}(?:\.\d{1,18})?$/.test(t)?delistingFlowRaw(t):null;
    const hash=t=>typeof t==='string'&&/^0x[0-9a-f]{64}$/.test(t),addr=t=>typeof t==='string'&&/^0x[0-9a-f]{40}$/.test(t)&&t!=='0x'+'0'.repeat(40);
    if(x.outgoing===undefined||v?.schema!==1||v.status!=='local_direct_swap_review'||!Array.isArray(v.rows)||v.rows.length>2000)return null;
    const matched=amount(v.matched_gns),unclassified=amount(v.unclassified_gns);
    if(matched===null||unclassified===null||matched<0n||unclassified<0n||matched+unclassified!==x.outgoing)return null;
    const outgoing=new Map(r.onward.map(y=>[y.address,{amount:amount(y.gns),txs:new Set(y.transactions)}])),txs=new Set(r.onward.flatMap(y=>y.transactions));
    const seen=new Set(),poolTotals=new Map(),sales=[];let sold=0n,other=0n,unavailable=0;
    const indices=a=>Array.isArray(a)&&a.length>0&&a.length<=4000&&a.every((i,j)=>Number.isSafeInteger(i)&&i>=0&&(j===0||i>a[j-1]));
    for(const y of v.rows){
        if(!y||!hash(y.tx)||seen.has(y.tx)||!txs.has(y.tx)||!Number.isSafeInteger(y.block)||y.block<=r.from_block||y.block>r.to_block||!hash(y.block_hash)||(y.block===r.to_block&&y.block_hash!==r.to_block_hash))return null;
        seen.add(y.tx);const n=amount(y.gns);if(n===null||n<=0n)return null;
        if(y.status==='matched_direct_pool_swap'){
            const dest=outgoing.get(y.pool),d=y.quote_decimals,q=y.quote_units;
            if(!addr(y.pool)||!addr(y.quote_token)||new Set([r.owner,r.token,y.pool,y.quote_token]).size!==4||!dest||!dest.txs.has(y.tx)||!['camelot_v3','uniswap_v3'].includes(y.pool_kind)||y.pool_kind==='camelot_v3'&&r.chain!=='arbitrum'||y.pool_kind==='uniswap_v3'&&!['arbitrum','base','polygon'].includes(r.chain)||!Number.isInteger(d)||d<0||d>36||typeof q!=='string'||!/^\d{1,78}(?:\.\d{1,36})?$/.test(q))return null;
            const [whole,fraction='']=q.split('.');if(fraction.length>d)return null;
            const raw=BigInt(whole+fraction.padEnd(d,'0'));if(raw<=0n||raw>=2n**256n)return null;
            if(!indices(y.gns_log_indices)||!indices(y.quote_log_indices)||!Number.isSafeInteger(y.swap_log_index)||y.swap_log_index<0||new Set([...y.gns_log_indices,...y.quote_log_indices,y.swap_log_index]).size!==y.gns_log_indices.length+y.quote_log_indices.length+1)return null;
            const total=(poolTotals.get(y.pool)||0n)+n;if(total>dest.amount)return null;poolTotals.set(y.pool,total);sold+=n;sales.push(y);
        }else if(['no_registered_direct_match','verification_unavailable'].includes(y.status)){other+=n;if(y.status==='verification_unavailable')unavailable++;}
        else return null;
    }
    if(sold!==matched||other!==unclassified)return null;
    return {matched,unclassified,sales,unavailable};
}
function cexCheckpointSwapDetails(x){
    const review=cexCheckpointSwapReview(x);
    if(!review)return '<p class="sub">Direct swap evidence not reviewed or unavailable for this checkpoint.</p>';
    if(x.outgoing===0n)return '<p class="sub">No outgoing GNS in this reviewed interval.</p>';
    const r=x.r,amount=n=>fmt(delistingFlowNumber(n),8)+' GNS';
    return '<p class="sub">Matched direct DEX disposal: '+amount(review.matched)+' · Unclassified: '+amount(review.unclassified)+(review.unavailable?' · '+fmt(review.unavailable,0)+' transaction(s) not fully verified':'')+'. Unclassified transfers may include routed swaps or other activity.</p>'+
        (review.sales.length?table(['Pool','GNS disposed','Quote received','Receipt'],review.sales,y=>[addressLink(r.chain,y.pool,y.pool_kind==='camelot_v3'?'Camelot V3':'Uniswap V3'),vaultAmount(y.gns,'GNS'),vaultAmount(y.quote_units)+' '+flowAssetCell({chain:r.chain,token:y.quote_token}),txLink(r.chain,y.tx)],true):'');
}
function cexCheckpointPanel(report,snapshot,original){
    if(!report?.checkpoints)return '';
    const rows=cexCheckpointRows(report,snapshot,original),title='Incremental recipient monitoring';
    if(!rows.length)return panel(title,'Latest retained checkpoints, not live balances.','<p class="sub">Checkpoint evidence unavailable or incompatible with this snapshot.</p>');
    const c=report.checkpoints,amount=n=>n===undefined?'—':fmt(delistingFlowNumber(n),8)+' GNS',addr=(chain,v)=>addressLink(chain,v,v.slice(0,8)+'…'+v.slice(-4));
    const status=r=>r.status==='not_scanned'?'Not scanned':r.status==='at_snapshot_pin'?'At snapshot block':fmt(r.target_block-r.to_block,0)+' blocks behind';
    return panel(title,'Latest validated interval per wallet; do not sum across addresses or successive hops. Direct swaps require separate receipt and pool evidence; other transfers are not proven sales.',
        '<p class="sub">'+c.scanned+'/'+c.tracked+' scanned · '+c.at_snapshot_pin+'/'+c.tracked+' at snapshot block. Older checkpoints are retained when a scan fails.</p>'+table(['Network / wallet','Checkpoint coverage','Closing GNS','Interval incoming','Interval outgoing','Matched direct disposal'],rows,x=>{const review=cexCheckpointSwapReview(x);return [esc(chain(x.r.chain))+' · '+addr(x.r.chain,x.r.owner),esc(status(x.r)),amount(x.closing),amount(x.incoming),amount(x.outgoing),review?amount(review.matched):'—'];},true)+
        researchDetails('delisting/checkpoint/details','Latest interval, onward transfers & direct swap evidence',()=>rows.filter(x=>x.closing!==undefined).map(x=>'<h4>'+addr(x.r.chain,x.r.owner)+'</h4><p class="sub">Blocks '+fmt(x.r.from_block,0)+'–'+fmt(x.r.to_block,0)+' · Opening '+amount(x.opening)+'</p>'+(x.r.onward.length?table(['Recipient','GNS transferred','Receipts'],x.r.onward,y=>[addr(x.r.chain,y.address),amount(delistingFlowRaw(y.gns)),y.transactions.map(t=>txLink(x.r.chain,t)).join(' · ')],true):'<p class="sub">No onward transfer in this reviewed interval.</p>')+cexCheckpointSwapDetails(x)).join('')||'<p class="sub">No validated intervals yet.</p>'));
}
function cexRecipientPanel(report,snapshot){
    const rows=cexRecipientRows(report,snapshot),title='Exchange recipient research';
    if(!rows.length)return report&&report.status!=='not_configured'?panel(title,'Historical evidence only.','<p class="sub">Recipient evidence unavailable or incompatible with this snapshot.</p>'):'';
    const amount=n=>fmt(delistingFlowNumber(n),8)+' GNS',range=x=>x.lower===x.upper?amount(x.lower):fmt(delistingFlowNumber(x.lower),8)+'–'+amount(x.upper);
    const name=r=>r.venue==='bitvavo'?'Bitvavo':'Binance',addr=(c,v)=>addressLink(c,v,v.slice(0,8)+'…'+v.slice(-4)),txs=(c,x)=>x.map(t=>txLink(c,t)).join(' · ');
    const details=x=>{const r=x.r;return researchDetails('delisting/recipient/'+x.key,'Balances, onward transfers & receipts',()=>
        table(['Opening','All incoming','All outgoing','Closing'],[x],y=>[amount(y.opening),amount(y.incoming),amount(y.outgoing),amount(y.closing)])+
        '<p class="sub">Source receipts: '+txs(r.chain,r.source_transactions)+' · Blocks '+fmt(r.from_block,0)+'–'+fmt(r.to_block,0)+'</p>'+
        (r.onward.length?table(['Onward recipient','GNS transferred','Receipts'],r.onward,y=>[addr(r.chain,y.address),amount(delistingFlowRaw(y.gns)),txs(r.chain,y.transactions)],true):'<p class="sub">No onward transfer in the reviewed interval.</p>'));};
    return panel(title,'Retained receipt matches and balance reconciliation. Not live balances, exact token lineage, confirmed ownership or proof of sale.',
        '<p class="sub">Historical interval ending '+esc(dt(report.interval_observed_at))+' · '+rows.length+' reviewed recipient(s). Do not add successive hops or these historical balances to exchange custody totals.</p>'+
        rows.map(x=>'<div class="callout"><strong>'+esc(name(x.r)+' · '+chain(x.r.chain))+'</strong> · '+addr(x.r.chain,x.r.owner)+
            kpis(kpi('Received from exchange',amount(x.source)),kpi('Source inventory remaining',range(x),'At interval close; conservative bounds'),kpi('All onward transfers',amount(x.outgoing),'Includes pre-existing inventory'))+
            '<p class="sub">'+(x.upper===0n?'No source inventory remained at this recipient.':x.lower===x.source?'Source inventory retained at interval close.':'Mixed inventory; exact source-token lineage is unknown.')+' Sale not established.</p>'+details(x)+'</div>').join(''))+cexFollowupPanel(report,snapshot,rows)+cexCheckpointPanel(report,snapshot,rows);
}
function bitvavoBinanceRoutePanel(w,d){
    const r=w?.bitvavo_binance_route,deposit='0x29984d1f9055cafb02dcdd53c54b727902e44975',token='0x18c11fd286c5ec11c3b683caa813b77f5163a122';
    const bin123='0xf17719d0a31afce4d88d57c83c4b2265f6a6b4cd',labels={bitvavo_to_deposit:'Bitvavo → Binance Deposit',deposit_to_binance:'Deposit → other identified Binance wallets',binance123_to_binance:'Binance 123 → identified Binance wallets',binance123_to_unclassified:'Binance 123 → outside identified Binance set'};
    if(!r||r.schema!==1||r.chain!=='arbitrum'||r.token!==token||r.deposit!==deposit)return '';
    const valid=r.status==='observed_partial',rows=valid?arr(r.rows).filter(x=>Object.hasOwn(labels,x.route)&&delistingFlowRaw(x.gns)!==null&&Number.isSafeInteger(x.events)&&x.events>0):[];
    const route=k=>{const a=rows.filter(x=>x.route===k);return a.length===1?fmt(a[0].gns,6)+' GNS':'—';};
    const balance=arr(d?.rows).filter(x=>x.chain==='arbitrum'&&x.category==='cex'&&String(x.address).toLowerCase()===deposit&&x.status==='balance_read'&&String(x.token).toLowerCase()===token);
    const balanceLabel=balance.length===1&&delistingFlowRaw(balance[0].balance_gns)!==null?fmt(balance[0].balance_gns,6)+' GNS':'—';
    const bitvavo=new Set(['0xb0a3a2b60e969afd26561429aa4c1444c57e4411','0xab782bc7d4a2b306825de5a7730034f8f63ee1bc']);
    const knownBinance=new Set(arr(d?.rows).filter(x=>x.chain==='arbitrum'&&x.category==='cex'&&x.venue==='Binance'&&String(x.token).toLowerCase()===token).map(x=>String(x.address).toLowerCase()).filter(x=>x!==deposit&&!bitvavo.has(x)));
    const expanded=r.binance123===bin123&&knownBinance.has(bin123),sweep=r.binance123_sweep;
    const candidateRoute=e=>e.route==='bitvavo_to_deposit'?bitvavo.has(e.sender)&&e.recipient===deposit:e.route==='deposit_to_binance'?e.sender===deposit&&knownBinance.has(e.recipient):expanded&&e.sender===bin123&&e.recipient!==bin123&&addressKey(e.recipient)===e.recipient&&(e.route==='binance123_to_binance'?knownBinance.has(e.recipient)||e.recipient===deposit:!knownBinance.has(e.recipient)&&e.recipient!==deposit);
    const candidates=valid?arr(r.events).filter(e=>Object.hasOwn(labels,e.route)&&/^0x[0-9a-f]{64}$/.test(e.tx)&&Number.isSafeInteger(e.log_index)&&e.log_index>=0&&Number.isSafeInteger(e.block)&&e.block>0&&typeof e.raw_amount==='string'&&/^[0-9]{1,78}$/.test(e.raw_amount)&&BigInt(e.raw_amount)<2n**256n&&candidateRoute(e)):[];
    const unique=candidates.filter(e=>candidates.filter(x=>x.tx===e.tx&&x.log_index===e.log_index).length===1);
    const allSweep=rows.find(x=>x.route==='deposit_to_binance'),sweepRaw=delistingFlowRaw(sweep?.gns),allRaw=delistingFlowRaw(allSweep?.gns),sweepValid=expanded&&valid&&sweepRaw!==null&&allRaw!==null&&sweepRaw<=allRaw&&Number.isSafeInteger(sweep?.events)&&sweep.events>0&&sweep.events<=allSweep.events;
    const balance123=arr(d?.rows).filter(x=>x.chain==='arbitrum'&&x.category==='cex'&&x.venue==='Binance'&&String(x.address).toLowerCase()===bin123&&x.status==='balance_read'&&String(x.token).toLowerCase()===token);
    const onward=expanded?kpis(kpi('Deposit → Binance 123 · subset',sweepValid?fmt(sweep.gns,6)+' GNS':'—','Included in deposit to Binance above'),kpi('Binance 123 GNS balance',balance123.length===1&&delistingFlowRaw(balance123[0].balance_gns)!==null?fmt(balance123[0].balance_gns,6)+' GNS':'—','Current identified address','',null,true,[['https://arbiscan.io/address/'+bin123,'Explorer']]),kpi('Binance 123 → identified Binance',route('binance123_to_binance')),kpi('Binance 123 → outside identified set',route('binance123_to_unclassified')))+'<p class="sub">Binance 123 onward transfers may involve unrelated inventory. Outside the identified set does not establish an external Binance withdrawal or sale.</p>':'';
    return panel('Bitvavo → Binance deposit route','Arbitrum GNS only. Retained transfer logs under public exchange labels. Deposits are not sales; the subsequent sweep may include other inventory. Never add the two legs.',
        kpis(kpi('Bitvavo to deposit · observed',route('bitvavo_to_deposit')),kpi('Deposit to Binance · observed',route('deposit_to_binance')),kpi('Current deposit balance',balanceLabel,'Arbitrum · identified address','',null,true,[['https://arbiscan.io/address/'+deposit,'Explorer']]))+
        onward+'<p class="sub">Archive from '+esc(dt(r.start_utc))+' · '+esc(fmt(r.archive_windows,0))+' reconciled general windows · '+esc(fmt(r.fallback_windows,0))+' separate Bitvavo windows · '+esc(fmt(r.rejected_events,0))+' conflicting or invalid candidate logs. Partial archive, not complete route coverage. '+esc(valid?'Matching retained logs':r.status==='no_matching_retained_logs'?'No matching retained logs; transfer not ruled out':'Route evidence unavailable')+'.</p>'+
        researchDetails('delisting/bitvavo-binance-route','Recent route transactions (up to 50)',()=>table(['Route','Sender','Receiver','GNS','Observed by','Transaction'],unique,e=>[esc(labels[e.route]),addressLink('arbitrum',e.sender),addressLink('arbitrum',e.recipient),fmt(delistingFlowNumber(BigInt(e.raw_amount)),6),esc(dt(e.observed_at)),txLink('arbitrum',e.tx)])));
}
function delistingWatch(){
    const d=a().gns_distribution||{},w=a().delisting_watch||{},books=arr(w.books),tickers=arr(w.ticker_rows),pools=arr(w.dex_volume_pools),q=(b,k)=>b?.status==='observed'?num(b[k]):null;
    const alternatives=panel('Alternative GNS spot venues','Observed books and rolling 24h volumes. USDT and EUR values are not interchangeable. DEX pool volumes are not global coverage.',table(['Venue','Currency','Bid depth ±2%','Ask depth ±2%','Spread','24h quote volume','Book observation'],books.filter(b=>!['Binance','Bitvavo'].includes(b.venue)),b=>[esc(b.venue),esc(b.quote_currency),fmt(q(b,'sell_quote')),fmt(q(b,'buy_quote')),pct(q(b,'spread_pct')),fmt(q(tickers.find(t=>t.venue===b.venue&&t.quote_currency===b.quote_currency),'volume_quote')),esc(b.status==='observed'?dt(b.observed_at):b.status)])+researchDetails('delisting/dex-volume','Observed DEX pool volumes',table(['DEX pool','Reported 24h volume (USD)'],pools,p=>[esc(chain(p.chain)+' · '+p.pair)+' '+addressLink(p.chain,p.address,'Pool'),usd(p.reported_volume_24h_usd)])));
    const bit=delistingVenueWatch('Bitvavo'),bin=delistingVenueWatch('Binance');
    if(distributionView==='delisting-cex')return bit.market+bin.market+bitvavoBinanceRoutePanel(w,d)+cexRecipientPanel(w.recipient_research,data)+rekuWatchPanel(w)+rekuAccessibilityPanel(w)+rekuServiceHistory(w)+bit.outflows.summary+bin.outflows.summary+bit.trends+bin.trends+bit.outflows.history+bin.outflows.history+bit.outflows.destinations+bin.outflows.destinations+bit.details()+bin.details()+cexSamplePanel(w,Date.parse(data.observed_at));
    if(distributionView==='delisting-dex')return alternatives+delistingImpactReport()+crossVenueDepthPanel(books,dexPoolProfiles(rows=>dexScope(rows,'all')))+fixedSellComparisonPanel(d)+standardDepthPanel(books,dexPoolProfiles(rows=>dexScope(rows,'all')))+dexExecutionPrices(w.dex_notional_quotes)+delistingHistoryCoverage();
    return bit.market+bin.market+rekuWatchPanel(w)+rekuAccessibilityPanel(w)+rekuServiceHistory(w)+
        '<h3>Exchange custody & movements</h3>'+bitvavoBinanceRoutePanel(w,d)+cexRecipientPanel(w.recipient_research,data)+bit.outflows.summary+bin.outflows.summary+
        researchDetails('delisting/custody-history','Historical GNS balances & outflows',()=>bit.outflows.history+bin.outflows.history)+
        researchDetails('delisting/destinations','Observed transfer destinations',()=>bit.outflows.destinations+bin.outflows.destinations)+
        '<h3>Market trends</h3>'+bit.trends+bin.trends+
        researchDetails('delisting/bitvavo/watch','Bitvavo deadlines, transfers & execution',bit.details)+researchDetails('delisting/binance/watch','Binance deadlines, transfers & execution',bin.details)+
        '<h3>Alternative liquidity & impact</h3>'+alternatives+
        researchDetails('delisting/impact-report','Pre-announcement liquidity impact & CEX/DEX offset',()=>delistingImpactReport())+
        researchDetails('delisting/depth-comparison','Cross-venue depth & fixed-pool comparison',()=>crossVenueDepthPanel(books,dexPoolProfiles(rows=>dexScope(rows,'all')))+fixedSellComparisonPanel(d))+
        researchDetails('delisting/depth-venues','Individual venue depth and coverage',()=>standardDepthPanel(books,dexPoolProfiles(rows=>dexScope(rows,'all'))))+
        researchDetails('delisting/execution','DEX simulated execution prices',()=>dexExecutionPrices(w.dex_notional_quotes))+
        researchDetails('delisting/sampling','CEX sampling & source diagnostics',()=>cexSamplePanel(w,Date.parse(data.observed_at)))+delistingHistoryCoverage()+`<p class="sub">Related: <a href="#treasury">Treasury</a> · <a href="#vaults">Vaults</a> · <a href="#timelocks">Governance</a>.</p>`;
}
function vaultDelistingRisk(){
    const w=a().delisting_watch||{},v=arr(w.vaults).filter(r=>!arr(data.vaults).some(x=>sunsetVault(x)&&x.chain===r.chain&&x.vault===r.vault)),p=num(w.reference_price_usd),scenarios=[0.25,0.20,0.15,0.10,0.05],sends=w.collateral_send_summary||{};
    return panel('Vault recapitalization sensitivity','Hypothetical GNS units needed to raise collateral; excludes executable market depth, fees, mint limits, buyer availability and protocol permissions. This is not a forecast or proposed withdrawal.',table(['GNS price','GNS to raise $25k','GNS to raise $100k','GNS to raise $250k'],scenarios,x=>['$'+fmt(x,2),...[25000,100000,250000].map(b=>fmt(b/x,0))])+table(['Network / vault','Collateralization','OC mark','Shortfall mark','Daily mint limit','Minter role'],v,x=>[esc(chain(x.chain)+' · '+x.vault),pct(x.collateralization_pct),usd(x.oc_usd),usd(x.oc_shortfall_usd),pct(x.mint_limit_pct),yes(x.minter_role)])+`<p class="sub">${p!==null&&p>0?'At the observed price, raising $100,000 requires approximately '+fmt(100000/p,0)+' GNS before costs. ':''}Receipt-matched vault collateral sends: ${fmt(sends.matched_transactions,0)} · exported coverage ${sends.complete===true?'complete':'partial / unavailable'}. Sends do not prove OC withdrawal purpose. <a href="#timelocks">Governance and collateral movement evidence →</a></p>`)+delistingVaultEvidence();
}

function dexExecutionPrices(rows){
    const entries=arr(rows).flatMap(r=>arr(r.notional_quotes).map(q=>({...r,...q})));
    if(!entries.length)return panel('DEX execution prices','Single-pool simulated average execution prices.',callout('No notional simulations in this snapshot.'));
    const avg=(r,side)=>{const units=num(r.quote_units)??((String(r.venue).toLowerCase()==='uniswap'||(r.chain==='base'&&String(r.venue).toLowerCase()==='uniswap-v3-base'))&&r.notional_basis!=='historical_usd_mark'&&['USDC','USDC.e','USDT','DAI'].includes(r.quote_currency)?num(r.quote_target):null),gns=num(r[side+'_gns']);return r[side+'_status']==='simulated'&&units>0&&gns>0?units/gns:null;};
    const price=(r,side)=>{const p=avg(r,side),mark=num(r.quote_price_usd);return p===null?'—':dexPriceText(r.notional_basis==='historical_usd_mark'&&mark>0?p*mark:p);};
    return panel('DEX execution prices','Average single-pool buy/sell price per GNS for the requested notional. Stablecoin amounts are nominal quote-token units; WETH USD prices use the retained reference mark. Pool fees included; gas and multi-hop routing excluded. Unavailable is not zero liquidity.',
      table(['Chain / pool','Target','Price unit','GNS bought','Avg buy / GNS','GNS sold','Avg sell / GNS','Block'],entries,r=>[esc(chain(r.chain)+' · '+r.venue+' '+r.pair)+' '+addressLink(r.chain,r.address,'Pool'),fmt(r.quote_target,0),esc(r.notional_basis==='historical_usd_mark'&&num(r.quote_price_usd)>0?'USD (marked)':r.quote_currency||'—'),fmt(r.buy_status==='simulated'?r.buy_gns:null,2),price(r,'buy'),fmt(r.sell_status==='simulated'?r.sell_gns:null,2),price(r,'sell'),fmt(r.block,0)]));
}
function delistingTimeline(){
 const w=a().delisting_watch||{},s=w.spot_market_status||{};
 return researchDetails('delisting/timeline','Exchange deadlines & observed market status',panel('Binance service timeline','Official scheduled deadlines; service-specific applicability varies. Possible conversion is not guaranteed.',`<p class="sub">Public symbol observation: ${esc(s.status||'Unavailable')} · ${esc(s.trading_status||s.symbol_status||s.exchange_status||'—')}</p>`+table(['Service','cutoff'],arr(w.schedule),r=>[esc(r.service),esc(dt(r.cutoff_utc))])));
}
function delistingTreasuryAccounting(){
 const w=a().delisting_watch||{},win=arr(w.treasury_windows),periods=arr(w.treasury_flow_periods),receipts=arr(w.treasury_receipts),d=w.receipt_diagnostics||{};
 return panel('Treasury boundary accounting','Exact token units for reconciled configured-wallet windows. Internal transfers excluded from external flows. No automatic MM recovery attribution.',kpis(kpi('Realized net profit','—','Cost basis, liabilities and full ledger unverified'),kpi('Retained canonical receipts',fmt(d.retained_receipt_count,0),'Historical evidence'),kpi('Pending receipt candidates',fmt(d.pending_receipt_count,0),'Bounded retry queue'))+table(['Chain / asset','Incoming','Outgoing','Net','Status'],win.flatMap(x=>arr(x.tokens).map(t=>({...t,chain:x.chain}))),r=>[esc(chain(r.chain)+' · '+r.symbol),fmt(r.status==='reconciled'?r.incoming:null,6),fmt(r.status==='reconciled'?r.outgoing:null,6),fmt(r.status==='reconciled'?r.net:null,6),esc(r.status)])+researchDetails('delisting/periods','Retained treasury flow periods',table(['Chain / asset','Period','Covered hours','In','Out','Net','Evidence'],periods,r=>[esc(chain(r.chain)+' · '+r.symbol),esc(r.period),fmt(r.covered_hours,2)+' / '+fmt(r.requested_hours,0),fmt(r.incoming,6),fmt(r.outgoing,6),fmt(r.net,6),esc(r.status+(r.stale?' · stale':''))]))+researchDetails('delisting/mark-bridge','Wallet value change: quantity vs price effects',table(['Chain / asset','Value change','Quantity effect','Price effect','Evidence'],arr(w.wallet_mark_bridge),r=>[esc(chain(r.chain)+' · '+r.symbol),usd(r.status==='comparable_marks'?r.change_usd:null),usd(r.status==='comparable_marks'?r.quantity_effect_usd:null),usd(r.status==='comparable_marks'?r.price_effect_usd:null),esc(r.status)]))+
 researchDetails('delisting/receipts','Receipt-verified transfers, swaps & liquidity candidates',`<p class="sub">Buyback intent and beneficial ownership are not established. LP receipts may combine principal and fees. ${fmt(d.receipt_failures,0)} failed attempts this run.</p>`+table(['Chain / time','Classification','Wallet token net movements','Transaction'],receipts.filter(r=>r.status==='canonical_receipt').slice(-100).reverse(),r=>[esc(chain(r.chain)+' · '+dt(r.block_utc)),esc(String(r.kind||'unclassified').replaceAll('_',' ')),arr(r.flows).map(f=>esc(f.symbol)+' '+fmt(f.net,6)).join(' / '),txLink(r.chain,r.tx,'Receipt')])));
}
function delistingStockRetention(w){
 const r=w?.hourly_stock_retention;
 if(r?.schema!==1||!Number.isSafeInteger(r.hourly_rows)||!Number.isSafeInteger(r.projected_rows)||r.projected_rows<0||r.projected_rows>r.hourly_rows)return '';
 const status=r.status==='available'?'Archive verified during build':r.status==='partial_archive_replay'?'Some archived details could not be restored':r.status==='archive_unavailable'?'Archive write unavailable; new details retained':'Archive status unavailable';
 return '<p class="sub"><strong>Hourly stock detail:</strong> '+esc(fmt(r.projected_rows,0)+' of '+fmt(r.hourly_rows,0)+' retained marks use daily stock detail plus local intraday archive references. '+status+'. Recent full-detail marks and latest daily marks remain public; hourly books, tickers and transfer windows are unchanged. Older intraday stock details are not part of this public download.')+'</p>';
}
function delistingHistoryCoverage(){
 const w=a().delisting_watch||{},b=w.liquidity_backfill||{},f=w.treasury_flow_archive||{},r=w.venue_flow_replay||{};
 return researchDetails('delisting/archive','Historical archive & coverage',panel('Retained evidence','No interpolated observations or inferred zero liquidity.',delistingStockRetention(w)+table(['Metric','Value'],[['Archive days',b.retained_archive_days],['Recovered days',Array.isArray(b.recovered_days)?b.recovered_days.length:null],['Failed sources',Array.isArray(b.failed_sources)?b.failed_sources.length:null],['Retained token windows',f.retained_observations],['Conflicting recent windows',f.conflicting_recent_windows],['Exchange archive sources scanned',r.scanned_sources],['New venue windows recovered',r.recovered_windows],['Retained Bitvavo replay windows',Array.isArray(r.bitvavo_windows)?r.bitvavo_windows.length:null],['Retained Binance replay windows',Array.isArray(r.binance_windows)?r.binance_windows.length:null],['Missing predecessor snapshots',r.missing_anchors],['Invalid replay evidence',r.invalid_evidence],['RPC recovered Bitvavo windows',Array.isArray(w.venue_flow_rpc_recovery?.bitvavo_windows)?w.venue_flow_rpc_recovery.bitvavo_windows.length:null],['RPC recovered Binance windows',Array.isArray(w.venue_flow_rpc_recovery?.binance_windows)?w.venue_flow_rpc_recovery.binance_windows.length:null]],r=>[esc(r[0]),fmt(r[1],0)])));
}
function delistingVaultEvidence(){
 const w=a().delisting_watch||{};
 return researchDetails('delisting/backstop','Vault-specific mint-cap sensitivity & collateral recipients',panel('Illustrative vault backstop','Chain-local supply and configured daily limit, less the observed counter. No assumed reset, no aggregation across vaults; not executable funding capacity.',table(['Vault','Evidence','Gross cap GNS','Remaining GNS','At reference price','Shortfall'],arr(w.vault_backstop),r=>[esc(chain(r.chain)+' · '+r.vault),esc(r.status),fmt(r.gross_cap_gns,2),fmt(r.remaining_if_counter_unchanged_gns,2),usd(r.scenario_value_usd),usd(r.shortfall_usd)])+table(['Network','Recipient','Attribution','Asset units'],arr(w.vault_collateral_recipients),r=>[esc(chain(r.chain)),addressLink(r.chain,r.recipient,r.recipient),esc(r.recipient_attribution),fmt(r.asset_units,6)+' '+esc(r.asset_symbol||'')])));
}
