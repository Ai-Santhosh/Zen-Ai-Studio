/* The 10 engagements of the 2-day workshop. Only the RAG one is playable in this sample. */
(function (root) {
  root.STUDIO = root.STUDIO || {};
  root.STUDIO.board = [
    { day: 1, n: 1, company: 'Swiggy', colour: '#fc8019', title: 'Support replies that change every time', skill: 'LLM basics: tokens, temperature, top-p, context window', play: 'Tune the dials, then hit the reply-quality and cost targets on 20 real tickets.' },
    { day: 1, n: 2, company: 'Flipkart', colour: '#2874f0', title: 'Invoices the warehouse system cannot read', skill: 'Prompting and structured output with Pydantic', play: 'Write the system prompt and pick few-shot examples until 30 invoices pass schema validation.' },
    { day: 1, n: 3, company: 'Myntra', colour: '#ff3f6c', title: 'Search that cannot find "kurta for a wedding"', skill: 'Embeddings, cosine similarity, vector databases', play: 'Place products on a meaning map and choose the index so the right items come back.' },
    { day: 1, n: 4, company: 'ACKO', colour: '#5b2be0', title: 'Stop the claims bot making things up', skill: 'RAG foundations: chunking, retrieval, grounding', play: 'Build the pipeline, run 8 customer questions, ship under the token budget.', mission: 'rag' },
    { day: 1, n: 5, company: 'Zerodha', colour: '#387ed1', title: 'Boss: a help desk that answers from 400 pages', skill: 'Day 1 boss: full RAG over many documents', play: 'Everything from Day 1 at once, with a stricter budget and harder questions.', boss: true },
    { day: 2, n: 6, company: 'HDFC Bank', colour: '#004c8f', title: 'Answers that miss the exact clause', skill: 'Advanced RAG: hybrid BM25 + vector search, reranking, memory', play: 'Mix keyword and vector search, add a reranker, and raise recall without raising cost.' },
    { day: 2, n: 7, company: 'MakeMyTrip', colour: '#e7252d', title: 'A trip planner that cannot book anything', skill: 'Tool calling, the ReAct loop, retries and timeouts', play: 'Give the agent the right tools and repair its reasoning trace step by step.' },
    { day: 2, n: 8, company: 'Razorpay', colour: '#0c2451', title: 'Refund disputes handled by one tired bot', skill: 'Multi-agent systems with LangGraph, human approval', play: 'Wire a supervisor graph: nodes, edges and a conditional route to a human.' },
    { day: 2, n: 9, company: 'Paytm', colour: '#00baf2', title: 'The agent that leaked a customer\'s data', skill: 'MCP tools, guardrails, tracing and evaluation', play: 'Connect MCP servers with the least access, block prompt injections, read the traces.' },
    { day: 2, n: 10, company: 'Tata 1mg', colour: '#ff6f61', title: 'Capstone: ship the research assistant', skill: 'Capstone: deploy with FastAPI and Streamlit, observe it live', play: 'Choose models, cache and hosting, then survive launch day traffic within budget.', boss: true }
  ];
  root.STUDIO.ranks = [[0, 'Analyst'], [150000, 'Associate'], [400000, 'Consultant'], [800000, 'Manager'], [1300000, 'Principal'], [2000000, 'Partner']];
})(typeof window !== 'undefined' ? window : globalThis);
