'use strict';
const DASHBOARD_VERSION='4.52';
const METRICS_PARTS_SCHEMA = 1;
// All values are escaped; source links are limited to HTTPS. No remote scripts.
// Display-only network address privacy. Contract addresses, decimals and dates
// are not IPs. Do not turn a redacted literal host into a clickable link.
function redactIpText(value){
    const v=String(value??''),mask='[IP hidden]';
    const ipv4=x=>{const a=x.split('.');return a.length===4&&a.every(z=>/^\d{1,3}$/.test(z)&&+z<=255);};
    const ipv6=x=>{x=x.replace(/^\[|\]$/g,'').split('%')[0];if(!x.includes(':'))return false;if(x.includes('.')){const i=x.lastIndexOf(':');if(!ipv4(x.slice(i+1)))return false;x=x.slice(0,i+1)+'0:0';}const sides=x.split('::');if(sides.length>2)return false;const parts=sides.flatMap(a=>a?a.split(':'):[]);return parts.every(a=>/^[0-9a-f]{1,4}$/i.test(a))&&(sides.length===2?parts.length<8:parts.length===8);};
    return v.replace(/\[[0-9a-f:.]+(?:%[0-9a-z_.~-]+)?\]|(?<![0-9a-z:])[0-9a-f:]*:[0-9a-f:.]*:[0-9a-f:.]*(?:%[0-9a-z_.~-]+)?(?![0-9a-z:])/gi,x=>ipv6(x)?mask:x).replace(/(?<![0-9.])(?:\d{1,3}\.){3}\d{1,3}(?![0-9.])/g,x=>ipv4(x)?mask:x);
}
function privateSourceLink(v){if(typeof v!=='string')return false;if(redactIpText(v)!==v)return true;try{const decoded=decodeURIComponent(v);if(redactIpText(decoded)!==decoded)return true;if(typeof URL==='function'){const host=new URL(v).hostname;return redactIpText(host)!==host;}}catch{}return false;}
const $=id=>document.getElementById(id), arr=v=>Array.isArray(v)?v:[], esc=v=>redactIpText(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), num=v=>v===null||v===undefined||v===''||typeof v==='boolean'||!Number.isFinite(Number(v))?null:Number(v);
// Cache display formatters; preserve small nonzero USD values instead of displaying $0.
const fmt=(()=>{const cache=new Map();return (v,d=2)=>{const n=num(v);if(n===null)return '—';if(!cache.has(d))cache.set(d,new Intl.NumberFormat('en-US',{maximumFractionDigits:d,minimumFractionDigits:0}));return cache.get(d).format(n===0?0:n);};})();
const usd=v=>num(v)===null?'—':(Number(v)<0?'−':'')+'$'+(Math.abs(Number(v))>0&&Math.abs(Number(v))<.01?compactAmountLabel(Math.abs(Number(v))):fmt(Math.abs(Number(v)))), compact=v=>num(v)===null?'—':(Number(v)<0?'−':'')+'$'+compactAmountLabel(Math.abs(Number(v))), pct=v=>num(v)===null?'—':fmt(v)+'%', signed=v=>num(v)===null?'—':(Number(v)>0?'+':'')+fmt(v), yes=v=>v===true?'Yes':v===false?'No':'—';
// Shared display-only formatter; preserve small nonzero values and reuse Intl formatters.
const compactNumberFormat=new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2});
function compactAmountLabel(value){const n=num(value);if(n===null)return '—';const abs=Math.abs(n);return (n<0?'−':'')+(abs>=1000?compactNumberFormat.format(abs):abs>0&&abs<0.0001?abs.toExponential(2):fmt(abs,abs<1?Math.max(4,Math.ceil(-Math.log10(abs||1))+2):2));}
const link=(v,label='Contract')=>typeof v==='string'&&/^https:\/\//i.test(v)&&!privateSourceLink(v)?`<a href="${esc(v)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`:'—';
const chain=v=>({arbitrum:'Arbitrum',base:'Base',polygon:'Polygon',megaeth:'MegaETH',ethereum:'Ethereum',apechain:'ApeChain'}[v]||v||'—');
const sum=(...v)=>v.some(x=>num(x)===null)?null:v.reduce((s,x)=>s+Number(x),0), dt=v=>v&&Number.isFinite(Date.parse(v))?new Date(v).toISOString().replace('T',' ').slice(0,16)+' UTC':'—';
let vaultShareChoice='', vaultSharePeriod='30d';
let collateralScale='linear', vaultCoveragePeriod='7d', vaultCoverageAxis='focus', vaultCoverageMode='evolving';
let hourlyCustodyPeriod='1d', hourlyCustodySeriesId='identified_holdings', hourlyCustodyUnit='gns';
let custodyMetric='staking_exchanges', custodyUnit='gns', vaultHistoryChoice='', distributionHistoryChoice='identified_holdings', distributionHistoryUnit='gns', assetHistoryChoice='conditional_assets_usd', supplyPeriod='all', supplySeries='effective', pairStatusFilter='all', pairAssetFilter='all', newsView='news', pairSearch='', showAllPairs=false;
let activityLookbackDays='90', dailyPairDay='all';
let marketHistoryMetric='fees', gainsHistoryMetric='fees';
let marketView='summary', marketCohort='all', marketPeer='hyperliquid-perps', marketMetric='revenue', relativeBasis='reported', relativeMetric='revenue', relativePeer='';
let data=null, local=false, selectedChain='all', period='7d', benchmark='perp-fees', assetFilter='all', venueFilter='peers', valuationPeriod='7d', tierAsset='BTC', executionUnit='usd', executionBasis='open', fundingSide='long', fundingHours='24', executionHistoryPeriod='30', executionHistoryVenue='gains', executionCompareVenue='hyperliquid', tierNotional='1000', tierLeverage='10', newsPeriod='7d', ocHistoryPeriod='all', vaultEventKind='all', rewardPeriod='1d', yieldPeriod='7d', distributionPeriod='30d', distributionView='all', assetsPeriod='30d', operatingPeriod='30d', operatingSeries='all', objectUrl=null;
const cleanText=v=>redactIpText(v).replace(/\s*;\s*/g,'. ').replace(/\. ([a-z])/g,(_,c)=>'. '+c.toUpperCase()).replace(/\bggns\b/gi,'gGNS');
const pages=['overview','treasury','supply','distribution','vaults','trading','history','markets','news','timelocks','sources'];
const head=(title,sub)=>`<div class="pagehead"><div><h1>${esc(title)}</h1>${sub?`<p>${esc(sub)}</p>`:''}</div></div>`;
const info=t=>t?`<button type="button" class="info" data-info="${esc(t)}" aria-label="Metric explanation">i</button>`:'';
const tone=(v,higher=true)=>num(v)===null||Number(v)===0?'':(Number(v)>0)===higher?' metric-good':' metric-bad';
const colored=(text,v,higher=true)=>`<span class="metric-change${tone(v,higher)}">${esc(text)}</span>`;
const kpi=(l,v,s='',tip='',change=null,higher=true,sources=[])=>`<div class="kpi${tone(change,higher)}"><div class="label">${esc(l)}${info(tip)}</div><div class="value${/^[−$+\d][\d,.%× GNSMKBT$−+-]*$/i.test(String(v))?' numeric-value':''}" style="--value-len:${Math.max(1,String(v??'—').length)}">${esc(v)}</div><small>${esc(s)}</small>${sources.length?`<div class="kpi-sources">${sources.map(([url,label])=>link(url,label)).join(' · ')}</div>`:''}</div>`;
const tokenKpi=(label,value,sub='',tip='',change=null,higher=true,sources=[])=>{const n=num(value);if(n===null)return kpi(label,'—',sub,tip,change,higher,sources);const short=compactAmountLabel(n);return kpi(label,short,sub,tip,change,higher,sources).replace('<div class="value','<div title="'+esc(String(value))+'" class="value');};
// KPI values are plain text. Use this adapter, not the table-cell HTML formatter.
const dollarKpi=(label,value,sub='',tip='',change=null,higher=true,sources=[])=>{const n=num(value);return n===null?kpi(label,'—',sub,tip,change,higher,sources):kpi(label,compact(n),sub,tip,change,higher,sources).replace('<div class="value','<div title="'+esc(String(value)+' USD')+'" class="value');};
const kpis=(...items)=>`<div class="kpis">${items.join('')}</div>`;
// Keep source tables and calculations available without putting them in the default view.
let lazyResearchActive=false, lazyResearchBodies=new Map();
function researchBody(key,body){
    if(typeof body!=='function')return body;
    if(!lazyResearchActive||uiPrefs.get(key)===true)return body();
    lazyResearchBodies.set(key,{body,snapshot:data});
    return `<div data-lazy-research="${esc(key)}"></div>`;
}
const researchDetails=(key,label,body)=>`<details class="holdings-detail research-details compact-section" data-pref="${esc(key)}"><summary>${esc(label)}</summary><div class="research-details-body">${researchBody(key,body)}</div></details>`;
const panel=(t,sub,body)=>`<section class="panel"><div class="panelhead"><div><h2>${esc(t)}</h2>${info(sub)}</div></div>${body}</section>`;
const note=t=>info(t), callout=t=>`<div class="callout">${esc(t)}</div>`;
// Opt-in transaction cards reuse the exact same table and sort controls; no duplicate data or DOM rows.
const table=(cols,rows,fn,mobileCards=false)=>`${mobileCards?'<div class="'+(mobileCards==='positions'?'mobile-position-table':'mobile-transaction-table')+'"><label class="transaction-layout-choice"><input type="checkbox"> Table view'+(mobileCards==='drill'?'':' &amp; sorting')+'</label>':''}<div class="tablewrap"><table${mobileCards?' role="table"':''}><thead${mobileCards?' role="rowgroup"':''}><tr${mobileCards?' role="row"':''}>${cols.map((c,i)=>`<th scope="col"${mobileCards?' role="columnheader"':''} class="${i?'num':''}">${esc(c)}</th>`).join('')}</tr></thead><tbody${mobileCards?' role="rowgroup"':''}>${rows.length?rows.map(r=>`<tr${mobileCards?' role="row"':''}${(r?.is_total===true||aggregateRowLabel(r?.chain||r?.name||r?.label||r?.[0]))?' class="total"':''}>${fn(r).map((c,i)=>`<td${mobileCards?' role="cell" data-column="'+esc(cols[i])+'"':''} class="${i?'num':''}">${c}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${cols.length}" class="empty">No data available</td></tr>`}</tbody></table></div>${mobileCards?'</div>':''}`;
const bars=(rows,format=fmt,fixedMax=null)=>{let max=fixedMax??Math.max(0,...rows.map(r=>Math.abs(num(r[1])??0)));return rows.length?rows.map(([n,v,cl])=>`<div class="barrow"><span>${esc(n)}</span><div class="track" role="img" aria-label="${esc(n+' '+format(v))}"><div class="fill ${cl||''}" style="width:${num(v)===null||!max?0:Math.min(100,Math.abs(Number(v))/max*100)}%"></div></div><b>${esc(format(v))}</b></div>`).join(''):'<p class="empty">No observations available.</p>'};
const pair=(a,b)=>`<div class="grid">${a}${b}</div>`;
const selector=(id,options,value)=>`<div class="filters"><label for="${id}">${['marketHistoryMetric','gainsHistoryMetric'].includes(id)?'History metric':id==='executionHistoryPeriod'?'Period':id==='scenarioScale'?'Price scale':['relativeScale','rankingScale','marketHistoryScale'].includes(id)?'Chart scale':id==='directionalClass'?'Asset class':id==='directionalPair'?'Market':id==='directionalSide'?'Direction':id==='directionalHours'?'Holding period':id==='directionalLeverage'?'Leverage':id==='directionalBasis'?'Cost component':id==='directionalUnit'?'Cost unit':id==='directionalGains'?'gTrade chain / collateral':id==='walletLedgerScope'?'Classification':id==='walletLedgerAsset'?'Asset contract':id==='walletLedgerEndpoint'?'Endpoints':id==='walletLedgerPage'?'Page':['dailyMovementMonth','swapHistoryMode'].includes(id)?'Archive':id==='swapHistoryFilter'?'Exchange type':id==='swapHistoryPage'?'Page':id==='dailyMovementGroup'?'Group by':id==='dailyMovementDay'?'Active period':id==='vaultCoverageAxis'?'Coverage axis':id==='collateralScale'?'Collateralization scale':['vaultCapitalPeriod','vaultCoveragePeriod'].includes(id)?'Period':id==='supplyPeriod'?'Period':id==='supplySeries'?'Series':id==='legacyHistorySeries'?'Series':id==='custodyCohort'||id==='custodyMetric'?'Series':id==='custodyUnit'||id==='distributionHistoryUnit'?'Unit':(id==='vaultHistoryChoice'||id==='vaultShareChoice')?'Vault':id==='vaultSharePeriod'?'Period':id==='vaultOCSeries'?'Series':id==='hourlyCustodyPeriod'?'Period':id==='hourlyCustodySeriesId'?'Series':id==='hourlyCustodyUnit'?'Unit':id==='distributionHistoryChoice'?'Series':id==='assetHistoryChoice'?'Series':id==='pairStatusFilter'?'Pair status':id==='pairAssetFilter'?'Asset class':id==='positionRiskFilter'?'Position filter':id==='positionRiskAsset'?'Collateral':id==='positionRiskMarket'?'Market':id==='positionRiskSide'?'Side':id==='positionRiskOrder'?'Sort all positions':id==='positionRiskPage'?'Page':id==='positionRiskPageSize'?'Rows per page':id==='chainFilter'?'Chain':id==='periodFilter'?'Period':id==='assetFilter'?'Market':id==='venueFilter'?'Venues':id==='valuationPeriod'?'Reporting period':id==='vaultEventKind'?'Vault event type':id==='ocHistoryPeriod'?'Period':id==='newsPeriod'?'Period':id==='rewardPeriod'?'Reward & accrual period':id==='yieldPeriod'?'APY lookback':id==='distributionPeriod'?'Period':id==='distributionView'?'Holdings view':id==='assetsPeriod'?'Period':id==='operatingPeriod'?'Period':id==='operatingSeries'?'Series':id==='tierLeverage'?'Leverage (margin scenario)':id==='executionUnit'?'Cost unit':id==='executionHistoryVenue'?'Historical venue':id==='executionCompareVenue'?'Compare gTrade with':id==='fundingSide'?'Direction':id==='fundingHours'?'Holding period':id==='executionBasis'?'Cost component':id==='tierAsset'?'Market':id==='tierNotional'?'Position notional':id==='marketCohort'?'Peer group':(id==='marketPeer'||id==='relativePeer'||id==='scenarioPeer')?'Compare with':id==='relativeBasis'?'Revenue time basis':id==='relativeMetric'?'Valuation measure':id==='marketMetric'?'Rank by':'Benchmark'}</label><select id="${id}">${options.map(([v,l])=>`<option value="${esc(v)}"${v===value?' selected':''}>${esc(l)}</option>`).join('')}</select></div>`;
const filterRow=(...controls)=>`<div class="dashboard-filter-row">${controls.join('')}</div>`;
const chooseChain=()=>selector('chainFilter',[['all','All chains'],...arr(data.chains).map(c=>[c.chain,chain(c.chain)])],selectedChain);
const filtered=rows=>arr(rows).filter(r=>selectedChain==='all'||r.chain===selectedChain);
const a=()=>data.aggregates||{}, s=()=>data.summary||{}, gains=()=>arr(data.financials).find(r=>r.protocol==='gains-network')||{}, supply=()=>arr(a().supply).find(r=>r.asset==='GNS')||{}, audit=()=>a().supply_audit||{};

const explorers={arbitrum:'https://arbiscan.io',base:'https://basescan.org',polygon:'https://polygonscan.com',megaeth:'https://mega.etherscan.io',ethereum:'https://etherscan.io',apechain:'https://apescan.io'};
function addressKey(v){const x=String(v||'').split('/').at(-1).toLowerCase();return /^0x[0-9a-f]{40}$/.test(x)?x:null;}
function buildAliasRows(){const published=data?.aggregates?.address_aliases?.rows;if(Array.isArray(published))return published.map(r=>r.chain==='arbitrum'&&addressKey(r.address)==='0x467fa8933ec756a52b84bdcdd538b581450ba91f'?{...r,attribution:'Confirmed operating wallet role',roles:arr(r.roles).map(x=>x.category==='operations'?{...x,attribution:'Confirmed operating wallet role',source:'Maintainer confirmation, 2026-12-07'}:x)}:r);const rows=new Map();const add=(c,v,alias,attribution)=>{const address=addressKey(v);if(!address||!c||!alias)return;const key=c+'/'+address;if(!rows.has(key))rows.set(key,{chain:c,address,alias,attribution,category:'Snapshot label',source:'Existing snapshot'});};for(const c of arr(data?.chains)){add(c.chain,c.configured_treasury,'Protocol Treasury','Configured');add(c.chain,c.diamond,'Trading Diamond','Configured');add(c.chain,c.token,'GNS Token','Configured');}for(const w of arr(data?.aggregates?.operating_wallet?.chains))add(w.chain,w.address,'Operating Wallet',w.chain==='arbitrum'?'Confirmed operating wallet role':'Same address; network role unverified');for(const v of arr(data?.vaults))add(v.chain,v.contract,v.vault+' Vault','Configured');for(const [c,g] of Object.entries(data?.aggregates?.timelocks||{}))for(const r of arr(g.controllers))add(c,r.address,r.label,'Documented or discovered candidate');return [...rows.values()];}
let aliasIndexSnapshot,aliasIndexRows=[],aliasIndex=new Map();
function aliasRows(){if(aliasIndexSnapshot!==data){aliasIndexSnapshot=data;aliasIndexRows=buildAliasRows();aliasIndex=new Map();for(const r of aliasIndexRows){const key=r.chain+'/'+addressKey(r.address);if(!aliasIndex.has(key))aliasIndex.set(key,r);}}return aliasIndexRows;}
function aliasFor(c,v){const addr=addressKey(v);if(!addr)return null;aliasRows();return aliasIndex.get(c+'/'+addr)||null;}
// Render canonical vault identity without changing stored aliases or role history.
function vaultDisplayName(v){return chain(v.chain)+' / '+String(v.vault||'Unknown').replace(/\s+vault$/i,'');}
function aliasDisplayName(r){const v=arr(data?.vaults).find(v=>v.chain===r.chain&&addressKey(v.contract)&&addressKey(v.contract)===addressKey(r.address));return v?vaultDisplayName(v):r.alias;}
function aliasButton(r,label){return `<button type="button" class="contract-details wallet-alias" data-wallet-chain="${esc(r.chain)}" data-wallet-address="${esc(r.address)}">${esc(label||aliasDisplayName(r))}</button>`;}
function aliasDetails(r){const roles=arr(r.roles).length?r.roles:[r];return `<div class="detail-entry"><span>${esc(chain(r.chain))} · Address</span>${(explorers[r.chain]?link(explorers[r.chain]+'/address/'+r.address,r.address):esc(r.address))}</div>`+roles.map(x=>`<div class="detail-entry"><span>${esc(x.alias)} · ${esc(x.category)}</span><span>${esc(x.attribution)} · ${/^https:\/\//i.test(x.source||'')?link(x.source,'Source'):esc(x.source)}</span></div>`).join('')+aliasRoleHistory(r)+aliasRecipientSummary(r)+aliasRecipientDaily(r)+aliasEventDetails(r);}
const addressLink=(c,v,label)=>{const addr=addressKey(v),r=aliasFor(c,v);return explorers[c]&&addr?(r?aliasButton(r,label&&label!=='Controller'&&label!=='Receiver'&&label!=='Share owner'?label:undefined):link(explorers[c]+'/address/'+addr,label||addr.slice(0,8)+'…'+addr.slice(-4))):esc(v);};
function applyWalletAliases(root){for(const el of root.querySelectorAll('a[href]')){try{const u=new URL(el.href),c=Object.keys(explorers).find(k=>new URL(explorers[k]).host===u.host);if(el.closest('.flow-asset-contract'))continue;if(!c||!/^\/(address|token)\/0x[0-9a-f]{40}$/i.test(u.pathname))continue;const r=aliasFor(c,u.pathname);if(r)el.outerHTML=aliasButton(r);}catch{}}}
function aliasEventRows(r){return arr(data?.aggregates?.timelocks?.[r.chain]?.persistent_vault_events?.rows ?? data?.aggregates?.timelocks?.[r.chain]?.recent_vault_events?.rows).filter(e=>[e.receiver,e.sender,e.owner].some(v=>addressKey(v)===addressKey(r.address)));}
function aliasRecipientSummary(r){
    const scan=data?.aggregates?.timelocks?.[r.chain]?.persistent_vault_events, agg=scan?.recipient_aggregates;
    if(!Array.isArray(agg?.rows))return '';
    const rows=agg.rows.filter(x=>addressKey(x.receiver)===addressKey(r.address));
    const amount=x=>{const v=timelockVault({...x,chain:r.chain,target:x.address});return typeof x.assets_raw==='string'&&/^\d+$/.test(x.assets_raw)?esc(exactVaultAmount(BigInt(x.assets_raw),v?.asset_decimals))+(v&&num(v.asset_decimals)!==null&&vaultCollateralUnit(v)!=='collateral units'?' '+esc(vaultCollateralUnit(v)):''):'Unknown';};
    return `<h4>Retained vault receipts</h4><p class="sub">Explicit receiver only. Indexed ranges may be incomplete; ${esc(agg.omitted_groups)} recipient groups omitted network-wide, ${esc(agg.invalid_count)} invalid events excluded. Not wallet balances or confirmed OC recovery.</p>`+(rows.length?table(['Vault','Event','Count','Collateral','Recipient match'],rows,x=>[esc(x.vault),esc(x.kind.replaceAll('_',' ')),fmt(x.count,0),amount(x),esc(x.recipient_classification)]):'<p>No matching recipient groups exported.</p>');
}
function aliasRecipientDaily(r){
    const agg=data?.aggregates?.timelocks?.[r.chain]?.persistent_vault_events?.recipient_daily;
    if(!Array.isArray(agg?.rows))return '';
    const rows=agg.rows.filter(x=>addressKey(x.receiver)===addressKey(r.address));
    const months=[...new Set(rows.filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.day||'')).map(x=>x.day.slice(0,7)))].sort().reverse();
    const amount=x=>{const v=timelockVault({...x,chain:r.chain,target:x.address});return typeof x.assets_raw==='string'&&/^\d+$/.test(x.assets_raw)?esc(exactVaultAmount(BigInt(x.assets_raw),v?.asset_decimals))+(v&&num(v.asset_decimals)!==null&&vaultCollateralUnit(v)!=='collateral units'?' '+esc(vaultCollateralUnit(v)):''):'Unknown';};
    const render=items=>table(['UTC day','Vault','Event','Count','Collateral'],items,x=>[esc(x.day||'Unknown'),esc(x.vault),esc(x.kind.replaceAll('_',' ')),fmt(x.count,0),amount(x)]);
    return `<details><summary>Daily vault receipts (${rows.length} exported groups)</summary><p class="sub">Retained indexed receipts, not wallet balances or confirmed OC recovery. Network-wide: ${esc(agg.omitted_groups)} groups omitted, ${esc(agg.undated_count)} undated events, ${esc(agg.invalid_count)} invalid events excluded.</p>${months.map(month=>`<details><summary>${esc(month)}</summary>${render(rows.filter(x=>x.day?.startsWith(month+'-')))}</details>`).join('')}${rows.some(x=>!x.day)?`<details><summary>Unknown date</summary>${render(rows.filter(x=>!x.day))}</details>`:''}${rows.length?'':'<p>No matching daily groups exported.</p>'}</details>`;
}
function aliasEventDetails(r){const rows=aliasEventRows(r);return `<h4>Exported vault events (${rows.length})</h4><p class="sub">Matching sender, receiver or owner; not full wallet transaction history.</p>`+table(['Vault','Event','Block','Transaction'],rows.slice(0,20),e=>[esc(e.vault),esc(e.event||e.kind),fmt(e.block,0),txLink(r.chain,e.transaction)])+(rows.length>20?'<p>Showing first 20 matches.</p>':'');}
function aliasRoleHistory(r){const h=data?.aggregates?.address_aliases?.history;if(!Array.isArray(h?.rows))return '<p class="sub">Historical role observations not available in this snapshot.</p>';const rows=h.rows.filter(x=>x.chain===r.chain&&addressKey(x.address)===addressKey(r.address));return `<h4>Retained role observations</h4><p class="sub">First and last positive observations; absence does not prove revocation.</p>`+table(['Role','First observed','Last observed','Latest snapshot'],rows,x=>[esc(x.alias),esc(x.first_observed),esc(x.last_observed),x.observed_in_latest?'Observed':'Not observed'])+aliasRoleTimeline(r,h);}
// Read both legacy expanded and compact role history. Invalid references must
// not masquerade as an empty observed snapshot. Decode only on wallet detail.
function decodeAliasTimeline(h){
    if(Array.isArray(h?.timeline))return h.timeline;
    const c=h?.timeline_compact;
    if(!c||c.encoding!=='role-dictionary-v1'||!Array.isArray(c.roles)||!Array.isArray(c.snapshots))return null;
    if(!c.roles.every(r=>r&&typeof r==='object'&&!Array.isArray(r)&&typeof r.chain==='string'&&addressKey(r.address)&&typeof r.alias==='string'))return null;
    const snapshots=[];
    for(const s of c.snapshots){
        if(!s||typeof s.observed_at!=='string'||!Number.isFinite(Date.parse(s.observed_at))||!Array.isArray(s.role_ids)||!s.role_ids.every(i=>Number.isSafeInteger(i)&&i>=0&&i<c.roles.length))return null;
        const shared=Object.prototype.hasOwnProperty.call(s,'last_observed');
        if(shared&&(typeof s.last_observed!=='string'||!Number.isFinite(Date.parse(s.last_observed))))return null;
        snapshots.push({observed_at:s.observed_at,roles:s.role_ids.map(i=>shared?{...c.roles[i],last_observed:s.last_observed}:c.roles[i])});
    }
    return snapshots;
}
function aliasRoleTimeline(r,h){const snapshots=decodeAliasTimeline(h);if(snapshots===null)return h?.timeline_compact?'<p class="sub">Role observation timeline unavailable: unsupported or invalid history encoding.</p>':'';const matches=snapshots.map(s=>({at:s.observed_at,roles:arr(s.roles).filter(x=>x.chain===r.chain&&addressKey(x.address)===addressKey(r.address))}));return `<details><summary>Role observation timeline</summary><p class="sub">${esc(h.snapshot_count)} stored snapshots; latest ${esc(snapshots.length)} exported. Migrated first/last dates are not individual observations. No observed role does not prove revocation.</p>${table(['Observed UTC','Roles observed'],matches,x=>[esc(x.at),esc(x.roles.map(y=>y.alias).join('; ')||'None observed')])}</details>`;}
function aliasHistoryPanel(){const h=data?.aggregates?.address_aliases?.history;if(!Array.isArray(h?.rows))return '';const rows=h.rows.filter(x=>!x.observed_in_latest);return panel('Previously observed wallet roles','Roles not observed in the latest retained registry; not evidence of revocation.',`<p class="sub">Latest observation: ${esc(h.latest_observation)}</p>`+table(['Network','Address','Role','First observed','Last observed'],rows,x=>[esc(chain(x.chain)),addressLink(x.chain,x.address),esc(x.alias),esc(x.first_observed),esc(x.last_observed)]));}
function aliasDirectory(){return panel('Known wallets & contracts','Snapshot attribution only; historical ownership and permissions are not established.',`<div class="wallet-directory"><label for="aliasSearch">Search aliases or addresses</label> <input id="aliasSearch" type="search" placeholder="Treasury, vault, address…"><label for="aliasChain">Network</label><select id="aliasChain"><option value="">All networks</option>${[...new Set(aliasRows().map(r=>r.chain))].map(c=>`<option value="${esc(chain(c))}">${esc(chain(c))}</option>`).join('')}</select>${table(['Chain','Alias','Category','Attribution','Address'],aliasRows(),r=>[esc(chain(r.chain)),aliasButton(r),esc(arr(r.roles).length?r.roles.map(x=>x.alias+' · '+x.category).join('; '):r.category),esc(r.attribution),esc(r.address)])}</div>`);}
function displayTokenSymbol(value){const s=String(value??'');return /^gns$/i.test(s.trim())?'GNS':s;}
function vaultCollateralUnit(v){if(typeof v.asset_symbol==='string'&&v.asset_symbol.trim())return displayTokenSymbol(v.asset_symbol.trim());const addr=addressKey(v.asset);if(!addr)return 'collateral units';const symbols=new Set(arr(data.wallet_tokens).filter(r=>r.chain===v.chain&&addressKey(r.token)===addr&&typeof r.symbol==='string'&&r.symbol.trim()).map(r=>displayTokenSymbol(r.symbol.trim())));return symbols.size===1?[...symbols][0]:'collateral units';}

const txLink=(c,v)=>explorers[c]&&typeof v==='string'&&/^0x[0-9a-f]{64}$/i.test(v)?link(explorers[c]+'/tx/'+v,v.slice(0,10)+'…'): '—';
const nftLink=r=>{let m=String(r.manager||'').split('/').pop();return explorers[r.chain]&&/^0x[0-9a-f]{40}$/i.test(m)&&/^\d+$/.test(String(r.id))?link(explorers[r.chain]+'/nft/'+m+'/'+r.id,'#'+r.id):esc(r.id)};
const statusChip=(state,label)=>`<span class="bridge-state status-${['green','red','grey'].includes(state)?state:'grey'}"><span class="bridge-dot ${['green','red','grey'].includes(state)?state:'grey'}" aria-hidden="true"></span>${esc(label)}</span>`;
const bridgeStatus=r=>{let q=r.operational_status||{};return statusChip(q.state,q.label||'Unverified')+info(q.evidence||'No verified operational evidence in this snapshot.')};
function legacyRoutePanel(au){let pos=au.ethereum_gfarm2_bridge||{},migration=arr(au.bridge_checks).find(r=>r.name==='GFARM2 to GNS migration'),status=migration?.operational_status||{},policy=au.legacy_migration_policy||{},report=policy.report_source||'https://www.rootdata.com/projects/detail/Gains%20Network?k=NTAyOQ%3D%3D';return panel('GFARM2 migration & bridging','Migration converts GFARM2 to GNS. The Ethereum–Polygon PoS bridge transfers GFARM2 between chains. They are separate mechanisms.',table(['Route / service','Status','Evidence'],[['GFARM2 → GNS (automatic)',bridgeStatus(migration||{}),link(migration?.contract,'Migration contract')],['GFARM2 Ethereum ↔ Polygon',statusChip('grey',pos.mapping_matches===true?'Mapped · delivery unverified':'Unverified'),link(pos.source,'PoS mapping')],['Manual GFARM2 conversion',statusChip('grey','Reported · not confirmed'),link(report,'Report')],['Legacy migration sunset',statusChip('grey','Proposed'),link(policy.proposal_source||'https://gov.gains.trade/t/gfarm2-and-legacy-nft-migration-period/238','Governance proposal')]],r=>[esc(r[0]),r[1],r[2]])+`<p class="sub">A secondary report dated November 30, 2026 says automatic migration was paused on October 19 and manual requests are accepted until December 31, 2026. Confirm eligibility through ${link('https://gov.gains.trade/t/gains-network-official-links/31','official Gains channels')} before taking action. A token mapping does not prove a live bridge.</p>`);}
const dexAssets=r=>{let assets=arr(r.tokens);return new Set(assets.map(t=>t.token).filter(Boolean)).size||null};
const dexAmounts=r=>arr(r.tokens).map(t=>`<div class="dex-asset-amount"><b>${esc(String(t.symbol||'Token').replace(/^ggns$/i,'gGNS').toUpperCase().replace(/^GGNS$/,'gGNS'))}</b> <span>${vaultAmount(t.principal)}</span><small>Collectible ${vaultAmount(t.collectible)}</small></div>`).join('')||'—';
const shares=(v,t)=>num(v)!==null&&num(t)>0?pct(Number(v)/Number(t)*100):'—';
const mul=v=>num(v)===null?'—':fmt(v,2)+'×';
const vaultLink=r=>{const alias=aliasFor(r.chain,r.contract),label=vaultDisplayName(r);return alias?aliasButton(alias,label):link(r.contract,label);};
const benchmarkLabels={'perp-fees':'Opening cost','perp-funding':'24h funding cost','perp-funding-cost-30d':'30d funding cost','perp-daily-volume':'Daily trading volume','perp-volume-share':'Rolling volume (24h average)','perp-volume-oi-ratio':'Volume / open interest','perp-pf-ratio':'Price / fees','perp-funding-stability':'Funding stability','perp-max-leverage-terms':'Leverage terms','perp-execution-quality':'Orderbook execution quality','perp-amm-volume-share':'AMM rolling volume','perp-active-markets':'Tradable markets','perp-liq-rate':'30-day liquidation rate'};
const primaryPeers=new Set(['Gains','GMX','Hyperliquid','Lighter','Extended','edgeX','Aster','Ostium','Veranta','Avantis','Variational','Jupiter','dYdX v4','Ondo Perps','Paradex','GMTrade','GMX V2','Pacifica','SynFutures','KiloEx','GRVT','Nado','Ondo','StandX']);
const cex=new Set(['Binance','Bybit','OKX','Bitget','MEXC','Gate','KuCoin','Deribit','Kraken']);

const periodOptions=[['1d','Day'],['7d','Week'],['30d','Month (30 days)'],['365d','Year (365 days)'],['all','All time']];
const supplyPeriods=[...periodOptions.slice(0,3),['90d','90 days'],...periodOptions.slice(3)];
const safeRatio=(x,y,k=1)=>num(x)!==null&&num(y)>0?Number(x)/Number(y)*k:null;
const captureLabel='Revenue as % of reported fees';
const captureHelp='Protocol revenue divided by reported fees × 100 for the same protocol and time basis. Not profit margin or token-holder yield. A zero fee denominator or missing data is unavailable. Values above 100% are retained and flagged for source review.';
const captureRatio=(revenue,fees)=>num(revenue)!==null&&num(revenue)>=0&&num(fees)>0?safeRatio(revenue,fees,100):null;
function revenueCapture(r,p,reported=false){
    const prefix=reported?'reported_':'',period=reported?'30d':p,days=({'1d':1,'7d':7,'30d':30,'365d':365})[period];
    const f=r.market_data_coverage?.fees?.source,v=r.market_data_coverage?.revenue?.source;
    if(f&&v&&f!==v)return null;
    if(!reported&&days&&['fees','revenue'].some(k=>num(r[k+'_coverage_'+period])!==days))return null;
    return captureRatio(r[prefix+'revenue_'+period],r[prefix+'fees_'+period]);
}
const captureCell=v=>pct(v)+(num(v)>100?info('Above 100%: check source definitions, timing and scope. Not necessarily an error.'):'');
function captureHistory(fees,revenue,feeMeta,revMeta){if(feeMeta?.source!==revMeta?.source||feeMeta?.scope!==revMeta?.scope)return [];const byDate=new Map(fees);return revenue.filter(([d])=>byDate.has(d)).map(([d,v])=>[d,captureRatio(v,byDate.get(d))]).filter(([,v])=>v!==null);}

const legacyEquivalent=au=>num(au.polygon_legacy_gns_equivalent)??(num(au.polygon_outside_migration)>=0&&num(au.polygon_outside_migration)!==null?Number(au.polygon_outside_migration)*1000:null);
const legacyAdjusted=(au,key,out)=>num(au[out])??sum(au[key],legacyEquivalent(au));
const identifiedLegacyAdjusted=(au,key,out)=>num(au[out])??(num(au.legacy_theoretical_gns_equivalent)!==null&&num(au.legacy_theoretical_gns_equivalent)>=0?sum(au[key],au.legacy_theoretical_gns_equivalent):null);
function historicalLegacyScenario(r){
    const effective=num(r.effective_supply),legacy=num(r.legacy_gns_equivalent);
    if(effective===null||legacy===null||effective<0||legacy<0)return null;
    return effective+legacy;
}
const supplyGap=(ref,estimate)=>num(ref)===null||num(estimate)===null?null:Number(ref)-Number(estimate);
function grossLegacyReconciliation(au){
    const four=identifiedLegacyAdjusted(au,'four_chain_contract_supply','four_chain_gross_plus_identified_legacy'),dead=num(au.four_chain_burn_sink_balance)??num(supply().sum_dead_balances)??supplyGap(au.four_chain_contract_supply,au.four_chain_effective_supply),ref=au.official_backend_total_supply,gap=supplyGap(ref,four);
    const ledger=[['Effective GNS (4 chains)',au.four_chain_effective_supply],['+ Burn-address GNS',dead],['Contract supply (4 chains)',au.four_chain_contract_supply],['+ GFARM2 equivalent',au.legacy_theoretical_gns_equivalent]];
    return panel('Gross supply reconciliation including burn sinks','Nonzero burn-address balances are included in contract supply. Actual contract burns already reduce totalSupply and are not added back. Reconstructed gross supply is not circulating supply.',kpis(kpi('Reconstructed gross supply',fmt(four,2),'Includes GFARM2 only; excludes NFTs'))+supplyCharts('gross')+`<div class="supply-ledger">${table(['Supply component','GNS'],ledger,r=>[esc(r[0]),fmt(r[1],2)])}</div><p>${link(au.official_backend_source||'https://backend-global.gains.trade/api/total-supply','Official supply API')}</p>`);
}
const newsPeriods=[['1d','Today (UTC)'],['7d','Previous 7 completed days'],['30d','Previous 30 completed days'],['365d','Previous 365 completed days'],['all','All recorded']];
function newsRange(){const end=new Date(data.observed_at);end.setUTCHours(0,0,0,0);const now=Date.parse(data.observed_at),days=Number(newsPeriod.replace('d',''));return newsPeriod==='all'?[-Infinity,now+1]:newsPeriod==='1d'?[+end,now+1]:[+end-days*86400000,+end];}
function newsEvents(n){const [from,to]=newsRange();return arr(n.events).filter(e=>{const t=Date.parse(e.observed_at);return Number.isFinite(t)&&t>=from&&t<to;}).sort((a,b)=>String(b.observed_at).localeCompare(String(a.observed_at)));}
const chartGroup=(...charts)=>{const empty=charts.filter(c=>c.includes('class="empty chart-empty"')),visible=charts.filter(c=>!c.includes('class="empty chart-empty"'));return `<div class="chart-grid-layout">${visible.join('')}${empty.length===1?empty[0]:''}</div>${empty.length>1?`<details class="holdings-detail chart-empty-group"><summary>${empty.length} charts without observations</summary><div class="chart-grid-layout">${empty.join('')}</div></details>`:''}`;};
// Point labels are escaped, and work for both normal and cloned expanded SVGs.
function pointAttrs(day,value,label='',hourly=false){const iso=new Date(day).toISOString(),date=hourly?iso.slice(0,16).replace('T',' '):iso.slice(0,10);const text=[date,label,value].filter(v=>v!==''&&v!=null).join(' · ');return `data-point="${esc(text)}" tabindex="0" aria-label="${esc(text)}"`;}
// A persistent, in-flow readout avoids clipped popups and tiny touch targets.
const chartInspectors=new WeakMap();
let chartAnchor=null,chartGesture=null;
function chartInspectorText(state,point,announce=false){
    const [date,...value]=(point?.dataset.point||'').split(' · ');
    state.readout.setAttribute('aria-live',announce?'polite':'off');
    state.date.textContent=point?date+' UTC':'Inspect observations';
    state.value.textContent=point?value.join(' · '):'Tap, hover or use the arrows';
    state.prev.disabled=state.index===0;
    state.next.disabled=state.index===state.points.length-1;
}
function hideChartPoint(){
    if(chartAnchor)chartAnchor.classList.remove('point-active');
    chartAnchor=null;chartGesture=null;
}
function showChartPoint(point,announce=false){
    if(!point||!point.isConnected)return;
    const state=chartInspectors.get(point.closest('svg.trend'));
    if(!state)return;
    if(chartAnchor!==point){
        if(chartAnchor)chartAnchor.classList.remove('point-active');
        chartAnchor=point;point.classList.add('point-active');
    }
    const index=state.points.indexOf(point);
    if(index!==state.index||announce){state.index=index;chartInspectorText(state,point,announce);}
}
function initChartInspectors(root){
    for(const svg of root.querySelectorAll('svg.trend')){
        if(chartInspectors.has(svg))continue;
        // Comparison charts have one DOM group per series: navigate chronologically.
        const points=[...svg.querySelectorAll('[data-point]')].sort((a,b)=>a.dataset.point.localeCompare(b.dataset.point));
        if(!points.length)continue;
        const old=svg.nextElementSibling;if(old?.classList.contains('chart-inspector'))old.remove();
        for(const point of points)point.classList.remove('point-active');
        const toolbar=document.createElement('div');toolbar.className='chart-inspector';
        toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','Inspect '+(svg.getAttribute('aria-label')||'chart'));
        const prev=document.createElement('button'),next=document.createElement('button'),readout=document.createElement('div'),date=document.createElement('span'),value=document.createElement('span');
        for(const [button,label,symbol] of [[prev,'Previous observation','‹'],[next,'Next observation','›']]){button.type='button';button.textContent=symbol;button.setAttribute('aria-label',label);button.title=label;}
        readout.className='chart-inspector-readout';readout.setAttribute('aria-atomic','true');date.className='chart-inspector-date';value.className='chart-inspector-value';readout.append(date,value);
        toolbar.append(prev,readout,next);svg.after(toolbar);
        const state={points,prev,next,readout,date,value,index:-1};chartInspectors.set(svg,state);
        const step=direction=>{const index=state.index<0?(direction<0?points.length-1:0):Math.max(0,Math.min(points.length-1,state.index+direction));showChartPoint(points[index],true);};
        prev.onclick=()=>step(-1);next.onclick=()=>step(1);
        // A single observation is more useful as a dated readout than an empty selector.
        if(points.length===1){state.index=0;toolbar.classList.add('single-observation');chartInspectorText(state,points[0]);}
        else chartInspectorText(state,null);
    }
}
function chartPointGeometry(svg){return [...svg.querySelectorAll('[data-point]')].map(point=>{const r=point.getBoundingClientRect();return {point,x:r.left+r.width/2,y:r.top+r.height/2,top:r.top,bottom:r.bottom};});}
function nearestChartPoint(svg,x,y,byTime=false,geometry=null){
    let best=null,dist=Infinity,vertical=Infinity;
    for(const p of geometry||chartPointGeometry(svg)){
        // Touch selects the nearest date, and the nearest series/segment at that date.
        const dy=Math.max(0,p.top-y,y-p.bottom),d=byTime?Math.abs(x-p.x):Math.hypot(x-p.x,dy);
        if(d<dist-0.01||(Math.abs(d-dist)<=0.01&&dy<vertical)){best=p.point;dist=d;vertical=dy;}
    }
    return byTime||dist<=30?best:null;
}
document.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'){
        const g=chartGesture;if(!g||g.id!==e.pointerId)return;
        const dx=Math.abs(e.clientX-g.x),dy=Math.abs(e.clientY-g.y);
        if(!g.scrub&&dy>8&&dy>dx){chartGesture=null;return;}
        if(dx>8&&dx>=dy)g.scrub=true;
        if(g.scrub)showChartPoint(nearestChartPoint(g.svg,e.clientX,e.clientY,true,g.geometry));
        return;
    }
    const svg=e.target.closest?.('svg.trend');if(!svg)return;
    const p=nearestChartPoint(svg,e.clientX,e.clientY);if(p)showChartPoint(p);
});
document.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch')return;
    if(!e.isPrimary){chartGesture=null;return;}
    const svg=e.target.closest?.('svg.trend');
    chartGesture=svg&&chartInspectors.has(svg)?{svg,id:e.pointerId,x:e.clientX,y:e.clientY,scrub:false,geometry:chartPointGeometry(svg)}:null;
});
document.addEventListener('pointerup',e=>{
    const g=chartGesture;if(!g||g.id!==e.pointerId)return;
    chartGesture=null;
    if(g.scrub||Math.hypot(e.clientX-g.x,e.clientY-g.y)<=8)showChartPoint(nearestChartPoint(g.svg,e.clientX,e.clientY,true,g.geometry),true);
});
document.addEventListener('pointercancel',e=>{if(chartGesture?.id===e.pointerId)chartGesture=null;});
document.addEventListener('focusin',e=>{if(e.target.matches?.('[data-point]'))showChartPoint(e.target,true);});
document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){hideChartPoint();return;}
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)||!e.target.matches?.('svg.trend [data-point]'))return;
    const state=chartInspectors.get(e.target.closest('svg.trend'));if(!state)return;
    const i=state.points.indexOf(e.target),next=e.key==='Home'?0:e.key==='End'?state.points.length-1:Math.max(0,Math.min(state.points.length-1,i+(e.key==='ArrowLeft'?-1:1)));
    e.preventDefault();state.points[next].focus();
});
window.addEventListener('resize',()=>{chartGesture=null;});window.addEventListener('scroll',()=>{chartGesture=null;},true);
function collateralDomain(values,scale){
    const valid=values.map(num).filter(v=>v!==null&&v>=0),positive=valid.filter(v=>v>0);
    const log=scale==='log';
    const lo=log?10**Math.floor(Math.log10(Math.min(100,...positive))):0;
    const hi=log?10**Math.max(Math.floor(Math.log10(lo))+1,Math.ceil(Math.log10(Math.max(100,...positive)))):Math.max(100,...valid);
    const position=v=>log?(v>0?(Math.log10(v)-Math.log10(lo))/(Math.log10(hi)-Math.log10(lo)):null):v/hi;
    return {lo,hi,position,log};
}
const collateralScaleControl=()=>selector('collateralScale',[['log','Logarithmic'],['linear','Linear']],collateralScale);
function collateralBars(rows){
    const d=collateralDomain(rows.map(r=>r.collateralization_pct),collateralScale),p=v=>Math.max(0,Math.min(100,100*d.position(v))),ref=p(100);
    const label=d.log?'Logarithmic axis (equal distances represent equal ratios). Zero cannot be plotted on a log axis.':'Linear axis (equal distances represent equal percentage-point changes).';
    const axis=`<div class="barrow oc-axis"><span>Scale</span><div class="oc-axis-track"><span>${esc(pct(d.lo))}</span><span>${esc(pct(d.hi))}</span></div><b></b></div>`;
    return collateralScaleControl()+`<p class="sub">${esc(label)} Dashed marker = 100% collateralization. Red = below 100%.</p>`+axis+rows.map(r=>{const v=num(r.collateralization_pct),name=chain(r.chain)+' '+r.vault,valid=v!==null&&v>=0,plot=valid&&(!d.log||v>0),pos=plot?p(v):0;return `<div class="barrow"><span>${esc(name)}</span><div class="track oc-track" role="img" aria-label="${esc(name+' '+pct(valid?v:null)+(valid&&v===0&&d.log?' (not plottable on log scale)':''))}">${plot?`<div class="fill ${v<100?'negative':'accent'}" style="width:${pos}%"></div><span class="oc-dot${v<100?' oc-negative':''}" style="left:${pos}%" title="${esc(pct(v))}"></span>`:''}<span class="oc-reference" style="left:${ref}%" title="100% collateralization"></span></div><b>${esc(pct(valid?v:null))}</b></div>`;}).join('');
}
function compactChartAxis(value,format){
    if(format!==fmt||Math.abs(value)<10000)return format(value);
    const magnitude=Math.abs(value),unit=magnitude>=1e9?[1e9,'B']:magnitude>=1e6?[1e6,'M']:[1e3,'K'];
    return (value/unit[0]).toLocaleString('en-US',{maximumFractionDigits:4})+unit[1];
}
// Zoomed linear coverage axis: always include the 100% threshold when nearby.
function focusedCoverageDomain(values){
    const valid=values.map(num).filter(v=>v!==null&&v>=0);
    if(!valid.length)return null;
    let lo=Math.min(...valid),hi=Math.max(...valid);
    if(lo<=105&&hi>=95){lo=Math.min(lo,100);hi=Math.max(hi,100);}
    const pad=Math.max(.1,(hi-lo)*.12);
    lo=Math.max(0,lo-pad);hi+=pad;
    return {lo,hi,position:v=>(v-lo)/(hi-lo),log:false};
}
function chart(title,rows,key,format=compact,scale=null,cadence=86400000,eventDays=false,countMax=null){
    const hourly=cadence===3600000, interval=hourly?'hourly':'daily', timeLabel=d=>new Date(d).toISOString().slice(0,hourly?16:10).replace('T',' ');
    const all=rows.map(r=>({d:Date.parse(r.day),v:num(typeof key==='function'?key(r):r[key])})).filter(p=>Number.isFinite(p.d)&&p.v!==null).sort((a,b)=>a.d-b.d);
    const points=all.filter(p=>scale==='log'?p.v>0:['linear','coverage-focus'].includes(scale)?p.v>=0:true),omitted=all.length-points.length;
    const scaleNote=scale==='log'?' Logarithmic y-axis; nonpositive values are not plotted.':scale==='linear'?' Linear y-axis.':scale==='coverage-focus'?' Zoomed linear y-axis (not zero-based); 100% reference shown when in range.':'';
    if(!points.length)return panel(title,(eventDays?'Retained receipt dates only; unobserved days are unknown.':(hourly?'Hourly':'Daily')+' observations, gaps are not zero.')+scaleNote, '<p class="empty chart-empty">'+(omitted?'No plottable observations for this scale.':(eventDays?'No retained receipt dates.':'No '+interval+' observations yet.'))+'</p>').replace('class="panel"','class="panel chart-card"');
    const countAxis=Number.isSafeInteger(countMax)&&countMax>0;
    const domain=countAxis?{lo:0,hi:countMax,position:v=>v/countMax}:scale==='coverage-focus'?focusedCoverageDomain(points.map(p=>p.v)):scale?collateralDomain(points.map(p=>p.v),scale):null;
    let t0=points[0].d,t1=points.at(-1).d,lo=domain?domain.lo:Math.min(...points.map(p=>p.v)),hi=domain?domain.hi:Math.max(...points.map(p=>p.v)),x=p=>12+(t1===t0?188:(p.d-t0)/(t1-t0)*376),y=p=>142-(domain?domain.position(p.v):hi===lo?.5:(p.v-lo)/(hi-lo))*110;
    let lines=points.slice(1).map((p,i)=>p.d-points[i].d===cadence?`<line x1="${x(points[i])}" y1="${y(points[i])}" x2="${x(p)}" y2="${y(p)}"/>`:'').join('');
    const ref=domain&&!countAxis&&domain.lo<=100&&domain.hi>=100?`<line class="oc-chart-reference" x1="12" x2="388" y1="${y({v:100})}" y2="${y({v:100})}"/><text class="chart-text" x="388" y="${Math.max(30,y({v:100})-4)}" text-anchor="end">100%</text>`:'';
    const latest=scale?all.at(-1).v:points.at(-1).v;
    const sparse=points.length<=2&&!domain,flat=!domain&&hi===lo;
    const gridPath=flat?'M12 87H388':'M12 32H388M12 87H388M12 142H388';
    const axisLabels=flat?`<text x="12" y="81">${esc(compactChartAxis(lo,format))}</text>`:`<text x="12" y="19">${esc(compactChartAxis(hi,format))}</text><text x="12" y="157">${esc(compactChartAxis(lo,format))}</text>`;
    const gaps=eventDays?0:Math.max(0,Math.round((t1-t0)/cadence)+1-new Set(points.map(p=>p.d)).size);
    const change=points.length===2?points[1].v-points[0].v:null;
    const changeNote=change!==null&&points[0].v!==0?` · ${change>=0?'+':''}${(change/Math.abs(points[0].v)*100).toFixed(3)}% between observations`:'';
    return panel(title,(eventDays?'Cumulative retained receipts on observed event dates; gaps are not evidence of zero redemptions.':hourly?'Latest recorded observation per UTC hour; line breaks indicate missing hours.':'Latest recorded observation per UTC date; line breaks indicate missing days.')+scaleNote,`<div class="chart-summary"><b>${esc(format(latest))}</b><span>${points.length} ${eventDays?'receipt date':interval+' observation'}${points.length===1?'':'s'}${esc(changeNote)}${gaps?' · '+gaps+' missing '+(hourly?'hour':'day')+(gaps===1?'':'s'):''}${flat?(points.length===1?' · Single observation':' · Constant observed value'):sparse?' · Auto-scaled axis':''}${scale?' · '+(scale==='log'?'Logarithmic':scale==='coverage-focus'?'Linear · zoomed'+(domain.lo>100?' · 100% below scale':domain.hi<100?' · 100% above scale':''):'Linear'):''}${omitted?' · '+omitted+' not plotted':''}</span></div><svg class="trend${sparse?' sparse-trend':''}" viewBox="0 0 400 190" role="img" aria-label="${esc(title+' '+interval+' observations'+scaleNote)}"><g class="chart-grid"><path d="${gridPath}"/></g>${ref}<g class="chart-line">${lines}</g><g class="chart-point">${points.map(p=>`<circle cx="${x(p)}" cy="${y(p)}" r="3" ${pointAttrs(p.d,format===compact?usd(p.v):format(p.v),'',hourly)}></circle>`).join('')}</g><g class="chart-text">${axisLabels}<text x="12" y="180">${esc(timeLabel(t0))}</text>${t1!==t0?`<text x="388" y="180" text-anchor="end">${esc(timeLabel(t1))}</text>`:''}</g></svg>`).replace('class="panel"','class="panel chart-card"');
}
// Signed daily flows: retain the entire calendar, including leading and trailing gaps.
function signedDailyFlowChart(title,rows){
    const valid=rows.filter(r=>Number.isFinite(r.value)), partial=rows.filter(r=>r.value===null&&Number.isFinite(r.partialValue)), max=Math.max(1,...valid.map(r=>Math.abs(r.value)),...partial.map(r=>Math.abs(r.partialValue))), left=72,right=684,step=(right-left)/Math.max(1,rows.length),zero=104,scale=76/max;
    const x=i=>Math.round((left+step*(i+.5))*100)/100, signedUsd=v=>(v>0?'+':'')+compact(v);
    const marks=rows.map((r,i)=>{const xx=x(i),w=Math.round(Math.min(24,step*.68)*100)/100,isPartial=r.value===null&&Number.isFinite(r.partialValue),v=isPartial?r.partialValue:r.value,attrs=pointAttrs(Date.parse(r.day),isPartial?'Partial subtotal: '+usd(v)+' · '+r.priced+'/'+r.expected+' vaults':v===null?'Unavailable':usd(v));
        if(isPartial)return v===0?`<circle class="pnl-partial-zero" cx="${xx}" cy="${zero}" r="3" ${attrs}/>`:`<rect class="pnl-partial ${v>0?'positive':'negative'}" x="${(xx-w/2).toFixed(2)}" y="${Math.min(zero,zero-v*scale).toFixed(2)}" width="${w}" height="${(Math.abs(v)*scale).toFixed(2)}" ${attrs}/>`;
        if(r.value===null)return `<path class="pnl-gap" d="M${xx-3} ${zero-3}l6 6m-6 0l6 -6" ${attrs}/>`;
        if(r.value===0)return `<circle class="pnl-zero" cx="${xx}" cy="${zero}" r="3" ${attrs}/>`;
        return `<rect class="pnl-flow ${r.value>0?'positive':'negative'}" x="${(xx-w/2).toFixed(2)}" y="${Math.min(zero,zero-r.value*scale).toFixed(2)}" width="${w}" height="${(Math.abs(r.value)*scale).toFixed(2)}" ${attrs}/>`;
    }).join('');
    const ticks=rows.map((r,i)=>i===0||i===rows.length-1||(i%7===0&&i<rows.length-3)?`<text x="${x(i)}" y="200" text-anchor="${i===0?'start':i===rows.length-1?'end':'middle'}">${esc(r.day.slice(5))}</text>`:'').join('');
    return panel(title,'Signed vault counter movement in USD, not verified net trader profit. Missing dates are marked ×; zero observations are dots.',
        `<div class="chart-summary"><b>${valid.length?esc(signedUsd(valid.at(-1).value)):'—'}</b><span>${valid.length} / ${rows.length} complete daily observations${partial.length?' · '+partial.length+' partial days':''}${valid.length?' · latest observed '+esc(valid.at(-1).day):' · no fully priced days'}</span></div><svg class="trend pnl-daily-trend" viewBox="0 0 700 212" role="img" aria-label="${esc(title+'; signed daily observations and missing days')}"><g class="chart-grid"><path d="M72 28H684M72 180H684"/></g><line class="pnl-zero-line" x1="72" x2="684" y1="104" y2="104"/><g class="chart-text"><text x="66" y="31" text-anchor="end">${valid.length||partial.length?esc(signedUsd(max)):'—'}</text><text x="66" y="108" text-anchor="end">$0</text><text x="66" y="183" text-anchor="end">${valid.length||partial.length?esc(signedUsd(-max)):'—'}</text>${ticks}</g>${marks}</svg><p class="sub">Positive / negative counter changes · solid = full scope · dashed outline = partial subtotal (not comparable to full totals) · dot = observed zero · × = unavailable. Dates in UTC.</p>`).replace('class="panel"','class="panel chart-card pnl-daily-card"');
}
const holdingsCompositionKeys=['staking','legacy_staking','vault','cex','dex'];
function holdingsCompositionSeries(history,key){
    if(!key)return [];
    return history.filter(r=>{
        const o=r.observed, cats=arr(o?.categories), total=num(o?.gns);
        if(o?.complete_identified!==true||o.coverage_key!==key||!Number.isFinite(Date.parse(r.day))||cats.length!==holdingsCompositionKeys.length||total===null||total<0)return false;
        const values=holdingsCompositionKeys.map(k=>{const c=cats.find(x=>x.key===k);return c&&num(c.expected_count)!==null&&num(c.read_count)===num(c.expected_count)?num(c.gns):null;});
        return values.every(v=>v!==null&&v>=0)&&Math.abs(values.reduce((a,b)=>a+b,0)-total)<=Math.max(1e-8,total*1e-12);
    }).map(r=>({day:r.day,values:holdingsCompositionKeys.map(k=>num(r.observed.categories.find(c=>c.key===k).gns))})).sort((a,b)=>a.day.localeCompare(b.day));
}
function holdingsCompositionChart(history,key,names){
    const rows=holdingsCompositionSeries(history,key), title='GNS in staking and exchanges by category', note='Actual token balances, not staking accounting balances. Only complete observations matching the current identified address set; gaps are not zero.';
    if(!rows.length)return panel(title,note,'<p class="empty">No comparable category observations yet. Requires a fresh complete Monitor collection.</p>');
    const colors=['#3978c6','#a18bd4','#208d83','#d89235','#c65d82'], dates=rows.map(r=>Date.parse(r.day)), first=dates[0],last=dates.at(-1), max=Math.max(1,...rows.map(r=>r.values.reduce((a,b)=>a+b,0))), step=350/Math.max(1,(last-first)/86400000+1), width=Math.min(24,step*.8);
    const bars=rows.map((r,i)=>{let bottom=144;return r.values.map((v,j)=>{const h=112*v/max;bottom-=h;return v>0?`<rect x="${25+step*((dates[i]-first)/86400000+.5)-width/2}" y="${bottom}" width="${width}" height="${h}" fill="${colors[j]}" ${pointAttrs(dates[i],fmt(v)+' GNS',names[holdingsCompositionKeys[j]])}/>`:'';}).join('');}).join('');
    return panel(title,note,`<div class="holdings-legend">${holdingsCompositionKeys.map((k,i)=>`<span><i style="background:${colors[i]}"></i>${esc(names[k])}</span>`).join('')}</div><svg class="trend" viewBox="0 0 400 180" role="img" aria-label="${esc(title)}"><g class="chart-grid"><path d="M25 32H375M25 88H375M25 144H375"/></g>${bars}<g class="chart-text"><text x="25" y="20">${esc(compactChartAxis(max,fmt))} GNS</text><text x="25" y="157">0</text><text x="25" y="174">${esc(rows[0].day)}</text>${rows.length>1?`<text x="375" y="174" text-anchor="end">${esc(rows.at(-1).day)}</text>`:''}</g></svg>`);
}
function historyCharts(){let h=a().daily_history||{},g=gains(),d=new Date(Date.parse(data.observed_at)-86400000).toISOString().slice(0,10),flows=arr(h.flows).length?h.flows:[{day:d,fees:g.fees_1d,revenue:g.revenue_1d,volume:g.volume_1d}],stocks=stockRows();const choices={fees:()=>chart('Daily fees',flows,'fees'),revenue:()=>chart('Daily revenue',flows,'revenue'),valuation:()=>chart('P / revenue (daily annualized)',stocks,'p_revenue_1d',mul),volume:()=>chart('Daily volume (historical fallback)',flows,'volume'),ocb:()=>chart('Daily volume (OpenChainBench)',flows,r=>r.ocb_volume?.Gains??(r.day===a().last_completed_day_volume?.day_utc?a().last_completed_day_volume.volume_usd:null))};return selector('gainsHistoryMetric',[['fees','Fees'],['revenue','Revenue'],['valuation','P / revenue'],['volume','Volume · fallback'],['ocb','Volume · OpenChainBench']],gainsHistoryMetric)+chartGroup((choices[gainsHistoryMetric]||choices.fees)());}
function custodyDeltaCell(value){
    const n=num(value);if(n===null)return '—';
    const raw=String(value), display=n!==0&&Math.abs(n)<0.000001?raw:signed(n);
    return `<span title="${esc(raw+' GNS')}">${esc(display)} GNS</span>`;
}
function custodyShareCell(value){const n=num(value);return n===null||n<0?'—':esc(pct(n))+(n>100?' '+info('Identified balance exceeds the four-chain effective supply denominator; review source coverage.'): '');}
function custodyPercentChanges(history,scope,id,current,observed){
    const now=Date.parse(observed),day=Date.parse(String(observed).slice(0,10)),v=num(current?.gns),key=current?.coverage_key;
    return [1,7,30,365].map(days=>{
        if(!key||v===null||v<0||!Number.isFinite(now)||!Number.isFinite(day))return null;
        const candidates=arr(history).filter(r=>Date.parse(r.day)===day-days*86400000&&Number.isFinite(Date.parse(r.observed_at))&&Date.parse(r.observed_at)<=now&&r[scope]?.[id]?.coverage_key===key).sort((a,b)=>Date.parse(b.observed_at)-Date.parse(a.observed_at));
        const before=num(candidates[0]?.[scope]?.[id]?.gns);return before!==null&&before>0?100*(v-before)/before:null;
    });
}
const custodyPctCells=(history,scope,id,current)=>custodyPercentChanges(history,scope,id,current,data.observed_at).map(v=>v===null?'—':esc(signed(v)+'%'));
function stakingExchangeSupplyCharts(){
    const d=a().gns_distribution||{}, categories=[['staking','Official staked GNS'],['cex','Known CEX balances'],['dex','Known DEX pool balances'],['lending','Known lending balances'],['staking_exchanges','Total staking & exchanges']], today=String(data.observed_at).slice(0,10), end=Date.parse(today), days=({'1d':1,'7d':7,'30d':30,'90d':90,'365d':365})[supplyPeriod], cutoff=days?end-days*86400000:-Infinity;
    const current=k=>k==='staking_exchanges'?d.staking_exchanges:arr(d.totals).find(t=>t.scope==='four_chains'&&t.category===k);
    const cohorts=arr(d.custody_cohorts).filter(r=>r&&typeof r.id==='string'&&['chain','venue'].includes(r.scope)&&['staking','cex','dex'].includes(r.category));
    const label=r=>(r.scope==='chain'?chain(r.chain):r.venue||'Unidentified venue')+' · '+({staking:'Official staking',cex:'CEX',dex:'DEX'}[r.category]);
    const options=[...categories,...cohorts.map(r=>['cohort:'+r.id,label(r)])], selected=options.find(r=>r[0]===custodyMetric)||options[0], k=selected[0], cohort=cohorts.find(r=>'cohort:'+r.id===k), scope=cohort?'cohorts':'totals', id=cohort?cohort.id:k;
    const key=current(k)?.coverage_key;
    const hourly=['1d','7d'].includes(supplyPeriod)&&Array.isArray(d.hourly_history);
    const history=hourly?custodyHourlySeries(d.hourly_history,scope,id,cohort?.coverage_key??key,data.observed_at,supplyPeriod):cohort?custodyCohortSeries(d.history,cohort,data.observed_at,supplyPeriod):key?arr(d.history).filter(r=>r.totals?.[k]?.coverage_key===key&&Date.parse(r.day)>=cutoff&&Date.parse(r.day)<=end&&Date.parse(r.observed_at)<=Date.parse(data.observed_at)&&num(r.totals[k].gns)!==null&&num(r.totals[k].gns)>=0):[];
    const percent=custodyUnit==='pct';
    const comparison=table(['Category','GNS','Supply share','1D %','7D %','30D %','365D %'],categories,([k,label])=>[esc(label),fmt(current(k)?.gns,2),custodyShareCell(d.supply_shares_pct?.totals?.[k]),...custodyPctCells(d.history,'totals',k,current(k))]);
    const detail=cohort?table(['GNS observed','Addresses read','Supply share','1D %','7D %','30D %','365D %'],[cohort],r=>[vaultAmount(r.gns),fmt(r.read_count,0)+' / '+fmt(r.expected_count,0),custodyShareCell(d.supply_shares_pct?.cohorts?.[id]),...custodyPctCells(d.history,'cohorts',id,r)]):'';
    const breakdown=cohorts.length?'<details class="holdings-detail" data-pref="supply/custody-coverage"><summary>Chain and venue coverage</summary>'+table(['Series','GNS observed','Addresses read','Coverage'],cohorts,r=>[esc(label(r)),vaultAmount(r.gns),fmt(r.read_count,0)+' / '+fmt(r.expected_count,0),r.coverage_key?'All identified addresses read':num(r.gns)!==null?'Partial subtotal':'Unavailable'])+'<p class="sub">Chain and venue groups overlap; do not add them together.</p></details>':'';
    return panel('GNS in staking & markets','Identified addresses on four core chains only. Historical comparisons require matching address sets; balance changes are not transfer flows. Staking & exchanges subtotal excludes lending. Supply shares use effective four-chain arithmetic supply.',comparison+`<p class="sub">History uses the supply period selected above · ${hourly?'Hourly':'Daily'} observations.</p><div class="dashboard-filter-row">${selector('custodyMetric',options,k)}${selector('custodyUnit',[['gns','GNS'],['pct','% of supply']],custodyUnit)}</div>`+detail+chart(selected[1]+' history ('+(percent?'% of supply':'GNS')+')',history,r=>percent?r.supply_shares_pct?.[scope]?.[id]:r[scope]?.[id]?.gns,percent?pct:fmt,null,hourly?3600000:86400000)+`<p class="sub">${history.length} comparable observations · <a href="#distribution">Wallets, pools, staking &amp; lending details →</a></p>`+breakdown);
}
function custodyCohortSeries(history,cohort,observed,period){
    const end=Date.parse(String(observed).slice(0,10)), now=Date.parse(observed), days=({'1d':1,'7d':7,'30d':30,'90d':90,'365d':365})[period], cutoff=days?end-days*86400000:-Infinity;
    if(!cohort?.coverage_key||!Number.isFinite(now)||!Number.isFinite(end))return [];
    return arr(history).filter(r=>{const mark=r.cohorts?.[cohort.id],day=Date.parse(r.day),when=Date.parse(r.observed_at),v=num(mark?.gns);return mark?.coverage_key===cohort.coverage_key&&day>=cutoff&&day<=end&&Number.isFinite(when)&&when<=now&&v!==null&&v>=0;}).sort((a,b)=>a.day.localeCompare(b.day));
}
function custodyHourlySeries(history,scope,id,key,observed,period){
    const now=Date.parse(observed), end=Math.floor(now/3600000)*3600000, cutoff=end-((period==='1d'?24:168)-1)*3600000;
    if(!key||!Number.isFinite(now))return [];
    const marks=new Map();
    for(const r of arr(history)){
        const hour=Date.parse(r.hour), stamp=Date.parse(r.observed_at), mark=r[scope]?.[id], value=num(mark?.gns);
        if(!Number.isFinite(stamp)||!Number.isFinite(hour)||hour%3600000||Math.floor(stamp/3600000)*3600000!==hour||hour<cutoff||hour>end||stamp>now||mark?.coverage_key!==key||value===null||value<0)continue;
        if(!marks.has(hour)||stamp>Date.parse(marks.get(hour).observed_at))marks.set(hour,{...r,day:new Date(hour).toISOString()});
    }
    return [...marks.values()].sort((a,b)=>a.day.localeCompare(b.day));
}
// Completed UTC hours only; a coverage key identifies a comparable address set.
function hourlyCustodyWindow(history,scope,id,key,observed,period='1d',unit='gns'){
    const cadence=3600000, now=Date.parse(observed), hours=period==='7d'?168:24, anchor=Math.floor(now/cadence)*cadence;
    if(!Number.isFinite(anchor))return null;
    const start=anchor-hours*cadence, buckets=new Map(), conflicts=new Set(), exported=new Set();
    for(const row of arr(history)){
        const h=Date.parse(row.hour), t=Date.parse(row.observed_at);
        if(!Number.isFinite(h)||h%cadence||h<start||h>=anchor||!Number.isFinite(t)||Math.floor(t/cadence)*cadence!==h||t>now)continue;
        exported.add(h);
        const mark=row[scope]?.[id], gns=num(mark?.gns), share=num(row.supply_shares_pct?.[scope]?.[id]);
        const value=unit==='pct'?share:gns;
        // Choose the latest actual observation, even if its registry changed or its read failed.
        const valid=!!key&&mark?.coverage_key===key&&gns!==null&&gns>=0&&value!==null&&value>=0;
        const candidate={day:new Date(h).toISOString(),observed_at:row.observed_at,t,gns,share,value,valid,key:mark?.coverage_key};
        const prev=buckets.get(h);
        if(!prev||t>prev.t){buckets.set(h,candidate);conflicts.delete(h);}
        else if(t===prev.t&&(prev.key!==candidate.key||prev.gns!==gns||prev.value!==value||prev.valid!==valid))conflicts.add(h);
    }
    const rows=[],missing=[];let previous=null;
    for(let h=start;h<anchor;h+=cadence){
        const r=buckets.get(h);
        if(!r?.valid||conflicts.has(h)){missing.push(h);previous=null;continue;}
        const delta=previous===null?null:r.value-previous.value;
        rows.push({...r,delta});previous=r;
    }
    return {hours,rows,missing,exported:exported.size,conflicts:conflicts.size,nonComparable:missing.filter(h=>exported.has(h)).length,anchor};
}
function hourlyCustodyPanel(){
    const d=a().gns_distribution||{}, totals=arr(d.totals).filter(r=>r.scope==='four_chains'), observed=d.observed_at||data.observed_at;
    const categories=[['identified_holdings','Total identified holdings'],['staking','Official staked GNS'],['legacy_staking','Legacy staking'],['vault','Arbitrum / gGNS backing'],['cex','CEX custody'],['dex','DEX pool custody'],['lending','Lending custody'],['staking_exchanges','Staking & exchanges subtotal']];
    const current=id=>id==='identified_holdings'?d.identified_holdings:id==='staking_exchanges'?d.staking_exchanges:totals.find(r=>r.category===id);
    const options=categories.map(([id,label])=>({id,label,scope:'totals',current:current(id)}));
    for(const r of arr(d.custody_cohorts))if(typeof r.id==='string'&&['chain','venue'].includes(r.scope)&&['staking','cex','dex'].includes(r.category))options.push({id:'cohort:'+r.id,label:(r.scope==='chain'?chain(r.chain):r.venue||'Unidentified')+' · '+({staking:'Staking',cex:'CEX',dex:'DEX'}[r.category]),scope:'cohorts',current:r});
    const selected=options.find(r=>r.id===hourlyCustodySeriesId)||options[0], id=selected.scope==='cohorts'?selected.current.id:selected.id, unit=hourlyCustodyUnit==='pct'?'pct':'gns', format=unit==='pct'?pct:fmt;
    const key=selected.id==='identified_holdings'&&selected.current?.complete_identified!==true?null:selected.current?.coverage_key;
    const w=hourlyCustodyWindow(d.hourly_history,selected.scope,id,key,observed,hourlyCustodyPeriod,unit);
    const controls=`<div class="dashboard-filter-row">${selector('hourlyCustodyPeriod',[['1d','24 completed hours'],['7d','7 days · hourly']],hourlyCustodyPeriod)}${selector('hourlyCustodySeriesId',options.map(r=>[r.id,r.label]),selected.id)}${selector('hourlyCustodyUnit',[['gns','GNS'],['pct','% of supply']],unit)}</div>`;
    if(!w||!Array.isArray(d.hourly_history))return panel('Hourly GNS history','Four core chains; chain and venue series overlap.',controls+callout('Hourly history not exported in this snapshot.'));
    const last=w.rows.at(-1), before=w.rows[0], adjacent=w.rows.filter(r=>r.delta!==null), suffix=unit==='pct'?' percentage points':' GNS', deltaFormat=v=>num(v)===null?'—':signed(v)+suffix;
    const currentMark=unit==='pct'?d.supply_shares_pct?.[selected.scope]?.[id]:selected.current?.gns;
    return panel('Hourly GNS history','Completed UTC hours only. Matching current address registry required. Balances are not transfers; chain and venue groups overlap. Supply shares use the recorded historical denominator, not today’s supply.',controls+
        kpis(kpi('Latest reported value',format(currentMark),esc(dt(observed))),kpi('Comparable hours',w.rows.length+' / '+w.hours),kpi('Last comparable hour',last?format(last.value):'—',last?esc(dt(last.day)):'Unavailable'),kpi('Change between observed endpoints',w.rows.length>1?deltaFormat(last.value-before.value):'—',w.rows.length>1?esc(dt(before.day)+' → '+dt(last.day)):'Requires two observations'))+
        (!key?callout('Current registry coverage is not verified; comparable history is unavailable.'):'')+
        chartGroup(chart(selected.label+' ('+(unit==='pct'?'% of supply':'GNS')+')',w.rows,'value',format,null,3600000),chart('Adjacent-hour change',adjacent,'delta',deltaFormat,null,3600000))+
        `<p class="sub">${w.missing.length} missing comparable hours · ${w.nonComparable} exported but incompatible or unavailable · ${w.missing.length-w.nonComparable} not exported · ${w.conflicts} conflicting latest observations. Current partial hour excluded.</p>`+
        (w.missing.length?`<details class="holdings-detail"><summary>Missing UTC hours</summary><p>${esc(historicalMissingHours(w.missing))}</p></details>`:'')+
        `<details class="holdings-detail"><summary>Hourly observations (${w.rows.length})</summary>${table(['UTC hour','Observed UTC','Value','Adjacent-hour change'],w.rows.slice().reverse(),r=>[esc(dt(r.day)),esc(dt(r.observed_at)),format(r.value),deltaFormat(r.delta)])}</details>`);
}
function supplyCharts(section="main"){
    let au=audit(),basis=au.valuation?.basis,day=String(data.observed_at).slice(0,10),days=({ '1d':1,'7d':7,'30d':30,'90d':90,'365d':365 })[supplyPeriod],cutoff=days?Date.parse(day)-days*86400000:-Infinity;
    let stocks=stockRows().filter(r=>Date.parse(r.day)>=cutoff).map(r=>r.day===day?{...r,effective_supply:au.four_chain_effective_supply??supply().sum_effective_chain_supply,contract_supply_four_chain:au.four_chain_contract_supply??supply().sum_contract_supply,burn_sink_gns:au.four_chain_burn_sink_balance??supply().sum_dead_balances,legacy_gns_equivalent:au.legacy_theoretical_gns_equivalent,gross_reconstructed_gns:identifiedLegacyAdjusted(au,'four_chain_contract_supply','four_chain_gross_plus_identified_legacy')}:r);
    let extra={market_cap:'Calculated GNS market cap',gns_price_usd:'GNS price',contract_supply_four_chain:'Contract supply (4 chains)',burn_sink_gns:'GNS at burn addresses',legacy_gns_equivalent:'Legacy GNS equivalent',gross_reconstructed_gns:'Reconstructed gross supply'};
    let effective=r=>basis==='effective_four_chain_v1'||!basis?r.effective_supply:r.market_cap_basis===basis?r.valuation_effective_supply:null;
    const draw=k=>chart(extra[k]||'Effective GNS supply history',stocks,k==='effective'?effective:k,k==='market_cap'?compact:k==='gns_price_usd'?v=>'$'+fmt(v,6):fmt);
    if(section==='scenario')return chartGroup(chart('Effective GNS + theoretical GFARM2 equivalent',stocks,historicalLegacyScenario,fmt));
    if(section==='gross')return chartGroup(draw('gross_reconstructed_gns'));
    if(section==='legacy')return '<div class="chart-grid-layout legacy-supply-pair">'+draw('legacy_gns_equivalent')+chart('Effective GNS + theoretical GFARM2 equivalent',stocks,historicalLegacyScenario,fmt)+'</div>';
    if(section==='contract')return chartGroup(draw('contract_supply_four_chain'),draw('burn_sink_gns'));
    const options=[['effective','Effective GNS supply history'],...Object.entries(extra).filter(([k])=>!['legacy_gns_equivalent','gross_reconstructed_gns'].includes(k))];const selected=options.some(([k])=>k===supplySeries)?supplySeries:'effective';return panel('Token supply history','Latest daily snapshots. Effective supply uses a consistent scope.',selector('supplySeries',options,selected)+draw(selected));
}
function vaultCharts(){const v=selectedHistoryVault(filtered(data.vaults));return v?chart(chain(v.chain)+' / '+v.vault+' epoch coverage history',stockRows(),r=>r.vault_oc?.[v.chain+'/'+v.vault],pct,'linear'):'';}

function ocbVolumes(){let b=arr(data.benchmarks).find(b=>b.id==='perp-daily-volume'),h=arr(a().daily_history?.flows);let rows=arr(b?.rows);if(!rows.length&&!h.length)return '';let names=[...new Set([...rows.map(r=>r.venue),...h.flatMap(r=>Object.keys(r.ocb_volume||{}))])];let days=Number(valuationPeriod.replace('d','')),latest=new Date(Date.parse(data.observed_at)-86400000).toISOString().slice(0,10),first=Date.parse(latest)-(days-1)*86400000;return panel('Volume — OpenChainBench','Separate completed-day source; do not combine with DefiLlama. Longer totals require every day; all-time coverage is not established.',table(['Venue','Volume','Coverage'],names.map(name=>{let obs=h.filter(r=>Date.parse(r.day)>=first&&r.day<=latest&&num(r.ocb_volume?.[name])!==null);let direct=rows.find(r=>r.venue===name);let directOK=freshBenchmark(b)&&b?.unit==='usd'&&benchmarkValue(b,direct)!==null&&String(b?.as_of).slice(0,10)===String(data.observed_at).slice(0,10);return {name,volume:valuationPeriod==='1d'?(obs.find(r=>r.day===latest)?.ocb_volume[name]??(directOK?direct?.value:null)):valuationPeriod!=='all'&&obs.length===days?obs.reduce((s,r)=>s+Number(r.ocb_volume[name]),0):null,coverage:valuationPeriod==='all'?'Lifetime unavailable':valuationPeriod==='1d'&&directOK&&num(direct?.value)!==null?'1 / 1':obs.length+' / '+days}}),r=>[esc(r.name),compact(r.volume),esc(r.coverage)]));}
// Standard-vault ownership follows the research classification supplied by the user.
const unknownOC=v=>['gbtcusd','gusdm'].includes(String(v.vault).toLowerCase());
function netOCUnits(v){let ratio=num(v.collateralization_pct),claims=num(v.lp_claims);return num(v.oc_net_units)??([ratio,claims].some(x=>x===null||x<0)?null:(ratio/100-1)*claims);}
function netOC(v){let units=netOCUnits(v),price=num(v.price_usd);return num(v.oc_net_usd)??(units===null||price===null||price<0?null:units*price);}
function vaultUC(v){let n=netOC(v);return num(v.oc_shortfall_usd)??(n===null?null:Math.max(0,-n));}
function vaultCollateralValuePanel(){
    const rows=filtered(data.vaults), side=(v,k)=>{let n=netOCUnits(v);return num(v[k])??(n===null?null:Math.max(0,k==='uc_units'?-n:n));};
    return panel('Overcollateralization & undercollateralization','OC/UC = (contract collateralization ratio − 100%) × LP claims. Positive OC and UC shortfall are shown separately; not vault cash minus claims.',
      table(['Chain / vault','Collateralization','OC · collateral units','UC · collateral units','OC · USD','UC · USD','Net OC / UC · USD','OC ownership'],rows,v=>[vaultLink(v),colored(pct(v.collateralization_pct),num(v.collateralization_pct)===null?null:Number(v.collateralization_pct)-100),fmt(side(v,'oc_units'),6),fmt(side(v,'uc_units'),6),usd(vaultOC(v)),usd(vaultUC(v)),colored(usd(netOC(v)),netOC(v)),esc(v.oc_ownership||(unknownOC(v)?'Unknown':'Protocol-owned (assumption)'))])+
      '<p class="sub">Collateral units remain separate. USD uses the recorded collateral price; missing prices do not suppress available unit values. Positive OC ownership is not established for every vault.</p>');
}
let vaultOCSeries='vault_oc_usd';
function vaultOCMonitoringPanel(){
    const rows=filtered(data.vaults), key=v=>v.chain+'/'+v.vault;
    const history=stockRows();
    const holdings=table(['Vault','OC · USD','UC · USD','Depletion reserve (units)','Lifetime depleted collateral (units)'],rows,v=>[vaultLink(v),usd(vaultOC(v)),usd(vaultUC(v)),fmt(v.assets_to_deplete_units,6),fmt(v.depleted_lifetime_collateral_units,6)]);
    const v=selectedHistoryVault(rows),options=[['vault_oc_usd','OC in USD'],['vault_uc_usd','UC in USD'],['vault_depletion_reserve','Depletion reserve'],['vault_depleted_collateral','Lifetime depleted collateral']];
    const selected=options.find(([k])=>k===vaultOCSeries)||options[0],graphs=v?selector('vaultOCSeries',options,selected[0])+chart(key(v)+' · '+selected[1],history,r=>r[selected[0]]?.[key(v)],selected[0].endsWith('_usd')?compact:x=>fmt(x,4)):'<p class="empty">No selected vault observations.</p>';

    return panel('Epoch OC & depletion history','Published contract-accounting observations. Track the collateral buffer and depletion balances. A depletion reserve or counter is not a treasury withdrawal.',holdings+'<details class="holdings-detail" data-pref="vaults/oc-history"><summary>OC, UC and depletion history (selected vault)</summary>'+graphs+'</details><p class="sub">The GToken ABI exposes <code>assetsToDeplete</code> and <code>getTotalDepleted</code>. Ordinary depletion may be linked to GNS burning. '+link('https://www.codeslaw.app/contracts/arbitrum/0xeb754588eff264793bb80be65866d11bc8d6cbdd','Vault ABI')+' · '+link('https://gov.gains.trade/t/make-gains-great-again/226','Earlier OC governance context')+' · <a href="#treasury">Direct wallet transfer evidence</a></p>');
}
function ocReconciliationPanel(){
    const report=dailyGovernance, rows=arr(report?.oc_reconciliation).filter(r=>selectedChain==='all'||r.chain===selectedChain);
    const val=x=>num(x)===null?'—':fmt(x,8);
    const explanation='Collateral units per vault and audit interval. A buffer change can reflect P&L, deposits, withdrawals or accounting changes; a direct receipt is not proof of OC recovery. Overlapping intervals are not additive.';
    return panel('OC to wallet reconciliation',explanation,`<p class="sub">${esc(report?.archive_month||'Recent archive')} · ${rows.length} observed interval comparisons · ${rows.filter(r=>r.status==='Comparable snapshots').length} with matching pinned snapshots.</p>`+(rows.length?table(['Interval end UTC','Vault','OC/UC before','OC/UC after','Net buffer reduction','Direct receipt','Difference','Recipients & evidence'],rows.slice(0,200),r=>[esc(dt(r.after_utc)),addressLink(r.chain,r.vault_address,chain(r.chain)+' / '+r.vault),val(r.before_net_oc_units),val(r.after_net_oc_units),val(r.net_oc_reduction_units),val(r.receipt_units),val(r.unexplained_difference_units),arr(r.recipients).map(x=>addressLink(r.chain,x)).join('<br>')+'<br>'+arr(r.transactions).map(x=>txLink(r.chain,x)).join('<br>')]):callout(report?'No direct vault receipts eligible for comparison in this archive. Check transfer coverage; a missing comparison is not zero.':'Wallet archive not loaded.'))+'<p class="sub">Positive OC/UC = excess collateral; negative = shortfall. Difference = net buffer reduction minus observed direct receipts. No cross-token sum. <a href="#vaults">Vault health</a></p>');
}
function protocolTransferEvidence(){
    const scans=timelockGroups().filter(([c,g])=>(selectedChain==='all'||c===selectedChain)&&g.vault_token_transfers?.protocol_reconciliation).map(([c,g])=>({chain:c,...g.vault_token_transfers.protocol_reconciliation}));
    if(!scans.length)return '';
    const rows=scans.flatMap(g=>arr(g.rows).map(r=>({...r,chain:g.chain})));
    const labels={asset_send:'Matched asset send',lp_withdrawal:'Matched LP withdrawal',ambiguous:'Ambiguous match',unmatched:'No matching event',outside_overlap:'Outside overlapping coverage'};
    return '<details><summary>Independent ERC-20 receipt reconciliation</summary><p class="sub">Retained token outflows to current protocol addresses. These may describe the same movements as the vault event totals above; do not add them together.</p>'+ (rows.length?table(['Vault','Recipient','Evidence','Transfers','Collateral'],rows,r=>{const v=timelockVault({...r,target:r.address}),same=v&&addressKey(v.asset)===addressKey(r.asset),amount=typeof r.assets_raw==='string'&&/^\d+$/.test(r.assets_raw)?exactVaultAmount(BigInt(r.assets_raw),same?v.asset_decimals:null):'Unknown';return [esc(chain(r.chain)+' / '+r.vault),addressLink(r.chain,r.recipient),esc(labels[r.classification]||r.classification),fmt(r.count,0),esc(amount)+(same&&num(v.asset_decimals)!==null?' '+esc(vaultCollateralUnit(v)):!same?' '+addressLink(r.chain,r.asset):'')];}):'<p>No matching transfer rows in the retained validated ranges.</p>')+'<p class="sub">Historical wallet ownership and OC recovery purpose remain unverified.</p></details>';
}
function protocolReceiptPanel(){
    const scans=Object.entries(data?.aggregates?.timelocks||{}).filter(([c])=>selectedChain==='all'||c===selectedChain).map(([c,g])=>({chain:c,...g?.persistent_vault_events?.protocol_receipt_daily}));
    const available=scans.filter(g=>Array.isArray(g.rows));
    if(!available.length)return '';
    const groups=new Map(), rows=available.flatMap(g=>g.rows.map(r=>({...r,chain:g.chain})));
    for(const r of rows){
        if(typeof r.assets_raw!=='string'||!/^\d+$/.test(r.assets_raw))continue;
        const key=JSON.stringify([r.chain,r.address,r.receiver,r.kind]);
        if(!groups.has(key))groups.set(key,{...r,total:0n,events:0});
        const g=groups.get(key);g.total+=BigInt(r.assets_raw);g.events+=Number(r.count)||0;
    }
    const amount=(r,raw)=>{const v=timelockVault({...r,target:r.address});return esc(exactVaultAmount(raw,v?.asset_decimals))+(v&&num(v.asset_decimals)!==null&&vaultCollateralUnit(v)!=='collateral units'?' '+esc(vaultCollateralUnit(v)):'');};
    const identity=r=>addressLink(r.chain,r.receiver,arr(r.roles).map(x=>x==='treasury'?'Treasury':'Operating wallet').join(' / '));
    const summary=table(['Vault','Recipient','Event type','Events','Collateral'],[...groups.values()],r=>[esc(chain(r.chain)+' / '+r.vault),identity(r),esc(r.kind.replaceAll('_',' ')),fmt(r.events,0),amount(r,r.total)]);
    const months=[...new Set(rows.map(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.day||'')?r.day.slice(0,7):'Unknown date'))].sort().reverse();
    const detail=months.map(month=>`<details><summary>${esc(month)}</summary>${table(['UTC day','Vault','Recipient','Event type','Collateral'],rows.filter(r=>month==='Unknown date'?!/^\d{4}-\d{2}-\d{2}$/.test(r.day||''):r.day?.startsWith(month+'-')),r=>[esc(r.day||'Unknown'),esc(chain(r.chain)+' / '+r.vault),identity(r),esc(r.kind.replaceAll('_',' ')),typeof r.assets_raw==='string'&&/^\d+$/.test(r.assets_raw)?amount(r,BigInt(r.assets_raw)):'Unknown'])}</details>`).join('');
    const coverage=table(['Network','Indexed vaults','Wallet addresses','Undated events'],available,r=>[esc(chain(r.chain)),esc(arr(r.indexed_vaults).length+' / '+r.configured_vault_count),fmt(arr(r.targets).length,0),fmt(r.undated_count,0)]);
    return panel('Protocol wallet vault receipts','Retained vault events matching current wallet addresses. Asset sends and LP withdrawals are separate; not confirmed OC recovery or independently reconciled token transfers.',(groups.size?summary:'<p>No matching receipts in retained validated ranges.</p>')+protocolTransferEvidence()+`<details><summary>Daily receipt evidence</summary>${detail||'<p>No matching groups.</p>'}</details><details><summary>Index coverage</summary>${coverage}<p class="sub">${available.length} of ${scans.length} networks have receipt data. Indexed vaults may have incomplete historical ranges. Invalid events excluded: ${esc(available.reduce((n,r)=>n+(Number(r.invalid_count)||0),0))}.</p></details>`);
}
function vaultWalletTransferPanel(){
    const report=dailyGovernance, scope=report?.archive_month||'recent archive';
    const matches=new Map();
    for(const e of arr(report?.events)){
        if(e.kind!=='transfer'||!['treasury','operating'].includes(e.role)||String(e.to).toLowerCase()!==String(e.wallet).toLowerCase()||selectedChain!=='all'&&e.chain!==selectedChain)continue;
        const v=arr(data.vaults).find(v=>v.chain===e.chain&&String(v.contract||'').split('/').at(-1).toLowerCase()===String(e.from).toLowerCase()&&String(v.asset||'').split('/').at(-1).toLowerCase()===String(e.token).toLowerCase());
        if(!e.vault_source&&!v)continue;
        matches.set([e.chain,e.transaction,e.log_index].join('/'),{...e,vault:e.vault_source||v.vault,basis:e.vault_source?'Pinned underlying match':'Current vault/asset match'});
    }
    const rows=[...matches.values()].sort((a,b)=>b.timestamp-a.timestamp), depletions=arr(report?.vault_depletions).filter(e=>selectedChain==='all'||e.chain===selectedChain), scans=arr(report?.vault_depletion_scans).filter(e=>selectedChain==='all'||e.chain===selectedChain);
    return panel('Vault-to-wallet transfers','Direct underlying-token receipts only. These are candidates for OC retrieval, not proof of the purpose of the transfer.',`<p class="sub">${esc(scope)} · ${rows.length} observed transfer${rows.length===1?'':'s'} · uses the month selected in Daily wallet movements.</p>`+(rows.length?table(['UTC time','Vault','Amount (units)','Recipient','Match basis','Transaction'],rows.slice(0,200),e=>[esc(lockWhen(e.timestamp)),addressLink(e.chain,e.from,chain(e.chain)+' / '+e.vault),fmt(e.units,8),addressLink(e.chain,e.to,e.role==='operating'?'Operating wallet':'DAO treasury'),esc(e.basis),txLink(e.chain,e.transaction)]):callout(report?'No direct vault-to-wallet receipts retained in this archive. Indirect routes and incomplete scans may be missing.':'Load the wallet archive to view transfer evidence.'))+`<details class="holdings-detail" data-pref="treasury/vault-depletions"><summary>On-chain depletion events (${depletions.length})</summary><p class="sub">${scans.filter(x=>x.complete).length}/${scans.length} recorded depletion scans complete. Depletion may be ordinary OTC/burn activity, not DAO spending.</p>${table(['UTC time','Vault','Collateral units','GNS units','Caller','Matched recipient','Transaction'],depletions.slice(0,200),e=>[esc(lockWhen(e.timestamp)),addressLink(e.chain,e.vault_address,chain(e.chain)+' / '+e.vault),fmt(e.collateral_units,8),fmt(e.gns_units,8),addressLink(e.chain,e.caller),e.recipient?addressLink(e.chain,e.recipient):'Unverified',txLink(e.chain,e.transaction)])}</details>`);
}
function vaultOC(v){let n=netOC(v);return num(v.oc_usd)??(n===null?null:Math.max(0,n));}
function assetsOC(){let vs=arr(data.vaults),owned=vs.filter(v=>!unknownOC(v)),other=vs.filter(unknownOC),oc=owned.length?sum(...owned.map(vaultOC)):null,unknown=other.length?sum(...other.map(vaultOC)):null,shortfall=owned.length?sum(...owned.map(v=>{let n=netOC(v);return n===null?null:Math.max(0,-n)})):null;return {oc,unknown,shortfall,total:num(a().protocol_assets?.estimated_gross_assets_usd)??(a().protocol_assets?null:sum(a().wallet_dex_pending_gov_usd??sum(s().wallet_erc20_usd,s().dex_total_usd,s().pending_gov_usd),oc)),covered:owned.filter(v=>vaultOC(v)!==null).length,count:owned.length};}
function rewardWindows(){let windows=a().vault_reward_periods||{};return periodOptions.map(([key,label])=>({key,label:key==='all'?'Available history':label,...(windows[key]||{})}));}
function rewardElapsed(r){let ms=Date.parse(r.to_utc)-Date.parse(r.from_utc);if(!Number.isFinite(ms)||ms<0)return '—';let hours=Math.floor(ms/3600000),mins=Math.floor(ms/60000)%60;return (hours>=24?Math.floor(hours/24)+'d ':'')+(hours%24)+'h '+mins+'m';}
function rewardPanel(){let windows=rewardWindows(),w=windows.find(r=>r.key===rewardPeriod)||{},rows=filtered(w.rows),selected=selectedChain==='all';let coverage=xs=>xs.length?xs.filter(r=>num(r.reward_counter_delta_units)!==null).length+'/'+xs.length:'—';let totals=xs=>xs.length?sum(...xs):null;return panel('Vault rewards & fee accrual','Latest snapshot vs latest snapshot on the target UTC date (1/7/30/365 days back); all time starts at oldest available snapshot, not protocol inception. USD at current prices; implied fees = pending change + indexed claims, only with covered matching block ranges. Missing is not zero.',selector('rewardPeriod',periodOptions.map(([k,l])=>[k,k==='all'?'Available history':l]),rewardPeriod)+kpis(kpi('Reward increase',usd(totals(rows.map(r=>r.reward_delta_current_mark_usd))),coverage(rows)+' vaults with reward data'),kpi('Implied fee accrual',usd(totals(rows.map(r=>r.implied_gov_accrual_current_mark_usd))),rows.length?rows.filter(r=>num(r.implied_gov_accrual_units)!==null).length+'/'+rows.length+' vaults with accrual data':'No coverage'),kpi('From',dt(w.from_utc)),kpi('To',dt(w.to_utc)))+table(['Vault','Reward increase (units)','Reward USD','Pending fee change (units)','Indexed claims (units)','Implied fee accrual (units)','Implied fee accrual USD'],rows,r=>[vaultLink(r),fmt(r.reward_counter_delta_units,6),usd(r.reward_delta_current_mark_usd),fmt(r.pending_gov_net_change_units,6),fmt(r.indexed_claim_event_units,6),fmt(r.implied_gov_accrual_units,6),usd(r.implied_gov_accrual_current_mark_usd)])+((w.claim_coverage||[]).length?'<details><summary>Governance claim indexing evidence</summary>'+table(['Chain','Evidence','Status','Covered blocks','Requested blocks'],filtered(w.claim_coverage),r=>[esc(chain(r.chain)),esc(r.evidence_source||'Unavailable'),esc(r.scan_status||'Unknown'),fmt(r.independent_scan?.covered_blocks,0),fmt(r.independent_scan?.requested_blocks,0)])+'</details>':'')+(!w.from_utc?'<p class="sub">No archived snapshot on the required UTC baseline date. Choose Available history to see the measured interval; it may be shorter than this period.</p>':''))+panel('Vault rewards & accrual across periods','All configured vaults; totals require complete priced coverage. Available history may be shorter than a day. Missing target dates are not replaced with shorter intervals.',table(['Period','From UTC','To UTC','Elapsed','Reward USD','Implied fee accrual USD','Reward coverage','Fee coverage'],windows,r=>[esc(r.label),esc(dt(r.from_utc)),esc(dt(r.to_utc)),esc(rewardElapsed(r)),usd(r.reward_usd),usd(r.fee_accrual_usd),num(r.vault_count)>0?fmt(r.reward_covered,0)+'/'+fmt(r.vault_count,0):'—',num(r.vault_count)>0?fmt(r.fee_covered,0)+'/'+fmt(r.vault_count,0):'—']));}
// Configured wallet holdings: common configured symbol, but native GNS is kept distinct from lookalikes.
function walletGroups(){let rows=filtered(data.wallet_tokens),groups=new Map();for(let r of rows){let sym=displayTokenSymbol(r.symbol||'Unknown'),key=r.native_gns===true?'native:GNS':sym.toUpperCase()==='GNS'||!r.symbol?'contract:'+String(r.token||r.chain):'symbol:'+sym.toUpperCase();if(!groups.has(key))groups.set(key,{symbol:r.native_gns===true?'GNS':sym,rows:[]});groups.get(key).rows.push(r);}return [...groups.values()].map(g=>({symbol:g.symbol,units:sum(...g.rows.map(r=>r.amount)),usd:sum(...g.rows.map(r=>r.usd)),chains:[...new Set(g.rows.map(r=>r.chain))],count:g.rows.length,read:g.rows.filter(r=>num(r.amount)!==null).length})).sort((a,b)=>(b.usd??-1)-(a.usd??-1));}
function priceMark(){return num(audit().valuation?.price_usd);}
function stockRows(){let g=gains(),m=audit().valuation||{},day=String(data.observed_at).slice(0,10),rows=arr(a().daily_history?.stocks).filter(r=>r.day<day).map(r=>({...r,market_cap:r.market_cap_basis===m.basis?r.market_cap:null,p_revenue_1d:r.market_cap_basis===m.basis?r.p_revenue_1d:null,p_revenue_7d:r.market_cap_basis===m.basis?r.p_revenue_7d:null}));return [...rows,{day,observed_at:data.observed_at,market_cap:m.market_cap_usd,market_cap_basis:m.basis,p_revenue_1d:g.p_revenue_1d,p_revenue_7d:g.p_revenue_7d,effective_supply:audit().four_chain_effective_supply,valuation_effective_supply:m.effective_supply_gns,protocol_assets_usd:assetsOC().total,asset_components:{wallet_erc20_usd:s().wallet_erc20_usd,dex_principal_usd:s().dex_principal_usd,dex_collectible_usd:s().dex_collectible_usd,pending_gov_usd:s().pending_gov_usd,protocol_oc_usd:assetsOC().oc,operating_wallet_usd:operatingSubtotal(),conditional_assets_usd:sum(assetsOC().total,operatingSubtotal())},vault_share_marks:Object.fromEntries(arr(data.vaults).filter(v=>v.contract&&String(v.vault).toLowerCase()==='ggns').map(v=>[v.contract,v.assets_per_share])),gns_price_usd:priceMark(),vault_oc:Object.fromEntries(arr(data.vaults).map(v=>[v.chain+'/'+v.vault,v.collateralization_pct]))}];}
function stockChange(key,days){let rows=stockRows(),now=rows.at(-1),d=new Date(Date.parse(now.day)-days*86400000).toISOString().slice(0,10),old=rows.find(r=>r.day===d),get=r=>key==='conditional_assets_usd'?r?.asset_components?.[key]:r?.[key];return num(get(now))!==null&&num(get(old))>0?(Number(get(now))/Number(get(old))-1)*100:null;}
function treasuryInventoryPanel(){
    const h=a().treasury_inventory_history;
    if(!h)return '';
    const days=({ '1d':1,'7d':7,'30d':30,'365d':365 })[assetsPeriod],cutoff=days?Date.parse(String(data.observed_at).slice(0,10))-days*86400000:-Infinity;
    const rows=arr(h.rows).filter(r=>Date.parse(r.day)>=cutoff);
    return panel('Comparable treasury inventory history','Complete identified gross USD marks only; excludes operating wallet. Recovered marks may precede the latest snapshot on a historical day.',kpis(kpi('Complete observation days',fmt(rows.length,0)),kpi('Archive-recovered days',fmt(rows.filter(r=>r.archive_snapshot).length,0)))+chart('Identified gross treasury assets',rows,r=>r.protocol_assets_usd)+`<details><summary>Archive recovery evidence</summary><p class="sub">${esc(fmt(h.candidate_days,0))} candidate days at start of recovery · ${esc(fmt(arr(h.recovered_days).length,0))} recovered this run · ${esc(fmt(arr(h.failed_sources).length,0))} failed sources.</p>`+table(['Day','Observed UTC','Source','Gross assets'],rows.slice().reverse(),r=>[esc(r.day),esc(dt(r.observed_at)),esc(r.archive_snapshot||'Retained daily mark'),usd(r.protocol_assets_usd)])+'</details>');
}
function treasuryMovementsPanel(){
    const periods=a().treasury_movements?.periods;
    if(!periods)return panel('Comparable treasury value changes','Not collected by this Monitor version.');
    const labels={'missing_observation':'Missing baseline or current observation','scope_unknown':'Inventory scope not recorded','scope_changed':'Reported inventory changed','incomplete_or_inconsistent_marks':'Incomplete or inconsistent component marks','comparable_identified_marks':'Comparable identified marks'};
    const keys=[['Treasury token balances','wallet_erc20_usd'],['DEX principal','dex_principal_usd'],['DEX collectibles','dex_collectible_usd'],['Accrued governance fees','pending_gov_usd'],['Protocol-owned OC','protocol_oc_usd']];
    const rows=['1d','7d','30d','365d'].map(k=>({period:k,...periods[k]}));
    const valid=r=>r?.status==='comparable_identified_marks';
    const change=v=>num(v)===null?'—':colored(usd(v),num(v));
    const selected=periods[assetsPeriod];
    return panel('Comparable treasury value changes','Identified gross USD marks excluding operating wallet. Changes include price and balance effects, not investment profit or net cash flow.',table(['Period','Baseline','Change USD','Change %','Status'],rows,r=>[esc(r.period),esc(r.baseline_day||'—'),valid(r)?change(r.change_usd):'—',valid(r)&&num(r.change_pct)!==null?colored(signed(r.change_pct)+'%',r.change_pct):'—',esc(labels[r.status]||'Not collected')])+(valid(selected)?table(['Component','Change USD'],keys,([label,k])=>[esc(label),change(selected.components?.[k])]):'<p class="sub">Select a comparable period above to inspect component changes using the history period selector.</p>'));
}
function assetHistory(){let rows=stockRows(),days=({ '1d':1,'7d':7,'30d':30,'365d':365 })[assetsPeriod],now=rows.at(-1),cutoff=days?Date.parse(now.day)-days*86400000:-Infinity,shown=rows.filter(r=>Date.parse(r.day)>=cutoff),base=days?shown.find(r=>Date.parse(r.day)===cutoff):shown[0],components=[['Total estimated protocol assets','conditional_assets_usd'],['Assets excluding operating wallet','protocol_assets_usd'],['Operating wallet','operating_wallet_usd'],['Treasury token balances','wallet_erc20_usd'],['DEX principal','dex_principal_usd'],['DEX collectibles','dex_collectible_usd'],['Accrued governance fees','pending_gov_usd'],['Protocol-owned OC','protocol_oc_usd']],get=(r,k)=>k==='protocol_assets_usd'?r?.[k]:r?.asset_components?.[k];return panel('Protocol assets over time','Latest recorded daily USD marks. Changes reflect prices and balances, not necessarily realized income. Exact baseline day required for period changes.',selector('assetsPeriod',periodOptions,assetsPeriod)+table(['Asset component','Current','Baseline','Change USD','Change %'],components,([label,k])=>{let a=num(get(now,k)),b=base&&base.day!==now.day?num(get(base,k)):null,delta=a===null||b===null?null:a-b,p=safeRatio(delta,b,100);return [esc(label),usd(a),usd(b),colored(usd(delta),delta),colored(p===null?'—':signed(p)+'%',p)]})+`<p class="sub">Baseline: ${esc(base&&base.day!==now.day?base.day:'Not available')} · ${shown.length} daily observations</p>`+selector('assetHistoryChoice',components.map(([label,k])=>[k,label]),assetHistoryChoice)+chart(components.find(([,k])=>k===assetHistoryChoice)?.[0]||'Total estimated protocol assets',shown,r=>get(r,assetHistoryChoice)));}
function vaultApy(){let v=arr(a().vault_yields?.rows).find(r=>r.chain==='arbitrum'&&String(r.vault).toLowerCase()==='ggns');for(let k of ['30d','7d']){let m=v?.periods?.[k];if(num(m?.apy_pct)!==null)return {rate:m.apy_pct,days:fmt(m.elapsed_days,1),from:String(m.from_utc).slice(0,10),to:String(m.to_utc).slice(0,10)};}return null;}
function nativeVolume(){
    if(a().native_volume_24h)return a().native_volume_24h;
    const ids={arbitrum:42161,base:8453,polygon:137,megaeth:4326},now=Date.parse(data.observed_at),selected=[];
    for(let [c,id] of Object.entries(ids)){
        let rs=arr(a().native_volume).filter(r=>r.chain===c&&r.window==='24h'&&r.source==='https://backend-global.gains.trade/api/trading-history/24h/stats?chainId='+id);
        if(rs.length!==1)continue;
        let r=rs[0],t=num(r.updated_at_raw),v=num(r.volume_usd);if(t===null||v===null||v<0)continue;
        let age=(now-(t>=1e12?t:t*1000))/1000;if(age>=-300&&age<=7200)selected.push(r);
    }
    let volume=selected.length===4?sum(...selected.map(r=>r.volume_usd)):null,trades=selected.length===4&&selected.every(r=>Number.isSafeInteger(r.trades)&&r.trades>=0)?sum(...selected.map(r=>r.trades)):null;return {volume_usd:volume,trades,volume_per_reported_trade_usd:safeRatio(volume,trades),covered_chains:selected.length,expected_chains:4};
}
function vaultCashTotal(){return arr(a().vaults_by_chain).find(r=>r.chain==='Configured chain sum')?.cash_usd??null;}
function weightedOC(c){let rows=arr(data.vaults).filter(v=>c==='Configured chain sum'||v.chain===c);let weights=rows.map(v=>{let p=num(v.price_usd),claims=num(v.lp_claims),ratio=num(v.collateralization_pct);return p!==null&&p>=0&&claims!==null&&claims>=0&&ratio!==null&&ratio>=0?[p*claims,ratio]:null});if(!weights.length||weights.some(w=>w===null))return null;let denom=weights.reduce((n,w)=>n+w[0],0);return denom>0?weights.reduce((n,w)=>n+w[0]*w[1],0)/denom:null;}
function marketCapPanel(selectedPeriod=null){let g=gains(),m=audit().valuation||{},t=sum(assetsOC().total,operatingSubtotal());return panel('GNS market capitalization','Effective GNS supply × Arbitrum GNS price. ApeChain enters the primary basis only with fresh pinned blocks, matched canonical mappings and exact backing, net of escrow. Global circulation remains unverified. Historical market-cap changes require the same valuation basis.',kpis(kpi('GNS market cap',usd(m.market_cap_usd),m.apechain_included?'Escrow-adjusted 5-chain estimate':'4-chain effective supply estimate'),kpi('GNS price',num(priceMark())===null?'—':'$'+fmt(priceMark(),6),'Arbitrum price mark'),kpi('Market cap / assets',mul(safeRatio(m.market_cap_usd,t)),'Gross identified assets'))+`<details class="holdings-detail" data-pref="overview/market-cap-detail"><summary>Valuation basis &amp; changes</summary>`+kpis(kpi('Effective GNS used',fmt(m.effective_supply_gns,2)),kpi('Assets / market cap',pct(safeRatio(t,m.market_cap_usd,100)),'Not net asset value'))+table(['Period','Market cap change','GNS price change','Protocol assets change'],(selectedPeriod?[[overviewPeriodLabel(selectedPeriod),overviewPeriodDays(selectedPeriod)]]:[['Day',1],['Week',7],['Month',30],['Year',365]]),r=>[esc(r[0]),...['market_cap','gns_price_usd','conditional_assets_usd'].map(k=>{let v=r[1]?stockChange(k,r[1]):null;return colored(v===null?'—':signed(v)+'%',v)})])+'</details>');}
function apePanel(){let au=audit(),m=au.valuation||{},b=au.apechain_bridge||{};return panel('ApeChain GNS reconciliation','ApeChain standard gateway holds parent GNS backing. Simply adding the child supply can count the same tokens twice. Fresh pinned blocks, exact backing and pinned token mapping are required for primary valuation; current end-to-end availability is not established.',kpis(kpi('ApeChain observed GNS',fmt(au.apechain?.effective_supply,6),({fresh_complete:'Fresh complete inventory',fresh_incomplete:'Fresh incomplete inventory',stale_observation:'Stale observation · excluded',pin_unverified:'Pin unverified',unavailable:'Unavailable'})[au.apechain?.inventory_status]||'Inventory status not collected'),kpi('Arbitrum gateway escrow',fmt(b.escrow_gns,6)),kpi('Escrow minus child gross supply',fmt(b.escrow_minus_child_supply,6)),kpi('Canonical mapping',yes(b.mapping_matches),b.state||'Not collected'),kpi('ApeChain block',num(au.apechain?.timestamp)===null?'—':dt(new Date(Number(au.apechain.timestamp)*1000).toISOString()),b.blocks_fresh===true?'Fresh':b.blocks_fresh===false?'Stale or unavailable':'Archived'))+table(['Valuation basis','Effective GNS','Market cap'],[['Four-chain estimate',au.four_chain_effective_supply,m.four_chain_market_cap_usd],['Five-chain sum (possible double count)',m.apechain_inclusive_supply_gns,m.apechain_inclusive_market_cap_usd],['Five-chain net of identified escrow',m.apechain_escrow_adjusted_supply_gns,m.apechain_escrow_adjusted_market_cap_usd],['Primary valuation basis',m.effective_supply_gns,m.market_cap_usd]],r=>[esc(r[0]),fmt(r[1],6),usd(r[2])])+`<p>${esc(m.apechain_status||'Awaiting new collector evidence')} · ${addressLink('arbitrum',b.gateway,'Gateway')} · ${link(b.source||'https://arbiscan.io/tx/0x8292274a1b4c433a27736c05e3f541cfa5d804eebdb401211d5dfe9ba38bd8c7','Historical GNS deposit')}</p>`);}
function bridgeDeliveryPanel(){const q=audit().delivery_summary;if(!q)return '';return panel('Verified bridge deliveries','Bounded recent matched receipts only, not a daily or lifetime bridge total. No global issuance adjustment is made.',kpis(kpi('Matched deliveries',fmt(q.matched_deliveries,0)),kpi('Observed bridged GNS',fmt(q.observed_matched_gns,6)),kpi('Conflicting candidates excluded',fmt(q.conflicting_candidates,0)),kpi('Rejected evidence rows',fmt(q.rejected_rows,0)))+table(['Source','Destination','Deliveries','Matched GNS'],arr(q.routes),r=>[esc(chain(r.source_chain)),esc(chain(r.destination_chain)),fmt(r.deliveries,0),fmt(r.matched_gns,6)]));}
function retainedBridgePanel(){const h=audit().delivery_history;if(!h)return '';const q=h.summary||{};return panel('Retained bridge deliveries','Unique receipt-matched candidates retained across publications. Not lifetime or period totals; no global issuance adjustment.',(h.capacity_reached?'<p>Archive capacity reached; totals unavailable.</p>':'')+kpis(kpi('Retained matched deliveries',fmt(q.matched_deliveries,0)),kpi('Retained matched GNS',fmt(q.observed_matched_gns,6)),kpi('Conflicting candidates',fmt(q.conflicting_candidates,0)))+table(['Source','Destination','Deliveries','Matched GNS'],arr(q.routes),r=>[esc(chain(r.source_chain)),esc(chain(r.destination_chain)),fmt(r.deliveries,0),fmt(r.matched_gns,6)]));}
function bridgeMessages(){let rows=arr(audit().message_evidence);return panel('LayerZero bridge message evidence','Bounded recent source transaction lookup; matched delivery requires successful source burn and destination mint receipts with equal amount and recipient. No candidate or unavailable lookup is not evidence that a bridge is closed.',table(['Source chain','Source tx','State','Destination chain','Destination tx','Message status','Matched GNS'],rows.flatMap(r=>arr(r.messages).length?r.messages.map(m=>({...m,state:r.state})): [r]),r=>[esc(chain(r.source_chain)),txLink(r.source_chain,r.source_tx),esc(String(r.state||'').replaceAll('_',' ')),esc(chain(r.destination_chain)),txLink(r.destination_chain,r.destination_tx),esc(r.message_status),fmt(r.matched_gns,6)]));}
// Keep each completed-day volume series separate; never sum or splice providers.
function completedVolume(p){
    const w=a().free_volume_history?.venues?.gains?.windows?.[p],days=({'1d':1,'7d':7,'30d':30,'365d':365})[p];
    const v=num(w?.value);
    return days&&w?.observed_days===days&&w?.expected_days===days&&v!==null&&v>=0?v:null;
}
function reconciledVolumeCell(r){
    const value=compact(r.volume_usd), exact=r.volume_usd_exact;
    return typeof exact==='string'&&/^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(exact)?`<span title="${esc('Reconciled USD: '+exact)}">${esc(value)}</span>`:esc(value);
}
// Keep derived backend-size hypotheses separate from verified explicit USD volume.
function sizeReferencePanel(chains){
    const models={size_usd:'Size already in USD',size_times_collateral_price:'Size × collateral USD price',size_times_leverage_times_collateral_price:'Size × leverage × collateral USD price'};
    const statuses={aggregate_match_unverified:'Aggregate match · unverified',ambiguous_aggregate_match:'Ambiguous models',no_aggregate_match:'No matching model',unmatched_pair_or_collateral:'Unmatched pair or collateral',no_candidate_records:'No candidate records',explicit_notional_present:'Explicit notional present',provider_total_unavailable:'Provider total unavailable',unavailable:'Activity not reconciled'};
    const rows=arr(chains).filter(r=>r?.size_reconciliation), eligible=rows.filter(r=>r.size_reconciliation.status==='aggregate_match_unverified');
    const markets=eligible.flatMap(r=>arr(r.size_reconciliation.rows).map(p=>({...p,chain:r.chain}))).filter(r=>activityValid(r.reference_usd)).sort((a,b)=>b.reference_usd-a.reference_usd);
    const collateral=eligible.flatMap(r=>arr(r.size_reconciliation.collateral_rows).map(p=>({...p,chain:r.chain}))).filter(r=>activityValid(r.reference_usd)).sort((a,b)=>b.reference_usd-a.reference_usd);
    const asset=r=>{const vs=arr(data.vaults).filter(v=>v.chain===r.chain&&v.collateral_index===r.collateral_index);return vs.length===1&&vs[0].asset_symbol?vs[0].asset_symbol+' (index '+r.collateral_index+')':'Index '+r.collateral_index;};
    const exact=v=>num(v)!==null?activityMoney(num(v)):'—';
    return '<h3>Backend size reconciliation · rolling 72h</h3><p class="sub">Experimental reference only. The backend does not document executed notional in its size field. Opens, closes, liquidations and resizes are tested; leverage-only and P&amp;L updates are excluded. A unique aggregate match does not prove event-level or resize accuracy. Never added to verified volumes or peer rankings.</p>'+
        (rows.length?table(['Network','Status','Provider total','Execution records','Excluded updates','Model'],rows,r=>{const x=r.size_reconciliation;return [esc(chain(r.chain)),esc(statuses[x.status]||x.status),exact(x.provider_volume_usd_exact),fmt(x.execution_records,0),fmt(x.excluded_update_records,0),esc(models[x.model]||'—')];}):'<p class="empty">Size reconciliation not collected. Update Monitor and publish fresh data.</p>')+
        (markets.length?'<h3>Pair volume reference · unverified</h3>'+table(['Network','Market','Asset class','Reference USD','Execution records'],markets,r=>[esc(chain(r.chain)),esc(r.pair),esc(r.asset_class||'Unclassified'),activityMoney(r.reference_usd),fmt(r.execution_records,0)]):'<p class="sub">Pair USD reference unavailable until a single complete candidate matches the provider total and all pair and collateral identities are resolved.</p>')+
        (collateral.length?'<h3>Collateral volume reference · unverified</h3>'+table(['Network','Collateral','Reference USD','Execution records'],collateral,r=>[esc(chain(r.chain)),esc(asset(r)),activityMoney(r.reference_usd),fmt(r.execution_records,0)]):'')+
        (rows.length?'<details><summary>Candidate model diagnostics</summary>'+table(['Network','Model','Candidate USD','Difference vs provider','Invalid records','Aggregate match'],rows.flatMap(r=>arr(r.size_reconciliation.models).map(m=>({...m,chain:r.chain}))),r=>[esc(chain(r.chain)),esc(models[r.model]||r.model),exact(r.candidate_usd_exact),num(r.difference_usd_exact)===null?'—':usd(num(r.difference_usd_exact)),fmt(r.invalid_records,0),yes(r.aggregate_match)])+'</details>':'');
}
function dailyPairVolumePanel(){
    const h=a().daily_pair_volume||{}, cutoff=String(data.observed_at||'').slice(0,10), end=Date.parse(cutoff+'T00:00:00Z'), days=Math.min(90,activityLookbackDays==='all'?90:Number(activityLookbackDays)||90), start=new Date(Number.isFinite(end)?end-days*86400000:0).toISOString().slice(0,10);
    const models=['size_usd','size_times_collateral_price','size_times_leverage_times_collateral_price'];
    const rows=filtered(arr(h.days)).filter(r=>r.day>=start&&r.day<cutoff&&r.status!=='conflicting_observations'&&Number.isSafeInteger(r.activity_records)&&r.activity_records>=0&&Number.isSafeInteger(r.execution_records)&&r.execution_records>=0&&r.execution_records<=r.activity_records);
    const dates=[...new Set(rows.map(r=>r.day))].sort().reverse(), chosen=dates.includes(dailyPairDay)?dailyPairDay:'all', chosenRows=chosen==='all'?rows:rows.filter(r=>r.day===chosen);
    const groups=new Map(), byChain=new Map(), chosenByChain=new Map();
    for(const r of chosenRows){if(!chosenByChain.has(r.chain))chosenByChain.set(r.chain,[]);chosenByChain.get(r.chain).push(r);}
    for(const r of rows){if(!byChain.has(r.chain))byChain.set(r.chain,[]);byChain.get(r.chain).push(r);}
    const reference=r=>{if(!models.includes(r.model))return null;const xs=arr(r.rows).map(p=>num(p.reference_usd_exact));return xs.every(v=>v!==null&&v>=0)?xs.reduce((n,v)=>n+v,0):null;};
    for(const r of chosenRows)for(const p of arr(r.rows)){
        if(typeof p.pair!=='string'||!Number.isInteger(p.pair_index)||!Number.isInteger(p.collateral_index)||!Number.isSafeInteger(p.activity_records)||p.activity_records<0||!Number.isSafeInteger(p.execution_records)||p.execution_records<0)continue;
        const key=JSON.stringify([r.chain,p.pair_index,p.pair,p.collateral_index]);if(!groups.has(key))groups.set(key,{chain:r.chain,pair:p.pair,pair_index:p.pair_index,collateral_index:p.collateral_index,activity_records:0,execution_records:0,reference:0,valid:true});
        const g=groups.get(key),v=num(p.reference_usd_exact);g.activity_records+=p.activity_records;g.execution_records+=p.execution_records;if(!models.includes(r.model)||v===null||v<0)g.valid=false;else g.reference+=v;
    }
    const scopeRows=[...byChain].map(([chain,rs])=>({chain,observed:rs.length,referenceDays:rs.filter(r=>reference(r)!==null).length,model:new Set(rs.map(r=>r.model)).size===1?rs[0].model:null}));
    const canReference=c=>{const rs=chosenByChain.get(c)||[];return rs.length>0&&models.includes(rs[0].model)&&rs.every(r=>r.model===rs[0].model&&reference(r)!==null);};
    const summary=table(['Network','Observed UTC days','Candidate USD days'],scopeRows,r=>[esc(chain(r.chain)),fmt(r.observed,0)+' / '+days,fmt(r.referenceDays,0)+' / '+days]);
    const daily=table(['UTC day','Network','Activity records','Execution records','USD reference · unverified'],[...rows].sort((a,b)=>b.day.localeCompare(a.day)||a.chain.localeCompare(b.chain)),r=>[esc(r.day),esc(chain(r.chain)),fmt(r.activity_records,0),fmt(r.execution_records,0),activityMoney(reference(r))]);
    const markets=table(['Network','Market','Collateral index','Activity records','Execution records','USD reference · unverified'],[...groups.values()].sort((a,b)=>b.execution_records-a.execution_records),r=>[esc(chain(r.chain)),esc(r.pair)+' <small>#'+esc(r.pair_index)+'</small>',fmt(r.collateral_index,0),fmt(r.activity_records,0),fmt(r.execution_records,0),activityMoney(r.valid&&canReference(r.chain)?r.reference:null)]);
    return panel('Historical market activity · completed UTC days','Selected network and history lookback (maximum 90 days). Counts are observed backend records, not unique trades. Candidate USD is unverified and is never added to official volume. Collateral indices are historical backend labels; current contract identity is not assumed. Missing days are not zero.',rows.length?summary+'<h3>Market &amp; collateral · observed-day subtotal</h3><div class="filters"><label for="dailyPairDay">UTC day</label><select id="dailyPairDay">'+[['all','All observed days'],...dates.map(d=>[d,d])].map(([v,l])=>`<option value="${esc(v)}"${v===chosen?' selected':''}>${esc(l)}</option>`).join('')+'</select></div>'+markets+'<details><summary>Daily network history</summary>'+daily+'</details>':'<p class="empty">No completed daily buckets retained yet. Collect and publish Monitor v0.7.94 or later; older rolling aggregates cannot reconstruct daily market activity.</p>')+(arr(h.chains).length?'<details><summary>Latest collection diagnostics</summary>'+table(['Network','Status'],filtered(arr(h.chains)),r=>[esc(chain(r.chain)),esc(r.status)])+'</details>':'');
}
function nativeGranularVolume(){
    const data=a().granular_volume||{}, rows=arr(data.chains), native=arr(a().native_volume), ids={arbitrum:42161,base:8453,polygon:137,megaeth:4326,apechain:33139}, windows=['24h','48h','72h'];
    const api=(c,w,stats)=>'https://backend-global.gains.trade/api/trading-history/'+w+(stats?'/stats':'')+'?chainId='+ids[c];
    const graph='https://thegraph.com/explorer/subgraphs/EJeTLXXHku65Xa1UFtHNFdQfiEPKAcrc9qGCruEU4WMr?chain=arbitrum-one&view=Query';
    const find=(c,w)=>native.find(r=>r.chain===c&&r.window===w&&r.source===api(c,w,true));
    const value=(c,w)=>{const r=find(c,w);return r?.volume_usd==null?'—':compact(r.volume_usd);};
    const stamp=r=>{const t=num(r?.updated_at_raw);return t!==null&&t>0&&t<8e15?dt(new Date(t>=1e12?t:t*1000).toISOString()):'—';};
    const pairs=rows.flatMap(r=>arr(r.rows).map(p=>({...p,chain:r.chain}))).sort((a,b)=>b.volume_usd-a.volume_usd);
    const classes=rows.flatMap(r=>arr(r.classes).map(p=>({...p,chain:r.chain}))).sort((a,b)=>b.volume_usd-a.volume_usd);
    return panel('Native Gains trading volume by market','Official rolling windows overlap; never add them. Pair and asset-class breakdowns are shown only when explicit USD trade records reconcile with stable 72h aggregate statistics. Asset class is current documented classification, not a historical classification.',
      table(['Chain','24h volume','48h volume','72h volume','72h source update UTC'],Object.keys(ids),c=>[esc(chain(c)),...windows.map(w=>value(c,w)),esc(stamp(find(c,'72h')))])+
      (pairs.length?table(['Chain','Pair','Asset class','72h volume','Reported records'],pairs,r=>[esc(chain(r.chain)),esc(r.pair||'Index '+r.pair_index),esc(r.asset_class),reconciledVolumeCell(r),fmt(r.trades,0)]):'<p class="sub">Pair and asset-class breakdown unavailable: raw trade records have not been reconciled. See <a href="#sources">Sources &amp; coverage</a>.</p>')+
      (classes.length?table(['Chain','Asset class','72h volume'],classes,r=>[esc(chain(r.chain)),esc(r.asset_class),reconciledVolumeCell(r)]):'')+
      sizeReferencePanel(rows)+'<p class="sub"><a href="#sources">Volume sources &amp; reconciliation</a></p>');
}
function volumeEvidence(){
    const sources=a().volume_sources||{},pages=arr(sources.pages),n=arr(a().native_volume).filter(r=>r.window==='24h'),archive=arr(a().native_volume_history?.days),own=arr(a().free_volume_history?.venues?.gains?.days).map(([day,v])=>({day,v:num(v)})).filter(r=>r.v!==null&&r.v>=0).sort((a,b)=>a.day.localeCompare(b.day));
    let total=0;const cumulative=own.map(r=>({...r,subtotal:total+=r.v}));
    const ids={arbitrum:42161,base:8453,polygon:137,megaeth:4326,apechain:33139},api=c=>'https://backend-global.gains.trade/api/trading-history/24h/stats?chainId='+ids[c];
    return panel('Volume sources & reconciliation','Native Gains rolling 24-hour data is primary for current activity. Public lifetime counters are rounded and can have different historical scopes. OpenChainBench completed days are separate; never add providers or sum overlapping rolling windows.',
        table(['Provider / scope','Lifetime volume','Reported 24h','Reported 7d','Reported 30d','Retrieved UTC','Status / source'],['gains','defillama'].map(provider=>({provider,...pages.find(r=>r.provider===provider)})),r=>[esc(r.provider==='gains'?'Official Gains website':'DeFiLlama public page'),compact(r.values?.all?.value_usd),compact(r.values?.['24h']?.value_usd),compact(r.values?.['7d']?.value_usd),compact(r.values?.['30d']?.value_usd),esc(dt(r.observed_at)),esc(r.status||'Not collected')+' · '+link(r.provider==='gains'?'https://gains.trade/':'https://defillama.com/protocol/gains-network?groupBy=cumulative','Verify')])+
        `<p class="sub">DeFiLlama API lifetime: ${esc(compact(sources.defillama_api_lifetime_usd))} · ${link('https://defillama.com/protocol/gains-network','Verify protocol')} · ${link('https://github.com/GainsNetwork-org/gtrade-stats-subgraph','Official subgraph source')}</p>`+
        table(['Chain','Rolling 24h volume','Reported trades','API observation UTC','Source'],Object.keys(ids),c=>{const r=n.find(r=>r.chain===c),t=num(r?.updated_at_raw);return [esc(chain(c)),compact(r?.volume_usd),fmt(r?.trades,0),esc(t===null?'—':dt(new Date(t>=1e12?t:t*1000).toISOString())),link(api(c),'Verify JSON')];})+
        `<p class="sub">Archive: ${archive.length} complete daily-sampled rolling observations. OpenChainBench subtotal: ${esc(compact(own.length?total:null))} across ${own.length} observed UTC days; not lifetime. ${link('https://kv.openchainbench.com/aggregate/perp-volume/history.json','Daily history JSON')}</p>`)+
        chartGroup(chart('Native rolling 24h volume — daily samples',archive,'volume_usd'),chart('Native rolling 24h trades — daily samples',archive,'trades',v=>fmt(v,0)),...Object.keys(ids).filter(c=>c!=='apechain').map(c=>chart(chain(c)+' native rolling 24h volume',archive,r=>r.chains?.find(x=>x.chain===c)?.volume_usd)),chart('OpenChainBench completed-day volume',own,'v'),chart('OpenChainBench cumulative observed subtotal (not lifetime)',cumulative,'subtotal'));
}
// Lifetime and reported 30d are provider counters, not sums of retained days.
const gainsFinancialPage='https://defillama.com/protocol/gains-network';
function financialApi(slug,field){
    const kind={fees:'dailyFees',revenue:'dailyRevenue',holder_revenue:'dailyHoldersRevenue'}[field];
    return kind&&typeof slug==='string'&&/^[a-z0-9-]+$/.test(slug)?'https://api.llama.fi/summary/fees/'+slug+'?dataType='+kind:null;
}
function lifetimeFinancialKpi(g,field,label){
    const v=num(g[field+'_all']);
    return kpi(label,compact(v),'DeFiLlama · totalAllTime','Source-reported cumulative USD total, not a sum of the retained daily series. May include the partial current day. Snapshot '+dt(data.observed_at)+'. '+(v===null?'No validated value in this snapshot.':'Archived exact value: '+usd(v)+'.')+' Live source may have changed.',null,true,[[financialApi('gains-network',field),'DeFiLlama JSON'],[gainsFinancialPage,'Protocol page']]);
}
// A provider total30d reference is never a completed-calendar multiple or a ranking input.
function reported30dMultiple(r,field){
    const cap=num(r.market_cap),flow=num(r['reported_'+field+'_30d']);
    if(!['fees','revenue'].includes(field)||r.valuation_scope_eligible!==true||!(cap>0)||!(flow>0))return null;
    return safeRatio(cap,flow,30/365);
}
function reportedFinancialComparison(rows){
    return panel('Provider-reported 30-day financials','DeFiLlama total30d counters are separate from sums of 30 completed UTC days. Reference multiples use market cap divided by annualized reported totals; not used in rankings or to fill gaps. Parent and product scopes can overlap.',table(['Protocol','Reported fees','Reported revenue','Reference P / fees','Reference P / revenue',captureLabel,'Verify source'],rows,r=>[marketLabel(r),compact(r.reported_fees_30d),compact(r.reported_revenue_30d),mul(reported30dMultiple(r,'fees')),mul(reported30dMultiple(r,'revenue')),captureCell(revenueCapture(r,'30d',true)),[num(r.reported_fees_30d)!==null?link(financialApi(r.protocol,'fees'),'Fees JSON'):'',num(r.reported_revenue_30d)!==null?link(financialApi(r.protocol,'revenue'),'Revenue JSON'):''].filter(Boolean).join(' · ')||'—'])+`<p class="sub">Snapshot: ${esc(dt(data.observed_at))}. Live API values may have changed. A dash means no validated observation, not zero.</p>`);
}
function protocolTotals(includeEvidence=true){
    const g=gains(),n=nativeVolume(),h=a().free_volume_history||{},pages=arr(a().volume_sources?.pages),official=pages.find(r=>r.provider==='gains'),llama=pages.find(r=>r.provider==='defillama'),periods=['1d','7d','30d','365d','all'],fields=[['Trading volume — OpenChainBench','ocb'],['Trading volume — DeFiLlama','volume'],['Trading fees','fees'],['Protocol revenue','revenue'],['Verified holder revenue','holder_revenue'],[captureLabel,'capture']];
    const end=h.end_exclusive_utc,parsed=Date.parse(end),last=Number.isFinite(parsed)?new Date(parsed-86400000).toISOString().slice(0,10):'Unavailable';
    return panel('gTrade totals by period','Completed UTC days are distinct from rolling 24 hours. OpenChainBench and DeFiLlama can use different historical scopes; do not add their figures. Lifetime volume is only a provider-reported cumulative total. Missing values are not zero. Revenue as % of reported fees is period revenue divided by period fees, not profit margin.',
        kpis(kpi('Gains reported lifetime volume',compact(official?.values?.all?.value_usd),'Official website · rounded'),kpi('DeFiLlama lifetime volume',compact(g.volume_all??llama?.values?.all?.value_usd),'API or rounded public page'),lifetimeFinancialKpi(g,'fees','Lifetime fees'),lifetimeFinancialKpi(g,'revenue','Lifetime revenue'),kpi('Rolling 24h volume',compact(n.volume_usd),'Gains API · '+n.covered_chains+'/4 chains'),kpi('Last completed day volume',compact(completedVolume('1d')),'OpenChainBench · '+last))+
        table(['Metric','Day','Week','Month (completed)','Year','Lifetime','Provider 30d'],fields,([label,field])=>[esc(label)+(['fees','revenue'].includes(field)?' · '+link(financialApi('gains-network',field),'JSON'):field==='capture'?' '+info(captureHelp):''),...periods.map(p=>field==='capture'?captureCell(revenueCapture(g,p)):field==='ocb'?compact(completedVolume(p)):compact(g[field+'_'+p])),field==='capture'?captureCell(revenueCapture(g,'30d',true)):['fees','revenue'].includes(field)?compact(g['reported_'+field+'_30d']):'—'])+
        `<p class="sub">Fees and revenue: ${link(gainsFinancialPage,'DeFiLlama Gains Network')} · ${link(financialApi('gains-network','fees'),'Fees API')} · ${link(financialApi('gains-network','revenue'),'Revenue API')} · Snapshot ${esc(dt(data.observed_at))}. Lifetime uses totalAllTime; Provider 30d uses total30d, not the completed-day sum. Live links may show newer values.</p>`+
        `<p class="sub">OpenChainBench last completed day: ${esc(last)} · ${link('https://openchainbench.com/benchmarks/perp-daily-volume','Volume methodology')} · ${link('https://kv.openchainbench.com/aggregate/perp-volume/history.json','Daily volume data')} · ${link('https://defillama.com/protocol/gains-network?groupBy=cumulative','DeFiLlama cumulative totals')} · ${link('https://gains.trade/','Official Gains lifetime volume')} · ${link('https://gains.trade/stats/trades/24h','Native 24h stats')}</p>`)+(includeEvidence?volumeEvidence()+nativeGranularVolume():'');
}
function operatingSubtotal(){
    const rows=arr(a().operating_wallet?.chains), expected=arr(data.chains).map(r=>r.chain);
    if(!expected.length||rows.length!==expected.length||!expected.every(c=>rows.some(r=>r.chain===c&&r.collected&&arr(r.tokens).length)))return null;
    const tokens=rows.flatMap(r=>arr(r.tokens));
    if(tokens.some(t=>num(t.amount)===null||num(t.usd)===null))return null;
    return sum(...tokens.map(t=>t.usd));
}
// Composition of the existing gross asset scope, not additional assets. Match GNS by chain contract, never ticker alone.
function ownGnsComposition(){
    const cs=arr(data.chains), address=v=>String(v||'').match(/0x[0-9a-f]{40}$/i)?.[0].toLowerCase(), canonical=new Map(cs.map(c=>[c.chain,address(c.token||c.supply?.token)])), isGns=(c,t)=>!!canonical.get(c)&&canonical.get(c)===address(t), complete=cs.length>0&&cs.every(c=>canonical.get(c.chain));
    const wallet=arr(data.wallet_tokens).filter(r=>isGns(r.chain,r.token)), dex=arr(data.dex_positions).flatMap(r=>arr(r.tokens).filter(t=>isGns(r.chain,t.token)).map(t=>({...t,chain:r.chain}))), fees=arr(data.governance_fees).filter(r=>isGns(r.chain,r.token)), vaults=arr(data.vaults).filter(v=>!unknownOC(v)&&isGns(v.chain,v.asset)), operating=arr(a().operating_wallet?.chains).flatMap(r=>arr(r.tokens).filter(t=>isGns(r.chain,t.token)).map(t=>({...t,chain:r.chain}))), allChains=rs=>complete&&cs.every(c=>rs.some(r=>r.chain===c.chain));
    const row=(label,rs,units,mark,ok)=>({label,units:ok?sum(...rs.map(units)):null,usd:ok?sum(...rs.map(mark)):null});
    const rows=[row('DAO / configured wallet holdings',wallet,r=>r.amount,r=>r.usd,allChains(wallet)),row('DEX principal',dex,r=>r.principal,r=>r.principal_usd,complete&&Array.isArray(data.dex_positions)&&num(s().dex_principal_usd)!==null&&data.dex_positions.every(r=>arr(r.tokens).length)),row('DEX collectibles',dex,r=>r.collectible,r=>r.collectible_usd,complete&&Array.isArray(data.dex_positions)&&num(s().dex_collectible_usd)!==null&&data.dex_positions.every(r=>arr(r.tokens).length)),row('Pending governance fees',fees,r=>r.pending,r=>r.usd,complete&&fees.length>0&&num(s().pending_gov_usd)!==null),row('Estimated protocol-owned vault OC',vaults,r=>{let n=netOCUnits(r);return n===null?null:Math.max(0,n)},vaultOC,complete&&vaults.length>0&&num(assetsOC().oc)!==null)];
    const op=row('Operating wallet',operating,r=>r.amount,r=>r.usd,allChains(operating)&&operatingSubtotal()!==null), total={is_total:true,label:'Excluding operating wallet',units:sum(...rows.map(r=>r.units)),usd:sum(...rows.map(r=>r.usd))};
    return {rows,op,total,combined:{is_total:true,label:'Total including operating wallet',units:sum(total.units,op.units),usd:sum(total.usd,op.usd)}};
}
// Configured treasury scope only: do not add pool custody or user vault balances.
function treasuryGnsLiquidity(d=data){
    const addr=v=>String(v||'').match(/(?:^|\/)0x[0-9a-f]{40}$/i)?.[0].replace(/^\//,'').toLowerCase(), amount=v=>typeof v==='string'&&!v.trim()?null:num(v)!==null&&num(v)>=0?num(v):null;
    const chains=arr(d.chains), wallets=arr(d.wallet_tokens), positions=arr(d.dex_positions), seen=new Set(), rows=[];
    let direct=0,principal=0,collectible=0,inRange=0,outRange=0,unknownRange=0, walletReads=0, positionReads=0, collectibleReads=0;
    for(const c of chains){
        const token=addr(c.token), owner=addr(c.configured_treasury);
        const matches=wallets.filter(w=>w.chain===c.chain&&token&&owner&&addr(w.token)===token&&addr(w.wallet)===owner);
        if(matches.length===1&&amount(matches[0].amount)!==null){direct+=amount(matches[0].amount);walletReads++;}
    }
    const keys=positions.map(p=>{const manager=addr(p.manager);return manager&&/^\d+$/.test(String(p.id))?p.chain+'/'+manager+'/'+String(p.id).replace(/^0+(?=\d)/,''):null;});
    for(const [i,p] of positions.entries()){
        const c=chains.find(c=>c.chain===p.chain), token=addr(c?.token), owner=addr(c?.configured_treasury), key=keys[i];
        if(!token||!owner||addr(p.owner)!==owner||!key||keys.filter(k=>k===key).length!==1||seen.has(key)||num(c.block)===null||num(p.block)!==num(c.block))continue;
        seen.add(key);
        const tokens=arr(p.tokens), matches=tokens.filter(t=>addr(t.token)===token);
        if(tokens.length!==2||tokens.some(t=>!addr(t.token))||new Set(tokens.map(t=>addr(t.token))).size!==2||matches.length>1)continue;
        const t=matches[0], units=t?amount(t.principal):0, claim=t?amount(t.collectible):0;
        if(units===null)continue;
        principal+=units;positionReads++;
        if(claim!==null){collectible+=claim;collectibleReads++;}
        const range=p.price_range?.range_status;
        if(range==='in_range')inRange+=units;else if(['below_range','above_range','out_of_range'].includes(range))outRange+=units;else unknownRange+=units;
        rows.push({position:p,units,claim,range});
    }
    const expected=amount(d.summary?.nfts), walletComplete=chains.length>0&&new Set(chains.map(c=>c.chain)).size===chains.length&&walletReads===chains.length, lpComplete=Array.isArray(d.dex_positions)&&expected!==null&&expected===positions.length&&positionReads===positions.length;
    const claimsComplete=lpComplete&&collectibleReads===positionReads, total=walletComplete&&lpComplete&&claimsComplete?direct+principal+collectible:null;
    return {direct:walletReads?direct:null,principal:positionReads||lpComplete?principal:null,collectible:collectibleReads||claimsComplete?collectible:null,inRange,outRange,unknownRange,walletReads,walletExpected:chains.length,positionReads,positionExpected:expected,collectibleReads,walletComplete,lpComplete,claimsComplete,total,share:safeRatio(lpComplete?principal:null,total,100),rows};
}
// Use only positions that passed the ownership, uniqueness and pinned-block checks.
function treasuryLpInventory(d=data,chainFilter='all'){
    const g=treasuryGnsLiquidity(d), groups=new Map(), amount=v=>typeof v==='string'&&!v.trim()?null:num(v)!==null&&num(v)>=0?num(v):null;
    let gnsPositions=0;
    const rows=g.rows.filter(r=>chainFilter==='all'||r.position.chain===chainFilter);
    for(const r of rows){
        const p=r.position,c=arr(d.chains).find(c=>c.chain===p.chain), token=addressKey(c?.token);
        if(!arr(p.tokens).some(t=>addressKey(t.token)===token))continue;
        gnsPositions++;
        for(const t of arr(p.tokens)){
            const address=addressKey(t.token),isGns=address===token,key=p.chain+'/'+address;
            if(!groups.has(key))groups.set(key,{chain:p.chain,address,source:t.token,label:isGns?'GNS':displayTokenSymbol(t.symbol||'Token'),isGns,principal:0,collectible:0,principalReads:0,claimReads:0,principalUsd:0,collectibleUsd:0,principalUsdReads:0,claimUsdReads:0,positions:[]});
            const a=groups.get(key),principal=amount(t.principal),collectible=amount(t.collectible);
            if(principal!==null){a.principal+=principal;a.principalReads++;}
            if(collectible!==null){a.collectible+=collectible;a.claimReads++;}
            // Zero native balance has a known zero value; a nonzero balance requires its published USD mark.
            const principalUsd=principal===null?null:principal===0?0:amount(t.principal_usd), collectibleUsd=collectible===null?null:collectible===0?0:amount(t.collectible_usd);
            if(principalUsd!==null){a.principalUsd+=principalUsd;a.principalUsdReads++;}
            if(collectibleUsd!==null){a.collectibleUsd+=collectibleUsd;a.claimUsdReads++;}
            a.positions.push({position:p,principal,collectible,principalUsd,collectibleUsd});
        }
    }
    return {groups:[...groups.values()].sort((a,b)=>Number(b.isGns)-Number(a.isGns)||a.chain.localeCompare(b.chain)||a.address.localeCompare(b.address)),verified:rows.length,gnsPositions,expected:chainFilter==='all'?g.positionExpected:arr(d.dex_positions).filter(p=>p.chain===chainFilter).length,complete:g.lpComplete};
}
function treasuryLpInventoryPanel(chainFilter='all'){
    const r=treasuryLpInventory(data,chainFilter), groups=r.groups;
    const count=groups.reduce((n,g)=>n+g.positions.length,0), principalReads=groups.reduce((n,g)=>n+g.principalUsdReads,0), claimReads=groups.reduce((n,g)=>n+g.claimUsdReads,0);
    const principalUsd=principalReads?groups.reduce((n,g)=>n+g.principalUsd,0):null, collectibleUsd=claimReads?groups.reduce((n,g)=>n+g.collectibleUsd,0):null;
    const gns=groups.filter(g=>g.isGns), gnsReads=gns.reduce((n,g)=>n+g.principalReads,0), gnsExpected=gns.reduce((n,g)=>n+g.positions.length,0), gnsUnits=gnsReads?gns.reduce((n,g)=>n+g.principal,0):null;
    const cell=(value,reads,total,unit,usdValue=false)=>`${reads?(usdValue?vaultDollar(value):vaultAmount(value,unit)):'—'}${reads!==total?` <small class="sub" title="${reads} of ${total} position asset observations available">(${reads}/${total})</small>`:''}`;
    const label=g=>groups.some(x=>x.chain===g.chain&&x.address!==g.address&&x.label.toLowerCase()===g.label.toLowerCase())?g.label+' · '+g.address.slice(0,8)+'…'+g.address.slice(-4):g.label;
    const complete=r.complete&&count>0;
    return panel('Protocol-owned LP asset inventory','Current underlying position amounts, not whole-pool reserves. Principal and collectibles are separate; USD values are published snapshot valuations of verified GNS LP positions.',
        `<p class="sub">${r.verified} / ${r.expected??'unknown'} identified positions verified · ${r.gnsPositions} GNS LP positions shown · ${r.complete?'Full inventory coverage across configured chains':'Partial inventory coverage across configured chains'}.</p>`+
        (groups.length?kpis(kpi('LP principal · USD',compact(principalUsd),`${principalReads}/${count} asset observations valued${complete&&principalReads===count?'':' · Priced subset'}`,'Current principal in verified GNS liquidity positions, valued using published token marks. Excludes collectibles and other protocol assets.'),kpi('LP collectibles · USD',compact(collectibleUsd),`${claimReads}/${count} asset observations valued${complete&&claimReads===count?'':' · Priced subset'}`,'Collectible amounts are separate from liquidity principal and may include removed principal, not exclusively fees.'),tokenKpi('GNS in LP principal',gnsUnits,`${gnsReads}/${gnsExpected} GNS position observations${complete&&gnsReads===gnsExpected?'':' · Observed subset'}`,'Native GNS liquidity principal, summed across verified canonical GNS contracts in the selected networks. Excludes collectible GNS.'))+
            '<span class="flow-preserve-links"></span>'+table(['Network / asset','Principal units','Principal USD','Collectible units','Collectible USD','Positions'],groups,g=>[esc(chain(g.chain))+' · <span class="flow-asset-contract">'+flowAssetContract({chain:g.chain,token:g.address},false,label(g))+'</span>',cell(g.principal,g.principalReads,g.positions.length,g.label),cell(g.principalUsd,g.principalUsdReads,g.positions.length,'',true),cell(g.collectible,g.claimReads,g.positions.length,g.label),cell(g.collectibleUsd,g.claimUsdReads,g.positions.length,'',true),fmt(g.positions.length,0)])+
            '<p class="sub">Amounts are grouped by network and exact token contract. Fractions indicate incomplete asset observations. See DEX positions below for individual NFT amounts, pools and ranges.</p>':callout('No verified GNS LP positions with native asset observations.'))+
        '<p class="sub">Missing balances are not zero. Collectibles may include removed principal; see fee bounds below.</p>');
}
// A distinct operating address is displayed separately; never silently expand the treasury ownership scope.
function operatingGnsEvidence(d=data){
    const w=d?.aggregates?.operating_wallet||{}, address=addressKey(w.address), chains=arr(d.chains), rows=arr(w.chains), observed=[];
    if(!/^0x[0-9a-f]{40}$/.test(address||''))return {units:null,reads:0,expected:chains.length,address:null};
    for(const c of chains){
        const token=addressKey(c.token), owner=addressKey(c.configured_treasury), matches=rows.filter(r=>r.chain===c.chain);
        if(!token||!owner||owner===address||matches.length!==1)continue;
        const r=matches[0];
        if(!r.collected||addressKey(r.address)!==address||num(c.block)===null||num(r.block)!==num(c.block))continue;
        const ts=arr(r.tokens).filter(t=>addressKey(t.token)===token), raw=ts[0]?.amount, n=typeof raw==='string'&&!raw.trim()?null:num(raw);
        if(ts.length===1&&n!==null&&n>=0)observed.push(n);
    }
    return {units:observed.length?observed.reduce((a,b)=>a+b,0):null,reads:observed.length,expected:chains.length,address};
}
// Combined identified wallet and LP scope; not the broader gross asset composition.
function walletLpGnsTotal(g,op){
    return g.total!==null&&op.expected>0&&op.reads===op.expected&&op.units!==null?sum(g.total,op.units):null;
}
function treasuryGnsLiquidityPanel(){
    const g=treasuryGnsLiquidity(), op=operatingGnsEvidence(), coverage=(n,t)=>n+' / '+(t??'unknown'), total=walletLpGnsTotal(g,op);
    const share=safeRatio(g.lpComplete?g.principal:null,total,100);
    return panel('Protocol-owned GNS · Treasury liquidity','Identified treasury and operating wallets and directly owned LP positions; not total protocol-wide ownership.',
        kpis(tokenKpi('Total',total,'Identified GNS · Treasury + operating wallet + LP principal + collectibles'),kpi('GNS deployed in LPs · share',pct(share),'Of identified wallet & LP GNS total'))+
        bars([['Direct treasury GNS',g.direct],['LP principal',g.principal],['Collectibles',g.collectible],['Operating wallet GNS',op.units]],v=>num(v)===null?'—':compactAmountLabel(Number(v))+' GNS')+
        `<p class="sub">Coverage: treasury ${esc(coverage(g.walletReads,g.walletExpected))} wallets · LP ${esc(coverage(g.positionReads,g.positionExpected))} positions · collectibles ${esc(coverage(g.collectibleReads,g.positionExpected))} positions · operating wallet ${esc(coverage(op.reads,op.expected))} chains.</p>`+
        kpis(tokenKpi('In-range LP GNS',g.positionReads?g.inRange:null),tokenKpi('Out-of-range LP GNS',g.positionReads?g.outRange:null),tokenKpi('Range unknown',g.positionReads?g.unknownRange:null))+'<details class="holdings-detail"><summary>LP allocation by position</summary>'+table(['Chain / DEX','NFT','GNS principal','Collectible GNS','Range'],g.rows,r=>[esc(chain(r.position.chain)+' / '+r.position.dex),nftLink(r.position),vaultAmount(r.units),vaultAmount(r.claim),esc(r.range||'Unknown')])+'</details><p class="sub">Total and percentage require complete identified treasury, operating wallet and position coverage. Excludes pending governance fees, vault OC, lending and other unverified ownership. LP claims are already within DEX pool custody; never add them to market inventory. Collectibles are not necessarily earned fees.</p>');
}
// Presentation only: keep gross-asset accounting and the narrower verified wallet/LP scope separate.
function protocolAssetBars(rows,format){
    const ordered=rows.slice().sort((a,b)=>(num(b[1])??-Infinity)-(num(a[1])??-Infinity));
    return bars(ordered,format);
}
function protocolAssetsPanel(){
    const z=s(),oc=assetsOC(),pa=a().protocol_assets||{},op=operatingSubtotal(),combined=sum(oc.total,op);
    const g=ownGnsComposition(),lp=treasuryGnsLiquidity(),operating=operatingGnsEvidence(),walletLp=walletLpGnsTotal(lp,operating),lpShare=safeRatio(lp.lpComplete?lp.principal:null,walletLp,100);
    const other=num(combined)!==null&&num(g.combined.usd)!==null&&combined>=g.combined.usd?combined-g.combined.usd:null;
    const dollars=[['Treasury token balances',z.wallet_erc20_usd],['DEX principal',z.dex_principal_usd],['DEX collectibles',z.dex_collectible_usd],['Pending governance fees',z.pending_gov_usd],['Estimated protocol-owned OC',oc.oc],['Operating wallet',op]];
    const gns=[...g.rows,g.op],gnsLabel=v=>num(v)===null?'—':compactAmountLabel(Number(v))+' GNS',coverage=(n,t)=>n+' / '+(t??'unknown');
    const description='Gross identified assets, not net equity or unrestricted cash. Standard vault positive overcollateralization (OC) is classified as protocol-owned under a research assumption.';
    const details='<h3>Asset quantities and USD values</h3>'+table(['Included component','GNS units','GNS USD'],[...gns,g.combined],r=>[esc(r.label),vaultAmount(r.units),usd(r.usd)])+table(['Asset component','USD value'],[...dollars,['Total including operating wallet',combined]],r=>[esc(r[0]),usd(r[1])])+
        '<h3>Verified wallet and LP GNS</h3>'+table(['Component','GNS units'],[['Direct treasury GNS',lp.direct],['Operating wallet GNS',operating.units],['LP principal',lp.principal],['Collectibles',lp.collectible],['Wallet & LP total',walletLp]],r=>[esc(r[0]),vaultAmount(r[1])])+
        '<h3>LP allocation by position</h3>'+table(['Chain / DEX','NFT','GNS principal','Collectible GNS','Range'],lp.rows,r=>[esc(chain(r.position.chain)+' / '+r.position.dex),nftLink(r.position),vaultAmount(r.units),vaultAmount(r.claim),esc(r.range||'Unknown')])+
        `<p class="sub">Coverage: treasury ${esc(coverage(lp.walletReads,lp.walletExpected))} wallets · LP ${esc(coverage(lp.positionReads,lp.positionExpected))} positions · collectibles ${esc(coverage(lp.collectibleReads,lp.positionExpected))} positions · operating wallet ${esc(coverage(operating.reads,operating.expected))} chains.</p>`+
        `<p class="sub">OC coverage: ${oc.covered}/${oc.count} standard vaults · OC of unknown ownership (excluded): ${usd(oc.unknown)} · Standard vault shortfalls (not netted): ${usd(oc.shortfall)}</p>`+
        `<h3>Calculation, ownership and exclusions</h3><p>${esc(pa.scope||'Wallet balances + DEX principal and collectibles + pending governance fees + positive standard-vault OC. gBTCUSD and gUSDm OC excluded because ownership is not established. Address-held LP positions are reported separately.')}</p><p>Vault OC is an ownership assumption. Pending governance fees and LP claims are not liquid cash. Collectibles are not necessarily earned fees. LP claims are already within DEX pool custody; never add them to market inventory. User staking custody, unpriced native currencies and other unverified DeFi positions are excluded. The total includes priced ERC-20 holdings of the operating wallet, assuming no overlap with assets already included. Operating wallet role confirmed on Arbitrum; other network roles are not independently verified. Missing components are not assumed to be zero.</p>`+
        `<p class="sub"><a href="#treasury">Treasury balances &amp; asset history</a> · <a href="#vaults">Vault collateralization</a> · <a href="#sources">Pinned block &amp; pricing evidence</a> · ${link('https://gains.trade/vaults','Official vaults')}</p>`;
    return panel('Protocol assets & GNS exposure',description,
        `<div class="protocol-assets-unified"><div class="protocol-assets-hero"><span class="sub">Estimated total protocol assets</span><div class="valuehero">${vaultDollar(combined)}</div><p class="sub">Total including operating wallet · ${esc(dt(data.observed_at))}</p></div>`+
        kpis(tokenKpi('Own GNS units',g.combined.units,'Gross asset scope'),kpi('Own GNS USD',usd(g.combined.usd)),kpi('Own GNS share',pct(safeRatio(g.combined.usd,combined,100))),kpi('GNS deployed in LPs · share',pct(lpShare),'Of verified wallet & LP GNS'))+
        '<div class="protocol-assets-composition"><div><h3>Asset composition · USD</h3>'+protocolAssetBars(dollars,usd)+'</div><div><h3>GNS component breakdown</h3>'+protocolAssetBars(gns.map(r=>[r.label,r.units]),gnsLabel)+'</div></div>'+
        `<div class="protocol-assets-liquidity"><span>Wallet &amp; LP GNS <strong>${esc(gnsLabel(walletLp))}</strong></span><span>In-range LP <strong>${esc(gnsLabel(lp.positionReads?lp.inRange:null))}</strong></span><span>Out-of-range LP <strong>${esc(gnsLabel(lp.positionReads?lp.outRange:null))}</strong></span><span>Range unknown <strong>${esc(gnsLabel(lp.positionReads?lp.unknownRange:null))}</strong></span><span>Other assets <strong>${esc(usd(other))}</strong></span></div>`+
        '<p class="sub">Gross estimate includes assumed standard-vault OC; GNS composition is already included, not added again. LP share uses the narrower verified wallet and LP GNS scope.</p>'+
        researchDetails('assets/unified','Exact quantities, LP allocation, coverage and assumptions',details)+'</div>');
}
// Anonymous position rows. Legacy snapshots expose only ranked subsets.
let positionRiskFilter='all',positionRiskOrder='size',positionRiskPage='1',positionRiskAsset='all',positionRiskSide='all',positionRiskMarket='all',positionRiskTableView=false,positionRiskPageSize=typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(max-width:900px)').matches?'25':'100';
function riskNumber(v){return (typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isFinite(Number(v))?Number(v):null;}
function positionGrossPct(r){const p=riskNumber(r.gross_pnl_usd),c=riskNumber(r.collateral_usd);return p!==null&&c>0&&Number.isFinite(p/c*100)?p/c*100:null;}
// Native gross price-move PnL uses the published validated collateral and mark inputs.
// A missing USD collateral quote is not a missing native amount. Never infer net PnL.
function positionNativePnl(r,observed){
    const amount=riskNumber(r.collateral_units),lev=riskNumber(r.leverage),entry=riskNumber(r.entry_price),mark=riskNumber(r.mark_price),ts=riskNumber(r.mark_timestamp),at=Date.parse(observed)/1000;
    if(!Number.isSafeInteger(r.collateral_index)||r.collateral_index<=0||typeof r.collateral_symbol!=='string'||! /^[A-Za-z0-9._-]{1,20}$/.test(r.collateral_symbol)||!(amount>0&&lev>0&&entry>0&&mark>0)||!['long','short'].includes(r.side)||!Number.isSafeInteger(ts)||!Number.isFinite(at))return null;
    const kind=positionMarkKind(r),native=kind==='gTrade v4'||kind==='gTrade snapshot',external=(kind==='External crypto'&&typeof r.mark_source==='string'&&r.mark_source.startsWith('https://coins.llama.fi/prices/current/coingecko:'))||(kind==='External forex'&&r.mark_source==='https://www.live-rates.com/rates'&&['USD/JPY','GBP/USD','GBP/CAD','USD/CAD'].includes(r.pair));
    if(!(native||external)||at-ts>(native?60:900)||ts-at>(native?5:60))return null;
    const roi=(mark/entry-1)*lev*(r.side==='long'?100:-100),units=amount*roi/100;
    if(!Number.isFinite(roi)||!Number.isFinite(units)||Math.abs(units)>=1e30)return null;
    const reported=positionGrossPct(r);
    // Do not recover a conflicting or explicitly rejected USD-valued row.
    if(reported!==null&&Math.abs(reported-roi)>1e-7*Math.max(1,Math.abs(roi)))return null;
    if(reported===null&&riskNumber(r.collateral_usd)!==null)return null;
    return {units,roi,symbol:displayTokenSymbol(r.collateral_symbol)||r.collateral_symbol};
}
function positionSignedCell(value,label){const n=riskNumber(value);return n===null?'—':`<span class="position-signed${tone(n)}" title="${esc(String(n))}" data-sort-number="${esc(String(n))}">${esc((n>0?'+':'')+label(n))}</span>`;}
function positionNativeCell(r,numeric=true){const v=r.nativePnl;if(!v)return '—';const text=(v.units>0?'+':'')+compactAmountLabel(v.units)+' '+v.symbol;return `<span class="position-signed${tone(v.units)}" title="${esc(String(v.units)+' '+v.symbol)}"${numeric?' data-sort-number="'+esc(String(v.units))+'"':''}>${esc(text)}</span>`;}
function positionLiquidation(r,observed){
    // Explicit, versioned protocol result only. Never infer from stop-loss or leverage.
    const price=riskNumber(r.liquidation_price),mark=riskNumber(r.index_price),t=Date.parse(observed),lt=riskNumber(r.liquidation_timestamp),mt=riskNumber(r.index_timestamp);
    if(r.liquidation_status!=='protocol_calculated'||r.index_source!=='wss://backend-pricing.eu.gains.trade/v4'||typeof r.liquidation_source!=='string'||!r.liquidation_source.startsWith('https://')||!['long','short'].includes(r.side)||!(price>0&&mark>0)||lt===null||mt===null||!Number.isFinite(t)||t/1000-lt>900||lt-t/1000>60||t/1000-mt>60||mt-t/1000>5||Math.abs(lt-mt)>60)return null;
    const gap=(mark-price)*(r.side==='long'?1:-1),distance=gap/mark*100;return Number.isFinite(distance)?{price,gap,distance}:null;
}
function positionRiskData(chains=filtered(data.chains)){
    const source=a().position_risk, feed=source?.schema===1?arr(source.chains):[], result={rows:[],observed:0,known:0,fullChains:0,rankedChains:0,omitted:0,excluded:0,diagnostics:[]};
    for(const c of chains){const r=arr(a().gns_distribution?.trader_staking).find(x=>x.chain===c.chain),e=r?.open_pnl_estimate,n=r?.open_position_count;
        if(Number.isSafeInteger(n)&&n>=0&&r.open_positions_status!=='unavailable'){result.observed+=n;result.known++;}
        const candidates=feed.filter(x=>x.chain===c.chain),f=candidates.length===1?candidates[0]:null;
        const countsOk=f&&[f.observed_rows,f.unique_rows,f.excluded_identity_rows,f.omitted_rows].every(x=>Number.isSafeInteger(x)&&x>=0)&&f.observed_rows===n&&f.unique_rows+f.excluded_identity_rows===n&&Array.isArray(f.rows)&&f.rows.length+f.omitted_rows===f.unique_rows&&f.rows.length<=5000&&f.observed_at===e?.observed_at;
        let rows=[];
        if(countsOk){result.fullChains++;result.omitted+=f.omitted_rows;result.excluded+=f.excluded_identity_rows;rows=f.rows;result.diagnostics.push({chain:c.chain,unique:f.unique_rows,inputs:f.liquidation_input_presence||{}});}
        else if(e){result.rankedChains++;rows=[...arr(e.top_gainers),...arr(e.top_losers)];}
        for(const row of rows){if(!row||typeof row!=='object'||Array.isArray(row))continue;const nativePnl=positionNativePnl(row,e?.observed_at);result.rows.push({...row,chain:c.chain,observation:e?.observed_at,nativePnl,roi:positionGrossPct(row)??nativePnl?.roi??null,liq:positionLiquidation(row,e?.observed_at)});}
    }return result;
}
function positionRiskCell(value,label){const n=riskNumber(value);return n===null?'—':`<span title="${esc(String(value))}" data-sort-number="${esc(String(n))}">${esc(label(n))}</span>`;}
function positionMarkKind(row){
    if(row.mark_kind==='gtrade_v4_mark'&&row.mark_source==='wss://backend-pricing.eu.gains.trade/v4')return 'gTrade v4';
    if(row.mark_kind==='gtrade_charts_mark'&&row.mark_source==='https://backend-pricing.eu.gains.trade/charts')return 'gTrade snapshot';
    if(row.mark_kind==='external_crypto_reference')return 'External crypto';
    if(row.mark_kind==='external_forex_reference'&&row.mark_source==='https://www.live-rates.com/rates')return 'External forex';
    return riskNumber(row.mark_price)>0?'Legacy / unspecified':'—';
}
function positionMarkSources(chains=filtered(data.chains)){
    const source=arr(a().gns_distribution?.trader_staking), result=[];
    for(const c of chains){const e=source.find(r=>r.chain===c.chain)?.open_pnl_estimate, f=e?.input_status?.protocol_feed;if(!e||!Array.isArray(e.mark_coverage))continue;
        const groups=e.mark_coverage,lookup=k=>{const matches=groups.filter(r=>r?.kind===k);return matches.length===1?matches[0]:null;};
        const n=lookup('gtrade_v4_mark'),h=lookup('gtrade_charts_mark'),x=lookup('external_crypto_reference'),fx=lookup('external_forex_reference'), valid=r=>r===null||Number.isSafeInteger(r.positions)&&r.positions>=0&&riskNumber(r.nominal_exposure_usd)!==null&&riskNumber(r.nominal_exposure_usd)>=0;
        if(!valid(n)||!valid(h)||!valid(x)||!valid(fx)||groups.length!==(n?1:0)+(h?1:0)+(x?1:0)+(fx?1:0)||(n?.positions||0)+(h?.positions||0)+(x?.positions||0)+(fx?.positions||0)!==e.included_rows)continue;
        result.push({chain:c.chain,native:(n?.positions||0)+(h?.positions||0),stream:n?.positions||0,snapshot:h?.positions||0,external:(x?.positions||0)+(fx?.positions||0),externalCrypto:x?.positions||0,externalForex:fx?.positions||0,nativeUsd:(n?riskNumber(n.nominal_exposure_usd):0)+(h?riskNumber(h.nominal_exposure_usd):0),externalUsd:(x?riskNumber(x.nominal_exposure_usd):0)+(fx?riskNumber(fx.nominal_exposure_usd):0),feed:f?.status||'Unknown',pairs:f?.active_pair_count,markPairs:f?.mark_pairs,indexPairs:f?.index_pairs,mismatch:f?.registry_mismatch_pairs});
    }
    return result;
}
function positionMarkSourcePanel(chains=filtered(data.chains)){
    const rows=positionMarkSources(chains);if(!rows.length)return '<p class="sub">Price-source breakdown is not included in this snapshot. Update Monitor and collect fresh data.</p>';
    return '<h3>Position price sources</h3>'+table(['Network','gTrade priced positions','Stream / snapshot','External priced positions','Crypto / forex','gTrade nominal exposure','External nominal exposure','Feed mark / active pairs','Feed index / active pairs','Registry mismatches','Feed status'],rows,r=>[esc(chain(r.chain)),fmt(r.native,0),fmt(r.stream,0)+' / '+fmt(r.snapshot,0),fmt(r.external,0),fmt(r.externalCrypto,0)+' / '+fmt(r.externalForex,0),compact(r.nativeUsd),compact(r.externalUsd),fmt(r.markPairs,0)+' / '+fmt(r.pairs,0),fmt(r.indexPairs,0)+' / '+fmt(r.pairs,0),fmt(r.mismatch,0),esc(r.feed)])+'<p class="sub">Gross estimates use timestamped gTrade v4 marks or current official chart snapshots when available, with explicit external crypto or forex fallback. Core-market skew, closing fees, funding and realized adjustments are not calculated. Feed counts measure observed prices, not verified net valuations. '+link('https://docs.gains.trade/developer/integrators/guides/mark-%2B-index-introduction','Mark/index methodology')+'</p>';
}
function positionRiskPanel(chains=filtered(data.chains)){
    const d=positionRiskData(chains),priced=d.rows.filter(r=>riskNumber(r.gross_pnl_usd)!==null),native=d.rows.filter(r=>r.nativePnl!==null),liq=d.rows.filter(r=>r.liq!==null),near=liq.filter(r=>r.liq.distance>0&&r.liq.distance<=2),crossed=liq.filter(r=>r.liq.distance<=0);
    const assetKey=r=>displayTokenSymbol(r.collateral_symbol)||'Unknown',assets=[...new Set(d.rows.map(assetKey))].sort(),markets=[...new Set(d.rows.map(r=>String(r.pair||'Unknown')))].sort();
    const asset=assets.includes(positionRiskAsset)?positionRiskAsset:'all',market=markets.includes(positionRiskMarket)?positionRiskMarket:'all';
    const filters=[['all','All published rows'],['priced','USD PnL available'],['unpriced','USD PnL unavailable'],['near','Within 2% of liquidation'],['crossed','Threshold crossed'],['unknown','Liquidation unavailable']];
    const orders=[['size','Largest notional'],['loss','Lowest PnL %'],['gain','Highest PnL %'],['usdLoss','Lowest USD PnL'],['usdGain','Highest USD PnL'],['leverage','Highest leverage'],['liq','Closest liquidation'],['pair','Market'],...(asset==='all'?[]:[['nativeGain','Highest asset PnL'],['nativeLoss','Lowest asset PnL']])];
    const order=orders.some(x=>x[0]===positionRiskOrder)?positionRiskOrder:'size';
    const selected=d.rows.filter(r=>(asset==='all'||assetKey(r)===asset)&&(market==='all'||String(r.pair||'Unknown')===market)&&(positionRiskSide==='all'||r.side===positionRiskSide)&&(positionRiskFilter==='priced'?riskNumber(r.gross_pnl_usd)!==null:positionRiskFilter==='unpriced'?riskNumber(r.gross_pnl_usd)===null:positionRiskFilter==='near'?r.liq&&r.liq.distance>0&&r.liq.distance<=2:positionRiskFilter==='crossed'?r.liq&&r.liq.distance<=0:positionRiskFilter==='unknown'?r.liq===null:true));
    const key=r=>order==='liq'?r.liq?.distance??null:order==='size'?riskNumber(r.notional_usd):order==='leverage'?riskNumber(r.leverage):order.startsWith('usd')?riskNumber(r.gross_pnl_usd):order.startsWith('native')?r.nativePnl?.units??null:r.roi;
    selected.sort((x,y)=>{if(order==='pair')return String(x.pair).localeCompare(String(y.pair));const a=key(x),b=key(y);return a===null?b===null?0:1:b===null?-1:(['gain','size','usdGain','nativeGain','leverage'].includes(order)?b-a:a-b);});
    const pageSize=[25,50,100].includes(Number(positionRiskPageSize))?Number(positionRiskPageSize):100,pages=Math.max(1,Math.ceil(selected.length/pageSize)),page=Math.min(pages,Math.max(1,Math.trunc(Number(positionRiskPage)||1)));
    const priceCell=v=>positionRiskCell(v,n=>Math.abs(n)<0.0001&&n!==0?n.toExponential(4):fmt(n,Math.abs(n)<10?8:4));
    const timestamp=v=>Number.isSafeInteger(v)&&v>0&&v<1e11?dt(new Date(v*1000).toISOString()):'—';
    const columns=['#','Chain','Market','Side','Size USD','Collateral','Lev','Entry','Liq','Gross PnL USD','Gross PnL (asset)','Gross PnL %','Price details'];
    const details=r=>`<details class="position-row-details"><summary>Details</summary><div>Mark price: ${priceCell(r.mark_price)} · ${esc(positionMarkKind(r))}<br>Mark UTC: ${esc(timestamp(r.mark_timestamp))}<br>Index price: ${priceCell(r.index_price)}<br>Index UTC: ${esc(timestamp(r.index_timestamp))}<br>Collateral USD: ${positionRiskCell(r.collateral_usd,usd)}<br>Distance to liq. %: ${r.liq?positionRiskCell(r.liq.distance,n=>fmt(n,4)+'%'):'—'}<br>Liquidation: ${r.liq?r.liq.distance<=0?'Threshold crossed':r.liq.distance<=2?'Within 2%':'Observed above threshold':'Not verified'}</div></details>`;
    const summary=new Map();for(const r of selected){const asset=assetKey(r),k=JSON.stringify([r.chain,r.collateral_index,asset]),g=summary.get(k)||{chain:r.chain,asset,index:r.collateral_index,rows:0,n:0,net:0};g.rows++;if(r.nativePnl){g.n++;g.net+=r.nativePnl.units;}summary.set(k,g);}
    const compactTable=table(columns,selected.slice((page-1)*pageSize,page*pageSize).map((r,i)=>({...r,rank:(page-1)*pageSize+i+1})),r=>[fmt(r.rank,0),`<span class="position-chain" title="${esc(chain(r.chain))}">${esc(({arbitrum:'ARB',base:'BASE',polygon:'POLY',megaeth:'MEGA',apechain:'APE'})[r.chain]||chain(r.chain))}</span>`,esc(r.pair),`<span class="position-side${r.side==='long'?' metric-good':r.side==='short'?' metric-bad':''}">${esc(r.side?.toUpperCase()||'—')}</span>`,positionRiskCell(r.notional_usd,usd),positionRiskCell(r.collateral_units,n=>compactAmountLabel(n)+' '+assetKey(r)),positionRiskCell(r.leverage,n=>fmt(n,3)+'×'),priceCell(r.entry_price),r.liq?priceCell(r.liq.price):'—',positionSignedCell(r.gross_pnl_usd,usd),positionNativeCell(r,asset!=='all'),positionSignedCell(r.roi,n=>fmt(n,2)+'%'),details(r)],'positions').replace('<input type="checkbox">',`<input id="positionRiskTableView" type="checkbox"${positionRiskTableView?' checked':''}>`).replace('<div class="tablewrap">','<div class="tablewrap positions-terminal">').replace('<th scope="col" role="columnheader" class="num">Gross PnL (asset)</th>',`<th scope="col" role="columnheader" class="num"${asset==='all'?' data-no-sort="true" title="Select one collateral asset to sort native amounts"':''}>Gross PnL (asset)</th>`);
    return panel('Open positions · PnL and risk','Indicative gross price-move PnL before fees, funding, realized adjustments and execution effects. Native PnL = collateral units × leverage × signed mark/entry return. Liquidation requires a verified protocol threshold and index price.',
        kpis(kpi('Published position rows',fmt(d.rows.length,0),'Returned: '+(d.known?fmt(d.observed,0):'—')+' · '+d.known+'/'+chains.length+' networks'),kpi('USD PnL coverage',d.rows.length?fmt(priced.length,0)+' / '+fmt(d.rows.length,0):'—','Published rows only'),kpi('Native PnL coverage',d.rows.length?fmt(native.length,0)+' / '+fmt(d.rows.length,0):'—','Published rows only'),kpi('Liquidation price coverage',d.rows.length?fmt(liq.length,0)+' / '+fmt(d.rows.length,0):'—','Protocol-calculated only'),kpi('Within 2% of liquidation',liq.length?fmt(near.length,0):'—','Verified threshold subset'),kpi('At / beyond threshold',liq.length?fmt(crossed.length,0):'—','gTrade index price'))+
        (d.rankedChains?callout('Older snapshot or unavailable position inventory: ranked gainers/losers only on '+d.rankedChains+' network(s). The published rows do not represent all returned positions. Refresh Monitor after updating.'): '')+
        (d.excluded||d.omitted?`<p class="sub">${fmt(d.excluded,0)} ambiguous identity rows excluded · ${fmt(d.omitted,0)} rows omitted by publication limit.</p>`:'')+
        (!liq.length?'<p class="sub">Liquidation thresholds are not verified in these observations. Missing values are not interpreted as safe positions.</p>':'')+
        filterRow(selector('positionRiskFilter',filters,positionRiskFilter),selector('positionRiskAsset',[['all','All collateral'],...assets.map(x=>[x,x])],asset),selector('positionRiskMarket',[['all','All markets'],...markets.map(x=>[x,x])],market),selector('positionRiskSide',[['all','Both sides'],['long','LONG'],['short','SHORT']],positionRiskSide),selector('positionRiskOrder',orders,order),selector('positionRiskPageSize',[['25','25'],['50','50'],['100','100']],String(pageSize)),selector('positionRiskPage',Array.from({length:pages},(_,i)=>[String(i+1),'Page '+(i+1)+' / '+pages]),String(page)))+
        `<p class="sub">${fmt(selected.length,0)} matching published rows · Page ${page}/${pages} · ${pageSize} rows per page · Sort all positions above; table view sorts this page. Select one collateral asset to sort native PnL.</p>`+compactTable+
        researchDetails('trading/native-pnl','Gross native PnL by collateral · filtered published rows',()=>table(['Chain','Collateral asset','Native priced / rows','Observed gross native net'],[...summary.values()],r=>[esc(chain(r.chain)),esc(r.asset+(r.index?' #'+r.index:'')),fmt(r.n,0)+' / '+fmt(r.rows,0),positionSignedCell(r.n?r.net:null,n=>compactAmountLabel(n)+' '+r.asset)]).replace('<th scope="col" class="num">Observed gross native net</th>','<th scope="col" class="num" data-no-sort="true">Observed gross native net</th>'))+
        (d.diagnostics.length?researchDetails('trading/risk-inputs','Liquidation input diagnostics',()=>table(['Network','Unique rows','Liquidation params','Trade fees data','Realized PnL data','Initial fee data','Trade info'],d.diagnostics,r=>[esc(chain(r.chain)),fmt(r.unique,0),...['liquidationParams','tradeFeesData','uiRealizedPnlData','initialAccFees','tradeInfo'].map(k=>fmt(r.inputs[k],0))])+'<p class="sub">Counts of nonempty backend input objects, not verified or sufficient liquidation calculations.</p>'):'')+
        '<p class="sub">Position size is nominal collateral × leverage. Anonymous observations; feed marks and external references are historical observations, not live oracle liquidation signals. Liquidation distance requires a fresh protocol index price as well as a verified threshold. No trader addresses or position identifiers published. '+link('https://docs.gains.trade/developer/technical-reference/contracts/changelogs/v10-update','Protocol liquidation methodology')+'</p>');
}

// Counts and nominal exposure have separate denominators. Never extrapolate PnL
// to unpriced positions, use ranked rows as a census, or call gross marks net PnL.
function pnlCoverageSummary(chains=filtered(data.chains)){
    const source=arr(a().gns_distribution?.trader_staking),inventory=a().position_risk;
    const count=v=>Number.isSafeInteger(v)&&v>=0;
    const rows=chains.map(c=>{
        const matches=source.filter(r=>r.chain===c.chain),r=matches.length===1?matches[0]:{},e=r.open_pnl_estimate;
        const returned=count(r.open_position_count)&&r.open_positions_status!=='unavailable'?r.open_position_count:null;
        const priced=returned!==null&&e?.observed_rows===returned&&count(e.included_rows)&&e.included_rows<=returned?e.included_rows:null;
        const fs=inventory?.schema===1?arr(inventory.chains).filter(f=>f.chain===c.chain):[],f=fs.length===1?fs[0]:null;
        let exposure=null,pricedExposure=null,missing=[],missingComplete=false;
        const summary=e?.exposure_coverage;
        if(summary!==undefined){
            const validAmount=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
            const total=summary?.total_nominal_usd,covered=summary?.priced_nominal_usd,unpriced=summary?.unpriced_nominal_usd;
            const close=(x,y)=>Math.abs(x-y)<=Math.max(1e-8,Math.abs(y)*1e-12);
            if(priced!==null&&summary?.schema===1&&summary.status==='complete_returned_rows'&&summary.observed_at===e.observed_at&&typeof summary.observed_at==='string'&&Number.isFinite(Date.parse(summary.observed_at))&&summary.returned_rows===returned&&summary.size_validated_rows===returned&&summary.priced_rows===priced&&[total,covered,unpriced].every(validAmount)&&covered<=total&&close(covered+unpriced,total)&&(returned===0?total===0:total>0)&&(priced===0?covered===0:covered>0)&&(priced===returned?unpriced===0:unpriced>0)){
                exposure=total;pricedExposure=covered;
                const ms=summary.unpriced_markets,seen=new Set();
                if(summary.unpriced_markets_omitted===0&&Array.isArray(ms)&&ms.length<=100&&ms.every(x=>{if(!x||typeof x.pair!=='string'||!x.pair||x.pair.length>80||!count(x.positions)||x.positions===0||!validAmount(x.exposure_usd)||x.exposure_usd===0||seen.has(x.pair))return false;seen.add(x.pair);return true;})&&ms.reduce((n,x)=>n+x.positions,0)===returned-priced&&close(ms.reduce((n,x)=>n+x.exposure_usd,0),unpriced)){
                    missing=ms.map(x=>({pair:x.pair,positions:x.positions,exposure:x.exposure_usd}));missingComplete=true;
                }
            }
        }else if(priced!==null&&f&&f.observed_at===e.observed_at&&typeof f.observed_at==='string'&&Number.isFinite(Date.parse(f.observed_at))&&f.observed_rows===returned&&f.unique_rows===returned&&f.excluded_identity_rows===0&&f.omitted_rows===0&&Array.isArray(f.rows)&&f.rows.length===returned&&f.rows.every(x=>x&&riskNumber(x.notional_usd)!==null&&riskNumber(x.notional_usd)>=0)){
            const marked=f.rows.filter(x=>riskNumber(x.gross_pnl_usd)!==null&&riskNumber(x.mark_price)>0);
            if(marked.length===priced){
                exposure=f.rows.reduce((n,x)=>n+riskNumber(x.notional_usd),0);pricedExposure=marked.reduce((n,x)=>n+riskNumber(x.notional_usd),0);
                if(!Number.isFinite(exposure)||!Number.isFinite(pricedExposure)||pricedExposure>exposure+1e-8){exposure=pricedExposure=null;}
                else {const m=new Map();for(const x of f.rows){if(riskNumber(x.gross_pnl_usd)!==null&&riskNumber(x.mark_price)>0)continue;const k=String(x.pair||'Unknown market'),v=m.get(k)||{pair:k,positions:0,exposure:0};v.positions++;v.exposure+=riskNumber(x.notional_usd);m.set(k,v);}missing=[...m.values()];missingComplete=true;}
            }
        }
        const groups=Array.isArray(e?.rows)?e.rows:[],valid=priced!==null&&priced>0&&groups.every(g=>g&&count(g.positions)&&riskNumber(g.gross_net_usd)!==null)&&groups.reduce((n,g)=>n+g.positions,0)===priced;
        return {chain:c.chain,returned,priced,exposure,pricedExposure,missing,missingComplete,gross:valid?groups.reduce((n,g)=>n+riskNumber(g.gross_net_usd),0):null,observed:r.open_positions_observed_at||e?.observed_at,blockUtc:c.utc};
    });
    const complete=key=>rows.length>0&&rows.every(r=>r[key]!==null),total=key=>complete(key)?rows.reduce((n,r)=>n+r[key],0):null;
    const returned=total('returned'),priced=total('priced'),exposure=total('exposure'),pricedExposure=total('pricedExposure');
    const missingComplete=exposure!==null&&rows.every(r=>r.missingComplete);const missing=new Map();if(missingComplete)for(const r of rows)for(const x of r.missing){const v=missing.get(x.pair)||{pair:x.pair,positions:0,exposure:0};v.positions+=x.positions;v.exposure+=x.exposure;missing.set(x.pair,v);}
    return {rows,returned,priced,exposure,pricedExposure,missingComplete,countPct:returned>0&&priced!==null?priced/returned*100:null,exposurePct:exposure>0&&pricedExposure!==null?pricedExposure/exposure*100:null,missing:[...missing.values()].sort((a,b)=>b.exposure-a.exposure)};
}
function pnlCoverageDetails(d){
    return kpis(kpi('PnL price coverage',pct(d.countPct),fmt(d.priced,0)+' / '+fmt(d.returned,0)+' returned positions'),kpi('Priced nominal exposure',pct(d.exposurePct),compact(d.pricedExposure)+' / '+compact(d.exposure)),kpi('Unpriced nominal exposure',compact(d.exposure===null?null:Math.max(0,d.exposure-d.pricedExposure)),'Not a loss estimate'),kpi('Net trader open PnL','—','Protocol calculation not verified'))+
        callout('Gross price-move estimates are not net trader PnL or vault liabilities. Missing markets, fees, realized adjustments and execution effects can materially change the result.')+
        table(['Network','Priced / returned','Priced nominal exposure','Total nominal exposure','Gross PnL · priced subset','Position observation UTC','Pinned chain UTC'],d.rows,r=>[esc(chain(r.chain)),fmt(r.priced,0)+' / '+fmt(r.returned,0),compact(r.pricedExposure),compact(r.exposure),colored(usd(r.gross),r.gross),esc(dt(r.observed)),esc(dt(r.blockUtc))])+
        positionMarkSourcePanel(d.rows)+(d.exposure===null?'<p class="sub">Exposure-weighted coverage unavailable: complete returned-position size accounting required. Ranked rows are not a census.</p>':'')+
        (d.exposure!==null&&d.priced<d.returned&&!d.missingComplete?'<p class="sub">Complete unpriced-market breakdown unavailable.</p>':'')+
        (d.missing.length?'<h3>Unpriced markets by nominal exposure</h3>'+table(['Market','Unpriced positions','Unpriced nominal exposure'],d.missing,r=>[esc(r.pair),fmt(r.positions,0),compact(r.exposure)]):'');
}

// Use reconciled collector counts, including collateral not represented by a vault row.
function pnlCollateralCoverage(chains=filtered(data.chains)){
    const source=arr(a().gns_distribution?.trader_staking), result=[];
    const count=x=>Number.isSafeInteger(x)&&x>=0;
    for(const c of chains){const matches=source.filter(r=>r.chain===c.chain),r=matches.length===1?matches[0]:{},e=r.open_pnl_estimate, rows=e?.collateral_coverage;
        if(!Array.isArray(rows)||!count(e.observed_rows)||!count(e.included_rows)||e.observed_rows!==r.open_position_count||r.open_positions_status==='unavailable')continue;
        const ids=new Set();let valid=true;
        for(const x of rows){const id=x?.collateral_index;if(!x||!(id===null||count(id)&&id<=255)||ids.has(id)||!count(x.returned_rows)||!count(x.priced_rows)||x.priced_rows>x.returned_rows){valid=false;break;}ids.add(id);}
        if(!valid||rows.reduce((n,x)=>n+x.returned_rows,0)!==e.observed_rows||rows.reduce((n,x)=>n+x.priced_rows,0)!==e.included_rows)continue;
        for(const x of rows){const vs=arr(data.vaults).filter(v=>v.chain===c.chain&&x.collateral_index!==null&&v.collateral_index===x.collateral_index), gs=arr(e.vaults).filter(v=>v.collateral_index===x.collateral_index), g=gs.length===1?gs[0]:null;
            const registry=arr(e.trading_collateral_registry).filter(v=>v.collateral_index===x.collateral_index);
            const identity=registry.length===1&&registry[0].status==='verified'&&typeof registry[0].asset==='string'&&/^0x[0-9a-f]{40}$/i.test(registry[0].asset)?registry[0]:null;
            const unknown='Collateral #'+(x.collateral_index??'unknown');
            const label=registry.length&&!identity?unknown:vs.length===1?(vs[0].asset_symbol||vs[0].vault):identity&&typeof identity.asset_symbol==='string'&&/^[A-Za-z0-9._-]{1,20}$/.test(identity.asset_symbol)?identity.asset_symbol:unknown;
            const reasons={identity:'Duplicate or invalid position identity',market_mark:'Market mark unavailable',collateral_identity:'Collateral identity unverified',collateral_mark:'Collateral valuation unavailable',trade_fields:'Invalid position inputs',outlier:'Outlier rejected'};
            const raw=x.excluded, exclusions=raw&&typeof raw==='object'&&!Array.isArray(raw)?Object.entries(raw):null;
            const missing=exclusions&&exclusions.every(([key,n])=>Object.hasOwn(reasons,key)&&count(n))&&exclusions.reduce((n,[,v])=>n+v,0)===x.returned_rows-x.priced_rows?exclusions.filter(([,n])=>n>0).map(([key,n])=>({label:reasons[key],count:n})):null;
            result.push({chain:c.chain,label,returned:x.returned_rows,priced:x.priced_rows,missing,gross:g&&g.positions===x.priced_rows&&x.priced_rows>0?riskNumber(g.gross_net_usd):null});}
    }return result;
}
function pnlSideRows(chains=filtered(data.chains)){
    const source=arr(a().gns_distribution?.trader_staking), result=[];
    for(const c of chains){
        const matches=source.filter(r=>r.chain===c.chain), r=matches.length===1?matches[0]:null,e=r?.open_pnl_estimate;
        if(!e||r.open_positions_status==='unavailable'||!Array.isArray(e.side_pnl)||!Number.isSafeInteger(e.included_rows)||e.included_rows<=0||!Number.isSafeInteger(e.observed_rows)||e.observed_rows!==r.open_position_count||e.included_rows>e.observed_rows)continue;
        const seen=new Set(), rows=e.side_pnl;
        if(!rows.every(x=>{if(!x||!['long','short'].includes(x.side)||seen.has(x.side)||!Number.isSafeInteger(x.positions)||x.positions<=0)return false;seen.add(x.side);const g=riskNumber(x.gross_gains_usd),l=riskNumber(x.gross_losses_usd),n=riskNumber(x.gross_net_usd);return g!==null&&l!==null&&n!==null&&g>=0&&l<=0&&Math.abs(g+l-n)<=Math.max(1e-6,Math.abs(g)*1e-12,Math.abs(l)*1e-12);})||rows.reduce((n,x)=>n+x.positions,0)!==e.included_rows)continue;
        const groups=arr(e.rows);if(!groups.length||groups.some(x=>!Number.isSafeInteger(x.positions)||x.positions<=0||riskNumber(x.gross_net_usd)===null)||groups.reduce((n,x)=>n+x.positions,0)!==e.included_rows)continue;
        const net=rows.reduce((n,x)=>n+riskNumber(x.gross_net_usd),0), other=groups.reduce((n,x)=>n+riskNumber(x.gross_net_usd),0);
        if(Math.abs(net-other)>Math.max(1e-6,rows.reduce((n,x)=>n+Math.abs(x.gross_gains_usd)+Math.abs(x.gross_losses_usd),0)*1e-12))continue;
        const sides=Object.fromEntries(rows.map(x=>[x.side,{positions:x.positions,gains:riskNumber(x.gross_gains_usd),losses:riskNumber(x.gross_losses_usd),net:riskNumber(x.gross_net_usd)}]));
        const empty={positions:0,gains:0,losses:0,net:0};
        result.push({chain:c.chain,priced:e.included_rows,returned:e.observed_rows,long:sides.long||empty,short:sides.short||empty,net});
    }
    return result;
}
function pnlNetBar(value,max){
    if(!Number.isFinite(value))return '—';
    const width=max>0?Math.min(50,Math.abs(value)/max*50):0;
    return `<span class="pnl-net-cell" data-sort-number="${esc(value)}" title="${esc(usd(value))}"><span class="pnl-net-track" aria-hidden="true"><span class="pnl-net-zero"></span><span class="pnl-net-fill ${value<0?'negative':'positive'}" style="left:${value<0?50-width:50}%;width:${width}%"></span></span>${positionSignedCell(value,compact)}</span>`;
}
function pnlSidePanel(chains=filtered(data.chains)){
    const rows=pnlSideRows(chains);
    if(!rows.length)return panel('Open PnL by direction','Current priced positions only; before fees and realized adjustments.','<p class="sub">Reconciled direction data unavailable. Refresh after updating Monitor.</p>');
    const total={chain:'Total',is_total:true,priced:0,returned:0,long:{positions:0,gains:0,losses:0,net:0},short:{positions:0,gains:0,losses:0,net:0},net:0};
    for(const r of rows){total.priced+=r.priced;total.returned+=r.returned;total.net+=r.net;for(const side of ['long','short'])for(const k of ['positions','gains','losses','net'])total[side][k]+=r[side][k];}
    const max=Math.max(0,...rows.flatMap(r=>[Math.abs(r.long.net),Math.abs(r.short.net)]));
    const display=rows.length>1?[...rows,{...total,chain:rows.length===chains.length?'Total':'Observed subtotal'}]:rows;
    const coverage=r=>fmt(r.priced,0)+' / '+fmt(r.returned,0);
    const detail=rows.flatMap(r=>['long','short'].filter(side=>r[side].positions>0).map(side=>({chain:r.chain,side,...r[side]})));
    return panel('Open PnL by direction','Current priced positions only; before fees and realized adjustments.',
        '<p class="sub">Trader perspective · '+fmt(total.priced,0)+' / '+fmt(total.returned,0)+' positions on '+rows.length+'/'+chains.length+' selected networks with reconciled direction data. Positive = trader gains; negative = trader losses.</p>'+
        '<div class="pnl-direction-table">'+table(['Network','Long positions','Long PnL','Short positions','Short PnL','Combined PnL','Priced / returned'],display,r=>[esc(chain(r.chain)),fmt(r.long.positions,0),r.is_total?positionSignedCell(r.long.net,compact):pnlNetBar(r.long.net,max),fmt(r.short.positions,0),r.is_total?positionSignedCell(r.short.net,compact):pnlNetBar(r.short.net,max),positionSignedCell(r.net,compact),coverage(r)])+'</div>'+
        researchDetails('trading/pnl-side-details','Gross gains and losses by direction',()=>table(['Network','Direction','Priced positions','Gross gains','Gross losses','Gross net'],detail,r=>[esc(chain(r.chain)),esc(r.side==='long'?'Long':'Short'),fmt(r.positions,0),positionSignedCell(r.gains,compact),positionSignedCell(r.losses,compact),positionSignedCell(r.net,compact)])));
}
function pnlCollateralPanel(chains=filtered(data.chains)){
    const rows=pnlCollateralCoverage(chains);if(!rows.length)return panel('Open PnL by collateral','Returned backend positions, not an on-chain census.','<p class="sub">Collateral coverage unavailable. Refresh after updating Monitor.</p>');
    const covered=new Set(rows.map(r=>r.chain)).size,max=Math.max(0,...rows.map(r=>Math.abs(r.gross??0)));
    const ordered=rows.slice().sort((a,b)=>a.chain.localeCompare(b.chain)||b.returned-a.returned);
    return panel('Open PnL by collateral','Gross price-move estimates for priced positions only; not net profit. Returned positions are not an on-chain census.',
        '<p class="sub">Coverage records on '+covered+'/'+chains.length+' selected networks. Unpriced positions are not zero PnL.</p>'+
        '<div class="pnl-collateral-table">'+table(['Network / collateral','Positions','Priced','Coverage','Gross PnL','Unpriced','Missing reason'],ordered,r=>[esc(chain(r.chain)+' / '+r.label),fmt(r.returned,0),fmt(r.priced,0),r.returned?pct(r.priced/r.returned*100):'—',pnlNetBar(r.gross,max),r.returned>r.priced?colored(fmt(r.returned-r.priced,0),-1):'0',r.missing?.length?r.missing.map(x=>esc(x.label)+': '+fmt(x.count,0)).join(' · '):r.returned>r.priced?'Not verified':'—'])+'</div>');
}
function pnlPricingGapsPanel(d){
    const rows=d.rows.flatMap(r=>r.missingComplete?r.missing.map(x=>({...x,chain:r.chain})):[]).sort((a,b)=>b.exposure-a.exposure);
    const missing=d.returned!==null&&d.priced!==null?d.returned-d.priced:null;
    const unpriced=d.exposure!==null&&d.pricedExposure!==null?Math.max(0,d.exposure-d.pricedExposure):null;
    const coverage=missing===0?'All returned positions priced.':missing===null?'Position-count coverage incomplete.':fmt(missing,0)+' unpriced positions · '+compact(unpriced)+' nominal exposure without PnL valuation (not a loss estimate).';
    return panel('Pricing gaps','Unpriced returned positions. Exposure is nominal position size, not a PnL estimate.',
        '<p class="sub">'+esc(coverage)+'</p>'+(rows.length?table(['Network','Market','Unpriced positions','Nominal exposure'],rows,r=>[esc(chain(r.chain)),esc(r.pair),fmt(r.positions,0),positionSignedCell(r.exposure,compact)]):'')+
        (!d.missingComplete&&missing!==0?'<p class="sub">Complete market breakdown unavailable; shown rows cover only reconciled networks.</p>':'')+
        '<p><a href="#trading/positions'+(selectedChain!=='all'?'?chain='+encodeURIComponent(selectedChain):'')+'">Inspect positions →</a> · <a href="#trading/coverage'+(selectedChain!=='all'?'?chain='+encodeURIComponent(selectedChain):'')+'">Data coverage →</a></p>');
}
function openPnlPanel(chains=arr(data.chains)){
    const records=chains.map(c=>({chain:c.chain,...arr(a().gns_distribution?.trader_staking).find(r=>r.chain===c.chain)})), estimates=records.filter(r=>r.open_pnl_estimate), groups=estimates.flatMap(r=>arr(r.open_pnl_estimate.rows).map(x=>({...x,chain:r.chain}))), covered=estimates.reduce((n,r)=>n+(num(r.open_pnl_estimate.included_rows)||0),0), returned=records.reduce((n,r)=>n+(num(r.open_pnl_estimate?.observed_rows)??num(r.open_position_count)??0),0);
    const missingMarks=estimates.flatMap(r=>arr(r.open_pnl_estimate.missing_market_marks).map(x=>({...x,chain:r.chain}))).sort((a,b)=>b.positions-a.positions);
    const missingDetails=missingMarks.length?'<details class="holdings-detail"><summary>Unpriced markets</summary>'+table(['Network','Market','Positions','Reason'],missingMarks,r=>[esc(chain(r.chain)),esc(r.pair),fmt(r.positions,0),esc(({unmapped_market:'Not mapped',missing_or_invalid_mark:'Missing / invalid price',stale_or_future_mark:'Stale / future price',protocol_mark_unavailable:'gTrade feed price unavailable'})[r.reason]||r.reason)])+'</details>':'';
    const top=(key,sign)=>estimates.flatMap(r=>arr(r.open_pnl_estimate[key]).map(x=>({...x,chain:r.chain}))).filter(x=>num(x.gross_pnl_usd)!==null&&sign*x.gross_pnl_usd>0).sort((a,b)=>sign*(b.gross_pnl_usd-a.gross_pnl_usd)).slice(0,10);
    const collateralLabel=r=>{const matches=arr(data.vaults).filter(v=>v.chain===r.chain&&num(v.collateral_index)!==null&&num(v.collateral_index)===num(r.collateral_index));return matches.length===1?(displayTokenSymbol(matches[0].asset_symbol)||r.collateral_symbol||matches[0].vault):r.collateral_symbol|| (num(r.collateral_index)!==null?'Collateral #'+r.collateral_index:'—');};
    const rows=(key,sign)=>table(['Network','Market','Position','Collateral asset','Collateral size','Collateral USD','Leverage','Position size','Gross PnL','Gross PnL (asset)','Gross PnL %'],top(key,sign),r=>[esc(chain(r.chain)),esc(r.pair),esc(r.side),esc(collateralLabel(r)),vaultAmount(r.collateral_units),usd(r.collateral_usd),num(r.leverage)>0?fmt(r.leverage,2)+'×':'—',usd(r.notional_usd),colored(usd(r.gross_pnl_usd),r.gross_pnl_usd),positionNativeCell({...r,nativePnl:positionNativePnl(r,estimates.find(e=>e.chain===r.chain)?.open_pnl_estimate?.observed_at)},false),positionRiskCell(positionGrossPct(r),n=>(n>0?'+':'')+compactAmountLabel(n)+'%')]).replace('<th scope="col" class="num">Gross PnL (asset)</th>','<th scope="col" class="num" data-no-sort="true">Gross PnL (asset)</th>');
    const vs=arr(data.vaults).filter(v=>chains.some(c=>c.chain===v.chain)), vaultGroups=estimates.flatMap(r=>arr(r.open_pnl_estimate.vaults).map(x=>({...x,chain:r.chain})));
    const help='Indicative gross unrealized trader PnL on covered markets from the Gains backend using timestamped gTrade feed or external crypto / forex references. Core-market skew is not calculated. Not actual net PnL: funding, borrowing, closing fees, realized adjustments and liquidation are excluded. Unpriced positions and duplicate identities are excluded. Rankings are positions, not wallets.';
    const values=covered?groups.map(x=>num(x.gross_net_usd)):[], total=values.length&&values.every(x=>x!==null)?values.reduce((n,x)=>n+x,0):null;
    if(!estimates.length)return panel('Open PnL · indicative trader marks',help,'<p class="empty">Open PnL estimates are not included in this snapshot. Position counts remain available under trading activity.</p>');
    if(!covered)return panel('Open PnL · indicative trader marks',help,'<p class="empty">No positions with validated price marks in this snapshot.</p>'+table(['Network','Priced / returned','Coverage'],records,r=>[esc(chain(r.chain)),r.open_pnl_estimate?fmt(r.open_pnl_estimate.included_rows,0)+' / '+fmt(r.open_pnl_estimate.observed_rows,0):'—',esc([r.open_pnl_estimate?.status||'Not collected',r.open_pnl_estimate?.reason].filter(Boolean).join(' · '))])+missingDetails);
    return panel('Open PnL · indicative trader marks',help,kpis(kpi('Covered positions',estimates.length?fmt(covered,0)+' / '+fmt(returned,0):'—','Returned rows on '+estimates.length+'/'+records.length+' networks'),kpi('Gross PnL sum · priced subset',usd(total),'Indicative price moves only; not net PnL or liabilities'),kpi('Data source','Hourly','Backend positions and observed price marks'))+table(['Network','Priced / returned','Observation UTC','Coverage'],records,r=>[esc(chain(r.chain)),r.open_pnl_estimate?fmt(r.open_pnl_estimate.included_rows,0)+' / '+fmt(r.open_pnl_estimate.observed_rows,0):'—',esc(dt(r.open_pnl_estimate?.observed_at)),esc(r.open_pnl_estimate?.status||'Awaiting new Monitor data')])+table(['Network / vault','Priced positions','Gross gains','Gross losses','Gross net'],vs,v=>{const r=vaultGroups.find(x=>x.chain===v.chain&&x.collateral_index===v.collateral_index);return [link(v.contract,chain(v.chain)+' / '+v.vault),fmt(r?.positions,0),usd(r?.gross_gains_usd),usd(r?.gross_losses_usd),colored(usd(r?.gross_net_usd),r?.gross_net_usd)];})+`<h3>Top open PnL gainers · priced positions</h3>${rows('top_gainers',1)}<h3>Top open PnL losers · priced positions</h3>${rows('top_losers',-1)}`+'<details class="holdings-detail"><summary>Open PnL by market and chain</summary>'+table(['Network','Market','Positions','Gross gains','Gross losses','Gross net'],groups.sort((a,b)=>Math.abs(b.gross_net_usd)-Math.abs(a.gross_net_usd)),r=>[esc(chain(r.chain)),esc(r.pair),fmt(r.positions,0),usd(r.gross_gains_usd),usd(r.gross_losses_usd),colored(usd(r.gross_net_usd),r.gross_net_usd)])+'</details>'+missingDetails);
}
let liveVolumeRows=[],liveVolumeSource=null;
function validateLiveVolume(payload,chainName,now=Date.now()){
    const v=num(payload?.totalVolume),t=payload?.updatedAt,n=payload?.totalTrades;
    if(v===null||v<0||!Number.isSafeInteger(t)||t<=0||!Number.isSafeInteger(n)||n<0)return null;
    const ts=t>=1e12?t:t*1000;if(now-ts>7200000||now-ts< -300000)return null;
    return {chain:chainName,volume_usd:v,trades:n,updated_at_raw:t,utc:new Date(ts).toISOString(),retrieved_at:now};
}
async function refreshLiveVolume(source){
    const ids={arbitrum:42161,base:8453,polygon:137,megaeth:4326};
    const rows=await Promise.all(Object.entries(ids).map(async([c,id])=>{try{const r=await fetch('https://backend-global.gains.trade/api/trading-history/24h/stats?chainId='+id,{signal:AbortSignal.timeout(10000),cache:'no-store'});return r.ok?validateLiveVolume(await r.json(),c):null;}catch{return null;}}));
    if(data===source){liveVolumeRows=rows.filter(Boolean);liveVolumeSource=source;}
}
function currentNativeVolume(){
    const rows=liveVolumeSource===data?liveVolumeRows.filter(r=>Date.now()-r.retrieved_at<=600000&&Date.now()-Date.parse(r.utc)<=7200000):[];
    if(rows.length===4)return {volume_usd:sum(...rows.map(r=>r.volume_usd)),trades:sum(...rows.map(r=>r.trades)),covered_chains:4,rows,live:true};
    return {...nativeVolume(),live:false,rows:[]};
}
// Completed UTC-day histories: keep providers separate and reject conflicting dates.
const activityFields=['volume','fees','revenue'];
const activityCore=['arbitrum','base','polygon','megaeth'];
const activityDayMs=86400000;
const activityValid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const activityCount=v=>Number.isSafeInteger(v)&&v>=0;
function activityDay(value){
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
    const t=Date.parse(value);return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===value?t:null;
}
function activityDayMap(rows,end){
    const result=new Map(), conflicts=new Set();
    if(end===null)return result;
    for(const row of arr(rows)){
        if(!Array.isArray(row))continue;
        const [day,value]=row,t=activityDay(day);
        if(t===null||t>=end||!activityValid(value)||conflicts.has(t))continue;
        if(result.has(t)&&result.get(t)!==value){result.delete(t);conflicts.add(t);}else result.set(t,value);
    }
    return result;
}
function activityWindow(map,end,days){
    const valid=end!==null&&Number.isSafeInteger(days)&&days>0;
    const start=valid?end-days*activityDayMs:null, rows=[];
    if(valid)for(const [t,value] of map)if(t>=start&&t<end)rows.push({day:new Date(t).toISOString().slice(0,10),value});
    rows.sort((a,b)=>a.day.localeCompare(b.day));
    const observed=rows.length,total=observed?rows.reduce((s,r)=>s+r.value,0):null;
    return {days,observed,total,complete:valid&&observed===days,average:observed?total/observed:null,rows};
}
function activityStatistics(metrics){
    const ag=metrics.aggregates||{}, h=ag.market_history?.protocols?.['gains-network']||{}, free=ag.free_volume_history||{};
    // Use the published snapshot's completed-day cutoff, not the browser clock.
    const end=activityDay(typeof metrics.window_utc?.[1]==='string'?metrics.window_utc[1].slice(0,10):'');
    const maps={volume:activityDayMap(free.venues?.gains?.days,end),fees:activityDayMap(h.fees?.days,end),revenue:activityDayMap(h.revenue?.days,end)};
    const windows=days=>Object.fromEntries(activityFields.map(k=>[k,activityWindow(maps[k],end,days)]));
    const periods=[1,7,30,365].map(days=>{
        const values=windows(days);
        for(const k of activityFields){const cur=values[k],prev=activityWindow(maps[k],end===null?null:end-days*activityDayMs,days);cur.growth=cur.complete&&prev.complete&&prev.total>0?(cur.total/prev.total-1)*100:null;}
        return {days,values};
    });
    const first=Object.fromEntries(activityFields.map(k=>[k,maps[k].size?Math.min(...maps[k].keys()):null]));
    const firsts=Object.values(first).filter(t=>t!==null), allDays=end!==null&&firsts.length?(end-Math.min(...firsts))/activityDayMs:0;
    const financial=arr(metrics.financials).find(r=>r.protocol==='gains-network')||{}, page=arr(ag.volume_sources?.pages).find(r=>r.provider==='gains'&&r.status==='available');
    const lifetime={volume:page?.values?.all?.value_usd,fees:financial.fees_all,revenue:financial.revenue_all};
    for(const k of activityFields)if(!activityValid(lifetime[k]))lifetime[k]=null;
    return {end,maps,periods,windows,allDays,lifetime};
}
function activityMoney(value){return activityValid(value)?`<span title="${esc('$'+String(value))}" data-sort-number="${esc(value)}">${esc(compact(value))}</span>`:'—';}
function activityCoverageCell(w){return activityMoney(w.total)+(w.complete?'':` <small class="sub">${w.observed?`Observed ${w.observed}/${w.days}d`:'Unavailable'}</small>`);}
function activityGrowthCell(w){return w.growth===null?'—':colored(signed(w.growth)+'%',w.growth);}
function activityLookback(s){return activityLookbackDays==='all'?s.allDays:Number(activityLookbackDays);}
function activityLookbackControl(){return `<div class="filters"><label for="activityLookbackDays">History lookback</label><select id="activityLookbackDays">${[['7','7 days'],['30','30 days'],['90','90 days'],['365','365 days'],['all','All retained days']].map(([v,l])=>`<option value="${v}"${v===activityLookbackDays?' selected':''}>${l}</option>`).join('')}</select></div>`;}
function activityPositionCounts(){
    const chains=activityCore.filter(c=>selectedChain==='all'||selectedChain===c),rows=arr(a().gns_distribution?.trader_staking);
    const expected=chains.length, scoped=chains.map(c=>{const rs=rows.filter(r=>r.chain===c);return rs.length===1?rs[0]:{};});
    const known=scoped.filter(r=>activityCount(r.open_position_count)&&r.open_positions_status!=='unavailable');
    const observed=known.length?known.reduce((n,r)=>n+r.open_position_count,0):null;
    const coverage=key=>{const valid=known.filter(r=>r[key]?.observed_rows===r.open_position_count&&activityCount(r[key]?.included_rows)&&r[key].included_rows<=r.open_position_count);return {included:valid.length?valid.reduce((n,r)=>n+r[key].included_rows,0):null,observed:valid.length?valid.reduce((n,r)=>n+r.open_position_count,0):null,chains:valid.length};};
    return {expected,known:known.length,observed,exposure:coverage('position_exposure'),pnl:coverage('open_pnl_estimate')};
}
function protocolActivitySections(stats=activityStatistics(data)){
    const n=currentNativeVolume(), positions=activityPositionCounts(), lookback=activityLookback(stats), avg=stats.windows(lookback), scope=selectedChain==='all'?'Four configured chains':'Selected network: '+chain(selectedChain);
    const ratio=(left,right,factor)=>left.complete&&right.complete&&right.total>0?left.total/right.total*factor:null;
    const pctCoverage=r=>r.observed>0?pct(r.included/r.observed*100):'—';
    const labels={volume:'Volume',fees:'Fees',revenue:'Revenue'};
    const positionDetail=r=>fmt(r.included,0)+' / '+fmt(r.observed,0)+' returned rows · '+r.chains+'/'+positions.expected+' networks';
    const core=panel('Protocol activity · fees, revenue and volume','Global financial totals; rolling official Gains API is separate from completed UTC-day OpenChainBench volume and DeFiLlama fees/revenue. Revenue is not verified holder distribution.',
        '<p class="sub">Global protocol totals · '+(stats.end===null?'Completed-day cutoff unavailable':'Completed UTC days through '+esc(new Date(stats.end-activityDayMs).toISOString().slice(0,10)))+'</p>'+
        kpis(kpi('Rolling 24h volume',compact(n.volume_usd),n.covered_chains+'/4 chains · '+(n.live?'Direct Gains API':'Hourly snapshot')),kpi('Reported activity · 24h',fmt(n.trades,0),'Gains API · not unique traders'),kpi('7D volume',compact(stats.periods[1].values.volume.complete?stats.periods[1].values.volume.total:null),'OpenChainBench'),kpi('7D fees',compact(stats.periods[1].values.fees.complete?stats.periods[1].values.fees.total:null),'DeFiLlama'),kpi('7D revenue',compact(stats.periods[1].values.revenue.complete?stats.periods[1].values.revenue.total:null),'DeFiLlama'),kpi('Volume / reported record',compact(safeRatio(n.volume_usd,n.trades)),'Rolling 24h')));
    const periodPanel=panel('Period totals & growth','Completed UTC days and provider-reported lifetime counters. Global protocol scope.',
        table(['Completed period','Volume','Δ volume','Fees','Δ fees','Revenue','Δ revenue'],stats.periods,r=>[esc(({1:'1 day',7:'7 days',30:'30 days',365:'365 days'})[r.days]),...activityFields.flatMap(k=>[activityCoverageCell(r.values[k]),activityGrowthCell(r.values[k])])])+
        '<p class="sub">Change versus preceding equal-length period, only when both windows are complete. Partial sums are explicitly labelled.</p>'+
        table(['Lifetime counters','Volume · Gains','Fees · DeFiLlama','Revenue · DeFiLlama'],[stats.lifetime],r=>['Reported lifetime',...activityFields.map(k=>activityMoney(r[k]))]));
    const efficiencyPanel=panel('Average activity & fee efficiency','Observed-day averages and comparable-window efficiency; global protocol scope.',activityLookbackControl()+
        table(['Metric','Days observed','Daily avg','7D equiv.','30D equiv.','365D equiv.'],activityFields,k=>[esc(labels[k]),esc(avg[k].observed+' / '+lookback),...[1,7,30,365].map(d=>activityMoney(avg[k].average===null?null:avg[k].average*d))])+
        '<p class="sub">Averages use observed days only; longer equivalents are arithmetic rates, not actual period totals or forecasts.</p>'+
        kpis(kpi('Fees / $1M volume',compact(ratio(avg.fees,avg.volume,1e6)),'Cross-provider estimate'),kpi('Revenue / $1M volume',compact(ratio(avg.revenue,avg.volume,1e6)),'Cross-provider estimate'),kpi('Fee rate',ratio(avg.fees,avg.volume,10000)===null?'—':fmt(ratio(avg.fees,avg.volume,10000),3)+' bps','Cross-provider estimate'),kpi('Revenue / fees',pct(ratio(avg.revenue,avg.fees,100)),'DeFiLlama'))+
        '<p class="sub">Efficiency requires complete matching UTC windows; volume and fee provider definitions may differ.</p>');
    const chainPanel=panel('Activity by network','Rolling 24h volume and counts, plus completed 7D fees/revenue. Network selection does not change global totals.',table(['Network','Rolling 24h volume','Reported records','Volume source UTC','7D fees','7D revenue'],filtered(data.chains),c=>{const rows=arr(a().native_volume).filter(r=>r.chain===c.chain&&r.window==='24h'),r=n.live?n.rows.find(x=>x.chain===c.chain):rows.length===1?rows[0]:{},t=num(r?.updated_at_raw),age=t===null?Infinity:(n.live?Date.now():Date.parse(data.observed_at))-(t>=1e12?t:t*1000),ok=age>=-300000&&age<=7200000,f=arr(a().fee_flows_by_chain).find(r=>r.chain===c.chain);return [esc(chain(c.chain)),activityMoney(ok?r.volume_usd:null),fmt(ok?r.trades:null,0),ok?esc(dt(new Date(t>=1e12?t:t*1000).toISOString())):'—',activityMoney(f?.fees_7d),activityMoney(f?.revenue_7d)];}));
    const positionPanel=panel('Open positions','Backend-returned rows, not a complete global position census. Exposure validation and price-mark coverage are different measures.',kpis(kpi('Returned positions',fmt(positions.observed,0),scope+' · '+positions.known+'/'+positions.expected+' networks'),kpi('Validated exposure rows',pctCoverage(positions.exposure),positionDetail(positions.exposure)))+pnlCoverageDetails(pnlCoverageSummary()));
    return {core,periodPanel,efficiencyPanel,chainPanel,positionPanel};
}
function reconciledActivityPanel(){
    const rows=filtered(arr(a().granular_volume?.chains)), verified=rows.filter(r=>['count_reconciled','empty_reconciled'].includes(r.activity?.status)&&activityCount(r.activity.activity_records));
    const byAction=verified.flatMap(r=>Object.entries(r.activity.action_counts||{}).filter(([,n])=>activityCount(n)).map(([action,count])=>({chain:r.chain,action,count})));
    const byClass=verified.flatMap(r=>arr(r.activity.classes).map(x=>({...x,chain:r.chain}))), byPair=verified.flatMap(r=>arr(r.activity.rows).map(x=>({...x,chain:r.chain}))).sort((a,b)=>b.activity_records-a.activity_records);
    const count=verified.length?verified.reduce((s,r)=>s+r.activity.activity_records,0):null;
    const actions={opened:'Open',closed:'Close',liquidated:'Liquidation',size_increase:'Increase',size_decrease:'Decrease',leverage_update:'Leverage update',pnl_realized:'PnL realized',other_action:'Other action'};
    return panel('Reconciled trading activity · rolling 72h','Monitor v0.6.96+ count reconciliation. Activity records include position updates and are not unique trades or USD volume. Unique address counts are per network and never summed across networks.',
        kpis(kpi('Verified activity records',fmt(count,0),verified.length+'/'+rows.length+' returned network datasets reconciled'))+
        table(['Network','Activity records','Unique observed addresses','Registry-matched records','Status'],rows,r=>{const ok=verified.includes(r);return [esc(chain(r.chain)),fmt(ok?r.activity.activity_records:null,0),fmt(ok?r.activity.unique_observed_addresses:null,0),fmt(ok?r.activity.registry_matched_records:null,0),esc(r.activity?.status||'Not collected')];})+
        (verified.length?table(['Network','Action','Records'],byAction,r=>[esc(chain(r.chain)),esc(actions[r.action]||r.action.replaceAll('_',' ')),fmt(r.count,0)])+table(['Network','Asset class','Records'],byClass,r=>[esc(chain(r.chain)),esc(r.asset_class),fmt(r.activity_records,0)])+`<details class="holdings-detail"><summary>Market activity counts (${byPair.length} rows)</summary>${table(['Network','Market','Asset class','Records'],byPair,r=>[esc(chain(r.chain)),esc(r.pair),esc(r.asset_class),fmt(r.activity_records,0)])}</details>`:callout('No count-reconciled activity in this snapshot. Update Monitor and publish new metrics.')));
}
function activityHistoryPanel(stats){
    const w=stats.windows(activityLookback(stats));return panel('Protocol activity history','Completed UTC days, global protocol scope. Missing observations are gaps, never zero. The history lookback controls these volume, fee and revenue charts; P&L series retain 30 completed days.',chartGroup(chart('Daily volume · OpenChainBench',w.volume.rows,'value'),chart('Daily fees · DeFiLlama',w.fees.rows,'value'),chart('Daily revenue · DeFiLlama',w.revenue.rows,'value')));
}
// Compare like-for-like provider windows. This is arithmetic reconciliation,
// not an independent event-level verification of fees or revenue.
function revenueReconciliation(metrics,stats=activityStatistics(metrics)){
    const ag=metrics.aggregates||{}, financial=arr(metrics.financials).find(r=>r.protocol==='gains-network')||{};
    const periods=stats.periods.flatMap(p=>['fees','revenue'].map(field=>{
        const w=p.values[field], key=field+'_'+p.days+'d', reported=activityValid(financial[key])?financial[key]:null;
        return {days:p.days,field,observed:w.observed,subtotal:w.total,reported,delta:w.complete&&reported!==null?w.total-reported:null};
    }));
    const chains=arr(ag.fee_flows_by_chain), core=activityCore.map(c=>{const rs=chains.filter(r=>r.chain===c);return rs.length===1?rs[0]:{chain:c};});
    const byChain=['fees','revenue'].map(field=>{const k=field+'_7d',known=core.filter(r=>activityValid(r[k])),total=known.length?known.reduce((n,r)=>n+r[k],0):null,reported=activityValid(financial[k])?financial[k]:null;return {field,known:known.length,total,reported,delta:known.length===core.length&&reported!==null?total-reported:null};});
    const evidence=arr(ag.vault_reward_counters),pending=arr(metrics.governance_fees);
    const observedSum=(rows,key)=>{const known=rows.filter(r=>typeof r[key]==='number'&&Number.isFinite(r[key]));return {known:known.length,expected:rows.length,total:known.length?known.reduce((n,r)=>n+r[key],0):null};};
    const days=stats.windows(7), dates=[...new Set(['fees','revenue','volume'].flatMap(k=>days[k].rows.map(r=>r.day)))].sort();
    const daily=dates.map(day=>Object.fromEntries([['day',day],...['fees','revenue','volume'].map(k=>[k,days[k].rows.find(r=>r.day===day)?.value??null])]));
    return {periods,byChain,chains,daily,evidence,pending:observedSum(pending,'usd'),accrual:observedSum(evidence,'implied_gov_accrual_current_mark_usd'),reward:observedSum(evidence,'reward_delta_current_mark_usd')};
}
function revenueReconciliationPanel(stats){
    const r=revenueReconciliation(data,stats), label=k=>k==='fees'?'Fees':'Revenue', difference=v=>v===null?'—':usd(v), coverage=x=>x.known+'/'+x.expected+' observed rows';
    return panel('Revenue reconciliation','Provider totals are checked against retained completed UTC days. Agreement is not independent proof of event completeness.',
        revenueReliabilityPanel(gains())+'<p class="sub">DeFiLlama revenue is source-defined, not treasury cash, net earnings or verified holder distributions. '+link('https://defillama.com/protocol/gains-network','Financial source')+'</p>'+
        table(['Period','Metric','Daily coverage','Observed subtotal','Published period','Difference'],r.periods,x=>[x.days+'D',label(x.field),x.observed+'/'+x.days,activityMoney(x.subtotal),activityMoney(x.reported),difference(x.delta)])+
        '<p class="sub">Differences are available only for complete matching daily windows. Missing days are not zero; partial subtotals are not complete totals.</p>'+
        table(['7D chain reconciliation','Configured chains','Four-chain subtotal','Global provider total','Difference'],r.byChain,x=>[label(x.field),x.known+'/4',activityMoney(x.total),activityMoney(x.reported),difference(x.delta)])+
        '<p class="sub">Four-chain subtotal excludes ApeChain. A difference may reflect scope or rounding; no missing chain is assumed zero.</p>'+
        table(['UTC day','Volume · OCB','Fees','Revenue','Fees / $1M volume','Revenue / $1M volume'],r.daily,x=>[esc(x.day),activityMoney(x.volume),activityMoney(x.fees),activityMoney(x.revenue),activityMoney(safeRatio(x.fees,x.volume,1e6)),activityMoney(safeRatio(x.revenue,x.volume,1e6))])+
        '<p class="sub">Cross-provider fee efficiency is diagnostic only; volume and fee definitions may differ.</p>'+
        kpis(kpi('Pending governance fees',compact(r.pending.total),coverage(r.pending)+' · current balance'),kpi('Implied governance accrual',compact(r.accrual.total),coverage(r.accrual)+' · snapshot interval'),kpi('Vault reward increase',compact(r.reward.total),coverage(r.reward)+' · snapshot interval'))+
        table(['Network','Vault','From UTC','To UTC','Implied governance accrual','Vault rewards'],r.evidence,x=>[esc(chain(x.chain)),esc(x.vault),esc(dt(x.from_utc)),esc(dt(x.to_utc)),usd(x.implied_gov_accrual_current_mark_usd),usd(x.reward_delta_current_mark_usd)])+
        '<p class="sub">Implied accrual = pending balance change + indexed claims, at current collateral marks; other adjustments not ruled out. Snapshot intervals and provider calendar windows are different. Do not add these amounts or treat them as independently verified protocol revenue.</p>');
}
function traderPnlPanel(overviewMode=false, selected=valuationPeriod, showLink=overviewMode){
    const d=a().trader_pnl_periods||{}, periods=d.schema===1?(overviewMode?d.calendar_periods:d.periods)||{}:{};
    const boundary=Math.floor(Date.parse(data.observed_at)/86400000)*86400;
    const keyForPeriod={'1d':'24h','7d':'7d','30d':'30d','365d':'365d',all:'all'};
    const keys=overviewMode?['24h','7d','30d','365d','all']:['24h','7d','30d'];
    const blocks=keys.map(key=>{
        const p=periods[key]||{}, n=num(p.expected_vaults), priced=num(p.priced_vaults), v=num(overviewMode?p.observed_counter_change_end_mark_usd:p.observed_counter_change_current_mark_usd);
        const duration={'24h':86400,'7d':604800,'30d':2592000,'365d':31536000}[key];
        const from=p.target_from_timestamp, all=key==='all', allAligned=p.scope==='earliest_common_recovered_boundary'&&Number.isSafeInteger(from)&&from>0&&from<boundary&&from%86400===0;
        const aligned=!overviewMode||(Number.isFinite(boundary)&&p.target_to_timestamp===boundary&&(all?allAligned:from===boundary-duration));
        const valid=aligned&&n!==null&&Number.isInteger(n)&&n>0&&priced!==null&&Number.isInteger(priced)&&priced>0&&priced<=n&&v!==null&&(!all||priced===n);
        const periodLabel=overviewMode?(all?'All recovered':overviewPeriodLabel(Object.keys(keyForPeriod).find(k=>keyForPeriod[k]===key))):key;
        const dates=overviewMode&&aligned?' · '+new Date(from*1000).toISOString().slice(0,10)+' to '+new Date((boundary-86400)*1000).toISOString().slice(0,10)+' UTC':'';
        const subtitle=valid?priced+'/'+n+' vaults priced · '+(priced===n?'configured scope':'partial subtotal')+dates:overviewMode?'Awaiting matching UTC boundary observations'+(aligned?dates:''):'Awaiting matching pinned observations';
        const card=kpi(periodLabel+' · vault counter change',valid?(v>0?'+':'')+compact(v):'—',subtitle,all?'Earliest common recovered UTC boundary; not lifetime.':'Signed counter change valued at the end observation; not after-fee trader profit.');
        return overviewMode&&key===keyForPeriod[selected]?card.replace('class="kpi','class="kpi overview-selected-period'):card;
    });
    return panel('Trader P&L · vault settlement proxy'+(overviewMode?' · '+overviewPeriodLabel(selected):''),'Actual net trader profit after fees is not yet verified. These blocks show changes in the signed vault totalClosedPnl counter, converted using '+(overviewMode?'end-observation':'current')+' collateral marks; not historical settlement USD or protocol revenue.',kpis(...blocks)+
        '<p class="sub">'+(overviewMode?'Completed UTC-day windows; All recovered starts at the earliest common recovered boundary, not protocol inception. Selected reporting period is outlined. Nearest pinned observations may differ from each boundary by up to 15 minutes.':'Global configured vault scope · rolling 24h / 7d / 30d relative to the snapshot.')+' Baseline tolerance 15 minutes; missing observations are not zero. Counter continuity between endpoints has not been independently verified.</p>'+ (showLink?'<p><a href="#trading/settlements">View per-vault P&amp;L breakdown →</a></p>':''));
}
// Detailed signed counter changes are intentionally separate from headline trader profit.
function traderPnlBreakdown(){
    const d=a().trader_pnl_periods||{}, periods=d.schema===1?d.periods||{}:{};
    const status={missing_current:'Missing current observation',missing_matching_baseline:'Missing matching baseline',conflicting_baseline:'Conflicting baseline',identity_changed:'Contract identity changed',counter_delta_observed:'Counter change observed'};
    return panel('Vault P&L counter breakdown','Signed counter movements, not verified net trader profit. USD uses current marks. Native quantities are not summed across collateral assets.', ['24h','7d','30d'].map(key=>{
        const p=periods[key]||{}, rows=arr(p.rows);
        return '<h3>'+esc(key)+'</h3>'+bars(rows.map(r=>[chain(r.chain)+' · '+r.vault,r.status==='counter_delta_observed'?r.current_mark_usd:null]),v=>num(v)===null?'—':(num(v)>0?'+':'')+compact(v))+
            researchDetails('trading/counter-'+key,'Vault evidence · '+key,table(['Vault','Native counter change','Current-mark USD','Elapsed hours','Status'],rows,r=>[esc(chain(r.chain)+' · '+r.vault),esc(r.status==='counter_delta_observed'?signed(r.delta_units):'—'),esc(r.status==='counter_delta_observed'?compact(r.current_mark_usd):'—'),esc(num(r.elapsed_seconds)===null?'—':fmt(num(r.elapsed_seconds)/3600)),esc(status[r.status]||'Unknown') ]));
    }).join(''));
}
// Calendar settlement view: one row per known vault, not repeated empty bar charts.
function settlementCalendarPanel(){
    const d=a().trader_pnl_periods||{},periods=d.schema===1?d.calendar_periods||{}:{},boundary=Math.floor(Date.parse(data.observed_at)/86400000)*86400;
    const keys=['24h','7d','30d','365d','all'],durations=[86400,604800,2592000,31536000],labels=['Day','Week','Month','Year','All recovered'];
    const valid=keys.map((key,i)=>{const p=periods[key],from=p?.target_from_timestamp;return p&&Number.isFinite(boundary)&&p.target_to_timestamp===boundary&&(i<4?from===boundary-durations[i]:p.scope==='earliest_common_recovered_boundary'&&Number.isSafeInteger(from)&&from>0&&from<boundary&&from%86400===0)?p:null;});
    const rows=new Map(),identity=r=>r.chain+'/'+r.vault+'/'+String(r.asset||'').toLowerCase();
    // Published vault registry establishes the display universe even when all periods are missing.
    for(const v of arr(data.vaults)){const asset=String(v.asset||'').split('/').pop();const r={chain:v.chain,vault:v.vault,asset};rows.set(identity(r),{...r,values:Array(5).fill(null),evidence:Array(5).fill(null)});}
    valid.forEach((p,i)=>{const seen=new Set();for(const r of arr(p?.rows)){if(!r?.chain||!r.vault)continue;const k=identity(r);if(!rows.has(k))rows.set(k,{chain:r.chain,vault:r.vault,asset:r.asset,values:Array(5).fill(null),evidence:Array(5).fill(null)});const row=rows.get(k);if(seen.has(k)){row.values[i]=null;row.evidence[i]={status:'conflicting observations'};continue;}seen.add(k);row.evidence[i]=r;row.values[i]=r.status==='counter_delta_observed'?num(r.end_mark_usd):null;}});
    const selected=Math.max(0,['1d','7d','30d','365d','all'].indexOf(valuationPeriod)),list=[...rows.values()].sort((a,b)=>((b.values[selected]===null?-1:Math.abs(b.values[selected]))-(a.values[selected]===null?-1:Math.abs(a.values[selected])))||a.chain.localeCompare(b.chain)||a.vault.localeCompare(b.vault)),max=Math.max(0,...list.map(r=>Math.abs(r.values[selected]??0)));
    const money=v=>v===null?'—':positionSignedCell(v,compact);
    return panel('Vault settlement comparison','Signed changes in totalClosedPnl, valued at end-boundary collateral marks. Not verified net trader profit. All recovered uses common recovered history, not protocol inception.',
        '<p class="sub">Completed UTC periods · All configured networks · Select a reporting period to highlight its signed P&amp;L. Missing baselines remain unavailable.</p>'+selector('valuationPeriod',periodOptions,valuationPeriod)+
        table(['Vault',...labels],list,r=>[esc(chain(r.chain)+' / '+r.vault),...r.values.map((v,i)=>i===selected?pnlNetBar(v,max):money(v))])+ '<p class="sub">Negative = trader loss on the counter proxy; positive = trader gain. Zero is observed, dash is missing. Periods overlap; do not sum them.</p>'+
        researchDetails('trading/calendar-counter-evidence','Selected period · vault evidence',()=>table(['Vault','Native counter change','End-mark USD','Elapsed hours','Status'],list,r=>{const e=r.evidence[selected];return [esc(chain(r.chain)+' / '+r.vault),esc(e?.status==='counter_delta_observed'?signed(e.delta_units):'—'),money(r.values[selected]),esc(num(e?.elapsed_seconds)===null?'—':fmt(num(e.elapsed_seconds)/3600)),esc(e?.status?.replaceAll('_',' ')||'Missing matching boundary')];})));
}
function traderRealizedPnlHistorySeries(days=30){
    const history=a().trader_pnl_periods?.daily_history;
    if(history?.schema!==1)return null;
    const observed=Date.parse(a().trader_pnl_periods?.observed_at||data.observed_at), boundary=Math.floor(observed/86400000)*86400000;
    if(!Number.isFinite(boundary)||!Number.isSafeInteger(days)||days<=0)return {rows:[],fullDays:0};
    const dates=new Map(), count=n=>Number.isSafeInteger(n)&&n>=0;
    for(const r of arr(history.rows)){
        const day=activityDay(r?.day);
        if(day===null||day<boundary-days*86400000||day>=boundary)continue;
        if(dates.has(day)){dates.set(day,null);continue;}
        dates.set(day,r);
    }
    const rows=[];
    for(let i=days;i>=1;i--){
        const date=boundary-i*86400000,r=dates.get(date),day=new Date(date).toISOString().slice(0,10);
        const valid=r&&count(r.expected_vaults)&&count(r.observed_vaults)&&count(r.priced_vaults)&&r.priced_vaults<=r.observed_vaults&&r.observed_vaults<=r.expected_vaults&&r.expected_vaults>0;
        const full=valid&&r.priced_vaults===r.expected_vaults&&riskNumber(r.configured_scope_counter_change_end_mark_usd)!==null&&riskNumber(r.configured_scope_counter_change_end_mark_usd)===riskNumber(r.observed_counter_change_end_mark_usd);
        rows.push({day,value:full?riskNumber(r.configured_scope_counter_change_end_mark_usd):null,partialValue:valid&&r.priced_vaults>0&&r.priced_vaults<r.expected_vaults&&r.configured_scope_counter_change_end_mark_usd===null?riskNumber(r.observed_counter_change_end_mark_usd):null,coverage:valid?r.priced_vaults/r.expected_vaults*100:null, expected:valid?r.expected_vaults:null, observed:valid?r.observed_vaults:null, priced:valid?r.priced_vaults:null, statusCounts:valid?r.status_counts:null});
    }
    return {rows,fullDays:rows.filter(r=>r.value!==null).length};
}
function traderRealizedPnlHistoryPreviewPanel(context='overview'){
    const history=traderRealizedPnlHistorySeries(30), scope=context==='trading'?'Global history · all configured vaults. Chain selection does not apply.':'Global history · all configured vaults.';
    if(!history)return panel('Recent trader realized P&L history','Last 30 completed UTC days · signed vault-counter settlement proxy, not verified net trader profit.','<p class="sub">Historical trader settlement data unavailable. Update Monitor and republish.</p>');
    const latest=[...history.rows].reverse().find(r=>r.value!==null);
    const latestLabel=latest?latest.day+' UTC · '+(latest.value>0?'+':'')+compact(latest.value):'Awaiting complete daily pricing';
    return panel('Recent trader realized P&L history','Last 30 completed UTC days · signed vault-counter settlement proxy, not verified net trader profit.',
        (context==='overview'?'<p class="overview-basis">Fixed 30 completed UTC days · independent of reporting period</p>':'')+kpis(kpi('Days with all configured vaults priced',fmt(history.fullDays,0)+' / 30',scope),kpi('Latest fully priced day',latestLabel,latest?'Configured vault scope · end-observation marks':'No complete days; partial subtotals shown separately'))+
        signedDailyFlowChart('Daily trader realized P&L proxy · configured vault scope',history.rows)+
        '<p class="sub">This uses changes in the signed vault totalClosedPnl counter with end-of-day collateral marks. Missing days remain gaps; outlined bars are partial vault subtotals, not protocol totals. <a href="#trading/history">Full history and coverage →</a></p>');
}
function traderDailyStatusLabel(r){
    if(r.expected===null)return 'No valid daily row';
    if(r.value!==null)return 'All configured vaults priced';
    const labels={missing_current:'Missing current',missing_calendar_endpoint:'Missing end observation',missing_matching_baseline:'Missing baseline',conflicting_endpoint:'Conflicting endpoint',conflicting_baseline:'Conflicting baseline',identity_changed:'Identity changed',counter_delta_unpriced:'Missing USD mark'};
    const counts=r.statusCounts;
    if(!counts||typeof counts!=='object'||Array.isArray(counts)||Object.values(counts).some(n=>!Number.isSafeInteger(n)||n<0)||Object.values(counts).reduce((a,b)=>a+b,0)!==r.expected)return 'Detailed reasons unavailable';
    return Object.entries(counts).filter(([k,n])=>n>0&&k!=='counter_delta_priced').map(([k,n])=>(labels[k]||'Other evidence gap')+' · '+n).join('; ')||'Detailed reasons unavailable';
}
function dailyTraderCounterPanel(){
    const history=traderRealizedPnlHistorySeries(30);
    if(!history)return panel('Daily vault PnL counter history','Completed UTC days · not verified net trader profit.','<p class="sub">Historical counter data unavailable. Update Monitor and republish.</p>');
    return panel('Daily vault PnL counter history','Last 30 completed UTC days · end-observation USD marks · not verified net trader profit.',
        kpis(kpi('Days with all configured vaults priced',fmt(history.fullDays,0)+' / 30','Not an independent settlement census'))+
        signedDailyFlowChart('Daily counter change · configured vault scope',history.rows)+chartGroup(chart('Daily priced vault coverage',history.rows,'coverage',pct,null,86400000,false,100))+
        researchDetails('trading/daily-settlement-evidence','Daily settlement coverage',()=>table(['UTC day','Vaults observed','Vaults priced','Full-scope counter change','Partial subtotal','Missing evidence'],[...history.rows].reverse(),r=>[esc(r.day),r.expected===null?'—':fmt(r.observed,0)+' / '+fmt(r.expected,0),r.expected===null?'—':fmt(r.priced,0)+' / '+fmt(r.expected,0),r.value===null?'—':colored(usd(r.value),r.value),r.partialValue===null?'—':colored(usd(r.partialValue),r.partialValue),esc(traderDailyStatusLabel(r))]))+
        '<p class="sub">Target UTC boundaries use observations within 15 minutes. Outlined bars are partial vault subtotals, not full totals. Vault scope is the current configured set; counter changes are not fee-adjusted trader profit.</p>');
}
function dailyOpenPnlPanel(){
    const history=a().trader_pnl_periods?.open_history;
    if(history?.schema!==1)return panel('Historical open trader P&L','Gross unrealized price-move observations, not net realized profit.','<p class="sub">Historical open P&L unavailable. Update Monitor and republish.</p>');
    const boundary=Math.floor(Date.parse(data.observed_at)/86400000)*86400000, days=new Map();
    for(const r of arr(history.rows)){
        const day=activityDay(r?.day);
        if(day===null||!Number.isFinite(boundary)||day<boundary-30*86400000||day>=boundary)continue;
        days.set(day,days.has(day)?null:r);
    }
    const rows=[], count=n=>Number.isSafeInteger(n)&&n>=0;
    for(let i=30;i>=1&&Number.isFinite(boundary);i--){
        const date=boundary-i*86400000,r=days.get(date),day=new Date(date).toISOString().slice(0,10),t=Date.parse(r?.observed_at);
        const valid=r&&r.expected_chains===4&&count(r.observed_chains)&&r.observed_chains>0&&r.observed_chains<=4&&count(r.returned_positions)&&count(r.priced_positions)&&r.priced_positions<=r.returned_positions&&Number.isFinite(t)&&t>=date&&t<date+86400000;
        const full=valid&&r.observed_chains===4&&r.priced_positions===r.returned_positions&&riskNumber(r.gross_all_returned_usd)!==null&&riskNumber(r.gross_all_returned_usd)===riskNumber(r.gross_priced_subset_usd)&&(r.returned_positions!==0||riskNumber(r.gross_all_returned_usd)===0);
        rows.push({day,value:full?riskNumber(r.gross_all_returned_usd):null,coverage:valid&&r.observed_chains===4&&r.returned_positions>0?100*r.priced_positions/r.returned_positions:valid&&r.observed_chains===4&&r.returned_positions===0?100:null});
    }
    const n=rows.filter(r=>r.value!==null).length;
    return panel('Historical open trader P&L','Last 30 completed UTC days · gross outstanding exposure at the latest valid daily collection, not a period flow or net profit.',
        kpis(kpi('Days with all returned positions priced',fmt(n,0)+' / 30','Four monitored networks · not an on-chain census'))+
        chartGroup(chart('Gross open P&L · all returned positions',rows,'value'),chart('Daily position price coverage',rows,'coverage',pct,null,86400000,false,100))+
        '<p class="sub">Missing or partial observations remain gaps in the financial chart. Position-price coverage is shown only when all four networks are observed. Open P&L is a stock and must not be summed across dates.</p>');
}
let tradingView='overview';
const tradingViews=[['overview','Overview'],['open-pnl','Open P&L'],['settlements','Settlements'],['positions','Positions'],['financials','Volume & fees'],['history','History'],['coverage','Data coverage']];
function tradingExposureSummary(showLink=false,d=pnlCoverageSummary()){
    const gross=d.priced>0&&d.rows.every(r=>r.priced!==null&&(r.priced===0||Number.isFinite(r.gross)))?d.rows.reduce((n,r)=>n+(r.priced===0?0:r.gross),0):null;
    return panel('Current trader exposure','Current returned positions · gross estimates before fees and realized adjustments; not a complete on-chain census.',
        kpis(kpi('Open positions',fmt(d.returned,0),'Returned positions'),kpi('Nominal exposure',compact(d.exposure),'Validated returned-position sizes'),kpi('Gross open P&L · priced subset',gross===null?'—':(gross>0?'+':'')+compact(gross),'Before fees and realized adjustments','',gross),...(showLink?[kpi('Net open P&L','—','Not verified')]:[]),kpi('Position price coverage',pct(d.countPct),fmt(d.priced,0)+' / '+fmt(d.returned,0)+' positions'),kpi('Nominal exposure coverage',pct(d.exposurePct),compact(d.pricedExposure)+' / '+compact(d.exposure)))+
        (showLink?'<p><a href="#trading/open-pnl'+(selectedChain!=='all'?'?chain='+encodeURIComponent(selectedChain):'')+'">Open P&amp;L breakdown →</a></p>':''));
}
// Curated historical announcements; advertised prize pools are not verified spend.
// Source-backed contest announcements and retrospective observations, not live API data.
const contestListing='https://gains.trade/contests';
const contestDecemberReport='https://gov.gains.trade/t/oc-investment-december-contest/207/2';
const contestOctoberReport='https://gov.gains.trade/t/oc-investment-december-contest/207';
const contestArchive=[
    {name:'BuerTrades',network:'Arbitrum',prize:'$3,000',type:'Community',start:'2026-11-10',end:'2026-12-10',source:'https://gains.trade/contests/view?id=buertrades',rules:'Members only; PnL $1,200 / time-weighted volume $1,800'},
    {name:'Cryptomist',network:'Arbitrum',prize:'$3,000',type:'Community',start:'2026-10-30',end:'2026-11-30'},
    {name:'Cajetan Academy',network:'Arbitrum',prize:'$3,000',type:'Community',start:'2026-10-29',end:'2026-11-30'},
    {name:'Atlas Capital',network:'Arbitrum',prize:'$3,000',type:'Community',start:'2026-10-15',end:'2026-11-30'},
    {name:'Naughty or Nice',network:'Arbitrum',prize:'300K+ USDC',reportedPool:'$320,000',type:'Hybrid',start:'2025-12-03',end:'2025-12-24',ended:true,source:contestDecemberReport,rules:'USDC; $130K PnL (50 ranks), $190K time-weighted volume (300 ranks)'},
    {name:'Trick or Trade',network:'Arbitrum',prize:'400K+ USDC',type:'Hybrid',start:'2025-10-22',end:'2025-11-19',ended:true,source:'https://chainwire.org/2025/10/17/gtrade-launches-trick-or-trade-halloween-trading-contest-on-arbitrum-with-400000-in-rewards/',rules:'$200K PnL / $200K volume announced'},
    {name:'500x Tradeathon',network:'—',prize:'$20,000',type:'Two rounds',source:'https://medium.com/gains-network/the-500x-tradeathon-20-000-in-prizes-two-rounds-7a30e88f1d0a',rules:'Announced September 2025; separate round leaderboards'},
    {name:'GNS',network:'Arbitrum',prize:'10K GNS',type:'Classic',start:'2025-04-08',end:'2025-04-18',ended:true,source:'https://medium.com/gains-network/the-first-gns-trading-contest-is-here-10-000-gns-in-prizes-055cd1944957',rules:'GNS collateral via gGNS'},
    {name:'BtcUSD',network:'Base',prize:'10K BtcUSD',type:'DEGEN ROYALE',ended:true},
    {name:'SPX',network:'Base',prize:'16K SPX',type:'Classic',ended:true},
    {name:'ALPH',network:'Arbitrum',prize:'$10K in ALPH',type:'Classic',ended:true},
    {name:'HIPPO',network:'Arbitrum',prize:'2.75M HIPPO',type:'Classic',ended:true},
    {name:'APU',network:'Base',prize:'11.5M APU',type:'Classic',ended:true}
];
function contestScheduleStatus(r,day){
    if(r.ended)return 'Ended (reported)';
    if(!r.start||!r.end)return 'Dates unverified';
    if(day<r.start)return 'Scheduled (listed dates)';
    if(day>r.end)return 'Past end date';
    if(day===r.end)return 'Scheduled end day';
    return 'Within listed dates';
}
function contestPanel(){
    const day=new Date().toISOString().slice(0,10),current=contestArchive.filter(r=>!r.ended&&r.end&&r.end>=day),past=contestArchive.filter(r=>!current.includes(r));
    const contestTable=rows=>table(['Contest','Network (listed)','Type','Start date','End date','Advertised prize pool','Reported final pool','Schedule status','Rules / eligibility','Source'],rows,r=>[esc(r.name),esc(r.network),esc(r.type),esc(r.start||'—'),esc(r.end||'—'),esc(r.prize),esc(r.reportedPool||'—'),esc(contestScheduleStatus(r,day)),esc(r.rules||'—'),link(r.source||contestListing,'Source')]);
    const outcomes=[
        ['Funding / pool','$400K announced; protocol funds','$320K reported; $300K OC + $20K governance fund'],
        ['Volume comparison','2.2× total; 2.75× core vs preceding 30 days','~1.5× average daily total vs October contest; core declined'],
        ['Fee comparison','2× vs preceding period','Average daily fees broadly unchanged vs October contest'],
        ['Reported fee ROI','~1:1; ~1.2× excluding excess marketing','—'],
        ['Vault P&L','+$130K total; +$260K core','−$23K total; +$250K core'],
        ['GNS burned','750K+','251,201'],
        ['Returning traders','—','~50% of prior participants; 22/30 top traders returned'],
        ['Returning trader volume share','—','~60%'],
        ['Independently verified payouts','—','—']
    ];
    return panel('Trading contests','Source-backed contest schedule and historical results. Advertised rewards are not actual protocol expenses.',
        '<p>'+link(contestListing,'Official contests & leaderboards ↗')+' · '+link('https://gains.trade/contests/view?id=buertrades','BuerTrades contest details ↗')+'</p>'+callout('Live contest status, new competitions, participants, payouts and attributable trading volume are not yet indexed. The schedule uses published dates, not a live feed. Source review: 2026-12-10.')+
        '<h3>Current and upcoming · listed dates</h3>'+(current.length?contestTable(current):'<p class="sub">No known contest within its listed dates. Check the official page for new contests.</p>')+
        '<h3>Historical contest performance</h3><p class="sub">Team-reported results, not independently reconciled. The two volume and fee comparisons have different baselines; vault P&L uses the vault perspective.</p>'+table(['Metric','Trick or Trade · Oct–Nov 2025','Naughty or Nice · Dec 2025'],outcomes,r=>r.map(esc))+'<p>'+link(contestOctoberReport,'October retrospective summary')+' · '+link(contestDecemberReport,'December retrospective')+'</p>'+
        '<h3>Historical contest archive</h3><p class="sub">Known competitions and announcements, not a complete historical index. Missing dates and results remain unavailable.</p>'+contestTable(past)+'<p class="sub">No aggregation across unlike reward tokens. No prize amounts deducted from revenue without verified payment evidence.</p>');
}
function trading(view=tradingView){
    if(!tradingViews.some(([k])=>k===view))view='overview';
    const heading=head('Trading activity','gTrade protocol activity, trader P&L, exposure and historical data.')+sectionTabs('trading-view',view,tradingViews);
    const scoped=()=>'<div class="trading-scope">'+chooseChain()+'<p class="sub">Network selection applies to current positions and network activity. Global financial totals and historical activity remain global.</p></div>';
    if(view==='settlements')return heading+traderPnlPanel(true,valuationPeriod,false)+settlementCalendarPanel()+researchDetails('trading/rolling-settlements','Rolling 24h / 7d / 30d evidence',()=>traderPnlPanel()+traderPnlBreakdown());
    if(view==='positions')return heading+scoped()+positionRiskPanel();
    if(view==='open-pnl'){const d=pnlCoverageSummary();return heading+scoped()+tradingExposureSummary(false,d)+pnlSidePanel()+pnlCollateralPanel()+pnlPricingGapsPanel(d)+researchDetails('trading/pnl-breakdown','Detailed open PnL by vault, market and ranked positions',()=>openPnlPanel(filtered(data.chains)));}
    if(view==='history')return heading+'<p class="sub">Global history · all monitored networks. P&amp;L series cover 30 completed UTC days.</p>'+activityLookbackControl()+activityHistoryPanel(activityStatistics(data))+dailyTraderCounterPanel()+dailyOpenPnlPanel();
    const stats=activityStatistics(data), p=protocolActivitySections(stats);
    if(view==='financials')return heading+p.core+scoped()+p.periodPanel+p.efficiencyPanel+p.chainPanel+dailyPairVolumePanel()+nativeGranularVolume()+reconciledActivityPanel();
    if(view==='coverage')return heading+scoped()+p.positionPanel+openPositionCoverage()+revenueReconciliationPanel(stats)+researchDetails('trading/volume-evidence','Volume sources & reconciliation',()=>volumeEvidence());
    return heading+p.core+traderPnlPanel(true,valuationPeriod,false)+'<p><a href="#timelocks/contests">Trading contests →</a> · <a href="#trading/settlements">Vault settlement comparison →</a></p>'+traderRealizedPnlHistoryPreviewPanel('trading')+scoped()+tradingExposureSummary(true);
}
// Overview owns the combined identified-holdings trend. Detail tabs retain balances and evidence.
function overviewHoldingsHistory(p=valuationPeriod){
    const d=a().gns_distribution||{}, held=d.identified_holdings||{}, history=arr(d.history), totals=arr(d.totals).filter(r=>r.scope==='four_chains'), observed=d.observed_at||data.observed_at;
    const metrics=[['identified_holdings','Total identified GNS holdings'],['staking','Official staked GNS'],['legacy_staking','Legacy staking'],['vault','GNS backing gGNS'],['cex','CEX wallets'],['dex','DEX pools'],['lending','Lending markets']];
    const current=k=>k==='identified_holdings'?held:totals.find(r=>r.category===k)||{};
    const selected=metrics.find(([k])=>k===distributionHistoryChoice)||metrics[0], [key,label]=selected, cur=current(key), unit=distributionHistoryUnit==='usd'?'usd':'gns';
    const end=Date.parse(String(observed).slice(0,10)), stamp=Date.parse(observed), days=overviewPeriodDays(p), cutoff=days?end-days*86400000:-Infinity;
    const pointValue=r=>{const q=num(r.totals?.[key]?.gns), price=num(r.price_usd)??num(arr(a().daily_history?.stocks).find(x=>x.observed_at===r.observed_at)?.gns_price_usd);return unit==='usd'?(q!==null&&price!==null&&price>0?q*price:null):q;};
    const complete=!!cur.coverage_key&&(key!=='identified_holdings'||held.complete_identified===true);
    const daily=new Map();
    if(complete)for(const r of history){const t=Date.parse(r.day), at=Date.parse(r.observed_at), v=pointValue(r);if(r.totals?.[key]?.coverage_key!==cur.coverage_key||!Number.isFinite(t)||!Number.isFinite(at)||t<cutoff||t>end||at>stamp||v===null||v<0)continue;const old=daily.get(r.day);if(!old||at>=Date.parse(old.observed_at))daily.set(r.day,r);}
    const comparable=[...daily.values()].sort((a,b)=>a.day.localeCompare(b.day));
    const chartTitle=label+' history ('+(unit==='usd'?'USD':'GNS')+')';
    const trend=comparable.length>=2?chart(chartTitle,comparable,pointValue,unit==='usd'?compact:fmt):`<p class="sub">${!complete?'Comparable trend unavailable: current address coverage is incomplete or unverified.':comparable.length+' comparable daily observation'+(comparable.length===1?'':'s')+'; at least two are required for a trend.'}</p>`;
    const coverage=r=>r.expected_count!=null?esc((r.read_count??'?')+' / '+r.expected_count):'—';
    return panel('GNS holdings history','Four core chains. Identified address balances, not total exchange reserves or transfer flows. History requires matching complete address sets and valid historical price marks for USD.',
        `<p class="overview-basis">Selected period: ${esc(overviewPeriodLabel(p))} · Current balances remain unchanged</p>`+kpis(tokenKpi('Total identified GNS holdings',held.gns,held.complete_identified===true?'All identified addresses read':num(held.gns)!==null?'Partial observed balance':'Not collected'),kpi('Address coverage',coverage(held),'Four core chains'))+
        table(['Category','Current GNS','Addresses read',overviewPeriodLabel(p)+' change %'],metrics,([k,l])=>{const r=current(k),ok=!!r.coverage_key&&(k!=='identified_holdings'||held.complete_identified===true),i=[1,7,30,365].indexOf(days),v=ok&&i>=0?custodyPercentChanges(history,'totals',k,r,observed)[i]:null;return [esc(l),vaultAmount(r.gns),coverage(r),v===null?'—':esc(signed(v)+'%')];})+
        `<div class="dashboard-filter-row">${selector('distributionHistoryChoice',metrics,key)}${selector('distributionHistoryUnit',[['gns','GNS'],['usd','USD']],unit)}</div><p class="sub">Reporting period: ${esc(overviewPeriodLabel(p))}${p==='all'?' · chart shows retained history; lifetime change not established':''}.</p>`+trend+`<p class="sub">Holdings snapshot: ${esc(dt(observed))} · <a href="#distribution">Staking, exchange wallets, pools &amp; lending details →</a></p>`);
}
function overviewTradingSummary(){
    const chains=arr(data.chains), d=pnlCoverageSummary(chains), n=currentNativeVolume();
    const valid=d.rows.length>0&&d.priced>0&&d.rows.every(r=>r.priced!==null&&(r.priced===0||Number.isFinite(r.gross)));
    const gross=valid?d.rows.reduce((sum,r)=>sum+(r.priced===0?0:r.gross),0):null;
    return panel('Trading activity','Gross price-move estimates are not net trader profit. Returned positions do not establish an on-chain census.','<p class="overview-basis">Current positions &amp; rolling 24h · independent of reporting period</p>'+kpis(kpi('24h trades',fmt(n.trades,0),n.covered_chains+'/4 chains'),kpi('Open positions',fmt(d.returned,0),'Returned positions · configured networks'),kpi('Gross open PnL · priced subset',Number.isFinite(gross)?compact(gross):'—','Before fees and realized adjustments'),kpi('Net trader open PnL','—','Not verified'),kpi('PnL price coverage',pct(d.countPct),fmt(d.priced,0)+' / '+fmt(d.returned,0)+' positions'))+'<p><a href="#trading">Open P&amp;L and collateral coverage →</a></p>');
}
// The compact publisher feed is eager; the full legacy NFT archive stays deferred.
function legacyConversionBanner(){
    const f=a().legacy_conversion_alerts;
    if(f?.schema!==1||f.status!=='observed_receipts'||Date.parse(f.observed_at)!==Date.parse(data.observed_at))return '';
    const recent=f.periods?.['1d']||{},week=f.periods?.['7d']||{};
    const kinds=[['gfarm2','GFARM2 → GNS'],['nft','NFT redemption']];
    const active=kinds.filter(([k])=>num(week[k]?.transactions)>0);
    if(!active.length)return '';
    const qty=v=>num(v)===null?'—':`<span title="${esc(v)}" data-sort-number="${esc(v)}">${esc(compactAmountLabel(v))}</span>`;
    const rows=arr(f.events).filter(r=>kinds.some(([k])=>k===r.kind)&&['polygon','arbitrum'].includes(r.chain)&&num(r.minted_gns)>0&&Date.parse(r.observed_at)>Date.parse(f.from_utc)&&Date.parse(r.observed_at)<=Date.parse(f.observed_at));
    const counts=active.map(([k,label])=>{const w=week[k],d=recent[k];return `<p><strong>${esc(label)}</strong> · ${k==='nft'?qty(w.nft_count)+' NFTs':qty(w.gfarm2)+' GFARM2'} · ${qty(w.minted_gns)} GNS minted · ${fmt(w.transactions,0)} verified transactions (7d)${num(d?.transactions)>0?' · <strong>'+qty(d.minted_gns)+' GNS in the last 24h</strong>':''}</p>`;}).join('');
    return `<section class="callout legacy-conversion-alert" aria-label="Legacy conversions"><strong>Legacy conversion activity · last 7 days</strong>${counts}${num(week.total_minted_gns)>0?`<p><strong>Total verified issuance (7d): ${qty(week.total_minted_gns)} GNS</strong></p>`:''}<p class="sub">Relative to ${esc(dt(f.observed_at))}. Verified receipts only; coverage incomplete and manual conversions not established. Historical backfill dates do not trigger this alert. Already included in token supply.</p>${rows.length?`<details class="holdings-detail" data-pref="overview/legacy-conversions"><summary>Conversion transactions</summary>${table(['Time (UTC)','Network','Conversion','NFTs','GFARM2','GNS minted','Transaction'],rows,r=>[esc(dt(r.observed_at)),esc(chain(r.chain)),esc(r.kind==='nft'?'NFT redemption':'GFARM2 → GNS'),qty(r.nft_count),qty(r.gfarm2),qty(r.minted_gns),txLink(r.chain,r.tx)])}${num(f.omitted)>0?`<p class="sub">${fmt(f.omitted,0)} older recent transactions omitted from this compact feed.</p>`:''}</details>`:''}<p><a href="#supply" data-legacy-conversions-open="1">Open legacy supply details →</a></p></section>`;
}
// Overview period selection is shared by all comparable period-dependent widgets.
function overviewPeriodDays(p){return ({'1d':1,'7d':7,'30d':30,'365d':365})[p]??null;}
function overviewPeriodLabel(p){return periodOptions.find(([k])=>k===p)?.[1]||p;}
function overviewFinancialPeriod(g,p){
    const days=overviewPeriodDays(p), valid=v=>num(v)!==null&&num(v)>=0?num(v):null;
    const flow=k=>p==='all'?valid(g[k+'_all']):days&&num(g[k+'_coverage_'+p])===days?valid(g[k+'_'+p]):null;
    const official=arr(a().volume_sources?.pages).find(r=>r.provider==='gains'&&r.status==='available');
    const cutoff=String(data.window_utc?.[1]||data.observed_at||'').slice(0,10),ocb=days&&a().free_volume_history?.end_exclusive_utc===cutoff?completedVolume(p):null, primary=flow('volume'), lifetime=valid(official?.values?.all?.value_usd);
    const volume=p==='all'?lifetime??primary:ocb??primary;
    return {days,volume,volumeSource:volume===null?'Unavailable':p==='all'&&lifetime!==null?'Official Gains website · rounded lifetime':ocb!==null?'OpenChainBench · completed UTC days':'DeFiLlama · '+(p==='all'?'reported lifetime':'completed UTC days'),fees:flow('fees'),revenue:flow('revenue'),holder:g.holder_revenue_policy?.verified_holder_revenue===null||g.market_data_coverage?.holder_revenue?.status==='policy_excluded'?null:flow('holder_revenue'),growth:days&&num(g['revenue_coverage_'+p])===days&&num(g['revenue_previous_coverage_'+p])===days?num(g['revenue_growth_'+p]):null};
}
function overviewRewardKpi(p){
    const w=a().vault_reward_periods?.[p]||{},valid=Number.isFinite(Date.parse(w.from_utc))&&Date.parse(w.to_utc)>Date.parse(w.from_utc)&&w.vault_count>0&&w.vault_count===arr(data.vaults).length&&w.reward_covered===w.vault_count;
    return kpi('Vault reward increase · '+overviewPeriodLabel(p),usd(valid?w.reward_usd:null),valid?(p==='all'?'Retained history only · ':'Observed interval · ')+fmt((Date.parse(w.to_utc)-Date.parse(w.from_utc))/86400000,2)+'d':'Selected interval unavailable',valid?'Actual interval: '+dt(w.from_utc)+' to '+dt(w.to_utc)+'. Current price marks; not claimable cash or a completed UTC-day flow.':'Comparable counter observations are missing.');
}
// Calendar coverage is not proof of provider completeness. Keep raw figures visible.
function revenueReliability(g,observed){
    const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
    const t=Date.parse(observed),day=Number.isFinite(t)?new Date(t-86400000).toISOString().slice(0,10):null;
    const flags=[],ratios={};
    for(const k of ['fees','revenue']){
        const one=g[k+'_1d'],week=g[k+'_7d'];
        if(day&&g.market_data_coverage?.[k]?.last_day===day&&g[k+'_coverage_1d']===1&&g[k+'_coverage_7d']===7&&valid(one)&&valid(week)&&week>one){
            ratios[k]=one/((week-one)/6);if(ratios[k]<0.25)flags.push(k+' sharp decline');
        }
        for(const [p,n] of [['30d',30],['365d',365]])if(Number.isInteger(g[k+'_coverage_'+p])&&g[k+'_coverage_'+p]>=0&&g[k+'_coverage_'+p]<n)flags.push(k+' '+p+' incomplete');
    }
    return {day,flags,ratios,review:flags.length>0,sharp:Object.values(ratios).some(v=>v<0.25)};
}
function observedFeeAmount(v){
    if(typeof v!=='string'||!/^\d+(?:\.\d+)?$/.test(v))return null;
    const n=Number(v);return Number.isFinite(n)&&n>=0?n:null;
}
function observedFeeDisplay(v){return v===null?'—':v>0&&v<0.01?'<$0.01':usd(v);}
function observedGovernanceSummary(rows){
    const values=rows.map(x=>observedFeeAmount(x.observed_components_usd?.governance)).filter(v=>v!==null);
    return {subtotal:values.length?values.reduce((a,b)=>a+b,0):null,chains:values.length};
}
function observedGovernanceCoverage(x){
    const c=x.component_coverage?.governance;
    if(!Number.isSafeInteger(c?.observed_events)||!Number.isSafeInteger(c?.valued_events)||c.valued_events<0||c.observed_events<c.valued_events)return 'Unknown';
    return `${c.valued_events.toLocaleString('en-US')} / ${c.observed_events.toLocaleString('en-US')}`;
}
// Keep comparisons readable at a glance. Each pair uses a common USD scale; missing remains unavailable.
function referenceFinancialBlocks(rows){
    return rows.map(([label,reported,observed,coverage])=>`<div class="financial-comparison-group"><h4>${esc(label)}</h4>`+kpis(kpi('DeFiLlama · reported',observedFeeDisplay(reported),'Provider-reported amount'),kpi('Our partial estimate',observedFeeDisplay(observed),coverage||'Incomplete historical coverage'))+bars([['DeFiLlama · reported',reported],['Our partial estimate',observed,'accent']],observedFeeDisplay)+'</div>').join('');
}
function referenceRevenueComparison(r,g,day){
    const q=r?.reference_accounting;
    if(q?.status!=='observed_proxy_only'||q.day_utc!==day)return '';
    const provider=k=>g.market_data_coverage?.[k]?.last_day===day&&g[k+'_coverage_1d']===1&&typeof g[k+'_1d']==='number'&&Number.isFinite(g[k+'_1d'])&&g[k+'_1d']>=0?g[k+'_1d']:null;
    const revenue=observedFeeAmount(q.reference_revenue_proxy_usd),fees=observedFeeAmount(q.reference_fee_proxy_usd);
    const missing=['arbitrum','base','polygon','megaeth','apechain'].filter(c=>arr(q.missing_reference_chains).includes(c));
    const rows=[['Trading fees',provider('fees'),fees],['Protocol revenue',provider('revenue'),revenue]];
    return '<h3>Independent vs DeFiLlama · '+esc(day)+' UTC</h3>'+referenceFinancialBlocks(rows)+ '<p class="sub">Partial reference estimates using the ApeChain event-adapter convention: governance + GNS OTC for revenue; six observed fee categories for gross fees. Historical allocation and ABI coverage unverified. Missing reference chains: '+esc(missing.length?missing.map(chain).join(', '):'None reported')+'. No verified discrepancy or valuation multiple.</p>';
}
function referencePeriodComparison(r,g,day,p){
    const spec={ '1d':['day',1], '7d':['week',7], '30d':['month',30], '365d':['year',365], all:['all',null]}[p];
    if(!spec)return '';
    const [key,n]=spec,q=r?.reference_periods?.periods?.[key],end=Date.parse(day)+86400000;
    const start=Date.parse(q?.from_utc),days=q?.calendar_days;
    const valid=q?.status==='observed_proxy_only'&&Number.isFinite(end)&&q.to_exclusive_utc===new Date(end).toISOString().slice(0,10)&&Number.isSafeInteger(days)&&days>0&&start===end-days*86400000&&(n===null||days===n);
    if(!valid)return '<p class="sub">Independent '+esc(overviewPeriodLabel(p))+' estimates unavailable for the selected window.</p>';
    const count=k=>q[k==='revenue'?'revenue_days_observed':'fee_days_observed'];
    const amount=k=>Number.isSafeInteger(count(k))&&count(k)>0&&count(k)<=days?observedFeeAmount(q[k]):null;
    const provider=k=>n!==null&&g.market_data_coverage?.[k]?.last_day===day&&g[k+'_coverage_'+p]===n&&typeof g[k+'_'+p]==='number'&&Number.isFinite(g[k+'_'+p])&&g[k+'_'+p]>=0?g[k+'_'+p]:null;
    const rows=[['Trading fees','fees'],['Protocol revenue','revenue']];
    return '<h3>Independent vs DeFiLlama · '+esc(overviewPeriodLabel(p))+'</h3><p class="sub">'+esc(q.from_utc)+' to '+esc(day)+' UTC (inclusive). '+(n===null?'Retained dated observations only; provider lifetime is not comparable. ':'')+'Observed days are not verified complete days.</p>'+referenceFinancialBlocks(rows.map(([label,k])=>[label,provider(k),amount(k),amount(k)===null?'Observed days unknown':count(k)+' / '+days+' observed days · not verified complete']))+'<p class="sub">Reference accounting only; ApeChain excluded. No verified protocol revenue, discrepancy or valuation multiple.</p>';
}
function independentRevenueHistory(r,day){
    const h=r?.reference_history;
    if(h?.status!=='observed_proxy_only')return '';
    const end=Date.parse(day),start=end-89*86400000;
    const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Date.parse(d)>=start&&Date.parse(d)<=end;
    const rows=arr(h.days).filter(x=>validDay(x?.day));
    const series=k=>rows.map(x=>[x.day,observedFeeAmount(x[k])]).filter(x=>x[1]!==null);
    const provider=k=>arr(a().market_history?.protocols?.['gains-network']?.[k]?.days).filter(x=>Array.isArray(x)&&validDay(x[0])&&typeof x[1]==='number'&&Number.isFinite(x[1])&&x[1]>=0);
    const coverage=rows.filter(x=>Number.isInteger(x.chains_with_revenue)&&x.chains_with_revenue>=0&&x.chains_with_revenue<=4);
    return '<h3>Independent financial history · 90 completed UTC days</h3><p class="sub">Partial reference estimates, not verified totals. ApeChain excluded. Coverage counts chains with an observed revenue amount, not complete chains; missing dates are not zero.</p>'+chartGroup(comparisonChart('Daily revenue · observed proxy vs reported',series('revenue'),provider('revenue'),'Our partial estimate','DeFiLlama','independent events and DeFiLlama',usd,compact,'linear'),comparisonChart('Daily fees · observed proxy vs reported',series('fees'),provider('fees'),'Our partial estimate','DeFiLlama','independent events and DeFiLlama',usd,compact,'linear'),chart('Chains with observed revenue (out of 4)',coverage,'chains_with_revenue',v=>fmt(v,0),'linear',86400000,false,4));
}
// Matched-date diagnostic only. Never promote these estimates into verified revenue or multiples.
function matchedFeeComparison(r,day,p){
    const spec={'1d':['day',1],'7d':['week',7],'30d':['month',30],'365d':['year',365],all:['all',null]}[p];
    const q=r?.date_matched_comparison;
    if(!spec||q?.status!=='date_matched_proxy_only'||q.protocol_revenue_complete!==false||q.verified_discrepancy_usd!==null||q.history_limit_days!==90)return '';
    const [key,requested]=spec,w=q.periods?.[key],end=Date.parse(day)+86400000,days=Math.min(requested??90,90);
    if(!Number.isFinite(end)||w?.requested_days!==requested||w.comparison_days!==days||q.to_exclusive_utc!==new Date(end).toISOString().slice(0,10)||w.to_exclusive_utc!==q.to_exclusive_utc||w.from_utc!==new Date(end-days*86400000).toISOString().slice(0,10))return '';
    const rows=['fees','revenue'].map(k=>{
        const v=w[k]||{},counts=[v.provider_days,v.proxy_days,v.matched_days];
        const valid=counts.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=days)&&counts[2]<=Math.min(counts[0],counts[1]);
        const dates=arr(v.proxy_above_provider_dates).filter(d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>=w.from_utc&&d<w.to_exclusive_utc&&Number.isFinite(Date.parse(d)));
        const provider=valid&&counts[2]>0?observedFeeAmount(v.provider_matched_usd):null,proxy=valid&&counts[2]>0?observedFeeAmount(v.proxy_matched_usd):null;
        return {name:k==='fees'?'Trading fees':'Protocol revenue',provider,proxy,counts:valid?counts:null,dates:[...new Set(dates)],review:valid&&provider!==null&&proxy!==null&&v.status==='scope_review'&&dates.length>0&&dates.length<=counts[2]};
    });
    const review=rows.some(x=>x.review);
    return '<h3>Same-date reconciliation · '+esc(overviewPeriodLabel(p))+'</h3><p class="sub">'+esc(w.from_utc)+' to '+esc(day)+' UTC · '+days+' calendar days searched. '+(requested===null||requested>90?'Limited to the last 90 completed days of public independent history; not the full selected period. ':'')+'Only dates with amounts from both sources enter these subtotals. Matched dates do not imply complete event coverage.</p>'+(review?'<p class="negative"><strong>Scope review required:</strong> independent partial proxy exceeds provider amount on at least one matched day. Not a verified discrepancy.</p>':'')+table(['Metric','Provider days','Independent days','Matched days','Provider · matched USD','Independent · matched USD','Review dates'],rows,x=>[esc(x.name),...(x.counts||[null,null,null]).map(n=>n===null?'—':esc(n+' / '+days)),esc(observedFeeDisplay(x.provider)),esc(observedFeeDisplay(x.proxy)),x.review?esc(x.dates.join(', ')):'—'])+'<p class="sub">Historical ABI, economic allocation and full chain coverage are unverified. These subtotals are not used in rankings or valuation multiples.</p>';
}
function feeValuationDiagnostics(rows){
    if(!rows.some(x=>x.valuation_gaps))return '';
    const count=v=>Number.isSafeInteger(v)&&v>=0?fmt(v,0):'—';
    return '<h4>Governance fee recovery diagnostics</h4>'+table(['Network','Dated events valued / observed','Missing mapping','Missing price','Undated events · upper bound'],rows,x=>{
        const c=x.component_coverage?.governance,g=x.valuation_gaps?.components?.governance;
        const valid=Number.isSafeInteger(c?.observed_events)&&Number.isSafeInteger(c?.valued_events)&&c.valued_events>=0&&Number.isSafeInteger(g?.missing_mapping)&&Number.isSafeInteger(g?.missing_price)&&g.missing_mapping>=0&&g.missing_price>=0&&g.missing_mapping+g.missing_price===c.observed_events-c.valued_events;
        return [esc(chain(x.name)),esc(observedGovernanceCoverage(x)),valid?count(g.missing_mapping):'—',valid?count(g.missing_price):'—',count(x.valuation_gaps?.undated_events_upper_bound)];
    })+'<p class="sub">Undated events are an upper bound across indexed fee signatures, not an additional governance event count. Unknown reasons remain unavailable.</p>';
}
function independentRevenuePanel(p=valuationPeriod){
    const r=a().independent_revenue, day=revenueReliability(gains(),data.observed_at).day;
    if(r?.status!=='observed_only'||r.day_utc!==day)return '<p class="sub">Independent fee observations unavailable for this completed UTC day. No verified protocol revenue or discrepancy.</p>';
    const kinds=['governance','vault','gns_otc','referral','trigger','borrowing'];
    const rows=['arbitrum','base','polygon','megaeth'].map(c=>({name:c,...r.chains?.[c]}));
    const summary=observedGovernanceSummary(rows);
    return (p==='1d'&&!r.reference_periods?referenceRevenueComparison(r,gains(),day):referencePeriodComparison(r,gains(),day,p))+matchedFeeComparison(r,day,p)+feeValuationDiagnostics(rows)+'<details class="holdings-detail"><summary>Historical comparison charts (90 completed UTC days)</summary>'+independentRevenueHistory(r,day)+'</details><h3>Latest completed day · '+esc(day)+' UTC</h3>'+kpis(kpi('Our observed governance fees',observedFeeDisplay(summary.subtotal),summary.chains+'/4 chains with USD observations · partial estimate','Sum of historically USD-valued governance charge events across chains. Not total protocol revenue.'),kpi('Our verified protocol revenue','—','Historical allocation unverified'))+'<p class="sub">Independent observed fee components · '+esc(day)+' UTC · historical USD estimates · not additive. Missing values are unknown. Historical ABI and allocation completeness unverified. ApeChain excluded.</p>'+'<h4>Observed governance fees by chain</h4>'+bars(rows.map(x=>[chain(x.name)+' · '+observedGovernanceCoverage(x)+' valued / dated',observedFeeAmount(x.observed_components_usd?.governance)]),observedFeeDisplay)+researchDetails('revenue/fee-evidence','Fee components and coverage by chain',table(['Chain','Governance','Vault rewards','GNS OTC','Referral','Trigger','Borrowing','Governance events valued / dated','Block coverage','Signature coverage','Index match'],rows,x=>[esc(chain(x.name)),...kinds.map(k=>esc(observedFeeDisplay(observedFeeAmount(x.observed_components_usd?.[k])))),esc(observedGovernanceCoverage(x)),esc(x.block_coverage||'unknown'),esc(x.signature_coverage||'unknown'),esc(x.allocation_status||'unknown')]))+'<p class="sub">No verified protocol revenue or discrepancy. Worker observation: '+esc(dt(r.generated_at))+'</p>';
}
function revenueReliabilityPanel(g,p=valuationPeriod){
    const r=revenueReliability(g,data.observed_at);
    return '<div class="callout revenue-reliability" role="note"><strong>'+ (r.review?'Revenue · review required':'Revenue · provider reported')+'</strong><p>DeFiLlama figures are not independently verified. '+(r.day?'Latest completed UTC day: '+esc(r.day)+'. ':'')+(r.flags.length?esc(r.flags.join(' · '))+'. ':'')+'</p>'+(r.sharp?'<p>Daily valuation multiples and peer ranking are withheld for review; raw provider figures remain visible.</p>':'')+independentRevenuePanel(p)+'</div>';
}
function revenueMultipleUnderReview(r,p){return r.protocol==='gains-network'&&p==='1d'&&revenueReliability(r,data.observed_at).sharp;}
// A closed calendar window can be incomplete shortly after midnight UTC.
// Keep older, date-labelled references separate from the selected-period totals.
function overviewFinancialAvailability(g,p,f){
    const days=overviewPeriodDays(p),end=Date.parse(String(data.observed_at||'').slice(0,10)+'T00:00:00Z'),day=86400000;
    if(!days||!Number.isFinite(end))return [];
    const date=t=>new Date(t).toISOString().slice(0,10),history=a().market_history||{},own=history.protocols?.['gains-network']||{},ocb=a().free_volume_history||{};
    const series=(rows,cutoff)=>{
        const map=new Map(),bad=new Set(),limit=Date.parse(String(cutoff||'').slice(0,10)+'T00:00:00Z');
        if(!Number.isFinite(limit))return map;
        for(const row of arr(rows)){
            if(!Array.isArray(row)||row.length!==2||typeof row[0]!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(row[0]))continue;
            const t=Date.parse(row[0]+'T00:00:00Z'),v=row[1];
            if(!Number.isFinite(t)||date(t)!==row[0]||t>=Math.min(limit,end))continue;
            if(typeof v!=='number'||!Number.isFinite(v)||v<0||(map.has(t)&&map.get(t)!==v))bad.add(t);
            else map.set(t,v);
        }
        for(const t of bad)map.delete(t);
        return map;
    };
    const window=(map,stop)=>{let count=0,total=0,missingDates=[];for(let t=stop-days*day;t<stop;t+=day)if(map.has(t)){count++;total+=map.get(t);}else missingDates.push(date(t));return {count,total,missingDates};};
    const fields=[['volume','Trading volume','OpenChainBench',ocb.venues?.gains?.days,ocb.end_exclusive_utc],['fees','Trading fees','DeFiLlama',own.fees?.days,history.end_exclusive_utc],['revenue','Protocol revenue','DeFiLlama',own.revenue?.days,history.end_exclusive_utc]];
    return fields.filter(([key])=>f[key]===null).map(([key,label,source,rows,cutoff])=>{
        const map=series(rows,cutoff),current=window(map,end),reported=num(g[key+'_coverage_'+p]);
        // For volume the alternative series is distinct from the adapter coverage.
        const aligned=String(data.window_utc?.[1]||data.observed_at||'').slice(0,10)===date(end);
        const count=key!=='volume'&&aligned&&Number.isInteger(reported)&&reported>=0&&reported<=days?reported:map.size?current.count:null;
        let reference=null;
        for(let shift=1;shift<=30;shift++){
            const stop=end-shift*day,w=window(map,stop);
            if(w.count===days&&Number.isFinite(w.total)){reference={from:date(stop-days*day),to:date(stop-day),value:w.total};break;}
        }
        const latest=map.size?date(Math.max(...map.keys())):null;
        // A partial subtotal is presentation-only: never promote it to a period total.
        const partial=current.count>0&&current.count<days&&Number.isFinite(current.total)&&(count===null||count===current.count)?{value:current.total,count:current.count}:null;
        return {key,label,source,count,days,latest,reference,partial,missingDates:map.size&&(count===null||count===current.count)?current.missingDates:[]};
    });
}
function overviewFinancialAvailabilityPanel(rows){
    if(!rows.length)return '';
    const refs=rows.filter(r=>r.reference);
    return '<div class="overview-financial-availability"><p class="sub"><strong>Selected period unavailable or incomplete.</strong> '+rows.map(r=>esc(r.label+': '+(r.count===null?'coverage unavailable':r.count+'/'+r.days+' days')+(r.latest?' · last retained '+r.latest+' UTC':'')+(r.missingDates.length?' · missing '+r.missingDates.slice(0,3).join(', ')+(r.missingDates.length>3?' +'+(r.missingDates.length-3)+' more':''):''))).join(' · ')+'</p>'+(refs.length?'<p class="sub"><strong>Previous complete periods · reference only</strong> (not the selected reporting period)</p>'+table(['Metric','Completed dates (UTC)','Reported value','Source'],refs,r=>[esc(r.label),esc(r.reference.from+' – '+r.reference.to),compact(r.reference.value),esc(r.source)]):'')+'</div>';
}
function overviewPeriodFinancialPanel(g,p,f){
    const label=overviewPeriodLabel(p),r=revenueReliability(g,data.observed_at),basis=p==='all'?'Reported lifetime':'Completed UTC days', multiple=overviewRevenueMultiple(g,p),availability=overviewFinancialAvailability(g,p,f);
    const missing=(key,normal)=>{const r=availability.find(x=>x.key===key);return r?((r.partial?'Partial subtotal · ':'')+(r.count===null?'Coverage unavailable':r.count+'/'+r.days+' days')+' · '+r.source):normal;};
    const display=(key)=>{const r=availability.find(x=>x.key===key);return compact(f[key]??r?.partial?.value??null);};
    return panel('Protocol financials · '+label,'Reported trading metrics; DeFiLlama fees and revenue are not independently verified.',kpis(
        kpi('Trading volume · '+label,display('volume'),missing('volume',f.volumeSource)),
        kpi('Trading fees · '+label,display('fees'),missing('fees',basis+' · DeFiLlama')),
        kpi('Protocol revenue · '+label,display('revenue'),missing('revenue',basis+' · DeFiLlama')),
        kpi('P / revenue · '+label,mul(multiple),revenueMultipleUnderReview(g,p)?'Withheld · provider anomaly':p==='all'?'Lifetime · not annualized':f.revenue===null?'Unavailable · revenue window incomplete':'Annualized · provider reported','Not P/E.'))+
        `<div class="overview-financial-context"><span>Revenue / fees <strong>${esc(pct(revenueCapture(g,p)))}</strong>${info(captureHelp)}</span><span>Revenue vs prior equal period <strong class="${tone(f.growth).trim()}">${esc(f.growth===null?'—':signed(f.growth)+'%')}</strong></span><a href="#markets/financials">Accounting &amp; coverage →</a></div>`+
        overviewFinancialAvailabilityPanel(availability)+'<p class="sub">DeFiLlama figures are not independently verified. '+(r.sharp?'Recent daily figures show an unusually sharp decline. Daily valuation multiples and peer ranking remain withheld for review. ':'')+'</p>');
}
function overviewChainFees(p){
    const rows=arr(a().fee_flows_by_chain),available=p==='7d';
    return panel('Trading fees by chain · '+overviewPeriodLabel(p),'Provider-reported chain breakdown. '+(available?'Seven completed UTC days.':'Only 7D chain data is published; selected period unavailable.'),table(['Chain','Fees','Share','Revenue'],rows,r=>[esc(chain(r.chain)),usd(available?r.fees_7d:null),pct(available?r.fees_share_pct:null),usd(available?r.revenue_7d:null)]));
}
function overviewReportingControl(p){
    const days=overviewPeriodDays(p), end=Date.parse(String(data.observed_at).slice(0,10)+'T00:00:00Z');
    const date=t=>new Date(t).toISOString().slice(0,10);
    const window=days&&Number.isFinite(end)?date(end-days*86400000)+' – '+date(end-86400000)+' UTC (completed days)':p==='all'?'Provider lifetime or available recovered history, depending on metric':'UTC dates unavailable';
    return `<section class="overview-period-control" aria-label="Overview reporting period"><div class="overview-period-main">${selector('valuationPeriod',periodOptions,p)}<div class="overview-period-window" role="status"><strong>${esc(overviewPeriodLabel(p))}</strong><span>${esc(window)}</span></div></div><div class="overview-period-guide"><div class="period-scope-full"><span><strong>Updates:</strong> volume, fees, revenue, valuation multiples, settlement P&amp;L, vault APY, rewards and holdings history.</span><span><strong>Unchanged:</strong> current balances, prices, vault coverage, open positions, rolling 24h trades and the recent 30-day P&amp;L chart.</span></div><div class="period-scope-mobile"><p>Updates financials, settlement P&amp;L and historical metrics. Current balances and risk stay unchanged.</p><details><summary>Reporting period details</summary><p>Volume, fees, revenue, valuation multiples, settlement P&amp;L, vault APY, rewards and holdings history follow this control. Current balances, prices, vault coverage, open positions, rolling 24h trades and recent 30-day P&amp;L do not.</p></details></div></div></section>`;
}
function overview(){
    const g=gains(),z=s(),ag=a(),sp=supply(),m=audit().valuation||{},oc=assetsOC(),n=currentNativeVolume(),vp=valuationPeriod,f=overviewFinancialPeriod(g,vp);
    const summary=panel('Protocol balance sheet & market','Current snapshot, independent of the selected reporting period.','<p class="overview-basis">Current snapshot · independent of reporting period</p>'+kpis(
        kpi('Est. gross assets',compact(sum(oc.total,operatingSubtotal())),'Not net assets or cash','Includes estimated protocol-owned positive standard vault OC and identified operating wallet; excludes ownership-unknown OC.'),
        kpi('Total vault collateral',compact(vaultCashTotal()),'Physical token balances · LP capital included','Not protocol-owned assets or LP claims.').replace('<div class="value','<div title="'+esc(vaultCashTotal()==null?'Unavailable':'$'+String(vaultCashTotal()))+'" class="value'),
        kpi('GNS market cap',compact(m.market_cap_usd),m.apechain_included?'Escrow-adjusted 5-chain estimate':'4-chain effective supply estimate'),
        kpi('GNS price',num(priceMark())===null?'—':'$'+fmt(priceMark(),6),'Arbitrum price mark')
    )+`<p class="sub overview-qualification">Gross assets include conditional vault OC ownership. Standard vault shortfalls are not netted: ${usd(oc.shortfall)} · Ownership-unknown OC excluded: ${usd(oc.unknown)} · OC coverage ${oc.covered}/${oc.count} standard vaults.</p>`);
    const financialEvidence=()=>protocolAssetsPanel()+researchDetails('overview/all-period-evidence','All-period provider comparison (reference only)',()=>protocolTotals(false))+marketCapPanel(vp)+kpis(kpi('Vault token balances',compact(vaultCashTotal()),'On-chain · all configured vaults'),kpi('Trading volume · 24h',compact(n.volume_usd),'Independent rolling Gains API · '+n.covered_chains+'/4 chains'),overviewRewardKpi(vp))+panel('Pending governance fees by chain','Current priced pending balances; not period revenue.',table(['Chain','USD','Share'],arr(ag.balances_by_chain).filter(x=>!String(x.chain).includes('subtotal')),r=>[esc(chain(r.chain)),usd(r.pending_gov_usd),num(r.pending_gov_share_pct)===null?shares(r.pending_gov_usd,z.pending_gov_usd):pct(r.pending_gov_share_pct)]))+kpis(tokenKpi('Effective GNS supply',audit().valuation?.effective_supply_gns??sp.sum_effective_chain_supply,'Calculated supply'),tokenKpi('Identified dead GNS',sp.sum_dead_balances),kpi('Vault positions',usd(z.address_held_vault_usd),'Address-held','Ownership and restrictions not established.'))+overviewChainFees(vp);
    return head('Protocol overview','Financial snapshot')+legacyConversionBanner()+delistingBanner()+overviewReportingControl(vp)+
        `<div class="overview-dashboard">${overviewPeriodFinancialPanel(g,vp,f)}${summary}${overviewVaultRisk()}${traderPnlPanel(true,vp)}${overviewTradingSummary()}${overviewVaultCoverage(vp)}${traderRealizedPnlHistoryPreviewPanel('overview')}${overviewHoldingsHistory(vp)}${researchDetails('overview/financial-detail','Full financial calculations and chain breakdowns',financialEvidence)}</div>`;
}

// Independent, read-only audit report produced by audit_governance_fees.py.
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
let dailyGovernance=null,dailyGovernanceMessage='',dailyMovementDay='all',dailyMovementGroup='day',dailyMovementFrom='',dailyMovementTo='',dailyMovementRequest=0,dailyMovementMonth='recent',dailyArchiveMonths=[], dailyLatestInterval=null;
async function loadDailyGovernance(background=false,inspectOnly=false,useCache=background){
    if(background&&local)return false;
    const before=dailyGovernance, beforeMessage=dailyGovernanceMessage, oldLatest=dailyLatestInterval, oldMonth=dailyMovementMonth;
    const request=++dailyMovementRequest;
    const selected=dailyMovementMonth;
    try{
        const parse=raw=>{if(raw.length>50000000)throw Error('Archive too large');const v=JSON.parse(raw);if(v.schema!==1||!['daily','events','intervals'].every(k=>Array.isArray(v[k])&&v[k].every(r=>r&&typeof r==='object')))throw Error('Invalid archive');return v;};
        const recent=parse(await freshText('governance_daily.json',useCache));
        const months=arr(recent.archive_months).filter(m=>typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m));
        const chosen=months.includes(selected)?selected:'recent';
        const v=chosen==='recent'?recent:parse(await freshText('governance-'+chosen+'.json',useCache));
        if(chosen!=='recent'&&v.archive_month!==chosen)throw Error('Wrong archive month');
        if(request!==dailyMovementRequest||background&&local)return false;
        const latest=arr(recent.intervals).map(r=>r.after_utc).filter(t=>Number.isFinite(Date.parse(t))).sort().at(-1)||null;
        if(background&&dailyLatestInterval&&(!latest||Date.parse(latest)<Date.parse(dailyLatestInterval)))throw Error('Older archive received');
        if(inspectOnly||background&&!autoRefresh)return JSON.stringify(before)!==JSON.stringify(v)||oldLatest!==latest;
        dailyGovernance=v;dailyLatestInterval=arr(recent.intervals).map(r=>r.after_utc).filter(t=>Number.isFinite(Date.parse(t))).sort().at(-1)||null;dailyArchiveMonths=months;dailyMovementMonth=chosen;dailyGovernanceMessage='';
    }catch(e){if(request!==dailyMovementRequest||background&&local||inspectOnly)return false;dailyGovernanceMessage=dailyGovernance?'Previous archive retained; requested load failed.':'No published daily movement archive yet. Run the updated Monitor audit.';dailyMovementMonth=dailyGovernance?.archive_month||'recent';}
    const changed=JSON.stringify(before)!==JSON.stringify(dailyGovernance)||beforeMessage!==dailyGovernanceMessage||oldLatest!==dailyLatestInterval||oldMonth!==dailyMovementMonth;
    if(changed&&!background&&data&&['#treasury','#distribution','#sources','#trading','#history'].includes('#'+currentRoute()))render();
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
    const exchanges=new Set(),liquidityEvidence=new Set();
    for(const e of arr(report?.wallet_exchange_candidates)){
        const tx=String(e.transaction||'').toLowerCase(),wallet=addressKey(e.wallet);if(!wallet||!/^0x[0-9a-f]{64}$/.test(tx))continue;
        for(const log of arr(e.swap_events)){const emitter=addressKey(log.emitter);if(emitter&&log.category==='liquidity'&&/^0x[0-9a-f]{64}$/i.test(log.receipt_block_hash||''))liquidityEvidence.add([e.chain,tx,wallet,emitter].join('/'));}
    }
    for(const e of supportedWalletExchanges(report?.wallet_exchange_candidates).filter(r=>r.verified)){
        const k=[e.chain,String(e.transaction).toLowerCase(),addressKey(e.wallet)].join('/'),legs=walletTx.get(k)||[];
        if(!legs.length||legs.some(r=>!external(r)||!walletKnownToken(r)))continue;
        // Match gross retained wallet legs to the receipt's two net legs. Do not hide unrelated
        // same-transaction transfers, incomplete evidence or a conflicting amount.
        const expected=new Map();for(const [side,sign] of [['incoming',1n],['outgoing',-1n]])for(const t of arr(e[side])){
            const token=addressKey(t.token);if(token&&/^\d+$/.test(String(t.raw)))expected.set(token,sign*BigInt(t.raw));
        }
        const actual=new Map(),directions=new Map();for(const r of legs){const sign=r.scope==='Inflow'?1n:-1n;actual.set(r.token,(actual.get(r.token)||0n)+sign*BigInt(r.raw));if(!directions.has(r.token))directions.set(r.token,new Set());directions.get(r.token).add(r.scope);}
        if(expected.size===2&&actual.size===2&&[...expected].every(([t,n])=>actual.get(t)===n&&directions.get(t)?.size===1))exchanges.add(k);
    }
    return rows.map(r=>{
        if(!external(r))return r;const other=r.scope==='Outflow'?r.to:r.from;
        if(custodyContracts.has(r.chain+'/'+other))return {...r,scope:'Protocol custody interaction'};
        const wallet=walletSide(r);if(!wallet)return {...r,scope:'Contract counterparty transfer'};
        if(exchanges.has([r.chain,r.transaction,wallet].join('/')))return {...r,scope:'Verified wallet exchange'};
        if(poolTokens.has([r.chain,other,r.token].join('/'))||managerTokens.has([r.chain,other,r.token].join('/'))&&liquidityEvidence.has([r.chain,r.transaction,wallet,other].join('/')))return {...r,scope:'LP pool interaction'};
        return r;
    });
}
// Observed boundary transfers: no internal hops, mint/burn, or double-counted logs.
function protocolFlowSummary(report,rows,sharedValue=null){
    const marks=new Map(),ambiguous=new Set(),groups=new Map();
    if(!sharedValue)for(const r of arr(report?.daily)){
        const k=[r.day,r.chain,addressKey(r.token)].join('/'),p=num(r.price_usd);
        if(p===null||p<=0)continue;
        if(marks.has(k)&&marks.get(k)!==p)ambiguous.add(k);else marks.set(k,p);
    }
    const value=sharedValue||(r=>{const k=[r.day,r.chain,r.token].join('/'),p=marks.get(k),n=num(signedWalletRawUnits(r.raw,r.decimals));return !ambiguous.has(k)&&p>0&&n!==null&&Number.isFinite(p*n)?p*n:null;});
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
    return `<button type="button" class="flow-drill-button" data-flow-drill="${esc(key)}" aria-label="View ${rows.length} ${esc(walletKnownToken(g))} transfer logs on ${esc(chain(g.chain))}${period?' for '+esc(period):''}">Transactions (${fmt(rows.length,0)})</button>`;
}
function protocolFlowDrillTable(drill,rows,selection=null){
    const addr=(r,a,label)=>link(explorers[r.chain]+'/address/'+a,label?label+' · '+a.slice(0,8)+'…'+a.slice(-4):a);
    const exact=r=>{const units=signedWalletRawUnits(r.raw,r.decimals);return units===null?esc(r.raw+' raw'):esc((units.includes('.')?units.replace(/0+$/,'').replace(/\.$/,''):units)+' '+drill.symbol);};
    return table(['UTC time','Direction','Amount · exact','USD · day mark','From','To','Transaction','Log index'],rows,r=>[esc(new Date(r.timestamp*1000).toISOString().replace('T',' ').replace('.000Z',' UTC'))+(selection&&r.day===selection.today?' <span class="flow-today">Today</span>':''),`<span class="${r.scope==='Inflow'?'flow-in':'flow-out'}">${esc(r.scope)}</span>`,exact(r),usd(drill.value(r)),addr(r,r.from,r.source),addr(r,r.to,r.recipient),txLink(r.chain,r.transaction),esc(r.log_index)],'drill');
}
function renderProtocolFlowDrill(){
    const state=activeProtocolFlowDrill;if(!state)return;
    const d=state.drill,g=d.group,p=protocolFlowDrillRows(d,state.direction,state.page,state.mode);state.page=p.current;
    const valued=p.matching.map(r=>({side:r.scope,usd:d.value(r)})).filter(r=>r.usd!==null);
    const subtotal=side=>{const rs=valued.filter(r=>r.side===side);return rs.length?usd(rs.reduce((a,b)=>a+b.usd,0)):'—';};
    $('flowDrillStats').textContent=`${p.matching.length} of ${p.total} direction-matching logs · ${p.transactionCount} transactions · ${valued.length} priced · Filtered In ${subtotal('Inflow')} · Out ${subtotal('Outflow')}`;
    $('flowDrillRule').textContent=state.mode==='important'?`Largest ${FLOW_IMPORTANT_TOP} priced transactions and those with at least ${usd(FLOW_IMPORTANT_USD)} observed gross transfer value, plus ${p.recentDay===p.today?'today UTC':p.recentDay?'latest retained day '+p.recentDay:'no retained dates'}. Largest first; all matching logs of selected transactions included.`:state.mode==='today'?`Today UTC: ${p.today}. Only retained transfers within the original selection; no matching logs does not prove no activity.`:'All retained matching logs, newest first.';
    $('flowDrillTable').innerHTML=p.rows.length?protocolFlowDrillTable(d,p.rows,p):callout('No retained transfers match this view. Try All or change the direction or date selection.');
    $('flowDrillPage').textContent=`Page ${p.current} / ${p.pages} · ${p.matching.length?(p.current-1)*FLOW_DRILL_PAGE_SIZE+1:0}–${Math.min(p.current*FLOW_DRILL_PAGE_SIZE,p.matching.length)} of ${p.matching.length} logs`;
    $('flowDrillPrev').disabled=p.current===1;$('flowDrillNext').disabled=p.current===p.pages;
}
function openProtocolFlowDrill(key){
    const d=protocolFlowDrills.get(key);if(!d)return;
    activeProtocolFlowDrill={drill:d,direction:'all',mode:'important',page:1};
    if(d.rows.some(r=>r.scope==='Outflow'))activeProtocolFlowDrill.direction='Outflow';
    $('flowDrillTitle').textContent=chain(d.group.chain)+' · '+d.symbol+(d.kind==='exchange'?' verified exchange legs':' external transactions');
    $('flowDrillScope').innerHTML=(d.kind==='exchange'?'Verified exchange wallet legs (excluded from external totals) · ':'External wallet transfers · ')+'Asset contract: '+flowAssetContract(d.group,true)+' · '+esc((d.archive==='recent'?'Recent archive':d.archive)+(d.from?' · From '+d.from:'')+(d.to?' · To '+d.to:'')+(d.activePeriod!=='all'?' · Active period '+d.activePeriod:'')+(d.period?' · Bucket '+d.period:''));
    $('flowDrillDirection').value=activeProtocolFlowDrill.direction;$('flowDrillMode').value='important';renderProtocolFlowDrill();$('flowDrillDialog').showModal();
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
    const exchangeTable=exchange.groups.length?table(flowHeaders,exchange.groups,g=>[esc(chain(g.chain)),flowAssetCell(g),amount(g,'in'),amount(g,'out'),amount(g,'net'),partialUsd(g.inUsd,g.inPriced,g.inCount),partialUsd(g.outUsd,g.outPriced,g.outCount),g.inPriced+g.outPriced?usd(g.inUsd-g.outUsd):'—',fmt(g.inPriced+g.outPriced,0)+' / '+fmt(g.inCount+g.outCount,0),protocolFlowDrillButton(g,exchange.verified.filter(r=>r.chain===g.chain&&r.token===g.token),exchange.value,null,activePeriod,'exchange')]):'<p class="sub">No verified exchange legs retained for this selection; activity may be incomplete.</p>';
    return panel(operational?'Observed operational wallet flows':'External collateral flows','Observed supported ERC-20 transfers between DAO / operating wallets and outside addresses. Trading Diamond and vault counterparty transfers, internal transfers, identified LP and custody interactions, verified wallet exchanges and mint/burn are excluded.', '<span class="flow-preserve-links"></span>'+
        kpis(kpi('Observed inflow · priced subset',partialUsd(sum('inUsd'),sum('inPriced'),sum('inCount')),fmt(sum('inCount'),0)+' supported-token logs'),kpi(operational?'Potential operational outflow · priced subset':'Observed outflow · priced subset',partialUsd(sum('outUsd'),sum('outPriced'),sum('outCount')),fmt(sum('outCount'),0)+' supported-token logs'),kpi('Observed net · priced subset',priced?usd(sum('inUsd')-sum('outUsd')):'—','In minus out; incomplete scans / marks may change sign'),kpi('USD valuation coverage',fmt(priced,0)+' / '+fmt(s.verified.length,0),'Supported-token observations priced'))+
        '<p class="sub">Observed wallet transfers, not revenue or profit. Verified swaps, trading settlements and internal movements excluded. Incomplete scans, unverified swaps and bridges may affect totals. USD uses retained daily marks.</p>'+
        (mainGroups.length?table(flowHeaders,mainGroups,g=>g.noEvidence?[esc(chain(g.chain)),flowAssetCell(g),'—','—','—','—','—','—','—','<span class="sub">None retained</span>']:flowCells(g)):callout('No supported external transfer observations retained for this selection. This is not evidence of zero flows.'))+
        '<p class="sub">Configured GNS contracts remain visible even without retained external transfers. Dashes mean no retained evidence, not zero activity.</p>'+
        (operational?'<p class="sub">External wallet transfers are not necessarily operating expenses; unverified exchange candidates and unmatched bridges may remain. Verified exchanges are listed in Swaps.</p>':'<details class="holdings-detail"><summary>Verified wallet exchange flows ('+exchange.groups.length+' asset groups)</summary><p class="sub">Asset conversions, excluded from external totals. USD uses retained day marks, not execution proceeds.</p>'+exchangeTable+'</details>')+
        (noEvidence.length?`<details class="holdings-detail"><summary>Supported assets without retained external observations (${noEvidence.length})</summary>${table(['Network','Asset','Inflow','Outflow','Net'],noEvidence,g=>[esc(chain(g.chain)),flowAssetCell(g),'—','—','—'])}<p class="sub">No observations retained in this selection; not proof of zero activity.</p></details>`:'')+
        `<details class="holdings-detail"><summary>Flows by selected time grouping (${byPeriod.length})</summary>${table(['UTC period',...flowHeaders],byPeriod,g=>[esc(g.period),...flowCells(g)])}</details>`+
        `<p class="sub">${s.internal.filter(walletKnownToken).length} supported internal, contract counterparty, custody, LP-related, exchange or mint/burn logs excluded. See Wallet transactions for retained evidence. Unverified token contracts are hidden.</p>`+
        `<details class="holdings-detail"><summary>Recorded scan coverage (${relevantScans.length})</summary><p class="sub">${relevantScans.length} recorded wallet intervals; ${relevantScans.filter(r=>r.incoming_complete===true&&r.outgoing_complete===true).length} complete in both directions. Counts do not establish continuous coverage. Date range only; active bucket may be narrower.</p>${table(['Network / address','Interval end UTC','Incoming','Outgoing'],relevantScans.slice(0,100),r=>[esc(chain(r.chain))+' · '+addressLink(r.chain,r.wallet,r.source_label||r.role),esc(dt(r.after_utc)),esc(r.incoming_complete===true?'Complete as reported':'Incomplete'),esc(r.outgoing_complete===true?'Complete as reported':'Incomplete')])}</details>`);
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
    const scopes=['Inflow','Outflow','Within tracked addresses','LP pool interaction','Protocol custody interaction','Contract counterparty transfer','Verified wallet exchange','Mint / burn / sink'];
    return panel('Supported-token transaction ledger','Retained ERC-20 logs only; unrecognized contracts are excluded. A transaction can contain several transfer logs. Internal movements and swaps are not expenditure. Contract counterparty transfers may be trader collateral, settlement, LP flows or other activity; not automatically protocol revenue or expenditure. LP pool interaction is a review category, not proof of ownership or liquidity action.', '<span class="flow-preserve-links"></span>'+`<div class="wallet-movement-controls">${selector('walletLedgerScope',[['all','All classifications'],...scopes.map(x=>[x,x])],walletLedgerScope)}${selector('walletLedgerAsset',[['all','All supported assets'],...assets],asset)}${selector('walletLedgerEndpoint',[['all','All tracked endpoints'],['wallets','DAO / operating wallets only']],walletLedgerEndpoint)}${selector('walletLedgerPage',Array.from({length:p.pages},(_,i)=>[String(i+1),'Page '+(i+1)+' / '+p.pages]),String(p.current))}</div>`+
    `<p class="sub">${fmt(p.filtered.length,0)} of ${fmt(p.supported.length,0)} supported logs · Page ${p.current} / ${p.pages} · ${fmt(new Set(p.filtered.map(r=>r.chain+'/'+r.transaction)).size,0)} transactions</p>`+
    table(['UTC time','Network','Asset','Classification','Amount · exact','USD · day mark','From','To','Transaction','Log index'],p.rows,r=>[esc(auditClaimTime(r)),esc(chain(r.chain)),flowAssetCell(r),esc(r.scope),esc(signedWalletRawUnits(r.raw,r.decimals)??r.raw+' raw'),usd(s.value(r)),addr(r,r.from,r.source),addr(r,r.to,r.recipient),txLink(r.chain,r.transaction),esc(r.log_index)],true));
}
function dailyMovementPanel(role,view='legacy'){
    const report=dailyGovernance, staking=role==='staking', title=staking?'Staking contract movements':view==='external'?'Operational costs':view==='ledger'?'Wallet transactions':'Wallet activity';
    const wallet=staking?'0x7edde7e5900633f698eab0dbc97de640fc5dc015':'0xc07eed650ab255190ca9766162cfb47cfdf72f3a';
    const source=`<p class="sub">${addressLink('arbitrum',wallet,'Arbitrum contract')} · ${link('https://debank.com/profile/'+wallet,'DeBank portfolio')} · <a href="${report?.archive_month&&dailyArchiveMonths.includes(report.archive_month)?'governance-'+esc(report.archive_month)+'.json':'governance_daily.json'}" target="_blank" rel="noopener noreferrer">Daily archive JSON ↗</a></p>`;
    const desc=staking?'Staking custody is separate from DAO assets.':'ERC-20 movements by wallet. Transfers between the treasury and operating wallet appear in both ledgers; claims are not additive.';
    if(!report)return panel(title,desc,(!staking&&view==='legacy'?'<h3>Daily wallet movements</h3>':'')+source+callout(dailyGovernanceMessage||'Loading daily archive…'));
    const scope=r=>(r.role===role||!staking&&['governance_claim','operating'].includes(r.role))&&(selectedChain==='all'||r.chain===selectedChain);
    const inRange=r=>(!dailyMovementFrom||r.day>=dailyMovementFrom)&&(!dailyMovementTo||r.day<=dailyMovementTo);
    const active=staking||view==='legacy'?report.daily.filter(r=>scope(r)&&inRange(r)&&activeMovement(r)&&movementBucket(r.day,dailyMovementGroup)):[];
    const outgoing=staking?[]:protocolFlowRows(report).filter(inRange);
    const dayRows=!staking&&view!=='legacy'?outgoing.filter(r=>walletKnownToken(r)&&(view!=='external'||['Inflow','Outflow'].includes(r.scope)||r.scope==='Verified wallet exchange')):[...active,...outgoing];
    const exchangeCandidates=[]; // swaps have their own route; no duplicate exchange rendering
    const days=[...new Set([...dayRows,...exchangeCandidates].map(r=>movementBucket(r.day,dailyMovementGroup)).filter(Boolean))].sort().reverse();
    const day=days.includes(dailyMovementDay)?dailyMovementDay:'all', choose=r=>day==='all'||movementBucket(r.day,dailyMovementGroup)===day;
    const periodLabel=({day:'UTC day',week:'Week starting (UTC Monday)',month:'UTC month',period:'Selected period'})[dailyMovementGroup];
    const archive=selector('dailyMovementMonth',[['recent','Recent 90 calendar days'],...dailyArchiveMonths.map(m=>[m,m])],dailyMovementMonth);
    const groups=selector('dailyMovementGroup',[['day','Daily'],['week','Weekly'],['month','Monthly'],['period','Selected period total']],dailyMovementGroup);
    const activePeriod=dailyMovementGroup==='period'?'':selector('dailyMovementDay',[['all','All active '+({day:'days',week:'weeks',month:'months'})[dailyMovementGroup]],...days.map(d=>[d,d])],day);
    const dateForm=`<form id="walletMovementRange" class="wallet-date-range"><div class="filters"><label for="walletMovementFrom">From (UTC)</label><input id="walletMovementFrom" type="date" value="${esc(dailyMovementFrom)}"></div><div class="filters"><label for="walletMovementTo">To (UTC)</label><input id="walletMovementTo" type="date" value="${esc(dailyMovementTo)}"></div><div class="wallet-date-actions"><button type="submit">Apply</button><button type="button" id="walletMovementClear">Clear</button></div></form>`;
    if(!staking&&view!=='legacy'){
        const controls=`<div class="wallet-movement-controls">${archive}${groups}${activePeriod}${dateForm}</div>`;
        const selected=outgoing.filter(choose);
        return panel(title,view==='external'?'Observed external DAO / operating wallet transfers; not verified expenses or profit.':'Audit retained supported-token transfers, including internal movements, LP interactions and verified exchanges.', '<span class="daily-wallet-ledger"></span>'+(dailyGovernanceMessage?callout(dailyGovernanceMessage):'')+controls+(view==='external'?protocolFlowPanel(report,selected,day,true):walletTransactionLedger(report,selected))+`<details class="holdings-detail"><summary>Sources &amp; archive</summary>${source}</details>`);
    }
    const selectedRows=active.filter(choose),dailyRows=selectedRows.filter(r=>staking||walletKnownToken(r)&&nonzeroWalletRow(r)),unverified=staking?[]:selectedRows.filter(r=>!walletKnownToken(r)),rows=movementTotals(dailyRows,dailyMovementGroup);
    const events=report.events.filter(r=>scope(r)&&inRange(r)&&choose(r)).slice(0,200);
    const scans=report.intervals.filter(scope);
    const roleLabel=r=>r.role==='governance_claim'?'Governance claim':r.role==='operating'?'Operating wallet':staking?'Staking custody':'DAO treasury';
    const transferAmount=(r,k)=>r[k+'_units']==null?(r[k+'_raw']!=null?esc(r[k+'_raw']+' raw'):'—'):vaultAmount(r[k+'_units']);
    const eventAmount=r=>r.kind==='claim'?(r.claimed_units==null?esc(r.claimed_raw+' raw'):vaultAmount(r.claimed_units)):(r.units==null?esc(r.raw+' raw'):vaultAmount(r.units));
    const tokenLabel=r=>addressLink(r.chain,r.token,displayTokenSymbol(walletKnownToken(r)||String(r.token||'').slice(0,8)+'…'));
    return panel(title,desc,'<span class="daily-wallet-ledger"></span>'+(dailyGovernanceMessage?callout(dailyGovernanceMessage):'')+
        `<div class="wallet-movement-controls">${archive}${groups}${activePeriod}${dateForm}</div>`+
        (!staking?protocolFlowPanel(report,outgoing.filter(choose),day)+protocolGnsTradesPanel(filtered(report.wallet_exchange_candidates).filter(r=>inRange(r)&&choose(r)),dailyMovementGroup,periodLabel)+'<h3>Daily wallet movements</h3>':'')+
        `<p class="sub wallet-movement-summary"><strong>${new Set(dailyRows.map(r=>r.day)).size} active UTC days · ${rows.length} aggregated token / wallet rows</strong> · Selected archive only. ${info('Dates use actual block timestamps. Observed totals are not guaranteed complete calendar days. Zero in a row means no event of that direction was retained. Token units are never added across assets. USD summaries use retained daily marks; unknown tokens are not valued. Weekly and monthly boundary periods may be partial.')}</p>`+
        `<details class="holdings-detail wallet-source-links"><summary>Sources &amp; archive</summary>${source}</details>`+
        (rows.length?table([periodLabel,'Chain / wallet','Token','In','Out','Between wallets in','Between wallets out','Claimed','Events','Active days'],rows,r=>[esc(r.day),esc(chain(r.chain)+' / '+roleLabel(r))+(r.wallet?' · '+auditAddr(r.chain,r.wallet):''),tokenLabel(r),r.role==='governance_claim'?'—':transferAmount(r,'in'),r.role==='governance_claim'?'—':transferAmount(r,'out'),r.role==='governance_claim'?'—':transferAmount(r,'internal_in'),r.role==='governance_claim'?'—':transferAmount(r,'internal_out'),r.role==='governance_claim'?transferAmount(r,'claim'):'—',fmt(r.transfers+r.claims,0),fmt(r.activeDays,0)]):callout('No dated events retained for this selection. Check scan coverage; this is not evidence of zero movements.'))+
        (unverified.length?`<details class="holdings-detail"><summary>Unverified token activity (${unverified.length} daily rows)</summary><p class="sub">Unrecognized contracts may include imitation tokens or unsolicited transfers; not included in financial summaries. No assumption of authorization or value.</p>${table([periodLabel,'Chain / wallet','Token contract','In','Out','Events'],movementTotals(unverified,dailyMovementGroup),r=>[esc(r.day),esc(chain(r.chain)+' / '+roleLabel(r)),addressLink(r.chain,r.token),transferAmount(r,'in'),transferAmount(r,'out'),fmt(r.transfers+r.claims,0)])}</details>`:'')+
        (!staking&&scans.some(r=>arr(r.balance_reconciliation).length)?`<details class="holdings-detail"><summary>Wallet balance reconciliation</summary><p class="sub">Pinned snapshot balance change minus retained ERC-20 transfer net. Residuals are diagnostic; wrapping, rebasing and incomplete scans may affect them.</p>${table(['Network / wallet','Interval end','Token','Balance change','Transfer net','Residual','Status'],scans.flatMap(r=>arr(r.balance_reconciliation).map(t=>({...t,chain:r.chain,wallet:r.wallet,after_utc:r.after_utc}))).slice(0,200),r=>[esc(chain(r.chain))+' '+auditAddr(r.chain,r.wallet),esc(dt(r.after_utc)),tokenLabel(r),vaultAmount(signedWalletRawUnits(r.balance_delta_raw,r.decimals)),vaultAmount(signedWalletRawUnits(r.transfer_net_raw,r.decimals)),vaultAmount(signedWalletRawUnits(r.residual_raw,r.decimals)),esc(r.status)])}</details>`:'')+
        (!staking&&dailyRows.length&&(report.usd_scope||dailyRows.some(r=>num(r.price_usd)!==null))?dailyUsdFlows(dailyRows,report,dailyMovementGroup,periodLabel):'')+
        `<details class="holdings-detail"><summary>Transaction evidence (${events.length} shown, newest first; up to 200)</summary>${table(['UTC time','Chain / wallet','Token','Amount','From','To / recipient','Classification','Transaction'],events,r=>[esc(dt(new Date(r.timestamp*1000).toISOString())),esc(chain(r.chain)+' / '+roleLabel(r)),tokenLabel(r),eventAmount(r),auditAddr(r.chain,r.from),auditAddr(r.chain,r.to||r.recipient),esc(r.kind==='claim'?'Claim':r.movement_scope==='treasury_operating'?'Treasury ↔ operating':'Other transfer'),txLink(r.chain,r.transaction)])}</details>`+
        `<details class="holdings-detail"><summary>Archive scan coverage (${scans.length} intervals; latest 100)</summary><p class="sub">Wallet-wide ERC-20 log queries are bounded and may fail. Native transfers, older unobserved tokens and DeFi positions are not covered by this archive. Intervals may overlap or leave gaps.</p>${table(['Chain / wallet','Snapshot interval (UTC)','Incoming scan','Outgoing scan','Errors'],scans.slice(0,100),r=>[esc(chain(r.chain))+' '+auditAddr(r.chain,r.wallet),esc(dt(r.before_utc)+' → '+dt(r.after_utc)),esc(r.incoming_complete===true?'Complete as reported':'Incomplete'),esc(r.outgoing_complete===true?'Complete as reported':'Incomplete'),esc(arr(r.errors).join('; ')||'—')])}<p class="sub">Undated or unidentified claim/transfer rows excluded across archive: ${esc(report.undated_or_unidentified_rows??'—')}. Invalid reports: ${esc(report.invalid_reports??'—')}.</p></details>`);
}
function dailyUsdFlows(rows,report,mode='day',periodLabel='UTC day'){
    const groups=new Map();
    for(const r of rows){const bucket=movementBucket(r.day,mode);if(!bucket)continue;const key=JSON.stringify([bucket,r.chain,r.role,r.wallet||null]);let g=groups.get(key);if(!g){g={day:bucket,chain:r.chain,role:r.role,wallet:r.wallet,priced:0,count:0,fields:{},quotes:[]};groups.set(key,g);}g.count++;
        if(num(r.price_usd)===null)continue;g.priced++;g.quotes.push(r);
        for(const f of ['in','out','claim','internal_in','internal_out','external_in','external_out']){const v=num(r[f+'_usd']);if(v!==null)g.fields[f]=(g.fields[f]??0)+v;}}
    const groupsArray=[...groups.values()];
    return `<details class="holdings-detail" data-pref="treasury/daily-usd"><summary>USD movements · selected grouping</summary><p class="sub">${esc(report.usd_scope||'Indicative same-day price marks.')} Claims and mirrored internal transfers must not be added across accounts. USD sums use available original daily price marks only; incomplete pricing is partial, not zero.</p>${table([periodLabel,'Network / account','In · USD','Out · USD','Internal in','Internal out','External out','Claimed','Priced daily rows'],groupsArray,g=>[esc(g.day),esc(chain(g.chain)+' / '+(g.role==='governance_claim'?'Claims':g.role==='operating'?'Operating':'Treasury'))+(g.wallet?' · '+auditAddr(g.chain,g.wallet):''),g.role==='governance_claim'?'—':usd(g.fields.in),g.role==='governance_claim'?'—':usd(g.fields.out),g.role==='governance_claim'?'—':usd(g.fields.internal_in),g.role==='governance_claim'?'—':usd(g.fields.internal_out),g.role==='governance_claim'?'—':usd(g.fields.external_out),g.role==='governance_claim'?usd(g.fields.claim):'—',esc(g.priced+'/'+g.count)])}<details><summary>Historical price evidence</summary>${table(['UTC day','Network','Token','USD mark','Quote UTC','Source'],rows.filter(r=>num(r.price_usd)!==null),r=>[esc(r.day),esc(chain(r.chain)),addressLink(r.chain,r.token,r.token),usd(r.price_usd),num(r.price_timestamp)===null?'—':esc(dt(new Date(r.price_timestamp*1000).toISOString())),link(r.price_source,'Price quote')])}</details></details>`;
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
        (events.length?table(['UTC time','Chain / vault','Claimed units','Treasury match','Transaction'],events.slice(0,20),r=>[esc(auditClaimTime(r)),esc(chain(r.chain)+' / '+(r.vault||'Collateral '+r.collateral_index)),vaultAmount(r.claimed_units),exact(r)?yes(r.recipient_matches_configured_treasury):'—',txLink(r.chain,r.transaction)])+(events.length>20?'<p class="sub">Latest 20 events shown. Full archive: <a href="governance_daily.json">Recent archive JSON</a>.</p>':''):'<p class="sub">No retained claims for this selection. Missing intervals are not zero activity.</p>')+'</div>';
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
    const status=complete?'Claim scans complete':'Partial claim coverage';
    const origin=governanceOrigin==='local'?'Local audit override':'Published audit';
    const recipient=r=>exact.includes(r)?auditAddr(r.chain,r.recipient):'—';
    const claimText=claims.length?`${fmt(claims.length,0)} claim event(s) observed.`:complete?'No claim events found in this interval.':'No claim events retained; scan coverage is incomplete.';
    const outflowText=outflows.length?`${fmt(outflows.length,0)} monitored collateral outflow(s) observed.`:outflowComplete?'No monitored collateral outflows found in this interval.':'No outflows retained; scan coverage is incomplete.';
    return panel('Governance fee movements','Latest pinned snapshot interval and separately retained claim history. Pending changes are not amounts claimed; treasury outflows are not proven spending of a particular claim.',
        message+`<div class="audit-status"><strong>${esc(origin)} · ${esc(status)} (${checked}/${expected.length})</strong><span>${esc(dt(report.before_utc))} → ${esc(dt(report.after_utc))}${earlier?' · Earlier than dashboard snapshot':''}</span></div>`+
        '<h3>Latest audit interval</h3>'+kpis(kpi('Claim events',claims.length||complete?fmt(claims.length,0):'—',complete?'Complete as reported':'Observed, partial coverage'),kpi('Pending fee decreases',pending.length?fmt(pendingDrops.length,0):'—',pendingRises.length+' increases · '+pending.length+' comparable balances'),kpi('Treasury recipient matches',claims.length?fmt(matched.length,0):'—',claims.length?exact.length+' exact transfers':'No claims to match'),kpi('Monitored treasury outflows',outflows.length||outflowComplete?fmt(outflows.length,0):'—','Collateral tokens only'))+
        `<p class="sub audit-result">${esc(claimText)} ${esc(outflowText)}</p>`+
        (claims.length?'<h3>Claim transactions and recipients</h3>'+table(['Chain / vault','Claimed units','Block','Immediate recipient','Treasury match','Verification','Transaction'],claims,r=>[esc(chain(r.chain)+' / '+(r.vault||'Collateral '+r.collateral_index)),vaultAmount(r.claimed_units),fmt(r.block,0),recipient(r),exact.includes(r)?yes(r.recipient_matches_configured_treasury):'—',esc(r.recipient_status||'Unverified')+(arr(r.candidate_transfers).length?' '+detailsButton(arr(r.candidate_transfers).filter(t=>t&&typeof t==='object').map((t,i)=>['Candidate transfer '+(i+1),auditAddr(r.chain,t.to)+' · '+fmt(t.units,8)+' units'])):''),txLink(r.chain,r.transaction)]):'')+
        (outflows.length?'<h3>Treasury outgoing transfers</h3>'+table(['Chain / vault','Units','From','Destination','Block','Transaction'],outflows,r=>[esc(chain(r.chain)+' / '+(r.vault||'Unknown')),vaultAmount(r.units),auditAddr(r.chain,r.from),auditAddr(r.chain,r.to),fmt(r.block,0),txLink(r.chain,r.transaction)]):'')+
        governanceArchiveClaims()+
        `<details class="holdings-detail" data-pref="treasury/audit-balances"><summary>Pending balance changes</summary><p class="sub">Collateral units. Accruals may offset claims.</p>`+table(['Chain / vault','Before','After','Net change','Evidence'],pending,r=>[esc(chain(r.chain)+' / '+(r.vault||'Unknown')),fmt(r.before,8),fmt(r.after,8),colored(signed(r.net_change),num(r.net_change)),auditAddr(r.chain,r.token)])+'</details>'+
        `<details class="holdings-detail" data-pref="treasury/audit-coverage"><summary>Audit coverage (${checked}/${expected.length} claim scans)</summary>`+coverage+(issues.length?table(['Chain','Scan issue'],issues,r=>[esc(chain(r.chain)),esc(r.error)]):'<p class="sub">No reported scan errors in available chains.</p>')+'</details>'+controls);
}
function redrawGovernance(){if(data&&['#treasury','#sources'].includes('#'+currentRoute()))render();}
async function loadPublishedGovernance(explicit=false,background=false,inspectOnly=false,useCache=background){
    if(background&&local)return false;
    const before=governanceReport, beforeMessage=governanceMessage, beforeOrigin=governanceOrigin;
    if(governanceOrigin==='local'&&!explicit)return;
    const request=++governanceRequest;
    try{const raw=await freshText('governance_audit.json',useCache);if(raw.length>20000000)throw Error('Audit file exceeds 20 MB.');const report=validateGovernanceReport(JSON.parse(raw));if(request!==governanceRequest||background&&local)return false;if(background&&governanceReport&&Date.parse(report.after_utc)<Date.parse(governanceReport.after_utc))throw Error('Older audit received');if(inspectOnly||background&&!autoRefresh)return JSON.stringify(before)!==JSON.stringify(report);governanceReport=report;governanceOrigin='published';governanceMessage='';}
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

function operatingHistoryPanel(){
    const w=a().operating_wallet||{}, daily=a().operating_wallet_history||{}, day=String(data.observed_at).slice(0,10), rows=new Map(arr(daily.days).filter(r=>r.day<=day).map(r=>[r.day,r]));
    const current=arr(w.chains).filter(r=>r.collected);
    if(current.length){
        const chains=Object.fromEntries(current.map(r=>[r.chain,{usd:arr(r.tokens).length&&arr(r.tokens).every(t=>num(t.amount)!==null&&num(t.usd)!==null)?sum(...r.tokens.map(t=>t.usd)):null,native_balance:r.native_balance,tokens:Object.fromEntries(arr(r.tokens).map(t=>[String(t.token).toLowerCase(),t]))}]));
        rows.set(day,{day,observed_at:data.observed_at,usd:operatingSubtotal(),chains});
    }
    const history=[...rows.values()].sort((x,y)=>x.day.localeCompare(y.day)), days=({'1d':1,'7d':7,'30d':30,'365d':365})[operatingPeriod], cutoff=days?Date.parse(day)-days*86400000:-Infinity;
    const shown=history.filter(r=>Date.parse(r.day)>=cutoff), choices=new Map([['all','All chains · USD']]);
    for(const row of history)for(const [c,mark] of Object.entries(row.chains||{})){
        choices.set(c,chain(c)+' · USD');
        choices.set(c+'/native',chain(c)+' · Native currency (units)');
        for(const [token,t] of Object.entries(mark.tokens||{}))choices.set(c+'/'+token,chain(c)+' · '+displayTokenSymbol(t.symbol||'Token')+' ('+token.slice(0,6)+'…'+token.slice(-4)+')');
    }
    const selection=choices.has(operatingSeries)?operatingSeries:'all', [c,token]=selection.split('/'), title=choices.get(selection), mark=r=>r.chains?.[c], tokenMark=r=>mark(r)?.tokens?.[token];
    const series=selection==='all'?[chart('Total identified balance · USD',shown,'usd')]:token==='native'?[chart(title,shown,r=>mark(r)?.native_balance,v=>fmt(v,8))]:token?[chart(title+' · units',shown,r=>tokenMark(r)?.amount,v=>fmt(v,8)),chart(title+' · USD',shown,r=>tokenMark(r)?.usd)]:[chart(title,shown,r=>mark(r)?.usd)];
    return panel('Operating wallet history','Latest daily balances, using prices at each observation. USD changes include both token movements and price changes.',filterRow(selector('operatingPeriod',periodOptions.map(([k,label])=>[k,k==='all'?'All retained':label]),operatingPeriod),selector('operatingSeries',[...choices],selection))+`<p class="sub">${shown.length} retained days · ${link('https://debank.com/profile/'+(w.address||'0x467fa8933ec756a52b84bdcdd538b581450ba91f'),'Wallet portfolio')} · Reported ownership; unpriced native assets excluded from USD.</p>`+chartGroup(...series));
}
function operatingWalletPanel(){
    const w=a().operating_wallet||{}, address=w.address||'0x467fa8933ec756a52b84bdcdd538b581450ba91f';
    const core=arr(data.chains).map(c=>c.chain), rows=arr(w.chains);
    const treasuryAddress=c=>{const url=arr(data.chains).find(r=>r.chain===c)?.configured_treasury;return typeof url==='string'?url.split('/').pop():null;};
    const directory=core.flatMap(c=>[{chain:c,role:'DAO treasury',address:treasuryAddress(c),status:'Configured on-chain'},{chain:c,role:'Operating wallet',address,status:c==='arbitrum'?'Role manually confirmed':'Same address; network role unverified'}]);
    const tokens=rows.flatMap(r=>arr(r.tokens).map(t=>({...t,chain:r.chain,address:r.address,block:r.block})));
    const valued=tokens.filter(t=>num(t.usd)!==null), subtotal=valued.length?valued.reduce((n,t)=>n+Number(t.usd),0):null;
    return panel('Treasury accounts','DAO treasury and confirmed operating wallet.',
      kpis(kpi('DAO treasury · ERC-20',usd(s().wallet_erc20_usd),'Configured wallets across chains'),kpi('Operating wallet · known ERC-20',usd(subtotal),valued.length+'/'+tokens.length+' token reads valued'))+
      '<p class="sub">Operating wallet: '+addressLink('arbitrum',address,address)+' · Arbitrum role confirmed; other networks unverified. DAO treasury (Arbitrum): '+(treasuryAddress('arbitrum')?addressLink('arbitrum',treasuryAddress('arbitrum'),treasuryAddress('arbitrum')):'—')+'</p>'+
      bars(filtered(tokens).map(t=>[chain(t.chain)+' · '+displayTokenSymbol(t.symbol||'Token')+' · '+(num(t.amount)===null?'—':compactAmountLabel(Number(t.amount)))+' units',t.usd]),usd)+
      '<p class="sub">Portfolio: '+link('https://debank.com/profile/'+address,'Operating wallet')+' · '+link('https://debank.com/profile/0xc07eed650ab255190ca9766162cfb47cfdf72f3a','DAO treasury')+'</p>'+
      '<details class="holdings-detail"><summary>Wallet addresses by network</summary>'+table(['Account','Network','Wallet address','Ownership'],directory,r=>[esc(r.role),esc(chain(r.chain)),r.address?addressLink(r.chain,r.address,r.address):'—',esc(r.status)])+'</details>'+
      (!rows.some(r=>r.collected)?'<p class="sub">Requires a new Monitor snapshot. No balances assumed.</p>':table(['Network','Token','Units','USD','Block'],filtered(tokens),r=>[esc(chain(r.chain)),addressLink(r.chain,r.token,r.symbol||r.token),vaultAmount(r.amount),usd(r.usd),fmt(r.block,0)]))+
      table(['Network','Native units (unpriced)','Collection'],filtered(rows),r=>[esc(chain(r.chain)),vaultAmount(r.native_balance),esc(r.collected?'Observed':'Not collected')])+
      '<p class="sub">Known token balances. Excludes unpriced native assets and unidentified DeFi positions. Operating wallet role confirmed on Arbitrum; other network roles are not independently verified.</p>');
}
function observedDexVenue(c,emitter){
    const key=addressKey(emitter);if(!key)return '';
    const matches=arr(data.dex_positions).filter(p=>p.chain===c&&(addressKey(p.pool)===key||addressKey(p.manager)===key));
    const names=[...new Set(matches.map(p=>p.dex).filter(Boolean))];
    return names.length===1?names[0]+' (snapshot address match)':'';
}
function dexReceiptLabel(c,e){
    const v=e.pool_verification||{};
    if(v.status==='verified_pool'&&v.venue==='Uniswap V3')return esc(v.venue+' · Factory verified at block '+fmt(v.block,0))+' · '+addressLink(c,v.factory,'Factory');
    const labels={different_factory:'Different factory',factory_mismatch:'Factory pool mismatch',unavailable:'Verification unavailable',budget_exhausted:'Verification budget reached',unsupported_chain:'Verification unsupported on this chain'};
    return esc([observedDexVenue(c,e.emitter),labels[v.status]].filter(Boolean).join(' · ')||'Venue unverified');
}
function walletObservedRate(row){
    const r=row.observed_exchange_rate;
    if(!r||!addressKey(r.received_token)||!addressKey(r.sent_token)||!/^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(String(r.received_per_sent)))return '—';
    return esc(r.received_per_sent)+' '+addressLink(row.chain,r.received_token)+' / '+addressLink(row.chain,r.sent_token);
}
// All supported wallet exchange evidence, not just GNS. Keep candidates separate from verified swaps.
function supportedWalletExchanges(rows){
    const groups=new Map();
    for(const r of arr(rows)){
        const c=arr(data?.chains).find(x=>x.chain===r.chain),wallet=addressKey(r.wallet),tx=String(r.transaction||'').toLowerCase();
        const operating=wallet==='0x467fa8933ec756a52b84bdcdd538b581450ba91f'&&(r.chain==='arbitrum'||arr(a().operating_wallet?.chains).some(w=>w.chain===r.chain&&w.collected===true&&addressKey(w.address)===wallet));
        if(!c||!wallet||!/^0x[0-9a-f]{64}$/.test(tx)||!(wallet===addressKey(c.configured_treasury)||operating)||activityDay(r.day)===null)continue;
        const incoming=arr(r.incoming),outgoing=arr(r.outgoing),legs=[...incoming,...outgoing];
        if(!legs.length||legs.some(t=>!walletKnownToken({chain:r.chain,token:t.token})||!/^\d+$/.test(String(t.raw))||BigInt(t.raw)<=0n))continue;
        const events=arr(r.swap_events),liquidity=events.some(e=>e.category==='liquidity'),route=r.router_verification;
        if(!liquidity&&!events.some(e=>e.category==='swap'||e.category==='router')&&route?.status!=='verified_router_exchange'&&(!incoming.length||!outgoing.length))continue;
        const sent=addressKey(outgoing[0]?.token),received=addressKey(incoming[0]?.token),two=incoming.length===1&&outgoing.length===1&&sent!==received;
        const routed=two&&r.chain==='arbitrum'&&route?.status==='verified_router_exchange'&&addressKey(route.router)==='0x111111125421ca6dc452d289314280a0f8842a65'&&addressKey(route.wallet)===wallet&&route.net_raw?.[received]===String(incoming[0].raw)&&route.net_raw?.[sent]==='-'+String(outgoing[0].raw);
        const proof=events[0]?.pool_verification,pool=two&&events.length===1&&events[0].category==='swap'&&proof?.status==='verified_pool'&&r.pool_amount_comparison?.status==='amounts_match'&&[addressKey(proof.token0),addressKey(proof.token1)].includes(sent)&&[addressKey(proof.token0),addressKey(proof.token1)].includes(received);
        const verified=!liquidity&&(routed||pool),key=[r.chain,tx,wallet].join('/');
        const row={...r,transaction:tx,wallet,verified,exchangeStatus:liquidity?'Liquidity / mixed action':verified?'Verified swap':'Unverified exchange candidate',venue:verified?(routed?'1inch V6':'Verified pool'):'—'};
        const fingerprint=JSON.stringify([r.day,incoming.map(t=>[addressKey(t.token),String(t.raw),t.units]),outgoing.map(t=>[addressKey(t.token),String(t.raw),t.units]),row.exchangeStatus,row.venue]);
        const old=groups.get(key);if(!old)groups.set(key,{row,fingerprint});else if(old.fingerprint!==fingerprint)old.conflict=true;
    }
    return [...groups.values()].filter(x=>!x.conflict).map(x=>x.row).sort((a,b)=>b.day.localeCompare(a.day)||Number(b.timestamp||0)-Number(a.timestamp||0)||a.transaction.localeCompare(b.transaction));
}
function supportedWalletSwapsPanel(candidates){
    const rows=supportedWalletExchanges(candidates),verified=rows.filter(r=>r.verified),legs=(r,items)=>arr(items).map(t=>(t.units==null?esc(t.raw):vaultAmount(t.units))+' '+flowAssetCell({chain:r.chain,token:addressKey(t.token)})+(t.units==null?' (raw units)':'')).join('<br>')||'—';
    return panel('Wallet swaps & exchange evidence','All retained supported-token wallet exchange candidates for the selected dates and network; verified swaps are separate from liquidity actions and unverified candidates. Native transfers and unsupported routes may be missing.', '<span class="flow-preserve-links"></span>'+`<p class="sub">${verified.length} verified wallet swaps · ${rows.length-verified.length} other exchange / liquidity candidates. Verified asset conversions are excluded from external totals. Unverified candidates may still be included until reconciled.</p>`+(rows.length?table(['UTC date','Network / wallet','Sent','Received','Classification','Venue','Transaction'],rows,r=>[esc(r.day),esc(chain(r.chain))+' · '+addressLink(r.chain,r.wallet),legs(r,r.outgoing),legs(r,r.incoming),esc(r.exchangeStatus),esc(r.venue),txLink(r.chain,r.transaction)]):'<p class="sub">No supported exchange evidence retained for this selection. Not proof of zero swaps.</p>'));
}
function protocolGnsTrades(rows){
    const seen=new Set(),out=[];
    for(const r of arr(rows)){
        const c=arr(data.chains).find(x=>x.chain===r.chain),token=addressKey(c?.token),wallet=addressKey(r.wallet),tx=String(r.transaction||'').toLowerCase();
        const operating=wallet==='0x467fa8933ec756a52b84bdcdd538b581450ba91f'&&(r.chain==='arbitrum'||arr(a().operating_wallet?.chains).some(w=>w.chain===r.chain&&w.collected===true&&addressKey(w.address)===wallet));
        if(!token||!wallet||!/^0x[0-9a-f]{64}$/.test(tx)||!(wallet===addressKey(c?.configured_treasury)||operating))continue;
        const incoming=arr(r.incoming),outgoing=arr(r.outgoing),events=arr(r.swap_events);
        if(incoming.length!==1||outgoing.length!==1)continue;
        const route=r.router_verification, routed=r.chain==='arbitrum'&&route?.status==='verified_router_exchange'&&addressKey(route.router)==='0x111111125421ca6dc452d289314280a0f8842a65'&&addressKey(route.wallet)===wallet&&route.net_raw?.[addressKey(incoming[0].token)]===String(incoming[0].raw)&&route.net_raw?.[addressKey(outgoing[0].token)]==='-'+String(outgoing[0].raw);
        const pool=events.length===1&&events[0].category==='swap'&&events[0].pool_verification?.status==='verified_pool'&&r.pool_amount_comparison?.status==='amounts_match';if(!routed&&!pool)continue;
        const buy=addressKey(incoming[0].token)===token,sell=addressKey(outgoing[0].token)===token;
        if(buy===sell)continue;
        const g=buy?incoming[0]:outgoing[0],counter=buy?outgoing[0]:incoming[0],proof=events[0]?.pool_verification;
        if(!addressKey(counter.token)||(!routed&&(![addressKey(proof?.token0),addressKey(proof?.token1)].includes(token)||![addressKey(proof?.token0),addressKey(proof?.token1)].includes(addressKey(counter.token))))|| (routed&&!walletKnownToken({chain:r.chain,token:counter.token}))||!(num(g.units)>0)||!(num(counter.units)>0))continue;
        const key=r.chain+'/'+tx+'/'+wallet;if(seen.has(key))continue;seen.add(key);out.push({...r,side:buy?'Buy':'Sell',gns:g.units,counter,venue:routed?'1inch V6': 'Verified pool'});
    }return out;
}
// Aggregate only verified swaps in the loaded archive; no extrapolation across missing days.
function protocolGnsTradeRaw(value,decimals=18){
    const m=/^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(String(value??''));
    if(!m||m[1].length+(m[2]||'').length>100)return null;
    const exponent=Number(m[3]||0);if(!Number.isInteger(exponent)||Math.abs(exponent)>100)return null;
    const shift=decimals+exponent-(m[2]||'').length,n=BigInt(m[1]+(m[2]||''));
    if(shift>=0)return n*10n**BigInt(shift);
    const divisor=10n**BigInt(-shift);return n%divisor===0n?n/divisor:null;
}
function protocolGnsUniqueTrades(trades){
    const groups=new Map(),rows=[];let excluded=0;
    for(const r of trades){const key=r.chain+'/'+String(r.transaction).toLowerCase();if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
    for(const group of groups.values()){
        if(group.length!==1){excluded+=group.length;continue;}
        const r=group[0],raw=protocolGnsTradeRaw(r.gns),day=String(r.day||''),t=Date.parse(day);
        if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==day||raw===null||raw<=0n||!['Buy','Sell'].includes(r.side)){excluded++;continue;}
        rows.push({...r,gnsRaw:raw});
    }
    return {rows,excluded};
}
function protocolGnsTradeHistory(trades){
    const unique=protocolGnsUniqueTrades(trades),days=new Map();let bought=0n,sold=0n,count=0;
    for(const r of unique.rows){const raw=r.gnsRaw,day=r.day;
        const d=days.get(day)||{day,bought:0n,sold:0n,count:0};
        if(r.side==='Buy'){d.bought+=raw;bought+=raw;}else{d.sold+=raw;sold+=raw;}d.count++;count++;days.set(day,d);
    }
    const excluded=unique.excluded;
    let cumulative=0n;
    const rows=[...days.values()].sort((a,b)=>a.day.localeCompare(b.day)).map(d=>{const net=d.bought-d.sold;cumulative+=net;return {...d,net,cumulative};});
    return {rows,bought,sold,net:bought-sold,count,excluded};
}
// Volume-weighted execution rates, in the actual counter token (never assumed USD).
function protocolGnsExecutionRates(trades){
    const unique=protocolGnsUniqueTrades(trades),groups=new Map(),missing={Buy:0,Sell:0};
    for(const r of unique.rows){
        const token=addressKey(r.counter?.token),symbol=walletKnownToken({chain:r.chain,token}),counter=protocolGnsTradeRaw(r.counter?.units,36);
        if(!token||!symbol||counter===null||counter<=0n){missing[r.side]++;continue;}
        const key=JSON.stringify([r.chain,token,r.side]);
        const g=groups.get(key)||{chain:r.chain,token,symbol,side:r.side,gns:0n,counter:0n,count:0};
        g.gns+=r.gnsRaw;g.counter+=counter;g.count++;groups.set(key,g);
    }
    return {rows:[...groups.values()].sort((a,b)=>a.side.localeCompare(b.side)||a.chain.localeCompare(b.chain)||a.token.localeCompare(b.token)),missing,excluded:unique.excluded};
}
function protocolGnsExecutionRate(counter,gns){
    if(counter<=0n||gns<=0n)return '—';
    // Counter uses 36 fixed decimals, GNS 18; round the ratio to 10 decimals.
    const denominator=gns*10n**8n,rounded=(counter+denominator/2n)/denominator;
    if(rounded===0n)return '<0.0000000001';
    return signedWalletRawUnits(rounded,10).replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'');
}
function protocolGnsExecutionRatePanel(trades){
    const h=protocolGnsExecutionRates(trades),help='Volume-weighted execution price: total actual counter-token units exchanged divided by total GNS units for that side. Excludes separately paid fees. Different counter-token contracts are not combined or assumed equal to USD.';
    const card=(side,label)=>{
        const rows=h.rows.filter(r=>r.side===side),missing=h.missing[side];
        if(!rows.length)return kpi(label,'—',missing?'Counter-token evidence unavailable':side==='Buy'?'No verified buys observed':'No verified sells observed',help);
        if(rows.length!==1||missing)return kpi(label,'—',rows.length!==1?'Multiple counter contracts · see breakdown':'Incomplete counter evidence · see breakdown',help);
        const r=rows[0];return kpi(label,protocolGnsExecutionRate(r.counter,r.gns),displayTokenSymbol(r.symbol)+' / GNS · '+chain(r.chain)+' · '+r.count+' trades',help);
    };
    const details=h.rows.filter(r=>h.rows.filter(x=>x.side===r.side).length>1||h.missing[r.side]);
    return kpis(card('Buy','Average entry price'),card('Sell','Average exit price'))+(details.length?table(['Network','Counter asset','Side','GNS','Counter amount','Average price / GNS','Trades'],details,r=>[esc(chain(r.chain)),addressLink(r.chain,r.token,displayTokenSymbol(r.symbol)),esc(r.side),vaultAmount(signedWalletRawUnits(r.gns,18)),vaultAmount(signedWalletRawUnits(r.counter,36)),esc(protocolGnsExecutionRate(r.counter,r.gns)),fmt(r.count,0)]):'')+'<p class="sub">Volume-weighted observed execution rates in counter-token units; not USD marks or inventory cost basis.'+(h.missing.Buy+h.missing.Sell?' '+(h.missing.Buy+h.missing.Sell)+' trades lack usable counter-token evidence.':'')+'</p>';
}
const protocolGnsAmount=raw=>(raw<0n?'−':'')+exactVaultAmount(raw<0n?-raw:raw,18);
function protocolGnsTradeHistoryPanel(trades,showDaily=false){
    const h=protocolGnsTradeHistory(trades);if(!h.count)return h.excluded?callout('No unambiguous dated trades available for totals. '+h.excluded+' records excluded.') : '';
    const points=h.rows.map(r=>({day:r.day,net:Number(r.net)/1e18,cumulative:Number(r.cumulative)/1e18,bought:Number(r.bought)/1e18,sold:Number(r.sold)/1e18}));
    return kpis(tokenKpi('Observed GNS bought',signedWalletRawUnits(h.bought,18)),tokenKpi('Observed GNS sold',signedWalletRawUnits(h.sold,18)),tokenKpi('Net GNS acquired',signedWalletRawUnits(h.net,18)),kpi('Verified trades',fmt(h.count,0)))+protocolGnsExecutionRatePanel(trades)+
        '<p class="sub">Selected archive and network only · '+esc(h.rows[0].day)+' to '+esc(h.rows.at(-1).day)+' UTC. Totals cover observed trades, not complete protocol activity. Missing dates are not zero.'+(h.excluded?' '+h.excluded+' ambiguous or invalid records excluded from totals.':'')+'</p>'+
        chart('Cumulative observed net GNS acquired',points,'cumulative',fmt)+(showDaily?chartGroup(chart('Observed daily GNS bought',points,'bought',fmt),chart('Observed daily GNS sold',points,'sold',fmt)):'')+
        '<details class="holdings-detail"><summary>Daily trade totals</summary>'+table(['UTC date','GNS bought','GNS sold','Net GNS','Trades'],h.rows.slice().reverse(),r=>[esc(r.day),vaultAmount(signedWalletRawUnits(r.bought,18)),vaultAmount(signedWalletRawUnits(r.sold,18)),vaultAmount(signedWalletRawUnits(r.net,18)),fmt(r.count,0)])+'</details>';
}
// Cash-flow view shares the same verified trade classifier and transaction deduplication.
// Exact fixed-point addition: counter assets never combine across chain/contract.
function protocolGnsWalletFlows(trades,mode){
    const unique=protocolGnsUniqueTrades(trades),groups=new Map();let excluded=unique.excluded,bought=0n,sold=0n,count=0;
    for(const r of unique.rows){
        const token=addressKey(r.counter?.token),symbol=walletKnownToken({chain:r.chain,token}),counter=protocolGnsTradeRaw(r.counter?.units,36),day=movementBucket(r.day,mode);
        if(!token||!symbol||counter===null||counter<=0n||!day){excluded++;continue;}
        const key=JSON.stringify([day,r.chain,r.wallet,token]);
        const g=groups.get(key)||{day,chain:r.chain,wallet:r.wallet,token,symbol,gnsIn:0n,gnsOut:0n,counterIn:0n,counterOut:0n,count:0};
        if(r.side==='Buy'){g.gnsIn+=r.gnsRaw;g.counterOut+=counter;bought+=r.gnsRaw;}else{g.gnsOut+=r.gnsRaw;g.counterIn+=counter;sold+=r.gnsRaw;}
        g.count++;count++;groups.set(key,g);
    }
    return {rows:[...groups.values()].sort((a,b)=>b.day.localeCompare(a.day)||a.chain.localeCompare(b.chain)||a.wallet.localeCompare(b.wallet)||a.token.localeCompare(b.token)),bought,sold,count,excluded};
}
function walletGnsCashFlowPanel(candidates,mode,periodLabel,showTotals=true){
    const h=protocolGnsWalletFlows(protocolGnsTrades(candidates),mode),amount=(n,d)=>vaultAmount(signedWalletRawUnits(n,d).replace(/\.?0+$/,'').replace(/^[-]?$/,'0'));
    const noteText='Verified observed swaps only · selected network, archive and dates. GNS purchases are counter-token outflows; sales are counter-token inflows. Not revenue or expense. Counter tokens remain separate by contract. Operating-wallet attribution outside Arbitrum is unverified.';
    return '<div class="wallet-gns-flow"><h3>GNS trading flows '+info(noteText)+'</h3>'+(h.count?(showTotals?kpis(tokenKpi('GNS bought',signedWalletRawUnits(h.bought,18)),tokenKpi('GNS sold',signedWalletRawUnits(h.sold,18)),tokenKpi('Net GNS acquired',signedWalletRawUnits(h.bought-h.sold,18)),kpi('Verified trades',fmt(h.count,0))):'')+table([periodLabel,'Chain / wallet','Counter asset','GNS in · buys','GNS out · sells','Counter in · sales','Counter out · buys','Net counter flow','Trades'],h.rows,r=>[esc(r.day),esc(chain(r.chain))+' · '+addressLink(r.chain,r.wallet),addressLink(r.chain,r.token,displayTokenSymbol(r.symbol)),amount(r.gnsIn,18),amount(r.gnsOut,18),amount(r.counterIn,36),amount(r.counterOut,36),amount(r.counterIn-r.counterOut,36),fmt(r.count,0)]):'<p class="empty">No verified GNS trading flows in this selection. Missing evidence is not zero activity.</p>')+(h.excluded?'<p class="sub">'+h.excluded+' ambiguous, invalid or unrecognized-counter-token records excluded.</p>':'')+'<p class="sub">Asset conversions are shown separately from operational wallet flows; do not add these totals twice.</p></div>';
}
// Called with the same archive, chain and date selection as the wallet ledger.
function protocolGnsTradesPanel(candidates,mode,periodLabel){
    const trades=protocolGnsTrades(candidates);
    const verified=new Set(trades.map(r=>r.chain+'/'+r.transaction+'/'+r.wallet));
    const unmatched=candidates.filter(r=>!verified.has(r.chain+'/'+r.transaction+'/'+r.wallet)&&r.incoming?.length===1&&r.outgoing?.length===1&&[r.incoming[0],r.outgoing[0]].every(t=>walletKnownToken({chain:r.chain,token:t.token}))&&[r.incoming[0],r.outgoing[0]].some(t=>walletKnownToken({chain:r.chain,token:t.token})==='GNS'));
    const pending=unmatched.length?'<details class="holdings-detail"><summary>Unverified GNS exchange candidates ('+unmatched.length+')</summary><p class="sub">Matching observed token legs only; not counted as verified trades.</p>'+table(['Date UTC','Network','Sent','Received','Transaction'],unmatched,r=>[esc(r.day),esc(chain(r.chain)),vaultAmount(r.outgoing[0].units,walletKnownToken({chain:r.chain,token:r.outgoing[0].token})),vaultAmount(r.incoming[0].units,walletKnownToken({chain:r.chain,token:r.incoming[0].token})),txLink(r.chain,r.transaction)])+'</details>':'';
    const scope='<p class="sub">Archive: '+esc(dailyGovernance?.archive_month||'Recent retained observations')+' · '+esc(dailyGovernanceMessage||'')+'</p>';
    return panel('Protocol GNS buys & sells','Observed receipt-matched pool or router exchanges by configured DAO treasuries or the tracked operating wallet (attribution outside Arbitrum unverified). Partial evidence; excludes transfers, mint/burn, liquidity events and unsupported routes.',scope+(trades.length?protocolGnsTradeHistoryPanel(trades)+'<details class="holdings-detail"><summary>Verified trade transactions ('+trades.length+')</summary>'+table(['Date UTC','Network / wallet','Side','GNS','Counter-token amount','Counter-token / GNS','Venue','Transaction'],trades,r=>[esc(r.day),esc(chain(r.chain))+' · '+addressLink(r.chain,r.wallet),esc(r.side),vaultAmount(r.gns),vaultAmount(r.counter.units)+' '+addressLink(r.chain,r.counter.token,walletKnownToken({chain:r.chain,token:r.counter.token})||undefined),fmt(Number(r.counter.units)/Number(r.gns),8),esc(r.venue),txLink(r.chain,r.transaction)])+'</details>':'<p class="empty">No verified GNS buys or sells in the loaded evidence. This does not establish zero trading activity.</p>')+pending+walletGnsCashFlowPanel(candidates,mode,periodLabel,false));
}
function walletExchangePanel(){
    const r=dailyGovernance, rows=filtered(r?.wallet_exchange_candidates);
    const legs=(c,items)=>arr(items).map(t=>{const v=arr(data.vaults).find(v=>v.chain===c&&addressKey(v.asset)===addressKey(t.token));const w=arr(data.wallet_tokens).find(w=>w.chain===c&&addressKey(w.token)===addressKey(t.token));return esc(t.units??t.raw)+' '+addressLink(c,t.token,v?vaultCollateralUnit(v):displayTokenSymbol(w?.symbol)||undefined)+(t.units==null?' (raw units)':'');}).join('<br>')||'No observed leg';
    const period='<p class="sub">Archive selected above: '+esc(r?.archive_month||'Recent retained observations')+' · transaction evidence is not narrowed by the custom movement dates.</p>';
    return panel('Treasury swaps, liquidity & exchanges','Net observed ERC-20 legs per wallet and transaction. Supported swap and liquidity events are evidence. Where available, Uniswap V3 factory verification identifies the emitting pool at the receipt block, not wallet routing or attribution. One-sided liquidity evidence may be included. Native token movements and incomplete scans may be missing. Received / sent is an observed net wallet leg ratio for single verified pool swaps, not market price or slippage.',period+(Array.isArray(r?.wallet_exchange_candidates)?table(['Date UTC','Network / wallet','Sent','Received','Received / sent','Evidence','Transaction'],rows,x=>[esc(x.day),esc(chain(x.chain))+' · '+addressLink(x.chain,x.wallet),legs(x.chain,x.outgoing),legs(x.chain,x.incoming),walletObservedRate(x)+(x.pool_amount_comparison?'<br><small>'+esc(x.pool_amount_comparison.status==='amounts_match'?'Pool amounts match':'Pool amounts differ')+'</small>':''),esc(x.classification)+(arr(x.swap_events).length?'<details><summary>Event evidence</summary>'+arr(x.swap_events).map(e=>esc(e.event)+' · '+addressLink(x.chain,e.emitter)+' · '+dexReceiptLabel(x.chain,e)).join('<br>')+'</details>':''),txLink(x.chain,x.transaction)]):callout('Exchange history unavailable in this archive.')));
}
// All-history is explicitly loaded on the Swaps route only; do not inflate normal page payloads.
let swapHistoryArchive=null,swapHistoryBusy=false,swapHistoryMessage='',swapHistoryMode='recent',swapHistoryPage='1',swapHistoryFilter='all',swapHistoryRequest=0;
function mergeSwapArchiveCandidates(reports){return reports.flatMap(r=>arr(r?.wallet_exchange_candidates));}
async function loadSwapHistory(){
    const request=++swapHistoryRequest;swapHistoryBusy=true;swapHistoryMessage='';
    if(data&&currentRoute()==='treasury'&&treasuryView==='swaps')render();
    try{
        const read=async(file,month)=>{const raw=await freshText(file,Boolean(month));if(raw.length>50000000)throw Error('Archive too large');const v=JSON.parse(raw);if(v.schema!==1||!Array.isArray(v.wallet_exchange_candidates)||month&&v.archive_month!==month)throw Error('Invalid swap archive');return v;};
        const recent=await read('governance_daily.json'),months=[...new Set(arr(recent.archive_months).filter(m=>typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m)))].sort();
        const reports=[{wallet_exchange_candidates:recent.wallet_exchange_candidates}],loaded=[],missing=[];
        for(const m of months){if(request!==swapHistoryRequest)return;try{const monthly=await read('governance-'+m+'.json',m);reports.push({wallet_exchange_candidates:monthly.wallet_exchange_candidates});loaded.push(m);}catch{missing.push(m);}}
        if(request!==swapHistoryRequest)return;
        swapHistoryArchive={candidates:mergeSwapArchiveCandidates(reports),loaded,missing,observedAt:new Date().toISOString()};
    }catch{if(request===swapHistoryRequest)swapHistoryMessage='All-history load failed; previous history retained if available.';}
    finally{if(request===swapHistoryRequest){swapHistoryBusy=false;if(data&&currentRoute()==='treasury'&&treasuryView==='swaps')render();}}
}
function treasurySwapSide(r){const token=addressKey(arr(data?.chains).find(c=>c.chain===r.chain)?.token);if(!token)return null;const buy=arr(r.incoming).some(t=>addressKey(t.token)===token),sell=arr(r.outgoing).some(t=>addressKey(t.token)===token);return buy===sell?null:buy?'Buy':'Sell';}
function treasurySwapSelection(candidates,filter='all',page='1'){
    const rows=supportedWalletExchanges(candidates),shown=rows.filter(r=>filter==='all'||filter==='verified'&&r.verified||filter==='candidate'&&!r.verified||['Buy','Sell'].includes(filter)&&r.verified&&treasurySwapSide(r)===filter),pages=Math.max(1,Math.ceil(shown.length/100)),current=Math.max(1,Math.min(pages,Math.trunc(Number(page))||1));
    return {rows,shown,items:shown.slice((current-1)*100,current*100),pages,current};
}
function treasurySwapsPage(){
    const all=swapHistoryMode==='all',report=dailyGovernance,archive=all?swapHistoryArchive:null;
    const source=all?archive?.candidates:report?.wallet_exchange_candidates;
    const controls=`<div class="wallet-movement-controls">${selector('swapHistoryMode',[['recent','Selected recent / monthly archive'],['all','All published history (on demand)']],swapHistoryMode)}${!all?selector('dailyMovementMonth',[['recent','Recent 90 calendar days'],...dailyArchiveMonths.map(m=>[m,m])],dailyMovementMonth):'<button type="button" id="swapHistoryLoad"'+(swapHistoryBusy?' disabled':'')+'>'+(swapHistoryBusy?'Loading history…':archive?'Reload history':'Load all published history')+'</button>'}<form id="walletMovementRange" class="wallet-date-range"><div class="filters"><label for="walletMovementFrom">From (UTC)</label><input id="walletMovementFrom" type="date" value="${esc(dailyMovementFrom)}"></div><div class="filters"><label for="walletMovementTo">To (UTC)</label><input id="walletMovementTo" type="date" value="${esc(dailyMovementTo)}"></div><div class="wallet-date-actions"><button type="submit">Apply</button><button type="button" id="walletMovementClear">Clear</button></div></form></div>`;
    const note=all?(archive?'Recent archive + '+archive.loaded.length+' published months loaded · '+esc(dt(archive.observedAt))+' · '+(archive.missing.length?'Missing months: '+esc(archive.missing.join(', ')):'All advertised months loaded')+'. Reload to include later publications.':'Load all available monthly archives explicitly; ordinary pages do not download them.'):('Selected archive: '+esc(report?.archive_month||'Recent retained observations'));
    const top=panel('Swaps','Protocol-wallet asset conversions only; not trader activity or operating expenditure.',controls+'<p class="sub">'+note+' Historical scan coverage is incomplete; not proof of all lifetime trades.</p>'+(swapHistoryMessage?callout(swapHistoryMessage):'')+(!all&&dailyGovernanceMessage?callout(dailyGovernanceMessage):''));
    if(!Array.isArray(source))return top+callout('No swap archive loaded for this selection.');
    const selected=filtered(source).filter(r=>activityDay(r.day)!==null&&(!dailyMovementFrom||r.day>=dailyMovementFrom)&&(!dailyMovementTo||r.day<=dailyMovementTo));
    const p=treasurySwapSelection(selected,swapHistoryFilter,swapHistoryPage),verified=p.rows.filter(r=>r.verified),trades=protocolGnsTrades(verified);
    const legs=(r,items)=>arr(items).map(t=>(t.units==null?esc(t.raw):vaultAmount(t.units))+' '+flowAssetCell({chain:r.chain,token:addressKey(t.token)})+(t.units==null?' (raw units)':'')).join('<br>')||'—';
    return top+panel('Protocol GNS buys & sells','Receipt-matched DAO / operating wallet exchanges. Amounts are observed execution legs, excluding separately paid fees. Other-network operating-wallet attribution remains unverified.', '<span class="flow-preserve-links"></span>'+(trades.length?protocolGnsTradeHistoryPanel(trades,true):callout('No verified GNS buys or sells in this selection. Missing evidence is not zero activity.'))+walletGnsCashFlowPanel(verified,'month','UTC month',false))+
        panel('All wallet swaps','Verified conversions and separate unverified exchange / liquidity candidates. Spam and unsupported token contracts excluded.', '<span class="flow-preserve-links"></span>'+`<div class="wallet-movement-controls">${selector('swapHistoryFilter',[['all','All exchange evidence'],['verified','Verified swaps'],['Buy','GNS buys'],['Sell','GNS sells'],['candidate','Unverified / liquidity candidates']],swapHistoryFilter)}${selector('swapHistoryPage',Array.from({length:p.pages},(_,i)=>[String(i+1),'Page '+(i+1)+' / '+p.pages]),String(p.current))}</div><p class="sub">${verified.length} verified swaps · ${p.rows.length-verified.length} other candidates · ${p.shown.length} matching · Page ${p.current}/${p.pages}</p>`+(p.items.length?table(['UTC date','Network / wallet','GNS side','Sent','Received','Counter units / GNS','Classification','Venue','Transaction'],p.items,r=>{const side=r.verified?treasurySwapSide(r):null,g=side==='Buy'?r.incoming[0]:r.outgoing[0],counter=side==='Buy'?r.outgoing[0]:r.incoming[0];return [esc(r.day),esc(chain(r.chain))+' · '+addressLink(r.chain,r.wallet),esc(side||'—'),legs(r,r.outgoing),legs(r,r.incoming),side&&num(g?.units)>0&&num(counter?.units)>0?fmt(Number(counter.units)/Number(g.units),8)+' '+esc(walletKnownToken({chain:r.chain,token:counter.token})||''):'—',esc(r.exchangeStatus),esc(r.venue),txLink(r.chain,r.transaction)];},true):'<p class="sub">No matching exchange evidence retained.</p>'));
}
let treasuryView='balances';
// Collectibles can contain both accrued fees and previously removed principal.
function dexFeeBounds(t, dollars=false){
    const b=t?.fee_bounds, suffix=dollars?'_usd':'', read=v=>typeof v==='number'||typeof v==='string'&&v.trim()!==''?num(v):null;
    if(!['bounded','exact_zero'].includes(b?.status))return null;
    const lower=read(b['fee_lower'+suffix]),upper=read(b['fee_upper'+suffix]),removed=read(b['removed_principal_upper'+suffix]),collectible=read(t['collectible'+suffix]);
    if([lower,upper,removed,collectible].some(v=>v===null||v<0))return null;
    const near=(a,b)=>Math.abs(a-b)<=Math.max(Math.abs(a),Math.abs(b))*1e-10;
    if(lower>upper||removed>upper||!near(upper,collectible)||!near(lower+removed,upper)||b.status==='exact_zero'&&upper!==0)return null;
    return {lower,upper,removed};
}
function dexFeeSummary(positions){
    const rows=positions.flatMap(p=>arr(p.tokens).map(t=>({p,t,units:dexFeeBounds(t),usd:dexFeeBounds(t,true)})));
    const covered=positions.filter(p=>arr(p.tokens).length===2&&new Set(p.tokens.map(t=>t.token).filter(Boolean)).size===2&&p.tokens.every(t=>dexFeeBounds(t)&&dexFeeBounds(t,true)));
    const totals=covered.flatMap(p=>p.tokens.map(t=>dexFeeBounds(t,true)));
    const subtotal=k=>totals.length?sum(...totals.map(t=>t[k])):null;
    return {rows,covered:covered.length,total:positions.length,lower:subtotal('lower'),upper:subtotal('upper'),removed:subtotal('removed')};
}
function dexFeeBoundsPanel(positions){
    const f=dexFeeSummary(positions), range=(b,format)=>b?`${format(b.lower)} – ${format(b.upper)}`:'—';
    return panel('LP principal & collectible fee bounds','Only identified LP positions. Collectibles may include previously removed principal; fee bounds are not realized trading revenue.',kpis(dollarKpi('Collectible fee lower bound',f.lower,'Covered positions only'),dollarKpi('Collectible fee upper bound',f.upper,'Covered positions only'),dollarKpi('Possible removed principal ≤',f.removed,'Within collectibles, not additional assets'),kpi('Fully USD-covered positions',`${f.covered} / ${f.total}`,'Both assets require valid bounds and USD marks'))+table(['Chain / DEX','NFT','Token','Active principal (units)','Collectible (units)','Fee range (units)','Fee range (USD)','Removed principal upper (units)','Coverage'],f.rows,({p,t,units,usd:b})=>[esc(chain(p.chain)+' / '+p.dex),nftLink(p),esc(displayTokenSymbol(t.symbol||'Token')),vaultAmount(t.principal),vaultAmount(t.collectible),range(units,vaultAmount),units?range(b,vaultDollar):'—',units?vaultAmount(units.removed):'—',esc(!units?'Bounds unavailable':!b?'USD unavailable':'Bounded')])+`<p class="sub">No additional assets are added to treasury totals. Fee upper bounds and possible removed principal overlap. Older snapshots may lack bounds.</p>`);
}
function treasuryChainBalancesPanel(){
    const rows=arr(a().balances_by_chain), z=s();
    const series=[['Wallet balances','wallet_usd'],['DEX principal and collectibles','dex_usd'],['Pending governance fees','pending_gov_usd'],['Address-held vault positions','address_held_vault_usd']];
    return panel('Consolidated balances','Separate USD-valued components by network; vault holdings are not added to the gross protocol asset estimate here.',series.map(([label,key])=>'<div class="financial-comparison-group"><h4>'+esc(label)+'</h4>'+bars(rows.map(r=>[chain(r.chain),r[key]]),usd)+'</div>').join('')+researchDetails('treasury/chain-balances','Exact chain balances and fee shares',()=>table(['Chain','Wallet','DEX','Pending fees','Fee share','Vaults'],rows,r=>[esc(chain(r.chain)),usd(r.wallet_usd),usd(r.dex_usd),usd(r.pending_gov_usd),num(r.pending_gov_share_pct)===null?shares(r.pending_gov_usd,z.pending_gov_usd):pct(r.pending_gov_share_pct),usd(r.address_held_vault_usd)])));
}
function treasuryTokenBalancesPanel(){
    const rows=walletGroups(),label=r=>String(r.symbol).replace(/^ggns$/i,'gGNS');
    return panel('Wallet balances by token','Configured wallet ERC-20 holdings grouped by configured token symbol across chains; native GNS separate from lookalikes. Wrapped/bridged versions may share a symbol. Missing balances or prices are not zero; DEX/vault holdings are excluded.',bars(rows.map(r=>[label(r)+' · '+(num(r.units)===null?'—':compactAmountLabel(Number(r.units)))+' units · '+r.read+'/'+r.count+' reads',r.usd]),usd)+researchDetails('treasury/token-balances','Exact token quantities and coverage',()=>table(['Token','Total units','USD value','Chains','Balance reads'],rows,r=>[esc(label(r)),vaultAmount(r.units),usd(r.usd),esc(r.chains.map(chain).join(', ')),esc(r.read+'/'+r.count)]))+researchDetails('treasury/wallet-chain-detail','Wallet balances — chain detail',table(['Chain','Token','Units','USD','Wallet'],filtered(data.wallet_tokens),r=>[esc(chain(r.chain)),link(r.token,r.symbol),vaultAmount(r.amount),usd(r.usd),link(r.wallet,'Wallet')])));
}
// Use the same selected chain scope for collateral rows, USD total and detailed evidence.
function governanceFeeCollateralSummary(rows,vaults){
    const valid=v=>((typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&num(v)!==null&&num(v)>=0)?num(v):null;
    const key=r=>r?.chain&&r?.vault?String(r.chain)+'/'+String(r.vault).toLowerCase():null;
    const counts=new Map(), expected=new Set();
    for(const r of rows){const k=key(r);if(k)counts.set(k,(counts.get(k)||0)+1);}
    for(const r of vaults){const k=key(r);if(k)expected.add(k);}
    const unique=rows.filter(r=>key(r)&&counts.get(key(r))===1), groups=new Map();
    const symbols={ggns:'GNS',gusdc:'USDC',geth:'WETH',gdai:'DAI',gbtcusd:'BTCUSD',gusdm:'USDm'};
    for(const r of unique){
        const label=symbols[String(r.vault).toLowerCase()]||chain(r.chain)+' / '+String(r.vault);
        if(!groups.has(label))groups.set(label,[]);groups.get(label).push(r);
    }
    const priced=unique.filter(r=>valid(r.pending)!==null&&valid(r.usd)!==null), knownTotal=priced.length?sum(...priced.map(r=>valid(r.usd))):null;
    const complete=expected.size>0&&expected.size===vaults.length&&rows.length===expected.size&&priced.length===expected.size&&priced.every(r=>expected.has(key(r)));
    const grouped=Array.from(groups,([collateral,items])=>{
        const marks=items.filter(r=>valid(r.pending)!==null&&valid(r.usd)!==null);
        return {collateral,known_chains:new Set(items.map(r=>r.chain)).size,pending_token_units:sum(...items.map(r=>valid(r.pending))),known_usd:marks.length?sum(...marks.map(r=>valid(r.usd))):null,priced:marks.length,count:items.length};
    });
    return {grouped,knownTotal,complete,priced:priced.length,expected:expected.size,returned:rows.length,duplicates:rows.length-unique.length};
}
function governanceFeesByCollateralPanel(){
    const f=governanceFeeCollateralSummary(filtered(data.governance_fees),filtered(data.vaults));
    const scope=selectedChain==='all'?'All configured chains':chain(selectedChain);
    const coverage=`${f.priced} priced / ${f.expected} configured vaults · ${f.returned} fee readings`+(f.duplicates?` · ${f.duplicates} duplicate or unidentified readings excluded`:'');
    const rows=[...f.grouped,{collateral:f.complete?'Total':'Priced subtotal',is_total:true,known_usd:f.knownTotal}];
    return panel('Governance fees by collateral',scope+' · Current pending balances, not period revenue. Shares refer to the priced subtotal.',table(['Collateral','Chains','Pending units','USD','Share'],rows,r=>[esc(r.collateral),r.is_total?'—':fmt(r.known_chains,0),r.is_total?'—':vaultAmount(r.pending_token_units),usd(r.known_usd),shares(r.known_usd,f.knownTotal)])+`<p class="sub">${esc(coverage)} · ${f.complete?'All configured vault fee readings priced':'Incomplete coverage; a full USD total is unavailable'}.</p>`);
}
function treasury(){const heading=head('Treasury & POL','Identified assets, accrued governance fees, protocol-owned liquidity and historical balances.')+sectionTabs('treasury-view',treasuryView,[['balances','Balances'],['history','Asset history'],['liquidity','Liquidity positions'],['fees','Governance fees'],['activity','Operational costs'],['swaps','Swaps'],['transactions','Wallet tx']]);
if(treasuryView==='swaps')return heading+chooseChain()+treasurySwapsPage();
if(treasuryView==='activity')return heading+chooseChain()+dailyMovementPanel('treasury','external');
if(treasuryView==='transactions')return heading+chooseChain()+dailyMovementPanel('treasury','ledger')+researchDetails('treasury/boundary','Reconciled treasury token flows',()=>delistingTreasuryAccounting())+researchDetails('treasury/vault-receipts','Vault receipts and collateral reconciliation',()=>protocolReceiptPanel()+vaultWalletTransferPanel()+ocReconciliationPanel());
if(treasuryView==='history')return heading+assetHistory()+treasuryMovementsPanel()+treasuryInventoryPanel()+operatingHistoryPanel();
if(treasuryView==='fees')return heading+chooseChain()+governanceFeesByCollateralPanel()+panel('Pending fee evidence','Balances at pinned blocks',table(['Chain / vault','Pending units','USD','Diamond balance','Coverage','Treasury','Diamond','Token'],filtered(data.governance_fees),r=>[esc(chain(r.chain)+' / '+r.vault),vaultAmount(r.pending),usd(r.usd),vaultAmount(r.diamond_balance),yes(r.balance_at_least_pending),link(r.configured_treasury,'Wallet'),link(r.diamond,'Diamond'),link(r.token,'Token')]))+governanceMovementPanel();
if(treasuryView==='liquidity')return heading+chooseChain()+treasuryLpInventoryPanel(selectedChain)+panel('DEX positions','Assets are distinct tokens in each recorded LP position. Token amounts show position principal and collectibles, not whole-pool reserves.',table(['Chain / DEX','NFT','Pair','Assets','Position token amounts','Principal','Collectible','Total','Pool','Owner','Manager'],filtered(data.dex_positions),r=>[esc(chain(r.chain)+' / '+r.dex),nftLink(r),arr(r.tokens).map(t=>link(t.token,displayTokenSymbol(t.symbol||'Token').toUpperCase().replace(/^GGNS$/,'gGNS'))).join(' / '),fmt(dexAssets(r),0),dexAmounts(r),vaultDollar(r.principal_usd),vaultDollar(r.collectible_usd),vaultDollar(r.total_usd),link(r.pool,'Pool'),link(r.owner,'Wallet'),link(r.manager,'Manager')]))+dexFeeBoundsPanel(filtered(data.dex_positions))+dexPositionRanges(filtered(data.dex_positions))+panel('Address-held vault shares','Beneficial ownership and restrictions not established',table(['Chain / vault','Shares','Share','Underlying','USD','Wallet'],filtered(data.vault_holdings),r=>[vaultLink(r),vaultAmount(r.shares),pct(r.share_pct),vaultAmount(r.underlying),usd(r.usd),link(r.wallet,'Wallet')]));
return heading+protocolAssetsPanel()+chooseChain()+operatingWalletPanel()+treasuryChainBalancesPanel()+treasuryTokenBalancesPanel();}
function burnAddressDetails(){
    const chains=arr(data.chains),rows=chains.flatMap(c=>arr(c.supply?.sinks).map(r=>({...r,chain:c.chain,block:c.block??c.block_number}))),covered=chains.filter(c=>arr(c.supply?.sinks).length&&arr(c.supply.sinks).every(r=>num(r.balance)!==null));
    return `<details class="holdings-detail burn-address-list"><summary>Burn addresses</summary><p class="sub">${covered.length}/${chains.length} collected chains have balances for their listed sinks. Configured nonzero addresses are assumed inaccessible; this is not proof of permanent destruction. Transfers to the zero address that reduce totalSupply are contract burns, not additional sink balances.</p>`+table(['Chain','Burn address','GNS balance','Classification'],rows,r=>[esc(chain(r.chain)),addressLink(r.chain,r.address,r.address),fmt(r.balance,8),esc(r.reason||'Configured sink (assumption)')])+'<p class="sub">These are the sinks listed in the latest snapshot; other addresses or deployments may be missing.</p></details>';
}
function reconciliationEvidence(r){
    if(r.evidence_source==='supply_only_index')return 'Supply-only index';
    if(r.evidence_source==='shared_index'||r.coverage_complete===true)return 'Shared index';
    return '—';
}
function reconciliationCoverageDetails(rows){
    const reasons={index_not_available:'Index unavailable',range_incomplete:'Missing indexed blocks',decimals_unverified:'Token decimals unverified',sink_scope_mismatch:'Burn sink scope mismatch',supply_read_unavailable:'Supply read unavailable',event_comparison_available:'Event comparison available'};
    const statuses={no_pinned_snapshot:'No pinned snapshot',no_matching_rpc:'No matching RPC',single_block_failure:'Single-block log query failed',budget_exhausted:'Scan budget exhausted',time_budget_exhausted:'Time budget exhausted',at_head:'Index at snapshot head',index_error:'Index error',index_scope_changed:'Index scope changed',snapshot_older_than_index:'Snapshot older than index',scope_mismatch:'Token scope or decimals mismatch',invalid_interval:'Invalid snapshot interval',complete:'Complete'};
    const range=(a,b)=>a==null||b==null?'—':`${fmt(a,0)} – ${fmt(b,0)}`;
    const missing=c=>arr(c.missing_ranges).map(x=>range(x[0],x[1])).join('; ')||'—';
    const failure=c=>Array.isArray(c.last_failed_range)?range(...c.last_failed_range)+' · '+(c.last_failure_type||'Error'):'—';
    const independent=rows.filter(r=>r.event_coverage?.independent_supply_scan);
    const extra=independent.length?'<h4>Independent GNS transfer scan</h4><p class="sub">Exact snapshot intervals, excluding vault and governance events. A complete supply-only scan does not establish vault attribution or fee-claim history.</p>'+table(['Chain','Shared scan status','Supply-only status','Covered blocks','Coverage','Missing ranges','Last failed attempt'],independent,r=>{const c=r.event_coverage.independent_supply_scan,j=r.event_coverage.shared_index||{};return [esc(chain(r.chain)),esc(statuses[j.scan_status]||'Not recorded'),esc(statuses[c.scan_status]||'Not recorded'),c.covered_blocks==null||c.requested_blocks==null?'—':fmt(c.covered_blocks,0)+' / '+fmt(c.requested_blocks,0),c.coverage_pct==null?'—':fmt(c.coverage_pct,2)+'%',esc(missing(c)),esc(failure(c))];}):'';
    return '<details class="holdings-detail"><summary>Event indexing coverage</summary>'+table(['Chain','Evidence','Required blocks','Indexed blocks','Coverage','Missing ranges','Reason','Scan status','Last failed attempt'],rows,r=>{const c=r.event_coverage||{};return [esc(chain(r.chain)),esc(reconciliationEvidence(r)),esc(range(r.from_block==null?null:r.from_block+1,r.to_block)),esc(range(c.indexed_from_block,c.indexed_to_block)),c.coverage_pct==null?'—':fmt(c.coverage_pct,2)+'%',esc(missing(c)),esc(reasons[c.reason]||'Not collected'),esc(statuses[c.scan_status]||'Not recorded'),esc(failure(c))];})+extra+'</details>';
}
function supplyReconciliationPanel(){
    const h=data.history||{},rows=arr(h.snapshot_reconciliation),total=h.snapshot_reconciliation_total||{};
    const expected=['arbitrum','base','polygon','megaeth'];
    const matched=expected.filter(c=>rows.filter(r=>r.chain===c).length===1&&rows.find(r=>r.chain===c)?.status==='reconciled').length;
    return panel('Mint & burn reconciliation','Latest indexed snapshot interval. Chain-local changes may include bridging; this is not global issuance.',kpis(kpi('Reconciled chains',matched+' / '+expected.length),tokenKpi('Contract supply change',total.contract_supply_delta),tokenKpi('Indexed net change',total.event_net))+table(['Chain','Status','Evidence','Supply change','Indexed net','Residual','Effective residual'],expected.map(c=>rows.find(r=>r.chain===c)||{chain:c}),r=>[esc(chain(r.chain)),esc(r.status||'Unavailable'),esc(reconciliationEvidence(r)),fmt(r.contract_supply_delta,6),fmt(r.event_net,6),fmt(r.supply_residual,8),fmt(r.effective_residual,8)])+reconciliationCoverageDetails(expected.map(c=>rows.find(r=>r.chain===c)||{chain:c}))+'<p class="sub">A zero total residual does not prove individual chains reconcile. <a href="#history">View mint and burn history</a>.</p>');
}
function inventoryReconciliationPanel(){
    const r=audit().inventory_reconciliation;
    if(!r)return panel('Supply inventory reconciliation','', '<p class="sub">Not collected. Requires Monitor v0.6.41 or later.</p>');
    const labels={reconciled:'Reconciled',pinned_block_unavailable_or_stale:'Missing / stale pinned block',inventory_incomplete:'Incomplete inventory',inventory_mismatch:'Inventory mismatch',aggregate_unavailable:'Aggregate unavailable',aggregate_mismatch:'Aggregate mismatch',four_chain_unavailable:'Four-chain inventory unavailable',child_inventory_unavailable:'ApeChain inventory unavailable',mapping_or_pins_unverified:'Mapping / pinned blocks unverified',token_decimals_unverified:'Token decimals unverified',escrow_unavailable_or_invalid:'Escrow unavailable / invalid',backing_not_matched:'Backing not matched',unverified:'Unverified'};
    const status=v=>labels[v]||'Unavailable';
    const amount=v=>vaultAmount(v);
    // Residuals must not be rounded to zero. Preserve the collector's decimal text.
    const residual=v=>num(v)===null?'—':`<span title="${esc(String(v))}">${esc(String(v))}</span>`;
    const four=r.four_chain_status==='reconciled'?r.four_chain_effective_gns:null;
    const adjusted=r.canonical_status==='reconciled'&&four!==null?r.canonical_adjusted_gns:null;
    return panel('Supply inventory reconciliation','Fresh pinned inventories and the canonical ApeChain route only. Other escrows and in-flight transfers remain unverified.',
        kpis(tokenKpi('Four-chain inventory',four,status(r.four_chain_status)),tokenKpi('Canonical escrow-adjusted supply',adjusted,status(r.canonical_status)),kpi('Global supply','Unverified','Other routes and legacy liabilities unresolved'))+
        table(['Chain','Inventory status','Contract supply (GNS)','Burn sinks (GNS)','Effective (GNS)','Residual (GNS)'],arr(r.chains),x=>[esc(chain(x.chain)),esc(status(x.status)),amount(x.gross_gns),amount(x.sink_gns),amount(x.effective_gns),residual(x.residual_gns)])+
        table(['Check','GNS'],[['Four-chain aggregate residual',r.four_chain_residual_gns],['Five-chain sum before escrow deduction',r.five_chain_unadjusted_gns],['Canonical gateway escrow (observed)',r.canonical_escrow_gns],['Escrow minus child contract supply',r.canonical_backing_residual_gns]],x=>[esc(x[0]),x[0].includes('residual')||x[0].includes('minus')?residual(x[1]):amount(x[1])]));
}
let legacyHistorySeries='remaining_budget_ceiling_gns';
const legacyHistoryOptions=[['remaining_budget_ceiling_gns','Conditional remaining NFT budget (GNS)'],['identified_unretired_gns','Outstanding NFT equivalent (GNS)'],['matched_tier_gns','Matched-tier NFT equivalent (GNS)'],['combined_legacy_gns','Combined legacy equivalent (GNS)'],['theoretical_supply_gns','Theoretical GNS including GFARM2 and NFTs'],['retirement_custody_count','Observed retirement custody (NFTs)'],['distinct_retirement_evidence_ids','Distinct retirement evidence (NFTs)'],['receipt_verified_nfts','Receipt-verified NFTs at observation'],['receipt_verified_minted_gns','Receipt-verified GNS minted at observation'],['theoretical_ceiling_supply_gns','Conditional theoretical supply (GNS)']];
// Receipt evidence and custody are deliberately separate: historical minting is
// already reflected in effective supply, and unaccounted cap is not a liability.
function multichainNftClaimsPanel(n, cutoff=-Infinity, end=Infinity){
    const c=n.multichain_claims;
    if(!c||!c.schema)return callout('Multichain NFT claim index not collected: refresh Monitor and publish a new snapshot.');
    const totals=c.totals||{}, networks=['arbitrum','polygon'];
    const cutoffTime=Date.parse(data.observed_at);
    const daily=new Map();let count=0,mint=0,locked=0,unlocked=0,penalty=0;
    const events=arr(c.rows).filter(r=>Date.parse(r.observed_at)<=cutoffTime).sort((a,b)=>Date.parse(a.observed_at)-Date.parse(b.observed_at));
    for(const r of events){count+=arr(r.nfts).length;mint+=num(r.minted_gns)??0;penalty+=num(r.penalty_gns)??0;if(r.locked)locked+=num(r.claim_gns)??0;else unlocked+=num(r.claim_gns)??0;const day=String(r.observed_at).slice(0,10);daily.set(day,{day,count,mint,locked,unlocked,penalty});}
    const history=[...daily.values()].filter(r=>Date.parse(r.day)>=cutoff&&Date.parse(r.day)<=end);
    return panel('NFT redemptions · Arbitrum & Polygon','Receipt-matched conversions, not current vesting liabilities or verified remaining redeemability.',
        callout(c.coverage_complete?'Configured search ranges covered; transfer discovery is not full event indexing. Polygon handler attribution and original NFT identity remain unverified.':'Historical scan incomplete: figures are retained receipt evidence, not lifetime totals. A zero observed count is not evidence of no redemptions.')+
        kpis(kpi('Matched NFT redemptions',fmt(totals.nfts,0)),kpi('GNS allocated to users',fmt(totals.claim_gns,2)),kpi('GNS minted in receipts',fmt(totals.minted_gns,2)),kpi('Historical locked claims',fmt(totals.locked_claim_gns,2),'Not outstanding vesting'),kpi('Immediate claims',fmt(totals.unlocked_claim_gns,2)),kpi('Recorded penalties',fmt(totals.penalty_gns,2)))+
        table(['Tier','Original cap','Arbitrum matched','Polygon matched','Matched total','Unaccounted original cap','Unaccounted allocation (GNS)'],arr(c.tiers),r=>[esc(r.tier),fmt(r.original_cap,0),fmt(r.by_chain?.arbitrum,0),fmt(r.by_chain?.polygon,0),fmt(r.matched_nfts,0),fmt(r.unaccounted_original_nfts,0),fmt(r.unaccounted_original_gns,0)])+
        table(['Tier','Arbitrum retirement custody','Arbitrum receipt NFTs','Count difference'],arr(n.rows),r=>{const cRow=arr(c.tiers).find(x=>x.tier===r.tier),matched=num(cRow?.by_chain?.arbitrum),custody=num(r.retirement_custody);return [esc(r.tier),fmt(custody,0),fmt(matched,0),fmt(custody===null||matched===null?null:custody-matched,0)];})+ '<p class="sub">Count difference is not a token-ID match or proof of unredeemed NFTs; it identifies where additional reconciliation is needed.</p>'+
        `<p class="sub">Unaccounted original allocation is original cap less matched conversions, not confirmed remaining redeemable NFTs or additional supply. ${esc(c.status||'unknown')} · ${fmt(arr(c.conflicts).length,0)} conflicting transaction records excluded. <a href="https://dune.com/gains/gains-nft-claims" target="_blank" rel="noopener noreferrer">Gains Dune methodology ↗</a></p>`+
        table(['Network','Matched NFTs','Claim GNS','Minted GNS','Penalty GNS','All-block search coverage','Redemption-era search coverage','Next redemption-era block'],networks,ch=>{const x=c.chain_totals?.[ch]||{},p=c.chains?.[ch]||{};return [esc(chain(ch)),num(x.nfts)===0&&!p.complete?'0 observed':fmt(x.nfts,0),fmt(x.claim_gns,2),fmt(x.minted_gns,2),fmt(x.penalty_gns,2),p.fresh?pct(p.coverage_pct):'Stale / unavailable',p.fresh&&num(p.redemption_era_requested_blocks)>0?pct(100*Number(p.redemption_era_covered_blocks)/Number(p.redemption_era_requested_blocks)):p.priority_search?.lo!=null?'Locating era ('+fmt(p.priority_search.hi-p.priority_search.lo,0)+' blocks left)':'Locating era',fmt(p.priority_start!=null?(p.next_era_gap?.[0]??null):p.priority_search?.lo,0)];})+
        (networks.some(ch=>c.chains?.[ch]?.candidate_import)?table(['Network','Candidate import','Matched candidate receipts','Attempts this run','Rejected this run'],networks,ch=>{const x=c.chains?.[ch]?.candidate_import;return [esc(chain(ch)),esc(x?.status||'Not collected'),fmt(x?.matched_total,0),fmt(x?.attempted_this_run,0),fmt(x?.rejected_this_run,0)];}):'')+
        (arr(n.retirement_reconciliation?.rows).some(r=>Array.isArray(r.custody_without_matched_arbitrum_receipt_ids))?table(['Tier','Verified custody IDs without matched Arbitrum receipt','Multichain receipt identities'],arr(n.retirement_reconciliation?.rows),r=>[esc(r.tier),Array.isArray(r.custody_without_matched_arbitrum_receipt_ids)?fmt(r.custody_without_matched_arbitrum_receipt_ids.length,0):'—',fmt(r.multichain_receipt_id_count,0)]):'')+
        `<p class="sub">Polygon searches known NFT collection transfers as well as conversion events; exact NFT transfers and GNS mint required. Official handler attribution remains unverified. Previously verified Arbitrum event ranges are reused separately; failed ranges remain uncovered. Redemption-era coverage starts at the announcement timestamp, not a proven deployment block.</p>`+
        '<p class="sub">Charts use days with retained conversion receipts only; blank dates are not missing daily snapshot observations or proven zero activity.</p>'+chartGroup(chart('Matched NFT redemptions (cumulative)',history,'count',fmt,null,86400000,true),chart('Matched GNS minted (cumulative)',history,'mint',fmt,null,86400000,true),chart('Locked allocations (cumulative)',history,'locked',fmt,null,86400000,true),chart('Immediate allocations (cumulative)',history,'unlocked',fmt,null,86400000,true),chart('Recorded penalties (cumulative)',history,'penalty',fmt,null,86400000,true))+
        `<details><summary>Multichain redemption transactions &amp; scan diagnostics</summary>${table(['Date','Network','Transaction','Handler','NFTs','Claim GNS','Penalty GNS','Minted GNS','Mode'],events.slice(-100).reverse(),r=>[esc(String(r.observed_at).slice(0,10)),esc(chain(r.chain)),txLink(r.chain,r.tx),addressLink(r.chain,r.handler),fmt(arr(r.nfts).length,0),fmt(r.claim_gns,2),fmt(r.penalty_gns,2),fmt(r.minted_gns,2),r.locked?'Locked':'Immediate'])}${table(['Network','From block','To block','Issue'],networks.flatMap(ch=>arr(c.chains?.[ch]?.failures).map(f=>({...f,chain:ch}))),r=>[esc(chain(r.chain)),fmt(r.from,0),fmt(r.to,0),esc(r.reason)])}${table(['Network','Conflicting transaction'],arr(c.conflicts),r=>[esc(chain(r.chain)),txLink(r.chain,r.tx)])}</details>`);
}
// Keep legacy custody separate from confirmed supply. New fields are optional
// until the next Monitor publication; old snapshots still render honestly.
function dexPriceText(v){const x=num(v);if(x===null||x<=0)return '—';return x<0.00001||x>=1e7?x.toExponential(3):x.toLocaleString('en-US',{maximumSignificantDigits:6});}
let poolLiquidityChoice='', poolLiquidityDetail='40', poolLiquidityMetric='active', poolLiquidityZoom='25', aggregateLiquidityZoom='25', poolLiquiditySort='value-desc';
const dexZoomOptions=[['10','±10% near spot'],['25','±25% near spot'],['wide','0.5× – 2× spot'],['verywide','0.1× – 10× spot'],['20x','0.05× – 20× spot'],['50x','0.02× – 50× spot'],['100x','0.01× – 100× spot'],['full','Full observed range']];
function dexZoomControl(id,value){return `<label for="${id}">Price range</label><select id="${id}">${dexZoomOptions.map(([v,label])=>`<option value="${v}" ${v===value?'selected':''}>${label}</option>`).join('')}</select>`;}
// Near-spot views use a linear price scale; full observed range uses log.
// Clamp a single pool to its observed domain, never extrapolate liquidity.
function dexZoomRange(lo,hi,spot,mode,clip=true){
    const factors=({10:[.9,1.1],25:[.75,1.25],wide:[.5,2],verywide:[.1,10],"20x":[.05,20],"50x":[.02,50],"100x":[.01,100]})[mode],zoom=spot>0&&factors;
    if(zoom){const a=spot*factors[0],b=spot*factors[1],min=clip?Math.max(lo,a):a,max=clip?Math.min(hi,b):b;if(max>min&&min>0)return {min,max,log:["20x","50x","100x"].includes(mode)};}
    if(lo===hi){lo*=.99;hi*=1.01;}
    return {min:lo,max:hi,log:true};
}
function dexAxisValue(range,t){if(t===0)return range.min;if(t===1)return range.max;return range.log?Math.exp(Math.log(range.min)+(Math.log(range.max)-Math.log(range.min))*t):range.min+(range.max-range.min)*t;}
function dexAxisX(range,p,left=105,width=610){return left+width*(range.log?(Math.log(p)-Math.log(range.min))/(Math.log(range.max)-Math.log(range.min)):(p-range.min)/(range.max-range.min));}
function dexAxisLabels(range,price,y,left=105,width=610){
    const values=[0,.25,.5,.75,1].map(t=>dexAxisValue(range,t));
    return values.map((p,i)=>`<text class="${i%2?'liquidity-extra-axis':''}" x="${left+width*i/4}" y="${y}" text-anchor="middle">${esc(price(p))}</text>`).join('');
}
function dexMedianSpot(pools){const spots=pools.filter(r=>r.priceCovered&&(r.g>0||r.q>0)).map(r=>num(r.spot_quote_per_gns)*r.mark).filter(v=>Number.isFinite(v)&&v>0).sort((a,b)=>a-b);return spots.length?(spots[Math.floor((spots.length-1)/2)]+spots[Math.floor(spots.length/2)])/2:null;}

// Display subdivisions are NOT initialized ticks. Preserve every measured
// liquidity boundary; split at spot and selected display grid edges.
// Within constant L, token inventory follows sqrt(P) and 1/sqrt(P).
function liquidityDisplayBins(bands,spot,detail=40,window=null){
    const min=bands[0].lo,max=bands.at(-1).hi;
    const n=[20,40,80].includes(Number(detail))?Number(detail):40;
    const range=window||{min,max,log:true};
    const grid=Array.from({length:n-1},(_,i)=>dexAxisValue(range,(i+1)/n));
    const delta=(lo,hi,gns)=>{
        if(hi<=lo)return 0;
        return gns?-Math.expm1(-Math.log(hi/lo)/2)/Math.sqrt(lo):Math.sqrt(lo)*Math.expm1(Math.log(hi/lo)/2);
    };
    return bands.flatMap(b=>{
        const lower=Math.max(b.lo,range.min),upper=Math.min(b.hi,range.max);if(!(upper>lower))return [];
        const edges=[lower,...grid.filter(x=>x>lower&&x<upper),...(spot>lower&&spot<upper?[spot]:[]),upper].sort((a,b)=>a-b).filter((x,i,a)=>!i||x>a[i-1]);
        const alloc=(amount,lo,hi,gns)=>{
            const total=num(amount),bottom=gns?Math.max(b.lo,spot):b.lo,top=gns?b.hi:Math.min(b.hi,spot),den=delta(bottom,top,gns);
            if(total===null||total<0)return null;
            if(total===0)return 0;
            if(!(den>0))return null;
            return total*delta(Math.max(lo,bottom),Math.min(hi,top),gns)/den;
        };
        return edges.slice(1).map((hi,i)=>{const lo=edges[i];return {lo,hi,l:b.l,gns:alloc(b.gns_in_band,lo,hi,true),quote:alloc(b.quote_in_band,lo,hi,false),side:hi<=spot?'quote':'gns'};});
    });
}
function dexPoolProfiles(){
    const d=a().gns_distribution||{}, p=d.dex_liquidity_ranges||{}, map=new Map(), key=r=>r.chain+'/'+String(r.address||'').toLowerCase();
    for(const r of filtered(arr(d.rows).filter(r=>r.category==='dex')))map.set(key(r),{...r,status:'not_collected',balance_status:r.status,custody_block:r.block,custody_hash:r.block_hash});
    for(const r of filtered(arr(p.excluded)))map.set(key(r),{...map.get(key(r)),...r,status:r.reason||'unverified_pool'});
    for(const r of filtered(arr(p.rows)))map.set(key(r),{...map.get(key(r)),...r});
    for(const r of filtered(arr(d.dex_custody?.rows))){const k=key(r),p=map.get(k);if(p)map.set(k,{...p,quote_custody:r});}
    return [...map.values()];
}
function poolInventoryComparison(r,modeled){
    const total=num(r.balance_gns),known=num(modeled);if(total===null||total<0||known===null||known<0||!r.custody_hash||r.custody_hash!==r.block_hash||r.custody_block!==r.block)return '';
    const diff=total-known;return kpis(tokenKpi('Pool GNS balance',r.balance_gns,'Same pinned block'),tokenKpi('GNS not attributed by profile',diff,dexFullRange(r)?'May include fees, rounding or other balances':'Includes reserves outside window, fees or other balances'),kpi('Modeled GNS / balance',total>0?pct(100*known/total):'—','Not proof of LP reserve completeness'));
}
// Aggregate inventory, not raw L and not executable depth. Each price band is
// split by the constant-L integral in USD-normalized price coordinates.
function dexFullRange(r){return r.status==='observed_window'&&r.window_only===false&&['complete_tick_coverage','reconciled'].includes(r.full_range_status);}
function dexQuoteAsset(r){const symbol=r.quote_currency||'';if(symbol&&!addressKey(symbol))return symbol;const tokens=String(r.pair||'').split('/').map(x=>x.trim());return tokens.length===2&&tokens.some(t=>t.toUpperCase()==='GNS')?tokens.find(t=>t.toUpperCase()!=='GNS')||symbol:symbol||r.quote_token||'Unknown quote asset';}
function dexQuoteMark(r){const mark=num(r.quote_price_usd),stamp=num(r.quote_price_timestamp),ts=num(r.timestamp);return mark>0&&stamp!==null&&ts!==null&&Math.abs(stamp-ts)<=3600?mark:null;}
function dexQuoteCustody(r,modeled){const balance=num(r.contract_balance_quote),known=num(modeled),mark=dexQuoteMark(r),asset=dexQuoteAsset(r);if(balance===null||balance<0||known===null||known<0||!r.block_hash||!Number.isInteger(r.block))return '';return kpis(kpi('Pool '+asset+' balance',compactAmountLabel(balance),mark!==null?compact(balance*mark)+' · same pinned block':'Same pinned block'),kpi(asset+' not attributed by profile',compactAmountLabel(balance-known),'May include fees or unmodeled balances'),kpi('Modeled '+asset+' / balance',balance>0?pct(100*known/balance):'—','Not executable depth'));}
function dexInventoryAggregate(profiles,zoom="full"){
    const pools=[],assets=new Map(),parts=[],seen=new Set(),unallocated=[];let duplicates=0;
    const nonneg=v=>{const n=num(v);return n!==null&&n>=0?n:null;};
    for(const r of profiles){
        const key=r.chain+'/'+String(r.address||'').toLowerCase();if(!r.chain||!r.address||seen.has(key)){duplicates++;continue;}seen.add(key);
        if(!r.block_hash||!Number.isInteger(r.block))continue;
        let amounts=[],reserve=r.profile_kind==='constant_product',spot=num(r.spot_quote_per_gns),mark=dexQuoteMark(r);
        if(reserve&&r.status==='observed_reserves')amounts=[{g:nonneg(r.total_reserve_gns),q:nonneg(r.total_reserve_quote)}];
        else if(r.status==='observed_window'&&r.profile_kind==='liquidity_book'){
            const ids=new Set();let invalid=false;
            for(const b of [...arr(r.bins),...arr(r.sparse_bins_outside_window)]){if(!Number.isInteger(b.bin_id)||ids.has(b.bin_id)){invalid=true;break;}ids.add(b.bin_id);const p=num(b.price_quote_per_gns);amounts.push({g:nonneg(b.gns),q:nonneg(b.quote),lo:p,hi:p,discrete:true});}
            if(invalid)continue;
        }else if(r.status==='observed_window'&&spot>0){
            const bands=arr(r.bands);let prev=null,valid=true;
            for(const b of bands){const lo=num(b.lower_quote_per_gns),hi=num(b.upper_quote_per_gns),g=nonneg(b.gns_in_band),q=nonneg(b.quote_in_band);
                if(!(lo>0&&hi>lo)||(prev!==null&&Math.abs(lo/prev-1)>1e-8)||g===null||q===null||(g>0&&!(hi>Math.max(lo,spot)))||(q>0&&!(Math.min(hi,spot)>lo))){valid=false;break;}
                prev=hi;amounts.push({g,q,lo,hi});
            }if(!valid)continue;
        }
        const validAmounts=amounts.length>0&&amounts.every(b=>b.g!==null&&b.q!==null);
        if(r.profile_kind==='liquidity_book'&&r.reserve_status==='observed'&&!dexFullRange(r)){
            const tg=nonneg(r.total_reserve_gns),tq=nonneg(r.total_reserve_quote),og=validAmounts?amounts.reduce((s,b)=>s+b.g,0):0,oq=validAmounts?amounts.reduce((s,b)=>s+b.q,0):0;
            if(tg!==null&&tq!==null&&tg>=og&&tq>=oq)unallocated.push({...r,g:tg-og,q:tq-oq});
        }
        if(!validAmounts)continue;
        const g=amounts.reduce((s,b)=>s+b.g,0),q=amounts.reduce((s,b)=>s+b.q,0);
        if(!Number.isFinite(g)||!Number.isFinite(q))continue;
        const row={...r,g,q,mark,full:dexFullRange(r),reserve,priceCovered:false};pools.push(row);
        if(r.quote_token){const k=r.chain+'/'+String(r.quote_token).toLowerCase(),a=assets.get(k)||{chain:r.chain,token:r.quote_token,symbol:dexQuoteAsset(r),pools:0,full:0,quote:0,marked:0,usd:0,rangeQuote:0,reserveQuote:0,contractQuote:0,contractPools:0,contractModeledQuote:0};a.pools++;a.full+=row.full?1:0;a.quote+=q;if(reserve)a.reserveQuote+=q;else a.rangeQuote+=q;const cb=nonneg(r.contract_balance_quote);if(cb!==null){a.contractPools++;a.contractQuote+=cb;a.contractModeledQuote+=q;}if(mark!==null){a.marked++;a.usd+=q*mark;}assets.set(k,a);}
        if(reserve||mark===null)continue;
        const normalized=[];let valid=true;
        for(const b of amounts){for(const [side,v] of [['g',b.g],['q',b.q]]){
            if(v===0)continue;const lo=(b.discrete?b.lo:side==='g'?Math.max(b.lo,spot):b.lo)*mark,hi=(b.discrete?b.hi:side==='g'?b.hi:Math.min(b.hi,spot))*mark;
            if(!(Number.isFinite(lo)&&Number.isFinite(hi)&&lo>0&&(b.discrete?hi===lo:hi>lo))){valid=false;break;}
            const amount=side==='g'?v:v*mark;if(!Number.isFinite(amount)){valid=false;break;}
            normalized.push({lo,hi,side,v:amount,discrete:b.discrete===true,asset:side==='q'&&r.quote_token?r.chain+'/'+String(r.quote_token).toLowerCase():null,native:v});
        }if(!valid)break;}
        if(valid){parts.push(...normalized);row.priceCovered=true;}
    }
    let buckets=[],axis=null;const atReference={below:{g:0,q:0},above:{g:0,q:0}},allocation=new Map(),outside={below:{g:0,q:0},above:{g:0,q:0}},reference=dexMedianSpot(pools);
    if(parts.length){
        const lo=parts.reduce((m,p)=>Math.min(m,p.lo),Infinity),hi=parts.reduce((m,p)=>Math.max(m,p.hi),-Infinity),n=48;
        axis=dexZoomRange(lo,hi,reference,zoom,false);
        const prices=Array.from({length:n+1},(_,i)=>dexAxisValue(axis,i/n)),edges=prices.map(Math.log);
        buckets=Array.from({length:n},(_,i)=>({lo:prices[i],hi:prices[i+1],g:0,q:0,native:new Map(),nativeUsd:new Map()}));
        // Stable integral ratios, in log coordinates, avoid extreme price powers.
        const ratio=(a,b,l,h,g)=>g?Math.exp((l-a)/2)*(-Math.expm1((a-b)/2))/(-Math.expm1((l-h)/2)):Math.exp((b-h)/2)*(-Math.expm1((a-b)/2))/(-Math.expm1((l-h)/2));
        const add=(b,p,f)=>{b[p.side]+=p.v*f;if(p.asset){b.native.set(p.asset,(b.native.get(p.asset)||0)+p.native*f);b.nativeUsd.set(p.asset,(b.nativeUsd.get(p.asset)||0)+p.v*f);}};
        for(const p of parts){const l=Math.log(p.lo),h=Math.log(p.hi);
            if(reference>0){const edge=Math.log(reference),f=p.discrete?(p.lo<=reference?1:0):edge<=l?0:edge>=h?1:ratio(l,edge,l,h,p.side==='g');atReference.below[p.side]+=p.v*f;atReference.above[p.side]+=p.v*(1-f);if(p.asset){const a=allocation.get(p.asset)||{below:0,above:0};a.below+=p.native*f;a.above+=p.native*(1-f);allocation.set(p.asset,a);}}
            if(p.discrete){if(p.lo<axis.min){outside.below[p.side]+=p.v;continue;}if(p.lo>axis.max){outside.above[p.side]+=p.v;continue;}const i=Math.max(0,Math.min(n-1,Math.floor(dexAxisX(axis,p.lo,0,n))));add(buckets[i],p,1);continue;}
            const bottom=Math.min(h,edges[0]),top=Math.max(l,edges[n]);if(bottom>l)outside.below[p.side]+=p.v*ratio(l,bottom,l,h,p.side==='g');if(h>top)outside.above[p.side]+=p.v*ratio(top,h,l,h,p.side==='g');
            for(let i=0;i<n;i++){const a=Math.max(l,edges[i]),b=Math.min(h,edges[i+1]);if(b>a)add(buckets[i],p,ratio(a,b,l,h,p.side==='g'));}
        }
        for(const b of buckets)b.native=[...b.native].map(([key,amount])=>({key,amount,usd:b.nativeUsd.get(key),label:assets.get(key)?.symbol||key,chain:assets.get(key)?.chain}));
    }
    return {pools,assets:[...assets.values()],buckets,axis,reference,outside,atReference,allocation:[...allocation].map(([key,v])=>({key,...v})),pricedGns:parts.filter(p=>p.side==='g').reduce((n,p)=>n+p.v,0),pricedQuote:parts.filter(p=>p.side==='q').reduce((n,p)=>n+p.v,0),unallocated,duplicates,full:pools.filter(r=>r.full).length,priceCovered:pools.filter(r=>r.priceCovered).length,gns:pools.length?pools.reduce((s,r)=>s+r.g,0):null,rangeGns:pools.some(r=>!r.reserve)?pools.filter(r=>!r.reserve).reduce((s,r)=>s+r.g,0):null,reserveGns:pools.some(r=>r.reserve)?pools.filter(r=>r.reserve).reduce((s,r)=>s+r.g,0):null};
}
// Common reference mark values GNS consistently across the selected inventory.
// Unknown quote marks are not zero; known subtotal is not pool-wide TVL.
function dexObservedValuation(r){
    const reference=num(r.reference),validReference=reference!==null&&reference>0;
    const group=rows=>{const g=rows.reduce((s,p)=>s+p.g,0),gnsUsd=validReference?g*reference:g===0?0:null,quoteUsd=rows.reduce((s,p)=>s+(p.mark!==null?p.q*p.mark:0),0),unpricedQuotePools=rows.filter(p=>p.q>0&&p.mark===null).length;
        return {pools:rows.length,gnsUsd:rows.length?gnsUsd:null,quoteUsd:rows.length&&rows.some(p=>p.mark!==null||p.q===0)?quoteUsd:null,knownUsd:!rows.length||(gnsUsd===null&&!rows.some(p=>p.mark!==null||p.q===0))?null:(gnsUsd??0)+quoteUsd,unpricedQuotePools,complete:rows.length>0&&gnsUsd!==null&&!unpricedQuotePools};};
    return {reference:validReference?reference:null,all:group(r.pools),range:group(r.pools.filter(p=>!p.reserve)),reserve:group(r.pools.filter(p=>p.reserve))};
}
function dexBinAmount(v){const n=num(v);return n===null?'Unavailable':Math.abs(n)>=1e12||(n!==0&&Math.abs(n)<1e-8)?n.toExponential(6):n.toLocaleString('en-US',{maximumSignificantDigits:7});}
function dexBinUsd(v){return num(v)===null?'Unavailable':'$'+dexBinAmount(v);}
function dexBinText(lo,hi,g,q,asset,gnsMark,quoteMark,extra=''){
    const gUsd=num(g)!==null&&gnsMark>0?g*gnsMark:null,qUsd=num(q)!==null&&quoteMark>0?q*quoteMark:null;
    return `${lo} – ${hi} · ${dexBinAmount(g)} GNS${gUsd===null?'':' ('+dexBinUsd(gUsd)+')'} · ${asset==='quote USD'?dexBinUsd(q)+' quote assets':dexBinAmount(q)+' '+asset+(qUsd===null?'':' ('+dexBinUsd(qUsd)+')')}${gUsd!==null&&qUsd!==null?' · Total '+dexBinUsd(gUsd+qUsd):''}${extra?' · '+extra:''}`;
}
function dexBinHit(x,width,y,height,description,nativeTooltip=true){
    return `<rect class="dex-bin-hit" x="${x}" y="${y}" width="${Math.max(0,width)}" height="${height}" tabindex="0" role="button" aria-label="${esc(description)}" data-dex-bin="${esc(description)}">${nativeTooltip?`<title>${esc(description)}</title>`:""}</rect>`;
}
function dexBinControls(){return `<div class="dex-inspector" role="group" aria-label="Inspect price bins"><button type="button" data-dex-step="-1" aria-label="Previous price bin">‹</button><output class="dex-bin-readout" aria-live="off">Tap a price bin or use the arrows to inspect inventory.</output><button type="button" data-dex-step="1" aria-label="Next price bin">›</button></div><div class="dex-inspector-footer"><span class="dex-bin-position">No bin selected</span><button type="button" data-dex-expand aria-label="Expand liquidity chart">Expand chart ↗</button></div>`;}
function dexBinChart(svg){return `<div class="dex-bin-chart">${svg}${dexBinControls()}</div>`;}
// Independent token balances: never add contract custody to modeled LP value.
// A pool's quote balance is usable even if its liquidity profile is incomplete.
function dexCustodyCoverage(profiles,observed){
    const pins=new Map(arr(data?.chains).map(r=>[r.chain,r])),model=new Map(observed.pools.map(r=>[r.chain+'/'+String(r.address).toLowerCase(),r])),seen=new Set(),assets=new Map(),rows=[];
    const nonneg=v=>{const n=num(v);return n!==null&&n>=0?n:null;};
    for(const p of profiles){const key=p.chain+'/'+String(p.address||'').toLowerCase();if(!p.chain||!addressKey(p.address)||seen.has(key))continue;seen.add(key);
        const pin=pins.get(p.chain),same=(block,hash)=>!!pin?.block_hash&&Number.isSafeInteger(block)&&block===pin.block&&hash===pin.block_hash;
        const balance=same(p.custody_block,p.custody_hash)&&p.balance_status==='balance_read'?nonneg(p.balance_gns):null;
        const c=p.quote_custody,tokens=arr(p.pool_tokens).map(x=>String(x).toLowerCase()),native=String(p.token||'').toLowerCase(),other=String(c?.quote_token||'').toLowerCase();
        const independent=c?.status==='balance_read'&&same(c.block,c.block_hash)&&c.timestamp===p.timestamp&&addressKey(other)&&addressKey(native)&&other!==native&&String(c.gns_token||'').toLowerCase()===native&&tokens.length===2&&tokens.includes(native)&&tokens.includes(other)&&nonneg(c.contract_balance_quote)!==null;
        const source=independent?c:p,read=(independent||same(p.block,p.block_hash))&&!!addressKey(source.quote_token),q=read?nonneg(source.contract_balance_quote):null,mark=read?dexQuoteMark(source):null,m=model.get(key),gMark=observed.reference>0?observed.reference:null;
        const v=balance===null||gMark===null||q===null||(q>0&&mark===null)?null:balance*gMark+q*(mark??0),asset=independent?(c.quote_currency||c.quote_token):dexQuoteAsset(p);
        rows.push({p,key,balance,q,mark,v,asset,quoteSource:q===null?'Unavailable':independent?'Independent custody':'LP profile custody',modeled:!!m,g:m?.g??null,quote:m?.q??null});
        if(q!==null){const k=p.chain+'/'+String(source.quote_token).toLowerCase(),a=assets.get(k)||{chain:p.chain,token:source.quote_token,symbol:asset,q:0,usd:0,priced:0,pools:0,unpriced:0};a.q+=q;a.pools++;if(mark!==null||q===0){a.usd+=q*(mark??0);a.priced++;}else a.unpriced++;assets.set(k,a);}
    }
    const measured=rows.filter(r=>r.balance!==null),quote=rows.filter(r=>r.q!==null),priced=quote.filter(r=>r.mark!==null||r.q===0),excluded=measured.filter(r=>!r.modeled),gns=measured.length?measured.reduce((n,r)=>n+r.balance,0):null,gnsUsd=gns!==null&&observed.reference>0?gns*observed.reference:null,quoteUsd=priced.length?priced.reduce((n,r)=>n+r.q*(r.mark??0),0):null;
    return {rows,assets:[...assets.values()],gns,gnsUsd,quoteUsd,known:gnsUsd===null&&quoteUsd===null?null:(gnsUsd??0)+(quoteUsd??0),gnsReads:measured.length,quoteReads:quote.length,pricedQuoteReads:priced.length,unpricedQuoteReads:quote.length-priced.length,excludedGns:excluded.length?excluded.reduce((n,r)=>n+r.balance,0):measured.length?0:null,excludedCount:excluded.length};
}
function dexCustodyCoveragePanel(profiles,observed){
    const c=dexCustodyCoverage(profiles,observed),sorted=c.rows.slice().sort((x,y)=>(y.v??-1)-(x.v??-1)||String(x.p.venue||'').localeCompare(String(y.p.venue||'')));
    if(!c.rows.length)return '';
    return panel('DEX contract custody · known capital','Pinned token balances, not executable liquidity or LP principal. The GNS mark is the common pool reference, quote tokens use their own valid marks. Only same-snapshot reads are used.',
        kpis(kpi('Known contract asset value',compact(c.known),'GNS + measured quote balances; not complete TVL'),tokenKpi('GNS in all identified pools',c.gns,c.gnsReads+'/'+c.rows.length+' pinned balances'),kpi('Known GNS balance value',compact(c.gnsUsd)),kpi('Known quote contract value',compact(c.quoteUsd),c.quoteReads+'/'+c.rows.length+' pools with quote balance reads'),tokenKpi('GNS in pools outside modeled inventory',c.excludedGns,c.excludedCount+' measured pools'),kpi('Quote marks missing',fmt(c.unpricedQuoteReads,0),'Nonzero balances with no valid USD price'))+
        `<p class="sub">${c.rows.length-c.quoteReads} pools have no verified quote-balance read. Their DAI, WETH, USDC, POL or other collateral is unknown, not zero. Custody includes fees and other balances; do not add these totals to observed LP value.</p>`+
        table(['Network / quote asset','Pinned balance','Known USD','Priced pools','Missing USD marks'],c.assets.slice().sort((x,y)=>y.usd-x.usd),r=>[esc(chain(r.chain)+' · '+r.symbol)+' '+addressLink(r.chain,r.token,'Token'),vaultAmount(r.q),vaultDollar(r.priced?r.usd:null),r.priced+'/'+r.pools,r.unpriced])+
        '<details class="holdings-detail"><summary>Contract custody coverage by pool</summary>'+table(['Pool','GNS custody','Quote custody','Quote asset','Known full custody USD','Balance evidence','LP profile'],sorted,r=>[esc(chain(r.p.chain)+' · '+(r.p.venue||'DEX')+' · '+(r.p.pair||'Pool'))+' '+addressLink(r.p.chain,r.p.address,'Pool'),vaultAmount(r.balance),vaultAmount(r.q),esc(r.asset),vaultDollar(r.v),esc(r.quoteSource),r.modeled?'Observed':'Not modeled'])+'</details>');
}
// Two stacked inventory panels, each with matching dollar and GNS-unit scales.
// Quote-side GNS equivalent is a conversion at the common reference, not GNS held.
function dexPortrait(){return typeof window!=='undefined'&&window.matchMedia?.('(max-width: 760px)')?.matches===true;}
function dexInventoryLayout(){return dexPortrait()?{w:420,h:366,left:65,right:355,top:28,bottom:140,qtop:182,qbottom:294,labels:318,footer:344}:{w:800,h:328,left:105,right:695,top:28,bottom:112,qtop:166,qbottom:250,labels:273,footer:299};}
function dexActiveLayout(){return dexPortrait()?{w:420,h:258,left:53,right:363,top:35,bottom:200,labels:222,footer:245}:{w:800,h:258,left:105,right:715,top:35,bottom:200,labels:222,footer:245};}
function dexAggregateAxes(max,top,bottom,reference,quoteSide,left=105,right=695){
    const marks=max>0?[0,.5,1]:[0];
    return marks.map(t=>{const y=bottom-(bottom-top)*t,n=max*t,usd=quoteSide?n:reference>0?n*reference:null,gns=quoteSide?(reference>0?n/reference:null):n;return `<path d="M${left} ${y}H${right}" stroke="currentColor" opacity=".15"/><text x="${left-6}" y="${y+4}" text-anchor="end">${esc(usd===null?'—':compact(usd))}</text><text x="${right+6}" y="${y+4}" text-anchor="start">${esc(compactAmountLabel(gns))}</text>`;}).join('');
}
function dexAggregateBinText(b,reference,p){
    const gUsd=reference>0?b.g*reference:null;
    return [p(b.lo)+' – '+p(b.hi)+' per GNS', 'GNS: '+dexBinAmount(b.g)+' ('+dexBinUsd(gUsd)+')','Quote collateral: '+dexBinUsd(b.q), 'Total known value: '+dexBinUsd(gUsd===null?null:gUsd+b.q),...b.native.map(a=>chain(a.chain)+' · '+a.label+': '+dexBinAmount(a.amount)+' ('+dexBinUsd(a.usd)+')'),...(b.g===0&&b.q===0?['No observed allocation; unmeasured liquidity may exist.']:[])].join('\n');
}
function dexAggregateChart(r,reference,p,gmax,qmax,refInside){
    const axis=r.axis,{w:W,h:H,left,right,top,bottom,qtop,qbottom,labels,footer}=dexInventoryLayout(),width=right-left,height=bottom-top,binWidth=width/r.buckets.length;
    return `<div class="dex-bin-chart dex-aggregate-chart"><svg class="pool-liquidity-chart${W===420?' dex-portrait-chart':''}" viewBox="0 -8 ${W} ${H}" role="group" aria-label="Aggregated GNS and quote inventory by price. USD on left; GNS units or equivalent on right."><text x="${left}" y="${top-15}">GNS inventory · USD</text><text x="${right}" y="${top-15}" text-anchor="end">GNS tokens</text>${dexAggregateAxes(gmax,top,bottom,reference,false,left,right)}<text x="${left}" y="${qtop-15}">Quote collateral · USD</text><text x="${right}" y="${qtop-15}" text-anchor="end">GNS equivalent</text>${dexAggregateAxes(qmax,qtop,qbottom,reference,true,left,right)}<path d="M${left} ${top}V${bottom}H${right}V${top} M${left} ${qtop}V${qbottom}H${right}V${qtop}" fill="none" stroke="currentColor" opacity=".4"/>${r.buckets.map((b,i)=>{const x=left+i*binWidth,w=Math.max(0,binWidth-1),gh=gmax?height*b.g/gmax:0,qh=qmax?height*b.q/qmax:0;return `<g><rect class="liquidity-gns" x="${x}" y="${bottom-gh}" width="${w}" height="${gh}"/><rect class="liquidity-quote" x="${x}" y="${qbottom-qh}" width="${w}" height="${qh}"/>${dexBinHit(x,binWidth,top,qbottom-top,dexAggregateBinText(b,reference,p),false)}</g>`;}).join('')}${refInside?`<path d="M${dexAxisX(axis,reference,left,width)} ${top}V${bottom} M${dexAxisX(axis,reference,left,width)} ${qtop}V${qbottom}" stroke="currentColor" stroke-dasharray="4 3"/>`:''}${dexAxisLabels(axis,p,labels,left,width)}<text x="${W/2}" y="${footer}" text-anchor="middle">USD per GNS · ${axis.log?'logarithmic':'linear'} price axis</text></svg>${dexBinControls()}</div>`;
}
function dexAggregateInventoryPanel(split=false){
    const all=dexPoolProfiles(),r=dexInventoryAggregate(all,aggregateLiquidityZoom),range=r.pools.filter(x=>!x.reserve),marked=range.filter(x=>x.priceCovered),f=v=>compactAmountLabel(v),p=v=>dexPriceText(v)==='—'?'—':'$'+dexPriceText(v),rows=r.buckets.filter(b=>b.g>0||b.q>0),gmax=Math.max(0,...r.buckets.map(b=>b.g)),qmax=Math.max(0,...r.buckets.map(b=>b.q));
    const valuation=dexObservedValuation(r),axis=r.axis,reference=r.reference,visibleG=r.buckets.reduce((s,b)=>s+b.g,0),visibleQ=r.buckets.reduce((s,b)=>s+b.q,0),refInside=axis&&reference>=axis.min&&reference<=axis.max;
    const graph=axis?dexAggregateChart(r,reference,p,gmax,qmax,refInside):'<p class="empty">No comparable USD-priced tick or bin inventory.</p>';
    const rangeRow=(label,v)=>({label,...v}),rowValue=v=>reference>0?vaultDollar(v.g*reference+v.q):'—';
    const summaryRows=[rangeRow('Below visible range',r.outside.below),rangeRow('Visible range',{g:visibleG,q:visibleQ}),rangeRow('Above visible range',r.outside.above),rangeRow('Total priced inventory',{g:r.pricedGns,q:r.pricedQuote})];
    const zoomInfo=axis?`<div class="dex-chart-toolbar"><div class="filters">${dexZoomControl('aggregateLiquidityZoom',aggregateLiquidityZoom)}</div><div class="dex-range-summary"><p><strong>Reference ${esc(p(reference))}</strong> · median of priced nonempty pool spots</p><p>Visible price range: <strong>${esc(p(axis.min))} – ${esc(p(axis.max))}</strong></p></div></div>`:'';
    const rangeEvidence=()=>axis?`<div class="dex-range-summary"><h3>Visible inventory and outside range</h3>${table(['Allocation','GNS units','Quote assets (USD)','Total value (USD)'],summaryRows,v=>[esc(v.label),vaultAmount(v.g),vaultDollar(v.q),rowValue(v)])}<h3>Inventory relative to current reference</h3>${table(['Allocation','GNS units','Quote assets (USD)','Total value (USD)'],[rangeRow('At or below reference',r.atReference.below),rangeRow('Above reference',r.atReference.above)],v=>[esc(v.label),vaultAmount(v.g),vaultDollar(v.q),rowValue(v)])}</div>`:'';
    const native=()=>'<h3>Quote-side collateral · observed LP inventory</h3>'+table(['Network / quote asset','Tick/bin inventory','Constant-product reserves','Total quote units','USD value · priced subset','Marked pools'],r.assets,a=>[esc(chain(a.chain)+' · '+a.symbol)+' '+addressLink(a.chain,a.token,'Token'),vaultAmount(a.rangeQuote),vaultAmount(a.reserveQuote),vaultAmount(a.quote),a.marked?vaultDollar(a.usd):'—',a.marked+'/'+a.pools])+'<p class="sub">Native quantities are grouped by network and token contract, not ticker alone. Observed reserves/principal are not guaranteed executable liquidity.</p>';
    const allocations=new Map(r.allocation.map(a=>[a.key,a])),visibleNative=new Map();for(const b of r.buckets)for(const a of b.native)visibleNative.set(a.key,(visibleNative.get(a.key)||0)+a.amount);
    const collateralAllocation=()=>axis?'<h3>Quote assets by price allocation</h3>'+table(['Network / asset','At or below reference','Above reference','In visible range'],r.assets.filter(a=>allocations.has(a.chain+'/'+String(a.token).toLowerCase())),a=>{const k=a.chain+'/'+String(a.token).toLowerCase(),v=allocations.get(k);return [esc(chain(a.chain)+' · '+a.symbol),vaultAmount(v.below),vaultAmount(v.above),vaultAmount(visibleNative.get(k)||0)];})+'<p class="sub">Native quote units in USD-priced tick/bin profiles only. Constant-product and unpriced reserves are excluded here.</p>':'';
    const graphTotals=axis?`<div class="dex-compact-kpis">${kpis(tokenKpi('Visible GNS inventory',visibleG,reference>0?dexBinUsd(visibleG*reference):'USD unavailable'),kpi('Visible quote inventory',dexBinUsd(visibleQ),'USD-priced tick/bin inventory'))}</div>`:'';
    const custody=()=>r.assets.filter(a=>a.contractPools).length?'<details class="holdings-detail"><summary>Quote contract balances vs attributed inventory</summary>'+table(['Network / asset','Pinned contract balance','Attributed inventory','Unattributed difference','Covered pools'],r.assets.filter(a=>a.contractPools),a=>[esc(chain(a.chain)+' · '+a.symbol),vaultAmount(a.contractQuote),vaultAmount(a.contractModeledQuote),vaultAmount(a.contractQuote-a.contractModeledQuote),a.contractPools+'/'+a.pools])+'<p class="sub">Only pools with independently observed contract balances. The difference may include fees or other balances; do not add it to modeled principal.</p></details>':'';
    const marketTotals=`<div class="dex-compact-kpis">${kpis(kpi('Total observed LP value · known USD',valuation.all.pools&&valuation.all.knownUsd!==null?compact(valuation.all.knownUsd):'—','Observed principal / reserves only'),kpi('USD-priced range coverage',marked.length+'/'+range.length,r.full+' full-range profiles'))}</div><p class="sub">Observed pool profiles: <strong>${r.pools.length}/${all.length}</strong> · Excluded or failed pools are not zero.</p>`;
    const inventoryDetails=()=>kpis(kpi('Observed GNS value',valuation.all.pools&&valuation.all.gnsUsd!==null?compact(valuation.all.gnsUsd):'—',reference>0?'Marked at reference '+p(reference):'Reference unavailable'),kpi('Observed quote asset value · known USD',valuation.all.pools&&valuation.all.quoteUsd!==null?compact(valuation.all.quoteUsd):'—',valuation.all.unpricedQuotePools+' nonzero quote pools without valid USD marks'),kpi('Constant-product value · known USD',valuation.reserve.pools&&valuation.reserve.knownUsd!==null?compact(valuation.reserve.knownUsd):'—','Included in total; not price-bucketed'),tokenKpi('GNS in observed tick/bin ranges',r.rangeGns,range.length+' pools · '+r.full+' full range'),tokenKpi('Constant-product GNS reserves',r.reserveGns,'Reserve-only; not price-bucketed'),tokenKpi('All priced-range GNS',r.pricedGns,reference>0?dexBinUsd(r.pricedGns*reference):'USD unavailable'),kpi('All priced-range quote inventory',dexBinUsd(r.pricedQuote),'Includes observed inventory outside zoom'))+'<p class="sub">Known valuation subtotal across observed principal/reserves only. GNS uses the common reference mark; quote assets use their own pool marks. Partial and unsupported inventories, missing USD marks and unattributed custody are not inferred.</p>';
    const allocationDetails=()=>native()+collateralAllocation()+rangeEvidence();
    const inventory=panel('Aggregated DEX inventory by price','Observed GNS and quote-side assets across selected, deduplicated pools. Constant-liquidity inventory is mathematically distributed over common USD price buckets, with discrete LB reserves assigned to their bin prices. Native units remain separate by token and network. This is not executable swap depth.',marketTotals+zoomInfo+graphTotals+`<div class="dex-chart-legend"><span><i class="liquidity-legend gns"></i> GNS inventory</span><span><i class="liquidity-legend quote"></i> Quote collateral</span><span><i class="dex-reference-line"></i> Reference price</span></div>`+graph+'<p class="sub dex-chart-note">USD on the left; GNS units / GNS equivalent on the right. Independent chart scales. Inventory, not executable depth. Unmeasured ranges are unknown.</p>'+(!rows.length&&axis?'<p class="empty">No observed inventory in this price range. Unmeasured ranges may contain additional liquidity.</p>':'')+(rows.length?researchDetails('dex/aggregate-buckets','Visible price buckets ('+rows.length+')',()=>table(['Price from','Price to','GNS units','Quote assets (USD)','Quote assets · native units'],rows,b=>[p(b.lo),p(b.hi),vaultAmount(b.g),vaultDollar(b.q),b.native.map(a=>vaultAmount(a.amount,a.label)+' <span class="sub">'+esc(chain(a.chain))+'</span>').join(' · ')||'—'])):'')+researchDetails('dex/aggregate-evidence','Inventory, quote assets & coverage',()=>researchDetails('dex/aggregate-total','Full observed inventory & reserve valuation',inventoryDetails)+researchDetails('dex/aggregate-allocation','Quote-side collateral, price allocation & outside range',allocationDetails)+(r.assets.some(a=>a.contractPools)?researchDetails('dex/aggregate-custody','Quote balances vs attributed inventory',custody):'')+(r.unallocated.length?researchDetails('dex/aggregate-unallocated','Known Liquidity Book reserves not price-allocated',()=>table(['Pool','GNS units','Quote units','Quote asset'],r.unallocated,x=>[esc(chain(x.chain)+' · '+(x.pair||x.address)),vaultAmount(x.g),vaultAmount(x.q),esc(dexQuoteAsset(x))])+'<p class="sub">Independent reserve reads less observed bin allocations. Not added to the price chart or observed-range totals.</p>'):'')+researchDetails('dex/aggregate-pool-coverage','Inventory coverage by pool',()=>table(['Pool','Coverage','GNS','Quote units','Quote asset','USD price buckets'],r.pools,x=>[esc(chain(x.chain)+' · '+(x.pair||x.address)),esc(x.reserve?'Reserve-only':x.full?'Full range':'Partial observed range'),vaultAmount(x.g),vaultAmount(x.q),esc(dexQuoteAsset(x)),x.priceCovered?'Included':'Not included']))));
    const accounting=()=>dexCustodyCoveragePanel(all,r);
    return split?{inventory,accounting}:inventory+accounting();
}
// Frictionless price movement on a single measured concentrated-liquidity
// curve. Integrate principal, not custody or raw liquidity across pools.
// A positive-width zero-liquidity gap makes reaching the target unverified.
function dexTargetDepth(r,targetUsd,side){
    const fail=status=>({status,g:null,q:null,usd:null});
    const mark=dexQuoteMark(r),spot=num(r.spot_quote_per_gns),target=num(targetUsd),buy=side==='buy';
    if(!['buy','sell'].includes(side)||!(target>0))return fail('Invalid target');
    if(r.profile_kind==='constant_product'){
        if(r.status!=='observed_reserves'||r.window_only!==false)return fail('Complete reserves required');
        if(!r.block_hash||!Number.isInteger(r.block)||!(mark>0))return fail('Missing pin or USD mark');
        const x=num(r.total_reserve_gns),y=num(r.total_reserve_quote);
        if(!(x>0&&y>0))return fail('Invalid reserves');
        const p=y/x,t=target/mark;
        if(!(p>0&&t>0&&Number.isFinite(p)&&Number.isFinite(t)))return fail('Invalid target or reserve price');
        if(buy?t<=p:t>=p)return fail('Already at or beyond target');
        // x*y=k; use log/expm1 to avoid cancellation near the reserve spot.
        const d=(Math.log(t)-Math.log(p))/2;
        const g=buy?-x*Math.expm1(-d):x*Math.expm1(-d);
        const q=buy?y*Math.expm1(d):-y*Math.expm1(d);
        if(!(g>0&&q>0&&Number.isFinite(g)&&Number.isFinite(q)&&Number.isFinite(q*mark)))return fail('Invalid modeled amount');
        return {status:'Modeled',g,q,usd:q*mark,spot:p*mark};
    }
    if(r.profile_kind==='liquidity_book'){
        // Fixed price within each bin. Clear output reserves before the first
        // funded bin at or beyond the target; entering that bin requires a
        // further positive trade, which is not included in this lower bound.
        if(!r.block_hash||!Number.isInteger(r.block)||!(mark>0&&spot>0))return fail('Missing pin or USD mark');
        if(!dexFullRange(r)||r.full_range_status!=='reconciled'||r.reserve_status!=='observed')return fail('Reconciled full bin profile required');
        const t=target/mark,ids=new Set(),bins=[];
        if(!(t>0&&Number.isFinite(t))||!Number.isInteger(r.active_bin))return fail('Invalid bin profile');
        for(const b of [...arr(r.bins),...arr(r.sparse_bins_outside_window)]){
            const p=num(b.price_quote_per_gns),g=num(b.gns),q=num(b.quote),id=b.bin_id;
            if(!Number.isInteger(id)||id<0||id>=2**24||ids.has(id)||!(p>0)||g===null||q===null||g<0||q<0)return fail('Invalid bin profile');
            ids.add(id);bins.push({id,p,g,q});
        }
        bins.sort((a,b)=>a.p-b.p);
        const active=bins.find(b=>b.id===r.active_bin),tg=num(r.total_reserve_gns),tq=num(r.total_reserve_quote);
        const sum=k=>bins.reduce((s,b)=>s+b[k],0),same=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=Math.max(Math.abs(a),Math.abs(b))*1e-10;
        if(!active||!same(active.p,spot)||tg===null||tq===null||tg<0||tq<0||!same(sum('g'),tg)||!same(sum('q'),tq))return fail('Bin reserves do not reconcile');
        if(!bins.every((b,i)=>(!i||b.p>bins[i-1].p)&&!(b.id!==r.active_bin&&(b.p<spot&&b.g>0||b.p>spot&&b.q>0))))return fail('Invalid bin profile');
        if(tg===0&&tq===0)return fail('Empty bin reserves');
        if(buy?t<=spot:t>=spot)return fail('Already at or beyond target');
        const path=(buy?bins:bins.slice().reverse()).filter(b=>(buy?b.p>=active.p:b.p<=active.p)&&(buy?b.g>0:b.q>0));
        const landing=path.findIndex(b=>buy?b.p>=t:b.p<=t);
        if(landing<0)return fail('No funded bin at or beyond target');
        let g=0,q=0;
        for(const b of path.slice(0,landing)){if(buy){g+=b.g;q+=b.g*b.p;}else{q+=b.q;g+=b.q/b.p;}}
        if(!(g>0&&q>0&&Number.isFinite(g)&&Number.isFinite(q)&&Number.isFinite(q*mark)))return fail('Target bin is first available; entry amount unknown');
        return {status:'Modeled',g,q,usd:q*mark,spot:spot*mark,landingUsd:path[landing].p*mark};
    }
    if(r.profile_kind!=='concentrated_ticks'||!dexFullRange(r))return fail('Full tick profile required');
    if(!r.block_hash||!Number.isInteger(r.block)||!(mark>0&&spot>0))return fail('Missing pin or USD mark');
    const t=target/mark;if(!(t>0&&Number.isFinite(t)))return fail('Invalid target');
    const bands=arr(r.bands).map(b=>({lo:num(b.lower_quote_per_gns),hi:num(b.upper_quote_per_gns),l:num(b.liquidity_raw),g:num(b.gns_in_band),q:num(b.quote_in_band)}));
    if(!bands.length||!bands.every((b,i)=>b.lo>0&&b.hi>b.lo&&b.l!==null&&b.l>=0&&b.g!==null&&b.g>=0&&b.q!==null&&b.q>=0&&(!i||Math.abs(b.lo/bands[i-1].hi-1)<1e-8)&&!(b.l===0&&(b.g>0||b.q>0))&&!(b.g>0&&b.hi<=spot)&&!(b.q>0&&b.lo>=spot)))return fail('Invalid tick profile');
    if(spot<bands[0].lo||spot>bands.at(-1).hi)return fail('Spot outside coverage');
    if(buy?t<=spot:t>=spot)return fail('Already at or beyond target');
    if(t<bands[0].lo||t>bands.at(-1).hi)return fail('Target outside coverage');
    let g=0,q=0;
    // Stable integral ratios for inverse-sqrt (GNS) and sqrt (quote).
    const ratio=(a,b,l,h,inverse)=>{const la=Math.log(a),lb=Math.log(b),ll=Math.log(l),lh=Math.log(h);const den=-Math.expm1((ll-lh)/2);return den>0?(inverse?Math.exp((ll-la)/2):Math.exp((lb-lh)/2))*(-Math.expm1((la-lb)/2))/den:NaN;};
    for(const b of bands){const lo=Math.max(b.lo,Math.min(spot,t)),hi=Math.min(b.hi,Math.max(spot,t));if(hi<=lo)continue;
        if(b.l===0)return fail('Zero-liquidity gap');
        const mean=Math.sqrt(lo)*Math.sqrt(hi);
        if(buy){if(!(b.g>0))return fail('Missing GNS principal');const amount=b.g*ratio(lo,hi,Math.max(b.lo,spot),b.hi,true);g+=amount;q+=amount*mean;}
        else{if(!(b.q>0))return fail('Missing quote principal');const amount=b.q*ratio(lo,hi,b.lo,Math.min(b.hi,spot),false);q+=amount;g+=amount/mean;}
    }
    if(!(Number.isFinite(g)&&Number.isFinite(q)&&Number.isFinite(q*mark)&&g>0&&q>0))return fail('Invalid modeled amount');
    return {status:'Modeled',g,q,usd:q*mark,spot:spot*mark};
}
// Weight target eligibility by independently measured, fully priced custody only.
// This denominator excludes unknown balances; it is not executable depth or TVL.
function dexTargetCustodyCoverage(rows,custody){
    const byKey=new Map(custody.rows.map(r=>[r.key,r.v]));
    const result={known:0,modeled:0,already:0,excluded:0,knownPools:0,unknownPools:0};
    for(const r of rows){const v=byKey.get(r.pool.chain+'/'+String(r.pool.address).toLowerCase());
        if(!Number.isFinite(v)||v<0){result.unknownPools++;continue;}
        result.knownPools++;result.known+=v;
        result[r.status==='Modeled'?'modeled':r.status==='Already at or beyond target'?'already':'excluded']+=v;
    }
    result.share=result.known>0?100*result.modeled/result.known:null;
    return result;
}
function dexTargetDepthSummary(profiles,target,side){
    const seen=new Set(),rows=[];for(const p of profiles){const key=p.chain+'/'+String(p.address||'').toLowerCase();if(!p.chain||!p.address||seen.has(key))continue;seen.add(key);rows.push({...dexTargetDepth(p,target,side),pool:p});}
    const modeled=rows.filter(r=>r.status==='Modeled'),sum=k=>modeled.length?modeled.reduce((s,r)=>s+r[k],0):null;
    return {rows,modeled:modeled.length,already:rows.filter(r=>r.status==='Already at or beyond target').length,total:rows.length,g:sum('g'),usd:sum('usd')};
}
// Discrete target observations; no interpolation across changing pool coverage.
function dexTargetDepthChart(results,side,key){
    const rows=results.filter(r=>r.side===side),valid=r=>Number.isFinite(r[key])&&r[key]>=0;
    const values=rows.filter(valid),unit=key==='usd'?'Quote USD':'GNS units',format=key==='usd'?compact:compactAmountLabel;
    const title=(side==='buy'?'Buy GNS':'Sell GNS')+' · '+unit;
    if(!values.length)return `<div class="depth-target-chart"><h4>${title}</h4><p class="empty">No modeled observations.</p></div>`;
    const max=Math.max(1,...values.map(r=>r[key])),step=285/Math.max(1,rows.length),base=150;
    const bars=rows.map((r,i)=>{const x=100+i*step,w=step*.65,label='$'+dexPriceText(r.target),detail=label+' · '+(valid(r)?format(r[key]):'Unavailable')+' · '+r.modeled+'/'+r.total+' pools';return `${valid(r)?`<rect class="depth-target-bar ${side}" x="${x}" y="${base-r[key]/max*115}" width="${w}" height="${r[key]/max*115}" tabindex="0" data-point="${esc(detail)}" aria-label="${esc(detail)}"><title>${esc(detail)}</title></rect>`:`<text class="chart-text" x="${x+w/2}" y="142" text-anchor="middle">—</text>`}<text class="chart-text" x="${x+w/2}" y="165" transform="rotate(40 ${x+w/2} 165)" text-anchor="start">${esc(label)}</text>`;}).join('');
    return `<div class="depth-target-chart"><h4>${title}</h4><svg viewBox="0 0 400 225" role="img" aria-label="${title} by target price"><g class="chart-grid"><path d="M96 35H385M96 92.5H385M96 150H385"/></g><g class="chart-text"><text x="92" y="39" text-anchor="end">${esc(format(max))}</text><text x="92" y="96" text-anchor="end">${esc(format(max/2))}</text><text x="92" y="154" text-anchor="end">0</text><text x="230" y="218" text-anchor="middle">Target USD / GNS</text></g>${bars}</svg></div>`;
}
// Custom USD target uses the same validated, per-pool model as preset targets.
let dexCustomTarget='',dexHistoryFrom='',dexHistoryTo='',dexHistoryBand='10';
function dexCustomTargetPanel(profiles,observed,custody){
    const ref=observed.reference,target=num(dexCustomTarget),valid=target!==null&&target>0&&Number.isFinite(target),side=valid&&target!==ref?(target>ref?'buy':'sell'):null;
    const controls=`<form id="dexCustomTargetForm" class="filters"><label for="dexCustomTarget">Target price (USD / GNS)</label><input id="dexCustomTarget" type="number" inputmode="decimal" min="0" step="any" required value="${esc(dexCustomTarget)}" placeholder="${esc(dexPriceText(ref))}"><button type="submit">Calculate</button></form>`;
    if(!side)return `<div class="dex-custom-target">${controls}<p class="sub">Enter a positive price different from the reference ${esc('$'+dexPriceText(ref))}.</p></div>`;
    const d=dexTargetDepthSummary(profiles,target,side),c=dexTargetCustodyCoverage(d.rows,custody),title=side==='buy'?'Buy GNS':'Sell GNS';
    return `<div class="dex-custom-target">${controls}<p class="sub">${title} to ${esc('$'+dexPriceText(target))} · ${esc(fmt((target/ref-1)*100,2))}% vs reference · modeled subset, not an executable quote.</p>${kpis(tokenKpi(side==='buy'?'GNS acquired':'GNS sold',d.g,d.modeled+'/'+d.total+' pools modeled'),dollarKpi(side==='buy'?'Quote capital deposited':'Quote capital received',d.usd,'Gross USD, before fees'),kpi('Known custody modeled',c.share===null?'—':pct(c.share),d.already+' pools already beyond target'))}${table(['Pool','GNS units','Quote units','Asset','Quote USD','Status'],d.rows,r=>[esc(chain(r.pool.chain)+' · '+(r.pool.venue||'DEX')+' · '+(r.pool.pair||r.pool.address)),vaultAmount(r.g),vaultAmount(r.q),esc(dexQuoteAsset(r.pool)),vaultDollar(r.usd),esc(r.status)])}</div>`;
}
// Ownership attribution is a same-pin principal comparison, not pool custody.
function dexOwnershipRows(profiles){
    const models=dexInventoryAggregate(profiles,'full').pools,pins=new Map(arr(data.chains).map(r=>[r.chain,r])),positions=arr(data.dex_positions),ids=new Map();
    for(const p of positions){const k=p.chain+'/'+addressKey(p.manager)+'/'+String(p.id);ids.set(k,(ids.get(k)||0)+1);}
    return models.filter(r=>r.full||r.reserve).map(r=>{
        const pin=pins.get(r.chain),gns=addressKey(r.gns_token),quote=addressKey(r.quote_token),pool=addressKey(r.address),matched=positions.filter(p=>p.chain===r.chain&&addressKey(p.pool)===pool);
        let pg=0,pq=0,ok=0;const same=pin?.block_hash===r.block_hash&&pin?.block===r.block&&!!pin?.block_hash;
        for(const p of matched){const k=p.chain+'/'+addressKey(p.manager)+'/'+String(p.id),tokens=arr(p.tokens),g=tokens.filter(t=>addressKey(t.token)===gns),q=tokens.filter(t=>addressKey(t.token)===quote),gv=num(g[0]?.principal),qv=num(q[0]?.principal);
            if(!same||!gns||!quote||gns===quote||!addressKey(p.owner)||!addressKey(p.manager)||p.id==null||ids.get(k)!==1||p.block!==pin.block||p.block_utc!==pin.utc||tokens.length!==2||g.length!==1||q.length!==1||gv===null||qv===null||gv<0||qv<0)continue;
            pg+=gv;pq+=qv;ok++;
        }
        const valid=ok>0&&ok===matched.length&&pg<=r.g+Math.max(1e-8,r.g*1e-9)&&pq<=r.q+Math.max(1e-8,r.q*1e-9);
        return {r,matched:matched.length,ok,gns:valid?pg:null,quote:valid?pq:null,remainingGns:valid?Math.max(0,r.g-pg):null,remainingQuote:valid?Math.max(0,r.q-pq):null,share:valid&&r.g>0?100*pg/r.g:null};
    });
}
function dexOwnershipPanel(){
    const rows=dexOwnershipRows(dexPoolProfiles()),verified=rows.filter(r=>r.gns!==null);
    return panel('Protocol-owned vs other LP principal','Verified protocol NFT positions at the same chain pin. Other principal means not attributed to identified protocol positions; it is not proof of third-party beneficial ownership. Collectibles and contract balances are excluded.',`<p class="sub">${verified.length}/${rows.length} full-profile pools with comparable identified protocol positions. Pools without matching positions are unknown, not zero ownership.</p>`+table(['Pool','Protocol GNS','Other GNS principal','Protocol GNS share','Protocol quote units','Other quote units','Quote asset','Matched positions'],rows,r=>[esc(chain(r.r.chain)+' · '+(r.r.venue||'DEX')+' · '+(r.r.pair||r.r.address)),vaultAmount(r.gns),vaultAmount(r.remainingGns),r.share===null?'—':pct(r.share),vaultAmount(r.quote),vaultAmount(r.remainingQuote),esc(dexQuoteAsset(r.r)),r.ok+'/'+r.matched]));
}
function dexHistoryPoolKey(r){const address=addressKey(r?.address),gns=addressKey(r?.gns_token),quote=addressKey(r?.quote_token);return r?.chain&&address&&gns&&quote&&gns!==quote&&['concentrated_ticks','liquidity_book','constant_product'].includes(r.kind)?[r.chain,address,gns,quote,r.kind].join('/'):null;}
function dexHistoryMap(day){const map=new Map(),seen=new Set();for(const r of filtered(arr(day?.pools))){const k=dexHistoryPoolKey(r);if(!k)continue;if(seen.has(k)){map.delete(k);continue;}seen.add(k);map.set(k,r);}return map;}
function dexHistoryValue(row,key,band){const v=num(row?.bands?.[band]?.[key]);return v!==null&&v>=0?v:null;}
function dexHistoryDays(){const end=Date.parse(data.observed_at),h=a().dex_liquidity_history;if(h?.schema!==1||!Number.isFinite(end))return [];const seen=new Set(),dupes=new Set(),rows=[];for(const r of arr(h.days)){const t=Date.parse(r?.observed_at);if(!Number.isFinite(t)||t>end||new Date(t).toISOString().slice(0,10)!==r.day||!Array.isArray(r.pools))continue;if(seen.has(r.day))dupes.add(r.day);seen.add(r.day);rows.push(r);}return rows.filter(r=>!dupes.has(r.day)).sort((a,b)=>a.day.localeCompare(b.day));}
function dexHistoricalLiquidityPanel(){
    const days=dexHistoryDays();if(!days.length)return panel('Historical liquidity','Daily pinned observations · comparable pool profiles only.','<p class="empty">No retained historical liquidity summaries yet. Publish with Monitor 0.7.99 or later.</p>');
    const from=days.find(r=>r.day===dexHistoryFrom)||days[0],to=days.find(r=>r.day===dexHistoryTo)||days.at(-1),start=dexHistoryMap(from),end=dexHistoryMap(to),band=['5','10','25'].includes(dexHistoryBand)?dexHistoryBand:'10';
    const opts=(id,label,chosen,values)=>`<label for="${id}">${label}</label><select id="${id}">${values.map(([k,t])=>`<option value="${esc(k)}" ${chosen===k?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
    const controls=`<div class="filters">${opts('dexHistoryFrom','From UTC',from.day,days.map(r=>[r.day,r.day]))}${opts('dexHistoryTo','To UTC',to.day,days.map(r=>[r.day,r.day]))}${opts('dexHistoryBand','Around each pool spot',band,['5','10','25'].map(b=>[b,'±'+b+'%']))}</div>`;
    const value=(r,key)=>dexHistoryValue(r,key,band),pairs=[...start].filter(([k,r])=>end.has(k)&&['gns','quote_usd'].every(f=>value(r,f)!==null&&value(end.get(k),f)!==null)),keys=pairs.map(([k])=>k);
    const total=(map,field)=>keys.length&&keys.every(k=>value(map.get(k),field)!==null)?keys.reduce((s,k)=>s+value(map.get(k),field),0):null;
    const history=days.filter(r=>r.day>=from.day&&r.day<=to.day).map(r=>{const m=dexHistoryMap(r);return {day:r.day,gns:total(m,'gns'),quote:total(m,'quote_usd')};});
    const currentRows=[...end.values()].filter(r=>r.bands),concentration=['5','10','25'].map(b=>{const good=currentRows.filter(r=>['gns','quote_usd'].every(f=>dexHistoryValue(r,f,b)!==null&&num(r[f])!==null&&num(r[f])>=0));const sum=(f)=>good.length?good.reduce((s,r)=>s+dexHistoryValue(r,f,b),0):null;const g=sum('gns'),q=sum('quote_usd'),gt=good.reduce((s,r)=>s+Number(r.gns),0),qt=good.reduce((s,r)=>s+Number(r.quote_usd),0);return {b,g,q,gs:gt>0?100*g/gt:null,qs:qt>0?100*q/qt:null,n:good.length};});
    const conc=table(['Relative range','GNS inventory','GNS share','Quote inventory USD','Quote share','Pools priced'],concentration,r=>['±'+r.b+'%',vaultAmount(r.g),r.gs===null?'—':pct(r.gs),vaultDollar(r.q),r.qs===null?'—':pct(r.qs),r.n+'/'+currentRows.length]);
    const change=(x,y,k)=>{const a=value(x,k),b=value(y,k);return a===null||b===null?null:b-a;};
    const comparison=from.day>to.day?'<p class="empty">Select an earlier start date.</p>':`<p class="sub">${keys.length} comparable priced pools · ${start.size} starting / ${end.size} ending full profiles. Relative ranges follow each pool’s observed spot; price movements can change principal without deposits or withdrawals. Concentration shares use full principal of the same priced pools.</p>${chartGroup(chart('GNS inventory within ±'+band+'%',history,'gns',compactAmountLabel),chart('Quote inventory within ±'+band+'% · USD',history,'quote'))}${table(['Pool','GNS start','GNS end','GNS change','Quote USD start','Quote USD end','Quote USD change'],pairs,([k,x])=>{const y=end.get(k);return [esc(chain(x.chain))+' · '+addressLink(x.chain,x.address,x.address.slice(0,8)+'…'+x.address.slice(-4)),vaultAmount(value(x,'gns')),vaultAmount(value(y,'gns')),vaultAmount(change(x,y,'gns')),vaultDollar(value(x,'quote_usd')),vaultDollar(value(y,'quote_usd')),vaultDollar(change(x,y,'quote_usd'))];})}`;
    return panel('Historical liquidity','30-day retained daily snapshots · full tick/bin profiles only for near-spot inventory. Constant-product reserves have no finite price band.',controls+`<h3>Liquidity concentration · ${esc(to.day)} UTC</h3>${conc}<h3>Comparable historical inventory</h3>${comparison}<p class="sub">Inventory is not executable depth. Changes in USD quote inventory include price effects. Missing pools and days are excluded, never zero-filled; this does not establish liquidity additions or removals.</p>`);
}

function dexTargetDepthPanel(){
    const profiles=dexPoolProfiles(),r=dexInventoryAggregate(profiles,'25'),ref=r.reference;
    if(!(ref>0))return '';
    const targets=[.5,.75,.9,1.1,1.25,2,5].map(x=>ref*x).concat([.15,.20,.25,.50]).sort((a,b)=>a-b).filter((x,i,a)=>!i||Math.abs(x/a[i-1]-1)>1e-8);
    const custody=dexCustodyCoverage(profiles,r);
    const results=targets.map(target=>{const side=target>ref?'buy':'sell',depth=dexTargetDepthSummary(profiles,target,side);return {target,side,...depth,custody:dexTargetCustodyCoverage(depth.rows,custody)};});
    const fmt=v=>'$'+dexPriceText(v),label=x=>esc(chain(x.chain)+' · '+(x.venue||'DEX')+' · '+(x.pair||x.address));
    const headline=table(['Target USD / GNS','Direction','GNS units','Quote USD (gross)','Modeled pools','Known custody covered','Already beyond'],results,x=>[esc(fmt(x.target)),x.side==='buy'?'Buy GNS':'Sell GNS',vaultAmount(x.g),vaultDollar(x.usd),x.modeled+'/'+x.total,x.custody.share===null?'—':pct(x.custody.share),x.already]);
    const details=()=>results.map(x=>`<details class="holdings-detail"><summary>${esc(fmt(x.target))} · ${x.side} · ${x.modeled}/${x.total} pools modeled</summary>${kpis(dollarKpi('Modeled pool custody',x.custody.knownPools?x.custody.modeled:null),dollarKpi('Excluded pool custody',x.custody.knownPools?x.custody.excluded:null),dollarKpi('Already-beyond custody',x.custody.knownPools?x.custody.already:null),dollarKpi('Fully priced custody',x.custody.knownPools?x.custody.known:null,x.custody.knownPools+'/'+x.total+' pools'),kpi('Unknown custody',String(x.custody.unknownPools),'Pools excluded from capital denominator'))}${table(['Pool','GNS units','Quote units','Quote asset','Quote USD','Target bin USD','Status'],x.rows,z=>[label(z.pool),vaultAmount(z.g),vaultAmount(z.q),esc(dexQuoteAsset(z.pool)),vaultDollar(z.usd),z.landingUsd>0?esc(fmt(z.landingUsd)):'—',esc(z.status)])}</details>`).join('');
    return panel('Modeled cumulative depth to target price','Frictionless movement from each pool’s own observed spot to a common USD target, across validated full-range concentrated-liquidity profiles, complete constant-product reserves and reconciled Liquidity Book bins. Buy rows show GNS removed and quote deposited; sell rows show GNS deposited and quote removed. Values exclude fees, rounding, dynamic fee changes, gas, routing and market movements. Not executable quotes.',dexCustomTargetPanel(profiles,r,custody)+`<p class="sub">Reference ${esc(fmt(ref))} · Frictionless modeled targets; excludes gas, fees and routing. Coverage varies by target. Not executable quotes.</p>`+`<p class="sub">Discrete modeled targets; pool coverage can change between bars. Missing observations are not zero. Buy and sell charts have independent scales.</p><div class="depth-target-grid">${['buy','sell'].flatMap(side=>['usd','g'].map(key=>dexTargetDepthChart(results,side,key))).join('')}</div>`+headline+researchDetails('dex/depth-method','Depth methodology & exclusions',()=>`<p class="sub">Reference ${esc(fmt(ref))}. Full tick profiles require continuous positive liquidity to the target; constant-product pools use x × y = k and the reserve ratio. Liquidity Book depth clears funded bins before the first funded bin at or beyond the target (a discrete price step); the additional positive trade to enter that bin is omitted, so amounts are lower bounds. All models require valid USD quote marks. Already-beyond pools, tick liquidity gaps, bounded profiles, empty or invalid reserves and unreachable bin targets are excluded; their amounts are unknown or not applicable, never assumed zero. Independent pools may have different pinned blocks. Known custody covered measures the share of fully priced, pinned pool contract balances in modeled pools, not the share of executable market depth. Unknown custody is excluded from that denominator. See each target for the capital breakdown.</p>`)+researchDetails('dex/depth-targets','Per-target pool amounts and exclusions',details));
}
function dexPoolStatus(r){
    if(r.status==='observed_reserves')return 'Constant-product reserves';
    if(r.status==='observed_window'){
        if(r.full_range_status==='complete_tick_coverage'&&r.window_only===false)return 'Full tick range read';
        if(r.profile_kind==='liquidity_book')return [...arr(r.bins),...arr(r.sparse_bins_outside_window)].some(b=>num(b.gns)>0||num(b.quote)>0)?(r.window_only===false?'Full reserve distribution reconciled':'Reserve bins read'):(r.window_only===false?'No LP reserves':'Zero reserves in observed bins');
        if(arr(r.bands).length&&arr(r.bands).every(b=>num(b.liquidity_raw)===0))return 'Zero liquidity in scanned window';
        if(num(r.active_liquidity_raw)===0)return 'Inactive at spot · bounded window read';
        return 'Bounded window read';
    }
    return ({unsupported_venue_or_chain:'Unsupported pool interface',pool_or_block_unverified:'Pool or block unverified',not_collected:'Not collected',read_or_validation_failed:'Read / validation failed',time_budget_exceeded:'Read time budget exceeded',pool_budget_exceeded:'Pool budget exceeded',unsupported_pool:'Unsupported pool interface',unverified_pool:'Unverified pool'})[r.status]||r.status||'Unavailable';
}
// Token inventory is not proportional to active liquidity. Use separate quantity scales.
function dexSingleInventoryChart(bins,range,spot,mark,asset,price,discrete=false){
    if(!bins.length||!bins.every(b=>b.lo>0&&b.hi>b.lo&&num(b.gns)!==null&&b.gns>=0&&num(b.quote)!==null&&b.quote>=0))return '<p class="empty">No validated token inventory in this range.</p>';
    const {w:W,h:H,left,right,top,bottom,qtop,qbottom,labels,footer}=dexInventoryLayout(),width=right-left,height=bottom-top,gmax=Math.max(0,...bins.map(b=>b.gns)),qmax=Math.max(0,...bins.map(b=>b.quote)),priced=mark>0,gnsMark=priced?spot*mark:null,x=p=>dexAxisX(range,p,left,width);
    const gTotal=bins.reduce((sum,b)=>sum+Number(b.gns),0),qTotal=bins.reduce((sum,b)=>sum+Number(b.quote),0);
    const totals=kpis(tokenKpi('Visible GNS inventory',gTotal,priced?dexBinUsd(gTotal*gnsMark):'USD unavailable'),kpi('Visible '+asset+' inventory',dexBinAmount(qTotal),priced?dexBinUsd(qTotal*mark):'USD unavailable'));
    const axis=(max,top,bottom,quote)=> (max>0?[0,.5,1]:[0]).map(t=>{const n=max*t,y=bottom-(bottom-top)*t,usd=priced?n*(quote?mark:gnsMark):null;return `<path d="M${left} ${y}H${right}" stroke="currentColor" opacity=".15"/><text x="${left-6}" y="${y+4}" text-anchor="end">${esc(usd===null?'—':compact(usd))}</text><text x="${right+6}" y="${y+4}" text-anchor="start">${esc(compactAmountLabel(n))}</text>`;}).join('');
    return '<h3 class="dex-chart-heading">Token inventory by price</h3><div class="dex-compact-kpis">'+totals+'</div>'+`<div class="dex-bin-chart dex-aggregate-chart"><svg class="pool-liquidity-chart${W===420?' dex-portrait-chart':''}" viewBox="0 -8 ${W} ${H}" role="group" aria-label="${discrete?'Liquidity Book actual reserve bins':'Individual pool token inventory'} by price. Actual GNS and quote units on right, USD on left when priced."><text x="${left}" y="${top-15}">${priced?'GNS inventory · USD':'GNS inventory · USD unavailable'}</text><text x="${right}" y="${top-15}" text-anchor="end">GNS tokens</text>${axis(gmax,top,bottom,false)}<text x="${left}" y="${qtop-15}">${priced?'Quote inventory · USD':'Quote inventory · USD unavailable'}</text><text x="${right}" y="${qtop-15}" text-anchor="end">${esc(asset)} units</text>${axis(qmax,qtop,qbottom,true)}<path d="M${left} ${top}V${bottom}H${right}V${top} M${left} ${qtop}V${qbottom}H${right}V${qtop}" fill="none" stroke="currentColor" opacity=".4"/>${bins.map(b=>{const l=x(b.lo),r=x(b.hi),w=Math.max(0,r-l),gap=Math.min(1.5,w*.13),gh=gmax?height*b.gns/gmax:0,qh=qmax?height*b.quote/qmax:0,gUsd=priced?b.gns*gnsMark:null,qUsd=priced?b.quote*mark:null,description=[price(b.lo)+' – '+price(b.hi)+' per GNS','GNS: '+dexBinAmount(b.gns)+' ('+dexBinUsd(gUsd)+')',asset+': '+dexBinAmount(b.quote)+' ('+dexBinUsd(qUsd)+')','Total known value: '+dexBinUsd(priced?gUsd+qUsd:null),discrete?'Grouped observed reserve bins':'Modeled LP principal'].join('\n');return `<g><rect class="liquidity-gns" x="${l+gap/2}" y="${bottom-gh}" width="${Math.max(0,w-gap)}" height="${gh}"/><rect class="liquidity-quote" x="${l+gap/2}" y="${qbottom-qh}" width="${Math.max(0,w-gap)}" height="${qh}"/>${dexBinHit(l,w,top,qbottom-top,description,false)}</g>`;}).join('')}${spot>=range.min&&spot<=range.max?`<path d="M${x(spot)} ${top}V${bottom} M${x(spot)} ${qtop}V${qbottom}" stroke="currentColor" stroke-dasharray="4 3"/>`:''}${dexAxisLabels(range,price,labels,left,width)}<text x="${W/2}" y="${footer}" text-anchor="middle">${priced?'USD':esc(asset)} per GNS · ${range.log?'logarithmic':'linear'} price axis</text></svg>${dexBinControls()}</div><p class="sub">Independent quantity scales. ${priced?'USD values use the pool spot and observed quote USD mark, not each bin’s target price.':'No valid USD mark; native quantities remain available.'} ${discrete?'Only observed discrete reserves.':'Modeled LP principal; not active liquidity, custody or executable quotes.'}</p>`;
}
function joeLiquidityChart(r){
    const bins=[...arr(r.bins),...arr(r.sparse_bins_outside_window)].map(b=>({...b,p:num(b.price_quote_per_gns),g:num(b.gns),q:num(b.quote)})).sort((a,b)=>a.p-b.p),spot=num(r.spot_quote_per_gns),mark=dexQuoteMark(r),factor=mark>0?mark:1;
    if(r.status!=='observed_window'||!bins.length||!(spot>0)||new Set(bins.map(b=>b.bin_id)).size!==bins.length||!bins.every((b,i)=>b.p>0&&b.g!==null&&b.g>=0&&b.q!==null&&b.q>=0&&(!i||b.p>bins[i-1].p)))return '<p class="empty">No validated reserve bins for this pool.</p>';
    const n=bins.length,min=Math.min(spot,bins[0].p),max=Math.max(spot,bins.at(-1).p),range=dexZoomRange(min,max,spot,poolLiquidityZoom,false),visible=bins.filter(b=>b.p>=range.min&&b.p<=range.max),nonempty=visible.filter(b=>b.g>0||b.q>0),px=p=>dexAxisX(range,p),price=p=>(mark>0?'$':'')+dexPriceText(p*factor),sx=px(spot);
    // Group discrete bins into display columns (no interpolation across gaps).
    const groups=new Map(),columns=40,w=610/columns;
    for(const b of nonempty){const i=Math.max(0,Math.min(columns-1,Math.floor(dexAxisX(range,b.p,0,columns)))),g=groups.get(i)||{i,g:0,q:0,bins:0};g.g+=b.g;g.q+=b.q;g.bins++;groups.set(i,g);}
    const peak=Math.max(0,...[...groups.values()].map(b=>(b.g*spot+b.q)*factor)),y=v=>200-(peak>0?v/peak*165:0);
    const svg=dexBinChart(`<svg class="pool-liquidity-chart" viewBox="0 -8 800 258" role="group" aria-label="Liquidity Book actual reserve bins"><path d="M105 35V200H715" fill="none" stroke="currentColor" opacity=".4"/>${[0,.25,.5,.75,1].map(t=>`<text x="100" y="${204-165*t}" text-anchor="end">${esc(mark>0?compact(peak*t):compactAmountLabel(peak*t))}</text>`).join('')}${[...groups.values()].map(b=>{const a=b.q*factor,c=b.g*spot*factor,x=105+b.i*w+.5;return `<g><title>${esc(price(dexAxisValue(range,b.i/columns))+' – '+price(dexAxisValue(range,(b.i+1)/columns))+' · '+fmt(b.g,6)+' GNS / '+fmt(b.q,6)+' quote · '+b.bins+' nonempty on-chain bins')}</title><rect class="liquidity-quote" x="${x}" y="${y(a)}" width="${w-1}" height="${200-y(a)}"/><rect class="liquidity-gns" x="${x}" y="${y(a+c)}" width="${w-1}" height="${y(a)-y(a+c)}"/>${dexBinHit(x-.5,w,35,165,dexBinText(price(dexAxisValue(range,b.i/columns)),price(dexAxisValue(range,(b.i+1)/columns)),b.g,b.q,dexQuoteAsset(r),mark>0?spot*mark:null,mark,b.bins+' nonempty on-chain bins'))}</g>`;}).join('')}<path d="M${sx} 25V202" stroke="currentColor" stroke-dasharray="4 3"/><text x="400" y="19" text-anchor="middle">Spot ${esc(price(spot))}</text>${dexAxisLabels(range,price,222)}<text x="400" y="245" text-anchor="middle">${mark>0?'USD':'Quote token'} per GNS · ${range.log?'logarithmic':'linear'} · grouped reserve bins</text></svg>`);
    const shown=`<p class="sub">${nonempty.length} nonempty bins in visible range · ${esc(compactAmountLabel(visible.reduce((s,b)=>s+b.g,0)))} GNS / ${esc(compactAmountLabel(visible.reduce((s,b)=>s+b.q,0)))} ${esc(dexQuoteAsset(r))}. Full observed totals above. Display columns sum actual discrete bins; see exact bins below.</p>${!nonempty.length?'<p class="empty">No observed nonempty bins in this range. Unmeasured bins are not assumed empty.</p>':''}`;
    return '<div class="dex-compact-kpis">'+kpis(kpi('Pool spot',price(spot),'Liquidity Book'),kpi('Reserve bins',fmt(n,0),bins.filter(b=>b.g>0||b.q>0).length+' nonempty'),kpi(r.window_only===false?'Total GNS reserves':'GNS in observed bins',fmt(bins.reduce((s,b)=>s+b.g,0),2),'Actual reserves'),kpi(r.window_only===false?'Total quote reserves':'Quote in observed bins',fmt(bins.reduce((s,b)=>s+b.q,0),4),'Actual reserves'))+'</div>'+shown+(nonempty.length?dexSingleInventoryChart([...groups.values()].map(b=>({lo:dexAxisValue(range,b.i/columns),hi:dexAxisValue(range,(b.i+1)/columns),gns:b.g,quote:b.q})),range,spot,mark,dexQuoteAsset(r),price,true):svg)+(r.window_only===false?'<p class="sub">Discovered bins reconcile exactly to pool LP reserves. Quantity scales show native reserves, not executable quotes.</p>':'<p class="sub">Observed bins include disjoint discovered bins. Unmeasured bins remain unknown. Quantity scales show native reserves, not executable quotes.</p>')+(num(r.total_reserve_gns)!==null&&r.window_only!==false?'<p class="sub">Pool-wide LP reserves: '+esc(fmt(r.total_reserve_gns,6))+' GNS / '+esc(fmt(r.total_reserve_quote,6))+' '+esc(r.quote_currency||'quote')+' · full distribution not reconciled.</p>':'')+(num(r.balance_gns)!==null?'<p class="sub">GNS contract balance: '+esc(fmt(r.balance_gns,6))+' · includes any non-LP balances or protocol fees.</p>':'')+researchDetails('dex/pool-lb-bins','On-chain reserve bins',()=>table(['Bin','Price','GNS','Quote'],bins,b=>[fmt(b.bin_id,0),price(b.p),fmt(b.g,6),fmt(b.q,6)]));
}
const dexPoolSortOptions=[['name','DEX name A–Z'],['name-desc','DEX name Z–A'],['gns-desc','GNS balance · highest first'],['gns-asc','GNS balance · lowest first'],['value-desc','Full LP value (USD) · highest first'],['value-asc','Full LP value (USD) · lowest first']];
function dexPoolFullValue(r){
    const mark=dexQuoteMark(r);if(mark===null||!r.block_hash||!Number.isInteger(r.block))return null;
    const reserve=r.profile_kind==='constant_product'&&r.status==='observed_reserves',lb=r.profile_kind==='liquidity_book'&&dexFullRange(r);if(!reserve&&!dexFullRange(r))return null;
    const g=num(reserve||lb?r.total_reserve_gns:r.modeled_principal_gns),q=num(reserve||lb?r.total_reserve_quote:r.modeled_principal_quote);if(g===null||q===null||g<0||q<0)return null;
    if(g===0&&q===0)return 0;
    const spot=reserve?(g>0&&q>0?q/g:null):num(r.spot_quote_per_gns);if(!(spot>0))return null;
    const value=(g*spot+q)*mark;return Number.isFinite(value)?value:null;
}
function dexSortedPools(rows,mode=poolLiquiditySort){
    const name=r=>[r.venue||r.name||'DEX',r.pair||'',r.chain||'',r.address||''].join(' · '),byName=(a,b)=>name(a).localeCompare(name(b),'en',{numeric:true,sensitivity:'base'}),value=r=>mode.startsWith('value-')?dexPoolFullValue(r):num(r.balance_gns);
    return rows.slice().sort((a,b)=>{if(mode==='name'||mode==='name-desc')return (mode==='name-desc'?-1:1)*byName(a,b);const x=value(a),y=value(b),valid=v=>v!==null&&Number.isFinite(v)&&v>=0;if(!valid(x)||!valid(y))return Number(valid(y))-Number(valid(x))||byName(a,b);return (mode.endsWith('-desc')?y-x:x-y)||byName(a,b);});
}
// Explicit endpoint evidence when a zero-width-on-screen edge interval is present.
function dexVenueValues(profiles,mode=poolLiquiditySort){
    const map=new Map();for(const p of profiles){const name=p.venue||p.name||'Unknown DEX',r=map.get(name)||{name,count:0,priced:0,value:0,read:0,gns:0};r.count++;const v=dexPoolFullValue(p),g=num(p.balance_gns);if(v!==null){r.priced++;r.value+=v;}if(g!==null&&g>=0){r.read++;r.gns+=g;}map.set(name,r);}
    return [...map.values()].sort((a,b)=>{const byName=a.name.localeCompare(b.name,'en',{numeric:true,sensitivity:'base'});if(mode.startsWith('name'))return mode==='name-desc'?-byName:byName;const isValue=mode.startsWith('value'),x=isValue?(a.priced?a.value:null):(a.read?a.gns:null),y=isValue?(b.priced?b.value:null):(b.read?b.gns:null);if(x===null||y===null)return Number(y!==null)-Number(x!==null)||byName;return (mode.endsWith('-desc')?y-x:x-y)||byName;});
}
function dexVenueValueTable(profiles){return table(['Venue','Known GNS custody','Known full LP value (USD)','Valued pools'],dexVenueValues(profiles),r=>[esc(r.name),vaultAmount(r.read?r.gns:null),vaultDollar(r.priced?r.value:null),r.priced+'/'+r.count])+'<p class="sub">Ranked by the selected sort. Venue values sum only completely modeled, USD-priced pool profiles at their own spot prices (reserve ratio for constant-product pools). Missing pool values are not zero; these are known subtotals, not exhaustive venue TVL.</p>';}
function dexBoundaryEvidence(bands,range,complete){
    if(!bands.length)return null;
    const first=bands[0],last=bands.at(-1),atLower=range.min===first.lo,atUpper=range.max===last.hi;
    return {lower:{state:!atLower?'clipped':first.l===0?'zero':'nonzero',band:first},upper:{state:!atUpper?'clipped':last.l===0?'zero':'nonzero',band:last},complete};
}
function dexBoundaryPanel(bands,range,complete,price){
    const e=dexBoundaryEvidence(bands,range,complete);if(!e)return '';
    const label=b=>b.state==='clipped'?'Zoom clips the measured range':b.state==='zero'?'Zero active liquidity':'Nonzero active liquidity';
    const detail=b=>b.state==='clipped'?'Liquidity outside the visible window is not shown.':`${price(b.band.lo)} – ${price(b.band.hi)} · ticks ${b.band.tick_lower??'—'} to ${b.band.tick_upper??'—'}`;
    return `<div class="dex-edge-evidence"><div><strong>Lower edge · ${esc(label(e.lower))}</strong><small>${esc(detail(e.lower))}</small></div><div><strong>Upper edge · ${esc(label(e.upper))}</strong><small>${esc(detail(e.upper))}</small></div></div>${complete&&[e.lower,e.upper].some(b=>b.state==='zero')?'<p class="sub">Zero-liquidity boundary intervals may be narrower than a screen pixel. Exact intervals remain available below; the chart does not widen or remove them.</p>':''}`;
}
function dexPoolLiquidity(){
    const original=dexPoolProfiles(),profiles=dexSortedPools(original), key=r=>r.chain+'/'+r.address, baseLabel=r=>chain(r.chain)+' · '+(r.venue||'DEX')+' · '+(r.pair||r.address),label=r=>baseLabel(r)+(profiles.filter(x=>baseLabel(x)===baseLabel(r)).length>1?' · '+String(r.address||'').slice(0,8):'');
    const chosen=profiles.find(r=>key(r)===poolLiquidityChoice)||profiles.find(r=>['observed_window','observed_reserves'].includes(r.status))||profiles[0];
    const help='Pool-wide concentrated liquidity from initialized ticks at a pinned block. Display bins subdivide measured intervals; they do not represent additional initialized ticks. Inventory is modeled from constant-liquidity token amounts, not executable swap quotes or total pool TVL. Full tick coverage is available when every bitmap word and initialized boundary is validated. Bounded fallback has no inference outside the window. Liquidity Book can reconcile discovered bins to total LP reserves.';
    if(!chosen)return panel('Pool-wide liquidity by price',help,'<p class="empty">Pool-wide liquidity profiles are not included in this snapshot. Treasury price ranges and available swap simulations are shown below.</p>');
    poolLiquidityChoice=key(chosen);
    const controls=`<div class="dex-pool-controls market-controls"><div class="filters dex-pool-picker"><label for="poolLiquidityChoice">Pool</label><select id="poolLiquidityChoice">${profiles.map(r=>`<option value="${esc(key(r))}" ${r===chosen?'selected':''}>${esc(label(r)+' · '+(poolLiquiditySort.startsWith('value-')?(dexPoolFullValue(r)===null?'USD unavailable':compact(dexPoolFullValue(r))+' LP') : poolLiquiditySort.startsWith('gns-')?(num(r.balance_gns)===null?'GNS unavailable':compactAmountLabel(r.balance_gns)+' GNS') : dexPoolStatus(r)))}</option>`).join('')}</select><label for="poolLiquiditySort">Sort pools</label><select id="poolLiquiditySort">${dexPoolSortOptions.map(([v,t])=>`<option value="${v}" ${v===poolLiquiditySort?'selected':''}>${esc(t)}</option>`).join('')}</select></div>${chosen.status==='observed_window'?`<div class="filters dex-chart-settings">${dexZoomControl('poolLiquidityZoom',poolLiquidityZoom)}${chosen.profile_kind==='liquidity_book'?'':`<label for="poolLiquidityDetail">Detail</label><select id="poolLiquidityDetail">${[20,40,80].map(n=>`<option value="${n}" ${String(n)===poolLiquidityDetail?'selected':''}>${n} bins</option>`).join('')}</select><label for="poolLiquidityMetric">Series</label><select id="poolLiquidityMetric"><option value="active" ${poolLiquidityMetric==='active'?'selected':''}>Active liquidity + inventory</option><option value="inventory" ${poolLiquidityMetric==='inventory'?'selected':''}>Token inventory</option></select>`}</div>`:''}<p class="sub dex-pool-identity"><strong>${esc(label(chosen))}</strong> · ${addressLink(chosen.chain,chosen.address,'Pool contract')} · ${esc(dexPoolStatus(chosen))}</p></div>`;
    const coverageTable=()=>researchDetails('dex/pool-list','All identified pools ('+profiles.length+')',()=>table(['Pool','GNS balance','Full LP value (USD)','Coverage'],profiles,r=>[esc(label(r)),vaultAmount(r.balance_gns),dexPoolFullValue(r)===null?'—':vaultDollar(dexPoolFullValue(r)),esc(dexPoolStatus(r))])+'<p class="sub">Full LP value estimates both assets at the pool spot and observed quote USD mark. Partial, unsupported and unpriced profiles have no comparable full value and sort last. Not total contract custody or executable liquidity.</p>');
    if(chosen.profile_kind==='constant_product'&&chosen.status==='observed_reserves')return panel('Pool-wide liquidity by price',help,controls+kpis(tokenKpi('GNS reserves',chosen.total_reserve_gns),tokenKpi('Quote reserves',chosen.total_reserve_quote,chosen.quote_currency||'Quote token'))+'<p class="sub">Constant-product reserves are not discrete tick or bin allocations. Use swap simulations below for executable quotes.</p>'+coverageTable());
    if(chosen.profile_kind==='liquidity_book')return panel('Pool-wide liquidity by price',help,controls+joeLiquidityChart(chosen)+coverageTable());
    const bands=arr(chosen.bands).map(r=>({...r,lo:num(r.lower_quote_per_gns),hi:num(r.upper_quote_per_gns),l:num(r.liquidity_raw)}));
    const spot=num(chosen.spot_quote_per_gns), valid=chosen.status==='observed_window'&&bands.length>0&&spot>0&&bands.every((r,i)=>r.lo>0&&r.hi>r.lo&&r.l!==null&&r.l>=0&&(!i||Math.abs(r.lo/bands[i-1].hi-1)<1e-8))&&spot>=bands[0].lo&&spot<=bands.at(-1).hi;
    if(!valid)return panel('Pool-wide liquidity by price',help,controls+`<p class="empty">No validated curve for this pool · ${esc(dexPoolStatus(chosen))}</p>`+coverageTable());
    const mark=dexQuoteMark(chosen), dollar=mark>0, unit=dollar?'USD':(chosen.quote_currency?.length<16?chosen.quote_currency:'quote token'), price=x=>x*(dollar?mark:1), f=x=>num(x)===null?'—':Number(x).toLocaleString('en-US',{maximumSignificantDigits:6}), axis=x=>(dollar?'$':'')+dexPriceText(price(x));
    const min=bands[0].lo,max=bands.at(-1).hi, range=dexZoomRange(min,max,spot,poolLiquidityZoom), fullBins=liquidityDisplayBins(bands,spot,poolLiquidityDetail), bins=poolLiquidityZoom==='full'?fullBins:liquidityDisplayBins(bands,spot,poolLiquidityDetail,range), inventory=poolLiquidityMetric==='inventory', inventoryValid=fullBins.every(r=>r.gns!==null&&r.quote!==null&&Number.isFinite(r.gns*spot+r.quote)), totals=k=>inventoryValid?fullBins.reduce((s,r)=>s+r[k],0):null, visible=k=>inventoryValid?bins.reduce((s,r)=>s+r[k],0):null;
    const {w:W,h:H,left,right,top,bottom,labels,footer}=dexActiveLayout(),width=right-left,height=bottom-top,measure=r=>inventory?price(r.gns*spot+r.quote):r.l, peak=inventory&&!inventoryValid?0:Math.max(...bins.map(measure)), x=p=>dexAxisX(range,p,left,width), y=l=>bottom-(peak>0?l/peak*height:0), sx=x(spot);
    const visibleLiquidityPeak=Math.max(0,...bins.map(b=>b.l)),tickCount=num(chosen.initialized_ticks_read), valueLabel=dollar?'USD at pool spot':'quote equivalent at pool spot';
    const svg=inventory&&!inventoryValid?'<p class="empty">Modeled inventory is incomplete. Select Active liquidity to view the validated curve.</p>':dexBinChart(`<svg class="pool-liquidity-chart${W===420?' dex-portrait-chart':''}" viewBox="0 -8 ${W} ${H}" role="group" aria-label="${inventory?'Modeled token inventory':'Pool-wide active liquidity'} by price, current spot ${esc(axis(spot))}"><title>Pool-wide liquidity by price</title><path d="M${left} ${top}V${bottom}H${right}" fill="none" stroke="currentColor" opacity=".4"/>${[0,.25,.5,.75,1].map(t=>`<text x="${left-5}" y="${bottom+4-height*t}" text-anchor="end">${inventory?esc(dollar?compact(peak*t):compactAmountLabel(peak*t)):Math.round(t*100)+'%'}</text>`).join('')}${bins.map(r=>{const l=x(r.lo),rr=x(r.hi),gap=Math.min(1.5,(rr-l)*.13),barTop=y(measure(r));return `<g><title>${esc(axis(r.lo)+' – '+axis(r.hi)+' · '+f(peak?measure(r)/peak*100:0)+'% of window peak · '+f(r.gns)+' GNS / '+f(r.quote)+' '+(chosen.quote_currency||'quote'))}</title><rect class="liquidity-${r.side}" x="${l+gap/2}" y="${barTop}" width="${Math.max(0,rr-l-gap)}" height="${bottom-barTop}"/>${dexBinHit(l,rr-l,top,height,dexBinText(axis(r.lo),axis(r.hi),r.gns,r.quote,dexQuoteAsset(chosen),dollar?spot*mark:null,mark,'Active liquidity '+pct(visibleLiquidityPeak?100*r.l/visibleLiquidityPeak:0)+' of visible peak · modeled principal'))}</g>`;}).join('')}<path d="M${sx} ${top-10}V${bottom+2}" stroke="currentColor" stroke-dasharray="4 3"/><text x="${Math.max(left+5,Math.min(right-25,sx))}" y="${top-16}" text-anchor="middle">Spot ${esc(axis(spot))}</text>${dexAxisLabels(range,axis,labels,left,width)}<text x="${W/2}" y="${footer}" text-anchor="middle">${esc(unit)} per GNS · ${range.log?'logarithmic':'linear'} price axis</text></svg>`);
    const note=tickCount===0?'No initialized ticks inside this window: active liquidity is constant. Display bins are subdivisions, not new on-chain ticks.':'Display bins preserve measured boundaries; initialized ticks count only on-chain boundaries.';
    const poolStats=`<div class="dex-inventory-kpis dex-compact-kpis">${kpis(kpi('Pool spot',axis(spot),f(spot)+' quote / GNS'),kpi('Scan coverage',dexFullRange(chosen)?'Full range':'Bounded',fmt(tickCount,0)+' initialized ticks · '+bins.length+' display intervals'),kpi(dexFullRange(chosen)?'GNS across full range':'GNS in observed range',compactAmountLabel(totals('gns')),'Modeled token inventory'),kpi(dexQuoteAsset(chosen)+(dexFullRange(chosen)?' across full range':' in observed range'),compactAmountLabel(totals('quote')),dexQuoteMark(chosen)!==null&&totals('quote')!==null?compact(totals('quote')*dexQuoteMark(chosen))+' · modeled principal':'Modeled token inventory; USD mark unavailable'))}</div>`;
    const scopeNote=`<p class="sub">Visible price range: <strong>${esc(axis(range.min))} – ${esc(axis(range.max))}</strong> · ${esc(compactAmountLabel(visible('gns')))} GNS / ${esc(compactAmountLabel(visible('quote')))} ${esc(dexQuoteAsset(chosen))} in visible bins. Full observed inventory remains in the totals above.</p>`;
    const legend='<div class="dex-chart-legend"><span><i class="liquidity-legend quote"></i> Below spot / quote</span><span><i class="liquidity-legend gns"></i> Above spot / GNS</span><span><i class="dex-reference-line"></i> Pool spot</span></div>';
    const exactEvidence=()=>poolInventoryComparison(chosen,totals('gns'))+dexQuoteCustody(chosen,totals('quote'))+(chosen.full_range_scan?`<p class="sub">Full scan: ${esc(chosen.full_range_status||'unavailable')} · ${fmt(chosen.full_range_scan.bitmap_words_read,0)}/${fmt(chosen.full_range_scan.bitmap_words_expected,0)} bitmap words. Modeled principal is not custody or fees.</p>`:'')+`<details class="holdings-detail dex-scan-bounds"><summary>Exact scanned price range</summary><dl><dt>Lower bound</dt><dd>${esc(axis(min))}</dd><dt>Upper bound</dt><dd>${esc(axis(max))}</dd><dt>Lower native quote / GNS</dt><dd>${esc(chosen.bands[0].lower_quote_per_gns)}</dd><dt>Upper native quote / GNS</dt><dd>${esc(chosen.bands.at(-1).upper_quote_per_gns)}</dd></dl></details>`+dexBoundaryPanel(bands,range,dexFullRange(chosen),axis)+`<p class="sub">${esc(note)}</p>`;
    return panel('Pool-wide liquidity by price',help,controls+poolStats+scopeNote+legend+(inventory?'':'<h3 class="dex-chart-heading">Active liquidity · relative to visible peak</h3>'+svg)+(inventoryValid?dexSingleInventoryChart(bins,range,spot,mark,dexQuoteAsset(chosen),axis):inventory?svg:'<p class="empty">Modeled inventory unavailable.</p>')+`<p class="sub dex-chart-note">${inventory?'Inventory shown in native units with matching USD marks where available.':'Height is active liquidity relative to the visible window peak. Nonzero edge bars are valid for clipped or full-range positions.'} ${esc(note)} ${esc(chosen.quote_currency||'Quote token')} · Block ${esc(chosen.block??'—')}${dollar&&num(chosen.quote_price_timestamp)>0?' · USD mark '+esc(dt(new Date(Number(chosen.quote_price_timestamp)*1000).toISOString())):''}</p>`+researchDetails('dex/pool-scan','Pool inventory, custody & scan evidence',exactEvidence)+researchDetails('dex/pool-visible-bins','Visible price bins and modeled token inventory',()=>table(['Price from','Price to','Relative liquidity (visible peak)','GNS in bin','Quote in bin'],bins,r=>[axis(r.lo),axis(r.hi),pct(visibleLiquidityPeak?100*r.l/visibleLiquidityPeak:0),f(r.gns),f(r.quote)]))+researchDetails('dex/pool-exact-ticks','Measured tick intervals · exact source amounts',()=>table(['Lower tick','Upper tick','Price from','Price to','GNS units','Quote units'],bands,r=>[fmt(r.tick_lower,0),fmt(r.tick_upper,0),axis(r.lo),axis(r.hi),vaultAmount(r.gns_in_band),vaultAmount(r.quote_in_band)]))+coverageTable());
}
// The usable tick endpoints vary with spacing; endpoints near the protocol
// limits represent effectively full-range liquidity, not meaningful price targets.
function lpPriceText(v, dollar=false){
    const x=num(v);if(x===null||x<=0)return '—';
    const f=x<0.00001||x>=1e7?x.toExponential(3):x.toLocaleString('en-US',{maximumSignificantDigits:5});
    return (dollar?'$':'')+f;
}
function lpFullRange(p){const lo=num(p.tick_lower),hi=num(p.tick_upper);return lo!==null&&hi!==null&&lo<=-887000&&hi>=887000;}
function dexPositionRanges(rows){
    const r=arr(rows).filter(x=>arr(x.tokens).some(t=>t.native_gns===true));
    if(!r.length)return '';
    return panel('Treasury LP price ranges','USD per GNS where a quote-token mark is available. Otherwise the quote currency is shown. Full range denotes positions near the protocol tick limits. Exact native bounds and block are in Details. Treasury positions only, not pool-wide liquidity.',
        table(['Chain / pair','LP NFT','Price range / GNS','Pool spot / GNS','Status','Principal','Details'],r,x=>{
            const p=x.price_range||{},mark=num(p.quote_price_usd),lo=num(p.lower_quote_per_gns),hi=num(p.upper_quote_per_gns),spot=num(p.spot_quote_per_gns),quote=String(p.quote_symbol||arr(x.tokens).find(t=>!t.native_gns)?.symbol||'—').toUpperCase(),dollar=mark>0,fmtPrice=v=>lpPriceText(v===null?null:v*(dollar?mark:1),dollar),unit=dollar?'':(' '+esc(quote)),full=lpFullRange(p),bounds=lo>0&&hi>lo;
            const range=bounds&&full?'Full range':bounds?fmtPrice(lo)+' – '+fmtPrice(hi)+unit:'—';
            return [esc(chain(x.chain)+' · GNS/'+quote)+'<br><span class="sub lp-venue">'+esc(x.dex)+'</span>',nftLink(x),range,spot>0?fmtPrice(spot)+unit:'—',esc(({in_range:'In range',out_of_range:'Out of range',empty:'No liquidity'})[p.range_status]||'Not collected'),usd(x.principal_usd),detailsButton([['Quote token',esc(quote)],['Lower bound (quote/GNS)',esc(p.lower_quote_per_gns??'—')],['Upper bound (quote/GNS)',esc(p.upper_quote_per_gns??'—')],['Pool spot (quote/GNS)',esc(p.spot_quote_per_gns??'—')],['Lower / upper tick',esc(String(p.tick_lower??'—')+' / '+String(p.tick_upper??'—'))],['Block',fmt(x.block,0)],['Pool',link(x.pool,'Contract')]])];
        })+(r.some(x=>!x.price_range?.spot_quote_per_gns)?callout('Some pool spot prices or ranges are unavailable. A new Monitor collection is needed; old snapshots are not inferred from inventory.'):'') );
}
function gfarm2Panel(){
    const au=audit(),g=au.gfarm2_reconciliation||{},rows=arr(data.legacy_tokens),poly=rows.find(r=>r.chain==='polygon')||{},eth=rows.find(r=>r.chain==='ethereum')||{},bridge=au.ethereum_gfarm2_bridge||{},perm=arr(au.bridge_checks).find(r=>r.name==='GFARM2 to GNS migration')||{};
    const legacyFallback=!g.schema, pick=(k,fallback)=>legacyFallback?fallback:g[k];
    const escrow=pick('bridge_custody',bridge.mapping_matches===true?bridge.custody:null),ps=pick('polygon_supply',poly.total_supply),delta=pick('bridge_minus_polygon_supply',num(escrow)!==null&&num(ps)!==null?Number(escrow)-Number(ps):null),er=pick('ethereum_residual',au.ethereum_outside_identified_bridge),pr=pick('polygon_residual',au.polygon_outside_migration),res=pick('residual_gfarm2',au.legacy_outside_identified_custody),equiv=pick('theoretical_gns',au.legacy_theoretical_gns_equivalent),role=pick('direct_mint_role',perm.gns_minter_role);
    const end=Date.parse(String(data.observed_at).slice(0,10)),days=({'1d':1,'7d':7,'30d':30,'90d':90,'365d':365})[supplyPeriod],cutoff=days?end-days*86400000:-Infinity;
    const history=arr(a().daily_history?.stocks).filter(r=>Date.parse(r.day)>=cutoff&&Date.parse(r.day)<end).map(r=>({day:r.day,...r.gfarm2_reconciliation}));history.push({day:String(data.observed_at).slice(0,10),ethereum_residual:er,polygon_residual:pr,bridge_minus_polygon_supply:delta});
    const streams=arr(g.streams),migration=streams.find(r=>r.kind==='migration')||{};
    return panel('GFARM2 migration & reconciliation','The original 1:1,000 conversion rate defines a hypothetical scenario, not confirmed remaining redeemability.',
        kpis(kpi('Residual GFARM2',fmt(res,6)),kpi('Theoretical GNS equivalent',fmt(equiv,2),'Excluded from effective supply'),kpi('Bridge custody minus Polygon supply',fmt(delta,6),'GFARM2 · not additional exposure'),kpi('Direct mint permission',role===false?'Absent':role===true?'Present':'Unverified','Manual eligibility unknown'))+
        table(['Chain','Contract supply (GFARM2)','Identified custody','Residual GFARM2','Theoretical GNS'],[['Ethereum',pick('ethereum_supply',eth.total_supply),escrow,er],['Polygon',ps,pick('migration_custody',poly.migration_gfarm2),pr]],r=>[esc(r[0]),fmt(r[1],6),fmt(r[2],6),fmt(r[3],6),num(r[3])===null?'—':fmt(Number(r[3])*1000,2)])+
        `<p class="sub">${esc(g.scope||'Independent pinned observations; bridge difference is not additional exposure. New history requires Monitor v0.6.74.')} · ${link(eth.token,'Ethereum token')} · ${link(poly.token,'Polygon token')} · ${link(poly.migration_contract,'Migration contract')}</p>`+
        chartGroup(chart('Ethereum residual GFARM2',history,'ethereum_residual',v=>fmt(v,6)),chart('Polygon residual GFARM2',history,'polygon_residual',v=>fmt(v,6)),chart('Bridge custody minus Polygon supply',history,'bridge_minus_polygon_supply',v=>fmt(v,6)))+supplyCharts('legacy')+
        '<h3>Historical migration and burn evidence</h3>'+kpis(kpi('Verified direct conversions',fmt(migration.verified_conversions,0),'Retained receipts only'),kpi('Verified GNS minted',fmt(migration.verified_gns,2),'Already minted; not additional exposure'))+
        (streams.length?table(['Network','Evidence','Observed transfers','GFARM2 units','Indexed blocks','Scan status'],streams,r=>[esc(chain(r.chain)),esc(r.kind==='migration'?'Migration deposits':'Zero-address transfers'),fmt(r.observed_events,0),fmt(r.observed_gfarm2,6),fmt(r.coverage_blocks,0),esc(r.status||'unavailable')]):callout('Historical GFARM2 scan not collected yet.'))+
        '<p class="sub">Zero-address transfers may be bridge withdrawals; migration deposits are not necessarily verified conversions. Missing historical scans do not establish inactivity.</p>'+
        `<details class="holdings-detail"><summary>Historical transaction evidence</summary>${table(['Network','Type','Block','GFARM2','Verified GNS mint','Transaction'],streams.flatMap(r=>arr(r.recent_events).map(e=>({...e,chain:r.chain,kind:r.kind}))),r=>[esc(chain(r.chain)),esc(r.kind),fmt(r.block,0),num(r.raw)===null?'—':fmt(Number(r.raw)/1e18,6),num(r.conversion?.gns_raw)===null?'—':fmt(Number(r.conversion.gns_raw)/1e18,2),txLink(r.chain,r.tx)])}${table(['Network','Evidence','From block','To block','Issue'],streams.flatMap(r=>arr(r.failures).map(f=>({...f,chain:r.chain,kind:r.kind}))),r=>[esc(chain(r.chain)),esc(r.kind),fmt(r.from,0),fmt(r.to,0),esc(r.reason)])}</details>`);
}
// Retained counts are display evidence only; never feed the current backing calculation.
function nftRetainedCount(n,row,field){
    const m=n.last_successful_counts?.[row.tier]?.[field];
    if(m?.status!=='historical'||num(m.value)===null||!Number.isInteger(Number(m.value))||Number(m.value)<0||Number(m.value)>Number(row.original_cap)||!Number.isFinite(Date.parse(m.observed_at))||Date.parse(m.observed_at)>Date.parse(n.observed_at||data.observed_at)||!m.pin?.block_hash||!Number.isInteger(m.pin.block))return null;
    if(!Object.keys(m.contracts||{}).length||!Object.entries(m.contracts).every(([k,v])=>addressKey(v)&&addressKey(v)===addressKey(row[k])))return null;
    return m;
}
function nftRecoveryEvidence(n,rows){
    const summary=n.receipt_summary?.source==='multichain_claims'?n.receipt_summary:null, claims=n.multichain_claims;
    const count=summary?.matched_nfts??claims?.totals?.nfts,minted=summary?.matched_minted_gns??claims?.totals?.minted_gns;
    const historical=rows.flatMap(row=>['polygon_supply','polygon_locked','ethereum_original_count','ethereum_wrapper_supply','ethereum_pos_escrow','arbitrum_supply','retirement_custody'].flatMap(field=>{const m=nftRetainedCount(n,row,field);return m&&num(row[field])===null?[{tier:row.tier,field,...m}]:[]}));
    return kpis(kpi('Receipt-matched NFT conversions',fmt(count,0),'Observed receipts · not lifetime'),kpi('Receipt-matched GNS minted',fmt(minted,0),'Not additional supply'),kpi('Retirement custody',fmt(n.retirement_custody_count,0),'Separate count evidence'))+(historical.length?panel('Last successful NFT inventory reads','Historical observations only. Current backing and eligibility remain unresolved.',table(['Tier','Field','Last known count','Observed UTC','Block'],historical,r=>[esc(r.tier),esc(r.field.replaceAll('_',' ')),fmt(r.value,0),esc(dt(r.observed_at)),fmt(r.pin.block,0)])):'');
}
function legacyNftPanel(){
    const n=a().legacy_nfts||{},e=n.redemption_events||{},au=audit(),policy=au.legacy_migration_policy||{},rows=arr(n.rows).length?arr(n.rows):[['Bronze',500,800],['Silver',400,1200],['Gold',300,1800],['Platinum',200,3700],['Diamond',100,12000]].map(([tier,original_cap,gns_per_nft])=>({tier,original_cap,gns_per_nft}));
    const matched=rows.filter(r=>r.count_backing_matched===true&&num(r.identified_unretired_gns)!==null&&num(r.identified_unretired_nfts)!==null);
    const subtotal=matched.length?matched.reduce((sum,r)=>sum+Number(r.identified_unretired_gns),0):null;
    const status={count_backing_matched:'Known bridge counts match · eligibility unverified',retirement_custody_only:'Retirement custody observed · backing unresolved',incomplete:'Incomplete inventory',not_collected:'Not collected'}[n.status]||'Not collected';
    const scope='Potential conversion only. Not part of effective GNS supply, current market capitalization or valuation multiples. Count matches alone are not token-ID reconciliation; current redemption eligibility and deadline remain unverified.';
    const now=Date.parse(data.observed_at),end=Date.parse(String(data.observed_at).slice(0,10)),days=({'1d':1,'7d':7,'30d':30,'90d':90,'365d':365})[supplyPeriod],cutoff=days?end-days*86400000:-Infinity;
    const history=arr(n.history).filter(r=>Date.parse(r.day)>=cutoff&&Date.parse(r.day)<=end&&Date.parse(r.observed_at)<=now);
    const events=arr(e.rows).filter(r=>Date.parse(r.observed_at)<=now).sort((a,b)=>a.block-b.block), daily=new Map();let total=0,mint=0;
    for(const r of events){total+=arr(r.nfts).length;mint+=num(r.minted_gns)??0;const day=String(r.observed_at).slice(0,10);daily.set(day,{day,count:total,mint});}
    const eventHistory=[...daily.values()].filter(r=>Date.parse(r.day)>=cutoff&&Date.parse(r.day)<=end);
    const draw=(title,key)=>chart(title,history,key,fmt);
    const tierCharts=rows.map(r=>draw(r.tier+' unretired NFTs',x=>arr(x.tiers).find(t=>t.tier===r.tier)?.identified_unretired_nfts));
    return panel('Legacy token & NFT conversion exposure',scope,
        `<details class="holdings-detail" data-pref="supply/nft-payload"><summary>Collector &amp; payload diagnostics</summary><p class="sub">Dashboard v${esc(DASHBOARD_VERSION)} · Collector ${esc(data.collection_version_status==='recorded'?data.collector_version:'unverified')} · Publisher ${esc(data.publisher_version||data.collector_version||'unknown')} · ${a().legacy_nfts?'NFT payload present':'NFT payload missing: refresh Monitor and publish a new snapshot.'}</p>${n.count_scan?.mode==='pinned_multicall_with_direct_fallback'?`<p class="sub">Hourly pinned custody counts · historical bridge identity investigated separately. Multicall batches: ${fmt(n.count_scan.multicall_batches,0)} · direct reads: ${fmt(n.count_scan.direct_read_attempts,0)} · verified retirement ID tiers: ${fmt(n.identity_scan?.verified_retirement_tiers,0)}/5. Historical coverage may be incomplete.</p>`:''}</details>`+(!a().legacy_nfts?callout('NFT payload missing: refresh Monitor and publish a new snapshot.'):'')+
        nftRecoveryEvidence(n,rows)+kpis(kpi('GFARM2 equivalent (GNS)',fmt(n.gfarm2_equivalent_gns??au.legacy_theoretical_gns_equivalent,2),'Theoretical conversion'),kpi('Identified unretired NFTs',fmt(n.identified_unretired_nfts,0),status),kpi('NFT equivalent (GNS)',fmt(n.identified_unretired_gns,2),'Conditional on matched counts'),kpi('Combined legacy equivalent (GNS)',fmt(n.combined_legacy_gns,2),'GFARM2 + NFTs'),kpi('Potential supply increase',pct(n.potential_supply_increase_pct),'Relative to four-chain effective supply'))+
        (matched.length<5&&arr(n.rows).length?callout(`Full NFT exposure is unresolved: ${matched.length}/5 tiers match by count. ${esc(rows.filter(r=>!r.count_backing_matched).map(r=>r.tier).join(', '))}. The matched-tier subtotal is not a full exposure estimate.`):'')+
        table(['Tier','Count backing','Ethereum escrow − Polygon','Polygon lock − Arbitrum','Conditional unretired GNS'],rows,r=>[esc(r.tier),r.count_backing_matched===true?'Matched':esc(arr(r.backing_issues).join(', ')||'Unverified'),fmt(r.pos_escrow_minus_polygon_supply,0),fmt(r.polygon_lock_minus_arbitrum_supply,0),fmt(r.identified_unretired_gns,0)])+
        table(['Theoretical supply scenario','GNS'],[['Four-chain effective supply',n.effective_supply_gns??au.four_chain_effective_supply],['GNS + GFARM2',n.theoretical_gfarm2_supply_gns??identifiedLegacyAdjusted(au,'four_chain_effective_supply','four_chain_effective_plus_identified_legacy')],['GNS + NFTs',n.theoretical_nft_supply_gns],['GNS + GFARM2 + NFTs',n.theoretical_supply_gns],['Conditional budget scenario including both',n.theoretical_ceiling_supply_gns]],r=>[esc(r[0]),fmt(r[1],2)])+
        `<p class="sub">Original NFT program: 1,500 NFTs / 3,360,000 GNS. The conditional remaining budget subtracts observed retirement custody from original tier caps. It is not a verified liability or a proven maximum of future minting.</p>`+
        kpis(kpi('Observed retirement custody',fmt(n.retirement_custody_count,0)),kpi('Custody full-rate equivalent (GNS)',fmt(n.retirement_custody_full_rate_gns,0),'Not actual GNS minted'),kpi('Conditional remaining budget (GNS)',fmt(n.remaining_budget_ceiling_gns,2)),kpi('Matched-tier NFT equivalent (GNS)',fmt(subtotal,2),matched.length+' / 5 tiers · partial conditional exposure'))+
        (n.multichain_claims?.schema?`<details class="holdings-detail"><summary>Older bounded Arbitrum receipt index (overlaps expanded index)</summary>${kpis(kpi('Bounded conversion receipts',fmt(e.verified_receipts,0)),kpi('Bounded receipt-matched NFTs',fmt(e.verified_retired_nfts,0)),kpi('GNS minted in bounded receipts',fmt(e.verified_minted_gns,2)),kpi('Anchor-to-snapshot coverage',pct(e.coverage_pct),'Not lifetime coverage'))}</details>`:kpis(kpi('Bounded conversion receipts',fmt(e.verified_receipts,0)),kpi('Bounded receipt-matched NFTs',fmt(e.verified_retired_nfts,0)),kpi('GNS minted in bounded receipts',fmt(e.verified_minted_gns,2)),kpi('Anchor-to-snapshot coverage',pct(e.coverage_pct),'Not lifetime coverage')))+
        table(['Tier','Original cap','Retirement custody','Identified unretired','Remaining budget (GNS)'],rows,r=>[esc(r.tier),fmt(r.original_cap,0),fmt(r.retirement_custody,0),fmt(r.identified_unretired_nfts,0),fmt(r.budget_remaining_gns,0)])+
        `<details class="holdings-detail" data-pref="supply/nft-tier-detail"><summary>Full tier inventory &amp; conversion rates</summary>${table(['Tier','Original cap','GNS / NFT','Arbitrum retired custody','Polygon outside lock','Arbitrum outside retirement','Identified unretired','GNS equivalent','Remaining budget (GNS)'],rows,r=>[esc(r.tier),fmt(r.original_cap,0),fmt(r.gns_per_nft,0),fmt(r.retirement_custody,0),fmt(r.polygon_outside_lock,0),fmt(r.arbitrum_outside_retirement,0),fmt(r.identified_unretired_nfts,0),fmt(r.identified_unretired_gns,0),fmt(r.budget_remaining_gns,0)])}</details>`+
        `<details><summary>Bridge backing and collection evidence</summary>${table(['Chain','Contract','Method','Issue'],arr(n.errors),r=>[esc(chain(r.chain)),addressLink(r.chain,r.contract),esc(r.method),esc(r.reason||'RPC or ABI failure')])}${table(['Tier','Backing issues'],rows,r=>[esc(r.tier),esc(arr(r.backing_issues).join(', ')|| (r.count_backing_matched?'None':'Unverified'))])}${table(['Tier','Ethereum original','Ethereum wrapper','PoS escrow','Polygon supply','Polygon lock','Arbitrum supply','PoS escrow minus Polygon','Polygon lock minus Arbitrum','Matched counts'],rows,r=>[esc(r.tier),fmt(r.ethereum_original_count,0),fmt(r.ethereum_wrapper_supply,0),fmt(r.ethereum_pos_escrow,0),fmt(r.polygon_supply,0),fmt(r.polygon_locked,0),fmt(r.arbitrum_supply,0),fmt(r.pos_escrow_minus_polygon_supply??(num(r.ethereum_pos_escrow)!==null&&num(r.polygon_supply)!==null?Number(r.ethereum_pos_escrow)-Number(r.polygon_supply):null),0),fmt(r.polygon_lock_minus_arbitrum_supply??(num(r.polygon_locked)!==null&&num(r.arbitrum_supply)!==null?Number(r.polygon_locked)-Number(r.arbitrum_supply):null),0),r.count_backing_matched?'Yes':'Unverified'])}${table(['Chain','Block','Fresh'],Object.entries(n.pins||{}),r=>[esc(chain(r[0])),fmt(r[1]?.block,0),n.fresh_pins?.[r[0]]===true?'Yes':'Unverified'])}${table(['Tier','Ethereum wrapper','Polygon NFT','Arbitrum NFT'],rows,r=>[esc(r.tier),addressLink('ethereum',r.ethereum_wrapper),addressLink('polygon',r.polygon_contract),addressLink('arbitrum',r.arbitrum_contract)])}</details>`+
        `<details><summary>NFT token-ID reconciliation</summary><p>${esc(n.identity_scan?.status||'not collected')} · ${fmt(n.identity_scan?.matched_tiers,0)} / 5 bridge identity matches. ${n.identity_scan?.budget_exhausted?'Scan budget exhausted. ':''} Original-to-wrapper identity and current eligibility remain unverified.</p>${table(['Tier','Identity status','Ethereum escrow only IDs','Polygon only IDs','Polygon lock only IDs','Arbitrum only IDs','Retirement custody IDs'],rows,r=>{const i=r.identity||{},show=v=>Array.isArray(v)?esc(v.join(', ')||'None'):'—';return [esc(r.tier),esc(i.status||'not collected'),show(i.pos?.backing_only),show(i.pos?.child_only),show(i.arbitrum?.backing_only),show(i.arbitrum?.child_only),show(i.retirement_ids)];})}</details>`+
        `<p class="sub">${link('https://gains.trade/nft-redemption','Redemption terms')} · ${link('https://gov.gains.trade/t/gfarm2-and-legacy-nft-migration-period/238','Migration period proposal')} · Deadline and implementation unverified.${policy.status==='secondary_report_unverified'?` ${link(policy.report_source,'Secondary migration report')} (reported manual deadline ${esc(policy.reported_manual_deadline)}; unverified, not an on-chain deadline).`:''} Historical charts use the supply history period above.</p>`+
        `<details class="holdings-detail" data-pref="supply/nft-history"><summary>Historical retirement and exposure evidence</summary><p class="sub">${fmt(n.history_backfill?.retained_recovered_days,0)} recovered archive days · daily observations only. Receipt totals show evidence retained at the time, not total lifetime redemptions. Missing days are not reconstructed from later receipts.</p>${selector('legacyHistorySeries',legacyHistoryOptions,legacyHistorySeries)}${draw(legacyHistoryOptions.find(([k])=>k===legacyHistorySeries)?.[1]||legacyHistoryOptions[0][1],legacyHistorySeries)}</details>`+
        `<details><summary>Daily unretired NFTs by tier</summary>${chartGroup(...tierCharts)}</details>`+
        `<details><summary>Redemption coverage by tier</summary>${table(['Tier','Retirement custody','Receipt-matched NFTs'],rows,r=>[esc(r.tier),fmt(r.retirement_custody,0),fmt(e.verified_nfts_by_tier?.[r.tier],0)])}<p class="sub">Next uncovered interval: ${Array.isArray(e.next_gap)?e.next_gap.map(v=>fmt(v,0)).join('–'):'—'}. Backfill chunk budget: ${fmt(e.backfill_chunk_budget,0)}.</p></details>`+
        `<details><summary>Additional NFT custody and counterpart ownership</summary><p class="sub">Conventional dead-address custody only. Not proof of permanent retirement; bridge copies may overlap. Unavailable owner reads do not prove a burn. No exposure deduction.</p>${table(['Tier','Chain','Collection','Sink balance','Sink token IDs'],rows.flatMap(r=>arr(r.sink_custody).map(x=>({...x,tier:r.tier}))),r=>[esc(r.tier),esc(chain(r.chain)),addressLink(r.chain,r.contract),fmt(r.balance,0),Array.isArray(r.token_ids)?esc(r.token_ids.join(', ')||'None'):'—'])}${table(['Tier','Route','Token ID','Counterpart owner'],rows.flatMap(r=>arr(r.identity?.counterpart_owners).flatMap(x=>arr(x.owners).map(o=>({...o,tier:r.tier,route:x.route,chain:x.chain})))),r=>[esc(r.tier),esc(r.route),esc(r.token_id),r.owner?addressLink(r.chain,r.owner):'Unavailable'])}</details>`+
        `<details><summary>Resumable historical NFT identities</summary><p class="sub">${esc(n.historical_identity?.status||'not collected')} · Observation: ${esc(n.historical_identity?.observed_at||'—')} · ${fmt(n.historical_identity?.cached_reads,0)} cached reads · ${fmt(n.historical_identity?.new_rpc_reads,0)} new RPC reads. Historical ownership only, never current exposure.</p>${table(['Chain','Pinned block'],Object.entries(n.historical_identity?.pins||{}),([c,p])=>[esc(chain(c)),fmt(p.block,0)])}${table(['Tier','Historical identity status','Retirement custody IDs','Ethereum escrow only','Polygon only'],arr(n.historical_identity?.rows),r=>{const i=r.identity||{},show=v=>Array.isArray(v)?esc(v.join(', ')||'None'):'—';return [esc(r.tier),esc(i.status||'unavailable'),show(i.retirement_ids),show(i.pos?.backing_only),show(i.pos?.child_only)];})}</details>`+
        `<details class="holdings-detail" data-pref="supply/retirement-identities"><summary>Distinct retirement evidence</summary><p class="sub">Current verified custody and retained receipt identities are deduplicated within each Arbitrum collection. Not lifetime retirement or verified remaining liability.</p>${kpis(kpi('Distinct custody or receipt NFTs',fmt(n.retirement_reconciliation?.distinct_evidence_ids,0),'Requires all five current custody identity sets'))}${table(['Tier','Custody count','Unique receipt IDs','Distinct evidence IDs','Receipt IDs outside custody'],arr(n.retirement_reconciliation?.rows),r=>[esc(r.tier),fmt(r.custody_count,0),fmt(r.receipt_unique_ids,0),fmt(r.distinct_evidence_ids,0),Array.isArray(r.receipt_outside_custody_ids)?esc(r.receipt_outside_custody_ids.join(', ')||'None'):'—'])}${table(['Chain','Token ID','Burn transaction','Classification','Related redemption'],arr(n.retirement_reconciliation?.burn_candidates),r=>[esc(chain(r.chain)),esc(r.token_id),txLink(r.chain,r.tx),esc(({later_verified_redemption:'Later verified redemption (not permanent at burn)',same_receipt_redemption:'Same receipt redemption',unresolved:'Unresolved'})[r.classification]||'Unresolved'),r.related_redemption_tx?txLink('arbitrum',r.related_redemption_tx):'—'])}<p class="sub">Later verified redemption does not prove a specific bridge route. No exposure deduction.</p></details>`+
        `<details><summary>Historical NFT burn candidates</summary><p class="sub">${esc(n.historical_burns?.status||'not collected')}. Zero-address transfers may be bridge withdrawals, not permanent retirement. No exposure deduction. Retained observations are historical evidence, not current ownership.</p>${table(['Chain','Coverage status','Indexed blocks','Retained candidates'],Object.entries(n.historical_burns?.chains||{}),([c,r])=>[esc(chain(c)),esc(r.status||'unavailable'),fmt(r.covered_blocks,0),fmt(Array.isArray(r.events)?r.events.length:null,0)])}${table(['Chain','Block','Collection','Token ID','Transaction'],Object.entries(n.historical_burns?.chains||{}).flatMap(([c,r])=>arr(r.events).map(e=>({...e,chain:c}))),r=>[esc(chain(r.chain)),fmt(r.block,0),addressLink(r.chain,r.contract),esc(r.token_id),txLink(r.chain,r.tx)])}</details>`+
        `<details><summary>Retirement custody vs receipt identities</summary>${table(['Tier','Custody','Receipt NFTs','Exact overlap','Custody IDs without verified receipt','Receipt IDs outside custody'],arr(e.retirement_identity_reconciliation),r=>[esc(r.tier),fmt(r.custody_count,0),fmt(r.receipt_count,0),fmt(r.custody_receipt_overlap,0),Array.isArray(r.custody_without_receipt_ids)?esc(r.custody_without_receipt_ids.join(', ')||'None'):'—',Array.isArray(r.receipt_outside_custody_ids)?esc(r.receipt_outside_custody_ids.join(', ')||'None'):'—'])}<p class="sub">Incoming transfer discovery: ${fmt(e.transfer_coverage_blocks,0)} blocks · ${fmt(Array.isArray(e.transfer_candidates)?e.transfer_candidates.length:null,0)} unresolved transaction candidates. Transfer discovery is not verified redemption coverage. Imported candidates: ${fmt(e.candidate_import_count,0)} (${esc(e.candidate_import_status||'not collected')}). Earlier retirement contracts and permanent burns remain unverified.</p></details>`+
        `<p class="sub">Bounded historical receipt evidence; not lifetime redemptions. Missing dates are not zero. Amounts already minted are never added to effective supply again.</p>`+
        (!n.multichain_claims?chartGroup(chart('Retained NFT conversions (cumulative)',eventHistory,'count',fmt,null,86400000,true),chart('Retained redemption GNS minted (cumulative)',eventHistory,'mint',fmt,null,86400000,true)):'')+
        `<details><summary>Receipt history &amp; indexed ranges</summary>${table(['Date','Transaction','NFTs','Claim GNS','Penalty GNS','Minted GNS'],events.slice(-100).reverse(),r=>[esc(String(r.observed_at).slice(0,10)),txLink('arbitrum',r.tx),fmt(arr(r.nfts).length,0),esc(r.claim_gns),esc(r.penalty_gns),esc(r.minted_gns)])}${table(['From block','To block'],arr(e.queried_ranges),r=>[fmt(r[0],0),fmt(r[1],0)])}${table(['From block','To block','Issue'],arr(e.failures),r=>[fmt(r.from,0),fmt(r.to,0),esc(r.reason)])}<p class="sub">Conflicting receipts excluded: ${fmt(arr(e.conflicting_transactions).length,0)}. Anchor: ${fmt(e.anchor_block,0)}. Historical completeness unverified.</p></details>`)+multichainNftClaimsPanel(n,cutoff,end);
}
// Summary uses the combined pinned inventory, never adds receipt counts to custody.
function legacyCombinedInventory(n){
    const c=n.combined_retirement_custody||{},tiers=[['Bronze',500,800],['Silver',400,1200],['Gold',300,1800],['Platinum',200,3700],['Diamond',100,12000]];
    if(c.status!=='observed_counts'||arr(c.rows).length!==5||!['arbitrum','polygon'].every(k=>n.fresh_pins?.[k]===true&&Number.isInteger(c.pins?.[k]?.block)&&c.pins[k].block===n.pins?.[k]?.block&&c.pins[k].block_hash&&c.pins[k].block_hash===n.pins?.[k]?.block_hash))return null;
    const rows=[];
    for(const [tier,cap,rate] of tiers){
        const found=c.rows.filter(r=>r.tier===tier);if(found.length!==1)return null;const r=found[0],a=r.arbitrum_custody,p=r.polygon_custody;
        if(r.original_cap!==cap||r.gns_per_nft!==rate||r.count_consistency!==true||![a,p].every(x=>Number.isSafeInteger(x)&&x>=0)||a+p>cap||r.combined_custody_count!==a+p||r.conditional_remaining_nfts!==cap-a-p||r.conditional_remaining_gns!==(cap-a-p)*rate)return null;
        rows.push(r);
    }
    for(const [total,field] of [['arbitrum_custody_count','arbitrum_custody'],['polygon_custody_count','polygon_custody'],['combined_custody_count','combined_custody_count'],['conditional_remaining_nfts','conditional_remaining_nfts'],['conditional_remaining_gns','conditional_remaining_gns']])if(c[total]!==rows.reduce((v,r)=>v+r[field],0))return null;
    return {...c,rows};
}
function legacySummaryPanel(){
    const n=a().legacy_nfts||{},au=audit(),g=au.gfarm2_reconciliation||{},c=legacyCombinedInventory(n),m=n.multichain_claims||{},claims=n.receipt_summary?.source==='multichain_claims'?n.receipt_summary:null,matched=claims?.matched_nfts??m.totals?.nfts,minted=claims?.matched_minted_gns??m.totals?.minted_gns;
    const gf=g.schema?g.theoretical_gns:au.legacy_theoretical_gns_equivalent,res=g.schema?g.residual_gfarm2:au.legacy_outside_identified_custody;
    const exact=v=>num(v)===null?'—':`<span title="${esc(String(v))}" data-sort-number="${esc(String(v))}">${esc(compactAmountLabel(v))}</span>`;
    const inventory=c?kpis(kpi('NFTs in retirement custody',fmt(c.combined_custody_count,0)+' / 1,500','Arbitrum + Polygon · pinned balances'),kpi('Outside known custody',fmt(c.conditional_remaining_nfts,0),'Conditional on distinct original IDs'),tokenKpi('Remaining allocation (GNS)',c.conditional_remaining_gns,'Conditional · not verified liability'))+`<div class="legacy-progress" role="img" aria-label="${esc(fmt(c.combined_custody_count/1500*100,2))}% in combined retirement custody"><span style="width:${c.arbitrum_custody_count/15}%"></span><span style="width:${c.polygon_custody_count/15}%"></span></div><p class="sub">Arbitrum ${fmt(c.arbitrum_custody_count,0)} · Polygon ${fmt(c.polygon_custody_count,0)} · Outside custody ${fmt(c.conditional_remaining_nfts,0)} (conditional)</p>`+table(['Tier','Original','Arbitrum custody','Polygon custody','Outside custody*','Remaining GNS*'],c.rows,r=>[esc(r.tier),fmt(r.original_cap,0),fmt(r.arbitrum_custody,0),fmt(r.polygon_custody,0),fmt(r.conditional_remaining_nfts,0),exact(r.conditional_remaining_gns)])+'<p class="sub">*Assumes distinct original NFTs across chains. Does not establish current eligibility or a verified outstanding liability.</p>':callout('Combined retirement inventory unavailable or incomplete. The Arbitrum-only count is not total redemption custody.')+kpis(kpi('Arbitrum retirement custody',fmt(n.retirement_custody_count,0),'Partial scope'),kpi('Combined remaining allocation','—','Requires fresh, consistent balances on both chains'));
    const nft=panel('Legacy NFTs','Original program: 1,500 NFTs · 3.36M GNS at full conversion rates.',inventory+kpis(kpi('Receipt-matched NFTs',fmt(matched,0),'Historical receipts · not custody totals'),tokenKpi('Receipt-matched GNS minted',minted,'Already included in historical issuance'),kpi('Receipt coverage',m.coverage_complete===true?'Complete':'Incomplete','Unmatched custody is not proof of minting')));
    const gfarm=panel('GFARM2 migration','Hypothetical conversion at 1 GFARM2 = 1,000 GNS.',kpis(kpi('Residual GFARM2',fmt(res,6)),tokenKpi('Potential GNS equivalent',gf,'Eligibility unverified'),kpi('Direct mint permission',g.direct_mint_role===false?'Absent':g.direct_mint_role===true?'Present':'Unverified','Manual conversion eligibility unknown')));
    const effective=n.effective_supply_gns??au.four_chain_effective_supply,combined=c&&num(gf)!==null?sum(gf,c.conditional_remaining_gns):null,theoretical=combined!==null&&num(effective)!==null?sum(effective,combined):null;
    return gfarm+nft+panel('Conditional supply scenario','Not a forecast or verified outstanding liability.',kpis(tokenKpi('Effective four-chain GNS',effective),tokenKpi('Combined legacy allocation',combined,'Conditional NFT allocation + GFARM2 equivalent'),tokenKpi('Supply if fully converted',theoretical,'Hypothetical · does not alter current supply or market cap')));
}
let supplyView='overview';
const supplyViews=[['overview','Overview'],['legacy','Legacy exposure'],['mint','Mint & burn'],['bridges','Bridges']];
function supplyPage(view=supplyView){
    const sp=supply(),au=audit(),n=a().legacy_nfts||{};
    const heading=head('Token supply','Effective supply, potential conversion and on-chain evidence.')+sectionTabs('supply-view',view,supplyViews);
    const periodControl=selector('supplyPeriod',supplyPeriods,supplyPeriod);
    if(view==='legacy')return heading+legacySummaryPanel()+`<details class="holdings-detail" data-pref="supply/legacy-advanced"><summary>Advanced evidence, historical charts &amp; reconciliation</summary><p class="sub">Older NFT inventory and ceiling fields below refer to Arbitrum custody only; the multichain summary above is the preferred current count-based scenario.</p>${periodControl}${gfarm2Panel()}${legacyNftPanel()}</details>`;
    if(view==='mint')return heading+selector('periodFilter',periodOptions,period)+mintStatPanel(period)+supplyReconciliationPanel()+inventoryReconciliationPanel()+grossLegacyReconciliation(au)+panel('Supply reconciliation','Distinct scopes; no bridge-adjusted global total yet.',table(['Metric','GNS'],[['Contract sum (4 chains)',sp.sum_contract_supply],['Effective sum (4 chains)',sp.sum_effective_chain_supply],['Contract sum (5 chains)',au.five_chain_contract_sum],['Effective sum (5 chains; possible double count)',au.five_chain_effective_sum]],r=>[esc(r[0]),fmt(r[1],2)])+`<p>${link(au.official_backend_source,'Backend')} · ${link(au.official_source,'Official page')} · ${link(au.dune_method_source,'Dune')}</p>`)+panel('Burn sinks','Configured nonzero sink balances',burnAddressDetails())+`<p class="sub"><a href="#history">Historical mint &amp; burn events and coverage →</a></p>`;
    if(view==='bridges')return heading+apePanel()+legacyRoutePanel(au)+panel('Bridge & migration status','Recent local contract events and role/flag probes do not prove successful cross-chain delivery.',table(['Route / contract','Status','Code','Paused','Mint role','Burn role','Recent event txs','Latest tx','Registry'],arr(au.bridge_checks),r=>[link(r.contract,chain(r.chain)+' / '+(r.name||'Contract')),bridgeStatus(r),yes(r.has_code),yes(r.paused_probe),yes(r.gns_minter_role),yes(r.gns_burner_role),r.recent_activity?.complete?fmt(r.recent_activity.transaction_count,0):'—',txLink(r.chain,r.migration_activity?.last_tx||r.recent_activity?.last_tx),link(r.source,'Source')])+arr(au.bridge_checks).map(r=>`<details><summary>${esc(chain(r.chain)+' / '+(r.name||'Contract'))}</summary><p>${link(r.contract,'Contract')} · ${addressLink(r.chain,r.owner_probe,'Owner')} · ${esc(r.status)}</p><p>Scanned blocks: ${fmt(r.recent_activity?.from_block,0)}–${fmt(r.recent_activity?.to_block,0)} · ${txLink(r.chain,r.recent_activity?.last_tx)}</p></details>`).join(''))+bridgeDeliveryPanel()+retainedBridgePanel()+bridgeMessages();
    return heading+periodControl+kpis(tokenKpi('Effective GNS supply',au.valuation?.effective_supply_gns??sp.sum_effective_chain_supply,au.valuation?.apechain_included?'Escrow-adjusted 5 chains':'4 chains','Subtracts identified burn sink balances once. Not verified global circulation.'),kpi('Contract supply sum',fmt(sp.sum_contract_supply,2),'4 chains'),kpi('Burn-address GNS',fmt(sp.sum_dead_balances,2)),kpi('Calculated market cap',usd(au.valuation?.market_cap_usd),'Effective supply × GNS price'))+supplyCharts()+panel('GNS by network','',table(['Chain','Contract supply','Dead balances','Effective supply','Token'],[...arr(data.chains).map(r=>({chain:r.chain,...r.supply,token_url:r.token})),{chain:'apechain',total_supply:au.apechain?.total_supply,sink_total:au.apechain?.dead_balance,effective_supply:au.apechain?.effective_supply,token_url:explorers.apechain+'/address/'+(au.apechain?.token||'')}].filter(r=>r.chain!=='apechain'||/^0x[0-9a-f]{38,40}$/i.test(au.apechain?.token||'')),r=>[esc(chain(r.chain)),fmt(r.total_supply,6),fmt(r.sink_total,6),fmt(r.effective_supply,6),link(r.token_url)]))+`<details class="holdings-detail compact-section" data-pref="supply/holdings"><summary>Staking &amp; exchange holdings and history</summary>${stakingExchangeSupplyCharts()}</details><p class="sub"><a href="#distribution">Open staking &amp; exchanges →</a></p>`;
}

// Use the published pinned share-return observations, never a current OC ratio as yield.
const vaultYieldPeriods=[['1d','Day'],['7d','Week'],['30d','Month (30 days)'],['365d','Year (365 days)'],['all','Since first observation']];
const vaultYieldHelp='Historical APY = 100 × ((ending assets per share / starting assets per share) ^ (365 / actual elapsed days) − 1). Underlying-token share return, including epoch losses or recoveries; excludes external incentives and token price changes. Not advertised APY or a forecast. Published share-price observations or manually refreshed historical RPC reads.';
function vaultYieldMark(v,period=yieldPeriod){
    const addr=addressKey(v.contract||v.address);
    if(!addr)return null;
    const matches=arr(a().vault_yields?.rows).filter(r=>r.chain===v.chain&&r.vault===v.vault&&addressKey(r.address)===addr);
    const direct=liveYieldSource===data?liveYieldMarks[period]?.[v.chain+'/'+addr]:null;
    if(direct&&liveVaultBlockFresh(direct.to_utc))return direct;
    const m=matches.length===1?matches[0].periods?.[period]:null;
    if(num(m?.apy_pct)===null||num(m?.return_pct)===null||!(num(m?.elapsed_days)>0)||!(num(m?.from_assets_per_share)>0)||!(num(m?.to_assets_per_share)>0)||!Number.isFinite(Date.parse(m?.from_utc))||!(Date.parse(m?.to_utc)>Date.parse(m?.from_utc))||Date.parse(m.to_utc)>Date.parse(data.completed_at||data.observed_at)+300000)return null;
    return m;
}
function vaultYieldSource(m){return ({local_pinned_snapshots:'Local snapshots',historical_rpc:'Historical RPC',retained_daily_marks:'Retained daily marks',retained_hourly_marks:'Retained hourly marks',browser_historical_rpc:'Direct historical RPC'})[m?.source]||'—';}
function yieldPct(value){const n=num(value);return n===null?'—':fmt(n,n!==0&&Math.abs(n)<0.01?6:2)+'%';}
function vaultYieldCell(v,p=yieldPeriod){
    const m=vaultYieldMark(v,p);
    if(!m){const fallback=p!=='all'?vaultYieldMark(v,'all'):null;return fallback?`<span title="${esc('Selected APY unavailable. Actual retained return from '+dt(fallback.from_utc)+' to '+dt(fallback.to_utc))}">—</span><small class="apy-period-return">${esc(pct(fallback.return_pct))} / ${esc(fmt(fallback.elapsed_days,2))}d retained</small>`:'—';}
    const detail='Actual return '+pct(m.return_pct)+' over '+fmt(m.elapsed_days,2)+' days · '+dt(m.from_utc)+' → '+dt(m.to_utc)+' · '+vaultYieldSource(m);
    return `<span title="${esc(detail)}">${colored(yieldPct(m.apy_pct),m.apy_pct)}</span>`+((m.source==='retained_hourly_marks'||p==='all'||Math.abs(m.apy_pct)>=100&&m.elapsed_days<30)?`<small class="apy-period-return">${esc(yieldPct(m.return_pct))} / ${esc(fmt(m.elapsed_days,2))}d</small>`: '');
}
function vaultYieldControls(rows,p=yieldPeriod,shared=false){
    const n=rows.filter(v=>vaultYieldMark(v,p)).length;
    const missing=Object.entries(a().vault_yields?.collection_diagnostics||{}).filter(([c])=>rows.some(v=>v.chain===c)).map(([c,d])=>({chain:c,...d?.[p]})).filter(d=>arr(d.missing_vaults).length);
    const diagnostics=missing.length&&n<rows.length?`<details class="holdings-detail"><summary>Historical APY coverage details</summary>${table(['Network','Missing archive observations','Reason'],missing,r=>[esc(chain(r.chain)),esc(r.missing_vaults.join(', ')),esc(arr(r.failure_reasons).map(x=>x.replaceAll('_',' ')).join('; ')||'Unavailable')])}</details>`:'';
    return `<div class="vault-yield-controls">${shared?'<span class="sub">APY lookback: '+esc(vaultYieldPeriods.find(([k])=>k===p)?.[1]||p)+' · reporting period</span>':selector('yieldPeriod',vaultYieldPeriods,p)}<button type="button" id="refreshLiveVaults" ${liveVaultBusy||liveYieldBusy?'disabled':''}>${liveVaultBusy||liveYieldBusy?'Refreshing vaults…':'Refresh from contracts'}</button>${info(vaultYieldHelp)}</div><p class="sub" role="status">Historical APY · ${n} / ${rows.length} available${p==='all'?' · retained history only':liveYieldSource===data&&liveYieldMessage[p]?' · '+esc(liveYieldMessage[p]):' · published observations'}</p>`+diagnostics;
}
function vaultYieldPanel(){let y=a().vault_yields||{},rows=filtered(data.vaults),explorers={base:'https://basescan.org',arbitrum:'https://arbiscan.io',polygon:'https://polygonscan.com',megaeth:'https://mega.etherscan.io'};return panel('Vault share returns & historical APY',vaultYieldHelp,vaultYieldControls(rows)+table(['Chain / vault','Period return','Historical APY','Observed days','Starting assets/share','Ending assets/share','From UTC / block','To UTC / block','Data source'],rows,v=>{let m=vaultYieldMark(v),ex=explorers[v.chain],block=(n,t)=>esc(dt(t))+(ex&&Number.isInteger(n)?' · '+link(ex+'/block/'+n,String(n)):'');return [vaultLink(v),colored(yieldPct(m?.return_pct),m?.return_pct),colored(yieldPct(m?.apy_pct),m?.apy_pct)+(Math.abs(num(m?.apy_pct)||0)>=100&&num(m?.elapsed_days)<30?info('Large short-window annualization; check the underlying period return and pinned share prices. Not a forecast.'):'') ,fmt(m?.elapsed_days,2),fmt(m?.from_assets_per_share,9),fmt(m?.to_assets_per_share,9),block(m?.from_block,m?.from_utc),block(m?.to_block,m?.to_utc),esc(vaultYieldSource(m))];})+`<p class="sub">${link(y.official_source||'https://gains.trade/vaults','Official vaults')} · ${link('https://docs.gains.trade/liquidity-farming-pools/gtoken-vaults','Vault mechanics')}</p>`);}
const liveVaultRPC={arbitrum:[42161,'https://arb1.arbitrum.io/rpc'],base:[8453,'https://mainnet.base.org'],polygon:[137,'https://polygon-bor-rpc.publicnode.com'],megaeth:[4326,'https://mainnet.megaeth.com/rpc']};
let liveVaultResults={},liveVaultBusy=false,liveVaultSource=null,lastAutomaticLiveVaultAttempt=0;
function liveVaultRoute(){return ['', '#overview','#vaults','#trading'].includes('#'+currentRoute());}
function maybeRefreshLiveVaults(){if(!data||local||!autoRefresh||document.hidden||!liveVaultRoute()||liveVaultBusy||Date.now()-lastAutomaticLiveVaultAttempt<180000)return;lastAutomaticLiveVaultAttempt=Date.now();void refreshLiveVaults();}
const LIVE_VAULT_MAX_AGE_MS=600000, PUBLISHED_VAULT_MAX_AGE_MS=7200000;
function liveVaultBlockFresh(utc,now=Date.now()){const age=now-Date.parse(utc);return Number.isFinite(age)&&age>=-300000&&age<=LIVE_VAULT_MAX_AGE_MS;}
async function liveVaultMapLimited(items,limit,fn){
    const result=new Array(items.length);let next=0;
    await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{while(next<items.length){const i=next++;result[i]=await fn(items[i]);}}));return result;
}
const liveVaultWord=x=>{if(typeof x!=='string'||!/^0x[0-9a-f]{64}$/i.test(x))throw Error('Invalid ABI word');return BigInt(x);};
const liveVaultUnits=(x,d)=>{if(x==null)return null;const t=x.toString().padStart(d+1,'0');return d?t.slice(0,-d)+'.'+t.slice(-d):t;};
// Subtract exact decimal strings; never use binary floating-point for balances.
function exactVaultDelta(before,after){
    const normalize=x=>{if(typeof x!=='string'||x.length>120)return null;const m=x.match(/^(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/);if(!m)return null;const e=Number(m[3]||0);if(!Number.isInteger(e)||Math.abs(e)>100)return null;const digits=m[1]+(m[2]||''), split=m[1].length+e;return split<=0?'0.'+'0'.repeat(-split)+digits:split>=digits.length?digits+'0'.repeat(split-digits.length):digits.slice(0,split)+'.'+digits.slice(split);};
    before=normalize(before);after=normalize(after);if(before===null||after===null)return null;
    const d=Math.max((before.split('.')[1]||'').length,(after.split('.')[1]||'').length);
    const raw=x=>{const [w,q='']=x.split('.');return BigInt(w+q.padEnd(d,'0'));};
    const n=raw(after)-raw(before), sign=n<0n?'−':n>0n?'+':'';
    const v=liveVaultUnits(n<0n?-n:n,d), [w,q='']=v.split('.');
    return sign+w.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(q.replace(/0+$/,'')?'.'+q.replace(/0+$/,''):'');
}
function positionExposureDetails(rows){
    const observations=rows.filter(r=>r.position_exposure&&Array.isArray(r.position_exposure.rows));
    if(!observations.length)return '';
    const groups=observations.flatMap(r=>r.position_exposure.rows.map(x=>({...x,chain:r.chain})));
    const vault=r=>{const vs=arr(data.vaults).filter(v=>v.chain===r.chain&&v.collateral_index===r.collateral_index);return vs.length===1?vs[0]:null;};
    const amount=(r,k,extra=0)=>{const v=vault(r),d=v?.asset_decimals,raw=r[k];if(typeof raw!=='string'||!/^\d+$/.test(raw)||!Number.isInteger(d)||d<0||d>36)return 'Unknown';return esc(exactVaultAmount(BigInt(raw),d+extra)+' '+vaultCollateralUnit(v));};
    return '<details><summary>Open position collateral and leverage exposure</summary><p class="sub">Returned backend rows only. Collateral × leverage is a nominal collateral-denominated exposure, not current open interest or PnL. Ambiguous identities and invalid rows are excluded; incomplete subtotals are not complete totals.</p>'+table(['Network / vault','Side','Included / observed','Collateral subtotal','Collateral × leverage'],groups,r=>[esc(chain(r.chain))+' / '+(vault(r)?vaultLink(vault(r)):esc('Collateral index '+(r.collateral_index??'unknown'))),esc(r.side),esc(r.included_rows+' / '+r.observed_rows),amount(r,'collateral_raw'),amount(r,'leveraged_collateral_raw_x1000',3)])+table(['Network','Missing identity','Ambiguous identity','Invalid inputs'],observations,r=>[esc(chain(r.chain)),...['missing_identity_rows','ambiguous_identity_rows','invalid_amount_or_group_rows'].map(k=>fmt(r.position_exposure[k],0))])+'</details>';
}
function openPositionCoverage(){
    const rows=filtered(data.chains).map(c=>({chain:c.chain,...arr(a().gns_distribution?.trader_staking).find(r=>r.chain===c.chain)}));
    const positions=[];
    for(const r of rows){
        const groups=new Map();
        for(const x of arr(r.open_positions_by_collateral)){
            if(!Number.isSafeInteger(x.count)||x.count<0)continue;
            const idx=x.collateral_index??null,g=groups.get(idx)||{chain:r.chain,index:idx,long:0,short:0,unknown:0};
            g[['long','short'].includes(x.side)?x.side:'unknown']+=x.count;groups.set(idx,g);
        }
        positions.push(...groups.values());
    }
    const label=r=>{if(r.index===null)return 'Unknown collateral';const vs=arr(data.vaults).filter(v=>v.chain===r.chain&&v.collateral_index===r.index);return vs.length===1?vaultLink(vs[0]):esc('Collateral index '+r.index);};
    return panel('Open market position coverage','Backend observations, not pinned contract state. Counts are returned open market-position rows; unsettled PnL and economic OC are not yet verified.',table(['Network','Open market rows','Pending order rows','Observed UTC'],rows,r=>[esc(chain(r.chain)),fmt(r.open_position_count,0),fmt(r.position_row_quality?.pending_order_rows,0),esc(dt(r.open_positions_observed_at))])+positionExposureDetails(rows)+(positions.length?'<details><summary>Open positions by collateral and direction</summary>'+table(['Network','Collateral / vault','Long','Short','Unknown side'],positions,r=>[esc(chain(r.chain)),label(r),fmt(r.long,0),fmt(r.short,0),fmt(r.unknown,0)])+'</details>':'')+(rows.some(r=>r.position_row_quality)?'<details><summary>Position row quality and pair counts</summary>'+table(['Network','Returned','Closed','Missing identity','Repeated candidate identity','Omitted pair groups'],rows,r=>[esc(chain(r.chain)),...['returned_rows','closed_rows','missing_position_identity_rows','repeated_position_identity_rows'].map(k=>fmt(r.position_row_quality?.[k],0)),fmt(r.open_position_pair_groups_omitted,0)])+table(['Network','Pair index','Open market rows'],rows.flatMap(r=>arr(r.open_positions_by_pair).map(x=>({...x,chain:r.chain}))),r=>[esc(chain(r.chain)),r.pair_index==null?'Unknown':fmt(r.pair_index,0),fmt(r.count,0)])+'<p class="sub">Repeated candidate identities are not deduplicated. Row counts are not notional or PnL.</p></details>':''));
}
async function readLiveEpoch(addr,optional,stamp){
    const integer=x=>typeof x==='bigint'&&x>=0n&&x<=BigInt(Number.MAX_SAFE_INTEGER)?Number(x):null;
    const [n,start,raw]=await liveVaultMapLimited(['0x76671808','0x61a8c8c4','0x1f91f287'],3,k=>optional(addr,k));
    const feed=typeof raw==='bigint'&&raw>0n&&raw<2n**160n?'0x'+raw.toString(16).padStart(40,'0'):null;
    const t=integer(start), result={epoch:integer(n),start_timestamp:t!==null&&t>0&&t<=stamp?t:null,feed,nominal_next_timestamp:null};
    const keys=['requests_start_seconds','requests_every_seconds','requests_count','observed_requests'];
    const values=feed?await liveVaultMapLimited(['0x2eb64ec4','0xa90d67a1','0xfbfa4b7f','0xb8feee64'],3,k=>optional(feed,k)):[];
    keys.forEach((k,i)=>result[k]=integer(values[i]));
    const [a,b,c]=keys.map(k=>result[k]);const duration=a===null||b===null||c===null?null:a+b*c;
    if(result.start_timestamp!==null&&duration!==null&&b>0&&c>0&&duration>0&&duration<=366*86400)result.nominal_next_timestamp=result.start_timestamp+duration;
    return result;
}
// Read the same pinned accumulator identities as Monitor. Keep unavailable inputs unavailable.
function browserVaultAccounting(oc,claims,cash,d,values){
    const [max,rewards,usedWord,liveWord,share]=values;
    if([oc,claims,max,rewards,usedWord,liveWord,share].some(x=>x==null))return {status:'missing_inputs'};
    const signedWord=x=>x>=2n**255n?x-2n**256n:x, used=signedWord(usedWord), live=signedWord(liveWord), one=10n**18n;
    const abs=x=>x<0n?-x:x;
    if(max<=0n||share<=0n||max!==one+rewards||share!==max-(used>0n?used:0n)||abs(oc*max-(max-used)*100n*one)>max)return {status:'formula_mismatch'};
    const unit=x=>x==null?null:(x<0n?'-':'')+liveVaultUnits(abs(x),d);
    // Raw asset units, rounded toward zero at the token's precision.
    const base=claims*max/share, epochNet=-used*claims/share, evolvingNet=-live*claims/share;
    return {status:'formula_matched',capital_basis_units:unit(base),epoch_net_units:unit(epochNet),epoch_accounted_reduction_units:unit(base-claims),cash_minus_capital_units:cash==null?null:unit(cash-base),evolving_coverage_pct:live<=max?Number(max-live)/Number(max)*100:null,evolving_net_units:live<=max?unit(evolvingNet):null,evolving_implied_assets_units:live<=max?unit(base+evolvingNet):null,evolving_minus_cash_units:live<=max&&cash!=null?unit(base+evolvingNet-cash):null,raw:{collateralizationP:String(oc),maxAccPnlPerToken:String(max),accRewardsPerToken:String(rewards),accPnlPerTokenUsed:String(used),accPnlPerToken:String(live),shareToAssetsPrice:String(share)}};
}
const vaultCoverageModes=[['evolving','Evolving coverage'],['current','Cash coverage'],['epoch','Epoch coverage']];
const vaultCoverageHelp={
    evolving:'Evolving coverage = 100 × (1 − accPnlPerToken / maxAccPnlPerToken). Uses the current accumulated PnL and reward-inclusive capital basis. Above 100% indicates accounting surplus; below 100% indicates accounting shortfall. This reproduces the reference Arbitrum USDC OC ratio in the supplied snapshot, but is not a full live mark-to-market of open trades or proof of withdrawable collateral.',
    current:'Cash coverage = 100 × underlying token balance of the vault / convertToAssets(totalSupply()). Compares physical cash with current LP redemption value, which may already reflect epoch losses. Above 100% means cash exceeds those LP claims, not necessarily that the vault has recovered its original capital or that surplus is withdrawable.',
    epoch:'Epoch coverage = collateralizationP() = 100 × (1 − accPnlPerTokenUsed / maxAccPnlPerToken), using the epoch-accounted PnL accumulator and reward-inclusive capital. Changes when the contract updates its epoch accounting and capital basis. This is not the physical cash ratio or a full live mark-to-market.'
};
function vaultCoverageTabs(attribute,selected){
    return `<div class="market-tabs coverage-tabs" role="group" aria-label="Vault coverage basis">${vaultCoverageModes.map(([v,label])=>`<div class="coverage-choice"><button type="button" data-${attribute}="${v}" aria-pressed="${selected===v}">${esc(label)}</button>${info(vaultCoverageHelp[v]).replace('aria-label="Metric explanation"','aria-label="Explanation: '+esc(label)+'"')}</div>`).join('')}</div>`;
}

const vaultBasisLabel=mode=>mode==='evolving'?'Evolving':mode==='epoch'?'Epoch':'Cash';
const vaultRatioFor=(r,mode)=>mode==='evolving'?(r.evolvingRatio??null):mode==='epoch'?r.collateralization_pct:r.cashRatio;
const vaultNetFor=(r,mode)=>mode==='evolving'?(r.evolvingNet??null):mode==='epoch'?r.epochNet:r.net;
const vaultCapitalFor=(r,mode)=>mode==='evolving'?r.capital:mode==='epoch'?(r.capital??r.lp_claims):r.lp_claims;
async function readLiveVaultChain(c,vs,rpc){
    const [id]=liveVaultRPC[c];if(BigInt(await rpc('eth_chainId',[]))!==BigInt(id))throw Error('Wrong network');
    const b=await rpc('eth_getBlockByNumber',['latest',false]);if(!b?.hash||!b.number||!b.timestamp)throw Error('Missing block');
    const read=async(to,data)=>liveVaultWord(await rpc('eth_call',[{to,data},b.number]));
    const optional=async(to,data)=>{try{return await read(to,data);}catch{return null;}};
    const rows=[];
    for(const v of vs){try{
        const addr=addressKey(v.contract);if(!addr)throw Error('Invalid vault address');
        const assetRaw=await read(addr,'0x38d52e0f');if(assetRaw===0n||assetRaw>=2n**160n)throw Error('Invalid collateral address');
        const asset='0x'+assetRaw.toString(16).padStart(40,'0');if(asset!==addressKey(v.asset))throw Error('Collateral differs from snapshot');
        const d=Number(await read(asset,'0x313ce567'));if(!Number.isInteger(d)||d<0||d>36)throw Error('Invalid decimals');
        const [oc,cash,supply,deplete,sd,mint,burn,withdraw]=await liveVaultMapLimited([[addr,'0xc63384ab'],[asset,'0x70a08231'+addr.slice(2).padStart(64,'0')],[addr,'0x18160ddd'],[addr,'0x66d8ecf1'],[addr,'0x313ce567'],[addr,'0x3cc77527'],[addr,'0x75cd9da9'],[addr,'0xd8bdfd48']],3,([to,call])=>optional(to,call));
        const claims=supply==null?null:await optional(addr,'0x07a2d13a'+supply.toString(16).padStart(64,'0'));
        const share=sd!==null&&sd<=36n?await optional(addr,'0x07a2d13a'+(10n**sd).toString(16).padStart(64,'0')):null;
        const epoch=await readLiveEpoch(addr,optional,Number(BigInt(b.timestamp)));
        const accounting=browserVaultAccounting(oc,claims,cash,d,await liveVaultMapLimited(['0xbe216e83','0x7fcff2af','0xddd65e31','0x4ea0ddf7','0xea5f2bba'],3,k=>optional(addr,k)));
        const epochPnl=await optional(addr,'0xfaf33f29');if(epochPnl!==null)accounting.raw={...accounting.raw,currentEpochPositiveOpenPnl:String(epochPnl)};
        rows.push({accounting,vault:v.vault,chain:c,contract:v.contract,unit:vaultCollateralUnit(v),epoch,oc:liveVaultUnits(oc,18),cash:liveVaultUnits(cash,d),claims:liveVaultUnits(claims,d),shareSupply:sd!==null&&sd<=36n?liveVaultUnits(supply,Number(sd)):null,deplete:liveVaultUnits(deplete,d),share:liveVaultUnits(share,d),mint:liveVaultUnits(mint,18),burn:liveVaultUnits(burn,18),withdraw:withdraw?.toString()??null});
    }catch(e){rows.push({vault:v.vault,chain:c,contract:v.contract,error:String(e.message||e)});}}
    const check=await rpc('eth_getBlockByNumber',[b.number,false]);if(check?.hash!==b.hash)throw Error('Block reorganized during reads');
    return {block:Number(BigInt(b.number)),utc:new Date(Number(BigInt(b.timestamp))*1000).toISOString(),rows};
}
// Manual finite-period APY refresh. One historical block search per network,
// with bounded RPC time and identical vault/asset/decimal identities at both endpoints.
let liveYieldSource=null,liveYieldMarks={},liveYieldMessage={},liveYieldBusy=false;
const yieldDays=p=>({'1d':1,'7d':7,'30d':30,'365d':365})[p];
async function historicalYieldBlock(rpc,head,target){
    let lo=0n,hi=BigInt(head.number),best=null;
    while(lo<=hi){const mid=(lo+hi)/2n,b=await rpc('eth_getBlockByNumber',['0x'+mid.toString(16),false]);
        if(!b?.hash||BigInt(b.number)!==mid)throw Error('Historical block unavailable');
        if(Number(BigInt(b.timestamp))<=target){best=b;lo=mid+1n;}else hi=mid-1n;
    }
    if(!best||target-Number(BigInt(best.timestamp))>3600)throw Error('Historical block outside tolerance');
    return best;
}
function browserYieldComparison(old,now,days){
    if(!old||!now||old.identity!==now.identity||!(now.block>old.block))return null;
    const elapsed=(Date.parse(now.utc)-Date.parse(old.utc))/86400000;
    if(!Number.isFinite(elapsed)||elapsed<.5||Math.abs(elapsed-days)>(days===1?.25:1.1)||!(Number(old.share)>0)||!(Number(now.share)>0))return null;
    const ratio=Number(now.share)/Number(old.share),change=100*(ratio-1),apy=100*Math.expm1(Math.log(ratio)*365/elapsed);
    if(!Number.isFinite(apy)||!Number.isFinite(change))return null;
    return {apy_pct:apy,return_pct:change,elapsed_days:elapsed,from_utc:old.utc,to_utc:now.utc,from_block:old.block,to_block:now.block,from_assets_per_share:old.share,to_assets_per_share:now.share,source:'browser_historical_rpc'};
}
async function readYieldMark(rpc,v,b){
    const addr=addressKey(v.contract),asset=addressKey(v.asset);if(!addr||!asset)throw Error('Unknown vault identity');
    const call=async(to,data)=>liveVaultWord(await rpc('eth_call',[{to,data},b.number]));
    const [a,sd,ad]=await Promise.all([call(addr,'0x38d52e0f'),call(addr,'0x313ce567'),call(asset,'0x313ce567')]);
    if(a!==BigInt(asset)||sd!==BigInt(v.share_decimals)||ad!==BigInt(v.asset_decimals)||sd>36n||ad>36n)throw Error('Historical vault identity differs');
    const share=await call(addr,'0x07a2d13a'+(10n**sd).toString(16).padStart(64,'0'));
    return {identity:[addr,asset,sd,ad].join('/'),share:liveVaultUnits(share,Number(ad)),block:Number(BigInt(b.number)),utc:new Date(Number(BigInt(b.timestamp))*1000).toISOString()};
}
async function readLiveYieldChain(c,vs,days,rpc){
    if(BigInt(await rpc('eth_chainId',[]))!==BigInt(liveVaultRPC[c][0]))throw Error('Wrong network');
    const head=await rpc('eth_getBlockByNumber',['latest',false]);if(!head?.hash||!liveVaultBlockFresh(new Date(Number(BigInt(head.timestamp))*1000).toISOString()))throw Error('Stale block');
    const past=await historicalYieldBlock(rpc,head,Number(BigInt(head.timestamp))-days*86400);
    const rows=await liveVaultMapLimited(vs,2,async v=>{try{const [old,now]=await Promise.all([readYieldMark(rpc,v,past),readYieldMark(rpc,v,head)]);return [c+'/'+addressKey(v.contract),browserYieldComparison(old,now,days)];}catch{return [c+'/'+addressKey(v.contract),null];}});
    for(const b of [past,head])if((await rpc('eth_getBlockByNumber',[b.number,false]))?.hash!==b.hash)throw Error('Block changed during read');
    return Object.fromEntries(rows.filter(([,v])=>v));
}
async function refreshVaultYield(){
    const source=data,p=currentRoute()==='overview'?valuationPeriod:yieldPeriod,days=yieldDays(p);if(!source||!days||liveYieldBusy)return;
    const vs=currentRoute()==='vaults'?filtered(source.vaults):arr(source.vaults),chains=[...new Set(vs.map(v=>v.chain))];
    if(liveYieldSource!==source){liveYieldMarks={};liveYieldMessage={};liveYieldSource=source;}
    liveYieldBusy=true;renderPreservingView();
    try{const results=await Promise.all(chains.map(async c=>{try{
        const fallbacks={arbitrum:['https://arbitrum-one-rpc.publicnode.com'],base:['https://base-rpc.publicnode.com'],polygon:['https://polygon.drpc.org'],megaeth:[]};
        const urls=[liveVaultRPC[c][1],...(fallbacks[c]||[])],marks={};
        for(const url of urls){const pending=vs.filter(v=>v.chain===c&&!marks[c+'/'+addressKey(v.contract)]);if(!pending.length)break;
            const deadline=Date.now()+45000;
            const rpc=async(method,params)=>{const remaining=deadline-Date.now();if(remaining<=0)throw Error('APY RPC budget exhausted');const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(Math.min(8000,remaining))});if(!response.ok)throw Error('RPC HTTP '+response.status);const r=await response.json();if(r.error||r.result==null)throw Error('RPC unavailable');return r.result;};
            try{Object.assign(marks,await readLiveYieldChain(c,pending,days,rpc));}catch{/* try next public endpoint */}
        }
        return marks;
    }catch{return {};}}));if(data===source){const fresh=Object.assign({},...results);liveYieldMarks[p]={...liveYieldMarks[p],...fresh};liveYieldMessage[p]=Object.keys(fresh).length+'/'+vs.length+' refreshed · unavailable RPC readings retain published APY';}}
    finally{liveYieldBusy=false;if(data&&liveVaultRoute())renderPreservingView();}
}
// Compact only display; retain numeric sort and exact source text on hover.
function vaultAmount(value,unit='',sign=false){
    const n=num(value);if(n===null)return '—';
    const label=compactAmountLabel(Math.abs(n));
    return `<span class="vault-amount" data-sort-number="${esc(String(n))}" title="${esc(String(value)+(unit?' '+unit:''))}">${n<0?'−':sign&&n>0?'+':''}${esc(label)}${unit?' '+esc(unit):''}</span>`;
}
const rawVaultCapital=(r,mode)=>mode==='current'?r.live?.claims:r.accounting?.capital_basis_units??(mode==='epoch'?r.live?.claims:null);
const rawVaultNet=(r,mode)=>mode==='evolving'?r.accounting?.evolving_net_units:mode==='epoch'?r.accounting?.epoch_net_units??r.epochNet:exactVaultDelta(r.live?.claims,r.live?.cash)?.replace('−','-').replace(/,/g,'').replace(/^\+/,'')??r.net;
function vaultDollar(value){const n=num(value);return n===null?'—':`<span class="vault-amount" data-sort-number="${esc(String(n))}" title="${esc(String(value))+' USD'}">${esc(compact(n))}</span>`;}
async function refreshLiveVaults(){
    if(liveVaultBusy||!data)return;
    const source=data, vs=arr(source.vaults), chains=[...new Set(vs.map(v=>v.chain))], results={};
    liveVaultBusy=true;lastAutomaticLiveVaultAttempt=Date.now();
    if(liveVaultSource!==source){liveVaultResults={};liveVaultSource=source;}
    if(liveVaultRoute())renderPreservingView();
    try{
        await Promise.all([refreshLiveVolume(source),...chains.map(async c=>{try{
            if(!liveVaultRPC[c])throw Error('No public RPC configured');
            // Bound the total time spent on a chain, including repeated optional reads.
            const deadline=Date.now()+45000;
            const rpc=async(method,params)=>{const remaining=deadline-Date.now();if(remaining<=0)throw Error('Chain refresh time budget exhausted');const response=await fetch(liveVaultRPC[c][1],{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(Math.min(10000,remaining))});if(!response.ok)throw Error('RPC HTTP '+response.status);const r=await response.json();if(r.error||r.result==null)throw Error('RPC unavailable');return r.result;};
            const group=await readLiveVaultChain(c,vs.filter(v=>v.chain===c),rpc);
            if(!liveVaultBlockFresh(group.utc))throw Error('RPC returned an old or future block');
            results[c]=group;
        }catch(e){results[c]={error:String(e.message||e)};}})]);
        // Never publish results for a superseded snapshot (or uploaded file).
        if(data===source){liveVaultResults=results;liveVaultSource=source;}
    }finally{
        liveVaultBusy=false;
        if(liveVaultRoute())renderPreservingView();
    }
}
// Keep each vault observation coherent; prefer a newer successful browser read only.
function publishedVaultObservation(v){
    const chainRow=arr(data.chains).find(c=>c.chain===v.chain), block=v.block??chainRow?.block, utc=v.block_utc??chainRow?.utc, hash=v.block_hash??chainRow?.block_hash;
    if(!Number.isSafeInteger(block)||block<0||!hash||!Number.isFinite(Date.parse(utc))||Date.parse(utc)>Date.parse(data.completed_at||data.observed_at)+300000)return null;
    return {group:{block,utc,source:'Hourly snapshot'},row:{vault:v.vault,contract:v.contract,cash:v.cash,claims:v.lp_claims,shareSupply:v.share_supply,oc:v.collateralization_pct,deplete:v.assets_to_deplete_units,share:v.assets_per_share,mint:v.mint_limit_pct,burn:v.losses_burn_pct,withdraw:v.withdraw_epochs,epoch:v.epoch_timing,recentWithdrawals:v.recent_withdrawal_requests,accounting:v.accounting,oc_basis:v.oc_basis}};
}
function liveVaultRows(vaults=filtered(data.vaults),mode='current'){
    return vaults.map(v=>{
        const published=publishedVaultObservation(v), browser=liveVaultSource===data?liveVaultResults[v.chain]:null;
        const br=arr(browser?.rows).find(r=>r.vault===v.vault&&addressKey(r.contract)===addressKey(v.contract));
        const coherentAccounting=br?.accounting?.status==='formula_matched'&&num(br.accounting.evolving_coverage_pct)!==null;
        const retainedAccounting=published?.row.accounting?.status==='formula_matched'&&num(published.row.accounting.evolving_coverage_pct)!==null;
        const incompleteRefresh=mode==='evolving'&&br&&!br.error&&!coherentAccounting&&retainedAccounting;
        const useBrowser=!(mode==='withdrawals'&&published)&&br&&!br.error&&!incompleteRefresh&&liveVaultBlockFresh(browser.utc)&&(!published||Date.parse(browser.utc)>=Date.parse(published.group.utc)&&browser.block>=published.group.block);
        const group=useBrowser?{...browser,source:'Direct RPC'}:published?.group, r=useBrowser?br:published?.row;
        const cash=num(r?.cash), claims=num(r?.claims), oc=num(r?.oc), price=num(v.price_usd);
        const valid=cash!==null&&cash>=0&&claims!==null&&claims>=0;
        const cashRatio=valid&&claims>0?100*cash/claims:null;
        const net=valid?cash-claims:null;
        const accounting=r?.accounting, capital=accounting?.status==='formula_matched'?num(accounting.capital_basis_units):null, epochNet=capital!==null?num(accounting.epoch_net_units):oc!==null&&oc>=0&&claims!==null&&claims>=0?(oc/100-1)*claims:null;
        return {chain:v.chain,vault:v.vault,contract:v.contract,asset:v.asset,asset_symbol:vaultCollateralUnit(v),group,live:r,cash,lp_claims:claims,collateralization_pct:oc,cashRatio,net,epochNet,capital,accounting,evolvingRatio:accounting?.status==='formula_matched'?num(accounting.evolving_coverage_pct):null,evolvingNet:accounting?.status==='formula_matched'?num(accounting.evolving_net_units):null,price:price!==null&&price>0?price:null,price_timestamp:v.price_timestamp,price_source:v.price_source||arr(data.chains).find(c=>c.chain===v.chain)?.price_source,browserError:browser?.error||br?.error||(incompleteRefresh?'RPC accounting incomplete; retained published reading':null)};
    });
}
function liveVaultTotals(rows){
    const mark=(r,x)=>x===null||r.price===null?null:x*r.price;
    const total=k=>rows.length?sum(...rows.map(r=>mark(r,r[k]))):null;
    const cash=total('cash'),claims=total('lp_claims'),epochNet=total('epochNet'),epochBase=rows.length?sum(...rows.map(r=>mark(r,r.capital??r.lp_claims))):null;
    const oc=rows.length?sum(...rows.map(r=>mark(r,r.net===null?null:Math.max(0,r.net)))):null;
    const uc=rows.length?sum(...rows.map(r=>mark(r,r.net===null?null:Math.max(0,-r.net)))):null;
    const evolvingBase=total('capital'),evolvingNet=total('evolvingNet');
    return {cash,claims,oc,uc,contract:epochBase>0&&epochNet!==null?100*(1+epochNet/epochBase):null,evolving:evolvingBase>0&&evolvingNet!==null?100*(1+evolvingNet/evolvingBase):null,cashRatio:claims>0&&cash!==null?100*cash/claims:null};
}
// Aggregate amounts follow the selected denominator and never net one vault's loss against another's surplus.
function vaultSummaryMetrics(rows,mode){
    const t=liveVaultTotals(rows), coverage=r=>vaultRatioFor(r,mode), net=r=>vaultNetFor(r,mode), marked=(r,x)=>num(x)===null||num(r.price)===null||r.price<=0?null:Number(x)*r.price;
    const total=fn=>rows.length?sum(...rows.map(fn)):null;
    return {cash:t.cash,capital:total(r=>marked(r,vaultCapitalFor(r,mode))),ratio:mode==='evolving'?t.evolving:mode==='epoch'?t.contract:t.cashRatio,
        surplus:total(r=>marked(r,net(r)===null?null:Math.max(0,net(r)))),shortfall:total(r=>marked(r,net(r)===null?null:Math.max(0,-net(r)))),
        observed:rows.filter(r=>num(coverage(r))!==null&&coverage(r)>=0).length,under:rows.filter(r=>num(coverage(r))!==null&&coverage(r)>=0&&coverage(r)<100).length,count:rows.length};
}
function vaultSummaryCards(rows,mode){
    const m=vaultSummaryMetrics(rows,mode), basis=vaultBasisLabel(mode), coverage=m.observed+'/'+m.count+' vaults with coverage';
    return kpis(kpi('Physical collateral',usd(m.cash),'Published USD marks'),kpi(mode==='current'?'LP redemption claims':'Reward-inclusive capital basis',usd(m.capital),mode==='epoch'?'Legacy LP basis where necessary':basis+' denominator'),kpi(basis+' coverage',pct(m.ratio),'Capital-weighted · '+coverage),kpi('Collateral surplus',usd(m.surplus),basis+' · not confirmed recoverable'),kpi('Collateral shortfall',usd(m.shortfall),basis+' · not netted against surplus'),kpi('Vaults below 100%',m.observed?m.under+' / '+m.observed:'—',coverage));
}
// Overview always covers all configured vaults, independently of other page filters.
function overviewCoverageRows(mode,rows){
    return rows.map(r=>{
        const ratio=vaultRatioFor(r,mode), net=vaultNetFor(r,mode);
        return {...r,collateralization_pct:ratio!==null&&ratio>=0?ratio:null,coverageNet:net===null||r.price===null?null:net*r.price};
    });
}
// Use the same coherent evolving accounting basis as the Overview vault table.
// A 5 percentage-point buffer is a dashboard watch threshold, not a protocol rule.
function overviewVaultRiskRows(rows,now=Date.now()){
    return overviewCoverageRows('evolving',rows).map(r=>{
        const ratio=r.collateralization_pct, stamp=Date.parse(r.group?.utc);
        const stale=!Number.isFinite(stamp)||!Number.isFinite(now)||stamp>now+300000||now-stamp>PUBLISHED_VAULT_MAX_AGE_MS;
        return {...r,stale,risk:ratio===null?'unavailable':ratio<100?'shortfall':ratio<105?'watch':'normal'};
    }).sort((a,b)=>(a.collateralization_pct??Infinity)-(b.collateralization_pct??Infinity));
}
function overviewVaultRisk(){
    const rows=overviewVaultRiskRows(liveVaultRows(arr(data.vaults),'evolving')), flagged=rows.filter(r=>r.risk==='shortfall'||r.risk==='watch');
    const missing=rows.filter(r=>r.risk==='unavailable'),stale=rows.filter(r=>r.stale&&r.risk!=='unavailable');
    const counts=`${rows.length-missing.length}/${rows.length} observed · ${rows.filter(r=>r.risk==='shortfall').length} below 100% · ${rows.filter(r=>r.risk==='watch').length} within watch band${stale.length?' · '+stale.length+' stale':''}`;
    const cards=flagged.map(r=>{
        const ratio=r.collateralization_pct, short=r.risk==='shortfall',label=short?'Below 100%':'Thin buffer',net=vaultNetFor(r,'evolving'),amount=r.coverageNet===null?'USD unavailable':usd(Math.abs(r.coverageNet));
        return `<div class="vault-risk-item ${short?'vault-risk-shortfall':'vault-risk-watch'}"><div class="vault-risk-heading"><strong>${link(r.contract,chain(r.chain)+' / '+r.vault)}</strong><span>${label}</span></div><div class="vault-risk-value">${fmt(ratio,3)}%</div><div class="vault-risk-track" role="img" aria-label="${esc(fmt(ratio,3)+'% evolving coverage; 100% reference line; scale 0 to 120%')}"><span class="vault-risk-fill" style="width:${Math.min(100,ratio/120*100)}%"></span><span class="vault-risk-threshold"></span></div><div class="vault-risk-detail">${net===null?'Collateral amount unavailable':esc(amount+' collateral '+(short?'shortfall':'surplus')+' · ')+vaultAmount(rawVaultNet(r,'evolving'),r.asset_symbol,true)}</div><small>${esc(r.group?.source||'Observation unavailable')} · ${esc(dt(r.group?.utc))}${r.stale?' · Stale or unverified time':''}</small></div>`;
    }).join('');
    const empty=flagged.length?'':`<p class="sub">${rows.length&&!missing.length&&!stale.length?'No observed vaults below 105%.':'No flagged readings available; coverage or freshness is incomplete.'}</p>`;
    const gaps=missing.length?`<p class="sub">Unavailable: ${esc(missing.map(r=>chain(r.chain)+' / '+r.vault).join(', '))}</p>`:'';
    return panel('Vault risk watch','Current evolving coverage, not cash solvency or proof of ownership. Below 100% indicates a coverage shortfall; 100–<105% is a dashboard watch band. Dashed line = 100%.',`<p class="overview-basis">Current coverage · independent of reporting period · ${esc(counts)}</p><div class="vault-risk-grid">${cards}</div>${empty}${gaps}${withdrawalOverviewIndicator(liveVaultRows(arr(data.vaults),'withdrawals'))}<div class="sub vault-risk-footer">Watch band: 100%–under 105% · Dashed line: 100% · USD marks from snapshot. <a href="#vaults">View vault health →</a></div>`);
}
function overviewVaultCoverage(p=valuationPeriod){
    const mode='evolving';
    const rows=overviewCoverageRows(mode,liveVaultRows(arr(data.vaults),mode)), basis=vaultBasisLabel(mode);
    const stale=rows.filter(r=>r.group&&Date.now()-Date.parse(r.group.utc)>PUBLISHED_VAULT_MAX_AGE_MS).length;
    const observed=rows.filter(r=>r.collateralization_pct!==null).length;
    const tabs=`<p class="sub">${local?'Local snapshot · manual refresh only':autoRefresh?'Direct RPC refresh every 3 minutes while this page is visible':'Automatic refresh paused'} · USD marks from snapshot.</p>`;
    return panel('Vault collateralization','Evolving coverage uses the current PnL accumulator and reward-inclusive capital. Accounting OC is not confirmed recoverable cash.',`<p class="overview-basis">Current vault coverage · Historical APY follows ${esc(overviewPeriodLabel(p))}</p>`+tabs+
        `<p class="sub">${observed} / ${rows.length} vaults with coverage · ${rows.filter(r=>r.group?.source==='Direct RPC').length} direct RPC readings${stale?' · '+stale+' stale vault reading(s)':''}</p>`+
        kpis(kpi('Evolving coverage',pct(vaultSummaryMetrics(rows,mode).ratio),'Capital-weighted'),kpi('Collateral surplus',compact(vaultSummaryMetrics(rows,mode).surplus),'Accounting OC'),kpi('Collateral shortfall',compact(vaultSummaryMetrics(rows,mode).shortfall),'Accounting UC'),kpi('Vaults below 100%',observed?vaultSummaryMetrics(rows,mode).under+' / '+observed:'—'))+
        vaultYieldControls(rows,p,true)+table(['Network / vault','Evolving coverage','Historical APY','OC / UC (token)','OC / UC (USD)'],rows,r=>[link(r.contract,chain(r.chain)+' / '+r.vault),colored(pct(r.collateralization_pct),r.collateralization_pct===null?null:r.collateralization_pct-100),vaultYieldCell(r,p),vaultNetFor(r,mode)===null?'—':`<span class="metric-change${tone(vaultNetFor(r,mode))}">${vaultAmount(rawVaultNet(r,mode),r.asset_symbol,true)}</span>`,`<span class="metric-change${tone(r.coverageNet)}">${vaultDollar(r.coverageNet)}</span>`]));
}
function currentCoverageSeries(row,period=vaultCoveragePeriod,mode="current"){
    const epoch=mode==='epoch', evolving=mode==='evolving', field=evolving?'evolving_coverage_pct':epoch?'epoch_coverage_pct':'current_coverage_pct';
    const key=row.chain+'/'+addressKey(row.contract)+'/'+addressKey(row.asset), marks=new Map();
    const hourly=['24h','7d'].includes(period), cadence=hourly?3600000:86400000;
    const retained=data.aggregates?.vault_coverage_history;
    const source=hourly?arr(retained?.hourly??data.aggregates?.vault_hourly_coverage):arr(retained?.daily??data.aggregates?.daily_history?.stocks);
    const t=Date.parse(row.group?.utc), end=Date.parse(data.completed_at||data.observed_at), latest=Math.max(Number.isFinite(t)?t:0,Number.isFinite(end)?end:0), bucket=Math.floor(latest/cadence)*cadence;
    const count=({'24h':24,'7d':168,'30d':30,'365d':365})[period]||168, cutoff=bucket-(count-1)*cadence;
    for(const entry of source){
        const stamp=Date.parse(hourly?entry.hour:entry.day), point=hourly||retained?entry.vaults?.[key]?.[field]:(epoch||evolving?null:entry.vault_current_coverage?.[key]), v=num(point);
        if(Number.isFinite(stamp)&&stamp>=cutoff&&stamp<=bucket&&v!==null&&v>=0)marks.set(stamp,{day:new Date(stamp).toISOString(),value:v});
    }
    if(Number.isFinite(t)){
        const h=Math.floor(t/cadence)*cadence;
        // Missing latest value must not inherit an older observation from the same bucket.
        if(h>=cutoff&&h<=bucket){const value=evolving?row.evolvingRatio:epoch?row.collateralization_pct:row.cashRatio;if(value===null||value<0)marks.delete(h);else marks.set(h,{day:new Date(h).toISOString(),value});}
    }
    return [...marks.values()].sort((a,b)=>a.day.localeCompare(b.day));
}
function epochRolloverStatus(end,observed,now=Date.now()){
    if(!Number.isSafeInteger(end)||end<=0||end>=4102444800||!Number.isFinite(observed)||!Number.isFinite(now))return 'Unknown';
    if(now-observed>PUBLISHED_VAULT_MAX_AGE_MS)return 'Stale observation';
    if(end*1000<=observed)return 'Estimate passed at observation';
    if(end*1000<=now)return 'Estimate passed; awaiting observation';
    const minutes=Math.ceil((end*1000-now)/60000), days=Math.floor(minutes/1440), hours=Math.floor(minutes%1440/60);
    return (days?days+'d ':'')+(hours?hours+'h ':'')+(minutes%60)+'m';
}
// Display timing evidence only; feed requests are not LP withdrawal requests.
function vaultWithdrawalTiming(row){
    const e=row.live?.epoch||{}, integer=x=>{if(typeof x==='string'&&/^\d+$/.test(x))x=Number(x);return Number.isSafeInteger(x)&&x>=0?x:null;};
    const n=integer(e.epoch),delay=integer(row.live?.withdraw),observed=integer(e.observed_requests), start=integer(e.start_timestamp), offset=integer(e.requests_start_seconds);
    const cutoff=start>0&&offset>0&&offset<=366*86400?start+offset:null;
    const stamp=x=>Number.isSafeInteger(x)&&x>0&&x<4102444800?dt(new Date(x*1000).toISOString()):'Unavailable';
    const target=n!==null&&delay!==null&&Number.isSafeInteger(n+delay)?n+delay:null;
    return {epoch:n,delay,target,phase:observed===null?'Unknown':observed===0?'No feed requests observed':'Feed requests observed',cutoff:stamp(cutoff),next:stamp(e.nominal_next_timestamp),countdown:epochRolloverStatus(e.nominal_next_timestamp,Date.parse(row.group?.utc))};
}
function recentWithdrawalSummary(row){
    const q=row.live?.recentWithdrawals;
    if(q?.status!=='partial_recent_candidates'||!Array.isArray(q.rows)||q.current_epoch!==vaultWithdrawalTiming(row).epoch||q.to_block!==row.group?.block)return null;
    const seen=new Set(), rows=[];
    for(const r of q.rows){
        const epoch=num(r.unlock_epoch),shares=num(r.shares),collateral=num(r.collateral);
        if(!Number.isSafeInteger(epoch)||epoch<q.current_epoch||seen.has(epoch)||shares===null||shares<=0)return null;
        seen.add(epoch);rows.push({epoch,shares,sharesRaw:String(r.shares),collateral:collateral!==null&&collateral>=0?collateral:null,collateralRaw:collateral!==null&&collateral>=0?String(r.collateral):null});
    }
    const collateral=rows.length&&rows.every(r=>r.collateral!==null)?rows.reduce((n,r)=>n+r.collateral,0):null;
    return {rows,collateral:Number.isFinite(collateral)?collateral:null,checked:num(q.checked_keys),failed:num(q.failed_keys),from:q.from_block,to:q.to_block,truncated:q.truncated===true,retained:num(q.retained_candidate_count),scanOk:q.recent_scan_ok,backfillFrom:Number.isSafeInteger(q.backfill_from_block)?q.backfill_from_block:null,backfillTo:Number.isSafeInteger(q.backfill_to_block)?q.backfill_to_block:null};
}
// Extrapolate the observed nominal cadence, never promise an actual unlock.
function withdrawalEpochEstimate(row,epoch){
    const e=row.live?.epoch||{}, current=vaultWithdrawalTiming(row).epoch;
    if(!Number.isSafeInteger(epoch)||current===null||epoch<=current||!Number.isSafeInteger(e.start_timestamp)||!Number.isSafeInteger(e.nominal_next_timestamp))return null;
    const duration=e.nominal_next_timestamp-e.start_timestamp, delta=epoch-current;
    if(duration<=0||duration>366*86400||delta>365)return null;
    const stamp=e.start_timestamp+duration*delta;
    return Number.isSafeInteger(stamp)&&stamp>0&&stamp<4102444800?stamp:null;
}
// State-read coverage is independent of historical event discovery coverage.
function withdrawalStateCoverage(q){
    if(!q||![q.checked,q.failed,q.retained].every(x=>Number.isSafeInteger(x)&&x>=0)||q.checked+q.failed>q.retained)return null;
    return {checked:q.checked,failed:q.failed,unchecked:q.retained-q.checked-q.failed,total:q.retained};
}
function withdrawalStateCoverageBar(q){
    const c=withdrawalStateCoverage(q);if(!c)return '';
    return '<p class="sub">Retained candidate state coverage: '+esc(fmt(c.checked,0))+' / '+esc(fmt(c.total,0))+' successfully checked · '+esc(fmt(c.failed,0))+' failed · '+esc(fmt(c.unchecked,0))+' not checked. Event discovery remains partial.</p>'+(c.total?`<div class="withdrawal-epoch-track" aria-label="Retained candidate state coverage"><div style="width:${100*c.checked/c.total}%"></div></div>`:'');
}
// Only compare observed collateral with the same snapshot price; never imply redemption.
function withdrawalPhaseValue(row,q){
    const p=num(row.price),phase=discoveredWithdrawalByPhase(q,vaultWithdrawalTiming(row).epoch);
    const mark=x=>x!==null&&p!==null&&p>0&&Number.isFinite(x*p)?x*p:null;
    return {current:mark(phase.current),future:mark(phase.future)};
}
function recentWithdrawalEpochBars(row,q,includeEpochRows=true){
    if(!q)return '';
    const scale=Math.max(0,...q.rows.map(r=>r.shares));
    const current=vaultWithdrawalTiming(row).epoch;
    const details=`<p class="sub">Recent blocks ${esc(fmt(q.from,0))}–${esc(fmt(q.to,0))} · ${esc(fmt(q.checked,0))} keys checked · ${esc(fmt(q.failed,0))} failed${q.truncated?' · Candidate limit reached':''}${q.retained!==null?' · '+esc(fmt(q.retained,0))+' retained candidate keys':''}${q.scanOk===false?' · Recent event scan failed':''}. Earlier undiscovered requests may be missing.</p>`;
    const backfill=q.backfillFrom!==null&&q.backfillTo!==null&&q.backfillFrom>=0&&q.backfillTo>=q.backfillFrom&&q.backfillTo<q.from?`<p class="sub">Older event scan: blocks ${esc(fmt(q.backfillFrom,0))}–${esc(fmt(q.backfillTo,0))} · Historical completeness not established.</p>`:'';
    return details+backfill+withdrawalStateCoverageBar(q)+(includeEpochRows?(q.rows.length?'<h4>Discovered requests by unlock epoch</h4>'+q.rows.slice().sort((a,b)=>a.epoch-b.epoch).map(r=>`<div class="withdrawal-epoch-row"><div><strong>Epoch ${esc(fmt(r.epoch,0))}</strong> · ${r.epoch===current?'Current unlock epoch; redemption not verified':'Future unlock epoch'}</div>${withdrawalEpochEstimate(row,r.epoch)!==null?'<p class="sub">Estimated unlock (UTC): '+esc(dt(new Date(withdrawalEpochEstimate(row,r.epoch)*1000).toISOString()))+' · Nominal cadence only</p>':''}${withdrawalEpochEstimate(row,r.epoch+1)!==null?'<p class="sub">Estimated redemption window ends (UTC): '+esc(dt(new Date(withdrawalEpochEstimate(row,r.epoch+1)*1000).toISOString()))+' · Next rollover; not guaranteed</p>':''}<div>${esc(fmt(r.shares,6))} shares · ${esc(r.collateral===null?'Underlying unavailable':fmt(r.collateral,6)+' '+(row.asset_symbol||''))}</div><div class="withdrawal-epoch-track"><div style="width:${scale>0?100*r.shares/scale:0}%"></div></div></div>`).join(''):'<p class="sub">No positive outstanding requests found among checked keys. Full queue unknown.</p>'):'');
}
function discoveredWithdrawalShare(row,q){
    const claims=num(row.lp_claims);
    if(q?.collateral==null||claims===null||claims<=0||q.collateral<0||q.collateral>claims)return null;
    return 100*q.collateral/claims;
}
// Subtotals describe only the checked positive requests, not redeemable balances.
function discoveredWithdrawalByPhase(q,current){
    if(!q||!Number.isSafeInteger(current))return {current:null,future:null};
    const subtotal=rows=>rows.length&&rows.every(r=>r.collateral!==null)?rows.reduce((n,r)=>n+r.collateral,0):null;
    return {current:subtotal(q.rows.filter(r=>r.epoch===current)),future:subtotal(q.rows.filter(r=>r.epoch>current))};
}
function withdrawalReconciliationEvidence(row,q){
    const raw=row.live?.recentWithdrawals;
    if(!q||!raw)return null;
    const active=withdrawalStateCoverage(q),allKnown=!!active&&active.failed===0&&active.unchecked===0;
    const pending=allKnown?(q.rows.length?q.collateral:0):null;
    const redeemable=num(raw.redeemable_collateral),redeemChecks=num(raw.redemption_checked_keys),redeemFailures=num(raw.redemption_failed_keys);
    const currentShares=q.rows.find(r=>r.epoch===vaultWithdrawalTiming(row).epoch)?.collateral;
    const validRedeem=allKnown&&q.truncated===false&&q.scanOk===true&&raw.invalid_logs===0&&raw.redemption_state_complete===true&&Number.isSafeInteger(redeemChecks)&&redeemChecks>=0&&redeemChecks<=q.checked&&redeemFailures===0&&redeemable!==null&&redeemable>=0&&(currentShares==null?(redeemable===0&&!q.rows.some(r=>r.epoch===vaultWithdrawalTiming(row).epoch)):redeemable<=currentShares+Math.max(1e-12,Math.abs(currentShares)*1e-12));
    const pastCount=num(raw.past_candidate_count),pastChecked=num(raw.past_checked_keys),pastFailed=num(raw.past_failed_keys),pastShares=num(raw.past_epoch_remaining_shares);
    const pastValid=Number.isSafeInteger(pastCount)&&pastCount>=0&&pastChecked===pastCount&&pastFailed===0&&pastShares!==null&&pastShares>=0;
    return {allKnown,pending,redeemable:validRedeem?redeemable:null,pastShares:pastValid?pastShares:null,pastChecked,pastCount,pastValid,validRedeem};
}
function withdrawalReconciliationBlocks(row,q){
    const raw=row.live?.recentWithdrawals,e=withdrawalReconciliationEvidence(row,q);
    if(!e)return '';
    const {allKnown,pending,redeemable,pastShares,pastChecked,pastCount,pastValid,validRedeem}=e;
    const native=x=>x===null?'—':fmt(x,4)+' '+(row.asset_symbol||'');
    const mark=x=>x!==null&&num(row.price)>0&&Number.isFinite(x*num(row.price))?usd(x*num(row.price))+' · ':'';
    const from=num(raw.continuous_scan_from_block),allEpochFrom=num(raw.all_epoch_scan_from_block);
    const validFrom=x=>Number.isSafeInteger(x)&&x>=0&&Number.isSafeInteger(q.to)&&x<=q.to;
    const coverage=validFrom(allEpochFrom)?'<p class="sub">All-epoch recorded event scan: blocks '+esc(fmt(allEpochFrom,0))+'–'+esc(fmt(q.to,0))+' · '+(allEpochFrom===0?'Genesis-to-pin interval recorded; ABI and RPC completeness not independently established.':'Earlier history remains unverified.')+'</p>':'<p class="sub">All-epoch discovery coverage unavailable · Earlier epoch-filtered scans do not establish expired-request completeness.</p>';
    if(!('redemption_checked_keys' in raw)&&!('past_candidate_count' in raw)&&from===null&&allEpochFrom===null)return '';
    return kpis(kpi('All retained pending capital',native(pending),mark(pending)+(allKnown?'All known active keys checked · Discovery may be incomplete':'Incomplete state checks')),kpi('Current redemption limits',native(validRedeem?redeemable:null),validRedeem?mark(redeemable)+'Sum of checked owner maxRedeem limits · Discovery may be incomplete · Not simultaneous liquidity':'Awaiting complete retained state and redemption checks'),kpi('Past-epoch residual shares',pastValid?fmt(pastShares,4):'—','Not pending capital · '+fmt(pastChecked,0)+' / '+fmt(pastCount,0)+' retained keys checked · Discovery may be incomplete'))+(validFrom(from)?'<p class="sub">Recorded contiguous event scan: blocks '+esc(fmt(from,0))+'–'+esc(fmt(q.to,0))+' · Deployment-to-pin completeness not established.</p>':'')+coverage;
}
// A withdrawal observation is a pinned, partial discovery result, not a complete queue.
// Value only observed positive request rows with their own snapshot collateral marks.
function withdrawalMonitorModel(rows,now=Date.now()){
    const vaults=rows.map(row=>{
        const timing=vaultWithdrawalTiming(row),q=recentWithdrawalSummary(row),evidence=withdrawalReconciliationEvidence(row,q),stamp=Date.parse(row.group?.utc),
            stale=!Number.isFinite(stamp)||!Number.isFinite(now)||stamp>now+300000||now-stamp>PUBLISHED_VAULT_MAX_AGE_MS;
        return {row,timing,q,evidence,stale};
    });
    const schedule=vaults.flatMap(v=>arr(v.q?.rows).map(r=>{
        const price=num(v.row.price),marked=r.collateral!==null&&price!==null&&price>0?r.collateral*price:null;
        return {...r,row:v.row,stale:v.stale,current:r.epoch===v.timing.epoch,unlock:withdrawalEpochEstimate(v.row,r.epoch),windowEnd:withdrawalEpochEstimate(v.row,r.epoch+1),usd:Number.isFinite(marked)?marked:null};
    })).sort((a,b)=>Number(b.current)-Number(a.current)||(a.unlock??Infinity)-(b.unlock??Infinity)||(b.usd??-1)-(a.usd??-1));
    const priced=schedule.filter(r=>r.usd!==null),total=priced.reduce((n,r)=>n+r.usd,0);
    return {vaults,schedule,priced:priced.length,usd:priced.length&&Number.isFinite(total)?total:null,withRequests:vaults.filter(v=>v.q?.rows.length).length,observed:vaults.filter(v=>v.q).length,stale:vaults.filter(v=>v.q&&v.stale).length};
}
function withdrawalOverviewIndicator(rows){
    const m=withdrawalMonitorModel(rows),value=m.usd===null?'—':compact(m.usd);
    return `<div class="withdrawal-overview"><strong>Discovered LP withdrawals: ${esc(value)}</strong><span>${esc(m.withRequests+' / '+m.vaults.length+' vaults with requests · '+m.priced+'/'+m.schedule.length+' epoch groups priced · Full queues unverified'+(m.stale?' · '+m.stale+' stale queue observations':''))}</span><a href="#vaults/locks">Withdrawal schedule →</a></div>`;
}
function vaultWithdrawalTimingPanel(rows){
    const m=withdrawalMonitorModel(rows),n=m.vaults.length,stamp=x=>x===null?'—':dt(new Date(x*1000).toISOString()), dateCell=x=>x===null?'—':`<span data-sort-number="${x}">${esc(stamp(x))}</span>`;
    const name=r=>link(r.contract,chain(r.chain)+' / '+r.vault),amount=(v,unit)=>vaultAmount(v,unit),noData='<p class="empty">'+(m.observed?'No positive outstanding requests found among checked keys.':'No coherent indexed queue observations available.')+' Full queue unknown.</p>';
    const summary=kpis(kpi('Discovered pending withdrawals',compact(m.usd),m.priced+'/'+m.schedule.length+' epoch groups priced · Partial observation'),kpi('Vaults with discovered requests',n?m.withRequests+' / '+n:'—','Positive retained requests only'),kpi('Queue observations',n?m.observed+' / '+n:'—',m.stale?m.stale+' stale · Discovery incomplete':'Matching snapshot block and epoch'),kpi('Complete queue coverage',n?'0 / '+n:'—','Full queue not indexed'));
    const schedule='<h3>Discovered withdrawal schedule</h3>'+(m.schedule.length?table(['Vault','Status','Unlock epoch','Collateral','USD · snapshot mark','Estimated unlock (UTC)','Window end (UTC)'],m.schedule,r=>[name(r.row)+(r.stale?' <small>Stale</small>':''),r.current?'Current unlock epoch; redemption not verified':'Future unlock epoch',fmt(r.epoch,0),amount(r.collateralRaw,r.row.asset_symbol),vaultDollar(r.usd),r.current?'Current epoch':dateCell(r.unlock),dateCell(r.windowEnd)]):noData);
    const current=m.vaults.filter(v=>v.evidence&&(v.evidence.redeemable>0||v.evidence.pastShares>0||v.q.rows.some(r=>r.epoch===v.timing.epoch)));
    const redemptions='<h3>Redemption limits &amp; past-epoch residuals</h3><p class="sub">Limits are sums of checked owner maxRedeem values, not simultaneous liquidity. Past-epoch residual shares are not pending capital. Discovery remains partial.</p>'+(current.length?table(['Vault','Current redemption limit','Past-epoch residual shares'],current,v=>[name(v.row),amount(v.evidence.redeemable,v.row.asset_symbol),amount(v.evidence.pastShares,'shares')]):'<p class="sub">No positive redemption limits or residuals displayed. Unchecked or undiscovered requests may exist.</p>');
    const epochs='<h3>Vault epoch status</h3>'+table(['Vault','Current epoch','Delay (epochs)','Estimated next rollover (UTC)','New request unlock epoch','Discovered share of LP claims','Queue evidence'],m.vaults,v=>[name(v.row),fmt(v.timing.epoch,0),fmt(v.timing.delay,0),esc(v.timing.next),fmt(v.timing.target,0),pct(discoveredWithdrawalShare(v.row,v.q)),v.q?(v.stale?'Stale · ':'')+(v.q.rows.length?'Requests discovered':'None discovered'):'Unavailable']);
    const diagnostics=m.vaults.map(v=>{
        const {row:r,timing:t,q}=v,e=r.live?.epoch||{},started=Number.isSafeInteger(e.start_timestamp)&&e.start_timestamp>0&&e.start_timestamp<4102444800?stamp(e.start_timestamp):'Unavailable',feed=e.observed_requests==null||e.requests_count==null?'Unknown':fmt(e.observed_requests,0)+' / '+fmt(e.requests_count,0);
        return `<details class="withdrawal-vault-detail"><summary>${esc(chain(r.chain)+' / '+r.vault)} · ${q?(q.rows.length?q.rows.length+' unlock epoch group(s)':'No positive requests discovered'):'Queue evidence unavailable'}</summary><p class="sub">Nominal request phase end: ${esc(t.cutoff)} · Estimated next epoch: ${esc(t.next)} · ${esc(t.countdown)} · ${esc(t.phase)} · Feed requests: ${esc(feed)} · Epoch started (UTC): ${esc(started)} · Observation: ${esc(dt(r.group?.utc))} · ${esc(r.group?.source||'Source unavailable')}</p>${withdrawalReconciliationBlocks(r,q)}${recentWithdrawalEpochBars(r,q,false)}${q?table(['Unlock epoch','Requested shares','Discovered collateral'],q.rows,rq=>[fmt(rq.epoch,0),amount(rq.sharesRaw,'shares'),amount(rq.collateralRaw,r.asset_symbol)]):'<p class="sub">No coherent indexed queue observation available.</p>'}</details>`;
    }).join('');
    return panel('Vault withdrawal monitor','Discovered requests use coherent hourly snapshots; browser refreshes do not index queues. Estimates are nominal, not guaranteed redemption dates. Full queue coverage is unverified.',`<div class="withdrawal-monitor"><p class="overview-basis">Current retained observations · independent of reporting period · UTC</p>${summary}${schedule}<p class="sub">Amounts are discovered requests, not full queue totals. Unlock and window-end estimates depend on actual epoch progression.</p>${redemptions}${epochs}${researchDetails('vaults/withdrawal-evidence','Indexing and verification details ('+n+' vaults)',diagnostics||'<p class="empty">No vault observations available.</p>')}</div>`);
}
function vaultEpochPanel(rows){
    const stamp=x=>Number.isSafeInteger(x)&&x>0&&x<4102444800?dt(new Date(x*1000).toISOString()):'Unknown';
    return panel('Epoch schedule','Actual epoch number and start are read on-chain. Nominal rollover = epoch start + request start delay + request interval × request count. Actual rollover requires a subsequent on-chain update and can differ.',table(['Vault','Current epoch','Started (UTC)','Estimated next epoch (UTC)','Time to estimate','Feed requests observed','Observation'],rows,r=>{
        const e=r.live?.epoch||{}, end=e.nominal_next_timestamp, when=Date.parse(r.group?.utc);
        return [vaultLink(r),fmt(e.epoch,0),esc(stamp(e.start_timestamp)),esc(stamp(end)),esc(epochRolloverStatus(end,when)),e.observed_requests==null||e.requests_count==null?'Unknown':fmt(e.observed_requests,0)+' / '+fmt(e.requests_count,0),esc(dt(r.group?.utc))];
    }));
}
function observedEpochHistoryPanel(){
    const v=selectedHistoryVault(liveVaultRows());if(!v)return '';
    const key=v.chain+'/'+addressKey(v.contract)+'/'+addressKey(v.asset), entry=data.aggregates?.vault_coverage_history?.epoch_history?.[key], rows=arr(entry?.rows).slice().reverse();
    const duration=x=>{if(!Number.isSafeInteger(x)||x<=0)return 'Unknown';const d=Math.floor(x/86400),h=Math.floor(x%86400/3600),m=Math.floor(x%3600/60);return (d?d+'d ':'')+(h?h+'h ':'')+m+'m';};
    const stamp=x=>Number.isSafeInteger(x)&&x>0&&x<4102444800?dt(new Date(x*1000).toISOString()):'Unknown';
    const history=entry?`<p class="sub">${esc(chain(v.chain)+' · '+v.vault)} · ${fmt(entry.observed_epochs,0)} observed epochs · latest ${rows.length} shown.</p>`+table(['Epoch','Actual start (UTC)','Observed duration','First seen (UTC)','Last seen (UTC)'],rows,r=>[fmt(r.epoch,0),r.conflicting_start?'Conflicting observations':esc(stamp(r.start_timestamp)),esc(duration(r.duration_seconds)),esc(dt(r.first_observed_utc)),esc(dt(r.last_observed_utc))]):'<p class="empty">No retained epoch starts for this vault yet.</p>';
    // Older name-keyed epoch history is retained separately, not merged into contract-keyed charts.
    const earliest=Math.min(...arr(data.aggregates?.vault_coverage_history?.daily).filter(r=>num(r.vaults?.[key]?.epoch_coverage_pct)!==null).map(r=>Date.parse(r.day)).filter(Number.isFinite));
    const legacy=stockRows().filter(r=>Date.parse(r.day)<earliest&&num(r.vault_oc?.[v.chain+'/'+v.vault])!==null);
    return '<details class="holdings-detail" data-pref="vaults/observed-epochs"><summary>Observed epoch rollover history (selected vault)</summary>'+history+'<p class="sub">Durations require consecutive, consistent observed epoch starts. Historical observations are not revalidated on every run.</p></details>'+(legacy.length?'<details class="holdings-detail" data-pref="vaults/legacy-epoch-history"><summary>Earlier epoch coverage (legacy daily observations)</summary><p class="sub">Older records are keyed by network and vault name, not contract identity.</p>'+chart(chain(v.chain)+' / '+v.vault+' earlier epoch coverage',legacy,r=>r.vault_oc?.[v.chain+'/'+v.vault],pct,'linear')+'</details>':'');
}
function selectedHistoryVault(rows){return rows.find(r=>r.chain+'/'+r.contract===vaultHistoryChoice)||rows[0];}
// Redemption claims are current share-converted assets, not historical deposits.
function vaultStakeBlocks(rows){
    const valid=x=>num(x)!==null&&num(x)>=0?num(x):null;
    const units=(x,s)=>valid(x)===null?'—':fmt(x,4)+' '+s;
    const marked=(x,p)=>valid(x)===null||num(p)===null||num(p)<=0?null:Number(x)*Number(p);
    return panel('Staked vault capital','Current LP redemption claims and physical collateral are separate. Claims include share-value changes; original deposited principal is not measured.',rows.map(r=>{
        const claim=valid(r.lp_claims),cash=valid(r.cash),share=valid(r.live?.shareSupply);
        return '<h3>'+esc(chain(r.chain)+' · '+r.vault)+'</h3>'+kpis(kpi('LP collateral claims',units(claim,r.asset_symbol),compact(marked(claim,r.price))),kpi('Physical collateral',units(cash,r.asset_symbol),compact(marked(cash,r.price))),kpi('Share-token supply',units(share,r.vault),'Outstanding shares'),kpi('Assets per share',units(r.live?.share,r.asset_symbol),r.group?dt(r.group.utc):'Observation unavailable'));
    }).join('')||'<p class="empty">No vault observations available.</p>');
}
// Use only native collateral readings tied to the same vault, asset, decimals and pinned block.
let vaultCapitalPeriod='30d';
function vaultCapitalSeries(v,period,history,end){
    const contract=addressKey(v?.contract),asset=addressKey(v?.asset),now=Date.parse(end),hourly=period==='24h',step=hourly?3600000:86400000;
    if(!contract||!asset||!v.chain||!Number.isInteger(v.asset_decimals)||v.asset_decimals<0||!Number.isFinite(now))return [];
    const key=v.chain+'/'+contract+'/'+asset,last=Math.floor(now/step)*step,count=({'24h':24,'7d':7,'30d':30,'365d':365})[period],first=count?last-(count-1)*step:-Infinity;
    const marks=new Map(),conflicts=new Set(),amount=x=>typeof x==='boolean'||num(x)===null||num(x)<0?null:num(x);
    function add(label,m){
        const bucket=Date.parse(label),stamp=Date.parse(m?.block_utc);
        if(typeof label!=='string'||(!hourly&&!/^\d{4}-\d{2}-\d{2}$/.test(label))||!Number.isFinite(bucket)||bucket%step!==0||bucket<first||bucket>last||!Number.isFinite(stamp)||stamp>now||Math.floor(stamp/step)*step!==bucket||m?.asset_decimals!==v.asset_decimals||!Number.isSafeInteger(m.block)||m.block<0||!/^0x[0-9a-f]{64}$/i.test(m.block_hash||''))return;
        const row={day:new Date(bucket).toISOString(),stamp,block:m.block,hash:m.block_hash.toLowerCase(),claims:amount(m.lp_claims_units),cash:amount(m.cash_units)};
        const prev=marks.get(bucket);
        if(!prev||stamp>prev.stamp){if(!prev||row.block>=prev.block){marks.set(bucket,row);conflicts.delete(bucket);}else conflicts.add(bucket);}
        else if(stamp===prev.stamp){
            if(prev.block!==row.block||prev.hash!==row.hash||['claims','cash'].some(k=>prev[k]!==null&&row[k]!==null&&prev[k]!==row[k]))conflicts.add(bucket);
            else for(const k of ['claims','cash'])if(prev[k]===null)prev[k]=row[k];
        }
        else if(row.block>prev.block)conflicts.add(bucket);
    }
    for(const entry of arr(hourly?history?.hourly:history?.daily))add(hourly?entry.hour:entry.day,entry.vaults?.[key]);
    // Current publication may supply the newest pinned mark; never use a browser refresh as retained history.
    if(typeof v.block_utc==='string'){const stamp=Date.parse(v.block_utc);if(Number.isFinite(stamp)){const date=new Date(Math.floor(stamp/step)*step).toISOString();add(hourly?date:date.slice(0,10),{...v,lp_claims_units:v.lp_claims,cash_units:v.cash});}}
    return [...marks.entries()].filter(([k])=>!conflicts.has(k)).sort((a,b)=>a[0]-b[0]).map(([,r])=>({day:r.day,claims:r.claims,cash:r.cash}));
}
function vaultCapitalHistoryPanel(vaults,includeCash=false){
    const period=vaultCapitalPeriod,cadence=period==='24h'?3600000:86400000,history=a().vault_coverage_history,end=data.completed_at||data.observed_at;
    const graphs=(field,label)=>'<div class="chart-grid-layout">'+vaults.map(v=>{
        const series=vaultCapitalSeries(v,period,history,end),unit=x=>fmt(x,2)+' '+(v.asset_symbol||'collateral units');
        return chart(chain(v.chain)+' / '+v.vault+' · '+label,series,field,unit,null,cadence);
    }).join('')+'</div>';
    return panel('Staked vault capital history','Underlying collateral in native token units (LP redemption claims). Each vault has its own linear axis. Claims change with share value and capital flows; they are not original deposits. Missing readings remain gaps.',selector('vaultCapitalPeriod',[['24h','24 hours · hourly'],['7d','7 days · daily'],['30d','30 days · daily'],['365d','1 year · daily'],['all','Available history · daily']],period)+(vaults.length?graphs('claims','Staked collateral'):'<p class="empty">No vaults in selected network.</p>')+(includeCash&&vaults.length?'<h3>Physical backing history</h3>'+graphs('cash','Physical collateral'):''));
}
function liveVaultPanel(view='all'){
    const rows=liveVaultRows(filtered(data.vaults),vaultCoverageMode), historyVault=selectedHistoryVault(rows), basis=vaultBasisLabel(vaultCoverageMode), coverage=r=>{const x=vaultRatioFor(r,vaultCoverageMode);return x!==null&&x>=0?x:null;}, net=r=>vaultNetFor(r,vaultCoverageMode), amount=(r,k)=>vaultAmount(r.live?.[k],r.asset_symbol);
    const ratio=x=>x===null?'Unknown':colored(pct(x),x-100);
    const observed=r=>r.group?esc(r.group.source)+' · '+esc(r.group.block)+'<br>'+esc(dt(r.group.utc))+(Date.now()-Date.parse(r.group.utc)>PUBLISHED_VAULT_MAX_AGE_MS?'<br><small>Stale reading</small>':'')+(r.browserError&&r.group.source!=='Direct RPC'?'<br><small>RPC refresh incomplete; published reading retained</small>':''):r.browserError?esc(r.browserError):'Unavailable';
    const groups=[...new Set(rows.map(r=>r.chain))].map(c=>({chain:c,rows:rows.filter(r=>r.chain===c)}));
    if(groups.length>1)groups.push({chain:'Selected chain sum',rows});
    const readings=panel('Vault health','Evolving = 100 × (1 − current accumulated PnL per token / reward-inclusive value per token). Cash = actual token balance / current LP claims. Epoch = contract collateralizationP. Accounting OC is not cash or full mark-to-market solvency.',
        `<p class="sub" role="status">${liveVaultBusy?'Reading contracts; latest published values remain visible.':'Latest published contract readings load immediately.'} ${local?'Local file; use manual RPC refresh for newer readings.':autoRefresh?'Direct RPC refresh every 3 minutes while this page is visible; hourly snapshots update when published.':'Automatic snapshot updates paused.'} USD values use published collateral prices (${esc(dt(data.observed_at))}).</p>`+
        vaultCoverageTabs('vault-coverage',vaultCoverageMode)+vaultSummaryCards(rows,vaultCoverageMode)+
        vaultYieldControls(rows)+table(['Network / vault',basis+' coverage','Historical APY',vaultCoverageMode==='current'?'LP claims':'Capital basis',basis+' OC / UC','Collateral balance','Source / block / UTC'],rows,r=>[link(r.contract,chain(r.chain)+' / '+r.vault),ratio(coverage(r)),vaultYieldCell(r),vaultCapitalFor(r,vaultCoverageMode)===null?'—':vaultAmount(rawVaultCapital(r,vaultCoverageMode),r.asset_symbol),net(r)===null?'—':`<span class="metric-change${tone(net(r))}">${vaultAmount(rawVaultNet(r,vaultCoverageMode),r.asset_symbol,true)}</span>`,amount(r,'cash'),observed(r)])+vaultPriceDetails(rows));
    const accountingPanel=panel('Vault accounting reconciliation','Reward-inclusive capital and evolving PnL are shown only when the on-chain share-price and epoch-ratio identities match. The evolving accumulator is not a fresh mark of all open positions. Cash remains a separate observation.',table(['Network / vault','Cash coverage','Epoch coverage','Evolving coverage','Capital basis','Epoch reduction','Epoch net OC / UC','Evolving net OC / UC','Evolving implied assets minus cash','Formula check'],rows,r=>{const q=r.accounting||{},f=k=>num(q[k])===null?'—':vaultAmount(q[k],r.asset_symbol);return [link(r.contract,chain(r.chain)+' / '+r.vault),ratio(r.cashRatio),ratio(r.collateralization_pct),ratio(r.evolvingRatio??null),f('capital_basis_units'),f('epoch_accounted_reduction_units'),f('epoch_net_units'),f('evolving_net_units'),f('evolving_minus_cash_units'),esc(({formula_matched:'Matched',formula_mismatch:'Mismatch',missing_inputs:'Missing inputs'})[q.status]||'New Monitor reading required')];})+`<details class="holdings-detail"><summary>Raw contract accounting readings</summary>${table(['Network / vault','Getter','Raw ABI value'],rows.flatMap(r=>Object.entries(r.accounting?.raw||{}).map(([k,v])=>({r,k,v}))),x=>[esc(chain(x.r.chain)+' · '+x.r.vault),esc(x.k),esc(x.v??'—')])}<p class="sub">Signed accumulators and liability fields are retained with their ABI signs; raw values are not automatically treated as available collateral.</p></details>`);
    const aggregate=panel(basis+' aggregate coverage','Cash is claim-weighted; evolving accounting uses validated reward-inclusive capital. Epoch uses validated capital where available, otherwise the legacy LP-claims approximation. Missing inputs suppress totals; USD marks are published.',table(['Chain','Vaults read','Balance · USD',vaultCoverageMode==='current'?'LP claims · USD':'Capital basis · USD',basis+' coverage','Surplus · USD','Shortfall · USD'],groups,g=>{const t=liveVaultTotals(g.rows), total=f=>sum(...g.rows.map(r=>net(r)===null||r.price===null?null:f(net(r))*r.price));return [esc(chain(g.chain)),g.rows.filter(r=>coverage(r)!==null).length+' / '+g.rows.length,usd(t.cash),usd(sum(...g.rows.map(r=>vaultCapitalFor(r,vaultCoverageMode)===null||r.price===null?null:vaultCapitalFor(r,vaultCoverageMode)*r.price))),ratio(vaultCoverageMode==='evolving'?t.evolving:vaultCoverageMode==='epoch'?t.contract:t.cashRatio),usd(total(x=>Math.max(0,x))),usd(total(x=>Math.max(0,-x)))];}));
    const byVault=panel(basis+' coverage by vault','Selected coverage basis at the latest observed block.',collateralBars(rows.map(r=>({...r,collateralization_pct:coverage(r)}))));
    const historyPanel=panel('Coverage history','Daily or hourly retained observations. All three coverage definitions use linear axes. Zoomed axes show small changes; their ranges may differ. The dashed line marks 100% when visible.',selector('vaultCoveragePeriod',[['24h','24 hours · hourly'],['7d','7 days · hourly'],['30d','30 days · daily'],['365d','1 year · daily']],vaultCoveragePeriod)+selector('vaultCoverageAxis',[['focus','Zoom to observations'],['full','From zero']],vaultCoverageAxis)+selector('vaultHistoryChoice',rows.map(r=>[r.chain+'/'+r.contract,chain(r.chain)+' · '+r.vault]),historyVault?historyVault.chain+'/'+historyVault.contract:'')+(historyVault?chartGroup(...['evolving','current','epoch'].map((m,i)=>chart(['Evolving coverage history','Cash coverage history','Epoch coverage history'][i]+' · '+chain(historyVault.chain)+' / '+historyVault.vault,currentCoverageSeries(historyVault,vaultCoveragePeriod,m),'value',pct,vaultCoverageAxis==='full'?'linear':'coverage-focus',['24h','7d'].includes(vaultCoveragePeriod)?3600000:86400000))):'<p class="empty">No vault observations available.</p>'));
    const controls=panel('Mint & burn controls','Read at the same pinned block as the balances.',table(['Vault','Assets/share','Mint limit','Loss-burn','Contract'],rows,r=>[vaultLink(r),amount(r,'share'),pct(r.live?.mint),pct(r.live?.burn),link(r.contract)]));
    const surplus=panel(basis+' collateral surplus / shortfall','Cash uses LP claims; evolving uses validated reward-inclusive capital; epoch uses validated capital where available, otherwise a legacy approximation. Accounting OC is not confirmed recoverable assets.',table(['Vault','Surplus','Shortfall','Surplus · USD','Shortfall · USD'],rows,r=>{const n=net(r),o=n===null?null:Math.max(0,n),u=n===null?null:Math.max(0,-n);return [vaultLink(r),o===null?'Unknown':fmt(o,6)+' '+esc(r.asset_symbol),u===null?'Unknown':fmt(u,6)+' '+esc(r.asset_symbol),usd(o===null||r.price===null?null:o*r.price),usd(u===null||r.price===null?null:u*r.price)];}));
    if(view==='overview')return readings+byVault+vaultCapitalHistoryPanel(filtered(data.vaults));
    if(view==='accounting')return vaultCoverageTabs('vault-coverage',vaultCoverageMode)+aggregate+surplus+accountingPanel;
    if(view==='capital')return vaultCapitalHistoryPanel(filtered(data.vaults),true)+vaultStakeBlocks(rows);
    if(view==='history')return historyPanel+observedEpochHistoryPanel();
    if(view==='controls')return controls;
    return readings+aggregate+byVault+accountingPanel+historyPanel+controls+surplus+vaultEpochPanel(rows);
}
async function refreshVaultCoverageAndYield(){
    if(liveVaultBusy||liveYieldBusy||!data)return;
    await Promise.allSettled([refreshLiveVaults(),refreshVaultYield()]);
}
document.addEventListener('click',e=>{if(e.target.closest?.('#refreshLiveVaults'))void refreshVaultCoverageAndYield();});

function vaultShareSeries(vault,period='30d',daily=a().vault_coverage_history?.daily,end=data.completed_at||data.observed_at){
    const contract=addressKey(vault.contract),asset=addressKey(vault.asset),last=Date.parse(end),days=({'7d':7,'30d':30,'365d':365})[period]||30;
    if(!contract||!asset||!Number.isFinite(last)||!Number.isInteger(vault.share_decimals)||!Number.isInteger(vault.asset_decimals))return [];
    const key=vault.chain+'/'+contract+'/'+asset,bucket=Math.floor(last/86400000)*86400000,first=bucket-(days-1)*86400000,rows=new Map();
    for(const entry of arr(daily)){
        const stamp=Date.parse(entry.day),mark=entry.vaults?.[key],value=num(mark?.assets_per_share);
        if(!/^\d{4}-\d{2}-\d{2}$/.test(entry.day)||!Number.isFinite(stamp)||stamp<first||stamp>bucket||mark?.share_decimals!==vault.share_decimals||mark?.asset_decimals!==vault.asset_decimals||value===null||value<=0)continue;
        rows.set(entry.day,{day:entry.day,share:value,return_pct:num(mark.daily_share_return_pct)});
    }
    return [...rows.values()].sort((x,y)=>x.day.localeCompare(y.day));
}
// Use the original pinned block hour, not the collection or publication hour.
function vaultHourlyShareSeries(vault,period='24h',hourly=a().vault_coverage_history?.hourly,end=data.completed_at||data.observed_at){
    const contract=addressKey(vault.contract),asset=addressKey(vault.asset),last=Date.parse(end),step=3600000,hours=period==='7d-hourly'?168:24;
    if(!contract||!asset||!Number.isFinite(last)||!Number.isInteger(vault.share_decimals)||!Number.isInteger(vault.asset_decimals))return [];
    const key=vault.chain+'/'+contract+'/'+asset,bucket=Math.floor(last/step)*step,first=bucket-(hours-1)*step,rows=new Map(),conflicts=new Set();
    for(const entry of arr(hourly)){
        const stamp=Date.parse(entry.hour),mark=entry.vaults?.[key],pin=Date.parse(mark?.block_utc),value=num(mark?.assets_per_share);
        if(!Number.isFinite(stamp)||stamp%step!==0||stamp<first||stamp>bucket||!Number.isFinite(pin)||pin>last||Math.floor(pin/step)*step!==stamp||mark?.share_decimals!==vault.share_decimals||mark?.asset_decimals!==vault.asset_decimals||value===null||value<=0||!Number.isSafeInteger(mark.block)||mark.block<0||!/^0x[0-9a-f]{64}$/i.test(mark.block_hash||''))continue;
        const row={day:new Date(stamp).toISOString(),stamp,pin,block:mark.block,hash:mark.block_hash.toLowerCase(),share:value,return_pct:null};
        const prev=rows.get(stamp);
        if(prev&&(prev.block!==row.block||prev.hash!==row.hash||prev.share!==row.share||prev.pin!==row.pin)){conflicts.add(stamp);continue;}
        rows.set(stamp,row);
    }
    const sorted=[...rows.values()].filter(r=>!conflicts.has(r.stamp)).sort((x,y)=>x.stamp-y.stamp);
    return sorted.map((r,i)=>{const prev=sorted[i-1],elapsed=prev?r.pin-prev.pin:0;return {day:r.day,share:r.share,return_pct:prev&&r.stamp-prev.stamp===step&&r.block>prev.block&&elapsed>=step/2&&elapsed<=step*1.5?(r.share/prev.share-1)*100:null};});
}
function vaultShareHistoryPanel(){
    const rows=filtered(data.vaults).filter(v=>addressKey(v.contract)&&addressKey(v.asset)),key=v=>v.chain+'/'+addressKey(v.contract)+'/'+addressKey(v.asset),selected=rows.find(v=>key(v)===vaultShareChoice)||rows[0];
    const hourly=['24h','7d-hourly'].includes(vaultSharePeriod),cadence=hourly?3600000:86400000,interval=hourly?'hourly':'daily',expected=({'24h':24,'7d-hourly':168,'7d':7,'30d':30,'365d':365})[vaultSharePeriod]||30;
    const controls=selector('vaultSharePeriod',[['24h','24 hours · hourly'],['7d-hourly','7 days · hourly'],['7d','7 days · daily'],['30d','30 days · daily'],['365d','1 year · daily']],vaultSharePeriod)+selector('vaultShareChoice',rows.map(v=>[key(v),chain(v.chain)+' · '+v.vault]),selected?key(selected):'');
    const series=selected?(hourly?vaultHourlyShareSeries(selected,vaultSharePeriod):vaultShareSeries(selected,vaultSharePeriod)):[],label=selected?vaultDisplayName(selected):'';
    const recovery=a().vault_coverage_history?.share_backfill;
    const coverage=selected?`<p class="sub">${series.length} / ${expected} ${interval} observations · ${series.filter(r=>r.return_pct!==null).length} comparable ${interval} returns. ${hourly?'Includes current observed UTC hour. ':''}Missing observations are not estimated.</p>`:'';
    const archive=recovery?`<p class="sub">Archive recovery: ${fmt(recovery.retained_archive_marks,0)} retained vault-day marks · ${fmt(recovery.recovered_days,0)} days recovered this run · ${fmt(recovery.candidate_days,0)} candidate days · ${arr(recovery.failed_sources).length} failed sources.</p>`:'';
    return panel('Historical vault share performance','Underlying tokens per share, not USD profitability or fee-only income. '+(hourly?'Hourly returns compare adjacent pinned hours with matching token units and 30–90 minutes elapsed; not annualized.':'Daily returns compare consecutive dates with matching token units and 18–30 hours between pinned observations.'),controls+coverage+archive+(series.length?chartGroup(chart(label+' assets per share',series,'share',v=>fmt(v,9),null,cadence),chart(label+' '+interval+' share return',series,'return_pct',v=>fmt(v,6)+'%',null,cadence)):'<p class="empty">No comparable share-price history yet. Requires retained Monitor observations.</p>'));
}
let vaultView='overview';
const vaultViews=[['overview','Overview'],['capital','Capital'],['performance','Performance'],['rewards','Rewards & fees'],['locks','Withdrawals'],['mint','Mint & burn'],['governance','Governance removals'],['history','Coverage history'],['accounting','Accounting']];
function vaults(view=vaultView){
    if(view==='controls')view='locks'; // Legacy bookmarks.
    const heading=head('Vault health','Current collateral coverage, performance, rewards and historical accounting.')+sectionTabs('vault-view',view,vaultViews)+chooseChain();
    if(view==='capital')return heading+liveVaultPanel('capital');
    if(view==='accounting')return heading+liveVaultPanel('accounting')+selector('vaultHistoryChoice',filtered(data.vaults).map(r=>[r.chain+'/'+r.contract,chain(r.chain)+' · '+r.vault]),(()=>{const v=selectedHistoryVault(filtered(data.vaults));return v?v.chain+'/'+v.contract:'';})())+vaultOCMonitoringPanel();
    if(view==='performance')return heading+vaultYieldPanel()+vaultShareHistoryPanel();
    if(view==='rewards')return heading+rewardPanel();
    if(view==='locks')return heading+vaultWithdrawalTimingPanel(liveVaultRows(filtered(data.vaults),'withdrawals'))+`<p class="sub"><a href="#vaults/governance">Governance-scheduled capital removals →</a></p>`;
    if(view==='governance')return heading+pendingVaultRemovalPanel()+vaultTimelockPanel()+`<p class="sub"><a href="#timelocks">Scheduled governance operations →</a></p>`;
    if(view==='mint')return heading+liveVaultPanel('controls')+researchDetails('vault/delisting','GNS recapitalization stress',()=>vaultDelistingRisk())+`<p class="sub"><a href="#history/mint">Vault-attributed mint and burn event history →</a></p>`;
    if(view==='history')return heading+`<p class="sub">Published snapshot ${esc(dt(data.observed_at))}. Historical share returns and contract accounting may reflect epoch updates. <a href="#history">Full event history →</a></p>`+liveVaultPanel('history');
    return heading+liveVaultPanel('overview')+`<p class="sub"><a href="#vaults/locks">LP withdrawal locks and epoch timing →</a> · <a href="#vaults/governance">Governance removals →</a> · <a href="#vaults/accounting">Detailed accounting →</a></p>`;
}
const mintBurnColumns=[
  [
    "Period",
    "Reporting window: day, 7 days, 30 days, 365 days or all time."
  ],
  [
    "Coverage",
    "Eligible chain windows out of four (Arbitrum, Base, Polygon, MegaETH). Eligibility requires complete indexing, available values, the required burn sinks and no known supply mismatch. Aggregate totals also require aligned dates for fixed periods."
  ],
  [
    "Minted",
    "GNS created by token Transfer events from the zero address. Includes vault mint and unclassified mint."
  ],
  [
    "Burned",
    "GNS destroyed by token Transfer events to the zero address. Includes vault burn and unclassified burn."
  ],
  [
    "Sink in",
    "GNS entering configured burn-sink addresses from outside that set. It increases excluded sink balances and is not necessarily a contract-level burn."
  ],
  [
    "Sink out",
    "GNS leaving configured burn-sink addresses for outside that set. It decreases excluded sink balances."
  ],
  [
    "Effective net",
    "Minted − Burned − Sink in + Sink out. Positive means effective supply increased; negative means it decreased."
  ],
  [
    "Vault mint",
    "Minted GNS matched to vault refill events by exact amounts within the same transaction. Already included in Minted."
  ],
  [
    "Vault burn",
    "Burned GNS matched to vault depletion events by exact amounts within the same transaction. Already included in Burned."
  ],
  [
    "Unclassified mint",
    "Minted minus Vault mint. May include bridges, migrations or unmatched vault events; the source has not been established."
  ],
  [
    "Unclassified burn",
    "Burned minus Vault burn. May include bridges, migrations or unmatched vault events; the source has not been established."
  ],
  [
    "Reconciled chains",
    "Number of chains whose indexed events reconcile with both independently measured contract supply and effective supply changes. Gross-only reconciliation is not counted."
  ]
];
function mintBurnGuide(){
    return `<details open class="holdings-detail" data-pref="history/mint-burn-guide"><summary>Column explanations</summary><dl>${mintBurnColumns.map(([label,definition])=>`<dt><strong>${esc(label)}</strong></dt><dd class="sub">${esc(definition)}</dd>`).join('')}</dl><p class="sub"><strong>Reading the totals:</strong> Vault and unclassified amounts are breakdowns, not additional supply flows. Gross cross-chain activity may include bridge movements; it is not necessarily global economic issuance. A dash (—) means unavailable, not zero. Lifetime vault counters are separate from confirmed token events.</p></details>`;
}
function timelockPanel(){
    const groups=Object.entries(a().timelocks||{}),controllers=groups.flatMap(([c,v])=>arr(v.controllers).map(r=>({...r,chain:c}))),ops=controllers.flatMap(r=>arr(r.operations).map(o=>({...o,chain:r.chain,controller:r.address,label:r.label}))),active=ops.filter(o=>['waiting','ready','waiting for predecessor'].includes(o.status)),unknown=ops.filter(o=>o.status==='unavailable'),roles=groups.flatMap(([c,v])=>arr(v.token_roles).map(r=>({...r,chain:c}))),controls=groups.flatMap(([c,v])=>arr(v.ownership_probes).map(r=>({...r,chain:c}))),when=t=>num(t)===null?'—':dt(new Date(Number(t)*1000).toISOString()),delay=v=>num(v)===null?'—':Number(v)%86400===0?fmt(Number(v)/86400,0)+'d':fmt(Number(v)/3600,2)+'h';
    const opTable=rows=>table(['Chain / controller','Action (selector match)','Target','State at block','Earliest execution UTC','Scheduled transaction / ID'],rows,o=>[addressLink(o.chain,o.controller,chain(o.chain)+' / '+o.label),esc(timelockAction(o).title)+' <small>'+esc(timelockAction(o).signature||o.selector)+'</small>',addressLink(o.chain,o.target,timelockAction(o).vault||'Target contract'),esc(o.status),esc(when(o.ready_at)),txLink(o.chain,o.transaction)+' '+info(o.id+' · batch index '+o.index)]);
    const complete=controllers.length>0&&controllers.every(r=>r.full_history&&!r.scan_error&&r.unavailable_operation_count===0&&r.omitted_active_call_rows===0&&r.scan_to!=null&&r.scan_to===r.head)&&groups.length===4;
    return panel('Contract timelocks & queued operations','On-chain status at each pinned block. Delay configuration is not an active operation.',
        (!controllers.length?'<p class="sub">Awaiting a new Monitor snapshot with timelock data.</p>':`<p><b>${controllers.reduce((n,r)=>n+Number(r.active_operation_count||0),0)}</b> known active operations · ${complete?'Full indexed history for discovered controllers':'Partial controller or schedule coverage'} · ${controllers.reduce((n,r)=>n+Number(r.unavailable_operation_count||0),0)} known operations with unavailable state</p>`)+
        (controllers.some(r=>r.omitted_active_call_rows)?'<p class="sub">Some active or unverified call rows omitted from the compact export; counts include them.</p>':'')+(active.length?opTable(active):'<p class="sub">No verified active operations in retained schedule history. Incomplete history cannot establish an empty queue.</p>')+
        (unknown.length?'<details><summary>Unverified operation states</summary>'+opTable(unknown)+'</details>':'')+
        table(['Chain / contract','Documented delay','On-chain minimum','Indexed blocks','Queue coverage','Source'],controllers,r=>[addressLink(r.chain,r.address,chain(r.chain)+' / '+r.label),esc(delay(r.documented_delay_seconds)),esc(delay(r.minimum_delay_seconds)),num(r.scan_from)===null?'—':fmt(r.scan_from,0)+' – '+fmt(r.scan_to,0),esc(r.scan_error||(r.full_history?'Full indexed history':r.scan_to===r.head?'At pinned head · older history incomplete':'Behind pinned head')),link(r.source,'Registry')])+
        '<details class="holdings-detail"><summary>GNS mint, burn and admin role holders</summary>'+table(['Chain','Role','Members / reported count','Read coverage'],roles,r=>[esc(chain(r.chain)),esc(r.role),arr(r.members).map(m=>addressLink(r.chain,m)).join('<br>')+' ('+fmt(r.count,0)+')',esc(r.complete?'Complete':'Incomplete / unsupported')])+'</details>'+
        '<details class="holdings-detail"><summary>Vault and upgrade control probes</summary>'+table(['Chain / contract','Getter','Returned address'],controls,r=>[addressLink(r.chain,r.target,chain(r.chain)+' / '+r.label),esc(r.getter),r.address?addressLink(r.chain,r.address):'Unavailable / unsupported'])+'</details>'+
        '<details class="holdings-detail"><summary>Recent executed or no-longer-queued operations</summary>'+opTable(ops.filter(o=>['executed','not queued'].includes(o.status)))+'</details>'+
        '<p class="sub">'+link('https://docs.gains.trade/developer/technical-reference/contracts/changelogs/v10-update','Emergency governance: documented 10h delay')+' · controller coverage not established. Direct mint/burn permissions are separate from timelock delays. Time-ready does not guarantee execution; selector labels are not full calldata decoding.</p>');
}
let historyView='mint';
function independentSupplyHistoryPanel(h,period){
    const rows=Object.entries(h.chains||{}).filter(([,c])=>c.independent_supply_history).map(([c,r])=>({chain:c,index:r.independent_supply_history,w:r.independent_supply_history.windows?.[period]||{}}));
    if(!rows.length)return '';
    return panel('Independent token-only history',period+' · alternative evidence, never added to shared totals',table(['Chain','Index status','Coverage','Supply check','Minted GNS','Burned GNS','Effective net'],rows,r=>{const w=r.w,v=w.complete&&w.validation?.status!=='mismatch'?w.values:null;return [esc(chain(r.chain)),esc(r.index.status||'Unavailable'),pct(w.coverage_pct),esc(w.validation?.status||'Incomplete'),vaultAmount(v?.gross_mint),vaultAmount(v?.gross_burn),vaultAmount(v?.effective_supply_net_change)];})+note('Independent token-only evidence excludes vault attribution and governance claims. Indexed-only results lack independent historical stock verification. Incomplete or mismatched windows do not show totals.'));
}
// Use only complete, aligned fixed windows with collector-reconciled vault attribution.
// A complete event index is not necessarily a reconciled historical stock check.
const mintStatChains=['arbitrum','base','polygon','megaeth'];
const mintStatDays={'1d':1,'7d':7,'30d':30,'365d':365};
function mintStatWindow(p){
    const days=mintStatDays[p]??null, ag=a(), hist=arr(ag.history).filter(r=>r.period===p), totals=arr(ag.vault_mint_burn_totals).filter(r=>r.period===p), aggregate=totals.filter(r=>r.chain==='Configured chain sum');
    const h=hist.length===1?hist[0]:null,t=aggregate.length===1?aggregate[0]:null;
    const validAmounts=(r,keys)=>keys.every(k=>num(r?.[k])!==null&&Number(r[k])>=0);
    // Approximate numerical comparisons only guard display; source decimal strings are retained.
    const equal=(x,y)=>num(x)!==null&&num(y)!==null&&Math.abs(Number(x)-Number(y))<=Math.max(1e-8,Math.abs(Number(x))*1e-12);
    const windows=mintStatChains.map(c=>data.history?.chains?.[c]?.windows?.[p]);
    const eligible=w=>w?.complete===true&&['indexed_only','gross_reconciled','reconciled'].includes(w.validation?.status);
    const from=num(windows[0]?.from_utc),to=num(windows[0]?.to_utc);
    const aligned=days!==null&&from!==null&&to!==null&&from>=0&&to<=Date.parse(data.observed_at)/1000&&to-from===days*86400&&from%86400===0&&windows.every(w=>num(w?.from_utc)===from&&num(w?.to_utc)===to);
    const coverage=t?.coverage??'Unavailable';
    const full=/^(\d+)\/\1$/.test(String(coverage))&&!/^0\//.test(String(coverage));
    const usable=(r,w)=>eligible(w)&&r?.attribution_status==='Reconciled attribution'&&/^(\d+)\/\1$/.test(String(r.coverage))&&!/^0\//.test(String(r.coverage))&&validAmounts(r,['minted_gns','burned_gns'])&&equal(r.net_gns,Number(r.minted_gns)-Number(r.burned_gns))&&equal(r.minted_gns,w.values?.vault_matched_mint)&&equal(r.burned_gns,w.values?.vault_matched_burn);
    const chains=mintStatChains.map((c,i)=>{const matches=totals.filter(r=>r.chain===c);const r=matches.length===1?matches[0]:null;return {chain:c,row:usable(r,windows[i])?r:null,coverage:r?.coverage??'Unavailable'};});
    const sumField=k=>chains.reduce((n,x)=>n+Number(x.row?.[k]??0),0);
    const valid=aligned&&h?.complete===true&&h.coverage==='4/4'&&h.mismatched_chains===0&&full&&t?.attribution_status==='Reconciled attribution'&&validAmounts(t,['minted_gns','burned_gns'])&&equal(t.net_gns,Number(t.minted_gns)-Number(t.burned_gns))&&chains.every(x=>x.row)&&Number(String(coverage).split('/')[0])===chains.reduce((n,x)=>n+Number(String(x.coverage).split('/')[0]),0)&&equal(t.minted_gns,sumField('minted_gns'))&&equal(t.burned_gns,sumField('burned_gns'))&&equal(t.minted_gns,h.vault_matched_mint)&&equal(t.burned_gns,h.vault_matched_burn);
    const r=valid?t:null,m=num(r?.minted_gns),b=num(r?.burned_gns),net=num(r?.net_gns);
    const global=valid&&validAmounts(h,['gross_mint','gross_burn','sink_in','sink_out','other_unclassified_mint','other_unclassified_burn'])&&equal(h.gross_mint,m+Number(h.other_unclassified_mint))&&equal(h.gross_burn,b+Number(h.other_unclassified_burn))&&equal(h.effective_supply_net_change,Number(h.gross_mint)-Number(h.gross_burn)-Number(h.sink_in)+Number(h.sink_out))?h:null;
    return {period:p,days,from,to,aligned,coverage,chains,row:r,global,mint:m,burn:b,net,ratio:m!==null&&m>0?100*b/m:null,dailyMint:m===null?null:m/days,dailyBurn:b===null?null:b/days,dailyNet:net===null?null:net/days};
}
function mintStatPanel(p){
    const x=mintStatWindow(p),r=x.row,g=x.global,ratio=(n,d)=>num(n)!==null&&num(d)!==null&&Number(d)>0?Number(n)/Number(d)*100:null;
    const dates=x.aligned?dt(new Date(x.from*1000).toISOString())+' – '+dt(new Date(x.to*1000).toISOString())+' (end exclusive)':'Fixed, aligned period unavailable';
    const percent=(n,d)=>pct(ratio(n,d));
    const periods=Object.keys(mintStatDays).map(mintStatWindow);
    const metricRows=[['Gross mint',g?.gross_mint,r?.minted_gns,g?.other_unclassified_mint],['Gross burn',g?.gross_burn,r?.burned_gns,g?.other_unclassified_burn]];
    const stats=kpis(tokenKpi('Vault-attributed mint',r?.minted_gns,'GNS · indexed events','Exact transaction-matched vault refill mints.'),tokenKpi('Vault-attributed burn',r?.burned_gns,'GNS · indexed events','Exact transaction-matched vault depletion burns.'),tokenKpi('Vault-attributed net',r?.net_gns,'GNS · mint less burn','Not total token supply change.'),kpi('Burn / mint',pct(x.ratio),'Vault-attributed only','Burned GNS divided by minted GNS; unavailable if minted is zero.'),tokenKpi('Average daily mint',x.dailyMint,'GNS/day','Total divided by the completed UTC-day window.'),tokenKpi('Average daily burn',x.dailyBurn,'GNS/day'),tokenKpi('Average daily net',x.dailyNet,'GNS/day'),kpi('Vault attribution coverage',x.coverage,r?'Reconciled attribution':'Aggregate unavailable'));
    const comparison=table(['Period','Vault mint (GNS)','Vault burn (GNS)','Vault net (GNS)','Burn / mint','Net GNS / day','Coverage'],periods,y=>[esc(y.period),vaultAmount(y.row?.minted_gns),vaultAmount(y.row?.burned_gns),vaultAmount(y.row?.net_gns,'',true),esc(pct(y.ratio)),vaultAmount(y.dailyNet,'',true),esc(y.coverage)]);
    // Stock change ratios use a current stock denominator, not a reconstructed opening supply.
    const current=supply().sum_effective_chain_supply;
    const stock=supply().supply_reads===4&&supply().expanded_sink_coverage===4&&supply().configured_chains===4&&num(current)>0?current:null;
    const breakdown=table(['Activity','Total (GNS)','Vault matched (GNS)','Other / unclassified (GNS)','Vault share'],metricRows,y=>[esc(y[0]),vaultAmount(y[1]),vaultAmount(y[2]),vaultAmount(y[3]),esc(percent(y[2],y[1]))]);
    const network=table(['Network','Vault mint (GNS)','Vault burn (GNS)','Net GNS','Mint share','Burn share','Coverage'],x.chains,y=>[esc(chain(y.chain)),vaultAmount(y.row?.minted_gns),vaultAmount(y.row?.burned_gns),vaultAmount(y.row?.net_gns,'',true),esc(percent(y.row?.minted_gns,x.mint)),esc(percent(y.row?.burned_gns,x.burn)),esc(y.coverage)]);
    const rawVaults=arr(a().vault_mint_burn).filter(v=>v.period===p&&v.complete===true&&x.chains.some(c=>c.chain===v.chain&&c.row)&&num(v.minted_gns)!==null&&num(v.burned_gns)!==null&&Number(v.minted_gns)>=0&&Number(v.burned_gns)>=0&&num(v.net_gns)!==null);
    const vaults=rawVaults.filter(v=>rawVaults.filter(z=>z.chain===v.chain&&addressKey(z.contract)===addressKey(v.contract)).length===1&&addressKey(v.contract)).sort((a,b)=>Math.max(Number(b.minted_gns),Number(b.burned_gns))-Math.max(Number(a.minted_gns),Number(a.burned_gns)));
    return panel('Mint & burn statistics','Vault attribution uses transaction-matched events, not lifetime counters. Four-chain gross flows may include bridges and migrations.',`<p class="sub">${esc(dates)}</p>`+(r?'':callout('Complete aligned four-chain vault attribution unavailable for this period. Missing values are not zero.'))+stats+pair(panel('Minted by network','Common GNS scale across the two charts',bars(x.chains.map(y=>[chain(y.chain),y.row?.minted_gns,'accent']),compactAmountLabel,Math.max(0,...x.chains.flatMap(y=>[num(y.row?.minted_gns)??0,num(y.row?.burned_gns)??0])))),panel('Burned by network','Common GNS scale across the two charts',bars(x.chains.map(y=>[chain(y.chain),y.row?.burned_gns,'']),compactAmountLabel,Math.max(0,...x.chains.flatMap(y=>[num(y.row?.minted_gns)??0,num(y.row?.burned_gns)??0])))))+network+`<h3>Period comparison</h3>${comparison}<p class="sub">Overlapping completed UTC windows, not period-over-period growth.</p><h3>Token event attribution</h3>${breakdown}`+kpis(tokenKpi('Four-chain effective net',g?.effective_supply_net_change,'GNS · including burn-sink flows'),kpi('Effective net / current inventory',percent(g?.effective_supply_net_change,stock),'Current four-chain stock denominator','Not a global inflation rate or opening-stock return.'),kpi('Vault net / current inventory',percent(r?.net_gns,stock),'Current four-chain stock denominator'),kpi('Stock-reconciled chains',g?String(g.reconciled_chains??'—')+' / 4':'—','Independent gross and effective supply checks'))+`<h3>Largest indexed vault contributors</h3>`+table(['Vault / chain','Minted GNS','Burned GNS','Net GNS'],vaults,v=>[vaultLink(v),vaultAmount(v.minted_gns),vaultAmount(v.burned_gns),vaultAmount(v.net_gns,'',true)])+'<p class="sub">Ranked by larger of gross mint or burn. These are vault totals, not individual transactions. Lifetime counters and independent token-only indexes below are not additive.</p>');
}
function historyPage(){const heading=head('On-chain history','Retained on-chain events and transaction evidence.')+sectionTabs('history-view',historyView,[['mint','Mint & burn'],['governance','Governance'],['vault','Vault flows'],['wallet','Wallet activity']]);if(historyView==='governance')return heading+timelockPanel()+timelockLifecyclePanel()+ocAssetHistoryPanel()+ocExecutionEvidencePanel();if(historyView==='vault'){const events=recentVaultEventsPanel(true),transfers=vaultTokenTransfersPanel(true);return heading+chooseChain()+protocolReceiptPanel()+vaultWalletTransferPanel()+ocAssetHistoryPanel()+(events||transfers?events+transfers:callout('Protocol-scoped vault index not yet collected. Older unfiltered trader and LP histories are omitted.'));}if(historyView==='wallet')return heading+chooseChain()+dailyMovementPanel('treasury','ledger');let h=data.history||{},hist=arr(a().history),progress=['arbitrum','base','polygon','megaeth'].map(c=>arr(h.progress).find(r=>r.period===period&&r.chain===c)||{chain:c,coverage_pct:null,complete:false});let rows=Object.entries(h.chains||{}).map(([c,r])=>({chain:c,...(r.windows?.[period]||{})}));return heading+selector('periodFilter',[['1d','Day'],['7d','7 days'],['30d','30 days'],['365d','365 days'],['all','All time']],period)+mintStatPanel(period)+panel('Aggregate event activity','All token amounts are GNS. Minted and burned include vault-matched and unclassified activity; see definitions below.',table(mintBurnColumns.map(([label])=>label),hist,r=>[esc(r.period),esc(r.coverage),vaultAmount(r.gross_mint),vaultAmount(r.gross_burn),vaultAmount(r.sink_in),vaultAmount(r.sink_out),vaultAmount(r.effective_supply_net_change),vaultAmount(r.vault_matched_mint),vaultAmount(r.vault_matched_burn),vaultAmount(r.other_unclassified_mint),vaultAmount(r.other_unclassified_burn),fmt(r.reconciled_chains,0)])+mintBurnGuide()+burnAddressDetails())+pair(panel('Index coverage',period+' selected window',bars(progress.map(r=>[chain(r.chain),r.coverage_pct,r.complete?'accent':'']),pct,100)+`<p class="sub">${progress.filter(r=>r.complete&&Number(r.coverage_pct)===100).length}/4 complete chain windows. Partial indexing does not establish total mint or burn activity.</p><details class="holdings-detail"><summary>Indexed block counts</summary>${table(['Chain','Indexed blocks','Requested blocks','Coverage','Supply check'],progress,r=>[esc(chain(r.chain)),fmt(r.covered_blocks,0),fmt(r.requested_blocks,0),pct(r.coverage_pct),esc(r.validation_status||'Not checked')])}</details>`),panel('Vault counters','Lifetime accounting counters, not verified token events',`<div class="counter"><span>Refill counter</span><strong>${vaultAmount(s().vault_refilled_lifetime_counter_gns,"GNS")}</strong></div><div class="counter"><span>Depletion counter</span><strong>${vaultAmount(s().vault_depleted_lifetime_counter_gns,"GNS")}</strong></div>`+note('Do not add these counters to indexed mint/burn totals.')))+independentSupplyHistoryPanel(h,period)+panel('Chain-level event results',period+' · complete windows only',table(['Chain','Coverage','Gross mint','Gross burn','Effective net','Vault mint','Vault burn'],rows,r=>[esc(chain(r.chain)),esc(r.validation?.status==='mismatch'?'Mismatch':r.validation?.status==='reconciled'?'Reconciled':r.validation?.status==='gross_reconciled'?'Gross reconciled':r.complete?'Indexed only':'Incomplete'),vaultAmount(r.complete&&r.validation?.status!=='mismatch'?r.values?.gross_mint:null),vaultAmount(r.complete&&r.validation?.status!=='mismatch'?r.values?.gross_burn:null),vaultAmount(r.complete&&r.validation?.status!=='mismatch'?r.values?.effective_supply_net_change:null),vaultAmount(r.complete&&r.validation?.status!=='mismatch'?r.values?.vault_matched_mint:null),vaultAmount(r.complete&&r.validation?.status!=='mismatch'?r.values?.vault_matched_burn:null)]))+panel('Period supply validation','Independent pinned totalSupply and effective supply comparisons, even when event coverage is incomplete. Net stock changes are not separate mint or burn totals. A mismatch suppresses affected event totals.',table(['Chain','Status','Contract supply change','Effective supply change','Gross residual','Effective residual'],rows,r=>[esc(chain(r.chain)),esc(r.validation?.status||'Not checked'),fmt(r.validation?.contract_supply_delta,6),fmt(r.validation?.effective_supply_delta,6),fmt(r.validation?.gross_residual,8),fmt(r.validation?.effective_residual,8)]))+panel('Mint & burn by vault and chain','Indexed vault amounts and aggregate attribution checks are shown separately. Mismatched totals are unavailable. Lifetime counters are not token events.',table(['Vault / chain','Coverage','Minted GNS','Burned GNS','Net GNS','Lifetime refill','Lifetime depletion','Counter net'],[...arr(a().vault_mint_burn).filter(r=>r.period===period),...arr(a().vault_mint_burn_totals).filter(r=>r.period===period).map(r=>({...r,is_total:true}))],r=>[r.vault?vaultLink(r):esc(chain(r.chain)),esc(r.attribution_status?`${r.coverage} · ${r.attribution_status}`:r.coverage??(r.complete?'Complete':'Incomplete')),vaultAmount(r.minted_gns),vaultAmount(r.burned_gns),vaultAmount(r.net_gns),vaultAmount(r.refill_counter_gns),vaultAmount(r.deplete_counter_gns),vaultAmount(r.counter_net_gns)]))+panel('Snapshot reconciliation','Contract supply changes compared with indexed events. Supply-only evidence does not establish vault attribution.',table(['Chain','Status','Evidence','Supply delta','Event net','Residual','Matched vault burn'],arr(h.snapshot_reconciliation),r=>[esc(chain(r.chain)),esc(r.status),esc(reconciliationEvidence(r)),fmt(r.contract_supply_delta,6),fmt(r.event_net,6),fmt(r.supply_residual,8),fmt(r.matched_vault_burn,6)]));}
// Point-in-time book simulations and externally supplied directional gTrade scenarios.
let directionalPair='BTC/USD', directionalClass='all', directionalBasis='round', directionalSide='long', directionalHours='24', directionalLeverage='10', directionalUnit='usd', directionalGains='';
const directionalFinite=v=>typeof v==='number'&&Number.isFinite(v);
function directionalFresh(stamp){const end=Date.parse(data.completed_at||data.observed_at),age=end-Date.parse(stamp);return Number.isFinite(age)&&age>=-300000&&age<=7200000;}
function directionalCosts(row,n,side,hours,lev){
    const q=arr(row.sizes).find(x=>x.notional_usd===n),valid=v=>directionalFinite(v)&&v>0;
    if(row.status!=='observed'||!directionalFresh(row.as_of))return {};
    const eligible=directionalFinite(row.max_leverage)&&lev<=row.max_leverage;
    if(!eligible)return {};
    const buy=valid(q?.buy_quote)?q.buy_quote:null,sell=valid(q?.sell_quote)?q.sell_quote:null;
    const open=side==='long'?(buy===null?null:buy-n):(sell===null?null:n-sell),close=side==='long'?(sell===null?null:n-sell):(buy===null?null:buy-n);
    const round=open!==null&&close!==null?open+close:null;
    const funding=directionalFinite(row.funding_hourly_long_bps)&&directionalFresh(row.funding_retrieved_at)?row.funding_hourly_long_bps*hours*(side==='short'?-1:1)*n/10000:null;
    // Fee scenario applies to the actual filled quote on each leg, not the mid notional.
    const scenario=row.taker_fee_scenario, rate=scenario?.bps;
    const feeValid=row.venue==='Hyperliquid'&&typeof row.coin==='string'&&!row.coin.includes(':')&&scenario?.basis==='standard_tier_assumption'&&directionalFinite(rate)&&rate>=0&&rate<=100;
    const fee=q=>feeValid&&q!==null?q*rate/10000:null;
    const open_fee=fee(side==='long'?buy:sell),close_fee=fee(side==='long'?sell:buy),trade_fees=[open_fee,close_fee].every(directionalFinite)?open_fee+close_fee:null;
    const matched=Math.abs(Date.parse(row.as_of)-Date.parse(row.funding_retrieved_at))<=120000;
    return {open,close,round,funding,borrow:null,open_fee,close_fee,trade_fees,
        combined:round!==null&&funding!==null&&matched?round+funding:null,
        modeled_with_fees:matched&&[round,funding,trade_fees].every(directionalFinite)?round+funding+trade_fees:null};
}
function gainsScenarioCosts(row,n,hours){
    if(!row||!directionalFresh(row.as_of))return {};
    const bps=v=>directionalFinite(v)?v*n/10000:null;
    const open=bps(row.opening_bps),close=bps(row.closing_bps),funding=directionalFinite(row.funding_daily_bps)?bps(row.funding_daily_bps*hours/24):null;
    const borrow=[row.borrowing_v1_apr_pct,row.borrowing_v2_apr_pct].every(directionalFinite)?(row.borrowing_v1_apr_pct+row.borrowing_v2_apr_pct)/100*n*hours/(365*24):null;
    const round=open!==null&&close!==null?open+close:null;
    return {open,close,round,funding,borrow,combined:[round,funding,borrow].every(directionalFinite)?round+funding+borrow:null};
}
function gainsApiCosts(row,n,side,hours,lev){
    if(!row||!row.market_open||!directionalFresh(row.retrieved_at)||![row.min_leverage,row.max_leverage,row.min_position_usd,row.min_collateral_usd].every(directionalFinite)||lev<row.min_leverage||lev>row.max_leverage||n<row.min_position_usd||n/lev<row.min_collateral_usd)return {};
    const q=arr(row.sizes).find(x=>x.notional_usd===n),fresh=row.book_status==='observed'&&directionalFresh(row.as_of),buy=fresh&&directionalFinite(q?.buy_quote)?q.buy_quote:null,sell=fresh&&directionalFinite(q?.sell_quote)?q.sell_quote:null;
    const open=side==='long'?(buy===null?null:buy-n):(sell===null?null:n-sell),close=side==='long'?(sell===null?null:n-sell):(buy===null?null:buy-n),round=[open,close].every(directionalFinite)?open+close:null;
    const fee=r=>[r,row.fee_floor_usd].every(directionalFinite)?Math.max(n,row.fee_floor_usd)*r/10000:null,open_fee=fee(row.open_fee_bps),close_fee=fee(row.close_fee_bps),trade_fees=[open_fee,close_fee].every(directionalFinite)?open_fee+close_fee:null;
    const rate=r=>directionalFresh(row.rates_as_of)&&directionalFinite(r)?r*n*hours/10000:null,funding=rate(side==='long'?row.funding_long_hourly_bps:row.funding_short_hourly_bps),borrow=rate(row.borrowing_hourly_bps),holding=[funding,borrow].every(directionalFinite)?funding+borrow:null;
    const matched=Math.abs(Date.parse(row.as_of)-Date.parse(row.rates_as_of))<=120000&&Math.abs(Date.parse(row.as_of)-Date.parse(row.retrieved_at))<=120000;
    return {open,close,round,open_fee,close_fee,trade_fees,funding,borrow,holding,fixed_spread:directionalFinite(row.spread_bps)?n*row.spread_bps/20000:null,combined:matched&&[round,trade_fees,holding].every(directionalFinite)?round+trade_fees+holding:null};
}
function directionalMatrix(){
    const books=arr(a().directional_execution?.rows),gainsRows=arr(a().gains_execution_scenarios?.rows),apiRows=arr(a().gains_execution_api?.rows),classes={};
    for(const r of books){if(typeof r.pair==='string')classes[r.pair]=r.coin?.includes(':')?({'EUR/USD':'Forex','XAU/USD':'Commodities','AAPL/USD':'Stocks','NVDA/USD':'Stocks','SPX500/USD':'Indices','NAS100/USD':'Indices'}[r.pair]||'Other'):'Crypto';}
    for(const r of arr(a().news?.pair_status?.rows)){const pair=r.pair||r.name;if(typeof pair==='string'&&pair.includes('/')&&!classes[pair])classes[pair]=r.asset_class||'Other';}
    for(const r of gainsRows){if(typeof r.pair==='string'&&!classes[r.pair])classes[r.pair]='Other';}
    for(const r of apiRows)if(typeof r.pair==='string')classes[r.pair]=({crypto:'Crypto',forex:'Forex',stocks:'Stocks',commodities:'Commodities',indices:'Indices'})[r.group]||'Other';
    const pairs=Object.keys(classes).filter(p=>directionalClass==='all'||classes[p]===directionalClass).sort();
    if(!pairs.length)return panel('Directional execution & holding costs','Point-in-time book simulations and explicit gTrade scenario inputs.',callout('No directional markets collected yet. Requires Monitor v0.6.10 and a fresh published snapshot.'));
    const pair=pairs.includes(directionalPair)?directionalPair:pairs[0], side=directionalSide,hours=Number(directionalHours),lev=Number(directionalLeverage),basis=directionalBasis;
    const candidates=gainsRows.filter(r=>r.pair===pair&&r.side===side&&directionalFresh(r.as_of)),key=r=>r.chain+' / '+r.collateral, choices=[...new Set(candidates.map(key))],chosen=choices.includes(directionalGains)?directionalGains:choices[0],g=candidates.filter(r=>key(r)===chosen),gr=g.length===1?g[0]:null;
    const api=apiRows.find(r=>r.pair===pair);
    const venues=[{name:'gTrade · Arbitrum API',row:api,api:true},...(gr?[{name:'gTrade · '+key(gr),row:gr,scenario:true}]:[]),...books.filter(r=>r.pair===pair).map(r=>({name:r.venue+' · '+r.coin,row:r,scenario:false}))];
    const labels={open:'Opening',close:'Closing',round:'Round trip',funding:'Funding',borrow:'Borrowing',holding:'Funding + borrowing',trade_fees:'Base trading fees (both legs)',combined:'Combined modeled cost (scope varies)',modeled_with_fees:'Book + base fees + funding (scenario)'};
    const cost=(v,n)=>directionalFinite(v)?(directionalUnit==='bps'?fmt(v/n*10000,4)+' bps':usd(v)):'Unavailable';
    const cell=(v,n)=>{const c=v.api?gainsApiCosts(v.row,n,side,hours,lev):v.scenario?gainsScenarioCosts(v.row,n,hours):directionalCosts(v.row,n,side,hours,lev),val=c[basis];if(!directionalFinite(val))return '<span class="sub">—</span>';
        const detail=`<p class="sub">${esc(side)} · ${hours}h · ${lev}× modeled leverage · ${esc(v.api?'Gains virtual book and market-level rates; not an oracle fill':v.scenario?'External rate scenario; leverage eligibility not verified':'Book simulation; trading fees excluded')}</p>`+table(['Component','Cost'],[['Notional',usd(n)],['Modeled margin',usd(n/lev)],...Object.keys(labels).map(k=>[labels[k],cost(c[k],n)]),...(!v.api&&!v.scenario?[['Base opening fee (scenario)',cost(c.open_fee,n)],['Base closing fee (scenario)',cost(c.close_fee,n)],['Fee assumption',directionalFinite(c.trade_fees)?'Standard tier · not account-specific':'Unavailable']]:[]),...(v.api?[['Base opening fee',cost(c.open_fee,n)],['Base closing fee',cost(c.close_fee,n)],['Configured half-spread (reference only)',cost(c.fixed_spread,n)],['Rates retrieved',dt(v.row.rates_as_of)]]:[]),['Source time',dt(v.row.as_of||v.row.retrieved_at)]],r=>r.map(esc))+'<p class="sub">'+esc(v.api?'Combined = virtual book round trip + modeled base fees + reported funding and borrowing. Configured spread is not added separately; overlap with book is unverified. Collateral-specific rates, borrowing version split, fee discounts, close fee adjustments and gas are not modeled.':v.scenario?'Borrowing APRs are applied to constant notional, with no compounding; rate inputs must already be normalized to notional. Not a contract quote.':'Same base quantity on both legs at unchanged book. Combined = book round trip + modeled funding; trading fees, borrowing and gas excluded. Separate fee scenario uses the standard-tier assumption on each filled quote, not an account fee. USD-like quote assumed at par.')+'</p>';
        return `<button type="button" class="execution-cell execution-quote" aria-haspopup="dialog" data-execution-title="${esc(v.name+' · '+pair)}" data-execution-details="${esc(detail)}">${esc(cost(val,n))}</button>`;};
    const opts=(id,vs,v)=>selector(id,vs,v);
    return panel('Directional execution & holding costs','Book simulations and external rate scenarios · different cost coverage; not ranked against one another.',`<div class="execution-controls">${opts('directionalClass',[['all','All asset classes'],...[...new Set(Object.values(classes))].sort().map(x=>[x,x])],directionalClass)}${opts('directionalPair',pairs.map(x=>[x,x]),pair)}${opts('directionalSide',[['long','Long'],['short','Short']],side)}${opts('directionalHours',[['1','1 hour'],['8','8 hours'],['24','1 day'],['168','7 days']],directionalHours)}${opts('directionalLeverage',[1,2,5,10,20,50,100].map(x=>[String(x),x+'×']),directionalLeverage)}${opts('directionalBasis',Object.entries(labels).map(([k,l])=>[k,l]),basis)}${opts('directionalUnit',[['usd','USD'],['bps','Basis points']],directionalUnit)}${choices.length?opts('directionalGains',choices.map(x=>[x,x]),chosen):''}</div>`+`<div class="execution-actions"><button type="button" class="execution-expand" data-market-label="${esc(pair)}" aria-haspopup="dialog">⛶ Expand matrix</button></div><div class="execution-matrix">${table(['Position notional',...venues.map(v=>v.name)], [1000,10000,100000,1000000],n=>[esc(usd(n)),...venues.map(v=>cell(v,n))])}</div><p class="sub">Hyperliquid: combined is book round trip plus funding only. Select the separate base-fee scenario for modeled fees on both legs; HIP-3 fees are not assumed. Book and funding observations must be within two minutes for combined costs. gTrade: automatic public Arbitrum market rates and virtual book estimates; combined includes modeled base trading fees and reported holding rates when matched. Configured spread shown separately, not added twice. Missing inputs remain unavailable. Market identities are source-specific; virtual books are not actual oracle fills. ${link('https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint','Book source')}</p>`);
}
// Reference assumptions documented by the benchmark, not account-specific fees.
// Market-dependent/size-dependent fee venues are intentionally not hardcoded.
const executionFeeReferences=new Map([
    ['hyperliquid',[4.5,'Standard tier']],['dydx',[5,'Tier 0']],['lighter',[0,'Standard account; latency not modeled']],
    ['paradex',[0,'Retail interactive book']],['extended',[2.5,'Base tier']],['aster',[5,'Base tier']],
    ['binance',[5,'USDS-M base tier']],['okx',[5,'USDT perpetual base tier']],['gate',[5,'USDT perpetual base tier']],['bybit',[5.5,'Linear perpetual base tier']]
]);
const executionReferenceChecked='2026-12-07';
function executionScheduleEstimate(row){
    const ref=executionFeeReferences.get(row.slug),stamp=Date.parse(row.stamp||data.observed_at),age=stamp-Date.parse(executionReferenceChecked);
    if(!ref||!['BTC','ETH','SOL'].includes(tierAsset)||!Number.isFinite(row.rate)||row.rate<ref[0]||!Number.isFinite(age)||age<0||age>30*86400000)return null;
    return {fee:ref[0],spread:row.rate-ref[0],tier:ref[1],source:'https://openchainbench.com/benchmarks/perp-fees',checked:executionReferenceChecked};
}
function executionFeeObservation(row){
    const stamp=Date.parse(row.stamp), matches=arr(a().execution_fees?.rows).filter(x=>x.venue===row.slug&&x.asset===tierAsset&&typeof x.mean_fee_bps==='number'&&Number.isFinite(x.mean_fee_bps)&&x.mean_fee_bps>=0&&Math.abs(Date.parse(x.as_of)-stamp)<=900000);
    return matches.length===1?matches[0]:null;
}
function executionReference(row){
    // Oracle-priced venues may change fees by direction/size. A separate
    // market-level fee gauge cannot safely decompose those size-specific costs.
    if(['gains','gmx'].includes(row.slug))return null;
    const direct=executionFeeObservation(row);
    if(direct)return row.rate>=direct.mean_fee_bps?{fee:direct.mean_fee_bps,spread:row.rate-direct.mean_fee_bps,direct}:null;
    const schedule=executionScheduleEstimate(row);
    return schedule?{...schedule,schedule}:null;
}
const executionIsReference=basis=>basis==='estimated_spread'||basis==='reference_fee';
function executionMatrixRows(basis=executionBasis){
    if(executionIsReference(basis))return executionMatrixRows('open').flatMap(o=>{
        const ref=executionReference(o);
        return ref?[{...o,rate:basis==='estimated_spread'?ref.spread:ref.fee,openingRate:o.rate,openingSource:o.source,source:'Indicative reference; not matched measurements',reference:ref}]:[];
    });
    if(basis==='fee'){
        const spread=executionMatrixRows('spread');
        return executionMatrixRows('open').flatMap(o=>{
            const x=spread.find(r=>r.slug===o.slug&&r.size===o.size&&sameExecutionObservation(o,r)&&o.source==='Size-specific gauge');
            return x&&o.rate>=x.rate?[{...o,rate:o.rate-x.rate,openingRate:o.rate,spreadRate:x.rate}]:[];
        });
    }
    const start=Date.parse(data.observed_at), completion=Date.parse(data.completed_at), end=Number.isFinite(completion)&&completion>=start?completion:start;
    const sizes=[1000,10000,100000,1000000], b=arr(data.benchmarks).find(b=>b.id==='perp-fees:'+tierAsset), names=new Map(arr(data.benchmarks).flatMap(b=>arr(b.rows)).filter(r=>r.slug).map(r=>[r.slug,r.venue])), cells=new Map(), duplicates=new Set();
    const add=(slug,name,size,rate,stamp,source,detail={})=>{if(typeof slug!=='string'||!slug||!sizes.includes(size)||typeof rate!=='number'||!Number.isFinite(rate)||rate<0)return;const key=slug+'|'+size;if(cells.has(key))duplicates.add(key);cells.set(key,{slug,name,size,rate,stamp,source,...detail});};
    const tiers=arr((basis==='spread'?a().execution_spread:a().opening_cost_tiers)?.rows).filter(r=>{const age=end-Date.parse(r.as_of);return r.asset===tierAsset&&Number.isFinite(age)&&age>=-300000&&age<=7200000;});
    for(const r of tiers)add(r.venue,names.get(r.venue)||r.venue,r.notional_usd,basis==='spread'?r.mean_spread_impact_bps:r.mean_open_bps,r.as_of,'Size-specific gauge');
    if(basis==='open'&&b?.unit==='bps'&&freshBenchmark(b))for(const r of arr(b.rows))if(!cells.has((r.slug||r.venue)+'|1000')&&benchmarkValue(b,r)!==null)add(r.slug||r.venue,r.venue,1000,r.mean,b.as_of,'$1k benchmark',{samples:r.samples,success:r.success_pct,p90:r.p90});
    if(basis==='spread'){
        const q=arr(data.benchmarks).find(b=>b.id==='perp-execution-quality:'+tierAsset);
        if(q?.unit==='bps'&&freshBenchmark(q))for(const r of arr(q.rows))if(r.slug&&!cells.has(r.slug+'|100000')&&benchmarkValue(q,r)!==null)add(r.slug,r.venue,100000,r.mean,q.as_of,'$100k execution-quality benchmark',{samples:r.samples,success:r.success_pct});
    }
    return [...cells.entries()].filter(([k,r])=>!duplicates.has(k)&&(venueFilter==='all'||(venueFilter==='cex'?cex.has(r.name):primaryPeers.has(r.name)||r.name==='GMX V2'))).map(([,r])=>r);
}
function executionDirection(slug){return ['gains','gmx'].includes(slug)?'Long/short average':'Buy-side';}
function sameExecutionObservation(a,b){const t=Date.parse(a.stamp);return a.source===b.source&&Number.isFinite(t)&&t===Date.parse(b.stamp);}
function comparableExecutionRows(r,group){return group.filter(x=>x.size===r.size&&executionDirection(x.slug)===executionDirection(r.slug)&&sameExecutionObservation(r,x));}
function executionHistoryInPeriod(r){
    const end=Date.parse(data.completed_at||data.observed_at), stamp=Date.parse(r.as_of), day=Date.parse(r.day), last=Math.floor(end/86400000)*86400000;
    return Number.isFinite(stamp)&&stamp<=end&&day===Math.floor(stamp/86400000)*86400000&&day>=last-(Number(executionHistoryPeriod)-1)*86400000;
}
function executionHistoryCoverage(rows,valid){
    return `<p class="sub">${valid.length} / ${Number(executionHistoryPeriod)} UTC dates with valid observations · ${rows.length-valid.length} invalid or conflicting retained dates · ${Math.max(0,Number(executionHistoryPeriod)-rows.length)} dates without retained observations.</p>`;
}
function executionHistoryPanel(){
    if(executionIsReference(executionBasis))return '';
    const h=a().execution_history||{}, rows=arr(h.daily).filter(r=>r.basis===executionBasis&&r.asset===tierAsset&&r.notional_usd===Number(tierNotional)&&typeof r.venue==='string'&&typeof r.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.day)&&executionHistoryInPeriod(r));
    const names=new Map(arr(data.benchmarks).flatMap(b=>arr(b.rows)).map(r=>[r.slug,r.venue]));
    const venues=[...new Set(rows.map(r=>r.venue))].sort();
    const selected=venues.includes(executionHistoryVenue)?executionHistoryVenue:venues.includes('gains')?'gains':venues[0];
    const selectedRows=rows.filter(r=>r.venue===selected);
    const series=selectedRows.filter(r=>typeof r.bps==='number'&&Number.isFinite(r.bps)&&r.bps>=0);
    const fmtCost=v=>executionUnit==='bps'?fmt(v,3)+' bps':usd(v*Number(tierNotional)/10000);
    return panel('Execution cost history','Latest rolling 24h source gauge per UTC day; not realized fills.',selector('executionHistoryPeriod',[['7','7 days'],['30','30 days'],['90','90 days'],['365','365 days']],executionHistoryPeriod)+selector('tierNotional',[1000,10000,100000,1000000].map(n=>[String(n),usd(n)]),String(tierNotional))+(venues.length?selector('executionHistoryVenue',venues.map(v=>[v,v==='gains'?'gTrade':names.get(v)||v]),selected)+chart((selected==='gains'?'gTrade':names.get(selected)||selected)+' · '+tierAsset+' · '+executionDirection(selected),series,'bps',fmtCost):'<p class="sub">No retained observations for this selection yet.</p>')+executionHistoryCoverage(selectedRows,series)+'<p class="sub">'+esc(fmt(h.retained_marks,0))+' archived source observations · '+esc(fmt(h.conflicting_marks,0))+' conflicting marks across all series. Missing or conflicting values are not plotted.</p>');
}
function executionDetail(r,group,other){
    const n=r.size, lev=Number(tierLeverage), comparable=comparableExecutionRows(r,group), best=Math.min(...comparable.map(x=>x.rate)), delta=r.rate-best;
    const referenceMode=executionIsReference(executionBasis);
    const counterpart=other.find(x=>x.slug===r.slug&&x.size===n);
    const matched=!!counterpart&&r.source==='Size-specific gauge'&&sameExecutionObservation(r,counterpart);
    const opening=referenceMode?{...r,rate:r.openingRate,source:r.openingSource}:executionBasis==='fee'?{...r,rate:r.openingRate}:executionBasis==='open'?r:counterpart, spread=referenceMode?counterpart:executionBasis==='fee'?{...r,rate:r.spreadRate}:executionBasis==='spread'?r:counterpart;
    const cost=v=>typeof v==='number'&&Number.isFinite(v)?esc(fmt(v,4)+' bps · '+usd(v*n/10000)):'Unavailable';
    const component=(x,basis)=>{
        if(x)return cost(x.rate)+(x!==r&&!matched&&executionBasis!=='fee'&&!referenceMode?` <small class="sub">(separate observation · ${esc(dt(x.stamp))})</small>`:'');
        const source=basis==='spread'?a().execution_spread:a().opening_cost_tiers;
        return `Unavailable <small class="sub">(${esc(source?.status&&source.status!=='Source observations available'?source.status:'no matching fresh market / size measurement')})</small>`;
    };
    const direct=opening?executionFeeObservation(opening):null;
    const reference=opening&&executionReference(opening);
    const schedule=reference?.schedule;
    const indicative=reference&&(!spread||referenceMode)&&reference.direct;
    const scheduledEstimate=reference&&(!spread||referenceMode)&&schedule;
    const fee=(executionBasis==='fee'||matched)&&opening&&spread&&opening.rate>=spread.rate?cost(opening.rate-spread.rate):`Unavailable <small class="sub">(${esc(!counterpart?'missing cost component':!matched?'source windows do not match':'component averages inconsistent')})</small>`;
    const row=(label,value)=>`<div class="detail-entry"><span>${esc(label)}</span><strong>${value}</strong></div>`;
    return `<p class="sub">${esc(executionDirection(r.slug))} · ${referenceMode?'Indicative cost decomposition':'Rolling 24h source average'}</p><div class="execution-popup-cost"><span>${esc(executionBasis==='reference_fee'?'Reference taker fee':executionBasis==='estimated_spread'?'Estimated spread + impact':executionBasis==='fee'?'Implied fee difference':executionBasis==='open'?'Opening cost':'Spread + impact')}</span><strong>${esc(usd(r.rate*n/10000))}</strong><span>${esc(fmt(r.rate,4))} bps</span></div>`+
        row('Position notional',esc(usd(n)))+row('Modeled leverage',esc(lev+'×'))+row('Modeled margin',esc(usd(n/lev)))+row('Selected cost / margin',esc(pct(r.rate*lev/100)))+
        row('Total opening cost',component(opening,'open'))+row(indicative||scheduledEstimate?'Estimated spread + impact':'Spread + impact (fee excluded)',indicative?cost(reference.spread)+' <small class="sub">(indicative; separate fee window)</small>':scheduledEstimate?cost(schedule.spread)+' <small class="sub">(base-tier estimate)</small>':component(spread,'spread'))+
        row('Implied fee difference',fee)+(schedule?row('Reference taker fee',cost(schedule.fee)+' <small class="sub">('+esc(schedule.tier)+' · checked '+esc(schedule.checked)+' · '+link(schedule.source,'benchmark methodology')+')</small>'):'')+(direct?row('Source taker fee',cost(direct.mean_fee_bps)+' <small class="sub">('+ (direct.source_kind==='asset_page'?'public asset leaderboard · rounded fee':'independent 24h gauge')+' · '+esc(dt(direct.as_of))+')</small>'):'')+row('Funding / borrowing / closing','Not included')+
        row('Same-direction cost gap',referenceMode?'Not ranked — estimates':comparable.length>1?esc(fmt(delta,3)+' bps above minimum'):'No comparable peer at the same timestamp')+
        (r.samples!=null?row('Samples / probe success',esc(fmt(r.samples,0)+' / '+pct(r.success)))+row('p90 opening cost',esc(fmt(r.p90,3)+' bps')):'')+
        `<p class="sub">${esc(r.source)} · ${esc(dt(r.stamp))}. Fee difference is the difference of matched 24h averages, not an independently measured trading fee; sample counts may differ. Modeled margin is not a leverage eligibility check.</p>`;
}
function sizeTiers(){
    const sizes=[1000,10000,100000,1000000],rows=executionMatrixRows(),other=executionMatrixRows(executionBasis==='open'||executionIsReference(executionBasis)?'spread':'open'),venues=[...new Map((executionIsReference(executionBasis)?executionMatrixRows('open'):rows).map(r=>[r.slug,r.name]))].sort((a,b)=>(a[0]==='gains'?-1:b[0]==='gains'?1:a[1].localeCompare(b[1]))),bySize=new Map(sizes.map(n=>[n,rows.filter(r=>r.size===n)]));
    const cell=(slug,n)=>{const group=bySize.get(n),r=group.find(r=>r.slug===slug);if(!r)return '<span class="sub" title="'+(executionIsReference(executionBasis)?'No compatible fee reference and opening cost':'No fresh validated measurement for this venue and size')+'">—</span>';const comparable=comparableExecutionRows(r,group),best=Math.min(...comparable.map(r=>r.rate)),delta=r.rate-best,cls=executionIsReference(executionBasis)||comparable.length<2?'':delta===0?' execution-best':delta>10?' execution-expensive':'',title=(r.slug==='gains'?'gTrade':r.name)+' · '+tierAsset+'/USD';return `<button type="button" class="execution-cell execution-quote${cls}" aria-haspopup="dialog" aria-label="${esc('Execution details: '+title+' '+usd(n))}" data-execution-title="${esc(title)}" data-execution-details="${esc(executionDetail(r,group,other))}">${executionIsReference(executionBasis)?'≈ ':''}${esc(executionUnit==='bps'?fmt(r.rate,3)+' bps':usd(r.rate*n/10000))}</button>`;};
    return panel('Execution cost matrix','24h source averages · not live fill quotes. Gains and GMX average both sides; other venues use buy-side measurements.',`<div class="execution-controls">${selector('tierAsset',[['BTC','BTC / USD'],['ETH','ETH / USD'],['SOL','SOL / USD']],tierAsset)}${selector('tierLeverage',[1,2,5,10,20,50,100].map(v=>[String(v),v+'×']),tierLeverage)}${selector('executionUnit',[['usd','USD'],['bps','Basis points']],executionUnit)}${selector('executionBasis',[['open','Total opening cost'],['spread','Spread + impact (measured)'],['fee','Implied fee difference (matched)'],['estimated_spread','Spread + impact (estimated)'],['reference_fee','Taker fee (reference)']],executionBasis)}</div>`+(!rows.length?callout(executionIsReference(executionBasis)?'No compatible fee references and opening costs for this selection.':executionBasis==='fee'?'No matched opening and spread/impact observations for this selection.':'No fresh measured costs for this selection.'): `<div class="execution-actions"><button type="button" class="execution-expand" aria-haspopup="dialog">⛶ Expand matrix</button></div><div class="execution-matrix">${table(['Position notional',...venues.map(([slug,name])=>slug==='gains'?'gTrade':name)],sizes.map(n=>({n})),({n})=>[`<strong>${esc(usd(n))}</strong><br><span class="sub">${esc(usd(n/Number(tierLeverage)))} margin · ${bySize.get(n).length} venues</span>`,...venues.map(([slug])=>cell(slug,n))])}</div>`)+`<p class="sub">Green = lowest measured within the same direction scope and source timestamp (at least two venues). ≈ = indicative, not ranked. — = unavailable. Hover over a cost for a preview; select it for full details. Leverage changes modeled margin only; funding, borrowing and closing costs are excluded. ${link('https://openchainbench.com/benchmarks/perp-fees','Source & methodology')}</p>`);
}
// The funding source uses legacy latency column names: ETH=value, BTC=p90, SOL=p99.
function fundingMatrixRows(){
    const b=arr(data.benchmarks).find(x=>x.id==='perp-funding');
    if(!freshBenchmark(b)||!['bp','bps'].includes(b.unit)||b.metric!=='Funding cost to hold a long 24h')return [];
    const field={ETH:'value',BTC:'p90',SOL:'p99'}[tierAsset], seen=new Set(), duplicates=new Set(), rows=[];
    if(!field)return [];
    for(const r of arr(b.rows)){
        if(typeof r.slug!=='string'||!r.slug)continue;
        if(seen.has(r.slug))duplicates.add(r.slug);seen.add(r.slug);
        if(['gains','gmx'].includes(r.slug)||benchmarkValue(b,r)===null||typeof r[field]!=='number'||!Number.isFinite(r[field]))continue;
        if(venueFilter!=='all'&&(venueFilter==='cex'?!cex.has(r.venue):!primaryPeers.has(r.venue)))continue;
        rows.push({slug:r.slug,name:r.venue,rate:r[field],stamp:b.as_of});
    }
    return rows.filter(r=>!duplicates.has(r.slug)).sort((a,b)=>(a.slug==='hyperliquid'?-1:b.slug==='hyperliquid'?1:a.name.localeCompare(b.name)));
}
function fundingScenario(rate,hours,side){return rate*hours/24*(side==='short'?-1:1);}
function fundingMatrix(){
    const rows=fundingMatrixRows(), sizes=[1000,10000,100000,1000000], hours=Number(fundingHours), side=fundingSide;
    const cost=(v,n)=>executionUnit==='bps'?fmt(v,4)+' bps':usd(v*n/10000);
    const cell=(r,n)=>{const v=fundingScenario(r.rate,hours,side), title=r.name+' · '+tierAsset+'/USD · funding';const detail=`<p class="sub">Modeled funding only · ${esc(side)} · ${hours}h · constant historical average</p><div class="execution-popup-cost"><strong>${esc(usd(v*n/10000))}</strong><span>${esc(fmt(v,4))} bps</span></div>`+table(['Parameter','Value'],[['Notional',usd(n)],['Source 24h long rate',fmt(r.rate,4)+' bps'],['Estimated funding',v<0?'Received':v>0?'Paid':'Zero'],['Source observation',dt(r.stamp)]],x=>x.map(esc))+'<p class="sub">Opening, closing, borrowing and gas are not included. Actual funding changes over time.</p>';return `<button type="button" class="execution-cell execution-quote" aria-haspopup="dialog" data-execution-title="${esc(title)}" data-execution-details="${esc(detail)}">${esc(cost(v,n))}</button>`;};
    return panel('Funding cost matrix','Funding only · modeled using the source 24h average; not a forecast or all-in holding cost.',`<div class="execution-controls">${selector('fundingSide',[['long','Long'],['short','Short']],side)}${selector('fundingHours',[['1','1 hour'],['8','8 hours'],['24','1 day'],['168','7 days']],fundingHours)}</div>`+(!rows.length?callout('No fresh funding observations for this selection.'): `<div class="execution-actions"><button type="button" class="execution-expand" aria-haspopup="dialog">⛶ Expand matrix</button></div><div class="execution-matrix">${table(['Position notional',...(venueFilter==='cex'?[]:['gTrade']),...rows.map(r=>r.name)],sizes.map(n=>({n})),({n})=>[esc(usd(n)),...(venueFilter==='cex'?[]:['—']),...rows.map(r=>cell(r,n))])}</div>`)+`<p class="sub">${esc(tierAsset)} · ${esc(executionUnit==='bps'?'Basis points':'USD')} · Positive = paid; negative = received. gTrade borrowing and funding are not covered by this comparable feed. ${link('https://openchainbench.com/benchmarks/perp-funding','Source & methodology')}</p>`);
}
function executionComparisonPanel(){
    if(executionIsReference(executionBasis))return '';
    const h=a().execution_history||{}, end=Date.parse(data.completed_at||data.observed_at), rows=arr(h.paired_daily).filter(r=>r.basis===executionBasis&&r.asset===tierAsset&&r.notional_usd===Number(tierNotional)&&typeof r.venue==='string'&&typeof r.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.day)&&executionHistoryInPeriod(r));
    const names=new Map(arr(data.benchmarks).flatMap(b=>arr(b.rows)).map(r=>[r.slug,r.venue]));
    const venues=[...new Set(rows.map(r=>r.venue))].sort(), chosen=venues.includes(executionCompareVenue)?executionCompareVenue:venues.includes('hyperliquid')?'hyperliquid':venues[0];
    if(!chosen)return '';
    const selectedRows=rows.filter(r=>r.venue===chosen);
    const valid=selectedRows.filter(r=>[r.gains_bps,r.peer_bps].every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0)).sort((a,b)=>a.day.localeCompare(b.day));
    const peer=names.get(chosen)||(chosen==='hyperliquid'?'Hyperliquid':chosen), same=valid.length>0&&valid.every(r=>r.same_direction_scope===true), fmtCost=v=>executionUnit==='bps'?fmt(v,3)+' bps':usd(v*Number(tierNotional)/10000);
    const latest=valid.at(-1), summary=latest?table(['Matched observation','gTrade','Peer','Difference (peer − gTrade)'],[latest],r=>[esc(r.day),esc(fmtCost(r.gains_bps)),esc(fmtCost(r.peer_bps)),esc(fmtCost(r.peer_bps-r.gains_bps))]):'<p class="sub">No valid matched observations.</p>';
    return panel('Historical execution comparison','Same source timestamp, market, position size and cost metric. Different direction scopes are descriptive only.',selector('executionCompareVenue',venues.map(v=>[v,names.get(v)||(v==='hyperliquid'?'Hyperliquid':v)]),chosen)+`<p class="sub">${esc(tierAsset)} · ${esc(usd(Number(tierNotional)))} · ${same?'Same direction scope':'Different or unverified direction scopes — not a cost-advantage ranking'}</p>`+executionHistoryCoverage(selectedRows,valid)+summary+(valid.length?chartGroup(chart('gTrade matched execution metric',valid,'gains_bps',fmtCost),chart(peer+' matched execution metric',valid,'peer_bps',fmtCost),chart('Cost difference: '+peer+' minus gTrade',valid,r=>r.peer_bps-r.gains_bps,fmtCost)):''));
}
const marketViews=[['summary','Overview'],['financials','Financials & valuation'],['relative','Relative valuation'],['activity','Volume & activity'],['execution','Trading & execution'],['history','Historical comparison'],['coverage','Data coverage']];
const marketDirect=new Set(['gains-network','hyperliquid-perps','gmx-evm','gmx-solana','ostium','veranta','variational','jupiter-perpetual-exchange','synfutures']);
const marketLabel=(r)=>link(r.source,r.name)+(r.protocol==='gains-network'?' <span class="market-own">GNS</span>':'')+(r.market_cap_source==='https://api.llama.fi/protocols'?' · '+link(r.market_cap_source,'Cap API'):'');
const marketChange=v=>colored(num(v)===null?'—':signed(v)+'%',v);
const periodDays=()=>({ '1d':1,'7d':7,'30d':30,'365d':365 })[valuationPeriod];
function marketRows(){let rows=arr(data.financials);return rows.filter(r=>marketCohort==='all'||marketDirect.has(r.protocol));}
function marketControls(){return `<div class="market-tabs" role="group" aria-label="Market benchmark section">${marketViews.map(([v,label])=>`<button type="button" data-market-view="${v}" aria-pressed="${marketView===v}">${esc(label)}</button>`).join('')}</div>`;}
function marketPeriodContext(){let days=periodDays(),end=new Date(data.observed_at);if(!Number.isFinite(+end))return '';end.setUTCHours(0,0,0,0);if(!days)return '<p class="market-window sub">Source-reported lifetime totals · Different launch dates · May include today</p>';let first=new Date(+end-days*86400000).toISOString().slice(0,10),last=new Date(+end-86400000).toISOString().slice(0,10);return `<p class="market-window sub">Completed UTC days: ${esc(first)} – ${esc(last)} · ${days} days · Growth vs previous equal-length period</p>`;}
function marketPeriodControls(){return `<div class="market-controls">${selector('valuationPeriod',periodOptions,valuationPeriod)}${selector('marketCohort',[['direct','Selected peers'],['all','All tracked protocols']],marketCohort)}</div>`+marketPeriodContext();}
function freshBenchmark(b){let age=Date.parse(data.observed_at)-Date.parse(b?.as_of);return b?.stale===false&&Number.isFinite(age)&&age>=-300000&&age<=7200000;}
function benchmarkValue(b,r){let n=num(r?.value),success=num(r?.success_pct);return freshBenchmark(b)&&n!==null&&success!==null&&success>=50?n:null;}
// Alternative provider is a display fallback only; never mix into canonical ratios.
function alternativeMarketVolume(r,p){
    const v=r.alternative_volume,m=v?.periods?.[p],days=Number.parseInt(p,10),end=String(data.window_utc?.at(-1)||'').slice(0,10);
    if(v?.provider!=='OpenChainBench'||!end||v.end_exclusive_utc!==end||!/^\d+d$/.test(p)||m?.expected_days!==days||m.observed_days!==days||num(m.total_usd)===null||Number(m.total_usd)<0)return null;
    return Number(m.total_usd);
}
function marketVolumeCell(r,p){const canonical=num(r['volume_'+p]),fallback=alternativeMarketVolume(r,p);return canonical!==null?compact(canonical):fallback!==null?compact(fallback)+'<small class="apy-period-return">OpenChainBench</small>':'—';}
function marketMetricCoverage(r,field){let days=periodDays(),p=valuationPeriod,d=r.market_data_coverage?.[field],observed=num(r[field+'_coverage_'+p]),v=num(r[field+'_'+p]);if(d?.status==='policy_excluded'||(r.protocol==='gains-network'&&field==='holder_revenue'))return 'Verified distribution not established';if(v===null&&field==='volume'&&alternativeMarketVolume(r,p)!==null)return 'OpenChainBench · '+days+'/'+days+' days';if(v===null&&d?.status==='api_plan_required')return 'Historical API plan required';if(v===null&&d?.reason==='http_400')return 'Adapter rejected request (400)';if(v===null&&d?.reason==='http_429')return 'Rate limited (429)';if(p==='all')return v===null?'Lifetime unavailable':'Lifetime reported';if(!d)return observed===null?'Coverage not collected':fmt(observed,0)+' / '+days+' days';if(d.status==='api_plan_required')return 'Historical API plan required';if(d.status==='source_unverified')return 'Source identity / health unverified';if(d.status==='source_unavailable')return 'Source unavailable';if(d.status==='no_valid_days')return 'No valid completed days';return fmt(observed,0)+' / '+days+' days';}
const ocbDirectPeers=new Set(['gains','gmx','hyperliquid']);
function ocbPeriodRows(){
    const h=a().free_volume_history||{},days=periodDays(),end=new Date(data.observed_at);if(!Number.isFinite(+end))return [];end.setUTCHours(0,0,0,0);
    const current=Date.parse(h.end_exclusive_utc)===+end;
    return Object.entries(h.venues||{}).filter(([slug])=>marketCohort==='all'||ocbDirectPeers.has(slug)).map(([slug,r])=>{
        const w=r.windows?.[valuationPeriod],v=num(w?.value),complete=!!(days&&current&&w?.observed_days===days&&w?.expected_days===days&&v!==null&&v>=0);
        return {slug,name:r.name||slug,value:complete?v:null,observed:w?.observed_days??0,complete};
    }).sort((a,b)=>(b.value??-1)-(a.value??-1));
}
function perpVolumeComparison(showSelector=false){
    const days=periodDays(),rows=ocbPeriodRows(),valid=rows.filter(r=>r.complete),own=valid.find(r=>r.slug==='gains'),hyper=valid.find(r=>r.slug==='hyperliquid'),rank=r=>1+valid.filter(x=>x.value>r.value).length;
    const controls=showSelector?selector('marketMetric',marketRankOptions,'volume'):'';
    return panel('Perp trading volume comparison','OpenChainBench · same completed UTC period. Venue scopes may overlap; ranks are among reported venue rows, not global market share. Hyperliquid HIP-3 is a separate reported row.',controls+(!days?'<p class="sub">Select a finite period; lifetime volume is not established by this archive.</p>':(valid.length?kpis(kpi('gTrade rank',own?rank(own)+' / '+valid.length:'—','Complete venue windows'),kpi('gTrade volume',compact(own?.value),days+' completed days'),kpi('gTrade / Hyperliquid',pct(safeRatio(own?.value,hyper?.value,100)),'Same provider and period')):'<p class="sub">No complete current-period venue observations. Missing or stale volume is not zero.</p>')+table(['Venue','Rank','Volume','vs gTrade','Coverage'],rows,r=>[esc(r.name),r.complete?fmt(rank(r),0):'—',compact(r.value),mul(safeRatio(r.value,own?.value)),esc(r.observed+' / '+days+(r.complete?'':' · Incomplete / stale'))]))+`<p class="sub">${link('https://openchainbench.com/benchmarks/perp-daily-volume','Volume source')} · ${link('https://kv.openchainbench.com/aggregate/perp-volume/history.json','History')}</p>`);
}
const marketRankOptions=[['revenue','Revenue'],['fees','Fees'],['volume','Trading volume'],['p_revenue','P / revenue']];
function peerRankValue(r,field,p,days){
    if(!days)return null;
    if(field==='p_revenue'){
        if(revenueMultipleUnderReview(r,p))return null;
        const v=num(r['p_revenue_'+p]), status=r.valuation_period_status?.[p]?.revenue;
        return r.valuation_scope_eligible===true&&num(r.market_cap)>0&&num(r['revenue_'+p])>0&&num(r['revenue_coverage_'+p])===days&&(!status||status==='available')&&v!==null&&v>0?v:null;
    }
    const v=num(r[field+'_'+p]);
    return v!==null&&v>=0&&num(r[field+'_coverage_'+p])===days?v:null;
}
// Overview and peer ranking share the same fixed-window validation and period state.
function overviewRevenueMultiple(r,p){
    const days=({'1d':1,'7d':7,'30d':30,'365d':365})[p];
    if(days)return peerRankValue(r,'p_revenue',p,days);
    const v=num(r.p_revenue_all);
    return p==='all'&&r.valuation_scope_eligible===true&&num(r.market_cap)>0&&num(r.revenue_all)>0&&r.valuation_period_status?.all?.revenue==='available'&&v>0?v:null;
}
function registeredMarketSummary(){
    const q=a().news?.pair_status||{},rows=arr(q.rows);
    const unique=new Map();for(const r of rows){if(Number.isSafeInteger(r.index)&&r.index>=0&&!unique.has(r.index))unique.set(r.index,r);}
    const pairs=[...unique.values()],counts=Object.fromEntries(['available','delisted','inactive','unknown'].map(k=>[k,pairs.filter(r=>r.status===k).length]));
    const listed=pairs.filter(r=>r.status==='available'),assets=new Set(listed.map(r=>String(r.pair||'').split('/')[0].trim()).filter(Boolean)),classes=new Set(listed.map(r=>r.asset_class).filter(Boolean));
    return kpis(kpi('Registered markets',pairs.length?fmt(pairs.length,0):'—','Unique registry pair IDs'),kpi('Listed markets',pairs.length?fmt(counts.available,0):'—','Documented · not live tradability'),kpi('Listed base assets',pairs.length?fmt(assets.size,0):'—',classes.size+' documented asset classes','Distinct displayed base symbols among listed pairs; not a count of all financial instruments.'),kpi('Delisted / inactive / unknown',pairs.length?[counts.delisted,counts.inactive,counts.unknown].join(' / '):'—','Registry status · '+dt(q.retrieved_at)));
}
function peerRankCoverage(r,field,p,days){
    if(field!=='p_revenue')return marketMetricCoverage(r,field);
    if(revenueMultipleUnderReview(r,p))return 'Provider anomaly · withheld';
    if(r.valuation_scope_eligible!==true)return 'Token / product scope not aligned';
    if(!(num(r.market_cap)>0))return 'Market cap unavailable';
    if(num(r['revenue_coverage_'+p])!==days)return marketMetricCoverage(r,'revenue');
    if(!(num(r['revenue_'+p])>0))return 'Revenue unavailable or zero';
    const status=r.valuation_period_status?.[p]?.revenue;
    if(status&&status!=='available')return valuationReasonLabels[status]||'Multiple unavailable';
    return peerRankValue(r,field,p,days)===null?'Multiple unavailable':'Complete revenue window';
}
function marketRank(){
    if(marketMetric==='volume'&&Object.keys(a().free_volume_history?.venues||{}).length)return perpVolumeComparison(true);
    const p=valuationPeriod,field=marketMetric,rows=marketRows(),label=marketRankOptions.find(([f])=>f===field)?.[1]||'Revenue',days=periodDays(),multiple=field==='p_revenue',format=multiple?mul:compact;
    const controls=selector('marketMetric',marketRankOptions,field);
    if(!days)return panel('Peer ranking','Use a fixed completed UTC-day period for comparable rankings.',controls+'<p class="sub">Lifetime totals cover different launch dates. Select Day, Week, Month or Year to rank peers.</p>');
    const parents={'gmx':['gmx-evm','gmx-v1-evm','gmx-solana'],'dydx':['dydx-v4'],'hyperliquid':['hyperliquid-perps'],'lighter':['lighter-perps'],'aster':['aster-perps'],'jupiter':['jupiter-perpetual-exchange'],'edgex':['edgex-v2']};
    const value=r=>peerRankValue(r,field,p,days),direction=multiple?1:-1;
    // Prefer a scope-aligned combined valuation if its product-level rows lack a comparable cap.
    // Never rank both an overlapping combined protocol and its components.
    const preferredParents=new Set(multiple?rows.filter(r=>parents[r.protocol]&&value(r)!==null).map(r=>r.protocol):[]);
    const candidates=rows.filter(r=>!Array.from(preferredParents).some(parent=>parents[parent].includes(r.protocol))&&(preferredParents.has(r.protocol)||!parents[r.protocol]?.some(c=>rows.some(x=>x.protocol===c))));
    const measured=candidates.filter(r=>value(r)!==null).sort((a,b)=>direction*(value(a)-value(b)));
    const rank=r=>1+measured.filter(x=>direction*(value(x)-value(r))<0).length,own=measured.find(r=>r.protocol==='gains-network');
    const counts=Object.fromEntries(marketRankOptions.map(([f])=>[f,candidates.filter(r=>peerRankValue(r,f,p,days)!==null).length]));
    const alternatives=marketRankOptions.filter(([f])=>f!==field&&counts[f]>0);
    const unavailable=!measured.length?'<p class="sub">'+(field==='volume'&&candidates.length&&candidates.every(r=>r.market_data_coverage?.volume?.status==='api_plan_required')?'Historical trading volume requires a configured DefiLlama API plan. Rolling 24h native volume is not a comparable calendar-period ranking.':multiple?'No tracked protocol has a comparable P / revenue multiple for this period.':'No tracked protocol has complete observations for the selected metric and period.')+(alternatives.length?' Available rankings: '+alternatives.map(([f,l])=>esc(l)+' ('+counts[f]+')').join(', ')+'. Select one under Rank by.':'')+'</p>':'';
    const displayed=measured.slice(0,10);if(own&&!displayed.includes(own))displayed.push(own);
    return panel('Peer ranking','Ranks are within the selected tracked protocols with complete calendar windows, not the entire market. '+(multiple?'Scope-aligned combined valuations replace overlapping component rows when available; choose All tracked protocols for broader coverage. P / revenue = market capitalization / annualized protocol revenue; lowest multiple first. Only scope-aligned positive multiples with complete revenue windows are ranked. Not a measure of investment quality.':'Overlapping combined protocols are excluded when component products are present. Different product scopes may still limit comparability.'),controls+(measured.length?kpis(kpi('gTrade rank',own?rank(own)+' / '+measured.length:'—',multiple?'Lowest multiple first':label),kpi('Measured peers',fmt(measured.length,0)+' / '+candidates.length,multiple?'Comparable valuation only':'Complete window only'),kpi('gTrade '+label,format(own?value(own):null),multiple?'Annualized selected period':'Selected UTC period'))+marketScaleControl('rankingScale',rankingScale)+comparisonBars(displayed.map(r=>[r.name,value(r),r.protocol==='gains-network'?'accent':'']),format,rankingScale,multiple?'multiple':'value'):unavailable+'<p class="sub">0 of '+candidates.length+' tracked protocols have complete coverage.</p>')+`<details class="holdings-detail"><summary>Ranking & coverage breakdown</summary>${table(['Protocol','Rank',label,'Coverage'],[...measured,...candidates.filter(r=>!measured.includes(r))],r=>[marketLabel(r),measured.includes(r)?fmt(rank(r),0):'—',format(value(r)),esc(peerRankCoverage(r,field,p,days))])}</details>`);
}
function marketSummary(){let g=gains(),p=valuationPeriod,n=nativeVolume(),growth=g['revenue_growth_'+p];let b=arr(data.benchmarks).find(x=>x.id==='perp-fees'),own=arr(b?.rows).find(r=>r.slug==='gains'||r.venue==='Gains'),fee=benchmarkValue(b,own);return revenueReliabilityPanel(g)+panel('gTrade at a glance','Market cap uses our calculated effective supply. Rolling native volume and completed-day fee and revenue histories have different time windows.',kpis(kpi('Calculated market cap',compact(g.market_cap)),kpi('Native rolling 24h volume',compact(n.volume_usd),n.covered_chains+'/4 chains'),kpi('Period fees',compact(g['fees_'+p])),kpi('Period revenue',compact(g['revenue_'+p]),num(growth)===null?'Change unavailable':signed(growth)+'% vs prior period','',growth),kpi(captureLabel,pct(revenueCapture(g,p)),'Same reporting period',captureHelp),kpi('P / revenue',mul(overviewRevenueMultiple(g,p)),p==='all'?'Lifetime ratio':'Annualized run rate','Market cap divided by annualized period protocol revenue. Not earnings or an investment return.'),kpi('Opening cost at $1k',fee===null?'—':fmt(fee,3)+' bps','Source benchmark · 10×')))+marketRank()+panel('Compare selected peers','Use the same completed UTC-day period for fee and revenue comparisons. Protocol scope and missing data are retained.',table(['Protocol','Fees','Revenue',captureLabel,'Revenue change','P / revenue'],marketRows(),r=>[marketLabel(r),compact(r['fees_'+p]),compact(r['revenue_'+p]),captureCell(revenueCapture(r,p)),marketChange(r['revenue_growth_'+p]),mul(overviewRevenueMultiple(r,p))]))+marketDailyVolume()+'<details class="holdings-detail" data-pref="markets/period-totals"><summary>Full period totals &amp; volume source comparison</summary>'+protocolTotals()+'</details>';}
const valuationReasonLabels={policy_excluded:'Distribution unverified',scope_mismatch:'Scope mismatch',market_cap_unavailable:'Market cap unavailable',flow_unavailable:'Flow unavailable',incomplete_window:'Incomplete window',zero_flow:'Zero denominator'};
function valuationPeriodCell(r,field,p){
    if(['fees','revenue'].includes(field)&&revenueMultipleUnderReview(r,p))return '—'+info('Provider anomaly · withheld');
    const status=r.valuation_period_status?.[p]?.[field],v=num(r['p_'+field+'_'+p]);
    if(status&&status!=='available')return '—'+info(valuationReasonLabels[status]||'Unavailable');
    if(v!==null&&v>=0&&num(r.market_cap)>0&&r.valuation_scope_eligible!==false)return mul(v);
    return '—'+info('No valid multiple in this snapshot');
}
function allPeriodValuation(){
    const g=gains(),periods=periodOptions.map(([p,label])=>({p,label}));
    const reference=table(['Separate reference','Fees','Revenue','P / fees','P / revenue'],[g],r=>['Provider-reported 30d',compact(r.reported_fees_30d),compact(r.reported_revenue_30d),mul(reported30dMultiple(r,'fees')),mul(reported30dMultiple(r,'revenue'))])+'<p class="sub">Reference uses provider total30d, not 30 completed UTC days. Excluded from rankings and calendar totals.</p>';
    return panel('gTrade valuation across all periods','Current effective-supply market cap. Day, week, month and year are annualized run rates; all time is an unannualized lifetime ratio. Missing flows and zero denominators are not zero multiples.',table(['Period','Fees','Revenue','P / fees','P / revenue','Revenue days'],periods,r=>[esc(r.label),compact(g['fees_'+r.p]),compact(g['revenue_'+r.p]),valuationPeriodCell(g,'fees',r.p),valuationPeriodCell(g,'revenue',r.p),r.p==='all'?(num(g.revenue_all)!==null?'Source lifetime':'—'):(num(g['revenue_coverage_'+r.p])===null?'—':fmt(g['revenue_coverage_'+r.p],0)+' / '+parseInt(r.p,10))])+reference);
}
function retainedFinancialGaps(){
    const fields=a().recovered_financial_windows?.fields;
    if(!fields)return '';
    const rows=['fees','revenue'].flatMap(field=>['30d','365d'].map(period=>({field,period,...fields[field]?.[period]})));
    return panel('Retained financial history','Missing retained dates are not assumed to be zero. A complete provider window may still be available independently.',table(['Metric','Period','Retained days','Missing dates','Recovered'],rows,r=>[esc(r.field),esc(r.period),fmt(r.retained_days,0),Array.isArray(r.missing_retained_dates)?esc(r.missing_retained_dates.join(', ')||'None'):'—',r.promoted?'Yes':'—']));
}
function marketFinancials(){let p=valuationPeriod,f=marketRows(),days=periodDays();return revenueReliabilityPanel(gains())+allPeriodValuation()+protocolTotals()+perpVolumeComparison()+panel('Protocol financials','DefiLlama completed-period data. Labelled OpenChainBench volume is a separate provider fallback; growth and efficiency remain source-specific. All time is source-reported lifetime. No cross-protocol aggregate because scopes overlap.',table(['Protocol','Volume','Volume change','Fees','Fee change','Revenue','Revenue change',captureLabel],f,r=>[marketLabel(r),marketVolumeCell(r,p),marketChange(r['volume_growth_'+p]),compact(r['fees_'+p]),marketChange(r['fees_growth_'+p]),compact(r['revenue_'+p]),marketChange(r['revenue_growth_'+p]),captureCell(revenueCapture(r,p))]))+(p==='30d'?reportedFinancialComparison(f):'')+revenueCapturePanel(f,p)+panel('Valuation multiples','GNS uses our effective-supply market cap. Peers use source-reported market cap, with multiples only for eligible scopes. Period flows are annualized except lifetime. Not P/E.',table(['Protocol','Market cap','P / fees','P / revenue','P / holder revenue','Valuation coverage'],f,r=>[marketLabel(r),compact(r.market_cap),valuationPeriodCell(r,'fees',p),valuationPeriodCell(r,'revenue',p),valuationPeriodCell(r,'holder_revenue',p),esc(r.valuation_scope_eligible===false?'Token / product scope differs':num(r.market_cap)===null?'Market cap unavailable':num(r['p_revenue_'+p])===null?'Revenue unavailable or zero':r.protocol==='gains-network'?'Calculated GNS market cap':'Comparable registered scope')]))+panel('Operating efficiency','Fee and revenue rates use volume from the same adapter and period. TVL is the latest reported stock, not period-average capital. Gains vault collateral is reported separately in Vault Health.',table(['Protocol','Average daily revenue','Fees / $1M volume','Revenue / $1M volume','Latest TVL','Volume / TVL'],f,r=>[marketLabel(r),compact(days?safeRatio(r['revenue_'+p],days):null),usd(safeRatio(r['fees_'+p],r['volume_'+p],1e6)),usd(safeRatio(r['revenue_'+p],r['volume_'+p],1e6)),compact(r.tvl),mul(safeRatio(r['volume_'+p],r.tvl))]))+holderPolicyPanel()+retainedFinancialGaps()+panel('Coverage & protocol scope','Daily counts for the selected period and reasons for unavailable sources. Annual growth requires 730 completed days. Up to 740 days are collected when available.',table(['Protocol','Volume coverage','Fee coverage','Revenue coverage','Scope'],f,r=>[marketLabel(r),...['volume','fees','revenue'].map(field=>esc(marketMetricCoverage(r,field))+info(r.market_data_coverage?.[field]?.first_day?'Available '+r.market_data_coverage[field].first_day+' to '+r.market_data_coverage[field].last_day+' UTC':'No verified dates')),esc(r.scope)]));}
function revenueCapturePanel(rows,p){
    const measured=rows.filter(r=>revenueCapture(r,p)!==null).sort((a,b)=>revenueCapture(b,p)-revenueCapture(a,p));
    return panel(captureLabel,captureHelp,kpis(kpi('gTrade',pct(revenueCapture(gains(),p)),'Selected period',captureHelp),kpi('Available protocols',measured.length+' / '+rows.length,'Both fees and revenue required'))+bars(measured.map(r=>[r.name,revenueCapture(r,p),r.protocol==='gains-network'?'accent':'']),pct,Math.max(100,...measured.map(r=>revenueCapture(r,p))))+`<p class="sub">${esc(captureHelp)} Protocol scopes may differ. ${link('https://defillama.com/fees','Source: DeFiLlama fees and revenue')}</p>`+table(['Protocol','Reported fees','Protocol revenue',captureLabel,'Source status'],[...measured,...rows.filter(r=>!measured.includes(r))],r=>[marketLabel(r),compact(r['fees_'+p]),compact(r['revenue_'+p]),captureCell(revenueCapture(r,p)),esc(revenueCapture(r,p)===null?'Unavailable / incomplete':revenueCapture(r,p)>100?'Review source':'Available')]));
}
function marketDailyVolume(){let b=arr(data.benchmarks).find(x=>x.id==='perp-daily-volume'),rows=arr(b?.rows),valid=freshBenchmark(b)&&b?.unit==='usd'&&String(b.as_of).slice(0,10)===String(data.observed_at).slice(0,10);let unique=new Map(),dupes=new Set();for(let r of rows){let k=r.slug||r.venue,v=benchmarkValue(b,r);if(unique.has(k))dupes.add(k);unique.set(k,{...r,amount:valid&&v!==null&&v>=0?v:null});}let available=[...unique.entries()].filter(([k,r])=>!dupes.has(k)&&r.amount!==null).map(([k,r])=>r).sort((a,b)=>b.amount-a.amount),total=available.reduce((s,r)=>s+r.amount,0);return panel('Completed UTC-day trading volume','OpenChainBench last completed UTC day. Shares refer only to the non-duplicate reported rows, not total DEX market share. Venue coverage and scope differ.',`<p class="sub">${valid?esc(dt(b.as_of)):'Current benchmark unavailable'} · ${link('https://openchainbench.com/benchmarks/perp-daily-volume','Source & methodology')}</p>`+kpis(kpi('Total reported volume',compact(available.length?total:null),available.length+' distinct reported venues','Observed subtotal only; excludes missing and duplicate rows. Shared venue scopes may overlap. Not total market volume.'))+table(['Venue','Volume','Share of reported rows'],available,r=>[esc(r.venue),compact(r.amount),pct(safeRatio(r.amount,total,100))]));}
function marketActivity(){let n=nativeVolume();return perpVolumeComparison()+panel('Gains native trading volume','Official rolling windows. The aggregate needs all four fresh core chains. Do not mix with completed-day volume.',kpis(kpi('Rolling 24h volume',compact(n.volume_usd),n.covered_chains+'/4 core chains'),kpi('Reported trades',fmt(n.trades,0),'Rolling 24h'),kpi('Volume per reported trade',usd(n.volume_per_reported_trade_usd),'Source-defined trade count'))+table(['Chain','Window','Volume','Trades','Volume / trade','Source'],arr(a().native_volume),r=>[esc(chain(r.chain)),esc(r.window),compact(r.volume_usd),fmt(r.trades,0),usd(safeRatio(r.volume_usd,r.trades)),link(r.source,'API')]))+'<details class="holdings-detail" data-pref="markets/volume-source-details"><summary>Other volume sources &amp; coverage</summary>'+marketDailyVolume()+freeVolumePanel()+ocbVolumes()+freeVolumeAudit()+'</details>'+marketSourcePanel('perp-amm-volume-share','AMM and oracle-based competitors')+marketSourcePanel('perp-volume-oi-ratio','Volume / open interest')+marketSourcePanel('perp-active-markets','Tradable markets')+marketSourcePanel('perp-liq-rate','30-day liquidation rate');}
function marketSourcePanel(id,title){let b=arr(data.benchmarks).find(x=>x.id===id),rows=arr(b?.rows).filter(r=>benchmarkValue(b,r)!==null);return panel(title,'Source-defined statistics. Only fresh observations with at least 50% probe success are displayed. Liquidation rate and turnover are descriptive, not universally better when higher or lower.',`<p class="sub">${freshBenchmark(b)?esc(dt(b.as_of)):'Current source unavailable'} · ${link('https://openchainbench.com/benchmarks/'+id,'Source & methodology')}</p>`+table(['Venue','Value','Unit','Probe success'],rows,r=>[esc(r.venue),b.unit==='usd'?compact(r.value):fmt(r.value,3),esc(b.unit),pct(r.success_pct)]));}
function comparisonChart(title,left,right,leftLabel,rightLabel,source='DefiLlama',format=usd,axisFormat=compact,scale=marketHistoryScale){
    const log=scale==='log';
    const valid=series=>series.map(([d,v])=>({d:Date.parse(d),v:num(v)})).filter(p=>Number.isFinite(p.d)&&p.v!==null&&p.v>=0).sort((a,b)=>a.d-b.d);
    const all=[...valid(left),...valid(right)],plotted=all.filter(p=>!log||p.v>0);
    const note=log?'Shared logarithmic scale. Zero and missing observations are not plotted.':'Shared linear scale starts at zero. Missing days remain gaps.';
    if(!plotted.length)return panel(title,'Daily completed UTC-day observations from '+source+'. '+note,'<p class="empty">No plottable observations for this scale.</p>');
    const t0=Math.min(...all.map(p=>p.d)),t1=Math.max(...all.map(p=>p.d)),min=Math.min(...plotted.map(p=>p.v)),max=Math.max(...plotted.map(p=>p.v));
    const lo=log?Math.floor(Math.log10(min))-1:0,hi=log?Math.ceil(Math.log10(max)):Math.max(max,1),x=d=>42+(t1===t0?167:(d-t0)/(t1-t0)*334),y=v=>140-108*(log?(Math.log10(v)-lo)/(hi-lo):v/hi);
    const plot=(series,cls,label)=>{let p=valid(series).filter(p=>!log||p.v>0);return `<g class="${cls}">${p.slice(1).map((q,i)=>q.d-p[i].d===86400000?`<line x1="${x(p[i].d)}" y1="${y(p[i].v)}" x2="${x(q.d)}" y2="${y(q.v)}"/>`:'').join('')}${p.map(q=>`<circle cx="${x(q.d)}" cy="${y(q.v)}" r="2" ${pointAttrs(q.d,format(q.v),label)}></circle>`).join('')}</g>`};
    return panel(title,'Daily completed UTC-day observations from '+source+'. '+note,`<p class="sub">${esc(log?'Logarithmic y-axis · nonpositive values not plotted':'Linear y-axis')}</p><div class="market-legend"><span>${esc(leftLabel)} · ${left.length} days</span><span>${esc(rightLabel)} · ${right.length} days</span></div><svg class="trend market-compare" viewBox="0 0 400 180" role="img" aria-label="${esc(title)}"><g class="chart-grid"><path d="M42 32H376M42 86H376M42 140H376"/></g>${plot(left,'market-line-own',leftLabel)}${plot(right,'market-line-peer',rightLabel)}<g class="chart-text"><text x="42" y="20">${esc(axisFormat(log?10**hi:hi))}</text><text x="42" y="155">${esc(axisFormat(log?10**lo:0))}</text><text x="42" y="172">${esc(new Date(t0).toISOString().slice(0,10))}</text><text x="376" y="172" text-anchor="end">${esc(new Date(t1).toISOString().slice(0,10))}</text></g></svg>`).replace('class="panel"','class="panel chart-card"');
}
function selectedHistoryPeer(){const peers=arr(data.financials).filter(r=>r.protocol!=='gains-network');return peers.find(r=>r.protocol===marketPeer)||peers.find(r=>r.protocol==='hyperliquid-perps')||peers.find(r=>r.protocol==='hyperliquid')||peers[0];}
function marketHistory(){let peers=arr(data.financials).filter(r=>r.protocol!=='gains-network'),peer=selectedHistoryPeer(),h=a().market_history?.protocols||{},days=periodDays(),end=new Date(data.observed_at);end.setUTCHours(0,0,0,0);let cutoff=days?Number(end)-days*86400000:-Infinity;let series=(slug,field)=>arr(h[slug]?.[field]?.days).filter(r=>Array.isArray(r)&&r.length===2&&Date.parse(r[0])>=cutoff&&Date.parse(r[0])<Number(end));return panel('Compare daily history','Choose a peer and reporting period. Each comparison uses one shared scale and like-source calendar data.',selector('marketPeer',peers.map(r=>[r.protocol,r.name]),peer?.protocol||'')+selector('marketHistoryMetric',[['fees','Fees'],['revenue','Revenue'],['capture','Revenue / fees']],marketHistoryMetric)+marketScaleControl('marketHistoryScale',marketHistoryScale)+chartGroup(marketHistoryMetric!=='capture'?comparisonChart('Daily '+marketHistoryMetric+' comparison',series('gains-network',marketHistoryMetric),series(peer?.protocol,marketHistoryMetric),'Gains',peer?.name||'Peer'):comparisonChart('Daily revenue as % of reported fees',captureHistory(series('gains-network','fees'),series('gains-network','revenue'),h['gains-network']?.fees,h['gains-network']?.revenue),captureHistory(series(peer?.protocol,'fees'),series(peer?.protocol,'revenue'),h[peer?.protocol]?.fees,h[peer?.protocol]?.revenue),'Gains',peer?.name||'Peer','DeFiLlama',pct,pct,'linear')))+'<details class="holdings-detail"><summary>DeFiLlama volume history (API plan)</summary>'+comparisonChart('Daily volume comparison · DeFiLlama',series('gains-network','volume'),series(peer?.protocol,'volume'),'Gains',peer?.name||'Peer')+'</details>'+panel('Gains daily history','Own daily flows and effective-supply valuation are kept separate from third-party rolling observations.',historyCharts());}
function impliedGnsPrice(cap,effectiveSupply){
    const c=num(cap),q=num(effectiveSupply);
    return c!==null&&c>0&&q!==null&&q>0&&Number.isFinite(c/q)?c/q:null;
}
function scenarioPrice(v){return num(v)===null?'—':'$'+fmt(v,Math.abs(v)<0.01?8:4);}
function marketCapEvidence(r){
    if(r.protocol==='gains-network')return '<a href="#supply">GNS supply basis</a> · <a href="#sources">Price evidence</a>';
    if(/^https:\/\//i.test(r.market_cap_source||''))return link(r.market_cap_source,'Market cap source');
    return 'Source not recorded';
}
// Explicit registry relationships only. GMTrade / GMX Solana has a distinct
// registered token (GT), so do not alias it to GMX. Never merge financial flows.
const valuationParents=Object.freeze({'hyperliquid-perps':'hyperliquid','jupiter-perpetual-exchange':'jupiter','aster-perps':'aster','lighter-perps':'lighter','edgex-v2':'edgex','dydx-v4':'dydx','gmx-evm':'gmx','gmx-v1-evm':'gmx'});
function valuationParent(r,rows){const slug=valuationParents[r?.protocol];return slug?rows.find(p=>p.protocol===slug&&num(p.market_cap)>0):null;}
function scenarioRows(rows){return rows.filter(r=>!valuationParent(r,rows));}
function capScopeNote(r,rows){const parent=valuationParent(r,rows);return parent?'<small class="scenario-scope">Broader valuation: '+marketLabel(parent)+' · '+compact(parent.market_cap)+' (not product-only)</small>':'';}
let scenarioScale='log',relativeScale='log',rankingScale='log',marketHistoryScale='log';
function comparisonBars(rows,format,scale,axis='value'){
    const clean=rows.map(([n,v,c])=>[n,num(v)!==null&&num(v)>=0?num(v):null,c]);
    if(scale==='linear')return bars(clean,format);
    const values=clean.map(r=>r[1]).filter(v=>v!==null&&v>0);
    const lo=values.length?Math.floor(Math.log10(Math.min(...values)))-1:0,hi=values.length?Math.ceil(Math.log10(Math.max(...values))):1;
    return `<p class="sub">Logarithmic ${esc(axis)} axis · ${esc(format(10**lo))} to ${esc(format(10**hi))} · Zero and missing values have no bar.</p>`+clean.map(([name,v,cl])=>`<div class="barrow"><span>${esc(name)}</span><div class="track" role="img" aria-label="${esc(name+' '+format(v))}">${v>0?`<div class="fill ${cl||''}" style="width:${Math.max(0,Math.min(100,100*(Math.log10(v)-lo)/(hi-lo)))}%"></div>`:''}</div><b>${esc(format(v))}</b></div>`).join('');
}
const marketScaleControl=(id,value)=>selector(id,[['log','Logarithmic'],['linear','Linear']],value);
function scenarioPriceBars(rows,scale){
    if(scale==='linear')return bars(rows,scenarioPrice);
    const values=rows.map(r=>r[1]).filter(v=>Number.isFinite(v)&&v>0);
    if(!values.length)return '';
    const lo=Math.floor(Math.log10(Math.min(...values)))-1,hi=Math.ceil(Math.log10(Math.max(...values)));
    return `<p class="sub">Logarithmic price axis · ${esc(scenarioPrice(10**lo))} to ${esc(scenarioPrice(10**hi))} · equal distances represent equal price ratios.</p>`+rows.map(([name,v,cl])=>`<div class="barrow"><span>${esc(name)}</span><div class="track" role="img" aria-label="${esc(name+' '+scenarioPrice(v))}"><div class="fill ${cl||''}" style="width:${100*(Math.log10(v)-lo)/(hi-lo)}%"></div></div><b>${esc(scenarioPrice(v))}</b></div>`).join('');
}
function impliedGnsPanel(rows,selected){
    const m=audit().valuation||{},q=num(m.effective_supply_gns),mark=num(m.price_usd),ownCap=num(m.market_cap_usd),price=r=>impliedGnsPrice(r?.market_cap,q),ratio=r=>price(r)!==null&&mark!==null&&mark>0?safeRatio(price(r),mark):null;
    const parent=valuationParent(selected,rows),peer=parent||selected,unique=scenarioRows(rows),grouped=rows.filter(r=>valuationParent(r,rows));
    const priced=unique.filter(r=>price(r)!==null).sort((a,b)=>price(b)-price(a));
    const basis=q===null?'Supply unavailable':m.apechain_included?'Escrow-adjusted five-chain effective supply':'Four-chain effective supply';
    return panel('GNS price at competitor market caps','Hypothetical GNS token price at another protocol’s reported token market capitalization, holding our effective GNS supply constant. Not a forecast, price target or estimate of fair value.',
        `<p>Competitor market cap ÷ effective GNS supply. Circulating supply may differ from our effective-supply estimate. Known product components are grouped under their broader valuation when that cap is available.</p>`+
        selector('scenarioPeer',unique.filter(r=>r.protocol!=='gains-network').map(r=>[r.protocol,r.name+(num(r.market_cap)>0?'':' · cap unavailable')]),peer?.protocol||'')+
        (parent?`<p class="sub">${esc(selected.name)} uses ${marketLabel(parent)} for this hypothetical market-cap scenario only. Product-level fee and revenue multiples are unchanged.</p>`:'')+
        kpis(kpi('Implied GNS price',scenarioPrice(price(peer)),peer?.name||'No peer selected'),kpi('Selected market cap',compact(peer?.market_cap),peer?.name||'No peer selected'),kpi('Implied / current price',mul(ratio(peer)),'Hypothetical price multiple'),kpi('Current GNS price',scenarioPrice(mark),'Pinned Arbitrum price mark'),kpi('Effective GNS used',fmt(q,2),basis))+
        `<p class="sub">${esc(dt(data.observed_at))} · Current calculated GNS market cap ${compact(ownCap)} · <a href="#supply">Verify effective supply</a> · <a href="#sources">Verify pinned observations</a>. ${peer?marketCapEvidence(peer):''}</p>`+
        selector('scenarioScale',[['log','Logarithmic'],['linear','Linear']],scenarioScale)+
        (priced.length?scenarioPriceBars(priced.map(r=>[r.name,price(r),r.protocol==='gains-network'?'accent':'']),scenarioScale):'<p class="empty">No positive market cap and effective supply available for a scenario.</p>')+
        table(['Protocol / token scope','Reported market cap','Implied GNS price','Price multiple','Market cap evidence'],[...priced,...unique.filter(r=>!priced.includes(r))],r=>[marketLabel(r)+'<small class="scenario-scope">'+esc(r.scope||'Scope not recorded')+'</small>',compact(r.market_cap),scenarioPrice(price(r)),mul(ratio(r)),marketCapEvidence(r)])+
        (grouped.length?`<details><summary>Product components grouped under broader valuations (${grouped.length})</summary><p>These are still tracked separately for trading activity and financials. No market caps are added together or assigned to product-level financial flows.</p>`+table(['Product','Broader valuation','Reported broader market cap','Evidence'],grouped,r=>{const p=valuationParent(r,rows);return [marketLabel(r),marketLabel(p),compact(p.market_cap),marketCapEvidence(p)];})+'</details>':'')+
        `<p class="sub">Market cap-only scenarios can be shown even if a fee/revenue multiple is unavailable or scope-ineligible. Unverified token scopes remain labeled. Missing or nonpositive market caps or supply yield no scenario. No FDV is substituted.</p>`);
}
function relativeValuation(){
    const reported=relativeBasis==='reported', p=reported?'30d':valuationPeriod, field=relativeMetric, prefix=reported?'reported_':'', flowKey=prefix+field+'_'+p, multipleKey=prefix+'p_'+field+'_'+p;
    const rows=arr(data.financials), own=rows.find(r=>r.protocol==='gains-network')||{}, base=num(own[multipleKey]);
    const scope=r=>r.valuation_scope_eligible===true?'Registered token/protocol scope':r.valuation_scope_eligible===false?'Scope not aligned':'Scope not verified';
    const multiple=r=>r.valuation_scope_eligible===true?num(r[multipleKey]):null;
    const valid=rows.filter(r=>multiple(r)!==null&&multiple(r)>0).sort((a,b)=>multiple(a)-multiple(b));
    const selected=rows.find(r=>r.protocol===relativePeer&&r.protocol!=='gains-network')||rows.find(r=>r.protocol==='hyperliquid'&&num(r.market_cap)>0)||rows.find(r=>r.protocol==='dydx'&&num(r.market_cap)>0)||rows.find(r=>r.protocol!=='gains-network'&&num(r.market_cap)>0)||rows.find(r=>r.protocol!=='gains-network');
    const periodLabel=reported?'Provider-reported 30d':p==='all'?'Lifetime (not annualized)':p+' completed UTC days';
    const label=field==='revenue'?'Revenue':field==='fees'?'Fees':'Holder revenue';
    const relative=r=>safeRatio(multiple(r),base), capRel=r=>safeRatio(r.market_cap,own.market_cap), flowRel=r=>safeRatio(r[flowKey],own[flowKey]);
    const peers=rows.filter(r=>r.protocol!=='gains-network');
    const pair=[own,selected].filter(r=>r&&r.protocol);
    return panel('Relative valuation — gTrade reference','Compare market capitalization and the same fee or revenue measure. Provider-reported 30d is distinct from complete UTC-day windows. Combined products can include non-perps activity; this is a protocol valuation comparison, not a pure perps ranking.',
        `<div class="market-controls">${selector('relativeBasis',[['reported','Provider-reported 30 days'],['calendar','Completed UTC days']],relativeBasis)}${reported?'':selector('valuationPeriod',periodOptions,valuationPeriod)}${selector('relativeMetric',[['revenue','P / revenue'],['fees','P / fees'],['holder_revenue','P / holder revenue']],field)}${selector('relativePeer',peers.map(r=>[r.protocol,r.name+(num(r.market_cap)>0?' · cap available':' · cap unavailable')+(multiple(r)===null?' · multiple unavailable':'')]),selected?.protocol||'')}</div>`+
        `<p class="sub">${esc(periodLabel)} · ${p==='all'?'Unannualized':'Annualized run rate (365 / days)'} · GNS effective-supply market cap</p>`+`<details><summary>How to interpret this comparison</summary><p>Market cap measures token value, not protocol assets. P / revenue divides market cap by annualized protocol revenue; P / fees uses all recorded fees; holder revenue uses verified distributions where available. Revenue is not profit. The same period and denominator are required. Lower multiples can reflect differences in growth, risk, token rights or product scope.</p></details>`+
        kpis(...pair.flatMap(r=>[kpi(r.name+' market cap',compact(r.market_cap),valuationParent(r,rows)?'Broader cap shown in scenario below':''),kpi(r.name+' P / '+label.toLowerCase(),mul(multiple(r)),compact(r[flowKey])+' '+label.toLowerCase()),kpi(r.name+' revenue / fees',pct(revenueCapture(r,p,reported)),'Same time basis',captureHelp)]),kpi('Peer market cap / GNS',mul(capRel(selected||{})),'','Peer market cap divided by GNS market cap. This measures relative size, not relative value.'),kpi('Peer '+label.toLowerCase()+' / GNS',mul(flowRel(selected||{})),'Same reporting basis'),kpi('Peer multiple / GNS',mul(relative(selected||{})),'','Peer multiple divided by GNS multiple. A higher number is not proof that GNS is undervalued.'))+
        marketScaleControl('relativeScale',relativeScale)+chartGroup(panel('Market capitalization','USD',comparisonBars(pair.map(r=>[r.name,r.market_cap,r.protocol==='gains-network'?'accent':'']),compact,relativeScale)),panel(label+' — selected period','USD',comparisonBars(pair.map(r=>[r.name,r[flowKey],r.protocol==='gains-network'?'accent':'']),compact,relativeScale)),panel('P / '+label.toLowerCase(),'Multiple',comparisonBars(pair.map(r=>[r.name,multiple(r),r.protocol==='gains-network'?'accent':'']),mul,relativeScale))))+
        impliedGnsPanel(rows,selected)+
        panel('All tracked valuations','Missing data and unmatched scopes remain unavailable. Parent and component rows are separate observations, not additive. Holder revenue is not the same as protocol revenue.',table(['Protocol','Market cap',label,'P / '+label.toLowerCase(),captureLabel,'Market cap / GNS',label+' / GNS','Multiple / GNS','Scope'],[...valid,...rows.filter(r=>!valid.includes(r))],r=>[marketLabel(r),compact(r.market_cap)+capScopeNote(r,rows),compact(r[flowKey]),mul(multiple(r)),captureCell(revenueCapture(r,p,reported)),mul(capRel(r)),mul(flowRel(r)),mul(relative(r)),esc(scope(r)+' · '+(r.scope||''))]))+
        panel('Valuation multiples across measured peers','Only positive, registered-scope multiples. Broader product scopes are included and labeled above.',comparisonBars(valid.map(r=>[r.name,multiple(r),r.protocol==='gains-network'?'accent':'']),mul,relativeScale));
}
function marketCoverage(){
    const rows=arr(data.financials),p=valuationPeriod,days=periodDays(),registry=a().market_registry_coverage||{},requested=arr(registry.requested),collected=arr(registry.collected),fields=[['Volume','volume'],['Fees','fees'],['Revenue','revenue'],['Holder revenue','holder_revenue'],['Market cap','market_cap'],['TVL','tvl'],['P / revenue','p_revenue']];
    const key=f=>['market_cap','tvl'].includes(f)?f:f+'_'+p;
    const count=f=>rows.filter(r=>num(r[key(f)])!==null).length;
    const reason=(r,f)=>{if(num(r[key(f)])!==null)return 'Available';if(f==='market_cap')return valuationParent(r,rows)?'Broader valuation available: '+valuationParent(r,rows).name+' (not product-only)':'No market-cap observation';if(f==='tvl')return 'No TVL observation';if(f==='p_revenue')return r.valuation_scope_eligible!==true?'Token / product scope not aligned':num(r.market_cap)===null?'Market cap missing':num(r['revenue_'+p])===null?'Revenue window missing':'Revenue zero or ratio unavailable';return marketMetricCoverage(r,f);};
    const bs=arr(data.benchmarks),usable=b=>arr(b.rows).filter(r=>benchmarkValue(b,r)!==null).length;
    return panel('Financial data availability','Counts include known zero values. Missing is not zero. Denominator is published protocol entries, including overlapping scopes; not market coverage.',
      kpis(kpi('Published entries',fmt(rows.length,0)),kpi('Requested in snapshot',requested.length?fmt(requested.length,0):'—'),kpi('Collected in snapshot',requested.length?fmt(collected.length,0):'—'))+
      (requested.length?'<p class="sub">Not collected: '+esc(requested.filter(x=>!collected.includes(x)).join(', ')||'None')+'</p>':'<p class="sub">Registry request metadata not present in this snapshot.</p>')+
      bars(fields.map(([l,f])=>[l,rows.length?count(f)/rows.length*100:null]),pct,100)+
      table(['Metric','Available','Missing'],fields,([l,f])=>[esc(l),fmt(count(f),0)+' / '+rows.length,fmt(rows.length-count(f),0)]))+
      panel('Missing-value diagnostics','Use this table to identify unavailable observations, missing completed days or intentionally ineligible valuation scopes.',table(['Protocol',...fields.map(([l])=>l)],rows,r=>[marketLabel(r),...fields.map(([,f])=>esc(reason(r,f)))]))+
      panel('Execution benchmark availability','Usable rows require fresh observations relative to the snapshot and at least 50% probe success. Measured and ranked counts are distinct.',table(['Benchmark','Source measured','Source ranked','Usable rows','Status','Source'],bs,b=>[esc(benchmarkLabels[b.id]||b.id),fmt(b.source_measured,0),fmt(b.source_ranked,0),fmt(usable(b),0)+' / '+arr(b.rows).length,esc(!freshBenchmark(b)?'Stale / unavailable':b.source_ranked===0&&b.source_measured>0?'Measured, intentionally unranked':!arr(b.rows).length?'No rows published':usable(b)===0?'No eligible rows':'Available'),link(b.source,'Methodology')]))+
      panel('How to improve coverage','Actions are optional. No private credentials should be sent to the dashboard or shared in chat.',`<p>Historical derivatives volume: configure LLAMA_API_KEY locally only if you already have an API plan. ${link('https://api-docs.defillama.com/','API documentation')}</p><p>Missing fee or revenue adapters: verify the source protocol identifier and available data type. Missing market cap: verify token identity and circulating supply, then align token and product scope.</p><p>OpenChainBench leverage terms are deliberately unranked. ${link('https://openchainbench.com/benchmarks/perp-max-leverage-terms','View source terms')}. Longer histories require source backfill or accumulated daily observations.</p>`);
}
function marketVerification(){return panel('Verify financial sources','Direct protocol pages and API endpoints for the selected cohort. A source may require a subscription or return no data; source availability is not asserted by the link.',table(['Protocol','Fees API','Revenue API','Volume endpoint','Market-cap source'],marketRows(),r=>{let slug=encodeURIComponent(r.protocol),base='https://api.llama.fi/summary/fees/'+slug;return [link('https://defillama.com/protocol/'+slug,r.name),link(base+'?dataType=dailyFees','Fees JSON'),link(base+'?dataType=dailyRevenue','Revenue JSON'),link('https://api.llama.fi/summary/derivatives/'+slug,'Derivatives JSON'),r.protocol==='gains-network'?'<a href="#supply">Calculated supply evidence</a>':link(r.market_cap_source||'https://api.llama.fi/protocol/'+slug,'Market cap')];}));}
function marketHealthState(r, now=Date.now()){
    if(r.provider_stale===true)return 'Provider stale';
    if(r.cadence!=='daily')return sourceAgeState(r.observed_at,now);
    const age=now-Date.parse(r.observed_at);
    return !Number.isFinite(age)?'Unknown':age< -300000?'Clock mismatch':age>=172800000?'Stale':age>=86400000?'Delayed':'Fresh';
}
function marketHealthPanel(groups){
    const rows=arr(a().market_source_health).filter(r=>r&&groups.includes(r.group));
    return `<details class="holdings-detail"><summary>Data health (${rows.length} checks)</summary>`+ (rows.length?healthRowsTable(rows.map(r=>({...r,freshness:marketHealthState(r)}))):callout('Source diagnostics not published yet.'))+'</details>';
}
function pairTransitionLabel(r){
    if(r.new_status==='available'&&r.previous_status==='inactive')return 'Documented reactivation';
    if(r.new_status==='available'&&r.previous_status==='delisted')return 'Documented relisting';
    if(r.new_status==='inactive')return 'Documented inactivity';
    if(r.new_status==='delisted')return 'Documented delisting';
    return r.kind;
}
function marketSources(){
    const src=[['DeFiLlama perps','https://defillama.com/perps'],['DeFiLlama API docs','https://api-docs.defillama.com/'],['OpenChainBench perps','https://openchainbench.com/perps'],['OpenChainBench methodology','https://openchainbench.com/methodology'],['Gains native platform','https://gains.trade/']];
    return `<details class="holdings-detail" data-pref="markets/source-links"><summary>Data sources</summary><p class="sub">Snapshot ${esc(dt(data.observed_at))} · ${src.map(([l,u])=>link(u,l)).join(' · ')}</p></details>`;
}
function freeVolumePanel(){let h=a().free_volume_history||{},rows=Object.entries(h.venues||{}).map(([slug,r])=>({slug,...r})),p=valuationPeriod==='all'?'365d':valuationPeriod;let source=h.source||'https://openchainbench.com/benchmarks/perp-daily-volume';return panel('Free completed-day volume archive','OpenChainBench source-specific history. Totals require every day of the window; do not combine this series with DeFiLlama or infer lifetime volume. Different venue scopes can overlap.',`<p class="sub">Through ${esc(h.end_exclusive_utc||'—')} (exclusive) · ${link(source,'Source & methodology')} · ${link(h.api_source||'https://openchainbench.com/api/stat/perp-daily-volume','Daily rankings JSON')} · ${link(h.history_api||'https://kv.openchainbench.com/aggregate/perp-volume/history.json','Historical JSON')} · ${esc(h.status==='provider_history'?'Provider history: '+dt(h.provider_generated_at):'Retained snapshot fallback')}</p>`+table(['Venue','1d volume','7d volume','30d volume','365d volume','Selected window coverage','Reported upstream'],rows,r=>[link('https://openchainbench.com/products/'+encodeURIComponent(r.slug),r.name),...['1d','7d','30d','365d'].map(k=>compact(r.windows?.[k]?.value)),esc((r.windows?.[p]?.observed_days??0)+' / '+(r.windows?.[p]?.expected_days??'—')),esc(r.upstream||'Rankings / retained archive')])+`<p class="sub">${rows.length} venues with retained observations. A dash means an incomplete window, not zero.</p>`);}
function freeVolumeAudit(){let h=a().free_volume_history||{},p=valuationPeriod,rows=Object.entries(h.venues||{}).map(([slug,r])=>({slug,...r,w:r.windows?.[p]})),own=rows.find(r=>r.slug==='gains')?.w?.value;return panel('Volume comparison & missing dates','Same OpenChainBench completed UTC window only. Ratios require complete windows for both venues; venue scopes may overlap. Older retained observations without provenance are marked unknown.',p==='all'?'<p>Lifetime volume is not established by this archive. Select a finite period.</p>':table(['Venue','Volume / gTrade','Provider days','Snapshot days','Unknown origin','Missing UTC dates'],rows,r=>{let w=r.w||{},v=num(w.value),g=num(own),missing=w.missing_dates;return [esc(r.name),v!==null&&g!==null&&g>0?esc((v/g).toFixed(2)+'×'):'—',esc(w.provider_days??'—'),esc(w.snapshot_days??'—'),esc(w.unknown_origin_days??'—'),Array.isArray(missing)?(missing.length?`<details><summary>${missing.length} missing</summary>${esc(missing.join(', '))}</details>`:'None'):'Not recorded']})+`<p>${link(h.history_api||'https://kv.openchainbench.com/aggregate/perp-volume/history.json','Verify provider history')} · ${link(h.api_source||'https://openchainbench.com/api/stat/perp-daily-volume','Verify current daily ranking')}</p>`);}
function freeVolumeCharts(){const h=a().free_volume_history?.venues||{},peerMap={'dydx-v4':'dydx','dydx':'dydx','hyperliquid-perps':'hyperliquid','hyperliquid':'hyperliquid','aster-perps':'aster','aster':'aster','lighter-perps':'lighter','lighter':'lighter','gmx-evm':'gmx','extended-perps':'extended','orderly':'orderly','aevo':'aevo','paradex':'paradex'},slug=peerMap[selectedHistoryPeer()?.protocol],peer=h[slug],days=periodDays(),end=Date.parse(a().free_volume_history?.end_exclusive_utc),cutoff=days?end-days*86400000:-Infinity,filter=r=>arr(r?.days).filter(([d])=>Date.parse(d)>=cutoff&&Date.parse(d)<end);return panel('Perp volume history','OpenChainBench · same selected peer where available. Venue and protocol scopes can differ. DeFiLlama historical volume is collected only with an API key.',`<p>${link('https://openchainbench.com/benchmarks/perp-daily-volume','Source & methodology')} · ${link('https://kv.openchainbench.com/aggregate/perp-volume/history.json','Historical JSON')}</p>`+chartGroup(comparisonChart('Completed-day volume · OpenChainBench',filter(h.gains),filter(peer),'Gains',peer?.name||'No corresponding venue','OpenChainBench')));}
function markets(){let common=head('Market benchmarks','Compare gTrade with other perpetual exchanges by activity, financial performance and measured trading conditions.')+registeredMarketSummary()+marketControls()+marketSources();if(marketView==='coverage')return common+marketPeriodControls()+marketCoverage()+freeVolumePanel()+freeVolumeAudit()+marketVerification();if(marketView==='relative')return common+relativeValuation();if(marketView==='execution')return common+marketExecution();if(marketView==='history')return common+selector('valuationPeriod',periodOptions,valuationPeriod)+marketPeriodContext()+marketHistory()+freeVolumeCharts()+'<details class="holdings-detail" data-pref="markets/alternative-volume"><summary>Volume source coverage &amp; reconciliation</summary>'+freeVolumePanel()+freeVolumeAudit()+'</details>';return common+marketPeriodControls()+(marketView==='financials'?marketFinancials():marketView==='activity'?marketActivity():marketSummary());}
function executionExplanation(id){return ({'perp-fees':'1 basis point = 0.01% of position notional. Opening cost does not include funding or closing.', 'perp-funding':'Signed funding cost depends on position direction. Negative long cost can mean a payment to the long, not a guaranteed return.', 'perp-funding-cost-30d':'Source-estimated cost of holding a long for 30 days; future funding can change.', 'perp-funding-stability':'Measures variation in funding, not its absolute cost.', 'perp-daily-volume':'Last completed UTC day, not rolling 24 hours.', 'perp-volume-share':'Rolling venue volume, not total market share.', 'perp-volume-oi-ratio':'Trading turnover relative to outstanding positions; higher is not inherently better.', 'perp-max-leverage-terms':'Adverse price move to liquidation at the source leverage setting. Different leverage settings are not directly comparable; the provider intentionally does not rank venues.', 'perp-execution-quality':'Source-measured orderbook execution; not a guarantee of actual fills.', 'perp-amm-volume-share':'Rolling volume for measured AMM and oracle-based venues only.', 'perp-active-markets':'Source-defined number of tradable markets; availability can vary by asset and venue.', 'perp-liq-rate':'Source-defined liquidation rate; depends on trader mix and leverage.'})[id]||'Check source units, time window and methodology.';}
function marketExecution(){let f=arr(data.financials),bs=arr(data.benchmarks),base=bs.find(r=>r.id===benchmark)||bs[0]||{},selectedId=benchmark==='perp-fees'&&assetFilter!=='all'?'perp-fees:'+assetFilter:benchmark,b=bs.find(r=>r.id===selectedId)||{},opening=benchmark==='perp-fees',mean=r=>num(r.mean)??(opening?num(r.value):null)??num(String(r.stats||'').match(/(?:^|;\s*)mean=([-+\d.eE]+)/)?.[1]),stat=(r,k)=>num(r[k])??num(String(r.stats||'').match(new RegExp('(?:^|;\\s*)'+k+'=([-+\\d.eE]+)'))?.[1]), rows=arr(b.rows).filter(r=>benchmarkValue(b,r)!==null).filter(r=>venueFilter==='all'||(venueFilter==='cex'?cex.has(r.venue):(primaryPeers.has(r.venue)||r.venue==='GMX V2'))),shown=opening?[...rows].sort((a,b)=>(mean(a)??Infinity)-(mean(b)??Infinity)):rows;
if(benchmark==='perp-funding')return selector('benchmarkFilter',bs.filter(r=>!String(r.id).includes(':')&&r.id!=='perp-pf-ratio').map(r=>[r.id,benchmarkLabels[r.id]||r.id]),benchmark)+selector('venueFilter',[['peers','gTrade & direct DEX peers'],['all','All measured venues'],['cex','Centralized exchanges']],venueFilter)+`<div class="execution-controls">${selector('tierAsset',[['BTC','BTC / USD'],['ETH','ETH / USD'],['SOL','SOL / USD']],tierAsset)}${selector('executionUnit',[['usd','USD'],['bps','Basis points']],executionUnit)}</div>`+fundingMatrix();
if(opening)return selector('benchmarkFilter',bs.filter(r=>!String(r.id).includes(':')&&r.id!=='perp-pf-ratio').map(r=>[r.id,benchmarkLabels[r.id]||r.id]),benchmark)+selector('venueFilter',[['peers','gTrade & direct DEX peers'],['all','All measured venues'],['cex','Centralized exchanges']],venueFilter)+sizeTiers()+directionalMatrix()+executionHistoryPanel()+executionComparisonPanel();
let source=b.source||(opening&&assetFilter!=='all'?'https://openchainbench.com/benchmarks/perp-fees/'+assetFilter.toLowerCase():base.source);
return ''+selector('benchmarkFilter',bs.filter(r=>!String(r.id).includes(':')&&r.id!=='perp-pf-ratio').map(r=>[r.id,benchmarkLabels[r.id]||r.id]),benchmark)+ (opening?selector('assetFilter',[['all','BTC / ETH / SOL average'],['BTC','BTC'],['ETH','ETH'],['SOL','SOL']],assetFilter):'')+selector('venueFilter',[['peers','gTrade & direct DEX peers'],['all','All measured venues'],['cex','Centralized exchanges']],venueFilter)+panel(opening?'Trading cost & execution quality':benchmarkLabels[benchmark]||'Benchmark',opening?'Opening only: $1,000 notional, 10× leverage; 24h mean of quotes. GMX and Gains average long and short, others long. Holding and closing costs are separate. Success is probe success, not realized fills.': 'Source-defined measure; read the visible explanation and source methodology before comparing.',`<p class="bench-context">${esc(opening?(assetFilter==='all'?'BTC / ETH / SOL average':assetFilter)+' · $1,000 · 10× · opening cost':b.metric||'')} · ${esc(dt(b.as_of))}${!freshBenchmark(b)?' · Current source unavailable':''} · ${shown.length} eligible rows</p>`+`<p class="sub">${esc(executionExplanation(benchmark))}</p>`+(!shown.length?callout(!freshBenchmark(b)?'No fresh source observation for this snapshot.':b.source_ranked===0&&b.source_measured>0?'Source measured '+b.source_measured+' venues but intentionally publishes no ranked rows. Open the source for terms.':rows.length===0&&arr(b.rows).length?'No rows meet the selected venue and quality filters. Try All measured venues.':'No eligible rows published for this selection.'): '')+(opening?bars(shown.filter(r=>mean(r)!==null).map(r=>[r.venue,mean(r),r.venue==='Gains'?'accent':'']),v=>fmt(v,3)+' bps'):'')+(opening?table(['Venue','Mean (bps)','Cost at $1k','Cost / margin','p90 (bps)','p99 (bps)','Probe success','Samples'],shown,r=>[esc(r.venue),fmt(mean(r),4),usd(mean(r)===null?null:mean(r)/10),pct(mean(r)===null?null:mean(r)/10),fmt(stat(r,'p90'),4),fmt(stat(r,'p99'),4),pct(r.success_pct),fmt(r.samples,0)]):table(['Venue','Value','Unit','Reported statistics','Probe success'],shown,r=>[esc(r.venue),fmt(r.value??stat(r,'p50'),4),esc(b.unit),esc(r.stats),pct(r.success_pct)]))+`<p>${link(source,'OpenChainBench source')} ${opening?' · '+link('https://openchainbench.com/perps/'+(assetFilter==='all'?'btc':assetFilter.toLowerCase()),'Asset cost & funding detail'):''}</p>`+(opening?`<div class="bench-context">Larger order tiers: ${link(source,'$10k / $100k / $1M source panels')} ${info('These tiers require separately measured observations. No extrapolation from the $1k mean. Close fees, holding costs and real fill latency are not included.')}</div>`:'')+`<details><summary>Measurement methodology</summary>${arr(b.methodology).map(t=>`<p>${esc(t)}</p>`).join('')}</details>`)+(opening?sizeTiers():'');}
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

function majorReleasePanel(){return panel('Historical major releases','Official archive · article publication dates, not confirmed activation dates.',table(['Version','Published (UTC)','Main change','Official announcement'],majorReleaseArchive,r=>[esc(r[0]),esc(r[1]),esc(r[2]),link(r[3],'Read announcement')])+`<p class="sub">${link('https://docs.gains.trade/changelog#historical-major-releases','Official historical release index')} · All 12 entries listed there as checked 8 Dec 2026. Other announcements may exist outside that index.</p>`+researchDetails('news/technical','Technical contract changelogs',table(['Version','Technical documentation'],['v10.2','v10.1','v10','v9.2.1','v9.1.1','v9.1','v9'].map(v=>({v,source:'https://docs.gains.trade/developer/technical-reference/contracts/changelogs/'+v+'-update'})),r=>[esc(r.v),link(r.source,'Contract changes')])+ '<p class="sub">Technical documentation is not proof of deployment or activation on a particular chain.</p>'));}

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
        (rows.length?table(['Vault / network','Scheduled action','Requested amount','Accounting OC','Total requested / OC','Recipient / share owner','Status at snapshot','Earliest execution UTC','Schedule'],rows,r=>{const capital=oc(r),g=ratios.get(r.v.chain+'/'+addressKey(r.v.contract));return [vaultLink(r.v),esc(r.kind),vaultAmount(r.amount,unit(r)),capital===null?'—':vaultAmount(r.v.oc_units,vaultCollateralUnit(r.v)),capital===null||!g||g.unknown||conflicts||unidentified?'—':pct(g.sum/capital*100),r.receiver?addressLink(r.o.chain,r.receiver)+(r.owner?' / '+addressLink(r.o.chain,r.owner):''):'—',esc(status(r.o)),esc(lockWhen(r.o.ready_at)),txLink(r.o.chain,r.o.transaction)];}):'<p class="sub">No known active direct vault asset calls displayed. Missing or partial indexes do not establish an empty queue.</p>')+
        '<p class="sub">OC comparison uses the published reward-inclusive accounting OC, not cash available or a forecast of the post-execution vault. Scheduled depletion and LP share redemption are not included in asset-removal totals. Cross-chain symbol totals are nominal token amounts, not USD values.</p>'+
        `<p class="sub">${observed}/${vaultRows.length} vaults with direct queue evidence; ${complete}/${vaultRows.length} with complete indexed direct controller history. Indirect or undiscovered routes may be missing.</p>`+
        researchDetails('vault/pending-removal-coverage','Queue coverage by vault',()=>table(['Vault','Direct index','Indirect routes','Reported active asset calls'],coverage,r=>[vaultLink(r.v),esc(!r.q?'Unavailable':r.q.indexed_controller_history_complete?'Complete direct index':'Partial direct index'),r.q?.indirect_routes_verified===true?'Verified':'Unverified',r.q?fmt(r.q.active_asset_calls,0):'—']))+
        '<h4>Ordinary LP withdrawal requests</h4>'+callout('Not indexed — pending share requests, cancellation, eligible withdrawal epochs and remaining requested balances cannot yet be established. This is not a zero-request observation.')+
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
    const headers=['State observed UTC','Scheduled UTC','Chain','Targets','Action','State','Terminal event UTC','Schedule','Terminal transaction','Call data'];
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
        '<h4>Currently displayed asset schedules</h4>'+(queued.length?table(['Vault','Action','Requested amount','Recipient','Ready UTC','Schedule'],queued,o=>{const x=timelockAction(o);return [vaultLink(timelockVault(o)),esc(x.title),x.amount===null?'—':vaultAmount(x.amount,x.unit),x.receiver?addressLink(o.chain,x.receiver):'—',esc(lockWhen(o.ready_at)),txLink(o.chain,o.transaction)];}):'<p class="sub">No direct asset schedules displayed; queue coverage is incomplete.</p>')+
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
    return '<h4>Daily collateral movements (all retained indexed events)</h4><p class="sub">UTC days; unknown dates retained separately. Current wallet matches are not confirmed OC recovery.</p>'+table(['Day (UTC)','Vault','Event','Count','Collateral','Wallet matched'],rows,r=>[esc(r.day||'Undated'),esc(chain(r.chain)+' / '+r.vault),esc(String(r.kind||'unclassified').replaceAll('_',' ')),fmt(r.count,0),amount(r,'assets_raw'),amount(r,'wallet_matched_raw')]);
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
    return '<h4>Collateral flows · retained index</h4>'+selector('vaultFlowPeriod',[['7','7 days'],['30','30 days'],['365','365 days'],['all','All retained']],vaultFlowPeriod)+'<p class="sub">UTC calendar dates relative to snapshot; current day may be partial. Undated rows appear only under All retained. Totals cover indexed ranges, not necessarily the entire selected period.</p>'+table(['Vault','Inflow','Outflow','Net'],totals,r=>[esc(chain(r.chain)+' / '+r.vault),esc(amount(r,'in_raw')),esc(amount(r,'out_raw')),esc(amount(r,'net_raw'))])+'<details><summary>Flow charts</summary>'+charts+'</details><details><summary>Daily flow history</summary>'+table(['Day UTC','Vault','Inflow','Outflow','Net'],rows.sort((a,b)=>String(b.day||'').localeCompare(String(a.day||''))),r=>[esc(r.day||'Undated'),esc(chain(r.chain)+' / '+r.vault),esc(amount(r,'in_raw')),esc(amount(r,'out_raw')),esc(amount(r,'net_raw'))])+'</details>';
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
function vaultTokenTransfersPanel(protocolOnly=false){
    const scans=timelockGroups().filter(([c,g])=>(selectedChain==='all'||c===selectedChain)&&g.vault_token_transfers&&(!protocolOnly||g.vault_token_transfers.scan_scope==='protocol')).map(([c,g])=>({chain:c,...g.vault_token_transfers}));
    if(!scans.length)return '';
    const rows=scans.flatMap(g=>arr(g.rows).map(r=>({...r,chain:g.chain}))).sort((a,b)=>a.chain.localeCompare(b.chain)||b.block-a.block||b.log_index-a.log_index);
    const coverage=scans.flatMap(g=>arr(g.coverage).map(r=>({...r,chain:g.chain})));
    return panel(protocolOnly?'Protocol vault collateral transfers':'Vault collateral transfers',protocolOnly?'Transfers between vaults and identified protocol wallets only. Not a complete vault balance ledger.':'Underlying token transfers indexed independently of vault events. Do not add these amounts to vault-event totals.',
      '<p class="sub">'+esc(scans.map(g=>chain(g.chain)+': '+arr(g.rows).length+' displayed, '+(g.omitted??0)+' omitted').join(' · '))+'</p>'+vaultTransferDailyPanel(scans)+vaultBalanceEvidence(scans)+table(['Vault','Block','Direction','Collateral','Counterparty','Vault event evidence','Transaction'],rows,r=>{
        const v=timelockVault({...r,target:r.address}), same=v&&addressKey(v.asset)===addressKey(r.asset), amount=/^\d+$/.test(String(r.assets_raw))&&typeof r.assets_raw==='string'?exactVaultAmount(BigInt(r.assets_raw),same?v.asset_decimals:null):'Unknown';
        return [v?vaultLink(v):esc(chain(r.chain)+' / '+r.vault),fmt(r.block,0),esc(({in:'Inflow',out:'Outflow',self:'Self-transfer'})[r.direction]||'Unknown'),esc(amount)+(same?' '+esc(vaultCollateralUnit(v)):' '+addressLink(r.chain,r.asset)),addressLink(r.chain,r.direction==='in'?r.sender:r.receiver),esc(r.matched_event_kind?r.matched_event_kind.replaceAll('_',' ')+' · '+r.vault_event_match:r.vault_event_match||'Not checked'),txLink(r.chain,r.transaction)];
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
    const receiverDetails=Array.isArray(h.recipient_rows)?`<details><summary>Matched send recipients (${reconciledDays}/${rows.length} daily vault/asset rows reconciled)</summary><p class="sub">Recipient ownership and OC purpose unverified. Only reconciled recipient totals are included.</p>${receiverTotals.size?table(['Vault','Recipient','Collateral asset','Transactions','Observed amount'],[...receiverTotals.values()],r=>[label(r),addressLink(r.chain,r.recipient),addressLink(r.chain,r.asset),fmt(r.transactions,0),esc(amount(r,r.total))]):'<p class="sub">No reconciled recipient observations in this selection.</p>'}</details>`:'<p class="sub">Recipient breakdown not collected in this publication.</p>';
    const coverage=`<p class="sub">All exported history: ${esc(fmt(h.matched_transactions,0))} matched transaction candidates · ${esc(fmt(h.excluded_transactions,0))} unmatched or incomplete · ${esc(fmt(h.ambiguous_transactions,0))} ambiguous · ${esc(fmt(h.invalid_send_rows,0))} invalid send rows. ${esc(fmt(h.controllers_with_history,0))} / ${esc(fmt(h.controllers,0))} controllers with history · ${esc(fmt(h.omitted_rows,0))} reported omitted rows${h.controllers_unknown_omission?' · '+esc(fmt(h.controllers_unknown_omission,0))+' controllers with unknown omissions':''}.</p>`;
    const excluded=invalid||duplicates.size?`<p class="sub">${invalid} invalid daily rows · ${duplicates.size} duplicate daily keys excluded by dashboard.</p>`:'';
    return heading+'<p class="sub">Matched requested amount, recipient, vault event and underlying transfer; OC purpose unverified. Exported calls only, not lifetime totals. Period selection uses UTC calendar dates; absent days are not zero.</p>'+coverage+excluded+receiverDetails+(charts.length?chartGroup(...charts):'')+
        (rows.length?table(['Vault','Collateral asset','Matched transactions','Observed amount'],totals,r=>[label(r),addressLink(r.chain,r.asset),fmt(r.transactions,0),esc(amount(r,r.total))])+`<details><summary>Daily matched send history (${rows.length} rows)</summary>${table(['Day','Vault','Asset','Transactions','Observed amount'],rows,r=>[esc(r.day),label(r),addressLink(r.chain,r.asset),fmt(r.count,0),esc(amount(r,BigInt(r.assets_raw)))])}</details>`:'<p class="sub">No matched send observations in this selection. This does not establish that no collateral was sent.</p>');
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
        (ordered.length?table(['Vault','Action','State','Requested amount','Scheduled UTC','Terminal UTC','Gross outgoing collateral in tx','OC evidence','Schedule','Execution / cancellation'],ordered.slice(0,250),o=>{const x=timelockAction(o);return [esc(chain(o.chain)+' / '+x.vault),esc(x.title),esc(state(o)),x.amount===null?'—':vaultAmount(x.amount,x.unit),esc(lockWhen(o.scheduled_at)),esc(lockWhen(o.terminal_at)),evidence(o),esc(assetOperationEvidenceLabel(o.asset_operation_evidence)),txLink(o.chain,o.transaction),txLink(o.chain,o.terminal_transaction)];}):'<p class="sub">No direct asset schedules in this selection. Incomplete controller discovery and indexing prevent a conclusion that no OC recovery has occurred.</p>')+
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
function timelockNewsPanel(){
    const groups=timelockGroups(),controllers=groups.flatMap(([c,v])=>arr(v.controllers)),active=timelockCalls(groups).filter(activeTimelock);
    const complete=controllers.length>0&&groups.length===4&&controllers.every(r=>r.full_history&&!r.scan_error&&r.unavailable_operation_count===0&&r.omitted_active_call_rows===0&&r.scan_to!=null&&r.scan_to===r.head&&!r.omitted_active_call_rows);
    const status=o=>({'waiting':'Scheduled','ready':'Ready to execute','waiting for predecessor':'Awaiting prerequisite'}[o.status]||'Unknown');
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
    return panel('Active governance operations','',`<div class="news-summary"><strong>${controllers.length?count+' known active operations · '+networks+' displayed network'+(networks===1?'':'s'):'Awaiting timelock collection'}</strong><span>${complete?'Indexed history complete for discovered controllers':'Partial coverage'+esc(indexSummary)}</span></div>`+(batches.length?oc+other.map(r=>batch(r)).join(''):'<p class="news-empty">No active calls found in the retained index. Incomplete coverage cannot establish an empty queue.</p>')+`<p class="sub"><a href="#history">Governance history</a> · <a href="#treasury">OC reconciliation</a></p>`);
}
function governanceCoveragePanel(){
    const rows=arr(a().governance_coverage?.chains);
    const labels={not_collected:'Not collected',no_controllers:'No indexed controllers',partial:'Partial index',indexed_known:'Known indexes complete'};
    const count=x=>Number.isSafeInteger(x)&&x>=0?fmt(x,0):'—';
    return panel('Governance coverage','Known controllers only; complete indexes do not establish complete authority discovery.',rows.length?table(['Chain','Index status','Complete / known','Active operations','Discovery gaps'],rows,r=>[esc(chain(r.chain)),esc(labels[r.status]||'Unknown'),r.status==='not_collected'?'—':count(r.complete_indexes)+' / '+count(r.controllers),count(r.active_operations),r.status==='not_collected'?'—':esc(count(r.unresolved_getters)+' unresolved getters · '+count(r.truncated_graphs)+' truncated graphs')+(arr(r.unindexed_candidates).length?'<details><summary>'+arr(r.unindexed_candidates).length+' unindexed candidates</summary>'+arr(r.unindexed_candidates).map(x=>addressLink(r.chain,x)).join(' · ')+'</details>':'')+(arr(r.custom_delay_candidates).length?'<details><summary>'+arr(r.custom_delay_candidates).length+' custom delay hints</summary>'+arr(r.custom_delay_candidates).map(x=>addressLink(r.chain,x)).join(' · ')+'</details>':'')]):'<p class="sub">Coverage summary not collected in this publication.</p>');
}
let timelockView='active';
function timelocks(){if(timelockView==='contests')return head('Contests','Governance incentives and trading competitions.')+contestPanel();const heading=head('Timelocks','Scheduled governance operations, vault collateral movements and retained execution history.')+sectionTabs('timelock-view',timelockView,[['active','Active operations'],['history','History'],['collateral','Collateral movements'],['coverage','Coverage']]);if(timelockView==='history')return heading+timelockLifecyclePanel()+governanceDailyPanel();if(timelockView==='collateral')return heading+ocQueueCoveragePanel()+ocAssetHistoryPanel()+ocExecutionEvidencePanel();if(timelockView==='coverage')return heading+governanceCoveragePanel()+ocQueueCoveragePanel();return heading+timelockNewsPanel();}
function news(){
    const n=a().news||{},url='https://docs.gains.trade/changelog',pairEvents=newsEvents(n).filter(r=>String(r.kind).startsWith('Pair registry')||String(r.kind).startsWith('Pair ')),releases=officialReleases(n);
    const tabs=`<div class="market-tabs" role="group" aria-label="Changelog section">${[['news','Product updates'],['releases','Major releases'],['pairs','Pairs']].map(([v,label])=>`<button type="button" data-news-view="${v}" aria-pressed="${newsView===v}">${label}</button>`).join('')}</div>`;
    const coverage=`<details class="holdings-detail" data-pref="news/coverage"><summary>Sources &amp; coverage</summary><p class="sub">Changelog: ${n.docs_refresh_ok===true?'refreshed':'not confirmed current'} · Last successful fetch: ${dt(n.official_releases_retrieved_at)} · Pair registry: ${n.pairs_refresh_ok===true?'refreshed':'not confirmed current'} · Listed statuses: ${n.pair_status?.refresh_ok===true?'refreshed':'not confirmed current'}. Pair changes are first observations, not necessarily effective dates.</p><p>${link(n.changelog_source||url,'Official changelog')} · ${link(n.pair_status?.source||'https://docs.gains.trade/gtrade-leveraged-trading/pair-list','Official pair list')} · ${link(n.pair_registry_source,'Pair registry API')}</p></details>`;
    const heading=head('Changelog','Product updates, major upgrades and observed market changes.')+tabs;
    if(newsView==='releases')return heading+majorReleasePanel();
    if(newsView==='pairs')return heading+pairStatusPanel(n)+selector('newsPeriod',newsPeriods,newsPeriod)+panel('Pair registry changes','Observed changes, not necessarily effective dates.',newsTimeline(pairEvents.map(r=>({date:r.observed_at,kind:pairTransitionLabel(r),title:r.title,detail:r.detail,source:r.source})))+coverage);
    const retained=arr(n.official_releases).map(r=>r.published_date).filter(t=>Number.isFinite(Date.parse(t))).sort();
    return heading+delistingBanner()+panel('Official product updates','All retained release notes grouped by UTC publication day. Older heading-only sections may be incomplete. Major releases and pair changes have separate tabs.',selector('newsPeriod',newsPeriods,newsPeriod)+`<div class="news-summary"><strong>${releases.reduce((sum,r)=>sum+newsItemCount(r),0)} recorded items · ${releases.length} release sections</strong><span>${retained.length?'Retained: '+esc(newsDate(retained[0]))+' – '+esc(newsDate(retained.at(-1))):'No dated entries retained'}</span></div>`+newsTimeline(releases.map(r=>({date:r.published_date,kind:'Product update',title:r.title,notes:r.notes,notes_retrieved_at:r.notes_retrieved_at,source:r.source||url})))+coverage);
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
function healthRowsTable(rows,atPublication=false){return table(['Dataset','Coverage',atPublication?'Freshness at collection':'Freshness','Observation (UTC)','Details'],rows,r=>[esc([atPublication?r.group:null,r.dataset,r.chain?chain(r.chain):null].filter(Boolean).join(' · ')),healthCoverageCell(r),esc(healthFreshness(r)),esc(dt(r.observed_at)),healthDetailCell(r)]);}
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
    return panel('Data freshness','Observation times are independent of GitHub deployment time.',table(['Dataset','UTC observation','Age','Source / status'],records,r=>{const age=(Date.now()-Date.parse(r[1]))/60000;return [esc(r[0]),esc(dt(r[1])),Number.isFinite(age)&&age>=0?esc(fmt(age,0)+' min'):'—',esc(r[3])+(r[2]&&!(local&&r[2]==='metrics.json')?` · <a href="${r[2]}" target="_blank" rel="noopener noreferrer">JSON ↗</a>`:'')];}));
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
function historicalCoverageDashboard(){return historicalIndexPanel()+historicalHourlyPanel()+historicalOtherPanel()+historicalIndependentPanel();}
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
function sources(){const heading=head('Sources & coverage','Audit trail for each pinned blockchain snapshot, data provenance and limitations.')+sectionTabs('source-view',sourceView,[['collection','Collection'],['history','Historical coverage'],['wallets','Wallets & contracts'],['governance','Governance'],['markets','Markets'],['methods','Methodology']]);if(sourceView==='history')return heading+historicalCoverageDashboard()+panel('Historical flow coverage','Completed UTC days; source-reported window availability is separate from locally retained daily history.',table(['Period','Metric','Daily observations','First day','Last day','Source window available','Missing UTC dates'],arr(a().data_quality?.flow_coverage),r=>[esc(r.period),esc(r.metric),fmt(r.observed_days,0)+' / '+fmt(r.expected_days,0),esc(r.first_day),esc(r.last_day),yes(r.current_source_value_available),arr(r.missing_days).length?`<details><summary>${arr(r.missing_days).length} missing</summary>${esc(arr(r.missing_days).join(', '))}</details>`:'—']))+historicalAlternativeFlowPanel()+historicalStockCoverage()+stockBackfillPanel()+flowBackfillPanel()+valuationBackfillPanel();if(sourceView==='wallets')return heading+aliasDirectory()+aliasHistoryPanel();if(sourceView==='governance')return heading+timelockPanel()+ocQueueCoveragePanel()+vaultAuthorityPanel()+controllerEvidencePanel();if(sourceView==='markets')return heading+nativeVolumeCoverage();return heading+(sourceView==='methods'?'':collectionRuntimePanel()+panel('Collection status','Chain block numbers, contract links and claim simulations',table(['Chain','Block','UTC','Read errors','Claim simulation','Diamond','GNS'],arr(data.chains),r=>[esc(chain(r.chain)),fmt(r.block,0),esc(dt(r.utc)),fmt(r.error_count,0),yes(r.claim_simulation_succeeded),link(r.diamond),link(r.token)]))+panel('Pinned block hashes','Exact block identifiers',table(['Chain','Hash','Pricing source'],arr(data.chains),r=>[esc(chain(r.chain)),esc(r.block_hash),link(r.price_source,'Price marks')])))+(sourceView==='methods'?panel('Methodology and qualifications','Preserved from the collector',arr(data.notes).map(t=>`<p>${esc(t)}</p>`).join(''))+panel('Data sources','Primary contract data and Gains APIs are preferred. DefiLlama historical fee and revenue data and competitor valuations are fallbacks. External price marks and exchange discovery are retained where needed.',`<div class="linklist">${link('https://backend-global.gains.trade/api/total-supply','Gains supply API')}${link('https://backend-global.gains.trade/api/trading-history/24h/stats?chainId=42161','Gains volume API')}${arr(data.financials).map(r=>link(r.source,r.name)).join('')}${link('https://defillama.com/protocol/gains-network','Historical fee and revenue fallback')}${arr(data.benchmarks).map(r=>link(r.source,r.id)).join('')}</div>`):'');}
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
        wrap.setAttribute('role','region');wrap.setAttribute('aria-label',heading+' table');
        wrap.tabIndex=0;
    }
}
function copyAddressButton(address){
    const b=document.createElement('button');b.type='button';b.className='copy-wallet-address';b.dataset.address=address;b.title='Copy address';b.setAttribute('aria-label','Copy address '+address);b.textContent='⧉';return b;
}
function addAddressCopyButtons(root){
    for(const el of root.querySelectorAll('a[href], [data-wallet-address]')){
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
function compactContracts(root){const isExplorer=a=>{try{let u=new URL(a.href);return Object.values(explorers).some(e=>new URL(e).host===u.host)&&/\/(address|token)\/0x[0-9a-f]{40}(?:$|[/?#])/i.test(u.pathname);}catch{return false;}};for(let table of root.querySelectorAll('table')){if(table.closest('.burn-address-list')||table.closest('.panel')?.querySelector('#governanceOpen,.wallet-directory,.daily-wallet-ledger,.flow-preserve-links'))continue;for(let row of table.tBodies[0]?.rows||[]){let entries=[];for(let cell of row.cells){if(/^(?:Registry|Source|Evidence)$/i.test(table.tHead?.rows[0]?.cells[cell.cellIndex]?.textContent.trim()||'')||cell.querySelector('.contract-details'))continue;for(let a of [...cell.querySelectorAll('a')].filter(isExplorer)){let label=a.textContent.replace(/\s*↗$/,'').trim(),addr=new URL(a.href).pathname.match(/0x[0-9a-f]{40}/i)?.[0];if(!addr)continue;entries.push([label,link(a.href,addr)]);let generic=/^(Contract|Address|Token|Wallet|Pool|Migration|Owner|Implementation|Diamond|Treasury|0x[0-9a-f]{40})$/i.test(label);a.replaceWith(document.createTextNode(generic?'':label));}}if(entries.length){let cell=row.cells[0];if(cell){cell.insertAdjacentHTML('beforeend',' '+detailsButton(entries));}}}let headers=[...table.tHead?.rows[0]?.cells||[]];for(let i=headers.length-1;i>0;i--){if(!/^(Address|Contract|Token|Wallet|Pool|Migration|Owner|Implementation|Diamond|Treasury|Configured treasury|Burn address)$/i.test(headers[i].textContent.trim()))continue;let cells=[...table.tBodies[0]?.rows||[]].map(r=>r.cells[i]).filter(Boolean);if(cells.length&&cells.every(c=>!c.textContent.trim()||c.textContent.trim()==='—')&&cells.some(c=>!c.textContent.trim())){for(let c of cells)c.remove();headers[i].remove();}}}}
function showContractDetails(button){let dialog=$('contractDialog');const alias=button.dataset.walletChain?aliasFor(button.dataset.walletChain,button.dataset.walletAddress):null;$('contractDialogContent').innerHTML=alias?aliasDetails(alias):button.dataset.details||'<p>Wallet details unavailable in this snapshot.</p>';for(let a of $('contractDialogContent').querySelectorAll('a')){let m=new URL(a.href).pathname.match(/\/(?:address|token)\/(0x[0-9a-f]{40})(?:$|\/)/i);if(m)a.textContent=m[1]+' ↗';}cleanRendered($('contractDialogContent'));addAddressCopyButtons($('contractDialogContent'));enhanceMetricHelp($('contractDialogContent'));hideMetric();dialog.showModal();}
const withdrawalText=r=>r.withdrawal_policy?.withdrawal||({staking:'Regular stake: no fixed lock per FAQ. Applicable cooldown may apply. Vested: claim as schedule permits.',legacy_staking:'Legacy contract rules, timing unverified',vault:'Epoch-based withdrawal request and redemption window'}[r.category]||'—');
const stakingDoc='https://docs.gains.trade/developer/technical-reference/contracts/core/gnsstaking';
function exchangeFlowsPanel(d, selected='all'){
    const history=arr(d.exchange_flow_history).filter(r=>selected==='all'||r.chain===selected).slice().reverse(), latest=arr(d.exchange_flows).filter(r=>selected==='all'||r.chain===selected).map(r=>history.find(h=>h.chain===r.chain&&h.from_block===r.from_block&&h.to_block===r.to_block&&h.status==='conflicting_observations')||r);
    const archive=d.exchange_flow_archive||{};
    const archiveNote=Number.isInteger(archive.retained_observations)?`<p class="muted">${esc(String(archive.retained_observations))} retained observations · Up to ${esc(String(archive.export_limit))} recent windows shown. Windows are not cumulative.</p>`:'';
    const archiveRange=Number.isFinite(archive.first_observed_epoch)&&Number.isFinite(archive.last_observed_epoch)&&archive.first_observed_epoch<=archive.last_observed_epoch?`<p class="muted">Retained observations: ${esc(dt(archive.first_observed_epoch*1000))} – ${esc(dt(archive.last_observed_epoch*1000))} UTC. Gaps may exist within this range.</p>`:'';
    const coverage=arr(archive.chain_coverage).filter(r=>selected==='all'||r.chain===selected);
    const coverageTable=coverage.length?table(['Network','First observation (UTC)','Latest observation (UTC)','Distinct windows','Conflicting windows'],coverage,r=>[esc(chain(r.chain)),esc(Number.isFinite(r.first_observed_epoch)?dt(r.first_observed_epoch*1000):'Unknown'),esc(Number.isFinite(r.last_observed_epoch)?dt(r.last_observed_epoch*1000):'Unknown'),fmt(r.distinct_windows,0),fmt(r.conflicting_windows,0)]):'';
    const cells=r=>[esc(chain(r.chain)),esc(dt(r.from_utc))+' – '+esc(dt(r.to_utc)),fmt(r.status==='reconciled'?r.inflow_gns:null,4),fmt(r.status==='reconciled'?r.outflow_gns:null,4),fmt(r.status==='reconciled'?r.net_gns:null,4),esc(({reconciled:'Reconciled',scope_changed:'Address coverage changed',window_unavailable:'Window unavailable',balance_mismatch:'Balance mismatch',block_changed:'Blockchain changed during collection',rpc_or_log_unavailable:'Log read unavailable',conflicting_observations:'Conflicting observations'})[r.status]||'Not collected')];
    const columns=['Chain','Observation window (UTC)','Inflow GNS','Outflow GNS','Net GNS','Status'];
    const periods=arr(archive.periods).filter(r=>selected==='all'||r.chain===selected);
    const stopLabels={ambiguous_endpoint:'Overlapping endpoint windows',missing_predecessor:'Earlier observations missing',ambiguous_predecessor:'Multiple preceding windows',scope_changed:'Address coverage changed',unreconciled_window:'Unreconciled window',invalid_boundary:'Invalid block or time boundary',window_exceeds_period:'Window exceeds requested period',overlapping_window:'Overlapping windows',invalid_amounts:'Invalid amounts'};
    const periodTable=periods.length?table(['Chain','Target','As of (UTC)','Observed hours','Inflow GNS','Outflow GNS','Net GNS','Coverage'],periods,r=>[esc(chain(r.chain)),({24:'24h',168:'7d',720:'30d'})[r.target_hours]||'Unknown',esc(dt(r.to_utc)),fmt(num(r.covered_seconds)===null?null:r.covered_seconds/3600,2),fmt(['complete','partial'].includes(r.status)?r.inflow_gns:null,4),fmt(['complete','partial'].includes(r.status)?r.outflow_gns:null,4),fmt(['complete','partial'].includes(r.status)?r.net_gns:null,4),esc((r.status==='complete'?'Complete':r.status==='partial'?'Partial interval':'Unavailable')+(r.status!=='complete'&&stopLabels[r.stop_reason]?' · '+stopLabels[r.stop_reason]:'')+(r.stale===true||Number.isFinite(Date.parse(r.to_utc))&&Date.now()-Date.parse(r.to_utc)>7200000?' · Stale endpoint':''))]):'';

    return panel('Identified CEX transfer activity','Transfers across the tracked CEX address boundary on each chain. Internal transfers are excluded; totals require balance reconciliation. Not total exchange deposits or withdrawals.',(periodTable?'<h3>Recent contiguous flows</h3>'+periodTable+'<p class="muted">Partial intervals cover only the observed hours shown. Stale endpoints describe historical activity, not the current period. Chain periods are not combined.</p>':'')+(latest.length?'<h3>Latest observed window</h3>'+table(columns,latest,cells):'<p class="empty">No comparable CEX transfer window yet.</p>'))+(history.length||coverage.length?`<details class="holdings-detail" data-pref="distribution/cex-flow-history"><summary>Transfer window history (${history.length})</summary>${selected==='all'?archiveNote+archiveRange:''}${coverageTable}${history.length?table(columns,history,cells):''}</details>`:'');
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
function spotActivitySummary(d,w,selected,kind,rows,price,supply){
    const scope=selected==='all'?'Four core chains':chain(selected), custody=spotCustodySummary(rows), amount=custody.value, coverage=`${custody.read}/${rows.length} identified ${kind==='cex'?'wallets':'pools'} read`, mark=amount!==null&&price!==null?amount*price:null;
    const inventory=[kpi('Identified GNS '+(kind==='cex'?'custody':'pool inventory'),fmt(amount,2),scope+' · '+coverage),kpi('GNS inventory value',usd(mark),'Reference price, not executable liquidity'),kpi('Share of four-chain supply',pct(amount!==null&&supply>0?100*amount/supply:null),'Identified inventory only')];
    if(kind==='cex'){
        const rawBooks=arr(d.exchange_depth?.rows), books=uniqueSpotObservations(rawBooks,r=>r.venue&&r.pair?r.venue+'/'+r.pair:null,['status','buy_gns','sell_gns','buy_quote','sell_quote','buy_usdt','sell_usdt','buy_band_covered','sell_band_covered']), rawTickers=arr(w.ticker_rows), tickers=uniqueSpotObservations(rawTickers,r=>r.venue&&r.quote_currency?r.venue+'/'+r.quote_currency:null,['status','volume_quote']);
        const valid=books.filter(r=>r.status==='observed'), currencies=[...new Set([...books.map(r=>r.quote_currency||(r.pair||'').split('/')[1]),...tickers.map(r=>r.quote_currency)].filter(Boolean))].sort(), currency=r=>r.quote_currency||(r.pair||'').split('/')[1];
        const bookSide=(rs,side)=>observedSpotSum(rs,r=>r.status==='observed'?(r[side+'_quote']??(currency(r)==='USDT'?r[side+'_usdt']:null)):null);
        const quoteTable=table(['Quote currency','24h spot volume','Volume reads','Bid depth (sell GNS)','Ask depth (buy GNS)','Order books'],currencies,c=>{const b=books.filter(r=>currency(r)===c),t=tickers.filter(r=>currency(r)===c),v=observedSpotSum(t,r=>r.status==='observed'?r.volume_quote:null),bid=bookSide(b,'sell'),ask=bookSide(b,'buy'),f=x=>x===null?'—':fmt(x,2)+' '+esc(c);return [esc(c),f(v.value),v.read+'/'+t.length,f(bid.value),f(ask.value),b.filter(r=>r.status==='observed').length+'/'+b.length];});
        const buys=observedSpotSum(valid,r=>r.buy_gns),sells=observedSpotSum(valid,r=>r.sell_gns);
        return panel('CEX summary','Custody follows the selected network. Spot markets are global, not chain-specific. Depth is visible within ±2% of each venue midpoint, not a simultaneous executable route. Quote currencies are not added together.',kpis(...inventory,kpi('GNS bid demand · ±2%',fmt(sells.value,2),sells.read+'/'+rawBooks.length+' books observed'),kpi('GNS offered · ±2%',fmt(buys.value,2),buys.read+'/'+rawBooks.length+' books observed'))+quoteTable+`<p class="sub">Global market observations · ${esc(dt(w.observed_at||data.observed_at))} · ${valid.length}/${rawBooks.length} order books · ${tickers.filter(r=>r.status==='observed'&&num(r.volume_quote)!==null).length}/${rawTickers.length} volume feeds. Missing markets excluded; bounded depth may be a lower bound.</p>`);
    }
    const rawPools=arr(w.dex_volume_pools).filter(r=>selected==='all'?['arbitrum','base','polygon','megaeth'].includes(r.chain):r.chain===selected), poolKey=r=>r.chain&&addressKey(r.address)?r.chain+'/'+addressKey(r.address):null, reports=uniqueSpotObservations(rawPools,poolKey,['reported_volume_24h_usd']), poolMap=new Map(reports.map(r=>[poolKey(r),r])), known=arr(d.rows).filter(r=>r.category==='dex'&&(selected==='all'?['arbitrum','base','polygon','megaeth'].includes(r.chain):r.chain===selected));for(const r of known){const k=poolKey(r);if(k&&!poolMap.has(k))poolMap.set(k,{...r,reported_volume_24h_usd:null});}const pools=[...poolMap.values()], volume=observedSpotSum(pools,r=>r.reported_volume_24h_usd), quotes=arr(d.dex_quotes?.rows).filter(r=>selected==='all'||r.chain===selected), profiles=arr(d.dex_liquidity_ranges?.rows).filter(r=>selected==='all'||r.chain===selected);
    const chainRows=[...new Set(pools.map(r=>r.chain))].map(c=>({chain:c,...observedSpotSum(pools.filter(r=>r.chain===c),r=>r.reported_volume_24h_usd)}));
    return panel('DEX summary','Reported 24h pool volume is summed once per observed chain/pool. A routed trade can appear in more than one pool. GNS balances are inventory, not depth or TVL. Treasury LP positions are already inside pool inventory.',`<div class="dex-compact-kpis">${kpis(tokenKpi('Identified GNS pool inventory',amount,scope+' · '+coverage),dollarKpi('GNS inventory value',mark,'Reference price, not executable liquidity'),dollarKpi('Reported DEX volume · 24h',volume.value,`${volume.read}/${pools.length} identified pools reporting · ${scope}`),kpi('Liquidity range coverage',profiles.length?profiles.filter(r=>r.status==='observed_window').length+'/'+pools.length:'—',profiles.filter(dexFullRange).length+' full-range · '+profiles.length+' attempted'))}</div>`+`<div class="dex-coverage-line"><span>Share of four-chain supply: <strong>${esc(pct(amount!==null&&supply>0?100*amount/supply:null))}</strong></span><span>Swap simulations: <strong>${esc(quotes.length?quotes.filter(r=>r.status==='simulated').length+'/'+pools.length:'—')}</strong> · ${quotes.length} candidates attempted</span></div>`+'<details class="holdings-detail"><summary>Volume by network</summary>'+table(['Network','Reported volume · 24h','Pools reporting'],chainRows,r=>[esc(chain(r.chain)),usd(r.value),r.read+'/'+r.total])+'</details>'+`<p class="sub">Market snapshot · ${esc(dt(w.observed_at||data.observed_at))} · Missing reports are not zero volume.</p>`+'<details class="holdings-detail"><summary>Volume by pool ('+pools.length+')</summary>'+table(['Network / venue / pair','Reported 24h volume','Report'],pools,r=>[esc(chain(r.chain)+' · '+(r.venue||'DEX')+' · '+(r.pair||'Unknown pair'))+' '+addressLink(r.chain,r.address,'Pool'),usd(r.reported_volume_24h_usd),num(r.reported_volume_24h_usd)===null?'Not reported':'Reported'])+'</details>');
}
const SILO_MARKET_ADDRESS='0xfc6778a6955e1cecac448051de967f9b5ff4d647', SILO_GNS_ADDRESS='0x18c11fd286c5ec11c3b683caa813b77f5163a122';
function siloMarketVerified(m){return m?.market_identity_verified===true&&m.chain_id===42161&&String(m.address).toLowerCase()===SILO_MARKET_ADDRESS&&['ok','partial'].includes(m.status);}
function siloGnsAsset(m){return arr(m?.assets).find(r=>String(r.address).toLowerCase()===SILO_GNS_ADDRESS)||{};}
function siloNumber(v){const n=num(v);return n!==null&&n>=0?n:null;}
function siloRate(v){const n=siloNumber(v);return n===null?'—':(n>0&&n<0.0001?n.toExponential(2):fmt(n,n>0&&n<1?4:2))+'%';}
function siloMarketPanel(){
    const envelope=a().lending_markets?.silo_v1||{}, m=envelope.latest||{}, valid=siloMarketVerified(m), g=valid?siloGnsAsset(m):{};
    const history=arr(envelope.history).filter(r=>siloMarketVerified(r)&&Number.isFinite(Date.parse(r.timestamp))&&Date.parse(r.timestamp)<=Date.parse(data.observed_at)).map(r=>({...r,day:r.timestamp.slice(0,10)})).sort((a,b)=>a.timestamp.localeCompare(b.timestamp));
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
        (history.length?`<details class="holdings-detail"><summary>Daily lending observations (${history.length})</summary>${chart('GNS custody history',history,r=>siloNumber(r.gns_held),fmt)}${chart('GNS deposits history',history,r=>siloNumber(siloGnsAsset(r).total_deposits),fmt)}${chart('GNS debt history',history,r=>siloNumber(siloGnsAsset(r).borrowed),fmt)}${chart('Supply APY history',history,r=>siloNumber(siloGnsAsset(r).supply_apy_pct),pct)}${chart('Borrow APY history',history,r=>siloNumber(siloGnsAsset(r).borrow_apy_pct),pct)}${table(['UTC day','GNS held','Deposited','Borrowed','Supply APY','Borrow APY'],history.slice(-30).reverse(),r=>[esc(r.day),vaultAmount(siloNumber(r.gns_held)===null?null:r.gns_held),vaultAmount(siloNumber(siloGnsAsset(r).total_deposits)===null?null:siloGnsAsset(r).total_deposits),vaultAmount(siloNumber(siloGnsAsset(r).borrowed)===null?null:siloGnsAsset(r).borrowed),siloRate(siloGnsAsset(r).supply_apy_pct),siloRate(siloGnsAsset(r).borrow_apy_pct)])}</details>`:'<p class="sub">No verified daily lending observations yet.</p>')+
        '<p class="sub">Deposit and withdrawal events, borrower rankings and liquidation exposure are not indexed.</p>');
}
const distributionTabs=[['all','Overview'],['staking','Direct staking & Earn'],['vault','Arbitrum / gGNS'],['cex','CEX'],['dex','DEX'],['lending','Lending markets'],['delisting','Delisting watch']];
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
function dexRawQuotePanel(d){
    const dq=d.dex_quotes||{}, qr=arr(dq.rows).filter(r=>selectedChain==='all'||r.chain===selectedChain), excluded=arr(dq.excluded).filter(r=>selectedChain==='all'||r.chain===selectedChain), simulated=qr.filter(r=>r.status==='simulated');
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
    const aggregate=dexAggregateInventoryPanel(true),qr=arr(d.dex_quotes?.rows).filter(r=>selectedChain==='all'||r.chain===selectedChain);
    const jump=[['dex-aggregate','Market bins'],['dex-pool','Pool explorer'],['dex-depth','Price impact'],['dex-history','Liquidity history'],['dex-ownership','Ownership'],['dex-markets','Markets & evidence']];
    const section=(id,body)=>`<section class="dex-workbench-section" id="${id}" tabindex="-1">${body}</section>`;
    return head('Staking & markets','GNS liquidity across decentralized exchanges.')+sectionTabs('distribution-view','dex',distributionTabs)+
    (d.status!=='collected'?callout('No staking or exchange observations in this snapshot. Run the updated collector to populate this page.'):'')+
    `<div class="dex-workbench"><div class="dex-workbench-top">${selector('chainFilter',[['all','Four core chains'],...[...new Set([...arr(data.chains).map(r=>r.chain),...rows.map(r=>r.chain)])].map(c=>[c,chain(c)])],selectedChain)}<nav class="dex-workbench-nav" aria-label="DEX liquidity sections">${jump.map(([id,label])=>`<button type="button" data-dex-jump="${id}">${label}</button>`).join('')}</nav></div>`+
    `<div class="dex-market-summary">${spotActivitySummary(d,a().delisting_watch||{},selectedChain,'dex',rowsFor('dex'),price,four)}</div>`+
    section('dex-aggregate',aggregate.inventory)+section('dex-pool',dexPoolLiquidity())+section('dex-depth',dexTargetDepthPanel()||panel('Modeled cumulative depth to target price','', '<p class="empty">No comparable pool price reference for target-depth estimates.</p>'))+
    section('dex-history',dexHistoricalLiquidityPanel())+section('dex-ownership',dexOwnershipPanel())+
    section('dex-markets',panel('Decentralized exchanges','Identified GNS balances by network. Pool custody is not executable liquidity or LP principal. Treasury-owned LP positions are already inside these balances.',chainDex()+`<p class="sub"><a href="#treasury/liquidity">Protocol-owned liquidity positions →</a></p>`+
      researchDetails('dex/venue','Venue breakdown',()=>dexVenueValueTable(dexPoolProfiles()))+
      researchDetails('dex/individual-pools','Individual pools',()=>table(['Chain / venue / pair','GNS balance','GNS-only USD mark','Full LP value (USD)','Coverage','Details'],dexSortedPools(dexPoolProfiles()),r=>[esc(chain(r.chain)+' · '+(r.venue||r.name||'DEX')+' · '+(r.pair||'')),vaultAmount(r.balance_gns),usd(val(r.balance_gns)),vaultDollar(dexPoolFullValue(r)),esc(dexPoolStatus(r)),detailsButton([[r.name||r.venue||'Pool',addressLink(r.chain,r.address,r.address)]])]))+
      researchDetails('dex/execution','DEX execution prices · simulated',()=>dexExecutionPrices(qr))+
      researchDetails('distribution/raw-dex-quotes','Raw DEX swap quotes',()=>dexRawQuotePanel(d))+
      researchDetails('dex/contract-custody','DEX contract custody · known capital',aggregate.accounting)+
      researchDetails('distribution/market-discovery','Market listings & missing address coverage',()=>spotDiscoveryPanel(d,'dex',selectedChain))+
      researchDetails('dex/discovery','DEX discovery coverage',()=>panel('DEX discovery coverage','Configured pools and public discovery candidates; not exhaustive.',table(['Chain','Fresh block','Discovery','Candidates','Selected','Source'],arr(d.discovery).filter(r=>selectedChain==='all'||r.chain===selectedChain),r=>[esc(chain(r.chain)),yes(r.fresh),esc(r.status),fmt(r.returned_candidates,0),fmt(r.selected,0),link(r.source,'Discovery')])))))+'</div>';
}

function distribution(){
    if(distributionView==='dex')return dexMarketPage();
    if(distributionView==='hourly')return head('Staking & markets','Comparable hourly balances and supply shares.')+sectionTabs('distribution-view',distributionView,distributionTabs)+'<p class="sub"><a href="#distribution/all">Back to staking &amp; markets overview</a> · <a href="#overview">Daily holdings history</a></p>'+hourlyCustodyPanel();
    if(distributionView==='lending')return head('Staking & markets','GNS lending markets are separate from exchange liquidity and staking.')+sectionTabs('distribution-view',distributionView,distributionTabs)+siloMarketPanel();
    if(distributionView==='delisting')return head('Staking & markets','Liquidity and exchange event monitoring.')+sectionTabs('distribution-view',distributionView,distributionTabs)+delistingWatch();
    const d=a().gns_distribution||{}, rows=arr(d.rows), totals=arr(d.totals), core=totals.filter(t=>t.scope==='four_chains'), t=c=>core.find(r=>r.category===c)||{}, names={staking:'Staked GNS',legacy_staking:'GNS in legacy staking',vault:'GNS backing gGNS',cex:'Identified CEX wallets',dex:'Identified DEX pool balances',lending:'Lending markets'}, four=num(audit().four_chain_effective_supply),price=num(audit().valuation?.price_usd), p=v=>num(v)!==null&&four!==null&&four>0?Number(v)/four*100:null, val=v=>num(v)!==null&&price!==null?Number(v)*price:null;
    const cov=r=>r.expected_count?`${r.read_count}/${r.expected_count} reads`:'No configured addresses';
    const status=r=>({stake_read:'Stake verified on-chain',balance_read:'Balance verified on-chain',stale_or_missing_block:'Stale or missing block',staking_token_unverified:'Staking token unverified',stake_counter_unavailable_or_unbacked:'Stake counter unavailable or exceeds custody',token_decimals_unavailable:'GNS token decimals read failed',token_balance_unavailable:'GNS balance read failed',pool_membership_unverified:'Pool membership unverified',vault_token_unverified:'Vault asset unverified',lending_token_unverified:'Lending market asset unverified',category_conflict:'Conflicting address categories',unavailable:'Legacy snapshot: detailed reason not recorded'}[r.status]||r.status||'Not collected');
    const holdingsChain=distributionView==='all'?'all':selectedChain;
    const rowsFor=c=>rows.filter(r=>r.category===c&&(holdingsChain==='all'?['arbitrum','base','polygon','megaeth'].includes(r.chain):r.chain===holdingsChain)).sort((a,b)=>(num(b.balance_gns)??-1)-(num(a.balance_gns)??-1));
    const baseRow=r=>[esc(chain(r.chain))+' · '+esc(r.name)+(r.pair?' / '+esc(r.pair):''),vaultAmount(r.balance_gns),usd(val(r.balance_gns)),esc(status(r)),detailsButton([[r.name,addressLink(r.chain,r.address,r.address)],[ 'Attribution',link(r.source,'Source')]])];
    let h=arr(d.history), days=({ '1d':1,'7d':7,'30d':30,'365d':365 })[distributionPeriod], today=String(data.observed_at).slice(0,10), end=Date.parse(today), cutoff=days?end-days*86400000:-Infinity;
    const grouped=kind=>{let map=new Map();for(let r of rowsFor(kind)){let label=r.venue||r.name;let g=map.get(label)||{name:label,count:0,reads:0,gns:0};g.count++;if(num(r.balance_gns)!==null){g.gns+=Number(r.balance_gns);g.reads++}map.set(label,g)}return [...map.values()].sort((a,b)=>b.gns-a.gns)};
    const groupTable=kind=>table(['Venue','Known GNS','USD mark','Addresses read'],grouped(kind),r=>[esc(r.name),fmt(r.reads?r.gns:null,2),usd(val(r.reads?r.gns:null)),esc(r.reads+'/'+r.count)]);

    const amountFor=(c,field)=>{let rs=rowsFor(c).filter(r=>num(r[field])!==null);return rs.length?sum(...rs.map(r=>r[field])):null};
    const stakeSummary=()=>kpis(kpi('Staked GNS',fmt(amountFor('staking','staked_gns'),4),'Recorded by staking contracts'),kpi('GNS held in contracts',fmt(amountFor('staking','balance_gns'),4),'Actual token balances'));
    const held=d.identified_holdings||{}, heldNames={staking:'Official staking contracts',legacy_staking:'Legacy staking contracts',vault:'gGNS collateral vault',cex:'Identified CEX wallets',dex:'Identified DEX pools',lending:'Lending markets'};
    const heldStatus=held.complete_identified?'All identified addresses read':num(held.gns)!==null?`${held.read_count??'?'} / ${held.expected_count??'?'} addresses read · incomplete`:'Not collected';
    const missingRows=rows.filter(r=>['arbitrum','base','polygon','megaeth'].includes(r.chain)&&(num(r.balance_gns)===null||['category_conflict','stale_or_missing_block'].includes(r.status)||arr(d.discovery).some(g=>g.chain===r.chain&&g.fresh===false)));
    const missingByChain=Object.entries(missingRows.reduce((out,r)=>(out[r.chain]=(out[r.chain]||0)+1,out),{}));
    const collectedAt=d.observed_at||data.observed_at, age=Date.now()-Date.parse(collectedAt);
    const custodyProvenance=`<p class="sub">Balance observation: ${esc(collectedAt||'Unknown')} · Collector: ${esc(d.collector_version||'Unverified (legacy snapshot)')}${Number.isFinite(age)&&age>7200000?' · Stale (over 2 hours)':''}. Publication builder: ${esc(data.publisher_version||data.collector_version||'Unknown')}.</p>`;
    const coverageNotice=missingByChain.length?`<p class="sub">Unread addresses: ${missingByChain.map(([c,n])=>esc(chain(c))+' '+n).join(' · ')}. Missing balances are excluded, not treated as zero.</p>`:'';
    const observedHistory=h.filter(r=>Date.parse(r.day)>=cutoff&&Date.parse(r.day)<=end&&Date.parse(r.observed_at)<=Date.parse(data.observed_at)).map(r=>({...r,observed:r.identified_observation|| (r.totals?.identified_holdings?{gns:r.totals.identified_holdings.gns,complete_identified:true,coverage_key:r.totals.identified_holdings.coverage_key}:null)}));
    if(num(held.gns)!==null&&Number.isFinite(end)){
        const live={day:today,observed_at:data.observed_at,observed:held};
        const i=observedHistory.findIndex(r=>r.day===today);if(i<0)observedHistory.push(live);else observedHistory[i]=live;
    }
    const backfill=d.history_backfill;
    const recoveryNote=backfill?`<details class="holdings-detail"><summary>Historical archive recovery · ${fmt(backfill.retained_recovered_days,0)} retained dates</summary><p>Recovered this run: ${esc(arr(backfill.recovered_days).join(', ')||'None')} · Failed: ${esc(arr(backfill.failed_days).join(', ')||'None')} · Candidate dates: ${fmt(backfill.candidate_days,0)}</p><p class="muted">Recovered observations retain their original address registry and date. Different registries are excluded from the comparable trend.</p></details>`:'';
    const holdingsEvidence=recoveryNote+panel('Observed holdings (including partial coverage)','Individual daily observations; coverage may change. Not a comparable balance trend. Missing addresses are not zero.',table(['UTC day','Observed GNS','Addresses read','Coverage'],observedHistory.filter(r=>r.observed).slice().sort((a,b)=>b.day.localeCompare(a.day)),r=>[esc(r.day),fmt(r.observed.gns,2),r.observed.expected_count==null?'Not recorded':esc(r.observed.read_count+'/'+r.observed.expected_count),(r.observed.complete_identified?'Complete identified':'Partial')+(r.archive_recovered?' · Archive recovered':'')]));
    const registry=d.registry_history;
    const registryChanges=registry?`<details class="holdings-detail"><summary>Tracked address additions &amp; removals (${arr(registry.changes).length} retained observations)</summary><p class="muted">${registry.status==='current_unverified'?'Current discovery incomplete; previous comparable registry retained.':'Changes to the list of tracked addresses, not movements of GNS. Complete identified registries only.'} Removed means no longer selected, not closed or empty. Registry changes are not token flows.</p>${table(['Observed','Change','Chain / address','Category'],arr(registry.changes).slice().reverse().flatMap(c=>[...arr(c.added).map(r=>({...r,day:c.to,change:'Added'})),...arr(c.removed).map(r=>({...r,day:c.to,change:'No longer selected'})),...arr(c.recategorized).map(r=>({...r.after,day:c.to,change:'Category changed'}))]),r=>[esc(r.day),esc(r.change),esc(chain(r.chain))+' · '+addressLink(r.chain,r.address,r.name||r.address),esc(heldNames[r.category]||r.category)])}</details>`:'';
    const holdingsPanel=panel('Total identified GNS holdings','Actual GNS balances at distinct addresses on the four core chains. CEX wallets may not be smart contracts. Includes underlying GNS in gGNS vaults, not gGNS shares. No trader stake, treasury LP claim or bridge balance is added twice. This is identified coverage, not all market holdings.',
        kpis(tokenKpi('Total identified GNS holdings',held.gns,heldStatus,'Four core chains. Identified address coverage only.'),kpi('Share of effective supply',pct(p(held.gns)),'Four-chain effective supply'),kpi('Value of identified holdings',usd(val(held.gns)),num(held.expected_count)!==null?`${fmt(held.read_count,0)} / ${fmt(held.expected_count,0)} addresses read`:'Not collected'))+
        table(['Category','GNS held','Share of supply','USD value','Addresses read'],arr(held.categories),r=>[esc(heldNames[r.key]),vaultAmount(r.gns),pct(p(r.gns)),usd(val(r.gns)),esc(r.read_count+'/'+r.expected_count)])+
        `<details class="holdings-detail"><summary>Chain breakdown</summary>${table(['Chain','GNS held','Share of supply','Addresses read'],arr(held.chains),r=>[esc(chain(r.key)),vaultAmount(r.gns),pct(p(r.gns)),esc(r.read_count+'/'+r.expected_count)])}</details>`+ (missingRows.length?`<details class="holdings-detail"><summary>Unread addresses and reasons (${missingRows.length})</summary>${table(['Chain / address','Category','Reason'],missingRows,r=>[esc(chain(r.chain))+' · '+addressLink(r.chain,r.address,r.name||r.address),esc(heldNames[r.category]||r.category),esc(arr(d.discovery).some(g=>g.chain===r.chain&&g.fresh===false)?'Stale or missing block':status(r))])}</details>`:'')+custodyProvenance+coverageNotice+registryChanges+researchDetails('distribution/observation-evidence','Observed holdings (coverage evidence)',selector('distributionPeriod',periodOptions,distributionPeriod)+holdingsEvidence));
    const traders=arr(d.trader_staking).filter(r=>holdingsChain==='all'||r.chain===holdingsChain), measured=traders.filter(r=>num(r.gns)!==null), traderTotal=measured.length?sum(...measured.map(r=>r.gns)):null, reads=traders.reduce((n,r)=>n+(num(r.wallets_read)||0),0), cohort=traders.reduce((n,r)=>n+(num(r.cohort_wallets)||0),0), allRead=traders.length===(holdingsChain==='all'?4:1)&&traders.every(r=>r.status==='complete_cohort');
    const split=measured.length>0&&measured.every(r=>num(r.regular_gns)!==null&&num(r.vested_gns)!==null&&Math.abs(Number(r.regular_gns)+Number(r.vested_gns)-Number(r.gns))<0.00001);
    const regularTotal=split?sum(...measured.map(r=>r.regular_gns)):null, vestedTotal=split?sum(...measured.map(r=>r.vested_gns)):null;
    const knownStake=amountFor('staking','staked_gns'), traderShare=knownStake>0&&traderTotal!==null&&traderTotal<=knownStake?100*traderTotal/knownStake:null;
    const traderStatus=r=>({complete_cohort:'All returned trader wallets read',partial_cohort:'Partial wallet coverage',backend_unavailable:'Open trades feed unavailable',stake_read_unavailable:'Stake reads unavailable',staking_unverified:'Staking not verified',exceeds_contract_stake:'Reconciliation failed',disabled:'Collection disabled'}[r.status]||'Not collected');
    const traderPanel=panel('GNS staked by traders','Uses the Gains open-trades API to identify wallets with open market positions, then reads totalGnsStaked at the pinned block. The total includes vested GNS. The ordinary stake getter is checked separately, and the difference is vested stake. The split is only shown when it reconciles for all measured wallets. Bounded coverage is not extrapolated and staking purpose is not inferred.',
        kpis(kpi('Observed trader GNS stake',fmt(traderTotal,2),num(traderTotal)===null?'Not measured':allRead?'Complete returned open-position cohort':'Partial open-position cohort'),kpi('Trader wallets checked',traders.some(r=>num(r.cohort_wallets)!==null)?`${fmt(reads,0)} / ${fmt(cohort,0)}`:'—','Wallet-chain observations, not unique people'),kpi('Ordinary trader stake',fmt(regularTotal,2),'Non-vested GNS within measured wallets'),kpi('Vested trader stake',fmt(vestedTotal,2),'Vested GNS within measured wallets'),kpi('Share of observed official stake',pct(traderShare),'Observed trader subset, not a population estimate'))+
        `<p class="sub">Trading discount cooldown: 24h. Trader stake is a subset of the official staking balance. gGNS discount deposits are not independently measured. ${link('https://gains.trade/portfolio/gns-discounts','Discount rules')}</p>`+
        table(['Chain','Observed staked GNS','Ordinary GNS','Vested GNS','Wallets checked','Wallets with stake','Coverage','Details'],traders,r=>[esc(chain(r.chain)),vaultAmount(r.gns),vaultAmount(r.regular_gns),vaultAmount(r.vested_gns),esc(`${fmt(r.wallets_read,0)} / ${fmt(r.cohort_wallets,0)}`),fmt(r.wallets_with_stake,0),esc(traderStatus(r)),detailsButton([['Staking contract',addressLink(r.chain,r.contract,r.contract)],['Open trades',link(r.source,'Gains API')],['Method',link(r.documentation,'API docs')],['Staking interface',link(stakingDoc,'Technical docs')],['Ordinary stake ABI',link(r.staker_documentation,'Staker struct')],['Per-chain wallet limit',fmt(r.limit,0)],['Split reads',fmt(r.split_wallets_read,0)]])])) ;
    const legacyOverview=panel('Legacy staking','Older contracts; custody does not establish active rewards or user-level stake.',kpis(kpi('GNS held',fmt(amountFor('legacy_staking','balance_gns'),2)),kpi('USD value',usd(val(amountFor('legacy_staking','balance_gns')))),kpi('Contracts read',rowsFor('legacy_staking').filter(r=>num(r.balance_gns)!==null).length+'/'+rowsFor('legacy_staking').length,'Four core chains')));
    const visible=(c,html)=>distributionView===c?html:'';
    const ggnsVault=arr(data.vaults).find(v=>v.chain==='arbitrum'&&String(v.vault).toLowerCase()==='ggns');
    const ggnsInScope=selectedChain==='all'||selectedChain==='arbitrum';
    const ggnsAmount=amountFor('vault','balance_gns'), apy=ggnsInScope?vaultApy():null;
    const ggnsHistory=stockRows().filter(r=>Date.parse(r.day)>=cutoff&&Date.parse(r.day)<=end);
    const vaultChartsForGgns=ggnsVault&&ggnsInScope?chartGroup(
        chart('gGNS share value (GNS)',ggnsHistory,r=>r.vault_share_marks?.[ggnsVault.contract],v=>fmt(v,6)),
        chart('gGNS collateralization',ggnsHistory,r=>r.vault_oc?.[ggnsVault.chain+'/'+ggnsVault.vault],pct,collateralScale)
    ):'';
    const ggnsPanel=!ggnsInScope&&!rowsFor('vault').length?panel('gGNS vault','','<p class="sub">No gGNS vault is tracked on the selected chain. Choose Arbitrum or Four core chains.</p>'):panel('gGNS vault','Current GNS collateral vault, separate from legacy and direct staking. The token balance is already included in total GNS in staking and exchanges. gGNS shares used for trading discounts do not add more underlying GNS. Historical annualized share return is not a guaranteed yield.',
        kpis(kpi('GNS backing gGNS',fmt(ggnsAmount,2),'Actual identified token balances'),kpi('Value of underlying GNS',usd(val(ggnsAmount))),kpi('Share of four-chain supply',pct(p(ggnsAmount))),kpi('Vault collateralization',pct(ggnsInScope?ggnsVault?.collateralization_pct:null),'Contract-defined OC', '',ggnsInScope&&num(ggnsVault?.collateralization_pct)!==null?Number(ggnsVault.collateralization_pct)-100:null),kpi('LP collateral claims',fmt(ggnsInScope?ggnsVault?.lp_claims:null,2),'GNS · current redemption claims'),kpi('LP claims value',usd(ggnsInScope&&num(ggnsVault?.lp_claims)!==null&&num(ggnsVault?.price_usd)>0?Number(ggnsVault.lp_claims)*Number(ggnsVault.price_usd):null),'Not original deposits'),kpi('gGNS share supply',fmt(ggnsInScope?ggnsVault?.share_supply:null,2),'Outstanding shares'),kpi('GNS per gGNS share',fmt(ggnsInScope?ggnsVault?.assets_per_share:null,6)),kpi('Historical share-return APY',apy?pct(apy.rate):'—',apy?apy.days+'d observation · '+apy.from+' to '+apy.to:'Insufficient comparable observations'))+
        (ggnsInScope&&ggnsVault?`<p class="sub">Arbitrum · Withdrawal: epoch-based${num(ggnsVault.withdraw_epochs)!==null?' · '+fmt(ggnsVault.withdraw_epochs,0)+' epoch timelock':''} · ${detailsButton([['Vault',link(ggnsVault.contract,'Contract')],['Underlying GNS',link(ggnsVault.asset,'Token')]])}</p>`:'')+
        (ggnsInScope&&ggnsVault?ggnsCapitalHistory(ggnsVault,d,distributionPeriod)+vaultWithdrawalTimingPanel(liveVaultRows([ggnsVault],'withdrawals')):'')+
        table(['Chain / vault','GNS held','USD value','Withdrawal','Status','Details'],rowsFor('vault'),r=>{let cells=baseRow(r);cells.splice(3,0,esc(withdrawalText(r)));return cells})+
        (vaultChartsForGgns?`<p class="sub">Daily history · ${esc((periodOptions.find(r=>r[0]===distributionPeriod)||[])[1]||distributionPeriod)}</p>`+collateralScaleControl()+vaultChartsForGgns:''));
    const depth=d.exchange_depth||{}, books=arr(depth.rows), observed=books.filter(r=>r.status==='observed');
    const currency=r=>r.quote_currency||(r.pair||'').split('/')[1]||'—', quote=(r,side)=>r[side+'_quote']??(currency(r)==='USDT'?r[side+'_usdt']:null), amount=(r,side)=>num(quote(r,side))===null?'—':fmt(quote(r,side),4)+' '+currency(r);
    const depthPanel=panel('CEX spot order-book liquidity','Visible bids and offers within ±2% of each venue midpoint. Up to 100 levels per side; fees excluded. Partial observations, not guaranteed fills. Quote currencies are kept separate.',
        table(['Exchange / pair','GNS to buy','GNS to sell','Buy depth','Sell depth','Spread','Observed UTC','Status / details'],books,r=>[esc(r.venue+' · '+r.pair),fmt(r.buy_gns,2),fmt(r.sell_gns,2),esc(amount(r,'buy')),esc(amount(r,'sell')),pct(r.spread_pct),esc(dt(r.observed_at)),esc(r.status==='observed'?(r.buy_band_covered&&r.sell_band_covered?'Observed':'Bounded depth'):(r.failure_reason||'Unavailable'))+' '+detailsButton([['Market',link(r.market,'Spot market')],['Order book',link(r.source,'Public API')],['Ask levels',fmt(r.ask_levels,0)],['Bid levels',fmt(r.bid_levels,0)],...arr(r.attempts).map(x=>['Attempt: '+(x.status||'unknown'),link(x.source,'Public endpoint')])])])+
        (observed.length?'':callout('No public order-book readings available. Exchange wallets remain shown separately.')));

    const products=panel('Direct staking & exchange Earn','No current live product APR is assumed from a landing page. gGNS share-return APY is shown in its own vault widget.',table(['Product','APR / APY','Status','Details'],[['Official GNS staking','—',statusChip('red','Fee-funded rewards paused')+' '+info('Actual yield unverified'),detailsButton([['Governance',link('https://gov.gains.trade/t/make-gains-great-again/226','BBB policy')]])],['Binance GNS Earn','—','Listing page exists · live product and APR unverified',detailsButton([['Binance',link('https://www.binance.com/en/earn/gns','Earn page')]])]],r=>[esc(r[0]),esc(r[1]),r[0]==='Official GNS staking'?r[2]:esc(r[2]),r[3]]));
    return head('Staking & markets','Where GNS is held across official staking contracts, exchange custody addresses, on-chain liquidity pools and lending markets.')+
    (d.status!=='collected'?callout('No staking or exchange observations in this snapshot. Run the updated collector to populate this page.'): '')+
    sectionTabs('distribution-view',distributionView,distributionTabs)+
    (distributionView==='all'?'<p class="sub">Holdings history: <a href="#overview">Daily charts in Overview</a> · <a href="#distribution/hourly">Detailed hourly history</a></p>'+holdingsPanel+treasuryGnsLiquidityPanel()+legacyOverview+traderPanel:'')+
    (distributionView==='all'?'':selector('chainFilter',[['all','Four core chains'],...[...new Set([...arr(data.chains).map(r=>r.chain),...rows.map(r=>r.chain)])].map(c=>[c,chain(c)])],selectedChain))+(['cex','dex'].includes(distributionView)?spotActivitySummary(d,a().delisting_watch||{},selectedChain,distributionView,rowsFor(distributionView),price,four):'')+(distributionView==='vault'?selector('distributionPeriod',periodOptions,distributionPeriod):'')+visible('staking',panel('Official staking contracts','The accounting counter gnsBalance is shown only when the token is verified and the counter is backed by the pinned token balance. Used for ordinary and vested staking, not exclusively traders. Fee-funded rewards are paused. Withdrawal timing depends on position type and deployed cooldown. A per-wallet unlock time has not been verified.',stakeSummary()+`<p class="sub"><strong>Trading discounts:</strong> GNS and gGNS can be staked for fee discounts (24h cooldown per Gains documentation). The separate trader widget measures observed trader wallets. Underlying GNS in gGNS is already included in vault balances. ${link('https://docs.gains.trade/liquidity-farming-pools/gns-staking','Staking rules')}</p>`+table(['Chain / contract','Staked GNS','GNS held in contracts','Staked value (USD)','When can I unstake?','Status','Details'],rowsFor('staking'),r=>[esc(chain(r.chain)+' · '+r.name),fmt(r.staked_gns,4),vaultAmount(r.balance_gns),usd(val(r.staked_gns)),esc(withdrawalText(r)),esc(status(r)),detailsButton([[r.name,addressLink(r.chain,r.address,r.address)],['Unreconciled GNS',esc(fmt(num(r.balance_gns)!==null&&num(r.staked_gns)!==null?Number(r.balance_gns)-Number(r.staked_gns):null,4))],['Registry',link(r.source,'Source')],['Withdrawal rules',link(r.withdrawal_policy?.source||stakingDoc,'Technical docs')],['Staking FAQ',link(r.withdrawal_policy?.faq_source||'https://docs.gains.trade/liquidity-farming-pools/gns-staking','FAQ')]])]))+
    '')+visible('vault',ggnsPanel)+visible('staking',panel('Legacy staking','Older staking contracts. Their token balances do not establish active rewards or current individual staking balances.',kpis(kpi('GNS held in legacy contracts',fmt(amountFor('legacy_staking','balance_gns'),4)))+table(['Chain / contract','GNS held','USD value','When can I unstake?','Status','Details'],rowsFor('legacy_staking'),r=>{let cells=baseRow(r);cells.splice(3,0,esc(withdrawalText(r)));return cells}))+traderPanel+products)+
    visible('cex',depthPanel+panel('Centralized exchanges','Publicly attributed addresses are a lower-bound observation, not proof of reserves or total customer balances.',groupTable('cex')+`<details class="holdings-detail"><summary>Wallet breakdown</summary>${table(['Chain / wallet label','GNS balance','USD mark','Status','Details'],rowsFor('cex'),baseRow)}</details>`)+exchangeFlowsPanel(d,selectedChain))+

    (['all','cex','dex'].includes(distributionView)?researchDetails('distribution/market-discovery','Market listings & missing address coverage',()=>spotDiscoveryPanel(d,distributionView,selectedChain)):'')+
    researchDetails('distribution/discovery','ApeChain & DEX discovery evidence',()=>panel('ApeChain observations','ApeChain is separate from the four-chain figures. Stale blocks are not used.',totals.some(r=>r.scope==='apechain'&&r.expected_count)?table(['Category','Known GNS','Reads'],totals.filter(r=>r.scope==='apechain'&&r.expected_count),r=>[esc(names[r.category]),vaultAmount(r.gns),esc(cov(r))]):'<p class="sub">No eligible ApeChain holdings observations in this snapshot. See <a href="#supply">supply reconciliation</a> for block and backing status.</p>')+
    panel('DEX discovery coverage','Configured pools are always attempted. DexScreener and supported GeckoTerminal networks each contribute up to 12 candidates per chain, deduplicated by pool address. Not all pool architectures expose token0/token1. The table below reports the DexScreener counts; GeckoTerminal counts are in market discovery.',table(['Chain','Fresh block','Discovery','Candidates','Selected','Source'],arr(d.discovery),r=>[esc(chain(r.chain)),yes(r.fresh),esc(r.status),fmt(r.returned_candidates,0),fmt(r.selected,0),link(r.source,'Discovery')])));
}

// Market catalogue observations and address coverage are independent.
function spotDiscoveryPanel(d,view,selectedChain){
    const providers=arr(d.spot_discovery), pools=arr(d.discovery).filter(r=>selectedChain==='all'||r.chain===selectedChain), rows=providers.flatMap(p=>arr(p.rows).map(r=>({...r,provider:p.provider}))), unmatched=rows.filter(r=>!r.matched_addresses);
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
function delistingBanner(){return `<div class="callout"><strong>GNS Binance delisting · 22 Dec 2026, 03:00 UTC</strong><p>Track Binance trading status, liquidity and identified wallet movements. ${link('https://www.binance.com/en/support/announcement/detail/a9b5f94d2f3b4c8c9acf1ce01aae75de','Official announcement')} · <a href="#distribution" data-delisting-open="1">Open delisting watch →</a></p></div>`;}
// Select the latest real observation in each UTC bucket; a failed later read
// replaces an earlier successful read. Never substitute missing data with zero.
function delistingMarks(rows,hourly,anchor){
    const cadence=hourly?3600000:86400000, end=Date.parse(anchor), marks=new Map();
    for(const r of rows){const t=Date.parse(r?.observed_at);if(!Number.isFinite(t)||!Number.isFinite(end)||t>end||hourly&&t<end-7*86400000)continue;const key=Math.floor(t/cadence)*cadence,old=marks.get(key);if(!old||t>=Date.parse(old.observed_at))marks.set(key,{...r,day:new Date(key).toISOString()});}
    return [...marks.values()].sort((a,b)=>a.day.localeCompare(b.day));
}
function delistingWatch(){
    const w=a().delisting_watch||{},d=a().gns_distribution||{},books=arr(w.books),tickers=arr(w.ticker_rows),pools=arr(w.dex_volume_pools),history=arr(w.history),status=w.spot_market_status||{};
    const book=r=>arr(r?.books).find(b=>b.venue==='Binance'&&b.quote_currency==='USDT'), ticker=r=>arr(r?.ticker_rows).find(b=>b.venue==='Binance'&&b.quote_currency==='USDT');
    const bin=book(w),tick=ticker(w),pre=book(w.pre_announcement_baseline),q=(b,k)=>b?.status==='observed'?num(b[k]):null;
    const amount=v=>num(v)===null?'—':fmt(v)+' USDT', price=v=>num(v)===null?'—':fmt(v,6)+' USDT';
    const change=(x,y)=>num(x)!==null&&num(y)!==null&&y>0?100*(x/y-1):null;
    const band=(b,k)=>q(b,k)===null?'Unavailable':b[k==='sell_quote'?'sell_band_covered':'buy_band_covered']===true?'Full returned band':'Lower bound / coverage unverified';
    const dataStatus=w.observed_at?`Snapshot: ${dt(w.observed_at)}`:'New Monitor collection required';
    const symbol=status.status==='observed'?(status.trading_status||status.symbol_status||'Unknown'):'Unavailable';
    const currentCohort=arr(d.custody_cohorts).find(r=>r.id==='venue:cex:binance'), key=currentCohort?.coverage_key;
    const balances=arr(d.rows).filter(r=>r.category==='cex'&&String(r.venue).toLowerCase()==='binance'), balanceOK=currentCohort?.complete_configured===true&&key&&num(currentCohort.gns)!==null;
    const market=panel('Binance GNS/USDT · delisting watch','Scheduled deadlines do not establish actual service availability. Market readings are from public APIs.',`<p class="sub">${esc(dataStatus)} · ${link(w.announcement||'https://www.binance.com/en/support/announcement/detail/a9b5f94d2f3b4c8c9acf1ce01aae75de','Binance announcement')}</p>`+kpis(kpi('Spot trading cutoff',dt(w.spot_cutoff||'2026-12-22T03:00:00Z'),'Scheduled'),kpi('Deposit credit ends',dt(arr(w.schedule).find(r=>r.service==='Deposit credit ends')?.cutoff_utc),'Scheduled'),kpi('Withdrawal cutoff',dt(arr(w.schedule).find(r=>r.service==='Scheduled withdrawal cutoff')?.cutoff_utc),'Scheduled'),kpi('Spot symbol status',symbol,status.status==='observed'?dt(status.observed_at):'No verified symbol reading'))+kpis(kpi('Binance midpoint',price(q(bin,'midpoint')),bin?.status==='observed'?dt(bin.observed_at):'Book unavailable'),kpi('24h quote volume',amount(q(tick,'volume_quote')),tick?.status==='observed'?dt(tick.observed_at):'Ticker unavailable'),kpi('Bid depth within 2%',amount(q(bin,'sell_quote')),band(bin,'sell_quote'),'Bid depth is the quote value of visible buy orders available to sellers.'),kpi('Ask depth within 2%',amount(q(bin,'buy_quote')),band(bin,'buy_quote'),'Ask depth is the quote value of visible sell orders available to buyers.'),kpi('Bid–ask spread',pct(q(bin,'spread_pct')),'Observed book'),kpi('Identified Binance GNS',fmt(balanceOK?currentCohort.gns:null,2),currentCohort?`${currentCohort.read_count}/${currentCohort.expected_count} configured address reads`:'No comparable cohort','On-chain balances only; not all exchange holdings, customer balances or market-maker inventory.')));
    const metricRows=[['24h rolling volume (USDT)','volume_quote',fmt],['Bid depth (USDT)','sell_quote',fmt],['Ask depth (USDT)','buy_quote',fmt],['Spread','spread_pct',pct],['Midpoint (USDT)','midpoint',v=>fmt(v,6)]];
    const baseline=panel('Change since the delisting announcement','Compare like-for-like Binance market observations. A depth change is shown only when both returned bands are covered.',`<p class="sub">${pre?'Pre-announcement observation: '+esc(dt(w.pre_announcement_baseline.observed_at)):'No retained pre-announcement Binance book.'} · Not necessarily immediately before the announcement.</p>`+table(['Metric','Before announcement','Latest','Change'],metricRows,([label,k,format])=>{const x=q(k==='volume_quote'?tick:bin,k),y=q(k==='volume_quote'?ticker(w.pre_announcement_baseline):pre,k),isDepth=k==='sell_quote'||k==='buy_quote',covered=!isDepth||[bin,pre].every(b=>b?.[k==='sell_quote'?'sell_band_covered':'buy_band_covered']===true),delta=covered?change(x,y):null;return [esc(label),esc(format(y)),esc(format(x)),esc(delta===null?'—':signed(delta)+'%')];}));
    const marks=delistingMarks([...history,w],true,data.observed_at), daily=delistingMarks([...arr(w.liquidity_daily),...history,w],false,data.observed_at);
    const cohortHistory=delistingMarks(arr(d.hourly_history),true,data.observed_at);
    const cohortValue=r=>key&&r.cohorts?.['venue:cex:binance']?.coverage_key===key?num(r.cohorts['venue:cex:binance'].gns):null;
    const bookCharts=(rs,cadence)=>chartGroup(chart('Binance bid depth (USDT)',rs,x=>q(book(x),'sell_quote'),fmt,null,cadence),chart('Binance ask depth (USDT)',rs,x=>q(book(x),'buy_quote'),fmt,null,cadence),chart('Binance bid–ask spread',rs,x=>q(book(x),'spread_pct'),pct,null,cadence),chart('Binance rolling 24h volume (USDT)',rs,x=>q(ticker(x),'volume_quote'),fmt,null,cadence));
    const charts=panel('Delisting trends · last 7 days','Hourly retained snapshots, not exchange candles. Depth is the returned book, potentially a lower bound. Rolling 24h volume observations must not be summed.',`<p class="sub">${marks.length} hourly collection marks · missing readings are gaps, not zero. Binance custody history requires the same identified address set.</p>`)+bookCharts(marks,3600000)+chartGroup(chart('Identified Binance GNS balances',cohortHistory,cohortValue,fmt,null,3600000),chart('GNS reference price (USD; not Binance)',cohortHistory,'price_usd',v=>'$'+fmt(v,6),null,3600000));
    const windows=arr(w.binance_windows),flowCharts=chartGroup(...windows.filter(x=>x.scope_id&&x.status==='reconciled').map(x=>{
        const historyWindows=delistingMarks(marks.flatMap(m=>arr(m.binance_windows).filter(r=>r.chain===x.chain&&r.scope_id===x.scope_id).map(r=>({...r,observed_at:r.to_utc}))).concat({...x,observed_at:x.to_utc}),true,data.observed_at);
        return chart('Binance net GNS flow · '+chain(x.chain),historyWindows,r=>r.status==='reconciled'?r.net_gns:null,signed,null,3600000);
    })),flows=panel('Binance on-chain GNS movements','Reconciled transfers across the identified Binance address boundary. Not account-level deposits or withdrawals. Historical flow points are net units in each retained scan interval, not standardized hourly rates.',flowCharts+table(['Network','From UTC','To UTC','GNS in','GNS out','Net GNS','To configured wallets','Status'],windows,x=>[esc(chain(x.chain)),esc(dt(x.from_utc)),esc(dt(x.to_utc)),fmt(x.status==='reconciled'?x.inflow_gns:null),fmt(x.status==='reconciled'?x.outflow_gns:null),fmt(x.status==='reconciled'?x.net_gns:null),fmt(x.status==='reconciled'?x.treasury_inflow_gns:null),esc(x.status)])+researchDetails('delisting/balances','Identified Binance addresses',table(['Network','Address','GNS balance','Status'],balances,r=>[esc(chain(r.chain)),addressLink(r.chain,r.address,r.address),fmt(r.status==='balance_read'?r.balance_gns:null,4),esc(r.status)]))+researchDetails('delisting/transfers','Direct transfers involving configured wallets',`<p class="sub">Direct observed transfers only; do not establish beneficial ownership or recovery of market-making capital.</p>`+table(['Network','Asset','Sender','Receiver','Raw units','Transaction'],[...windows.filter(x=>x.status==='reconciled').flatMap(x=>arr(x.treasury_candidates).map(t=>({...t,chain:x.chain,symbol:'GNS'}))),...arr(w.stablecoin_windows).filter(x=>x.status==='direct_logs_observed').flatMap(x=>arr(x.tokens).flatMap(t=>arr(t.events).map(e=>({...e,chain:x.chain,symbol:t.symbol}))))],x=>[esc(chain(x.chain)),esc(x.symbol),addressLink(x.chain,x.sender),addressLink(x.chain,x.recipient),esc(x.raw_amount),txLink(x.chain,x.tx)])+table(['Stablecoin scan network','Status','Start block','End block'],arr(w.stablecoin_windows),x=>[esc(chain(x.chain)),esc(x.status),fmt(x.from_block,0),fmt(x.to_block,0)])));
    const fillStatus=x=>x.status==='quoted'?'Quoted':x.status==='insufficient_returned_depth'?'Insufficient returned depth':x.status||'Unavailable';
    const fills=panel('Binance executable size estimates','USDT target; buy uses asks, sell uses bids. Partial fills do not publish average prices or impact. Excludes trading fees.',table(['Side','Target USDT','GNS','Average USDT/GNS','Impact vs midpoint','Status'],bin?.status==='observed'?arr(bin.execution_quotes):[],x=>[esc(x.side),fmt(x.quote_target,0),fmt(x.status==='quoted'?x.gns:null),fmt(x.status==='quoted'?x.average_price:null,6),pct(x.status==='quoted'?x.impact_pct:null),esc(fillStatus(x))]));
    const alternatives=panel('Alternative GNS spot venues','Observed books and rolling 24h volumes. USDT and EUR values are not interchangeable. DEX pool volumes are not global coverage.',table(['Venue','Currency','Bid depth ±2%','Ask depth ±2%','Spread','24h quote volume','Book observation'],books.filter(b=>b.venue!=='Binance'),b=>[esc(b.venue),esc(b.quote_currency),fmt(q(b,'sell_quote')),fmt(q(b,'buy_quote')),pct(q(b,'spread_pct')),fmt(q(tickers.find(t=>t.venue===b.venue&&t.quote_currency===b.quote_currency),'volume_quote')),esc(b.status==='observed'?dt(b.observed_at):b.status)])+researchDetails('delisting/dex-volume','Observed DEX pool volumes',table(['DEX pool','Reported 24h volume (USD)'],pools,p=>[esc(chain(p.chain)+' · '+p.pair)+' '+addressLink(p.chain,p.address,'Pool'),usd(p.reported_volume_24h_usd)])));
    return market+flows+charts+delistingTimeline()+baseline+fills+dexExecutionPrices(w.dex_notional_quotes)+alternatives+researchDetails('delisting/daily','Longer daily market history',bookCharts(daily,86400000))+delistingHistoryCoverage()+`<p class="sub">Related evidence: <a href="#treasury">Treasury balances &amp; wallet activity</a> · <a href="#vaults">Vault health</a> · <a href="#timelocks">Scheduled governance operations</a>.</p>`;
}
function vaultDelistingRisk(){
    const w=a().delisting_watch||{},v=arr(w.vaults),p=num(w.reference_price_usd),scenarios=[0.25,0.20,0.15,0.10,0.05],sends=w.collateral_send_summary||{};
    return panel('Vault recapitalization sensitivity','Hypothetical GNS units needed to raise collateral; excludes executable market depth, fees, mint limits, buyer availability and protocol permissions. This is not a forecast or proposed withdrawal.',table(['GNS price','GNS to raise $25k','GNS to raise $100k','GNS to raise $250k'],scenarios,x=>['$'+fmt(x,2),...[25000,100000,250000].map(b=>fmt(b/x,0))])+table(['Network / vault','Collateralization','OC mark','Shortfall mark','Daily mint limit','Minter role'],v,x=>[esc(chain(x.chain)+' · '+x.vault),pct(x.collateralization_pct),usd(x.oc_usd),usd(x.oc_shortfall_usd),pct(x.mint_limit_pct),yes(x.minter_role)])+`<p class="sub">${p!==null&&p>0?'At the observed price, raising $100,000 requires approximately '+fmt(100000/p,0)+' GNS before costs. ':''}Receipt-matched vault collateral sends: ${fmt(sends.matched_transactions,0)} · exported coverage ${sends.complete===true?'complete':'partial / unavailable'}. Sends do not prove OC withdrawal purpose. <a href="#timelocks">Governance and collateral movement evidence →</a></p>`)+delistingVaultEvidence();
}

function dexExecutionPrices(rows){
    const entries=arr(rows).flatMap(r=>arr(r.notional_quotes).map(q=>({...r,...q})));
    if(!entries.length)return panel('DEX execution prices','Single-pool simulated average execution prices.',callout('No notional simulations in this snapshot.'));
    const avg=(r,side)=>{const units=num(r.quote_units)??(String(r.venue).toLowerCase()==='uniswap'&&r.notional_basis!=='historical_usd_mark'&&['USDC','USDC.e','USDT','DAI'].includes(r.quote_currency)?num(r.quote_target):null),gns=num(r[side+'_gns']);return r[side+'_status']==='simulated'&&units>0&&gns>0?units/gns:null;};
    const price=(r,side)=>{const p=avg(r,side),mark=num(r.quote_price_usd);return p===null?'—':dexPriceText(r.notional_basis==='historical_usd_mark'&&mark>0?p*mark:p);};
    return panel('DEX execution prices','Average single-pool buy/sell price per GNS for the requested notional. Stablecoin amounts are nominal quote-token units; WETH USD prices use the retained reference mark. Pool fees included; gas and multi-hop routing excluded. Unavailable is not zero liquidity.',
      table(['Chain / pool','Target','Price unit','GNS bought','Avg buy / GNS','GNS sold','Avg sell / GNS','Block'],entries,r=>[esc(chain(r.chain)+' · '+r.venue+' '+r.pair)+' '+addressLink(r.chain,r.address,'Pool'),fmt(r.quote_target,0),esc(r.notional_basis==='historical_usd_mark'&&num(r.quote_price_usd)>0?'USD (marked)':r.quote_currency||'—'),fmt(r.buy_status==='simulated'?r.buy_gns:null,2),price(r,'buy'),fmt(r.sell_status==='simulated'?r.sell_gns:null,2),price(r,'sell'),fmt(r.block,0)]));
}
function delistingTimeline(){
 const w=a().delisting_watch||{},s=w.spot_market_status||{};
 return researchDetails('delisting/timeline','Exchange deadlines & observed market status',panel('Binance service timeline','Official scheduled deadlines; service-specific applicability varies. Possible conversion is not guaranteed.',`<p class="sub">Public symbol observation: ${esc(s.status||'Unavailable')} · ${esc(s.trading_status||s.symbol_status||s.exchange_status||'—')}</p>`+table(['Service','UTC cutoff'],arr(w.schedule),r=>[esc(r.service),esc(r.cutoff_utc)])));
}
function delistingTreasuryAccounting(){
 const w=a().delisting_watch||{},win=arr(w.treasury_windows),periods=arr(w.treasury_flow_periods),receipts=arr(w.treasury_receipts),d=w.receipt_diagnostics||{};
 return panel('Treasury boundary accounting','Exact token units for reconciled configured-wallet windows. Internal transfers excluded from external flows. No automatic MM recovery attribution.',kpis(kpi('Realized net profit','—','Cost basis, liabilities and full ledger unverified'),kpi('Retained canonical receipts',fmt(d.retained_receipt_count,0),'Historical evidence'),kpi('Pending receipt candidates',fmt(d.pending_receipt_count,0),'Bounded retry queue'))+table(['Chain / asset','Incoming','Outgoing','Net','Status'],win.flatMap(x=>arr(x.tokens).map(t=>({...t,chain:x.chain}))),r=>[esc(chain(r.chain)+' · '+r.symbol),fmt(r.status==='reconciled'?r.incoming:null,6),fmt(r.status==='reconciled'?r.outgoing:null,6),fmt(r.status==='reconciled'?r.net:null,6),esc(r.status)])+researchDetails('delisting/periods','Retained treasury flow periods',table(['Chain / asset','Period','Covered hours','In','Out','Net','Evidence'],periods,r=>[esc(chain(r.chain)+' · '+r.symbol),esc(r.period),fmt(r.covered_hours,2)+' / '+fmt(r.requested_hours,0),fmt(r.incoming,6),fmt(r.outgoing,6),fmt(r.net,6),esc(r.status+(r.stale?' · stale':''))]))+researchDetails('delisting/mark-bridge','Wallet value change: quantity vs price effects',table(['Chain / asset','Value change','Quantity effect','Price effect','Evidence'],arr(w.wallet_mark_bridge),r=>[esc(chain(r.chain)+' · '+r.symbol),usd(r.status==='comparable_marks'?r.change_usd:null),usd(r.status==='comparable_marks'?r.quantity_effect_usd:null),usd(r.status==='comparable_marks'?r.price_effect_usd:null),esc(r.status)]))+
 researchDetails('delisting/receipts','Receipt-verified transfers, swaps & liquidity candidates',`<p class="sub">Buyback intent and beneficial ownership are not established. LP receipts may combine principal and fees. ${fmt(d.receipt_failures,0)} failed attempts this run.</p>`+table(['Chain / time','Classification','Wallet token net movements','Transaction'],receipts.filter(r=>r.status==='canonical_receipt').slice(-100).reverse(),r=>[esc(chain(r.chain)+' · '+dt(r.block_utc)),esc(String(r.kind||'unclassified').replaceAll('_',' ')),arr(r.flows).map(f=>esc(f.symbol)+' '+fmt(f.net,6)).join(' / '),txLink(r.chain,r.tx,'Receipt')])));
}
function delistingHistoryCoverage(){
 const w=a().delisting_watch||{},b=w.liquidity_backfill||{},f=w.treasury_flow_archive||{};
 return researchDetails('delisting/archive','Historical archive & coverage',panel('Retained evidence','No interpolated observations or inferred zero liquidity.',table(['Metric','Value'],[['Archive days',b.retained_archive_days],['Recovered days',Array.isArray(b.recovered_days)?b.recovered_days.length:null],['Failed sources',Array.isArray(b.failed_sources)?b.failed_sources.length:null],['Retained token windows',f.retained_observations],['Conflicting recent windows',f.conflicting_recent_windows]],r=>[esc(r[0]),fmt(r[1],0)])));
}
function delistingVaultEvidence(){
 const w=a().delisting_watch||{};
 return researchDetails('delisting/backstop','Vault-specific mint-cap sensitivity & collateral recipients',panel('Illustrative vault backstop','Chain-local supply and configured daily limit, less the observed counter. No assumed reset, no aggregation across vaults; not executable funding capacity.',table(['Vault','Evidence','Gross cap GNS','Remaining GNS','At reference price','Shortfall'],arr(w.vault_backstop),r=>[esc(chain(r.chain)+' · '+r.vault),esc(r.status),fmt(r.gross_cap_gns,2),fmt(r.remaining_if_counter_unchanged_gns,2),usd(r.scenario_value_usd),usd(r.shortfall_usd)])+table(['Network','Recipient','Attribution','Asset units'],arr(w.vault_collateral_recipients),r=>[esc(chain(r.chain)),addressLink(r.chain,r.recipient,r.recipient),esc(r.recipient_attribution),fmt(r.asset_units,6)+' '+esc(r.asset_symbol||'')])));
}
function delistingClaimCoverage(){
 return researchDetails('delisting/claims','Independent rolling governance claim coverage',panel('Historical governance claim coverage','Claims-only evidence does not establish protocol profit. Complete windows require matching canonical endpoint pins.',table(['Chain','Period','Coverage','Status'],Object.entries(data.history?.chains||{}).flatMap(([c,x])=>Object.entries(x.independent_claim_history?.windows||{}).map(([period,r])=>({...r,chain:c,period}))),r=>[esc(chain(r.chain)),esc(r.period),pct(r.coverage_pct),esc(r.complete?'Complete':r.scan_status||'Incomplete')])));
}
// Aggregate-first layout and accessible column sorting. Do not hide standalone tables.
const detailWithin=new Set(['GNS staked by traders','Legacy exposure (GFARM2)','Official staking contracts','Legacy staking','gGNS vault','ApeChain GNS reconciliation','Vault rewards & fee accrual','Protocol assets over time','DEX positions']);
const uiPrefs=new Map();
const panelTitle=p=>p.querySelector(':scope > .panelhead h2')?.textContent||'';
// Related selectors share one responsive row. Do not combine independent forms,
// controls separated by content, or selectors already in a dedicated toolbar.
function groupAdjacentFilters(root){
    const candidates=[...root.querySelectorAll('div.filters')];
    for(const first of candidates){
        if(first.parentElement?.matches('.dashboard-filter-row,.market-controls,.execution-controls,.wallet-movement-controls,.wallet-date-range')||!first.querySelector('select'))continue;
        const group=[first];let next=first.nextElementSibling;
        while(next?.matches('div.filters')&&next.querySelector('select')){group.push(next);next=next.nextElementSibling;}
        if(group.length<2)continue;
        const row=document.createElement('div');row.className='dashboard-filter-row';first.before(row);for(const node of group)row.append(node);
    }
}
function organizePanels(root,route){
    const panels=()=>[...root.querySelectorAll('section.panel:not(.chart-card)')];
    const find=name=>panels().find(p=>panelTitle(p)===name);
    const merge=(source,target)=>{let from=find(source),to=find(target);if(!from||!to||from===to)return;let d=document.createElement('details');d.className='holdings-detail aggregate-detail';d.dataset.pref=route+'/merged/'+source;let summary=document.createElement('summary');summary.textContent=source;d.append(summary);let heading=from.querySelector(':scope > .panelhead');let explanation=heading?.querySelector('[data-info]');if(explanation){let p=document.createElement('p');p.className='sub';p.textContent=explanation.dataset.info;d.append(p);}for(let n of [...from.children])if(n!==heading)d.append(n);to.append(d);from.remove();};
    const collapse=(name,label=name)=>{const p=find(name);if(!p)return;const d=document.createElement('details');d.className='holdings-detail compact-section';d.dataset.pref=route+'/compact/'+name;const summary=document.createElement('summary');summary.textContent=label;d.append(summary);p.before(d);d.append(p);};
    if(route==='supply'){collapse('ApeChain GNS reconciliation');collapse('Bridge & migration status');}

    if(route==='treasury'){
        merge('Governance fee movements','Daily wallet movements');merge('Pending fee evidence','Governance fees by collateral');merge('Wallet balances — chain detail','Wallet balances by token');merge('Vault-to-wallet transfers','Protocol wallet vault receipts');merge('OC to wallet reconciliation','Protocol wallet vault receipts');
        let filter=root.querySelector('#chainFilter')?.closest('.filters');if(filter){let target=find('Consolidated balances');target?.after(filter);}
    }
    if(route==='supply'){merge('Supply reconciliation','Gross supply reconciliation including burn sinks');let burn=find('Burn sinks'),network=find('GNS by network');if(burn&&network){let details=burn.querySelector('.burn-address-list');if(details)network.append(details);burn.remove();}merge('GFARM2 inventory','Legacy exposure (GFARM2)');collapse('Legacy exposure (GFARM2)','GFARM2 inventory &amp; history'.replace('&amp;','&'));collapse('Supply inventory reconciliation');collapse('Gross supply reconciliation including burn sinks');merge('LayerZero bridge message evidence','Bridge & migration status');}
    if(route==='vaults'){merge('Vault accounting','Collateralization');merge('Mint & burn controls','Collateralization');merge('Latest snapshot reconciliation','Vault rewards & fee accrual');}
    if(route==='history'){merge('Chain-level event results','Aggregate event activity');merge('Snapshot reconciliation','Aggregate event activity');let timelocks=find('Contract timelocks & queued operations');if(timelocks)root.append(timelocks);}
    if(route==='distribution'){find('gGNS vault')?.classList.add('ggns-panel');}
    if(route==='sources')merge('Pinned block hashes','Collection status');
    for(let grid of root.querySelectorAll('.grid')){let children=[...grid.children];if(children.length===1)grid.replaceWith(children[0]);else if(!children.length)grid.remove();}
}
function detailsToggle(root,route){
    for(const panel of root.querySelectorAll('.panel:not(.chart-card)')){
        const heading=panelTitle(panel),tables=[...panel.children].filter(x=>x.classList.contains('tablewrap'));
        if(detailWithin.has(heading)&&panel.querySelector(':scope > .kpis,:scope > .valuehero,:scope > .counter')&&tables.length){let d=document.createElement('details');d.className='holdings-detail aggregate-detail';d.dataset.pref=route+'/details/'+heading;d.innerHTML='<summary>Breakdown</summary>';tables[0].before(d);for(let table of tables)d.append(table);}
        if(panel.querySelector('.kpis,.valuehero,.counter,.total'))panel.classList.add('has-aggregate');
    }
    let i=0;for(const d of root.querySelectorAll('details.holdings-detail')){const summary=d.querySelector(':scope > summary');if(!summary)continue;const label=summary.textContent.trim();let key=d.dataset.pref||route+'/disclosure/'+(i++)+'/'+label;d.dataset.pref=key;d.open=uiPrefs.get(key)===true;const sync=()=>{uiPrefs.set(key,d.open);summary.textContent=(d.open?'Hide ':'Show ')+label;if(d.open)hydrateResearch(d,route);};sync();d.addEventListener('toggle',sync);}
}
function hydrateResearch(detail,route){
    if(!detail.isConnected)return;
    const slot=detail.querySelector(':scope > .research-details-body > [data-lazy-research]');
    if(!slot)return;
    const key=slot.dataset.lazyResearch,entry=lazyResearchBodies.get(key);
    if(!entry)return;
    if(entry.snapshot!==data){renderPreservingView();return;}
    // Build the subtree only once for this render; subsequent toggles retain it.
    let html;lazyResearchActive=true;
    try{html=entry.body();}finally{lazyResearchActive=false;}
    const body=slot.parentElement;body.innerHTML=html;lazyResearchBodies.delete(key);
    applyWalletAliases(body);compactContracts(body);organizePanels(body,route);groupAdjacentFilters(body);labelTableRegions(body);cleanRendered(body);normalizeGnsLabels(body);addAddressCopyButtons(body);labelMetricControls(body);enhanceCharts(body);detailsToggle(body,route);compactQuantityCells(body);sortableTables(body,route);enhanceMetricHelp(body);bindPageControls(route);
}
function enhanceCharts(root){initChartInspectors(root);for(let card of root.querySelectorAll('.chart-card')){let head=card.querySelector('.panelhead');if(!head||!card.querySelector('svg.trend')||head.querySelector('.chart-expand'))continue;let button=document.createElement('button');button.type='button';button.className='chart-expand';button.textContent='⛶';button.setAttribute('aria-label','Expand '+panelTitle(card));button.title='Expand chart';head.append(button);button.onclick=()=>{hideMetric();hideChartPoint();let dialog=$('chartDialog'),body=$('chartDialogBody');$('chartDialogTitle').textContent=panelTitle(card);body.replaceChildren(...[...card.children].filter(x=>x!==head).map(x=>x.cloneNode(true)));initChartInspectors(body);enhanceMetricHelp(body);dialog.showModal();};}}
const sortPrefs=new Map(), collator=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
// Recognize explicit aggregate labels, not arbitrary metric names containing "total".
function aggregateRowLabel(value){return /^(?:(?:Configured|Selected) chain sum|(?:Four|Five)[- ]chain sum|All chains|Known priced subtotal|Total|Aggregate|Subtotal|Total including operating wallet|Total identified GNS holdings)(?:$|\s*[·:(])/i.test(String(value??'').trim());}
function sortValue(cell){
    if(!cell)return null;
    const exact=cell.querySelector?.('[data-sort-number]')?.dataset.sortNumber;if(exact!==undefined&&num(exact)!==null)return {type:0,value:Number(exact)};
    let raw=cell.dataset?.displayPrecision||[...cell.childNodes].filter(n=>!(n.nodeType===1&&n.matches('button.info,button.contract-details,button.copy-wallet-address'))).map(n=>n.textContent).join('').trim().replace(/↗/g,'').trim();
    if(!raw&&cell.querySelector('[data-details]'))raw='Details';
    if(!raw||/^(—|–|-|N\/A|Unavailable|Not collected|Unknown)$/i.test(raw))return null;
    if(/^\d{4}-\d{2}-\d{2}(?:$|[ T])/.test(raw)){let n=Date.parse(raw);if(Number.isFinite(n))return {type:0,value:n};}
    let plain=raw.replace(/,/g,'').replace(/−/g,'-').replace(/\u00a0/g,' ');
    let m=plain.match(/^([+-]?)\$?([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)(?:\s*([KMBT]))?\s*(?:%|×|x|GNS|USD|WETH|ETH|USDC(?:\.e)?|USDT0?|DAI|BTCUSD|USDm|GFARM2|gGNS|bps|d|h)?$/i);
    if(m){let n=Number((m[1]||'')+m[2])*({K:1e3,M:1e6,B:1e9,T:1e12}[m[3]?.toUpperCase()]||1);if(Number.isFinite(n))return {type:0,value:n};}
    if(/^\d+\s*\/\s*\d+(?: reads)?$/.test(plain)){let [a,b]=plain.match(/\d+/g).map(Number);return b?{type:0,value:a/b}:null;}
    if(raw==='Details'&&cell.querySelector('[data-details]')){let m=cell.querySelector('[data-details]').dataset.details.match(/0x[0-9a-f]{40}/i);if(m)raw=m[0];}
    return {type:1,value:raw};
}
// Only compact large plain quantity values; never round prices, percentages, residuals or tiny amounts.
function compactQuantityValue(raw,heading){
    // Do not abbreviate identifiers, rates, audit residuals or per-unit values.
    if(/price|residual|return|ratio|%|rate|address|token id|block|\/ nft|rank|\bcount\b|events|days|leverage|raw ABI|timestamp|fee bps|per share|assets\/share/i.test(heading))return null;
    const m=String(raw).match(/^([−+-]?)(\$?)(\d[\d,]*(?:\.\d+)?)(?: (GNS|WETH|ETH|USDC(?:\.e)?|USDT0?|DAI|BTCUSD|USDm|GFARM2|gGNS))?$/i);
    if(!m)return null;
    const [,sign,currency,digits,unit]=m;
    if(!currency&&!unit&&!/\b(?:gns|balance|supply|units|amount|collateral|principal|collectible|mint(?:ed)?|burn(?:ed)?|refill|depletion|counter|claimed|shares|bought|sold|in|out|underlying|total|volume|revenue|fees|assets|notional|pnl|liquidity|reserve|net|deposited|borrowed|protected|held|debt|available)\b/i.test(heading))return null;
    const n=Number(digits.replace(/,/g,''));if(!Number.isFinite(n)||n<1000)return null;
    const short=sign+currency+compactAmountLabel(n)+(unit?' '+unit:'');
    return short===raw?null:short;
}
function compactQuantityCells(root){
    for(const table of root.querySelectorAll('table')){const headers=[...table.querySelectorAll('thead th')];for(const row of table.querySelectorAll('tbody tr')){for(const [i,cell] of [...row.cells].entries()){if(cell.children.length||!headers[i]||cell.colSpan!==1)continue;const raw=cell.textContent.trim(),short=compactQuantityValue(raw,headers[i].textContent);if(short===null)continue;cell.textContent=short;cell.title='Full displayed precision: '+raw;cell.dataset.displayPrecision=raw;}}}
    for(const node of root.querySelectorAll('.kpi .value,.valuehero,.account-summary strong')){if(!node.closest||!node.children||node.children.length||node.title)continue;const label=node.closest('.kpi')?.querySelector('.label')?.textContent||'Total assets';const raw=node.textContent.trim(),short=compactQuantityValue(raw,label);if(short===null)continue;node.textContent=short;node.title='Full displayed precision: '+raw;node.style.setProperty('--value-len',String(short.length));}
}
function sortableTables(root,route){
    const groupCounts=new Map();
    [...root.querySelectorAll('table')].forEach(table=>{
        const group=table.closest?.('details.research-details[data-pref]')?.dataset.pref||'';
        const index=groupCounts.get(group)||0;groupCounts.set(group,index+1);
        let headers=[...table.tHead?.rows[0]?.cells||[]],body=table.tBodies[0];if(!headers.length||!body)return;
        let key=route+(group?'/research/'+group:'')+'/table/'+index+'/'+headers.map(h=>h.textContent).join('|');
        let rows=[...body.rows].filter(r=>r.cells.length===headers.length&&!r.querySelector('td.empty'));if(!rows.length)return;
        for(const row of rows){let label=row.cells[0]?.textContent.trim()||'';if(aggregateRowLabel(label)||row.classList.contains('total'))row.classList.add('total');}
        const original=new Map(rows.map((r,i)=>[r,i]));
        function apply(col,dir){
            const keys=new Map(rows.map(r=>[r,{total:r.classList.contains('total'),value:sortValue(r.cells[col])}]));
            headers.forEach((h,i)=>h.setAttribute('aria-sort',i===col?(dir===1?'ascending':'descending'):'none'));
            rows.sort((a,b)=>{const ka=keys.get(a),kb=keys.get(b);if(ka.total!==kb.total)return ka.total?1:-1;if(ka.total)return original.get(a)-original.get(b);let x=ka.value,y=kb.value;if(!x||!y)return x? -1:y?1:original.get(a)-original.get(b);let cmp=x.type!==y.type?x.type-y.type:x.type===0?x.value-y.value:collator.compare(x.value,y.value);return dir*cmp||original.get(a)-original.get(b);});
            for(const r of rows)body.append(r);
            sortPrefs.set(key,{col,dir});
        }
        headers.forEach((h,col)=>{if(h.dataset?.noSort==='true')return;const label=h.textContent.trim();h.textContent='';h.setAttribute('aria-sort','none');const b=document.createElement('button');b.type='button';b.className='sort-column';b.textContent=label;b.setAttribute('aria-label','Sort by '+label);h.append(b);b.addEventListener('click',()=>{let prev=sortPrefs.get(key);let v=sortValue(rows.find(r=>sortValue(r.cells[col]))?.cells[col]);apply(col,prev?.col===col?-prev.dir:v?.type===0?-1:1);});});
        let pref=sortPrefs.get(key);if(pref&&pref.col<headers.length&&headers[pref.col].dataset?.noSort!=='true')apply(pref.col,pref.dir);
    });
}
// Exact, reviewed metric labels. Ambiguous labels are intentionally not inferred from substrings.
const metricHelpDefinitions=new Map();
function registerMetricHelp(labels,definition){for(const label of labels.split('|'))metricHelpDefinitions.set(label.toLowerCase(),definition);}
registerMetricHelp('Network|Chain','Blockchain deployment on which the contract, position or observation was recorded. Cross-chain values are not automatically additive.');
registerMetricHelp('Address|Contract|Pool|Handler|Controller|Manager|Diamond','On-chain address of the named entity. The network determines the contract identity; an address label does not prove beneficial ownership.');
registerMetricHelp('Block|Pinned block','Block number used for the on-chain observation. A block number is chain-specific; the snapshot hash identifies the observed block.');
registerMetricHelp('Observation UTC|Observed UTC|Observation (UTC)|API observation UTC|Mark UTC|Index UTC','UTC timestamp of the corresponding observation or price mark, not necessarily the dashboard refresh time.');
registerMetricHelp('Source|Data source|Provider','Origin of the reported observation. Provider definitions and coverage can differ; a reported number is not necessarily on-chain verified.');
registerMetricHelp('Pair|Market|Pair / registry index','Trading market or registered pair. Registry availability does not establish that an order can currently execute.');
registerMetricHelp('Pair index','Numeric protocol pair identifier on the relevant deployment, not a price or a rank.');
registerMetricHelp('Asset|Collateral asset|Currency|Quote asset','Token or currency denomination of the observation. Native amounts of different assets cannot be summed without compatible valuation marks.');
registerMetricHelp('Collateral size|Collateral units','Position margin denominated in the collateral token, before multiplying by leverage. Missing collateral remains unavailable.');
registerMetricHelp('Collateral USD','Position margin in USD, obtained using the collateral-token reference price. Not leveraged exposure.');
registerMetricHelp('Position notional|Position size|Collateral × leverage','Leveraged exposure: collateral multiplied by leverage. USD notional requires a valid collateral-token price; it is not the amount deposited.');
registerMetricHelp('Leverage','Position notional divided by collateral, expressed as a multiple. Leverage alone is insufficient to establish liquidation price.');
registerMetricHelp('Side','Long or short direction of the position. Long gains from a rising mark; short gains from a falling mark, before fees.');
registerMetricHelp('Entry price','Opening price recorded for the position, in the market pair’s price units.');
registerMetricHelp('Mark price','Observed reference price in the market pair’s units. May differ from the execution or oracle price; see the timestamp and source.');
registerMetricHelp('Index price','Separate timestamped gTrade v4 reference for liquidation checks, not the execution mark. Not a verified liquidation threshold.');
registerMetricHelp('Price kind','Origin of the gross valuation mark: gTrade v4 feed, explicitly mapped external crypto or forex fallback, or a legacy unspecified source. Core market skew remains uncalculated.');
registerMetricHelp('Gross PnL (asset)','Indicative signed gross price-move PnL in original collateral units, before fees and funding. Compare native values only within the same collateral denomination.');
registerMetricHelp('Gross PnL %','Estimated gross unrealized profit or loss divided by current position collateral, times 100. Excludes funding, borrowing and trading fees and is unavailable without valid inputs.');
registerMetricHelp('Gross PnL USD|Gross PnL','Estimated gross unrealized profit or loss from the entry-to-mark move and leveraged exposure, before fees and funding. Priced positions only.');
registerMetricHelp('Liq. price|Liquidation price','Protocol-calculated liquidation threshold where verified. Missing maintenance, fee or realized-PnL inputs leave this unavailable; not inferred from leverage alone.');
registerMetricHelp('Distance to liq. %|Liquidation distance','Adverse price distance to a verified liquidation threshold as a percentage of the gTrade index price. Long: (index − liquidation)/index; short: (liquidation − index)/index. Negative values indicate a crossed threshold, not confirmed liquidation.');
registerMetricHelp('Returned positions|Open positions','Count of returned open-position observations in the selected scope. Not necessarily the entire on-chain inventory; see coverage.');
registerMetricHelp('Published position rows','Number of position-level rows exported by Monitor, subject to identity checks and publication limits.');
registerMetricHelp('Net trader open PnL','Unrealized trader profit or loss after protocol-specific fee and realized adjustments. Not verified by the current collector; gross external marks are not a substitute.');
registerMetricHelp('Priced nominal exposure','Share of collateral-times-leverage USD exposure with gross PnL estimates, using complete matching anonymous returned position rows. Not mark-to-market open interest.');
registerMetricHelp('Unpriced nominal exposure','Nominal collateral-times-leverage USD exposure lacking a gross PnL estimate; not a loss or liability estimate.');
registerMetricHelp('PnL price coverage|Gross PnL % coverage|Estimated PnL price coverage','Share of returned positions for which the inputs required for the corresponding PnL estimate are available. Missing positions are not assigned zero PnL.');
registerMetricHelp('Liquidation price coverage','Share of returned positions with a verified protocol liquidation threshold. No verified price does not mean no liquidation risk.');
registerMetricHelp('At / beyond threshold','Count of positions whose observed mark has crossed or reached the verified liquidation threshold. Does not prove a liquidation transaction occurred.');
registerMetricHelp('Effective supply|Effective (GNS)|Effective GNS supply|Effective four-chain GNS|Four-chain inventory','GNS contract totalSupply less configured nonzero burn-sink balances, within the displayed network scope. Not free float; bridge and legacy allocations are handled separately.');
registerMetricHelp('Contract supply (GNS)|Contract supply sum','GNS totalSupply at the pinned block, or the sum across the displayed deployments, before nonzero burn-sink deductions.');
registerMetricHelp('Burn sinks (GNS)|Burn-address GNS|Identified dead GNS','GNS balances at configured nonzero burn addresses. Ordinary zero-address burns already reduce totalSupply; do not subtract them again.');
registerMetricHelp('Gross mint|Minted GNS','GNS created by the measured mint events before subtracting burns. Scope and historical coverage are those of the containing panel.');
registerMetricHelp('Gross burn|Burned GNS','GNS destroyed by the measured burn events, before netting against minting. Scope and historical coverage are those of the containing panel.');
registerMetricHelp('Gross net|Net GNS|Net issuance','Minted GNS less burned GNS for the displayed event scope and period. Does not by itself establish global effective supply change.');
registerMetricHelp('Burn / mint','Gross burned GNS divided by gross minted GNS, expressed as a percentage. Unavailable when minting is zero or coverage is incomplete.');
registerMetricHelp('Average daily mint|Average daily burn|Average daily net|Net GNS / day','Corresponding GNS event total divided by the number of days in the completed reporting period. Incomplete aggregate windows are not extrapolated.');
registerMetricHelp('Effective net / current inventory','Effective supply net change divided by current effective GNS inventory. The denominator is not opening-period supply, so this is not a period inflation rate.');
registerMetricHelp('Accounting OC|Epoch net OC / UC','Reward-inclusive capital basis multiplied by the epoch collateralization excess or shortfall relative to 100%. Positive is OC; negative is UC. This is accounting coverage, not cash available to withdraw.');
registerMetricHelp('Evolving coverage|Evolving OC / UC|Evolving net OC / UC','Intraperiod coverage or corresponding excess/shortfall based on the live PnL accumulator rather than only the last settled epoch. See units; not a withdrawal forecast.');
registerMetricHelp('Reward-inclusive capital basis|Capital basis','Vault capital basis used by the validated collateralization formula, including rewards. Can differ from physical token cash or current LP claims.');
registerMetricHelp('Cash coverage','Physical vault collateral balance relative to the relevant claim/capital denominator described in the widget. Not the protocol epoch collateralization ratio.');
registerMetricHelp('Physical collateral|Collateral balance','Underlying collateral-token balance held by the vault or specified contract at the observed block. Not necessarily freely withdrawable.');
registerMetricHelp('Historical APY','Annualized change in assets per share between comparable historical and current observations, using actual elapsed time. Not a forecast; missing historical baselines remain unavailable.');
registerMetricHelp('Period return','Percentage change in assets per share over the measured historical interval, before annualization.');
registerMetricHelp('Ending assets/share','Observed underlying assets per vault share at the end of the measured interval.');
registerMetricHelp('Current epoch','Vault epoch number reported by the contract. Withdrawal eligibility depends on the request’s target epoch and applicable rules.');
registerMetricHelp('Earliest execution UTC','Earliest execution time inferred from known scheduling/delay evidence. It is not a guarantee of execution or proof of a completed transfer.');
registerMetricHelp('Execution / cancellation','Observed lifecycle evidence for the scheduled operation. Incomplete index coverage can leave the final state unresolved.');
registerMetricHelp('Principal','Underlying token amounts attributable to the liquidity position itself, excluding separately collectible amounts. Check whether the display uses token units or USD.');
registerMetricHelp('Collectible|Collectibles','Separately collectible token amounts reported for the liquidity position. Do not equate all collectibles with realized fees or add them again to pool custody.');
registerMetricHelp('Tick lower|Tick upper|Lower tick|Upper tick','Lower or upper integer tick boundary of the concentrated-liquidity range. Conversion to price depends on token order, decimals and tick convention.');
registerMetricHelp('Current tick','Pool’s observed active tick at the pinned block. Does not describe liquidity in every other tick.');
registerMetricHelp('Pool spot / GNS','Observed pool spot price in quote-token units per GNS; not a size-dependent execution quote.');
registerMetricHelp('Quote price USD|Quote USD price','USD mark for one unit of the quote token. A missing mark prevents reliable USD conversion of native pool prices.');
registerMetricHelp('Ask depth ±2%|Ask depth within 2%','Observed sell-side order book quantity or quote value within 2% of the midpoint, as labelled. Subject to returned depth and observation time.');
registerMetricHelp('Bid depth ±2%|Bid depth within 2%','Observed buy-side order book quantity or quote value within 2% of the midpoint, as labelled. Subject to returned depth and observation time.');
registerMetricHelp('Bid–ask spread','Difference between best ask and best bid divided by midpoint, expressed as a percentage. Available only for valid two-sided quotes.');
registerMetricHelp('24h quote volume','Provider-reported rolling 24-hour traded volume in quote-token units. This is activity, not available reserves or executable depth.');
registerMetricHelp('7D fees|Fees · DeFiLlama|Lifetime fees','Source-reported fees for the displayed period, not automatically protocol revenue or holder distributions. Missing calendar days affect completeness.');
registerMetricHelp('7D revenue|Lifetime revenue|Revenue · 7d','Source-reported protocol revenue for the displayed period, not verified net earnings or holder distributions.');
registerMetricHelp('Revenue / fees|Revenue as % of reported fees','Reported revenue divided by reported fees for the same scope and comparable period, expressed as a percentage.');
registerMetricHelp('Fees / $1M volume|Revenue / $1M volume','Corresponding reported fee or revenue flow divided by comparable volume, multiplied by one million. Not an individual trader’s fee rate.');
registerMetricHelp('P / revenue|P / revenue · Week','Eligible market capitalization divided by annualized period revenue (lifetime uses unannualized total). Requires matching scope and complete flows; not P/E.');
registerMetricHelp('Market cap|Calculated market cap|GNS market cap','Token supply basis multiplied by the relevant USD token price. Check whether the panel uses calculated effective supply or a provider-reported capitalization.');
registerMetricHelp('24h trading volume|Native rolling 24h volume|Rolling 24h volume','Reported volume over a rolling 24-hour window for the named venue or protocol. Not necessarily the last completed UTC calendar day.');
registerMetricHelp('1d volume|7d volume|30d volume|365d volume|Last completed day volume','Reported trading notional summed over the indicated completed UTC calendar window; provider and product scope are shown in the panel. Incomplete periods are not silently extrapolated.');
registerMetricHelp('GFARM2 equivalent (GNS)|Potential GNS equivalent','Conditional legacy-token allocation converted at the stated migration ratio. Not minted GNS; current eligibility and direct mint authority may be unverified.');
registerMetricHelp('Residual GFARM2','Remaining GFARM2 token inventory under the published legacy reconciliation method. Not all residual tokens are established to be redeemable.');
registerMetricHelp('Arbitrum custody|Arbitrum retirement custody|Arbitrum retired custody|Polygon custody|Retirement custody|NFTs in retirement custody|Observed retirement custody','Observed NFT balance at the relevant retirement contract. Custody alone does not prove a conversion mint or unique original identity across chains.');
registerMetricHelp('Original cap|Original','Original NFT issuance cap for the displayed tier or program. Not current on-chain supply.');
registerMetricHelp('GNS / NFT','Full-rate historical GNS allocation per NFT of the corresponding tier, before any immediate-redemption penalty.');
registerMetricHelp('Outside custody*|Outside known custody','Original NFT cap minus combined observed retirement custody, conditional on distinct original identities. Not verified outstanding redeemability.');
registerMetricHelp('Remaining allocation (GNS)|Conditional remaining budget (GNS)|Conditional unretired GNS','Conditional full-rate allocation for NFTs outside the counted retirement inventory. Depends on identity reconciliation; not a verified liability.');
registerMetricHelp('Receipt-matched NFTs|Receipt-matched NFT conversions|Matched NFT redemptions|Matched NFTs','NFT identities matched to validated conversion receipt evidence within retained coverage. Not necessarily every historical redemption.');
registerMetricHelp('Receipt-matched GNS minted|GNS minted in receipts|GNS minted in bounded receipts','GNS issuance matched to validated NFT conversion receipts, including verified penalty mint components where applicable. Already included in on-chain supply.');
registerMetricHelp('Claim GNS','GNS allocated to the claimant by the matched conversion receipt, excluding any separately recorded penalty mint.');
registerMetricHelp('Penalty GNS|Recorded penalties','Separately matched penalty allocation in immediate conversion receipts. Not assumed to be burned unless separate evidence establishes a burn.');
registerMetricHelp('PoS escrow minus Polygon|Ethereum escrow − Polygon|Bridge custody minus Polygon supply','Difference between observed Ethereum bridge escrow count or amount and Polygon supply in the corresponding token scope. A discrepancy is not proof of burning or redemption.');
registerMetricHelp('Coverage status|Index status','Availability or completeness of the specified data source/index. An incomplete index does not establish zero events outside the scanned range.');
registerMetricHelp('Freshness|Freshness at collection','Age/status of the observation relative to the collection reference time, evaluated separately from completeness.');
registerMetricHelp('Covered hours|Days observed|Observed days|Indexed blocks','Amount of the specified time or block interval for which observations/index evidence were retained. Not necessarily full coverage of the requested interval.');
registerMetricHelp('Max LTV|Maximum LTV','Maximum borrowing value relative to eligible collateral value under the observed lending-market configuration; distinct from liquidation threshold.');
registerMetricHelp('Borrow APY','Annualized borrowing rate reported for the lending asset at the observation. Variable, not a fixed future cost.');
registerMetricHelp('Supply APY','Annualized supply rate reported for the lending asset at the observation. Variable, not a guaranteed return.');
registerMetricHelp('Utilization','Borrowed amount relative to interest-bearing lendable liquidity under the reported lending-market definition; protected collateral is not necessarily lendable.');
registerMetricHelp('Protected GNS collateral','GNS collateral in the lending market’s protected balance, not available for ordinary lending.');
registerMetricHelp('GNS borrowed','Outstanding borrowed GNS in the reported lending market. Not the cumulative historical amount borrowed.');
registerMetricHelp('Available GNS liquidity','Observed lendable GNS remaining available for borrowing in the named lending market, not all GNS held by the contract.');
registerMetricHelp('Pending withdrawals & fund removals','Known scheduled vault outflow calls and separately reported ordinary LP withdrawal-request coverage. Scheduled does not mean executed; partial controller coverage is not a complete withdrawal queue.');
registerMetricHelp('Open positions · PnL and risk','Anonymous returned open positions with gross unrealized PnL, input coverage and verified liquidation thresholds where available. Unpriced or unverified positions remain visible.');
registerMetricHelp('Data health','Source completeness, freshness and collection diagnostics. Passing checks do not prove vault solvency, full historical coverage or financial correctness.');
registerMetricHelp("All recovered","Earliest common comparable recovered UTC boundary to the latest completed midnight; not protocol inception.");
registerMetricHelp("24h|7d|30d|365d","Window length. In rolling evidence the window ends at the snapshot; in calendar comparisons it ends at the latest completed UTC midnight.");
registerMetricHelp("Vault settlement comparison|Vault P&L counter breakdown","Change in the signed vault settlement counter between comparable pinned observations. USD values use the end mark for calendar windows or current mark for rolling windows; not after-fee trader profit.");
registerMetricHelp("Native counter change","Signed change in totalClosedPnl in the vault collateral token. Native amounts in different tokens are not additive.");
registerMetricHelp("End-mark USD|Current-mark USD","Native signed counter change multiplied by the applicable collateral USD mark. This is not a sum of USD settlement amounts at individual execution times.");
registerMetricHelp("Elapsed hours","Time elapsed between the actual pinned start and end observations, which can differ slightly from the requested interval.");
registerMetricHelp("Priced / returned|Priced|Unpriced","Number of observations with validated price inputs, relative to returned observations where shown. Missing values are not zero.");
registerMetricHelp("Long positions|Short positions","Number of priced positions on the indicated side within the reconciled scope, not necessarily every open position.");
registerMetricHelp("Long PnL|Short PnL|Combined PnL","Signed gross open trader PnL for the indicated direction or combined priced subset; before fees, funding and realized adjustments.");
registerMetricHelp("Gross gains|Gross losses|Gross net","Sum of positive, negative, or signed gross PnL respectively over the priced subset; not verified net trader profit.");
registerMetricHelp("Nominal exposure","Validated collateral multiplied by leverage and collateral USD marks, not mark-to-market open interest or deposited collateral.");
registerMetricHelp("Nominal exposure coverage","Priced-position nominal exposure divided by total validated returned-position nominal exposure.");
registerMetricHelp("Position price coverage","Priced returned positions divided by all returned positions in scope.");
registerMetricHelp("Missing reason","Reason a required observation or valuation input could not be validated. Missing is distinct from observed zero.");
registerMetricHelp("Advertised prize pool","Announced contest incentive amount in the stated asset. Not verified payouts, operating costs or attributable treasury expenditure.");
registerMetricHelp("Contest","Trading competition identified from published announcements; live status and payout completeness are not indexed.");
registerMetricHelp("Verified GNS swaps","Retained wallet exchanges with reconciled supported-token legs and sufficient swap evidence. Not complete lifetime activity.");
registerMetricHelp("GNS side","Buy means GNS received in a verified exchange; sell means GNS sent. Unverified or non-GNS exchanges are not assigned a GNS trade side.");
registerMetricHelp("Sent|Received","Observed amount leaving or entering the identified endpoint in the displayed asset units. For verified wallet swaps, the legs are asset conversions, not additional treasury cash flow.");
registerMetricHelp("Execution rate","Observed counter-token quantity per GNS exchanged, excluding separately paid fees. Not a USD price unless explicitly converted.");
registerMetricHelp("Total GNS bought|Total GNS sold|Net GNS acquired","Verified observed wallet purchases, sales, or purchases minus sales in the selected retained archive. Missing history may change totals.");
registerMetricHelp("Observed inflow · priced subset|Observed outflow · priced subset|Observed net · priced subset","USD-valued supported-token wallet transfers across the selected perimeter. Net equals inflow minus outflow; incomplete scans and unpriced logs may change the result. Not verified expenses or revenue.");
registerMetricHelp("USD valuation coverage|Priced logs","Number of retained supported-token transfer logs with valid historical USD marks relative to observed logs; not completeness of chain indexing.");
registerMetricHelp("Inflow · units|Outflow · units|Net · units","Native units received, sent or received minus sent for the exact network and token contract. Different assets are not summed.");
registerMetricHelp("Inflow USD|Outflow USD|Net USD · priced subset","Observed wallet movement amounts valued using retained daily marks; net equals inflow minus outflow. Not necessarily operational expenditure.");
registerMetricHelp("Transactions","Retained matching transfer logs or transaction groups, as described in the containing panel; not a complete on-chain census.");
registerMetricHelp("Current epoch|Configured delay|Hypothetical unlock epoch|New unlock epoch","Observed vault epoch, configured withdrawal delay in epochs, or the epoch a new successful request would target. Actual rollovers may differ from nominal cadence.");
registerMetricHelp("Discovered pending withdrawals|Discovered collateral|All retained pending capital","Outstanding requests among discovered and checked keys valued in collateral units or USD as shown. Not a complete queue when event discovery is partial.");
registerMetricHelp("Complete queue coverage|Queue observations","Vaults with verified complete discovery versus vaults with retained withdrawal evidence. Checked keys alone do not establish completeness.");
registerMetricHelp("Current redemption limits","Sum of checked owner maxRedeem limits converted to collateral where available. Not guaranteed simultaneous liquidity.");
registerMetricHelp("Past-epoch residual shares","Remaining shares associated with earlier unlock epochs among checked keys, separate from pending capital.");
registerMetricHelp("Thin collateral buffer|Below 100%","Dashboard risk watch using evolving accounting coverage: below 100% is shortfall; 100% to below 105% is a monitoring warning, not an official protocol risk threshold.");
function metricHelpDefinition(label,context=''){
    const key=String(label||'').trim().toLowerCase();
    // These terms have different meanings in different tables; only define in reviewed contexts.
    if(key==='liquidation threshold'&&/silo|lending/i.test(context))return 'Lending collateral ratio at which a borrower may become liquidatable under the observed market configuration. Not a gTrade position liquidation price.';
    if(key==='liquidation threshold')return null;
    if(key==='original'&&!/nft|legacy|retirement/i.test(context))return null;
    if(key==='principal'&&!/liquidity|dex|treasury|position/i.test(context))return null;
    if(key==='fees'&&/financial|revenue|protocol activity|period totals/i.test(context))return 'Source-reported fees for the displayed period and protocol scope, not necessarily verified holder distributions.';
    if(key==='revenue'&&/financial|revenue|protocol activity|period totals/i.test(context))return 'Source-reported protocol revenue for the displayed period; not net earnings or a verified holder distribution.';
    if(/^(day|week|month|year)$/.test(key)&&/vault settlement comparison/i.test(context))return 'Completed UTC settlement comparison window: '+({day:1,week:7,month:30,year:365}[key])+' days ending at the latest completed UTC midnight.';
    if(/^(trading volume|trading fees|protocol revenue|revenue growth|p \/ revenue|p \/ fees) · (day|week|month(?: \(30 days\))?|year(?: \(365 days\))?|all time)$/.test(key))return 'Selected reporting-period metric. Trading volume, fees and revenue use source-reported completed-period flows; growth compares the preceding equal period; valuation multiples divide eligible market capitalization by annualized period flow (lifetime uses unannualized totals). See source and coverage before comparing.';
    if(/^(day|week|month(?: \(30 days\))?|year(?: \(365 days\))?|all recovered|24h|7d|30d) · vault counter change$/.test(key))return 'Signed settlement counter movement valued with the end-boundary or current collateral mark according to the containing panel. Partial subtotals are not complete totals.';
    return metricHelpDefinitions.get(key)||null;
}
function metricHelpLabel(node){return (node.querySelector(':scope > .sort-column')?.textContent||[...node.childNodes].filter(n=>n.nodeType===3||n.nodeType===1&&!n.matches('button,svg,.info')).map(n=>n.textContent).join('')).trim();}
function enhanceMetricHelp(root){
    for(const node of root.querySelectorAll('h2,h3,h4,.kpi .label,th')){
        const label=metricHelpLabel(node);if(!label)continue;
        const existing=node.querySelector(':scope > button[data-info]')||(node.matches('h2')&&node.parentElement?.matches('.panelhead > div')?node.parentElement.querySelector(':scope > button[data-info]'):null);
        if(existing){existing.setAttribute('aria-label',(existing.dataset.helpStatus==='undocumented'?'Definition pending: ':'Explanation: ')+label);continue;}
        const context=node.closest('.panel')?.querySelector('.panelhead h2')?.textContent||'';
        const definition=metricHelpDefinition(label,context);
        if(!definition)continue; // Do not display a help button that contains no explanation.
        const b=document.createElement('button');b.type='button';b.className='info metric-help';
        b.dataset.info=definition;b.dataset.helpStatus='defined';b.setAttribute('aria-label','Explanation: '+label);node.append(b);
    }
}

const renderers={overview,treasury,supply:supplyPage,distribution,vaults,trading,history:historyPage,markets,news,timelocks,sources};
document.addEventListener('click',e=>{const anchor=e.target.closest?.('[data-legacy-conversions-open]');if(!anchor)return;e.preventDefault();supplyView='legacy';openViewRoute('supply');});
document.addEventListener('click',e=>{const anchor=e.target.closest?.('[data-delisting-open]');if(!anchor)return;e.preventDefault();distributionView='delisting';openViewRoute('distribution');});
document.addEventListener('click',e=>{const a=e.target.closest?.('a[href="#history"],a[href="#sources"],a[href="#treasury"]');if(!a||a.closest('#nav'))return;const text=a.textContent.toLowerCase();if(a.hash==='#history')historyView=/governance|timelock/.test(text)?'governance':/event history|vault flow/.test(text)?'vault':'mint';if(a.hash==='#sources'){if(/controller|timelock/.test(text))sourceView='governance';else if(/volume/.test(text))sourceView='markets';else sourceView='collection';}if(a.hash==='#treasury'){treasuryView=/receipt|reconciliation|wallet activity|movement|transaction/.test(text)?'transactions':/external collateral/.test(text)?'activity':'balances';}e.preventDefault();openViewRoute(a.hash.slice(1));});
// A page-level status is about the evidence, not whether the protocol is solvent.
function pageHealthRows(route,now=Date.now()){
    const globalTrading=route==='trading'&&['settlements','history'].includes(tradingView);
    const ag=a(), source=arr(ag.source_health), market=arr(ag.market_source_health), scoped=(r)=>globalTrading||!r.chain||selectedChain==='all'||r.chain===selectedChain||['overview','markets','news','sources'].includes(route);
    const rows=source.filter(r=>scoped(r)&&(r.dataset==='Pinned block'||['overview','supply','distribution','sources'].includes(route))).map(r=>({...r,freshness:sourceAgeState(r.observed_at,now)}));
    const groups=route==='news'?['news']:route==='markets'?(marketView==='execution'?['benchmark','matrix']:['financial','benchmark']):route==='sources'?['financial','benchmark','matrix','news']:route==='overview'?['financial','benchmark']:[];
    const markets=market.filter(r=>groups.includes(r.group)&&(route!=='overview'||r.dataset==='gains-network'||r.group==='benchmark'));
    rows.push(...markets.map(r=>({...r,freshness:marketHealthState(r,now)})));
    const add=(dataset,ok,detail,stamp=data.observed_at)=>rows.push({dataset,coverage:ok?'available':'partial',freshness:sourceAgeState(stamp,now),observed_at:stamp,detail});
    add('Snapshot',!!data.observed_at,'Freshness of the loaded snapshot.');
    if(!source.some(r=>r.dataset==='Pinned block'))add('Pinned block diagnostics',false,'Source-level pin checks not published.');
    if(groups.length&&!markets.length)add('Provider diagnostics',false,'No source checks published for these datasets.');
    if(route==='markets'){const q=ag.news?.pair_status;add('Market registry statuses',arr(q?.rows).length>0&&q?.refresh_ok===true&&num(q?.counts?.unknown)===0,(q?.counts?.unknown??'?')+' unverified registry statuses.',q?.retrieved_at);}
    if(route==='vaults'||route==='overview'){
        const vs=liveVaultRows(route==='overview'?arr(data.vaults):filtered(data.vaults),route==='overview'?'evolving':vaultCoverageMode);

        if(route==='overview'||['overview','performance'].includes(vaultView)){const p=route==='overview'?valuationPeriod:yieldPeriod,n=vs.filter(v=>vaultYieldMark(v,p)).length;add('Vault historical APY',vs.length>0&&n===vs.length,n+' / '+vs.length+' vaults with comparable pinned share returns for '+p+'.');}
        add('Vault accounting',vs.length>0&&vs.every(r=>r.accounting?.status==='formula_matched'&&r.evolvingRatio!==null&&sourceAgeState(r.group?.utc,now)==='Fresh'),vs.filter(r=>r.accounting?.status==='formula_matched'&&r.evolvingRatio!==null).length+' / '+vs.length+' validated evolving readings.');
    }
    if(route==='trading'){const cs=globalTrading?arr(data.chains):filtered(data.chains),pnl=pnlCoverageSummary(cs);add('Open PnL marks',pnl.countPct===100&&pnl.exposurePct===100,fmt(pnl.priced,0)+' / '+fmt(pnl.returned,0)+' priced returned positions; nominal exposure coverage '+pct(pnl.exposurePct)+'.');add('Net trader open PnL',false,'Protocol valuation not verified; external gross marks only.');add('Trading volume',currentNativeVolume().covered_chains===4,'Rolling native API coverage.');const granular=arr(ag.granular_volume?.chains).filter(r=>cs.some(c=>c.chain===r.chain)),counts=granular.filter(r=>['count_reconciled','empty_reconciled'].includes(r.activity?.status)),volumes=granular.filter(r=>['reconciled','empty_reconciled'].includes(r.status));add('72h protocol activity counts',cs.length>0&&counts.length===cs.length,counts.length+' / '+cs.length+' networks with reconciled action counts; not USD volume.');add('72h pair-level USD volume',cs.length>0&&volumes.length===cs.length,volumes.length+' / '+cs.length+' networks with reconciled USD volume or verified empty history.');}
    if(route==='supply'){
        const supply=ag.supply;add('Supply inventory',!!supply&&num(supply.sum_effective_chain_supply)!==null,'Four-chain effective supply inventory; not proven global circulation.');
    }
    if(route==='supply'&&supplyView==='legacy'){
        const n=ag.legacy_nfts,c=n?.multichain_claims;
        add('NFT bridge backing',n?.matched_tier_count===5&&n?.original_counts_verified===true&&n?.swap_backing_matched===true,n?String(n.matched_tier_count??0)+' / 5 tiers match by count; identity and redeemability require separate evidence.':'Not collected.');
        add('NFT historical redemptions',c?.coverage_complete===true,'Receipt coverage and Polygon handler attribution remain separate.',n?.observed_at);
    }
    if(route==='timelocks'){
        const cs=arr(ag.governance_coverage?.chains).filter(scoped), known=cs.reduce((n,r)=>n+(num(r.controllers)??0),0), complete=cs.reduce((n,r)=>n+(num(r.complete_indexes)??0),0);add('Timelock controller coverage',known>0&&cs.every(r=>num(r.controllers)!==null&&num(r.complete_indexes)===num(r.controllers)),complete+' / '+known+' known indexes complete; see Coverage tab.');
    }
    if((route==='treasury'&&['activity','swaps','transactions'].includes(treasuryView))||(route==='history'&&historyView==='wallet'))add('Wallet movement archive',false,dailyGovernance?'Retained observations; complete daily wallet-wide scans are not guaranteed.':'Archive unavailable.');
    if(route==='treasury'){const vs=filtered(data.vaults), fees=filtered(data.governance_fees);add('Pending governance fees',fees.length>0&&fees.length===vs.length&&fees.every(r=>num(r.pending)!==null),fees.length+' collateral readings.');}
    if(route==='treasury'&&treasuryView==='liquidity'){
        const positions=filtered(data.dex_positions).filter(r=>arr(r.tokens).some(t=>t.native_gns===true));
        const ready=positions.filter(r=>num(r.price_range?.spot_quote_per_gns)>0&&num(r.price_range?.lower_quote_per_gns)>0&&num(r.price_range?.upper_quote_per_gns)>0);
        add('Treasury LP price ranges',positions.length>0&&ready.length===positions.length,ready.length+' / '+positions.length+' tracked GNS positions with pool spot and bounds. Not whole-pool liquidity coverage.');
    }
    if(route==='distribution'&&distributionView==='lending'){const m=ag.lending_markets?.silo_v1?.latest;add('Silo lending market',siloMarketVerified(m)&&m.status==='ok',siloMarketVerified(m)?'Pinned market observations; account-level positions not indexed.':m?.reason||'Not collected.',m?.timestamp);}
    if(route==='distribution'&&distributionView==='dex'){const ps=filtered(ag.gns_distribution?.dex_liquidity_ranges?.rows||[]),excluded=filtered(ag.gns_distribution?.dex_liquidity_ranges?.excluded||[]);const ticks=ps.filter(r=>r.profile_kind!=='constant_product');add('Pool-wide liquidity windows',ticks.length>0&&ticks.every(r=>r.status==='observed_window')&&!excluded.length,ticks.filter(r=>r.status==='observed_window').length+' / '+ticks.length+' supported tick/bin pools observed; '+ticks.filter(dexFullRange).length+' full range; '+excluded.length+' excluded. Constant-product reserve profiles separate.');}
    if(route==='overview'){const h=ag.gns_distribution?.identified_holdings;add('GNS holdings inventory',h?.complete_identified===true&&!!h.coverage_key,(h?.read_count??'?')+' / '+(h?.expected_count??'?')+' identified addresses read.',ag.gns_distribution?.observed_at||data.observed_at);}
    if(route==='distribution'&&!source.some(r=>r.dataset==='GNS holdings'))add('GNS address inventory',false,'Holdings coverage checks not published.');
    if(['overview','sources'].includes(route))for(const r of arr(ag.collection_integrity?.checks))add(r.check,r.status==='pass',r.detail);
    const ext=arr(ag.extended_source_health);
    const extendedGroups=route==='sources'?['collection','nfts','vaults','dex','governance','lending']:route==='overview'?['collection']:[];
    for(const r of ext.filter(r=>extendedGroups.includes(r.group)))rows.push({...r,freshness:sourceAgeState(r.observed_at,now)});
    if(route==='overview'&&!ext.some(r=>r.group==='collection'))add('Collection provenance',data.collection_version_status==='recorded','Raw collector version not independently recorded in legacy snapshots.');
    return rows;
}
function pageHealthStatus(rows){return rows.length>0&&rows.every(r=>!healthNeedsAttention(r));}
function renderPage(route){
    const rows=pageHealthRows(route),ok=pageHealthStatus(rows),issues=rows.filter(r=>healthNeedsAttention(r)).length;
    const top=`<button type="button" class="page-health-indicator ${ok?'positive':'negative'}" aria-label="Data health: ${ok?'checks passed':issues+' checks need attention'}" title="${ok?'Data health checks passed':issues+' data health checks need attention'}" aria-controls="page-data-health" aria-expanded="false" data-page-health>${ok?'✓':'×'}</button>`;
    const bottom=`<details id="page-data-health" class="panel page-data-health" data-health-route="${esc(route)}"><summary><span>Data health</span><small>${issues?issues+' checks need attention':'Reported checks passed'}</small></summary><div class="page-health-body"><p class="sub">Coverage and freshness, not vault solvency or proof of complete history.</p>`+'<p class="sub">'+esc(healthSummary(rows))+'</p>'+healthRowsTable(rows)+(route==='sources'?publicationQualityPanel()+sourceHealthPanel()+dataFreshnessPanel()+collectionIntegrityPanel()+marketHealthPanel(['financial','benchmark','matrix','news']):'')+'</div></details>';
    const page=renderers[route]().replace('</h1>',top+'</h1>');
    return page+(overviewMetricsOnly?'<p class="sub deferred-metrics-note">Page-specific data loaded. Other datasets are fetched when needed; full JSON remains available.</p>':'')+bottom;
}
// Start closed on navigation, but preserve an explicit opening on same-page refresh.
function bindPageHealth(root,wasOpen=false){
    const panel=root.querySelector('#page-data-health'),indicator=root.querySelector('[data-page-health]');
    if(!panel||!indicator)return;
    panel.open=wasOpen;
    const sync=()=>indicator.setAttribute('aria-expanded',String(panel.open));
    panel.addEventListener('toggle',sync);sync();
    indicator.addEventListener('click',()=>{
        panel.open=true;sync();panel.scrollIntoView({block:'start'});
        panel.querySelector(':scope > summary')?.focus({preventScroll:true});
    });
}
function normalizeGnsLabels(root){const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(walk.nextNode()){const n=walk.currentNode;if(n.parentElement?.closest('pre,code,script,style')||/https?:\/\//i.test(n.nodeValue))continue;const next=n.nodeValue.replace(/\bgns\b/gi,'GNS');if(next!==n.nodeValue)n.nodeValue=next;}}
// Keep the active tab visible after a mobile redraw without moving the page vertically.
function revealActiveMobileTabs(root){
    if(!window.matchMedia?.('(max-width: 900px)')?.matches)return;
    for(const tabs of root.querySelectorAll('.dashboard-tabs,.market-tabs')){
        const active=tabs.querySelector('button[aria-pressed="true"]');
        if(!active||tabs.scrollWidth<=tabs.clientWidth)continue;
        const outer=tabs.getBoundingClientRect(),inner=active.getBoundingClientRect();
        if(inner.left<outer.left+4)tabs.scrollLeft+=inner.left-outer.left-4;
        else if(inner.right>outer.right-4)tabs.scrollLeft+=inner.right-outer.right+4;
    }
}
function render(){if(!data)return;if(!routeMetricsReady(currentRoute())){notice('Loading required metrics for this page…');return;}hideMetric();hideChartPoint();const route=currentRoute();const previousHealth=$('page-data-health'),healthWasOpen=previousHealth?.dataset.healthRoute===route&&previousHealth.open===true;lazyResearchBodies=new Map();lazyResearchActive=true;try{$('content').innerHTML=renderPage(route);}finally{lazyResearchActive=false;}bindPageHealth($('content'),healthWasOpen);applyWalletAliases($('content'));compactContracts($('content'));organizePanels($('content'),route);groupAdjacentFilters($('content'));labelTableRegions($('content'));cleanRendered($('content'));normalizeGnsLabels($('content'));addAddressCopyButtons($('content'));labelMetricControls($('content'));enhanceCharts($('content'));detailsToggle($('content'),route);compactQuantityCells($('content'));sortableTables($('content'),route);enhanceMetricHelp($('content'));document.querySelectorAll('#nav a').forEach(el=>{let active=route==='timelocks'&&timelockView==='contests'?el.hash==='#timelocks/contests':el.hash==='#'+route;el.classList.toggle('active',active);if(active)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')});bindPageControls(route);revealActiveMobileTabs($('content'));}
function bindPageControls(route){if($('dexCustomTargetForm'))$('dexCustomTargetForm').onsubmit=e=>{e.preventDefault();const x=Number($('dexCustomTarget').value);if(!Number.isFinite(x)||x<=0)return;dexCustomTarget=String(x);renderPreservingView();$('dexCustomTarget')?.focus({preventScroll:true});};if($('positionRiskTableView'))$('positionRiskTableView').onchange=e=>{positionRiskTableView=e.target.checked;};for(const [id,fn] of [['positionRiskAsset',v=>{positionRiskAsset=v;positionRiskPage='1'}],['positionRiskMarket',v=>{positionRiskMarket=v;positionRiskPage='1'}],['positionRiskSide',v=>{positionRiskSide=v;positionRiskPage='1'}],['positionRiskFilter',v=>{positionRiskFilter=v;positionRiskPage='1'}],['positionRiskOrder',v=>{positionRiskOrder=v;positionRiskPage='1'}],['positionRiskPageSize',v=>{positionRiskPageSize=v;positionRiskPage='1'}],['positionRiskPage',v=>positionRiskPage=v],['activityLookbackDays',v=>{activityLookbackDays=v;dailyPairDay='all'}],['dailyPairDay',v=>dailyPairDay=v],['walletLedgerScope',v=>{walletLedgerScope=v;walletLedgerPage='1'}],['walletLedgerAsset',v=>{walletLedgerAsset=v;walletLedgerPage='1'}],['walletLedgerEndpoint',v=>{walletLedgerEndpoint=v;walletLedgerPage='1'}],['walletLedgerPage',v=>walletLedgerPage=v],['dailyMovementGroup',v=>{dailyMovementGroup=v;dailyMovementDay='all'}],['dailyMovementDay',v=>dailyMovementDay=v],['collateralScale',v=>collateralScale=v],['vaultCoveragePeriod',v=>vaultCoveragePeriod=v],['vaultCoverageAxis',v=>vaultCoverageAxis=v],['vaultCapitalPeriod',v=>vaultCapitalPeriod=v],['chainFilter',v=>selectedChain=v],['periodFilter',v=>period=v],['benchmarkFilter',v=>benchmark=v],['assetFilter',v=>assetFilter=v],['venueFilter',v=>venueFilter=v],['valuationPeriod',v=>valuationPeriod=v],['directionalClass',v=>directionalClass=v],['directionalPair',v=>directionalPair=v],['directionalSide',v=>directionalSide=v],['directionalHours',v=>directionalHours=v],['directionalLeverage',v=>directionalLeverage=v],['directionalBasis',v=>directionalBasis=v],['directionalUnit',v=>directionalUnit=v],['directionalGains',v=>directionalGains=v],['tierAsset',v=>tierAsset=v],['executionUnit',v=>executionUnit=v],['executionBasis',v=>executionBasis=v],['fundingSide',v=>fundingSide=v],['fundingHours',v=>fundingHours=v],['executionHistoryPeriod',v=>executionHistoryPeriod=v],['executionHistoryVenue',v=>executionHistoryVenue=v],['executionCompareVenue',v=>executionCompareVenue=v],['tierNotional',v=>tierNotional=v],['tierLeverage',v=>tierLeverage=v],['newsPeriod',v=>newsPeriod=v],['ocHistoryPeriod',v=>ocHistoryPeriod=v],['vaultEventKind',v=>vaultEventKind=v],['vaultFlowPeriod',v=>vaultFlowPeriod=v],['supplyPeriod',v=>supplyPeriod=v],['custodyMetric',v=>custodyMetric=v],['custodyUnit',v=>custodyUnit=v],['vaultHistoryChoice',v=>vaultHistoryChoice=v],['vaultShareChoice',v=>vaultShareChoice=v],['vaultSharePeriod',v=>vaultSharePeriod=v],['vaultOCSeries',v=>vaultOCSeries=v],['dexHistoryFrom',v=>dexHistoryFrom=v],['dexHistoryTo',v=>dexHistoryTo=v],['dexHistoryBand',v=>dexHistoryBand=v],['poolLiquiditySort',v=>poolLiquiditySort=v],['poolLiquidityChoice',v=>poolLiquidityChoice=v],['poolLiquidityDetail',v=>poolLiquidityDetail=v],['poolLiquidityMetric',v=>poolLiquidityMetric=v],['poolLiquidityZoom',v=>poolLiquidityZoom=v],['aggregateLiquidityZoom',v=>aggregateLiquidityZoom=v],['hourlyCustodyPeriod',v=>hourlyCustodyPeriod=v],['hourlyCustodySeriesId',v=>hourlyCustodySeriesId=v],['hourlyCustodyUnit',v=>hourlyCustodyUnit=v],['distributionHistoryChoice',v=>distributionHistoryChoice=v],['distributionHistoryUnit',v=>distributionHistoryUnit=v],['assetHistoryChoice',v=>assetHistoryChoice=v],['supplySeries',v=>supplySeries=v],['legacyHistorySeries',v=>legacyHistorySeries=v],['pairStatusFilter',v=>pairStatusFilter=v],['pairAssetFilter',v=>pairAssetFilter=v],['rewardPeriod',v=>rewardPeriod=v],['yieldPeriod',v=>yieldPeriod=v],['distributionPeriod',v=>distributionPeriod=v],['distributionView',v=>distributionView=v],['assetsPeriod',v=>assetsPeriod=v],['operatingPeriod',v=>operatingPeriod=v],['operatingSeries',v=>operatingSeries=v],['marketCohort',v=>marketCohort=v],['marketPeer',v=>marketPeer=v],['marketMetric',v=>marketMetric=v],['relativeBasis',v=>relativeBasis=v],['relativeMetric',v=>relativeMetric=v],['relativePeer',v=>relativePeer=v],['scenarioScale',v=>scenarioScale=v],['relativeScale',v=>relativeScale=v],['rankingScale',v=>rankingScale=v],['marketHistoryMetric',v=>marketHistoryMetric=v],['gainsHistoryMetric',v=>gainsHistoryMetric=v],['marketHistoryScale',v=>marketHistoryScale=v],['scenarioPeer',v=>relativePeer=v]])if($(id))$(id).onchange=e=>{fn(e.target.value);if(['chainFilter','poolLiquiditySort','poolLiquidityChoice','poolLiquidityDetail','poolLiquidityMetric','poolLiquidityZoom','aggregateLiquidityZoom','distributionView'].includes(id))syncViewHash(true);render();$(id)?.focus({preventScroll:true})};for(const [attr,set] of [['supply-view',v=>supplyView=v],['vault-view',v=>vaultView=v],['trading-view',v=>tradingView=v],['distribution-view',v=>distributionView=v],['history-view',v=>historyView=v],['source-view',v=>sourceView=v],['timelock-view',v=>timelockView=v],['treasury-view',v=>treasuryView=v]])document.querySelectorAll(`[data-${attr}]`).forEach(b=>b.onclick=()=>{const v=b.getAttribute('data-'+attr);set(v);syncViewHash(true);requestRouteMetrics();render();document.querySelector(`[data-${attr}="${v}"]`)?.focus()});document.querySelectorAll('[data-vault-coverage]').forEach(b=>b.onclick=()=>{vaultCoverageMode=['evolving','epoch','current'].includes(b.dataset.vaultCoverage)?b.dataset.vaultCoverage:'evolving';render();document.querySelector(`[data-vault-coverage="${vaultCoverageMode}"]`)?.focus()});document.querySelectorAll('[data-news-view]').forEach(b=>b.onclick=()=>{newsView=b.dataset.newsView;syncViewHash(true);requestRouteMetrics();render();document.querySelector(`[data-news-view="${newsView}"]`)?.focus()});if($('pairSearchForm'))$('pairSearchForm').onsubmit=e=>{e.preventDefault();pairSearch=$('pairSearch').value;render();$('pairSearch')?.focus()};if($('showAllPairs'))$('showAllPairs').onclick=()=>{showAllPairs=!showAllPairs;pairSearch='';pairStatusFilter='all';pairAssetFilter='all';render();$('showAllPairs')?.focus()};if($('resetPairs'))$('resetPairs').onclick=()=>{showAllPairs=false;pairSearch='';pairStatusFilter='all';pairAssetFilter='all';render();$('pairSearch')?.focus()};document.querySelectorAll('[data-market-view]').forEach(b=>b.onclick=()=>{marketView=b.dataset.marketView;syncViewHash(true);requestRouteMetrics();render();document.querySelector(`[data-market-view="${marketView}"]`)?.focus()});if($('walletMovementRange'))$('walletMovementRange').onsubmit=e=>{e.preventDefault();const from=$('walletMovementFrom').value,to=$('walletMovementTo').value;if(from&&to&&from>to){$('walletMovementTo').setCustomValidity('End date must be on or after start date.');$('walletMovementTo').reportValidity();return;}dailyMovementFrom=from;dailyMovementTo=to;dailyMovementDay='all';render();};if($('walletMovementTo'))$('walletMovementTo').oninput=()=> $('walletMovementTo').setCustomValidity('');if($('walletMovementFrom'))$('walletMovementFrom').oninput=()=> $('walletMovementTo').setCustomValidity('');if($('walletMovementClear'))$('walletMovementClear').onclick=()=>{dailyMovementFrom='';dailyMovementTo='';dailyMovementDay='all';render();};if($('swapHistoryMode'))$('swapHistoryMode').onchange=e=>{swapHistoryMode=e.target.value;swapHistoryPage='1';render();};if($('swapHistoryLoad'))$('swapHistoryLoad').onclick=()=>void loadSwapHistory();if($('swapHistoryFilter'))$('swapHistoryFilter').onchange=e=>{swapHistoryFilter=e.target.value;swapHistoryPage='1';render();};if($('swapHistoryPage'))$('swapHistoryPage').onchange=e=>{swapHistoryPage=e.target.value;render();};if($('dailyMovementMonth'))$('dailyMovementMonth').onchange=e=>{dailyMovementMonth=e.target.value;dailyMovementDay='all';dailyMovementFrom='';dailyMovementTo='';void loadDailyGovernance();};bindGovernanceControls();if(route==='distribution'&&distributionView==='dex')syncViewHash();updateStatus();}
function updateStatus(){if(!data)return;const ms=Date.now()-Date.parse(data.observed_at),future=ms< -300000,minutes=Math.max(0,Math.floor(ms/60000)),state=!Number.isFinite(ms)?'unknown':future?'future':minutes<90?'fresh':minutes<180?'delayed':'stale',labels={fresh:'Data fresh',delayed:'Data delayed',stale:'Data stale',future:'Clock mismatch',unknown:'Unknown'},age=minutes<60?minutes+'m':Math.floor(minutes/60)+'h '+minutes%60+'m';let el=$('status');el.className='freshness '+state;el.textContent=(local?'Local file · ':overviewMetricsOnly?'Published page · ':'Published snapshot · ')+labels[state]+' · '+dt(data.observed_at)+(state==='future'||state==='unknown'?'':' · '+age+' ago');el.title='Age of loaded snapshot, not proof of the latest collector run or successful publication. Expected interval: 1 hour. Fresh under 90 minutes, delayed under 3 hours, stale at 3 hours or more.';}

function notice(t){$('notice').hidden=!t;$('notice').textContent=cleanText(t||'');syncUpdateToast();}
function validate(d){if(d?.aggregates?._publication_parts)throw Error('Split core file is incomplete; download the complete JSON from the dashboard.');if(!d||d.schema!==1||!Array.isArray(d.chains)||!d.chains.length||!d.summary||!Number.isFinite(Date.parse(d.observed_at)))throw new Error('Expected Gains Monitor public metrics schema v1, not a raw snapshot.');return normalizeHolderPolicy(normalizeValuation(d));}
// Backward compatibility: old public snapshots have a provider market cap, not an effective-supply valuation.
function normalizeValuation(d){let au=d.aggregates?.supply_audit,g=arr(d.financials).find(r=>r.protocol==='gains-network');if(!au||!g||au.valuation)return d;let price=num(arr(d.vaults).find(v=>v.chain==='arbitrum'&&String(v.vault).toLowerCase()==='ggns')?.price_usd),four=num(au.four_chain_effective_supply),five=num(au.five_chain_effective_sum),product=x=>x!==null&&x>=0&&price!==null&&price>0?x*price:null,reported=g.market_cap;au.valuation={basis:'effective_four_chain_v1',effective_supply_gns:four,price_usd:price,market_cap_usd:product(four),reported_market_cap_usd:reported,four_chain_market_cap_usd:product(four),apechain_effective_supply_gns:au.apechain?.effective_supply,apechain_included:false,apechain_status:num(au.apechain?.timestamp)!==null&&Date.parse(d.observed_at)-Number(au.apechain.timestamp)*1000>7200000?'ApeChain pinned block stale; excluded from primary valuation':'Archived data; canonical backing not verified',apechain_inclusive_supply_gns:five,apechain_inclusive_market_cap_usd:product(five)};g.market_cap=product(four);g.reported_market_cap=reported;g.market_cap_basis=au.valuation.basis;for(let [period,days] of [['1d',1],['7d',7],['30d',30],['365d',365],['all',null]])for(let field of ['fees','revenue','holder_revenue'])g['p_'+field+'_'+period]=safeRatio(g.market_cap,g[field+'_'+period],days===null?1:days/365);g.market_cap_to_annualized_revenue=g.p_revenue_7d;return d;}

function normalizeHolderPolicy(d){let g=arr(d.financials).find(r=>r.protocol==='gains-network');if(!g)return d;for(let [p] of periodOptions){let k='holder_revenue_'+p;if(num(g[k])!==null)g['reported_'+k]=g[k];g[k]=null;g['p_'+k]=null;}g.holder_to_fees_pct=null;for(let r of arr(d.aggregates?.fee_flows_by_chain))for(let k of ['holder_revenue_7d','holder_revenue_share_pct']){if(num(r[k])!==null)r['reported_'+k]=r[k];r[k]=null;}return d;}
function holderPolicyPanel(){return panel('GNS holder revenue','The former fee-funded BBB allocation is paused under the governance policy. Actual distributions have not been independently verified.',kpis(`<div class="kpi policy-disabled"><div class="label">Fee-funded BBB</div><div class="value">${statusChip('red','Paused')}</div><small>Governance policy · 0% burn allocation</small></div>`,kpi('Verified holder revenue','—','Distributions not verified'))+`<p>${link('https://gov.gains.trade/t/make-gains-great-again/226','Governance proposal')}</p>`);}
// Published data may update independently of code. Never replace a local upload.
let loadedMetricsText=null,pendingCode=false,pendingData=false,checking=false,loading=false,autoRefresh=true,lastChecked=null,lastRefresh=null,refreshError='',pendingRender=false,sourceGeneration=0;
let advertisedVersion=null,codeUpdateBusy=false,codeUpdateWarning='',refreshFeedback='',dismissedUpdateNotice=null;
function updateToastSignature(){return JSON.stringify([advertisedVersion,pendingCode,pendingData,codeUpdateBusy,$('updateStatus').textContent||'',$('refreshWarning').textContent||'',$('notice').textContent||'']);}
function syncUpdateToast(){const toast=$('updateToast'),dismiss=$('updateDismiss');if(!toast||!dismiss)return;const actionable=pendingCode||pendingData,visible=!!($('updateStatus').textContent||$('refreshWarning').textContent||$('notice').textContent),collapsed=dismissedUpdateNotice===updateToastSignature();if(!actionable&&!visible)dismissedUpdateNotice=null;toast.hidden=!actionable&&(!visible||collapsed);toast.className='update-toast'+(collapsed?' is-collapsed':'');dismiss.hidden=collapsed||!visible;}
function dismissUpdateToast(){dismissedUpdateNotice=updateToastSignature();syncUpdateToast();if(pendingCode||pendingData)$('update').focus?.();else $('refresh').focus?.();}
try{autoRefresh=localStorage.getItem('gf-auto-refresh')!=='off'}catch{}
const versionLabel=()=>{$('version').textContent='Dashboard v'+DASHBOARD_VERSION+(data?.collection_version_status==='recorded'?' · Monitor v'+data.collector_version:' · Collector unverified')+((data?.publisher_version||data?.collector_version)?' · Publisher v'+(data.publisher_version||data.collector_version):'');};
function newerVersion(v,current=DASHBOARD_VERSION){if(typeof v!=='string'||!/^\d+\.\d+(?:\.\d+)?$/.test(v))return false;const a=v.split('.').map(Number),b=current.split('.').map(Number);return (a[0]-b[0]||a[1]-b[1]||(a[2]||0)-(b[2]||0))>0;}
function showUpdate(){let b=$('update');b.hidden=!(pendingCode||pendingData);b.disabled=codeUpdateBusy||loading;b.textContent=codeUpdateBusy?'Checking release…':pendingCode?'Update dashboard':'Load new data';b.title=pendingCode?'New dashboard code available':'New published data available';$('updateStatus').textContent=codeUpdateBusy?'Checking dashboard deployment…':pendingCode?'Dashboard update available':pendingData?'Data update available':refreshFeedback;if($('refreshWarning'))$('refreshWarning').textContent=redactIpText([codeUpdateWarning,refreshError].filter(Boolean).join(' · '));$('autoRefresh').textContent=local?'Auto: local file':autoRefresh?'Auto: on':'Auto: paused';$('autoRefresh').setAttribute('aria-pressed',String(autoRefresh&&!local));$('autoRefresh').disabled=local;$('refresh').disabled=loading;$('refresh').textContent='Refresh';$('refresh').setAttribute('aria-busy',String(loading));$('refresh').title=loading?'Refreshing published data…':'Fetch latest published data (does not run Monitor)';syncUpdateToast();}
// Check the deployed HTML and code before navigating; version.json can arrive first.
async function verifyDashboardRelease(target){const html=await freshText('index.html');const script=html.match(/<script\b[^>]*\bsrc=["']app\.js\?v=([\d.]+)["']/i);const css=html.match(/<link\b[^>]*\bhref=["']style\.css\?v=([\d.]+)["']/i);if(!script||script[1]!==target||!css||css[1]!==target)throw Error('Dashboard HTML not ready');const [code,style]=await Promise.all([freshText('app.js?v='+encodeURIComponent(target)),freshText('style.css?v='+encodeURIComponent(target))]);if(!code.includes("const DASHBOARD_VERSION='"+target+"'"))throw Error('Dashboard code not ready');if(!style.includes('/* Dashboard version: '+target+' */'))throw Error('Dashboard styles not ready');}
async function installDashboardUpdate(){if(!pendingCode||!advertisedVersion||codeUpdateBusy)return;const target=advertisedVersion;codeUpdateBusy=true;codeUpdateWarning='';showUpdate();try{await verifyDashboardRelease(target);if(local||target!==advertisedVersion)return;const url=new URL('index.html',location.href);url.searchParams.set('update',target+'-'+Date.now());url.hash=location.hash;location.replace(url.href);}catch{codeUpdateWarning='Dashboard deployment not ready. Retry later; Refresh still loads published data.';}finally{codeUpdateBusy=false;showUpdate();}}
let publicationFiles={},publicResponseCache=new Map();
function isPublicDataset(file){return /^(metrics|metrics-part-[0-9]{4}|governance_audit|governance_daily|governance-\d{4}-(0[1-9]|1[0-2]))\.json$/.test(file);}
// Content-addressed public data only. The current network manifest or split
// descriptor supplies the expected identity; disk contents are never trusted.
const PUBLIC_DISK_CACHE='gf-verified-public-v1',PUBLIC_DISK_LIMIT=24000000,PUBLIC_DISK_ENTRIES=128,PUBLIC_DISK_ITEM_LIMIT=12000000;
let diskWrites=Promise.resolve(),diskDisabled=false;
const validDiskIdentity=(hash,bytes)=>typeof hash==='string'&&/^[a-f0-9]{64}$/.test(hash)&&Number.isSafeInteger(bytes)&&bytes>0&&bytes<=PUBLIC_DISK_ITEM_LIMIT;
const diskKey=(hash,bytes)=>new URL('.gf-cache/'+hash+'/'+bytes,location.href).href;
const sha256Text=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
async function boundedDisk(action){
    if(diskDisabled||!globalThis.caches||!globalThis.crypto?.subtle||!location.href||!/^https?:/.test(location.href))return null;
    let timer;try{return await Promise.race([action(),new Promise(resolve=>{timer=setTimeout(()=>{diskDisabled=true;resolve(null);},1500);})]);}catch{return null;}finally{clearTimeout(timer);}
}
async function readDiskPublic(hash,bytes){
    if(!validDiskIdentity(hash,bytes))return null;
    return boundedDisk(async()=>{
        const cache=await caches.open(PUBLIC_DISK_CACHE),key=diskKey(hash,bytes),hit=await cache.match(key);
        if(!hit)return null;
        const raw=await hit.text(),encoded=new TextEncoder().encode(raw);
        if(encoded.length!==bytes||await sha256Text(encoded)!==hash){await cache.delete(key);return null;}
        return raw;
    });
}
// Calls are made only after hashing and matching the expected public identity.
// FIFO eviction bounds total retained bytes and entries; browser quota failures
// and unavailable storage are nonfatal. Serialize writers within this page.
async function storeDiskPublic(hash,bytes,raw){
    if(diskDisabled||!validDiskIdentity(hash,bytes)||!globalThis.caches||!globalThis.crypto?.subtle||!location.href||!/^https?:/.test(location.href))return;
    const write=diskWrites.then(async()=>{
        if(diskDisabled)return;
        try{
            const cache=await caches.open(PUBLIC_DISK_CACHE),key=diskKey(hash,bytes);
            let entries=[];for(const req of await cache.keys()){
                const match=new URL(req.url).pathname.match(/\/\.gf-cache\/([a-f0-9]{64})\/(\d+)$/),size=match?Number(match[2]):null;
                if(!match||!validDiskIdentity(match[1],size)||req.url===key){await cache.delete(req);continue;}entries.push({req,size});
            }
            let total=entries.reduce((n,r)=>n+r.size,0);
            while(entries.length>=PUBLIC_DISK_ENTRIES||total+bytes>PUBLIC_DISK_LIMIT){const first=entries.shift();if(!first)break;if(!await cache.delete(first.req))return;total-=first.size;}
            await cache.put(key,new Response(raw,{headers:{'Content-Type':'application/json'}}));
        }catch{/* Storage is optional; do not fail a valid publication. */}
    });
    diskWrites=write;
    await boundedDisk(()=>write);
}
function rememberPublicText(file,raw,hash){publicResponseCache.delete(file);publicResponseCache.set(file,{text:raw,sha256:hash,checkedAt:Date.now()});while(publicResponseCache.size>6)publicResponseCache.delete(publicResponseCache.keys().next().value);}
async function freshText(file,useManifest=false){
    const cached=publicResponseCache.get(file),meta=publicationFiles[file],expected=meta?.sha256;
    if(useManifest&&expected&&cached?.sha256===expected)return cached.text;
    if(useManifest&&isPublicDataset(file)&&validDiskIdentity(expected,meta?.bytes)){
        const disk=await readDiskPublic(expected,meta.bytes);if(disk!==null){rememberPublicText(file,disk,expected);return disk;}
    }
    const sep=file.includes('?')?'&':'?';let r=await fetch(file+sep+'_='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(file==='publication.json'?4000:20000)});if(!r.ok)throw Error('HTTP '+r.status);
    const raw=await r.text();
    if(isPublicDataset(file)&&!/^metrics-part-/.test(file)&&globalThis.crypto?.subtle){try{const bytes=new TextEncoder().encode(raw),hash=await sha256Text(bytes);rememberPublicText(file,raw,hash);if(hash===expected&&bytes.length===meta?.bytes)await storeDiskPublic(hash,bytes.length,raw);}catch{}}
    return raw;
}
async function readPublicationManifest(){try{const m=JSON.parse(await freshText('publication.json'));if(m.schema!==1||!m.files||!m.files['metrics.json'])throw Error('No manifest');publicationFiles=Object.fromEntries(Object.entries(m.files).filter(([k,v])=>isPublicDataset(k)&&v&&/^[a-f0-9]{64}$/.test(v.sha256)));}catch{publicationFiles={};}}

// Preserve raw JSON number tokens when reassembling a download, including integers
// larger than the browser's safe integer range. The input is already JSON-validated.
function rawObjectFields(text){
    let i=0;const fields=new Map(),ws=()=>{while(i<text.length&&/\s/.test(text[i]))i++;};
    const str=()=>{const start=i++;while(i<text.length){const c=text[i++];if(c==='\\')i++;else if(c==='"')return text.slice(start,i);}throw Error('Invalid JSON string');};
    ws();if(text[i++]!=='{')throw Error('Expected JSON object');ws();
    while(text[i]!=='}'){
        ws();if(text[i]!=='"')throw Error('Invalid JSON key');const key=JSON.parse(str());ws();if(text[i++]!==':')throw Error('Invalid JSON member');ws();const start=i;let depth=0;
        while(i<text.length){const c=text[i];if(c==='"'){str();continue;}if(c==='{'||c==='[')depth++;else if(c==='}'||c===']'){if(!depth)break;depth--;}else if(c===','&&!depth)break;i++;}
        if(fields.has(key))throw Error('Duplicate JSON member');fields.set(key,text.slice(start,i).trim());if(text[i]===','){i++;continue;}if(text[i]!=='}')throw Error('Invalid JSON object');
    }
    return fields;
}
const rawObjectText=fields=>'{'+[...fields].map(([k,v])=>JSON.stringify(k)+':'+v).join(',')+'}';
let splitMetricsCache=null,overviewMetricsCache=null;
// Only datasets not used by the Overview renderer are deferred. Unknown fields
// are eager by default so future publisher additions cannot silently disappear.
// market_history is eager because Overview renders provider revenue history.
const OVERVIEW_DEFERRED_FIELDS=new Set(['dex_liquidity_history','position_risk','timelocks','legacy_nfts','vault_coverage_history','vault_hourly_coverage']);
// Page-wide (all tabs, filters and details) dependencies. Unknown fields and
// root fields remain eager. Sources is deliberately a full audit view.
const ROUTE_SPLIT_FIELDS=new Set([...OVERVIEW_DEFERRED_FIELDS,'gns_distribution','delisting_watch','market_history','news','free_volume_history']);
const ROUTE_REQUIRED_FIELDS={
    overview:[...ROUTE_SPLIT_FIELDS].filter(k=>!OVERVIEW_DEFERRED_FIELDS.has(k)),
    treasury:['timelocks','gns_distribution','delisting_watch'],
    supply:['legacy_nfts','gns_distribution','timelocks'],
    distribution:['dex_liquidity_history','gns_distribution','delisting_watch','news','timelocks','vault_coverage_history','vault_hourly_coverage'],
    vaults:['gns_distribution','timelocks','delisting_watch','vault_coverage_history','vault_hourly_coverage'],
    trading:['gns_distribution','position_risk','market_history','free_volume_history','news'],
    markets:['news','market_history','free_volume_history'],
    history:['timelocks','gns_distribution'],
    news:['news'],
    timelocks:['timelocks','delisting_watch','news'],
    sources:[...ROUTE_SPLIT_FIELDS]
};
// Selected tab profiles only narrow known dependencies; unclassified tabs use the page profile.
const TAB_REQUIRED_FIELDS={
    'treasury/liquidity':[], 'treasury/fees':[], 'treasury/balances':['gns_distribution'],
    'treasury/swaps':['gns_distribution','delisting_watch'], 'treasury/activity':['gns_distribution','delisting_watch'],
    'trading/settlements':['gns_distribution','position_risk'], 'trading/positions':['gns_distribution','position_risk'], 'trading/open-pnl':['gns_distribution','position_risk'],
    'trading/history':['gns_distribution','position_risk','market_history','free_volume_history'],
    'vaults/locks':[], 'vaults/performance':['vault_coverage_history'], 'vaults/rewards':[],
    'timelocks/contests':[], 'distribution/lending':['gns_distribution']
};
function metricsProfile(route=currentRoute()){
    const key=route+'/'+(viewState(route)?.[0]||'');
    return Object.hasOwn(TAB_REQUIRED_FIELDS,key)?key:route;
}
const OVERVIEW_PROJECTED_FIELDS=new Set(['root:financials','aggregates:gns_distribution','aggregates:market_history','aggregates:free_volume_history','aggregates:address_aliases','aggregates:daily_history']);
const OVERVIEW_UNUSED_FIELDS=new Set(['root:benchmarks','root:history','root:legacy_tokens','aggregates:news','aggregates:delisting_watch','aggregates:quality_report','aggregates:data_quality','aggregates:independent_revenue','aggregates:granular_volume','aggregates:directional_execution','aggregates:execution_fees','aggregates:vault_mint_burn','aggregates:vault_mint_burn_totals','aggregates:collection_runtime','aggregates:treasury_inventory_history','aggregates:operating_wallet_history']);
function overviewProjection(f){
    if(!OVERVIEW_PROJECTED_FIELDS.has(f.scope+':'+f.key)||!Object.hasOwn(f,'overview_v1'))return false;
    const v=f.overview_v1;
    if(f.key==='address_aliases')return Array.isArray(v?.rows);
    return f.scope==='root'?Array.isArray(v)&&v.every(r=>r?.protocol==='gains-network'):!!v&&typeof v==='object'&&!Array.isArray(v);
}
function mayDeferMetrics(f,profile,core){
    if(profile==='overview'&&(overviewProjection(f)||OVERVIEW_UNUSED_FIELDS.has(f.scope+':'+f.key)))return true;
    if(f.scope!=='aggregates')return false;
    if(profile===true)return OVERVIEW_DEFERRED_FIELDS.has(f.key);
    const required=TAB_REQUIRED_FIELDS[profile]??ROUTE_REQUIRED_FIELDS[profile];
    if(!required||!ROUTE_SPLIT_FIELDS.has(f.key))return false;
    // Legacy aliases are built from timelock controllers when no registry exists.
    if(f.key==='timelocks'&&!Array.isArray(core?.aggregates?.address_aliases?.rows)&&!arr(core?.aggregates?._publication_parts?.fields).some(f=>f.scope==='aggregates'&&f.key==='address_aliases'&&overviewProjection(f)&&Array.isArray(f.overview_v1.rows)))return false;
    return !required.includes(f.key);
}
let acceptedDeferredFields=[],acceptedMetricsCore=null,acceptedProjectionFields=new Set();
function metricsCoreFor(raw,profile){const cache=profile?overviewMetricsCache:splitMetricsCache;return cache?.full===raw?cache.core:raw;}
function routeMetricsReady(route){if(route===currentRoute())route=metricsProfile(route);return local||!overviewMetricsOnly||acceptedDeferredFields.every(f=>mayDeferMetrics(f,route,data)&&(route!=='overview'||!overviewProjection(f)||acceptedProjectionFields.has(f.scope+':'+f.key)));}
const routeNeedsArchive=route=>['treasury','distribution','sources','trading','history','timelocks','vaults'].includes(route);
function requestRouteMetrics(){if(!data||local||loading)return;if(!routeMetricsReady(currentRoute())||routeNeedsArchive(currentRoute())&&!dailyGovernance)void load(false,false,currentRoute());}

// Hash routes work on static hosting and retain old section-only anchors.
function parseViewHash(hash){const [path,query='']=String(hash||'').replace(/^#/,'').split('?'),[rawPage,rawView]=path.split('/'),legacyContest=rawPage==='trading'&&rawView==='contests',page=legacyContest?'timelocks':rawPage,view=legacyContest?'contests':rawView,route=pages.includes(page)?page:'overview',params={};for(const part of query.split('&')){const [key,value]=part.split('=');if(!value||!['chain','pool','zoom','aggregateZoom','detail','series','sort'].includes(key))continue;try{params[key]=decodeURIComponent(value);}catch{}}return {route,view,params};}
const currentRoute=()=>parseViewHash(location.hash).route;
function viewState(route){return ({treasury:[treasuryView,['balances','history','liquidity','fees','activity','swaps','transactions']],supply:[supplyView,supplyViews.map(x=>x[0])],distribution:[distributionView,[...distributionTabs.map(x=>x[0]),'hourly']],vaults:[vaultView,vaultViews.map(x=>x[0])],trading:[tradingView,tradingViews.map(x=>x[0])],history:[historyView,['mint','governance','vault','wallet']],markets:[marketView,marketViews.map(x=>x[0])],news:[newsView,['news','releases','pairs']],timelocks:[timelockView,['active','history','collateral','coverage','contests']],sources:[sourceView,['collection','history','wallets','governance','markets','methods']]})[route];}
function setViewState(route,v){switch(route){case 'treasury':treasuryView=v;break;case 'supply':supplyView=v;break;case 'distribution':distributionView=v;break;case 'vaults':vaultView=v;break;case 'trading':tradingView=v;break;case 'history':historyView=v;break;case 'markets':marketView=v;break;case 'news':newsView=v;break;case 'timelocks':timelockView=v;break;case 'sources':sourceView=v;break;}}
function restoreViewHash(hash=location.hash){const {route,view,params:p}=parseViewHash(hash),state=viewState(route);if(state)setViewState(route,route==='vaults'&&view==='controls'?'locks':state[1].includes(view)?view:state[1][0]);selectedChain=['arbitrum','base','polygon','megaeth','ethereum','apechain'].includes(p.chain)?p.chain:'all';if(route==='distribution'&&distributionView==='dex'){const zooms=dexZoomOptions.map(x=>x[0]);poolLiquiditySort=dexPoolSortOptions.some(x=>x[0]===p.sort)?p.sort:'value-desc';poolLiquidityChoice=/^(arbitrum|base|polygon|megaeth|ethereum|apechain)\/0x[0-9a-f]{40}$/i.test(p.pool||'')?p.pool.toLowerCase():'';poolLiquidityZoom=zooms.includes(p.zoom)?p.zoom:'25';aggregateLiquidityZoom=zooms.includes(p.aggregateZoom)?p.aggregateZoom:'25';poolLiquidityDetail=['20','40','80'].includes(p.detail)?p.detail:'40';poolLiquidityMetric=['active','inventory'].includes(p.series)?p.series:'active';}}
function shareViewHash(route=currentRoute()){const state=viewState(route),view=state?.[0],parts=[];const add=(k,v)=>{if(v)parts.push(k+'='+encodeURIComponent(v));};if(selectedChain!=='all')add('chain',selectedChain);if(route==='distribution'&&view==='dex'){add('pool',poolLiquidityChoice);if(poolLiquidityZoom!=='25')add('zoom',poolLiquidityZoom);if(aggregateLiquidityZoom!=='25')add('aggregateZoom',aggregateLiquidityZoom);if(poolLiquidityDetail!=='40')add('detail',poolLiquidityDetail);if(poolLiquidityMetric!=='active')add('series',poolLiquidityMetric);if(poolLiquiditySort!=='value-desc')add('sort',poolLiquiditySort);}return '#'+route+(view?'/'+view:'')+(parts.length?'?'+parts.join('&'):'');}
// The update nonce is a transport detail, not view state. Strip it only when
// this bundle is at least the requested release; preserve unrelated parameters.
function cleanDashboardLocation(){
    if(typeof window.history?.replaceState!=='function'||typeof URL!=='function'||!location.href)return false;
    try{const u=new URL(location.href),nonce=u.searchParams.get('update'),match=/^(\d+\.\d+)-(\d+)$/.exec(nonce||'');
        if(match&&!newerVersion(match[1],DASHBOARD_VERSION))u.searchParams.delete('update');
        if(u.searchParams.has('update'))return false;
        if(u.pathname.endsWith('/index.html'))u.pathname=u.pathname.slice(0,-'index.html'.length);
        if(u.href===location.href)return false;
        window.history.replaceState(window.history.state,null,u.href);return true;
    }catch{return false;}
}
function syncViewHash(push=false,route=currentRoute()){if(typeof window.history?.pushState!=='function')return;const hash=shareViewHash(route);if(location.hash===hash)return;window.history[push?'pushState':'replaceState'](null,'',hash);}
function openViewRoute(route){selectedChain='all';syncViewHash(true,route);requestRouteMetrics();render();window.scrollTo(0,0);}

let overviewMetricsOnly=false,overviewCoreText=null;

// Cache only parts that passed the descriptor's byte and SHA-256 checks.
// A content digest (not its numbered filename) identifies immutable content.
const verifiedMetricsParts=new Map();let verifiedMetricsPartBytes=0;
function rememberMetricsPart(key,piece,bytes){
    const old=verifiedMetricsParts.get(key);if(old)verifiedMetricsPartBytes-=old.bytes;
    verifiedMetricsParts.delete(key);verifiedMetricsParts.set(key,{piece,bytes});verifiedMetricsPartBytes+=bytes;
    while(verifiedMetricsParts.size>128||verifiedMetricsPartBytes>24000000){const first=verifiedMetricsParts.keys().next().value;verifiedMetricsPartBytes-=verifiedMetricsParts.get(first).bytes;verifiedMetricsParts.delete(first);}
}

async function readCompleteMetrics(useManifest=false,overviewOnly=false,pinnedCore=null){
    const raw=pinnedCore??await freshText('metrics.json',useManifest);
    const cache=overviewOnly?overviewMetricsCache:splitMetricsCache;
    if(useManifest&&cache?.core===raw&&(!overviewOnly||cache.profile===overviewOnly))return cache.full;
    const core=JSON.parse(raw),spec=core?.aggregates?._publication_parts;
    if(spec===undefined)return raw;
    if(spec.schema!==METRICS_PARTS_SCHEMA||!Array.isArray(spec.fields)||spec.fields.length>200||!globalThis.crypto?.subtle)throw Error('Unsupported or invalid split metrics');
    const keys=new Set(), files=new Set(), jobs=[];
    for(const f of spec.fields){
        if(!f||!['root','aggregates'].includes(f.scope)||typeof f.key!=='string'||!(/^[a-zA-Z0-9_]+$/.test(f.key))||['__proto__','constructor','prototype','_publication_parts'].includes(f.key)||f.scope==='root'&&!['financials','benchmarks','history','wallet_tokens','dex_positions','vaults','governance_fees','vault_holdings','notes','legacy_tokens'].includes(f.key)||!Array.isArray(f.parts)||!f.parts.length)throw Error('Invalid metrics field');
        const k=f.scope+':'+f.key;if(keys.has(k))throw Error('Duplicate metrics field');keys.add(k);
        for(const part of f.parts){if(!part||!/^metrics-part-[0-9]{4}\.json$/.test(part.file)||files.has(part.file)||!(/^[a-f0-9]{64}$/.test(part.sha256))||!Number.isInteger(part.bytes)||part.bytes<=0||part.bytes>1000000)throw Error('Invalid metrics part');files.add(part.file);jobs.push(part);}
    }
    if(jobs.length>1000||jobs.reduce((n,p)=>n+p.bytes,0)>256000000)throw Error('Too many metrics parts');
    const deferred=overviewOnly?spec.fields.filter(f=>mayDeferMetrics(f,overviewOnly,core)):[];
    const deferredFiles=new Set(deferred.flatMap(f=>f.parts.map(p=>p.file)));
    const selectedJobs=jobs.filter(p=>!deferredFiles.has(p.file));
    const pieces=new Map();let cursor=0;
    async function worker(){while(cursor<selectedJobs.length){const part=selectedJobs[cursor++],key=part.sha256+':'+part.bytes;const cached=useManifest?verifiedMetricsParts.get(key):null;if(cached){rememberMetricsPart(key,cached.piece,cached.bytes);pieces.set(part.file,cached.piece);continue;}let text=useManifest?await readDiskPublic(part.sha256,part.bytes):null;const diskHit=text!==null;if(!diskHit){text=await freshText(part.file,false);const bytes=new TextEncoder().encode(text);if(bytes.length!==part.bytes)throw Error('Metrics part size mismatch');if(await sha256Text(bytes)!==part.sha256)throw Error('Metrics part checksum mismatch');}const piece=JSON.parse(text);if(typeof piece!=='string')throw Error('Invalid metrics part content');if(!diskHit)await storeDiskPublic(part.sha256,part.bytes,text);rememberMetricsPart(key,piece,part.bytes);pieces.set(part.file,piece);}}
    await Promise.all(Array.from({length:Math.min(4,selectedJobs.length)},()=>worker()));
    const rootFields=rawObjectFields(raw),aggFields=rawObjectFields(rootFields.get('aggregates'));
    for(const f of spec.fields){if(deferred.includes(f)){const parent=f.scope==='root'?rootFields:aggFields;if(overviewOnly==='overview'&&overviewProjection(f))parent.set(f.key,JSON.stringify(f.overview_v1));else if(f.scope==='aggregates')parent.delete(f.key);continue;}const text=f.parts.map(p=>pieces.get(p.file)).join('');JSON.parse(text);(f.scope==='root'?rootFields:aggFields).set(f.key,text);}
    if(deferred.length)aggFields.set('_publication_parts',JSON.stringify({schema:spec.schema,fields:deferred}));else aggFields.delete('_publication_parts');
    rootFields.set('aggregates',rawObjectText(aggFields));
    const full=rawObjectText(rootFields);if(overviewOnly)overviewMetricsCache={core:raw,full,profile:overviewOnly};else splitMetricsCache={core:raw,full};return full;
}

function renderPreservingView(){
    const active=document.activeElement, inContent=$('content').contains(active);if(document.querySelector('dialog[open]')||inContent&&active.matches('input,textarea,select,[contenteditable=true]')){pendingRender=true;return;}
    const focused=inContent&&active.id?active.id:null;const y=window.scrollY, details=[...$('content').querySelectorAll('details:not(.holdings-detail)')].map(d=>({label:d.querySelector('summary')?.textContent,open:d.open}));
    const scroll=[...$('content').querySelectorAll('.tablewrap')].map(t=>t.scrollLeft);render();[...$('content').querySelectorAll('details:not(.holdings-detail)')].forEach((d,i)=>{if(details[i]?.label===d.querySelector('summary')?.textContent)d.open=details[i].open;});[...$('content').querySelectorAll('.tablewrap')].forEach((t,i)=>{t.scrollLeft=scroll[i]||0});if(focused)$(focused)?.focus({preventScroll:true});window.scrollTo(0,y);pendingRender=false;
}
function acceptMetrics(raw,allowOlder=false,allowOverview=false){
    const parsed=JSON.parse(raw),spec=parsed?.aggregates?._publication_parts;
    // Only the verified page loader may supply an incomplete publication.
    if(spec&&allowOverview){if(!Array.isArray(spec.fields)||!spec.fields.length||!spec.fields.every(f=>mayDeferMetrics(f,allowOverview,parsed)))throw Error('Unexpected deferred metrics');delete parsed.aggregates._publication_parts;}
    const next=validate(parsed);if(!allowOlder&&data&&!local&&Date.parse(next.observed_at)<Date.parse(data.observed_at))throw Error('Older metrics response');if(!allowOlder&&data&&!local&&Date.parse(next.observed_at)>Date.now()+300000)throw Error('Future-dated metrics response');data=next;acceptedMetricsCore=metricsCoreFor(raw,allowOverview);overviewMetricsOnly=!!spec&&!!allowOverview;acceptedDeferredFields=overviewMetricsOnly?spec.fields:[];acceptedProjectionFields=new Set(allowOverview==='overview'?acceptedDeferredFields.filter(overviewProjection).map(f=>f.scope+':'+f.key):[]);overviewCoreText=overviewMetricsOnly&&overviewMetricsCache?.full===raw?overviewMetricsCache.core:null;if(!overviewMetricsOnly)overviewMetricsCache=null;loadedMetricsText=raw;lastRefresh=new Date().toISOString();pendingData=false;refreshError='';versionLabel();}
async function checkUpdates(){
    if(checking||loading||local||document.hidden)return;checking=true;const generation=sourceGeneration;
    try{await readPublicationManifest();if(local||loading||generation!==sourceGeneration)return;const route=currentRoute(),profile=metricsProfile(route);const [code,metrics]=await Promise.allSettled([freshText('version.json'),readCompleteMetrics(true,profile)]);if(local||loading||generation!==sourceGeneration||profile!==metricsProfile())return;lastChecked=new Date().toISOString();
        if(code.status==='fulfilled'){try{let v=JSON.parse(code.value).dashboard_version;if(typeof v==='string'&&/^\d+\.\d+(?:\.\d+)?$/.test(v)){advertisedVersion=v;pendingCode=newerVersion(v);if(!pendingCode)codeUpdateWarning='';}}catch{}}
        let changed=false;
        if(metrics.status==='fulfilled'){try{const candidate=metrics.value===loadedMetricsText&&data&&!local?data:JSON.parse(metrics.value);if(!candidate||candidate.schema!==1||!Number.isFinite(Date.parse(candidate.observed_at))||!arr(candidate.chains).length||!candidate.summary)throw Error('Invalid metrics');if(data&&Date.parse(candidate.observed_at)<Date.parse(data.observed_at))throw Error('Older response');if(data&&Date.parse(candidate.observed_at)>Date.now()+300000)throw Error('Future-dated response');pendingData=metricsCoreFor(metrics.value,profile)!==(acceptedMetricsCore??loadedMetricsText);refreshError='';if(autoRefresh&&pendingData){acceptMetrics(metrics.value,false,profile);changed=true;}}catch{refreshError='Metrics check failed; retained data';}}else refreshError='Metrics check failed; retained data';
        {const apply=autoRefresh;const results=!routeNeedsArchive(route)?[]:await Promise.allSettled([loadPublishedGovernance(false,true,!apply),loadDailyGovernance(true,!apply)]);if(local||generation!==sourceGeneration||profile!==metricsProfile())return;const auditChanged=results.some(r=>r.status==='fulfilled'&&r.value===true);if(!apply||!autoRefresh)pendingData=pendingData||auditChanged;else if(changed||pendingRender||auditChanged&&['#treasury','#distribution','#sources','#trading','#history'].includes('#'+currentRoute()))renderPreservingView();}
        showUpdate();
    }finally{checking=false;}
}
async function load(manual=false,forceFull=false,requestedRoute=null){
    if(loading)return;const startRoute=currentRoute(),startProfile=metricsProfile(requestedRoute||startRoute);loading=true;refreshFeedback='';showUpdate();const generation=++sourceGeneration;++governanceRequest;++dailyMovementRequest;
    try{
        const route=requestedRoute||currentRoute(),coldStart=!data&&!manual&&!forceFull&&!requestedRoute;
        try{if(coldStart)await readPublicationManifest();if(generation!==sourceGeneration)return;const preview=forceFull?false:startProfile;
            // Navigating reuses checksum-verified pieces from the accepted publication.
            // Use the accepted core, not a newer publication, for deferred navigation.
            // If mutable part filenames have changed, checksum failure requires a refresh.
            let raw=await readCompleteMetrics(coldStart||forceFull||!!requestedRoute,preview,(forceFull||requestedRoute)?(acceptedMetricsCore??overviewCoreText):null);if(generation!==sourceGeneration)return;const changed=raw!==loadedMetricsText||local;const wasReady=routeMetricsReady(currentRoute());if(changed||!wasReady)acceptMetrics(raw,local,preview);else{lastRefresh=new Date().toISOString();pendingData=false;refreshError='';}local=false;if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null}$('download').href='metrics.json';notice('');if(changed||!wasReady)render();else if(manual)updateStatus();if(manual)refreshFeedback=changed?'Published data loaded.':'Latest published data already loaded.';}
        catch(e){if(generation!==sourceGeneration)return;refreshError='Data refresh failed; retained data.';notice('Could not load metrics.json. '+e.message+' '+(data?(overviewMetricsOnly&&(forceFull||requestedRoute)?'Retaining the previous snapshot. Press Refresh to load the latest publication.':'Showing last loaded data.'):'Use Open JSON or run a local HTTP server.'));}
        // Finish the normal audit/archive load before starting an update check.
        // A background inspect-only request must not supersede initial loads when auto-refresh is off.
        if(generation!==sourceGeneration||local)return;
        if(routeNeedsArchive(route)||forceFull){const results=await Promise.allSettled([loadPublishedGovernance(false,false,false,coldStart),loadDailyGovernance(false,false,coldStart)]);if(generation===sourceGeneration&&!local&&['timelocks','vaults'].includes(currentRoute())&&results.some(r=>r.status==='fulfilled'&&r.value===true))render();}
    }finally{loading=false;showUpdate();}
    if(generation===sourceGeneration&&!local){
        if(metricsProfile()!==startProfile&&!forceFull&&(!routeMetricsReady(currentRoute())||routeNeedsArchive(currentRoute())&&!dailyGovernance))requestRouteMetrics();else void checkUpdates();
    }
}
let fullMetricsRequest=null;
async function ensureFullMetrics(){
    if(local||!overviewMetricsOnly)return !!data;
    if(fullMetricsRequest)return fullMetricsRequest;
    if(loading)return false;
    fullMetricsRequest=(async()=>{await load(false,true);return !local&&!overviewMetricsOnly&&!!data;})();
    try{return await fullMetricsRequest;}finally{fullMetricsRequest=null;}
}

$('update').onclick=()=>{if(pendingCode)void installDashboardUpdate();else if(pendingData)void load(true);};
$('updateDismiss').onclick=dismissUpdateToast;
$('download').addEventListener('click',async e=>{if(local)return;e.preventDefault();if(!loadedMetricsText)return;if(overviewMetricsOnly){notice('Loading complete JSON for download…');if(!await ensureFullMetrics())return;}if(local||overviewMetricsOnly)return;const url=URL.createObjectURL(new Blob([loadedMetricsText],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='metrics.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
document.addEventListener('focusout',()=>{if(pendingRender)setTimeout(()=>{if(pendingRender&&!local)renderPreservingView()},0)});for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('close',()=>{if(pendingRender&&!local)renderPreservingView()});
$('autoRefresh').onclick=()=>{autoRefresh=!autoRefresh;try{localStorage.setItem('gf-auto-refresh',autoRefresh?'on':'off')}catch{}showUpdate();if(autoRefresh&&!local){void load();}};
versionLabel();
// Single fixed tooltip, outside table overflow containers. Hover and focus require no click.
const metricTooltip=$('metricTooltip');
let metricAnchor=null, metricTimer=null, metricInput='keyboard', metricPinned=false;
const infoButton=e=>e.target instanceof Element?e.target.closest('button[data-info],button.execution-quote'):null;
function renderMetricPreview(btn){
    metricTooltip.classList.toggle('execution-preview',!btn.dataset.info);
    metricTooltip.replaceChildren();
    if(btn.dataset.info){metricTooltip.textContent=cleanText(btn.dataset.info);return;}
    const title=document.createElement('strong');title.className='execution-preview-title';title.textContent=btn.dataset.executionTitle||'Cost details';
    const template=document.createElement('template');template.innerHTML=btn.dataset.executionDetails||'';
    // Preview only text and layout from the same internally generated details as the click dialog.
    for(const node of template.content.querySelectorAll('a,button,input,select,textarea'))node.replaceWith(document.createTextNode(node.textContent));
    metricTooltip.append(title,template.content);
}
function cancelMetricHide(){clearTimeout(metricTimer);metricTimer=null;}
function hideMetric(){cancelMetricHide();if(metricAnchor)metricAnchor.removeAttribute('aria-describedby');metricAnchor=null;metricPinned=false;if((typeof metricTooltip.hidePopover==='function'&&metricTooltip.matches(':popover-open')))metricTooltip.hidePopover();metricTooltip.hidden=true;document.body.append(metricTooltip);}
function positionMetric(){
    if(!metricAnchor)return;
    if(!metricAnchor.isConnected){hideMetric();return;}
    const r=metricAnchor.getBoundingClientRect(), w=document.documentElement.clientWidth, h=window.innerHeight, pad=10, gap=7;
    // Do not leave a floating explanation behind when the trigger scrolls out of view.
    if(r.bottom<=0||r.top>=h||r.right<=0||r.left>=w){hideMetric();return;}
    const clip=metricAnchor.closest('.tablewrap');
    if(clip){const c=clip.getBoundingClientRect();if(r.right<=c.left||r.left>=c.right||r.bottom<=c.top||r.top>=c.bottom){hideMetric();return;}}
    const below=h-r.bottom-gap-pad, above=r.top-gap-pad;
    const maxW=Math.max(1,w-2*pad);
    metricTooltip.style.maxWidth=Math.min(metricAnchor.matches('.execution-quote')?480:360,maxW)+'px';
    metricTooltip.style.maxHeight=Math.max(32,Math.max(below,above))+'px';
    const t=metricTooltip.getBoundingClientRect();
    const top=below>=t.height||below>=above?r.bottom+gap:r.top-gap-t.height;
    metricTooltip.style.left=Math.max(pad,Math.min(w-pad-t.width,r.left+r.width/2-t.width/2))+'px';
    metricTooltip.style.top=Math.max(pad,Math.min(h-pad-t.height,top))+'px';
}
function showMetric(btn,pinned=false){
    cancelMetricHide();if(metricAnchor&&metricAnchor!==btn)metricAnchor.removeAttribute('aria-describedby');
    metricAnchor=btn;metricPinned=pinned;renderMetricPreview(btn);const host=btn.closest('dialog[open]')||document.body;if(metricTooltip.parentElement!==host){if((typeof metricTooltip.hidePopover==='function'&&metricTooltip.matches(':popover-open')))metricTooltip.hidePopover();host.append(metricTooltip);}metricTooltip.hidden=false;if(typeof metricTooltip.showPopover==='function'&&!(typeof metricTooltip.hidePopover==='function'&&metricTooltip.matches(':popover-open')))metricTooltip.showPopover();
    btn.setAttribute('aria-describedby',metricTooltip.id);positionMetric();
}
function scheduleMetricHide(){cancelMetricHide();metricTimer=setTimeout(()=>{if(!metricPinned)hideMetric();},180);}
document.addEventListener('pointerover',e=>{const b=infoButton(e);if(b&&e.pointerType!=='touch'&&!b.contains(e.relatedTarget)){metricInput='mouse';showMetric(b);}});
document.addEventListener('pointerout',e=>{const b=infoButton(e);if(b===metricAnchor&&b&&!b.contains(e.relatedTarget)&&e.pointerType!=='touch'&&!(metricInput==='keyboard'&&document.activeElement===b))scheduleMetricHide();});
metricTooltip.addEventListener('pointerenter',cancelMetricHide);
metricTooltip.addEventListener('pointerleave',()=>{if(!(metricInput==='keyboard'&&document.activeElement===metricAnchor))scheduleMetricHide();});
document.addEventListener('pointerdown',e=>{metricInput=e.pointerType||'mouse';if(metricAnchor&&!infoButton(e)&&!metricTooltip.contains(e.target))hideMetric();},true);
document.addEventListener('focusin',e=>{const b=infoButton(e);if(b&&metricInput!=='touch')showMetric(b);else if(!b&&metricAnchor)hideMetric();});
document.addEventListener('focusout',e=>{if(infoButton(e)===metricAnchor&&!metricPinned)scheduleMetricHide();});
document.addEventListener('keydown',e=>{metricInput='keyboard';if(e.key==='Escape'&&metricAnchor){hideMetric();e.preventDefault();}});
document.addEventListener('click',e=>{const b=infoButton(e);if(b&&b.dataset.info){if(metricAnchor===b&&metricPinned)hideMetric();else showMetric(b,true);}});
for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('close',()=>{if(metricAnchor&&dialog.contains(metricAnchor))hideMetric();});
window.addEventListener('resize',positionMetric);window.addEventListener('scroll',positionMetric,true);
// The mobile menu is separate from route state; desktop navigation always remains visible.
function setMobileNavigation(open){const nav=$('nav'),button=$('navToggle');nav.classList.toggle('is-open',open);button.setAttribute('aria-expanded',String(open));}
$('navToggle').onclick=()=>setMobileNavigation($('navToggle').getAttribute('aria-expanded')!=='true');
let focusPageOnNavigation=false;
$('nav').addEventListener('click',e=>{const link=e.target.closest('a');if(!link)return;setMobileNavigation(false);if(link.hash===location.hash||(!location.hash&&link.hash==='#overview'))$('content').focus({preventScroll:true});else focusPageOnNavigation=true;});
$('nav').addEventListener('keydown',e=>{if(e.key==='Escape'&&$('navToggle').getAttribute('aria-expanded')==='true'){setMobileNavigation(false);$('navToggle').focus();}});
$('navToggle').addEventListener('keydown',e=>{if(e.key==='Escape'&&$('navToggle').getAttribute('aria-expanded')==='true')setMobileNavigation(false);});
document.addEventListener('click',e=>{if($('navToggle').getAttribute('aria-expanded')==='true'&&!e.target.closest?.('.rail'))setMobileNavigation(false);});
$('refresh').onclick=async()=>{await load(true);};$('chartDialog').addEventListener('close',hideChartPoint);
const themeNames=['synthwave','dark','light'];let currentTheme='dark';
function setTheme(name){currentTheme=themeNames.includes(name)?name:'dark';document.body.classList.remove('synthwave','dark');if(currentTheme!=='light')document.body.classList.add(currentTheme);$('theme').textContent=({synthwave:'Synthwave',dark:'Dark',light:'Light'})[currentTheme];$('theme').setAttribute('aria-label','Theme: '+currentTheme+'. Click to change');}
try{setTheme(localStorage.getItem('gf-theme-v2')||'dark')}catch{setTheme('dark')}
$('theme').onclick=()=>{setTheme(themeNames[(themeNames.indexOf(currentTheme)+1)%themeNames.length]);try{localStorage.setItem('gf-theme-v2',currentTheme)}catch{}};
$('upload').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const candidate=validate(JSON.parse(await f.text()));++sourceGeneration;++governanceRequest;++dailyMovementRequest;data=candidate;overviewMetricsOnly=false;acceptedDeferredFields=[];acceptedMetricsCore=null;overviewCoreText=null;overviewMetricsCache=null;local=true;pendingRender=false;pendingData=false;pendingCode=false;advertisedVersion=null;codeUpdateWarning='';refreshFeedback='';showUpdate();versionLabel();if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(f);$('download').href=objectUrl;notice('Viewing local JSON. Automatic refresh is disabled until Refresh is pressed.');render()}catch(err){notice(err.message)}e.target.value=''};
window.addEventListener('hashchange',()=>{restoreViewHash();requestRouteMetrics();render();window.scrollTo(0,0);if(focusPageOnNavigation){focusPageOnNavigation=false;$('content').focus({preventScroll:true});}});setInterval(checkUpdates,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){checkUpdates();}});setInterval(updateStatus,60000);setInterval(maybeRefreshLiveVaults,30000);cleanDashboardLocation();restoreViewHash();showUpdate();load();

document.addEventListener('click',e=>{const b=e.target.closest?.('button[data-flow-drill]');if(b)openProtocolFlowDrill(b.dataset.flowDrill);});
$('flowDrillMode').onchange=e=>{if(activeProtocolFlowDrill){activeProtocolFlowDrill.mode=e.target.value;activeProtocolFlowDrill.page=1;renderProtocolFlowDrill();}};
$('flowDrillDirection').onchange=e=>{if(activeProtocolFlowDrill){activeProtocolFlowDrill.direction=e.target.value;activeProtocolFlowDrill.page=1;renderProtocolFlowDrill();}};
$('flowDrillPrev').onclick=()=>{if(activeProtocolFlowDrill){activeProtocolFlowDrill.page--;renderProtocolFlowDrill();}};
$('flowDrillNext').onclick=()=>{if(activeProtocolFlowDrill){activeProtocolFlowDrill.page++;renderProtocolFlowDrill();}};
$('flowDrillDialog').addEventListener('close',()=>{activeProtocolFlowDrill=null;});
document.addEventListener("click",async e=>{let b=e.target.closest?.("button.contract-details");if(!b)return;const route=currentRoute();if(overviewMetricsOnly){notice('Loading wallet history…');if(!await ensureFullMetrics()||local||route!==currentRoute())return;}showContractDetails(b);});

function filterAliasDirectory(){const root=document.querySelector('.wallet-directory');if(!root)return;const q=$('aliasSearch').value.toLowerCase(),c=$('aliasChain').value;for(const r of root.querySelectorAll('tbody tr'))r.hidden=!(r.textContent.toLowerCase().includes(q)&&(!c||r.cells[0]?.textContent.trim()===c));}
document.addEventListener('input',e=>{if(e.target.id==='aliasSearch')filterAliasDirectory();});
document.addEventListener('change',e=>{if(e.target.id==='aliasChain')filterAliasDirectory();});
document.addEventListener('click',async e=>{const b=e.target.closest?.('.copy-wallet-address');if(b){try{await navigator.clipboard.writeText(b.dataset.address);b.textContent='✓';b.title='Copied';}catch{const t=document.createElement('textarea');t.value=b.dataset.address;t.style.position='fixed';t.style.opacity='0';(b.closest('dialog')||document.body).append(t);t.select();let ok=false;try{ok=document.execCommand('copy');}catch{}t.remove();b.textContent=ok?'✓':'!';b.title=ok?'Copied':'Copy unavailable';}b.setAttribute('aria-label',b.title+' '+b.dataset.address);setTimeout(()=>{b.textContent='⧉';b.title='Copy address';b.setAttribute('aria-label','Copy address '+b.dataset.address);},1800);}});

document.getElementById("skipContent")?.addEventListener("click",e=>{e.preventDefault();document.getElementById("content")?.focus();document.getElementById("content")?.scrollIntoView();});

// Native dialogs keep cost details outside scrollable tables, including on mobile.
document.addEventListener('click',e=>{
    const quote=e.target.closest?.('button.execution-quote');
    if(quote){$('executionDialogTitle').textContent=quote.dataset.executionTitle;$('executionDialogContent').innerHTML=quote.dataset.executionDetails;cleanRendered($('executionDialogContent'));enhanceMetricHelp($('executionDialogContent'));hideMetric();$('executionDialog').showModal();return;}
    const expand=e.target.closest?.('button.execution-expand');
    if(expand){const matrix=expand.closest('.panel')?.querySelector('.execution-matrix');if(!matrix)return;const context=document.createElement('p');context.className='sub execution-expanded-context';context.textContent=[...expand.closest('.panel').querySelectorAll('select')].map(select=>{const label=select.closest('.filters')?.querySelector('label')?.textContent;return [label,select.selectedOptions[0]?.textContent].filter(Boolean).join(': ');}).join(' · ');$('executionMatrixBody').replaceChildren(context,matrix.cloneNode(true));enhanceMetricHelp($('executionMatrixBody'));$('executionMatrixTitle').textContent=(expand.closest('.panel')?.querySelector('h2')?.textContent||'Execution matrix')+' · '+(expand.dataset.marketLabel||tierAsset+'/USD');hideMetric();$('executionMatrixDialog').showModal();}
});

// Delegated DEX inspection: preserve actual bin intervals, including gaps.
const dexBinLists=new WeakMap();
function dexChartBins(chart){let bins=dexBinLists.get(chart);if(!bins){bins=[...chart.querySelectorAll('[data-dex-bin]')].sort((a,b)=>Number(a.getAttribute('x'))-Number(b.getAttribute('x')));dexBinLists.set(chart,bins);}return bins;}
function showDexBin(target,announce=false){const hit=target?.closest?.('[data-dex-bin]');if(!hit)return;const chart=hit.closest('.dex-bin-chart'),out=chart?.querySelector('.dex-bin-readout');if(!out)return;const bins=dexChartBins(chart),i=bins.indexOf(hit);if(i<0)return;out.setAttribute('aria-live',announce?'polite':'off');if(!hit.classList.contains('dex-bin-selected')){out.textContent=hit.dataset.dexBin;chart.querySelector('.dex-bin-selected')?.classList.remove('dex-bin-selected');hit.classList.add('dex-bin-selected');}const pos=chart.querySelector('.dex-bin-position');if(pos)pos.textContent=`Bin ${i+1} / ${bins.length}`;const prev=chart.querySelector('[data-dex-step="-1"]'),next=chart.querySelector('[data-dex-step="1"]');if(prev)prev.disabled=i===0;if(next)next.disabled=i===bins.length-1;}
function stepDexBin(chart,direction){const bins=dexChartBins(chart);if(!bins.length)return;const i=bins.indexOf(chart.querySelector('.dex-bin-selected')),next=i<0?(direction<0?bins.length-1:0):Math.max(0,Math.min(bins.length-1,i+direction));showDexBin(bins[next],true);}
// Do not snap across unobserved intervals. Only actual hit rectangles are selectable.
function dexBinAt(svg,x,y){const matrix=svg.getScreenCTM();if(!matrix)return null;const p=svg.createSVGPoint();p.x=x;p.y=y;const q=p.matrixTransform(matrix.inverse());return dexChartBins(svg.closest('.dex-bin-chart')).find(b=>{const left=Number(b.getAttribute('x')),top=Number(b.getAttribute('y')),w=Number(b.getAttribute('width')),h=Number(b.getAttribute('height'));return w>0&&q.x>=left&&q.x<=left+w&&q.y>=top&&q.y<=top+h;})||null;}
let dexGesture=null;
for(const event of ['pointerover','focusin','click'])document.addEventListener(event,e=>{if(event==='pointerover'&&e.pointerType==='touch')return;if(event==='click'&&e.pointerType==='touch')return;showDexBin(e.target,event!=='pointerover');});
document.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;const svg=e.target.closest?.('.dex-bin-chart svg');dexGesture=e.isPrimary&&svg?{svg,id:e.pointerId,x:e.clientX,y:e.clientY,scrub:false}:null;});
document.addEventListener('pointermove',e=>{const g=dexGesture;if(!g||g.id!==e.pointerId)return;const dx=Math.abs(e.clientX-g.x),dy=Math.abs(e.clientY-g.y);if(!g.scrub&&dy>8&&dy>dx){dexGesture=null;return;}if(dx>8&&dx>=dy)g.scrub=true;if(g.scrub)showDexBin(dexBinAt(g.svg,e.clientX,e.clientY));});
document.addEventListener('pointerup',e=>{const g=dexGesture;if(!g||g.id!==e.pointerId)return;dexGesture=null;if(g.scrub||Math.hypot(e.clientX-g.x,e.clientY-g.y)<=8)showDexBin(dexBinAt(g.svg,e.clientX,e.clientY),true);});
document.addEventListener('pointercancel',e=>{if(dexGesture?.id===e.pointerId)dexGesture=null;});
window.addEventListener('scroll',()=>{dexGesture=null;},true);window.addEventListener('resize',()=>{dexGesture=null;});
window.matchMedia?.('(max-width: 760px)')?.addEventListener?.('change',()=>{if(data&&currentRoute()==='distribution'&&distributionView==='dex')renderPreservingView();});
document.addEventListener('click',e=>{const jump=e.target.closest?.('[data-dex-jump]');if(!jump)return;const section=$(jump.dataset.dexJump);if(!section?.classList.contains('dex-workbench-section'))return;section.scrollIntoView({block:'start'});section.focus({preventScroll:true});});
document.addEventListener('click',e=>{const step=e.target.closest?.('[data-dex-step]');if(step){stepDexBin(step.closest('.dex-bin-chart'),Number(step.dataset.dexStep));return;}const expand=e.target.closest?.('[data-dex-expand]');if(!expand)return;const chart=expand.closest('.dex-bin-chart'),clone=chart.cloneNode(true),body=$('chartDialogBody');clone.querySelector('[data-dex-expand]')?.remove();$('chartDialogTitle').textContent=chart.querySelector('svg')?.getAttribute('aria-label')||'Liquidity chart';body.replaceChildren(clone);hideMetric();$('chartDialog').showModal();});
document.addEventListener('keydown',e=>{const hit=e.target.closest?.('[data-dex-bin]');if(!hit)return;if(['Enter',' '].includes(e.key)){e.preventDefault();showDexBin(hit,true);return;}if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const bins=dexChartBins(hit.closest('.dex-bin-chart')),i=bins.indexOf(hit),n=e.key==='Home'?0:e.key==='End'?bins.length-1:Math.max(0,Math.min(bins.length-1,i+(e.key==='ArrowLeft'?-1:1)));e.preventDefault();bins[n]?.focus();});
