let governanceReport=null, governanceOrigin='', governanceMessage='', governanceRequest=0;
function validateGovernanceReport(report){
    const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
    if(!object(report)||!object(report.chains)||!Number.isFinite(Date.parse(report.before_utc))||!Number.isFinite(Date.parse(report.after_utc))||Date.parse(report.before_utc)>Date.parse(report.after_utc))throw Error('Expected governance_audit.json from audit_governance_fees.py, with a valid snapshot interval.');
    const entries=Object.entries(report.chains);
    if(!entries.length||entries.some(([c,r])=>!Object.hasOwn(explorers,c)||!object(r)||['pending_changes','claims','treasury_outflows','errors'].some(k=>!Array.isArray(r[k]))||['pending_changes','claims','treasury_outflows'].some(k=>r[k].some(v=>!object(v)))||r.errors.some(e=>typeof e!=='string')))throw Error('Invalid audit chain data.');
    return report;
}
const auditAddr=(c,v)=>{if(typeof v!=='string'||!/^0x[0-9a-f]{40}$/i.test(v))return '—';const role=confirmedRecipientRole(v)||historicalDevelopmentRole(v);return addressLink(c,v,role?role+' · '+v.slice(0,8)+'…'+v.slice(-4):v);};
function receiptRecipientAttribution(v){const role=confirmedRecipientRole(v);return role?role+' · team-confirmed role (15 Dec 2026)':(historicalDevelopmentRole(v)?historicalDevelopmentRole(v)+' · ownership unverified':null)|| (addressKey(v)===SEB_ASSOCIATED_ADDRESS?'Seb-associated · operator supplied':v?'Other recipient · ownership unverified':'Unattributed legacy receipt');}
// Day-bucketed transfer evidence is independent of the latest interval report.
let recentFundGovernance=null,dailyGovernance=null,dailyGovernanceMessage='',dailyMovementDay='all',dailyMovementGroup='day',dailyMovementFrom='',dailyMovementTo='',dailyMovementRequest=0,dailyMovementMonth='recent',dailyArchiveMonths=[], dailyLatestInterval=null;
// A partitioned archive is a small descriptor plus ordered, independently hashed row groups.
const GOVERNANCE_PARTITION_SCHEMA = 1;
const governancePartitionFields=['daily','events','intervals','vault_depletions','vault_depletion_scans','oc_reconciliation','wallet_exchange_candidates','expenditure_candidates'];
async function readGovernanceArchive(file,useCache=true,fields=governancePartitionFields){
    const rawParent=await freshText(file,useCache),v=JSON.parse(rawParent);
    if(v.schema!==1)throw Error('Invalid archive');
    if(v.archive_parts===undefined)return v;
    const stem=file==='governance_daily.json'?'governance-recent':file.slice(0,-5),parts=v.archive_parts;
    if(v.archive_partition_schema!==GOVERNANCE_PARTITION_SCHEMA||!Array.isArray(parts)||!parts.length||parts.length>1000)throw Error('Invalid archive partition');
    const parentMeta=publicationFiles[file],parentBytes=new TextEncoder().encode(rawParent);
    if(!globalThis.crypto?.subtle||!parentMeta||parentBytes.length!==parentMeta.bytes||await sha256Text(parentBytes)!==parentMeta.sha256)throw Error('Archive descriptor checksum mismatch');
    const seen=new Set(),wanted=new Set(fields);
    for(const [i,p] of parts.entries()){
        const expected=stem+'-part-'+String(i+1).padStart(4,'0')+'.json';
        if(!p||p.file!==expected||seen.has(p.file)||!governancePartitionFields.includes(p.field)||!Number.isSafeInteger(p.rows)||p.rows<1||!Array.isArray(v[p.field])||v[p.field].length)throw Error('Invalid archive part descriptor');
        if(!Number.isSafeInteger(p.bytes)||p.bytes<1||p.bytes>8000000||!(/^[a-f0-9]{64}$/).test(p.sha256)||publicationFiles[p.file]?.bytes!==p.bytes||publicationFiles[p.file]?.sha256!==p.sha256)throw Error('Archive partition identity mismatch');
        seen.add(p.file);
    }
    for(const p of parts){
        if(!wanted.has(p.field))continue;
        if(!Object.hasOwn(publicationFiles,p.file))throw Error('Unpublished archive part');
        const raw=await freshText(p.file,useCache),bytes=new TextEncoder().encode(raw);
        if(bytes.length!==p.bytes||await sha256Text(bytes)!==p.sha256)throw Error('Archive part checksum mismatch');
        const chunk=JSON.parse(raw);
        if(chunk.schema!==1||chunk.parent!==file||chunk.field!==p.field||!Array.isArray(chunk.rows)||chunk.rows.length!==p.rows||chunk.rows.some(r=>!r||typeof r!=='object'||Array.isArray(r)))throw Error('Invalid archive part');
        for(const row of chunk.rows)v[p.field].push(row);
    }
    return v;
}
async function loadDailyGovernance(background=false,inspectOnly=false,useCache=true){
    if(background&&local)return false;
    const before=dailyGovernance, beforeMessage=dailyGovernanceMessage, oldLatest=dailyLatestInterval, oldMonth=dailyMovementMonth;
    const request=++dailyMovementRequest;
    const selected=dailyMovementMonth;
    try{
        const parse=v=>{if(v.schema!==1||!['daily','events','intervals'].every(k=>Array.isArray(v[k])&&v[k].every(r=>r&&typeof r==='object')))throw Error('Invalid archive');return v;};
        const recent=parse(await readGovernanceArchive('governance_daily.json',useCache));
        const months=arr(recent.archive_months).filter(m=>typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m));
        const chosen=months.includes(selected)?selected:'recent';
        const v=chosen==='recent'?recent:parse(await readGovernanceArchive('governance-'+chosen+'.json',useCache));
        if(chosen!=='recent'&&v.archive_month!==chosen)throw Error('Wrong archive month');
        if(request!==dailyMovementRequest||background&&local)return false;
        const latest=arr(recent.intervals).map(r=>r.after_utc).filter(t=>Number.isFinite(Date.parse(t))).sort().at(-1)||null;
        if(background&&dailyLatestInterval&&(!latest||Date.parse(latest)<Date.parse(dailyLatestInterval)))throw Error('Older archive received');
        if(inspectOnly||background&&!autoRefresh)return JSON.stringify(before)!==JSON.stringify(v)||oldLatest!==latest;
        recentFundGovernance=recent;dailyGovernance=v;dailyLatestInterval=arr(recent.intervals).map(r=>r.after_utc).filter(t=>Number.isFinite(Date.parse(t))).sort().at(-1)||null;dailyArchiveMonths=months;dailyMovementMonth=chosen;dailyGovernanceMessage='';
    }catch(e){if(request!==dailyMovementRequest||background&&local||inspectOnly)return false;dailyGovernanceMessage=dailyGovernance?'Previous archive retained; requested load failed.':'No published daily movement archive yet. Run the updated Monitor audit.';dailyMovementMonth=dailyGovernance?.archive_month||'recent';}
    const changed=JSON.stringify(before)!==JSON.stringify(dailyGovernance)||beforeMessage!==dailyGovernanceMessage||oldLatest!==dailyLatestInterval||oldMonth!==dailyMovementMonth;
    if(changed&&!background&&data&&['#treasury','#distribution','#sources','#trading','#history','#news'].includes('#'+currentRoute()))render();
    return changed;
}

// Calendar buckets in UTC. Never synthesize empty days or combine unlike assets/wallets.
const movementFields=['in','out','claim','internal_in','internal_out'];
function movementBucket(day,mode){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day||'')||!Number.isFinite(Date.parse(day)))return null;
    if(mode==='period')return 'Selected archive';
    if(mode==='month')return day.slice(0,7);
    if(mode==='week'){const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10);}
    return day;
}
function activeMovement(r){return (num(r.transfers)||0)+(num(r.claims)||0)>0;}
function movementTotals(rows,mode){
    const groups=new Map();
    for(const r of rows){const bucket=movementBucket(r.day,mode);if(!bucket||!activeMovement(r))continue;
        const key=JSON.stringify([bucket,r.chain,r.role,r.wallet||null,r.token]);let g=groups.get(key);
        if(!g){g={...r,day:bucket,days:new Set(),transfers:0,claims:0,parts:[],decimals:null};groups.set(key,g);}
        g.days.add(r.day);g.parts.push(r);g.transfers+=num(r.transfers)||0;g.claims+=num(r.claims)||0;
    }
    return [...groups.values()].map(g=>{const decimals=new Set(g.parts.map(r=>r.decimals));const d=decimals.size===1?[...decimals][0]:null;g.decimals=Number.isInteger(d)&&d>=0&&d<=36?d:null;
        for(const f of movementFields){const values=g.parts.map(r=>r[f+'_raw']);const valid=values.every(v=>typeof v==='string'&&/^\d+$/.test(v));const raw=valid?values.reduce((a,v)=>a+BigInt(v),0n):null;g[f+'_raw']=raw===null?null:String(raw);g[f+'_units']=raw===null||g.decimals===null?null:(()=>{const v=String(raw).padStart(g.decimals+1,'0');return g.decimals?v.slice(0,-g.decimals)+'.'+v.slice(-g.decimals):v;})();}
        g.activeDays=g.days.size;delete g.parts;delete g.days;return g;
    }).sort((a,b)=>b.day.localeCompare(a.day)||a.chain.localeCompare(b.chain)||String(a.role).localeCompare(String(b.role))||String(a.token).localeCompare(String(b.token)));
}
// Identify configured assets by chain + contract, never a reported ticker.
// Accepted snapshots are replaced, not mutated. Array identity and length also
// invalidate the index for local fixtures and optional registry replacement.
let walletTokenIndexSnapshot=null,walletTokenIndexParts=[],walletTokenIndex=new Map();
function knownWalletTokenIndex(){
    const parts=[data?.dex_positions,data?.wallet_tokens,data?.vaults,data?.chains];
    const signature=parts.flatMap(x=>[x,x?.length]);
    if(walletTokenIndexSnapshot===data&&signature.every((x,i)=>x===walletTokenIndexParts[i]))return walletTokenIndex;
    const indexes=parts.map(()=>new Map()),key=(c,t)=>{const a=addressKey(t);return a?c+'/'+a:null;};
    const add=(m,c,t,r)=>{const k=key(c,t);if(k&&!m.has(k))m.set(k,r);};
    for(const p of arr(parts[0]))for(const t of arr(p.tokens))add(indexes[0],p.chain,t.token,t);
    for(const w of arr(parts[1]))add(indexes[1],w.chain,w.token,w);
    for(const v of arr(parts[2]))add(indexes[2],v.chain,v.asset,v);
    for(const c of arr(parts[3]))add(indexes[3],c.chain,c.token,c);
    const index=new Map();for(const k of new Set(indexes.flatMap(m=>[...m.keys()]))){
        const [dex,w,v,gns]=indexes.map(m=>m.get(k));
        const symbol=gns?'GNS':v?.vault==='gETH'?'WETH':v?.asset_symbol||w?.symbol||dex?.symbol||v?.vault||null;
        if(symbol)index.set(k,symbol);
    }
    index.set('arbitrum/0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9','USDT0');
    walletTokenIndexSnapshot=data;walletTokenIndexParts=signature;walletTokenIndex=index;return index;
}
function walletKnownToken(r){const token=addressKey(r.token);return token?knownWalletTokenIndex().get(r.chain+'/'+token)||null:null;}
function signedWalletRawUnits(raw,d){
    if(!/^-?\d+$/.test(String(raw??''))||!Number.isInteger(d)||d<0||d>36)return null;
    const negative=String(raw).startsWith('-'),v=String(raw).replace(/^-/,'').padStart(d+1,'0');
    return (negative?'-':'')+(d?v.slice(0,-d)+'.'+v.slice(-d):v);
}
function nonzeroWalletRow(r){return movementFields.some(f=>/^\d+$/.test(String(r[f+'_raw']??''))&&BigInt(r[f+'_raw'])!==0n)||movementFields.some(f=>num(r[f+'_units'])!==null&&num(r[f+'_units'])!==0);}
// The dated registry defines a current role reference, not historic beneficial ownership.
// Only use the configured network scope; do not infer Base LP control on other chains.
function confirmedFlowRole(c,address,roles){
    if(!['arbitrum','base','megaeth','polygon'].includes(c)||!address)return null;
    const pin=arr(data?.chains).find(r=>r.chain===c);
    if(!pin)return null;
    if(address===addressKey(pin.configured_treasury))return 'DAO treasury';
    return roles.find(r=>r.address===address&&r.attribution==='team_confirmed_role'&&(r.category!=='liquidity'||c==='base'))?.role||null;
}
// A transfer may be present in both the sender and recipient ledgers. Count the log once.
function protocolFlowRows(report,chainFilter=selectedChain){
    const known=new Map(), key=(c,x)=>c+'/'+addressKey(x), add=(c,x,label)=>{if(addressKey(x))known.set(key(c,x),label);};
    for(const c of arr(data?.chains)){
        add(c.chain,c.configured_treasury,'DAO treasury');add(c.chain,c.diamond,'Trading Diamond');
        add(c.chain,data?.aggregates?.operating_wallet?.address||'0x467fa8933ec756a52b84bdcdd538b581450ba91f','Operating wallet');
    }
    for(const v of arr(data?.vaults))add(v.chain,v.contract,'Vault: '+v.vault);
    const roleLabel={treasury:'DAO treasury',operating:'Operating wallet',protocol_contract:'Protocol contract'};
    const events=arr(report?.events), logs=new Map(), conflicts=new Set();
    for(const e of events){
        if(e.kind!=='transfer'||chainFilter!=='all'&&e.chain!==chainFilter)continue;
        const from=addressKey(e.from),to=addressKey(e.to),token=addressKey(e.token),tx=String(e.transaction||'').toLowerCase();
        if(!from||!to||!token||from===to||!/^0x[0-9a-f]{64}$/.test(tx)||!Number.isSafeInteger(e.log_index)||e.log_index<0||typeof e.raw!=='string'||!/^\d+$/.test(e.raw)||BigInt(e.raw)<=0n||!Number.isSafeInteger(e.timestamp)||e.timestamp<=0||activityDay(e.day)===null||Math.floor(e.timestamp/86400)*86400000!==Date.parse(e.day))continue;
        const wallet=addressKey(e.wallet),role=roleLabel[e.role];
        const source=known.get(key(e.chain,from))||(wallet===from&&role?(e.source_label||role):null)||(e.vault_source&&addressKey(e.vault_source_address)===from?'Vault: '+e.vault_source:null);
        const recipient=known.get(key(e.chain,to))||(wallet===to&&role?(e.source_label||role):null);
        if(!source&&!recipient)continue;
        const id=[e.chain,tx,e.log_index].join('/'), fingerprint=[from,to,token,BigInt(e.raw).toString(),e.timestamp].join('/');
        const old=logs.get(id);
        if(old&&old.fingerprint!==fingerprint){conflicts.add(id);continue;}
        const dec=Number.isInteger(e.decimals)&&e.decimals>=0&&e.decimals<=36?e.decimals:null;
        if(old&&old.decimals!==null&&dec!==null&&old.decimals!==dec){conflicts.add(id);continue;}
        const sink=x=>/^0x0{40}$/.test(x)||x==='0x000000000000000000000000000000000000dead'||x==='0xdead000000000000000042069420694206942069';
        const scope=sink(from)||sink(to)?'Mint / burn / sink':source&&recipient?'Within tracked addresses':source?'Outflow':'Inflow';
        if(!old||old.decimals===null&&dec!==null)logs.set(id,{...e,from,to,token,transaction:tx,source,recipient,scope,decimals:dec,fingerprint});
        if(old){const merged=logs.get(id);merged.source=source||old.source;merged.recipient=recipient||old.recipient;if(!sink(from)&&!sink(to))merged.scope=merged.source&&merged.recipient?'Within tracked addresses':merged.source?'Outflow':'Inflow';}
    }
    return classifyProtocolFlowRows(report,[...logs].filter(([id])=>!conflicts.has(id)).map(([,e])=>e)).sort((a,b)=>b.timestamp-a.timestamp||b.log_index-a.log_index);
}
// A pool holding a treasury LP position is shared custody, not an owned wallet.
// Separate direct wallet/pool interactions for review rather than claiming they are internal capital.
function classifyProtocolFlowRows(report,rows){
    const roles=walletRoleEvidence();
    const walletLabels=new Set(['DAO treasury','Operating wallet']), poolTokens=new Set(), managerTokens=new Set(), custodyContracts=new Set(), walletTx=new Map();
    for(const a of arr(data?.aggregates?.address_aliases?.rows)){
        const address=addressKey(a.address),roles=arr(a.roles).length?a.roles:[a];
        if(address&&roles.some(r=>['staking','legacy_staking'].includes(r.category)&&r.attribution==='configured'))custodyContracts.add(a.chain+'/'+address);
    }
    for(const p of arr(data?.dex_positions)){
        const pool=addressKey(p.pool),manager=addressKey(p.manager);if(!pool)continue;
        for(const t of arr(p.tokens)){const token=addressKey(t.token);if(token){poolTokens.add([p.chain,pool,token].join('/'));if(manager)managerTokens.add([p.chain,manager,token].join('/'));}}
    }
    const external=r=>['Inflow','Outflow'].includes(r.scope), walletSide=r=>walletLabels.has(r.source)?r.from:walletLabels.has(r.recipient)?r.to:null;
    for(const r of rows){const wallet=walletSide(r);if(!wallet)continue;const k=[r.chain,r.transaction,wallet].join('/');if(!walletTx.has(k))walletTx.set(k,[]);walletTx.get(k).push(r);}
    const exchanges=new Set(),liquidityEvidence=new Set(),exchangeReview=new Set();
    for(const e of arr(report?.wallet_exchange_candidates)){
        const tx=String(e.transaction||'').toLowerCase(),wallet=addressKey(e.wallet);if(!wallet||!/^0x[0-9a-f]{64}$/.test(tx))continue;
        const knownLeg=t=>walletKnownToken({chain:e.chain,token:t.token})&&/^\d+$/.test(String(t.raw))&&BigInt(t.raw)>0n;
        const incoming=arr(e.incoming).some(knownLeg),outgoing=arr(e.outgoing).some(knownLeg);
        // A spam-only counter leg is not evidence of an exchange. One-sided supported
        // legs require retained receipt evidence; review is not verified attribution.
        if(incoming&&outgoing||(incoming||outgoing)&&arr(e.swap_events).some(l=>['swap','router','liquidity'].includes(l.category)))exchangeReview.add([e.chain,tx,wallet].join('/'));
        for(const log of arr(e.swap_events)){const emitter=addressKey(log.emitter);if(emitter&&log.category==='liquidity'&&/^0x[0-9a-f]{64}$/i.test(log.receipt_block_hash||''))liquidityEvidence.add([e.chain,tx,wallet,emitter].join('/'));}
    }
    for(const e of supportedWalletExchanges(report?.wallet_exchange_candidates).filter(r=>r.verified)){
        const k=[e.chain,String(e.transaction).toLowerCase(),addressKey(e.wallet)].join('/'),legs=walletTx.get(k)||[];
        if(!legs.length||legs.some(r=>!external(r)||!walletKnownToken(r)))continue;
        // Match gross retained wallet legs to the receipt's two net legs. Do not verify unrelated
        // same-transaction transfers, incomplete evidence or a conflicting amount.
        const expected=new Map();for(const [side,sign] of [['incoming',1n],['outgoing',-1n]])for(const t of arr(e[side])){
            const token=addressKey(t.token);if(token&&/^\d+$/.test(String(t.raw)))expected.set(token,sign*BigInt(t.raw));
        }
        const actual=new Map(),directions=new Map();for(const r of legs){const sign=r.scope==='Inflow'?1n:-1n;actual.set(r.token,(actual.get(r.token)||0n)+sign*BigInt(r.raw));if(!directions.has(r.token))directions.set(r.token,new Set());directions.get(r.token).add(r.scope);}
        if(expected.size===2&&actual.size===2&&[...expected].every(([t,n])=>actual.get(t)===n&&directions.get(t)?.size===1))exchanges.add(k);
    }
    return rows.map(r=>{
        // Reclassify only retained logs, without widening the indexed wallet set.
        const fromRole=confirmedFlowRole(r.chain,r.from,roles),toRole=confirmedFlowRole(r.chain,r.to,roles);
        if(roles.length&&fromRole&&toRole&&fromRole!==toRole&&external(r))return {...r,source:fromRole,recipient:toRole,scope:'Confirmed-role wallet transfer'};
        if(!external(r))return r;const other=r.scope==='Outflow'?r.to:r.from;
        if(custodyContracts.has(r.chain+'/'+other))return {...r,scope:'Protocol custody interaction'};
        const wallet=walletSide(r);if(!wallet)return {...r,scope:'Contract counterparty transfer'};
        if(exchanges.has([r.chain,r.transaction,wallet].join('/')))return {...r,scope:'Verified wallet exchange'};
        if(poolTokens.has([r.chain,other,r.token].join('/'))||managerTokens.has([r.chain,other,r.token].join('/'))&&liquidityEvidence.has([r.chain,r.transaction,wallet,other].join('/')))return {...r,scope:'LP pool interaction'};
        if(exchangeReview.has([r.chain,r.transaction,wallet].join('/')))return {...r,scope:'Unresolved wallet exchange'};
        return r;
    });
}
// Observed boundary transfers: no internal hops, mint/burn, or double-counted logs.
function protocolFlowSummary(report,rows,sharedValue=null){
    const groups=new Map(),marks=sharedValue?null:protocolGnsDayMarks(report?.daily);
    const value=sharedValue||(r=>{const p=marks.get(JSON.stringify([r.day,r.chain,r.token])),n=num(signedWalletRawUnits(r.raw,r.decimals));return Number.isFinite(p)&&p>0&&n!==null&&Number.isFinite(p*n)?p*n:null;});
    const external=rows.filter(r=>['Inflow','Outflow'].includes(r.scope)),verified=external.filter(walletKnownToken);
    for(const r of verified){
        const k=r.chain+'/'+r.token;let g=groups.get(k);
        if(!g){g={chain:r.chain,token:r.token,decimals:new Set(),inRaw:0n,outRaw:0n,inUsd:0,outUsd:0,inCount:0,outCount:0,inPriced:0,outPriced:0};groups.set(k,g);}
        g.decimals.add(r.decimals);const side=r.scope==='Inflow'?'in':'out';g[side+'Raw']+=BigInt(r.raw);g[side+'Count']++;
        const v=value(r);if(v!==null){g[side+'Usd']+=v;g[side+'Priced']++;}
    }
    return {external,verified,unknown:external.filter(r=>!walletKnownToken(r)),internal:rows.filter(r=>!['Inflow','Outflow'].includes(r.scope)),value,groups:[...groups.values()].sort((a,b)=>String(walletKnownToken(a)).localeCompare(String(walletKnownToken(b)))||a.chain.localeCompare(b.chain))};
}
// Keep drill-down evidence derived from the exact filtered, deduplicated summary rows.
let protocolFlowDrills=new Map(), activeProtocolFlowDrill=null;
const FLOW_DRILL_PAGE_SIZE=100;
// Rank by gross observed USD within the asset and transaction (not across assets).
// Include all logs for selected transactions, not only the largest individual log.
const FLOW_IMPORTANT_USD=1000, FLOW_IMPORTANT_TOP=10;
function protocolFlowDrillRows(drill,direction='all',page=1,mode='all',today=new Date().toISOString().slice(0,10)){
    const eligible=drill.rows.filter(r=>direction==='all'||r.scope===direction);
    const txs=new Map();for(const r of eligible){let t=txs.get(r.transaction);if(!t){t={rows:[],gross:0,priced:0,timestamp:r.timestamp};txs.set(r.transaction,t);}t.rows.push(r);const v=drill.value(r);if(Number.isFinite(v)&&v>=0){t.gross+=v;t.priced++;}t.timestamp=Math.max(t.timestamp,r.timestamp);}
    const ranked=[...txs.entries()].filter(([,t])=>t.priced).sort((a,b)=>b[1].gross-a[1].gross||b[1].timestamp-a[1].timestamp||a[0].localeCompare(b[0]));
    const large=new Set(ranked.filter(([,t],i)=>i<FLOW_IMPORTANT_TOP||t.gross>=FLOW_IMPORTANT_USD).map(([id])=>id));
    const latest=eligible.reduce((d,r)=>r.day>d?r.day:d,'');
    const recentDay=eligible.some(r=>r.day===today)?today:latest;
    const important=new Set([...large,...eligible.filter(r=>r.day===recentDay).map(r=>r.transaction)]);
    let matching=eligible.filter(r=>mode==='today'?r.day===today:mode==='important'?important.has(r.transaction):true);
    const recent=(a,b)=>b.timestamp-a.timestamp||b.log_index-a.log_index||a.transaction.localeCompare(b.transaction);
    matching.sort(mode==='important'?(a,b)=>Number(large.has(b.transaction))-Number(large.has(a.transaction))||(txs.get(b.transaction).gross-txs.get(a.transaction).gross)||recent(a,b):recent);
    const pages=Math.max(1,Math.ceil(matching.length/FLOW_DRILL_PAGE_SIZE));
    const current=Math.min(pages,Math.max(1,Number.isInteger(page)?page:1));
    return {matching,rows:matching.slice((current-1)*FLOW_DRILL_PAGE_SIZE,current*FLOW_DRILL_PAGE_SIZE),current,pages,total:eligible.length,recentDay,today,large,transactionCount:new Set(matching.map(r=>r.transaction)).size};
}
function flowAssetContract(g,full=false,label=null){
    const token=addressKey(g.token);if(!token||!explorers[g.chain])return esc(label||g.token||'—');
    const text=full?token:label||token.slice(0,8)+'…'+token.slice(-4);
    return `<a href="${esc(explorers[g.chain]+'/address/'+token)}" target="_blank" rel="noopener noreferrer" title="${esc(token)}" aria-label="${esc(text+' contract '+token)}">${esc(text)} ↗</a><button type="button" class="copy-wallet-address" data-address="${esc(token)}" title="Copy asset contract ${esc(token)}" aria-label="Copy asset contract ${esc(token)}">⧉</button>`;
}
function flowAssetLabel(g){
    const symbol=displayTokenSymbol(walletKnownToken(g)),token=addressKey(g.token);
    const candidates=[...arr(data.chains).filter(r=>r.chain===g.chain).map(r=>r.token),...arr(data.wallet_tokens).filter(r=>r.chain===g.chain).map(r=>r.token),...arr(data.vaults).filter(r=>r.chain===g.chain).map(r=>r.asset),...arr(data.dex_positions).filter(r=>r.chain===g.chain).flatMap(r=>arr(r.tokens).map(t=>t.token)),'0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9'];
    const collision=token&&candidates.some(t=>addressKey(t)&&addressKey(t)!==token&&displayTokenSymbol(walletKnownToken({chain:g.chain,token:t}))===symbol);
    return collision?symbol+' · '+token.slice(0,8)+'…'+token.slice(-4):symbol;
}
function flowAssetCell(g){return `<span class="flow-asset-contract">${flowAssetContract(g,false,flowAssetLabel(g))}</span>`;}
function protocolFlowDrillButton(g,rows,value,period=null,activePeriod='all',kind='external'){
    const key=JSON.stringify(kind==='external'?[g.chain,g.token,period]:[g.chain,g.token,period,kind]);
    protocolFlowDrills.set(key,{group:g,period,rows,value,kind,symbol:displayTokenSymbol(walletKnownToken(g)),archive:dailyMovementMonth,from:dailyMovementFrom,to:dailyMovementTo,activePeriod});
    const count=kind.startsWith('recipient:')?new Set(rows.map(r=>r.transaction)).size:rows.length;
    return `<button type="button" class="flow-drill-button" data-flow-drill="${esc(key)}" aria-label="View ${rows.length} ${esc(walletKnownToken(g))} transfer logs on ${esc(chain(g.chain))}${period?' for '+esc(period):''}">Transactions (${fmt(count,0)})</button>`;
}
function protocolFlowDrillTable(drill,rows,selection=null){
    const addr=(r,a,label)=>link(explorers[r.chain]+'/address/'+a,label?label+' · '+a.slice(0,8)+'…'+a.slice(-4):a);
    const exact=r=>{const units=signedWalletRawUnits(r.raw,r.decimals);return units===null?esc(r.raw+' raw'):esc((units.includes('.')?units.replace(/0+$/,'').replace(/\.$/,''):units)+' '+drill.symbol);};
    return table(['time','Direction','Amount · exact','USD · day mark','From','To','Transaction','Log index'],rows,r=>[esc(new Date(r.timestamp*1000).toISOString().replace('T',' ').replace('.000Z',''))+(selection&&r.day===selection.today?' <span class="flow-today">Today</span>':''),`<span class="${r.scope==='Inflow'?'flow-in':'flow-out'}">${esc(r.scope)}</span>`,exact(r),usd(drill.value(r)),addr(r,r.from,r.source),addr(r,r.to,r.recipient),txLink(r.chain,r.transaction),esc(r.log_index)],'drill');
}
function renderProtocolFlowDrill(){
    const state=activeProtocolFlowDrill;if(!state)return;
    const d=state.drill,g=d.group,p=protocolFlowDrillRows(d,state.direction,state.page,state.mode);state.page=p.current;
    const valued=p.matching.map(r=>({side:r.scope,usd:d.value(r)})).filter(r=>r.usd!==null);
    const subtotal=side=>{const rs=valued.filter(r=>r.side===side);return rs.length?usd(rs.reduce((a,b)=>a+b.usd,0)):'—';};
    $('flowDrillStats').textContent=`${p.matching.length} of ${p.total} direction-matching logs · ${p.transactionCount} transactions · ${valued.length} priced · Filtered In ${subtotal('Inflow')} · Out ${subtotal('Outflow')}`;
    $('flowDrillRule').textContent=state.mode==='important'?`Largest ${FLOW_IMPORTANT_TOP} priced transactions and those with at least ${usd(FLOW_IMPORTANT_USD)} observed gross transfer value, plus ${p.recentDay===p.today?'today':p.recentDay?'latest retained day '+p.recentDay:'no retained dates'}. Largest first; all matching logs of selected transactions included.`:state.mode==='today'?`Today: ${p.today}. Only retained transfers within the original selection; no matching logs does not prove no activity.`:'All retained matching logs, newest first.';
    $('flowDrillTable').innerHTML=p.rows.length?protocolFlowDrillTable(d,p.rows,p):callout('No retained transfers match this view. Try All or change the direction or date selection.');
    $('flowDrillPage').textContent=`Page ${p.current} / ${p.pages} · ${p.matching.length?(p.current-1)*FLOW_DRILL_PAGE_SIZE+1:0}–${Math.min(p.current*FLOW_DRILL_PAGE_SIZE,p.matching.length)} of ${p.matching.length} logs`;
    $('flowDrillPrev').disabled=p.current===1;$('flowDrillNext').disabled=p.current===p.pages;
}
function openProtocolFlowDrill(key){
    const d=protocolFlowDrills.get(key);if(!d)return;
    activeProtocolFlowDrill={drill:d,direction:'all',mode:'important',page:1};
    if(d.rows.some(r=>r.scope==='Outflow'))activeProtocolFlowDrill.direction='Outflow';
    $('flowDrillTitle').textContent=chain(d.group.chain)+' · '+d.symbol+(d.kind==='exchange'?' verified exchange legs':d.kind==='review'?' unresolved exchange legs':d.kind?.startsWith('recipient:')?' recipient outflows':' external transactions');
    $('flowDrillScope').innerHTML=(d.kind==='exchange'?'Verified exchange wallet legs (excluded from external totals) · ':d.kind==='review'?'Unresolved exchange legs (excluded from external totals) · ':'External wallet transfers · ')+(d.kind?.startsWith('recipient:')?'Recipient: '+operationalRecipientAddress(d.group)+' · ':'')+'Asset contract: '+flowAssetContract(d.group,true)+' · '+esc((d.archive==='recent'?'Recent archive':d.archive)+(d.from?' · From '+d.from:'')+(d.to?' · To '+d.to:'')+(d.activePeriod!=='all'?' · Active period '+d.activePeriod:'')+(d.period?' · Bucket '+d.period:''));
    $('flowDrillDirection').value=activeProtocolFlowDrill.direction;$('flowDrillMode').value='important';renderProtocolFlowDrill();$('flowDrillDialog').showModal();
}
// Use only the already classified, deduplicated and date-filtered external rows.
// A recipient identity or current registry role is not evidence of payment purpose.
const RECIPIENT_REVIEW_LIMIT=50;
function operationalRecipientGroups(rows,value){
    const groups=new Map();
    for(const r of rows){
        if(r.scope!=='Outflow'||!walletKnownToken(r)||!addressKey(r.to))continue;
        const receiver=addressKey(r.to),key=JSON.stringify([r.chain,receiver,r.token]);
        let g=groups.get(key);
        if(!g){g={chain:r.chain,receiver,token:r.token,rows:[],raw:0n,decimals:new Set(),usd:0,priced:0};groups.set(key,g);}
        g.rows.push(r);g.raw+=BigInt(r.raw);g.decimals.add(r.decimals);
        const v=value(r);if(Number.isFinite(v)&&v>=0){g.usd+=v;g.priced++;}
    }
    for(const g of groups.values()){
        g.units=g.decimals.size===1?signedWalletRawUnits(String(g.raw),[...g.decimals][0]):null;
        if(g.units===null||!Number.isFinite(g.usd)){g.usd=0;g.priced=0;}
        g.alias=aliasFor(g.chain,g.receiver)||null;
    }
    return [...groups.values()].sort((a,b)=>Number(b.priced>0)-Number(a.priced>0)||b.usd-a.usd||b.rows.length-a.rows.length||a.chain.localeCompare(b.chain)||a.receiver.localeCompare(b.receiver)||a.token.localeCompare(b.token));
}
function operationalRecipientAddress(g){
    const a=g.receiver,label=confirmedRecipientRole(a)||historicalDevelopmentRole(a)||g.alias?.alias||a.slice(0,8)+'…'+a.slice(-4);
    return `<span class="flow-asset-contract">${explorers[g.chain]?link(explorers[g.chain]+'/address/'+a,label):esc(label)} <button type="button" class="copy-wallet-address" data-address="${esc(a)}" title="Copy recipient address" aria-label="Copy recipient address">⧉</button></span>`;
}
function operationalRecipientPanel(s,activePeriod){
    const groups=operationalRecipientGroups(s.verified,s.value);
    if(!groups.length)return '<p class="sub">No retained supported external outflows for recipient review.</p>';
    const recipients=new Set(groups.map(g=>g.chain+'/'+g.receiver)),logs=groups.reduce((n,g)=>n+g.rows.length,0),priced=groups.reduce((n,g)=>n+g.priced,0);
    const visible=groups.slice(0,RECIPIENT_REVIEW_LIMIT);
    return `<details class="holdings-detail" open><summary>Recipient review (${recipients.size})</summary><p class="sub">${fmt(priced,0)} / ${fmt(logs,0)} logs priced · ${visible.length} / ${groups.length} asset groups ${info('Ranked by retained day-mark USD subtotal; unpriced groups follow. Current registry labels and team-confirmed address roles (15 December 2026) do not establish historical ownership or payment purpose. No transfers here are verified expenses. This is a bounded review of the selected archive, not a complete recipient census.')}</p>`+
        table(['Network','Recipient','Asset','Outflow','USD','Priced logs','Transactions','Purpose'],visible,g=>[esc(chain(g.chain)),operationalRecipientAddress(g),flowAssetCell(g),g.units===null?'—':vaultAmount(g.units),g.priced?usd(g.usd)+(g.priced<g.rows.length?' · partial':''):'—',g.priced+' / '+g.rows.length,protocolFlowDrillButton(g,g.rows,g.units===null?()=>null:s.value,null,activePeriod,'recipient:'+g.receiver),'Unverified'])+
        (groups.length>visible.length?'<p class="sub">Additional groups remain in the asset transaction drill-downs. Narrow the date or network selection.</p>':'')+'</details>';
}
// Recurrence is an address/asset observation, never payroll or beneficial ownership evidence.
function recurringPaymentGroups(s){
    return operationalRecipientGroups(s.verified.filter(r=>BigInt(r.raw)>0n),s.value).map(g=>{
        const months=new Map();for(const r of g.rows){if(!/^\d{4}-\d{2}-\d{2}$/.test(r.day)||BigInt(r.raw)<=0n)continue;const month=r.day.slice(0,7);if(!months.has(month))months.set(month,[]);months.get(month).push(r);}
        return {...g,months:[...months].sort((a,b)=>a[0].localeCompare(b[0])),transactions:new Set(g.rows.map(r=>r.transaction)).size};
    }).filter(g=>g.months.length>=2&&g.transactions>=2&&g.units!==null);
}
// Target-relative discovery coverage is independent of payment evidence.
function developmentFeeCoverage(h,network='Polygon'){
    const c=h?.coverage,integer=Number.isSafeInteger;
    if(c?.status!=='observed')return callout(c?.status==='target_invalid'?network+' recovery target is invalid.':c?.status==='archive_unavailable'?network+' recovery archive unavailable.':network+' recovery coverage target not yet published.');
    if(![c.start,c.end,c.reviewed_blocks,c.requested_blocks].every(integer)||c.start<1||c.end<c.start||c.requested_blocks!==c.end-c.start+1||c.reviewed_blocks<0||c.reviewed_blocks>c.requested_blocks)return callout('Invalid '+network+' recovery coverage; percentage withheld.');
    const gap=c.next_gap,validGap=Array.isArray(gap)&&gap.length===2&&gap.every(integer)&&gap[0]>=c.start&&gap[1]>=gap[0]&&gap[1]<=c.end;
    if(c.reviewed_blocks===c.requested_blocks?gap!==null:(!validGap||gap[1]-gap[0]+1>c.requested_blocks-c.reviewed_blocks))return callout('Invalid '+network+' recovery coverage; percentage withheld.');
    const pct=c.reviewed_blocks/c.requested_blocks*100;
    return kpis(kpi('Discovery coverage',pct>0&&pct<0.0001?'<0.0001%':pct.toFixed(4)+'%',fmt(c.reviewed_blocks,0)+' / '+fmt(c.requested_blocks,0)+' blocks'))+'<details class="holdings-detail"><summary>RPC block range details</summary>'+kpis(kpi('Configured target',fmt(c.start,0)+' – '+fmt(c.end,0),'Inclusive '+network+' blocks'),kpi('Next gap',validGap?fmt(gap[0],0)+' – '+fmt(gap[1],0):'None','Retained windows at snapshot pin'))+'</details>'+'<p class="sub">Coverage is outgoing DAI discovery only, not payment completeness or verified contract operating bounds.</p>';
}
function arbitrumDevelopmentResearchPanel(){
    const storage='0xcfa6ebd475d89db04cad5a756fff1cb2bc5be33c',trading='0x2f67a8d26f370b922b31b199c7946c3ed53c10c6';
    return panel('Historical development fund · Arbitrum','Legacy contract identified · payment verification pending.',
        (a().arbitrum_development_fee_claims?.status==='observed'?callout('Arbitrum receipt candidates are displayed separately above. They do not establish complete payments or compensation.'):callout('Arbitrum development-fee coverage and amounts are unavailable; Polygon v5 rules do not establish Arbitrum payments.'))+
        kpis(kpi('Research start','31 Dec 2022','Reported Arbitrum launch'),kpi('Revenue reallocation','1 Oct 2023','Reported v6.4.1 release'),kpi('Reference block',fmt(72083792,0),'21 Mar 2023 · trading evidence'))+
        '<p class="sub">Historical storage: '+link('https://arbiscan.io/address/'+storage,'Arbitrum')+' · '+esc(storage)+'<br>Legacy trading: '+link('https://arbiscan.io/address/'+trading,'Arbitrum')+' · '+esc(trading)+'</p>'+
        '<p class="sub">Sources: '+link('https://arbiscan.io/tx/0x0f08c0cd69c7ef55cd19a611218736683f6ebd03744758dd43340ac81436d445','2023 legacy trading transaction')+' · '+link('https://www.arbiscan.io/token/0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1?a='+storage,'Legacy storage DAI history')+' · '+link('https://forum.arbitrum.foundation/t/gains-network-final-stip-round-1/17422','Launch statement')+' · '+link('https://medium.com/gains-network/gtrade-september-2023-recap-dbe361a7a1dd','v6.4.1 release recap')+'. Calendar dates are not verified upgrade blocks. Historical proxy, fee getters, recipients and receipt semantics still require verification; no payment total is inferred.</p>');
}
// A compact archive summary is separate from the capped receipt details.
function developmentMonthlySummary(h,rows,end){
    const fields=['development_dai_raw','governance_dai_raw'],months=new Map();
    for(const r of rows){const m=new Date(r.timestamp*1000).toISOString().slice(0,7);if(!months.has(m))months.set(m,{month:m,claims:0,development_dai_raw:0n,governance_dai_raw:0n});const v=months.get(m);v.claims++;for(const k of fields)v[k]+=BigInt(r[k]);}
    if(!Object.prototype.hasOwnProperty.call(h,'monthly_candidates'))return {months:[...months.values()],full:false};
    const summaries=h.monthly_candidates,seen=new Set();let count=0;
    if(!Array.isArray(summaries)||summaries.length>1200||!Number.isFinite(end))return null;
    for(const m of summaries){
        if(!m||typeof m.month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(m.month)||m.month>new Date(end*1000).toISOString().slice(0,7)||seen.has(m.month)||!Number.isSafeInteger(m.claims)||m.claims<1||m.claims>h.retained_candidates-count||!fields.every(k=>typeof m[k]==='string'&&/^\d{1,95}$/.test(m[k])&&BigInt(m[k])<=BigInt(m.claims)*(2n**256n-1n))||BigInt(m.development_dai_raw)<BigInt(m.claims))return null;
        count+=m.claims;seen.add(m.month);
        const detail=months.get(m.month),n=detail?.claims||0;
        if(n>m.claims||fields.some(k=>BigInt(m[k])<(detail?.[k]||0n)||(n===m.claims&&BigInt(m[k])!==(detail?.[k]||0n)))||BigInt(m.development_dai_raw)-(detail?.development_dai_raw||0n)<BigInt(m.claims-n))return null;
    }
    if(count!==h.retained_candidates||[...months.keys()].some(m=>!seen.has(m)))return null;
    return {months:summaries,full:true};
}
// Protocol-side DAI receipts, separate from ordinary wallet transfers and payroll.
// The index is a lead-discovery service, never an accounting denominator.
function developmentFeeIndexPanel(h,network){
    const q=h?.indexed_discovery,c=h?.coverage;
    if(q==null)return '';
    const integer=Number.isSafeInteger;
    if(q.schema!==1||c?.status!=='observed'||q.start!==c.start||q.end!==c.end||![q.start,q.end,q.next_block,q.requests,q.hints,q.pending,q.reviewed].every(integer)||q.start<1||q.end<q.start||q.next_block<q.start||q.next_block>q.end+1||[q.requests,q.hints,q.pending,q.reviewed].some(v=>v<0)||q.pending+q.reviewed!==q.hints)return callout('Invalid indexed discovery evidence; status withheld.');
    const pin=arr(data.chains).find(r=>r.chain===network);
    if(!integer(pin?.block)||q.next_block-1>pin.block)return callout('Indexed discovery exceeds snapshot pin; status withheld.');
    const traversed=q.next_block-q.start,requested=q.end-q.start+1;
    const o=q.outcomes, reasons={identity_mismatch:'Transaction identity mismatch',rpc_unavailable:'RPC unavailable',verification_budget:'Verification budget exceeded',evidence_conflict:'Conflicting evidence',verification_failed:'Other verification failure'};
    let outcome='';
    if(o!=null){
        const keys=['matched','reviewed_without_match','pending_unattempted','pending_retry','legacy_retry'];
        const good=keys.every(k=>integer(o[k])&&o[k]>=0)&&o.matched+o.reviewed_without_match===q.reviewed&&o.pending_unattempted+o.pending_retry===q.pending&&o.failures&&typeof o.failures==='object'&&!Array.isArray(o.failures)&&Object.entries(o.failures).every(([k,v])=>Object.hasOwn(reasons,k)&&integer(v)&&v>=0)&&Object.values(o.failures).reduce((a,v)=>a+v,0)+o.legacy_retry===o.pending_retry;
        outcome=good?kpis(kpi('Matched receipt candidates',fmt(o.matched,0),'Reviewed indexed hints with retained match'),kpi('Reviewed without match',fmt(o.reviewed_without_match,0),'Not proof of zero payment'),kpi('Awaiting first review',fmt(o.pending_unattempted,0)),kpi('Awaiting retry',fmt(o.pending_retry,0)))+(o.pending_retry?table(['Last verification obstacle','Pending hints'],[...Object.entries(o.failures).filter(([,v])=>v>0).map(([k,v])=>[reasons[k],fmt(v,0)]),...(o.legacy_retry?[["Older retry · reason not retained",fmt(o.legacy_retry,0)]]:[])],r=>r):'') : callout('Invalid hint outcome evidence; breakdown withheld.');
    }
    return kpis(kpi('Hint review progress',q.hints?(100*q.reviewed/q.hints).toFixed(2)+'%':'—',fmt(q.reviewed,0)+' / '+fmt(q.hints,0)+' hints reviewed · not matched payments'),kpi('Explorer range traversed',(100*traversed/requested).toFixed(4)+'%',fmt(traversed,0)+' / '+fmt(requested,0)+' blocks · not RPC coverage'),kpi('Pending hints',fmt(q.pending,0),'Awaiting independent review'))+'<details class="holdings-detail"><summary>Indexed claim discovery · '+fmt(q.hints,0)+' hints / '+fmt(q.pending,0)+' pending</summary>'+kpis(kpi('Claim call hints',fmt(q.hints,0),'Explorer or curated direct-call hints'),kpi('Reviewed hints',fmt(q.reviewed,0),'RPC-reviewed blocks · not matched payments'),kpi('Pending hints',fmt(q.pending,0),'Awaiting independent review'))+outcome+'<p class="sub">Explorer index traversal is separate from independently retained outgoing DAI scan coverage. Index results and curated imports may omit transactions. No payment or compensation is inferred from a hint.</p></details>';
}
function developmentFeeEvidence(network){
    const arb=network==='arbitrum',label=arb?'Arbitrum':'Polygon',h=arb?a().arbitrum_development_fee_claims:a().development_fee_claims,storage=arb?'0xcfa6ebd475d89db04cad5a756fff1cb2bc5be33c':'0xaee4d11a16b2bc65edd6416fb626eb404a6d65bd',asset=arb?'0xda10009cbd5d07dd0cecc66161fc93d7c9000da1':'0x8f3cf7ad23cd3cadbd9735aff958023239c6a063';
    const valid=h?.schema===1&&h.chain===network&&h.storage===storage&&h.asset===asset&&h.decimals===18&&h.status==='observed'&&Number.isSafeInteger(h.retained_candidates)&&h.retained_candidates>=0&&Number.isSafeInteger(h.scan_windows)&&h.scan_windows>0&&Array.isArray(h.rows)&&h.rows.length<=500&&h.rows.length===Math.min(h.retained_candidates,500);
    if(!valid)return {error:'Historical development fee evidence not yet available. No payment total established.'};
    const pin=arr(data.chains).find(r=>r.chain===network),end=Date.parse(data.observed_at)/1000,seen=new Set(),raw=x=>typeof x==='string'&&/^\d{1,78}$/.test(x)&&BigInt(x)<2n**256n;
    const rows=[];
    for(const r of h.rows){if(!r||!/^0x[0-9a-f]{64}$/.test(r.transaction)||!/^0x[0-9a-f]{64}$/.test(r.block_hash)||seen.has(r.transaction)||!Number.isSafeInteger(r.block)||r.block<1||!Number.isSafeInteger(pin?.block)||r.block>pin.block||!Number.isFinite(end)||!Number.isSafeInteger(r.timestamp)||r.timestamp<=0||r.timestamp>end||!raw(r.development_dai_raw)||BigInt(r.development_dai_raw)<=0n||!raw(r.governance_dai_raw))return {error:'Invalid or conflicting retained claim evidence; totals withheld.'};seen.add(r.transaction);rows.push(r);}
    const amount=(rs,k)=>rs.length?signedWalletRawUnits(rs.reduce((n,r)=>n+BigInt(r[k]),0n).toString(),18):null;
    const summary=developmentMonthlySummary(h,rows,end);
    if(!summary)return {error:'Invalid or conflicting retained monthly summary; totals withheld.'};
    return {h,rows,summary,amount};
}
// Recipient totals are a partition of the retained claims, not additional receipts.
function teamClaimRecipientEvidence(network){
    const e=developmentFeeEvidence(network);
    if(e.error||!e.summary.full||!Array.isArray(e.h.recipient_totals))return null;
    const rows=e.h.recipient_totals, count=e.h.retained_candidates, seen=new Set(), totals={development:0n,governance:0n},counts={development:0,governance:0}, byKey=new Map();
    for(const r of rows){
        if(!r||!Object.hasOwn(totals,r.role)||!(r.address===null||typeof r.address==='string'&&/^0x[0-9a-f]{40}$/i.test(r.address))||!Number.isSafeInteger(r.claims)||r.claims<1||r.claims>count-counts[r.role]||typeof r.dai_raw!=='string'||!/^\d{1,95}$/.test(r.dai_raw)||BigInt(r.dai_raw)>BigInt(r.claims)*(2n**256n-1n))return null;
        const address=r.address?.toLowerCase()??null,key=r.role+'/'+address;if(seen.has(key))return null;seen.add(key);counts[r.role]+=r.claims;totals[r.role]+=BigInt(r.dai_raw);byKey.set(key,{...r,address,network});
    }
    for(const role of ['development','governance'])if(counts[role]!==count||totals[role]!==e.summary.months.reduce((n,m)=>n+BigInt(m[role+'_dai_raw']),0n))return null;
    const detail=new Map();for(const r of e.rows)for(const role of ['development','governance']){const address=r[role+'_recipient']??null;if(address!==null&&(typeof address!=='string'||!/^0x[0-9a-f]{40}$/i.test(address)))return null;const key=role+'/'+(address?.toLowerCase()??null),v=detail.get(key)||[0,0n];v[0]++;v[1]+=BigInt(r[role+'_dai_raw']);detail.set(key,v);}
    for(const [key,[n,v]] of detail){const r=byKey.get(key);if(!r||r.claims<n||BigInt(r.dai_raw)<v||(r.claims===n&&BigInt(r.dai_raw)!==v))return null;}
    return [...byKey.values()];
}
const claimRoleLabels={operations:'Operating wallet',current_governance:'Current governance wallet',historical_governance:'Historical governance wallet',liquidity:'Protocol-owned liquidity wallet',other_identified:'Other identified recipient',unattributed:'Unattributed legacy receipt'};
function claimRecipientRole(address){
    if(address===null||address===undefined)return 'unattributed';
    const r=walletRoleEvidence().find(r=>r.address===address&&r.attribution==='team_confirmed_role');
    return Object.keys(claimRoleLabels).find(k=>claimRoleLabels[k]===r?.role)||'other_identified';
}
function claimRolePairEvidence(network){
    const e=developmentFeeEvidence(network),p=e.h?.recipient_role_pairs,totals=teamClaimRecipientEvidence(network);
    if(!walletRoleEvidence().length||e.error||!totals||p?.schema!==1||Date.parse(p.role_reference_at)!==Date.parse('2026-12-15T13:09:00+02:00')||!Array.isArray(p.rows)||p.rows.length>36)return null;
    const expected=new Map(),actual=new Map(),pairs=new Map(),detail=new Map();
    const add=(m,key,count,raw)=>{const a=m.get(key)||[0,0n];a[0]+=count;a[1]+=BigInt(raw);m.set(key,a);};
    const equal=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1];
    for(const r of totals)add(expected,r.role+'/'+claimRecipientRole(r.address),r.claims,r.dai_raw);
    let count=0;
    for(const r of p.rows){
        if(!r||!Object.hasOwn(claimRoleLabels,r.development_role)||!Object.hasOwn(claimRoleLabels,r.governance_role)||!Number.isSafeInteger(r.claims)||r.claims<1||r.claims>e.h.retained_candidates-count||!['development','governance'].every(k=>typeof r[k+'_dai_raw']==='string'&&/^\d{1,95}$/.test(r[k+'_dai_raw'])&&BigInt(r[k+'_dai_raw'])<=BigInt(r.claims)*(2n**256n-1n))||BigInt(r.development_dai_raw)<BigInt(r.claims))return null;
        if((r.development_role==='unattributed')!==(r.governance_role==='unattributed'))return null;
        const key=r.development_role+'/'+r.governance_role;if(pairs.has(key))return null;pairs.set(key,r);count+=r.claims;
        for(const leg of ['development','governance'])add(actual,leg+'/'+r[leg+'_role'],r.claims,r[leg+'_dai_raw']);
    }
    if(count!==e.h.retained_candidates||expected.size!==actual.size||[...expected].some(([k,v])=>!equal(v,actual.get(k))))return null;
    for(const r of e.rows){const key=claimRecipientRole(r.development_recipient?.toLowerCase()??null)+'/'+claimRecipientRole(r.governance_recipient?.toLowerCase()??null);const v=detail.get(key)||[0,0n,0n];v[0]++;v[1]+=BigInt(r.development_dai_raw);v[2]+=BigInt(r.governance_dai_raw);detail.set(key,v);}
    for(const [key,[n,d,g]] of detail){const r=pairs.get(key);if(!r||r.claims<n||BigInt(r.development_dai_raw)<d||BigInt(r.governance_dai_raw)<g||(r.claims===n&&(BigInt(r.development_dai_raw)!==d||BigInt(r.governance_dai_raw)!==g)))return null;}
    return p.rows;
}
function claimRolePairsPanel(){
    if(!walletRoleEvidence().length)return '';
    const networks=['polygon','arbitrum'].filter(n=>selectedChain==='all'||selectedChain===n),results=networks.map(n=>({network:n,rows:claimRolePairEvidence(n)}));
    return panel('Development / governance claim connections','Two payment legs of the same retained legacy claim. Address roles refer to the 15 December 2026 confirmation, not necessarily the historical date.',results.map(({network,rows})=>'<p class="sub">'+esc(chain(network))+' · '+esc(rows===null?'Unavailable / unreconciled':rows.length?'All retained claims partitioned':'No retained claims in observed archive')+'</p>').join('')+table(['Network','Development recipient role','Governance recipient role','Claims','Development DAI','Governance DAI'],results.flatMap(({network,rows})=>(rows||[]).map(r=>({...r,network}))),r=>[esc(chain(r.network)),esc(claimRoleLabels[r.development_role]),esc(claimRoleLabels[r.governance_role]),fmt(r.claims,0),vaultAmount(signedWalletRawUnits(r.development_dai_raw,18),'DAI'),vaultAmount(signedWalletRawUnits(r.governance_dai_raw,18),'DAI')])+'<p class="sub">Same-claim co-receipts, not direct wallet transfers. Other identified recipients are grouped without personal attribution. Never add these amounts to the original claim totals; no compensation or complete historical coverage established. Direct transfers require the separate wallet archive.</p>');
}
function teamClaimRecipientsPanel(){
    const networks=['polygon','arbitrum'].filter(n=>selectedChain==='all'||selectedChain===n), results=networks.map(n=>({network:n,rows:teamClaimRecipientEvidence(n)})), rows=results.flatMap(r=>r.rows||[]);
    const label=r=>receiptRecipientAttribution(r.address);
    const subtotal=(role,filter)=>{const a=rows.filter(r=>r.role===role&&filter(r));return a.length?signedWalletRawUnits(a.reduce((n,r)=>n+BigInt(r.dai_raw),0n).toString(),18):null;};
    const coverage=results.flatMap(({network,rows})=>['development','governance'].map(role=>{
        if(!rows)return {network,role,known:null,total:null,knownRaw:null,unknownRaw:null};
        const legs=rows.filter(r=>r.role===role), known=legs.filter(r=>r.address!==null), unknown=legs.filter(r=>r.address===null);
        const raw=rs=>rs.reduce((n,r)=>n+BigInt(r.dai_raw),0n),knownValue=raw(known),unknownValue=raw(unknown),totalValue=knownValue+unknownValue;
        const amount=v=>signedWalletRawUnits(v.toString(),18);
        return {network,role,known:known.reduce((n,r)=>n+r.claims,0),total:legs.reduce((n,r)=>n+r.claims,0),knownRaw:amount(knownValue),unknownRaw:amount(unknownValue),valuePct:totalValue>0n?Number((knownValue*10000n+totalValue/2n)/totalValue)/100:null};
    }));
    const coverageTable=table(['Network','Fund role','Identified claims','Pending claims','Identified DAI','Unattributed DAI','DAI identified'],coverage,r=>[esc(chain(r.network)),esc(r.role),r.total===null?'—':fmt(r.known,0)+' / '+fmt(r.total,0),r.total===null?'—':fmt(r.total-r.known,0),vaultAmount(r.knownRaw,'DAI'),vaultAmount(r.unknownRaw,'DAI'),pct(r.valuePct)]);
    return panel('Development and governance fund recipients','All retained matched claims by chain and recipient, where published. These are fund receipts, not verified salaries or personal compensation. Current team-confirmed roles do not establish the historical role at receipt time.',
        kpis(tokenKpi('Historical development receipts',subtotal('development',()=>true),'Retained matched claims'),tokenKpi('Historical governance receipts',subtotal('governance',()=>true),'Separate retained claim legs'))+historicalDevelopmentRolePanel()+
        kpis(tokenKpi('Seb-associated development DAI',subtotal('development',r=>r.address===SEB_ASSOCIATED_ADDRESS),'Retained receipts only'),tokenKpi('Other identified development DAI',subtotal('development',r=>r.address!==null&&r.address!==SEB_ASSOCIATED_ADDRESS),'Not verified former-team compensation'),tokenKpi('Unattributed development DAI',subtotal('development',r=>r.address===null),'Legacy claims pending recipient recovery'))+
        '<h3>Recipient identification coverage</h3>'+coverageTable+'<p class="sub">Coverage applies only to retained matched claims; it does not establish full historical scan coverage or personal ownership. Pending claims lack recipient evidence, not necessarily funds. The hourly recipient recovery (monitor 0.7.494+) retries retained candidates; current progress is derived from these reconciled rows.</p>'+
        results.map(r=>'<p class="sub">'+esc(chain(r.network))+' · '+esc(r.rows?'Recipient summary reconciled':'Recipient summary unavailable or inconsistent')+'</p>').join('')+
        table(['Network','Fund role','Recipient wallet','Attribution','Claims','DAI received'],rows,r=>[esc(chain(r.network)),esc(r.role),r.address?addressLink(r.network,r.address,r.address):'—',esc(label(r)),fmt(r.claims,0),vaultAmount(signedWalletRawUnits(r.dai_raw,18),'DAI')])+'<p class="sub">Governance and development legs are separate. No downstream transfer or compensation is counted here. Missing recipient summaries do not establish zero receipts.</p>');
}
// Full retained monthly partition, independently reconciled against both summary axes.
function fullTeamMonthlyReceiptRows(e,network){
    const totals=teamClaimRecipientEvidence(network), raw=e.h?.recipient_monthly;
    if(!totals||!e.summary.full||!Array.isArray(raw))return null;
    const months=new Map(e.summary.months.map(m=>[m.month,m])), byMonth=new Map(), byWallet=new Map(), seen=new Set(), out=[];
    const add=(map,key,n,v)=>{const a=map.get(key)||[0,0n];a[0]+=n;a[1]+=v;map.set(key,a);};
    for(const r of raw){
        if(!r||!months.has(r.month)||!['development','governance'].includes(r.role)||!(r.address===null||typeof r.address==='string'&&/^0x[0-9a-f]{40}$/i.test(r.address))||!Number.isSafeInteger(r.claims)||r.claims<1||r.claims>e.h.retained_candidates||typeof r.dai_raw!=='string'||!/^\d{1,95}$/.test(r.dai_raw)||BigInt(r.dai_raw)>BigInt(r.claims)*(2n**256n-1n))return null;
        const wallet=r.address?.toLowerCase()??null,key=[r.month,r.role,wallet].join('/'),v=BigInt(r.dai_raw);
        if(seen.has(key))return null;seen.add(key);add(byMonth,r.month+'/'+r.role,r.claims,v);add(byWallet,r.role+'/'+wallet,r.claims,v);out.push({network,month:r.month,role:r.role,wallet,claims:r.claims,raw:v});
    }
    const matches=(a,n,v)=>!!a&&a[0]===n&&a[1]===BigInt(v);
    for(const [m,r] of months)for(const role of ['development','governance'])if(!matches(byMonth.get(m+'/'+role),r.claims,r[role+'_dai_raw']))return null;
    for(const r of totals)if(!matches(byWallet.get(r.role+'/'+r.address),r.claims,r.dai_raw))return null;
    if(byWallet.size!==totals.length)return null;
    const lookup=new Map(out.map(r=>[[r.month,r.role,r.wallet].join('/'),r]));
    for(const r of teamMonthlyReceiptRows({...e,h:{...e.h,recipient_monthly:undefined}},network)||[]){const x=lookup.get([r.month,r.role,r.wallet].join('/'));if(!x||x.claims<r.claims||x.raw<r.raw||(x.claims===r.claims&&x.raw!==r.raw))return null;}
    return out.sort((a,b)=>b.month.localeCompare(a.month)||a.role.localeCompare(b.role)||String(a.wallet).localeCompare(String(b.wallet)));
}
// Older snapshots have bounded transaction detail only.
function teamMonthlyReceiptRows(e,network){
    if(e.error||!Array.isArray(e.rows))return [];
    if(e.h?.recipient_monthly!==undefined)return fullTeamMonthlyReceiptRows(e,network);
    const groups=new Map();
    for(const r of e.rows)for(const role of ['development','governance']){
        const address=r[role+'_recipient']??null;
        if(address!==null&&(typeof address!=='string'||!/^0x[0-9a-f]{40}$/i.test(address)))return null;
        const wallet=address?.toLowerCase()??null,month=new Date(r.timestamp*1000).toISOString().slice(0,7),key=[month,role,wallet].join('/');
        const g=groups.get(key)||{network,month,role,wallet,claims:0,raw:0n};g.claims++;g.raw+=BigInt(r[role+'_dai_raw']);groups.set(key,g);
    }
    return [...groups.values()].sort((a,b)=>b.month.localeCompare(a.month)||a.role.localeCompare(b.role)||String(a.wallet).localeCompare(String(b.wallet)));
}
function teamMonthlyReceiptPanel(){
    const sources=['polygon','arbitrum'].filter(n=>selectedChain==='all'||selectedChain===n).map(n=>({n,e:developmentFeeEvidence(n)}));
    const groups=sources.map(({n,e})=>({n,e,rows:teamMonthlyReceiptRows(e,n)}));
    const rows=groups.flatMap(g=>g.rows||[]).sort((a,b)=>b.month.localeCompare(a.month));
    return panel('Monthly fund receipts by wallet','All retained claims when the monthly partition reconciles; otherwise older snapshots show published transaction details only. Not verified payroll. Current team-confirmed address roles do not establish historical roles. Missing months are not zero.',groups.map(({n,e,rows})=>'<p class="sub">'+esc(chain(n)+' · '+(e.error||rows===null?'Unavailable / invalid evidence':e.h.recipient_monthly!==undefined?'All retained claims · reconciled monthly partition':e.rows.length+' / '+e.h.retained_candidates+' retained claim details'))+'</p>').join('')+table(['Month','Network','Fund role','Recipient','Attribution','Claims','DAI'],rows,r=>[esc(r.month),esc(chain(r.network)),esc(r.role),r.wallet?addressLink(r.network,r.wallet,r.wallet):'—',esc(receiptRecipientAttribution(r.wallet)),fmt(r.claims,0),vaultAmount(signedWalletRawUnits(r.raw.toString(),18),'DAI')]));
}
function developmentFeeCombinedPanel(){
    const sources=['polygon','arbitrum'].map(network=>({network,...developmentFeeEvidence(network)}));
    const available=sources.filter(r=>!r.error), counted=available.filter(r=>r.summary.months.length>0);
    const fields=['development_dai_raw','governance_dai_raw'];
    const sum=(rs,k)=>rs.length?signedWalletRawUnits(rs.reduce((n,r)=>n+BigInt(r[k]),0n).toString(),18):null;
    const months=counted.flatMap(r=>r.summary.months);
    const scope=counted.length+' / 2 networks with retained receipt candidates';
    const tableRows=sources.map(r=>({network:r.network,claims:r.error?null:r.summary.months.reduce((n,m)=>n+m.claims,0),dev:r.error?null:sum(r.summary.months,fields[0]),gov:r.error?null:sum(r.summary.months,fields[1]),scope:r.error?'Unavailable':r.summary.full?'All retained candidates':'Published details only',months:r.error?null:r.summary.months.map(m=>m.month).sort()}));
    return panel('Historical development receipts · combined','Exact native DAI claim candidates from distinct chain/contract scopes. Governance receipts are a separate leg; not compensation, USD or complete lifetime payments.',kpis(tokenKpi('Development DAI · observed subtotal',sum(months,fields[0]),scope),tokenKpi('Governance DAI · separate subtotal',sum(months,fields[1]),scope),kpi('Receipt candidates',months.length?fmt(months.reduce((n,m)=>n+m.claims,0),0):'—',available.length+' / 2 valid network summaries'))+table(['Network','Claims','Development DAI','Governance DAI','Observed months','Scope'],tableRows,r=>[esc(chain(r.network)),fmt(r.claims,0),vaultAmount(r.dev,'DAI'),vaultAmount(r.gov,'DAI'),r.months?.length?esc(r.months[0]+' – '+r.months.at(-1)+' ('+r.months.length+' months)'):'—',esc(r.scope)])+'<p class="sub">Missing networks are excluded, never treated as zero. The subtotal is not a completeness or economic allocation estimate. Historical source and deployed semantics remain unverified.</p>');
}
function developmentReceiptGapRanges(months){
    const index=m=>Number(m.slice(0,4))*12+Number(m.slice(5,7))-1;
    const label=n=>String(Math.floor(n/12)).padStart(4,'0')+'-'+String(n%12+1).padStart(2,'0');
    const sorted=[...new Set(months.map(m=>index(m.month)))].sort((a,b)=>a-b),gaps=[];
    for(let i=1;i<sorted.length;i++)if(sorted[i]-sorted[i-1]>1)gaps.push({first:label(sorted[i-1]+1),last:label(sorted[i]-1),count:sorted[i]-sorted[i-1]-1});
    return gaps;
}
function developmentReceiptMonths(months){
    const sorted=[...months].sort((a,b)=>a.month.localeCompare(b.month));
    if(!sorted.length)return {observed:0,expected:0,first:null,last:null};
    const index=m=>Number(m.slice(0,4))*12+Number(m.slice(5,7));
    return {observed:sorted.length,expected:index(sorted.at(-1).month)-index(sorted[0].month)+1,first:sorted[0].month,last:sorted.at(-1).month};
}
function developmentReceiptChart(months,amount){
    const sorted=[...months].sort((a,b)=>a.month.localeCompare(b.month));
    if(!sorted.length)return '';
    const values=sorted.map(m=>({source:m,month:m.month,dev:Number(amount([m],'development_dai_raw')),gov:Number(amount([m],'governance_dai_raw'))}));
    const max=Math.max(1,...values.flatMap(r=>[r.dev,r.gov]));
    const bars=values.map(r=>'<tr><td>'+esc(r.month)+'</td>'+['dev','gov'].map(k=>'<td><div class="dev-receipt-bar" style="width:'+Math.max(0,Math.min(100,r[k]/max*100)).toFixed(3)+'%" aria-hidden="true"></div>'+vaultAmount(amount([r.source],k==='dev'?'development_dai_raw':'governance_dai_raw'),'DAI')+'</td>').join('')+'</tr>').join('');
    return '<details class="holdings-detail"><summary>Monthly receipt chart</summary><p class="sub">Common linear scale in DAI. Only months with retained claims; other months unknown.</p><div class="tablewrap"><table><thead><tr><th>Month</th><th>Development DAI</th><th>Governance DAI</th></tr></thead><tbody>'+bars+'</tbody></table></div></details>';
}
// Require exact reconciliation of daily candidates against the full monthly summary.
function developmentDailyHistory(evidence,end){
    const {h,summary}=evidence;
    if(!summary.full||!Array.isArray(h.daily_candidates)||h.daily_candidates.length>36600)return null;
    const seen=new Set(), months=new Map(),rows=[];
    for(const r of h.daily_candidates){
        if(!r||typeof r.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(r.day)||!Number.isFinite(Date.parse(r.day))||new Date(r.day).toISOString().slice(0,10)!==r.day||Date.parse(r.day)/1000>end||seen.has(r.day)||!Number.isSafeInteger(r.claims)||r.claims<1||!['development_dai_raw','governance_dai_raw'].every(k=>typeof r[k]==='string'&&/^\d{1,100}$/.test(r[k])))return null;
        seen.add(r.day);const m=r.day.slice(0,7),v=months.get(m)||[0,0n,0n];v[0]+=r.claims;v[1]+=BigInt(r.development_dai_raw);v[2]+=BigInt(r.governance_dai_raw);months.set(m,v);rows.push(r);
    }
    if(months.size!==summary.months.length||summary.months.some(m=>{const v=months.get(m.month);return !v||v[0]!==m.claims||v[1]!==BigInt(m.development_dai_raw)||v[2]!==BigInt(m.governance_dai_raw);}))return null;
    let total=0n;return rows.sort((a,b)=>a.day.localeCompare(b.day)).map(r=>({...r,cumulative_raw:(total+=BigInt(r.development_dai_raw)).toString()}));
}
function developmentDailyPanel(evidence){
    const rows=developmentDailyHistory(evidence,Date.parse(data.observed_at)/1000);
    if(!rows)return callout('Daily retained claim history unavailable or unreconciled. Monthly evidence remains separate.');
    if(!rows.length)return '';
    const plots=chartGroup(chart('Daily observed development claims',rows,r=>signedWalletRawUnits(r.development_dai_raw,18),n=>fmt(n,2)+' DAI'),chart('Cumulative observed development claims',rows,r=>signedWalletRawUnits(r.cumulative_raw,18),n=>fmt(n,2)+' DAI'));
    return '<details class="holdings-detail"><summary>Daily &amp; cumulative development claims · '+fmt(rows.length,0)+' observed days</summary><p class="sub">UTC accounting days; cumulative observed DAI since first retained claim, not lifetime expenditure. Missing days are unknown.</p>'+plots+table(['Day','Claims','Development DAI','Cumulative DAI'],[...rows].reverse(),r=>[esc(r.day),fmt(r.claims,0),vaultAmount(signedWalletRawUnits(r.development_dai_raw,18),'DAI'),vaultAmount(signedWalletRawUnits(r.cumulative_raw,18),'DAI')])+'</details>';
}
function developmentFeeClaimsPanel(network='polygon'){
    const arb=network==='arbitrum',label=arb?'Arbitrum':'Polygon',h=arb?a().arbitrum_development_fee_claims:a().development_fee_claims,storage=arb?'0xcfa6ebd475d89db04cad5a756fff1cb2bc5be33c':'0xaee4d11a16b2bc65edd6416fb626eb404a6d65bd',asset=arb?'0xda10009cbd5d07dd0cecc66161fc93d7c9000da1':'0x8f3cf7ad23cd3cadbd9735aff958023239c6a063';
    const sources=developmentFeeCoverage(h,label)+developmentFeeIndexPanel(h,network)+'<p class="sub">'+(arb?link('https://arbiscan.io/token/'+asset+'?a='+storage,'Legacy storage DAI transfers'):link('https://github.com/GainsNetwork/gTrade-v5/blob/master/contracts/GFarmTradingStorageV5.sol','Historical v5 source'))+' · '+addressLink(network,storage,arb?'Arbitrum legacy trading storage':'Polygon v5 trading storage')+'</p>';
    const title='Historical development fund · '+(arb?'Arbitrum legacy':'Polygon v5');
    const scope=(arb?'Stable proxy implementation checked at adjacent block pins. Arbitrum deployed fee semantics unverified. ':'')+'Direct claimFees DAI candidates with matching historical counters and receipts. Source/deployed bytecode equivalence is unverified. Not salary or personal income; other versions, token mints and internal calls excluded.';
    const evidence=developmentFeeEvidence(network);
    if(evidence.error)return panel(title,scope,sources+callout(evidence.error));
    const {rows,summary,amount}=evidence;
    const months=summary.months,scopeLabel=summary.full?'All retained candidates at snapshot pin':'Published candidates only';
    const totals=kpis(tokenKpi('Development fund · observed DAI',amount(months,'development_dai_raw'),scopeLabel),tokenKpi('Governance fund · observed DAI',amount(months,'governance_dai_raw'),scopeLabel+' · separate claim leg'),kpi('Claim candidates',fmt(rows.length,0)+' / '+fmt(h.retained_candidates,0),'Published details / retained'),kpi('Reviewed scan windows',fmt(h.scan_windows,0),'May overlap; not complete coverage'));
    const span=developmentReceiptMonths(months),gaps=developmentReceiptGapRanges(months);
    const gapNote=gaps.length?'<details class="holdings-detail"><summary>Months without retained claims · '+fmt(gaps.reduce((n,g)=>n+g.count,0),0)+'</summary>'+table(['First month','Last month','Months'],gaps,g=>[esc(g.first),esc(g.last),fmt(g.count,0)])+'<p class="sub">Within first and last observed months only. Missing receipt evidence does not establish zero payments.</p></details>':'';
    const spanNote=span.observed?kpis(kpi('Observed receipt period',span.first+' – '+span.last,'First and last retained receipt months'),kpi('Months with receipts',fmt(span.observed,0)+' / '+fmt(span.expected,0),'Within observed span only; other months unknown')):'';
    return panel(title,scope,totals+spanNote+gapNote+sources+developmentReceiptChart(months,amount)+developmentDailyPanel(evidence)+(rows.length?table(['Month','Claims','Development DAI','Governance DAI'],[...months].sort((a,b)=>b.month.localeCompare(a.month)),m=>[esc(m.month),fmt(m.claims,0),vaultAmount(amount([m],'development_dai_raw'),'DAI'),vaultAmount(amount([m],'governance_dai_raw'),'DAI')])+'<details class="holdings-detail"><summary>Receipt evidence</summary>'+table(['Date','Block','Development DAI','Governance DAI','Transaction'],rows,r=>[esc(new Date(r.timestamp*1000).toISOString().slice(0,10)),fmt(r.block,0),vaultAmount(amount([r],'development_dai_raw'),'DAI'),vaultAmount(amount([r],'governance_dai_raw'),'DAI'),txLink(network,r.transaction)])+'</details>':callout('No matching claims retained in reviewed windows. Missing evidence is not zero compensation.'))+'<p class="sub">'+(rows.length<h.retained_candidates?(summary.full?'Receipt details are limited to the latest 500; monthly totals include all retained candidates. ':'Only the latest 500 retained candidates are published; totals cover those details only. '):'')+'Native DAI amounts only; no assumed USD conversion. Historical anchors checked at scan time, not revalidated during publication. These records are independent of the recurring wallet transfer review below.</p>');
}
// Receipt-matched sends and historical wallet ledgers are evidence of funding movements,
// never evidence of severance purpose or beneficial ownership. The June date is a
// research-window start, not a verified handover or payment date.
const OC_TEAM_REVIEW_START='2026-06-01';
function ocTeamFundingEvidence(history,report,vaults,observedAt,chainFilter='all',include=()=>true,flows=[]){
    const end=Date.parse(observedAt)/1000, vaultMap=new Map(), duplicateVaults=new Set();
    const key=(...v)=>v.join('/'), logKey=r=>key(r.chain,r.transaction,r.log_index), hex=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/i.test(v)?v.toLowerCase():null;
    for(const v of arr(vaults)){
        const address=addressKey(v.contract),token=addressKey(v.asset),k=key(v.chain,address);
        if(!address||!token||!Number.isInteger(v.asset_decimals)||v.asset_decimals<0||v.asset_decimals>36)continue;
        if(vaultMap.has(k))duplicateVaults.add(k);else vaultMap.set(k,{v,token});
    }
    const validRaw=r=>typeof r==='string'&&/^[1-9][0-9]{0,77}$/.test(r)&&BigInt(r)<2n**256n;
    const index=n=>Number.isSafeInteger(n)&&n>=0;
    const normalize=(r,receipt)=>{
        const from=addressKey(receipt?r.address:r.from),to=addressKey(receipt?r.recipient:r.to),token=addressKey(receipt?r.asset:r.token),transaction=hex(r.transaction),raw=receipt?r.assets_raw:r.raw,log_index=receipt?r.transfer_log_index:r.log_index;
        if(!from||!to||from===to||!token||!transaction||!validRaw(raw)||!index(log_index)||!index(r.block)||!index(r.timestamp)||r.timestamp<=0||!Number.isFinite(end)||r.timestamp>end||!explorers[r.chain])return null;
        if(chainFilter!=='all'&&r.chain!==chainFilter)return null;
        const day=new Date(r.timestamp*1000).toISOString().slice(0,10);
        if(day<OC_TEAM_REVIEW_START||r.day!==day||!include({...r,day}))return null;
        const k=key(r.chain,from),v=vaultMap.get(k);
        if(!v||duplicateVaults.has(k)||v.token!==token||(!receipt&&r.decimals!==v.v.asset_decimals))return null;
        const role=!receipt&&['treasury','operating'].includes(r.role)&&addressKey(r.wallet)===to&&addressKey(r.vault_source_address)===from&&r.vault_source_basis==='Pinned underlying identity in both snapshots; direct transfer only'?r.role:null;
        return {chain:r.chain,from,to,token,transaction,raw,log_index,block:r.block,timestamp:r.timestamp,day,decimals:v.v.asset_decimals,vault:v.v,receipt,role};
    };
    const logs=new Map(),conflicts=new Set();
    const add=r=>{
        if(!r)return;const k=logKey(r),old=logs.get(k);
        if(old&&['from','to','token','raw','block','timestamp','decimals'].some(f=>old[f]!==r[f])||old?.role&&r.role&&old.role!==r.role){conflicts.add(k);return;}
        if(old){old.receipt=old.receipt||r.receipt;old.role=old.role||r.role;}else logs.set(k,r);
    };
    for(const r of arr(history?.transactions))add(normalize(r,true));
    for(const r of arr(report?.events))if(r.kind==='transfer')add(normalize(r,false));
    const rows=[...logs].filter(([k,r])=>!conflicts.has(k)&&(r.receipt||r.role)).map(([,r])=>r).sort((a,b)=>b.timestamp-a.timestamp||b.log_index-a.log_index);
    const groups=new Map(),wallets=new Map();
    for(const r of rows){
        const k=key(r.chain,r.token,r.from,r.to),g=groups.get(k)||{...r,total:0n,matched:0n,ledgerOnly:0n,both:0n,count:0};
        g.total+=BigInt(r.raw);g.count++;if(r.receipt)g.matched+=BigInt(r.raw);else g.ledgerOnly+=BigInt(r.raw);if(r.receipt&&r.role)g.both+=BigInt(r.raw);groups.set(k,g);
        if(r.role){const wkey=key(r.chain,r.token,r.to),w=wallets.get(wkey)||{...r,wallet:r.to,firstBlock:r.block,out:0n,outCount:0};w.firstBlock=Math.min(w.firstBlock,r.block);wallets.set(wkey,w);}
    }
    // These are observed later external outflows of the same asset from the same
    // protocol ledger wallet. Fungibility prevents assigning them to a vault receipt.
    const seen=new Set();for(const r of flows){const w=wallets.get(key(r.chain,addressKey(r.token),addressKey(r.from))),id=logKey(r);
        if(!w||seen.has(id)||r.scope!=='Outflow'||!['DAO treasury','Operating wallet'].includes(r.source)||!index(r.block)||r.block<=w.firstBlock||r.decimals!==w.decimals||!validRaw(r.raw))continue;
        seen.add(id);w.out+=BigInt(r.raw);w.outCount++;
    }
    return {rows,groups:[...groups.values()],wallets:[...wallets.values()],conflicts:conflicts.size,receiptAvailable:Array.isArray(history?.transactions),archiveAvailable:Array.isArray(report?.events)};
}
function ocTeamIndexedEventReview(history){
    const h=history?.protocol_event_review;
    if(h?.status!=='observed')return '<h4>Historical vault-event index</h4><p class="sub">Monthly protocol-recipient event review unavailable in this publication.</p>';
    const end=String(data.observed_at||'').slice(0,7),rows=[],seen=new Set(),duplicates=new Set();
    for(const r of arr(h.rows)){
        const v=arr(data.vaults).filter(v=>v.chain===r.chain&&addressKey(v.contract)===addressKey(r.address));
        if((selectedChain!=='all'&&r.chain!==selectedChain)||!explorers[r.chain]||v.length!==1||!addressKey(r.address)||!addressKey(r.recipient)||typeof r.month!=='string'||!/^202[6-9]-(0[1-9]|1[0-2])$/.test(r.month)||r.month<'2026-06'||r.month>end||typeof r.assets_raw!=='string'||!/^\d{1,90}$/.test(r.assets_raw)||!Number.isSafeInteger(r.count)||r.count<=0)continue;
        const k=[r.chain,addressKey(r.address),addressKey(r.recipient),r.month].join('/');if(seen.has(k))duplicates.add(k);seen.add(k);rows.push({...r,v:v[0],k});
    }
    const valid=rows.filter(r=>!duplicates.has(r.k)).sort((a,b)=>b.month.localeCompare(a.month));
    const coverage=arr(h.coverage).filter(r=>(selectedChain==='all'||r.chain===selectedChain)&&explorers[r.chain]&&Number.isSafeInteger(r.from_block)&&Number.isSafeInteger(r.to_block)&&r.from_block>=0&&r.to_block>=r.from_block);
    return '<details class="holdings-detail"><summary>Historical vault-event index · '+valid.length+' monthly groups</summary><p class="sub">Existing indexed asset-send events to current protocol recipients since June 2026, independent of the selected wallet archive. Event-only amounts may overlap the above evidence; never add them. Asset units use current vault metadata, not independently verified historical token identity. Trading payouts, other purposes and missing dates cannot be classified as severance.</p>'+
        (valid.length?table(['Month','Vault','Recipient','Event amount · current asset units','Events'],valid,r=>[esc(r.month),vaultLink(r.v),addressLink(r.chain,r.recipient),vaultAmount(signedWalletRawUnits(r.assets_raw,r.v.asset_decimals),vaultCollateralUnit(r.v)),fmt(r.count,0)]):'<p class="sub">No eligible dated monthly asset-send groups retained. This does not establish zero funding.</p>')+
        '<p class="sub">'+esc(fmt(h.undated_events,0))+' undated asset-send events · '+esc(fmt(h.omitted_groups,0))+' reported omitted groups · '+duplicates.size+' duplicate group identities excluded.</p>'+
        (coverage.length?table(['Network','Vault','First indexed block','Last indexed block'],coverage,r=>[esc(chain(r.chain)),esc(r.vault),fmt(r.from_block,0),fmt(r.to_block,0)]):'<p class="sub">No validated index ranges published.</p>')+'</details>';
}
function ocTeamFundingPanel(report,flows=[],include=()=>true){
    const evidence=ocTeamFundingEvidence(a().collateral_send_history,report,data.vaults,data.observed_at,selectedChain,include,flows);
    const amount=(r,n)=>vaultAmount(signedWalletRawUnits(String(n),r.decimals),vaultCollateralUnit(r.vault));
    return panel('OC-funded previous-team compensation · evidence review','Public proposal identifies OC and governance revenue as funding sources; transfers alone cannot establish compensation.',
        '<p>'+link('https://gov.gains.trade/t/make-gains-great-again/226','Make Gains Great Again · transition terms')+' · Proposed salary continuation, severance and advisory payments. June 1, 2026 is the research-window start, not a confirmed handover date.</p>'+
        kpis(kpi('Retained funding transfer candidates',evidence.rows.length?fmt(evidence.rows.length,0):'—','Unique chain / transaction / log'),kpi('Receipt-matched vault sends',evidence.receiptAvailable?fmt(evidence.rows.filter(r=>r.receipt).length,0):'—','Not lifetime OC recovery'),kpi('Confirmed compensation paid','—','Payment-purpose evidence not established'))+
        '<p class="sub">Receipt and wallet-ledger evidence for the same transfer are counted once. Ledger-only vault receipts may include non-OC movements. '+esc(evidence.conflicts+' conflicting log identities excluded.')+' No amounts are assigned to individual team members.</p>'+
        (evidence.groups.length?table(['Network / vault','Recipient','Matched vault sends','Ledger-only receipts','Matched in both · subset','Unique logs'],evidence.groups,r=>[vaultLink(r.vault),addressLink(r.chain,r.to),r.matched?amount(r,r.matched):'—',r.ledgerOnly?amount(r,r.ledgerOnly):'—',r.both?amount(r,r.both):'—',fmt(r.count,0)]):'<p class="sub">No eligible retained funding transfers in this selection. Missing historical scans are not zero payments.</p>')+
        (evidence.rows.length?'<details class="holdings-detail"><summary>Funding transaction evidence ('+evidence.rows.length+')</summary>'+table(['Time','Vault','Recipient','Amount','Evidence','Transaction'],evidence.rows.slice(0,200),r=>[esc(lockWhen(r.timestamp)),vaultLink(r.vault),addressLink(r.chain,r.to),amount(r,r.raw),esc(r.receipt&&r.role?'Receipt and ledger':r.receipt?'Receipt-matched send':'Pinned vault identity / ledger'),txLink(r.chain,r.transaction)])+'<p class="sub">Up to 200 latest unique transfer logs displayed; totals use all accepted rows in this selection.</p></details>':'')+
        '<h4>Later observed wallet outflows · unallocated</h4>'+(evidence.wallets.length?table(['Network','Protocol ledger wallet','Asset','Later external outflows','Observed logs'],evidence.wallets,r=>[esc(chain(r.chain)),addressLink(r.chain,r.wallet),flowAssetCell(r),r.outCount?amount(r,r.out):'—',fmt(r.outCount,0)]):'<p class="sub">No matched historical protocol wallet ledger receipt available for follow-on review.</p>')+
        '<p class="sub">Same chain, token and protocol wallet, after the first observed receipt block in this selection. These outflows may use other funds and are not a tracing balance, expense total or compensation estimate. Archive coverage is incomplete; direct fiat payments and earlier uncollected transactions are not included. <a href="#timelocks">Timelock evidence</a> · <a href="#treasury/activity">Operational costs</a>.</p>'+ocTeamIndexedEventReview(a().collateral_send_history));
}

// Keep protocol funding, individual compensation and unattributed recipients separate.
const SEB_ASSOCIATED_ADDRESS='0x211999e5ee74af3e8dacbcd5c4e608cd7d8086fa';
function developerWalletLabel(network,address){
    if(address===SEB_ASSOCIATED_ADDRESS)return 'Seb-associated wallet';
    const matches=arr(a().team_wallets?.rows).filter(r=>r.chain===network&&addressKey(r.address)===address&&r.recipient_role==='developer'&&typeof r.label==='string'&&r.label.length>0&&r.label.length<=80);
    return matches.length===1?matches[0].label:null;
}
function developerWalletReceipts(report,polygon=developmentFundFlowEvidence(),flows=protocolFlowRows(report)){
    const logs=new Map(), conflicts=new Set(), roles=walletRoleEvidence();
    const end=Date.parse(data.observed_at)/1000, funds=new Set(Object.keys(historicalDevelopmentLabels));
    const source=(network,address)=>{
        if(network==='polygon'&&funds.has(address))return historicalDevelopmentRole(address);
        const role=confirmedFlowRole(network,address,roles);
        if(role&&['DAO treasury','Operating wallet','Current governance wallet','Historical governance wallet'].includes(role))return role;
        if(address===addressKey(a().operating_wallet?.address||'0x467fa8933ec756a52b84bdcdd538b581450ba91f'))return 'Operating wallet';
        const vaults=arr(data.vaults).filter(v=>v.chain===network&&addressKey(v.contract)===address);
        return vaults.length===1?'Vault: '+vaults[0].vault:null;
    };
    const add=r=>{
        const recipient=developerWalletLabel(r.chain,r.to), origin=source(r.chain,r.from);
        if(!recipient||!origin||r.from===r.to||!r.from||!r.to||!r.token||!explorers[r.chain]||
            selectedChain!=='all'&&r.chain!==selectedChain||
            !/^0x[0-9a-f]{64}$/.test(r.transaction||'')||!Number.isSafeInteger(r.log_index)||r.log_index<0||
            !Number.isSafeInteger(r.timestamp)||r.timestamp<=0||!Number.isFinite(end)||r.timestamp>end||
            !Number.isInteger(r.decimals)||r.decimals<0||r.decimals>36||
            typeof r.raw!=='string'||!/^\d{1,78}$/.test(r.raw)||BigInt(r.raw)<=0n||BigInt(r.raw)>=2n**256n)return;
        const day=new Date(r.timestamp*1000).toISOString().slice(0,10);
        if(report?.archive_month&&!day.startsWith(report.archive_month))return;
        if(report&&!report.archive_month&&dailyMovementMonth==='recent'&&
            Math.floor(end/86400)*86400-r.timestamp>=90*86400) return;
        const k=[r.chain,r.transaction,r.log_index].join('/'), fingerprint=[r.from,r.to,r.token,r.decimals,r.timestamp,BigInt(r.raw)].join('/');
        if(logs.has(k)&&logs.get(k).fingerprint!==fingerprint){conflicts.add(k);return;}
        logs.set(k,{...r,day,origin,recipient,fingerprint});
    };
    for(const r of flows){
        if(!['Verified wallet exchange','Unresolved wallet exchange','LP pool interaction','Mint / burn / sink'].includes(r.scope))add(r);
    }
    if(polygon){
        const dedicated=Array.isArray(polygon.developer_transactions)&&polygon.developer_transactions.length<=500;
        for(const x of dedicated?polygon.developer_transactions:arr(polygon.transactions)){
            if(!x||!Number.isSafeInteger(x.block)||x.block<polygon.coverage.start||x.block>polygon.coverage.end||
                x.internal!==false||!funds.has(x.sender))continue;
            add({chain:'polygon',from:addressKey(x.sender),to:addressKey(x.receiver),token:addressKey(polygon.token),
                decimals:18,transaction:x.transaction,log_index:x.log_index,timestamp:x.timestamp,raw:x.dai_raw});
        }
    }
    return [...logs].filter(([key])=>!conflicts.has(key)).map(([,row])=>row)
        .sort((a,b)=>b.timestamp-a.timestamp||b.log_index-a.log_index);
}
function developerWalletReceiptPanel(rows,polygon){
    const groups=new Map();
    const asset=r=>assetContractCell(r.chain,r.token,walletKnownToken(r)||'Token');
    const amount=(r,raw)=>vaultAmount(signedWalletRawUnits(raw.toString(),r.decimals));
    for(const r of rows){
        const key=[r.chain,r.to,r.token].join('/'),g=groups.get(key)||{...r,total:0n,logs:0,valid:true};
        g.valid=g.valid&&r.decimals===g.decimals;
        g.total+=BigInt(r.raw);g.logs++;groups.set(key,g);
    }
    const totals=[...groups.values()].filter(r=>r.valid);
    const coverage=polygon&&['all','polygon'].includes(selectedChain)?'<p class="sub">Polygon DAI fund index · '+fmt(polygon.coverage.start,0)+'–'+fmt(polygon.coverage.end,0)+' reviewed blocks. '+(Number.isSafeInteger(polygon.omitted_developer_transactions)?fmt(polygon.omitted_developer_transactions,0)+' older developer receipt logs omitted from the published detail.':'Uses the recent transfer preview.')+'</p>':'';
    const renderWallet=r=>addressLink(r.chain,r.to,r.recipient);
    return panel('Transfers into developer wallets','Observed ERC-20 receipts from the treasury, operating or governance wallets, known development funds and direct vault sends to a tracked recipient. Address labels are operator supplied.',
        coverage+(rows.length?
        table(['Network','Recipient','Token','Received · observed','Logs'],totals,r=>[esc(chain(r.chain)),renderWallet(r),asset(r),amount(r,r.total),fmt(r.logs,0)])+
        table(['Time (UTC)','Network','Sending wallet','Recipient','Token','Amount received','Transaction'],rows.slice(0,200),r=>[
            esc(new Date(r.timestamp*1000).toISOString().slice(0,19).replace('T',' ')),esc(chain(r.chain)),addressLink(r.chain,r.from,r.origin),renderWallet(r),asset(r),amount(r,r.raw),txLink(r.chain,r.transaction)+' / '+r.log_index])+
        (rows.length>200?'<p class="sub">Latest 200 receipts displayed. Totals cover all accepted logs in the selection.</p>':''):'<p class="sub">No matching receipts are available in this selection. The indexed archives cover a subset of wallets, tokens and dates.</p>')+
        '<p class="sub">A transfer confirms receipt at the address. Salary, severance and reimbursement require separate payment records.</p>');
}
function developerClaimReceiptPanel(){
    const networks=['arbitrum','polygon'].filter(n=>selectedChain==='all'||n===selectedChain);
    const rows=networks.flatMap(n=>arr(teamMonthlyReceiptRows(developmentFeeEvidence(n),n)))
        .filter(r=>r.role==='development'&&r.wallet&&developerWalletLabel(r.network,r.wallet)&&r.raw>0n)
        .sort((a,b)=>b.month.localeCompare(a.month));
    if(!networks.length)return '';
    return panel('Development fee claims paid to tracked wallets','Retained original DAI claim receipts by month. This history has its own coverage, and a claim receipt can also appear in a transfer archive.',
        rows.length?table(['Month (UTC)','Network','Recipient','DAI received','Claims'],rows,r=>[esc(r.month),esc(chain(r.network)),addressLink(r.network,r.wallet,developerWalletLabel(r.network,r.wallet)),vaultAmount(signedWalletRawUnits(r.raw.toString(),18),'DAI'),fmt(r.claims,0)]):
        '<p class="sub">No identified development claim receipts for a tracked recipient in this selection.</p>');
}
function developmentFundFlowEvidence(d=data){
    const e=d?.aggregates?.development_fund_flows, funds=Object.keys(historicalDevelopmentLabels), pin=arr(d?.chains).find(r=>r.chain==='polygon'), c=e?.coverage;
    const validRaw=v=>typeof v==='string'&&/^\d{1,100}$/.test(v), count=v=>Number.isSafeInteger(v)&&v>=0;
    if(e?.schema!==1||e.chain!=='polygon'||e.token!=='0x8f3cf7ad23cd3cadbd9735aff958023239c6a063'||e.status!=='observed'||!Array.isArray(e.funds)||e.funds.length!==2||new Set(e.funds).size!==2||e.funds.some(x=>!funds.includes(x))||!pin||!c||![c.start,c.end,c.pin,c.reviewed_blocks,c.remaining_blocks].every(count)||c.start<1||c.end<c.start||c.end>c.pin||c.pin>pin.block||c.reviewed_blocks!==c.end-c.start+1||c.remaining_blocks!==c.pin-c.end||c.at_pin!==(c.end===c.pin))return null;
    if(!Array.isArray(e.fund_totals)||e.fund_totals.length!==2||!Array.isArray(e.recipients)||e.recipients.length>2000||!Array.isArray(e.monthly)||e.monthly.length>2000||!Array.isArray(e.transactions)||e.transactions.length>100||![e.transfer_count,e.omitted_recipients,e.omitted_monthly,e.omitted_transactions].every(count)||e.transactions.length+e.omitted_transactions!==e.transfer_count)return null;
    const totals=new Map(), recipients=new Map(), perFund=new Map(), monthly=new Map(), seenMonth=new Set();
    for(const r of e.fund_totals){if(!funds.includes(r?.address)||totals.has(r.address)||!['in_raw','out_raw','internal_in_raw','internal_out_raw','external_out_raw'].every(k=>validRaw(r[k]))||BigInt(r.internal_in_raw)>BigInt(r.in_raw)||BigInt(r.internal_out_raw)+BigInt(r.external_out_raw)!==BigInt(r.out_raw))return null;totals.set(r.address,r);}
    if(e.fund_totals.reduce((n,r)=>n+BigInt(r.internal_in_raw)-BigInt(r.internal_out_raw),0n)!==0n)return null;
    const validGroup=r=>funds.includes(r?.fund)&&addressKey(r.recipient)===r.recipient&&!funds.includes(r.recipient)&&validRaw(r.dai_raw)&&count(r.transfers)&&r.transfers>0&&r.transfers<=e.transfer_count;
    for(const r of e.recipients){if(!validGroup(r))return null;const k=r.fund+'/'+r.recipient;if(recipients.has(k))return null;recipients.set(k,r);perFund.set(r.fund,(perFund.get(r.fund)||0n)+BigInt(r.dai_raw));}
    for(const [a,t] of totals){const n=perFund.get(a)||0n;if(n>BigInt(t.external_out_raw)||(!e.omitted_recipients&&n!==BigInt(t.external_out_raw)))return null;}
    for(const r of e.monthly){if(!validGroup(r)||typeof r.month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(r.month))return null;const k=r.fund+'/'+r.recipient,m=r.month+'/'+k;if(seenMonth.has(m))return null;seenMonth.add(m);if(!recipients.has(k)&&!e.omitted_recipients)return null;const n=monthly.get(k)||[0n,0];n[0]+=BigInt(r.dai_raw);n[1]+=r.transfers;monthly.set(k,n);}
    for(const [k,r] of recipients){const n=monthly.get(k)||[0n,0];if(n[0]>BigInt(r.dai_raw)||n[1]>r.transfers||(!e.omitted_monthly&&(n[0]!==BigInt(r.dai_raw)||n[1]!==r.transfers)))return null;}
    const txSeen=new Set();for(const r of e.transactions){const k=r.transaction+'/'+r.log_index;if(!/^0x[0-9a-f]{64}$/.test(r.transaction||'')||txSeen.has(k)||!count(r.log_index)||!count(r.block)||r.block<c.start||r.block>c.end||!count(r.timestamp)||addressKey(r.sender)!==r.sender||addressKey(r.receiver)!==r.receiver||(!funds.includes(r.sender)&&!funds.includes(r.receiver))||r.internal!==(funds.includes(r.sender)&&funds.includes(r.receiver))||!validRaw(r.dai_raw))return null;txSeen.add(k);}
    return e;
}
function developmentFundFlowPanel(){
    if(selectedChain!=='all'&&selectedChain!=='polygon')return '';
    const e=developmentFundFlowEvidence(), heading='Historical development fund · downstream DAI';
    if(!e)return panel(heading,'Polygon · separate from original development and governance fee claims.',callout('Downstream transfer ledger not yet available or unreconciled. Run backfill_development_fund_flows.sh; missing history is not zero.'));
    const raw=v=>vaultAmount(signedWalletRawUnits(v,18),'DAI'), name=v=>historicalDevelopmentRole(v)||confirmedRecipientRole(v)|| (v===SEB_ASSOCIATED_ADDRESS?'Seb-associated · operator supplied':'Observed recipient · ownership unverified'), addr=v=>addressLink('polygon',v,v), sum=k=>e.fund_totals.reduce((n,r)=>n+BigInt(r[k]),0n).toString();
    const groups=new Map();for(const r of e.recipients){const g=groups.get(r.recipient)||{address:r.recipient,raw:0n,transfers:0,funds:new Set(),months:new Set()};g.raw+=BigInt(r.dai_raw);g.transfers+=r.transfers;g.funds.add(r.fund);groups.set(r.recipient,g);}
    for(const r of e.monthly)groups.get(r.recipient)?.months.add(r.month);
    const rows=[...groups.values()].sort((a,b)=>a.raw>b.raw?-1:a.raw<b.raw?1:0);
    return panel(heading,'Indexed Polygon DAI movement through the two historical development funds. Not a salary ledger; transfers can reuse the same original development fees.',
        kpis(tokenKpi('DAI received',signedWalletRawUnits(sum('in_raw'),18),'Includes inter-fund inflows'),tokenKpi('Onward DAI outside these funds',signedWalletRawUnits(sum('external_out_raw'),18),'Not necessarily external to protocol'),tokenKpi('Internal fund movements',signedWalletRawUnits(sum('internal_out_raw'),18),'Counted once; excluded from onward total'))+
        '<p class="sub">Reviewed blocks '+fmt(e.coverage.start,0)+'–'+fmt(e.coverage.end,0)+' · '+fmt(e.coverage.reviewed_blocks,0)+' reviewed · '+fmt(e.coverage.remaining_blocks,0)+' remaining to publication pin. '+(e.coverage.at_pin?'At pin.':'Partial history; totals may increase.')+'</p>'+
        table(['Fund','DAI in','DAI out','Internal out','Onward DAI'],e.fund_totals,r=>[addr(r.address)+'<br>'+esc(name(r.address)),raw(r.in_raw),raw(r.out_raw),raw(r.internal_out_raw),raw(r.external_out_raw)])+
        '<h3>Downstream recipients</h3>'+table(['Recipient','Attribution','Sending funds','Transfers','Observed months','DAI received'],rows,r=>[addr(r.address),esc(name(r.address)),fmt(r.funds.size,0),fmt(r.transfers,0),(e.omitted_monthly?'≥ ':'')+fmt(r.months.size,0),raw(r.raw.toString())])+
        '<p class="sub">'+(e.omitted_recipients?fmt(e.omitted_recipients,0)+' recipient/fund groups omitted; recipient totals are a subset. ':'')+'Repeated payments do not establish employment or compensation. Do not add these downstream totals to the original development receipts.</p>'+
        '<details class="holdings-detail"><summary>Monthly payment evidence ('+e.monthly.length+' groups)</summary>'+table(['Month','Sending fund','Recipient','Transfers','DAI'],e.monthly,r=>[esc(r.month),addr(r.fund),addr(r.recipient),fmt(r.transfers,0),raw(r.dai_raw)])+'<p class="sub">'+fmt(e.omitted_monthly,0)+' monthly groups omitted.</p></details>'+
        '<details class="holdings-detail"><summary>Recent transfer evidence ('+e.transactions.length+' logs)</summary>'+table(['Time','From','To','DAI','Transaction'],e.transactions,r=>[esc(dt(r.timestamp*1000)),addr(r.sender),addr(r.receiver),raw(r.dai_raw),txLink('polygon',r.transaction)])+'<p class="sub">'+fmt(e.omitted_transactions,0)+' earlier logs retained locally.</p></details>');
}
function teamWalletName(address){return historicalDevelopmentRole(address)||(address===SEB_ASSOCIATED_ADDRESS?'Seb-associated · operator supplied':'Other configured wallet · attribution unverified');}
function teamAddressOverview(visible){
    const rows=visible.filter(x=>x.wallet===SEB_ASSOCIATED_ADDRESS);
    if(!rows.length)return '';
    const values=rows.map(({network,assets,valid,r})=>{
        const sum=match=>{
            const amounts=assets.filter(match).map(a=>a[2]);
            return amounts.length&&amounts.every(v=>v!==null)?amounts.reduce((n,v)=>n+Number(v),0):null;
        };
        const liquid=sum(a=>a[0]==='GNS'&&a[3]==='liquid'),staked=sum(a=>a[3]==='Staking principal'&&a[0]==='Staked GNS');
        const stable=assets.filter(a=>['USDC','DAI','USDT','USDT0'].includes(a[0])&&a[3]==='liquid'&&Number(a[2])>0);
        return {network,liquid,staked,stable,native:assets[0]?.[2],status:valid?r.status:'Unavailable'};
    });
    const subtotal=k=>{
        const known=values.map(x=>x[k]).filter(Number.isFinite);
        return known.length?known.reduce((a,b)=>a+b,0):null;
    };
    const liquid=subtotal('liquid'),staked=subtotal('staked'),total=liquid!==null&&staked!==null?liquid+staked:null;
    const safe=a().supply_audit?.ape_safe,owners=arr(safe?.owners).map(addressKey);
    const signer=['all','apechain'].includes(selectedChain)&&safe?.status==='safe_interface_observed'&&owners.includes(SEB_ASSOCIATED_ADDRESS)&&owners.every(Boolean)&&new Set(owners).size===owners.length&&Number.isInteger(safe.threshold)&&safe.threshold>0&&safe.threshold<=owners.length;
    return '<h3>Seb-associated address · observed balances</h3>'+
        kpis(tokenKpi('Liquid GNS',liquid),tokenKpi('Staked GNS',staked),tokenKpi('Observed GNS subtotal',total,'Liquid plus staking principal'))+
        table(['Network','Liquid GNS','Staked GNS','Native','Positive stablecoin balances','Read'],values,x=>[
            esc(chain(x.network)),vaultAmount(x.liquid),vaultAmount(x.staked),
            vaultAmount(x.native??null,({polygon:'POL',apechain:'APE'})[x.network]||'ETH'),
            x.stable.map(a=>vaultAmount(a[2],a[0])).join('<br>')||'—',esc(x.status)])+
        '<p class="sub">Selected networks only. Subtotals include available reads. A dash means no value shown. Vault shares and Safe holdings are excluded.</p>'+
        (signer?'<p class="sub">ApeChain Safe signer · '+safe.threshold+' of '+owners.length+' signatures required.</p>':'');
}
function teamBalanceChanges(visible){
    const comparison=a().team_wallet_comparison,now=Date.parse(data.observed_at);
    if(!comparison||!Number.isFinite(now))return '';
    const utc=t=>new Date(t).toISOString().slice(0,16).replace('T',' ');
    function baseline(name){
        const report=comparison[name],stamp=Date.parse(report?.observed_at);
        if(!Number.isFinite(stamp)||stamp>=now)return null;
        if(name==='prior_day'&&Math.floor(stamp/86400000)!==Math.floor(now/86400000)-1)return null;
        const byWallet=new Map();
        for(const row of arr(report.rows)){
            if(!row||typeof row.address!=='string')continue;
            const key=row.chain+'/'+row.address.toLowerCase();
            byWallet.set(key,byWallet.has(key)?null:row);
        }
        return {stamp,byWallet};
    }
    const previous=baseline('previous'),prior=baseline('prior_day');
    if(!previous&&!prior)return '';
    const changes=[];
    let unchanged=0,unmatched=0;
    for(const x of visible){
        if(!x.valid)continue;
        const before=source=>{
            const old=source?.byWallet.get(x.network+'/'+x.wallet);
            if(!old||!Number.isSafeInteger(old.block)||old.block<0||old.block>=x.r.block||
                !/^0x[0-9a-f]{64}$/i.test(old.block_hash||'')||!Number.isSafeInteger(old.timestamp)||
                old.timestamp>=x.r.timestamp||old.timestamp>source.stamp/1000+300||old.timestamp<source.stamp/1000-7200)return null;
            return old.balances;
        };
        const last=before(previous),yesterday=before(prior);
        for(const [symbol,contract,balance,kind] of x.assets){
            const key=!contract?'native':(kind==='Staking principal'?'staking/':'tokens/')+contract;
            const recent=exactVaultDelta(last?.[key],balance),daily=exactVaultDelta(yesterday?.[key],balance);
            if(recent===null&&daily===null){unmatched++;continue;}
            if(![recent,daily].some(v=>v!==null&&v!=='0')){unchanged++;continue;}
            const unit=contract?symbol:({polygon:'POL',apechain:'APE'})[x.network]||'ETH';
            changes.push({x,unit,contract,balance,recent,daily});
        }
    }
    const label=b=>b?utc(b.stamp)+' UTC':'Unavailable';
    return '<h3>Balance changes by wallet</h3><p class="sub">Previous collection · '+label(previous)+
        ' · Last observation on the previous UTC day · '+label(prior)+
        '. Changes reflect net balances only. Transfers, trades and staking actions cannot be inferred.</p>'+
        (changes.length?table(['Network','Address','Asset','Current','Δ previous collection','Δ previous UTC day'],changes,
            ({x,unit,contract,balance,recent,daily})=>[esc(chain(x.network)),addressLink(x.network,x.wallet,x.wallet.slice(0,8)+'…'+x.wallet.slice(-4)),
             contract?addressLink(x.network,contract,unit):esc(unit),vaultAmount(balance),esc(recent??'—'),esc(daily??'—')]):
            '<p class="sub">No changes found among comparable balances.</p>')+
        '<p class="sub">'+changes.length+' changed · '+unchanged+' unchanged in available comparisons · '+unmatched+' without a match. A dash indicates missing evidence.</p>';
}
function teamHistorySeries(history,x,end){
    if(history?.schema!==1||!Number.isFinite(end)||!x.valid)return [];
    const days=arr(history.days),rows=[],seen=new Set(),duplicates=new Set();
    if(days.length>30)return [];
    const liquid=x.assets.filter(a=>a[0]==='GNS'&&a[3]==='liquid').map(a=>'tokens/'+a[1]);
    const stakes=x.assets.filter(a=>a[0]==='Staked GNS'&&a[3]==='Staking principal').map(a=>'staking/'+a[1]);
    if(!liquid.length&&!stakes.length)return [];
    for(const d of days){
        const t=Date.parse(d?.observed_at);
        if(!Number.isFinite(t)||t>end||Math.floor(end/86400000)-Math.floor(t/86400000)>=30||
            new Date(t).toISOString().slice(0,10)!==d.day)continue;
        if(seen.has(d.day)){duplicates.add(d.day);continue;}
        seen.add(d.day);
        const matches=arr(d.rows).filter(r=>r?.chain===x.network&&r.address===x.wallet);
        if(matches.length!==1)continue;
        const r=matches[0];
        if(!Number.isSafeInteger(r.block)||r.block<0||r.block>x.r.block||!/^0x[0-9a-f]{64}$/i.test(r.block_hash||'')||
            !Number.isSafeInteger(r.timestamp)||r.timestamp>t/1000+300||t/1000-r.timestamp>7200||
            (r.block===x.r.block&&r.block_hash!==x.r.block_hash)||
            (t===end&&r.block!==x.r.block))continue;
        const sum=keys=>{
            const values=keys.map(k=>r.balances?.[k]);
            if(!keys.length||!values.every(v=>typeof v==='string'&&v.length<=120&&/^\d+(?:\.\d+)?(?:[eE][+-]?\d{1,2})?$/.test(v)&&Number.isFinite(Number(v))))return null;
            return values.length===1?values[0]:values.reduce((n,v)=>n+Number(v),0);
        };
        const gns=sum(liquid),staked=sum(stakes);
        if(gns!==null||staked!==null)rows.push({day:d.day,time:new Date(t).toISOString().slice(0,16).replace('T',' '),block:r.block,gns,staked});
    }
    return rows.filter(r=>!duplicates.has(r.day)).sort((a,b)=>a.day.localeCompare(b.day));
}
function teamHistoryPanel(visible){
    const history=a().team_wallet_history;
    if(history?.schema!==1)return '';
    const groups=visible.map(x=>({x,rows:teamHistorySeries(history,x,Date.parse(data.observed_at))})).filter(g=>g.rows.length);
    if(!groups.length)return '';
    return '<h3>GNS balance history · 30 UTC days</h3><p class="sub">One retained snapshot per day, including today so far. Only matching contracts are compared. Missing days stay blank. Balance changes alone do not identify trades or transfers.</p>'+
        groups.map(({x,rows})=>{
            const label=chain(x.network)+' · '+x.wallet.slice(0,8)+'…'+x.wallet.slice(-4);
            const count=k=>rows.filter(r=>r[k]!==null).length;
            return researchDetails('team/history/'+x.network+'/'+x.wallet,label+' · liquid '+count('gns')+'/30 · staked '+count('staked')+'/30',()=>{
                const graphs=[['gns','Liquid GNS'],['staked','Staked GNS']].filter(([k])=>count(k)>1)
                    .map(([k,title])=>chart(title,rows,k,n=>fmt(n,4)+' GNS'));
                return (graphs.length?chartGroup(...graphs):'<p class="sub">Charts appear after two observations of the same balance.</p>')+
                    table(['Snapshot (UTC)','Block','Liquid GNS','Staked GNS'],[...rows].reverse(),r=>[esc(r.time),String(r.block),vaultAmount(r.gns),vaultAmount(r.staked)]);
            });
        }).join('');
}
function teamTransferWindow(w,x,latest){
    const wallet=x.wallet,raw=v=>typeof v==='string'&&/^\d{1,78}$/.test(v)&&BigInt(v)<2n**256n;
    const hash=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/.test(v);
    const token=x.assets.find(r=>r[0]==='GNS'&&r[3]==='liquid'&&r[1]===w?.token);
    if(!token||!x.valid||!hash(w.from_hash)||!hash(w.to_hash)||!raw(w.opening)||!raw(w.closing)||
        ![w.from_block,w.to_block,w.start,w.end].every(Number.isSafeInteger)||
        w.from_block<0||w.from_block>=w.to_block||w.to_block-w.from_block>30000||w.to_block>x.r.block||
        w.start>=w.end||w.end>x.r.timestamp||x.r.timestamp-w.start>604800||
        !arr(w.events).length||w.events.length>64)return null;
    if(latest&&(w.to_block!==x.r.block||w.end!==x.r.timestamp||w.to_hash!==x.r.block_hash.toLowerCase()||
        exactVaultDelta(liveVaultUnits(w.closing,18),token[2])!=='0'))return null;
    const seen=new Set(),rows=[];
    let net=0n;
    for(const e of w.events){
        if(!e||!hash(e.tx)||!hash(e.block_hash)||!raw(e.raw)||
            ![e.block,e.index,e.timestamp].every(Number.isSafeInteger)||e.index<0||
            e.block<=w.from_block||e.block>w.to_block||e.timestamp<w.start||e.timestamp>w.end||
            (e.block===w.to_block&&e.block_hash!==w.to_hash)||
            ![e.sender,e.receiver].every(v=>typeof v==='string'&&/^0x[0-9a-f]{40}$/.test(v)))return null;
        const key=e.block+'/'+e.index,identity=e.tx+'/'+e.index,incoming=e.receiver===wallet,outgoing=e.sender===wallet;
        if(seen.has(key)||seen.has(identity)||(!incoming&&!outgoing))return null;
        seen.add(key);seen.add(identity);
        net+=BigInt(e.raw)*BigInt(Number(incoming)-Number(outgoing));
        rows.push({...e,network:x.network,token:w.token,other:incoming?e.sender:e.receiver,
            direction:incoming&&outgoing?'Self':incoming?'In':'Out'});
    }
    return net===BigInt(w.closing)-BigInt(w.opening)?rows:null;
}
function teamTransferTotals(events, counterparty){
    let incoming=0n,outgoing=0n,cex=0n;
    for(const event of events){
        if(event.direction==='In')incoming+=BigInt(event.raw);
        if(event.direction==='Out'){
            const amount=BigInt(event.raw);
            outgoing+=amount;
            if(counterparty(event)?.category==='cex')cex+=amount;
        }
    }
    const units=raw=>liveVaultUnits(raw,18);
    return [units(incoming),units(outgoing),exactVaultDelta(units(outgoing),units(incoming)),units(cex)];
}
function teamTransferPanel(visible){
    const report=a().team_transfers;
    if(report?.schema!==1||report.wallet!==SEB_ASSOCIATED_ADDRESS)return '';
    const status={unchanged_not_scanned:'Unchanged · no scan',missing_endpoint:'Missing balance or pin',
        window_unavailable:'Outside scan range',time_budget:'Time budget reached',scan_failed:'Scan failed',
        unreconciled:'Balance mismatch',reconciled:'Reconciled',scanned_empty:'Scanned · no transfers found'};
    const summary=[],events=[];
    for(const x of visible.filter(x=>x.wallet===report.wallet&&['arbitrum','base'].includes(x.network))){
        const matches=arr(report.chains).filter(r=>r?.chain===x.network);
        const item=matches.length===1?matches[0]:null,windows=arr(item?.windows);
        let reason=Object.hasOwn(status,item?.status)?status[item.status]:'Unavailable';
        let ceiling=x.r.block, timeCeiling=x.r.timestamp, seconds=0;
        const retained=[],seen=new Set();
        let valid=x.valid&&matches.length===1&&windows.length<=12&&(item.status!=='reconciled'||windows.length>0);
        for(const [i,w] of windows.entries()){
            const rows=teamTransferWindow(w,x,i===0&&item.status==='reconciled');
            if(!rows||w.to_block>ceiling||w.end>timeCeiling||
                rows.some(row=>seen.has(row.tx+'/'+row.index))){valid=false;break;}
            ceiling=w.from_block;
            timeCeiling=w.start;
            seconds+=w.end-w.start;
            for(const row of rows)seen.add(row.tx+'/'+row.index);
            retained.push(...rows);
        }
        if(valid)events.push(...retained);
        summary.push({network:x.network, reason:valid?reason:'Evidence unavailable',
            windows:valid?windows.length:null, seconds:valid?seconds:0, events:valid?retained:[]});
    }
    if(!summary.length)return '';
    const counterparty=e=>{
        const found=arr(a().gns_distribution?.rows).filter(r=>r?.chain===e.network&&addressKey(r.token)===e.token&&addressKey(r.address)===e.other);
        return found.length===1?found[0]:null;
    };
    const role=e=>{
        if(e.direction==='Self')return 'Same wallet';
        if(/^0x0{40}$/.test(e.other))return 'Zero address';
        const r=counterparty(e);
        if(!r)return 'Unclassified';
        const label=({cex:'CEX wallet',dex:'DEX pool',staking:'Staking contract'})[r.category];
        return label?label+(r.venue?' · '+r.venue:''):'Unclassified';
    };
    events.sort((a,b)=>b.timestamp-a.timestamp||b.block-a.block||b.index-a.index);
    return '<h3>Seb-associated address · direct GNS transfers</h3>'+
        '<p class="sub">Up to 12 matched intervals per network over the last seven days. Totals cover the retained intervals. CEX transfers use current counterparty labels. Self-transfers appear in the detail table.</p>'+
        table(['Network','Latest collection','Retained intervals','Hours covered','GNS in','GNS out','Net GNS','GNS out to labeled CEX'],summary,r=>{
            const totals=r.events.length?teamTransferTotals(r.events,counterparty):null;
            return [esc(chain(r.network)),esc(r.reason),r.windows??'—',r.windows?fmt(r.seconds/3600,2):'—',
                ...(totals?[vaultAmount(totals[0]),vaultAmount(totals[1]),esc(totals[2]),vaultAmount(totals[3])]:['—','—','—','—'])];
        })+
        (events.length?table(['Time (UTC)','Network','Direction','GNS','Counterparty','Current label','Transaction / log'],events,e=>[
            new Date(e.timestamp*1000).toISOString().slice(0,19).replace('T',' '),esc(chain(e.network)),e.direction,
            vaultAmount(liveVaultUnits(e.raw,18)),addressLink(e.network,e.other,e.other.slice(0,8)+'…'+e.other.slice(-4)),
            esc(role(e)),txLink(e.network,e.tx)+' / '+e.index]):'<p class="sub">No reconciled transfer records available.</p>');
}
function watchedTraderWalletsPanel(){
    const wallets=[
        '0x3da3B64E63b57Ed4926D4D9836cd08e0FFc830a0',
        '0xC19286cDFd63461228d3A0e0328DFC1e210b0dA4'
    ];
    const networks=['arbitrum','base','polygon'];
    const rows=selectedChain==='all'||networks.includes(selectedChain)?wallets:[];
    if(!rows.length)return '';
    const visibleNetworks=selectedChain==='all'?networks:[selectedChain];
    return panel('Watched trader wallets','Wallets flagged for trading research. Team affiliation is unverified.',
        '<p class="sub">Team affiliation unverified · trading research watchlist.</p>'+
        table(['Wallet','Network explorers'],rows,wallet=>[
            esc(wallet),visibleNetworks.map(network=>link(explorers[network]+'/address/'+wallet,chain(network))).join(' · ')
        ]));
}
function teamWalletBalancesPanel(){
    const source=a().team_wallets, rows=arr(source?.rows), end=Date.parse(data.observed_at)/1000;
    const amount=v=>typeof v==='string'&&/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(v)&&Number.isFinite(Number(v))&&Number(v)>=0?v:null;
    const address=v=>typeof v==='string'&&/^0x[0-9a-f]{40}$/i.test(v)?v.toLowerCase():null;
    const seen=new Set(), accounts=[];
    for(const r of rows){
        const wallet=address(r?.address), network=r?.chain, key=network+'/'+wallet;
        if(!wallet||!Object.hasOwn(explorers,network)||seen.has(key))return panel('Configured team wallet balances','',callout('Invalid or duplicate wallet evidence; balances withheld.'));
        seen.add(key);
        const pin=arr(data.chains).find(p=>p.chain===network)||arr(data.legacy_tokens).find(p=>p.chain===network)||(network==='apechain'?a().supply_audit?.apechain:null);
        const valid=Number.isSafeInteger(r.block)&&r.block>=0&&/^0x[0-9a-f]{64}$/i.test(r.block_hash||'')&&Number.isSafeInteger(r.timestamp)&&Number.isFinite(end)&&r.timestamp<=end+300&&end-r.timestamp<=7200&&(!pin||(r.block===pin.block&&r.block_hash===pin.block_hash))&&['observed','partial'].includes(r.status);
        const assets=[], tokens=new Set();
        if(valid){
            assets.push(['Native currency',null,amount(r.native_balance),'Native balance']);
            for(const x of arr(r.tokens)){const token=address(x?.token);if(!token||tokens.has(token))return panel('Configured team wallet balances','',callout('Invalid or duplicate token evidence; balances withheld.'));tokens.add(token);assets.push([String(x.symbol||'Token'),token,amount(x.balance),String(x.kind||'Token balance')]);}
            const stakes=new Set();for(const x of arr(r.staking)){const contract=address(x?.contract);if(!contract||stakes.has(contract))return panel('Configured team wallet balances','',callout('Invalid or duplicate staking evidence; balances withheld.'));stakes.add(contract);assets.push(['Staked GNS',contract,amount(x.total_staked_gns),'Staking principal']);}
        }
        accounts.push({wallet,network,r,valid,assets});
    }
    const visible=accounts.filter(x=>selectedChain==='all'||x.network===selectedChain);
    return panel('Configured team wallet balances','Current configured-asset observations only. Operator attribution is not verified beneficial ownership; balances are not compensation or DAO assets.',
        (!accounts.length?callout('Team wallet balances not yet available. Requires monitor 0.7.384 or later and a fresh publication.'):'')+
        kpis(kpi('Configured addresses',accounts.length?fmt(new Set(accounts.map(x=>x.wallet)).size,0):'—'),kpi('Network reads in selection',visible.length?fmt(visible.filter(x=>x.valid).length,0)+' / '+visible.length:'—','Includes partial reads'))+
        teamAddressOverview(visible)+teamBalanceChanges(visible)+teamTransferPanel(visible)+teamHistoryPanel(visible)+
        visible.sort((a,b)=>Number(b.wallet===SEB_ASSOCIATED_ADDRESS)-Number(a.wallet===SEB_ASSOCIATED_ADDRESS)||a.wallet.localeCompare(b.wallet)||a.network.localeCompare(b.network)).map(x=>'<details class="holdings-detail"'+(selectedChain!=='all'?' open':'')+'><summary>'+esc(teamWalletName(x.wallet)+' · '+chain(x.network)+' · '+x.wallet.slice(0,8)+'…'+x.wallet.slice(-4)+' · '+(x.valid?x.r.status:'Unavailable'))+'</summary><p class="sub">'+link(explorers[x.network]+'/address/'+x.wallet,x.wallet)+' · '+esc(x.valid?x.r.status:'Unavailable / invalid pin')+' · '+esc(x.valid?dt(x.r.timestamp*1000):'—')+'</p>'+ (x.valid?table(['Asset','Contract','Balance','Type'],x.assets,r=>[esc(r[0]),r[1]?link(explorers[x.network]+'/address/'+r[1],r[1]):'—',vaultAmount(r[2]),esc(r[3])]):callout('No usable pinned balance. Missing is not zero.'))+'</details>').join('')+
        '<p class="sub">Open each wallet for token and staking contracts. Historical comparisons require matching addresses and contracts. Compensation is unverified.</p>');
}
function previousTeamWalletPanel(s){
    const groups=operationalRecipientGroups(s.verified.filter(r=>BigInt(r.raw)>0n),s.value);
    const recurring=new Set(recurringPaymentGroups(s).map(g=>JSON.stringify([g.chain,g.receiver,g.token])));
    const wallets=new Set(groups.map(g=>g.chain+'/'+g.receiver));
    return panel('Previous team · wallet evidence','Observed external outflows in the selected archive and date range; not a list of confirmed former team members.',
        kpis(kpi('Seb · verified personal receipts','—','Personal payment purpose not verified'),kpi('Other former team · verified receipts','—','No verified individual attribution published'),kpi('Unattributed recipient wallets',fmt(wallets.size,0),'Distinct network / address in this selection'))+
        '<p class="sub">Historical development fund receipts above are fund-level claim evidence, not verified personal compensation. Newer claim records may identify recipients; older records may lack addresses. Seb-associated attribution is operator supplied. Do not classify these receipts as salaries without separate payment-purpose evidence.</p>'+
        '<details class="holdings-detail" open><summary>All observed external recipient wallets · '+wallets.size+' wallets / '+groups.length+' asset groups</summary><p class="sub">One row per network, recipient and token. Current registry labels are not historical ownership evidence. Recurring and one-off transfers are included; exchange-classified transfers are excluded. These rows overlap the compensation research below and must not be added to it.</p>'+
        table(['Network','Recipient wallet','Registry label','Asset','Observed outflow','USD · priced subset','Logs','Recurrence'],groups,g=>[esc(chain(g.chain)),link(explorers[g.chain]+'/address/'+g.receiver,g.receiver),esc(confirmedRecipientRole(g.receiver)||historicalDevelopmentRole(g.receiver)||g.alias?.alias||'Unattributed'),flowAssetCell(g),vaultAmount(g.units),g.priced?usd(g.usd)+(g.priced<g.rows.length?' · partial':''):'—',fmt(g.rows.length,0),recurring.has(JSON.stringify([g.chain,g.receiver,g.token]))?'Recurring candidate':'Not established'])+'</details>');
}
// Public proposal terms and a community payroll estimate are context, not wallet accounting.
function teamCompensationTermsPanel(){
    const rebirth=link('https://gov.gains.trade/t/gns-gns-rebirth-plan/222','Rebirth discussion · community comment'),transition=link('https://gov.gains.trade/t/make-gains-great-again/226','3 Jun 2026 · transition proposal');
    const rows=[
        ['Outgoing team','Regular payroll estimate','$99,000 / month','Community estimate; includes Atlas and Crumbs',rebirth],
        ['Atlas','Regular payroll estimate','$24,500 / month','Community estimate; not a verified salary ledger',rebirth],
        ['Crumbs','Regular payroll estimate','$24,500 / month','Community estimate; April reference not established',rebirth],
        ['Other team members','Implied payroll remainder','$50,000 / month','Calculated remainder of the same estimate, not individual allocations',rebirth],
        ['Outgoing team','Salary continuation','Through formal handover','Proposed regular pay through May and applicable June 2026 days',transition],
        ['Long-term employees','Severance','4 months of reference pay','Proposed: 3 months at handover, 1 month after a further month',transition],
        ['Short-term employees','Severance','2 months of reference pay','Proposed; individual classifications unknown',transition],
        ['Atlas','Severance salary reference','$14,750 / month','Proposed tenure-average reference, not the regular payroll estimate',transition],
        ['Other employees','Severance salary reference','April 2026 salary','Proposed; individual salary records unavailable',transition],
        ['Crumbs','Severance and advisory','4 months full salary + $40,000 advisory','Proposed advisory: 4 × $10,000; salary amount not verified',transition],
        ['Seb','Personal compensation','—','No individual salary, severance or advisory total established by these sources',transition]
    ];
    return panel('Previous-team compensation disclosures','Publicly discussed terms, not independently verified actual payments. The two sources have different evidence status.',
        table(['Recipient / group','Payment type','Reported or proposed amount','Evidence status','Source'],rows,r=>[...r.slice(0,4).map(esc),r[4]])+
        '<p class="sub">The community payroll estimate includes the two named individuals and the remainder; do not add those rows to the team total. The June proposal names OC Vault funds and governance fund revenue as funding sources. Adoption, individual payment dates, exact salary references and actual settlement are not established by this table. No team-wide severance total or confirmed compensation paid is calculated. Historical development receipts and wallet holdings below are separate evidence.</p>');
}
function compensationReviewPanel(s,activePeriod){
    const groups=recurringPaymentGroups(s),visible=groups.slice(0,RECIPIENT_REVIEW_LIMIT);
    const lead=link('https://medium.com/gains-network/gns-tokenomics-plan-q3-2023-260c64ddd560','20 Jul 2023 · Gains tokenomics plan');
    const sources=table(['Disclosure','Reported or proposed figure','Evidence status'],[
        [lead,'16.33% of June 2023 trading fees','Reported development-fund fee share; not personal take-home pay'],
        [lead,'1.27M GNS','Reported fund holdings at announcement; not compensation received'],
        [lead,'1,000,000 GNS · one-year vest','Proposed one-time development-fund compensation; execution not verified here'],
        [link('https://medium.com/gains-network/gtrade-september-2023-recap-dbe361a7a1dd','Sep 2023 · protocol recap'),'Development-fund fee redirection','Protocol reported launch; individual mint execution not verified'],
        [link('https://app.blockworks.com/projects/gains-network/disclosures','2025 · token transparency disclosures'),'Contributor and operating costs funded by revenue','Policy disclosure; fiat payments possible; individual payments unknown'],
        [link('https://gov.gains.trade/t/gns-gns-rebirth-plan/222','2026 · Rebirth Plan'),'Team compensation transition','Proposal / research lead; not payment evidence'],
        [link('https://gov.gains.trade/t/make-gains-great-again/226','2026 · Make Gains Great Again'),'Performance-linked compensation','Proposal / research lead; not payment evidence'],
        [link('https://github.com/GainsNetwork/gTrade-v5/blob/master/contracts/GFarmTradingStorageV5.sol','Historical Gains trade v5 source'),'Development fee claim route','Source describes separate fee counters and payments; deployed-code equivalence not verified']
    ],r=>[r[0],esc(r[1]),esc(r[2])]);
    const monthRows=visible.flatMap(g=>g.months.map(([month,rows])=>{const values=rows.map(s.value).filter(v=>Number.isFinite(v)&&v>=0);return {g,month,rows,units:signedWalletRawUnits(String(rows.reduce((n,r)=>n+BigInt(r.raw),0n)),[...g.decimals][0]),usd:values.reduce((n,v)=>n+v,0),priced:values.length};}));
    return panel('Team & development compensation research','Protocol-level public disclosures and recurring external payment review. No individual compensation amount or salary is inferred from transfers.',
        '<h3>Founder / development fund and former team</h3>'+sources+'<p class="sub">Seb is publicly identified as founder and smart-contract developer in the transparency disclosures. The fund is not equivalent to personal income. No verified payment total for Seb or the former team is established by this dataset. Earlier fee routes, vesting, staking receipts, severance and fiat expenditure require separate evidence.</p>'+
        '<h3>Recurring external payment candidates</h3><p class="sub">Same network, recipient and token observed in at least two distinct months and two distinct transactions in the selected archive/date range. Recurrence does not establish salary, identity, employment or payment purpose. No private wallet attribution is attempted.</p>'+
        (visible.length?table(['Network','Recipient','Asset','Months observed','Transactions','Total units','USD · priced subset','Evidence'],visible,g=>[esc(chain(g.chain)),operationalRecipientAddress(g),flowAssetCell(g),fmt(g.months.length,0),fmt(g.transactions,0),vaultAmount(g.units),g.priced?usd(g.usd)+(g.priced<g.rows.length?' · partial':''):'—',protocolFlowDrillButton(g,g.rows,s.value,null,activePeriod,'recipient:recurring:'+g.receiver)]):'<p class="sub">No recurring groups meet the criteria in this selection. Missing archive history is not zero compensation.</p>')+
        (monthRows.length?'<details class="holdings-detail"><summary>Monthly payment evidence ('+monthRows.length+' rows)</summary>'+table(['Month','Network','Recipient','Asset','Native amount','USD · priced subset','Priced logs','Transactions'],monthRows,r=>[esc(r.month),esc(chain(r.g.chain)),operationalRecipientAddress(r.g),flowAssetCell(r.g),vaultAmount(r.units),r.priced?usd(r.usd)+(r.priced<r.rows.length?' · partial':''):'—',r.priced+' / '+r.rows.length,protocolFlowDrillButton(r.g,r.rows,s.value,r.month,activePeriod,'recipient:recurring:'+r.g.receiver)])+'</details>':'')+
        '<p class="sub">'+visible.length+' / '+groups.length+' qualifying asset groups displayed. Change archive and select all active periods for wider review. Only classified supported external wallet outflows are screened; unknown historical fund addresses, direct fee distributions, non-ERC-20 and fiat payments are not recovered by this panel.</p>');
}
function protocolFlowPanel(report,rows,activePeriod='all',operational=false){
    protocolFlowDrills=new Map();
    const s=protocolFlowSummary(report,rows), scans=arr(report?.intervals).filter(r=>['treasury','operating'].includes(r.role)&&(selectedChain==='all'||r.chain===selectedChain));
    const relevantScans=scans.filter(r=>{const lo=String(r.before_utc||'').slice(0,10),hi=String(r.after_utc||'').slice(0,10);return (!dailyMovementFrom||hi>=dailyMovementFrom)&&(!dailyMovementTo||lo<=dailyMovementTo);});
    const sum=k=>s.groups.reduce((a,g)=>a+g[k],0),priced=sum('inPriced')+sum('outPriced');
    const partialUsd=(v,n,total)=>n?usd(v)+(n<total?' · partial':''):total?'—':'—';
    const amount=(g,side)=>{const d=g.decimals.size===1?[...g.decimals][0]:null;return d===null?'—':vaultAmount(signedWalletRawUnits(String(side==='net'?g.inRaw-g.outRaw:g[side+'Raw']),d),'',side==='net');};
    const buckets=new Map();for(const r of s.verified){const k=movementBucket(r.day,dailyMovementGroup);if(!k)continue;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(r);}
    const byPeriod=[...buckets].sort((a,b)=>b[0].localeCompare(a[0])).flatMap(([period,rs])=>protocolFlowSummary(report,rs,s.value).groups.map(g=>({...g,period})));
    const matchingGroups=new Map();for(const r of s.verified){const k=JSON.stringify([r.chain,r.token,null]),pk=JSON.stringify([r.chain,r.token,movementBucket(r.day,dailyMovementGroup)]);for(const id of [k,pk]){if(!matchingGroups.has(id))matchingGroups.set(id,[]);matchingGroups.get(id).push(r);}}
    const flowCells=g=>[esc(chain(g.chain)),flowAssetCell(g),amount(g,'in'),amount(g,'out'),amount(g,'net'),partialUsd(g.inUsd,g.inPriced,g.inCount),partialUsd(g.outUsd,g.outPriced,g.outCount),g.inPriced+g.outPriced?usd(g.inUsd-g.outUsd):'—',fmt(g.inPriced+g.outPriced,0)+' / '+fmt(g.inCount+g.outCount,0),protocolFlowDrillButton(g,matchingGroups.get(JSON.stringify([g.chain,g.token,g.period??null]))||[],s.value,g.period??null,activePeriod)];
    const flowHeaders=['Network','Asset','Inflow · units','Outflow · units','Net · units','Inflow USD','Outflow USD','Net USD · priced subset','Priced logs','Transactions'];
    const expected=new Map();const expect=(c,t)=>{const token=addressKey(t);if(token&&(selectedChain==='all'||c===selectedChain)&&walletKnownToken({chain:c,token}))expected.set(c+'/'+token,{chain:c,token});};
    for(const c of arr(data?.chains))expect(c.chain,c.token);
    for(const v of arr(data?.vaults))expect(v.chain,v.asset);
    for(const w of arr(data?.wallet_tokens))expect(w.chain,w.token);
    for(const p of arr(data?.dex_positions))for(const t of arr(p.tokens))expect(p.chain,t.token);
    for(const g of s.groups)expected.delete(g.chain+'/'+g.token);
    const isGns=g=>arr(data?.chains).some(c=>c.chain===g.chain&&addressKey(c.token)===addressKey(g.token));
    const missingGns=[...expected.values()].filter(isGns);
    const mainGroups=[...s.groups,...missingGns.map(g=>({...g,noEvidence:true}))].sort((a,b)=>Number(isGns(b))-Number(isGns(a))||a.chain.localeCompare(b.chain));
    const noEvidence=[...expected.values()].filter(g=>!isGns(g)).sort((a,b)=>String(walletKnownToken(a)).localeCompare(String(walletKnownToken(b)))||a.chain.localeCompare(b.chain));

    const exchangeRows=(operational?[]:rows).filter(r=>r.scope==='Verified wallet exchange').map(r=>({...r,scope:['DAO treasury','Operating wallet'].includes(r.source)?'Outflow':'Inflow'}));
    const exchange=protocolFlowSummary(report,exchangeRows,s.value);
    const reviewRows=rows.filter(r=>r.scope==='Unresolved wallet exchange').map(r=>({...r,scope:['DAO treasury','Operating wallet'].includes(r.source)?'Outflow':'Inflow'}));
    const review=protocolFlowSummary(report,reviewRows,s.value);
    const reviewTable=review.groups.length?table(['Network','Asset','Inflow','Outflow','Inflow USD','Outflow USD','Evidence'],review.groups,g=>[esc(chain(g.chain)),flowAssetCell(g),amount(g,'in'),amount(g,'out'),partialUsd(g.inUsd,g.inPriced,g.inCount),partialUsd(g.outUsd,g.outPriced,g.outCount),protocolFlowDrillButton(g,review.verified.filter(r=>r.chain===g.chain&&r.token===g.token),review.value,null,activePeriod,'review')]):'';
    const exchangeTable=exchange.groups.length?table(flowHeaders,exchange.groups,g=>[esc(chain(g.chain)),flowAssetCell(g),amount(g,'in'),amount(g,'out'),amount(g,'net'),partialUsd(g.inUsd,g.inPriced,g.inCount),partialUsd(g.outUsd,g.outPriced,g.outCount),g.inPriced+g.outPriced?usd(g.inUsd-g.outUsd):'—',fmt(g.inPriced+g.outPriced,0)+' / '+fmt(g.inCount+g.outCount,0),protocolFlowDrillButton(g,exchange.verified.filter(r=>r.chain===g.chain&&r.token===g.token),exchange.value,null,activePeriod,'exchange')]):'<p class="sub">No verified exchange legs retained for this selection; activity may be incomplete.</p>';
    return panel(operational?'Observed operational wallet flows':'External collateral flows','Observed supported ERC-20 transfers between DAO / operating wallets and outside addresses. Trading Diamond and vault counterparty transfers, internal transfers, confirmed-role wallet movements, identified LP and custody interactions, verified and unresolved wallet exchanges and mint/burn are excluded.', '<span class="flow-preserve-links"></span>'+
        kpis(kpi('Observed inflow · priced subset',partialUsd(sum('inUsd'),sum('inPriced'),sum('inCount')),fmt(sum('inCount'),0)+' supported-token logs'),kpi(operational?'Unclassified outflow · priced subset':'Observed outflow · priced subset',partialUsd(sum('outUsd'),sum('outPriced'),sum('outCount')),fmt(sum('outCount'),0)+' supported-token logs'),kpi('Observed net · priced subset',priced?usd(sum('inUsd')-sum('outUsd')):'—','In minus out; incomplete scans / marks may change sign'),kpi('USD valuation coverage',fmt(priced,0)+' / '+fmt(s.verified.length,0),'Supported-token observations priced'))+
        '<p class="sub">Observed wallet transfers, not revenue or profit. Excludes identified exchange candidates and internal movements. Unmatched bridges and incomplete scans may affect totals. USD uses daily marks.</p>'+
        (mainGroups.length?table(flowHeaders,mainGroups,g=>g.noEvidence?[esc(chain(g.chain)),flowAssetCell(g),'—','—','—','—','—','—','—','<span class="sub">None retained</span>']:flowCells(g)):callout('No supported external transfer observations retained for this selection. This is not evidence of zero flows.'))+
        '<p class="sub">Configured GNS contracts remain visible even without retained external transfers. Dashes mean no retained evidence, not zero activity.</p>'+
        (operational?confirmedRoleTransferPanel(rows)+operationalRecipientPanel(s,activePeriod):'')+
        (operational?'<p class="sub">Unclassified transfers are not verified expenses. See Swaps for asset conversions.</p>':'<details class="holdings-detail"><summary>Verified wallet exchange flows ('+exchange.groups.length+' asset groups)</summary><p class="sub">Asset conversions, excluded from external totals. USD uses retained day marks, not execution proceeds.</p>'+exchangeTable+'</details>')+
        (review.groups.length?'<details class="holdings-detail"><summary>Unresolved exchange flows ('+review.verified.length+' logs)</summary><p class="sub">Excluded from unclassified flows; not verified swaps or costs.</p>'+reviewTable+'</details>':'')+
        (noEvidence.length?`<details class="holdings-detail"><summary>Supported assets without retained external observations (${noEvidence.length})</summary>${table(['Network','Asset','Inflow','Outflow','Net'],noEvidence,g=>[esc(chain(g.chain)),flowAssetCell(g),'—','—','—'])}<p class="sub">No observations retained in this selection; not proof of zero activity.</p></details>`:'')+
        `<details class="holdings-detail"><summary>Flows by selected time grouping (${byPeriod.length})</summary>${table(['period',...flowHeaders],byPeriod,g=>[esc(g.period),...flowCells(g)])}</details>`+
        `<p class="sub">${s.internal.filter(walletKnownToken).length} supported internal, contract, custody, LP, exchange or mint/burn logs separated. See Wallet transactions for retained evidence. Unverified token contracts are hidden.</p>`+
        `<details class="holdings-detail"><summary>Recorded scan coverage (${relevantScans.length})</summary><p class="sub">${relevantScans.length} recorded wallet intervals; ${relevantScans.filter(r=>r.incoming_complete===true&&r.outgoing_complete===true).length} complete in both directions. Counts do not establish continuous coverage. Date range only; active bucket may be narrower.</p>${table(['Network / address','Interval end','Incoming','Outgoing'],relevantScans.slice(0,100),r=>[esc(chain(r.chain))+' · '+addressLink(r.chain,r.wallet,r.source_label||r.role),esc(dt(r.after_utc)),esc(r.incoming_complete===true?'Complete as reported':'Incomplete'),esc(r.outgoing_complete===true?'Complete as reported':'Incomplete')])}</details>`);
}

let walletLedgerScope='all',walletLedgerAsset='all',walletLedgerEndpoint='wallets',walletLedgerPage='1';
function walletLedgerSelection(rows,scope='all',asset='all',endpoint='all',page='1'){
    const supported=rows.filter(walletKnownToken), assetKey=r=>r.chain+'/'+r.token;
    const filtered=supported.filter(r=>(scope==='all'||r.scope===scope)&&(asset==='all'||assetKey(r)===asset)&&(endpoint!=='wallets'||[r.source,r.recipient].some(x=>['DAO treasury','Operating wallet'].includes(x))));
    const pages=Math.max(1,Math.ceil(filtered.length/FLOW_DRILL_PAGE_SIZE)),current=Math.max(1,Math.min(pages,Number(page)||1));
    return {supported,filtered,rows:filtered.slice((current-1)*FLOW_DRILL_PAGE_SIZE,current*FLOW_DRILL_PAGE_SIZE),pages,current};
}
function walletTransactionLedger(report,rows){
    const s=protocolFlowSummary(report,rows),supported=rows.filter(walletKnownToken);
    const assets=new Map();for(const r of supported)assets.set(r.chain+'/'+r.token,chain(r.chain)+' · '+displayTokenSymbol(walletKnownToken(r))+' · '+r.token.slice(0,8)+'…'+r.token.slice(-4));
    const asset=assets.has(walletLedgerAsset)?walletLedgerAsset:'all',p=walletLedgerSelection(rows,walletLedgerScope,asset,walletLedgerEndpoint,walletLedgerPage);
    const addr=(r,x,label)=>link(explorers[r.chain]+'/address/'+x,(label?label+' · ':'')+x.slice(0,8)+'…'+x.slice(-4));
    const scopes=['Inflow','Outflow','Within tracked addresses','LP pool interaction','Protocol custody interaction','Contract counterparty transfer','Verified wallet exchange','Unresolved wallet exchange','Mint / burn / sink'];
    return panel('Supported-token transaction ledger','Retained ERC-20 logs only; unrecognized contracts are excluded. A transaction can contain several transfer logs. Internal movements and swaps are not expenditure. Contract counterparty transfers may be trader collateral, settlement, LP flows or other activity; not automatically protocol revenue or expenditure. LP pool interaction is a review category, not proof of ownership or liquidity action.', '<span class="flow-preserve-links"></span>'+`<div class="wallet-movement-controls">${selector('walletLedgerScope',[['all','All classifications'],...scopes.map(x=>[x,x])],walletLedgerScope)}${selector('walletLedgerAsset',[['all','All supported assets'],...assets],asset)}${selector('walletLedgerEndpoint',[['all','All tracked endpoints'],['wallets','DAO / operating wallets only']],walletLedgerEndpoint)}${selector('walletLedgerPage',Array.from({length:p.pages},(_,i)=>[String(i+1),'Page '+(i+1)+' / '+p.pages]),String(p.current))}</div>`+
    `<p class="sub">${fmt(p.filtered.length,0)} of ${fmt(p.supported.length,0)} supported logs · Page ${p.current} / ${p.pages} · ${fmt(new Set(p.filtered.map(r=>r.chain+'/'+r.transaction)).size,0)} transactions</p>`+
    table(['time','Network','Asset','Classification','Amount · exact','USD · day mark','From','To','Transaction','Log index'],p.rows,r=>[esc(auditClaimTime(r)),esc(chain(r.chain)),flowAssetCell(r),esc(r.scope),esc(signedWalletRawUnits(r.raw,r.decimals)??r.raw+' raw'),usd(s.value(r)),addr(r,r.from,r.source),addr(r,r.to,r.recipient),txLink(r.chain,r.transaction),esc(r.log_index)],true));
}
// Use the existing deduplicated ledger; never expand private-address tracking or change flow totals.
function confirmedRoleTransferGroups(rows){
    const roles=walletRoleEvidence();if(!roles.length)return [];
    const roleOf=(c,a)=>confirmedFlowRole(c,a,roles);
    const groups=new Map();
    for(const r of rows){
        const from=roleOf(r.chain,r.from),to=roleOf(r.chain,r.to);
        if(!from||!to||from===to||!walletKnownToken(r)||!Number.isInteger(r.decimals)||r.decimals<0||r.decimals>36)continue;
        const key=JSON.stringify([r.chain,r.token,from,to]),g=groups.get(key)||{chain:r.chain,token:r.token,from,to,rows:[],raw:0n,decimals:new Set(),txs:new Set()};
        g.rows.push(r);g.raw+=BigInt(r.raw);g.decimals.add(r.decimals);g.txs.add(r.transaction);groups.set(key,g);
    }
    return [...groups.values()].sort((a,b)=>a.chain.localeCompare(b.chain)||a.from.localeCompare(b.from)||a.to.localeCompare(b.to)||a.token.localeCompare(b.token));
}
function confirmedRoleTransferPanel(rows){
    if(!walletRoleEvidence().length)return '';
    const groups=confirmedRoleTransferGroups(rows),detail=groups.flatMap(g=>g.rows.map(r=>({...r,fromRole:g.from,toRole:g.to}))).sort((a,b)=>b.timestamp-a.timestamp||b.log_index-a.log_index);
    return panel('Transfers between confirmed wallet roles','Existing retained ERC-20 logs in the selected archive and date/network range. Current role labels do not establish historic ownership. These role-to-role logs are separated from unclassified external flows, not established historical expenses.',
        (groups.length?table(['Network','From role','To role','Asset','Native turnover','Logs','Transactions'],groups,g=>[esc(chain(g.chain)),esc(g.from),esc(g.to),flowAssetCell(g),g.decimals.size===1?vaultAmount(signedWalletRawUnits(g.raw.toString(),[...g.decimals][0])):'—',fmt(g.rows.length,0),fmt(g.txs.size,0)]):'<p class="sub">No matching supported logs retained for this selection. Not evidence of zero historical transfers.</p>')+
        (detail.length?'<details class="holdings-detail"><summary>Recent transaction evidence ('+Math.min(detail.length,50)+' / '+detail.length+' logs)</summary>'+table(['Time','Network','From role','To role','Asset','Amount','Transaction'],detail.slice(0,50),r=>[esc(dt(new Date(r.timestamp*1000).toISOString())),esc(chain(r.chain)),esc(r.fromRole),esc(r.toRole),flowAssetCell(r),vaultAmount(signedWalletRawUnits(r.raw,r.decimals)),txLink(r.chain,r.transaction)])+'</details>':'')+'<p class="sub">Only confirmed role endpoints in the existing archive; the two unconfirmed wallets are not added as tracked owners. No independent new wallet scans, inferred common control, or payment-purpose classification.</p>');
}
function treasuryWalletFlowIntervals(report,chainFilter,include){
    const assets=new Map();
    const unsigned=value=>typeof value==='string'&&/^\d{1,100}$/.test(value);
    for(const interval of arr(report?.intervals)){
        const wallet=addressKey(interval.wallet),blocks=arr(interval.blocks),times=arr(interval.block_times);
        if(!wallet||!['treasury','operating'].includes(interval.role)||
            (chainFilter!=='all'&&interval.chain!==chainFilter)||blocks.length!==2||times.length!==2||
            ![...blocks,...times].every(Number.isSafeInteger)||blocks[0]<1||blocks[1]<blocks[0]||
            times[0]<1||times[1]<=times[0]||times[1]>253402300799)continue;
        const day=timestamp=>new Date(timestamp*1000).toISOString().slice(0,10);
        if(!include(day(times[0]),day(times[1])))continue;
        const balances=arr(interval.balance_reconciliation);
        for(const row of balances){
            const token=addressKey(row?.token);
            const identity={chain:interval.chain,wallet,role:interval.role,token};
            const decimals=row?.decimals;
            if(!token||!walletKnownToken(identity)||
                balances.filter(balance=>addressKey(balance?.token)===token).length!==1||
                !Number.isInteger(decimals)||decimals<0||decimals>36||
                ![row.opening_raw,row.closing_raw].every(unsigned))continue;
            const key=JSON.stringify([interval.chain,wallet,interval.role,token,decimals]);
            const opening=BigInt(row.opening_raw),closing=BigInt(row.closing_raw);
            const conflict=row.status==='conflicting_transfers';
            const amounts=[row.inflow_raw,row.outflow_raw].every(unsigned);
            if(!amounts&&!conflict)continue;
            const received=amounts?BigInt(row.inflow_raw):null,sent=amounts?BigInt(row.outflow_raw):null;
            const residual=amounts?closing-opening-received+sent:null;
            const both=interval.incoming_complete===true&&interval.outgoing_complete===true&&row.both_directions_scanned===true;
            const status=conflict?'Conflicting logs':!both?'Partial scan':residual!==0n?'Balance difference':'Reconciled';
            const item={...identity,decimals,opening,closing,received,sent,residual,status,
                first:blocks[0],last:blocks[1],start:times[0],end:times[1],count:1};
            if(!assets.has(key))assets.set(key,[]);
            assets.get(key).push(item);
        }
    }
    const result=[];
    for(const rows of assets.values()){
        rows.sort((a,b)=>b.last-a.last||b.first-a.first);
        const [latest,...older]=rows;
        if(older[0]?.last===latest.last)continue;
        const rolled={...latest};
        if(rolled.status==='Reconciled'){
            for(const prior of older){
                if(prior.last>=rolled.first||prior.last<rolled.first-1)break;
                if(prior.status!=='Reconciled'||prior.closing!==rolled.opening||prior.end!==rolled.start)break;
                rolled.first=prior.first;
                rolled.start=prior.start;
                rolled.opening=prior.opening;
                rolled.received+=prior.received;
                rolled.sent+=prior.sent;
                rolled.count++;
            }
        }
        result.push(rolled);
    }
    return result.sort((a,b)=>b.end-a.end||a.chain.localeCompare(b.chain));
}
function treasuryWalletFlowPanel(report,activePeriod){
    const include=(start,end)=>(!dailyMovementFrom||start>=dailyMovementFrom)&&
        (!dailyMovementTo||end<=dailyMovementTo)&&
        (!report.archive_month||end.startsWith(report.archive_month))&&
        (activePeriod==='all'||movementBucket(end,dailyMovementGroup)===activePeriod);
    const rows=treasuryWalletFlowIntervals(report,selectedChain,include);
    const time=stamp=>new Date(stamp*1000).toISOString().slice(0,16).replace('T',' ');
    const amount=(raw,d)=>raw===null?'—':vaultAmount(signedWalletRawUnits(raw.toString(),d));
    return researchDetails('treasury/audited-wallet-flows','Audited wallet inflows and outflows',()=>
        '<p class="sub">Latest retained interval per wallet and token. Adjacent reconciled intervals are joined when their block times and boundary balances agree. Amounts are native ERC-20 units and include transfers between treasury accounts.</p>'+
        (rows.length?table(['Account','Asset','Interval (UTC)','Scans','Opening','Inflow','Outflow','Closing','Residual','Status'],rows,r=>[
            esc(chain(r.chain)+' · '+(r.role==='treasury'?'DAO treasury':'Operating wallet'))+' '+auditAddr(r.chain,r.wallet),
            flowAssetCell(r),time(r.start)+' → '+time(r.end),String(r.count),
            ...['opening','received','sent','closing','residual'].map(key=>amount(r[key],r.decimals)),r.status]):
            '<p class="empty">Audited gross flows are unavailable for this selection. New governance audits include opening and closing balances.</p>'));
}
function dailyMovementPanel(role,view='legacy'){
    const report=dailyGovernance, staking=role==='staking', title=staking?'Staking contract movements':view==='compensation'?'Previous team':view==='external'?'Operational costs':view==='ledger'?'Wallet transactions':'Wallet activity';
    const wallet=staking?'0x7edde7e5900633f698eab0dbc97de640fc5dc015':'0xc07eed650ab255190ca9766162cfb47cfdf72f3a';
    const source=`<p class="sub">${addressLink('arbitrum',wallet,'Arbitrum contract')} · ${link('https://debank.com/profile/'+wallet,'DeBank portfolio')} · <a href="${report?.archive_month&&dailyArchiveMonths.includes(report.archive_month)?'governance-'+esc(report.archive_month)+'.json':'governance_daily.json'}" target="_blank" rel="noopener noreferrer">${report?.archive_parts?'Archive descriptor JSON':'Daily archive JSON'} ↗</a></p>`;
    const desc=staking?'Staking custody is separate from DAO assets.':'ERC-20 movements by wallet. Transfers between the treasury and operating wallet appear in both ledgers; claims are not additive.';
    if(!report&&view==='compensation'){
        const polygon=developmentFundFlowEvidence();
        return developerWalletReceiptPanel(developerWalletReceipts(null,polygon),polygon)+callout(dailyGovernanceMessage||'Loading daily archive…');
    }
    if(!report)return panel(title,desc,(!staking&&view==='legacy'?'<h3>Daily wallet movements</h3>':'')+source+callout(dailyGovernanceMessage||'Loading daily archive…'));
    const scope=r=>(r.role===role||!staking&&['governance_claim','operating'].includes(r.role))&&(selectedChain==='all'||r.chain===selectedChain);
    const inRange=r=>(!dailyMovementFrom||r.day>=dailyMovementFrom)&&(!dailyMovementTo||r.day<=dailyMovementTo);
    const active=staking||view==='legacy'?report.daily.filter(r=>scope(r)&&inRange(r)&&activeMovement(r)&&movementBucket(r.day,dailyMovementGroup)):[];
    const outgoing=staking?[]:protocolFlowRows(report).filter(inRange);
    const polygon=view==='compensation'?developmentFundFlowEvidence():null;
    const receipts=view==='compensation'?developerWalletReceipts(report,polygon,outgoing).filter(inRange):[];
    const dayRows=view==='compensation'?receipts:!staking&&view!=='legacy'?outgoing.filter(r=>walletKnownToken(r)&&(view!=='external'||['Inflow','Outflow'].includes(r.scope)||r.scope==='Verified wallet exchange')):[...active,...outgoing];
    const exchangeCandidates=[]; // swaps have their own route; no duplicate exchange rendering
    const days=[...new Set([...dayRows,...exchangeCandidates].map(r=>movementBucket(r.day,dailyMovementGroup)).filter(Boolean))].sort().reverse();
    const day=days.includes(dailyMovementDay)?dailyMovementDay:'all', choose=r=>day==='all'||movementBucket(r.day,dailyMovementGroup)===day;
    const periodLabel=({day:'day',week:'Week starting (Monday)',month:'month',period:'Selected period'})[dailyMovementGroup];
    const archive=selector('dailyMovementMonth',[['recent','Recent 90 calendar days'],...dailyArchiveMonths.map(m=>[m,m])],dailyMovementMonth);
    const groups=selector('dailyMovementGroup',[['day','Daily'],['week','Weekly'],['month','Monthly'],['period','Selected period total']],dailyMovementGroup);
    const activePeriod=dailyMovementGroup==='period'?'':selector('dailyMovementDay',[['all','All active '+({day:'days',week:'weeks',month:'months'})[dailyMovementGroup]],...days.map(d=>[d,d])],day);
    const dateForm=`<form id="walletMovementRange" class="wallet-date-range"><div class="filters"><label for="walletMovementFrom">From</label><input id="walletMovementFrom" type="date" value="${esc(dailyMovementFrom)}"></div><div class="filters"><label for="walletMovementTo">To</label><input id="walletMovementTo" type="date" value="${esc(dailyMovementTo)}"></div><div class="wallet-date-actions"><button type="submit">Apply</button><button type="button" id="walletMovementClear">Clear</button></div></form>`;
    if(!staking&&view!=='legacy'){
        const controls=`<div class="wallet-movement-controls">${archive}${groups}${activePeriod}${dateForm}</div>`;
        const selected=outgoing.filter(choose);
        if(view==='compensation'){
            protocolFlowDrills=new Map();
            return panel('Developer receipt filters','Choose the retained archive and UTC dates.', '<span class="daily-wallet-ledger"></span>'+(dailyGovernanceMessage?callout(dailyGovernanceMessage):'')+controls+`<details class="holdings-detail"><summary>Sources &amp; archive</summary>${source}</details>`)+developerWalletReceiptPanel(receipts.filter(choose),polygon)+
                researchDetails('treasury/team-research','Unattributed recipients and public compensation disclosures',()=>{const summary=protocolFlowSummary(report,selected);return previousTeamWalletPanel(summary)+compensationReviewPanel(summary,day);});
        }
        return panel(title,view==='external'?'Observed external DAO / operating wallet transfers; not verified expenses or profit.':'Audit retained supported-token transfers, including internal movements, LP interactions and verified exchanges.', '<span class="daily-wallet-ledger"></span>'+(dailyGovernanceMessage?callout(dailyGovernanceMessage):'')+controls+(view==='external'?operationalCoveragePanel(report)+protocolFlowPanel(report,selected,day,true):confirmedRoleTransferPanel(selected)+treasuryWalletFlowPanel(report,day)+walletTransactionLedger(report,selected))+`<details class="holdings-detail"><summary>Sources &amp; archive</summary>${source}</details>`);
    }
    const selectedRows=active.filter(choose),dailyRows=selectedRows.filter(r=>staking||walletKnownToken(r)&&nonzeroWalletRow(r)),unverified=staking?[]:selectedRows.filter(r=>!walletKnownToken(r)),rows=movementTotals(dailyRows,dailyMovementGroup);
    const events=report.events.filter(r=>scope(r)&&inRange(r)&&choose(r)).slice(0,200);
    const scans=report.intervals.filter(scope);
    const roleLabel=r=>r.role==='governance_claim'?'Governance claim':r.role==='operating'?'Operating wallet':staking?'Staking custody':'DAO treasury';
    const transferAmount=(r,k)=>r[k+'_units']==null?(r[k+'_raw']!=null?esc(r[k+'_raw']+' raw'):'—'):vaultAmount(r[k+'_units']);
    const eventAmount=r=>r.kind==='claim'?(r.claimed_units==null?esc(r.claimed_raw+' raw'):vaultAmount(r.claimed_units)):(r.units==null?esc(r.raw+' raw'):vaultAmount(r.units));
    const tokenLabel=r=>assetContractCell(r.chain,r.token,displayTokenSymbol(walletKnownToken(r)||String(r.token||'').slice(0,8)+'…'));
    return panel(title,desc,'<span class="daily-wallet-ledger"></span>'+(dailyGovernanceMessage?callout(dailyGovernanceMessage):'')+
        `<div class="wallet-movement-controls">${archive}${groups}${activePeriod}${dateForm}</div>`+
        (!staking?protocolFlowPanel(report,outgoing.filter(choose),day)+protocolGnsTradesPanel(filtered(report.wallet_exchange_candidates).filter(r=>inRange(r)&&choose(r)),dailyMovementGroup,periodLabel)+'<h3>Daily wallet movements</h3>':'')+
        `<p class="sub wallet-movement-summary"><strong>${new Set(dailyRows.map(r=>r.day)).size} active UTC days · ${rows.length} aggregated token / wallet rows</strong> · Selected archive only. ${info('Dates use actual block timestamps. Observed totals are not guaranteed complete calendar days. Zero in a row means no event of that direction was retained. Token units are never added across assets. USD summaries use retained daily marks; unknown tokens are not valued. Weekly and monthly boundary periods may be partial.')}</p>`+
        `<details class="holdings-detail wallet-source-links"><summary>Sources &amp; archive</summary>${source}</details>`+
        (rows.length?table([periodLabel,'Chain / wallet','Token','In','Out','Between wallets in','Between wallets out','Claimed','Events','Active days'],rows,r=>[esc(r.day),esc(chain(r.chain)+' / '+roleLabel(r))+(r.wallet?' · '+auditAddr(r.chain,r.wallet):''),tokenLabel(r),r.role==='governance_claim'?'—':transferAmount(r,'in'),r.role==='governance_claim'?'—':transferAmount(r,'out'),r.role==='governance_claim'?'—':transferAmount(r,'internal_in'),r.role==='governance_claim'?'—':transferAmount(r,'internal_out'),r.role==='governance_claim'?transferAmount(r,'claim'):'—',fmt(r.transfers+r.claims,0),fmt(r.activeDays,0)]):callout('No dated events retained for this selection. Check scan coverage; this is not evidence of zero movements.'))+
        (unverified.length?`<details class="holdings-detail"><summary>Unverified token activity (${unverified.length} daily rows)</summary><p class="sub">Unrecognized contracts may include imitation tokens or unsolicited transfers; not included in financial summaries. No assumption of authorization or value.</p>${table([periodLabel,'Chain / wallet','Token contract','In','Out','Events'],movementTotals(unverified,dailyMovementGroup),r=>[esc(r.day),esc(chain(r.chain)+' / '+roleLabel(r)),assetContractCell(r.chain,r.token),transferAmount(r,'in'),transferAmount(r,'out'),fmt(r.transfers+r.claims,0)])}</details>`:'')+
        (!staking&&scans.some(r=>arr(r.balance_reconciliation).length)?`<details class="holdings-detail"><summary>Wallet balance reconciliation</summary><p class="sub">Pinned snapshot balance change minus retained ERC-20 transfer net. Residuals are diagnostic; wrapping, rebasing and incomplete scans may affect them.</p>${table(['Network / wallet','Interval end','Token','Balance change','Transfer net','Residual','Status'],scans.flatMap(r=>arr(r.balance_reconciliation).map(t=>({...t,chain:r.chain,wallet:r.wallet,after_utc:r.after_utc}))).slice(0,200),r=>[esc(chain(r.chain))+' '+auditAddr(r.chain,r.wallet),esc(dt(r.after_utc)),tokenLabel(r),vaultAmount(signedWalletRawUnits(r.balance_delta_raw,r.decimals)),vaultAmount(signedWalletRawUnits(r.transfer_net_raw,r.decimals)),vaultAmount(signedWalletRawUnits(r.residual_raw,r.decimals)),esc(r.status)])}</details>`:'')+
        (!staking&&dailyRows.length&&(report.usd_scope||dailyRows.some(r=>num(r.price_usd)!==null))?dailyUsdFlows(dailyRows,report,dailyMovementGroup,periodLabel):'')+
        `<details class="holdings-detail"><summary>Transaction evidence (${events.length} shown, newest first; up to 200)</summary>${table(['time','Chain / wallet','Token','Amount','From','To / recipient','Classification','Transaction'],events,r=>[esc(dt(new Date(r.timestamp*1000).toISOString())),esc(chain(r.chain)+' / '+roleLabel(r)),tokenLabel(r),eventAmount(r),auditAddr(r.chain,r.from),auditAddr(r.chain,r.to||r.recipient),esc(r.kind==='claim'?'Claim':r.movement_scope==='treasury_operating'?'Treasury ↔ operating':'Other transfer'),txLink(r.chain,r.transaction)])}</details>`+
        `<details class="holdings-detail"><summary>Archive scan coverage (${scans.length} intervals; latest 100)</summary><p class="sub">Wallet-wide ERC-20 log queries are bounded and may fail. Native transfers, older unobserved tokens and DeFi positions are not covered by this archive. Intervals may overlap or leave gaps.</p>${table(['Chain / wallet','Snapshot interval','Incoming scan','Outgoing scan','Errors'],scans.slice(0,100),r=>[esc(chain(r.chain))+' '+auditAddr(r.chain,r.wallet),esc(dt(r.before_utc)+' → '+dt(r.after_utc)),esc(r.incoming_complete===true?'Complete as reported':'Incomplete'),esc(r.outgoing_complete===true?'Complete as reported':'Incomplete'),esc(arr(r.errors).join('; ')||'—')])}<p class="sub">Undated or unidentified claim/transfer rows excluded across archive: ${esc(report.undated_or_unidentified_rows??'—')}. Invalid reports: ${esc(report.invalid_reports??'—')}.</p></details>`);
}
function operationalCoverageRows(report){
    const groups=new Map();
    for(const r of arr(report?.intervals)){
        const wallet=addressKey(r.wallet),b=arr(r.blocks);
        if(!wallet||!['treasury','operating'].includes(r.role)||(selectedChain!=='all'&&r.chain!==selectedChain)||b.length!==2||!b.every(Number.isSafeInteger)||b[0]<0||b[1]<b[0])continue;
        const key=JSON.stringify([r.chain,r.role,wallet]);
        if(!groups.has(key))groups.set(key,{chain:r.chain,role:r.role,wallet,all:[],out:[],both:[],from:null,to:null});
        const g=groups.get(key),span=[b[0],b[1]];g.all.push(span);
        if(r.outgoing_complete===true)g.out.push(span);
        if(r.outgoing_complete===true&&r.incoming_complete===true)g.both.push(span);
        if(typeof r.before_utc==='string'&&(!g.from||r.before_utc<g.from))g.from=r.before_utc;
        if(typeof r.after_utc==='string'&&(!g.to||r.after_utc>g.to))g.to=r.after_utc;
    }
    function covered(spans){let total=0,end=-1;for(const [a,b] of spans.sort((x,y)=>x[0]-y[0])){total+=Math.max(0,b-Math.max(end,a-1));end=Math.max(end,b);}return total;}
    return [...groups.values()].map(g=>{const span=Math.max(...g.all.map(b=>b[1]))-Math.min(...g.all.map(b=>b[0]))+1,recorded=covered(g.all),out=covered(g.out),both=covered(g.both);return {...g,span,recorded,out,both,gap:span-recorded};});
}
function operationalCoveragePanel(report){
    const rows=operationalCoverageRows(report);
    return '<details class="holdings-detail" open><summary>Operational-cost scan coverage</summary><p class="sub">Whole selected archive and network, independent of the payment date filter. Recorded inclusive scan ranges are unioned per wallet. Only retained reported-complete ERC-20 scans count. Gaps outside the first/last retained interval, native transfers, unknown wallets, off-chain costs and token pricing are not covered.</p>'+ (rows.length?table(['Network / wallet','Retained interval','Recorded blocks','Outgoing complete','Both directions complete','Outgoing incomplete inside span','Unscanned blocks inside span'],rows,r=>[esc(chain(r.chain)+' / '+r.role)+' '+auditAddr(r.chain,r.wallet),esc(dt(r.from)+' → '+dt(r.to)),fmt(r.recorded,0)+' / '+fmt(r.span,0),fmt(r.out,0)+' / '+fmt(r.span,0),fmt(r.both,0)+' / '+fmt(r.span,0),fmt(r.span-r.out,0),fmt(r.gap,0)]):callout('No eligible wallet scan intervals retained; operational coverage unknown.'))+'<p class="sub">Complete log scans are not proof of complete compensation accounting.</p></details>';
}
function dailyUsdFlows(rows,report,mode='day',periodLabel='day'){
    const groups=new Map();
    for(const r of rows){const bucket=movementBucket(r.day,mode);if(!bucket)continue;const key=JSON.stringify([bucket,r.chain,r.role,r.wallet||null]);let g=groups.get(key);if(!g){g={day:bucket,chain:r.chain,role:r.role,wallet:r.wallet,priced:0,count:0,fields:{},quotes:[]};groups.set(key,g);}g.count++;
        if(num(r.price_usd)===null)continue;g.priced++;g.quotes.push(r);
        for(const f of ['in','out','claim','internal_in','internal_out','external_in','external_out']){const v=num(r[f+'_usd']);if(v!==null)g.fields[f]=(g.fields[f]??0)+v;}}
    const groupsArray=[...groups.values()];
    return `<details class="holdings-detail" data-pref="treasury/daily-usd"><summary>USD movements · selected grouping</summary><p class="sub">${esc(report.usd_scope||'Indicative same-day price marks.')} Claims and mirrored internal transfers must not be added across accounts. USD sums use available original daily price marks only; incomplete pricing is partial, not zero.</p>${table([periodLabel,'Network / account','In · USD','Out · USD','Internal in','Internal out','External out','Claimed','Priced daily rows'],groupsArray,g=>[esc(g.day),esc(chain(g.chain)+' / '+(g.role==='governance_claim'?'Claims':g.role==='operating'?'Operating':'Treasury'))+(g.wallet?' · '+auditAddr(g.chain,g.wallet):''),g.role==='governance_claim'?'—':usd(g.fields.in),g.role==='governance_claim'?'—':usd(g.fields.out),g.role==='governance_claim'?'—':usd(g.fields.internal_in),g.role==='governance_claim'?'—':usd(g.fields.internal_out),g.role==='governance_claim'?'—':usd(g.fields.external_out),g.role==='governance_claim'?usd(g.fields.claim):'—',esc(g.priced+'/'+g.count)])}<details><summary>Historical price evidence</summary>${table(['day','Network','Token','USD mark','Quote','Source'],rows.filter(r=>num(r.price_usd)!==null),r=>[esc(r.day),esc(chain(r.chain)),assetContractCell(r.chain,r.token,r.token),usd(r.price_usd),num(r.price_timestamp)===null?'—':esc(dt(new Date(r.price_timestamp*1000).toISOString())),link(r.price_source,'Price quote')])}</details></details>`;
}
// The latest audit is one snapshot interval, not the retained claims history.
function auditClaimTime(r){const t=num(r.timestamp),d=t===null?null:new Date(t*1000);return d&&Number.isFinite(d.getTime())?dt(d.toISOString()):r.day||'—';}
function governanceArchiveClaims(){
    const report=dailyGovernance;
    if(!report)return '<p class="sub">'+esc(dailyGovernanceMessage||'Loading retained claim history…')+'</p>';
    const events=arr(report.events).filter(r=>r.kind==='claim'&&r.role==='governance_claim'&&(selectedChain==='all'||r.chain===selectedChain)).sort((a,b)=>(num(b.timestamp)??0)-(num(a.timestamp)??0));
    const scope=report.archive_month||'Recent 90-day archive';
    const exact=r=>r.recipient_status==='unique exact-amount ERC20 transfer from Diamond';
    return '<div class="audit-history"><h3>Retained claim history</h3><p class="sub">'+esc(scope)+' · '+esc(fmt(events.length,0))+' observed claim events'+(events.length?' · Latest: '+esc(auditClaimTime(events[0])):'')+' · Partial historical coverage possible</p>'+
        (events.length?table(['time','Chain / vault','Claimed units','Treasury match','Transaction'],events.slice(0,20),r=>[esc(auditClaimTime(r)),esc(chain(r.chain)+' / '+(r.vault||'Collateral '+r.collateral_index)),vaultAmount(r.claimed_units),exact(r)?yes(r.recipient_matches_configured_treasury):'—',txLink(r.chain,r.transaction)])+(events.length>20?'<p class="sub">Latest 20 events shown. Full archive: <a href="governance_daily.json">Recent archive JSON</a>.</p>':''):'<p class="sub">No retained claims for this selection. Missing intervals are not zero activity.</p>')+'</div>';
}
function governanceMovementPanel(){
    const report=governanceReport;
    const controls=`<details class="holdings-detail" data-pref="treasury/audit-tools"><summary>Audit tools</summary><div class="filters governance-controls"><button type="button" id="governanceOpen">Open local audit</button><input id="governanceFile" type="file" accept="application/json,.json" hidden><button type="button" id="governanceReload">${governanceOrigin==='local'?'Return to published audit':'Retry published audit'}</button>${governanceOrigin==='published'?'<a class="button" href="governance_audit.json" download>Download audit JSON</a>':''}</div></details>`;
    const message=governanceMessage?callout(governanceMessage):'';
    if(!report)return panel('Governance fee movements','Pending balances alone do not prove a claim or transfer.',(message||callout(local?'Published audit not loaded in local snapshot mode.':'Loading published governance audit automatically…'))+governanceArchiveClaims()+controls);
    const expected=selectedChain==='all'?['arbitrum','base','megaeth','polygon']:[selectedChain];
    const entries=Object.entries(report.chains).filter(([c])=>expected.includes(c));
    const rows=k=>entries.flatMap(([c,r])=>arr(r[k]).map(x=>({...x,chain:c})));
    const pending=rows('pending_changes'),claims=rows('claims'),outflows=rows('treasury_outflows');
    const checked=entries.filter(([,r])=>r.claim_scan_complete===true&&!r.errors.some(e=>/claim|event layout/i.test(e))).length;
    const clean=entries.filter(([,r])=>r.claim_scan_complete===true&&!r.errors.length&&r.configured_treasury).length;
    const exact=claims.filter(r=>r.recipient_status==='unique exact-amount ERC20 transfer from Diamond'&&/^0x[0-9a-f]{40}$/i.test(r.recipient||''));
    const matched=exact.filter(r=>r.recipient_matches_configured_treasury===true);
    const pendingDrops=pending.filter(r=>num(r.net_change)!==null&&num(r.net_change)<0),pendingRises=pending.filter(r=>num(r.net_change)!==null&&num(r.net_change)>0);
    const complete=checked===expected.length, outflowComplete=clean===expected.length;
    const coverage=table(['Chain','Scanned blocks','Claim scan','Reported errors','Configured treasury'],expected.map(c=>[c,report.chains[c]]),([c,r])=>[esc(chain(c)),esc(Array.isArray(r?.blocks)?r.blocks.map(x=>fmt(x,0)).join(' – '):'—'),esc(!r?'Not audited':r.claim_scan_complete===true&&!r.errors.some(e=>/claim|event layout/i.test(e))?'Complete as reported':r.claim_scan_complete===false?'Incomplete':'Unverified'),r?fmt(r.errors.length,0):'—',auditAddr(c,r?.configured_treasury)]);
    const issues=entries.flatMap(([c,r])=>r.errors.map(e=>({chain:c,error:e})));
    const earlier=Date.parse(report.after_utc)<Date.parse(data.observed_at);
    const intervalDays=(Date.parse(report.after_utc)-Date.parse(report.before_utc))/86400000;
    const intervalLabel=Number.isFinite(intervalDays)&&intervalDays>=0?' · '+fmt(intervalDays,3)+' days':'';
    const status=complete?'Claim scans complete':'Partial claim coverage';
    const origin=governanceOrigin==='local'?'Local audit override':'Published audit';
    const recipient=r=>exact.includes(r)?auditAddr(r.chain,r.recipient):'—';
    const claimText=claims.length?`${fmt(claims.length,0)} claim event(s) observed.`:complete?'No claim events found in this interval.':'No claim events retained; scan coverage is incomplete.';
    const outflowText=outflows.length?`${fmt(outflows.length,0)} monitored collateral outflow(s) observed.`:outflowComplete?'No monitored collateral outflows found in this interval.':'No outflows retained; scan coverage is incomplete.';
    return panel('Governance fee movements','Latest pinned snapshot interval and separately retained claim history. Pending changes are not amounts claimed; treasury outflows are not proven spending of a particular claim.',
        message+`<div class="audit-status"><strong>${esc(origin)} · ${esc(status)} (${checked}/${expected.length})</strong><span>${esc(dt(report.before_utc))} → ${esc(dt(report.after_utc))}${esc(intervalLabel)}${earlier?' · Earlier than dashboard snapshot':''}</span></div>`+
        '<h3>Latest audit interval</h3>'+kpis(kpi('Claim events',claims.length||complete?fmt(claims.length,0):'—',complete?'Complete as reported':'Observed, partial coverage'),kpi('Pending fee decreases',pending.length?fmt(pendingDrops.length,0):'—',pendingRises.length+' increases · '+pending.length+' comparable balances'),kpi('Treasury recipient matches',claims.length?fmt(matched.length,0):'—',claims.length?exact.length+' exact transfers':'No claims to match'),kpi('Monitored treasury outflows',outflows.length||outflowComplete?fmt(outflows.length,0):'—','Collateral tokens only'))+
        `<p class="sub audit-result">${esc(claimText)} ${esc(outflowText)}</p>`+
        (claims.length?'<h3>Claim transactions and recipients</h3>'+table(['Chain / vault','Claimed units','Block','Immediate recipient','Treasury match','Verification','Transaction'],claims,r=>[esc(chain(r.chain)+' / '+(r.vault||'Collateral '+r.collateral_index)),vaultAmount(r.claimed_units),fmt(r.block,0),recipient(r),exact.includes(r)?yes(r.recipient_matches_configured_treasury):'—',esc(r.recipient_status||'Unverified')+(arr(r.candidate_transfers).length?' '+detailsButton(arr(r.candidate_transfers).filter(t=>t&&typeof t==='object').map((t,i)=>['Candidate transfer '+(i+1),auditAddr(r.chain,t.to)+' · '+fmt(t.units,8)+' units'])):''),txLink(r.chain,r.transaction)]):'')+
        (outflows.length?'<h3>Treasury outgoing transfers</h3>'+table(['Chain / vault','Units','From','Destination','Block','Transaction'],outflows,r=>[esc(chain(r.chain)+' / '+(r.vault||'Unknown')),vaultAmount(r.units),auditAddr(r.chain,r.from),auditAddr(r.chain,r.to),fmt(r.block,0),txLink(r.chain,r.transaction)]):'')+
        governanceArchiveClaims()+
        `<details class="holdings-detail" data-pref="treasury/audit-balances"><summary>Pending balance changes</summary><p class="sub">Collateral units. Accruals may offset claims.</p>`+table(['Chain / vault','Before','After','Net change','Evidence'],pending,r=>[esc(chain(r.chain)+' / '+(r.vault||'Unknown')),fmt(r.before,8),fmt(r.after,8),colored(signed(r.net_change),num(r.net_change)),auditAddr(r.chain,r.token)])+'</details>'+
        `<details class="holdings-detail" data-pref="treasury/audit-coverage"><summary>Audit coverage (${checked}/${expected.length} claim scans)</summary>`+coverage+(issues.length?table(['Chain','Scan issue'],issues,r=>[esc(chain(r.chain)),esc(r.error)]):'<p class="sub">No reported scan errors in available chains.</p>')+'</details>'+controls);
}
function redrawGovernance(){if(data&&['#treasury','#sources'].includes('#'+currentRoute()))render();}
async function loadPublishedGovernance(explicit=false,background=false,inspectOnly=false,useCache=true){
    if(background&&local)return false;
    const before=governanceReport, beforeMessage=governanceMessage, beforeOrigin=governanceOrigin;
    if(governanceOrigin==='local'&&!explicit)return;
    const request=++governanceRequest;
    try{if(explicit)await readPublicationManifest();const raw=await freshText('governance_audit.json',useCache);if(raw.length>20000000)throw Error('Audit file exceeds 20 MB.');const report=validateGovernanceReport(JSON.parse(raw));if(request!==governanceRequest||background&&local)return false;if(background&&governanceReport&&Date.parse(report.after_utc)<Date.parse(governanceReport.after_utc))throw Error('Older audit received');if(inspectOnly||background&&!autoRefresh)return JSON.stringify(before)!==JSON.stringify(report);governanceReport=report;governanceOrigin='published';governanceMessage='';}
    catch(e){if(request!==governanceRequest||background&&local||inspectOnly)return false;governanceMessage=(governanceReport?'Keeping the previously loaded audit. ':'')+(explicit?'Could not load published audit. Verify governance_audit.json exists alongside metrics.json.':'Published governance audit unavailable. The dashboard will retry automatically when auto-refresh is enabled.');}
    const changed=JSON.stringify(before)!==JSON.stringify(governanceReport)||beforeMessage!==governanceMessage||beforeOrigin!==governanceOrigin;
    if(!background&&changed)redrawGovernance();
    return changed;
}
function bindGovernanceControls(){
    const open=$('governanceOpen'),file=$('governanceFile'),reload=$('governanceReload');if(!open||!file||!reload)return;
    open.onclick=()=>file.click();reload.onclick=()=>loadPublishedGovernance(true);
    file.onchange=async()=>{const f=file.files[0];if(!f)return;const request=++governanceRequest;try{if(f.size>20000000)throw Error('Audit file exceeds 20 MB.');const report=validateGovernanceReport(JSON.parse(await f.text()));if(request!==governanceRequest)return;governanceReport=report;governanceOrigin='local';governanceMessage='';}catch(e){if(request!==governanceRequest)return;governanceMessage='Could not open audit: '+e.message;}redrawGovernance();};
}
