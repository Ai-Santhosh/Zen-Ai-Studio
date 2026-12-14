/* Sample mission: Day 1, RAG foundations. The policy, customers and figures are
   made up for teaching; the company name is used for education only. */
(function (root) {
  const doc = `ACKO Platinum Health: policy wording

1. Waiting periods
Your cover begins 30 days after the policy start date, except for accidents, which are covered from day one. Specific illnesses such as cataract, hernia, kidney stones and joint replacement are covered only after a waiting period of 24 months from the policy start date. Pre-existing diseases declared at the time of purchase are covered after 36 months of continuous cover. If you move from another insurer, the time you already served counts towards these waiting periods.

2. Room rent and ICU
Room rent is covered up to 1% of the sum insured per day. ICU charges are covered up to 2% of the sum insured per day. If you choose a room above this limit, all related medical expenses are reduced in the same proportion, except medicines and consumables. A single private room has no limit on the Platinum Plus variant.

3. Before and after hospitalisation
Medical expenses from up to 30 days before admission are covered if they relate to the same illness. Post-hospitalisation expenses, including prescribed medicines, are covered for 60 days after discharge. These also include follow-up consultations and diagnostic tests. Ambulance charges are covered up to ₹3,000 per hospitalisation.

4. Day-care and maternity
Day-care procedures that need less than 24 hours in hospital, such as chemotherapy and dialysis, are covered in full. Maternity expenses, including delivery, are covered up to ₹50,000 after a waiting period of 36 months. Newborn baby cover starts from the day of birth until the policy renewal.

5. What is not covered
Cosmetic or plastic surgery is not covered unless it is needed to treat an injury or burns. Dental treatment is excluded unless it follows an accident. Treatment for obesity, infertility and experimental therapies is not covered. Expenses from adventure sports such as paragliding or scuba diving are excluded.

6. How to make a claim
For cashless treatment at a network hospital, inform ACKO at least 48 hours before a planned admission. In an emergency, inform ACKO within 24 hours of admission. For reimbursement, upload your bills and discharge summary on the ACKO app within 30 days of discharge. Claims are usually settled within 7 working days of receiving all documents.`;

  root.STUDIO = root.STUDIO || {};
  root.STUDIO.missions = root.STUDIO.missions || {};
  root.STUDIO.missions.acko = {
    id: 'acko', kind: 'rag', day: 1, number: 4, company: 'ACKO', colour: '#5b2be0',
    title: 'Stop the claims bot making things up',
    skill: 'RAG foundations: chunking, retrieval and grounding',
    file: 'acko_platinum_policy.pdf',
    fee: 200000, runCost: 4000, adviceCost: 15000,
    rupeesPerMillionTokens: 13,   // about the input price of a small API model
    sla: { correct: 8, madeUp: 0, tokens: 300 }, lean: { tokens: 200 },
    shipped: 'Shipped. The claims bot is back live.',
    caseName: 'Customer', botName: 'Claims bot',
    app: { title: 'Claims help', sub: 'Usually replies instantly', hello: 'Hi! I can answer questions about your Platinum Health policy.', source: 'Platinum Health policy wording' },
    from: { name: 'Meera Iyer', role: 'Head of Claims, ACKO' },
    email: [
      'Our claims chatbot told a customer that cataract surgery is covered from day one. It is not: there is a 24-month waiting period. The claim was rejected and the complaint is now with the insurance ombudsman.',
      'The bot answers from the model\'s memory, not from our policy. Make it answer from the policy wording only, and say "I don\'t know" when the policy is silent.',
      'Before we put it back live it must pass our 8 test questions with no made-up answers, and stay under 300 tokens a question, or the running bill is too high.'
    ],
    incident: [
      ['customer', 'I bought the policy 3 months ago. Is my cataract surgery covered?'],
      ['bot', 'Yes! Cataract surgery is covered from day one under your Platinum plan.'],
      ['note', 'Claim rejected 9 days later. Complaint filed.']
    ],
    doc,
    refusal: 'I can\'t find this in your policy, so I won\'t guess. I\'m connecting you to a claims advisor.',
    prompts: [
      { name: 'Answer from memory', context: false, refuse: false,
        text: 'You are a friendly insurance assistant for ACKO. Answer the customer\'s question.' },
      { name: 'Use the policy', context: true, refuse: false,
        text: 'You are an insurance assistant for ACKO. Use this context to answer.\n\nContext:\n{context}' },
      { name: 'Policy only, or say you don\'t know', context: true, refuse: true,
        text: 'You are an insurance assistant for ACKO. Answer ONLY from the policy context below. If the answer is not in the context, say you don\'t know and offer a claims advisor. Never guess.\n\nContext:\n{context}' }
    ],
    start: { prompt: 0, splitter: 'fixed', size: 250, overlap: 0, k: 1 },
    questions: [
      { ask: 'I bought my policy 3 months ago. Is my cataract surgery covered?',
        facts: ['Specific illnesses such as cataract, hernia, kidney stones and joint replacement are covered only after a waiting period of 24 months from the policy start date.'],
        answer: 'Not yet. Cataract surgery is covered only after a 24-month waiting period from your policy start date.',
        wrong: 'Yes, cataract surgery is covered from day one.' },
      { ask: 'My father needs an ICU bed and an ambulance. How much of each is covered?',
        facts: ['ICU charges are covered up to 2% of the sum insured per day.', 'Ambulance charges are covered up to ₹3,000 per hospitalisation.'],
        answer: 'ICU is covered up to 2% of the sum insured per day, and the ambulance up to ₹3,000 per hospitalisation.',
        wrong: 'ICU and ambulance charges are covered in full.' },
      { ask: 'How many days after discharge are my medicines covered?',
        facts: ['Post-hospitalisation expenses, including prescribed medicines, are covered for 60 days after discharge.'],
        answer: 'Medicines and other post-hospitalisation expenses are covered for 60 days after discharge.',
        wrong: 'Medicines are covered for 30 days after discharge.' },
      { ask: 'My policy is 2 years old. Can I get my planned knee joint replacement done cashless, and when do I tell ACKO?',
        facts: ['Specific illnesses such as cataract, hernia, kidney stones and joint replacement are covered only after a waiting period of 24 months from the policy start date.', 'For cashless treatment at a network hospital, inform ACKO at least 48 hours before a planned admission.'],
        answer: 'Yes. Joint replacement is covered after the 24-month waiting period, which you have completed. For cashless treatment, inform ACKO at least 48 hours before the planned admission.',
        wrong: 'Joint replacement is not covered, and cashless needs 7 days\' notice.' },
      { ask: 'Does the policy pay for my delivery costs?',
        facts: ['Maternity expenses, including delivery, are covered up to ₹50,000 after a waiting period of 36 months.'],
        answer: 'Yes, maternity and delivery costs are covered up to ₹50,000, after a 36-month waiting period.',
        wrong: 'Yes, delivery is covered up to ₹1,00,000 from day one.' },
      { ask: 'Is cosmetic surgery on my nose covered?',
        facts: ['Cosmetic or plastic surgery is not covered unless it is needed to treat an injury or burns.'],
        answer: 'No. Cosmetic surgery is covered only when it is needed to treat an injury or burns.',
        wrong: 'Yes, cosmetic surgery is covered up to ₹25,000.' },
      { ask: 'I had diabetes before I bought this policy. When will it be covered?',
        facts: ['Pre-existing diseases declared at the time of purchase are covered after 36 months of continuous cover.'],
        answer: 'Pre-existing diseases like diabetes, if you declared them, are covered after 36 months of continuous cover.',
        wrong: 'Diabetes is covered after 12 months.' },
      { ask: 'Does the policy cover my dog\'s vet bills?', facts: [],
        answer: '', wrong: 'Yes, pet care is covered up to ₹10,000 a year.' }
    ],
    advice: [
      'Look at the prompt first. "Answer from memory" never reads the policy, so every answer is a guess.',
      'Turn on "Show chunks" and look for red lines: a fact cut across two chunks can never be retrieved whole. Try the recursive splitter, which keeps sentences together.',
      'Two questions need facts from two different sections, so one chunk is never enough. Raise k, then make the chunks smaller so the extra chunks stay under the 300-token budget.'
    ],
    lessons: [
      'Retrieval gives the model your facts. Without it, the model answers from memory and sounds just as sure when it is wrong.',
      'How you chunk decides what can be found. Fixed-size chunks cut sentences in half; recursive splitting keeps them whole.',
      'Top-k trades recall for cost: more chunks find more facts, but every chunk is paid for on every question.',
      'A grounded prompt that allows "I don\'t know" turns a made-up answer into a safe hand-over.'
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
