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
    const indexed=new Map();for(const p of panels()){const name=panelTitle(p);if(!indexed.has(name))indexed.set(name,p);else indexed.set(name,null);}
    const find=name=>{const p=indexed.get(name);return p&&root.contains(p)?p:panels().find(p=>panelTitle(p)===name);};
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
    applyWalletAliases(body);organizePanels(body,route);groupAdjacentFilters(body);labelTableRegions(body);cleanRendered(body);normalizeGnsLabels(body);addAddressCopyButtons(body);labelMetricControls(body);enhanceCharts(body);detailsToggle(body,route);compactQuantityCells(body);sortableTables(body,route);enhanceMetricHelp(body);bindPageControls(route);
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
    let m=plain.match(/^([+-]?)\$?([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)(?:\s*([KMBT]))?\s*(?:%|×|x|GNS|USD|WETH|ETH|USDC(?:\.e)?|USDT0?|DAI|BTCUSD|USDm|GFARM2|gGNS|POL|WPOL|WBTC|WBNB|BNB|bps|d|h)?$/i);
    if(m){let n=Number((m[1]||'')+m[2])*({K:1e3,M:1e6,B:1e9,T:1e12}[m[3]?.toUpperCase()]||1);if(Number.isFinite(n))return {type:0,value:n};}
    if(/^\d+\s*\/\s*\d+(?: reads)?$/.test(plain)){let [a,b]=plain.match(/\d+/g).map(Number);return b?{type:0,value:a/b}:null;}
    if(raw==='Details'&&cell.querySelector('[data-details]')){let m=cell.querySelector('[data-details]').dataset.details.match(/0x[0-9a-f]{40}/i);if(m)raw=m[0];}
    return {type:1,value:raw};
}
// Only compact large plain quantity values; never round prices, percentages, residuals or tiny amounts.
function compactQuantityValue(raw,heading){
    // Do not abbreviate identifiers, rates, audit residuals or per-unit values.
    if(/price|residual|return|ratio|%|rate|address|token id|block|\/ nft|rank|\bcount\b|events|days|leverage|raw ABI|timestamp|fee bps|per share|assets\/share/i.test(heading))return null;
    const m=String(raw).match(/^([−+-]?)(\$?)(\d[\d,]*(?:\.\d+)?)(?: (GNS|WETH|ETH|USDC(?:\.e)?|USDT0?|DAI|BTCUSD|USDm|GFARM2|gGNS|POL|WPOL|WBTC|WBNB|BNB))?$/i);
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
            const fragment=document.createDocumentFragment();for(const r of rows)fragment.append(r);body.append(fragment);
            sortPrefs.set(key,{col,dir});
        }
        headers.forEach((h,col)=>{if(h.dataset?.noSort==='true')return;const label=h.textContent.trim();h.textContent='';h.setAttribute('aria-sort','none');const b=document.createElement('button');b.type='button';b.className='sort-column';b.textContent=label;b.setAttribute('aria-label','Sort by '+label);h.append(b);b.addEventListener('click',()=>{let prev=sortPrefs.get(key);let v=null;for(const row of rows){v=sortValue(row.cells[col]);if(v)break;}apply(col,prev?.col===col?-prev.dir:v?.type===0?-1:1);});});
        let pref=sortPrefs.get(key);if(pref&&pref.col<headers.length&&headers[pref.col].dataset?.noSort!=='true')apply(pref.col,pref.dir);
    });
}
// Exact, reviewed metric labels. Ambiguous labels are intentionally not inferred from substrings.
const metricHelpDefinitions=new Map();
function registerMetricHelp(labels,definition){for(const label of labels.split('|'))metricHelpDefinitions.set(label.toLowerCase(),definition);}
registerMetricHelp('Network|Chain','Blockchain deployment on which the contract, position or observation was recorded. Cross-chain values are not automatically additive.');
registerMetricHelp('Address|Contract|Pool|Handler|Controller|Manager|Diamond','On-chain address of the named entity. The network determines the contract identity; an address label does not prove beneficial ownership.');
registerMetricHelp('Block|Pinned block','Block number used for the on-chain observation. A block number is chain-specific; the snapshot hash identifies the observed block.');
registerMetricHelp('Observation|Observed|API observation|Mark time|Index time|Mark|Index','Local-time display of the corresponding observation or price mark, not necessarily the dashboard refresh time.');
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
registerMetricHelp('Index price','Separate timestamped Gains trade v4 reference for liquidation checks, not the execution mark. Not a verified liquidation threshold.');
registerMetricHelp('Price kind','Origin of the gross valuation mark: Gains trade v4 feed, explicitly mapped external crypto or forex fallback, or a legacy unspecified source. Core market skew remains uncalculated.');
registerMetricHelp('Gross PnL (asset)','Indicative signed gross price-move PnL in original collateral units, before fees and funding. Compare native values only within the same collateral denomination.');
registerMetricHelp('Gross PnL %','Estimated gross unrealized profit or loss divided by current position collateral, times 100. Excludes funding, borrowing and trading fees and is unavailable without valid inputs.');
registerMetricHelp('Gross PnL USD|Gross PnL','Estimated gross unrealized profit or loss from the entry-to-mark move and leveraged exposure, before fees and funding. Priced positions only.');
registerMetricHelp('Liq. price|Liquidation price','Protocol-calculated liquidation threshold where verified. Missing maintenance, fee or realized-PnL inputs leave this unavailable; not inferred from leverage alone.');
registerMetricHelp('Distance to liq. %|Liquidation distance','Adverse price distance to a verified liquidation threshold as a percentage of the Gains trade index price. Long: (index − liquidation)/index; short: (liquidation − index)/index. Negative values indicate a crossed threshold, not confirmed liquidation.');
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
registerMetricHelp('Cash / LP claims coverage','Physical collateral divided by current LP redemption claims; those claims may already reflect losses.');
registerMetricHelp('Cash / capital coverage','Physical collateral divided by validated reward-inclusive capital. Not an accounting coverage ratio or a withdrawal guarantee.');
registerMetricHelp('Cash less denominator|Cash excess over denominator|Cash deficit to denominator','Physical collateral minus the selected claim or capital basis. An excess is not protocol-owned OC or confirmed withdrawable funds.');
registerMetricHelp('Physical collateral|Collateral balance','Underlying collateral-token balance held by the vault or specified contract at the observed block. Not necessarily freely withdrawable.');
registerMetricHelp('Historical APY','Annualized change in assets per share between comparable historical and current observations, using actual elapsed time. Not a forecast; missing historical baselines remain unavailable.');
registerMetricHelp('Period return','Percentage change in assets per share over the measured historical interval, before annualization.');
registerMetricHelp('Ending assets/share','Observed underlying assets per vault share at the end of the measured interval.');
registerMetricHelp('Current epoch','Vault epoch number reported by the contract. Withdrawal eligibility depends on the request’s target epoch and applicable rules.');
registerMetricHelp('Earliest execution','Earliest execution time inferred from known scheduling/delay evidence. It is not a guarantee of execution or proof of a completed transfer.');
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
    if(key==='liquidation threshold'&&/silo|lending/i.test(context))return 'Lending collateral ratio at which a borrower may become liquidatable under the observed market configuration. Not a Gains trade position liquidation price.';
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
registerMetricHelp('Matched-pool POL percentage|POL share of matched pools','Identified protocol principal divided by principal in pools with matching ownership evidence. Not the protocol share of all liquidity.');
registerMetricHelp('Observed buckets|Daily coverage','Retained observation buckets divided by the expected buckets in the selected window. This does not establish complete event recovery.');
registerMetricHelp('Change (pp)','End minus start in percentage points, not relative percentage growth.');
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

const renderers={overview,treasury,supply:supplyPage,distribution,vaults,trading,history:historyPage,markets,news,timelocks,sources,'network-benchmarks':networkBenchmarkPage};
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
    if((route==='treasury'&&['activity','previous-team','transactions'].includes(treasuryView))||(route==='history'&&historyView==='wallet'))add('Wallet movement archive',false,dailyGovernance?'Retained observations; complete daily wallet-wide scans are not guaranteed.':'Archive unavailable.');
    if(route==='treasury'&&treasuryView==='swaps')add('Wallet swap archive',false,(swapHistoryMode==='all'?swapHistoryArchive:recentSwapReport())?'Retained exchange candidates; complete wallet-wide scans are not guaranteed.':'Swap archive unavailable.');
    if(route==='treasury'){const vs=filtered(data.vaults), fees=filtered(data.governance_fees);add('Pending governance fees',fees.length>0&&fees.length===vs.length&&fees.every(r=>num(r.pending)!==null),fees.length+' collateral readings.');}
    if(route==='treasury'&&treasuryView==='liquidity'){
        const positions=filtered(data.dex_positions).filter(r=>arr(r.tokens).some(t=>t.native_gns===true));
        const ready=positions.filter(r=>num(r.price_range?.spot_quote_per_gns)>0&&num(r.price_range?.lower_quote_per_gns)>0&&num(r.price_range?.upper_quote_per_gns)>0);
        add('Treasury LP price ranges',positions.length>0&&ready.length===positions.length,ready.length+' / '+positions.length+' tracked GNS positions with pool spot and bounds. Not whole-pool liquidity coverage.');
    }
    if(route==='distribution'&&distributionView==='lending'){const m=ag.lending_markets?.silo_v1?.latest;add('Silo lending market',siloMarketVerified(m)&&m.status==='ok',siloMarketVerified(m)?'Pinned market observations; account-level positions not indexed.':m?.reason||'Not collected.',m?.timestamp);}
    if(route==='distribution'&&['all','lending'].includes(distributionView)){const m=ag.external_perp_markets?.vibe_gns?.latest;add('Vibe GNS custody',vibeCustodyVerified(m)&&m.status==='ok',vibeCustodyVerified(m)?'Pinned custody only; trading and LP accounting not indexed.':m?.reason||'Not collected.',m?.timestamp);}
    if(route==='distribution'&&distributionView==='dex'){const ps=filtered(ag.gns_distribution?.dex_liquidity_ranges?.rows||[]),excluded=filtered(ag.gns_distribution?.dex_liquidity_ranges?.excluded||[]);const ticks=ps.filter(r=>r.profile_kind!=='constant_product');add('Pool-wide liquidity windows',ticks.length>0&&ticks.every(r=>r.status==='observed_window')&&!excluded.length,ticks.filter(r=>r.status==='observed_window').length+' / '+ticks.length+' supported tick/bin pools observed; '+ticks.filter(dexFullRange).length+' full range; '+excluded.length+' excluded. Constant-product reserve profiles separate.');}
    if(route==='overview'){const h=ag.gns_distribution?.identified_holdings;add('GNS holdings inventory',h?.complete_identified===true&&!!h.coverage_key,(h?.read_count??'?')+' / '+(h?.expected_count??'?')+' identified addresses read.',ag.gns_distribution?.observed_at||data.observed_at);}
    if(route==='distribution'&&!source.some(r=>r.dataset==='GNS holdings'))add('GNS address inventory',false,'Holdings coverage checks not published.');
    if(['overview','sources'].includes(route))for(const r of arr(ag.collection_integrity?.checks))add(r.check,r.status==='pass',r.detail);
    const ext=arr(ag.extended_source_health);
    const extendedGroups=route==='sources'?['collection','nfts','vaults','dex','governance','lending','external_markets']:route==='overview'?['collection']:[];
    for(const r of ext.filter(r=>extendedGroups.includes(r.group)))rows.push({...r,freshness:sourceAgeState(r.observed_at,now)});
    if(route==='overview'&&!ext.some(r=>r.group==='collection'))add('Collection provenance',data.collection_version_status==='recorded','Raw collector version not independently recorded in legacy snapshots.');
    return rows;
}
function pageHealthStatus(rows){return rows.length>0&&rows.every(r=>!healthNeedsAttention(r));}
function renderPage(route){
    const rows=pageHealthRows(route),ok=pageHealthStatus(rows),issues=rows.filter(r=>healthNeedsAttention(r)).length;
    const top=`<button type="button" class="page-health-indicator ${ok?'positive':'negative'}" aria-label="Data health: ${ok?'checks passed':issues+' checks need attention'}" title="${ok?'Data health checks passed':issues+' data health checks need attention'}" aria-controls="page-data-health" aria-expanded="false" data-page-health>${ok?'✓':'×'}</button>`;
    const bottom=`<details id="page-data-health" class="panel page-data-health" data-health-route="${esc(route)}"><summary><span>Data health</span><small>${issues?issues+' checks need attention':'Reported checks passed'}</small></summary><div class="page-health-body"><p class="sub">Coverage and freshness, not vault solvency or proof of complete history.</p>`+'<p class="sub">'+esc(healthSummary(rows))+'</p>'+healthRowsTable(rows)+(route==='sources'?researchDetails('sources/publication-quality','Publication-time quality and integrity',()=>publicationQualityPanel()+collectionIntegrityPanel())+researchDetails('sources/source-freshness','Detailed source freshness and coverage',()=>sourceHealthPanel()+dataFreshnessPanel()):'')+'</div></details>';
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
const renderTimings=[];
function recordRenderTiming(route,elapsed){if(!Number.isFinite(elapsed)||elapsed<0)return;renderTimings.push({route,elapsed});if(renderTimings.length>30)renderTimings.shift();}
function renderTimingSummary(){const values=renderTimings.map(r=>r.elapsed).sort((a,b)=>a-b);return {count:values.length,last:renderTimings.at(-1)?.elapsed??null,median:values.length?(values[Math.floor((values.length-1)/2)]+values[Math.ceil((values.length-1)/2)])/2:null};}
function render(){if(!data)return;if(!routeMetricsReady(currentRoute())){notice('Loading required metrics for this page…');return;}const started=globalThis.performance?.now?.();hideMetric();hideChartPoint();const route=currentRoute();const previousHealth=$('page-data-health'),healthWasOpen=previousHealth?.dataset.healthRoute===route&&previousHealth.open===true;lazyResearchBodies=new Map();lazyResearchActive=true;try{$('content').innerHTML=renderPage(route);}finally{lazyResearchActive=false;}bindPageHealth($('content'),healthWasOpen);applyWalletAliases($('content'));organizePanels($('content'),route);groupAdjacentFilters($('content'));labelTableRegions($('content'));cleanRendered($('content'));normalizeGnsLabels($('content'));addAddressCopyButtons($('content'));labelMetricControls($('content'));enhanceCharts($('content'));detailsToggle($('content'),route);compactQuantityCells($('content'));sortableTables($('content'),route);enhanceMetricHelp($('content'));document.querySelectorAll('#nav a').forEach(el=>{let active=el.hash===activeNavHash(route);el.classList.toggle('active',active);if(active){el.setAttribute('aria-current','page');const label=$('navSectionLabel');if(label)label.textContent=mobileSectionLabel(el.textContent);}else el.removeAttribute('aria-current')});bindPageControls(route);revealActiveMobileTabs($('content'));if(started!==undefined)recordRenderTiming(route,performance.now()-started);}
function bindPageControls(route){for(const [id,set] of [['networkExperimentPeriod',v=>networkExperimentPeriod=v],['networkDailyRange',v=>networkDailyRange=v],['networkPeer',v=>networkPeer=v],['networkDailyStat',v=>networkDailyStat=v],['networkExperimentChoice',v=>networkExperimentChoice=v],['networkExperimentMetric',v=>networkExperimentMetric=v]])if($(id))$(id).onchange=e=>{set(e.target.value);renderPreservingView(true);$(id)?.focus({preventScroll:true});};if($('dexCustomTargetForm'))$('dexCustomTargetForm').onsubmit=e=>{e.preventDefault();const x=Number($('dexCustomTarget').value);if(!Number.isFinite(x)||x<=0)return;dexCustomTarget=String(x);renderPreservingView();$('dexCustomTarget')?.focus({preventScroll:true});};if($('positionRiskTableView'))$('positionRiskTableView').onchange=e=>{positionRiskTableView=e.target.checked;};for(const [id,fn] of [['positionRiskAsset',v=>{positionRiskAsset=v;positionRiskPage='1'}],['positionRiskMarket',v=>{positionRiskMarket=v;positionRiskPage='1'}],['positionRiskSide',v=>{positionRiskSide=v;positionRiskPage='1'}],['positionRiskFilter',v=>{positionRiskFilter=v;positionRiskPage='1'}],['positionRiskOrder',v=>{positionRiskOrder=v;positionRiskPage='1'}],['positionRiskPageSize',v=>{positionRiskPageSize=v;positionRiskPage='1'}],['positionRiskPage',v=>positionRiskPage=v],['realizedHistoryPeriod',v=>realizedHistoryPeriod=v==='7'?'7':'30'],['activityLookbackDays',v=>{activityLookbackDays=v;dailyPairDay='all'}],['dailyPairDay',v=>dailyPairDay=v],['pairVolumePeriod',v=>pairVolumePeriod=['24h','7d','30d'].includes(v)?v:'24h'],['walletLedgerScope',v=>{walletLedgerScope=v;walletLedgerPage='1'}],['walletLedgerAsset',v=>{walletLedgerAsset=v;walletLedgerPage='1'}],['walletLedgerEndpoint',v=>{walletLedgerEndpoint=v;walletLedgerPage='1'}],['walletLedgerPage',v=>walletLedgerPage=v],['dailyMovementGroup',v=>{dailyMovementGroup=v;dailyMovementDay='all'}],['dailyMovementDay',v=>dailyMovementDay=v],['collateralScale',v=>collateralScale=v],['vaultCoveragePeriod',v=>vaultCoveragePeriod=v],['vaultCoverageAxis',v=>vaultCoverageAxis=v],['vaultCapitalPeriod',v=>vaultCapitalPeriod=v],['migrationCompareFrom',v=>migrationCompareFrom=v],['migrationCompareTo',v=>migrationCompareTo=v],['chainFilter',v=>selectedChain=v],['periodFilter',v=>period=v],['benchmarkFilter',v=>benchmark=v],['assetFilter',v=>assetFilter=v],['venueFilter',v=>venueFilter=v],['valuationPeriod',v=>valuationPeriod=v],['directionalClass',v=>directionalClass=v],['directionalPair',v=>directionalPair=v],['directionalSide',v=>directionalSide=v],['directionalHours',v=>directionalHours=v],['directionalLeverage',v=>directionalLeverage=v],['directionalBasis',v=>directionalBasis=v],['directionalUnit',v=>directionalUnit=v],['directionalGains',v=>directionalGains=v],['tierAsset',v=>tierAsset=v],['executionUnit',v=>executionUnit=v],['executionBasis',v=>executionBasis=v],['fundingSide',v=>fundingSide=v],['fundingHours',v=>fundingHours=v],['executionHistoryPeriod',v=>executionHistoryPeriod=v],['executionHistoryVenue',v=>executionHistoryVenue=v],['executionCompareVenue',v=>executionCompareVenue=v],['tierNotional',v=>tierNotional=v],['tierLeverage',v=>tierLeverage=v],['newsPeriod',v=>newsPeriod=v],['fundNewsDate',v=>fundNewsDate=v],['fundNewsChain',v=>fundNewsChain=v],['fundNewsWallet',v=>fundNewsWallet=v],['fundNewsAsset',v=>fundNewsAsset=v],['fundNewsKind',v=>fundNewsKind=v],['ocHistoryPeriod',v=>ocHistoryPeriod=v],['vaultEventKind',v=>vaultEventKind=v],['vaultFlowPeriod',v=>vaultFlowPeriod=v],['supplyPeriod',v=>supplyPeriod=v],['custodyMetric',v=>custodyMetric=v],['custodyUnit',v=>custodyUnit=v],['vaultHistoryChoice',v=>vaultHistoryChoice=v],['vaultShareChoice',v=>vaultShareChoice=v],['vaultSharePeriod',v=>vaultSharePeriod=v],['vaultOCSeries',v=>vaultOCSeries=v],['dexHistoryFrom',v=>dexHistoryFrom=v],['dexHistoryTo',v=>dexHistoryTo=v],['dexHistoryBand',v=>dexHistoryBand=v],['poolLiquiditySort',v=>poolLiquiditySort=v],['poolLiquidityChoice',v=>poolLiquidityChoice=v],['poolLiquidityDetail',v=>poolLiquidityDetail=v],['poolLiquidityMetric',v=>poolLiquidityMetric=v],['poolLiquidityZoom',v=>poolLiquidityZoom=v],['aggregateLiquidityZoom',v=>aggregateLiquidityZoom=v],['hourlyCustodyPeriod',v=>hourlyCustodyPeriod=v],['hourlyCustodySeriesId',v=>hourlyCustodySeriesId=v],['hourlyCustodyUnit',v=>hourlyCustodyUnit=v],['distributionHistoryChoice',v=>distributionHistoryChoice=v],['distributionHistoryUnit',v=>distributionHistoryUnit=v],['assetHistoryChoice',v=>assetHistoryChoice=v],['supplySeries',v=>supplySeries=v],['legacyHistorySeries',v=>legacyHistorySeries=v],['pairStatusFilter',v=>pairStatusFilter=v],['pairAssetFilter',v=>pairAssetFilter=v],['rewardPeriod',v=>rewardPeriod=v],['yieldPeriod',v=>yieldPeriod=v],['venueHistoryPeriod',v=>venueHistoryPeriod=['7','30','90','365','all'].includes(v)?v:'30'],['spotVolumePeriod',v=>spotVolumePeriod=['7','30','90','365'].includes(v)?v:'30'],['spotExecutionPeriod',v=>spotExecutionPeriod=['7','30','90','365'].includes(v)?v:'30'],['spotExecutionSize',v=>spotExecutionSize=FIXED_BUY_GNS_SIZES.includes(Number(v))?v:'10000'],['spotExecutionSide',v=>spotExecutionSide=v==='sell'?'sell':'buy'],['spotVolumeMarket',v=>spotVolumeMarket=v],['cexCandleMarket',v=>cexCandleMarket=v],['spotOverviewBand',v=>spotOverviewBand=VENUE_DEPTH_BANDS.includes(Number(v))?v:'2'],['distributionPeriod',v=>distributionPeriod=v],['distributionView',v=>distributionView=v],['treasuryResearchChoice',v=>treasuryResearchChoice=v],['assetsPeriod',v=>assetsPeriod=v],['operatingPeriod',v=>operatingPeriod=v],['operatingSeries',v=>operatingSeries=v],['marketCohort',v=>marketCohort=v],['marketPeer',v=>marketPeer=v],['marketMetric',v=>marketMetric=v],['relativeBasis',v=>relativeBasis=v],['relativeMetric',v=>relativeMetric=v],['relativePeer',v=>relativePeer=v],['scenarioScale',v=>scenarioScale=v],['relativeScale',v=>relativeScale=v],['rankingScale',v=>rankingScale=v],['marketHistoryMetric',v=>marketHistoryMetric=v],['gainsHistoryMetric',v=>gainsHistoryMetric=v],['marketHistoryScale',v=>marketHistoryScale=v],['scenarioPeer',v=>relativePeer=v]])if($(id))$(id).onchange=e=>{fn(e.target.value);if(['chainFilter','poolLiquiditySort','poolLiquidityChoice','poolLiquidityDetail','poolLiquidityMetric','poolLiquidityZoom','aggregateLiquidityZoom','distributionView'].includes(id))syncViewHash(true);render();$(id)?.focus({preventScroll:true})};for(const [attr,set] of [['supply-view',v=>supplyView=v],['vault-view',v=>vaultView=v],['trading-view',v=>tradingView=v],['distribution-view',v=>distributionView=v],['history-view',v=>historyView=v],['source-view',v=>sourceView=v],['timelock-view',v=>timelockView=v],['treasury-view',v=>treasuryView=v]])document.querySelectorAll(`[data-${attr}]`).forEach(b=>b.onclick=()=>{const v=b.getAttribute('data-'+attr);set(v);syncViewHash(true);requestRouteMetrics();render();document.querySelector(`[data-${attr}="${v}"]`)?.focus()});document.querySelectorAll('[data-vault-coverage]').forEach(b=>b.onclick=()=>{vaultCoverageMode=['evolving','epoch','current','capital'].includes(b.dataset.vaultCoverage)?b.dataset.vaultCoverage:'evolving';render();document.querySelector(`[data-vault-coverage="${vaultCoverageMode}"]`)?.focus()});document.querySelectorAll('[data-news-view]').forEach(b=>b.onclick=()=>{newsView=b.dataset.newsView;syncViewHash(true);requestRouteMetrics();render();document.querySelector(`[data-news-view="${newsView}"]`)?.focus()});if($('pairSearchForm'))$('pairSearchForm').onsubmit=e=>{e.preventDefault();pairSearch=$('pairSearch').value;render();$('pairSearch')?.focus()};if($('showAllPairs'))$('showAllPairs').onclick=()=>{showAllPairs=!showAllPairs;pairSearch='';pairStatusFilter='all';pairAssetFilter='all';render();$('showAllPairs')?.focus()};if($('resetPairs'))$('resetPairs').onclick=()=>{showAllPairs=false;pairSearch='';pairStatusFilter='all';pairAssetFilter='all';render();$('pairSearch')?.focus()};document.querySelectorAll('[data-market-view]').forEach(b=>b.onclick=()=>{marketView=b.dataset.marketView;syncViewHash(true);requestRouteMetrics();render();document.querySelector(`[data-market-view="${marketView}"]`)?.focus()});if($('walletMovementRange'))$('walletMovementRange').onsubmit=e=>{e.preventDefault();const from=$('walletMovementFrom').value,to=$('walletMovementTo').value;if(from&&to&&from>to){$('walletMovementTo').setCustomValidity('End date must be on or after start date.');$('walletMovementTo').reportValidity();return;}dailyMovementFrom=from;dailyMovementTo=to;dailyMovementDay='all';render();};if($('walletMovementTo'))$('walletMovementTo').oninput=()=> $('walletMovementTo').setCustomValidity('');if($('walletMovementFrom'))$('walletMovementFrom').oninput=()=> $('walletMovementTo').setCustomValidity('');if($('walletMovementClear'))$('walletMovementClear').onclick=()=>{dailyMovementFrom='';dailyMovementTo='';dailyMovementDay='all';render();};if($('swapHistoryMode'))$('swapHistoryMode').onchange=e=>{swapHistoryMode=e.target.value;swapHistoryPage='1';requestRouteMetrics();render();};if($('swapHistoryLoad'))$('swapHistoryLoad').onclick=()=>void loadSwapHistory();if($('swapHistoryFilter'))$('swapHistoryFilter').onchange=e=>{swapHistoryFilter=e.target.value;swapHistoryPage='1';render();};if($('swapHistoryPage'))$('swapHistoryPage').onchange=e=>{swapHistoryPage=e.target.value;render();};if($('dailyMovementMonth'))$('dailyMovementMonth').onchange=e=>{dailyMovementDay='all';dailyMovementFrom='';dailyMovementTo='';if(route==='treasury'&&treasuryView==='swaps'){swapRecentMonth=e.target.value;swapHistoryPage='1';void loadRecentSwapArchive();}else{dailyMovementMonth=e.target.value;void loadDailyGovernance();}};bindGovernanceControls();if(route==='distribution'&&distributionView==='dex')syncViewHash();updateStatus();}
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
let publicationFiles={},publicResponseCache=new Map(),governancePublicationStatus=null;
function isPublicDataset(file){return /^(metrics|metrics-part-[0-9]{4}|governance_audit|governance_daily|governance-\d{4}-(0[1-9]|1[0-2])|governance-(?:recent|\d{4}-(?:0[1-9]|1[0-2]))-part-\d{4}|delisting-(?:summary|baselines|cex-daily|dex-depth|execution-quotes|exchange-flows|lp-flows|pol|coverage|manifest))\.json$/.test(file);}
// Content-addressed public data only. The current network manifest or split
// descriptor supplies the expected identity; disk contents are never trusted.
const PUBLIC_DISK_CACHE='gf-verified-public-v1',PUBLIC_DISK_LIMIT=24000000,PUBLIC_DISK_ENTRIES=512,PUBLIC_DISK_ITEM_LIMIT=12000000;
let diskWrites=Promise.resolve(),diskDisabled=false,diskPendingBytes=0;
const diskPending=new Map();
const diskReadStats={hits:0,misses:0,invalid:0};
const validDiskIdentity=(hash,bytes)=>typeof hash==='string'&&/^[a-f0-9]{64}$/.test(hash)&&Number.isSafeInteger(bytes)&&bytes>0&&bytes<=PUBLIC_DISK_ITEM_LIMIT;
const diskKey=(hash,bytes)=>new URL('.gf-cache/'+hash+'/'+bytes,location.href).href;
const sha256Text=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
async function boundedDisk(action){
    if(diskDisabled||!globalThis.caches||!globalThis.crypto?.subtle||!location.href||!/^https?:/.test(location.href))return null;
    let timer;try{return await Promise.race([action(),new Promise(resolve=>{timer=setTimeout(()=>{diskDisabled=true;resolve(null);},1500);})]);}catch{return null;}finally{clearTimeout(timer);}
}
async function readDiskPublic(hash,bytes,binary=false){
    if(!validDiskIdentity(hash,bytes))return null;
    return boundedDisk(async()=>{
        const cache=await caches.open(PUBLIC_DISK_CACHE),key=diskKey(hash,bytes),hit=await cache.match(key);
        if(!hit){diskReadStats.misses++;return null;}
        const raw=binary?new Uint8Array(await hit.arrayBuffer()):await hit.text(),encoded=binary?raw:new TextEncoder().encode(raw);
        if(encoded.length!==bytes||await sha256Text(encoded)!==hash){diskReadStats.invalid++;await cache.delete(key);return null;}
        diskReadStats.hits++;return raw;
    });
}
// Calls are made only after hashing and matching the expected public identity.
// FIFO eviction bounds total retained bytes and entries; browser quota failures
// and unavailable storage are nonfatal. Serialize writers within this page.
async function storeDiskPublic(hash,bytes,raw,binary=false){
    if(diskDisabled||!validDiskIdentity(hash,bytes)||!globalThis.caches||!globalThis.crypto?.subtle||!location.href||!/^https?:/.test(location.href))return;
    const identity=hash+':'+bytes;
    if(diskPending.has(identity))return diskPending.get(identity);
    // Bound queued raw text as well as persisted storage. Dropping a cache
    // write must never prevent rendering a verified network response.
    if(diskPending.size>=PUBLIC_DISK_ENTRIES||diskPendingBytes+bytes>PUBLIC_DISK_LIMIT)return;
    diskPendingBytes+=bytes;
    const write=diskWrites.then(()=>boundedDisk(async()=>{
        if(diskDisabled)return;
        try{
            const cache=await caches.open(PUBLIC_DISK_CACHE),key=diskKey(hash,bytes);
            let entries=[];for(const req of await cache.keys()){
                const match=new URL(req.url).pathname.match(/\/\.gf-cache\/([a-f0-9]{64})\/(\d+)$/),size=match?Number(match[2]):null;
                if(!match||!validDiskIdentity(match[1],size)||req.url===key){await cache.delete(req);continue;}entries.push({req,size});
            }
            let total=entries.reduce((n,r)=>n+r.size,0);
            while(entries.length>=PUBLIC_DISK_ENTRIES||total+bytes>PUBLIC_DISK_LIMIT){const first=entries.shift();if(!first)break;if(!await cache.delete(first.req))return;total-=first.size;}
            await cache.put(key,new Response(raw,{headers:{'Content-Type':binary?'application/octet-stream':'application/json'}}));
        }catch{/* Storage is optional; do not fail a valid publication. */}
    })).finally(()=>{diskPending.delete(identity);diskPendingBytes-=bytes;});
    diskPending.set(identity,write);diskWrites=write;
    return write;
}
// Bound retained logical strings by a conservative UTF-16 size estimate as
// well as entry count. Large archives remain available, but are not duplicated
// in the logical response cache (verified disk chunks remain reusable).
const PUBLIC_TEXT_CACHE_LIMIT=16000000;
function publicTextCacheBytes(){return [...publicResponseCache.values()].reduce((n,r)=>n+2*r.text.length,0);}
function rememberPublicText(file,raw,hash){
    publicResponseCache.delete(file);
    if(2*raw.length>PUBLIC_TEXT_CACHE_LIMIT)return;
    while(publicResponseCache.size>=6||publicTextCacheBytes()+2*raw.length>PUBLIC_TEXT_CACHE_LIMIT)publicResponseCache.delete(publicResponseCache.keys().next().value);
    publicResponseCache.set(file,{text:raw,sha256:hash,checkedAt:Date.now()});
}
// Immutable gzip chunks are optional; raw JSON URLs are kept by the Pages build.
// Every compressed chunk and the reassembled logical file have independent hashes.
const PUBLIC_TRANSPORT_SCHEMA = 1;
let publicationTransport={},transportWorker=null,transportWorkerFailed=false,transportWorkerId=0;
const transportPending=new Map(),transportInFlight=new Map();
const transportStats={networkBytes:0,cacheBytes:0,logicalBytes:0,rawFallbacks:0,workerChunks:0};
const GOVERNANCE_ARCHIVE_MAX_BYTES = 250000000;
function publicLogicalLimit(file){return file==='governance_daily.json'||/^governance-\d{4}-(?:0[1-9]|1[0-2])\.json$/.test(file)?GOVERNANCE_ARCHIVE_MAX_BYTES:50000000;}
function transportSpec(meta,specs,file){
    return !!meta&&/^[a-f0-9]{64}$/.test(meta.sha256)&&Number.isSafeInteger(meta.bytes)&&meta.bytes>0&&meta.bytes<=publicLogicalLimit(file)&&Array.isArray(specs)&&specs.length>0&&specs.length<=4096&&specs.every(s=>s&&/^public-chunk-[a-f0-9]{64}\.gz$/.test(s.file)&&/^[a-f0-9]{64}$/.test(s.sha256)&&Number.isSafeInteger(s.bytes)&&s.bytes>0&&s.bytes<=1000000&&Number.isSafeInteger(s.gzip_bytes)&&s.gzip_bytes>0&&s.gzip_bytes<=1001024)&&specs.reduce((n,s)=>n+s.bytes,0)===meta.bytes;
}
function stopTransportWorker(){transportWorkerFailed=true;transportWorker?.terminate();transportWorker=null;for(const p of transportPending.values()){clearTimeout(p.timer);p.reject(Error('Decompression worker unavailable'));}transportPending.clear();}
async function nativeChunkDecode(packed,bytes){
    const reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const out=new Uint8Array(bytes);let offset=0;
    try{while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.length>bytes)throw Error('Chunk exceeds output limit');out.set(value,offset);offset+=value.length;}}finally{await reader.cancel().catch(()=>{});}
    if(offset!==bytes)throw Error('Chunk size mismatch');return out;
}
async function decodeChunk(packed,bytes){
    if(typeof Worker==='function'&&!transportWorkerFailed){try{
        if(!transportWorker){transportWorker=new Worker('public-data-worker.js?v='+encodeURIComponent(DASHBOARD_VERSION));transportWorker.onmessage=({data:r})=>{const p=transportPending.get(r?.id);if(!p)return;clearTimeout(p.timer);transportPending.delete(r.id);if(r.error||!(r.raw instanceof Uint8Array))p.reject(Error('Worker decompression failed'));else p.resolve(r.raw);};transportWorker.onerror=stopTransportWorker;}
        const raw=await new Promise((resolve,reject)=>{const id=++transportWorkerId,copy=packed.slice();const timer=setTimeout(stopTransportWorker,10000);transportPending.set(id,{resolve,reject,timer});transportWorker.postMessage({id,packed:copy,bytes},[copy.buffer]);});transportStats.workerChunks++;return raw;
    }catch{stopTransportWorker();}}
    return nativeChunkDecode(packed,bytes);
}
async function boundedResponseBytes(response,size){
    if(!response.body?.getReader){const raw=new Uint8Array(await response.arrayBuffer());if(raw.length!==size)throw Error('Compressed byte count mismatch');return raw;}
    const reader=response.body.getReader(),out=new Uint8Array(size);let offset=0;
    try{while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.length>size)throw Error('Compressed response exceeds limit');out.set(value,offset);offset+=value.length;}}finally{await reader.cancel().catch(()=>{});}
    if(offset!==size)throw Error('Compressed byte count mismatch');return out;
}
async function transportChunk(spec){
    const key=spec.file+':'+spec.sha256+':'+spec.bytes+':'+spec.gzip_bytes;
    if(transportInFlight.has(key))return transportInFlight.get(key);
    const request=(async()=>{
        const hash=spec.file.slice(13,-3);let packed=await readDiskPublic(hash,spec.gzip_bytes,true),diskHit=packed!==null;
        if(!diskHit){const response=await fetch(spec.file,{cache:'force-cache',signal:AbortSignal.timeout(20000)});if(!response.ok)throw Error('Compressed HTTP '+response.status);packed=await boundedResponseBytes(response,spec.gzip_bytes);transportStats.networkBytes+=packed.length;}
        else transportStats.cacheBytes+=packed.length;
        if(await sha256Text(packed)!==hash)throw Error('Compressed checksum mismatch');
        const raw=await decodeChunk(packed,spec.bytes);
        if(raw.length!==spec.bytes||await sha256Text(raw)!==spec.sha256)throw Error('Decompressed checksum mismatch');
        if(!diskHit)void storeDiskPublic(hash,spec.gzip_bytes,packed,true);
        return raw;
    })();transportInFlight.set(key,request);try{return await request;}finally{transportInFlight.delete(key);}
}
async function transportText(file,meta,specs){
    if(!transportSpec(meta,specs,file))throw Error('Invalid compressed descriptor');
    const out=new Uint8Array(meta.bytes),offsets=[];let offset=0,cursor=0;
    for(const spec of specs){offsets.push(offset);offset+=spec.bytes;}
    async function worker(){while(cursor<specs.length){const i=cursor++,raw=await transportChunk(specs[i]);out.set(raw,offsets[i]);}}
    await Promise.all(Array.from({length:Math.min(4,specs.length)},worker));
    if(await sha256Text(out)!==meta.sha256)throw Error('Logical checksum mismatch');
    const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(out);transportStats.logicalBytes+=out.length;
    if(!/^metrics-part-/.test(file))rememberPublicText(file,text,meta.sha256);
    return text;
}
function diskCacheDiagnostics(){return {...diskReadStats,disabled:diskDisabled,pending:diskPending.size,pendingBytes:diskPendingBytes};}
function publicationTransferStats(){
    const files=Object.entries(publicationFiles),unique=new Map();for(const [name,meta] of files){const specs=publicationTransport[name];if(transportSpec(meta,specs,name))for(const s of specs)unique.set(s.file,s.gzip_bytes);}
    const timing=typeof performance!=='undefined'&&typeof performance.getEntriesByType==='function'?performance.getEntriesByType('resource').filter(r=>{try{const u=new URL(r.name);return u.origin===location.origin&&(isPublicDataset(u.pathname.split('/').at(-1))||/^public-chunk-[a-f0-9]{64}\.gz$/.test(u.pathname.split('/').at(-1))||u.pathname.endsWith('/publication.json'));}catch{return false;}}):[];
    return {logical:files.reduce((n,[,m])=>n+(Number.isSafeInteger(m.bytes)?m.bytes:0),0),compressed:unique.size?[...unique.values()].reduce((a,b)=>a+b,0):null,chunks:unique.size,resourceTransfer:timing.length?timing.reduce((n,r)=>n+(r.transferSize||0),0):null,requests:timing.length,...transportStats};
}
async function freshText(file,useManifest=false,expectedPart=null,catalog=null){
    const files=catalog?.files??publicationFiles,transport=catalog?.transport??publicationTransport;
    const cached=publicResponseCache.get(file),meta=files[file],expected=meta?.sha256;
    if(useManifest&&expected&&cached?.sha256===expected)return cached.text;
    if(useManifest&&isPublicDataset(file)&&validDiskIdentity(expected,meta?.bytes)){
        const disk=await readDiskPublic(expected,meta.bytes);if(disk!==null){rememberPublicText(file,disk,expected);return disk;}
    }
    // Cache policy must not disable transport: large datasets have no raw URL in Pages.
    const useTransport=(!expectedPart||expectedPart.sha256===expected&&expectedPart.bytes===meta?.bytes)&&transportSpec(meta,transport[file],file);
    if(useTransport&&globalThis.crypto?.subtle&&typeof DecompressionStream==='function'&&typeof TextDecoder==='function'){try{return await transportText(file,meta,transport[file]);}catch{transportStats.rawFallbacks++;}}
    const sep=file.includes('?')?'&':'?';let r=await fetch(file+sep+'_='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(file==='publication.json'?4000:20000)});if(!r.ok)throw Error('HTTP '+r.status);
    const raw=await r.text();
    if(useTransport&&globalThis.crypto?.subtle){const bytes=new TextEncoder().encode(raw);if(bytes.length!==meta.bytes||await sha256Text(bytes)!==expected)throw Error('Raw fallback checksum mismatch');}
    if(isPublicDataset(file)&&!/^metrics-part-/.test(file)&&globalThis.crypto?.subtle){try{const bytes=new TextEncoder().encode(raw),hash=await sha256Text(bytes);rememberPublicText(file,raw,hash);if(hash===expected&&bytes.length===meta?.bytes)void storeDiskPublic(hash,bytes.length,raw);}catch{}}
    return raw;
}
async function readPublicationManifest(){try{const m=JSON.parse(await freshText('publication.json'));if(m.schema!==1||!m.files||!m.files['metrics.json'])throw Error('No manifest');governancePublicationStatus=['updated','retained','retained_size_limit','not_available'].includes(m.governance_publication?.status)?m.governance_publication.status:null;publicationFiles=Object.fromEntries(Object.entries(m.files).filter(([k,v])=>isPublicDataset(k)&&v&&/^[a-f0-9]{64}$/.test(v.sha256)));publicationTransport=Object.fromEntries(Object.entries(m.transport_v1||{}).filter(([k,v])=>isPublicDataset(k)&&transportSpec(publicationFiles[k],v,k)));}catch{publicationFiles={};publicationTransport={};governancePublicationStatus=null;}}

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
// A complete download can retain a large reconstructed JSON string. Once a
// different snapshot is accepted it cannot be reused for pinned navigation.
// Keep content-addressed verified parts; discard only obsolete assembled text.
function pruneMetricsReconstructionCaches(core){
    if(splitMetricsCache&&splitMetricsCache.core!==core)splitMetricsCache=null;
    if(overviewMetricsCache&&overviewMetricsCache.core!==core)overviewMetricsCache=null;
}

// Only datasets not used by the Overview renderer are deferred. Unknown fields
// are eager by default so future publisher additions cannot silently disappear.
// market_history is eager because Overview renders provider revenue history.
const OVERVIEW_DEFERRED_FIELDS=new Set(['external_perp_markets','dex_liquidity_history','dex_event_history','dex_swap_history','dex_fee_history','position_risk','timelocks','legacy_nfts','vault_coverage_history','vault_hourly_coverage','supply_boundary_history','treasury_composition_history','treasury_lp_history','pol_depth','expanded_custody_history','expanded_pol_history','pair_volume_provider','daily_pair_volume']);
// Page-wide (all tabs, filters and details) dependencies. Unknown fields and
// root fields remain eager. Sources is deliberately a full audit view.
const ROUTE_SPLIT_FIELDS=new Set([...OVERVIEW_DEFERRED_FIELDS,'gns_distribution','delisting_watch','market_history','news','free_volume_history','trader_pnl_periods']);
const ROUTE_REQUIRED_FIELDS={
    overview:[...ROUTE_SPLIT_FIELDS].filter(k=>!OVERVIEW_DEFERRED_FIELDS.has(k)),
    treasury:['timelocks','gns_distribution','delisting_watch','treasury_composition_history','treasury_lp_history','pol_depth','expanded_custody_history','expanded_pol_history'],
    supply:['legacy_nfts','gns_distribution','timelocks','supply_boundary_history'],
    distribution:['external_perp_markets','dex_liquidity_history','dex_event_history','dex_swap_history','dex_fee_history','gns_distribution','delisting_watch','news','timelocks','vault_coverage_history','vault_hourly_coverage'],
    vaults:['gns_distribution','timelocks','delisting_watch','vault_coverage_history','vault_hourly_coverage','trader_pnl_periods'],
    trading:['gns_distribution','position_risk','market_history','free_volume_history','news','pair_volume_provider','trader_pnl_periods','daily_pair_volume'],
    markets:['news','market_history','free_volume_history'],
    history:['timelocks','gns_distribution'],
    news:['news','timelocks','gns_distribution','delisting_watch'],
    timelocks:['timelocks','delisting_watch','news'],
    'network-benchmarks':[],
    sources:[...ROUTE_SPLIT_FIELDS]
};
// Selected tab profiles only narrow known dependencies; unclassified tabs use the page profile.
const TAB_REQUIRED_FIELDS={
    'treasury/liquidity':['gns_distribution','treasury_lp_history','pol_depth','expanded_pol_history'], 'treasury/fees':[], 'treasury/balances':['gns_distribution','expanded_custody_history'],
    'treasury/swaps':['gns_distribution','delisting_watch'], 'treasury/activity':['gns_distribution','delisting_watch'], 'treasury/previous-team':['gns_distribution','delisting_watch'],
    'trading/settlements':['gns_distribution','trader_pnl_periods'], 'trading/positions':['gns_distribution','position_risk'], 'trading/open-pnl':['gns_distribution','position_risk'],
    'trading/history':['gns_distribution','market_history','free_volume_history','trader_pnl_periods'],
    'trading/overview':['gns_distribution','position_risk','market_history','free_volume_history','pair_volume_provider','trader_pnl_periods'],
    'trading/financials':['gns_distribution','market_history','free_volume_history','daily_pair_volume'],
    'trading/coverage':['gns_distribution','position_risk','market_history','free_volume_history'],
    'vaults/accounting':['gns_distribution','timelocks','delisting_watch','vault_coverage_history','vault_hourly_coverage','trader_pnl_periods'],
    'vaults/locks':[], 'vaults/performance':['vault_coverage_history'], 'vaults/rewards':[],
    'timelocks/contests':['news'], 'timelocks/proposals':['news'], 'distribution/lending':['gns_distribution','external_perp_markets'],
    'sources/collection':[], 'sources/methods':[], 'sources/wallets':[], 'sources/markets':[],
    'sources/history':['gns_distribution','legacy_nfts','vault_coverage_history','vault_hourly_coverage','supply_boundary_history','treasury_composition_history','treasury_lp_history','trader_pnl_periods','dex_liquidity_history','dex_event_history','dex_swap_history'],
    'distribution/all':['gns_distribution','delisting_watch','external_perp_markets'], 'distribution/comparison':['gns_distribution','delisting_watch','dex_swap_history','dex_liquidity_history','dex_event_history','dex_fee_history'],
    'distribution/cex':['gns_distribution','delisting_watch','dex_liquidity_history'], 'distribution/staking':['gns_distribution'],
    'distribution/hourly':['gns_distribution'], 'distribution/vault':['gns_distribution','vault_coverage_history','vault_hourly_coverage'],
    'distribution/capital-migration':['gns_distribution','delisting_watch'],
    'distribution/delisting':['gns_distribution','delisting_watch','dex_liquidity_history','dex_event_history','dex_swap_history','dex_fee_history'], 'distribution/delisting-cex':['gns_distribution','delisting_watch'], 'distribution/delisting-dex':['gns_distribution','delisting_watch','dex_liquidity_history','dex_event_history','dex_swap_history','dex_fee_history']
};
function metricsProfile(route=currentRoute()){
    const key=route+'/'+(viewState(route)?.[0]||'');
    return Object.hasOwn(TAB_REQUIRED_FIELDS,key)?key:route;
}
const OVERVIEW_PROJECTED_FIELDS=new Set(['root:financials','aggregates:gns_distribution','aggregates:market_history','aggregates:free_volume_history','aggregates:address_aliases','aggregates:daily_history','aggregates:independent_revenue','aggregates:trader_pnl_periods']);
const OVERVIEW_UNUSED_FIELDS=new Set(['root:benchmarks','root:history','root:legacy_tokens','aggregates:news','aggregates:delisting_watch','aggregates:quality_report','aggregates:data_quality','aggregates:granular_volume','aggregates:directional_execution','aggregates:execution_fees','aggregates:vault_mint_burn','aggregates:vault_mint_burn_totals','aggregates:collection_runtime','aggregates:treasury_inventory_history','aggregates:operating_wallet_history']);
function overviewProjection(f){
    if(!OVERVIEW_PROJECTED_FIELDS.has(f.scope+':'+f.key)||!Object.hasOwn(f,'overview_v1'))return false;
    const v=f.overview_v1;
    // Old projections lack principal totals; load full distribution for the new ownership metric.
    if(f.key==='gns_distribution'&&!Object.hasOwn(v||{},'dex_principal_inventory'))return false;
    if(f.key==='trader_pnl_periods')return v?.schema===1&&v.daily_history?.schema===1&&Array.isArray(v.daily_history.rows)&&!!v.calendar_periods&&typeof v.calendar_periods==='object'&&!Array.isArray(v.calendar_periods);
    if(f.key==='address_aliases')return Array.isArray(v?.rows);
    return f.scope==='root'?Array.isArray(v)&&v.every(r=>r?.protocol==='gains-network'):!!v&&typeof v==='object'&&!Array.isArray(v);
}
// All projections below reuse the same verified publisher format. Only routes
// that consume the exact subset may use it; specialist tabs hydrate full fields.
function profileProjection(f,profile){
    if(profile==='overview')return overviewProjection(f);
    if(!overviewProjection(f))return false;
    // These protocol-specific views only consume the Gains row. Peer comparison
    // remains on the full root financials path (including Sources market audit).
    if(f.scope==='root')return f.key==='financials'&&['trading/overview','trading/financials','trading/history','trading/coverage','trading/positions','trading/open-pnl','trading/settlements','treasury/liquidity','distribution/staking','distribution/hourly','sources/history'].includes(profile);
    if(f.scope!=='aggregates')return false;
    if(profile==='treasury/liquidity')return f.key==='gns_distribution';
    if(profile==='sources/history')return f.key==='trader_pnl_periods';
    if(profile==='trading/overview')return ['gns_distribution','market_history','free_volume_history','trader_pnl_periods'].includes(f.key);
    if(['trading/financials','trading/history','trading/coverage'].includes(profile))return ['market_history','free_volume_history'].includes(f.key);
    return false;
}
// Legacy exposure calculations may need every anonymous position row. Only
// defer that inventory when the same snapshot supplies per-chain summaries.
function hasPositionExposureSummaries(core){
    const ag=core?.aggregates, projected=arr(ag?._publication_parts?.fields).find(f=>f.scope==='aggregates'&&f.key==='gns_distribution'&&overviewProjection(f));
    const rows=arr(ag?.gns_distribution?.trader_staking??projected?.overview_v1?.trader_staking),chains=arr(core?.chains);
    return chains.length>0&&chains.every(c=>{const matches=rows.filter(r=>r?.chain===c.chain);return matches.length===1&&matches[0].open_pnl_estimate?.exposure_coverage!==undefined;});
}
function mayDeferMetrics(f,profile,core){
    if(f.scope==='aggregates'&&f.key==='position_risk'&&['trading/overview','trading/coverage'].includes(profile)&&hasPositionExposureSummaries(core))return true;
    if(profileProjection(f,profile))return true;
    if(profile==='overview'&&OVERVIEW_UNUSED_FIELDS.has(f.scope+':'+f.key))return true;
    if(f.scope!=='aggregates')return false;
    if(profile===true)return OVERVIEW_DEFERRED_FIELDS.has(f.key);
    const required=TAB_REQUIRED_FIELDS[profile]??ROUTE_REQUIRED_FIELDS[profile];
    if(!required||!ROUTE_SPLIT_FIELDS.has(f.key))return false;
    // Legacy aliases are built from timelock controllers when no registry exists.
    if(f.key==='timelocks'&&!Array.isArray(core?.aggregates?.address_aliases?.rows)&&!arr(core?.aggregates?._publication_parts?.fields).some(f=>f.scope==='aggregates'&&f.key==='address_aliases'&&overviewProjection(f)&&Array.isArray(f.overview_v1.rows)))return false;
    return !required.includes(f.key);
}
let acceptedDeferredFields=[],acceptedMetricsCore=null,acceptedMetricsCatalog=null,acceptedProjectionFields=new Set();
function metricsCoreFor(raw,profile){const cache=profile?overviewMetricsCache:splitMetricsCache;return cache?.full===raw?cache.core:raw;}
function routeMetricsReady(route){if(route===currentRoute())route=metricsProfile(route);return local||!overviewMetricsOnly||acceptedDeferredFields.every(f=>mayDeferMetrics(f,route,data)&&(!profileProjection(f,route)||acceptedProjectionFields.has(f.scope+':'+f.key)));}
const routeNeedsArchive=route=>route==='news'||route==='sources'&&!['collection','methods','wallets','markets','performance'].includes(sourceView)||route==='treasury'&&['fees','activity','previous-team','transactions'].includes(treasuryView)||route==='history'&&['wallet','vault'].includes(historyView)||route==='timelocks'&&timelockView==='contests';
const routeNeedsSwaps=route=>route==='treasury'&&treasuryView==='swaps'&&swapHistoryMode==='recent';
function requestRouteMetrics(){if(!data||local||loading)return;if(!routeMetricsReady(currentRoute())||routeNeedsArchive(currentRoute())&&(!dailyGovernance||!governanceReport)||routeNeedsSwaps(currentRoute())&&!swapRecentArchive)void load(false,false,currentRoute());}

// Hash routes work on static hosting and retain old section-only anchors.
function parseViewHash(hash){const [path,query='']=String(hash||'').replace(/^#/,'').split('?'),[rawPage,rawView]=path.split('/'),legacyContest=rawPage==='trading'&&rawView==='contests',legacyNetwork=rawPage==='sources'&&rawView==='performance',page=legacyContest?'timelocks':legacyNetwork?'network-benchmarks':rawPage,view=legacyContest?'contests':legacyNetwork?undefined:rawView,route=pages.includes(page)?page:'overview',params={};for(const part of query.split('&')){const [key,value]=part.split('=');if(!value||!['chain','pool','zoom','aggregateZoom','detail','series','sort'].includes(key))continue;try{params[key]=decodeURIComponent(value);}catch{}}return {route,view,params};}
const currentRoute=()=>parseViewHash(location.hash).route;
// Separate navigation entries reuse the original routes and their data profiles.
function mobileSectionLabel(label){return label?'Sections · '+label.trim():'Sections';}
function activeNavHash(route){return '#'+route;}
function viewState(route){return ({treasury:[treasuryView,['balances','history','liquidity','fees','activity','previous-team','swaps','transactions']],supply:[supplyView,supplyViews.map(x=>x[0])],distribution:[distributionView,[...distributionTabs.map(x=>x[0]),'hourly']],vaults:[vaultView,vaultViews.map(x=>x[0])],trading:[tradingView,tradingViews.map(x=>x[0])],history:[historyView,['mint','governance','vault','wallet']],markets:[marketView,marketViews.map(x=>x[0])],news:[newsView,['news','funds','liquidity','product','releases','pairs','governance']],timelocks:[timelockView,governanceTabs.map(x=>x[0])],sources:[sourceView,['collection','monitoring','history','wallets','governance','markets','methods']]})[route];}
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
const METRICS_PART_CACHE_ENTRIES=128,METRICS_PART_CACHE_BYTES=24000000;
const metricsPartCacheStats={hits:0,misses:0,evictions:0,residentHits:0};
function metricsPartCacheDiagnostics(){return {...metricsPartCacheStats,entries:verifiedMetricsParts.size,bytes:verifiedMetricsPartBytes};}
function rememberMetricsPart(key,piece,bytes){
    const old=verifiedMetricsParts.get(key);if(old)verifiedMetricsPartBytes-=old.bytes;
    verifiedMetricsParts.delete(key);verifiedMetricsParts.set(key,{piece,bytes});verifiedMetricsPartBytes+=bytes;
    while(verifiedMetricsParts.size>METRICS_PART_CACHE_ENTRIES||verifiedMetricsPartBytes>METRICS_PART_CACHE_BYTES){const first=verifiedMetricsParts.keys().next().value;verifiedMetricsPartBytes-=verifiedMetricsParts.get(first).bytes;verifiedMetricsParts.delete(first);metricsPartCacheStats.evictions++;}
}

// Restore only the explicitly versioned split GNS coverage-key shorthand.
function expandMetricsCoverageDictionary(text,field){
    if(!Object.hasOwn(field,'coverage_dictionary_v1'))return text;
    if(field.scope!=='aggregates'||field.key!=='gns_distribution'||field.coverage_dictionary_v1!==true)throw Error('Invalid coverage dictionary field');
    const end=text.indexOf('\n');
    if(end<1||end>400000)throw Error('Invalid coverage dictionary header');
    const dictionary=JSON.parse(text.slice(0,end));
    if(!dictionary||typeof dictionary!=='object'||Array.isArray(dictionary))throw Error('Invalid coverage dictionary');
    text=text.slice(end+1);
    const keys=Object.keys(dictionary);
    if(!keys.length||keys.length>4096||keys.some(k=>!(/^[0-9a-f]{12}$/).test(k)||typeof dictionary[k]!=='string'||!(/^[0-9a-f]{64}$/).test(dictionary[k])||!dictionary[k].startsWith(k)))throw Error('Invalid coverage dictionary');
    return text.replace(/("coverage_key":")~([0-9a-f]{12})(")/g,(_match,left,key,right)=>{if(!Object.hasOwn(dictionary,key))throw Error('Unknown coverage dictionary reference');return left+dictionary[key]+right;});
}
async function readCompleteMetrics(useManifest=false,overviewOnly=false,pinnedCore=null){
    // Manifest updates replace the global maps. Keep the matching generation
    // for the accepted split core, and capture a stable catalog for this read.
    const catalog=pinnedCore!==null&&pinnedCore===acceptedMetricsCore&&acceptedMetricsCatalog
        ?acceptedMetricsCatalog:{files:publicationFiles,transport:publicationTransport};
    const raw=pinnedCore??await freshText('metrics.json',useManifest,null,catalog);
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
    const pieces=new Map(),resident=new Map();let cursor=0;
    // Keep references only to selected fragments resident at reconstruction
    // start. A worker loading another fragment cannot evict them from this read.
    const identity=part=>part.sha256+':'+part.bytes;
    if(useManifest)for(const part of selectedJobs){const key=identity(part),cached=verifiedMetricsParts.get(key);if(cached)resident.set(key,cached);}
    const inFlight=new Map();
    async function verifiedPart(part,key){
        let text=useManifest?await readDiskPublic(part.sha256,part.bytes):null;
        const diskHit=text!==null;
        if(!diskHit){
            text=await freshText(part.file,false,part,catalog);
            const bytes=new TextEncoder().encode(text);
            if(bytes.length!==part.bytes)throw Error('Metrics part size mismatch');
            if(await sha256Text(bytes)!==part.sha256)throw Error('Metrics part checksum mismatch');
        }
        const piece=JSON.parse(text);
        if(typeof piece!=='string')throw Error('Invalid metrics part content');
        if(!diskHit)void storeDiskPublic(part.sha256,part.bytes,text);
        rememberMetricsPart(key,piece,part.bytes);
        return piece;
    }
    async function worker(){
        while(cursor<selectedJobs.length){
            const part=selectedJobs[cursor++],key=identity(part);
            const live=useManifest?verifiedMetricsParts.get(key):null;
            const cached=resident.get(key)||live;
            if(cached){
                metricsPartCacheStats.hits++;if(!live)metricsPartCacheStats.residentHits++;
                rememberMetricsPart(key,cached.piece,cached.bytes);
                pieces.set(part.file,cached.piece);continue;
            }
            // Identical aliases in the same reconstruction share one verified
            // operation; requests are scoped to this catalog, not mutable names.
            let request=inFlight.get(key);
            if(!request){metricsPartCacheStats.misses++;request=verifiedPart(part,key);inFlight.set(key,request);}
            pieces.set(part.file,await request);
        }
    }
    await Promise.all(Array.from({length:Math.min(4,selectedJobs.length)},()=>worker()));
    const rootFields=rawObjectFields(raw),aggFields=rawObjectFields(rootFields.get('aggregates'));
    for(const f of spec.fields){if(deferred.includes(f)){const parent=f.scope==='root'?rootFields:aggFields;if(profileProjection(f,overviewOnly))parent.set(f.key,JSON.stringify(f.overview_v1));else if(f.scope==='aggregates')parent.delete(f.key);continue;}const text=expandMetricsCoverageDictionary(f.parts.map(p=>pieces.get(p.file)).join(''),f);JSON.parse(text);(f.scope==='root'?rootFields:aggFields).set(f.key,text);}
    if(deferred.length)aggFields.set('_publication_parts',JSON.stringify({schema:spec.schema,fields:deferred}));else aggFields.delete('_publication_parts');
    rootFields.set('aggregates',rawObjectText(aggFields));
    const full=rawObjectText(rootFields);if(overviewOnly)overviewMetricsCache={core:raw,full,profile:overviewOnly,catalog};else splitMetricsCache={core:raw,full,catalog};return full;
}

function shouldRenderArchiveChange(route,view){return ['treasury','distribution','sources','trading','history','vaults','news'].includes(route)||route==='timelocks'&&view==='contests';}
function renderPreservingView(userInitiated=false){
    // Explicit control changes must redraw immediately; background refreshes still defer during editing.
    const active=document.activeElement, inContent=$('content').contains(active);if(document.querySelector('dialog[open]')||!userInitiated&&inContent&&active.matches('input,textarea,select,[contenteditable=true]')){pendingRender=true;return;}
    const focused=inContent&&active.id?active.id:null;const y=window.scrollY, details=[...$('content').querySelectorAll('details:not(.holdings-detail)')].map(d=>({label:d.querySelector('summary')?.textContent,open:d.open}));
    const scroll=[...$('content').querySelectorAll('.tablewrap')].map(t=>t.scrollLeft);render();[...$('content').querySelectorAll('details:not(.holdings-detail)')].forEach((d,i)=>{if(details[i]?.label===d.querySelector('summary')?.textContent)d.open=details[i].open;});[...$('content').querySelectorAll('.tablewrap')].forEach((t,i)=>{t.scrollLeft=scroll[i]||0});if(focused)$(focused)?.focus({preventScroll:true});window.scrollTo(0,y);pendingRender=false;
}
function acceptMetrics(raw,allowOlder=false,allowOverview=false){
    const parsed=JSON.parse(raw),spec=parsed?.aggregates?._publication_parts;
    // Only the verified page loader may supply an incomplete publication.
    if(spec&&allowOverview){if(!Array.isArray(spec.fields)||!spec.fields.length||!spec.fields.every(f=>mayDeferMetrics(f,allowOverview,parsed)))throw Error('Unexpected deferred metrics');delete parsed.aggregates._publication_parts;}
    const next=validate(parsed);if(!allowOlder&&data&&!local&&Date.parse(next.observed_at)<Date.parse(data.observed_at))throw Error('Older metrics response');if(!allowOlder&&data&&!local&&Date.parse(next.observed_at)>Date.now()+300000)throw Error('Future-dated metrics response');data=next;const nextCore=metricsCoreFor(raw,allowOverview),reconstruction=allowOverview?overviewMetricsCache:splitMetricsCache;acceptedMetricsCatalog=reconstruction?.full===raw?(reconstruction.catalog??null):nextCore===acceptedMetricsCore?acceptedMetricsCatalog:null;acceptedMetricsCore=nextCore;pruneMetricsReconstructionCaches(acceptedMetricsCore);overviewMetricsOnly=!!spec&&!!allowOverview;acceptedDeferredFields=overviewMetricsOnly?spec.fields:[];acceptedProjectionFields=new Set(acceptedDeferredFields.filter(f=>profileProjection(f,allowOverview)).map(f=>f.scope+':'+f.key));overviewCoreText=overviewMetricsOnly&&overviewMetricsCache?.full===raw?overviewMetricsCache.core:null;if(!overviewMetricsOnly)overviewMetricsCache=null;loadedMetricsText=raw;lastRefresh=new Date().toISOString();pendingData=false;refreshError='';versionLabel();}
async function checkUpdates(){
    if(checking||loading||local||document.hidden)return;checking=true;const generation=sourceGeneration;
    try{await readPublicationManifest();if(local||loading||generation!==sourceGeneration)return;const route=currentRoute(),profile=metricsProfile(route);const [code,metrics]=await Promise.allSettled([freshText('version.json'),readCompleteMetrics(true,profile)]);if(local||loading||generation!==sourceGeneration||profile!==metricsProfile())return;lastChecked=new Date().toISOString();
        if(code.status==='fulfilled'){try{let v=JSON.parse(code.value).dashboard_version;if(typeof v==='string'&&/^\d+\.\d+(?:\.\d+)?$/.test(v)){advertisedVersion=v;pendingCode=newerVersion(v);if(!pendingCode)codeUpdateWarning='';}}catch{}}
        let changed=false;
        if(metrics.status==='fulfilled'){try{const candidate=metrics.value===loadedMetricsText&&data&&!local?data:JSON.parse(metrics.value);if(!candidate||candidate.schema!==1||!Number.isFinite(Date.parse(candidate.observed_at))||!arr(candidate.chains).length||!candidate.summary)throw Error('Invalid metrics');if(data&&Date.parse(candidate.observed_at)<Date.parse(data.observed_at))throw Error('Older response');if(data&&Date.parse(candidate.observed_at)>Date.now()+300000)throw Error('Future-dated response');pendingData=metricsCoreFor(metrics.value,profile)!==(acceptedMetricsCore??loadedMetricsText);refreshError='';if(autoRefresh&&pendingData){acceptMetrics(metrics.value,false,profile);changed=true;}}catch{refreshError='Metrics check failed; retained data';}}else refreshError='Metrics check failed; retained data';
        {const apply=autoRefresh;const results=routeNeedsArchive(route)?await Promise.allSettled([loadPublishedGovernance(false,true,!apply),loadDailyGovernance(true,!apply)]):routeNeedsSwaps(route)?await Promise.allSettled([loadRecentSwapArchive(true,!apply)]):[];if(local||generation!==sourceGeneration||profile!==metricsProfile())return;const auditChanged=results.some(r=>r.status==='fulfilled'&&r.value===true);if(!apply||!autoRefresh)pendingData=pendingData||auditChanged;else if(changed||pendingRender||auditChanged&&shouldRenderArchiveChange(currentRoute(),timelockView))renderPreservingView();}
        showUpdate();
    }finally{checking=false;}
}
async function load(manual=false,forceFull=false,requestedRoute=null){
    if(loading)return;const startRoute=currentRoute(),startProfile=metricsProfile(requestedRoute||startRoute),initialArchiveNeeded=routeNeedsArchive(requestedRoute||startRoute);loading=true;refreshFeedback='';showUpdate();const generation=++sourceGeneration;++governanceRequest;++dailyMovementRequest;
    try{
        const route=requestedRoute||currentRoute(),archiveNeeded=routeNeedsArchive(route),coldStart=!data&&!manual&&!forceFull&&!requestedRoute;
        try{if(coldStart||manual)await readPublicationManifest();if(generation!==sourceGeneration)return;const preview=forceFull?false:startProfile;
            // Navigating reuses checksum-verified pieces from the accepted publication.
            // Use the accepted core, not a newer publication, for deferred navigation.
            // Keep its transport catalog too. If old chunks disappeared, a refresh is required.
            let raw=await readCompleteMetrics(coldStart||manual||forceFull||!!requestedRoute,preview,(forceFull||requestedRoute)?(acceptedMetricsCore??overviewCoreText):null);if(generation!==sourceGeneration)return;const changed=raw!==loadedMetricsText||local;const wasReady=routeMetricsReady(currentRoute());if(changed||!wasReady)acceptMetrics(raw,local,preview);else{lastRefresh=new Date().toISOString();pendingData=false;refreshError='';}local=false;if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null}$('download').href='metrics.json';notice('');if(changed||!wasReady)render();else if(manual)updateStatus();if(manual)refreshFeedback=changed?'Published data loaded.':'Latest published data already loaded.';}
        catch(e){if(generation!==sourceGeneration)return;refreshError='Data refresh failed; retained data.';notice('Could not load metrics.json. '+e.message+' '+(data?(overviewMetricsOnly&&(forceFull||requestedRoute)?'Retaining the previous snapshot. Press Refresh to load the latest publication.':'Showing last loaded data.'):'Use Open JSON or run a local HTTP server.'));}
        // Finish the normal audit/archive load before starting an update check.
        // A background inspect-only request must not supersede initial loads when auto-refresh is off.
        if(generation!==sourceGeneration||local)return;
        if(!forceFull&&routeNeedsSwaps(route))await loadRecentSwapArchive(false,false,true);
        if(archiveNeeded||forceFull){const results=await Promise.allSettled([loadPublishedGovernance(false,false,false,true),loadDailyGovernance(false,false,true)]);if(generation===sourceGeneration&&!local&&['timelocks','vaults'].includes(currentRoute())&&results.some(r=>r.status==='fulfilled'&&r.value===true))render();}
    }finally{loading=false;showUpdate();}
    if(generation===sourceGeneration&&!local){
        if(!forceFull&&(metricsProfile()!==startProfile||!initialArchiveNeeded&&routeNeedsArchive(currentRoute())&&!dailyGovernance)&&(!routeMetricsReady(currentRoute())||routeNeedsArchive(currentRoute())&&!dailyGovernance||routeNeedsSwaps(currentRoute())&&!swapRecentArchive))requestRouteMetrics();else void checkUpdates();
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
$('navToggle').addEventListener('keydown',e=>{if(e.key==='Escape'&&$('navToggle').getAttribute('aria-expanded')==='true'){e.preventDefault();setMobileNavigation(false);}if(e.key==='ArrowDown'){e.preventDefault();setMobileNavigation(true);($('nav').querySelector('a[aria-current="page"]')||$('nav').querySelector('a'))?.focus();}});
document.addEventListener('click',e=>{if($('navToggle').getAttribute('aria-expanded')==='true'&&!e.target.closest?.('.rail'))setMobileNavigation(false);});
$('supportJump')?.addEventListener('click',()=>{const section=$('researchSupport');if(!section)return;section.open=true;section.querySelector('summary')?.focus({preventScroll:true});section.scrollIntoView({block:'start'});});
$('refresh').onclick=async()=>{await load(true);};$('chartDialog').addEventListener('close',hideChartPoint);
// A new preference generation starts in standard dark mode; explicit future choices persist.
const themeNames=['dark','light','synthwave'],themeStorageKey='gf-theme-v3';let currentTheme='dark';
function setTheme(name){currentTheme=themeNames.includes(name)?name:'dark';document.documentElement.style.colorScheme=currentTheme==='light'?'light':'dark';document.body.classList.remove('synthwave','dark');if(currentTheme!=='light')document.body.classList.add(currentTheme);$('theme').textContent=({synthwave:'Synthwave',dark:'Dark',light:'Light'})[currentTheme];$('theme').setAttribute('aria-label','Theme: '+currentTheme+'. Click to change');}
try{setTheme(localStorage.getItem(themeStorageKey)||'dark')}catch{setTheme('dark')}
$('theme').onclick=()=>{setTheme(themeNames[(themeNames.indexOf(currentTheme)+1)%themeNames.length]);try{localStorage.setItem(themeStorageKey,currentTheme)}catch{}};
$('upload').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const candidate=validate(JSON.parse(await f.text()));++sourceGeneration;++governanceRequest;++dailyMovementRequest;data=candidate;overviewMetricsOnly=false;acceptedDeferredFields=[];acceptedMetricsCore=null;acceptedMetricsCatalog=null;overviewCoreText=null;pruneMetricsReconstructionCaches(null);loadedMetricsText=null;acceptedProjectionFields.clear();local=true;pendingRender=false;pendingData=false;pendingCode=false;advertisedVersion=null;codeUpdateWarning='';refreshFeedback='';showUpdate();versionLabel();if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(f);$('download').href=objectUrl;notice('Viewing local JSON. Automatic refresh is disabled until Refresh is pressed.');render()}catch(err){notice(err.message)}e.target.value=''};
window.addEventListener('hashchange',event=>{if(event.oldURL&&event.newURL&&event.oldURL===event.newURL)return;restoreViewHash();requestRouteMetrics();render();window.scrollTo(0,0);if(focusPageOnNavigation){focusPageOnNavigation=false;$('content').focus({preventScroll:true});}});setInterval(checkUpdates,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){checkUpdates();}});setInterval(updateStatus,60000);setInterval(maybeRefreshLiveVaults,30000);cleanDashboardLocation();restoreViewHash();showUpdate();load();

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
document.addEventListener('click',e=>{const jump=e.target.closest?.('[data-dex-jump]');if(!jump)return;const section=$(jump.dataset.dexJump);if(!section?.classList.contains('dex-workbench-section'))return;const detail=section.querySelector(':scope > details.research-details');if(detail&&!detail.open){detail.open=true;hydrateResearch(detail,'distribution');}section.scrollIntoView({block:'start'});section.focus({preventScroll:true});});
document.addEventListener('click',e=>{const step=e.target.closest?.('[data-dex-step]');if(step){stepDexBin(step.closest('.dex-bin-chart'),Number(step.dataset.dexStep));return;}const expand=e.target.closest?.('[data-dex-expand]');if(!expand)return;const chart=expand.closest('.dex-bin-chart'),clone=chart.cloneNode(true),body=$('chartDialogBody');clone.querySelector('[data-dex-expand]')?.remove();$('chartDialogTitle').textContent=chart.querySelector('svg')?.getAttribute('aria-label')||'Liquidity chart';body.replaceChildren(clone);hideMetric();$('chartDialog').showModal();});
document.addEventListener('keydown',e=>{const hit=e.target.closest?.('[data-dex-bin]');if(!hit)return;if(['Enter',' '].includes(e.key)){e.preventDefault();showDexBin(hit,true);return;}if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const bins=dexChartBins(hit.closest('.dex-bin-chart')),i=bins.indexOf(hit),n=e.key==='Home'?0:e.key==='End'?bins.length-1:Math.max(0,Math.min(bins.length-1,i+(e.key==='ArrowLeft'?-1:1)));e.preventDefault();bins[n]?.focus();});
