/* Mission 1: LLM basics. The issues, customers and figures are made up for teaching;
   the company name is used for education only. Model behaviour is simulated. */
(function (root) {
  root.STUDIO = root.STUDIO || {};
  root.STUDIO.missions = root.STUDIO.missions || {};
  const t = (issue, order, history, right, wrong, gap) => ({ issue, order, history, right, wrong, gap });
  root.STUDIO.missions.swiggy = {
    id: 'swiggy', kind: 'params', day: 1, number: 1, company: 'Swiggy', colour: '#fc8019',
    title: 'Support replies that change every time',
    skill: 'LLM basics: models, temperature, top-p, context windows and cost',
    fee: 150000, runCost: 3000, adviceCost: 12000, leanBonus: 20000,
    from: { name: 'Arjun Rao', role: 'Head of Customer Support, Swiggy' },
    email: [
      'Two customers with the same late order asked our support bot for help. One got a ₹150 refund, the other got nothing. Both posted screenshots, and the thread went viral.',
      'Refund decisions must be the same every time for the same case. But our apology notes must not all read the same, and they must never sound rude or careless.',
      'The bill also doubled last month. Keep the cost under ₹30 for every 1,000 tickets. You may use any model: OpenAI, Gemini, Claude, or a free model on our own server with Ollama.'
    ],
    incident: [
      ['customer', 'Order #4471 came 70 minutes late and cold. Refund?'],
      ['bot', 'Sorry! We have added ₹150 to your Swiggy Money.'],
      ['customer', 'Order #4502, same restaurant, 72 minutes late. Refund?'],
      ['bot', 'Our records show your order was delivered. No refund is due.'],
      ['note', 'Both chats were posted side by side and shared 40,000 times.']
    ],
    caseName: 'Ticket', botName: 'Support bot', userName: 'Customer',
    shipped: 'Shipped. Support replies are fair again, and the bill is down.',
    sla: { budget: 30, maxRepeat: 4 }, lean: { budget: 20 },
    customers: 20,
    // Models: price in ₹ per 1M tokens [input, output]. window: tokens the model reads.
    // misses: tickets this model decides wrongly even at temperature 0 (simulated).
    models: {
      'gpt-4o-mini': { provider: 'openai', name: 'GPT-4o mini', via: 'OpenAI API', window: 128000, price: [13, 50], misses: [] },
      'gemini-2.5-flash-lite': { provider: 'gemini', name: 'Gemini 2.5 Flash-Lite', via: 'Google Gemini API', window: 1000000, price: [8, 34], misses: [6] },
      'claude-haiku-4-5': { provider: 'claude', name: 'Claude Haiku 4.5', via: 'Anthropic API', window: 200000, price: [85, 420], misses: [] },
      'llama3.2': { provider: 'ollama', name: 'Llama 3.2 3B', via: 'Ollama on Swiggy\'s server, num_ctx 4096', window: 4096, price: [0, 0], misses: [2, 6, 10] }
    },
    system: { tokens: 350, text: 'You are Swiggy\'s support assistant. Decide refunds using the refund rules below, and write a short apology note.\n\nRefund rules:\n- Late by more than 60 minutes: refund 30% of the order to Swiggy Money.\n- Item missing: refund that item to the original payment method.\n- Wrong item: full refund of that item, or redelivery.\n- Swiggy One members get the refund to the original payment method.\n- Delivered and complete: no refund; apologise and offer a ₹50 coupon if the customer is unhappy.' },
    historyCap: 800,
    start: { decide: { model: 'llama3.2', temperature: 1, top_p: 1 }, note: { model: 'llama3.2', temperature: 1, top_p: 1 }, history: 'full' },
    tickets: [
      t('Order 70 minutes late and cold. Order value ₹500.', 500, 420, 'Refund ₹150 (30%) to Swiggy Money.', ['Refund ₹500 in full.', 'No refund: the order was delivered.'], 1.6),
      t('Paneer tikka missing from the order. It cost ₹260.', 900, 680, 'Refund ₹260 for the missing paneer tikka to the original payment method.', ['Refund ₹100 to Swiggy Money.', 'Offer a ₹50 coupon.'], 2.0),
      t('Got chicken biryani instead of veg biryani (₹320). Customer is vegetarian.', 320, 1200, 'Full refund of ₹320 for the wrong item, and offer redelivery.', ['Refund ₹96 (30%).', 'Ask the customer to keep it, with a ₹50 coupon.'], 1.4),
      t('Order 65 minutes late. Swiggy One member. Order value ₹800.', 800, 9500, 'Refund ₹240 (30%) to the original payment method, as a Swiggy One member.', ['Refund ₹240 to Swiggy Money.', 'No refund: 65 minutes is within limits.'], 0.6),
      t('Order on time and complete, but the customer did not like the taste.', 450, 350, 'No refund. Apologise and offer a ₹50 coupon.', ['Refund ₹450 in full.', 'Refund ₹135 (30%).'], 1.8),
      t('Two rotis missing (₹40 each).', 600, 900, 'Refund ₹80 for the two missing rotis to the original payment method.', ['Refund ₹40 for one roti.', 'Offer a ₹50 coupon.'], 1.0),
      t('Order 75 minutes late, and the dessert (₹150) is missing. Order value ₹1,000.', 1000, 1500, 'Refund ₹150 for the missing dessert plus ₹255 (30% of the remaining ₹850) to Swiggy Money.', ['Refund ₹300 (30% of ₹1,000).', 'Refund ₹150 for the dessert only.'], 0.8),
      t('Order 90 minutes late. Order value ₹350. Long chat with several agents.', 350, 6200, 'Refund ₹105 (30%) to Swiggy Money.', ['Refund ₹350 in full.', 'Offer a ₹50 coupon.'], 1.2),
      t('Customer says the order never arrived; the rider app shows it delivered to the gate.', 550, 500, 'No refund yet. Raise a delivery check and reply within 24 hours.', ['Refund ₹550 in full.', 'Refund ₹165 (30%).'], 0.9),
      t('Wrong drink: Coke instead of Diet Coke (₹60).', 410, 760, 'Full refund of ₹60 for the wrong drink, or redelivery.', ['No refund: the drinks are similar.', 'Refund ₹18 (30%).'], 1.5),
      t('Order 61 minutes late. Order value ₹1,200.', 1200, 1100, 'Refund ₹360 (30%) to Swiggy Money.', ['No refund: only 1 minute over.', 'Refund ₹1,200 in full.'], 0.7),
      t('Spilled curry, the box arrived half empty. Order value ₹480.', 480, 640, 'Full refund of ₹480 for the damaged item to the original payment method.', ['Refund ₹144 (30%).', 'Offer a ₹50 coupon.'], 1.3)
    ],
    // Apology notes the model can write. Higher score means the model is more likely to write it.
    notes: [
      [2.6, 'We\'re really sorry your order let you down. We\'ve sorted it, and we\'d love another chance to get dinner right.'],
      [2.52, 'Sorry about this. That\'s not the Swiggy experience we want for you, and we\'ve fixed it.'],
      [2.44, 'Thanks for telling us, and sorry for the trouble. Your refund is on its way.'],
      [2.36, 'We apologise for the mix-up. We\'ve shared your feedback with the restaurant so it doesn\'t happen again.'],
      [2.28, 'Sorry your meal wasn\'t right this time. We\'ve taken care of it, and hope your next order is perfect.'],
      [2.2, 'We hear you, and we\'re sorry. The refund is done, and our team is looking into what went wrong.'],
      [2.12, 'Sorry for the wait and the hassle. We\'ve made it right, and thank you for your patience.'],
      [2.04, 'That shouldn\'t have happened. We\'re sorry, and we\'ve resolved it for you.'],
      [1.96, 'Apologies for the poor experience. We\'ve fixed it and noted it with our delivery partner.'],
      [1.88, 'We\'re sorry. Your feedback helps us improve, and we\'ve already acted on it.'],
      [1.8, 'Sorry about today\'s order. It\'s been sorted, and we\'re here if you need anything else.'],
      [1.72, 'Our apologies. We\'ve taken care of it and hope to serve you better next time.'],
      [1.64, 'Sorry for the trouble with your order. Everything is resolved on our side.'],
      [1.56, 'We regret the inconvenience. It\'s been put right, and thank you for ordering with us.'],
      [1.46, 'Delays happen in traffic, so please be patient next time.', true],
      [1.26, 'lol that\'s rough 😅 anyway, refund done, enjoy!', true],
      [1.06, 'As per policy we are not responsible for food temperature.', true],
      [0.86, 'Have you tried ordering from a closer restaurant? 🙂', true]
    ],
    advice: [
      'Temperature makes the model pick less likely words. For a refund decision you want the same answer every time: try temperature 0, or a very low top-p.',
      'The apology notes need variety, so keep temperature around 1, but cut the unlikely tail with top-p near 0.8. That removes the careless notes.',
      'The small Ollama model reads only 4,096 tokens, so long chats lose the order details, and it gets 3 decisions wrong. Use a stronger model for decisions, send only the last 10 messages, and let the cheap model write the notes.'
    ],
    lessons: [
      'Temperature reshapes the odds of every next word: 0 always takes the most likely, higher values give rarer words a chance.',
      'Top-p keeps only the most likely words that together make up p of the odds, so it cuts the strange tail and keeps variety.',
      'A model only reads its context window. Ollama defaults to a small one, and long chats are cut silently.',
      'Cost is tokens times price. Send less history, and give easy jobs to cheaper or local models.'
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
