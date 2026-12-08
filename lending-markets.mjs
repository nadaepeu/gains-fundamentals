// Additive ES module for the Fundamentals Staking & Markets page.
// Input: the collector's {latest, history, activity} envelope.
export const GNS = '0x18c11fd286c5ec11c3b683caa813b77f5163a122';
export const SILO = '0xfc6778a6955e1cecac448051de967f9b5ff4d647';
export const MARKET_ID = `arbitrum:silo-v1:${SILO}`;
const numeric = value => {
  if ((typeof value !== 'number' && typeof value !== 'string') || String(value).trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
};
export function formatAmount(value, suffix = '') {
  const n = numeric(value);
  if (n === null) return '—';
  const formatted = new Intl.NumberFormat('en-US', {maximumFractionDigits: n > 0 && n < 1 ? 6 : 2}).format(n);
  return (n > 0 && Number(formatted.replaceAll(',', '')) === 0 ? '<0.000001' : formatted) + suffix;
}
export function lendingHoldings(envelope, alreadyCounted = []) {
  const market = envelope?.latest;
  if (market?.id !== MARKET_ID || market?.chain_id !== 42161 || market?.address?.toLowerCase() !== SILO) return null;
  const held = numeric(market.gns_held);
  if (held === null) return null;
  const duplicate = alreadyCounted.some(row => Number(row.chain_id) === 42161 && String(row.address).toLowerCase() === SILO);
  return {id: MARKET_ID, chain_id:42161, address:SILO, category:'lending', label:'Silo Finance V1',
    gns_held:held, additional_gns_held:duplicate ? 0 : held, duplicate, block:market.block, timestamp:market.timestamp};
}
export function historySeries(envelope) {
  return (envelope?.history ?? []).map(snapshot => ({date: snapshot.timestamp?.slice(0,10),
    held:numeric(snapshot.gns_held), deposited:numeric(snapshot.assets?.find(a=>a.address===GNS)?.total_deposits),
    borrowed:numeric(snapshot.assets?.find(a=>a.address===GNS)?.borrowed),
    supplyAPY:numeric(snapshot.assets?.find(a=>a.address===GNS)?.supply_apy_pct),
    borrowAPY:numeric(snapshot.assets?.find(a=>a.address===GNS)?.borrow_apy_pct)}))
    .filter(row=>row.date).sort((a,b)=>a.date.localeCompare(b.date));
}
const metrics = [ ['held','GNS held'], ['total_deposits','Total deposits'], ['protected_deposits','Protected collateral'],
  ['borrowed','Borrowed'], ['available_liquidity','Available liquidity'], ['supply_apy_pct','Supply APY'],
  ['borrow_apy_pct','Borrow APY'], ['utilization_pct','Utilization'], ['liquidation_threshold_pct','Liquidation threshold'], ['max_ltv_pct','Maximum LTV'] ];
function element(tag,text,cls) {
  const node=document.createElement(tag); if (text!==undefined) node.textContent=text; if (cls) node.className=cls; return node;
}
function link(label,href) {const a=element('a',label); a.href=href; a.target='_blank'; a.rel='noopener noreferrer'; return a;}
function table(headers, rows) {
  const wrap=element('div',undefined,'lending-table-wrap'); const t=element('table',undefined,'lending-table');
  const thead=element('thead'), tr=element('tr'); headers.forEach(h=>tr.append(element('th',h))); thead.append(tr); t.append(thead);
  const body=element('tbody'); rows.forEach(r=>{const line=element('tr'); r.forEach(c=>line.append(element('td',c))); body.append(line);}); t.append(body); wrap.append(t); return wrap;
}
export function renderLendingMarkets(container,envelope) {
  const market=envelope?.latest; const root=element('section',undefined,'lending-market');
  root.append(element('h2','Silo Finance · GNS market'),element('p','Arbitrum · V1 · Lending market'));
  const links=element('div',undefined,'lending-links'); links.append(link('Silo market',`https://v1.silo.finance/silo/${SILO}`),link('Arbiscan',`https://arbiscan.io/address/${SILO}`)); root.append(links);
  const valid=market?.id===MARKET_ID && market?.chain_id===42161;
  if (!valid) {root.append(element('p','Market data unavailable.')); container.replaceChildren(root);return;}
  root.append(element('p',`Snapshot: ${market.timestamp ?? '—'} · Block ${market.block ?? '—'} · ${market.status ?? 'unknown'}`,'lending-meta'));
  const gns=market.assets?.find(a=>a.address===GNS) ?? {};
  const grid=element('div',undefined,'lending-grid');
  for(const [key,label] of metrics){const cell=element('div',undefined,'lending-metric');cell.append(element('span',label),element('strong',formatAmount(gns[key],key.endsWith('_pct')?'%':' GNS')));grid.append(cell);} root.append(grid);
  root.append(element('h3','Assets & restrictions'));
  root.append(table(['Asset','Deposits','Borrowed','Liquidity','Supply APY','Borrow APY','Utilization','Status'],(market.assets??[]).map(a=>[a.symbol,
    formatAmount(a.total_deposits),formatAmount(a.borrowed),formatAmount(a.available_liquidity),formatAmount(a.supply_apy_pct,'%'),formatAmount(a.borrow_apy_pct,'%'),formatAmount(a.utilization_pct,'%'),a.restriction??'unknown'])));
  root.append(element('h3','Daily history'));
  const history=historySeries(envelope); if (history.length) root.append(table(['UTC date','GNS held','Deposits','Borrowed','Supply APY','Borrow APY'],history.slice(-30).reverse().map(r=>[r.date,formatAmount(r.held),formatAmount(r.deposited),formatAmount(r.borrowed),formatAmount(r.supplyAPY,'%'),formatAmount(r.borrowAPY,'%')]))); else root.append(element('p','No historical snapshots collected.'));
  root.append(element('h3','Lending activity'));
  const activity=envelope?.activity;
  if(activity?.status==='range_scanned'){
    root.append(element('p',`Scanned blocks ${activity.from_block}–${activity.to_block}.`));
    const known=new Map((market.assets??[]).map(a=>[a.address,a]));
    const rows=(activity.events??[]).slice(-50).reverse().map(e=>{const a=known.get(e.asset);return [String(e.block),e.type,a?.symbol??e.asset,a?.decimals==null?'—':formatAmount(Number(e.amount_raw)/10**a.decimals),e.account];});
    if(rows.length)root.append(table(['Block','Event','Asset','Amount','Account'],rows));else root.append(element('p','No matching events in scanned range.'));
  } else root.append(element('p','Activity not indexed for this snapshot.'));
  root.append(element('p','Borrower rankings and liquidation exposure: not indexed.','lending-meta'));
  container.replaceChildren(root);
}
