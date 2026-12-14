/* Day 2, engagement 6: advanced RAG. The terms, figures and customers are made up for teaching;
   the bank's name is used for education only. */
(function (root) {
  const clause = (id, code, title, text) => ({ id, code, title, text: `Clause ${code} ${title}. ${text}` });
  root.STUDIO = root.STUDIO || {};
  root.STUDIO.missions = root.STUDIO.missions || {};
  root.STUDIO.missions.hdfcbank = {
    id: 'hdfcbank', kind: 'hybrid', day: 2, number: 6, company: 'HDFC Bank', colour: '#004c8f',
    title: 'Answers that miss the exact clause',
    skill: 'Advanced RAG: hybrid BM25 + vector search, reranking, query rewriting, chat memory',
    fee: 300000, runCost: 5000, adviceCost: 20000, leanBonus: 30000,
    from: { name: 'Kavita Raghavan', role: 'Head, Digital Banking Assistant, HDFC Bank' },
    email: [
      'Our assistant uses vector search over the Savings and Deposit Terms. It understands plain questions, but when a customer types "Form 15H" or "clause 8.2" it brings back the wrong clause, and it forgets what the customer asked one message ago.',
      'Mix keyword (BM25) and vector search, rerank what you find, and make follow-up questions work. Do it without pasting half the rulebook into every prompt.',
      'All 10 test questions must be answered from the right clause, at most 500 tokens a question, and in 1.6 seconds on average.'
    ],
    incident: [
      ['customer', 'Do I need to submit Form 15H every year?'],
      ['bot', 'Senior citizens get an extra 0.50% interest on fixed deposits.'],
      ['note', 'Vector search matched "senior citizen" and missed the clause that names Form 15H.']
    ],
    userName: 'Customer', botName: 'Bank assistant', caseName: 'Question',
    shipped: 'Shipped. The assistant finds the exact clause, and follow-ups work.',
    sla: { tokens: 500, ms: 1600 }, lean: { tokens: 460 },
    start: { mode: 'dense', alpha: 0.5, n: 5, rerank: 'none', k: 3, memory: 'none', expand: false },
    clauses: [
      clause(1, '2.1', 'Average monthly balance', 'Savings accounts in metro and urban branches must keep an average monthly balance of ₹10,000. If the balance falls short, a charge of up to ₹600 a month applies, in proportion to the shortfall.'),
      clause(2, '2.4', 'Accounts for senior citizens', 'Customers aged 60 or more may open a senior citizen savings account. The average monthly balance for these accounts is ₹5,000, and the charge for a shortfall is halved.'),
      clause(3, '3.2', 'Lost or stolen debit card', 'Report a lost or stolen debit card at once through PhoneBanking, NetBanking or the app. The card is blocked straight away. The customer is not liable for any transaction after the report, and liability for transactions before it is limited to ₹10,000 under the RBI customer liability rules. A replacement card costs ₹200.'),
      clause(4, '3.5', 'Using the debit card abroad', 'International usage of the debit card must be switched on before travel, in the app or NetBanking. Each card transaction in a foreign currency carries a markup of 3.5% on the converted amount. Daily card limits apply abroad as at home.'),
      clause(5, '4.1', 'NEFT and RTGS transfers', 'NEFT and RTGS transfers made online are free. RTGS is for large transfers: the minimum amount is ₹2 lakh, with no upper limit for online transfers. Transfers made at a branch carry a charge.'),
      clause(6, '4.3', 'IMPS transfer limits', 'IMPS transfers are available at any hour, every day. The limit is ₹5 lakh a day through NetBanking and the app. A newly added beneficiary can receive at most ₹50,000 in the first 24 hours.'),
      clause(7, '5.2', 'Premature withdrawal of a fixed deposit', 'A fixed deposit closed before maturity earns interest at the rate for the period it was actually held, less a penalty of 1%. No interest is paid on deposits closed within 7 days.'),
      clause(8, '5.3', 'Fixed deposits for senior citizens', 'Senior citizens earn an additional 0.50% interest on fixed deposits. If a senior citizen closes a fixed deposit before maturity, the penalty is 0.50% instead of the usual 1%.'),
      clause(9, '5.6', 'Form 15G and Form 15H', 'Tax (TDS) is not deducted on deposit interest if the customer submits Form 15G, or Form 15H if aged 60 or more. The form must be submitted again at the start of every financial year, before interest is paid.'),
      clause(10, '6.1', 'Cheque returned unpaid', 'A cheque returned because the account does not have enough money costs ₹500 for each return. A cheque returned for a technical reason, such as a signature mismatch, costs ₹50.'),
      clause(11, '6.4', 'Stopping payment of a cheque', 'A customer may stop payment of a cheque that has not yet been paid, through NetBanking or at a branch. The charge is ₹100 for each cheque, or ₹500 for a range of cheques.'),
      clause(12, '7.3', 'Nomination', 'A nominee can be added or changed at any time with form DA1, or online in NetBanking. Joint accounts may name one nominee. Adding a nominee is free.'),
      clause(13, '8.2', 'Closing an account', 'An account closed within 14 days of opening is closed free. An account closed between 15 days and 12 months after opening costs ₹500. An account closed after 12 months is closed free.'),
      clause(14, '9.1', 'Inoperative accounts', 'An account with no customer-initiated transaction for 24 months is marked inoperative. Interest is still credited. To make it active again, visit a branch with up-to-date KYC documents.')
    ],
    // dense: similarity a vector model gives the clauses it sees as closest (simulated; other clauses score low).
    // rerank: how a cross-encoder scores the clauses it is shown (simulated). expand: words a multi-query rewrite adds.
    questions: [
      { ask: 'Do I need to submit Form 15H every year?', answer: 'Yes. Submit Form 15H again at the start of every financial year, before interest is paid (Clause 5.6).', gold: 9, dense: { 8: .7, 2: .68, 7: .62, 1: .6, 12: .58, 13: .57, 9: .5 }, rerank: { 9: .94, 8: .41, 2: .22 }, expand: 'tax TDS deducted interest financial year' },
      { ask: 'A pickpocket took my wallet with the ATM inside. What should I do about my account?', answer: 'Report it at once in the app, NetBanking or PhoneBanking. The card is blocked straight away; a replacement costs ₹200 (Clause 3.2).', gold: 3, dense: { 3: .8, 14: .66, 4: .64, 1: .6, 13: .58 }, rerank: { 3: .95, 4: .3 }, expand: 'lost stolen debit card report blocked' },
      { ask: 'What is the minimum amount for an RTGS transfer?', answer: 'The minimum for RTGS is ₹2 lakh, and online RTGS is free (Clause 4.1).', gold: 5, dense: { 5: .78, 6: .71, 4: .4 }, rerank: { 5: .96, 6: .44 }, expand: 'RTGS minimum lakh transfer' },
      { ask: 'Is there a penalty if I break my FD early?', answer: 'Yes. You earn the rate for the period held, less 1%. Nothing is paid if closed within 7 days (Clause 5.2).', gold: 7, dense: { 7: .77, 8: .74, 13: .52 }, rerank: { 8: .91, 7: .89, 13: .3 }, expand: 'fixed deposit closed before maturity premature withdrawal' },
      { ask: 'And for my father? He is 68.', answer: 'For a senior citizen the penalty is 0.50% instead of 1% (Clause 5.3).', resolved: 'What is the penalty for closing a fixed deposit early for a senior citizen aged 68?', gold: 8,
        dense: { 2: .52, 12: .48, 8: .39 }, denseResolved: { 8: .84, 7: .72, 2: .6 }, rerank: { 8: .95, 7: .6, 2: .3 }, expand: 'senior citizen fixed deposit penalty' },
      { ask: 'How much do you charge when a cheque bounces for insufficient funds?', answer: '₹500 for each cheque returned for insufficient funds (Clause 6.1).', gold: 10, dense: { 10: .81, 11: .7 }, rerank: { 10: .97, 11: .5 }, expand: 'cheque returned unpaid not enough money' },
      { ask: 'I haven\'t touched my savings in two years. Will the bank let me withdraw?', answer: 'After 24 months with no transaction it is marked inoperative. Visit a branch with your KYC to make it active again (Clause 9.1).', gold: 14, dense: { 14: .79, 1: .7, 2: .68, 13: .62 }, rerank: { 14: .93, 13: .35 }, expand: 'inoperative no transaction 24 months active' },
      { ask: 'What does clause 8.2 charge if I close in the third month?', answer: '₹500: accounts closed between 15 days and 12 months after opening are charged (Clause 8.2).', gold: 13, dense: { 7: .66, 8: .62, 1: .6, 11: .59, 14: .58, 12: .56, 13: .5 }, rerank: { 13: .95, 7: .4 }, expand: 'closing account months opening charge' },
      { ask: 'How much can I send by IMPS in a day?', answer: 'Up to ₹5 lakh a day through NetBanking and the app (Clause 4.3).', gold: 6, dense: { 6: .83, 5: .73 }, rerank: { 6: .96, 5: .45 }, expand: 'IMPS limit lakh day' },
      { ask: 'Will I lose the money a thief spends before I call you?', answer: 'Your liability before you report it is limited to ₹10,000, and nothing after you report it (Clause 3.2).', resolved: 'Am I liable for transactions on my stolen debit card made before I report it?', gold: 3,
        dense: { 10: .5, 4: .47, 3: .45 }, denseResolved: { 3: .86, 4: .55 }, rerank: { 3: .94, 4: .35 }, expand: 'liable transactions stolen debit card report' }
    ],
    advice: [
      'Open the "Form 15H" and "clause 8.2" questions: the vector ranks put the right clause low, BM25 puts it first. Use both: a hybrid of the two ranks.',
      'Hybrid search finds the right clause, but not always first, so you need many chunks in the prompt. Fetch more candidates and let a cross-encoder reranker pick the top 2: it costs milliseconds, not tokens.',
      'Pasting the whole chat into the prompt does not help the search: "And for my father?" still searches for "father". Rewrite the follow-up into a full question first, then search.'
    ],
    lessons: [
      'Vector search matches meaning; BM25 matches exact words like form numbers and clause codes. Hybrid search (for example Reciprocal Rank Fusion) gets both.',
      'A cross-encoder reranker reads the question and each candidate together, so the best clause rises to the top and fewer chunks reach the prompt.',
      'Recall@k tells you if the right chunk was retrieved at all; the reranker decides whether it lands in the few you can afford to send.',
      'Chat memory for RAG means rewriting the follow-up into a standalone question before searching, not only pasting history into the prompt.',
      'Every extra step (rewrite, multi-query, LLM reranker) adds latency or tokens. Add only the ones the test set shows you need.'
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
