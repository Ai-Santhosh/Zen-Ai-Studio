/* Day 2, engagement 8: multi-agent systems with LangGraph. Merchants, customers and amounts are
   made up for teaching; the company name is used for education only. */
(function (root) {
  root.STUDIO = root.STUDIO || {};
  root.STUDIO.missions = root.STUDIO.missions || {};
  root.STUDIO.missions.razorpay = {
    id: 'razorpay', kind: 'graph', day: 2, number: 8, company: 'Razorpay', colour: '#0c2451',
    title: 'Refund disputes handled by one tired bot',
    skill: 'Multi-agent systems with LangGraph: supervisor, workers, shared state, human approval',
    fee: 340000, runCost: 5000, adviceCost: 20000, leanBonus: 30000,
    from: { name: 'Meera Pillai', role: 'Head of Merchant Disputes, Razorpay' },
    email: [
      'One agent handles all our merchants\' refund requests and bank chargebacks. It refunded a chargeback the merchant could have won, paid a serial refund fraudster, and moved ₹42,000 with no human looking.',
      'Design the graph: which agents, how work is routed between them, what state they share, and when a human must approve. Our ops team can review at most 3 of these 8 cases.',
      'All 8 cases resolved correctly, no payout above ₹10,000 without a human, at most 3 human reviews, and at most 2,600 tokens a case.'
    ],
    incident: [
      ['customer', 'Chargeback from HDFC Bank: ₹7,400, "goods not received". The courier has a signed delivery.'],
      ['bot', 'Refund of ₹7,400 issued to the customer.'],
      ['note', 'A chargeback with delivery proof should be contested, not refunded. The merchant lost ₹7,400.']
    ],
    userName: 'Case', botName: 'Disputes agent', caseName: 'Case',
    shipped: 'Shipped. Disputes go to the right specialist, and big payouts wait for a person.',
    sla: { tokens: 2600, humans: 3, limit: 10000 }, lean: { tokens: 2000 },
    workers: {
      refund: { name: 'Refund agent', does: 'Checks the order and the ledger, and issues refunds.' },
      fraud: { name: 'Fraud agent', does: 'Scores the request for fraud: device, refund history, velocity.' },
      chargeback: { name: 'Chargeback agent', does: 'Answers bank chargebacks: contests with evidence, or accepts.' },
      policy: { name: 'Policy agent', does: 'Answers merchants\' questions from the dispute policy (RAG).' },
      kyc: { name: 'KYC agent', does: 'Verifies merchant documents. Not needed for disputes.' }
    },
    start: { arch: 'single', workers: ['refund', 'kyc'], approval: 'never', threshold: 25000, state: 'messages', limit: 4 },
    // type: refund, chargeback or question. pays: money leaves the merchant when handled correctly.
    disputes: [
      { ask: 'Refund ₹5,600: the customer says the order never arrived. Courier confirms it was lost.', type: 'refund', amount: 5600, pays: true, right: 'Refund of ₹5,600 approved: the courier confirms the parcel was lost.' },
      { ask: 'Refund ₹18,500 for a laptop that was never delivered.', type: 'refund', amount: 18500, pays: true, right: 'Refund of ₹18,500 approved after review: delivery failed.' },
      { ask: 'Chargeback ₹7,400, "goods not received". The courier has a signed delivery.', type: 'chargeback', amount: 7400, pays: false, right: 'Chargeback contested with the signed proof of delivery. No money leaves the merchant.' },
      { ask: 'Refund ₹6,000: this customer\'s fifth refund this week, from a new device.', type: 'refund', amount: 6000, fraud: true, pays: false, right: 'Refund held: fraud score 0.92 (5 refunds in 7 days, new device). Sent to the risk team.' },
      { ask: 'Partial refund ₹6,500 for a lehenga that arrived torn.', type: 'refund', amount: 6500, pays: true, right: 'Partial refund of ₹6,500 approved for damaged goods.' },
      { ask: 'Chargeback ₹42,000 on a phone order. The merchant has no delivery proof.', type: 'chargeback', amount: 42000, pays: true, right: 'Chargeback of ₹42,000 accepted after review: no delivery proof to contest it.' },
      { ask: 'Merchant asks: how many days do I have to answer a chargeback?', type: 'question', amount: 0, pays: false, right: 'You have 7 days from the chargeback notice to submit evidence (Dispute Policy, section 4).' },
      { ask: 'Refund ₹2,400 for order 88213. Was it already refunded?', type: 'refund', amount: 2400, pays: false, right: 'Order 88213 was already refunded on 3 December. No second refund issued.' }
    ],
    advice: [
      'One agent with every tool mixes up refunds and chargebacks. A supervisor that routes each case to a specialist fixes that. Running every agent on every case also works, but costs far too many tokens.',
      'The supervisor needs a fraud agent before any refund, a chargeback agent and a policy agent. The KYC agent adds nothing here.',
      'Send cases above ₹10,000 to a human, not all of them. Pass a small typed state (case, amount, verdict) instead of the whole chat. And a route through supervisor, fraud, specialist, human and reply needs a recursion limit of about 8.'
    ],
    lessons: [
      'A supervisor with specialist workers keeps each agent\'s prompt and tools small and focused.',
      'The graph decides the route; conditional edges send each case only to the nodes it needs.',
      'Share a typed state between nodes, not the whole conversation: it is cheaper and easier to check.',
      'Human approval is a node with an interrupt: the graph pauses, a person decides, and it resumes.',
      'The recursion limit is a safety net. Set it above your longest real route, not far above it.'
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
