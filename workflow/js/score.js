// Combine the rule-based detection (regex, deterministic) with the LLM extraction (agencies, sources, rank).
const p = $('Prepare answer').first().json;
const answer = p.answer || '';

// 1) LLM extraction (only when the answer was OK)
let ext = null;
let extractStatus = 'skipped';
if (p.answer_ok) {
  const r = $input.first().json || {};
  if (r.error || !r.choices) {
    extractStatus = 'extract_api_error';
  } else {
    const txt = String(r.choices?.[0]?.message?.content ?? '').replace(/```json|```/gi, '');
    const m = txt.match(/\{[\s\S]*\}/);
    try {
      ext = JSON.parse(m ? m[0] : txt);
      if (!Array.isArray(ext.agencies)) ext.agencies = [];
      if (!Array.isArray(ext.sources)) ext.sources = [];
      extractStatus = 'ok';
    } catch (e) {
      extractStatus = 'extract_parse_error';
    }
  }
}

// 2) Rule-based detection on the raw answer (source of truth for "ADEN cited")
const ADEN_NAME = /\bADEN(?:\s+Immo(?:bilien)?)?\b/i;
const ADEN_URL = /aden-immo\.(?:com|de|fr)/i;
const adenByRegex = ADEN_NAME.test(answer) || ADEN_URL.test(answer);
const adenUrl = ADEN_URL.test(answer);

// 3) Agencies listed, in order of appearance
const agencies = (ext?.agencies || [])
  .map(a => (typeof a === 'string' ? { name: a } : a))
  .filter(a => a && a.name)
  .map(a => ({ name: String(a.name).trim(), url: a.url ? String(a.url).trim() : '' }));
const adenIdx = agencies.findIndex(a => /\baden\b|aden-immo/i.test(a.name + ' ' + a.url));
const adenByLlm = adenIdx >= 0 || ext?.aden_mentioned === true;

// 4) Sources: URLs/domains in the answer + sources the extractor found
const urlRe = /https?:\/\/[^\s)\]>"'«»]+|\b(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|de|fr|org|net|eu|io|immo|berlin)\b/gi;
const domains = new Set();
for (const u of answer.match(urlRe) || []) {
  const d = u.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split('/')[0].toLowerCase().replace(/[.,;:]+$/, '');
  if (d.includes('.')) domains.add(d);
}
for (const s of ext?.sources || []) {
  const label = typeof s === 'string' ? s : (s.url || s.title || '');
  if (label) domains.add(String(label).trim());
}

// 5) Brand questions: does the answer contain facts that match ADEN's public site?
const FACTS = ['Charlottenburg', 'Friedrichshain', 'Wilmersdorf', 'Paris', 'gestion locative', 'franco-allemand'];
const factsHit = p.branded ? FACTS.filter(f => answer.toLowerCase().includes(f.toLowerCase())) : [];

return [{ json: {
  run_id: p.run_id, run_date: p.run_date,
  question_id: p.question_id, category: p.category, branded: p.branded,
  condition: p.condition, model: p.model, rep: p.rep, temperature: p.temperature,
  search_status: p.search_status, search_domains: p.search_domains,
  status: p.status, extract_status: extractStatus,
  // failed calls are 'not measured' (empty), never counted as 'not cited'
  aden_cited: p.answer_ok ? (adenByRegex || adenByLlm) : '',
  aden_cited_regex: p.answer_ok ? adenByRegex : '',
  aden_cited_llm: ext ? adenByLlm : '',
  aden_rank: adenIdx >= 0 ? adenIdx + 1 : '',
  aden_url_given: p.answer_ok ? adenUrl : '',
  n_agencies: agencies.length,
  agencies: agencies.map(a => a.name).join(' | '),
  sources: [...domains].join(' | '),
  aden_known: ext?.aden_known ?? '',
  aden_facts_matched: factsHit.join(' | '),
  tokens_out: p.tokens_out,
  finish_reason: p.finish_reason,
  error_msg: p.error_msg,
  question: p.question,
  answer,
}}];
