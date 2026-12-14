/* Extra lab: web RAG. Pages, figures, companies and the forum are made up for teaching;
   real company and site names are used for education only. */
(function (root) {
  // A page the search can return. age in hours. js: the text only appears after JavaScript runs.
  // q: question it answers. rel: how high search ranks it. fact: what it says. ok: true when current and correct.
  const page = (id, site, title, age, js, q, rel, fact, ok) => ({ id, site, title, age, js, q, rel, fact, ok, tokens: 300 + (id * 37) % 120 });
  root.STUDIO = root.STUDIO || {};
  root.STUDIO.missions = root.STUDIO.missions || {};
  root.STUDIO.missions.moneycontrol = {
    id: 'moneycontrol', kind: 'web', day: 'extra', number: 11, company: 'Moneycontrol', colour: '#0a6e3c',
    title: 'Answer from today\'s news, not last year\'s',
    skill: 'Web RAG: search, fetch, clean, freshness and citations',
    fee: 200000, runCost: 4000, adviceCost: 15000, leanBonus: 25000,
    from: { name: 'Rohan Mehta', role: 'Product Head, Markets App, Moneycontrol' },
    email: [
      'Our "Ask Markets" assistant told readers the repo rate from last year, and quoted a gold price from an anonymous forum. Markets move every hour: the model\'s memory is always out of date.',
      'Build it on live web pages. Choose how to search, how to fetch and clean each page, how fresh results must be, and how many pages to read.',
      'It must answer all 8 test questions correctly, cite a source for every answer, use at most 1,600 tokens a question, and reply in 4 seconds on average.'
    ],
    incident: [
      ['customer', 'What is the RBI repo rate now?'],
      ['bot', 'The repo rate is 6.50%.'],
      ['note', 'That was 14 months ago. The RBI changed it yesterday.']
    ],
    userName: 'Reader', botName: 'Ask Markets', caseName: 'Question',
    shipped: 'Shipped. Ask Markets now answers from today\'s pages, with sources.',
    sla: { tokens: 1600, seconds: 4 }, lean: { tokens: 1400 },
    trusted: ['moneycontrol.com', 'rbi.org.in', 'nseindia.com', 'bseindia.com'],
    start: { search: 'memory', fetch: 'raw', fresh: 'any', k: 3, cite: false },
    questions: [
      { ask: 'What is the RBI repo rate now?', memory: 'The repo rate is 6.50%.' },
      { ask: 'Where did the Nifty 50 close today?', memory: 'The Nifty 50 closed at 19,850.' },
      { ask: 'What is the gold price for 10 grams in Mumbai today?', memory: 'Gold is about ₹61,000 for 10 grams.' },
      { ask: 'How many times was the Shree Rail Infra IPO subscribed on day 2?', memory: 'I don\'t have data on that IPO.' },
      { ask: 'What is the STT on buying shares for delivery?', memory: 'STT on delivery is 0.025%.' },
      { ask: 'How many points did the Sensex move today?', memory: 'The Sensex rose 120 points.' },
      { ask: 'When will Deccan Steel announce its Q3 results?', memory: 'Deccan Steel usually reports in February.' },
      { ask: 'What is today\'s RBI reference rate for one US dollar?', memory: 'One US dollar is about ₹83.' }
    ],
    pages: [
      page(1, 'moneycontrol.com', 'RBI keeps repo rate at 6.50% for the ninth time', 14 * 720, false, 0, 0.92, 'The repo rate is 6.50%.', false),
      page(2, 'rbi.org.in', 'Monetary Policy Statement: repo rate cut by 25 basis points to 5.25%', 20, false, 0, 0.81, 'The repo rate is 5.25%, cut by 25 basis points yesterday.', true),
      page(3, 'moneycontrol.com', 'Closing Bell: Nifty ends at 24,612 as banks drag', 30, false, 1, 0.9, 'The Nifty 50 closed at 24,612.', false),
      page(4, 'nseindia.com', 'NIFTY 50: live index', 2, true, 1, 0.84, 'The Nifty 50 closed at 24,781.35 today, up 169 points.', true),
      page(5, 'stocktips-forum.example', 'gold rate mumbai today?? (thread)', 3, false, 2, 0.93, 'Gold is ₹68,200 for 10 grams, says a forum post.', false),
      page(6, 'moneycontrol.com', 'Gold rate today in Mumbai: 24-carat at ₹76,450 per 10 grams', 5, false, 2, 0.88, 'Gold (24 carat) is ₹76,450 for 10 grams in Mumbai today.', true),
      page(7, 'moneycontrol.com', 'Shree Rail Infra IPO day 2: issue subscribed 4.6 times', 6, false, 3, 0.9, 'The Shree Rail Infra IPO was subscribed 4.6 times on day 2.', true),
      page(8, 'moneycontrol.com', 'Explained: STT, stamp duty and other charges on share trades', 8 * 720, false, 4, 0.89, 'STT on delivery is 0.1% on both buy and sell.', true),
      page(9, 'stocktips-forum.example', 'STT is 0.025% on delivery right?', 50 * 720, false, 4, 0.6, 'STT on delivery is 0.025%, says an old forum post.', false),
      page(10, 'moneycontrol.com', 'Sensex falls 410 points on IT selling', 50, false, 5, 0.91, 'The Sensex fell 410 points.', false),
      page(11, 'bseindia.com', 'S&P BSE SENSEX: live', 1, true, 5, 0.83, 'The Sensex rose 562 points today.', true),
      page(12, 'moneycontrol.com', 'Deccan Steel board to meet on 14 January to approve Q3 results', 10, false, 6, 0.87, 'Deccan Steel announces Q3 results on 14 January.', true),
      page(13, 'moneycontrol.com', 'Rupee ends at 83.1 against the dollar', 90 * 24, false, 7, 0.9, 'One US dollar is ₹83.10.', false),
      page(14, 'rbi.org.in', 'Reference Rate Archive: today\'s rate for USD', 4, true, 7, 0.82, 'Today\'s RBI reference rate is ₹86.42 for one US dollar.', true),
      page(15, 'moneycontrol.com', 'Markets live blog: everything moving today', 1, false, 99, 0.7, '', false),
      page(16, 'moneycontrol.com', 'Personal finance: how to start a SIP', 400, false, 99, 0.5, '', false)
    ],
    advice: [
      'Start with search: the model\'s memory is from last year. Then look at what you fetch. Raw HTML is mostly menus and ads, which costs tokens. A readability cleaner keeps only the article.',
      'Some top results are old or from a forum. A hard "past 24 hours" filter drops good older pages, like the STT explainer. Sorting newest first keeps them as a fallback. Limit search to trusted sites.',
      'Live market pages fill in with JavaScript, so a plain fetch gets an empty page. Rendering every page in a browser is too slow. Fetch normally, and render only when the text comes back empty.'
    ],
    lessons: [
      'Web RAG beats model memory for anything that changes: rates, prices and results.',
      'Clean pages before they reach the model. Raw HTML spends most of the tokens on menus.',
      'Freshness is a ranking choice as well as a filter: newest first keeps evergreen pages available.',
      'Search the sources you trust, and make the model cite the page and date for every fact.',
      'Render JavaScript only when you must. A browser is slow.'
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
