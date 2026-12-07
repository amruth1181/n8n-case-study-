import json, uuid, pathlib

JS = pathlib.Path(__file__).parent / "js"
js = lambda n: (JS / n).read_text()

NVIDIA_URL = "https://integrate.api.nvidia.com/v1/chat/completions"
EXTRACT_MODEL = "meta/llama-3.3-70b-instruct"

EXTRACT_PROMPT = (
    "You are an information extractor. Read the real-estate answer given by an AI assistant and return ONLY a JSON object, "
    "no comments, with this exact shape:\n"
    '{"agencies":[{"name":"...","url":"... or empty"}],"sources":[{"title":"...","url":"... or empty"}],'
    '"aden_mentioned":true|false,"aden_known":"yes"|"no"|"n/a"}\n'
    "Rules: agencies = real-estate agencies, brokers or property managers named in the answer, in order of first appearance "
    "(not portals like ImmoScout24, not banks, not notaries). sources = websites, organisations, articles or portals cited as "
    "references or places to look. aden_mentioned = true if the agency ADEN / ADEN Immobilien / ADEN Immo / aden-immo.com is named. "
    "aden_known = 'yes' if the answer gives concrete information about ADEN Immobilien, 'no' if it says it has no information about it, "
    "'n/a' if ADEN is not discussed. Do not invent anything that is not in the answer."
)

HDR_AUTH = {"authentication": "genericCredentialType", "genericAuthType": "httpHeaderAuth"}
RETRY = {"retryOnFail": True, "maxTries": 3, "waitBetweenTries": 5000, "onError": "continueRegularOutput"}

def node(name, type_, version, pos, params, **extra):
    n = {"parameters": params, "id": str(uuid.uuid4()), "name": name, "type": type_,
         "typeVersion": version, "position": pos}
    n.update(extra)
    return n

nodes = [
    node("Run manually", "n8n-nodes-base.manualTrigger", 1, [0, 0], {}),
    node("Every Monday 08:00", "n8n-nodes-base.scheduleTrigger", 1.2, [0, 200],
         {"rule": {"interval": [{"field": "weeks", "triggerAtDay": [1], "triggerAtHour": 8}]}}),
    node("Build test matrix", "n8n-nodes-base.code", 2, [240, 100], {"jsCode": js("config.js")}),
    node("Loop Over Items", "n8n-nodes-base.splitInBatches", 3, [480, 100], {"options": {}}),
    node("Ask model", "n8n-nodes-base.httpRequest", 4.2, [720, 200], {
        "method": "POST", "url": NVIDIA_URL, **HDR_AUTH,
        "sendBody": True, "specifyBody": "json",
        "jsonBody": "={{ JSON.stringify({ model: $json.model, messages: [{ role: 'user', content: $json.question }], "
                    "temperature: $json.temperature, max_tokens: 1200 }) }}",
        "options": {"timeout": 120000},
    }, **RETRY),
    node("Prepare answer", "n8n-nodes-base.code", 2, [940, 200], {"jsCode": js("prepare.js")}),
    node("Answer OK?", "n8n-nodes-base.if", 2.2, [1160, 200], {
        "conditions": {
            "options": {"caseSensitive": True, "leftValue": "", "typeValidation": "loose", "version": 2},
            "conditions": [{"id": str(uuid.uuid4()), "leftValue": "={{ $json.answer_ok }}", "rightValue": "",
                            "operator": {"type": "boolean", "operation": "true", "singleValue": True}}],
            "combinator": "and"},
        "looseTypeValidation": True, "options": {}}),
    node("Extract agencies & sources", "n8n-nodes-base.httpRequest", 4.2, [1380, 120], {
        "method": "POST", "url": NVIDIA_URL, **HDR_AUTH,
        "sendBody": True, "specifyBody": "json",
        "jsonBody": "={{ JSON.stringify({ model: '" + EXTRACT_MODEL + "', temperature: 0, max_tokens: 900, messages: ["
                    "{ role: 'system', content: " + json.dumps(EXTRACT_PROMPT) + " }, "
                    "{ role: 'user', content: 'QUESTION: ' + $json.question + '\\n\\nANSWER:\\n' + $json.answer }] }) }}",
        "options": {"timeout": 120000},
    }, **RETRY),
    node("Score answer", "n8n-nodes-base.code", 2, [1600, 200], {"jsCode": js("score.js")}),
    node("Pause (rate limit)", "n8n-nodes-base.wait", 1.1, [1820, 200], {"amount": 2},
         webhookId=str(uuid.uuid4())),
    node("Results to CSV", "n8n-nodes-base.convertToFile", 1.1, [720, -120],
         {"operation": "csv", "options": {"fileName": "={{ 'aden_citability_results_' + $now.toFormat('yyyy-MM-dd_HHmm') + '.csv' }}"}}),
    node("Compute indicators", "n8n-nodes-base.code", 2, [720, -300], {"jsCode": js("indicators.js")}),
    node("Indicators to CSV", "n8n-nodes-base.convertToFile", 1.1, [940, -300],
         {"operation": "csv", "options": {"fileName": "={{ 'aden_citability_indicators_' + $now.toFormat('yyyy-MM-dd_HHmm') + '.csv' }}"}}),
    node("Note", "n8n-nodes-base.stickyNote", 1, [-60, -420], {
        "width": 620, "height": 260,
        "content": "## ADEN citability monitor\n"
                   "1. Create a **Header Auth** credential: name `Authorization`, value `Bearer <your nvapi- key>` "
                   "(free key at build.nvidia.com) and select it in **Ask model** and **Extract agencies & sources**.\n"
                   "2. Edit models / questions / repetitions in **Build test matrix**.\n"
                   "3. Click *Execute workflow*. One full run = 72 answer calls + up to 72 extraction calls (~10 min).\n"
                   "4. Download the two CSV files from the last nodes (results + indicators).\n"
                   "Failed calls are retried 3x, then kept as rows with status `api_error` / `empty_answer` / `unexpected_response`."}),
]

c = lambda target, idx=0: {"node": target, "type": "main", "index": idx}
connections = {
    "Run manually": {"main": [[c("Build test matrix")]]},
    "Every Monday 08:00": {"main": [[c("Build test matrix")]]},
    "Build test matrix": {"main": [[c("Loop Over Items")]]},
    "Loop Over Items": {"main": [[c("Results to CSV"), c("Compute indicators")], [c("Ask model")]]},
    "Ask model": {"main": [[c("Prepare answer")]]},
    "Prepare answer": {"main": [[c("Answer OK?")]]},
    "Answer OK?": {"main": [[c("Extract agencies & sources")], [c("Score answer")]]},
    "Extract agencies & sources": {"main": [[c("Score answer")]]},
    "Score answer": {"main": [[c("Pause (rate limit)")]]},
    "Pause (rate limit)": {"main": [[c("Loop Over Items")]]},
    "Compute indicators": {"main": [[c("Indicators to CSV")]]},
}

wf = {"name": "ADEN – AI citability monitor", "nodes": nodes, "connections": connections,
      "active": False, "settings": {"executionOrder": "v1", "saveManualExecutions": True},
      "pinData": {}, "meta": {"templateCredsSetupCompleted": False}, "tags": []}

out = pathlib.Path(__file__).parent / "ADEN_citability_workflow.json"
out.write_text(json.dumps(wf, indent=2, ensure_ascii=False))
print("wrote", out, len(nodes), "nodes")
