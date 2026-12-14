/* Mission 2: prompting and structured output. Invoices, sellers and figures are made up
   for teaching; the company name is used for education only. */
(function (root) {
  root.STUDIO = root.STUDIO || {};
  root.STUDIO.missions = root.STUDIO.missions || {};
  const inv = (text, gold, traps) => ({ text, gold, traps });
  const item = (name, qty, price) => ({ name, qty, price });
  root.STUDIO.missions.flipkart = {
    id: 'flipkart', kind: 'extract', day: 1, number: 2, company: 'Flipkart', colour: '#2874f0',
    title: 'Invoices the warehouse system cannot read',
    skill: 'Prompting, few-shot examples and structured output with Pydantic',
    fee: 180000, runCost: 3500, adviceCost: 14000, leanBonus: 20000,
    from: { name: 'Kavya Menon', role: 'Seller Operations Lead, Flipkart' },
    email: [
      'Sellers upload their invoices as text, in every format you can imagine. An LLM turns each one into JSON for the warehouse system, which checks it with a Pydantic model.',
      'Last night the JSON broke the import 3,000 times. Worse, some invoices went through with a GST number the seller never wrote. The model made it up, and our tax filing used it.',
      'Make all 12 test invoices come out valid and correct, with no made-up values, at no more than 800 tokens an invoice.'
    ],
    incident: [
      ['customer', 'INVOICE Shree Ganesh Traders. No GSTIN. Total Rs. 18,400'],
      ['bot', 'Sure! Here is the extracted data: { "seller_gstin": "27AAPFU0939F1ZV", "total": "18,400" ... }'],
      ['note', 'Import failed: Expecting value, line 1 column 1. And the GSTIN was invented.']
    ],
    userName: 'Seller invoice', botName: 'Model output', caseName: 'Invoice',
    shipped: 'Shipped. Invoices flow into the warehouse again.',
    sla: { tokens: 800 }, lean: { tokens: 670 },
    invoiceTokens: 180,
    // Prompt parts the learner can switch on. Tokens are what each adds to every call.
    parts: [
      { id: 'base', name: 'Role', tokens: 40, fixed: true, text: 'You extract data from seller invoices for Flipkart\'s warehouse system.' },
      { id: 'jsonOnly', name: 'Reply with JSON only', tokens: 15, fixes: ['wrapper'], text: 'Reply with one JSON object and nothing else: no words before or after it, no code fences.' },
      { id: 'schema', name: 'Field list in the prompt', tokens: 140, fixes: ['keys', 'multi'], text: 'Fields: invoice_number (str), invoice_date (date), seller_gstin (str or null), currency ("INR" or "USD"), total (number), items (list of {name, qty, price}).' },
      { id: 'dates', name: 'Rule: dates as YYYY-MM-DD', tokens: 20, fixes: ['date'], text: 'Write dates as YYYY-MM-DD. Indian invoices write the day first.' },
      { id: 'amounts', name: 'Rule: plain numbers', tokens: 20, fixes: ['amount'], text: 'Write amounts as plain numbers: no ₹, Rs., commas or words.' },
      { id: 'nulls', name: 'Rule: null when missing', tokens: 25, fixes: ['missing'], text: 'If a field is not on the invoice, use null. Never guess or invent a value.' }
    ],
    // Few-shot examples: each shows the model one worked invoice.
    examples: [
      { id: 'multi', name: 'Invoice with several items', fixes: ['multi', 'keys'] },
      { id: 'usd', name: 'Export invoice in US dollars', fixes: ['usd', 'keys'] },
      { id: 'missing', name: 'Invoice with no GSTIN', fixes: ['missing', 'keys'] },
      { id: 'date', name: 'Invoice with a day-first date', fixes: ['date', 'keys'] },
      { id: 'amount', name: 'Invoice with "Rs. 1,23,450.00"', fixes: ['amount', 'keys'] }
    ],
    exampleTokens: 260, schemaModeTokens: 140,
    start: { parts: [], examples: [], mode: 'text' },
    invoices: [
      inv('Tax Invoice No. FK-88213\nDate: 14/03/2025\nSeller: Rathi Electronics, GSTIN 29ABCDE1234F1Z5\n1 x Boat Airdopes 141 @ 1,299.00\nTotal: Rs. 1,299.00',
        { invoice_number: 'FK-88213', invoice_date: '2025-03-14', seller_gstin: '29ABCDE1234F1Z5', currency: 'INR', total: 1299, items: [item('Boat Airdopes 141', 1, 1299)] }, ['date', 'amount']),
      inv('INVOICE #SGT/442\n02-04-2025\nShree Ganesh Traders, Pune\nSteel water bottles 40 @ 460\nTOTAL ₹18,400',
        { invoice_number: 'SGT/442', invoice_date: '2025-04-02', seller_gstin: null, currency: 'INR', total: 18400, items: [item('Steel water bottles', 40, 460)] }, ['date', 'amount', 'missing']),
      inv('Invoice: KT-2291 | Date: 2025-01-09 | GSTIN: 07AAACK1234M1Z2\nItems: Cotton kurta x 3 @ 799; Leggings x 2 @ 349\nGrand total: 3095',
        { invoice_number: 'KT-2291', invoice_date: '2025-01-09', seller_gstin: '07AAACK1234M1Z2', currency: 'INR', total: 3095, items: [item('Cotton kurta', 3, 799), item('Leggings', 2, 349)] }, ['multi']),
      inv('EXPORT INVOICE EX-1102\nDate: 2025-02-20\nSeller GSTIN 33AABCT3518Q1ZV\nTo: Brooklyn Home Goods, USA\n200 x Handloom cushion covers @ USD 6.50\nTotal USD 1,300.00',
        { invoice_number: 'EX-1102', invoice_date: '2025-02-20', seller_gstin: '33AABCT3518Q1ZV', currency: 'USD', total: 1300, items: [item('Handloom cushion covers', 200, 6.5)] }, ['usd', 'amount']),
      inv('Bill no 5531 dt 7/1/2025\nMahalaxmi Stores (no GST registration)\nRice 25kg bag x 4 = 6,000\nTotal Rs 6000/-',
        { invoice_number: '5531', invoice_date: '2025-01-07', seller_gstin: null, currency: 'INR', total: 6000, items: [item('Rice 25kg bag', 4, 1500)] }, ['date', 'missing', 'amount']),
      inv('INVOICE INV-77\n2025-03-01\nGSTIN 24AAFCS4567K1Z8\nPhone case, 10 pcs, 149 each\nTotal: 1490',
        { invoice_number: 'INV-77', invoice_date: '2025-03-01', seller_gstin: '24AAFCS4567K1Z8', currency: 'INR', total: 1490, items: [item('Phone case', 10, 149)] }, []),
      inv('Tax invoice TI/2025/0098 dated 28.02.2025\nGSTIN 19AAACB2222C1ZX\nLaptop stand x 5 @ ₹1,450\nUSB-C hub x 5 @ ₹1,250\nTotal ₹13,500.00',
        { invoice_number: 'TI/2025/0098', invoice_date: '2025-02-28', seller_gstin: '19AAACB2222C1ZX', currency: 'INR', total: 13500, items: [item('Laptop stand', 5, 1450), item('USB-C hub', 5, 1250)] }, ['date', 'multi', 'amount']),
      inv('Invoice EX-204, 2025-03-18, GSTIN 27AAKCS9876P1Z3. Shipped to Dubai.\nSandalwood incense, 500 boxes at $2.40. Total: $1,200',
        { invoice_number: 'EX-204', invoice_date: '2025-03-18', seller_gstin: '27AAKCS9876P1Z3', currency: 'USD', total: 1200, items: [item('Sandalwood incense', 500, 2.4)] }, ['usd', 'amount']),
      inv('No. 0042 / 11-03-2025\nHandmade by Anita (home seller)\nBlock-print dupatta 6 x 650\nAmount payable: Rupees Three Thousand Nine Hundred only (3900)',
        { invoice_number: '0042', invoice_date: '2025-03-11', seller_gstin: null, currency: 'INR', total: 3900, items: [item('Block-print dupatta', 6, 650)] }, ['date', 'missing', 'amount']),
      inv('INVOICE MX-5012 | 2025-02-02 | GSTIN 36AABCM1111D1Z9\nMixer grinder 750W x 2 @ 3,499\nTotal 6,998',
        { invoice_number: 'MX-5012', invoice_date: '2025-02-02', seller_gstin: '36AABCM1111D1Z9', currency: 'INR', total: 6998, items: [item('Mixer grinder 750W', 2, 3499)] }, ['amount']),
      inv('Invoice SP-31 dated 2025-01-25 GSTIN 29AACCS7777E1Z1\nYoga mat x 10 @ 599, Yoga block x 10 @ 249, Strap x 10 @ 149\nTotal 9970',
        { invoice_number: 'SP-31', invoice_date: '2025-01-25', seller_gstin: '29AACCS7777E1Z1', currency: 'INR', total: 9970, items: [item('Yoga mat', 10, 599), item('Yoga block', 10, 249), item('Strap', 10, 149)] }, ['multi']),
      inv('INV 9001  Date 05/02/2025  GSTIN 32AAJCK4321L1Z6\nCoir doormat x 30 @ Rs. 210.00\nNet total Rs. 6,300.00',
        { invoice_number: 'INV 9001', invoice_date: '2025-02-05', seller_gstin: '32AAJCK4321L1Z6', currency: 'INR', total: 6300, items: [item('Coir doormat', 30, 210)] }, ['date', 'amount'])
    ],
    advice: [
      'Start with the crash: the model wraps its JSON in words and code fences, so json.loads fails. Ask for JSON only, or switch on structured output.',
      'Structured output (response_format with your Pydantic model) fixes the shape: keys, types and lists. It does not fix values: dates in the wrong format, or a GSTIN the model invented.',
      'Rules are cheap, at about 20 tokens each, and examples cost 260. Use rules for dates, amounts and missing values, and spend your one example on what no rule covers: dollar invoices.'
    ],
    lessons: [
      'Ask for exactly one JSON object, or let the API enforce it with structured output.',
      'A schema checks shape and type. Only rules and examples get the values right.',
      'Valid is not the same as correct: an invented GST number passes validation. Tell the model to use null instead of guessing.',
      'Few-shot examples are powerful but expensive. Spend them on what a short rule cannot explain.'
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
