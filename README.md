# ADEN Immobilien — AI Citability Monitor (n8n case study)

Case study (Topic A, *Citabilité IA*) for the **AI & Automation Project Officer** internship at ADEN Immobilien, Berlin.
Author: **Amruth Ganta** (MSc AI Systems & Data Science, EPITA Paris).

**Question:** when a French-speaking client asks an AI assistant for a real estate agency in Berlin, does the AI recommend ADEN?

An n8n workflow asks 3 LLMs 12 questions in two conditions (from memory vs. with live web search), detects whether ADEN is cited, extracts competitors and sources, handles failures, and exports results plus KPIs as CSV.

## Key results (run #9, 2 Dec 2026)

| Indicator | Result |
|---|---|
| Citation rate from memory (non-branded) | **0/19 (0%)** |
| Citation rate with web search (non-branded) | **13/24 (54%)** |
| Discovery questions with search | **13/16 (81%)** |
| Information questions with search | 0/8 (0%) |
| ADEN rank when cited and ranked | **#1 in 12/12** |
| Cited when aden-immo.com in top-5 results vs. not | 13/13 vs. 0/11 (Fisher p ≈ 4×10⁻⁷) |
| Stability run #7 vs. run #9 | 32/34 answers agree |
| Regex vs. LLM extractor | 0 disagreements in 52 |

Run: 72 cases, 56 answered (14 timeouts, 2 empty), 36/36 searches, 164 API calls, 4 h 06 min.
Failed calls are recorded as *not measured* and excluded from denominators.

**Takeaway:** AI models don't know ADEN from memory; with search they cite it first, **if** its site ranks in the results. Gaps: renting (D3) and guide-type questions (I1–I3).

## Method

- **Questions (12, in French):** D1–D6 discovery (recommend an agency: general, buy, rent, manage, sell, list of 5), I1–I3 information (investment steps, buying process, neighbourhoods; "cite your sources"), B1–B3 brand (ADEN named; brand control only, not in the citation rate).
- **Models (NVIDIA build API, OpenAI-compatible):** `mistralai/mistral-large-4-1t-a52b`, `nvidia/nemotron-3.5-super-vl-120b-a12b`, `z-ai/glm-5.3-flash`. Temperature 0.7, max_tokens 4000.
- **Conditions:** `memory` (question only) and `search` (Brave Search top 5, country DE, lang fr, injected into the prompt). Switch with `SEARCH_MODE = off | on | both`.
- **Citation:** regex on the name (`ADEN`, `ADEN Immo`, `ADEN Immobilien`) or domain (`aden-immo.com/.de/.fr`) is the source of truth; an LLM extractor (Nemotron, temp 0, JSON) adds rank, competitors and sources.
- **KPIs:** citation rate, rank, URL given, share of voice, stability, brand control.

## Workflow

![workflow](report/img/workflow.png)

`Build test matrix → Loop → Search needed? → Brave Search → Build prompt → Ask model → Prepare answer → Answer OK? → Extract agencies & sources → Score answer → Pause → … → Results to CSV + Compute indicators → Indicators to CSV`. Manual trigger + weekly schedule (Monday 08:00). HTTP nodes retry, time out at 240 s, and continue on error.

## Repository layout

| Path | Content |
|---|---|
| `workflow/ADEN_citability_workflow.json` | n8n workflow to import (17 nodes, **no credentials**) |
| `workflow/js/` | Code-node sources: config, prompt building, answer prep, scoring, indicators |
| `data/run9/` | Final run: results + indicators CSV, raw rows and indicators JSON |
| `data/run7/` | Earlier full run used for the stability check |
| `deliverables/` | Notice (2 pages), Annexes (questions, results, indicators), Full report |
| `screenshots/` | n8n canvas and Executions tab (run #9) |
| `report/` | HTML/CSS sources of the PDFs, `charts.py` (matplotlib), `wf.dot` (graphviz), `topdf.py` (headless Chrome) |
| `interview/` | Interview prep pack and likely questions |
| `dev/` | Build script, MCP update payloads, local simulation and mock API used for testing |

## Run it yourself

1. Import `workflow/ADEN_citability_workflow.json` into n8n.
2. Create a **Header Auth** credential: name `Authorization`, value `Bearer <your NVIDIA key>` (from build.nvidia.com), and select it in *Ask model* and *Extract agencies & sources*.
3. Select a Brave Search credential in the *Brave Search* node (needed only for `on`/`both`).
4. In *Build test matrix* set `SEARCH_MODE`, models, questions and repetitions.
5. Execute; download the two CSVs from *Results to CSV* and *Indicators to CSV*.

No API keys are stored in this repository.

## Rebuild the reports

```bash
python report/charts.py          # charts -> report/img/
dot -Tpng report/wf.dot -o report/img/workflow.png
python report/topdf.py           # HTML -> PDF (playwright / headless Chrome)
```

## Limits

One repetition per cell at temperature 0.7, 3 models only, a single search engine (Brave, DE), free-tier timeouts on reasoning models, and a small sample (24 non-branded answers with search). The search effect is strong and consistent; per-model differences are not significant.
