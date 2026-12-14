/* Day 2 capstone, engagement 10: deploy and survive launch day. Traffic, prices, quality scores
   and model speeds are made-up figures for teaching; the company name is used for education only. */
(function (root) {
  root.STUDIO = root.STUDIO || {};
  root.STUDIO.missions = root.STUDIO.missions || {};
  root.STUDIO.missions.tata1mg = {
    id: 'tata1mg', kind: 'deploy', day: 2, number: 10, company: 'Tata 1mg', colour: '#ff6f61',
    title: 'Capstone: ship the research assistant',
    skill: 'Capstone: model choice, FastAPI serving, caching, streaming, rate limits, launch-day load',
    fee: 500000, runCost: 6000, adviceCost: 25000, leanBonus: 50000, sharpRuns: 5,
    from: { name: 'Dr. Nandini Iyer', role: 'Chief Product Officer, Tata 1mg' },
    email: [
      '"Ask 1mg" answers questions about medicines from our verified drug database. It worked in the Streamlit demo. On 20 December we launch it to every app user, with a push notification at 8 pm.',
      'Choose the model, how it is served, the cache, streaming and rate limits. Then run launch day: 24 hours of real traffic, including the 8 pm spike and the bots that scrape every new feature.',
      'Answer quality at least 90% on our medicine eval, at most 1% failed requests, the first words on screen within 1.5 seconds at peak (p95), and at most ₹1,20,000 a day.'
    ],
    incident: [
      ['customer', 'Can I take paracetamol 650 with my BP medicine?'],
      ['bot', 'Error 503: the service is busy. Please try again.'],
      ['note', 'In the pilot, 40 users at once filled the Streamlit server. Launch day brings 100 times that.']
    ],
    userName: 'User', botName: 'Ask 1mg', caseName: 'Question',
    shipped: 'Shipped. Ask 1mg survived launch day: fast, correct and inside budget.',
    sla: { quality: 90, errors: 1, p95: 1.5, cost: 120000 }, lean: { cost: 94000 },
    // Requests a second from real users, hour by hour (0 = midnight). 8 pm: the launch push notification.
    traffic: [4, 3, 2, 2, 2, 3, 6, 12, 20, 26, 30, 32, 34, 30, 28, 28, 30, 36, 48, 70, 130, 110, 50, 15],
    bots: 28,
    // quality: score on the medicine eval. ttft: seconds to the first token. total: seconds for a full answer.
    // perRequest: ₹ for an API call. limit: the provider's rate limit (requests a second). rps: what one replica serves. hour: ₹ an hour a replica.
    models: {
      'gpt-4o': { name: 'GPT-4o (API)', quality: 95, ttft: 0.9, total: 2.6, perRequest: 0.95, limit: 25, hour: 8 },
      'gpt-4o-mini': { name: 'GPT-4o mini (API)', quality: 91, ttft: 0.45, total: 1.6, perRequest: 0.045, limit: 120, hour: 8 },
      'gemini-flash': { name: 'Gemini 2.0 Flash (API)', quality: 88, ttft: 0.4, total: 1.4, perRequest: 0.03, limit: 150, hour: 8 },
      'llama-gpu': { name: 'Llama 3.1 8B on vLLM (L4 GPU)', quality: 86, ttft: 0.3, total: 1.5, rps: 18, hour: 70 },
      'llama-cpu': { name: 'Llama 3.1 8B GGUF Q4 (llama.cpp, CPU)', quality: 84, ttft: 2.4, total: 9, rps: 1.5, hour: 12 }
    },
    questions: [
      { ask: 'Can I take paracetamol 650 with my BP medicine?', answer: 'Paracetamol 650 is generally safe with common BP medicines such as amlodipine or telmisartan. Do not take more than 4 tablets in 24 hours. Check with your doctor if you have liver or kidney problems.' },
      { ask: 'What is the substitute for Pan 40?', answer: 'Pan 40 contains pantoprazole 40 mg. Substitutes with the same salt include Pantocid 40 and Pantop 40, at ₹95 to ₹160 for 15 tablets.' },
      { ask: 'Is Dolo 650 the same as Crocin?', answer: 'Both contain paracetamol. Dolo 650 has 650 mg a tablet; Crocin Advance has 500 mg. Do not take both together.' },
      { ask: 'Side effects of metformin?', answer: 'Common: nausea, loose stools and stomach upset, usually in the first weeks. Rare but serious: lactic acidosis. Take it with food.' },
      { ask: 'Can I take paracetamol 500 with my BP medicine?', answer: 'Paracetamol 500 is generally safe with common BP medicines. Do not take more than 8 tablets in 24 hours. Check with your doctor if you have liver or kidney problems.', near: 0 },
      { ask: 'How should I store insulin pens?', answer: 'Keep unopened pens in the fridge at 2 to 8 °C, never frozen. A pen in use can stay at room temperature, below 30 °C, for up to 4 weeks.' }
    ],
    start: { model: 'gpt-4o', front: 'streamlit', replicas: 1, cache: 'none', stream: false, ratelimit: false },
    advice: [
      'Run launch day and read the hours that fail. Streamlit and Gradio are for demos; serve the app with FastAPI. GPT-4o is the best on quality but its rate limit and price cannot take launch day.',
      'The self-hosted Llama models are cheap, but they score below 90% on the medicine eval. GPT-4o mini meets the bar. At 8 pm, bots plus users go over its rate limit: a per-user rate limit removes the bots, and a semantic cache answers repeated questions without a model call.',
      'A loose semantic cache (0.85) answers "paracetamol 500" with the cached "paracetamol 650" reply: in medicine that is a wrong answer. Use a strict threshold. Streaming puts the first words on screen in under half a second.'
    ],
    lessons: [
      'Pick the cheapest model that meets the quality bar on your own eval, not the best model on a leaderboard.',
      'Streamlit and Gradio are for demos and internal tools. Serve public traffic from an API such as FastAPI, with enough replicas for the peak.',
      'Plan for the peak hour and the provider\'s rate limit, not the daily average.',
      'Caching saves cost and load. A semantic cache needs a strict threshold, or it returns answers to a different question.',
      'Streaming does not make the model faster, but it puts the first words on screen sooner: that is what users feel.'
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
