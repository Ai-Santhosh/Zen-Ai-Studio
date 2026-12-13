# AI Studio: plan

A game for the 2-day **LLMs with Python** workshop (IIT Bombay, offline). Working name; easy to change.

## The idea

Learners run an **AI consultancy**. Companies bring them AI systems that are failing customers: a claims bot that makes things up, an agent that leaks data, search that cannot find the right product. The learner builds the fix, tests it against the client's own questions, and ships it inside the client's budget. The firm is paid the fee minus what the learner spent on test runs and advice.

## How it differs from Zen-Labs

| | Zen-Labs | AI Studio |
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

- One link for the whole room; progress is saved in each browser.
- Mentor flow: concept talk, then 15 to 20 minutes of the matching engagement, then the hands-on lab with the generated code.
- Optional later: class leaderboard by firm balance (same approach as the Zen-Labs teacher dashboard work).

## Build plan

1. Sample engagement 4 (done, below).
2. Engagements 1 to 3 and the Day 1 boss.
3. Engagements 6 to 9 (Day 2 mechanics: hybrid search, agent trace, graph builder, MCP and guardrails).
4. Capstone, firm progression, debrief polish.
5. Test every engagement's settings automatically, as the sample does, then host on Cloudflare Pages.

## Decisions for you

- Name: "AI Studio", or something else?
- Real company names, as in Zen-Labs, with the same education disclaimer?
- Separate site, or a second track inside Zen-Labs?
