const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#sources'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run('data={aggregates:{},chains:[]}');assert.match(run('recoveryWorkerPanel()'),/No worker report/);
const names=['hourly','revenue','revenue_enrichment','vault_boundaries','history','dex_liquidity','dex_swaps','withdrawals','nft_identity','nft_claims','vault_flows','vault_investment','publication'];
const rows=names.map((worker,i)=>({worker,reference_interval_hours:i===0?1:i===1?2:i===12?null:4,reference_attempts_24h:i===0?24:i===1?12:i===12?null:6,attempts_24h:i===0?2:0,outcomes_24h:{success:i===0?1:0,failed:0,skipped_lock:0,unfinished:i===0?1:0},latest_status:i===0?'unfinished':'not_observed',cadence:i===0?'recent_attempt':'not_observed',latest_started_at:i===0?'2026-12-10T12:00:00Z':null,last_success_at:i===0?'2026-12-10T11:02:00Z':null,last_success_age_seconds:i===0?3600:null}));
ctx.report={schema:1,observed_at:'2026-12-10T12:02:00Z',directory_status:'available',unreadable_journals:0,omitted_journals:0,workers:rows};
let html=run('data.aggregates.recovery_health=report;recoveryWorkerPanel()');assert.match(html,/2 \/ 96/);assert.match(html,/Unfinished/);assert.match(html,/Not observed/);assert.match(html,/not the installed crontab/);assert.match(html,/Successful attempts do not establish recovered blocks/);assert.match(html,/Hourly collection/);
assert.match(run('sourceView="monitoring";sources()'),/Recovery workers/);assert.match(run('sourceView="collection";sources()'),/sources\/monitoring/);assert.ok(run(`viewState("sources")[1].includes("monitoring")`));
ctx.report.directory_status='unavailable';html=run('recoveryWorkerPanel()');assert.match(html,/Incomplete journal evidence/);assert.doesNotMatch(html,/2 \/ 96/);
ctx.report.directory_status='available';rows[0].outcomes_24h.failed=10;assert.doesNotMatch(run('recoveryWorkerPanel()'),/2 \/ 96/);rows[0].outcomes_24h.failed=0;
ctx.report.unreadable_journals=2;assert.match(run('recoveryWorkerPanel()'),/Incomplete journal evidence/);
console.log('Recovery worker report: missing, unfinished, incomplete and inconsistent observations passed.');

ctx.report.unreadable_journals=0;ctx.report.workers=[...rows,...["development_fees","cex_depth_samples","delisting_rpc_recovery","delisting_dex_baseline","dex_fees","capital_migration","financial_refresh","settlement_events"].map(worker=>({...rows[12],worker,reference_attempts_24h:null}))];assert.match(run("recoveryWorkerPanel()"),/CEX depth samples/);assert.match(run("recoveryWorkerPanel()"),/2 \/ 96/);ctx.report.workers.push(ctx.report.workers[0]);assert.match(run("recoveryWorkerPanel()"),/Incomplete journal evidence/);ctx.report.workers.pop();

assert.match(run(`workerScanProgressPanel([{worker:"dex_liquidity",scan_progress:{status:"coverage_observed",rows:[{chain:"base",unit:"pool_blocks",windows:{"7d":{covered:5,requested:10}}}]}}],{dex_liquidity:"DEX liquidity"})`),/50/);

ctx.report.workers[0].unfinished_over_reference_budget=true;assert.match(run("recoveryWorkerPanel()"),/Over reference budget/);ctx.report.workers[0].scheduling={finished_7d:3,success_samples_7d:0,skipped_lock_7d:3,failed_7d:0,consecutive_lock_skips:3,signals:["review_consecutive_lock_skips"]};assert.match(run("recoveryWorkerPanel()"),/Review consecutive lock skips/);

assert.match(run(`migrationReconciliationPanel({market_availability:[{venue:"Binance",pair:"GNS/USDT",status:"unavailable"}]})`),/Market-wide replacement percentage unavailable/);

assert.match(run(`recoveryChainWorkerPanel({chain_workers:[{worker:"development_fees",chain:"arbitrum",attempts_24h:2,latest_status:"success"}]})`),/Development fees/);assert.doesNotMatch(run(`recoveryChainWorkerPanel({chain_workers:[{worker:"development_fees",chain:"private-host"}]})`),/private-host/);assert.match(run(`recoveryChainWorkerPanel({chain_workers:[{worker:"development_fees",chain:"base"},{worker:"development_fees",chain:"base"}]})`),/No network-specific/);

assert.match(run(`recoveryThroughputPanel({shared_index_throughput:{elapsed_hours:2,rows:[{chain:"base",added_blocks:100,lost_blocks:20,net_blocks_per_hour:999999,remaining_fixed_blocks:0}]}})`),/40/);assert.doesNotMatch(run(`recoveryThroughputPanel({shared_index_throughput:{elapsed_hours:2,rows:[{chain:"base",added_blocks:100,lost_blocks:20,net_blocks_per_hour:999999}]}})`),/999,999/);assert.match(run(`recoveryThroughputPanel({shared_index_throughput:{elapsed_hours:0,rows:[]}})`),/No comparable/);

assert.match(run(`recoveryAdvancementPanel({shared_index_review:{chains:["base"]},shared_index_throughput:{elapsed_hours:2,rows:[{chain:"base",added_blocks:0,remaining_fixed_blocks:3}]}})`),/No advancement in incomplete fixed target/);assert.doesNotMatch(run(`recoveryAdvancementPanel({shared_index_review:{chains:["base"]},shared_index_throughput:{elapsed_hours:2,rows:[{chain:"base",added_blocks:0,remaining_fixed_blocks:0}]}})`),/No advancement in incomplete fixed target/);

assert.match(run(`recoveryDevelopmentPanel({development_fee_review:{rows:[{chain:"polygon",status:"compared",reviewed_blocks:20,requested_blocks:100,net_reviewed_blocks:10}]}})`),/20%|20\.00%/);assert.doesNotMatch(run(`recoveryDevelopmentPanel({development_fee_review:{rows:[{chain:"polygon",status:"observed",reviewed_blocks:120,requested_blocks:100}]}})`),/120%/);

assert.match(run(`independentEarningsReadinessPanel({earnings_coverage:{"7d":{verified_earnings_days:0,provider_revenue_days:7,operator_reviewed_days:7,missing_evidence:["operating costs"]}}})`),/0 \/ 7/);assert.match(run(`independentEarningsReadinessPanel({earnings_coverage:{"7d":{missing_evidence:["operating costs"]}}})`),/operating costs/);

assert.match(run(`claimPriceRecoveryPanel({claim_price_runs:{rows:[{chain:"polygon",status:"completed_observed",completed_at:"2026-12-13T10:00:00Z",attempted:4,stored:2,total_timestamps:10,missing_timestamps:3,time_budget_reached:false}]}})`),/7 \/ 10/);
assert.doesNotMatch(run(`claimPriceRecoveryPanel({claim_price_runs:{rows:[{chain:"polygon",status:"completed_observed",completed_at:"2026-12-13T10:00:00Z",attempted:4,stored:5,total_timestamps:10,missing_timestamps:3,time_budget_reached:false}]}})`),/7 \/ 10/);

assert.equal(run(`migrationSelectedDepth({}, {}, 'buy')`),null);
ctx.mk=(gns,pool)=>({pool_shares:[{band:'2',side:'buy',total_gns:gns,observed:1,expected:1,shares:[{chain:'base',pool:'0x'+pool.repeat(40),gns,share_pct:100}]}]});
assert.equal(run(`migrationSelectedDepth(mk(100,'a'),mk(120,'a'),'buy').delta_gns`),20);
assert.equal(run(`migrationSelectedDepth(mk(100,'a'),mk(120,'b'),'buy')`),null);

ctx.poolReport={status:'compared',before:'2026-12-12T00:00:00Z',after:'2026-12-13T00:00:00Z',before_count:2,after_count:1,added:[],missing:['base/0x'+'a'.repeat(40)]};
assert.match(run('poolUniversePanel(poolReport)'),/Missing/);
assert.match(run('poolUniversePanel(poolReport)'),/0xaaaa/);
ctx.poolReport.after_count=2;assert.match(run('poolUniversePanel(poolReport)'),/No comparable/);
assert.match(run('poolUniversePanel(null)'),/No comparable/);

ctx.poolReport.after_count=1;
assert.match(run('poolUniverseHistoryPanel([poolReport])'),/0xaaaa/);
assert.match(run('poolUniverseHistoryPanel([poolReport,poolReport])'),/Retained pool discovery changes/);
ctx.poolReport.after_count=2;
assert.match(run('poolUniverseHistoryPanel([poolReport])'),/No retained pool discovery changes/);
assert.match(run('poolUniverseHistoryPanel(null)'),/No retained pool discovery changes/);
assert.match(run(`claimPriceRecoveryPanel({claim_price_runs:{rows:[{chain:"polygon",status:"completed_observed",completed_at:"2026-12-13T10:00:00Z",attempted:4,stored:2,total_timestamps:10,missing_timestamps:3,time_budget_reached:false,rejection_counts:{no_quote:1,rate_limited:1}}]}})`),/No quote returned: 1.*Rate limited: 1/);
assert.equal(run(`quoteRejectionSummary({no_quote:2},1)`),'—');
assert.equal(run(`quoteRejectionSummary({private:1},1)`),'—');
assert.match(run(`feePriceRecovery([{name:'arbitrum',price_recovery:{requests:3,retry_deferred:5,budget_deferred:6,unavailable_or_invalid:2,no_quote:2}}])`),/No quote returned: 2/);
assert.match(run(`historicalProviderSummary({defillama:2,coingecko:1},3)`),/DefiLlama: 2.*CoinGecko: 1/);
assert.equal(run(`historicalProviderSummary({coingecko:1,private:2},3)`),'—');
assert.equal(run(`historicalProviderSummary({coingecko:1},2)`),'—');
assert.match(run(`historicalProviderSummary({legacy_cache:5},5,true)`),/Legacy cache: 5/);
assert.match(run(`claimPriceRecoveryPanel({claim_price_runs:{rows:[{chain:'polygon',status:'completed_observed',completed_at:'2026-12-13T10:00:00Z',attempted:4,stored:2,total_timestamps:10,missing_timestamps:3,time_budget_reached:false,provider_requests:{defillama:2,coingecko:2},chart_seeded_keys:12}]}})`),/CoinGecko: 2/);
assert.match(run(`feePriceRecovery([{name:'arbitrum',price_recovery:{requests:3,defillama_requests:2,coingecko_requests:1,chart_seeded_keys:15},price_provider_event_counts:{coingecko:100,legacy_cache:2}}])`),/CoinGecko: 100/);
assert.equal(run(`validHistoricalClaimSource({source:'https://coins.llama.fi'})`),true);
assert.equal(run(`validHistoricalClaimSource({source:'Historical market reference cache (DefiLlama / CoinGecko)',valued_claims:4,price_provider_claim_counts:{coingecko:4}})`),true);
assert.equal(run(`validHistoricalClaimSource({source:'Historical market reference cache (DefiLlama / CoinGecko)',valued_claims:4,price_provider_claim_counts:{coingecko:3}})`),false);
assert.equal(run(`claimOracleSummary({oracle_attempted:1,oracle_stored:1,oracle_rejection_counts:{}})`),'1 / 1');
assert.match(run(`claimOracleSummary({oracle_attempted:1,oracle_stored:0,oracle_rejection_counts:{stale_round:1}})`),/Round older than one hour/);
assert.equal(run(`claimOracleSummary({oracle_attempted:1,oracle_stored:0,oracle_rejection_counts:{private_host:1}})`),'—');
assert.equal(run(`validHistoricalClaimSource({source:'Historical DAI reference cache (market / Chainlink)',valued_claims:4,price_provider_claim_counts:{chainlink_oracle:3,coingecko:1}})`),true);
assert.equal(run(`validHistoricalClaimSource({source:'Historical market reference cache (DefiLlama / CoinGecko)',valued_claims:4,price_provider_claim_counts:{chainlink_oracle:4}})`),false);
assert.match(run(`historicalProviderSummary({chainlink_oracle:4},4,true,true)`),/Chainlink DAI\/USD: 4/);
