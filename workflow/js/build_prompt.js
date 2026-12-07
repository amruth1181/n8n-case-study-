// Builds the prompt sent to the model.
// memory condition: the client's question as is.
// search condition: top web results (Brave) + the question, like a search-enabled assistant.
const base = $('Loop Over Items').first().json;

if (base.condition !== 'search') {
  return [{ json: { ...base, prompt: base.question, search_status: 'n/a', search_domains: '' } }];
}

// Collect results whatever shape the search node returns (one item per result, or one item with web.results)
const results = [];
let searchError = '';
for (const it of $input.all()) {
  const j = it.json || {};
  if (j.error) { searchError = typeof j.error === 'string' ? j.error : (j.error.message || 'search error'); continue; }
  const list = j.web?.results || j.results || (j.url ? [j] : []);
  for (const r of list) if (r && r.url) results.push({ title: r.title || '', url: r.url, snippet: r.description || r.snippet || '' });
}
const top = results.slice(0, 5);
const strip = s => String(s).replace(/<[^>]+>/g, '');
const domains = [...new Set(top.map(r => r.url.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0]))];

if (!top.length) {
  // Search failed or empty: ask without context, flag it so the indicators can exclude it
  return [{ json: { ...base, prompt: base.question, search_status: searchError ? 'search_error' : 'no_results', search_domains: '', error_search: searchError.slice(0, 300) } }];
}

const context = top.map((r, i) => `[${i + 1}] ${strip(r.title)}\n${r.url}\n${strip(r.snippet)}`).join('\n\n');
const prompt =
  `Voici des résultats de recherche web récents. Utilise-les s'ils sont pertinents pour répondre, ` +
  `et cite les sources (URL) que tu utilises.\n\n${context}\n\nQuestion : ${base.question}`;

return [{ json: { ...base, prompt, search_status: 'ok', search_domains: domains.join(' | ') } }];
