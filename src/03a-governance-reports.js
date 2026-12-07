let governanceReport=null, governanceOrigin='', governanceMessage='', governanceRequest=0;
function validateGovernanceReport(report){
    const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
    if(!object(report)||!object(report.chains)||!Number.isFinite(Date.parse(report.before_utc))||!Number.isFinite(Date.parse(report.after_utc))||Date.parse(report.before_utc)>Date.parse(report.after_utc))throw Error('Expected governance_audit.json from audit_governance_fees.py, with a valid snapshot interval.');
    const entries=Object.entries(report.chains);
    if(!entries.length||entries.some(([c,r])=>!Object.hasOwn(explorers,c)||!object(r)||['pending_changes','claims','treasury_outflows','errors'].some(k=>!Array.isArray(r[k]))||['pending_changes','claims','treasury_outflows'].some(k=>r[k].some(v=>!object(v)))||r.errors.some(e=>typeof e!=='string')))throw Error('Invalid audit chain data.');
    return report;
}
const auditAddr=(c,v)=>typeof v==='string'&&/^0x[0-9a-f]{40}$/i.test(v)?addressLink(c,v,v):'—';
// Day-bucketed transfer evidence is independent of the latest interval report.
let dailyGovernance=null,dailyGovernanceMessage='',dailyMovementDay='all',dailyMovementRequest=0,dailyMovementMonth='recent',dailyArchiveMonths=[], dailyLatestInterval=null;
async function loadDailyGovernance(background=false,inspectOnly=false){
    if(background&&local)return false;
    const before=dailyGovernance, beforeMessage=dailyGovernanceMessage, oldLatest=dailyLatestInterval, oldMonth=dailyMovementMonth;
    const request=++dailyMovementRequest;
    const selected=dailyMovementMonth;
    try{
        const parse=raw=>{if(raw.length>50000000)throw Error('Archive too large');const v=JSON.parse(raw);if(v.schema!==1||!['daily','events','intervals'].every(k=>Array.isArray(v[k])&&v[k].every(r=>r&&typeof r==='object')))throw Error('Invalid archive');return v;};
        const recent=parse(await freshText('governance_daily.json',background));
        const months=arr(recent.archive_months).filter(m=>typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m));
        const chosen=months.includes(selected)?selected:'recent';
        const v=chosen==='recent'?recent:parse(await freshText('governance-'+chosen+'.json',background));
        if(chosen!=='recent'&&v.archive_month!==chosen)throw Error('Wrong archive month');
        if(request!==dailyMovementRequest||background&&local)return false;
        const latest=arr(recent.intervals).map(r=>r.after_utc).filter(t=>Number.isFinite(Date.parse(t))).sort().at(-1)||null;
        if(background&&dailyLatestInterval&&(!latest||Date.parse(latest)<Date.parse(dailyLatestInterval)))throw Error('Older archive received');
        if(inspectOnly||background&&!autoRefresh)return JSON.stringify(before)!==JSON.stringify(v)||oldLatest!==latest;
        dailyGovernance=v;dailyLatestInterval=arr(recent.intervals).map(r=>r.after_utc).filter(t=>Number.isFinite(Date.parse(t))).sort().at(-1)||null;dailyArchiveMonths=months;dailyMovementMonth=chosen;dailyGovernanceMessage='';
    }catch(e){if(request!==dailyMovementRequest||background&&local||inspectOnly)return false;dailyGovernanceMessage=dailyGovernance?'Previous archive retained; requested load failed.':'No published daily movement archive yet. Run the updated Monitor audit.';dailyMovementMonth=dailyGovernance?.archive_month||'recent';}
    const changed=JSON.stringify(before)!==JSON.stringify(dailyGovernance)||beforeMessage!==dailyGovernanceMessage||oldLatest!==dailyLatestInterval||oldMonth!==dailyMovementMonth;
    if(!background&&data&&['#treasury','#distribution','#sources'].includes(location.hash))render();
    return changed;
}

function dailyMovementPanel(role){
    const report=dailyGovernance, staking=role==='staking', title=staking?'Staking contract movements by UTC day':'Daily wallet movements';
    const wallet=staking?'0x7edde7e5900633f698eab0dbc97de640fc5dc015':'0xc07eed650ab255190ca9766162cfb47cfdf72f3a';
    const source=`<p class="sub">${addressLink('arbitrum',wallet,'Arbitrum contract')} · ${link('https://debank.com/profile/'+wallet,'DeBank portfolio')} · <a href="${report?.archive_month&&dailyArchiveMonths.includes(report.archive_month)?'governance-'+esc(report.archive_month)+'.json':'governance_daily.json'}" target="_blank" rel="noopener noreferrer">Daily archive JSON ↗</a></p>`;
    const desc=staking?'Staking custody is separate from DAO assets.':'ERC-20 movements by wallet. Transfers between the treasury and operating wallet appear in both ledgers; claims are not additive.';
    if(!report)return panel(title,desc,source+callout(dailyGovernanceMessage||'Loading daily archive…'));
    const scope=r=>(r.role===role||!staking&&['governance_claim','operating'].includes(r.role))&&(selectedChain==='all'||r.chain===selectedChain);
    const days=[...new Set(report.daily.filter(scope).map(r=>r.day))].sort().reverse();
    const day=days.includes(dailyMovementDay)?dailyMovementDay:'all', choose=r=>day==='all'||r.day===day;
    const rows=report.daily.filter(r=>scope(r)&&choose(r));
    const events=report.events.filter(r=>scope(r)&&choose(r)).slice(0,200);
    const scans=report.intervals.filter(scope);
    const roleLabel=r=>r.role==='governance_claim'?'Governance claim':r.role==='operating'?'Operating wallet':staking?'Staking custody':'DAO treasury';
    const transferAmount=(r,k)=>r[k+'_units']==null?(r[k+'_raw']!=null?esc(r[k+'_raw']+' raw'):'—'):fmt(r[k+'_units'],8);
    const eventAmount=r=>r.kind==='claim'?(r.claimed_units==null?esc(r.claimed_raw+' raw'):fmt(r.claimed_units,8)):(r.units==null?esc(r.raw+' raw'):fmt(r.units,8));
    const tokenLabel=r=>{const known=arr(data.wallet_tokens).find(t=>t.chain===r.chain&&String(t.token||'').split('/').pop().toLowerCase()===String(r.token||'').toLowerCase());const v=arr(data.vaults).find(t=>t.chain===r.chain&&String(t.asset||'').split('/').pop().toLowerCase()===String(r.token||'').toLowerCase());return addressLink(r.chain,r.token,known?.symbol||v?.vault||String(r.token||'').slice(0,8)+'…');};
    return panel(title,desc,'<span class="daily-wallet-ledger"></span>'+source+(dailyGovernanceMessage?callout(dailyGovernanceMessage):'')+
        (dailyArchiveMonths.length?selector('dailyMovementMonth',[['recent','Recent 90 calendar days'],...dailyArchiveMonths.map(m=>[m,m])],dailyMovementMonth):'')+
        selector('dailyMovementDay',[['all','All days in selected archive'],...days.map(d=>[d,d])],day)+
        '<p class="sub">Dates use actual block timestamps. These are observed totals, not guaranteed complete calendar days. Zero in a row means no event of that direction was retained, not proof of no movement. No USD sum across unlike tokens; unknown tokens are not valued.</p>'+
        (rows.length?table(['UTC day','Chain / wallet','Token','In','Out','Between wallets in','Between wallets out','Claimed','Events'],rows,r=>[esc(r.day),esc(chain(r.chain)+' / '+roleLabel(r)),tokenLabel(r),r.role==='governance_claim'?'—':transferAmount(r,'in'),r.role==='governance_claim'?'—':transferAmount(r,'out'),r.role==='governance_claim'?'—':transferAmount(r,'internal_in'),r.role==='governance_claim'?'—':transferAmount(r,'internal_out'),r.role==='governance_claim'?transferAmount(r,'claim'):'—',fmt(r.transfers+r.claims,0)]):callout('No dated events retained for this selection. Check scan coverage; this is not evidence of zero movements.'))+
        (!staking&&rows.length&&report.usd_scope?dailyUsdFlows(rows,report):!staking&&rows.some(r=>num(r.price_usd)!==null)?dailyUsdFlows(rows,report):'')+
        `<details class="holdings-detail"><summary>Transaction evidence (${events.length} shown, newest first; up to 200)</summary>${table(['UTC time','Chain / wallet','Token','Amount','From','To / recipient','Classification','Transaction'],events,r=>[esc(dt(new Date(r.timestamp*1000).toISOString())),esc(chain(r.chain)+' / '+roleLabel(r)),tokenLabel(r),eventAmount(r),auditAddr(r.chain,r.from),auditAddr(r.chain,r.to||r.recipient),esc(r.kind==='claim'?'Claim':r.movement_scope==='treasury_operating'?'Treasury ↔ operating':'Other transfer'),txLink(r.chain,r.transaction)])}</details>`+
        `<details class="holdings-detail"><summary>Scan coverage (${scans.length} intervals; latest 100)</summary><p class="sub">Wallet-wide ERC-20 log queries are bounded and may fail. Native transfers, older unobserved tokens and DeFi positions are not covered by this archive. Intervals may overlap or leave gaps.</p>${table(['Chain / wallet','Snapshot interval (UTC)','Incoming scan','Outgoing scan','Errors'],scans.slice(0,100),r=>[esc(chain(r.chain))+' '+auditAddr(r.chain,r.wallet),esc(dt(r.before_utc)+' → '+dt(r.after_utc)),esc(r.incoming_complete===true?'Complete as reported':'Incomplete'),esc(r.outgoing_complete===true?'Complete as reported':'Incomplete'),esc(arr(r.errors).join('; ')||'—')])}<p class="sub">Undated or unidentified claim/transfer rows excluded across archive: ${esc(report.undated_or_unidentified_rows??'—')}. Invalid reports: ${esc(report.invalid_reports??'—')}.</p></details>`);
}
function dailyUsdFlows(rows,report){
    const groups=new Map();
    for(const r of rows){const key=r.day+'|'+r.chain+'|'+r.role;let g=groups.get(key);if(!g){g={day:r.day,chain:r.chain,role:r.role,priced:0,count:0,fields:{},quotes:[]};groups.set(key,g);}g.count++;
        if(num(r.price_usd)===null)continue;g.priced++;g.quotes.push(r);
        for(const f of ['in','out','claim','internal_in','internal_out','external_in','external_out']){const v=num(r[f+'_usd']);if(v!==null)g.fields[f]=(g.fields[f]??0)+v;}}
    const groupsArray=[...groups.values()];
    return `<details class="holdings-detail" data-pref="treasury/daily-usd"><summary>USD movements by day</summary><p class="sub">${esc(report.usd_scope||'Indicative same-day price marks.')} Claims and mirrored internal transfers must not be added across accounts.</p>${table(['UTC day','Network / account','In · USD','Out · USD','Internal in','Internal out','External out','Claimed','Priced tokens'],groupsArray,g=>[esc(g.day),esc(chain(g.chain)+' / '+(g.role==='governance_claim'?'Claims':g.role==='operating'?'Operating':'Treasury')),g.role==='governance_claim'?'—':usd(g.fields.in),g.role==='governance_claim'?'—':usd(g.fields.out),g.role==='governance_claim'?'—':usd(g.fields.internal_in),g.role==='governance_claim'?'—':usd(g.fields.internal_out),g.role==='governance_claim'?'—':usd(g.fields.external_out),g.role==='governance_claim'?usd(g.fields.claim):'—',esc(g.priced+'/'+g.count)])}<details><summary>Historical price evidence</summary>${table(['UTC day','Network','Token','USD mark','Quote UTC','Source'],rows.filter(r=>num(r.price_usd)!==null),r=>[esc(r.day),esc(chain(r.chain)),addressLink(r.chain,r.token,r.token),usd(r.price_usd),esc(dt(new Date(r.price_timestamp*1000).toISOString())),link(r.price_source,'Price quote')])}</details></details>`;
}
function governanceMovementPanel(){
    const report=governanceReport;
    const controls=`<div class="filters governance-controls"><button type="button" id="governanceOpen">Open audit JSON</button><input id="governanceFile" type="file" accept="application/json,.json" hidden><button type="button" id="governanceReload">Load published audit</button>${governanceOrigin==='published'?'<a class="button" href="governance_audit.json" download>Source JSON ↓</a>':''}</div>`;
    const message=governanceMessage?callout(governanceMessage):'';
    if(!report)return panel('Governance fee movements','Separate transaction audit using pinned snapshot blocks and ERC-20 receipt evidence.',controls+message+callout('No audit loaded. Open the governance_audit.json you generated, or publish that file beside metrics.json. Pending fees alone do not prove a claim or transfer.'));
    const entries=Object.entries(report.chains).filter(([c])=>selectedChain==='all'||c===selectedChain);
    const rows=k=>entries.flatMap(([c,r])=>arr(r[k]).map(x=>({...x,chain:c})));
    const pending=rows('pending_changes'),claims=rows('claims'),outflows=rows('treasury_outflows');
    const checked=entries.filter(([,r])=>r.claim_scan_complete===true&&!r.errors.some(e=>/claim|event layout/i.test(e))).length;
    const clean=entries.filter(([,r])=>r.claim_scan_complete===true&&!r.errors.length).length;
    const exact=claims.filter(r=>r.recipient_status==='unique exact-amount ERC20 transfer from Diamond'&&/^0x[0-9a-f]{40}$/i.test(r.recipient||''));
    const matched=exact.filter(r=>r.recipient_matches_configured_treasury===true);
    const pendingDrops=pending.filter(r=>num(r.net_change)!==null&&num(r.net_change)<0);
    const coverage=table(['Chain','Scanned blocks','Claim scan','Reported errors','Configured treasury'],entries,([c,r])=>[esc(chain(c)),esc(Array.isArray(r.blocks)?r.blocks.map(x=>fmt(x,0)).join(' – '):'—'),esc(r.claim_scan_complete===true&&!r.errors.some(e=>/claim|event layout/i.test(e))?'Complete as reported':r.claim_scan_complete===false?'Incomplete':'Unverified'),fmt(r.errors.length,0),auditAddr(c,r.configured_treasury)]);
    const issues=entries.flatMap(([c,r])=>r.errors.map(e=>({chain:c,error:e})));
    const state=Date.parse(report.after_utc)<Date.parse(data.observed_at)?'Audit ends before the current dashboard snapshot.':'Audit and dashboard may have different pinned blocks.';
    const recipient=r=>exact.includes(r)?auditAddr(r.chain,r.recipient):'—';
    return panel('Governance fee movements','Pending balance changes are not amounts claimed. This report links recorded claim events to immediate ERC-20 recipients where exact transfer matching succeeded. Subsequent treasury outflows are not proven to originate from the claimed funds.',
        controls+message+`<p class="sub">${esc(governanceOrigin==='local'?'Local audit file · not published':'Published audit JSON')} · ${esc(dt(report.before_utc))} → ${esc(dt(report.after_utc))} · ${esc(selectedChain==='all'?'All audited chains':chain(selectedChain))}</p><p class="sub">${esc(state)}</p>`+
        kpis(kpi('Pending balances decreased',pending.length?fmt(pendingDrops.length,0):'—',pending.length+' comparable collateral observations'),kpi('Claim events observed',claims.length||checked===entries.length&&entries.length?fmt(claims.length,0):'—',checked+'/'+entries.length+' claim scans complete'),kpi('Treasury recipient matches',claims.length?fmt(matched.length,0):'—',exact.length+' exact recipient matches'),kpi('Treasury outflows observed',outflows.length||clean===entries.length&&entries.length&&entries.every(([,r])=>r.configured_treasury)?fmt(outflows.length,0):'—','Monitored collateral tokens only'))+
        '<h3>Pending balances — net change</h3><p class="sub">Amounts are in each collateral’s own units. A decrease is not necessarily a claim, and accruals during the interval can offset claims.</p>'+
        table(['Chain / vault','Before','After','Net change','Evidence'],pending,r=>[esc(chain(r.chain)+' / '+(r.vault||'Unknown')),fmt(r.before,8),fmt(r.after,8),colored(signed(r.net_change),num(r.net_change)),auditAddr(r.chain,r.token)])+
        '<h3>Claim transactions and recipients</h3><p class="sub">Unique exact-amount transfers from the Diamond are evidence of immediate receipt, not ultimate ownership. No USD aggregation across unlike tokens.</p>'+
        (claims.length?table(['Chain / vault','Claimed units','Block','Immediate recipient','Treasury match','Verification','Transaction'],claims,r=>[esc(chain(r.chain)+' / '+(r.vault||'Collateral '+r.collateral_index)),fmt(r.claimed_units,8),fmt(r.block,0),recipient(r),exact.includes(r)?yes(r.recipient_matches_configured_treasury):'—',esc(r.recipient_status||'Unverified')+(arr(r.candidate_transfers).length?' '+detailsButton(arr(r.candidate_transfers).filter(t=>t&&typeof t==='object').map((t,i)=>['Candidate transfer '+(i+1),auditAddr(r.chain,t.to)+' · '+fmt(t.units,8)+' units'])):''),txLink(r.chain,r.transaction)]):callout(entries.length&&checked===entries.length?'No claim events reported in the scanned interval.':'No claim events available. At least one scan is unverified or incomplete.'))+
        '<h3>Treasury outgoing transfers</h3><p class="sub">Transfers of monitored collateral tokens from the configured treasury during the same interval. These are candidate movements, not proven follow-on spending of a particular claim.</p>'+
        (outflows.length?table(['Chain / vault','Units','From','Destination','Block','Transaction'],outflows,r=>[esc(chain(r.chain)+' / '+(r.vault||'Unknown')),fmt(r.units,8),auditAddr(r.chain,r.from),auditAddr(r.chain,r.to),fmt(r.block,0),txLink(r.chain,r.transaction)]):callout('No outgoing transfers reported. Check scan coverage before interpreting this as zero.'))+
        '<h3>Audit coverage</h3>'+coverage+(issues.length?table(['Chain','Scan issue'],issues,r=>[esc(chain(r.chain)),esc(r.error)]):'<p class="sub">No scan errors reported in the selected chains. This does not establish independent verification or coverage outside the selected interval and tokens.</p>'));
}
function redrawGovernance(){if(data&&['#treasury','#sources'].includes(location.hash))render();}
async function loadPublishedGovernance(explicit=false,background=false,inspectOnly=false){
    if(background&&local)return false;
    const before=governanceReport, beforeMessage=governanceMessage;
    if(governanceOrigin==='local'&&!explicit)return;
    const request=++governanceRequest;
    try{const raw=await freshText('governance_audit.json',background);if(raw.length>20000000)throw Error('Audit file exceeds 20 MB.');const report=validateGovernanceReport(JSON.parse(raw));if(request!==governanceRequest||background&&local)return false;if(background&&governanceReport&&Date.parse(report.after_utc)<Date.parse(governanceReport.after_utc))throw Error('Older audit received');if(inspectOnly||background&&!autoRefresh)return JSON.stringify(before)!==JSON.stringify(report);governanceReport=report;governanceOrigin='published';governanceMessage='';}
    catch(e){if(request!==governanceRequest||background&&local||inspectOnly)return false;governanceMessage=(governanceReport?'Keeping the previously loaded audit. ':'')+(explicit?'Could not load published audit. Verify governance_audit.json exists alongside metrics.json.':'No published audit available. You can open a local audit JSON.');}
    if(!background)redrawGovernance();
    return JSON.stringify(before)!==JSON.stringify(governanceReport)||beforeMessage!==governanceMessage;
}
function bindGovernanceControls(){
    const open=$('governanceOpen'),file=$('governanceFile'),reload=$('governanceReload');if(!open||!file||!reload)return;
    open.onclick=()=>file.click();reload.onclick=()=>loadPublishedGovernance(true);
    file.onchange=async()=>{const f=file.files[0];if(!f)return;const request=++governanceRequest;try{if(f.size>20000000)throw Error('Audit file exceeds 20 MB.');const report=validateGovernanceReport(JSON.parse(await f.text()));if(request!==governanceRequest)return;governanceReport=report;governanceOrigin='local';governanceMessage='';}catch(e){if(request!==governanceRequest)return;governanceMessage='Could not open audit: '+e.message;}redrawGovernance();};
}
