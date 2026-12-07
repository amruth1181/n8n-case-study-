// Indicators for one run, computed separately for each condition (memory / search).
// Only successful calls are counted; failures are reported separately, never as "not cited".
const rows = $input.all().map(i => i.json);
const runId = rows[0]?.run_id ?? '';
const out = [];
const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : '');
const add = (condition, scope, key, metric, value, n) =>
  out.push({ json: { run_id: runId, condition, scope, key, metric, value, n } });
const models = [...new Set(rows.map(r => r.model))];

for (const cond of [...new Set(rows.map(r => r.condition))]) {
  const all = rows.filter(r => r.condition === cond);
  // In the search condition, a row only counts if the web search itself worked
  const ok = all.filter(r => r.status === 'ok' && (cond !== 'search' || r.search_status === 'ok'));
  const unbranded = ok.filter(r => !r.branded);
  const branded = ok.filter(r => r.branded);

  // Run health
  add(cond, 'run', 'all', 'answers_planned', all.length, all.length);
  add(cond, 'run', 'all', 'answers_ok', ok.length, all.length);
  add(cond, 'run', 'all', 'answers_failed', all.filter(r => r.status !== 'ok').length, all.length);
  if (cond === 'search') add(cond, 'run', 'all', 'searches_failed_or_empty', all.filter(r => r.search_status !== 'ok').length, all.length);
  add(cond, 'run', 'all', 'extractions_failed', ok.filter(r => r.extract_status !== 'ok').length, ok.length);
  add(cond, 'run', 'all', 'regex_vs_llm_disagreements',
      ok.filter(r => r.extract_status === 'ok' && r.aden_cited_regex !== r.aden_cited_llm).length, ok.length);

  // Main KPI: citation rate on unbranded questions
  const citeRate = set => pct(set.filter(r => r.aden_cited === true).length, set.length);
  add(cond, 'kpi', 'all', 'citation_rate_unbranded_%', citeRate(unbranded), unbranded.length);
  for (const m of models) {
    const s = unbranded.filter(r => r.model === m);
    add(cond, 'kpi', m, 'citation_rate_unbranded_%', citeRate(s), s.length);
  }
  for (const c of ['discovery', 'information']) {
    const s = unbranded.filter(r => r.category === c);
    add(cond, 'kpi', c, 'citation_rate_unbranded_%', citeRate(s), s.length);
  }

  // Quality of the citation
  const cited = unbranded.filter(r => r.aden_cited === true);
  const ranks = cited.map(r => Number(r.aden_rank)).filter(Boolean);
  add(cond, 'kpi', 'all', 'mean_rank_when_cited',
      ranks.length ? Math.round(10 * ranks.reduce((a, b) => a + b, 0) / ranks.length) / 10 : 'not measured (never cited)', ranks.length);
  add(cond, 'kpi', 'all', 'url_given_when_cited_%', pct(cited.filter(r => r.aden_url_given === true).length, cited.length), cited.length);

  // Search condition: does aden-immo.com show up in the web results the model was given?
  if (cond === 'search') {
    const s = all.filter(r => r.search_status === 'ok' && !r.branded);
    add(cond, 'kpi', 'all', 'aden_site_in_top5_search_results_%',
        pct(s.filter(r => /aden-immo\./i.test(r.search_domains || '')).length, s.length), s.length);
  }

  // Share of voice among agencies named in discovery answers
  const counts = {};
  for (const r of unbranded.filter(r => r.category === 'discovery'))
    for (const a of String(r.agencies || '').split(' | ').filter(Boolean)) counts[a.trim()] = (counts[a.trim()] || 0) + 1;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const adenCount = Object.entries(counts).filter(([k]) => /\baden\b/i.test(k)).reduce((a, [, v]) => a + v, 0);
  add(cond, 'kpi', 'all', 'aden_share_of_voice_%', pct(adenCount, total), total);
  Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 10)
    .forEach(([name, n], i) => add(cond, 'competitors', `#${i + 1}`, name, n, total));

  // Stability: same question + model, do both repetitions agree on "ADEN cited"?
  const groups = {};
  for (const r of unbranded) (groups[r.question_id + '|' + r.model] ??= []).push(r.aden_cited);
  const pairs = Object.values(groups).filter(g => g.length > 1);
  add(cond, 'kpi', 'all', 'repetition_agreement_%', pct(pairs.filter(g => g.every(v => v === g[0])).length, pairs.length), pairs.length);

  // Brand control: does the model know ADEN?
  for (const m of models) {
    const s = branded.filter(r => r.model === m);
    add(cond, 'brand', m, 'claims_to_know_aden_%', pct(s.filter(r => r.aden_known === 'yes').length, s.length), s.length);
    add(cond, 'brand', m, 'answers_with_public_facts_%', pct(s.filter(r => r.aden_facts_matched).length, s.length), s.length);
  }
}
return out;
