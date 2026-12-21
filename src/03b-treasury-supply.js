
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
    if(core.includes('base')&&!directory.some(r=>r.chain==='base'&&addressKey(r.address)===provisionalTreasuryAddress))directory.push({chain:'base',role:liquidityWalletConfirmed()?'Protocol-owned liquidity wallet':'Protocol Treasury',address:provisionalTreasuryAddress,status:liquidityWalletLabel()});
    const tokens=rows.flatMap(r=>arr(r.tokens).map(t=>({...t,chain:r.chain,address:r.address,block:r.block})));
    const valued=tokens.filter(t=>num(t.usd)!==null), subtotal=valued.length?valued.reduce((n,t)=>n+Number(t.usd),0):null;
    return panel('Treasury accounts','DAO treasury and confirmed operating wallet.',
      kpis(kpi('DAO treasury · ERC-20',usd(s().wallet_erc20_usd),'Configured wallets across chains'),kpi('Operating wallet · known ERC-20',usd(subtotal),valued.length+'/'+tokens.length+' token reads valued'))+
      '<p class="sub">Operating wallet: '+addressLink('arbitrum',address,address)+' · Arbitrum role confirmed; MegaETH USDm attributed to protocol. DAO treasury (Arbitrum): '+(treasuryAddress('arbitrum')?addressLink('arbitrum',treasuryAddress('arbitrum'),treasuryAddress('arbitrum')):'—')+'</p>'+
      bars(filtered(tokens).map(t=>[chain(t.chain)+' · '+displayTokenSymbol(t.symbol||'Token')+' · '+(num(t.amount)===null?'—':compactAmountLabel(Number(t.amount)))+' units',t.usd]),usd)+
      '<p class="sub">Portfolio: '+link('https://debank.com/profile/'+address,'Operating wallet')+' · '+link('https://debank.com/profile/0xc07eed650ab255190ca9766162cfb47cfdf72f3a','DAO treasury')+'</p>'+
      '<details class="holdings-detail"><summary>Wallet addresses by network</summary>'+table(['Account','Network','Wallet address','Ownership'],directory,r=>[esc(r.role),esc(chain(r.chain)),r.address?addressLink(r.chain,r.address,r.address):'—',esc(r.status)])+'</details>'+
      (!rows.some(r=>r.collected)?'<p class="sub">Requires a new Monitor snapshot. No balances assumed.</p>':table(['Network','Token','Units','USD','Block'],filtered(tokens),r=>[esc(chain(r.chain)),assetContractCell(r.chain,r.token,r.symbol||r.token)+(maintainerOwnedUsdm(r.chain,r.token,r.address)?' <span class="sub">Protocol</span> '+info(usdmAttribution):''),vaultAmount(r.amount),usd(r.usd),fmt(r.block,0)]))+
      table(['Network','Native units (unpriced)','Collection'],filtered(rows),r=>[esc(chain(r.chain)),vaultAmount(r.native_balance),esc(r.collected?'Observed':'Not collected')])+
      '<p class="sub">Known token balances. Excludes unpriced native assets and unidentified DeFi positions. Arbitrum role and MegaETH USDm attribution confirmed by maintainer; other network roles unverified.</p>');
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
    return panel('Wallet swaps & exchange evidence','All retained supported-token wallet exchange candidates for the selected dates and network; verified swaps are separate from liquidity actions and unverified candidates. Native transfers and unsupported routes may be missing.', '<span class="flow-preserve-links"></span>'+`<p class="sub">${verified.length} verified wallet swaps · ${rows.length-verified.length} other exchange / liquidity candidates. Verified asset conversions are excluded from external totals. Unresolved supported exchange candidates are separately reported.</p>`+(rows.length?table(['date','Network / wallet','Sent','Received','Classification','Venue','Transaction'],rows,r=>[esc(r.day),esc(chain(r.chain))+' · '+addressLink(r.chain,r.wallet),legs(r,r.outgoing),legs(r,r.incoming),esc(r.exchangeStatus),esc(r.venue),txLink(r.chain,r.transaction)]):'<p class="sub">No supported exchange evidence retained for this selection. Not proof of zero swaps.</p>'));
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
    return kpis(card('Buy','Average entry price'),card('Sell','Average exit price'))+(details.length?table(['Network','Counter asset','Side','GNS','Counter amount','Average price / GNS','Trades'],details,r=>[esc(chain(r.chain)),assetContractCell(r.chain,r.token,displayTokenSymbol(r.symbol)),esc(r.side),vaultAmount(signedWalletRawUnits(r.gns,18)),vaultAmount(signedWalletRawUnits(r.counter,36)),esc(protocolGnsExecutionRate(r.counter,r.gns)),fmt(r.count,0)]):'')+'<p class="sub">Volume-weighted observed execution rates in counter-token units; not USD marks or inventory cost basis.'+(h.missing.Buy+h.missing.Sell?' '+(h.missing.Buy+h.missing.Sell)+' trades lack usable counter-token evidence.':'')+'</p>';
}
// Use only the publisher's retained same-day quote-token marks. Conflicts stay
// unavailable across overlapping recent and monthly archives; no live-price fallback.
function protocolGnsDayMarks(rows,marks=new Map()){
    for(const r of arr(rows)){
        const token=addressKey(r.token),price=typeof r.price_usd==='number'||typeof r.price_usd==='string'&&r.price_usd.trim()?num(r.price_usd):null;
        if(activityDay(r.day)===null||!token||!walletKnownToken({chain:r.chain,token})||price===null||price<=0)continue;
        const key=JSON.stringify([r.day,r.chain,token]);
        if(marks.has(key)&&marks.get(key)!==price)marks.set(key,null);else marks.set(key,price);
    }
    return marks;
}
function protocolGnsMarkedFlows(trades,marks){
    const unique=protocolGnsUniqueTrades(trades),out={Buy:{count:0,priced:0,usd:0},Sell:{count:0,priced:0,usd:0},excluded:unique.excluded};
    for(const r of unique.rows){
        const side=out[r.side],token=addressKey(r.counter?.token),raw=protocolGnsTradeRaw(r.counter?.units,36);
        side.count++;
        if(!token||!walletKnownToken({chain:r.chain,token})||raw===null||raw<=0n)continue;
        const mark=marks?.get(JSON.stringify([r.day,r.chain,token]));
        if(!Number.isFinite(mark)||mark<=0)continue;
        const v=Number(signedWalletRawUnits(raw,36))*mark;
        if(!Number.isFinite(v)||v<=0||!Number.isFinite(side.usd+v))continue;
        side.usd+=v;side.priced++;
    }
    return out;
}
function protocolGnsMarkedFlowPanel(trades,marks){
    const h=protocolGnsMarkedFlows(trades,marks),help='Observed quote tokens paid or received, valued at retained same-day reference prices. Not execution-time USD amounts, revenue, realized profit or cost basis. Missing and conflicting marks are excluded; no current-price fallback.';
    const item=(side,label)=>kpi(label,side.priced?usd(side.usd):'—',side.priced+' / '+side.count+' trades priced'+(side.priced<side.count?' · partial':' · day marks'),help);
    return kpis(item(h.Buy,'GNS purchase cost'),item(h.Sell,'GNS sale proceeds'));
}
const protocolGnsAmount=raw=>(raw<0n?'−':'')+exactVaultAmount(raw<0n?-raw:raw,18);
function protocolGnsTradeHistoryPanel(trades,showDaily=false){
    const h=protocolGnsTradeHistory(trades);if(!h.count)return h.excluded?callout('No unambiguous dated trades available for totals. '+h.excluded+' records excluded.') : '';
    const points=h.rows.map(r=>({day:r.day,net:Number(r.net)/1e18,cumulative:Number(r.cumulative)/1e18,bought:Number(r.bought)/1e18,sold:Number(r.sold)/1e18}));
    return kpis(tokenKpi('Observed GNS bought',signedWalletRawUnits(h.bought,18)),tokenKpi('Observed GNS sold',signedWalletRawUnits(h.sold,18)),tokenKpi('Net GNS acquired',signedWalletRawUnits(h.net,18)),kpi('Verified trades',fmt(h.count,0)))+protocolGnsExecutionRatePanel(trades)+
        '<p class="sub">Selected archive and network only · '+esc(h.rows[0].day)+' to '+esc(h.rows.at(-1).day)+'. Totals cover observed trades, not complete protocol activity. Missing dates are not zero.'+(h.excluded?' '+h.excluded+' ambiguous or invalid records excluded from totals.':'')+'</p>'+
        chart('Cumulative observed net GNS acquired',points,'cumulative',fmt)+(showDaily?chartGroup(chart('Observed daily GNS bought',points,'bought',fmt),chart('Observed daily GNS sold',points,'sold',fmt)):'')+
        '<details class="holdings-detail"><summary>Daily trade totals</summary>'+table(['date','GNS bought','GNS sold','Net GNS','Trades'],h.rows.slice().reverse(),r=>[esc(r.day),vaultAmount(signedWalletRawUnits(r.bought,18)),vaultAmount(signedWalletRawUnits(r.sold,18)),vaultAmount(signedWalletRawUnits(r.net,18)),fmt(r.count,0)])+'</details>';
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
    return '<div class="wallet-gns-flow"><h3>GNS trading flows '+info(noteText)+'</h3>'+(h.count?(showTotals?kpis(tokenKpi('GNS bought',signedWalletRawUnits(h.bought,18)),tokenKpi('GNS sold',signedWalletRawUnits(h.sold,18)),tokenKpi('Net GNS acquired',signedWalletRawUnits(h.bought-h.sold,18)),kpi('Verified trades',fmt(h.count,0))):'')+table([periodLabel,'Chain / wallet','Counter asset','GNS in · buys','GNS out · sells','Counter in · sales','Counter out · buys','Net counter flow','Trades'],h.rows,r=>[esc(r.day),esc(chain(r.chain))+' · '+addressLink(r.chain,r.wallet),assetContractCell(r.chain,r.token,displayTokenSymbol(r.symbol)),amount(r.gnsIn,18),amount(r.gnsOut,18),amount(r.counterIn,36),amount(r.counterOut,36),amount(r.counterIn-r.counterOut,36),fmt(r.count,0)]):'<p class="empty">No verified GNS trading flows in this selection. Missing evidence is not zero activity.</p>')+(h.excluded?'<p class="sub">'+h.excluded+' ambiguous, invalid or unrecognized-counter-token records excluded.</p>':'')+'<p class="sub">Asset conversions are shown separately from operational wallet flows; do not add these totals twice.</p></div>';
}
// Called with the same archive, chain and date selection as the wallet ledger.
function protocolGnsTradesPanel(candidates,mode,periodLabel){
    const trades=protocolGnsTrades(candidates);
    const verified=new Set(trades.map(r=>r.chain+'/'+r.transaction+'/'+r.wallet));
    const unmatched=candidates.filter(r=>!verified.has(r.chain+'/'+r.transaction+'/'+r.wallet)&&r.incoming?.length===1&&r.outgoing?.length===1&&[r.incoming[0],r.outgoing[0]].every(t=>walletKnownToken({chain:r.chain,token:t.token}))&&[r.incoming[0],r.outgoing[0]].some(t=>walletKnownToken({chain:r.chain,token:t.token})==='GNS'));
    const pending=unmatched.length?'<details class="holdings-detail"><summary>Unverified GNS exchange candidates ('+unmatched.length+')</summary><p class="sub">Matching observed token legs only; not counted as verified trades.</p>'+table(['Date','Network','Sent','Received','Transaction'],unmatched,r=>[esc(r.day),esc(chain(r.chain)),vaultAmount(r.outgoing[0].units,walletKnownToken({chain:r.chain,token:r.outgoing[0].token})),vaultAmount(r.incoming[0].units,walletKnownToken({chain:r.chain,token:r.incoming[0].token})),txLink(r.chain,r.transaction)])+'</details>':'';
    const scope='<p class="sub">Archive: '+esc(dailyGovernance?.archive_month||'Recent retained observations')+' · '+esc(dailyGovernanceMessage||'')+'</p>';
    return panel('Protocol GNS buys & sells','Observed receipt-matched pool or router exchanges by configured DAO treasuries or the tracked operating wallet (attribution outside Arbitrum unverified). Partial evidence; excludes transfers, mint/burn, liquidity events and unsupported routes.',scope+(trades.length?protocolGnsTradeHistoryPanel(trades)+'<details class="holdings-detail"><summary>Verified trade transactions ('+trades.length+')</summary>'+table(['Date','Network / wallet','Side','GNS','Counter-token amount','Counter-token / GNS','Venue','Transaction'],trades,r=>[esc(r.day),esc(chain(r.chain))+' · '+addressLink(r.chain,r.wallet),esc(r.side),vaultAmount(r.gns),vaultAmount(r.counter.units)+' '+assetContractCell(r.chain,r.counter.token,walletKnownToken({chain:r.chain,token:r.counter.token})||undefined),fmt(Number(r.counter.units)/Number(r.gns),8),esc(r.venue),txLink(r.chain,r.transaction)])+'</details>':'<p class="empty">No verified GNS buys or sells in the loaded evidence. This does not establish zero trading activity.</p>')+pending+walletGnsCashFlowPanel(candidates,mode,periodLabel,false));
}
// All-history is explicitly loaded on the Swaps route only; do not inflate normal page payloads.
let swapHistoryArchive=null,swapHistoryBusy=false,swapHistoryMessage='',swapHistoryMode='recent',swapHistoryPage='1',swapHistoryFilter='all',swapHistoryRequest=0;
// Keep the narrow swap archive separate: operational reports require the full event ledger.
let swapRecentArchive=null,swapRecentMonth='recent',swapRecentMonths=[],swapRecentMessage='',swapRecentRequest=0;
const swapArchiveFields=['daily','wallet_exchange_candidates'];
const swapArchiveMonths=v=>[...new Set(arr(v.archive_months).filter(m=>typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m)))].sort();
function swapArchiveProjection(v,month){
    if(v.schema!==1||!Array.isArray(v.daily)||!Array.isArray(v.wallet_exchange_candidates)||month&&v.archive_month!==month)throw Error('Invalid swap archive');
    return {archive_month:month||null,daily:v.daily,wallet_exchange_candidates:v.wallet_exchange_candidates};
}
async function loadRecentSwapArchive(background=false,inspectOnly=false,useCache=true){
    if(local)return false;
    const request=++swapRecentRequest,generation=sourceGeneration,selected=swapRecentMonth;
    const active=()=>request===swapRecentRequest&&generation===sourceGeneration&&!local;
    const before=swapRecentArchive,beforeMessage=swapRecentMessage,beforeMonths=swapRecentMonths;
    try{
        const recent=await readGovernanceArchive('governance_daily.json',useCache,swapArchiveFields),months=swapArchiveMonths(recent);
        const chosen=months.includes(selected)?selected:'recent';
        const v=chosen==='recent'?swapArchiveProjection(recent):swapArchiveProjection(await readGovernanceArchive('governance-'+chosen+'.json',useCache,swapArchiveFields),chosen);
        if(!active())return false;
        const changed=JSON.stringify(before)!==JSON.stringify(v)||JSON.stringify(beforeMonths)!==JSON.stringify(months)||!!beforeMessage||chosen!==selected;
        if(inspectOnly||background&&!autoRefresh)return changed;
        swapRecentArchive=v;swapRecentMonths=months;swapRecentMonth=chosen;swapRecentMessage='';
    }catch{
        if(!active()||inspectOnly||background&&!autoRefresh)return false;
        swapRecentMessage=before?'Previous swap archive retained; requested load failed.':'Swap archive unavailable; retry with Refresh.';
        swapRecentMonth=before?.archive_month||'recent';
    }
    const changed=JSON.stringify(before)!==JSON.stringify(swapRecentArchive)||JSON.stringify(beforeMonths)!==JSON.stringify(swapRecentMonths)||beforeMessage!==swapRecentMessage||selected!==swapRecentMonth;
    if(changed&&!background&&data&&currentRoute()==='treasury'&&treasuryView==='swaps'&&swapHistoryMode==='recent')render();
    return changed;
}
function recentSwapReport(){return swapRecentArchive??dailyGovernance;}
function mergeSwapArchiveCandidates(reports){return reports.flatMap(r=>arr(r?.wallet_exchange_candidates));}
async function loadSwapHistory(){
    const request=++swapHistoryRequest;swapHistoryBusy=true;swapHistoryMessage='';
    if(data&&currentRoute()==='treasury'&&treasuryView==='swaps')render();
    try{
        const read=async(file,month)=>{const v=await readGovernanceArchive(file,true,['daily','wallet_exchange_candidates']);if(v.schema!==1||!Array.isArray(v.wallet_exchange_candidates)||month&&v.archive_month!==month)throw Error('Invalid swap archive');return v;};
        await readPublicationManifest();const recent=await read('governance_daily.json'),months=[...new Set(arr(recent.archive_months).filter(m=>typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m)))].sort();
        const reports=[{wallet_exchange_candidates:recent.wallet_exchange_candidates}],loaded=[],missing=[],marks=protocolGnsDayMarks(recent.daily);
        for(const m of months){if(request!==swapHistoryRequest)return;try{const monthly=await read('governance-'+m+'.json',m);reports.push({wallet_exchange_candidates:monthly.wallet_exchange_candidates});protocolGnsDayMarks(monthly.daily,marks);loaded.push(m);}catch{missing.push(m);}}
        if(request!==swapHistoryRequest)return;
        swapHistoryArchive={candidates:mergeSwapArchiveCandidates(reports),marks,loaded,missing,observedAt:new Date().toISOString()};
    }catch{if(request===swapHistoryRequest)swapHistoryMessage='All-history load failed; previous history retained if available.';}
    finally{if(request===swapHistoryRequest){swapHistoryBusy=false;if(data&&currentRoute()==='treasury'&&treasuryView==='swaps')render();}}
}
function treasurySwapSide(r){const token=addressKey(arr(data?.chains).find(c=>c.chain===r.chain)?.token);if(!token)return null;const buy=arr(r.incoming).some(t=>addressKey(t.token)===token),sell=arr(r.outgoing).some(t=>addressKey(t.token)===token);return buy===sell?null:buy?'Buy':'Sell';}
function treasurySwapSelection(candidates,filter='all',page='1'){
    const rows=supportedWalletExchanges(candidates),shown=rows.filter(r=>filter==='all'||filter==='verified'&&r.verified||filter==='candidate'&&!r.verified||['Buy','Sell'].includes(filter)&&r.verified&&treasurySwapSide(r)===filter),pages=Math.max(1,Math.ceil(shown.length/100)),current=Math.max(1,Math.min(pages,Math.trunc(Number(page))||1));
    return {rows,shown,items:shown.slice((current-1)*100,current*100),pages,current};
}
// Observed buy prices: weight by acquired GNS, and keep native quote contracts separate.
function protocolGnsBuyPricePeriods(trades,marks,observed=data?.observed_at){
    const end=activityDay(String(observed||'').slice(0,10)),unique=protocolGnsUniqueTrades(trades),buys=unique.rows.filter(r=>r.side==='Buy'&&(end===null||activityDay(r.day)<=end));
    const summarize=(label,items)=>{
        let gns=0n,pricedGns=0n,cost=0,priced=0,min=null,max=null;const native=new Map();
        for(const r of items){
            gns+=r.gnsRaw;
            const token=addressKey(r.counter?.token),symbol=walletKnownToken({chain:r.chain,token}),raw=protocolGnsTradeRaw(r.counter?.units,36);
            if(!token||!symbol||raw===null||raw<=0n)continue;
            const key=JSON.stringify([r.chain,token]),g=native.get(key)||{chain:r.chain,token,symbol,gns:0n,counter:0n,count:0,low:null,high:null};
            const rate={counter:raw,gns:r.gnsRaw};
            if(!g.low||raw*g.low.gns<g.low.counter*r.gnsRaw)g.low=rate;
            if(!g.high||raw*g.high.gns>g.high.counter*r.gnsRaw)g.high=rate;
            g.gns+=r.gnsRaw;g.counter+=raw;g.count++;native.set(key,g);
            const mark=marks?.get(JSON.stringify([r.day,r.chain,token])),value=Number(signedWalletRawUnits(raw,36))*mark,price=value/(Number(r.gnsRaw)/1e18);
            if(!Number.isFinite(mark)||mark<=0||!Number.isFinite(value)||value<=0||!Number.isFinite(price)||price<=0||!Number.isFinite(cost+value))continue;
            cost+=value;pricedGns+=r.gnsRaw;priced++;min=min===null?price:Math.min(min,price);max=max===null?price:Math.max(max,price);
        }
        return {label,count:items.length,gns,pricedGns,priced,cost:priced?cost:null,average:priced?cost/(Number(pricedGns)/1e18):null,min,max,native:[...native.values()]};
    };
    const periods=[['Day',1],['Week',7],['Month',30],['All loaded',null]].map(([label,days])=>summarize(label,days===null?buys:end===null?[]:buys.filter(r=>activityDay(r.day)>=end-(days-1)*86400000)));
    const grouped=key=>{const groups=new Map();for(const r of buys){const day=key(r.day);if(!groups.has(day))groups.set(day,[]);groups.get(day).push(r);}return [...groups].sort(([a],[b])=>a.localeCompare(b)).map(([day,items])=>({...summarize(day,items),day}));};
    const daily=grouped(day=>day),weekly=grouped(day=>{const d=new Date(activityDay(day));d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10);}),monthly=grouped(day=>day.slice(0,7));
    return {periods,daily,weekly,monthly,excluded:unique.excluded};
}
function protocolGnsBuyPricePanel(trades,marks){
    const h=protocolGnsBuyPricePeriods(trades,marks),price=v=>v===null?'—':'$'+fmt(v,6),range=r=>r.min===null?'—':price(r.min)+' – '+price(r.max),coverage=r=>fmt(r.priced,0)+' / '+fmt(r.count,0)+(r.priced<r.count?' · partial':''),cells=r=>[esc(r.label),protocolGnsAmount(r.gns),r.priced?protocolGnsAmount(r.pricedGns):'—',usd(r.cost),price(r.average),range(r),coverage(r)];
    const columns=['Period','GNS bought','GNS priced','Marked cost','Weighted average / GNS','Min – max / GNS','Buys priced'];
    const native=h.periods.flatMap(r=>r.native.map(g=>({...g,label:r.label})));
    return panel('GNS purchase price ranges','Day = snapshot date; week = last 7 calendar dates; month = last 30 calendar dates, including snapshot date. All = loaded, selected archive only.',table(columns,h.periods,cells)+
        '<p class="sub">USD estimates weight by the acquired GNS of priced buys only, using retained same-day quote prices. Range = minimum and maximum individual buy price, not market high/low. No observed buy or missing price is not zero. Separate fees excluded. '+h.excluded+' ambiguous or invalid trade records excluded (both sides).</p>'+
        researchDetails('treasury/native-buy-ranges','Actual execution ranges by quote token',()=>table(['Period','Network','Quote asset','GNS bought','Weighted average','Min – max','Buys'],native,r=>[esc(r.label),esc(chain(r.chain)),assetContractCell(r.chain,r.token,displayTokenSymbol(r.symbol)),protocolGnsAmount(r.gns),esc(protocolGnsExecutionRate(r.counter,r.gns)),esc(protocolGnsExecutionRate(r.low.counter,r.low.gns)+' – '+protocolGnsExecutionRate(r.high.counter,r.high.gns)),fmt(r.count,0)]))+
        researchDetails('treasury/daily-buy-ranges','Daily purchase prices',()=>chartGroup(chart('Daily weighted GNS purchase price',h.daily,r=>r.priced===r.count?r.average:null,price),chart('Daily minimum purchase price',h.daily,r=>r.priced===r.count?r.min:null,price),chart('Daily maximum purchase price',h.daily,r=>r.priced===r.count?r.max:null,price))+table(columns,h.daily.slice().reverse(),cells))+researchDetails('treasury/weekly-buy-ranges','Weekly purchase prices · Monday start',()=>table(columns,h.weekly.slice().reverse(),cells))+researchDetails('treasury/monthly-buy-ranges','Monthly purchase prices · calendar months',()=>table(columns,h.monthly.slice().reverse(),cells)));
}
// Per-day USD estimates only where every observed trade on that side is priced.
function protocolGnsDailyUsd(trades,marks){
    const unique=protocolGnsUniqueTrades(trades),groups=new Map();
    for(const r of unique.rows){if(!groups.has(r.day))groups.set(r.day,[]);groups.get(r.day).push(r);}
    return [...groups].sort(([a],[b])=>a.localeCompare(b)).map(([day,items])=>{
        const h=protocolGnsMarkedFlows(items,marks),complete=side=>side.count>0&&side.priced===side.count;
        return {day,buy:complete(h.Buy)?h.Buy.usd:null,sell:complete(h.Sell)?h.Sell.usd:null,buyCount:h.Buy.count,sellCount:h.Sell.count,buyPriced:h.Buy.priced,sellPriced:h.Sell.priced,buyPartial:h.Buy.priced?h.Buy.usd:null,sellPartial:h.Sell.priced?h.Sell.usd:null};
    });
}
// Observed acquisition expenditure, not lifetime cost basis. Price coverage is cumulative.
function protocolGnsCumulativeUsd(trades,marks){
    let buy=0,sell=0,buyCount=0,sellCount=0,buyPriced=0,sellPriced=0;
    return protocolGnsDailyUsd(trades,marks).map(r=>{
        buy+=r.buyPartial??0;sell+=r.sellPartial??0;buyCount+=r.buyCount;sellCount+=r.sellCount;buyPriced+=r.buyPriced;sellPriced+=r.sellPriced;
        return {day:r.day,buy:buyPriced?buy:null,sell:sellPriced?sell:null,buyCount,sellCount,buyPriced,sellPriced};
    });
}
function protocolGnsCumulativeUsdPanel(trades,marks){
    const rows=protocolGnsCumulativeUsd(trades,marks),last=rows.at(-1);
    if(!last)return '';
    return panel('Cumulative observed acquisition expenditure','Selected loaded swap archive, date and network only. Cumulative priced subsets, not lifetime costs, inventory cost basis or net protocol spending.',
        kpis(kpi('Observed purchase cost · priced subset',usd(last.buy),last.buyPriced+' / '+last.buyCount+' buys priced'),kpi('Observed sale proceeds · priced subset',usd(last.sell),last.sellPriced+' / '+last.sellCount+' sells priced'))+
        chartGroup(chart('Cumulative priced purchase expenditure',rows,'buy'),chart('Cumulative priced sale proceeds',rows,'sell'))+
        researchDetails('treasury/cumulative-swap-usd','Cumulative USD marks and price coverage',()=>table(['Date','Purchase cost','Buys priced','Sale proceeds','Sells priced'],rows.slice().reverse(),r=>[esc(r.day),usd(r.buy),r.buyPriced+' / '+r.buyCount,usd(r.sell),r.sellPriced+' / '+r.sellCount]))+
        '<p class="sub">Accumulation of observed priced trades only; missing trades and unknown prices are not included. Native GNS purchase and sale quantities remain available separately above.</p>');
}
function protocolGnsDailyUsdPanel(trades,marks){
    const rows=protocolGnsDailyUsd(trades,marks);
    return panel('Historical swap costs & proceeds','Verified observed swaps only. Quote assets valued at retained same-day USD marks, not execution-time prices. Unobserved days and unpriced sides remain unknown.',
        chartGroup(chart('Observed daily GNS purchase cost',rows,'buy'),chart('Observed daily GNS sale proceeds',rows,'sell'))+
        researchDetails('treasury/daily-swap-usd','Daily USD estimates & pricing coverage',()=>table(['Date','Purchase cost','Buys priced','Sale proceeds','Sells priced'],rows.slice().reverse(),r=>[esc(r.day),r.buy!==null?usd(r.buy):r.buyPartial!==null?usd(r.buyPartial)+' · partial':'—',fmt(r.buyPriced,0)+' / '+fmt(r.buyCount,0),r.sell!==null?usd(r.sell):r.sellPartial!==null?usd(r.sellPartial)+' · partial':'—',fmt(r.sellPriced,0)+' / '+fmt(r.sellCount,0)]))+
        '<p class="sub">Charts require all observed trades on the respective day and side to be priced. A priced subset is not total treasury expenditure, and sales are not protocol revenue.</p>');
}
function treasurySwapsPage(){
    const all=swapHistoryMode==='all',report=recentSwapReport(),archive=all?swapHistoryArchive:null;
    const source=all?archive?.candidates:report?.wallet_exchange_candidates;
    const controls=`<div class="wallet-movement-controls">${selector('swapHistoryMode',[['recent','Selected recent / monthly archive'],['all','All published history (on demand)']],swapHistoryMode)}${!all?selector('dailyMovementMonth',[['recent','Recent 90 calendar days'],...(swapRecentArchive?swapRecentMonths:dailyArchiveMonths).map(m=>[m,m])],swapRecentArchive?swapRecentMonth:report?.archive_month||'recent'):'<button type="button" id="swapHistoryLoad"'+(swapHistoryBusy?' disabled':'')+'>'+(swapHistoryBusy?'Loading history…':archive?'Reload history':'Load all published history')+'</button>'}<form id="walletMovementRange" class="wallet-date-range"><div class="filters"><label for="walletMovementFrom">From</label><input id="walletMovementFrom" type="date" value="${esc(dailyMovementFrom)}"></div><div class="filters"><label for="walletMovementTo">To</label><input id="walletMovementTo" type="date" value="${esc(dailyMovementTo)}"></div><div class="wallet-date-actions"><button type="submit">Apply</button><button type="button" id="walletMovementClear">Clear</button></div></form></div>`;
    const note=all?(archive?'Recent archive + '+archive.loaded.length+' published months loaded · '+esc(dt(archive.observedAt))+' · '+(archive.missing.length?'Missing months: '+esc(archive.missing.join(', ')):'All advertised months loaded')+'. Reload to include later publications.':'Load all available monthly archives explicitly; ordinary pages do not download them.'):('Selected archive: '+esc(report?.archive_month||'Recent retained observations'));
    const top=panel('Swaps','Protocol-wallet asset conversions only; not trader activity or operating expenditure.',controls+'<p class="sub">'+note+' Historical scan coverage is incomplete; not proof of all lifetime trades.</p>'+(swapHistoryMessage?callout(swapHistoryMessage):'')+(!all&&swapRecentMessage?callout(swapRecentMessage):''));
    if(!Array.isArray(source))return top+callout('No swap archive loaded for this selection.');
    const selected=filtered(source).filter(r=>activityDay(r.day)!==null&&(!dailyMovementFrom||r.day>=dailyMovementFrom)&&(!dailyMovementTo||r.day<=dailyMovementTo));
    const p=treasurySwapSelection(selected,swapHistoryFilter,swapHistoryPage),verified=p.rows.filter(r=>r.verified),trades=protocolGnsTrades(verified),marks=all?archive?.marks:protocolGnsDayMarks(report?.daily);
    const legs=(r,items)=>arr(items).map(t=>(t.units==null?esc(t.raw):vaultAmount(t.units))+' '+flowAssetCell({chain:r.chain,token:addressKey(t.token)})+(t.units==null?' (raw units)':'')).join('<br>')||'—';
    return top+panel('Protocol GNS buys & sells','Receipt-matched DAO / operating wallet exchanges. Amounts are observed execution legs, excluding separately paid fees. Other-network operating-wallet attribution remains unverified.', '<span class="flow-preserve-links"></span>'+(trades.length?protocolGnsMarkedFlowPanel(trades,marks)+protocolGnsTradeHistoryPanel(trades,true):callout('No verified GNS buys or sells in this selection. Missing evidence is not zero activity.'))+walletGnsCashFlowPanel(verified,'month','month',false))+(trades.length?protocolGnsBuyPricePanel(trades,marks)+protocolGnsDailyUsdPanel(trades,marks)+protocolGnsCumulativeUsdPanel(trades,marks):'')+
        panel('All wallet swaps','Verified conversions and separate unverified exchange / liquidity candidates. Spam and unsupported token contracts excluded.', '<span class="flow-preserve-links"></span>'+`<div class="wallet-movement-controls">${selector('swapHistoryFilter',[['all','All exchange evidence'],['verified','Verified swaps'],['Buy','GNS buys'],['Sell','GNS sells'],['candidate','Unverified / liquidity candidates']],swapHistoryFilter)}${selector('swapHistoryPage',Array.from({length:p.pages},(_,i)=>[String(i+1),'Page '+(i+1)+' / '+p.pages]),String(p.current))}</div><p class="sub">${verified.length} verified swaps · ${p.rows.length-verified.length} other candidates · ${p.shown.length} matching · Page ${p.current}/${p.pages}</p>`+(p.items.length?table(['date','Network / wallet','GNS side','Sent','Received','Counter units / GNS','Classification','Venue','Transaction'],p.items,r=>{const side=r.verified?treasurySwapSide(r):null,g=side==='Buy'?r.incoming[0]:r.outgoing[0],counter=side==='Buy'?r.outgoing[0]:r.incoming[0];return [esc(r.day),esc(chain(r.chain))+' · '+addressLink(r.chain,r.wallet),esc(side||'—'),legs(r,r.outgoing),legs(r,r.incoming),side&&num(g?.units)>0&&num(counter?.units)>0?fmt(Number(counter.units)/Number(g.units),8)+' '+esc(walletKnownToken({chain:r.chain,token:counter.token})||''):'—',esc(r.exchangeStatus),esc(r.venue),txLink(r.chain,r.transaction)];},true):'<p class="sub">No matching exchange evidence retained.</p>'));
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
    return panel('LP principal & collectible fee bounds','Only identified LP positions. Collectibles may include previously removed principal; fee bounds are not realized trading revenue.',kpis(dollarKpi('Collectible fee lower bound',f.lower,'Covered positions only'),dollarKpi('Collectible fee upper bound',f.upper,'Covered positions only'),dollarKpi('Possible removed principal ≤',f.removed,'Within collectibles, not additional assets'),kpi('Fully USD-covered positions',`${f.covered} / ${f.total}`,'Both assets require valid bounds and USD marks'))+table(['Chain / DEX','NFT','Token','Active principal (units)','Collectible (units)','Fee range (units)','Fee range (USD)','Removed principal upper (units)','Coverage'],f.rows,({p,t,units,usd:b})=>[esc(chain(p.chain)+' / '+p.dex),nftLink(p),assetContractCell(p.chain,t.token,displayTokenSymbol(t.symbol||'Token')),vaultAmount(t.principal),vaultAmount(t.collectible),range(units,vaultAmount),units?range(b,vaultDollar):'—',units?vaultAmount(units.removed):'—',esc(!units?'Bounds unavailable':!b?'USD unavailable':'Bounded')])+`<p class="sub">No additional assets are added to treasury totals. Fee upper bounds and possible removed principal overlap. Older snapshots may lack bounds.</p>`);
}
function treasuryChainBalancesPanel(){
    const rows=arr(a().balances_by_chain), z=s();
    const series=[['Wallet balances','wallet_usd'],['DEX principal and collectibles','dex_usd'],['Pending governance fees','pending_gov_usd'],['Address-held vault positions','address_held_vault_usd']];
    return panel('Consolidated balances','Separate USD-valued components by network; Only confirmed protocol vault claims enter the current gross asset estimate.',series.map(([label,key])=>'<div class="financial-comparison-group"><h4>'+esc(label)+'</h4>'+bars(rows.map(r=>[chain(r.chain),r[key]]),usd)+'</div>').join('')+researchDetails('treasury/chain-balances','Exact chain balances and fee shares',()=>table(['Chain','Wallet','DEX','Pending fees','Fee share','Vaults'],rows,r=>[esc(chain(r.chain)),usd(r.wallet_usd),usd(r.dex_usd),usd(r.pending_gov_usd),num(r.pending_gov_share_pct)===null?shares(r.pending_gov_usd,z.pending_gov_usd):pct(r.pending_gov_share_pct),usd(r.address_held_vault_usd)])));
}
function treasuryTokenBalancesPanel(){
    const rows=walletGroups(),label=r=>String(r.symbol).replace(/^ggns$/i,'gGNS');
    return panel('Wallet balances by token','Configured wallet ERC-20 holdings grouped by configured token symbol across chains; native GNS separate from lookalikes. Wrapped/bridged versions may share a symbol. Missing balances or prices are not zero; DEX/vault holdings are excluded.',bars(rows.map(r=>[label(r)+' · '+(num(r.units)===null?'—':compactAmountLabel(Number(r.units)))+' units · '+r.read+'/'+r.count+' reads',r.usd]),usd)+researchDetails('treasury/token-balances','Exact token quantities and coverage',()=>table(['Token','Total units','USD value','Chains','Balance reads'],rows,r=>[esc(label(r)),vaultAmount(r.units),usd(r.usd),r.contracts.length?r.contracts.map(t=>assetContractCell(t.chain,t.token,chain(t.chain))).join(' · '):esc(r.chains.map(chain).join(', ')),esc(r.read+'/'+r.count)]))+researchDetails('treasury/wallet-chain-detail','Wallet balances — chain detail',table(['Chain','Token','Units','USD','Wallet'],filtered(data.wallet_tokens),r=>[esc(chain(r.chain)),assetContractCell(r.chain,r.token,r.symbol)+(maintainerOwnedUsdm(r.chain,r.token,r.wallet)?' <span class="sub">Protocol</span> '+info(usdmAttribution):''),vaultAmount(r.amount),usd(r.usd),link(r.wallet,'Wallet')])));
}
// Observed claim age, not a proven accrual start: retained history may have gaps.
function governanceFeeClaimAge(row,pins,archive,audit){
    const pin=arr(pins).find(p=>p.chain===row.chain), end=Date.parse(pin?.utc), token=addressKey(row.token);
    if(!token||!Number.isFinite(end)||!Number.isSafeInteger(pin?.block)||!Number.isSafeInteger(row.collateral_index))return null;
    const events=[...arr(archive?.events).filter(e=>e.kind==='claim'&&e.role==='governance_claim'&&e.chain===row.chain),...arr(audit?.chains?.[row.chain]?.claims)];
    const matches=events.filter(e=>e.collateral_index===row.collateral_index&&addressKey(e.token)===token&&Number.isSafeInteger(e.block)&&e.block>0&&e.block<=pin.block&&Number.isSafeInteger(e.timestamp)&&e.timestamp>0&&e.timestamp*1000<=end);
    const latest=matches.sort((a,b)=>b.timestamp-a.timestamp)[0];
    return latest?{days:(end-latest.timestamp*1000)/86400000,timestamp:latest.timestamp,transaction:latest.transaction}:null;
}
function governanceFeeClaimAgeText(age){return age?fmt(age.days,2)+' d':'—';}
function governanceFeeGroupAge(items){
    const ages=items.map(r=>governanceFeeClaimAge(r,data.chains,dailyGovernance,governanceReport)).filter(Boolean);
    if(!ages.length)return '—';
    const lo=Math.min(...ages.map(a=>a.days)),hi=Math.max(...ages.map(a=>a.days));
    return (lo===hi?fmt(lo,2):fmt(lo,2)+'–'+fmt(hi,2))+' d'+(ages.length<items.length?' ('+ages.length+'/'+items.length+' known)':'');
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
        return {collateral,known_chains:new Set(items.map(r=>r.chain)).size,pending_token_units:sum(...items.map(r=>valid(r.pending))),known_usd:marks.length?sum(...marks.map(r=>valid(r.usd))):null,priced:marks.length,count:items.length,items};
    });
    return {grouped,knownTotal,complete,priced:priced.length,expected:expected.size,returned:rows.length,duplicates:rows.length-unique.length};
}
function governanceFeesByCollateralPanel(){
    const f=governanceFeeCollateralSummary(filtered(data.governance_fees),filtered(data.vaults));
    const scope=selectedChain==='all'?'All configured chains':chain(selectedChain);
    const coverage=`${f.priced} priced / ${f.expected} configured vaults · ${f.returned} fee readings`+(f.duplicates?` · ${f.duplicates} duplicate or unidentified readings excluded`:'');
    const rows=[...f.grouped,{collateral:f.complete?'Total':'Priced subtotal',is_total:true,known_usd:f.knownTotal}];
    return panel('Governance fees by collateral',scope+' · Current pending balances, not period revenue. Shares refer to the priced subtotal.',table(['Collateral','Chains','Pending units','USD','Share','Since last observed claim'],rows,r=>[esc(r.collateral),r.is_total?'—':fmt(r.known_chains,0),r.is_total?'—':vaultAmount(r.pending_token_units),usd(r.known_usd),shares(r.known_usd,f.knownTotal),r.is_total?'—':esc(governanceFeeGroupAge(r.items))])+`<p class="sub">Days are elapsed from the last retained matching claim in the loaded archive or audit to each chain’s pinned snapshot. Ranges cover known networks only; missing claims are unknown, not zero. Partial history may miss newer claims; this is not a verified fee accrual period.</p><p class="sub">${esc(coverage)} · ${f.complete?'All configured vault fee readings priced':'Incomplete coverage; a full USD total is unavailable'}.</p>`);
}
function treasury(){const heading=(treasuryView==='liquidity'?head('Protocol-owned liquidity (POL)','Identified LP positions, deployed collateral, collectible balances and historical ownership.'):treasuryView==='previous-team'?head('Previous team costs','Historical development fund and compensation research; not current operating expenditure.'):head('Treasury','Identified assets, accrued governance fees, wallet movements and historical balances.'))+'<div class="treasury-tabs">'+sectionTabs('treasury-view',treasuryView,[['balances','Balances'],['history','Asset history'],['liquidity','POL'],['fees','Governance fees'],['activity','Operational costs'],['previous-team','Previous team expenses'],['swaps','Swaps'],['transactions','Wallet tx']])+'</div>';
if(treasuryView==='swaps')return heading+chooseChain()+treasurySwapsPage();
if(treasuryView==='previous-team')return heading+chooseChain()+dailyMovementPanel('treasury','compensation')+developerClaimReceiptPanel()+watchedTraderWalletsPanel()+researchDetails('treasury/team-historical-context','Historical funds, wallet balances and proposed terms',()=>teamCompensationTermsPanel()+teamWalletBalancesPanel()+teamClaimRecipientsPanel()+developmentFundFlowPanel()+claimRolePairsPanel()+teamMonthlyReceiptPanel()+monthlyClaimValuationPanel()+developmentFeeCombinedPanel()+developmentFeeClaimsPanel()+developmentFeeClaimsPanel('arbitrum')+arbitrumDevelopmentResearchPanel());
if(treasuryView==='activity')return heading+chooseChain()+dailyMovementPanel('treasury','external');
if(treasuryView==='transactions')return heading+chooseChain()+dailyMovementPanel('treasury','ledger')+researchDetails('treasury/boundary','Reconciled treasury token flows',()=>delistingTreasuryAccounting())+researchDetails('treasury/vault-receipts','Vault receipts and collateral reconciliation',()=>protocolReceiptPanel()+vaultWalletTransferPanel()+ocReconciliationPanel()+ocTeamFundingPanel(dailyGovernance,protocolFlowRows(dailyGovernance)));
if(treasuryView==='history')return heading+treasuryCorrectionPanel()+assetHistory()+financialHistoryPanel(assetsPeriod)+panel('Wallet &amp; LP history network','Applies to the following wallet, LP and valuation attribution panels.',chooseChain())+treasuryCompositionPanel(assetsPeriod)+treasuryLpHistoryPanel(assetsPeriod)+treasuryEffectsPanel(treasuryCompositionRows(data,assetsPeriod),treasuryLpRows(data,assetsPeriod))+researchDetails('treasury/history-movements','Historical treasury movements',()=>treasuryMovementsPanel())+researchDetails('treasury/history-inventory','Historical inventory evidence',()=>treasuryInventoryPanel())+researchDetails('treasury/history-operating','Operating wallet history',()=>operatingHistoryPanel());
if(treasuryView==='fees')return heading+chooseChain()+governanceFeesByCollateralPanel()+panel('Pending fee evidence','Balances at pinned blocks',table(['Chain / vault','Pending units','USD','Last observed claim','Elapsed days','Diamond balance','Coverage','Treasury','Diamond','Token'],filtered(data.governance_fees),r=>{const age=governanceFeeClaimAge(r,data.chains,dailyGovernance,governanceReport);return [esc(chain(r.chain)+' / '+r.vault),vaultAmount(r.pending),usd(r.usd),age?esc(dt(new Date(age.timestamp*1000).toISOString()))+' '+txLink(r.chain,age.transaction):'—',esc(governanceFeeClaimAgeText(age)),vaultAmount(r.diamond_balance),yes(r.balance_at_least_pending),link(r.configured_treasury,'Wallet'),link(r.diamond,'Diamond'),assetContractCell(r.chain,r.token,arr(data.vaults).find(v=>v.chain===r.chain&&addressKey(v.asset)===addressKey(r.token))?.asset_symbol||'Token')];}))+governanceMovementPanel();
if(treasuryView==='liquidity'){
    const confirmed=liquidityWalletConfirmed(),combined=expandedPolPrincipalPanel(),expandedDepth=expandedPolDepthMap(data,2,'sell',selectedChain)!==null;
    const safeInventory=()=>polInventoryHistoryPanel(assetsPeriod,selectedChain)+polUsdcPanel(selectedChain)+overviewOwnershipHistory(assetsPeriod,'treasury/pol-ownership-history',true)+treasuryLpInventoryPanel(selectedChain)+researchDetails('treasury/pol-position-evidence','DEX positions, fee bounds & ranges',()=>panel('DEX positions','Assets are distinct tokens in each recorded LP position. Token amounts show position principal and collectibles, not whole-pool reserves.',table(['Chain / DEX','NFT','Pair','Assets','Position token amounts','Principal','Collectible','Total','Pool','Owner','Manager'],filtered(data.dex_positions),r=>[esc(chain(r.chain)+' / '+r.dex),nftLink(r),arr(r.tokens).map(t=>assetContractCell(r.chain,t.token,displayTokenSymbol(t.symbol||'Token'))).join(' / '),fmt(dexAssets(r),0),dexAmounts(r),vaultDollar(r.principal_usd),vaultDollar(r.collectible_usd),vaultDollar(r.total_usd),link(r.pool,'Pool'),link(r.owner,'Wallet'),link(r.manager,'Manager')]))+dexFeeBoundsPanel(filtered(data.dex_positions))+dexPositionRanges(filtered(data.dex_positions)));
    return heading+(confirmed?(combined||panel('POL health','Configured Safe and confirmed Base liquidity wallet.','<p class="sub">Combined principal unavailable. Safe-only figures are available in the reference below; missing Base evidence is not zero.</p>')):polHealthPanel())+
        panel('POL history controls',confirmed?'Period applies to combined daily history and short-period collectible rates (hourly when available). Network applies to pool ranges, depth and reference details. Combined health and token history cover all core networks.':'Network applies to pool ranges. Period and network apply to token inventory history and position details. Ownership health covers all core networks.',selector('assetsPeriod',periodOptions,assetsPeriod)+chooseChain())+
        polPoolRangesPanel(data,selectedChain)+
        (confirmed?polCollectiblesPanel(data,assetsPeriod)+basePolPrincipalPanel(data)+basePolRetiredPanel(data)+basePolInventoryTimeline(data,assetsPeriod)+basePolNftHistoryPanel(data,assetsPeriod)+combinedPolInventoryHistoryPanel(data,assetsPeriod):'')+
        (expandedDepth?expandedPolDepthPanel(data,selectedChain)+expandedPolHistoryPanel(data,selectedChain,assetsPeriod):confirmed?panel('POL contribution to market depth','Configured Safe and confirmed Base liquidity wallet.','<p class="sub">Combined depth attribution unavailable. See the Safe-only reference; missing Base attribution is not zero.</p>'):polDepthPanel(selectedChain,assetsPeriod))+
        (confirmed?researchDetails('treasury/base-pol-evidence','Base liquidity wallet · position and balance evidence',()=>provisionalTreasurySummary(audit().valuation?.effective_supply_gns??supply().sum_effective_chain_supply,true)):'')+
        researchDetails('treasury/gns-liquidity','Treasury GNS deployment & holdings evidence',()=>treasuryGnsLiquidityPanel())+
        (confirmed?researchDetails('treasury/safe-only-inventory','Previous Safe-only POL inventory, depth & history (reference; do not add)',()=>polHealthPanel(true)+researchDetails('treasury/safe-only-depth','Previous Safe-only depth & history',()=>polDepthPanel(selectedChain,assetsPeriod,true))+treasuryReallocationPanel(selectedChain)+safeInventory()):treasuryReallocationPanel(selectedChain)+safeInventory());
}
return heading+protocolAssetsPanel()+expandedCustodyPanel()+expandedCustodyHistoryPanel(data,selectedChain,assetsPeriod)+walletRolePanel()+governanceGfarm2Panel()+panel('Wallet and vault detail filters','Network selection applies to filtered wallet and vault detail tables, not all-network headline totals.',chooseChain())+operatingWalletPanel()+treasuryTokenBalancesPanel()+
    researchDetails('treasury/balances-vault-claims','Protocol vault claims, positions and movements',()=>protocolVaultAssetsPanel()+panel('Vault share positions','Treasury-held gUSDm is attributed to the protocol; withdrawal restrictions remain unverified.',table(['Chain / vault','Shares','Share','Underlying','USD','Wallet','Ownership'],filtered(data.vault_holdings),r=>[vaultLink(r),vaultAmount(r.shares),pct(r.share_pct),vaultAmount(r.underlying),usd(r.usd),link(r.wallet,'Wallet'),maintainerOwnedUsdmShares(r)?'Protocol '+info(usdmAttribution):'Unverified']))+protocolVaultFlows())+
    researchDetails('treasury/balances-chain-composition','Balances and pending claims by network',()=>treasuryChainBalancesPanel())+
    researchDetails('treasury/balances-ape-custody','ApeChain custody evidence',()=>apeCustodyPanel());}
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
// All on the DEX workbench means the same four networks as its summary.
function dexScope(rows,scope=selectedChain){return arr(rows).filter(r=>scope==='all'?['arbitrum','base','polygon','megaeth'].includes(r.chain):r.chain===scope);}
function dexPoolProfiles(scope=dexScope){
    const d=a().gns_distribution||{}, p=d.dex_liquidity_ranges||{}, map=new Map(), key=r=>r.chain+'/'+String(r.address||'').toLowerCase();
    for(const r of scope(arr(d.rows).filter(r=>r.category==='dex')))map.set(key(r),{...r,status:'not_collected',balance_status:r.status,custody_block:r.block,custody_hash:r.block_hash});
    for(const r of scope(arr(p.excluded)))map.set(key(r),{...map.get(key(r)),...r,status:r.reason||'unverified_pool'});
    for(const r of scope(arr(p.rows)))map.set(key(r),{...map.get(key(r)),...r});
    for(const r of scope(arr(d.dex_custody?.rows))){const k=key(r),p=map.get(k);if(p)map.set(k,{...p,quote_custody:r});}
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
function dexInventoryAggregate(profiles,zoom="full",chart=true){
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
        if(!chart||reserve||mark===null)continue;
        const normalized=[];let valid=true;
        for(const b of amounts){for(const [side,v] of [['g',b.g],['q',b.q]]){
            if(v===0)continue;const lo=(b.discrete?b.lo:side==='g'?Math.max(b.lo,spot):b.lo)*mark,hi=(b.discrete?b.hi:side==='g'?b.hi:Math.min(b.hi,spot))*mark;
            if(!(Number.isFinite(lo)&&Number.isFinite(hi)&&lo>0&&(b.discrete?hi===lo:hi>lo))){valid=false;break;}
            const amount=side==='g'?v:v*mark;if(!Number.isFinite(amount)){valid=false;break;}
            normalized.push({lo,hi,side,v:amount,spot:spot*mark,discrete:b.discrete===true,asset:side==='q'&&r.quote_token?r.chain+'/'+String(r.quote_token).toLowerCase():null,native:v});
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
    return {pools,assets:[...assets.values()],buckets,axis,reference,outside,atReference,cumulativeParts:parts,allocation:[...allocation].map(([key,v])=>({key,...v})),pricedGns:parts.filter(p=>p.side==='g').reduce((n,p)=>n+p.v,0),pricedQuote:parts.filter(p=>p.side==='q').reduce((n,p)=>n+p.v,0),unallocated,duplicates,full:pools.filter(r=>r.full).length,priceCovered:pools.filter(r=>r.priceCovered).length,gns:pools.length?pools.reduce((s,r)=>s+r.g,0):null,rangeGns:pools.some(r=>!r.reserve)?pools.filter(r=>!r.reserve).reduce((s,r)=>s+r.g,0):null,reserveGns:pools.some(r=>r.reserve)?pools.filter(r=>r.reserve).reduce((s,r)=>s+r.g,0):null};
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
        table(['Network / quote asset','Pinned balance','Known USD','Priced pools','Missing USD marks'],c.assets.slice().sort((x,y)=>y.usd-x.usd),r=>[esc(chain(r.chain)+' · '+r.symbol)+' '+assetContractCell(r.chain,r.token,'Token'),vaultAmount(r.q),vaultDollar(r.priced?r.usd:null),r.priced+'/'+r.pools,r.unpriced])+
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
// Cumulative gross amounts implied by observed principal from each pool's
// own spot to a sampled target. Not a route simulation: gaps, fees, unobserved
// liquidity and the target bin's entry trade are not inferred.
// Constant-product reserves have a curve, not a finite tick allocation.
// Share the native reserve integral with the common-target model.
function dexReservePart(r,aggregate=false){
    if(r.profile_kind!=='constant_product'||r.status!=='observed_reserves'||r.window_only!==false||!r.block_hash||!Number.isInteger(r.block))return null;
    const x=num(r.total_reserve_gns),native=num(r.total_reserve_quote),mark=aggregate?dexQuoteMark(r):1;
    if(!(x>0&&native>0&&mark>0))return null;
    const y=native*mark,spot=y/x;
    return [x,y,spot].every(v=>Number.isFinite(v)&&v>0)?{reserve:true,x,y,spot}:null;
}
function dexReserveMovement(p,target){
    if(!p||![p.x,p.y,p.spot,target].every(v=>Number.isFinite(v)&&v>0))return null;
    const d=(Math.log(target)-Math.log(p.spot))/2,g=Math.abs(p.x*Math.expm1(-d)),q=Math.abs(p.y*Math.expm1(d));
    return [g,q].every(Number.isFinite)?{g,q}:null;
}
function dexReserveChartRange(reference,mode){return dexZoomRange(reference*.01,reference*100,reference,mode==='full'?'100x':mode,false);}
function dexCumulativeAmounts(parts,target){
    const buy={g:0,q:0},sell={g:0,q:0};
    if(!(Number.isFinite(target)&&target>0))return null;
    for(const p of parts){
        if(p.reserve){const amount=dexReserveMovement(p,target);if(!amount)return null;if(target!==p.spot){const leg=target>p.spot?buy:sell;leg.g+=amount.g;leg.q+=amount.q;}continue;}
        const {lo,hi,side,v,spot,discrete}=p,ask=side==='g';
        if(!['g','q'].includes(side)||!Number.isFinite(v)||v<0||!(lo>0&&Number.isFinite(hi)&&spot>0&&(discrete?hi===lo:hi>lo)))return null;
        if(v===0||(ask?target<=spot:target>=spot))continue;
        let amount,mean;
        if(discrete){
            // Clear observed output reserves strictly before the target bin.
            if(ask?lo<spot||lo>=target:lo>spot||lo<=target)continue;
            amount=v;mean=lo;
        }else{
            const a=ask?Math.max(lo,spot):Math.max(lo,target),b=ask?Math.min(hi,target):Math.min(hi,spot);
            if(!(b>a))continue;
            const l=Math.log(lo),h=Math.log(hi),x=Math.log(a),y=Math.log(b),den=-Math.expm1((l-h)/2);
            const fraction=(a===lo&&b===hi)?1:den>0?Math.exp(ask?(l-x)/2:(y-h)/2)*(-Math.expm1((x-y)/2))/den:NaN;
            amount=v*Math.min(1,Math.max(0,fraction));mean=Math.sqrt(a)*Math.sqrt(b);
        }
        if(ask){buy.g+=amount;buy.q+=amount*mean;}else{sell.q+=amount;sell.g+=amount/mean;}
    }
    return [buy.g,buy.q,sell.g,sell.q].every(Number.isFinite)?{buy,sell}:null;
}
function dexCumulativePoolParts(bins,spot,discrete=false){
    const parts=[];
    for(const b of bins){
        const lo=discrete?b.p:b.lo,hi=discrete?b.p:b.hi,g=num(discrete?b.g:b.gns),q=num(discrete?b.q:b.quote);
        if(g===null||q===null||g<0||q<0)return null;
        if(g>0)parts.push({lo,hi,side:'g',v:g,spot,discrete});
        if(q>0)parts.push({lo,hi,side:'q',v:q,spot,discrete});
    }
    return parts;
}
function dexCumulativeChart(parts,range,reference,mark,asset,price,aggregate=false){
    if(!range||!(reference>0)||!parts||!parts.length)return '';
    const reserves=parts.filter(p=>p.reserve).length;
    const targets=Array.from({length:25},(_,i)=>dexAxisValue(range,i/24));
    if(reference>range.min&&reference<range.max&&!targets.some(t=>Math.abs(t/reference-1)<1e-12))targets.push(reference);
    targets.sort((a,b)=>a-b);
    const rows=targets.map(target=>({target,amounts:dexCumulativeAmounts(parts,target)}));
    if(rows.some(r=>!r.amounts))return '<p class="empty">Cumulative amounts unavailable: invalid observed inventory.</p>';
    const {w:W,h:H,left,right,top,bottom,qtop,qbottom,labels,footer}=dexInventoryLayout(),width=right-left,x=p=>dexAxisX(range,p,left,width),priced=mark>0,gnsMark=priced?reference*mark:null;
    const peak=k=>Math.max(0,...rows.flatMap(r=>[r.amounts.buy[k],r.amounts.sell[k]])),gmax=peak('g'),qmax=peak('q');
    const axis=(max,t,b,quote)=>(max>0?[0,.5,1]:[0]).map(f=>{const n=max*f,y=b-(b-t)*f,usd=priced?n*(quote?mark:gnsMark):null;return `<path d="M${left} ${y}H${right}" stroke="currentColor" opacity=".15"/><text x="${left-6}" y="${y+4}" text-anchor="end">${esc(usd===null?'—':compact(usd))}</text><text x="${right+6}" y="${y+4}" text-anchor="start">${esc(compactAmountLabel(quote&&aggregate?n/reference:n))}</text>`;}).join('');
    const curves=(k,max,t,b)=>['buy','sell'].map(side=>{const points=rows.map(r=>[x(r.target),b-(max>0?r.amounts[side][k]/max*(b-t):0)]);return `<g class="dex-cumulative-${side}"><polyline points="${points.map(p=>p.join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"${side==='sell'?' stroke-dasharray="5 3"':''}/>${points.map(([cx,cy])=>`<circle cx="${cx}" cy="${cy}" r="2" fill="currentColor"/>`).join('')}</g>`;}).join('');
    const describe=(side,amount)=>{const label=side==='buy'?'Buy GNS / asks':'Sell GNS / bids',quote=aggregate?dexBinUsd(amount.q):dexBinAmount(amount.q)+' '+asset+(priced?' ('+dexBinUsd(amount.q*mark)+')':'');return `${label}: ${dexBinAmount(amount.g)} GNS · ${quote} ${side==='buy'?'gross cost':'gross proceeds'}`;};
    const hits=rows.map((r,i)=>{const cx=x(r.target),l=i?(x(rows[i-1].target)+cx)/2:left,rr=i+1<rows.length?(cx+x(rows[i+1].target))/2:right;return dexBinHit(l,rr-l,top,qbottom-top,[price(r.target)+' per GNS · cumulative target',describe('buy',r.amounts.buy),describe('sell',r.amounts.sell),'Observed inventory'+(reserves?' and reserve curves':'')+' · before fees · not an executable quote'].join('\n'),false);}).join('');
    const ref=reference>=range.min&&reference<=range.max?`<path d="M${x(reference)} ${top}V${bottom} M${x(reference)} ${qtop}V${qbottom}" stroke="currentColor" stroke-dasharray="4 3"/>`:'';
    return '<h3 class="dex-chart-heading">Cumulative asks &amp; bids</h3><div class="dex-chart-legend"><span><i class="dex-cumulative-key buy"></i> Buy GNS / asks</span><span><i class="dex-cumulative-key sell"></i> Sell GNS / bids</span><span><i class="dex-reference-line"></i> '+(aggregate?'Reference price':'Pool spot')+'</span></div>'+`<div class="dex-bin-chart dex-aggregate-chart dex-cumulative-chart"><svg class="pool-liquidity-chart${W===420?' dex-portrait-chart':''}" viewBox="0 -8 ${W} ${H}" role="group" aria-label="Cumulative asks and bids by target price"><text x="${left}" y="${top-15}">${priced?'GNS @ reference · USD':'GNS · USD unavailable'}</text><text x="${right}" y="${top-15}" text-anchor="end">GNS tokens</text>${axis(gmax,top,bottom,false)}<text x="${left}" y="${qtop-15}">${priced?'Gross quote · USD':'Gross quote · USD unavailable'}</text><text x="${right}" y="${qtop-15}" text-anchor="end">${aggregate?'GNS equivalent':esc(asset)+' units'}</text>${axis(qmax,qtop,qbottom,true)}${curves('g',gmax,top,bottom)}${curves('q',qmax,qtop,qbottom)}${ref}${hits}${dexAxisLabels(range,price,labels,left,width)}<text x="${W/2}" y="${footer}" text-anchor="middle">Target ${priced?'USD':esc(asset)} per GNS · sampled amounts</text></svg>${dexBinControls().replace('Tap a price bin or use the arrows to inspect inventory.','Tap a target price or use the arrows to inspect cumulative amounts.')}</div><p class="sub">Gross amounts implied by observed inventory from ${aggregate?'each pool’s own spot':'pool spot'} to the target, including observed ranges outside the selected zoom. ${aggregate?'Different pool spots can give nonzero amounts at the median reference. USD-priced tick/bin profiles and validated constant-product reserves; unpriced pools excluded. ':''}${reserves?`Includes ${reserves} constant-product reserve ${reserves===1?'curve':'curves'} (x × y = k); no finite tick allocation. Full-range cumulative targets are bounded to 0.01×–100× reference when reserve curves are included. `:''}The upper USD scale marks GNS at the reference; the lower scale uses gross quote cost/proceeds. Only direction-consistent output inventory is counted. Discrete target bins are not cleared. Gaps, missing inventory and fees are not inferred; this is not executable swap depth.</p>`;
}
function dexAggregateChart(r,reference,p,gmax,qmax,refInside){
    const axis=r.axis,{w:W,h:H,left,right,top,bottom,qtop,qbottom,labels,footer}=dexInventoryLayout(),width=right-left,height=bottom-top,binWidth=width/r.buckets.length;
    return `<div class="dex-bin-chart dex-aggregate-chart"><svg class="pool-liquidity-chart${W===420?' dex-portrait-chart':''}" viewBox="0 -8 ${W} ${H}" role="group" aria-label="Aggregated GNS and quote inventory by price. USD on left; GNS units or equivalent on right."><text x="${left}" y="${top-15}">GNS inventory · USD</text><text x="${right}" y="${top-15}" text-anchor="end">GNS tokens</text>${dexAggregateAxes(gmax,top,bottom,reference,false,left,right)}<text x="${left}" y="${qtop-15}">Quote collateral · USD</text><text x="${right}" y="${qtop-15}" text-anchor="end">GNS equivalent</text>${dexAggregateAxes(qmax,qtop,qbottom,reference,true,left,right)}<path d="M${left} ${top}V${bottom}H${right}V${top} M${left} ${qtop}V${qbottom}H${right}V${qtop}" fill="none" stroke="currentColor" opacity=".4"/>${r.buckets.map((b,i)=>{const x=left+i*binWidth,w=Math.max(0,binWidth-1),gh=gmax?height*b.g/gmax:0,qh=qmax?height*b.q/qmax:0;return `<g><rect class="liquidity-gns" x="${x}" y="${bottom-gh}" width="${w}" height="${gh}"/><rect class="liquidity-quote" x="${x}" y="${qbottom-qh}" width="${w}" height="${qh}"/>${dexBinHit(x,binWidth,top,qbottom-top,dexAggregateBinText(b,reference,p),false)}</g>`;}).join('')}${refInside?`<path d="M${dexAxisX(axis,reference,left,width)} ${top}V${bottom} M${dexAxisX(axis,reference,left,width)} ${qtop}V${qbottom}" stroke="currentColor" stroke-dasharray="4 3"/>`:''}${dexAxisLabels(axis,p,labels,left,width)}<text x="${W/2}" y="${footer}" text-anchor="middle">USD per GNS · ${axis.log?'logarithmic':'linear'} price axis</text></svg>${dexBinControls()}</div>`;
}
function dexAggregateInventoryPanel(split=false){
    const all=dexPoolProfiles(),r=dexInventoryAggregate(all,aggregateLiquidityZoom),range=r.pools.filter(x=>!x.reserve),marked=range.filter(x=>x.priceCovered),f=v=>compactAmountLabel(v),p=v=>dexPriceText(v)==='—'?'—':'$'+dexPriceText(v),rows=r.buckets.filter(b=>b.g>0||b.q>0),gmax=Math.max(0,...r.buckets.map(b=>b.g)),qmax=Math.max(0,...r.buckets.map(b=>b.q));
    const valuation=dexObservedValuation(r),axis=r.axis,reference=r.reference,visibleG=r.buckets.reduce((s,b)=>s+b.g,0),visibleQ=r.buckets.reduce((s,b)=>s+b.q,0),refInside=axis&&reference>=axis.min&&reference<=axis.max;
    const reserveParts=r.pools.filter(x=>x.reserve).map(x=>dexReservePart(x,true)).filter(Boolean),cumulativeParts=[...r.cumulativeParts,...reserveParts];
    const reserveSpots=reserveParts.map(x=>x.spot).sort((a,b)=>a-b),cumulativeRef=reference>0?reference:reserveSpots.length?(reserveSpots[Math.floor((reserveSpots.length-1)/2)]+reserveSpots[Math.floor(reserveSpots.length/2)])/2:null;
    const cumulativeAxis=cumulativeRef>0&&(reserveParts.length&&(aggregateLiquidityZoom==='full'||!axis)?dexReserveChartRange(cumulativeRef,aggregateLiquidityZoom):axis);
    const scopeLabel=selectedChain==='all'?'Aggregated · four core chains':chain(selectedChain);
    const graph=axis?'<h3 class="dex-chart-heading">'+esc(scopeLabel)+' · inventory by price</h3>'+dexAggregateChart(r,reference,p,gmax,qmax,refInside):'<p class="empty">No comparable USD-priced tick or bin inventory.</p>';
    const rangeRow=(label,v)=>({label,...v}),rowValue=v=>reference>0?vaultDollar(v.g*reference+v.q):'—';
    const summaryRows=[rangeRow('Below visible range',r.outside.below),rangeRow('Visible range',{g:visibleG,q:visibleQ}),rangeRow('Above visible range',r.outside.above),rangeRow('Total priced inventory',{g:r.pricedGns,q:r.pricedQuote})];
    const zoomInfo=axis?`<div class="dex-chart-toolbar"><div class="filters">${dexZoomControl('aggregateLiquidityZoom',aggregateLiquidityZoom)}</div><div class="dex-range-summary"><p><strong>Reference ${esc(p(reference))}</strong> · median of priced nonempty pool spots</p><p>Visible price range: <strong>${esc(p(axis.min))} – ${esc(p(axis.max))}</strong></p></div></div>`:cumulativeAxis?`<div class="filters">${dexZoomControl('aggregateLiquidityZoom',aggregateLiquidityZoom)}</div><p class="sub">Reserve curve reference ${esc(p(cumulativeRef))} · no priced tick/bin inventory</p>`:'';
    const rangeEvidence=()=>axis?`<div class="dex-range-summary"><h3>Visible inventory and outside range</h3>${table(['Allocation','GNS units','Quote assets (USD)','Total value (USD)'],summaryRows,v=>[esc(v.label),vaultAmount(v.g),vaultDollar(v.q),rowValue(v)])}<h3>Inventory relative to current reference</h3>${table(['Allocation','GNS units','Quote assets (USD)','Total value (USD)'],[rangeRow('At or below reference',r.atReference.below),rangeRow('Above reference',r.atReference.above)],v=>[esc(v.label),vaultAmount(v.g),vaultDollar(v.q),rowValue(v)])}</div>`:'';
    const native=()=>'<h3>Quote-side collateral · observed LP inventory</h3>'+table(['Network / quote asset','Tick/bin inventory','Constant-product reserves','Total quote units','USD value · priced subset','Marked pools'],r.assets,a=>[esc(chain(a.chain)+' · '+a.symbol)+' '+assetContractCell(a.chain,a.token,a.symbol||'Token'),vaultAmount(a.rangeQuote),vaultAmount(a.reserveQuote),vaultAmount(a.quote),a.marked?vaultDollar(a.usd):'—',a.marked+'/'+a.pools])+'<p class="sub">Native quantities are grouped by network and token contract, not ticker alone. Observed reserves/principal are not guaranteed executable liquidity.</p>';
    const allocations=new Map(r.allocation.map(a=>[a.key,a])),visibleNative=new Map();for(const b of r.buckets)for(const a of b.native)visibleNative.set(a.key,(visibleNative.get(a.key)||0)+a.amount);
    const collateralAllocation=()=>axis?'<h3>Quote assets by price allocation</h3>'+table(['Network / asset','At or below reference','Above reference','In visible range'],r.assets.filter(a=>allocations.has(a.chain+'/'+String(a.token).toLowerCase())),a=>{const k=a.chain+'/'+String(a.token).toLowerCase(),v=allocations.get(k);return [esc(chain(a.chain)+' · '+a.symbol),vaultAmount(v.below),vaultAmount(v.above),vaultAmount(visibleNative.get(k)||0)];})+'<p class="sub">Native quote units in USD-priced tick/bin profiles only. Constant-product and unpriced reserves are excluded here.</p>':'';
    const graphTotals=axis?`<div class="dex-compact-kpis">${kpis(tokenKpi('Visible GNS inventory',visibleG,reference>0?dexBinUsd(visibleG*reference):'USD unavailable'),kpi('Visible quote inventory',dexBinUsd(visibleQ),'USD-priced tick/bin inventory'))}</div>`:'';
    const custody=()=>r.assets.filter(a=>a.contractPools).length?'<details class="holdings-detail"><summary>Quote contract balances vs attributed inventory</summary>'+table(['Network / asset','Pinned contract balance','Attributed inventory','Unattributed difference','Covered pools'],r.assets.filter(a=>a.contractPools),a=>[esc(chain(a.chain)+' · '+a.symbol),vaultAmount(a.contractQuote),vaultAmount(a.contractModeledQuote),vaultAmount(a.contractQuote-a.contractModeledQuote),a.contractPools+'/'+a.pools])+'<p class="sub">Only pools with independently observed contract balances. The difference may include fees or other balances; do not add it to modeled principal.</p></details>':'';
    const marketTotals=`<div class="dex-compact-kpis">${kpis(kpi('Total observed LP value · known USD',valuation.all.pools&&valuation.all.knownUsd!==null?compact(valuation.all.knownUsd):'—','Observed principal / reserves only'),kpi('USD-priced range coverage',marked.length+'/'+range.length,r.full+' full-range profiles'))}</div><p class="sub">Observed pool profiles: <strong>${r.pools.length}/${all.length}</strong> · Excluded or failed pools are not zero.</p>`;
    const inventoryDetails=()=>kpis(kpi('Observed GNS value',valuation.all.pools&&valuation.all.gnsUsd!==null?compact(valuation.all.gnsUsd):'—',reference>0?'Marked at reference '+p(reference):'Reference unavailable'),kpi('Observed quote asset value · known USD',valuation.all.pools&&valuation.all.quoteUsd!==null?compact(valuation.all.quoteUsd):'—',valuation.all.unpricedQuotePools+' nonzero quote pools without valid USD marks'),kpi('Constant-product value · known USD',valuation.reserve.pools&&valuation.reserve.knownUsd!==null?compact(valuation.reserve.knownUsd):'—','Included in total; not price-bucketed'),tokenKpi('GNS in observed tick/bin ranges',r.rangeGns,range.length+' pools · '+r.full+' full range'),tokenKpi('Constant-product GNS reserves',r.reserveGns,'Reserve-only; not price-bucketed'),tokenKpi('All priced-range GNS',r.pricedGns,reference>0?dexBinUsd(r.pricedGns*reference):'USD unavailable'),kpi('All priced-range quote inventory',dexBinUsd(r.pricedQuote),'Includes observed inventory outside zoom'))+'<p class="sub">Known valuation subtotal across observed principal/reserves only. GNS uses the common reference mark; quote assets use their own pool marks. Partial and unsupported inventories, missing USD marks and unattributed custody are not inferred.</p>';
    const allocationDetails=()=>native()+collateralAllocation()+rangeEvidence();
    const inventory=panel('Aggregated DEX inventory by price','Observed GNS and quote-side assets across selected, deduplicated pools. Constant-liquidity inventory is mathematically distributed over common USD price buckets, with discrete LB reserves assigned to their bin prices. Native units remain separate by token and network. This is not executable swap depth.',marketTotals+zoomInfo+graphTotals+`<div class="dex-chart-legend"><span><i class="liquidity-legend gns"></i> GNS inventory</span><span><i class="liquidity-legend quote"></i> Quote collateral</span><span><i class="dex-reference-line"></i> Reference price</span></div>`+graph+(cumulativeAxis?'<p class="sub">'+esc(scopeLabel)+'</p>'+dexCumulativeChart(cumulativeParts,cumulativeAxis,cumulativeRef,1,'USD',p,true):'')+'<p class="sub dex-chart-note">USD on the left; GNS units / GNS equivalent on the right. Independent chart scales. Inventory, not executable depth. Unmeasured ranges are unknown.</p>'+(!rows.length&&axis?'<p class="empty">No observed inventory in this price range. Unmeasured ranges may contain additional liquidity.</p>':'')+(rows.length?researchDetails('dex/aggregate-buckets','Visible price buckets ('+rows.length+')',()=>table(['Price from','Price to','GNS units','Quote assets (USD)','Quote assets · native units'],rows,b=>[p(b.lo),p(b.hi),vaultAmount(b.g),vaultDollar(b.q),b.native.map(a=>vaultAmount(a.amount,a.label)+' <span class="sub">'+esc(chain(a.chain))+'</span>').join(' · ')||'—'])):'')+researchDetails('dex/aggregate-evidence','Inventory, quote assets & coverage',()=>researchDetails('dex/aggregate-total','Full observed inventory & reserve valuation',inventoryDetails)+researchDetails('dex/aggregate-allocation','Quote-side collateral, price allocation & outside range',allocationDetails)+(r.assets.some(a=>a.contractPools)?researchDetails('dex/aggregate-custody','Quote balances vs attributed inventory',custody):'')+(r.unallocated.length?researchDetails('dex/aggregate-unallocated','Known Liquidity Book reserves not price-allocated',()=>table(['Pool','GNS units','Quote units','Quote asset'],r.unallocated,x=>[esc(chain(x.chain)+' · '+(x.pair||x.address)),vaultAmount(x.g),vaultAmount(x.q),esc(dexQuoteAsset(x))])+'<p class="sub">Independent reserve reads less observed bin allocations. Not added to the price chart or observed-range totals.</p>'):'')+researchDetails('dex/aggregate-pool-coverage','Inventory coverage by pool',()=>table(['Pool','Coverage','GNS','Quote units','Quote asset','USD price buckets'],r.pools,x=>[esc(chain(x.chain)+' · '+(x.pair||x.address)),esc(x.reserve?'Reserve-only':x.full?'Full range':'Partial observed range'),vaultAmount(x.g),vaultAmount(x.q),esc(dexQuoteAsset(x)),x.priceCovered?'Included':'Not included']))));
    const accounting=()=>dexCustodyCoveragePanel(all,r);
    return split?{inventory,accounting}:inventory+accounting();
}
// Frictionless price movement on a single measured concentrated-liquidity
// curve. Integrate principal, not custody or raw liquidity across pools.
// A positive-width zero-liquidity gap makes reaching the target unverified.
function dexTargetDepth(r,targetUsd,side,{untilGap=false,nativeQuote=false}={}){
    const fail=status=>({status,g:null,q:null,usd:null});
    // Native targets use quote-token units; never label a native amount as USD.
    const usd=q=>nativeQuote?null:q*mark;
    const mark=nativeQuote?1:dexQuoteMark(r),spot=num(r.spot_quote_per_gns),target=num(targetUsd),buy=side==='buy';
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
        const amount=dexReserveMovement({x,y,spot:p},t);
        if(!amount)return fail('Invalid modeled amount');
        const {g,q}=amount;
        if(!(g>0&&q>0&&Number.isFinite(g)&&Number.isFinite(q)&&Number.isFinite(q*mark)))return fail('Invalid modeled amount');
        return {status:'Modeled',g,q,usd:usd(q),spot:p*mark};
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
        return {status:'Modeled',g,q,usd:usd(q),spot:spot*mark,...(nativeQuote?{landingQuote:path[landing].p}:{landingUsd:path[landing].p*mark})};
    }
    if(r.profile_kind!=='concentrated_ticks'||!dexFullRange(r))return fail('Full tick profile required');
    if(!r.block_hash||!Number.isInteger(r.block)||!(mark>0&&spot>0))return fail('Missing pin or USD mark');
    let t=target/mark;if(!(t>0&&Number.isFinite(t)))return fail('Invalid target');
    const bands=arr(r.bands).map(b=>({lo:num(b.lower_quote_per_gns),hi:num(b.upper_quote_per_gns),l:num(b.liquidity_raw),g:num(b.gns_in_band),q:num(b.quote_in_band)}));
    if(!bands.length||!bands.every((b,i)=>b.lo>0&&b.hi>b.lo&&b.l!==null&&b.l>=0&&b.g!==null&&b.g>=0&&b.q!==null&&b.q>=0&&(!i||Math.abs(b.lo/bands[i-1].hi-1)<1e-8)&&!(b.l===0&&(b.g>0||b.q>0))&&!(b.g>0&&b.hi<=spot)&&!(b.q>0&&b.lo>=spot)))return fail('Invalid tick profile');
    if(spot<bands[0].lo||spot>bands.at(-1).hi)return fail('Spot outside coverage');
    if(buy?t<=spot:t>=spot)return fail('Already at or beyond target');
    let partial=false,boundary='Until first gap';
    if(t<bands[0].lo||t>bands.at(-1).hi){
        if(!(nativeQuote&&untilGap))return fail('Target outside coverage');
        t=buy?bands.at(-1).hi:bands[0].lo;partial=true;boundary='Until profile boundary';
    }
    // Optional diagnostic only: clip to the first positive-width empty band
    // in the actual trade direction. Never bridge a gap or change strict depth.
    if(untilGap){
        const gaps=bands.filter(b=>b.l===0&&Math.min(b.hi,Math.max(spot,t))>Math.max(b.lo,Math.min(spot,t)));
        if(gaps.length){t=buy?Math.max(spot,gaps[0].lo):Math.min(spot,gaps.at(-1).hi);partial=true;boundary='Until first gap';}
        if(t===spot){
            if(nativeQuote)return {status:boundary==='Until first gap'?'No continuous depth at spot':boundary,g:0,q:0,usd:null,spot,boundaryQuote:t};
            return fail('Zero-liquidity gap at spot');
        }
    }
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
    return {status:partial?boundary:'Modeled',g,q,usd:usd(q),spot:spot*mark,...(partial?(nativeQuote?{boundaryQuote:t}:{boundaryUsd:t*mark}):{})};
}
// Fee evidence comes from independently factory-verified quote records at the
// exact profile pin. Dynamic fees are not extrapolated from current quotes.
function dexTargetFixedFee(p,quotes){
    const addr=addressKey(p.address),g=addressKey(p.gns_token||p.token),q=addressKey(p.quote_token);
    if(!addr||!g||!q||g===q||!p.block_hash||!Number.isInteger(p.block))return null;
    const rows=arr(quotes).filter(r=>r.chain===p.chain&&addressKey(r.address)===addr);
    if(rows.length!==1)return null;
    const r=rows[0],fee=r.fee_pips,venue=String(p.venue||'').toLowerCase();
    if(r.block!==p.block||r.block_hash!==p.block_hash||r.timestamp!==p.timestamp||addressKey(r.gns_token)!==g||addressKey(r.quote_token)!==q||!addressKey(r.factory)||!['simulated','quote_unavailable'].includes(r.status)||String(r.venue||'').toLowerCase()!==venue||!Number.isInteger(fee)||fee<0||fee>=1000000)return null;
    if((venue==='uniswap'||(p.chain==='base'&&venue==='uniswap-v3-base'))&&p.profile_kind==='concentrated_ticks'&&addressKey(r.quoter))return fee/1000000;
    if(venue==='traderjoe'&&p.profile_kind==='constant_product'&&r.pool_version==='joe_v1'&&r.quote_method==='constant_product_reserve_math'&&r.reserve_status==='observed'&&fee===3000&&String(r.total_reserve_gns)===String(p.total_reserve_gns)&&String(r.total_reserve_quote)===String(p.total_reserve_quote))return fee/1000000;
    return null;
}
function dexTargetWithFee(p,d,target,side,quotes){
    const fail=status=>({status,g:null,q:null,usd:null,fee:null,rate:null});
    if(d.status!=='Modeled')return fail(d.status);
    const f=dexTargetFixedFee(p,quotes),mark=dexQuoteMark(p),buy=side==='buy';
    if(f===null||!(mark>0))return fail('Fixed fee evidence unavailable');
    const a=1-f;
    let g=buy?d.g:d.g/a,q=buy?d.q/a:d.q;
    if(p.profile_kind==='constant_product'){
        // Input fees remain in pair reserves: (1+u)(1+a*u)=target/spot
        // for buys, or spot/target for sells. Stable positive quadratic root.
        const x=num(p.total_reserve_gns),y=num(p.total_reserve_quote),delta=Math.expm1(buy?Math.log(target)-Math.log(d.spot):Math.log(d.spot)-Math.log(target));
        const u=2*delta/(1+a+Math.sqrt((1+a)**2+4*a*delta));
        const out=a*u/(1+a*u);
        g=buy?x*out:x*u;q=buy?y*u:y*out;
    }
    const fee=(buy?q:g)*f,usd=q*mark;
    if(!(g>0&&q>0&&[g,q,fee,usd].every(Number.isFinite)))return fail('Invalid fee model');
    return {status:'Fixed fee modeled',g,q,usd,fee,rate:f};
}
function dexTargetFeeSummary(d,target,side,quotes=arr(a().gns_distribution?.dex_quotes?.rows)){
    const rows=d.rows.map(r=>({...dexTargetWithFee(r.pool,r,target,side,quotes),pool:r.pool})),valid=rows.filter(r=>r.status==='Fixed fee modeled'),sum=k=>valid.length?valid.reduce((n,r)=>n+r[k],0):null;
    const before=d.rows.filter((r,i)=>rows[i].status==='Fixed fee modeled'),base=k=>before.length?before.reduce((n,r)=>n+r[k],0):null;
    return {rows,modeled:valid.length,eligible:d.modeled,g:sum('g'),usd:sum('usd'),beforeG:base('g'),beforeUsd:base('usd')};
}
function dexTargetFeeDetails(d,target,side){
    const f=dexTargetFeeSummary(d,target,side),buy=side==='buy';
    return `<h4>Fee-inclusive target · fixed-fee subset</h4><p class="sub">${f.modeled}/${f.eligible} frictionless modeled pools have matching fixed fee evidence. Dynamic fees, rounding, gas, routing and market movements are excluded. This is not an executable quote.</p>`+kpis(tokenKpi(buy?'GNS acquired incl. fee model':'GNS input incl. fees',f.g),dollarKpi(buy?'Quote input incl. fees':'Quote output after fee model',f.usd),tokenKpi('GNS before fees · same pools',f.beforeG),dollarKpi('Quote USD before fees · same pools',f.beforeUsd)) +table(['Pool','Fee rate','GNS units','Quote units','Quote USD','Input fee (native)','Status'],f.rows,r=>[esc(chain(r.pool.chain)+' · '+(r.pool.venue||'DEX')+' · '+(r.pool.pair||r.pool.address)),r.rate===null?'—':fmt(r.rate*100,4)+'%',vaultAmount(r.g),vaultAmount(r.q),vaultDollar(r.usd),r.fee===null?'—':vaultAmount(r.fee)+' '+esc(buy?dexQuoteAsset(r.pool):'GNS'),esc(r.status)]);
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
    const title=(selectedChain==='all'?'Aggregated · four core chains':chain(selectedChain))+' · '+(side==='buy'?'Buy GNS':'Sell GNS')+' · '+unit;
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
    return `<div class="dex-custom-target">${controls}<p class="sub">${title} to ${esc('$'+dexPriceText(target))} · ${esc(fmt((target/ref-1)*100,2))}% vs reference · modeled subset, not an executable quote.</p>${kpis(tokenKpi(side==='buy'?'GNS acquired':'GNS sold',d.g,d.modeled+'/'+d.total+' pools modeled'),dollarKpi(side==='buy'?'Quote capital deposited':'Quote capital received',d.usd,'Gross USD, before fees'),kpi('Known custody modeled',c.share===null?'—':pct(c.share),d.already+' pools already beyond target'))}${researchDetails('dex/custom-target-pools','Per-pool amounts & exclusions',()=>table(['Pool','GNS units','Quote units','Asset','Quote USD','Status'],d.rows,r=>[esc(chain(r.pool.chain)+' · '+(r.pool.venue||'DEX')+' · '+(r.pool.pair||r.pool.address)),vaultAmount(r.g),vaultAmount(r.q),esc(dexQuoteAsset(r.pool)),vaultDollar(r.usd),esc(r.status)]))}${researchDetails('dex/custom-target-fees','Fee-inclusive estimate · fixed-fee subset',()=>dexTargetFeeDetails(d,target,side))}</div>`;
}
// Ownership attribution is a same-pin principal comparison, not pool custody.
// Legacy aggregates can be allocated only to a single pool. New exact per-NFT
// evidence supports multiple pools; never allocate by NFT count.
function basePolPoolPrincipals(d=data){
    if(!liquidityWalletConfirmed(d))return null;
    const base=provisionalTreasuryEvidence(d),combined=combinedPolPrincipal(d),group=combined?.e.lp.find(r=>r.chain==='base'&&r.role==='Protocol-owned liquidity wallet');
    if(!base.lp||!base.lp.funded||!group||group.gns===null||group.usd===null||Number(base.lp.gns)!==group.gns||base.lp.usd===null||Number(base.lp.usd)!==group.usd||d.aggregates.confirmed_custody.issues?.length!==0)return null;
    const positions=provisionalPositionRows(d.aggregates.provisional_treasury.lp_positions,base.lp.matched,base.lp.funded);
    if(!positions||positions.some(p=>arr(d.dex_positions).some(q=>q.chain==='base'&&addressKey(q.manager)===provisionalBaseManager&&/^\d+$/.test(String(q.id))&&BigInt(q.id)===BigInt(p.id))))return null;
    const pools=new Set(positions.filter(p=>BigInt(p.liquidity)>0n).map(p=>p.pool));
    const pin=arr(d.chains).find(p=>p.chain==='base'), stamp={block:pin.block,hash:pin.block_hash,timestamp:Date.parse(pin.utc)/1000};
    // New evidence is validated against every NFT identity and exact aggregate
    // raw units. Never fall back to guessed allocation for malformed evidence.
    if(d.aggregates.provisional_treasury.lp_principal_positions!=null){
        const rows=basePolPrincipalRows(d);if(rows===null)return null;
        const grouped=new Map();
        for(const p of rows){
            if(BigInt(p.liquidity_raw)===0n)continue;
            const group=grouped.get(p.pool)||{g:0n,u:0n,count:0};
            group.g+=BigInt(p.gns_raw);group.u+=BigInt(p.usdc_raw);group.count++;grouped.set(p.pool,group);
        }
        if(grouped.size!==pools.size)return null;
        return [...grouped].map(([pool,v])=>({pool,gns:Number(v.g)/1e18,quote:Number(v.u)/1e6,count:v.count,...stamp}));
    }
    if(pools.size!==1)return null;
    return [{pool:[...pools][0],gns:Number(base.lp.gns),quote:Number(base.lp.usdc),count:base.lp.funded,...stamp}];
}
// Compatibility helper for the legacy single-pool reference.
function basePolPoolPrincipal(d=data){const rows=basePolPoolPrincipals(d);return rows?.length===1?rows[0]:null;}
function dexOwnershipRows(profiles,models=dexInventoryAggregate(profiles,'full').pools,includeBase=false){
    const pins=new Map(arr(data.chains).map(r=>[r.chain,r])),positions=arr(data.dex_positions),ids=new Map();
    for(const p of positions){const k=p.chain+'/'+addressKey(p.manager)+'/'+String(p.id);ids.set(k,(ids.get(k)||0)+1);}
    const basePools=new Map((includeBase?basePolPoolPrincipals():null)?.map(p=>[p.pool,p])||[]), poolCounts=new Map();
    for(const r of models){const k=r.chain+'/'+addressKey(r.address);poolCounts.set(k,(poolCounts.get(k)||0)+1);}
    return models.filter(r=>(r.full||r.reserve)&&poolCounts.get(r.chain+'/'+addressKey(r.address))===1).map(r=>{
        const pin=pins.get(r.chain),gns=addressKey(r.gns_token),quote=addressKey(r.quote_token),pool=addressKey(r.address),matched=positions.filter(p=>p.chain===r.chain&&addressKey(p.pool)===pool);
        let pg=0,pq=0,ok=0;const same=pin?.block_hash===r.block_hash&&pin?.block===r.block&&!!pin?.block_hash;
        for(const p of matched){const k=p.chain+'/'+addressKey(p.manager)+'/'+String(p.id),tokens=arr(p.tokens),g=tokens.filter(t=>addressKey(t.token)===gns),q=tokens.filter(t=>addressKey(t.token)===quote),gv=num(g[0]?.principal),qv=num(q[0]?.principal);
            if(!polPrincipalConsistent(p)||!same||!gns||!quote||gns===quote||!addressKey(pin?.configured_treasury)||addressKey(p.owner)!==addressKey(pin.configured_treasury)||!addressKey(p.manager)||p.id==null||ids.get(k)!==1||p.block!==pin.block||p.block_utc!==pin.utc||tokens.length!==2||g.length!==1||q.length!==1||gv===null||qv===null||gv<0||qv<0)continue;
            pg+=gv;pq+=qv;ok++;
        }
        const within=(g,q)=>Number.isFinite(r.g)&&Number.isFinite(r.q)&&g<=r.g+Math.max(1e-8,r.g*1e-9)&&q<=r.q+Math.max(1e-8,r.q*1e-9);
        const base=basePools.get(pool);
        const baseMatched=!!(base&&r.chain==='base'&&pool===base.pool&&gns===provisionalBaseGns&&quote===provisionalBaseUsdc&&same&&r.block===base.block&&r.block_hash===base.hash&&num(r.timestamp)===base.timestamp&&Number.isFinite(base.timestamp)&&r.full&&ok===matched.length&&within(pg+base.gns,pq+base.quote));
        if(baseMatched){pg+=base.gns;pq+=base.quote;ok+=base.count;}
        const expected=matched.length+(baseMatched?base.count:0),valid=ok>0&&ok===expected&&within(pg,pq);
        if(valid){pg=Math.min(pg,r.g);pq=Math.min(pq,r.q);}
        return {r,matched:expected,ok,baseMatched,gns:valid?pg:null,quote:valid?pq:null,remainingGns:valid?Math.max(0,r.g-pg):null,remainingQuote:valid?Math.max(0,r.q-pq):null,share:valid&&r.g>0?100*pg/r.g:null};
    });
}
function dexOwnershipSummary(rows){
    const matched=rows.filter(r=>r.gns!==null),total=rows.reduce((s,r)=>s+r.r.g,0),den=matched.reduce((s,r)=>s+r.r.g,0),own=matched.length?matched.reduce((s,r)=>s+r.gns,0):null;
    return {own,total,den,share:own!==null&&den>0?100*own/den:null,minimum:own!==null&&total>0?100*own/total:null};
}
function dexOwnershipPanel(){
    const profiles=dexPoolProfiles(),rows=dexOwnershipRows(profiles,undefined,true),baseMatched=rows.some(r=>r.baseMatched),verified=rows.filter(r=>r.gns!==null),s=dexOwnershipSummary(rows);
    return panel(liquidityWalletConfirmed()&&!baseMatched?'Safe-only vs unattributed LP principal':'Protocol-owned vs other LP principal',(liquidityWalletConfirmed()?(baseMatched?'Includes matched confirmed Base liquidity-wallet principal. ':'Previous Safe scope only; confirmed Base liquidity wallet is not included in this modeled selection. Unattributed principal may therefore include its positions. '):'')+'Identified configured-treasury NFT positions at the same chain pin. Address custody is not proof of beneficial ownership. Other principal means not attributed to identified protocol positions; it is not proof of third-party beneficial ownership. Collectibles and contract balances are excluded.',kpis(tokenKpi('Identified POL GNS',s.own,'Matched principal'),kpi('POL share · matched',pct(s.share),'Matched principal only'),kpi('Minimum identified share · modeled',pct(s.minimum),'Unknown ownership remains unknown'))+`<p class="sub">${verified.length}/${rows.length} full-profile pools with comparable identified protocol positions. Pools without matching positions are unknown, not zero ownership.</p>`+table(['Pool','Protocol GNS','Other GNS principal','Protocol GNS share','Protocol quote units','Other quote units','Quote asset','Matched positions'],rows,r=>[esc(chain(r.r.chain)+' · '+(r.r.venue||'DEX')+' · '+(r.r.pair||r.r.address)),vaultAmount(r.gns),vaultAmount(r.remainingGns),r.share===null?'—':pct(r.share),vaultAmount(r.quote),vaultAmount(r.remainingQuote),esc(dexQuoteAsset(r.r)),r.ok+'/'+r.matched]));
}
function dexHistoryPoolKey(r){const address=addressKey(r?.address),gns=addressKey(r?.gns_token),quote=addressKey(r?.quote_token);return r?.chain&&address&&gns&&quote&&gns!==quote&&['concentrated_ticks','liquidity_book','constant_product'].includes(r.kind)?[r.chain,address,gns,quote,r.kind].join('/'):null;}
function dexHistoryMap(day){const map=new Map(),seen=new Set();for(const r of dexScope(arr(day?.pools))){const k=dexHistoryPoolKey(r);if(!k)continue;if(seen.has(k)){map.delete(k);continue;}seen.add(k);map.set(k,r);}return map;}
function dexHistoryValue(row,key,band){const v=num(row?.bands?.[band]?.[key]);return v!==null&&v>=0?v:null;}
function dexHistoryDays(){const end=Date.parse(data.observed_at),h=a().dex_liquidity_history;if(h?.schema!==1||!Number.isFinite(end))return [];const seen=new Set(),dupes=new Set(),rows=[];for(const r of arr(h.days)){const t=Date.parse(r?.observed_at);if(!Number.isFinite(t)||t>end||new Date(t).toISOString().slice(0,10)!==r.day||!Array.isArray(r.pools))continue;if(seen.has(r.day))dupes.add(r.day);seen.add(r.day);rows.push(r);}return rows.filter(r=>!dupes.has(r.day)).sort((a,b)=>a.day.localeCompare(b.day));}
// Compare a fixed cohort independently for each direction. Pool-relative targets
// are not a simultaneous market-wide execution at a common USD target.
function dexHistoricalDepth(days,from,to,band){
    const start=dexHistoryMap(from),end=dexHistoryMap(to),range=days.filter(r=>r.day>=from.day&&r.day<=to.day);
    const value=(r,side,k)=>{const v=num(r?.depth?.[band]?.[side]?.[k]);return v!==null&&v>0?v:null;};
    const rows=['buy','sell'].map(side=>{const keys=[...start.keys()].filter(k=>end.has(k)&&['gns','quote_usd'].every(f=>value(start.get(k),side,f)!==null&&value(end.get(k),side,f)!==null));const total=(m,f)=>keys.length&&keys.every(k=>value(m.get(k),side,f)!==null)?keys.reduce((s,k)=>s+value(m.get(k),side,f),0):null;return {side,keys,history:range.map(d=>{const m=dexHistoryMap(d);return {day:d.day,gns:total(m,'gns'),usd:total(m,'quote_usd')};})};});
    return rows;
}
// A common endpoint cohort across every available sell band. Older archives
// may lack 1% and 2%; those bands are withheld, not substituted with 5%.
function dexHistoricalSellCapacity(days,from,to){
    const bands=[1,2,5,10],start=dexHistoryMap(from),end=dexHistoryMap(to),range=days.filter(r=>r.day>=from.day&&r.day<=to.day);
    const value=(r,b,f)=>{const v=num(r?.depth?.[b]?.sell?.[f]);return v!==null&&v>=0?v:null;};
    const valid=(r,b)=>['gns','quote_usd'].every(f=>value(r,b,f)!==null);
    const candidates=bands.map(b=>({band:b,keys:[...start.keys()].filter(k=>valid(start.get(k),b)&&valid(end.get(k),b))}));
    const available=candidates.filter(r=>r.keys.length),keys=available.length?available[0].keys.filter(k=>available.every(r=>r.keys.includes(k))):[];
    const maps=range.map(d=>({day:d.day,map:dexHistoryMap(d)}));
    const series=candidates.map(r=>({...r,history:maps.map(({day,map})=>{const ok=keys.length&&r.keys.length&&keys.every(k=>valid(map.get(k),r.band));return {day,gns:ok?keys.reduce((sum,k)=>sum+value(map.get(k),r.band,'gns'),0):null,usd:ok?keys.reduce((sum,k)=>sum+value(map.get(k),r.band,'quote_usd'),0):null};})}));
    return {keys,series};
}
function dexHistoricalSellCapacityPanel(days,from,to){
    if(from.day>to.day)return '';
    const {keys,series}=dexHistoricalSellCapacity(days,from,to),last=r=>r.history.at(-1),first=r=>r.history[0];
    const change=r=>{const a=first(r)?.gns,b=last(r)?.gns;return a!=null&&b!=null&&a>0?100*(b/a-1):null;};
    return `<h3>Historical GNS sell capacity</h3><p class="sub">Primary liquidity measure · modeled GNS input until each pool price falls by 1%, 2%, 5% or 10% from its own spot. ${keys.length} identical pools across all available bands at both selected endpoints. Missing interior pool data breaks the series. Before fees; Liquidity Book targets exclude the landing bin. Not a guaranteed routed execution or a common market-wide target.</p>`+table(['Price decline','GNS start','GNS end','GNS change','Gross proceeds · USD end','Endpoint candidates'],series,r=>['−'+r.band+'%',vaultAmount(first(r)?.gns),vaultAmount(last(r)?.gns),pct(change(r)),vaultDollar(last(r)?.usd),r.keys.length+' pools'])+(keys.length?chartGroup(...series.filter(r=>r.keys.length).map(r=>chart('GNS sell capacity · −'+r.band+'%',r.history,'gns',compactAmountLabel))):'<p class="empty">No common endpoint cohort for the available bands.</p>')+(series.some(r=>!r.keys.length)?'<p class="sub">Some bands have no comparable endpoint evidence. Older archives may contain only 5%, 10% and 25%; republish retained full profiles with Monitor v0.7.167 or later. No band is extrapolated.</p>':'');
}
function dexHistoricalDepthPanel(days,from,to,band){
    if(from.day>to.day)return '';
    const rows=dexHistoricalDepth(days,from,to,band);
    const label=r=>r.side==='buy'?'Buy to +'+band+'%':'Sell to −'+band+'%';
    if(!rows.some(r=>r.keys.length))return '<h3>Historical price impact</h3><p class="empty">No comparable modeled depth observations yet. Republish with Monitor 0.7.102 or later; missing profiles remain unavailable.</p>';
    return `<h3>Historical price impact</h3><p class="sub">Frictionless pool-relative targets; each pool moves from its own spot. Not a common market-wide target. Liquidity Book figures are lower bounds before entering the target bin. Missing dates remain gaps.</p>${table(['Direction','Matched pools','Quote USD start','Quote USD end','GNS start','GNS end'],rows,r=>[label(r),r.keys.length,vaultDollar(r.history[0]?.usd),vaultDollar(r.history.at(-1)?.usd),vaultAmount(r.history[0]?.gns),vaultAmount(r.history.at(-1)?.gns)])}${rows.filter(r=>r.keys.length).map(r=>chartGroup(chart(label(r)+' · quote USD',r.history,'usd'),chart(label(r)+' · GNS units',r.history,'gns',compactAmountLabel))).join('')}`;
}
// Composition changes in matched inventories are not evidence of transfers or LP migration.
function dexHistoricalDistribution(from,to,group){
    const start=dexHistoryMap(from),end=dexHistoryMap(to),groups=new Map();
    const value=(r,k)=>{const v=num(r?.[k]);return v!==null&&v>=0?v:null;};
    const key=r=>group==='chain'?String(r.chain):typeof r.venue==='string'&&r.venue.trim()?r.venue.trim().toLowerCase():null;
    for(const [k,x] of start){const y=end.get(k),id=key(x);if(!y||!id||id!==key(y)||['gns','quote_usd'].some(f=>value(x,f)===null||value(y,f)===null))continue;
        const row=groups.get(id)||{id,n:0,gnsStart:0,gnsEnd:0,quoteStart:0,quoteEnd:0};row.n++;row.gnsStart+=value(x,'gns');row.gnsEnd+=value(y,'gns');row.quoteStart+=value(x,'quote_usd');row.quoteEnd+=value(y,'quote_usd');groups.set(id,row);
    }
    const rows=[...groups.values()],gs=rows.reduce((s,r)=>s+r.gnsStart,0),ge=rows.reduce((s,r)=>s+r.gnsEnd,0);
    return rows.sort((a,b)=>b.gnsEnd-a.gnsEnd).map(r=>({...r,shareStart:gs>0?100*r.gnsStart/gs:null,shareEnd:ge>0?100*r.gnsEnd/ge:null,shareChange:gs>0&&ge>0?100*(r.gnsEnd/ge-r.gnsStart/gs):null}));
}
function dexHistoricalDistributionPanel(from,to){
    if(from.day>to.day)return '';
    const render=group=>{const rows=dexHistoricalDistribution(from,to,group);return rows.length?table([group==='chain'?'Network':'DEX','Pools','GNS start','GNS end','GNS change','GNS share start','GNS share end','Share change (pp)','Quote USD change'],rows,r=>[esc(group==='chain'?chain(r.id):r.id),r.n,vaultAmount(r.gnsStart),vaultAmount(r.gnsEnd),vaultAmount(r.gnsEnd-r.gnsStart),r.shareStart===null?'—':pct(r.shareStart),r.shareEnd===null?'—':pct(r.shareEnd),r.shareChange===null?'—':fmt(r.shareChange,2),vaultDollar(r.quoteEnd-r.quoteStart)]):'<p class="empty">No comparable priced full profiles with this attribution.</p>';};
    return `<h3>Liquidity distribution changes</h3><p class="sub">Full principal of the same priced pools at both dates, grouped independently by network and DEX. Shares refer to the matched GNS inventory, not total market custody. New or missing pools are excluded; quote USD changes include price movements. This is not evidence of cross-chain transfers or actual LP migration.</p><h4>By network</h4>${render('chain')}<h4>By DEX</h4>${render('venue')}`;
}
// Fix pool identity and coverage at both endpoints; a missing interior value
// creates a gap, rather than a false change caused by a different cohort.
function dexHistoricalInventorySeries(days,from,to){
    const start=dexHistoryMap(from),end=dexHistoryMap(to),valid=(r,k)=>{const v=num(r?.[k]);return v!==null&&v>=0?v:null;};
    const keys=[...start.keys()].filter(k=>['gns','quote_usd'].every(f=>valid(start.get(k),f)!==null&&valid(end.get(k),f)!==null));
    const total=(m,f)=>keys.length&&keys.every(k=>valid(m.get(k),f)!==null)?keys.reduce((s,k)=>s+valid(m.get(k),f),0):null;
    return {keys,history:days.filter(d=>d.day>=from.day&&d.day<=to.day).map(d=>{const m=dexHistoryMap(d);return {day:d.day,gns:total(m,'gns'),quote:total(m,'quote_usd')};})};
}
function dexHistoricalInventoryPanel(days,from,to){
    if(from.day>to.day)return '';
    const {keys,history}=dexHistoricalInventorySeries(days,from,to);
    if(!keys.length)return '<h3>Full pool liquidity over time</h3><p class="empty">No comparable priced full profiles.</p>';
    const start=history[0],end=history.at(-1),change=(k)=>start[k]!==null&&end[k]!==null?end[k]-start[k]:null;
    return `<h3>Full pool liquidity over time</h3><p class="sub">${keys.length} matched priced pools at both endpoints. Missing pool observations break the trend. GNS is in native units; quote inventory uses each day’s USD marks. These changes do not establish deposits or withdrawals.</p>${kpis(tokenKpi('GNS inventory change',change('gns'),'Selected dates'),dollarKpi('Quote inventory change',change('quote'),'Includes price effects'))}${chartGroup(chart('Full GNS principal / reserves',history,'gns',compactAmountLabel),chart('Full quote principal / reserves · USD',history,'quote'))}`;
}
// Use a single shared cohort for both directions when computing imbalance.
function dexDepthBalanceSeries(days,from,to,band){
    const start=dexHistoryMap(from),end=dexHistoryMap(to),value=(r,side)=>{const v=num(r?.depth?.[band]?.[side]?.quote_usd);return v!==null&&v>0?v:null;};
    const keys=[...start.keys()].filter(k=>['buy','sell'].every(side=>value(start.get(k),side)!==null&&value(end.get(k),side)!==null));
    const history=days.filter(d=>d.day>=from.day&&d.day<=to.day).map(d=>{const m=dexHistoryMap(d),ok=keys.length&&keys.every(k=>['buy','sell'].every(side=>value(m.get(k),side)!==null));if(!ok)return {day:d.day,buy:null,sell:null,ratio:null};const total=side=>keys.reduce((s,k)=>s+value(m.get(k),side),0),buy=total('buy'),sell=total('sell');return {day:d.day,buy,sell,ratio:sell/buy};});
    return {keys,history};
}
function dexDepthBalancePanel(days,from,to,band){
    const r=dexDepthBalanceSeries(days,from,to,band);if(!r.keys.length)return '';
    return `<h3>Two-sided liquidity balance · ±${band}%</h3><p class="sub">${r.keys.length} identical pools in both directions. Bid/ask ratio = gross sale proceeds for −${band}% divided by gross buy cost for +${band}%. Above 1 means more modeled downside quote liquidity than upside cost, not a price forecast.</p>`+chart('Bid / ask quote depth ratio',r.history,'ratio',v=>fmt(v,2)+'×');
}
// Match full principal and band inventory at both endpoints before comparing shares.
function dexHistoricalConcentration(start,end){
    const valid=(r,b)=>['gns','quote_usd'].every(f=>{const total=num(r?.[f]),v=dexHistoryValue(r,f,b);return total!==null&&total>=0&&v!==null&&v<=total+Math.max(1e-8,total*1e-9);});
    return ['1','2','5','10','25'].map(b=>{const keys=[...start.keys()].filter(k=>valid(start.get(k),b)&&valid(end.get(k),b));const share=(m,f)=>{const total=keys.reduce((s,k)=>s+num(m.get(k)[f]),0);return total>0?100*keys.reduce((s,k)=>s+dexHistoryValue(m.get(k),f,b),0)/total:null;};return {b,n:keys.length,gs:share(start,'gns'),ge:share(end,'gns'),qs:share(start,'quote_usd'),qe:share(end,'quote_usd')};});
}
function dexHistoricalConcentrationPanel(start,end){
    const pp=(x,y)=>x===null||y===null?'—':fmt(y-x,2)+' pp';
    return '<h3>Matched concentration changes</h3><p class="sub">Same pools at both dates for each band; cohorts may differ across bands. Changes are percentage points, not capital flows.</p>'+table(['Range','Matched pools','GNS start','GNS end','GNS change','Quote share start','Quote share end','Quote change'],dexHistoricalConcentration(start,end),r=>['±'+r.b+'%',r.n,pct(r.gs),pct(r.ge),pp(r.gs,r.ge),pct(r.qs),pct(r.qe),pp(r.qs,r.qe)]);
}
function dexHistoricalCohortPanel(start,end,matched){
    const keys=new Set(matched),rows=[];
    for(const [k,r] of start)if(!keys.has(k))rows.push({r,status:end.has(k)?'Missing comparable band values':'Start only'});
    for(const [k,r] of end)if(!start.has(k))rows.push({r,status:'End only'});
    return rows.length?researchDetails('dex/history-cohort-exclusions','Why pools are excluded from the comparison ('+rows.length+')',()=>'<p class="sub">Presence refers to validated historical profiles, not pool creation or closure.</p>'+table(['Network','Pool','Comparison status'],rows,({r,status})=>[esc(chain(r.chain)),addressLink(r.chain,r.address),esc(status)])):'';
}
function dexMissingDatesPanel(){
    const h=a().dex_liquidity_history,raw=h?.missing_observation_dates;
    if(!Array.isArray(raw)||h.schema!==1)return '';
    const text=reconciliationGapDates(raw,h.window_start,String(data.observed_at).slice(0,10)+'Z');
    return researchDetails('dex/missing-dates','Missing daily liquidity observations',()=>'<p class="sub">Dates without any retained eligible pool summary; not a measure of complete pool coverage. Missing is not zero.</p><p>'+text+'</p>');
}
function dexHistoricalLiquidityPanel(){
    const days=dexHistoryDays();if(!days.length)return panel('Historical liquidity','Daily pinned observations · comparable pool profiles only.','<p class="empty">No retained historical liquidity summaries yet. Publish with Monitor 0.7.99 or later.</p>'+dexMissingDatesPanel());
    const retention=a().dex_liquidity_history?.retention_days;
    const coverage=`${days.length} retained daily observations · ${esc(days[0].day)} to ${esc(days.at(-1).day)}${Number.isSafeInteger(retention)&&retention>0?' · '+retention+'-day retention limit':''}. Observation count does not establish complete pool coverage.`;
    const from=days.find(r=>r.day===dexHistoryFrom)||days[0],to=days.find(r=>r.day===dexHistoryTo)||days.at(-1),start=dexHistoryMap(from),end=dexHistoryMap(to),band=['1','2','5','10','25'].includes(dexHistoryBand)?dexHistoryBand:'10';
    const opts=(id,label,chosen,values)=>`<label for="${id}">${label}</label><select id="${id}">${values.map(([k,t])=>`<option value="${esc(k)}" ${chosen===k?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
    const controls=`<div class="filters">${opts('dexHistoryFrom','From',from.day,days.map(r=>[r.day,r.day]))}${opts('dexHistoryTo','To',to.day,days.map(r=>[r.day,r.day]))}${opts('dexHistoryBand','Around each pool spot',band,['1','2','5','10','25'].map(b=>[b,'±'+b+'%']))}</div>`;
    const value=(r,key)=>dexHistoryValue(r,key,band),pairs=[...start].filter(([k,r])=>end.has(k)&&['gns','quote_usd'].every(f=>value(r,f)!==null&&value(end.get(k),f)!==null)),keys=pairs.map(([k])=>k);
    const total=(map,field)=>keys.length&&keys.every(k=>value(map.get(k),field)!==null)?keys.reduce((s,k)=>s+value(map.get(k),field),0):null;
    const history=days.filter(r=>r.day>=from.day&&r.day<=to.day).map(r=>{const m=dexHistoryMap(r);return {day:r.day,gns:total(m,'gns'),quote:total(m,'quote_usd')};});
    const currentRows=[...end.values()].filter(r=>r.bands),concentration=['1','2','5','10','25'].map(b=>{const good=currentRows.filter(r=>['gns','quote_usd'].every(f=>dexHistoryValue(r,f,b)!==null&&num(r[f])!==null&&num(r[f])>=0));const sum=(f)=>good.length?good.reduce((s,r)=>s+dexHistoryValue(r,f,b),0):null;const g=sum('gns'),q=sum('quote_usd'),gt=good.reduce((s,r)=>s+Number(r.gns),0),qt=good.reduce((s,r)=>s+Number(r.quote_usd),0);return {b,g,q,gs:gt>0?100*g/gt:null,qs:qt>0?100*q/qt:null,n:good.length};});
    const conc=table(['Relative range','GNS inventory','GNS share','Quote inventory USD','Quote share','Pools priced'],concentration,r=>['±'+r.b+'%',vaultAmount(r.g),r.gs===null?'—':pct(r.gs),vaultDollar(r.q),r.qs===null?'—':pct(r.qs),r.n+'/'+currentRows.length]);
    const change=(x,y,k)=>{const a=value(x,k),b=value(y,k);return a===null||b===null?null:b-a;};
    const comparison=from.day>to.day?'<p class="empty">Select an earlier start date.</p>':`<p class="sub">${keys.length} comparable priced pools · ${start.size} starting / ${end.size} ending full profiles. Relative ranges follow each pool’s observed spot; price movements can change principal without deposits or withdrawals. Concentration shares use full principal of the same priced pools.</p>${chartGroup(chart('GNS inventory within ±'+band+'%',history,'gns',compactAmountLabel),chart('Quote inventory within ±'+band+'% · USD',history,'quote'))}${table(['Pool','GNS start','GNS end','GNS change','Quote USD start','Quote USD end','Quote USD change'],pairs,([k,x])=>{const y=end.get(k);return [esc(chain(x.chain))+' · '+addressLink(x.chain,x.address,x.address.slice(0,8)+'…'+x.address.slice(-4)),vaultAmount(value(x,'gns')),vaultAmount(value(y,'gns')),vaultAmount(change(x,y,'gns')),vaultDollar(value(x,'quote_usd')),vaultDollar(value(y,'quote_usd')),vaultDollar(change(x,y,'quote_usd'))];})}`;
    return panel('Historical liquidity','Full tick/bin profiles only for near-spot inventory. Constant-product reserves have no finite price band.',`<p class="sub">${coverage}</p>`+dexMissingDatesPanel()+controls+dexHistoricalSellCapacityPanel(days,from,to)+`<h3>Liquidity concentration · ${esc(to.day)}</h3>${conc}${from.day<=to.day?dexHistoricalConcentrationPanel(start,end):''}<h3>Comparable historical inventory</h3>${comparison}${from.day<=to.day?dexHistoricalCohortPanel(start,end,keys):''}${dexHistoricalDepthPanel(days,from,to,band)}${from.day<=to.day?dexDepthBalancePanel(days,from,to,band):''}${dexHistoricalInventoryPanel(days,from,to)}${from.day<=to.day?researchDetails('dex/history-distribution','Liquidity distribution by network and DEX',()=>dexHistoricalDistributionPanel(from,to)):''}<p class="sub">Inventory is not executable depth. Changes in USD quote inventory include price effects. Missing pools and days are excluded, never zero-filled; this does not establish liquidity additions or removals.</p>`);
}

// The event series is independent of snapshot valuation and contains only scanned windows.
// Use compact all-retained event dates only when the producer's scope and counts validate.
function dexRetainedDaily(p,field,end){
    const s=p.daily_summary;if(s?.schema!==1||s.status!=='available'||!Number.isSafeInteger(s.windows)||s.windows!==p.retained_windows||s.windows<p.windows.length||!Array.isArray(s.days))return null;
    if(!s.windows)return s.days.length===0&&s.first_timestamp===null&&s.last_timestamp===null?s:null;
    if(!Number.isSafeInteger(s.first_timestamp)||!Number.isSafeInteger(s.last_timestamp)||s.first_timestamp<0||s.last_timestamp<s.first_timestamp||s.last_timestamp>end||s.first_timestamp>p.windows[0]?.from_timestamp||s.last_timestamp!==p.windows.at(-1)?.to_timestamp)return null;
    const allowed=field==='dex_fee_history'?['fee']:field==='dex_swap_history'?['buy','sell','ambiguous']:['add','remove','collect'];let prev='';
    for(const d of s.days){const t=Date.parse(d.day);if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==d.day||d.day<=prev||t/1000>s.last_timestamp||(t+86400000)/1000<=s.first_timestamp||!Number.isSafeInteger(d.window_days)||d.window_days<1||d.window_days>s.windows||!d.actions||typeof d.actions!=='object'||!Object.keys(d.actions).length)return null;prev=d.day;
        for(const [k,v] of Object.entries(d.actions)){if(!allowed.includes(k)||!Number.isSafeInteger(v?.events)||v.events<1||!Number.isSafeInteger(v.observations)||v.observations<1||v.observations>d.window_days||v.events<v.observations||!Number.isSafeInteger(v.priced_observations)||v.priced_observations<0||v.priced_observations>v.observations||dexEventAmount([v],'gns')===null||dexEventAmount([v],'quote')===null)return null;
            if((v.priced_observations>0)!==(v.quote_turnover_usd_estimate!=null)||v.priced_observations>0&&(field!=='dex_swap_history'||k==='ambiguous'||dexEventAmount([v],'quote_turnover_usd_estimate')===null))return null;
        }
    }
    // A compact summary must include at least the published detail observations.
    const byDay=new Map(s.days.map(d=>[d.day,d]));const details=new Map();
    for(const w of p.windows)for(const d of w.days){const a=details.get(d.day)||{count:0,actions:{}};a.count++;for(const [k,v] of Object.entries(d.actions||{}))(a.actions[k]??=[]).push(v);details.set(d.day,a);}
    const complete=s.windows===p.windows.length;
    if(complete&&s.days.length!==details.size)return null;
    for(const [day,a] of details){const d=byDay.get(day);if(!d||d.window_days<a.count||complete&&(d.window_days!==a.count||Object.keys(d.actions).length!==Object.keys(a.actions).length))return null;
        for(const [k,vs] of Object.entries(a.actions)){const v=d.actions[k],count=vs.reduce((n,x)=>n+Number(x.events||0),0);if(!v||v.observations<vs.length||v.events<count||complete&&(v.observations!==vs.length||v.events!==count))return null;
            for(const k of ['gns','quote']){const detail=dexEventAmount(vs,k),cmp=dexEventAmountCompare(v[k],detail);if(detail===null||cmp<0||complete&&cmp!==0)return null;}
            const priced=vs.filter(x=>x.quote_turnover_usd_estimate!=null);if(v.priced_observations<priced.length||complete&&v.priced_observations!==priced.length)return null;
            if(priced.length){const detail=dexEventAmount(priced,'quote_turnover_usd_estimate'),cmp=dexEventAmountCompare(v.quote_turnover_usd_estimate,detail);if(detail===null||cmp<0||complete&&cmp!==0)return null;}
        }
    }
    return s;
}
function dexEventAmountCompare(a,b){const x=dexEventAmount([{v:a}],'v'),y=dexEventAmount([{v:b}],'v');if(x===null||y===null)return -1;const [xi,xf='']=x.split('.'),[yi,yf='']=y.split('.'),n=Math.max(xf.length,yf.length),l=BigInt(xi+xf.padEnd(n,'0')),r=BigInt(yi+yf.padEnd(n,'0'));return l<r?-1:l>r?1:0;}
function dexEventDays(p){return p.retainedDaily?p.retainedDaily.days:p.windows.flatMap(w=>arr(w.days).filter(d=>{const t=Date.parse(d.day);return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===d.day&&t/1000<=w.to_timestamp&&(t+86400000)/1000>w.from_timestamp;}));}
function dexEventValues(p,k){return dexEventDays(p).flatMap(d=>d.actions?.[k]?[d.actions[k]]:[]);}
function dexEventAccountingNote(pools){const full=pools.filter(p=>p.retainedDaily),n=pools.reduce((s,p)=>s+(p.retainedDaily?.windows??p.windows.length),0),detail=pools.reduce((s,p)=>s+p.windows.length,0);return `<p class="sub">Accounting scope: ${n} retained scan windows (${full.length}/${pools.length} pools with validated all-retained summaries); ${detail} published detail windows. ${full.some(p=>p.retainedDaily.windows)?`All-retained summary envelope: ${esc(dt(new Date(Math.min(...full.filter(p=>p.retainedDaily.windows).map(p=>p.retainedDaily.first_timestamp))*1000).toISOString()))} – ${esc(dt(new Date(Math.max(...full.filter(p=>p.retainedDaily.windows).map(p=>p.retainedDaily.last_timestamp))*1000).toISOString()))}. `:''}${full.length<pools.length?'Other pools use published detail only (older or invalid summary). ':''}Fee and block-level detail tables remain limited to published windows. Not complete daily coverage.</p>`;}
function dexEventPools(field='dex_event_history'){
    const h=a()[field];if(h?.schema!==1)return [];
    const end=Date.parse(data.observed_at)/1000,seen=new Set(),dupes=new Set(),out=[];
    for(const p of dexScope(arr(h.pools))){
        const address=addressKey(p.address),g=addressKey(p.gns_token),q=addressKey(p.quote_token),key=p.chain+'/'+address;
        if(!address||!g||!q||g===q||!['v3','joe_v1','lb_v2_1','quickswap_v2','aerodrome_volatile'].includes(p.kind)||!Number.isSafeInteger(p.snapshot_block))continue;
        if(field==='dex_fee_history'&&p.kind!=='aerodrome_volatile')continue;
        if(seen.has(key)){dupes.add(key);continue;}seen.add(key);
        let last=-1,invalid=false;const windows=[];
        for(const w of arr(p.windows)){
            if(!Number.isSafeInteger(w.from_block)||!Number.isSafeInteger(w.to_block)||w.from_block<0||w.from_block<=last||w.to_block<w.from_block||w.to_block>p.snapshot_block||!Number.isSafeInteger(w.from_timestamp)||!Number.isSafeInteger(w.to_timestamp)||w.from_timestamp<0||w.to_timestamp<w.from_timestamp||w.to_timestamp>end||!Array.isArray(w.days)){invalid=true;break;}
            if(field==='dex_fee_history'&&(w.fee_evidence!=='aerodrome_fees_event_v1'||w.days.some(d=>{const t=Date.parse(d.day),v=d.actions?.fee;return !Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==d.day||t/1000>w.to_timestamp||(t+86400000)/1000<=w.from_timestamp||Object.keys(d.actions||{}).length!==1||!Number.isSafeInteger(v?.events)||v.events<1||dexEventAmount([v],'gns')===null||dexEventAmount([v],'quote')===null;})||new Set(w.days.map(d=>d.day)).size!==w.days.length)){invalid=true;break;}
            last=w.to_block;windows.push(w);
        }
        if(!invalid){const pool={...p,windows};pool.retainedDaily=dexRetainedDaily(pool,field,end);out.push(pool);}
    }
    return out.filter(p=>!dupes.has(p.chain+'/'+addressKey(p.address)));
}
// Coverage is calculated from validated published block ranges, not inferred dates.
function dexEventCoverage(p){
    const w=p.windows,retained=Number.isSafeInteger(p.retained_windows)&&p.retained_windows>=w.length?p.retained_windows:null;
    if(!w.length)return {status:'Not scanned',blocks:null,gaps:null,lag:null,omitted:retained};
    const blocks=w.reduce((n,r)=>n+r.to_block-r.from_block+1,0),first=w[0].from_block,last=w.at(-1).to_block;
    const gaps=last-first+1-blocks,lag=p.snapshot_block-last,omitted=retained===null?null:retained-w.length;
    return {status:gaps?'Internal block gaps':omitted>0?'Publication limited':'Continuous published span',blocks,gaps,lag,omitted};
}
function dexEventCoverageTable(pools,row){
    if(!pools.length)return '';
    const date=t=>dt(new Date(t*1000).toISOString());
    return table(['Pool','Coverage','First observed','Last observed','Scanned blocks','Internal gap blocks','Blocks to snapshot','Older windows omitted'],pools,p=>{
        const c=dexEventCoverage(p);return [row(p),esc(c.status),p.windows.length?esc(date(p.windows[0].from_timestamp)):'—',p.windows.length?esc(date(p.windows.at(-1).to_timestamp)):'—',fmt(c.blocks,0),fmt(c.gaps,0),fmt(c.lag,0),fmt(c.omitted,0)];
    });
}
function dexEventExclusions(field){
    const rows=dexScope(arr(a()[field]?.excluded));
    return rows.length?table(['Network','Excluded pool','Reason'],rows,p=>[esc(chain(p.chain)),addressLink(p.chain,p.address),esc(p.reason)]):'';
}
function dexEventCoverageNote(field,pools){
    const h=a()[field];if(h?.schema!==1)return '<p class="sub">Event coverage metadata unavailable in this snapshot.</p>';
    const scanned=pools.filter(p=>p.windows.length),windows=scanned.flatMap(p=>p.windows),first=windows.length?Math.min(...windows.map(w=>w.from_timestamp)):null,last=windows.length?Math.max(...windows.map(w=>w.to_timestamp)):null,limited=scanned.filter(p=>dexEventCoverage(p).omitted>0).length,gapped=scanned.filter(p=>dexEventCoverage(p).gaps>0).length;
    return `<p class="sub">${scanned.length}/${pools.length} supported pools have published scans · ${gapped} with internal gaps · ${limited} with older windows omitted. ${first!==null?`Observed scan envelope: ${esc(dt(new Date(first*1000).toISOString()))} – ${esc(dt(new Date(last*1000).toISOString()))} (${fmt((last-first)/3600,1)} hours). Individual pool coverage differs. `:''}Blocks to snapshot include confirmation delay and any backlog. Continuous published spans do not prove complete daily or lifetime coverage.${Number.isSafeInteger(h?.retention_days)?' Publication lookback: '+h.retention_days+' days.':''}</p>`;
}
function dexEventAmount(items,field){
    // Sum retained decimal strings exactly; never coerce a missing observation to zero.
    let total=0n,scale=0;
    for(const v of items){const s=String(v?.[field]??''),m=/^(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(s);if(!m||s.length>240)return null;const exponent=Number(m[3]||0);if(!Number.isSafeInteger(exponent)||Math.abs(exponent)>120)return null;let n=BigInt(m[1]+(m[2]||'')),digits=(m[2]||'').length-exponent;if(digits<0){n*=10n**BigInt(-digits);digits=0;}if(digits>scale){total*=10n**BigInt(digits-scale);scale=digits;}total+=n*10n**BigInt(scale-digits);}
    const digits=String(total).padStart(scale+1,'0');return scale?digits.slice(0,-scale)+'.'+digits.slice(-scale):digits;
}
// Event dates and totals are limited to published windows. Do not invent
// observations for absent days or assume that a scanned date is complete.
function dexObservedDailyFlow(pools,left,right){
    const days=new Map();
    for(const p of pools)for(const d of dexEventDays(p)){
        if(!d.actions||typeof d.actions!=='object')continue;
        const a=days.get(d.day)||{day:d.day,left:[],right:[],pools:new Set(),windows:0};a.pools.add(p.chain+'/'+p.address);a.windows+=p.retainedDaily?d.window_days:1;
        for(const k of [left,right])if(Object.hasOwn(d.actions,k))a[k===left?'left':'right'].push(d.actions[k]);days.set(d.day,a);
    }
    let cumulative=0,valid=true;
    return [...days.values()].sort((a,b)=>a.day.localeCompare(b.day)).map(d=>{const leftRaw=dexEventAmount(d.left,'gns'),rightRaw=dexEventAmount(d.right,'gns'),l=num(leftRaw),r=num(rightRaw),net=l===null||r===null||!Number.isFinite(l-r)?null:l-r;if(net===null)valid=false;else cumulative+=net;return {day:d.day,left:l,right:r,net,cumulative:valid&&Number.isFinite(cumulative)?cumulative:null,pools:d.pools.size,windows:d.windows};});
}
function dexObservedDailyFlowPanel(pools,swap=false){
    const rows=dexObservedDailyFlow(pools,swap?'buy':'add',swap?'sell':'remove');if(!rows.length)return '';
    const l=swap?'GNS bought':'GNS added',r=swap?'GNS sold':'GNS removed';
    const plots=swap?chartGroup(chart(l+' · observed',rows,'left',compactAmountLabel),chart(r+' · observed',rows,'right',compactAmountLabel)):chartGroup(chart('Net GNS LP principal · observed',rows,'net',compactAmountLabel),chart('Cumulative net GNS LP principal · observed',rows,'cumulative',compactAmountLabel));
    return `<h3>${swap?'Historical buy and sell activity':'Historical net LP principal'}</h3><p class="sub">Event-date subtotals in GNS across the accounting scope above, not complete daily totals. Counts refer to pool/day and window/day observations with retained events; unobserved days are not filled. ${swap?'Buys minus sells are pool-relative swap legs, not unique trader demand.':'Add minus remove excludes collections; this measures GNS event legs, not total capital inflow or ownership. The cumulative series starts at the first retained event date.'}</p>`+plots+table(['Event date',l,r,'Net GNS','Pools with event dates','Window-day observations'],rows,d=>[esc(d.day),vaultAmount(d.left),vaultAmount(d.right),vaultAmount(d.net),d.pools,d.windows]);
}
// Subtract exact decimal strings before formatting, not floating point amounts.
function dexNativeDifference(positive,negative,field){
    const a=dexEventAmount(positive,field),b=dexEventAmount(negative,field);if(a===null||b===null)return null;
    const [ai,af='']=a.split('.'),[bi,bf='']=b.split('.'),scale=Math.max(af.length,bf.length),n=BigInt(ai+af.padEnd(scale,'0'))-BigInt(bi+bf.padEnd(scale,'0')),s=String(n<0n?-n:n).padStart(scale+1,'0');
    return (n<0n?'-':'')+(scale?s.slice(0,-scale)+'.'+s.slice(-scale):s);
}
function dexNativeFlowGroups(pools){
    const groups=new Map();
    for(const p of pools.filter(p=>p.windows.length)){
        const token=addressKey(p.quote_token),symbol=POL_USDC_CONTRACTS[p.chain]?.[token],key=p.chain+'/'+token;
        const g=groups.get(key)||{chain:p.chain,token,symbol,pools:[],days:new Map(),add:[],remove:[]};g.pools.push(p);
        for(const d of dexEventDays(p)){
            const row=g.days.get(d.day)||{day:d.day,add:[],remove:[]};
            for(const k of ['add','remove'])if(d.actions?.[k]){row[k].push(d.actions[k]);g[k].push(d.actions[k]);}
            if(d.actions?.add||d.actions?.remove)g.days.set(d.day,row);
        }
        groups.set(key,g);
    }
    return [...groups.values()];
}
function dexNativeFlowTrend(groups,field){
    const days=new Map();for(const g of groups)for(const d of g.days.values()){const a=days.get(d.day)||{day:d.day,add:[],remove:[]};a.add.push(...d.add);a.remove.push(...d.remove);days.set(d.day,a);}
    const adds=[],removes=[];return [...days.values()].sort((a,b)=>a.day.localeCompare(b.day)).map(d=>{adds.push(...d.add);removes.push(...d.remove);return {day:d.day,net:num(dexNativeDifference(d.add,d.remove,field)),cumulative:num(dexNativeDifference(adds,removes,field))};});
}
function dexNativeMatched(p,swap){
    const r=p.native_attribution;if(r?.schema!==1||r.status!=='available'||!swap||p.kind!==swap.kind||addressKey(p.gns_token)!==addressKey(swap.gns_token)||addressKey(p.quote_token)!==addressKey(swap.quote_token))return null;
    const end=Date.parse(data.observed_at)/1000,keys=['ranges','blocks','lp_windows','swap_windows','first_block','last_block','first_timestamp','last_timestamp','gns_decimals','quote_decimals'];
    if(!keys.every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)||!r.ranges||r.ranges>Math.min(r.lp_windows,r.swap_windows)||r.blocks<Math.max(r.lp_windows,r.swap_windows)||r.last_block>Math.min(p.snapshot_block,swap.snapshot_block)||r.blocks>r.last_block-r.first_block+1||r.last_timestamp<r.first_timestamp||r.last_timestamp>end||r.lp_windows>p.retained_windows||r.swap_windows>swap.retained_windows||r.gns_decimals>36||r.quote_decimals>36||!Array.isArray(r.days))return null;
    let prev='';const by={add:[],remove:[],collect:[],buy:[],sell:[],ambiguous:[]};
    for(const d of r.days){const t=Date.parse(d.day);if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==d.day||d.day<=prev||t/1000>r.last_timestamp||(t+86400000)/1000<=r.first_timestamp||!d.actions||typeof d.actions!=='object'||!Object.keys(d.actions).length)return null;prev=d.day;
        for(const [k,v] of Object.entries(d.actions)){if(!Object.hasOwn(by,k)||!Number.isSafeInteger(v?.events)||v.events<1||dexEventAmount([v],'gns')===null||dexEventAmount([v],'quote')===null)return null;by[k].push(v);}}
    const fields=field=>({lp:dexNativeDifference(by.add,by.remove,field),swap:dexNativeDifference(by[field==='gns'?'sell':'buy'],by[field==='gns'?'buy':'sell'],field),collect:dexEventAmount(by.collect,field)});
    return {p,r,gns:fields('gns'),quote:fields('quote'),ambiguous:by.ambiguous.reduce((n,v)=>n+v.events,0)};
}
function dexNativeAttributionPanel(){
    const lp=dexEventPools(),swaps=dexEventPools('dex_swap_history'),groups=dexNativeFlowGroups(lp),native=groups.filter(g=>g.symbol==='USDC'),bridged=groups.filter(g=>g.symbol==='USDC.e'),matched=lp.flatMap(p=>{const s=swaps.find(q=>q.chain===p.chain&&addressKey(q.address)===addressKey(p.address)),r=dexNativeMatched(p,s);return r?[r]:[];});
    if(!groups.length)return '';
    const gns=dexNativeFlowTrend(groups,'gns'),usdc=dexNativeFlowTrend(native,'quote'),usdce=dexNativeFlowTrend(bridged,'quote'),label=g=>esc(chain(g.chain))+' · '+addressLink(g.chain,g.token,g.symbol||g.token.slice(0,8)+'…'+g.token.slice(-4)),amount=(g,k,f)=>vaultAmount(dexEventAmount(g[k],f)),net=(g,f)=>vaultAmount(dexNativeDifference(g.add,g.remove,f),'',true);
    const charts=[['GNS · all observed LP pools',gns],['Native USDC · LP pools',usdc],['Bridged USDC.e · LP pools',usdce]].filter(([,r])=>r.length).map(([name,r])=>chart(name+' · cumulative observed net principal',r,'cumulative',compactAmountLabel));
    return `<h3>Native liquidity flows · GNS and quote assets</h3><p class="sub">Pool-wide retained Mint/Burn and deposit/withdrawal legs, grouped by exact chain and quote contract. Positive net principal means more added than removed in scanned windows, not necessarily fresh capital. Repositioning can contribute to both legs. Missing windows and unobserved event dates are not zero-filled. Native USDC and bridged USDC.e remain separate.</p>`+chartGroup(...charts)+table(['Network / quote token','Pools with scans','GNS added','GNS removed','Net GNS','Quote added','Quote removed','Net quote'],groups,g=>[label(g),g.pools.length,amount(g,'add','gns'),amount(g,'remove','gns'),net(g,'gns'),amount(g,'add','quote'),amount(g,'remove','quote'),net(g,'quote')])+`<h3>LP versus swap inventory legs · matching scanned blocks</h3><p class="sub">${matched.length}/${lp.length} supported pools have validated common block ranges. LP and swap legs use identical block intervals within each pool. Positive swap GNS means traders sold GNS into the pool; positive swap quote means traders bought GNS. Ambiguous swaps are excluded from directed legs. Collections are separate: V3 burns credit removed principal and Collect can include principal and fees. No opening/closing balance reconciliation, ownership or fresh-capital attribution is implied.</p>`+(matched.length?table(['Pool','Quote token','Common blocks','LP net GNS','Swap net GNS','LP net quote','Swap net quote','Collected GNS / quote','Ambiguous swaps'],matched,x=>[esc(chain(x.p.chain))+' · '+addressLink(x.p.chain,x.p.address,x.p.address.slice(0,8)+'…'+x.p.address.slice(-4)),addressLink(x.p.chain,x.p.quote_token,POL_USDC_CONTRACTS[x.p.chain]?.[addressKey(x.p.quote_token)]||x.p.quote_token.slice(0,8)+'…'),fmt(x.r.blocks,0),vaultAmount(x.gns.lp,'',true),vaultAmount(x.gns.swap,'',true),vaultAmount(x.quote.lp,'',true),vaultAmount(x.quote.swap,'',true),vaultAmount(x.gns.collect)+' / '+vaultAmount(x.quote.collect),fmt(x.ambiguous,0)])+researchDetails('dex/native-attribution-ranges','Matched scan envelopes and coverage',()=>table(['Pool','Common ranges','First block','Last block','First observation','Last observation','LP windows','Swap windows'],matched,x=>[esc(chain(x.p.chain))+' · '+addressLink(x.p.chain,x.p.address),x.r.ranges,fmt(x.r.first_block,0),fmt(x.r.last_block,0),esc(dt(new Date(x.r.first_timestamp*1000).toISOString())),esc(dt(new Date(x.r.last_timestamp*1000).toISOString())),x.r.lp_windows,x.r.swap_windows])):'<p class="empty">No matched LP and swap block ranges published yet. Independent observed LP totals remain available above.</p>');
}

function dexLiquidityEventsPanel(){
    const pools=dexEventPools(),scanned=pools.filter(p=>p.windows.length),n=scanned.reduce((s,p)=>s+p.windows.length,0);
    if(!n)return panel('Liquidity additions & removals','Actual pool events, not changes in marked inventory.',`<p class="empty">No verified event scan windows published yet.</p><p class="sub">Run the independent DEX event backfill. Missing scans are not zero activity.</p>`+dexEventCoverageNote('dex_event_history',pools)+dexEventCoverageTable(pools,p=>esc(chain(p.chain))+' · '+addressLink(p.chain,p.address))+dexEventExclusions('dex_event_history'));
    const actions=['add','remove','collect'],labels={add:'Added principal',remove:'Removed principal',collect:'Collected tokens'},summary=[];
    for(const p of scanned){for(const k of actions){if(k==='collect'&&p.kind!=='v3')continue;const values=dexEventValues(p,k);summary.push({p,k,values});}}
    const row=(p)=>esc(chain(p.chain))+' · '+addressLink(p.chain,p.address,p.address.slice(0,8)+'…'+p.address.slice(-4));
    return panel('Liquidity additions & removals','Observed pool-wide Mint/Burn and Liquidity Book deposit/withdrawal events. V3 removed principal is credited before collection; collections can include withdrawn principal and fees.',`<p class="sub">${scanned.length}/${pools.length} supported pools have retained scans · ${n} published detail windows. These are scanned-window subtotals, not complete daily or lifetime totals. No ownership attribution. Unsupported architectures are excluded.</p>`+dexEventCoverageNote('dex_event_history',pools)+dexEventAccountingNote(scanned)+dexNativeAttributionPanel()+dexObservedDailyFlowPanel(scanned)+
        table(['Pool','Event','GNS units','Quote units','Quote token','Events'],summary,r=>[row(r.p),labels[r.k],vaultAmount(dexEventAmount(r.values,'gns')),vaultAmount(dexEventAmount(r.values,'quote')),addressLink(r.p.chain,r.p.quote_token,r.p.quote_token.slice(0,8)+'…'+r.p.quote_token.slice(-4)),fmt(r.values.reduce((s,v)=>s+Number(v.events||0),0),0)])+
        researchDetails('dex/event-days','Daily observations by scan window',()=>table(['Date','Pool','Event','GNS units','Quote units','Events','Scanned blocks'],scanned.flatMap(p=>p.windows.flatMap(w=>arr(w.days).flatMap(d=>actions.filter(k=>d.actions?.[k]).map(k=>({p,w,d,k,v:d.actions[k]}))))).sort((a,b)=>b.d.day.localeCompare(a.d.day)),r=>[esc(r.d.day),row(r.p),labels[r.k],vaultAmount(r.v.gns),vaultAmount(r.v.quote),fmt(r.v.events,0),esc(r.w.from_block+'–'+r.w.to_block)]))+
        researchDetails('dex/event-coverage','Scan coverage and exclusions',()=>dexEventCoverageTable(pools,row)+dexEventExclusions('dex_event_history')));
}

// These are observed quote-side marks, not a sum of both legs or execution-time USD.
function dexSwapMarked(values){
    const priced=values.filter(v=>v.quote_turnover_usd_estimate!=null&&dexEventAmount([v],'quote_turnover_usd_estimate')!==null);
    return {value:priced.length?dexEventAmount(priced,'quote_turnover_usd_estimate'):null,priced:priced.reduce((n,v)=>n+(v.priced_observations??1),0),total:values.reduce((n,v)=>n+(v.observations??1),0)};
}
function dexSwapFeeRows(pools){
    return pools.filter(p=>p.kind==='lb_v2_1').map(p=>{
        const covered=p.windows.filter(w=>w.fee_evidence==='lb_swap_event_v1'&&arr(w.days).every(d=>Object.values(d.actions||{}).every(a=>a.fees&&['total_gns','total_quote','dex_protocol_gns','dex_protocol_quote','lp_gns','lp_quote'].every(k=>dexEventAmount([a.fees],k)!==null))));
        const fees=covered.flatMap(w=>arr(w.days).flatMap(d=>Object.values(d.actions||{}).map(a=>a.fees)));
        return {p,windows:covered,covered:covered.length,total:p.windows.length,amount:k=>covered.length?dexEventAmount(fees,k):null};
    });
}
function swapScanHealth(pools,end){
    return [...new Set(pools.map(p=>p.chain))].map(network=>{
        const group=pools.filter(p=>p.chain===network);
        const latest=group.map(p=>p.windows.at(-1)?.to_timestamp)
            .filter(t=>Number.isSafeInteger(t)&&t>=0&&t<=end);
        const spans=group.map(p=>p.scan_coverage?.['7d']).filter(s=>
            Number.isSafeInteger(s?.requested)&&s.requested>0&&Number.isSafeInteger(s.covered)&&
            s.covered>=0&&s.covered<=s.requested);
        const sum=k=>spans.reduce((n,s)=>n+s[k],0);
        return {network,total:group.length,recent:latest.filter(t=>end-t<=86400).length,
            last:latest.length?Math.max(...latest):null,
            coverage:spans.length===group.length?100*sum('covered')/sum('requested'):null};
    });
}
function swapScanHealthTable(pools){
    const rows=swapScanHealth(pools,Date.parse(data.observed_at)/1000);
    return '<h3>Swap scan coverage</h3><p class="sub">A recent scan can still leave gaps. Seven-day coverage counts scanned blocks per pool. Turnover below includes all retained observations.</p>'+
        table(['Network','Latest scan end (UTC)','Pools scanned in last 24h','7d pool-block coverage'],rows,r=>[
            esc(chain(r.network)),r.last===null?'—':esc(new Date(r.last*1000).toISOString().slice(0,16).replace("T"," ")),
            r.recent+'/'+r.total+(r.recent===0?' · No recent scans':''),r.coverage===null?'—':pct(r.coverage)]);
}
function dexTransactionRows(history,scope){
    const rows=dexScope(arr(history?.transaction_summary).filter(x=>['base','arbitrum'].includes(x?.chain)),scope);
    return rows.map(x=>{
        const invalid={chain:x.chain,status:'conflict'};
        if(rows.filter(y=>y.chain===x.chain).length!==1)return invalid;
        const counts=['windows','covered','logs','transactions','buy','sell','mixed','ambiguous','multi_pool'];
        if(!counts.every(k=>Number.isSafeInteger(x[k])&&x[k]>=0)||!x.windows||x.covered>x.windows)return invalid;
        if(!x.covered&&x.status==='legacy'&&!x.logs&&!x.transactions)return {chain:x.chain,status:'legacy',windows:x.windows};
        if(x.status!=='observed'||!x.covered||!x.transactions||x.logs<x.covered||x.transactions+Math.max(x.mixed,x.multi_pool)>x.logs||
           x.buy+x.sell+x.mixed+x.ambiguous!==x.transactions||x.multi_pool>x.transactions)return invalid;
        const amounts=[x.net_buys_gns,x.net_sells_gns,x.offset_gns];
        if(x.ambiguous===x.transactions?!amounts.every(v=>v===null):!amounts.every(v=>typeof v==='string'&&/^\d+(?:\.\d+)?$/.test(v)&&v.length<=120))return invalid;
        return x;
    }).filter((x,i,all)=>all.findIndex(y=>y.chain===x.chain)===i);
}
function dexTransactionPanel(history,scope){
    const rows=dexTransactionRows(history,scope);
    if(!rows.length)return '';
    const n=x=>fmt(x,0);
    const valid=rows.filter(x=>x.status==='observed');
    return '<h3>GNS swaps by transaction</h3><p class="sub">All retained scans on each network. Coverage counts nonempty pool windows with transaction evidence. One transaction can contain several pool logs. Missing pools or windows can change the observed direction.</p>'+
        rows.filter(x=>x.status!=='observed').map(x=>'<p class="sub">'+esc(chain(x.chain))+' · '+(x.status==='legacy'?'0/'+n(x.windows)+' windows with transaction evidence. Replay older scans to populate this view.':'Conflicting or incomplete evidence. Totals withheld.')+'</p>').join('')+
        (valid.length?table(['Network','Windows','Swap logs','Transactions','Buy only','Sell only','Both directions','Ambiguous','Multiple pools'],valid,x=>[esc(chain(x.chain)),x.covered+'/'+x.windows,...['logs','transactions','buy','sell','mixed','ambiguous','multi_pool'].map(k=>n(x[k]))])+
        table(['Network','Net buys (GNS)','Net sells (GNS)','Matched both ways (GNS)'],valid,x=>[esc(chain(x.chain)),...['net_buys_gns','net_sells_gns','offset_gns'].map(k=>x[k]===null?'—':vaultAmount(x[k]))])+
        '<p class="sub">Within each transaction, the smaller of observed buys and sells is counted once as matched and removed from both sides. Transactions containing ambiguous logs are excluded from amounts. Multiple pools can overlap any category. These figures cannot identify trader intent or unique users.</p>':'');
}
function dexSwapHistoryPanel(){
    const pools=dexEventPools('dex_swap_history'),scanned=pools.filter(p=>p.windows.length),n=scanned.reduce((s,p)=>s+p.windows.length,0);
    if(!n)return panel('Historical pool turnover','Native Swap event amounts; USD marks and fee evidence where available.', '<p class="empty">No verified swap scan windows published yet.</p><p class="sub">Existing DEX indexes receive bounded hourly swap recovery. If no index exists, initialize it with the independent DEX event backfill. Missing scans are not zero volume.</p>'+(pools.length?swapScanHealthTable(pools):'')+dexEventCoverageNote('dex_swap_history',pools)+dexEventCoverageTable(pools,p=>esc(chain(p.chain))+' · '+addressLink(p.chain,p.address))+dexEventExclusions('dex_swap_history'));
    const labels={buy:'GNS buys',sell:'GNS sells',ambiguous:'Ambiguous legs'},kinds=Object.keys(labels),rows=[];
    for(const p of scanned)for(const k of kinds){const values=dexEventValues(p,k);rows.push({p,k,values});}
    const poolLabel=p=>esc(chain(p.chain))+' · '+addressLink(p.chain,p.address,p.address.slice(0,8)+'…'+p.address.slice(-4));
    const quoteLabel=p=>addressLink(p.chain,p.quote_token,p.quote_token.slice(0,8)+'…'+p.quote_token.slice(-4));
    const totals=k=>rows.filter(r=>r.k===k).flatMap(r=>r.values),marked=dexSwapMarked([...totals('buy'),...totals('sell')]),feeRows=dexSwapFeeRows(scanned);
    return panel('Historical pool turnover','Observed Swap logs in supported pools. Liquidity Book can emit multiple bin-level logs per trade. GNS buys and sells are relative to the pool. Gross ambiguous legs are not included in directed turnover.',
        `<p class="sub">${scanned.length}/${pools.length} supported pools have retained swap scans · ${n} published detail windows. Not unique trader transactions or complete daily totals. USD estimates use one historical quote-token mark near midday for each observed day, not execution prices. Unpriced observations are excluded from the USD subtotal.</p>`+dexEventCoverageNote('dex_swap_history',pools)+dexEventAccountingNote(scanned)+dexObservedDailyFlowPanel(scanned,true)+
        swapScanHealthTable(pools)+dexTransactionPanel(a().dex_swap_history,selectedChain)+
        '<h3>Gross pool activity</h3>'+
        kpis(tokenKpi('Observed GNS bought',dexEventAmount(totals('buy'),'gns'),'Scanned pool windows'),tokenKpi('Observed GNS sold',dexEventAmount(totals('sell'),'gns'),'Scanned pool windows'),kpi('Marked turnover',marked.value===null?'—':compact(Number(marked.value)),marked.priced+'/'+marked.total+' directed day-window observations priced'),kpi('Observed swap fees',feeRows.some(r=>r.covered)?'LB only':'—','Event evidence; not Gains revenue'))+
        table(['Pool','Direction','GNS units','Quote units','Quote token','Swap logs','Marked USD subtotal','Priced observations'],rows,r=>{const m=dexSwapMarked(r.values);return [poolLabel(r.p),labels[r.k],vaultAmount(dexEventAmount(r.values,'gns')),vaultAmount(dexEventAmount(r.values,'quote')),quoteLabel(r.p),fmt(r.values.reduce((s,v)=>s+Number(v.events||0),0),0),r.k==='ambiguous'?'—':vaultDollar(m.value),r.k==='ambiguous'?'—':m.priced+'/'+m.total];})+
        '<h3>Liquidity Book swap fees</h3><p class="sub">Native fee amounts emitted by LB v2.1 Swap events. DEX protocol fees belong to the DEX, not Gains; LP fees are total less DEX protocol fees. Older windows and other pool types have no verified fee evidence. Values are covered-window subtotals. <a href="https://developers.lfj.gg/guides/tracking-volume" target="_blank" rel="noopener noreferrer">Fee event methodology</a>.</p>'+
        (feeRows.length?table(['Pool','Quote token','Fee windows','Total GNS','Total quote','DEX protocol GNS','DEX protocol quote','LP GNS','LP quote'],feeRows,r=>[poolLabel(r.p),quoteLabel(r.p),r.covered+'/'+r.total,...['total_gns','total_quote','dex_protocol_gns','dex_protocol_quote','lp_gns','lp_quote'].map(k=>vaultAmount(r.amount(k)))]):'<p class="empty">No Liquidity Book swap windows published.</p>')+
        researchDetails('dex/swap-fee-days','Daily Liquidity Book fee observations',()=>table(['Date','Pool','Quote token','Total GNS','Total quote','DEX protocol GNS','DEX protocol quote','LP GNS','LP quote','Scanned blocks'],feeRows.flatMap(r=>r.windows.flatMap(w=>arr(w.days).map(d=>({p:r.p,w,d,fees:Object.values(d.actions||{}).map(a=>a.fees)})))).sort((a,b)=>b.d.day.localeCompare(a.d.day)),r=>[esc(r.d.day),poolLabel(r.p),quoteLabel(r.p),...['total_gns','total_quote','dex_protocol_gns','dex_protocol_quote','lp_gns','lp_quote'].map(k=>vaultAmount(dexEventAmount(r.fees,k))),esc(r.w.from_block+'–'+r.w.to_block)]))+
        researchDetails('dex/swap-days','Daily observations by scan window',()=>table(['Date','Pool','Direction','GNS units','Quote units','Swap logs','Marked USD','Quote USD mark','Mark time','Scanned blocks'],scanned.flatMap(p=>p.windows.flatMap(w=>arr(w.days).flatMap(d=>kinds.filter(k=>d.actions?.[k]).map(k=>({p,w,d,k,v:d.actions[k]}))))).sort((a,b)=>b.d.day.localeCompare(a.d.day)),r=>[esc(r.d.day),poolLabel(r.p),labels[r.k],vaultAmount(r.v.gns),vaultAmount(r.v.quote),fmt(r.v.events,0),vaultDollar(r.v.quote_turnover_usd_estimate),vaultAmount(r.d.quote_usd_mark?.price),Number.isSafeInteger(r.d.quote_usd_mark?.timestamp)?esc(dt(new Date(r.d.quote_usd_mark.timestamp*1000).toISOString())):'—',esc(r.w.from_block+'–'+r.w.to_block)]))+
        researchDetails('dex/swap-coverage','Swap scan coverage',()=>dexEventCoverageTable(pools,poolLabel)+dexEventExclusions('dex_swap_history')));
}

// Common relative price bands, not a common execution price. CEX quotes remain native.
const VENUE_DEPTH_BANDS=[1,2,5,10,25];
function cexStandardDepth(book,width,side){
    if(book?.status!=='observed'||!VENUE_DEPTH_BANDS.includes(width)||!['buy','sell'].includes(side))return null;
    const b=book.depth_bands?.[String(width)]??(width===2?book:null);
    if(!b)return null;
    const g=num(b[side+'_gns']),q=num(b[side+'_quote']??(book.quote_currency==='USDT'?b[side+'_usdt']:null));
    if(g===null||q===null||g<0||q<0||(g===0)!==(q===0))return null;
    return {g,q,status:b[side+'_band_covered']===true?'Returned band':'Bounded'};
}
function dexStandardDepth(pool,width,side){
    const mark=dexQuoteMark(pool),p=pool.profile_kind==='constant_product'?num(pool.total_reserve_quote)/num(pool.total_reserve_gns):num(pool.spot_quote_per_gns);
    if(!(mark>0&&p>0&&Number.isFinite(p))||!VENUE_DEPTH_BANDS.includes(width)||!['buy','sell'].includes(side))return null;
    const r=dexTargetDepth(pool,p*mark*(1+(side==='buy'?1:-1)*width/100),side);
    return r.status==='Modeled'?{...r,status:pool.profile_kind==='liquidity_book'?'Lower bound':'Modeled'}:null;
}
// Relative native-token depth does not require a USD mark. Keep strict
// target-reaching estimates separate from validated, continuous movement.
// A discrete LB window can prove zero inventory inside a band or a positive
// observed lower bound without claiming full-range or target-reaching coverage.
function dexRelativeBinEvidence(p,target,side){
    const fail=status=>({status,g:null,q:null,usd:null}),buy=side==='buy',spot=num(p.spot_quote_per_gns),tg=num(p.total_reserve_gns),tq=num(p.total_reserve_quote),active=p.active_bin,step=num(p.bin_step_bps);
    if(p.status!=='observed_window'||p.reserve_status!=='observed'||!p.block_hash||!Number.isSafeInteger(p.block)||!Number.isInteger(active)||active<=0||active>=2**24-1||!Number.isInteger(step)||step<1||step>10000||!(spot>0&&target>0)||tg===null||tq===null||tg<0||tq<0)return fail('Verified bin and reserve evidence required');
    if(buy?target<=spot:target>=spot)return fail('Already at or beyond target');
    const all=new Map(),local=arr(p.bins),sparse=arr(p.sparse_bins_outside_window),rate=Math.log1p(step/10000);let orientation=0;
    for(const b of [...local,...sparse]){
        const id=b.bin_id,price=num(b.price_quote_per_gns),g=num(b.gns),q=num(b.quote);
        if(!Number.isInteger(id)||id<0||id>=2**24||all.has(id)||!(price>0)||g===null||q===null||g<0||q<0)return fail('Invalid bin profile');
        if(id===active){if(Math.abs(price/spot-1)>1e-10)return fail('Invalid active bin price');}
        else{const delta=Math.log(price/spot),expected=(id-active)*rate,sign=Math.sign(delta/expected);if(!sign||Math.abs(delta-sign*expected)>1e-8||orientation&&orientation!==sign)return fail('Invalid bin price sequence');orientation=sign;}
        if(id!==active&&(price<spot&&g>0||price>spot&&q>0))return fail('Invalid bin reserve direction');
        all.set(id,{price,g,q});
    }
    if(!all.has(active))return fail('Active bin unavailable');
    const values=[...all.values()],sum=k=>values.reduce((n,b)=>n+b[k],0),sg=sum('g'),sq=sum('q'),close=(a,b)=>Math.abs(a-b)<=1e-10*Math.max(Math.abs(a),Math.abs(b));
    if(!Number.isFinite(sg)||!Number.isFinite(sq)||sg>tg&&!close(sg,tg)||sq>tq&&!close(sq,tq))return fail('Observed bin reserves exceed pool reserves');
    const full=dexFullRange(p)&&p.full_range_status==='reconciled'&&close(sg,tg)&&close(sq,tq);
    if(p.window_only===false&&!full)return fail('Bin reserves do not reconcile');
    if(tg===0&&tq===0)return fail('Empty bin reserves');
    if((buy?tg:tq)===0)return {status:'Verified zero output reserves',g:0,q:0,usd:null};
    let covered=full;
    if(!full&&p.window_only===true&&orientation&&Number.isInteger(p.window_lower_bin)&&Number.isInteger(p.window_upper_bin)){
        const lo=p.window_lower_bin,hi=p.window_upper_bin,ids=new Set(local.map(b=>b.bin_id));
        if(lo<=active&&hi>=active&&lo>=0&&hi<2**24&&hi-lo+1===ids.size&&local.every(b=>b.bin_id>=lo&&b.bin_id<=hi)){
            const a=all.get(lo)?.price,b=all.get(hi)?.price;
            covered=buy?Math.max(a,b)>=target:Math.min(a,b)<=target;
        }
    }
    let g=0,q=0;
    for(const b of values){if(buy&&b.price>=spot&&b.price<target){g+=b.g;q+=b.g*b.price;}else if(!buy&&b.price<=spot&&b.price>target){q+=b.q;g+=b.q/b.price;}}
    if(!Number.isFinite(g)||!Number.isFinite(q))return fail('Invalid modeled bin amount');
    if(g===0&&!covered)return fail('Bin target outside verified window');
    return {status:g===0?'Verified zero inside bin band':covered?'Observed bin band':'Partial observed bin lower bound',g,q,usd:null};
}
function dexRelativeBoundedDepth(row,width,side){
    const fail=status=>({status,g:null,q:null,usd:null});
    if(row.duplicate||!row.fresh)return fail(row.duplicate?'Duplicate identity':'Stale or missing observation');
    const p=row.source,spot=p.profile_kind==='constant_product'?num(p.total_reserve_quote)/num(p.total_reserve_gns):num(p.spot_quote_per_gns);
    if(!VENUE_DEPTH_BANDS.includes(width)||!['buy','sell'].includes(side)||!(spot>0&&Number.isFinite(spot)))return fail('Missing or invalid spot');
    const target=spot*(1+(side==='buy'?1:-1)*width/100);let d=dexTargetDepth(p,target,side,{nativeQuote:true,untilGap:true});
    if(d.g===null&&p.profile_kind==='liquidity_book'&&d.status!=='Empty bin reserves')d=dexRelativeBinEvidence(p,target,side);
    if(d.g===null)return d;
    const mark=dexQuoteMark(p),marked=mark>0&&Number.isFinite(d.q*mark),status=d.status==='Modeled'&&p.profile_kind==='liquidity_book'?'Lower bound':d.status;
    return {...d,status,usd:marked?d.q*mark:null,boundaryUsd:marked&&d.boundaryQuote!==undefined?d.boundaryQuote*mark:null,partial:status!=='Modeled',unpriced:!marked};
}
// Keep unresolved, stale, and funded-but-out-of-range pools in the
// candidate denominator. Only pinned affirmative evidence can remove a pool.
const DEX_DEPTH_DUST_GNS=0.01;
function dexDepthPoolClass(row){
    if(row.duplicate||!row.fresh)return 'Candidate';
    const p=row.source;
    if(!p.block_hash||!Number.isInteger(p.block))return 'Candidate';
    if(p.profile_kind==='constant_product'&&p.status==='observed_reserves'&&p.window_only===false){
        const g=num(p.total_reserve_gns),q=num(p.total_reserve_quote);
        if(g===0&&q===0)return 'Verified empty reserves';
        // Both reserve legs have the same GNS-equivalent size at the pool's
        // own reserve ratio. This is native-depth dust, not a USD valuation.
        if(g>0&&g<DEX_DEPTH_DUST_GNS&&q>0&&['buy','sell'].every(side=>dexRelativeBoundedDepth(row,25,side).status==='Modeled'))return 'Dust-only reserves';
    }
    if(p.profile_kind==='concentrated_ticks'&&dexFullRange(p)&&num(p.active_liquidity_raw)===0&&arr(p.bands).length&&arr(p.bands).every(b=>num(b.liquidity_raw)===0&&num(b.gns_in_band)===0&&num(b.quote_in_band)===0)&&['buy','sell'].every(side=>dexRelativeBoundedDepth(row,25,side).g===0))return 'Verified empty tick profile';
    if(p.profile_kind==='liquidity_book'&&['buy','sell'].every(side=>dexRelativeBoundedDepth(row,25,side).status==='Empty bin reserves'))return 'Verified empty bin reserves';
    return 'Candidate';
}
function standardDepthPanel(books=[],profiles=[]){
    const rows=[];
    for(const b of books)rows.push({label:(b.venue||'CEX')+' · '+(b.pair||'GNS'),currency:b.quote_currency||'—',ref:num(b.midpoint),method:'CEX book',stamp:dt(b.observed_at),depth:(w,s)=>cexStandardDepth(b,w,s)});
    for(const p of profiles){const mark=dexQuoteMark(p),spot=p.profile_kind==='constant_product'?num(p.total_reserve_quote)/num(p.total_reserve_gns):num(p.spot_quote_per_gns);rows.push({label:chain(p.chain)+' · '+(p.venue||'DEX')+' · '+(p.pair||p.address),currency:dexQuoteAsset(p),pool:p,ref:mark>0&&spot>0?spot*mark:null,method:'DEX model',stamp:Number.isInteger(p.block)?'Block '+p.block:'No pin',depth:(w,s)=>dexStandardDepth(p,w,s)});}
    if(!rows.length)return '';
    const cell=(r,w)=>['buy','sell'].map(side=>{const x=r.depth(w,side);if(!x)return `<div class="sub">${side==='buy'?'Ask':'Bid'}: —</div>`;return `<div>${side==='buy'?'Ask':'Bid'}: ${vaultAmount(x.g,'GNS')} · ${r.method==='DEX model'?vaultDollar(x.usd)+' · '+vaultAmount(x.q,r.currency):vaultAmount(x.q,r.currency)}</div><div class="sub">${esc(x.status)}</div>`;}).join('');
    return panel('Standardized venue depth · ±1%, ±2%, ±5%, ±10%, ±25%','Each venue uses its own midpoint (CEX) or pool spot (DEX). Ask = GNS bought and quote spent; bid = GNS sold and quote received. CEX values are native EUR/USDT; DEX values show USD marks and native quote units. Do not sum unlike currencies. Before fees; bounded books and Liquidity Book lower bounds are incomplete. Missing means unavailable, not zero.',table(['Venue / pair','Reference / evidence',...VENUE_DEPTH_BANDS.map(w=>'±'+w+'%')],rows,r=>[esc(r.label)+(r.pool?' '+addressLink(r.pool.chain,r.pool.address,'Pool'):''),`${r.ref>0?esc(dexPriceText(r.ref)+' '+(r.method==='DEX model'?'USD':r.currency)):'—'}<div class="sub">${esc(r.method+' · '+r.stamp)}</div>`,...VENUE_DEPTH_BANDS.map(w=>cell(r,w))]));
}
// Compare native GNS amounts across relative bands. The same reference USD
// mark values GNS units, not the cash needed to trade. No EUR/USDT parity assumption.
function crossVenueDepthRows(books,profiles,start,end){
    const near=t=>Number.isFinite(t)&&Number.isFinite(start)&&Number.isFinite(end)&&t>=start-3600000&&t<=end;
    const groups=new Map(),add=(key,r)=>{if(!key)return;const g=groups.get(key)||[];g.push(r);groups.set(key,g);};
    for(const b of arr(books)){const venue=String(b.venue||'').trim(),currency=String(b.quote_currency||'').trim().toUpperCase(),pair=String(b.pair||'GNS/'+currency).toUpperCase();if(!venue||!currency||pair!=='GNS/'+currency)continue;
        add('cex/'+venue.toLowerCase()+'/'+pair,{type:'CEX',label:venue+' · '+pair,source:b,stamp:Date.parse(b.observed_at),fresh:near(Date.parse(b.observed_at)),depth:(w,side)=>cexStandardDepth(b,w,side)});}
    for(const p of arr(profiles)){const address=addressKey(p.address);if(!p.chain||!address)continue;const stamp=num(p.timestamp),t=stamp===null?NaN:stamp*1000;
        add('dex/'+p.chain+'/'+address,{type:'DEX',label:chain(p.chain)+' · '+(p.venue||'DEX')+' · '+(p.pair||address),source:p,stamp:t,fresh:near(t),depth:(w,side)=>dexStandardDepth(p,w,side)});}
    // Exclude conflicting/duplicate observations rather than doubling liquidity.
    return [...groups.entries()].map(([key,g])=>{const r=g[0],duplicate=g.length!==1;return {...r,key,duplicate,depth:(w,side)=>duplicate||!r.fresh?null:r.depth(w,side)};});
}
// Live capacity uses the same continuous path as the network cards.
// Keep target-reaching depth available for diagnostics and historical comparisons.
function liveDepthRows(rows){
    return rows.filter(r=>r.type!=='DEX'||dexDepthPoolClass(r)==='Candidate').map(r=>{
        if(r.type!=='DEX')return r;
        return {...r,depth:(band,side)=>{
            const d=dexRelativeBoundedDepth(r,band,side);
            return d.g===null?null:d;
        }};
    });
}
function liveDepthSummary(rows){return crossVenueDepthSummary(liveDepthRows(rows));}
function crossVenueDepthSummary(rows){
    return VENUE_DEPTH_BANDS.map(band=>{const result={band};for(const side of ['buy','sell'])for(const type of ['CEX','DEX']){const group=rows.filter(r=>r.type===type),values=group.map(r=>r.depth(band,side)).filter(r=>r&&Number.isFinite(r.g)&&r.g>=0);const usd=values.filter(r=>Number.isFinite(r.usd)&&r.usd>=0),quotes={};if(type==='CEX')for(const r of group){const x=r.depth(band,side),currency=r.source.quote_currency;if(x&&Number.isFinite(x.q)&&x.q>=0&&currency)quotes[currency]=(quotes[currency]||0)+x.q;}result[type+side]={quotes,gns:values.length?values.reduce((s,r)=>s+r.g,0):null,usd:usd.length?usd.reduce((s,r)=>s+r.usd,0):null,count:values.length,total:group.length,limited:values.filter(r=>r.partial||['Bounded','Lower bound'].includes(r.status)).length,priced:usd.length};}return result;});
}
function crossVenueDepthChart(summary,side,only=null,groups=['CEX','DEX'],scope='Aggregated · four core chains',ariaScope=false){
    const names=only?[only]:groups,max=Math.max(1,...summary.flatMap(r=>names.map(t=>r[t+side].gns??0))),base=144;
    const format=v=>v===null?'Unavailable':compactAmountLabel(v)+' GNS';
    const bars=summary.map((r,i)=>{const x=85+i*61+(only?11:0);return names.map((t,j)=>{const z=r[t+side],h=z.gns===null?0:z.gns/max*108,detail=t+' · '+r.band+'% · '+format(z.gns)+' · '+z.count+'/'+z.total+' '+(t==='CEX'?'books':'pools')+(z.limited?' · '+z.limited+' bounded':'')+(z.excluded?' · '+z.excluded+' empty/dust excluded':'')+(z.unpriced?' · '+z.unpriced+' without USD mark':'')+(z.zeroContinuous?' · '+z.zeroContinuous+' no continuous depth at spot':'');return z.gns===null?`<text class="chart-text" x="${x+j*22+9}" y="${base-4}" text-anchor="middle">—</text>`:`<rect class="venue-depth-bar ${t.toLowerCase()}" x="${x+j*22}" y="${base-h}" width="18" height="${h}" tabindex="0" aria-label="${esc(detail)}" data-point="${esc(detail)}"><title>${esc(detail)}</title></rect>${z.gns===0?`<text class="chart-text" x="${x+j*22+9}" y="${base-4}" text-anchor="middle">0</text>`:''}`;}).join('')+`<text class="chart-text" x="${x+(only?9:20)}" y="163" text-anchor="middle">${side==='buy'?'+':'−'}${r.band}%</text>`;}).join('');
    const title=(only?only+' · ':'')+(side==='buy'?'Buy GNS · ask depth':'Sell GNS · bid depth');
    return `<div class="depth-target-chart"><h4>${title}</h4><p class="sub">${esc(scope)}</p><svg viewBox="0 0 400 180" role="img" aria-label="${title}${only?' · independent scale':', '+names.join(' versus ')}${ariaScope?' · '+esc(scope):''}"><g class="chart-grid"><path d="M80 36H385M80 90H385M80 144H385"/></g><g class="chart-text"><text x="75" y="40" text-anchor="end">${esc(compactAmountLabel(max))}</text><text x="75" y="94" text-anchor="end">${esc(compactAmountLabel(max/2))}</text><text x="75" y="148" text-anchor="end">0</text></g>${bars}</svg></div>`;
}
// Experimental, fixed rubric v1. Do not renormalize weights for missing inputs.
const GNS_LIQUIDITY_HEALTH_V1=Object.freeze({depthGns:50000,slippagePct:5,spreadPct:2,protocolSharePct:25,diversification:0.75});
function gnsLiquidityHealthScore(raw){
    const t=GNS_LIQUIDITY_HEALTH_V1,clamp=x=>Math.max(0,Math.min(100,x)),ratio=(v,target,inverse=false)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?clamp(100*(inverse?1-v/target:v/target)):null;
    const rows=[['Buy-side depth',25,raw.buy,ratio(raw.buy,t.depthGns),'GNS at +2%'],['Sell-side depth',25,raw.sell,ratio(raw.sell,t.depthGns),'GNS at −2%'],['Execution slippage',20,raw.slippage,ratio(raw.slippage,t.slippagePct,true),'% · paired notional quotes'],['Bid/ask spread',15,raw.spread,ratio(raw.spread,t.spreadPct,true),'% · CEX median'],['Protocol-owned liquidity',10,raw.protocol,ratio(raw.protocol,t.protocolSharePct),'% · identified modeled GNS'],['Exchange diversification',5,raw.diversification,ratio(raw.diversification,t.diversification),'1 − HHI · paired depth']].map(([label,weight,value,score,unit])=>({label,weight,value,score,unit,contribution:score===null?null:score*weight/100}));
    return {rows,score:rows.every(r=>r.score!==null)?rows.reduce((s,r)=>s+r.contribution,0):null,coveredWeight:rows.filter(r=>r.score!==null).reduce((s,r)=>s+r.weight,0)};
}
function gnsLiquidityHealthInputs(rows,profiles,quotes){
    const eligible=rows.filter(r=>!r.duplicate&&r.fresh),median=values=>{const a=values.filter(Number.isFinite).sort((a,b)=>a-b);return a.length?(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2:null;},sum=xs=>xs.length?xs.reduce((a,b)=>a+b,0):null;
    const bands=eligible.map(r=>({r,b:r.depth(2,'buy'),s:r.depth(2,'sell')}));
    const side=k=>{const values=bands.filter(x=>x[k]&&Number.isFinite(x[k].g)&&x[k].g>=0);return {value:sum(values.map(x=>x[k].g)),count:values.length,limited:values.filter(x=>['Bounded','Lower bound'].includes(x[k].status)).length};};
    const buy=side('b'),sell=side('s'),cex=eligible.filter(r=>r.type==='CEX'&&r.source.status==='observed'),dex=eligible.filter(r=>r.type==='DEX');
    const spreads=cex.map(r=>{const b=num(r.source.bid),a=num(r.source.ask);return b>0&&a>=b?100*(a-b)/((a+b)/2):null;}).filter(x=>x!==null);
    // Use the best paired venue within each venue class, then equal-weight the classes.
    // CEX 1000 native EUR/USDT and DEX roughly USD 1000 are not identical notionals.
    const cexImpact=cex.filter(r=>['EUR','USDT','USDC','USD'].includes(r.source.quote_currency)).flatMap(r=>{const midpoint=num(r.source.midpoint),q=arr(r.source.execution_quotes),pick=side=>q.filter(x=>x.side===side&&num(x.quote_target)===1000&&x.status==='quoted'&&Math.abs((num(x.filled_quote)??-1)-1000)<1e-6);const b=pick('buy'),s=pick('sell');if(b.length!==1||s.length!==1||!(midpoint>0))return [];const bp=num(b[0].average_price),sp=num(s[0].average_price);return bp>0&&sp>0&&bp>=midpoint&&sp<=midpoint?[50*(bp-sp)/midpoint]:[];});
    const dexImpact=dex.flatMap(r=>{const p=r.source,spot=p.profile_kind==='constant_product'?num(p.total_reserve_quote)/num(p.total_reserve_gns):num(p.spot_quote_per_gns),mark=dexQuoteMark(p);if(!(spot>0&&mark>0))return [];const matches=arr(quotes).filter(q=>q.chain===p.chain&&addressKey(q.address)===addressKey(p.address)&&q.block===p.block&&q.block_hash===p.block_hash&&q.status==='simulated'&&addressKey(q.quote_token)&&addressKey(q.quote_token)===addressKey(p.quote_token)&&addressKey(q.gns_token)&&addressKey(q.gns_token)===addressKey(p.gns_token));if(matches.length!==1)return [];const found=arr(matches[0].notional_quotes).filter(q=>num(q.quote_target)===1000);if(found.length!==1)return [];const q=found[0],units=num(q.quote_units),b=num(q.buy_gns),s=num(q.sell_gns);if(q.buy_status!=='simulated'||q.sell_status!=='simulated'||!(units>0&&b>0&&s>0&&units*mark>=950&&units*mark<=1050))return [];const bp=units/b,sp=units/s;return bp>=spot&&sp<=spot?[50*(bp-sp)/spot]:[];});
    const models=dexInventoryAggregate(dex.map(r=>r.source),'full',false).pools.filter(r=>r.full||r.reserve),ownership=dexOwnershipRows(profiles,models),verified=ownership.filter(r=>r.gns!==null),total=sum(models.map(r=>r.g)),owned=sum(verified.map(r=>r.gns));
    const groups=new Map();let paired=0;for(const {r,b,s} of bands){if(!b||!s||!Number.isFinite(b.g)||!Number.isFinite(s.g)||b.g<0||s.g<0)continue;const brand=String(r.source.venue||'').trim().toLowerCase().replace(/^traderjoe(?:-.*)?$/,'trader joe');if(!brand)continue;const k=r.type+'/'+brand,v=b.g+s.g;if(!Number.isFinite(v)||v<=0)continue;paired++;groups.set(k,(groups.get(k)||0)+v);}
    const all=sum([...groups.values()]),diversification=all>0?1-[...groups.values()].reduce((s,v)=>s+(v/all)**2,0):null;
    return {buy:buy.value,sell:sell.value,slippage:cexImpact.length&&dexImpact.length?(Math.min(...cexImpact)+Math.min(...dexImpact))/2:null,spread:median(spreads),protocol:owned!==null&&total>0?100*owned/total:null,diversification,coverage:[buy.count+'/'+rows.length+' · '+buy.limited+' bounded',sell.count+'/'+rows.length+' · '+sell.limited+' bounded',cexImpact.length+' CEX / '+dexImpact.length+' DEX paired quotes',spreads.length+'/'+cex.length+' observed CEX spreads',verified.length+'/'+models.length+' full/reserve models attributed',groups.size+' venue groups · '+paired+' paired markets'],bestCex:cexImpact.length?Math.min(...cexImpact):null,bestDex:dexImpact.length?Math.min(...dexImpact):null};
}
function gnsLiquidityHealthPanel(rows,profiles,quotes,scope){
    const raw=gnsLiquidityHealthInputs(rows,profiles,quotes),h=gnsLiquidityHealthScore(raw),t=GNS_LIQUIDITY_HEALTH_V1;
    return panel('GNS Liquidity Health Index','Experimental v1 · 0–100 · '+scope+'. Fixed provisional scoring targets, not a calibrated risk rating. Observed subset only; CEX and DEX depths are not simultaneous or executable together.',kpis(kpi('Liquidity health · provisional',h.score===null?'Unavailable':fmt(h.score,1)+' / 100',h.coveredWeight+'% of component weight observed'),kpi('Best paired CEX impact',pct(raw.bestCex),'1000 native quote units'),kpi('Best paired DEX impact',pct(raw.bestDex),'Approximately $1,000 quote'))+table(['Component','Weight','Observed input','Score / 100','Weighted points','Coverage'],h.rows,(r,i)=>[esc(r.label),r.weight+'%',r.value===null?'—':fmt(r.value,r.label==='Exchange diversification'?3:2)+' '+esc(r.unit),fmt(r.score,1),fmt(r.contribution,1),esc(raw.coverage[h.rows.indexOf(r)])])+`<p class="sub">Rubric v1: each ±2% depth reaches 100 at ${t.depthGns.toLocaleString('en-US')} GNS; execution impact and CEX spread decrease linearly to zero at ${t.slippagePct}% and ${t.spreadPct}%; identified protocol principal reaches 100 at ${t.protocolSharePct}% of full/reserve modeled GNS; diversification reaches 100 at 1 − HHI = ${t.diversification} (four equal venue groups). No missing-weight redistribution. Execution uses the best two-sided average adverse price impact in each class, equal-weighted, versus local midpoint/spot; CEX native EUR/USDT and DEX marked ~$1,000 notionals are approximate comparisons, include spread/price impact, and may differ in fees. Protocol contribution is a conservative identified share, not total ownership or a guarantee of liquidity. Diversification weights the sum of observed ±2% bids and asks by exchange brand; incomplete markets may distort the score. Historical component scores use a narrower fixed cohort; changing coverage can change the current score.</p>`);
}
function cexDepthEvidence(rows,band=2){
    if(!VENUE_DEPTH_BANDS.includes(band))band=2;
    const books=rows.filter(r=>r.type==='CEX');
    const sample=data?.aggregates?.delisting_watch?.cex_samples,anchor=Date.parse(data?.observed_at);
    const window24=sample?.schema===1&&sample.step_seconds===300?cexSampleWindow(sample.latest_24h,anchor):null;
    const coverage=r=>{
        if(!window24||anchor-window24.to>300000||r.duplicate)return '—';
        const book=r.source,match=window24.rows.find(x=>x.venue===book.venue&&x.quote_currency===book.quote_currency);
        return match?match.observed_slots+'/'+window24.expected:'—';
    };
    return table(['Exchange','Book / spread','Published bands','+'+band+'% buy GNS (asks)','−'+band+'% sell GNS (bids)','24h samples (5 min)','Evidence'],books,r=>{
        const b=r.source,buy=r.depth(band,'buy'),x=r.depth(band,'sell'),widths=VENUE_DEPTH_BANDS.filter(w=>r.depth(w,'buy')!==null||r.depth(w,'sell')!==null),spread=num(b.spread_pct),reason=String(b.failure_reason||'');
        const state=r.duplicate?'Duplicate excluded':b.status!=='observed'?'Unavailable':!r.fresh?'Outside snapshot time':'Observed';
        const note=r.duplicate||b.status!=='observed'||!r.fresh?(b.status!=='observed'&&/^(http_\d{3}|api_error|timeout|network_error|invalid_or_empty_book|request_failed|market_not_returned)$/.test(reason)?reason:state):[widths.length===1&&widths[0]===2?'Legacy ±2% only':null,...[buy,x].map((v,i)=>(i?'Sell · ':'Buy · ')+(v?.g===0&&v.status==='Returned band'?'Observed zero in band':v?.status||'Missing'))].filter(Boolean).join(' · ');
        return [esc(r.label),esc(state)+(spread!==null?' · '+esc(pct(spread)):''),widths.length?esc(widths.map(w=>'±'+w+'%').join(', ')) :'—',vaultAmount(buy?.g,'GNS'),vaultAmount(x?.g,'GNS'),coverage(r),esc(note)];
    });
}
// Match CEX books to the exact retained DEX collection, not merely its date.
// A fixed endpoint cohort per band and side prevents changes in venue count
// from being mistaken for liquidity changes. Historical CEX bounds are excluded.
function historicalVenueDepth(days,marks,scope='all',cutoff=Infinity){
    const grouped=new Map();
    for(const m of arr(marks)){const t=Date.parse(m?.observed_at);if(!Number.isFinite(t)||t>cutoff||!Array.isArray(m.books))continue;const g=grouped.get(t)||[];g.push(m);grouped.set(t,g);}
    const inputs=[];
    for(const d of days){const t=Date.parse(d.observed_at),matches=grouped.get(t)||[];if(!Number.isFinite(t)||t>cutoff||!matches.length)continue;
        // Daily and hourly marks can coexist. Accept identical observations or
        // a superset of missing fields; conflicting values exclude that book.
        const books=new Map(),conflicts=new Set(),statuses=new Map();
        for(const m of matches){const seen=new Set();for(const b of m.books){const venue=String(b.venue||'').trim().toLowerCase(),currency=String(b.quote_currency||'').toUpperCase(),pair=String(b.pair||'GNS/'+currency).toUpperCase(),bt=Date.parse(b.observed_at);if(!venue||!currency||pair!=='GNS/'+currency)continue;const k=venue+'/'+pair;if(seen.has(k)){conflicts.add(k);continue;}seen.add(k);if(statuses.has(k)&&statuses.get(k)!==b.status)conflicts.add(k);statuses.set(k,b.status);if(b.status!=='observed'||!Number.isFinite(bt)||bt<t-3600000||bt>Math.min(t+3600000,cutoff))continue;
            const previous=books.get(k);if(previous&&Date.parse(previous.observed_at)!==bt){conflicts.add(k);continue;}
            if(previous&&VENUE_DEPTH_BANDS.some(w=>['buy','sell'].some(side=>{const a=cexStandardDepth(previous,w,side),z=cexStandardDepth(b,w,side);return a&&z&&(a.g!==z.g||a.q!==z.q||a.status!==z.status);})))conflicts.add(k);
            if(previous&&['spread_pct','midpoint','bid','ask'].some(f=>num(previous[f])!==null&&num(b[f])!==null&&num(previous[f])!==num(b[f])))conflicts.add(k);
            if(previous&&VENUE_DEPTH_BANDS.some(w=>['buy','sell'].some(side=>{const a=previous.depth_bands?.[w]??(w===2?previous:null),z=b.depth_bands?.[w]??(w===2?b:null);return ['gns','quote'].some(f=>num(a?.[side+'_'+f])!==null&&num(z?.[side+'_'+f])!==null&&num(a[side+'_'+f])!==num(z[side+'_'+f]))||(typeof a?.[side+'_band_covered']==='boolean'&&typeof z?.[side+'_band_covered']==='boolean'&&a[side+'_band_covered']!==z[side+'_band_covered']);})))conflicts.add(k);
            // Merge only non-conflicting, measured sides; never infer from midpoint.
            const merged={...(previous||{}),...b,depth_bands:{...(previous?.depth_bands||{}),...(b.depth_bands||{})}};
            for(const w of VENUE_DEPTH_BANDS){const band={};for(const side of ['buy','sell']){const x=cexStandardDepth(b,w,side)||cexStandardDepth(previous,w,side);if(x){band[side+'_gns']=x.g;band[side+'_quote']=x.q;band[side+'_band_covered']=x.status==='Returned band';}}
                if(Object.keys(band).length)merged.depth_bands[w]=band;}
            if(num(merged.spread_pct)===null&&num(previous?.spread_pct)!==null)merged.spread_pct=previous.spread_pct;
            books.set(k,merged);
        }}
        for(const k of conflicts)books.delete(k);
        const pools=new Map(),seen=new Set();for(const p of dexScope(d.pools,scope)){const k=dexHistoryPoolKey(p),pt=num(p.timestamp);if(!k||!Number.isSafeInteger(p.block)||p.block<1||!/^0x[0-9a-f]{64}$/i.test(p.block_hash||'')||pt===null||Math.abs(pt*1000-t)>3600000||pt*1000>cutoff)continue;if(seen.has(k)){pools.delete(k);continue;}seen.add(k);pools.set(k,p);}
        inputs.push({day:d.day,observed_at:d.observed_at,books,pools});
    }
    inputs.sort((a,b)=>a.day.localeCompare(b.day));
    const value=(p,type,band,side)=>{if(type==='CEX'){const r=cexStandardDepth(p,band,side);return r?.status==='Returned band'?r.g:null;}const r=p?.depth?.[band]?.[side],v=num(r?.gns),q=num(r?.quote_usd);return v!==null&&q!==null&&v>=0&&q>=0?v:null;};
    const series=[];
    for(const band of VENUE_DEPTH_BANDS)for(const side of ['sell','buy']){
        const valid=(m,type,k)=>value(m[type==='CEX'?'books':'pools'].get(k),type,band,side)!==null;
        const candidates=inputs.filter(m=>[...m.books.keys()].some(k=>valid(m,'CEX',k))&&[...m.pools.keys()].some(k=>valid(m,'DEX',k)));
        const first=candidates[0],last=candidates.at(-1),keys={CEX:[],DEX:[]};
        if(first&&last)for(const type of ['CEX','DEX'])keys[type]=[...first[type==='CEX'?'books':'pools'].keys()].filter(k=>valid(first,type,k)&&valid(last,type,k));
        const history=inputs.map(m=>{const totals={};for(const type of ['CEX','DEX'])totals[type]=keys[type].length&&keys[type].every(k=>valid(m,type,k))?keys[type].reduce((sum,k)=>sum+value(m[type==='CEX'?'books':'pools'].get(k),type,band,side),0):null;return {day:m.day,...totals};});
        series.push({band,side,keys,history});
    }
    return {inputs,series};
}
// Historical component evidence uses a fixed two-sided cohort, not the changing
// observed subset of the live index. Never substitute one class for both.
function historicalHealthComponents(inputs){
    const value=(p,type,side)=>{if(type==='CEX'){const d=cexStandardDepth(p,2,side);return d?.status==='Returned band'?d.g:null;}const r=p?.depth?.[2]?.[side],g=num(r?.gns),q=num(r?.quote_usd);return g!==null&&g>=0&&q!==null&&q>=0?g:null;};
    const brand=(p,type)=>{const s=String(p?.venue||'').trim().toLowerCase().replace(/^traderjoe(?:-.*)?$/,'trader joe');return s?type+'/'+s:null;};
    const spread=p=>{const b=num(p?.bid),a=num(p?.ask);return b>0&&a>=b?100*(a-b)/((a+b)/2):null;};
    const map=(m,type)=>type==='CEX'?m.books:m.pools;
    const valid=(m,type,k)=>{const p=map(m,type).get(k);return brand(p,type)&&['buy','sell'].every(s=>value(p,type,s)!==null);};
    const types=['CEX','DEX'],candidates=inputs.filter(m=>types.every(type=>[...map(m,type).keys()].some(k=>valid(m,type,k))));
    const first=candidates[0],last=candidates.at(-1),keys={CEX:[],DEX:[]};
    if(first&&last)for(const type of types)keys[type]=[...map(first,type).keys()].filter(k=>valid(first,type,k)&&valid(last,type,k)&&brand(map(first,type).get(k),type)===brand(map(last,type).get(k),type));
    const have=types.every(type=>keys[type].length>0);
    const spreadKeys=have?keys.CEX.filter(k=>spread(first.books.get(k))!==null&&spread(last.books.get(k))!==null):[];
    const rows=inputs.map(m=>{
        const complete=have&&types.every(type=>keys[type].every(k=>valid(m,type,k)&&brand(map(m,type).get(k),type)===brand(map(first,type).get(k),type)));
        const raw={buy:null,sell:null,slippage:null,spread:null,protocol:null,diversification:null};
        if(complete){
            const group=new Map();let buy=0,sell=0;
            for(const type of types)for(const k of keys[type]){const p=map(m,type).get(k),b=value(p,type,'buy'),s=value(p,type,'sell'),id=brand(p,type);buy+=b;sell+=s;group.set(id,(group.get(id)||0)+b+s);}
            if(Number.isFinite(buy)&&Number.isFinite(sell)){raw.buy=buy;raw.sell=sell;const total=buy+sell;if(Number.isFinite(total)&&total>0)raw.diversification=1-[...group.values()].reduce((s,v)=>s+(v/total)**2,0);}
            const spreads=spreadKeys.map(k=>spread(m.books.get(k)));if(spreads.length&&spreads.every(x=>x!==null)){spreads.sort((a,b)=>a-b);raw.spread=(spreads[Math.floor((spreads.length-1)/2)]+spreads[Math.floor(spreads.length/2)])/2;}
        }
        const score=gnsLiquidityHealthScore(raw);return {day:m.day,raw,scores:score.rows.map(r=>r.score),coveredWeight:score.coveredWeight,score:score.score};
    });
    return {keys,spreadKeys,rows};
}
function historicalHealthComponentsPanel(inputs,scope){
    const h=historicalHealthComponents(inputs),available=h.rows.filter(r=>r.raw.buy!==null&&r.raw.sell!==null),last=available.at(-1),labels=gnsLiquidityHealthScore({}).rows;
    const fmtScore=v=>v===null?'—':fmt(v,1)+' / 100';
    const charts=[1,0,3,5].filter(i=>h.rows.some(r=>r.scores[i]!==null)).map(i=>chart(labels[i].label+' · component score',h.rows,r=>r.scores[i],fmtScore,'linear',86400000,false,100));
    return panel('Historical liquidity health components','Fixed paired ±2% CEX/DEX cohort · same collection marks · excludes bounded CEX books. Individual v1 rubric scores only; not the historical composite or directly comparable to the current broader observed-subset score.',kpis(kpi('Comparable books / pools',h.keys.CEX.length+' / '+h.keys.DEX.length,'Fixed endpoints, both directions'),kpi('Paired observations',available.length+' / '+inputs.length,'Missing days remain gaps'),kpi('Historical composite','Unavailable','Matching two-sided DEX execution and ownership evidence not retained'))+table(['Component','Weight','Latest comparable score','Observed days'],labels,(r,i)=>{const j=labels.indexOf(r);return [esc(r.label),r.weight+'%',fmtScore(last?.scores[j]??null),h.rows.filter(x=>x.scores[j]!==null).length+' / '+inputs.length];})+(charts.length?chartGroup(...charts):callout('No complete fixed-cohort historical depth observations yet.'))+`<p class="sub">Historical spread uses ${h.spreadKeys.length} fixed CEX books with matching bid/ask evidence. Execution slippage and protocol-owned liquidity are deliberately unavailable here. No missing-weight redistribution or historical composite is calculated.</p>`);
}
function pairedVenueCoverage(series){return series.map(r=>({band:r.band,side:r.side,days:r.history.length,paired:r.history.filter(x=>x.CEX!==null&&x.DEX!==null).length,books:r.keys.CEX.length,pools:r.keys.DEX.length}));}
function venueHistoryWindow(days,end,period){
    if(period==='all')return days;
    const n=Number(period);if(![7,30,90,365].includes(n)||!Number.isFinite(end))return [];
    const today=new Date(end).toISOString().slice(0,10),start=new Date(Date.parse(today)-(n-1)*86400000).toISOString().slice(0,10);
    return days.filter(r=>r.day>=start&&r.day<=today);
}
function historicalObservedShare(series){
    return series.map(r=>({...r,history:r.history.map(x=>({...x,cexShare:spotObservedShare(x.CEX,x.DEX),dexShare:spotObservedShare(x.DEX,x.CEX)}))}));
}
function historicalVenueDepthPanel(scope){
    const end=Date.parse(data.observed_at),cutoff=Date.parse(data.completed_at||data.observed_at),watch=a().delisting_watch||{},days=venueHistoryWindow(dexHistoryDays(),end,venueHistoryPeriod),marks=[...arr(watch.history),...arr(watch.liquidity_daily),{observed_at:data.observed_at,books:arr(watch.books)}];
    const controls=selector('venueHistoryPeriod',[['7','7 days'],['30','30 days'],['90','90 days'],['365','365 days'],['all','All retained']],venueHistoryPeriod);
    if(!days.length||!Number.isFinite(end)||!Number.isFinite(cutoff))return panel('Historical CEX vs DEX capacity','Calendar date range.',controls+'<p class="empty">No observations in this period.</p>');
    const {inputs,series}=historicalVenueDepth(days,marks,scope,cutoff),sell=series.filter(r=>r.side==='sell'),buy=series.filter(r=>r.side==='buy'),last=r=>r.history.filter(x=>x.CEX!==null&&x.DEX!==null).at(-1),first=r=>r.history.find(x=>x.CEX!==null&&x.DEX!==null),fmtChange=(a,b)=>a>0&&b!==null?pct(100*(b/a-1)):'—';
    const charts=rs=>chartGroup(...rs.filter(r=>r.keys.CEX.length&&r.keys.DEX.length).flatMap(r=>['CEX','DEX'].map(type=>chart((type==='DEX'?'DEX · '+(scope==='all'?'Aggregated (four core chains)':chain(scope)):'CEX · global books')+' · '+(r.side==='sell'?'sell −':'buy +')+r.band+'% · GNS',r.history.map(x=>({...x,[type]:x.CEX!==null&&x.DEX!==null?x[type]:null})),type,compactAmountLabel,'linear'))));
    const summaries=rs=>table(['Band','Matched books / pools','First paired day','Last paired day','CEX GNS','CEX change','DEX GNS','DEX change'],rs,r=>{const x=first(r),z=last(r);return [(r.side==='sell'?'−':'+')+r.band+'%',r.keys.CEX.length+' / '+r.keys.DEX.length,x?.day||'—',z?.day||'—',vaultAmount(z?.CEX),x?.day!==z?.day?fmtChange(x?.CEX,z?.CEX??null):'—',vaultAmount(z?.DEX),x?.day!==z?.day?fmtChange(x?.DEX,z?.DEX??null):'—'];});
    return panel('Historical CEX vs DEX sell capacity','Same retained collection timestamp; fixed endpoint cohort separately for each side and band. Only returned CEX bands; DEX modeled local-spot movement (Liquidity Book lower bounds). Native GNS, no currency conversion. Missing observations break both paired series; independent chart scales. Not executable routed depth.',controls+`<p class="sub">${inputs.length}/${days.length} DEX daily observations matched to retained CEX collection marks. Older archives may contain quote amounts without GNS quantities; no midpoint estimates. Historical component evidence is not a complete Liquidity Health Index.</p>`+summaries(sell)+researchDetails('venue-history/'+scope+'/coverage','Paired observation coverage by band',()=>table(['Band','Side','Books','Pools','Paired days'],pairedVenueCoverage(series),r=>['±'+r.band+'%',esc(r.side),fmt(r.books,0),fmt(r.pools,0),r.paired+' / '+r.days]))+charts(sell)+researchDetails('venue-history/'+scope+'/shares','Historical observed depth shares',()=>'<p class="sub">Fixed endpoint cohorts; changes in relative capacity are not evidence of transfers or actual liquidity migration. Missing paired values and zero combined depth have no share.</p>'+chartGroup(...historicalObservedShare(series).filter(r=>r.keys.CEX.length&&r.keys.DEX.length).flatMap(r=>['cexShare','dexShare'].map(k=>chart((k==='cexShare'?'CEX · global books':'DEX · '+(scope==='all'?'Aggregated (four core chains)':chain(scope)))+' · '+r.side+' '+r.band+'% · share of observed depth',r.history,k,pct,'linear')))))+researchDetails('venue-history/'+scope+'/buy','Historical buy capacity',()=>summaries(buy)+charts(buy)))+historicalHealthComponentsPanel(inputs,scope);
}
// Keep a focused historical comparison visible; all bands remain in advanced evidence.
function selectedVenueHistoryPanel(){
    const end=Date.parse(data.observed_at),cutoff=Date.parse(data.completed_at||data.observed_at),watch=a().delisting_watch||{},days=venueHistoryWindow(dexHistoryDays(),end,venueHistoryPeriod),marks=[...arr(watch.history),...arr(watch.liquidity_daily),{observed_at:data.observed_at,books:arr(watch.books)}];
    const controls=selector('venueHistoryPeriod',[['7','7 days'],['30','30 days'],['90','90 days'],['365','365 days'],['all','All retained']],venueHistoryPeriod);
    if(!days.length||!Number.isFinite(end)||!Number.isFinite(cutoff))return panel('Historical CEX vs DEX liquidity','Fixed matched cohorts.',controls+'<p class="empty">No comparable observations in this period.</p>');
    const {series}=historicalVenueDepth(days,marks,'all',cutoff), selected=historicalObservedShare(series.filter(r=>r.band===Number(spotOverviewBand)));
    const paired=r=>r.history.filter(x=>x.CEX!==null&&x.DEX!==null);
    return panel('Historical CEX vs DEX liquidity','Selected relative price band · GNS units · fixed matched endpoint cohorts. Buy and sell capacities use a common CEX/DEX scale within each side. Missing observations are not zero.',controls+table(['Side','Books / pools','Paired days','Latest paired day','CEX GNS','DEX GNS','DEX share'],selected,r=>{const x=paired(r).at(-1);return [esc(r.side),r.keys.CEX.length+' / '+r.keys.DEX.length,paired(r).length+' / '+days.length,esc(x?.day||'—'),vaultAmount(x?.CEX),vaultAmount(x?.DEX),pct(x?.dexShare)];})+chartGroup(...selected.filter(r=>paired(r).length).flatMap(r=>{const points=paired(r),max=Math.max(1,Math.ceil(Math.max(...points.flatMap(x=>[x.CEX,x.DEX]))));return ['CEX','DEX'].map(type=>chart((type==='DEX'?'DEX · Aggregated (four core chains)':'CEX · global books')+' · historical '+r.side+' capacity · '+(r.side==='buy'?'+':'−')+r.band+'% · GNS',r.history.map(x=>({...x,[type]:x.CEX!==null&&x.DEX!==null?x[type]:null})),type,compactAmountLabel,'linear',86400000,false,Number.isSafeInteger(max)?max:null));}))+chartGroup(...selected.filter(r=>paired(r).length).map(r=>chart('DEX aggregate · share of observed '+r.side+' depth · '+r.band+'%',r.history,'dexShare',pct,null,86400000,false,100)))+'<p class="sub">CEX returned bands and modeled DEX local-spot movement. Shares refer only to the matched observed cohort; not market-wide liquidity or evidence of actual capital migration.</p>'+researchDetails('comparison/history-all','All historical bands, capacities & coverage',()=>historicalVenueDepthPanel('all').replace(controls,'')));
}
function crossVenueDepthPanel(books,profiles,scope='Four core chains',includeHistory=true){
    const start=Date.parse(data.observed_at),end=Date.parse(data.completed_at||data.observed_at),rows=crossVenueDepthRows(books,profiles,start,end),summary=liveDepthSummary(rows);
    if(!rows.length)return '';
    const valuation=a().supply_audit?.valuation,mark=num(valuation?.price_usd),ts=num(valuation?.price_timestamp),reference=mark>0&&ts!==null&&Number.isFinite(start)&&Math.abs(ts*1000-start)<=3600000?mark:null;
    const cell=(x)=>x.gns===null?'—'+`<div class="sub">0/${x.total} observed</div>`:vaultAmount(x.gns,'GNS')+(reference!==null?`<div class="sub">${vaultDollar(x.gns*reference)} at reference</div>`:'')+`<div class="sub">${x.count}/${x.total} ${x.limited?' · '+x.limited+' bounded':''}</div>`;
    const ratio=(c,d)=>c.gns!==null&&d.gns!==null&&c.gns>0?fmt(d.gns/c.gns,2)+'×':'—';
    const header=['Relative band','CEX bids','DEX bids','DEX / CEX bids','CEX asks','DEX asks','DEX / CEX asks'];
    const sell=summary.find(r=>r.band===2),legacy=rows.filter(r=>r.type==='CEX'&&r.fresh&&!r.duplicate&&r.source.status==='observed'&&r.depth(2,'sell')!==null&&VENUE_DEPTH_BANDS.filter(w=>r.depth(w,'buy')!==null||r.depth(w,'sell')!==null).length===1).length;
    const selected=includeHistory?sell:summary.find(r=>r.band===Number(spotOverviewBand))||sell;
    const headline=(type,side)=>{const x=selected[type+side];return tokenKpi(type+' '+side+' depth · '+(side==='buy'?'+':'−')+selected.band+'%',x.gns,x.count+'/'+x.total+' '+(type==='CEX'?'books':'modeled pools')+(x.limited?' · '+x.limited+' bounded':''));};
    const legend='<div class="dex-chart-legend"><span><i class="venue-depth-key cex"></i> CEX</span><span><i class="venue-depth-key dex"></i> DEX</span></div>';
    const chartScope=scope==='Four core chains'?'DEX: Aggregated · four core chains; CEX: global books':'DEX: '+scope+'; CEX: global books';
    const comparisonCharts=includeHistory?`<p class="sub">Independent chart scales below keep small CEX amounts visible. Compare numerical values in the table, not bar heights between charts.</p><div class="depth-target-grid">${crossVenueDepthChart(summary,'sell','CEX',['CEX','DEX'],'CEX · global books')}${crossVenueDepthChart(summary,'sell','DEX',['CEX','DEX'],chartScope)}</div>`+researchDetails('venue-depth/'+scope+'/buy','Buy-side depth charts',`<div class="depth-target-grid">${crossVenueDepthChart(summary,'buy','CEX',['CEX','DEX'],'CEX · global books')}${crossVenueDepthChart(summary,'buy','DEX',['CEX','DEX'],chartScope)}</div>`):legend+'<p class="sub">Buy = GNS available on asks as price rises; sell = GNS absorbed by bids as price falls. Shared CEX/DEX scale within each direction. Small bars may be hard to see; use the table for exact values.</p><div class="depth-target-grid">'+crossVenueDepthChart(summary,'buy',null,['CEX','DEX'],chartScope)+crossVenueDepthChart(summary,'sell',null,['CEX','DEX'],chartScope)+'</div>';
    const comparison=panel('CEX vs DEX liquidity depth','CEX buys consume asks and sells consume bids. DEX capacity stops at the first gap or verified boundary. Each venue uses its own midpoint or spot. Global CEX books; DEX scope: '+scope+'. Before fees; partial coverage, not executable routed depth.',kpis(headline('CEX','buy'),headline('DEX','buy'),headline('CEX','sell'),headline('DEX','sell'))+(legacy?`<p class="sub">${legacy} legacy CEX book(s) retained only ±2%. Other bands require fresh order-book collection; missing is not zero.</p>`:'')+table(header,summary,r=>['±'+r.band+'%',cell(r.CEXsell),cell(r.DEXsell),ratio(r.CEXsell,r.DEXsell),cell(r.CEXbuy),cell(r.DEXbuy),ratio(r.CEXbuy,r.DEXbuy)])+comparisonCharts+researchDetails('venue-depth/'+scope+'/evidence','CEX book coverage and missing data',()=>cexDepthEvidence(rows,selected.band))+researchDetails('venue-depth/'+scope+'/quote','Gross quote cost and proceeds',`<p class="sub">Actual CEX quote amounts remain in native currencies; DEX values are modeled USD marks. EUR and USDT are not assumed to be USD.</p>`+table(['Band','CEX buy cost','DEX buy cost · USD','CEX sale proceeds','DEX sale proceeds · USD'],summary,r=>['±'+r.band+'%',Object.entries(r.CEXbuy.quotes).map(([k,v])=>vaultAmount(v,k)).join(' · ')||'—',vaultDollar(r.DEXbuy.usd),Object.entries(r.CEXsell.quotes).map(([k,v])=>vaultAmount(v,k)).join(' · ')||'—',vaultDollar(r.DEXsell.usd)]))+`<p class="sub">${reference!==null?'GNS reference mark: $'+esc(dexPriceText(reference))+' · '+esc(dt(new Date(ts*1000).toISOString()))+'. USD equivalents value GNS quantities only; not quote proceeds. ':''}Ratios compare available subtotals. Bounded books and discrete-bin lower bounds are incomplete. Stale and duplicate identities are excluded.</p>`);
    return comparison+(includeHistory?historicalVenueDepthPanel(scope==='Four core chains'?'all':selectedChain):'')+gnsLiquidityHealthPanel(rows,profiles,arr(a().gns_distribution?.dex_quotes?.rows),scope);
}
function dexTargetDepthPanel(){
    const profiles=dexPoolProfiles(),r=dexInventoryAggregate(profiles,'25'),ref=r.reference;
    if(!(ref>0))return '';
    const custody=dexCustodyCoverage(profiles,r);
    const preset=()=>{
    const targets=[.5,.75,.9,.95,.98,.99,1.01,1.02,1.05,1.1,1.25,1.5,2,5].map(x=>ref*x).concat([.15,.20,.25,.50]).sort((a,b)=>a-b).filter((x,i,a)=>!i||Math.abs(x/a[i-1]-1)>1e-8);
    const results=targets.map(target=>{const side=target>ref?'buy':'sell',depth=dexTargetDepthSummary(profiles,target,side);return {target,side,...depth,custody:dexTargetCustodyCoverage(depth.rows,custody)};});
    const fmt=v=>'$'+dexPriceText(v),label=x=>esc(chain(x.chain)+' · '+(x.venue||'DEX')+' · '+(x.pair||x.address));
    const headline=table(['Target USD / GNS','Direction','GNS units','Quote USD (gross)','Modeled pools','Known custody covered','Already beyond'],results,x=>[esc(fmt(x.target)),x.side==='buy'?'Buy GNS':'Sell GNS',vaultAmount(x.g),vaultDollar(x.usd),x.modeled+'/'+x.total,x.custody.share===null?'—':pct(x.custody.share),x.already]);
    const details=()=>results.map(x=>`<details class="holdings-detail"><summary>${esc(fmt(x.target))} · ${x.side} · ${x.modeled}/${x.total} pools modeled</summary>${kpis(dollarKpi('Modeled pool custody',x.custody.knownPools?x.custody.modeled:null),dollarKpi('Excluded pool custody',x.custody.knownPools?x.custody.excluded:null),dollarKpi('Already-beyond custody',x.custody.knownPools?x.custody.already:null),dollarKpi('Fully priced custody',x.custody.knownPools?x.custody.known:null,x.custody.knownPools+'/'+x.total+' pools'),kpi('Unknown custody',String(x.custody.unknownPools),'Pools excluded from capital denominator'))}${table(['Pool','GNS units','Quote units','Quote asset','Quote USD','Target bin USD','Status'],x.rows,z=>[label(z.pool),vaultAmount(z.g),vaultAmount(z.q),esc(dexQuoteAsset(z.pool)),vaultDollar(z.usd),z.landingUsd>0?esc(fmt(z.landingUsd)):'—',esc(z.status)])}${dexTargetFeeDetails(x,x.target,x.side)}</details>`).join('');
    return `<p class="sub">Discrete modeled targets; pool coverage can change between bars. Missing observations are not zero. Buy and sell charts have independent scales.</p><div class="depth-target-grid">${['buy','sell'].map(side=>dexTargetDepthChart(results,side,'usd')).join('')}</div>`+headline+researchDetails('dex/preset-gns-charts','GNS units by target (buy and sell)',()=>`<div class="depth-target-grid">${['buy','sell'].map(side=>dexTargetDepthChart(results,side,'g')).join('')}</div>`)+researchDetails('dex/depth-targets','Per-target pool amounts and exclusions',details);};
    const fmt=v=>'$'+dexPriceText(v);
    return panel('Modeled cumulative depth to target price','Frictionless movement from each pool’s own observed spot to a common USD target, across validated full-range concentrated-liquidity profiles, complete constant-product reserves and reconciled Liquidity Book bins. Buy rows show GNS removed and quote deposited; sell rows show GNS deposited and quote removed. Values exclude fees, rounding, dynamic fee changes, gas, routing and market movements. Not executable quotes.',dexCustomTargetPanel(profiles,r,custody)+`<p class="sub">Reference ${esc(fmt(ref))} · Frictionless modeled targets; excludes gas, fees and routing. Coverage varies by target. Not executable quotes.</p>`+researchDetails('dex/preset-targets','Preset price targets & depth charts',preset)+researchDetails('dex/depth-method','Depth methodology & exclusions',()=>`<p class="sub">Reference ${esc(fmt(ref))}. Full tick profiles require continuous positive liquidity to the target; constant-product pools use x × y = k and the reserve ratio. Liquidity Book depth clears funded bins before the first funded bin at or beyond the target (a discrete price step); the additional positive trade to enter that bin is omitted, so amounts are lower bounds. All models require valid USD quote marks. Already-beyond pools, tick liquidity gaps, bounded profiles, empty or invalid reserves and unreachable bin targets are excluded; their amounts are unknown or not applicable, never assumed zero. Independent pools may have different pinned blocks. Known custody covered measures the share of fully priced, pinned pool contract balances in modeled pools, not the share of executable market depth. Unknown custody is excluded from that denominator. See each target for the capital breakdown and separate fixed-fee subset. Uniswap input is grossed up at its pinned fee tier; Trader Joe V1 solves for the actual reserve ratio including retained input fees. Dynamic-fee pools are excluded from fee-inclusive results. Native input fees are not Gains revenue.</p>`));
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
    return '<div class="dex-compact-kpis">'+kpis(kpi('Pool spot',price(spot),'Liquidity Book'),kpi('Reserve bins',fmt(n,0),bins.filter(b=>b.g>0||b.q>0).length+' nonempty'),kpi(r.window_only===false?'Total GNS reserves':'GNS in observed bins',fmt(bins.reduce((s,b)=>s+b.g,0),2),'Actual reserves'),kpi(r.window_only===false?'Total quote reserves':'Quote in observed bins',fmt(bins.reduce((s,b)=>s+b.q,0),4),'Actual reserves'))+'</div>'+shown+(nonempty.length?dexSingleInventoryChart([...groups.values()].map(b=>({lo:dexAxisValue(range,b.i/columns),hi:dexAxisValue(range,(b.i+1)/columns),gns:b.g,quote:b.q})),range,spot,mark,dexQuoteAsset(r),price,true):svg)+dexCumulativeChart(dexCumulativePoolParts(bins,spot,true),range,spot,mark,dexQuoteAsset(r),price)+(r.window_only===false?'<p class="sub">Discovered bins reconcile exactly to pool LP reserves. Quantity scales show native reserves, not executable quotes.</p>':'<p class="sub">Observed bins include disjoint discovered bins. Unmeasured bins remain unknown. Quantity scales show native reserves, not executable quotes.</p>')+(num(r.total_reserve_gns)!==null&&r.window_only!==false?'<p class="sub">Pool-wide LP reserves: '+esc(fmt(r.total_reserve_gns,6))+' GNS / '+esc(fmt(r.total_reserve_quote,6))+' '+esc(r.quote_currency||'quote')+' · full distribution not reconciled.</p>':'')+(num(r.balance_gns)!==null?'<p class="sub">GNS contract balance: '+esc(fmt(r.balance_gns,6))+' · includes any non-LP balances or protocol fees.</p>':'')+researchDetails('dex/pool-lb-bins','On-chain reserve bins',()=>table(['Bin','Price','GNS','Quote'],bins,b=>[fmt(b.bin_id,0),price(b.p),fmt(b.g,6),fmt(b.q,6)]));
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
    const controls=`<div class="dex-pool-controls market-controls"><div class="filters dex-pool-picker"><label for="poolLiquidityChoice">Pool</label><select id="poolLiquidityChoice">${profiles.map(r=>`<option value="${esc(key(r))}" ${r===chosen?'selected':''}>${esc(label(r)+' · '+(poolLiquiditySort.startsWith('value-')?(dexPoolFullValue(r)===null?'USD unavailable':compact(dexPoolFullValue(r))+' LP') : poolLiquiditySort.startsWith('gns-')?(num(r.balance_gns)===null?'GNS unavailable':compactAmountLabel(r.balance_gns)+' GNS') : dexPoolStatus(r)))}</option>`).join('')}</select><label for="poolLiquiditySort">Sort pools</label><select id="poolLiquiditySort">${dexPoolSortOptions.map(([v,t])=>`<option value="${v}" ${v===poolLiquiditySort?'selected':''}>${esc(t)}</option>`).join('')}</select></div>${['observed_window','observed_reserves'].includes(chosen.status)?`<div class="filters dex-chart-settings">${dexZoomControl('poolLiquidityZoom',poolLiquidityZoom)}${['liquidity_book','constant_product'].includes(chosen.profile_kind)?'':`<label for="poolLiquidityDetail">Detail</label><select id="poolLiquidityDetail">${[20,40,80].map(n=>`<option value="${n}" ${String(n)===poolLiquidityDetail?'selected':''}>${n} bins</option>`).join('')}</select><label for="poolLiquidityMetric">Series</label><select id="poolLiquidityMetric"><option value="active" ${poolLiquidityMetric==='active'?'selected':''}>Active liquidity + inventory</option><option value="inventory" ${poolLiquidityMetric==='inventory'?'selected':''}>Token inventory</option></select>`}</div>`:''}<p class="sub dex-pool-identity"><strong>${esc(label(chosen))}</strong> · ${addressLink(chosen.chain,chosen.address,'Pool contract')} · ${esc(dexPoolStatus(chosen))}</p></div>`;
    const coverageTable=()=>researchDetails('dex/pool-list','All identified pools ('+profiles.length+')',()=>table(['Pool','GNS balance','Full LP value (USD)','Coverage'],profiles,r=>[esc(label(r)),vaultAmount(r.balance_gns),dexPoolFullValue(r)===null?'—':vaultDollar(dexPoolFullValue(r)),esc(dexPoolStatus(r))])+'<p class="sub">Full LP value estimates both assets at the pool spot and observed quote USD mark. Partial, unsupported and unpriced profiles have no comparable full value and sort last. Not total contract custody or executable liquidity.</p>');
    if(chosen.profile_kind==='constant_product'&&chosen.status==='observed_reserves'){
        const part=dexReservePart(chosen),mark=dexQuoteMark(chosen),asset=dexQuoteAsset(chosen),price=x=>(mark>0?'$':'')+dexPriceText(x*(mark>0?mark:1));
        const graph=part?dexCumulativeChart([part],dexReserveChartRange(part.spot,poolLiquidityZoom),part.spot,mark,asset,price):'<p class="empty">Cumulative reserve curve unavailable: complete pinned positive reserves required.</p>';
        return panel('Pool-wide liquidity by price',help,controls+kpis(tokenKpi('GNS reserves',chosen.total_reserve_gns),tokenKpi('Quote reserves',chosen.total_reserve_quote,asset),kpi('Reserve spot',part?price(part.spot):'—',mark>0?'USD per GNS':asset+' per GNS'))+'<p class="sub">Constant-product reserves are not discrete tick or bin allocations. Reserve depth is frictionless; fees and routing are excluded.</p>'+graph+coverageTable());
    }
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
    return panel('Pool-wide liquidity by price',help,controls+poolStats+scopeNote+legend+(inventory?'':'<h3 class="dex-chart-heading">Active liquidity · relative to visible peak</h3>'+svg)+(inventoryValid?dexSingleInventoryChart(bins,range,spot,mark,dexQuoteAsset(chosen),axis)+dexCumulativeChart(dexCumulativePoolParts(fullBins,spot),range,spot,mark,dexQuoteAsset(chosen),axis):inventory?svg:'<p class="empty">Modeled inventory unavailable.</p>')+`<p class="sub dex-chart-note">${inventory?'Inventory shown in native units with matching USD marks where available.':'Height is active liquidity relative to the visible window peak. Nonzero edge bars are valid for clipped or full-range positions.'} ${esc(note)} ${esc(chosen.quote_currency||'Quote token')} · Block ${esc(chosen.block??'—')}${dollar&&num(chosen.quote_price_timestamp)>0?' · USD mark '+esc(dt(new Date(Number(chosen.quote_price_timestamp)*1000).toISOString())):''}</p>`+researchDetails('dex/pool-scan','Pool inventory, custody & scan evidence',exactEvidence)+researchDetails('dex/pool-visible-bins','Visible price bins and modeled token inventory',()=>table(['Price from','Price to','Relative liquidity (visible peak)','GNS in bin','Quote in bin'],bins,r=>[axis(r.lo),axis(r.hi),pct(visibleLiquidityPeak?100*r.l/visibleLiquidityPeak:0),f(r.gns),f(r.quote)]))+researchDetails('dex/pool-exact-ticks','Measured tick intervals · exact source amounts',()=>table(['Lower tick','Upper tick','Price from','Price to','GNS units','Quote units'],bands,r=>[fmt(r.tick_lower,0),fmt(r.tick_upper,0),axis(r.lo),axis(r.hi),vaultAmount(r.gns_in_band),vaultAmount(r.quote_in_band)]))+coverageTable());
}
// The usable tick endpoints vary with spacing; endpoints near the protocol
// limits represent effectively full-range liquidity, not meaningful price targets.
function lpPriceText(v, dollar=false){
    const x=num(v);if(x===null||x<=0)return '—';
    const f=x<0.00001||x>=1e7?x.toExponential(3):x.toLocaleString('en-US',{maximumSignificantDigits:5});
    return (dollar?'$':'')+f;
}
function lpFullRange(p){const lo=num(p.tick_lower),hi=num(p.tick_upper);return lo!==null&&hi!==null&&lo<=-887000&&hi>=887000;}
function polPoolRangesPanel(d,chainFilter){
    const safe=treasuryGnsLiquidity(d).rows;
    const rows=safe.flatMap(({position:p,range})=>{
        const gns=addressKey(arr(d.chains).find(c=>c.chain===p.chain)?.token);
        const pool=addressKey(p.pool),tokens=arr(p.tokens);
        if(!pool||!tokens.some(t=>addressKey(t.token)===gns))return [];
        const quoteToken=tokens.find(t=>addressKey(t.token)!==gns),quoteAddress=addressKey(quoteToken.token);
        const price=addressKey(p.price_range?.quote_token)===quoteAddress?p.price_range:null;
        const lower=num(price?.lower_quote_per_gns),upper=num(price?.upper_quote_per_gns);
        const quote=displayTokenSymbol(quoteToken.symbol||price?.quote_symbol||quoteAddress.slice(0,10)+'…');
        return [{chain:p.chain,pool,quote,venue:p.dex,nft:nftLink(p),wallet:'Treasury Safe',price,bounds:lower>0&&upper>lower?{lower,upper}:null,status:range,block:p.block}];
    });
    const w=d?.aggregates?.provisional_treasury;
    const safeBaseIds=new Set(safe.filter(({position:p})=>p.chain==='base'&&addressKey(p.manager)===provisionalBaseManager).map(({position:p})=>String(p.id).replace(/^0+(?=\d)/,'')));
    if(chainFilter==='all'||chainFilter==='base'){
        for(const p of basePolPrincipalRows(d)||[]){
            if(safeBaseIds.has(p.id))continue;
            const bounds=basePolRangeBounds(p);
            rows.push({chain:'base',pool:p.pool,quote:'USDC',venue:'Uniswap V3',nft:basePolUniswapNftLink(p.id),wallet:'Base liquidity wallet',price:bounds?p.price_range:null,bounds,status:p.range_status,block:w.block});
        }
    }
    const visible=rows.filter(r=>chainFilter==='all'||r.chain===chainFilter).sort((a,b)=>a.chain.localeCompare(b.chain)||a.pool.localeCompare(b.pool)||(a.bounds?.lower??Infinity)-(b.bounds?.lower??Infinity));
    const funded=visible.filter(r=>r.status!=='empty'),empty=visible.filter(r=>r.status==='empty');
    const view=positions=>table(['Network / pool','Position / wallet','Price range','Pool spot','Status'],positions,r=>{
        const {price,bounds}=r,spot=num(price?.spot_quote_per_gns),unit=esc(r.quote)+'/GNS';
        const status={in_range:'In range',out_of_range:'Out of range',below_range:'Out of range',above_range:'Out of range',empty:'No liquidity'}[r.status]||'Range status unavailable';
        const side=status==='Out of range'&&bounds&&spot>0?(spot<bounds.lower?' · spot below':spot>bounds.upper?' · spot above':''):'';
        const range=bounds?(lpFullRange(price)?'Full range':lpPriceText(bounds.lower)+' – '+lpPriceText(bounds.upper)+' '+unit):'Range unavailable';
        const exact=bounds?' title="'+esc(price.lower_quote_per_gns+' – '+price.upper_quote_per_gns+' '+r.quote+'/GNS')+'"':'';
        return [esc(chain(r.chain)+' · GNS/'+r.quote)+'<br><span class="sub">'+esc(r.venue)+' · '+addressLink(r.chain,r.pool,r.pool.slice(0,8)+'…'+r.pool.slice(-4))+'</span>',
            r.nft+'<br><span class="sub">'+esc(r.wallet)+'</span>',
            '<span'+exact+'>'+range+'</span>',
            spot>0?lpPriceText(spot)+' '+unit+'<br><span class="sub">Block '+fmt(r.block,0)+'</span>':'—',esc(status+side)];
    },'positions');
    return panel('POL pool ranges','Each row shows one protocol-owned NFT range in quote tokens per GNS. The pool spot is from the position’s snapshot block.',
        (funded.length?view(funded):'<p class="sub">'+(empty.length?'All identified positions on this selection are empty.':'No verified GNS liquidity positions for this network selection.')+'</p>')+
        (empty.length?researchDetails('treasury/pol-empty-pool-ranges','Empty positions ('+empty.length+')',()=>view(empty)):''));
}
function dexPositionRanges(rows){
    const r=arr(rows).filter(x=>arr(x.tokens).some(t=>t.native_gns===true));
    if(!r.length)return '';
    return panel('Treasury LP price ranges','USD per GNS where a quote-token mark is available. Otherwise the quote currency is shown. Full range denotes positions near the protocol tick limits. Exact native bounds and block are in Details. Treasury positions only, not pool-wide liquidity.',
        table(['Chain / pair','LP NFT','Price range / GNS','Pool spot / GNS','Status','Principal','Details'],r,x=>{
            const p=x.price_range||{},mark=num(p.quote_price_usd),lo=num(p.lower_quote_per_gns),hi=num(p.upper_quote_per_gns),spot=num(p.spot_quote_per_gns),quote=String(p.quote_symbol||arr(x.tokens).find(t=>!t.native_gns)?.symbol||'—').toUpperCase(),dollar=mark>0,fmtPrice=v=>lpPriceText(v===null?null:v*(dollar?mark:1),dollar),unit=dollar?'':(' '+esc(quote)),full=lpFullRange(p),bounds=lo>0&&hi>lo;
            const range=bounds&&full?'Full range':bounds?fmtPrice(lo)+' – '+fmtPrice(hi)+unit:'—';
            return [esc(chain(x.chain)+' · GNS/'+quote)+'<br><span class="sub lp-venue">'+esc(x.dex)+'</span>',nftLink(x),range,spot>0?fmtPrice(spot)+unit:'—',esc(({in_range:'In range',out_of_range:'Out of range',empty:'No liquidity'})[polPositionRange(x)]||'Not collected'),usd(x.principal_usd),detailsButton([['Quote token',esc(quote)],['Lower bound (quote/GNS)',esc(p.lower_quote_per_gns??'—')],['Upper bound (quote/GNS)',esc(p.upper_quote_per_gns??'—')],['Pool spot (quote/GNS)',esc(p.spot_quote_per_gns??'—')],['Lower / upper tick',esc(String(p.tick_lower??'—')+' / '+String(p.tick_upper??'—'))],['Block',fmt(x.block,0)],['Pool',link(x.pool,'Contract')]])];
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
        (streams.length?table(['Network','Evidence','Observed transfers','Native units','Indexed blocks','Scan status'],streams,r=>[esc(chain(r.chain)),esc(r.kind==='migration'?'Migration deposits':r.kind==='payout'?'GNS payouts':'Zero-address transfers'),fmt(r.observed_events,0),r.kind==='payout'?(num(r.observed_gns)===null?'—':fmt(r.observed_gns,6)+' GNS'):fmt(r.observed_gfarm2,6),fmt(r.coverage_blocks,0),esc(r.status||'unavailable')]):callout('Historical GFARM2 scan not collected yet.'))+
        '<p class="sub">Zero-address transfers may be bridge withdrawals; migration deposits are not necessarily verified conversions. Missing historical scans do not establish inactivity.</p>'+gfarm2PaymentEvidence()+
        `<details class="holdings-detail"><summary>Historical transaction evidence</summary>${table(['Network','Type','Block','Native amount','Verified GNS mint','Transaction'],streams.flatMap(r=>arr(r.recent_events).map(e=>({...e,chain:r.chain,kind:r.kind}))),r=>[esc(chain(r.chain)),esc(r.kind),fmt(r.block,0),num(r.raw)===null?'—':fmt(Number(r.raw)/1e18,6)+(r.kind==='payout'?' GNS':' GFARM2'),num(r.conversion?.gns_raw)===null?'—':fmt(Number(r.conversion.gns_raw)/1e18,2),txLink(r.chain,r.tx)])}${table(['Network','Evidence','From block','To block','Issue'],streams.flatMap(r=>arr(r.failures).map(f=>({...f,chain:r.chain,kind:r.kind}))),r=>[esc(chain(r.chain)),esc(r.kind),fmt(r.from,0),fmt(r.to,0),esc(r.reason)])}</details>`);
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
    return kpis(kpi('Receipt-matched NFT conversions',fmt(count,0),'Observed receipts · not lifetime'),kpi('Receipt-matched GNS minted',fmt(minted,0),'Not additional supply'),kpi('Retirement custody',fmt(n.retirement_custody_count,0),'Separate count evidence'))+(historical.length?panel('Last successful NFT inventory reads','Historical observations only. Current backing and eligibility remain unresolved.',table(['Tier','Field','Last known count','Observed','Block'],historical,r=>[esc(r.tier),esc(r.field.replaceAll('_',' ')),fmt(r.value,0),esc(dt(r.observed_at)),fmt(r.pin.block,0)])):'');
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
        (!n.multichain_claims?chartGroup(chart('Retained NFT conversions (cumulative)',eventHistory,'count',fmt,null,86400000,true),chart('Cumulative GNS redemption mints',eventHistory,'mint',fmt,null,86400000,true)):'')+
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
const supplyViews=[['overview','Overview'],['legacy','Legacy exposure'],['security','Migration security'],['mint','Mint & burn'],['bridges','Bridges']];
function supplyPage(view=supplyView){
    const sp=supply(),au=audit(),n=a().legacy_nfts||{};
    const heading=head('Token supply','Effective supply, potential conversion and on-chain evidence.')+sectionTabs('supply-view',view,supplyViews);
    const periodControl=selector('supplyPeriod',supplyPeriods,supplyPeriod);
    if(view==='security')return heading+legacySecurityPanel();
    if(view==='legacy')return heading+legacySecurityBanner()+legacySummaryPanel()+governanceGfarm2Panel()+researchDetails('supply/legacy-advanced','Advanced evidence, historical charts & reconciliation',()=>`<p class="sub">Older NFT inventory and ceiling fields below refer to Arbitrum custody only; the multichain summary above is the preferred current count-based scenario.</p>${periodControl}${gfarm2Panel()}${legacyNftPanel()}`);
    if(view==='mint')return heading+selector('periodFilter',periodOptions,period)+mintStatPanel(period)+supplyReconciliationPanel()+inventoryReconciliationPanel()+grossLegacyReconciliation(au)+panel('Supply reconciliation','Distinct scopes; no bridge-adjusted global total yet.',table(['Metric','GNS'],[['Contract sum (4 chains)',sp.sum_contract_supply],['Effective sum (4 chains)',sp.sum_effective_chain_supply],['Contract sum (5 chains)',au.five_chain_contract_sum],['Effective sum (5 chains; possible double count)',au.five_chain_effective_sum]],r=>[esc(r[0]),fmt(r[1],2)])+`<p>${link(au.official_backend_source,'Backend')} · ${link(au.official_source,'Official page')} · ${link(au.dune_method_source,'Dune')}</p>`)+panel('Burn sinks','Configured nonzero sink balances',burnAddressDetails())+`<p class="sub"><a href="#history">Historical mint &amp; burn events and coverage →</a></p>`;
    if(view==='bridges')return heading+apePanel()+legacyRoutePanel(au)+panel('Bridge & migration status','Recent local contract events and role/flag probes do not prove successful cross-chain delivery.',table(['Route / contract','Status','Code','Paused','Mint role','Burn role','Recent event txs','Latest tx','Registry'],arr(au.bridge_checks),r=>[link(r.contract,chain(r.chain)+' / '+(r.name||'Contract')),bridgeStatus(r),yes(r.has_code),yes(r.paused_probe),yes(r.gns_minter_role),yes(r.gns_burner_role),r.recent_activity?.complete?fmt(r.recent_activity.transaction_count,0):'—',txLink(r.chain,r.migration_activity?.last_tx||r.recent_activity?.last_tx),link(r.source,'Source')])+arr(au.bridge_checks).map(r=>`<details><summary>${esc(chain(r.chain)+' / '+(r.name||'Contract'))}</summary><p>${link(r.contract,'Contract')} · ${addressLink(r.chain,r.owner_probe,'Owner')} · ${esc(r.status)}</p><p>Scanned blocks: ${fmt(r.recent_activity?.from_block,0)}–${fmt(r.recent_activity?.to_block,0)} · ${txLink(r.chain,r.recent_activity?.last_tx)}</p></details>`).join(''))+bridgeDeliveryPanel()+retainedBridgePanel()+bridgeIndexPanel()+bridgeMessages();
    return heading+periodControl+kpis(tokenKpi('Effective GNS supply',au.valuation?.effective_supply_gns??sp.sum_effective_chain_supply,au.valuation?.apechain_included?'Escrow-adjusted 5 chains':'4 chains','Subtracts identified burn sink balances once. Not verified global circulation.'),kpi('Contract supply sum',fmt(sp.sum_contract_supply,2),'4 chains'),kpi('Burn-address GNS',fmt(sp.sum_dead_balances,2)),kpi('Calculated market cap',usd(au.valuation?.market_cap_usd),'Effective supply × GNS price'))+supplyCharts()+panel('GNS by network','',table(['Chain','Contract supply','Dead balances','Effective supply','Token'],[...arr(data.chains).map(r=>({chain:r.chain,...r.supply,token_url:r.token})),{chain:'apechain',total_supply:au.apechain?.total_supply,sink_total:au.apechain?.dead_balance,effective_supply:au.apechain?.effective_supply,token_url:explorers.apechain+'/address/'+(au.apechain?.token||'')}].filter(r=>r.chain!=='apechain'||/^0x[0-9a-f]{38,40}$/i.test(au.apechain?.token||'')),r=>[esc(chain(r.chain)),fmt(r.total_supply,6),fmt(r.sink_total,6),fmt(r.effective_supply,6),assetContractCell(r.chain,r.token_url,'Token')]))+researchDetails('supply/circulation-evidence','Circulating supply estimates & cutoff evidence',()=>circulatingSupplyHistoryPanel()+supplyCutoffPanel())+researchDetails('supply/holdings','Staking & exchange holdings and history',()=>stakingExchangeSupplyCharts())+`<p class="sub"><a href="#distribution/staking">Explore staking →</a> · <a href="#distribution/all">Explore liquidity →</a></p>`;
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
function vaultYieldAvailability(rows,p){
    return rows.reduce((acc,v)=>{const m=vaultYieldMark(v,p);if(m){acc.available++;if(m.source==='browser_historical_rpc')acc.direct++;}else if(p!=='all'&&vaultYieldMark(v,'all'))acc.retainedOnly++;else acc.unavailable++;return acc;},{available:0,direct:0,retainedOnly:0,unavailable:0});
}
function vaultYieldControls(rows,p=yieldPeriod,shared=false){
    const availability=vaultYieldAvailability(rows,p),n=availability.available;
    const missing=Object.entries(a().vault_yields?.collection_diagnostics||{}).filter(([c])=>rows.some(v=>v.chain===c)).map(([c,d])=>({chain:c,...d?.[p]})).filter(d=>arr(d.missing_vaults).length);
    const diagnostics=missing.length&&n<rows.length?`<details class="holdings-detail"><summary>Historical APY coverage details</summary>${table(['Network','Missing archive observations','Reason'],missing,r=>[esc(chain(r.chain)),esc(r.missing_vaults.join(', ')),esc(arr(r.failure_reasons).map(x=>x.replaceAll('_',' ')).join('; ')||'Unavailable')])}</details>`:'';
    return `<div class="vault-yield-controls">${shared?'<span class="sub">APY lookback: '+esc(vaultYieldPeriods.find(([k])=>k===p)?.[1]||p)+' · reporting period</span>':selector('yieldPeriod',vaultYieldPeriods,p)}<button type="button" id="refreshLiveVaults" ${liveVaultBusy||liveYieldBusy?'disabled':''}>${liveVaultBusy||liveYieldBusy?'Refreshing vaults…':'Refresh from contracts'}</button>${info(vaultYieldHelp)}</div><p class="sub" role="status">Historical APY · ${n} / ${rows.length} available · ${availability.direct} direct RPC · ${availability.retainedOnly} retained-history only · ${availability.unavailable} unavailable${p==='all'?' · retained history only':liveYieldSource===data&&liveYieldMessage[p]?' · '+esc(liveYieldMessage[p]):' · published observations'}</p>`+diagnostics;
}
function vaultYieldPanel(){let y=a().vault_yields||{},rows=healthVaults(filtered(data.vaults)),explorers={base:'https://basescan.org',arbitrum:'https://arbiscan.io',polygon:'https://polygonscan.com',megaeth:'https://mega.etherscan.io'};return panel('Vault share returns & historical APY',vaultYieldHelp,vaultYieldControls(rows)+table(['Chain / vault','Period return','Historical APY','Observed days','Starting assets/share','Ending assets/share','From / block','To / block','Data source'],rows,v=>{let m=vaultYieldMark(v),ex=explorers[v.chain],block=(n,t)=>esc(dt(t))+(ex&&Number.isInteger(n)?' · '+link(ex+'/block/'+n,String(n)):'');return [vaultLink(v),colored(yieldPct(m?.return_pct),m?.return_pct),colored(yieldPct(m?.apy_pct),m?.apy_pct)+(Math.abs(num(m?.apy_pct)||0)>=100&&num(m?.elapsed_days)<30?info('Large short-window annualization; check the underlying period return and pinned share prices. Not a forecast.'):'') ,fmt(m?.elapsed_days,2),fmt(m?.from_assets_per_share,9),fmt(m?.to_assets_per_share,9),block(m?.from_block,m?.from_utc),block(m?.to_block,m?.to_utc),esc(vaultYieldSource(m))];})+`<p class="sub">${link(y.official_source||'https://gains.trade/vaults','Official vaults')} · ${link('https://docs.gains.trade/liquidity-farming-pools/gtoken-vaults','Vault mechanics')}</p>`);}

// Explicit fee evidence is separate from swaps, LP collections and protocol income.
function dexExplicitFeeDaily(p){
    const days=new Map();
    for(const d of dexEventDays(p)){if(!d.actions?.fee)continue;const values=days.get(d.day)||[];values.push(d.actions.fee);days.set(d.day,values);}
    return [...days].sort(([a],[b])=>a.localeCompare(b)).map(([day,values])=>({day,gns:dexEventAmount(values,'gns'),quote:dexEventAmount(values,'quote'),events:values.reduce((n,v)=>n+v.events,0)}));
}
function dexExplicitFeeTrend(p){
    let gns='0',quote='0';return dexExplicitFeeDaily(p).map(d=>{gns=dexEventAmount([{gns},{gns:d.gns}],'gns');quote=dexEventAmount([{quote},{quote:d.quote}],'quote');return {...d,cumulativeGns:gns,cumulativeQuote:quote};});
}
function dexExplicitFeeCharts(p){
    const rows=dexExplicitFeeTrend(p);if(!rows.length)return '<p class="empty">No retained fee event dates.</p>';
    return `<p class="sub">${esc(chain(p.chain))} · ${addressLink(p.chain,p.address)} · Counter-token ${addressLink(p.chain,p.quote_token)}. Daily subtotals and cumulative retained evidence, not lifetime fees. Missing dates are unknown; charts use approximate numeric plotting.</p>`+chartGroup(chart('Daily observed GNS fees',rows,'gns',compactAmountLabel),chart('Cumulative observed GNS fees',rows,'cumulativeGns',compactAmountLabel),chart('Daily observed counter-token fees',rows,'quote',compactAmountLabel),chart('Cumulative observed counter-token fees',rows,'cumulativeQuote',compactAmountLabel));
}
function dexExplicitFeeTokenTotals(pools){
    const groups=new Map();for(const p of pools){const values=dexEventValues(p,'fee');if(!values.length)continue;for(const [role,token] of [['gns',p.gns_token],['quote',p.quote_token]]){const key=[p.chain,addressKey(token),role].join('/'),g=groups.get(key)||{chain:p.chain,token,role,pools:0,values:[]};g.pools++;g.values.push(...values);groups.set(key,g);}}
    return [...groups.values()].map(g=>({...g,total:dexEventAmount(g.values,g.role)}));
}
function dexExplicitFeeTokenPanel(pools){const rows=dexExplicitFeeTokenTotals(pools);return rows.length?'<h3>Fee totals by network and token</h3><p class="sub">Observed event subtotals; pools can have different scan periods. Token contracts are not combined across chains or converted to USD.</p>'+table(['Network','Token contract','Role','Pools with events','Observed fees'],rows,r=>[esc(chain(r.chain)),addressLink(r.chain,r.token),r.role==='gns'?'GNS':'Counter-token',r.pools,vaultAmount(r.total)]):'';}
function dexExplicitFeeScanSummary(pools){
    const scanned=pools.filter(p=>p.windows.length),active=scanned.filter(p=>dexEventValues(p,'fee').length),silent=scanned.length-active.length;
    return kpis(kpi('Validated scanned pools',fmt(scanned.length,0),'Of '+pools.length+' accepted pools'),kpi('Pools with retained fee events',fmt(active.length,0),'Observed activity'),kpi('Scanned pools without retained events',fmt(silent,0),'Not proof of zero lifetime fees'),kpi('Pools without published scans',fmt(pools.length-scanned.length,0),'Unknown fees'));
}
function dexExplicitFeeHistoryPanel(){
    const field='dex_fee_history',pools=dexEventPools(field),scanned=pools.filter(p=>p.windows.length);
    const label=p=>esc(chain(p.chain))+' · '+addressLink(p.chain,p.address),quote=p=>addressLink(p.chain,p.quote_token);
    const rows=scanned.map(p=>({p,values:dexEventValues(p,'fee')}));
    return panel('Historical DEX trading fees','Explicit Aerodrome Fees events only. Gross pool fee accrual in native tokens; not LP claims, Gains protocol revenue or USD valuation.',
        dexEventCoverageNote(field,pools)+dexExplicitFeeScanSummary(pools)+(rows.length?dexEventAccountingNote(scanned)+table(['Pool','GNS fees','Counter-token fees','Counter-token contract','Fee events'],rows,r=>[label(r.p),vaultAmount(dexEventAmount(r.values,'gns')),vaultAmount(dexEventAmount(r.values,'quote')),quote(r.p),fmt(r.values.reduce((n,v)=>n+v.events,0),0)])+researchDetails('dex/explicit-fee-days','Daily native fee observations',()=>table(['Event date','Pool','GNS fees','Counter-token fees','Counter-token contract','Fee events'],scanned.flatMap(p=>dexExplicitFeeDaily(p).map(d=>({p,d,v:d}))).sort((a,b)=>b.d.day.localeCompare(a.d.day)),r=>[esc(r.d.day),label(r.p),vaultAmount(r.v.gns),vaultAmount(r.v.quote),quote(r.p),fmt(r.v.events,0)])):'<p class="empty">No verified explicit fee scan windows published. Missing coverage is not zero fees.</p>')+
        dexExplicitFeeTokenPanel(scanned)+(scanned.length?researchDetails('dex/explicit-fee-charts','Daily and cumulative fee charts by pool',()=>scanned.map(dexExplicitFeeCharts).join('')):'')+researchDetails('dex/explicit-fee-coverage','Fee scan coverage and exclusions',()=>dexEventCoverageTable(pools,label)+dexEventExclusions(field)));
}
