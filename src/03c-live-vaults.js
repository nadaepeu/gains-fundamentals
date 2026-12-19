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
    return panel('Open market position coverage','Backend observations, not pinned contract state. Counts are returned open market-position rows; unsettled PnL and economic OC are not yet verified.',table(['Network','Open market rows','Pending order rows','Observed'],rows,r=>[esc(chain(r.chain)),fmt(r.open_position_count,0),fmt(r.position_row_quality?.pending_order_rows,0),esc(dt(r.open_positions_observed_at))])+positionExposureDetails(rows)+(positions.length?'<details><summary>Open positions by collateral and direction</summary>'+table(['Network','Collateral / vault','Long','Short','Unknown side'],positions,r=>[esc(chain(r.chain)),label(r),fmt(r.long,0),fmt(r.short,0),fmt(r.unknown,0)])+'</details>':'')+(rows.some(r=>r.position_row_quality)?'<details><summary>Position row quality and pair counts</summary>'+table(['Network','Returned','Closed','Missing identity','Repeated candidate identity','Omitted pair groups'],rows,r=>[esc(chain(r.chain)),...['returned_rows','closed_rows','missing_position_identity_rows','repeated_position_identity_rows'].map(k=>fmt(r.position_row_quality?.[k],0)),fmt(r.open_position_pair_groups_omitted,0)])+table(['Network','Pair index','Open market rows'],rows.flatMap(r=>arr(r.open_positions_by_pair).map(x=>({...x,chain:r.chain}))),r=>[esc(chain(r.chain)),r.pair_index==null?'Unknown':fmt(r.pair_index,0),fmt(r.count,0)])+'<p class="sub">Repeated candidate identities are not deduplicated. Row counts are not notional or PnL.</p></details>':''));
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
    return {status:'formula_matched',asset_decimals:d,epoch_implied_assets_units:unit(base+epochNet),capital_basis_units:unit(base),epoch_net_units:unit(epochNet),epoch_accounted_reduction_units:unit(base-claims),cash_minus_capital_units:cash==null?null:unit(cash-base),evolving_coverage_pct:live<=max?Number(max-live)/Number(max)*100:null,evolving_net_units:live<=max?unit(evolvingNet):null,evolving_implied_assets_units:live<=max?unit(base+evolvingNet):null,evolving_minus_cash_units:live<=max&&cash!=null?unit(base+evolvingNet-cash):null,raw:{collateralizationP:String(oc),maxAccPnlPerToken:String(max),accRewardsPerToken:String(rewards),accPnlPerTokenUsed:String(used),accPnlPerToken:String(live),shareToAssetsPrice:String(share)}};
}
const vaultCoverageModes=[['evolving','Evolving coverage'],['current','Cash / LP claims coverage'],['capital','Cash / capital coverage'],['epoch','Epoch coverage']];
const vaultCoverageHelp={
    evolving:'Evolving coverage = 100 × (1 − accPnlPerToken / maxAccPnlPerToken). Uses the current accumulated PnL and reward-inclusive capital basis. Above 100% indicates accounting surplus; below 100% indicates accounting shortfall. This is not a full live mark-to-market of open trades or proof of withdrawable collateral.',
    current:'Cash / LP claims coverage = 100 × underlying token balance of the vault / convertToAssets(totalSupply()). Compares physical cash with current LP redemption value, which may already reflect epoch losses. Above 100% means cash exceeds those LP claims, not necessarily that the vault has recovered its original capital or that surplus is withdrawable.',
    capital:'Cash / capital coverage = 100 × physical collateral / validated reward-inclusive capital basis. Does not use reduced LP claims after losses. Missing or unmatched accounting inputs suppress the ratio; it does not establish available withdrawals.',
    epoch:'Epoch coverage = collateralizationP() = 100 × (1 − accPnlPerTokenUsed / maxAccPnlPerToken), using the epoch-accounted PnL accumulator and reward-inclusive capital. Changes when the contract updates its epoch accounting and capital basis. This is not the physical cash ratio or a full live mark-to-market.'
};
function vaultCoverageTabs(attribute,selected){
    return `<div class="market-tabs coverage-tabs" role="group" aria-label="Vault coverage basis">${vaultCoverageModes.map(([v,label])=>`<div class="coverage-choice"><button type="button" data-${attribute}="${v}" aria-pressed="${selected===v}">${esc(label)}</button>${info(vaultCoverageHelp[v]).replace('aria-label="Metric explanation"','aria-label="Explanation: '+esc(label)+'"')}</div>`).join('')}</div>`;
}

const vaultBasisLabel=mode=>({evolving:'Evolving',epoch:'Epoch',current:'Cash / LP claims',capital:'Cash / capital'})[mode];
const vaultCashMode=mode=>mode==='current'||mode==='capital';
function vaultCashCapitalRatio(r){const cash=num(r.cash),capital=num(r.capital);return cash!==null&&cash>=0&&capital!==null&&capital>0&&Number.isFinite(100*cash/capital)?100*cash/capital:null;}
function vaultCashCapitalNet(r){return vaultCashCapitalRatio(r)===null?null:r.cash-r.capital;}
const vaultRatioFor=(r,mode)=>mode==='evolving'?(r.evolvingRatio??null):mode==='epoch'?r.collateralization_pct:mode==='capital'?vaultCashCapitalRatio(r):r.cashRatio;
const vaultNetFor=(r,mode)=>mode==='evolving'?(r.evolvingNet??null):mode==='epoch'?r.epochNet:mode==='capital'?vaultCashCapitalNet(r):r.net;
const vaultCapitalFor=(r,mode)=>mode==='evolving'||mode==='capital'||mode==='epoch'?r.capital:r.lp_claims;
function vaultRedemptionQuote(convert,preview,sd,ad){
    if(typeof sd!=='bigint'||sd<0n||sd>36n||!Number.isInteger(ad)||ad<0||ad>36)return null;
    const valid=x=>typeof x==='bigint'&&x>=0n&&x<2n**256n;
    const c=valid(convert)?convert:null,p=valid(preview)?preview:null;
    return {status:c===null||p===null?'unavailable':c===p?'match':'different',shares_raw:String(10n**sd),asset_decimals:ad,convert_raw:c===null?null:String(c),preview_raw:p===null?null:String(p),difference_raw:c===null||p===null?null:String(p-c)};
}
function validatedVaultRedemption(q,share){
    if(!q||!Number.isInteger(q.asset_decimals)||q.asset_decimals<0||q.asset_decimals>36||typeof q.shares_raw!=='string'||!/^10{0,36}$/.test(q.shares_raw))return null;
    const raw=x=>typeof x==='string'&&/^\d{1,78}$/.test(x)?BigInt(x):null;
    const v=vaultRedemptionQuote(raw(q.convert_raw),raw(q.preview_raw),BigInt(q.shares_raw.length-1),q.asset_decimals);
    if(!v||Object.keys(v).some(k=>v[k]!==q[k]))return null;
    if(v.convert_raw!==null){
        const normalized=x=>typeof x==='string'&&/^\d+(?:\.\d+)?$/.test(x)?x.replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'').replace(/^0+(?=\d)/,''):null;
        if(normalized(String(share??''))!==normalized(liveVaultUnits(BigInt(v.convert_raw),v.asset_decimals)))return null;
    }
    return v;
}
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
        const preview=sd!==null&&sd<=36n?await optional(addr,'0x4cdad506'+(10n**sd).toString(16).padStart(64,'0')):null;
        const redemption=vaultRedemptionQuote(share,preview,sd,d);
        const epoch=await readLiveEpoch(addr,optional,Number(BigInt(b.timestamp)));
        const accounting=browserVaultAccounting(oc,claims,cash,d,await liveVaultMapLimited(['0xbe216e83','0x7fcff2af','0xddd65e31','0x4ea0ddf7','0xea5f2bba'],3,k=>optional(addr,k)));
        const [epochPnl,totalAssets]=await liveVaultMapLimited(['0xfaf33f29','0x01e1d114'],2,k=>optional(addr,k));
        accounting.asset_decimals=d;
        if(epochPnl!==null)accounting.raw={...accounting.raw,currentEpochPositiveOpenPnl:String(epochPnl)};
        if(totalAssets!==null)accounting.raw={...accounting.raw,totalAssets:String(totalAssets)};
        rows.push({accounting,redemption,vault:v.vault,chain:c,contract:v.contract,unit:vaultCollateralUnit(v),epoch,oc:liveVaultUnits(oc,18),cash:liveVaultUnits(cash,d),claims:liveVaultUnits(claims,d),shareSupply:sd!==null&&sd<=36n?liveVaultUnits(supply,Number(sd)):null,deplete:liveVaultUnits(deplete,d),share:liveVaultUnits(share,d),mint:liveVaultUnits(mint,18),burn:liveVaultUnits(burn,18),withdraw:withdraw?.toString()??null});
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
    const vs=healthVaults(currentRoute()==='vaults'?filtered(source.vaults):arr(source.vaults)),chains=[...new Set(vs.map(v=>v.chain))];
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
const rawVaultCapital=(r,mode)=>mode==='current'?r.live?.claims:r.accounting?.capital_basis_units??null;
const rawVaultNet=(r,mode)=>mode==='evolving'?r.accounting?.evolving_net_units:mode==='epoch'?r.accounting?.epoch_net_units??r.epochNet:mode==='capital'?r.accounting?.cash_minus_capital_units??vaultCashCapitalNet(r):exactVaultDelta(r.live?.claims,r.live?.cash)?.replace('−','-').replace(/,/g,'').replace(/^\+/,'')??r.net;
function vaultDollar(value){const n=num(value);return n===null?'—':`<span class="vault-amount" data-sort-number="${esc(String(n))}" title="${esc(String(value))+' USD'}">${esc(compact(n))}</span>`;}
async function refreshLiveVaults(){
    if(liveVaultBusy||!data)return;
    const source=data, vs=healthVaults(arr(source.vaults)), chains=[...new Set(vs.map(v=>v.chain))], results={};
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
    return {group:{block,utc,source:'Hourly snapshot'},row:{vault:v.vault,contract:v.contract,cash:v.cash,claims:v.lp_claims,shareSupply:v.share_supply,oc:v.collateralization_pct,deplete:v.assets_to_deplete_units,share:v.assets_per_share,mint:v.mint_limit_pct,burn:v.losses_burn_pct,withdraw:v.withdraw_epochs,epoch:v.epoch_timing,recentWithdrawals:v.recent_withdrawal_requests,redemption:validatedVaultRedemption(v.redemption_quote,v.assets_per_share),accounting:v.accounting,oc_basis:v.oc_basis}};
}
// Sunset is an exact contract + chain classification, not a symbol-based exclusion.
function sunsetVault(v){return v?.chain==='megaeth'&&addressKey(v.contract||v.address)==='0x46344456f130e9dcdea7f98cdb0e02fb9f4ab72d';}
function healthVaults(rows){return arr(rows).filter(v=>!sunsetVault(v));}
function sunsetVaultNote(){return arr(data?.vaults).some(sunsetVault)?'<p class="sub">MegaETH / gUSDm is sunset (maintainer-reported). Excluded from active vault health and APY; residual claims, treasury assets and historical records remain monitored. <a href="#treasury">Treasury →</a></p>':'';}
function liveVaultRows(vaults=filtered(data.vaults),mode='current',includeSunset=false){
    return (includeSunset?arr(vaults):healthVaults(vaults)).map(v=>{
        const published=publishedVaultObservation(v), browser=liveVaultSource===data?liveVaultResults[v.chain]:null;
        const br=arr(browser?.rows).find(r=>r.vault===v.vault&&addressKey(r.contract)===addressKey(v.contract));
        const coherentAccounting=br?.accounting?.status==='formula_matched'&&num(br.accounting.evolving_coverage_pct)!==null;
        const retainedAccounting=published?.row.accounting?.status==='formula_matched'&&num(published.row.accounting.evolving_coverage_pct)!==null;
        const capitalAvailable=q=>q?.status==='formula_matched'&&num(q.capital_basis_units)!==null&&num(q.capital_basis_units)>0;
        const incompleteRefresh=br&&!br.error&&(mode==='evolving'&&!coherentAccounting&&retainedAccounting||mode==='capital'&&!capitalAvailable(br.accounting)&&capitalAvailable(published?.row.accounting));
        const useBrowser=!(mode==='withdrawals'&&published)&&br&&!br.error&&!incompleteRefresh&&liveVaultBlockFresh(browser.utc)&&(!published||Date.parse(browser.utc)>=Date.parse(published.group.utc)&&browser.block>=published.group.block);
        const group=useBrowser?{...browser,source:'Direct RPC'}:published?.group, r=useBrowser?br:published?.row;
        const cash=num(r?.cash), claims=num(r?.claims), oc=num(r?.oc), price=num(v.price_usd);
        const valid=cash!==null&&cash>=0&&claims!==null&&claims>=0;
        const cashRatio=valid&&claims>0?100*cash/claims:null;
        const net=valid?cash-claims:null;
        const accounting=r?.accounting, capital=accounting?.status==='formula_matched'?num(accounting.capital_basis_units):null, epochNet=capital!==null?num(accounting.epoch_net_units):null;
        return {chain:v.chain,vault:v.vault,contract:v.contract,asset:v.asset,asset_symbol:vaultCollateralUnit(v),group,live:r,cash,lp_claims:claims,collateralization_pct:oc,cashRatio,net,epochNet,capital,accounting,evolvingRatio:accounting?.status==='formula_matched'?num(accounting.evolving_coverage_pct):null,evolvingNet:accounting?.status==='formula_matched'?num(accounting.evolving_net_units):null,price:price!==null&&price>0?price:null,price_timestamp:v.price_timestamp,price_source:v.price_source||arr(data.chains).find(c=>c.chain===v.chain)?.price_source,browserError:browser?.error||br?.error||(incompleteRefresh?'RPC accounting incomplete; retained published reading':null)};
    });
}
function liveVaultTotals(rows){
    const mark=(r,x)=>num(x)===null||num(r.price)===null||r.price<=0||!Number.isFinite(x*r.price)?null:x*r.price;
    const total=k=>rows.length?sum(...rows.map(r=>mark(r,r[k]))):null;
    const cash=total('cash'),claims=total('lp_claims'),epochNet=total('epochNet'),epochBase=rows.length?sum(...rows.map(r=>mark(r,r.capital))):null;
    const oc=rows.length?sum(...rows.map(r=>mark(r,r.net===null?null:Math.max(0,r.net)))):null;
    const uc=rows.length?sum(...rows.map(r=>mark(r,r.net===null?null:Math.max(0,-r.net)))):null;
    const evolvingBase=total('capital'),evolvingNet=total('evolvingNet');
    const capitalRatio=rows.length&&rows.every(r=>vaultCashCapitalRatio(r)!==null)&&evolvingBase>0&&cash!==null?100*cash/evolvingBase:null;
    return {cash,claims,oc,uc,capitalRatio,contract:epochBase>0&&epochNet!==null&&rows.every(r=>num(r.capital)!==null&&r.capital>=0)?100*(1+epochNet/epochBase):null,evolving:evolvingBase>0&&evolvingNet!==null?100*(1+evolvingNet/evolvingBase):null,cashRatio:rows.length&&rows.every(r=>num(r.cash)!==null&&r.cash>=0&&num(r.lp_claims)!==null&&r.lp_claims>=0)&&claims>0&&cash!==null?100*cash/claims:null};
}
// Aggregate amounts follow the selected denominator and never net one vault's loss against another's surplus.
function vaultSummaryMetrics(rows,mode){
    const t=liveVaultTotals(rows), coverage=r=>vaultRatioFor(r,mode), net=r=>vaultNetFor(r,mode), marked=(r,x)=>num(x)===null||num(r.price)===null||r.price<=0?null:Number(x)*r.price;
    const total=fn=>rows.length?sum(...rows.map(fn)):null;
    return {cash:t.cash,capital:total(r=>marked(r,vaultCapitalFor(r,mode))),ratio:mode==='evolving'?t.evolving:mode==='epoch'?t.contract:mode==='capital'?t.capitalRatio:t.cashRatio,
        surplus:total(r=>marked(r,net(r)===null?null:Math.max(0,net(r)))),shortfall:total(r=>marked(r,net(r)===null?null:Math.max(0,-net(r)))),
        observed:rows.filter(r=>num(coverage(r))!==null&&coverage(r)>=0).length,under:rows.filter(r=>num(coverage(r))!==null&&coverage(r)>=0&&coverage(r)<100).length,count:rows.length};
}
function vaultSummaryCards(rows,mode){
    const m=vaultSummaryMetrics(rows,mode), basis=vaultBasisLabel(mode), coverage=m.observed+'/'+m.count+' vaults with coverage';
    return kpis(kpi('Physical collateral',usd(m.cash),'Published USD marks'),kpi(mode==='current'?'LP redemption claims':'Reward-inclusive capital basis',usd(m.capital),basis+' denominator · validated inputs'),kpi(basis+' coverage',pct(m.ratio),(mode==='current'?'Claim-weighted':'Capital-weighted')+' · '+coverage),kpi(vaultCashMode(mode)?'Cash excess over denominator':'Collateral surplus',usd(m.surplus),basis+' · not confirmed recoverable'),kpi(vaultCashMode(mode)?'Cash deficit to denominator':'Collateral shortfall',usd(m.shortfall),basis+' · not netted against surplus'),kpi(vaultCashMode(mode)?'Vaults with cash coverage below 100%':'Vaults below 100%',m.observed?m.under+' / '+m.observed:'—',coverage));
}
// Overview always covers all configured vaults, independently of other page filters.
function overviewCoverageRows(mode,rows){
    return rows.map(r=>{
        const ratio=vaultRatioFor(r,mode), net=vaultNetFor(r,mode);
        return {...r,collateralization_pct:ratio!==null&&ratio>=0?ratio:null,coverageNet:net===null||r.price===null?null:net*r.price};
    });
}
// Compare only values from one coherent vault observation, never from mixed blocks.
function vaultCashSignals(r){
    const claims=num(r.cashRatio),capital=vaultCashCapitalRatio(r),evolving=num(r.evolvingRatio);
    const valid=x=>x!==null&&x>=0;
    return {claims,capital,evolving,claimsShort:valid(claims)&&claims<100,
        capitalShort:valid(capital)&&capital<100,
        claimsMaskCapital:valid(claims)&&claims>=100&&valid(capital)&&capital<100,
        claimsMaskEvolving:valid(claims)&&claims>=100&&valid(evolving)&&evolving<100,
        incomplete:!valid(claims)||!valid(capital)||!valid(evolving)};
}
function vaultCashSignalText(r){
    const f=vaultCashSignals(r),labels=[];
    const sameBasis=num(r.lp_claims)!==null&&num(r.capital)!==null&&num(r.lp_claims)===num(r.capital);
    if(f.claimsShort)labels.push('Cash below LP claims'+(sameBasis&&f.capitalShort?' and capital':'')+' ('+pct(f.claims)+')');
    if(f.capitalShort&&!(sameBasis&&f.claimsShort))labels.push((f.claimsMaskCapital?'LP claims covered; cash below capital':'Cash below capital')+' ('+pct(f.capital)+')');
    if(f.claimsMaskEvolving)labels.push('LP claims covered; evolving below 100% ('+pct(f.evolving)+')');
    return labels;
}
function vaultCashSignalCell(r){
    const labels=vaultCashSignalText(r),f=vaultCashSignals(r);
    return labels.length?`<span class="vault-coverage-signal">${labels.map(esc).join('<br>')}</span>${f.incomplete?'<br><small>Other coverage unavailable</small>':''}`:f.incomplete?'Coverage incomplete':'No cash coverage flag';
}
function vaultCashWatch(rows){
    const flagged=rows.filter(r=>vaultCashSignalText(r).length),missing=rows.filter(r=>vaultCashSignals(r).incomplete);
    return flagged.length||missing.length?`<div class="vault-cash-watch"><strong>Cash coverage watch</strong>${flagged.map(r=>`<div><strong>${vaultLink(r)}</strong> · ${vaultCashSignalText(r).map(esc).join(' · ')}${r.stale?' · Stale or unverified time':''}</div>`).join('')}${missing.length?`<p class="sub">Incomplete cash or evolving comparisons: ${esc(missing.map(r=>chain(r.chain)+' / '+r.vault).join(', '))}</p>`:''}<p class="sub">Cash coverage compares balances with claims or capital; a gap is not a redemption haircut or an insolvency finding. It does not establish available withdrawals.</p></div>`:'';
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
        return `<div class="vault-risk-item ${short?'vault-risk-shortfall':'vault-risk-watch'}"><div class="vault-risk-heading"><strong>${vaultLink(r)}</strong><span>${label}</span></div><div class="vault-risk-value">${fmt(ratio,3)}%</div><div class="vault-risk-track" role="img" aria-label="${esc(fmt(ratio,3)+'% evolving coverage; 100% reference line; scale 0 to 120%')}"><span class="vault-risk-fill" style="width:${Math.min(100,ratio/120*100)}%"></span><span class="vault-risk-threshold"></span></div><div class="vault-risk-detail">${net===null?'Collateral amount unavailable':esc(amount+' collateral '+(short?'shortfall':'surplus')+' · ')+vaultAmount(rawVaultNet(r,'evolving'),r.asset_symbol,true)}</div><small>${esc(r.group?.source||'Observation unavailable')} · ${esc(dt(r.group?.utc))}${r.stale?' · Stale or unverified time':''}</small></div>`;
    }).join('');
    const empty=flagged.length?'':`<p class="sub">${rows.length&&!missing.length&&!stale.length?'No observed vaults with evolving coverage below 105%.':'No flagged readings available; coverage or freshness is incomplete.'}</p>`;
    const gaps=missing.length?`<p class="sub">Unavailable: ${esc(missing.map(r=>chain(r.chain)+' / '+r.vault).join(', '))}</p>`:'';
    return panel('Vault risk watch','Active vaults only. Current evolving coverage, not cash solvency or proof of ownership. Below 100% indicates a coverage shortfall; 100–<105% is a dashboard watch band. Dashed line = 100%.',`<p class="overview-basis">Current coverage · independent of reporting period · ${esc(counts)}</p><div class="vault-risk-grid">${cards}</div>${empty}${gaps}${sunsetVaultNote()}${vaultCashWatch(rows)}${withdrawalOverviewIndicator(liveVaultRows(arr(data.vaults),'withdrawals'))}<div class="sub vault-risk-footer">Watch band: 100%–under 105% · Dashed line: 100% · USD marks from snapshot. <a href="#vaults">View vault health →</a></div>`);
}
function overviewVaultCoverage(p=valuationPeriod){
    const mode='evolving';
    const rows=overviewCoverageRows(mode,liveVaultRows(arr(data.vaults),mode)), basis=vaultBasisLabel(mode);
    const stale=rows.filter(r=>r.group&&Date.now()-Date.parse(r.group.utc)>PUBLISHED_VAULT_MAX_AGE_MS).length;
    const observed=rows.filter(r=>r.collateralization_pct!==null).length;
    const tabs=`<p class="sub">${local?'Local snapshot · manual refresh only':autoRefresh?'Direct RPC refresh every 3 minutes while this page is visible':'Automatic refresh paused'} · USD marks from snapshot.</p>`;
    return panel('Vault collateralization','Active vaults only. Evolving coverage uses the current PnL accumulator and reward-inclusive capital. Accounting OC is not confirmed recoverable cash.',`<p class="overview-basis">Current vault coverage · Historical APY follows ${esc(overviewPeriodLabel(p))}</p>`+tabs+
        `<p class="sub">${observed} / ${rows.length} vaults with coverage · ${rows.filter(r=>r.group?.source==='Direct RPC').length} direct RPC readings${stale?' · '+stale+' stale vault reading(s)':''}</p>`+
        kpis(kpi('Evolving coverage',pct(vaultSummaryMetrics(rows,mode).ratio),'Capital-weighted'),kpi('Collateral surplus',compact(vaultSummaryMetrics(rows,mode).surplus),'Accounting OC'),kpi('Collateral shortfall',compact(vaultSummaryMetrics(rows,mode).shortfall),'Accounting UC'),kpi('Vaults below 100%',observed?vaultSummaryMetrics(rows,mode).under+' / '+observed:'—'))+
        vaultYieldControls(rows,p,true)+table(['Network / vault','Evolving coverage','Historical APY','OC / UC (token)','OC / UC (USD)'],rows,r=>[vaultLink(r),colored(pct(r.collateralization_pct),r.collateralization_pct===null?null:r.collateralization_pct-100),vaultYieldCell(r,p),vaultNetFor(r,mode)===null?'—':`<span class="metric-change${tone(vaultNetFor(r,mode))}">${vaultAmount(rawVaultNet(r,mode),r.asset_symbol,true)}</span>`,`<span class="metric-change${tone(r.coverageNet)}">${vaultDollar(r.coverageNet)}</span>`]));
}
// The paired histories must use the same pinned observation and both native denominators.
function vaultRetainedCapitalSeries(row,period){
    const matches=arr(data.vaults).filter(v=>v.chain===row.chain&&addressKey(v.contract)===addressKey(row.contract)&&addressKey(v.asset)===addressKey(row.asset));
    return matches.length===1?vaultCapitalSeries(matches[0],period,data.aggregates?.vault_coverage_history,data.completed_at||data.observed_at,['24h','7d'].includes(period)):[];
}
function vaultPairedCashCoverageSeries(row,period){
    return vaultRetainedCapitalSeries(row,period).flatMap(r=>{
        const capital=vaultCashCapitalRatio(r),claims=r.cash!==null&&r.claims!==null&&r.claims>0?100*r.cash/r.claims:null;
        return capital===null||claims===null||!Number.isFinite(claims)||!Number.isFinite(claims-capital)?[]:[{day:r.day,claims,capital,gap:claims-capital,masked:claims>=100&&capital<100}];
    });
}
function vaultPairedCashCoveragePanel(row,period){
    const series=vaultPairedCashCoverageSeries(row,period),expected=({'24h':24,'7d':168,'30d':30,'365d':365})[period],last=series.at(-1),masked=series.filter(r=>r.masked).length;
    const pp=x=>num(x)===null?'—':(x>0?'+':'')+fmt(x,3)+' pp';
    return `<details class="holdings-detail"><summary>Paired cash coverage difference</summary><p class="sub">Cash / LP claims minus cash / capital, in percentage points, from the same pinned block. Positive differences indicate higher coverage against LP claims, not additional cash. Only observations with both positive denominators are compared.</p>`+
        `<p class="sub">${series.length} / ${expected} paired buckets · ${masked} observed bucket(s) with LP claims covered but cash below capital${last?' · Latest paired difference '+esc(pp(last.gap)):''}</p>`+
        chart('Cash coverage basis difference · '+chain(row.chain)+' / '+row.vault,series,'gap',pp,null,['24h','7d'].includes(period)?3600000:86400000)+'</details>';
}
function currentCoverageSeries(row,period=vaultCoveragePeriod,mode="current"){
    if(mode==='capital')return vaultRetainedCapitalSeries(row,period).map(r=>({day:r.day,value:vaultCashCapitalRatio(r)})).filter(r=>r.value!==null);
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
    return details+backfill+withdrawalStateCoverageBar(q)+(includeEpochRows?(q.rows.length?'<h4>Discovered requests by unlock epoch</h4>'+q.rows.slice().sort((a,b)=>a.epoch-b.epoch).map(r=>`<div class="withdrawal-epoch-row"><div><strong>Epoch ${esc(fmt(r.epoch,0))}</strong> · ${r.epoch===current?'Current unlock epoch; redemption not verified':'Future unlock epoch'}</div>${withdrawalEpochEstimate(row,r.epoch)!==null?'<p class="sub">Estimated unlock: '+esc(dt(new Date(withdrawalEpochEstimate(row,r.epoch)*1000).toISOString()))+' · Nominal cadence only</p>':''}${withdrawalEpochEstimate(row,r.epoch+1)!==null?'<p class="sub">Estimated redemption window ends: '+esc(dt(new Date(withdrawalEpochEstimate(row,r.epoch+1)*1000).toISOString()))+' · Next rollover; not guaranteed</p>':''}<div>${esc(fmt(r.shares,6))} shares · ${esc(r.collateral===null?'Underlying unavailable':fmt(r.collateral,6)+' '+(row.asset_symbol||''))}</div><div class="withdrawal-epoch-track"><div style="width:${scale>0?100*r.shares/scale:0}%"></div></div></div>`).join(''):'<p class="sub">No positive outstanding requests found among checked keys. Full queue unknown.</p>'):'');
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
function withdrawalDiscoveryWindow(row,q){
    const window=row.live?.recentWithdrawals?.discovery_window;
    if(!q||!window)return null;
    const {from_block:from,to_block:to,covered_blocks:covered,missing_blocks:missing,gaps,latest_gap:latestGap}=window;
    if(![from,to,covered,missing,gaps].every(value=>Number.isSafeInteger(value)&&value>=0)||
        to!==q.to||from!==Math.max(0,to-99999)||covered+missing!==to-from+1)return null;
    if(missing===0){
        if(gaps!==0||latestGap!==null)return null;
    }else{
        if(gaps<1||gaps>missing||!Array.isArray(latestGap)||latestGap.length!==2||
            !latestGap.every(Number.isSafeInteger)||latestGap[0]<from||latestGap[1]>to||
            latestGap[1]<latestGap[0]||latestGap[1]-latestGap[0]+1>missing)return null;
    }
    return {from,to,covered,missing,gaps,latestGap,total:to-from+1};
}
function withdrawalDiscoveryPanel(vaults){
    const rows=vaults.map(v=>({...v,coverage:withdrawalDiscoveryWindow(v.row,v.q)}));
    if(!rows.some(v=>v.coverage))return '';
    const n=value=>fmt(value,0);
    return researchDetails('vaults/withdrawal-scan-gaps','Recent withdrawal scan coverage',()=>
        '<p class="sub">Recorded request and cancellation scans across all unlock epochs, up to 100,000 blocks per vault. State checks and earlier history have their own coverage.</p>'+
        table(['Vault','Block range','Scanned','Missing blocks','Gaps','Newest missing range','Retained keys checked'],rows,v=>{
            const c=v.coverage,state=withdrawalStateCoverage(v.q);
            const checked=state?n(state.checked)+' / '+n(state.total):'—';
            return [vaultLink(v.row)+(v.stale?' <small>Stale</small>':''),c?n(c.from)+'–'+n(c.to):'—',
                c?n(c.covered)+' / '+n(c.total):'—',c?n(c.missing):'—',c?n(c.gaps):'—',
                c?(c.latestGap?c.latestGap.map(n).join('–'):'None in range'):'—',checked];
        }));
}
function withdrawalEpochChecks(row,queue){
    const raw=row.live?.recentWithdrawals;
    if(!queue||!Array.isArray(raw?.epoch_state_checks))return null;
    const counts=value=>Number.isSafeInteger(value)&&value>=0;
    const seen=new Set(),positive=new Set(),epochs=[];
    let checked=0,failed=0;
    for(const entry of raw.epoch_state_checks){
        const epoch=num(entry?.unlock_epoch);
        if(!counts(epoch)||epoch<raw.current_epoch||seen.has(epoch)||
            ![entry.checked,entry.failed,entry.positive].every(counts)||
            entry.positive>entry.checked||entry.checked+entry.failed===0)return null;
        seen.add(epoch);
        if(entry.positive)positive.add(epoch);
        checked+=entry.checked;
        failed+=entry.failed;
        epochs.push({...entry,epoch});
    }
    if(checked!==queue.checked||failed!==queue.failed||
        positive.size!==queue.rows.length||queue.rows.some(entry=>!positive.has(entry.epoch)))return null;
    const limits=raw.current_redemption_checks;
    const current=epochs.find(entry=>entry.epoch===raw.current_epoch);
    const available=raw.redemption_checked_keys,missing=raw.redemption_failed_keys;
    const subtotal=limits?.checked_limit_shares;
    const validSubtotal=available===0?subtotal===null:
        typeof subtotal==='string'&&subtotal.length<=150&&/^\d+(?:\.\d+)?(?:E-\d{1,2})?$/.test(subtotal)&&
        num(subtotal)!==null&&num(subtotal)<=num(queue.rows.find(entry=>entry.epoch===raw.current_epoch)?.sharesRaw);
    const hasLimits=limits&&[available,missing,limits.zero_limit,limits.reduced_limit].every(counts)&&
        available+missing===(current?.positive||0)&&limits.zero_limit+limits.reduced_limit<=available&&validSubtotal;
    return {epochs:epochs.sort((a,b)=>a.epoch-b.epoch),limits:hasLimits?{...limits,available,missing}:null};
}
function withdrawalEpochChecksPanel(row,queue){
    const checks=withdrawalEpochChecks(row,queue);
    if(!checks)return '';
    const n=value=>fmt(value,0);
    const limits=checks.limits;
    return (checks.epochs.length?'<h4>Request state by unlock epoch</h4>'+
        table(['Unlock epoch','State checked','Read failed','Positive requests'],checks.epochs,r=>
            [n(r.epoch),n(r.checked),n(r.failed),n(r.positive)]):'')+
        (limits&&limits.available+limits.missing?'<h4>Current epoch redemption checks</h4>'+
            table(['Limits checked','Read failed','Zero limit','Reduced limit','Checked share subtotal'],[limits],r=>
                [n(r.available),n(r.missing),n(r.zero_limit),n(r.reduced_limit),vaultAmount(r.checked_limit_shares,'shares')])+
            '<p class="sub">The subtotal adds the smaller of each checked request and its owner’s redemption limit. The amounts reflect one pinned observation and may exceed what owners could redeem together.</p>':'');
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
    const name=r=>vaultLink(r),amount=(v,unit)=>vaultAmount(v,unit),noData='<p class="empty">'+(m.observed?'No positive outstanding requests found among checked keys.':'No coherent indexed queue observations available.')+' Full queue unknown.</p>';
    const summary=kpis(kpi('Discovered pending withdrawals',compact(m.usd),m.priced+'/'+m.schedule.length+' epoch groups priced · Partial observation'),kpi('Vaults with discovered requests',n?m.withRequests+' / '+n:'—','Positive retained requests only'),kpi('Queue observations',n?m.observed+' / '+n:'—',m.stale?m.stale+' stale · Discovery incomplete':'Matching snapshot block and epoch'),kpi('Complete queue coverage',n?'0 / '+n:'—','Full queue not indexed'));
    const schedule='<h3>Discovered withdrawal schedule</h3>'+(m.schedule.length?table(['Vault','Status','Unlock epoch','Collateral','USD · snapshot mark','Estimated unlock','Window end'],m.schedule,r=>[name(r.row)+(r.stale?' <small>Stale</small>':''),r.current?'Current unlock epoch; redemption not verified':'Future unlock epoch',fmt(r.epoch,0),amount(r.collateralRaw,r.row.asset_symbol),vaultDollar(r.usd),r.current?'Current epoch':dateCell(r.unlock),dateCell(r.windowEnd)]):noData);
    const current=m.vaults.filter(v=>v.evidence&&(v.evidence.redeemable>0||v.evidence.pastShares>0||v.q.rows.some(r=>r.epoch===v.timing.epoch)));
    const redemptions='<h3>Redemption limits &amp; past-epoch residuals</h3><p class="sub">Limits are sums of checked owner maxRedeem values, not simultaneous liquidity. Past-epoch residual shares are not pending capital. Discovery remains partial.</p>'+(current.length?table(['Vault','Current redemption limit','Past-epoch residual shares'],current,v=>[name(v.row),amount(v.evidence.redeemable,v.row.asset_symbol),amount(v.evidence.pastShares,'shares')]):'<p class="sub">No positive redemption limits or residuals displayed. Unchecked or undiscovered requests may exist.</p>');
    const epochs='<h3>Vault epoch status</h3>'+table(['Vault','Current epoch','Delay (epochs)','Estimated next rollover','New request unlock epoch','Discovered share of LP claims','Queue evidence'],m.vaults,v=>[name(v.row),fmt(v.timing.epoch,0),fmt(v.timing.delay,0),esc(v.timing.next),fmt(v.timing.target,0),pct(discoveredWithdrawalShare(v.row,v.q)),v.q?(v.stale?'Stale · ':'')+(v.q.rows.length?'Requests discovered':'None discovered'):'Unavailable']);
    const diagnostics=m.vaults.map(v=>{
        const {row:r,timing:t,q}=v,e=r.live?.epoch||{},started=Number.isSafeInteger(e.start_timestamp)&&e.start_timestamp>0&&e.start_timestamp<4102444800?stamp(e.start_timestamp):'Unavailable',feed=e.observed_requests==null||e.requests_count==null?'Unknown':fmt(e.observed_requests,0)+' / '+fmt(e.requests_count,0);
        return `<details class="withdrawal-vault-detail"><summary>${esc(chain(r.chain)+' / '+r.vault)} · ${q?(q.rows.length?q.rows.length+' unlock epoch group(s)':'No positive requests discovered'):'Queue evidence unavailable'}</summary><p class="sub">Nominal request phase end: ${esc(t.cutoff)} · Estimated next epoch: ${esc(t.next)} · ${esc(t.countdown)} · ${esc(t.phase)} · Feed requests: ${esc(feed)} · Epoch started: ${esc(started)} · Observation: ${esc(dt(r.group?.utc))} · ${esc(r.group?.source||'Source unavailable')}</p>${withdrawalReconciliationBlocks(r,q)}${withdrawalEpochChecksPanel(r,q)}${recentWithdrawalEpochBars(r,q,false)}${q?table(['Unlock epoch','Requested shares','Discovered collateral'],q.rows,rq=>[fmt(rq.epoch,0),amount(rq.sharesRaw,'shares'),amount(rq.collateralRaw,r.asset_symbol)]):'<p class="sub">No coherent indexed queue observation available.</p>'}</details>`;
    }).join('');
    return panel('Vault withdrawal monitor','Discovered requests use coherent hourly snapshots; browser refreshes do not index queues. Estimates are nominal, not guaranteed redemption dates. Full queue coverage is unverified.',`<div class="withdrawal-monitor"><p class="overview-basis">Current retained observations · independent of reporting period</p>${summary}${schedule}<p class="sub">Amounts are discovered requests, not full queue totals. Unlock and window-end estimates depend on actual epoch progression.</p>${redemptions}${epochs}${withdrawalDiscoveryPanel(m.vaults)}${researchDetails('vaults/withdrawal-evidence','Indexing and verification details ('+n+' vaults)',diagnostics||'<p class="empty">No vault observations available.</p>')}</div>`);
}
function vaultEpochPanel(rows){
    const stamp=x=>Number.isSafeInteger(x)&&x>0&&x<4102444800?dt(new Date(x*1000).toISOString()):'Unknown';
    return panel('Epoch schedule','Actual epoch number and start are read on-chain. Nominal rollover = epoch start + request start delay + request interval × request count. Actual rollover requires a subsequent on-chain update and can differ.',table(['Vault','Current epoch','Started','Estimated next epoch','Time to estimate','Feed requests observed','Observation'],rows,r=>{
        const e=r.live?.epoch||{}, end=e.nominal_next_timestamp, when=Date.parse(r.group?.utc);
        return [vaultLink(r),fmt(e.epoch,0),esc(stamp(e.start_timestamp)),esc(stamp(end)),esc(epochRolloverStatus(end,when)),e.observed_requests==null||e.requests_count==null?'Unknown':fmt(e.observed_requests,0)+' / '+fmt(e.requests_count,0),esc(dt(r.group?.utc))];
    }));
}
function observedEpochHistoryPanel(){
    const v=selectedHistoryVault(liveVaultRows());if(!v)return '';
    const key=v.chain+'/'+addressKey(v.contract)+'/'+addressKey(v.asset), entry=data.aggregates?.vault_coverage_history?.epoch_history?.[key], rows=arr(entry?.rows).slice().reverse();
    const duration=x=>{if(!Number.isSafeInteger(x)||x<=0)return 'Unknown';const d=Math.floor(x/86400),h=Math.floor(x%86400/3600),m=Math.floor(x%3600/60);return (d?d+'d ':'')+(h?h+'h ':'')+m+'m';};
    const stamp=x=>Number.isSafeInteger(x)&&x>0&&x<4102444800?dt(new Date(x*1000).toISOString()):'Unknown';
    const history=entry?`<p class="sub">${esc(chain(v.chain)+' · '+v.vault)} · ${fmt(entry.observed_epochs,0)} observed epochs · latest ${rows.length} shown.</p>`+table(['Epoch','Actual start','Observed duration','First seen','Last seen'],rows,r=>[fmt(r.epoch,0),r.conflicting_start?'Conflicting observations':esc(stamp(r.start_timestamp)),esc(duration(r.duration_seconds)),esc(dt(r.first_observed_utc)),esc(dt(r.last_observed_utc))]):'<p class="empty">No retained epoch starts for this vault yet.</p>';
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
function vaultCapitalSeries(v,period,history,end,hourly=period==='24h'){
    const contract=addressKey(v?.contract),asset=addressKey(v?.asset),now=Date.parse(end),step=hourly?3600000:86400000;
    if(!contract||!asset||!v.chain||!Number.isInteger(v.asset_decimals)||v.asset_decimals<0||!Number.isFinite(now))return [];
    const key=v.chain+'/'+contract+'/'+asset,last=Math.floor(now/step)*step,count=({'24h':24,'7d':hourly?168:7,'30d':30,'365d':365})[period],first=count?last-(count-1)*step:-Infinity;
    const marks=new Map(),conflicts=new Set(),amount=x=>!['string','number'].includes(typeof x)||(typeof x==='string'&&!/^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(x))||num(x)===null||num(x)<0?null:num(x);
    function add(label,m){
        const bucket=Date.parse(label),stamp=Date.parse(m?.block_utc);
        if(typeof label!=='string'||(!hourly&&!/^\d{4}-\d{2}-\d{2}$/.test(label))||!Number.isFinite(bucket)||bucket%step!==0||bucket<first||bucket>last||!Number.isFinite(stamp)||stamp>now||Math.floor(stamp/step)*step!==bucket||m?.asset_decimals!==v.asset_decimals||!Number.isSafeInteger(m.block)||m.block<0||!/^0x[0-9a-f]{64}$/i.test(m.block_hash||''))return;
        const row={day:new Date(bucket).toISOString(),stamp,block:m.block,hash:m.block_hash.toLowerCase(),claims:amount(m.lp_claims_units),cash:amount(m.cash_units),capital:amount(m.reward_capital_basis_units)>0?amount(m.reward_capital_basis_units):null};
        const prev=marks.get(bucket);
        if(!prev||stamp>prev.stamp){if(!prev||row.block>=prev.block){marks.set(bucket,row);conflicts.delete(bucket);}else conflicts.add(bucket);}
        else if(stamp===prev.stamp){
            if(prev.block!==row.block||prev.hash!==row.hash||['claims','cash','capital'].some(k=>prev[k]!==null&&row[k]!==null&&prev[k]!==row[k]))conflicts.add(bucket);
            else for(const k of ['claims','cash','capital'])if(prev[k]===null)prev[k]=row[k];
        }
        else if(row.block>prev.block)conflicts.add(bucket);
    }
    for(const entry of arr(hourly?history?.hourly:history?.daily))add(hourly?entry.hour:entry.day,entry.vaults?.[key]);
    // Current publication may supply the newest pinned mark; never use a browser refresh as retained history.
    if(typeof v.block_utc==='string'){const stamp=Date.parse(v.block_utc);if(Number.isFinite(stamp)){const date=new Date(Math.floor(stamp/step)*step).toISOString();add(hourly?date:date.slice(0,10),{...v,lp_claims_units:v.lp_claims,cash_units:v.cash,reward_capital_basis_units:v.accounting?.status==='formula_matched'?v.accounting.capital_basis_units:null});}}
    return [...marks.entries()].filter(([k])=>!conflicts.has(k)).sort((a,b)=>a[0]-b[0]).map(([,r])=>({day:r.day,claims:r.claims,cash:r.cash,capital:r.capital}));
}
function vaultCapitalHistoryPanel(vaults,includeCash=false){
    const period=vaultCapitalPeriod,cadence=period==='24h'?3600000:86400000,history=a().vault_coverage_history,end=data.completed_at||data.observed_at;
    const graphs=(field,label)=>'<div class="chart-grid-layout">'+vaults.map(v=>{
        const series=vaultCapitalSeries(v,period,history,end),unit=x=>fmt(x,2)+' '+(v.asset_symbol||'collateral units');
        return chart(chain(v.chain)+' / '+v.vault+' · '+label,series,field,unit,null,cadence);
    }).join('')+'</div>';
    return panel('Staked vault capital history','Underlying collateral in native token units (LP redemption claims). Each vault has its own linear axis. Claims change with share value and capital flows; they are not original deposits. Missing readings remain gaps.',selector('vaultCapitalPeriod',[['24h','24 hours · hourly'],['7d','7 days · daily'],['30d','30 days · daily'],['365d','1 year · daily'],['all','Available history · daily']],period)+(vaults.length?graphs('claims','Staked collateral'):'<p class="empty">No vaults in selected network.</p>')+(includeCash&&vaults.length?'<h3>Physical backing history</h3>'+graphs('cash','Physical collateral')+'<details class="holdings-detail"><summary>Validated reward-inclusive capital history</summary><p class="sub">Accounting capital before epoch-accounted reductions, not original LP deposits. Only formula-matched native capital observations are shown.</p>'+graphs('capital','Reward-inclusive capital')+'</details>':''));
}
function vaultCoverageComparison(series,expected){
    const first=series[0],last=series.at(-1),delta=series.length>1?last.value-first.value:null;
    return {first,last,delta,observed:series.length,expected};
}
function vaultCoverageComparisonPanel(row,period){
    const expected=({'24h':24,'7d':168,'30d':30,'365d':365})[period];
    const rows=['evolving','current','capital','epoch'].map(mode=>({mode,...vaultCoverageComparison(currentCoverageSeries(row,period,mode),expected)}));
    return '<p class="sub">First and last retained observations within the selected window; dates may differ by basis. Missing buckets are not interpolated.</p>'+table(['Coverage basis','First observation','First coverage','Last observation','Last coverage','Change (pp)','Observed buckets'],rows,r=>[esc(vaultBasisLabel(r.mode)),r.first?esc(dt(r.first.day)):'—',pct(r.first?.value),r.last?esc(dt(r.last.day)):'—',pct(r.last?.value),r.delta===null?'—':fmt(r.delta,3),r.observed+' / '+r.expected]);
}
// All inputs come from the selected coherent observation, never from another block.
function vaultCashAccountingBridge(r){
    const q=r.accounting||{}, cash=r.live?.cash, claims=r.live?.claims;
    const amount=x=>typeof x==='string'&&exactVaultDelta('0',x)!==null?x:null;
    const delta=(before,after)=>exactVaultDelta(before,after)?.replace('−','-').replace(/,/g,'').replace(/^\+/,'')??null;
    const d=q.asset_decimals,raw=q.raw?.totalAssets;
    const total=Number.isInteger(d)&&d>=0&&d<=36&&typeof raw==='string'&&/^\d{1,78}$/.test(raw)&&BigInt(raw)<2n**256n?liveVaultUnits(BigInt(raw),d):null;
    const implied=q.status==='formula_matched'?amount(q.evolving_implied_assets_units):null;
    const epoch=q.status==='formula_matched'?amount(q.epoch_implied_assets_units):null;
    return {cash:amount(cash),claims:amount(claims),total,epoch,implied,cashMinusClaims:delta(claims,cash),totalMinusCash:delta(cash,total),impliedMinusClaims:delta(claims,implied),impliedMinusCash:delta(cash,implied)};
}
function vaultCashBridgePanel(rows){
    return panel('Cash and accounting differences','One observation per vault. totalAssets() is a contract getter, physical cash is the token balance, and LP claims are converted outstanding shares. The accounting-implied amount is not a redemption quote. Differences below are arithmetic diagnostics, not attributed liabilities, losses or withdrawal limits.',table(['Network / vault','Physical cash','LP claims','Cash minus claims','totalAssets()','Getter minus cash','Epoch implied assets','Evolving implied assets','Evolving minus claims','Evolving minus cash'],rows,r=>{const b=vaultCashAccountingBridge(r);return [vaultLink(r),...['cash','claims','cashMinusClaims','total','totalMinusCash','epoch','implied','impliedMinusClaims','impliedMinusCash'].map(k=>vaultAmount(b[k],r.asset_symbol,k.includes('Minus')))];}));
}
function liveVaultPanel(view='all'){
    const rows=liveVaultRows(filtered(data.vaults),vaultCoverageMode,view==='controls'||view==='capital'), historyVault=selectedHistoryVault(rows), basis=vaultBasisLabel(vaultCoverageMode), coverage=r=>{const x=vaultRatioFor(r,vaultCoverageMode);return x!==null&&x>=0?x:null;}, net=r=>vaultNetFor(r,vaultCoverageMode), amount=(r,k)=>vaultAmount(r.live?.[k],r.asset_symbol);
    const ratio=(x,cashBasis=false)=>num(x)===null||x<0?'Unknown':cashBasis?pct(x):colored(pct(x),x-100);
    const observed=r=>r.group?esc(r.group.source)+' · '+esc(r.group.block)+'<br>'+esc(dt(r.group.utc))+(Date.now()-Date.parse(r.group.utc)>PUBLISHED_VAULT_MAX_AGE_MS?'<br><small>Stale reading</small>':'')+(r.browserError&&r.group.source!=='Direct RPC'?'<br><small>RPC refresh incomplete; published reading retained</small>':''):r.browserError?esc(r.browserError):'Unavailable';
    const groups=[...new Set(rows.map(r=>r.chain))].map(c=>({chain:c,rows:rows.filter(r=>r.chain===c)}));
    if(groups.length>1)groups.push({chain:'Selected chain sum',rows});
    const readings=()=>panel('Vault health','Evolving = 100 × (1 − current accumulated PnL per token / reward-inclusive value per token). Cash / LP claims compares physical collateral with current redemption claims. Cash / capital compares physical collateral with the validated reward-inclusive basis. Epoch = contract collateralizationP. Accounting OC is not cash or full mark-to-market solvency.',
        `<p class="sub" role="status">${liveVaultBusy?'Reading contracts; latest published values remain visible.':'Latest published contract readings load immediately.'} ${local?'Local file; use manual RPC refresh for newer readings.':autoRefresh?'Direct RPC refresh every 3 minutes while this page is visible; hourly snapshots update when published.':'Automatic snapshot updates paused.'} USD values use published collateral prices (${esc(dt(data.observed_at))}).</p>`+
        vaultCoverageTabs('vault-coverage',vaultCoverageMode)+`<p class="sub"><strong>Selected basis: ${esc(basis)} coverage.</strong> ${vaultCashMode(vaultCoverageMode)?'Cash coverage is not accounting collateralization or a redemption haircut. Negative cash differences remain visible.':'Accounting coverage is not a guarantee of immediately available cash.'}</p>`+vaultSummaryCards(rows,vaultCoverageMode)+
        vaultYieldControls(rows)+table(['Network / vault',basis+' coverage','Historical APY',vaultCoverageMode==='current'?'LP claims':'Capital basis',(vaultCashMode(vaultCoverageMode)?'Cash minus '+(vaultCoverageMode==='current'?'LP claims':'capital'):basis+' OC / UC'),'Collateral balance','Coverage flags','Source / block'],rows,r=>[vaultLink(r),ratio(coverage(r),vaultCashMode(vaultCoverageMode)),vaultYieldCell(r),vaultCapitalFor(r,vaultCoverageMode)===null?'—':vaultAmount(rawVaultCapital(r,vaultCoverageMode),r.asset_symbol),net(r)===null?'—':`<span class="metric-change${vaultCashMode(vaultCoverageMode)?'':tone(net(r))}">${vaultAmount(rawVaultNet(r,vaultCoverageMode),r.asset_symbol,true)}</span>`,amount(r,'cash'),vaultCashSignalCell(r),observed(r)])+`<details class="holdings-detail"><summary>Share conversion and coverage comparison</summary><p class="sub">Assets per share is the observed convertToAssets quote, not an executable withdrawal. LP claims are not original deposits. All four ratios use the same observation; unavailable inputs remain unknown.</p>${table(['Network / vault','Assets per share','LP redemption claims','Evolving coverage','Epoch coverage','Cash / LP claims','Cash / capital'],rows,r=>[vaultLink(r),amount(r,'share'),amount(r,'claims'),ratio(vaultRatioFor(r,'evolving')),ratio(vaultRatioFor(r,'epoch')),ratio(vaultRatioFor(r,'current'),true),ratio(vaultRatioFor(r,'capital'),true)])}</details>`+`<details class="holdings-detail"><summary>Redemption quote comparison</summary><p class="sub">One whole share, same observed block. Preview and conversion are estimates, not withdrawal eligibility or a guarantee of available funds. Different quotes may reflect contract rules; unavailable preview is not zero.</p>${table(['Network / vault','Conversion / share','Preview / share','Quote comparison','Source / block'],rows,r=>{const q=validatedVaultRedemption(r.live?.redemption,r.live?.share),preview=q?.preview_raw!=null?liveVaultUnits(BigInt(q.preview_raw),q.asset_decimals):null;return [vaultLink(r),amount(r,'share'),vaultAmount(preview,r.asset_symbol),esc(({match:'Equal quotes',different:'Different quotes',unavailable:'Quote unavailable'})[q?.status]||'Not observed'),observed(r)];})}</details>`+vaultPriceDetails(rows));
    const accountingPanel=()=>panel('Vault accounting reconciliation','Reward-inclusive capital and evolving PnL are shown only when the on-chain share-price and epoch-ratio identities match. The evolving accumulator is not a fresh mark of all open positions. Cash remains a separate observation.',table(['Network / vault','Cash / LP claims coverage','Cash / capital coverage','Epoch coverage','Evolving coverage','Capital basis','Epoch reduction','Epoch net OC / UC','Evolving net OC / UC','Evolving implied assets minus cash','Formula check'],rows,r=>{const q=r.accounting||{},f=k=>num(q[k])===null?'—':vaultAmount(q[k],r.asset_symbol);return [vaultLink(r),ratio(r.cashRatio,true),ratio(vaultCashCapitalRatio(r),true),ratio(r.collateralization_pct),ratio(r.evolvingRatio??null),f('capital_basis_units'),f('epoch_accounted_reduction_units'),f('epoch_net_units'),f('evolving_net_units'),f('evolving_minus_cash_units'),esc(({formula_matched:'Matched',formula_mismatch:'Mismatch',missing_inputs:'Missing inputs'})[q.status]||'New Monitor reading required')];})+`<details class="holdings-detail"><summary>Raw contract accounting readings</summary>${table(['Network / vault','Getter','Raw ABI value'],rows.flatMap(r=>Object.entries(r.accounting?.raw||{}).map(([k,v])=>({r,k,v}))),x=>[esc(chain(x.r.chain)+' · '+x.r.vault),esc(x.k),esc(x.v??'—')])}<p class="sub">Signed accumulators and liability fields are retained with their ABI signs; raw values are not automatically treated as available collateral.</p></details>`);
    const aggregate=()=>panel(basis+' aggregate coverage','Cash / LP claims is claim-weighted; cash / capital uses only validated capital. Evolving accounting uses validated reward-inclusive capital. Epoch uses validated capital only; the directly read epoch percentage remains visible when capital is unavailable. Missing inputs suppress totals; USD marks are published.',table(['Chain','Vaults read','Balance · USD',vaultCoverageMode==='current'?'LP claims · USD':'Capital basis · USD',basis+' coverage','Surplus · USD','Shortfall · USD'],groups,g=>{const t=liveVaultTotals(g.rows), total=f=>sum(...g.rows.map(r=>net(r)===null||r.price===null?null:f(net(r))*r.price));return [esc(chain(g.chain)),g.rows.filter(r=>coverage(r)!==null).length+' / '+g.rows.length,usd(t.cash),usd(sum(...g.rows.map(r=>vaultCapitalFor(r,vaultCoverageMode)===null||r.price===null?null:vaultCapitalFor(r,vaultCoverageMode)*r.price))),ratio(vaultCoverageMode==='evolving'?t.evolving:vaultCoverageMode==='epoch'?t.contract:vaultCoverageMode==='capital'?t.capitalRatio:t.cashRatio,vaultCashMode(vaultCoverageMode)),usd(total(x=>Math.max(0,x))),usd(total(x=>Math.max(0,-x)))];}));
    const byVault=()=>panel(basis+' coverage by vault','Selected coverage basis at the latest observed block.',collateralBars(rows.map(r=>({...r,collateralization_pct:coverage(r)}))));
    const historyPanel=()=>panel('Coverage history','Daily or hourly retained observations. The four coverage definitions use linear axes. Cash / capital uses only pinned native cash and validated reward-inclusive capital from Monitor v0.7.398 or later; earlier observations may be recovered from retained snapshots. Missing capital is not estimated from LP claims. Cash / capital history excludes browser-only refreshes. Zoomed axes show small changes; their ranges may differ. The dashed line marks 100% when visible.',selector('vaultCoveragePeriod',[['24h','24 hours · hourly'],['7d','7 days · hourly'],['30d','30 days · daily'],['365d','1 year · daily']],vaultCoveragePeriod)+selector('vaultCoverageAxis',[['focus','Zoom to observations'],['full','From zero']],vaultCoverageAxis)+selector('vaultHistoryChoice',rows.map(r=>[r.chain+'/'+r.contract,chain(r.chain)+' · '+r.vault]),historyVault?historyVault.chain+'/'+historyVault.contract:'')+(historyVault?vaultCoverageComparisonPanel(historyVault,vaultCoveragePeriod)+chartGroup(...['evolving','current','capital','epoch'].map((m,i)=>chart(['Evolving coverage history','Cash / LP claims coverage history','Cash / capital coverage history','Epoch coverage history'][i]+' · '+chain(historyVault.chain)+' / '+historyVault.vault,currentCoverageSeries(historyVault,vaultCoveragePeriod,m),'value',pct,vaultCoverageAxis==='full'?'linear':'coverage-focus',['24h','7d'].includes(vaultCoveragePeriod)?3600000:86400000)))+vaultPairedCashCoveragePanel(historyVault,vaultCoveragePeriod):'<p class="empty">No vault observations available.</p>'));
    const controls=()=>panel('Mint & burn controls','Read at the same pinned block as the balances.',table(['Vault','Assets/share','Mint limit','Loss-burn','Contract'],rows,r=>[vaultLink(r),amount(r,'share'),pct(r.live?.mint),pct(r.live?.burn),link(r.contract)]));
    const surplus=()=>panel(basis+(vaultCashMode(vaultCoverageMode)?' cash excess / deficit':' collateral surplus / shortfall'),'Cash / LP claims uses redemption claims; cash / capital and evolving use validated reward-inclusive capital; epoch uses validated capital only; missing capital leaves monetary amounts unavailable. Accounting OC is not confirmed recoverable assets.',table(['Vault','Surplus','Shortfall','Surplus · USD','Shortfall · USD'],rows,r=>{const n=net(r),o=n===null?null:Math.max(0,n),u=n===null?null:Math.max(0,-n);return [vaultLink(r),o===null?'Unknown':fmt(o,6)+' '+esc(r.asset_symbol),u===null?'Unknown':fmt(u,6)+' '+esc(r.asset_symbol),usd(o===null||r.price===null?null:o*r.price),usd(u===null||r.price===null?null:u*r.price)];}));
    if(view==='overview')return readings()+`<p class="sub"><a href="#vaults/locks">Withdrawal timing &amp; pending requests →</a> · <a href="#vaults/accounting">Coverage reconciliation →</a></p>`+researchDetails('vault/coverage-bars','Coverage by vault · chart',byVault)+vaultCapitalHistoryPanel(healthVaults(filtered(data.vaults)));
    if(view==='accounting')return vaultCoverageTabs('vault-coverage',vaultCoverageMode)+aggregate()+surplus()+accountingPanel()+vaultCashBridgePanel(rows);
    if(view==='capital')return vaultCapitalHistoryPanel(filtered(data.vaults),true)+vaultStakeBlocks(rows);
    if(view==='history')return historyPanel()+observedEpochHistoryPanel();
    if(view==='controls')return controls();
    return readings()+aggregate()+byVault()+accountingPanel()+historyPanel()+controls()+surplus()+vaultEpochPanel(rows);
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
    const rows=healthVaults(filtered(data.vaults)).filter(v=>addressKey(v.contract)&&addressKey(v.asset)),key=v=>v.chain+'/'+addressKey(v.contract)+'/'+addressKey(v.asset),selected=rows.find(v=>key(v)===vaultShareChoice)||rows[0];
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
    const primary=['overview','performance','locks','history','accounting'];
    const primaryTabs=vaultViews.filter(([key])=>primary.includes(key)).map(([key,label])=>[key,key==='overview'?'Health':label]);
    const specialist=vaultViews.filter(([key])=>!primary.includes(key));
    const links=specialist.map(([key,label])=>`<a href="#vaults/${esc(key)}"${view===key?' aria-current="page"':''}>${esc(label)}</a>`).join(' · ');
    const heading=head('Vault health','Current collateral coverage, performance, rewards and historical accounting.')+sectionTabs('vault-view',view,primaryTabs)+`<p class="sub">More vault analysis: ${links} · <a href="#trading/settlements">Settlement P&amp;L</a></p>`+chooseChain()+sunsetVaultNote();
    if(view==='capital')return heading+liveVaultPanel('capital');
    if(view==='accounting')return heading+vaultOCFundingPanel()+liveVaultPanel('accounting')+selector('vaultHistoryChoice',healthVaults(filtered(data.vaults)).map(r=>[r.chain+'/'+r.contract,chain(r.chain)+' · '+r.vault]),(()=>{const v=selectedHistoryVault(healthVaults(filtered(data.vaults)));return v?v.chain+'/'+v.contract:'';})())+vaultOCMonitoringPanel();
    if(view==='performance')return heading+vaultYieldPanel()+vaultShareHistoryPanel();
    if(view==='rewards')return heading+rewardPanel();
    if(view==='locks')return heading+vaultWithdrawalTimingPanel(liveVaultRows(filtered(data.vaults),'withdrawals'))+`<p class="sub"><a href="#vaults/governance">Governance-scheduled capital removals →</a></p>`;
    if(view==='governance')return heading+pendingVaultRemovalPanel()+vaultTimelockPanel()+`<p class="sub"><a href="#timelocks">Scheduled governance operations →</a></p>`;
    if(view==='mint')return heading+liveVaultPanel('controls')+researchDetails('vault/delisting','GNS recapitalization stress',()=>vaultDelistingRisk())+`<p class="sub"><a href="#history/mint">Vault-attributed mint and burn event history →</a></p>`;
    if(view==='history')return heading+`<p class="sub">Published snapshot ${esc(dt(data.observed_at))}. Historical share returns and contract accounting may reflect epoch updates. <a href="#history">Full event history →</a></p>`+liveVaultPanel('history');
    return heading+liveVaultPanel('overview');
}
