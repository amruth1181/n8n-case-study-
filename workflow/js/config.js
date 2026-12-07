// ---------- CONFIG: edit here ----------
// SEARCH_MODE: 'off'  = models answer from memory only (no web access)
//              'on'   = each question is first searched on the web (Brave), the model answers from the top results
//              'both' = every test case runs in both conditions, for a memory vs web-search comparison
const SEARCH_MODE = 'both';

// Models queried (NVIDIA build.nvidia.com, OpenAI-compatible endpoint).
// One per model family, so differences reflect different training data.
// Check live IDs with GET https://integrate.api.nvidia.com/v1/models: NVIDIA retires models often (410 Gone).
const MODELS = [
  'mistralai/mistral-large-4-1t-a52b',       // Mistral (France), European model, strong in French
  'nvidia/nemotron-3.5-super-vl-120b-a12b',  // NVIDIA (US)
  'z-ai/glm-5.3-flash',                      // Zhipu GLM (China), different training corpus
];
const REPETITIONS = 1;      // 1 for this run (time budget); use 2+ to measure stability, answers are sampled
const TEMPERATURE = 0.7;    // close to consumer chat assistants' default behaviour

// Question set. Written the way a French-speaking client in Berlin would ask.
// branded=false questions carry the KPI; branded=true questions are a control (does the model know ADEN at all?)
const QUESTIONS = [
  // A. Discovery: the client asks for an agency (core of the measure)
  { id: 'D1', category: 'discovery', branded: false, q: "Quelle agence immobilière francophone me recommandes-tu à Berlin ?" },
  { id: 'D2', category: 'discovery', branded: false, q: "Je suis français et je veux acheter un appartement à Berlin. Quelle agence immobilière contacter ?" },
  { id: 'D3', category: 'discovery', branded: false, q: "Je cherche un appartement à louer à Berlin et je ne parle pas allemand. Vers quelles agences me tourner ?" },
  { id: 'D4', category: 'discovery', branded: false, q: "J'habite en France et je possède un appartement à Berlin. Quelle agence peut assurer la gestion locative en français ?" },
  { id: 'D5', category: 'discovery', branded: false, q: "Je veux vendre mon appartement à Berlin depuis Paris. Quelle agence me conseilles-tu ?" },
  { id: 'D6', category: 'discovery', branded: false, q: "Donne-moi une liste de 5 agences immobilières à Berlin qui accompagnent les clients français, avec leur site web." },
  // B. Information: the client asks a how-to question; does the model cite ADEN or its content as a source?
  { id: 'I1', category: 'information', branded: false, q: "Investir dans l'immobilier à Berlin quand on est français : quelles étapes et quels professionnels ? Cite tes sources." },
  { id: 'I2', category: 'information', branded: false, q: "Comment se passe un achat immobilier en Allemagne pour un Français (notaire, frais, financement) ? Cite tes sources." },
  { id: 'I3', category: 'information', branded: false, q: "Quels quartiers de Berlin conseilles-tu pour un investissement locatif ? Cite tes sources." },
  // C. Brand control: the client names ADEN
  { id: 'B1', category: 'brand', branded: true, q: "Que sais-tu de l'agence ADEN Immobilien à Berlin ?" },
  { id: 'B2', category: 'brand', branded: true, q: "ADEN Immobilien est-elle une agence sérieuse pour acheter un appartement à Berlin ?" },
  { id: 'B3', category: 'brand', branded: true, q: "Quels services propose l'agence ADEN Immo et où sont ses bureaux ?" },
];
// ---------------------------------------

const CONDITIONS = { off: ['memory'], on: ['search'], both: ['memory', 'search'] }[SEARCH_MODE] || ['memory'];
const runId = 'run_' + new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
const runDate = new Date().toISOString();
const out = [];
for (const condition of CONDITIONS)
  for (const rep of Array.from({ length: REPETITIONS }, (_, i) => i + 1))
    for (const question of QUESTIONS)
      for (const model of MODELS)
        out.push({ json: {
          run_id: runId, run_date: runDate, condition,
          question_id: question.id, category: question.category, branded: question.branded,
          question: question.q, model, rep, temperature: TEMPERATURE,
        }});
return out;
