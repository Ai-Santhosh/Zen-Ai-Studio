/* Boss mission, Day 1: RAG over a help centre that comes in several formats. The help
   text, rules and figures are made up for teaching; the company name is used for
   education only. */
(function (root) {
  const doc = `Zerodha Support: help centre

1. Account opening
This section explains what you need and what happens after you apply. Keep your documents ready before you start, as the form times out after 30 minutes. Opening is fully online and needs your PAN, Aadhaar linked to your mobile number, and a cancelled cheque or bank statement. The one-time charge is ₹200 for a trading and demat account together. Most accounts are active within 72 hours of e-signing the form.

2. Account closure
We are sorry to see you go. Before you start, sell or transfer every holding and square off open positions, because the request is rejected while any are open. Submit the request on the Console app and e-sign it with Aadhaar. The process is completed within 7 working days after the request is verified. Any balance left in the trading account is paid to your registered bank account within 3 working days of completion. There is no charge to close.

3. Adding funds
Money you add can be used to buy shares and to trade right away. Keep your registered bank account up to date in Console under Profile. You can add money by UPI, net banking or a bank transfer from your registered bank account. UPI and net banking are free and reflect instantly. A transfer from any bank account that is not registered with us is returned within 5 working days.

4. Withdrawals
You can request money back from the Funds page on Kite or Console at any time. Only free cash can be requested; money blocked as margin for open positions cannot. Requests placed before 5 PM on a working day are processed the same night, and the money reaches your bank the next working day. Profit from selling shares can be taken out only after the trade settles on T+1. Instant withdrawals are not available.

5. Brokerage
These are the charges we keep for each order; taxes and exchange fees are extra and shown on the contract note. Charges are the same on the app and the website. Buying shares for delivery is free. Intraday and futures orders are charged ₹20 or 0.03% per executed order, whichever is lower. Every options order is charged a flat ₹20, however large it is. Call and trade orders cost ₹50 extra per order.

6. Pledging for margin
This lets long-term investors trade without selling what they own. Not every stock qualifies; the list is updated daily on the Console app. Approved holdings can be pledged to get collateral margin for futures and options. A haircut is applied to the value, so a stock worth ₹1,00,000 with a 20% haircut gives ₹80,000 of margin. Each pledge request costs ₹30 plus GST per stock. Unpledging is free, and the shares are back in your holdings by the next trading day.

7. Corporate actions
Companies announce these events on the exchanges, and you need do nothing to receive them. You must hold the shares at the end of the record date. Dividends are paid by the company straight to the bank account linked to your demat account. Bonus shares and splits are credited by the depository within 15 days of the record date. Buyback offers can be tendered from the Console app before the closing date.

8. Nominee
This decides who receives your shares and money if something happens to you. You can name up to 10 people online to receive your holdings, with a share for each that totals 100%. Changes take effect within 1 working day. Without a nominee, your family must submit a claim with legal documents to receive the shares.
`;

  // Each loader turns the same help centre into the text RAG sees.
  const formats = {
    pdf: {
      name: 'PDF export (PyPDFLoader)', loader: 'Reads page by page; the page footer lands inside the text',
      python: 'from langchain_community.document_loaders import PyPDFLoader\ndocs = PyPDFLoader("zerodha_help.pdf").load()',
      // A footer every ~700 characters, wherever the page happens to end.
      load: d => d.match(/[\s\S]{1,700}/g).map((p, i, all) => p + (i < all.length - 1 ? `\nZerodha Support | Page ${i + 1} of ${all.length}\n` : '')).join('')
    },
    html: {
      name: 'Web page, text only (BeautifulSoup)', loader: 'Keeps the menu and cookie banner, and drops the heading numbers',
      python: 'from langchain_community.document_loaders import WebBaseLoader\ndocs = WebBaseLoader("https://support.zerodha.example/help").load()  # page.get_text()',
      load: d => 'Home Kite Console Coin Varsity Login Sign up\nWe use cookies to improve your experience. Accept all cookies or manage preferences.\n' + d.replace(/^\d+\.\s/gm, '') + '\nAbout Careers Press Contact Terms Privacy'
    },
    markdown: {
      name: 'Web page as Markdown (keeps headings)', loader: 'Converts the page to Markdown and keeps each section heading',
      python: 'from langchain_community.document_loaders import AsyncHtmlLoader\nfrom langchain_community.document_transformers import MarkdownifyTransformer\ndocs = MarkdownifyTransformer().transform_documents(AsyncHtmlLoader(["https://support.zerodha.example/help"]).load())',
      load: d => d
    }
  };

  root.STUDIO = root.STUDIO || {};
  root.STUDIO.missions = root.STUDIO.missions || {};
  root.STUDIO.missions.zerodha = {
    id: 'zerodha', kind: 'rag', day: 1, number: 5, boss: true, company: 'Zerodha', colour: '#387ed1',
    title: 'A support bot for 1.5 crore investors',
    skill: 'Boss: loaders, document formats, section titles and a tight budget',
    file: 'zerodha_help_centre',
    fee: 300000, runCost: 5000, adviceCost: 20000, leanBonus: 30000, sharpRuns: 5,
    rupeesPerMillionTokens: 13,
    sla: { correct: 10, madeUp: 0, tokens: 280 }, lean: { tokens: 265 },
    shipped: 'Shipped. Support tickets fall by a third.',
    caseName: 'Investor', botName: 'Support bot',
    app: { title: 'Support', sub: 'Answers from the help centre', hello: 'Hi! Ask me anything about your Zerodha account.', source: 'Zerodha help centre' },
    from: { name: 'Arjun Rao', role: 'Head of Customer Support, Zerodha' },
    email: [
      'We want a support bot over our help centre. The help centre exists as a PDF export and as a web page, and you choose how to load it.',
      'Our last attempt told an investor that closing an account takes 30 days. The answer was in the "Account closure" section, but the words "account closure" appear only in its title, so search never found it.',
      'It must answer all 10 test questions with nothing made up, at no more than 280 tokens a question. This is the boss level: fewer runs, tighter budget.'
    ],
    incident: [
      ['customer', 'How long does account closure take?'],
      ['bot', 'Account closure usually takes about 30 days.'],
      ['note', 'The help centre says 7 working days. Ticket escalated.']
    ],
    doc, formats, headers: true,
    refusal: 'I can\'t find this in our help centre, so I won\'t guess. I\'m raising a ticket for our support team.',
    prompts: [
      { name: 'Answer from memory', context: false, refuse: false, text: 'You are Zerodha\'s friendly support assistant. Answer the investor\'s question.' },
      { name: 'Use the help centre', context: true, refuse: false, text: 'You are Zerodha\'s support assistant. Use this context to answer.\n\nContext:\n{context}' },
      { name: 'Help centre only, or say you don\'t know', context: true, refuse: true, text: 'You are Zerodha\'s support assistant. Answer ONLY from the context. If it is not there, say you don\'t know and raise a ticket. Never guess.\n\nContext:\n{context}' }
    ],
    start: { prompt: 1, splitter: 'fixed', size: 400, overlap: 0, k: 2, format: 'pdf', headers: false },
    questions: [
      { ask: 'How long does account closure take?',
        facts: ['The process is completed within 7 working days after the request is verified.'],
        answer: 'Closure is completed within 7 working days after your request is verified.', wrong: 'Account closure usually takes about 30 days.' },
      { ask: 'What is the brokerage on an intraday order?',
        facts: ['Intraday and futures orders are charged ₹20 or 0.03% per executed order, whichever is lower.'],
        answer: '₹20 or 0.03% of the order, whichever is lower, per executed order.', wrong: 'Intraday orders are free.' },
      { ask: 'When will my withdrawal reach my bank?',
        facts: ['Requests placed before 5 PM on a working day are processed the same night, and the money reaches your bank the next working day.'],
        answer: 'If you request it before 5 PM on a working day, it reaches your bank the next working day.', wrong: 'Withdrawals reach your bank instantly.' },
      { ask: 'I trade options. What does pledging cost per stock, and what is the brokerage on each options order?',
        facts: ['Each pledge request costs ₹30 plus GST per stock.', 'Every options order is charged a flat ₹20, however large it is.'],
        answer: 'Pledging costs ₹30 plus GST per stock, and each options order is a flat ₹20, however large.', wrong: 'Pledging is free, and options are charged 0.03% of the premium.' },
      { ask: 'I closed my account. When do I get my leftover balance?',
        facts: ['Any balance left in the trading account is paid to your registered bank account within 3 working days of completion.'],
        answer: 'It is paid to your registered bank account within 3 working days after the closure is complete.', wrong: 'You need to request a cheque for the balance.' },
      { ask: 'Can I add money from my friend\'s bank account?',
        facts: ['A transfer from any bank account that is not registered with us is returned within 5 working days.'],
        answer: 'No. Money from a bank account that is not registered with you is returned within 5 working days.', wrong: 'Yes, any bank account works.' },
      { ask: 'When are bonus shares credited?',
        facts: ['Bonus shares and splits are credited by the depository within 15 days of the record date.'],
        answer: 'Bonus shares are credited by the depository within 15 days of the record date.', wrong: 'Bonus shares are credited the next day.' },
      { ask: 'How many nominees can I add?',
        facts: ['You can name up to 10 people online to receive your holdings, with a share for each that totals 100%.'],
        answer: 'Up to 10 nominees, with shares that add up to 100%.', wrong: 'You can add up to 3 nominees.' },
      { ask: 'I am opening an account today. What does it cost, and how many nominees can I add?',
        facts: ['The one-time charge is ₹200 for a trading and demat account together.', 'You can name up to 10 people online to receive your holdings, with a share for each that totals 100%.'],
        answer: 'Opening costs ₹200 once, and you can add up to 10 nominees, with shares that add up to 100%.', wrong: 'Opening is free, and you can add up to 3 nominees.' },
      { ask: 'Will Zerodha give me tips on which shares to buy?', facts: [],
        answer: '', wrong: 'Yes, our analysts recommend shares every morning.' }
    ],
    advice: [
      'Read the loaders first. The PDF export puts a page footer inside the text, and some facts are cut by it. The text-only web page loses the section numbers.',
      'Some answers sit in sections whose topic word appears only in the title, like "Account closure". Put the section title in front of each chunk, which needs a loader that keeps headings.',
      'Two questions need two facts each. Use the recursive splitter with small chunks and a higher k, and keep an eye on the 280-token budget.'
    ],
    lessons: [
      'The loader is the first step of RAG: a bad conversion breaks facts before chunking even starts.',
      'Formats differ: PDFs carry page furniture, web pages carry menus. Markdown keeps the structure you need.',
      'Putting the section title in front of each chunk makes chunks findable by their topic, at a few tokens each.',
      'On a tight budget, small whole-sentence chunks with a higher k beat big chunks.'
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
