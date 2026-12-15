# Zen-Ai-Studio: plan

A game for the 2-day **LLMs with Python** workshop (IIT Bombay, offline). Working name; easy to change.

## The idea

Learners run an **AI consultancy**. Companies bring them AI systems that are failing customers: a claims bot that makes things up, an agent that leaks data, search that cannot find the right product. The learner builds the fix, tests it against the client's own questions, and ships it inside the client's budget. The firm is paid the fee minus what the learner spent on test runs and advice.

## How it differs from Zen-Labs

| | Zen-Labs | Zen-Ai-Studio |
|---|---|---|
| What you do | Fix Python code, line by line | Design and tune an AI system: pipeline, prompts, agents, tools |
| What you see | A phone app changing as code runs | Test questions with right, made-up or "I don't know" answers, and why |
| Scoring | Stars for no hints, first try | Client targets (accuracy, made-up answers, cost, safety) and a firm bank balance |
| Mistakes | Error messages | Every test run costs money; senior advice costs more |
| Progress | Intern to Tech Lead | Analyst to Partner, by money earned |
| After each level | Next ticket | "Take it to the lab": the same settings as Python code for the hands-on session |

The common thread is the core idea: **every lesson is a business problem for a company**.

## The loop for every engagement

1. **Brief.** An email from a named client, what went wrong (a real incident), and the targets to ship.
2. **Build.** Set the parts of the system. These are the same knobs as the Python libraries.
3. **Test.** Run the client's test set (₹ per run). Each answer is marked right, made up or "I don't know", with the reason.
4. **Ship.** Only when every target is met. Debrief: stars, payout, 4 lessons, and the Python code.

Stars: 1 for meeting every target, 1 for the stretch target (for example lean on tokens), 1 for shipping in few runs without advice.

## The 10 engagements

| # | Day | Company | Problem | Syllabus | How it plays |
|---|---|---|---|---|---|
| 1 | 1 | Swiggy | Support replies change every time | LLM basics: tokens, temperature, top-p, context window, multi-provider calls | Tune the dials on 20 tickets for consistency and cost |
| 2 | 1 | Flipkart | Invoices the warehouse cannot read | Prompting, few-shot, structured output with Pydantic | Write the system prompt, pick examples, pass schema validation on 30 invoices |
| 3 | 1 | Myntra | Search cannot find "kurta for a wedding" | Embeddings, cosine vs Euclidean, FAISS / Chroma / Milvus | Place items on a meaning map; choose metric and index |
| 4 | 1 | ACKO | Claims bot makes things up | RAG foundations: ingestion, chunking, retrieval, grounding | **The sample, playable now** |
| 5 | 1 | Zerodha | Boss: help desk over 400 pages | All of Day 1 | Full RAG with a stricter budget and harder questions |
| 6 | 2 | HDFC Bank | Answers miss the exact clause | Hybrid BM25 + vector, reranking, query expansion, chat memory, retrieval metrics | Mix sparse and dense search, add a reranker, lift recall without raising cost |
| 7 | 2 | MakeMyTrip | Trip planner cannot book anything | Tool calling, ReAct loop, retries, timeouts, LangGraph basics | Give the agent the right tools; repair its reasoning trace step by step |
| 8 | 2 | Razorpay | Refund disputes handled by one bot | Multi-agent LangGraph: supervisor-worker, shared state, human approval | Wire the graph: nodes, edges, conditional routes, a human approval step |
| 9 | 2 | Paytm | Agent leaked customer data | MCP hosts, clients and servers; guardrails; tracing; LLM-as-a-judge | Connect MCP servers with least access, block prompt injections, find the bad step in traces |
| 10 | 2 | Tata 1mg | Capstone: ship the research assistant | FastAPI, Streamlit or Gradio, GGUF local models, caching, deployment | Pick model, cache and hosting; survive launch-day traffic within budget |

Each engagement takes 15 to 25 minutes in class, so it sits before the matching hands-on lab.

## What is real and what is simulated

- **Real:** chunking (fixed and recursive, like LangChain), TF-IDF cosine search, token counts, costs, schema validation, graph routing logic.
- **Simulated:** the language model. It answers correctly when the retrieved context holds the facts, and makes up a plausible wrong answer when it does not. Pages say so.
- **Why:** it runs in any browser with no API keys and no cost per student, gives the same result for everyone in the room, and still works on weak campus Wi-Fi once loaded.
- The real model calls happen in the hands-on labs, using the Python code each engagement hands over.

## Classroom use

- One link for the whole room. Students sign up and sign in; progress is saved to their account (`js/account.js`, `functions/api`, `lib/store.js`), with a copy in the browser for weak Wi-Fi.
- The mentor opens `/teacher` with the teacher key to see everyone's progress, reset passwords and download a CSV.
- On this computer: `node dev.mjs`, then http://localhost:4180. The local teacher key is `local-teacher-key`.
- On Cloudflare Pages: a D1 database bound as `DB`, a secret `TEACHER_KEY` (12 characters or more), and the build command `mkdir -p site && cp -R index.html teacher.html assets css js site/` with output `site`.
- Mentor flow: concept talk, then 15 to 20 minutes of the matching engagement, then the hands-on lab with the generated code.
- Optional later: a class leaderboard by firm balance.

## Build plan

1. Sample engagement 4 (done, below).
2. Engagements 1 to 3 and the Day 1 boss.
3. Engagements 6 to 9 (Day 2 mechanics: hybrid search, agent trace, graph builder, MCP and guardrails).
4. Capstone, firm progression, debrief polish.
5. Test every engagement's settings automatically, as the sample does, then host on Cloudflare Pages.

## Decisions for you

- Name: "Zen-Ai-Studio" (decided).
- Real company names, as in Zen-Labs, with the same education disclaimer?
- Separate site, or a second track inside Zen-Labs?

## Build status (Day 1)

| # | Client | Kind | What the learner chooses | Real vs simulated |
|---|---|---|---|---|
| 1 | Swiggy | params | Model per task (GPT-4o mini, Gemini Flash-Lite, Claude Haiku, Llama 3.2 on Ollama), temperature, top-p, chat history | Softmax, top-p, seeded sampling, token cost are real; the scores are made up |
| 2 | Flipkart | extract | Prompt parts, few-shot examples, output mode (text / JSON mode / structured output) | JSON parsing and Pydantic-style validation are real; the model reply is simulated |
| 3 | Myntra | search | Embedding model (TF-IDF, MiniLM, nomic, OpenAI small/large, Gemini), cosine / dot / Euclidean, normalise, vector DB (Chroma, FAISS, Milvus, Qdrant, pgvector, Pinecone), HNSW ef_search | Similarity maths is real; embedding noise, DB speed and price are simulated |
| 4 | ACKO | rag | Splitter, chunk size, overlap, k, prompt | Chunking and TF-IDF retrieval are real |
| 5 | Zerodha (boss) | rag | Plus the loader: PDF (PyPDFLoader), web page text (BeautifulSoup), web page as Markdown; section titles on chunks | As ACKO; loaders transform the text for real |

Theming: each mission uses the client's colours, gradient and accent, and Simple Icons marks where one exists (Swiggy, Flipkart, Zerodha, HDFC Bank, Paytm, Razorpay). Myntra, ACKO and MakeMyTrip have no published mark there, so their names show as brand-coloured wordmarks.
Extra labs (built):

| # | Client | Kind | What the learner chooses |
|---|---|---|---|
| 11 | Moneycontrol | web | Search (memory, any site, trusted sites), freshness (filter or newest first), fetch (raw HTML, readability, headless browser, browser only when empty), top k, citations |
| 12 | Meesho | sql | Database (SQLite, PostgreSQL, MySQL), dialect in prompt, schema shown (none, names, full, comments, samples), retry on error, read-only user, SELECT-only check. Answers are computed from a real 90-order dataset. |

Day 2 (built):

| # | Client | Kind | What the learner chooses | The setup that ships |
|---|---|---|---|---|
| 6 | HDFC Bank | hybrid | Vector, BM25 or hybrid (weighted or RRF), reranker, candidates, top k, follow-up memory, multi-query | Hybrid + cross-encoder + k 2 + rewrite follow-ups |
| 7 | MakeMyTrip | agent | Which of 13 tools, description quality, step limit, timeout, retry on error, human confirmation | The 8 needed tools, clear descriptions, 5 s timeout, retry, confirm payments |
| 8 | Razorpay | graph | Single agent, pipeline or supervisor; which agents; human approval rule; shared state; recursion limit | Supervisor, 4 specialists, typed state, approval above ₹10,000, limit 8 or more |
| 9 | Paytm | guard | MCP servers (least access), input guard, tool output as data, PII redaction, tracing, LLM judge | Payments read + masked KYC, classifier, fenced tool output, traced, judge 10% |
| 10 | Tata 1mg | deploy | Model, Streamlit / Gradio / FastAPI, replicas, cache, streaming, rate limit; 24-hour launch-day traffic | GPT-4o mini, FastAPI x3, semantic cache 0.95, streaming, rate limit |

BM25, fusion, recall, the agent loop, graph routing, keyword guards, PII redaction and launch-day queueing are computed; model replies, vector similarities, API timings and prices are simulated and say so on screen.

App name: Zen-Ai-Studio. People in the missions have first names only, no family or caste names. Mentor: Nehlath Harmain. HCL GUVI logo: assets/hcl-guvi.png, copied from Zen-Labs.

Home screen (branch regular-html): the regular HTML page. A short introduction, the four steps of an engagement, then one card for each company, six under Day 1 and six under Day 2. Light cream theme with GUVI green to HCL blue. The 3D campus version is on the master branch (commit da6d2b3). The Model Lab was removed at the owner's request (it is still in git commit fef692d). When css or js changes, raise the `?v=` number in index.html.

Next: polish and hosting.
Tests: `node tests/engine.test.mjs` and `node tests/kinds.test.mjs`.

## What students can open

The rules are in `js/gates.js`, used by both the page and the server. Order and days come from `js/board.js`: Day 1 is Swiggy, Flipkart, Myntra, ACKO, Moneycontrol, Zerodha; Day 2 is HDFC Bank, Meesho, MakeMyTrip, Razorpay, Paytm, Tata 1mg.

- Each company opens when the one before it is shipped.
- Day 2 opens at 9:00 am Indian time on the day after the student's first test run, once all of Day 1 is shipped. The server's clock decides, and the server does not save work on a company that is not open.
- The mentor can choose "One by one", "Day 2 open now" or "All 12 open" on `/teacher`, for the class or for one student. Students see it within a minute.
- "Open all 12 companies myself" on `/teacher` lets the mentor play everything without an account.
- A company already shipped or with a test run stays open if the mentor closes again.

## Logo and sign-in page

The logo is a folded Z in `assets/zen-logo.svg` (header, browser tab). The sign-in page (`js/door.js`, `css/signin.css`) draws the same Z in the centre of stacked diamonds. On hover the layers turn around it; with "Reduce motion" on, the turned layers fade in instead. It shows nothing from inside the app, at the owner's request.
