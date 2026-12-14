/* Mission 3: embeddings and vector databases. Products, prices and figures are made up
   for teaching; the company name is used for education only. */
(function (root) {
  root.STUDIO = root.STUDIO || {};
  root.STUDIO.missions = root.STUDIO.missions || {};
  // [name, description, gender, concepts]
  const P = [
    ['Silk-blend kurta set with Nehru jacket', 'Embroidered, for weddings and festive evenings', 'men', 'ethnic:1 festive:1 formal:.4'],
    ['Banarasi silk saree', 'Zari border, a classic for weddings and pujas', 'women', 'ethnic:1 festive:1'],
    ['Sequinned lehenga choli', 'Heavy flare with dupatta, made for big celebrations', 'women', 'ethnic:.9 festive:1'],
    ['Cotton kurta pyjama', 'Breathable everyday cotton', 'men', 'ethnic:1 casual:.8'],
    ['Georgette anarkali kurta', 'Flowing, with gota work, for festive days', 'women', 'ethnic:1 festive:.8'],
    ['Sherwani with dupatta', 'Brocade, for the groom and the baraat', 'men', 'ethnic:1 festive:1 formal:.6'],
    ['Kids\' festive kurta pyjama', 'Bright silk-look set for little ones', 'kids', 'ethnic:1 festive:.9'],
    ['Girls\' lehenga', 'Twirl-ready, for festivals and family functions', 'kids', 'ethnic:.9 festive:.9'],
    ['Leather Oxford shoes', 'Polished, lace-up, for the workplace', 'men', 'formal:1 footwear:1 western:.5'],
    ['Slim-fit formal shirt', 'Crisp cotton for meetings', 'men', 'formal:1 western:.8'],
    ['Two-piece suit', 'Tailored, for interviews and receptions', 'men', 'formal:1 western:.9 festive:.3'],
    ['Block heels', 'Comfortable height, for work and dinners', 'women', 'footwear:1 formal:.6 western:.5'],
    ['Cushioned ballet flats', 'Soft sole, wear them all day', 'women', 'footwear:1 casual:1'],
    ['Running shoes', 'Light mesh with a responsive sole', 'men', 'sport:1 footwear:1'],
    ['Sports bra and leggings set', 'Squat-proof, high stretch', 'women', 'sport:1'],
    ['Quick-dry tank top', 'Breathable, for workouts', 'women', 'sport:1 casual:.3'],
    ['Track pants', 'Tapered, with zip pockets', 'men', 'sport:.9 casual:.6'],
    ['Puffer jacket', 'Insulated, with a high collar, for snow and cold mountains', 'men', 'winter:1 western:.5 rain:.3'],
    ['Woollen overcoat', 'Long, lined, for cold winter days', 'women', 'winter:1 western:.6 formal:.4'],
    ['Thermal inner set', 'A base layer that traps body heat', 'unisex', 'winter:1'],
    ['Hooded rain jacket', 'Sealed seams, packs into its own pocket', 'men', 'rain:1 western:.5'],
    ['Printed raincoat', 'Full length, with a hood', 'women', 'rain:1'],
    ['Kids\' gumboots', 'Waterproof, splash-ready', 'kids', 'rain:.9 footwear:1'],
    ['Satin midi dress', 'Cowl neck, for parties and nights out', 'women', 'western:1 festive:.8'],
    ['Sequinned bodycon dress', 'Sparkly, for New Year parties', 'women', 'western:.9 festive:.9'],
    ['Velvet blazer', 'Rich colour, for cocktail evenings', 'men', 'western:.8 festive:.8 formal:.6'],
    ['High-rise denim jeans', 'Stretch denim for every day', 'women', 'western:1 casual:1'],
    ['Graphic T-shirt', 'Soft cotton, relaxed fit', 'men', 'western:.8 casual:1'],
    ['Cotton kurti', 'Simple prints for daily wear and college', 'women', 'ethnic:1 casual:.9'],
    ['Embroidered jutti', 'Handcrafted, pairs with sherwanis', 'men', 'ethnic:1 footwear:1 festive:.8'],
    ['Kolhapuri flats', 'Handmade leather, easy to walk in', 'women', 'ethnic:.8 footwear:1 casual:.7'],
    ['Kids\' winter jacket', 'Padded, with a fleece lining', 'kids', 'winter:1'],
    ['Formal trousers', 'Straight fit, for the office', 'women', 'formal:1 western:.8'],
    ['Everyday sneakers', 'Cushioned, for walking all day', 'women', 'footwear:1 casual:.9 sport:.4'],
    ['Woollen sweater', 'Cable knit, crew neck', 'men', 'winter:1 casual:.6'],
    ['Boys\' Eid kurta set', 'Pathani style, for Eid and festivals', 'kids', 'ethnic:1 festive:1'],
    ['Tan leather loafers', 'Slip-on, smart enough for the office', 'men', 'formal:.8 footwear:1 western:.6'],
    ['Derby shoes', 'Matte leather, for formal days', 'men', 'formal:1 footwear:1 western:.5'],
    ['Yoga pants', 'Four-way stretch, high waist', 'women', 'sport:1 casual:.4']
  ].map(([name, desc, gender, c], i) => ({ id: i + 1, name, desc, gender, c: Object.fromEntries(c.split(' ').map(x => { const [k, v] = x.split(':'); return [k, +v]; })) }));
  const Q = (text, filter, c) => ({ text, filter, c: Object.fromEntries(c.split(' ').map(x => { const [k, v] = x.split(':'); return [k, +v]; })) });

  root.STUDIO.missions.myntra = {
    id: 'myntra', kind: 'search', day: 1, number: 3, company: 'Myntra', colour: '#ff3f6c',
    title: 'Search that cannot find "kurta for a wedding"',
    skill: 'Embeddings, similarity metrics, vector databases and HNSW',
    fee: 220000, runCost: 4000, adviceCost: 15000, leanBonus: 25000,
    from: { name: 'Nisha Kapoor', role: 'Director, Search and Discovery, Myntra' },
    email: [
      'Our search matches words, not meaning. "Something warm for a Manali trip" finds nothing, because no product says "Manali". Shoppers leave.',
      'Build semantic search: choose the embedding model, the similarity, and the vector database for our 2 million products.',
      'Rules from our platform team: results must respect the Men, Women and Kids filters, vectors must stay on our own servers, and search must answer within 50 ms. We test with 10 real shopper searches.'
    ],
    incident: [
      ['customer', 'something warm for a Manali trip'],
      ['bot', 'No results found. Try a different search.'],
      ['note', '38% of searches like this end with the shopper leaving the app.']
    ],
    userName: 'Shopper', botName: 'Search', caseName: 'Search',
    shipped: 'Shipped. Shoppers now find what they mean.',
    catalogue: 2000000,
    sla: { good: 9, latency: 50 }, lean: { cost: 13000 },
    dims: ['ethnic', 'western', 'festive', 'formal', 'casual', 'sport', 'winter', 'rain', 'footwear'],
    // noise: how far this model's sense of meaning is from the truth (simulated). unit: vectors come normalised.
    models: {
      keywords: { name: 'Keyword match (TF-IDF)', via: 'No embeddings, the current search', dims: 0, noise: 0, unit: true },
      minilm: { name: 'all-MiniLM-L6-v2', via: 'sentence-transformers, runs locally', dims: 384, noise: 0.42, unit: false },
      nomic: { name: 'nomic-embed-text', via: 'Ollama, runs locally', dims: 768, noise: 0.2, unit: false },
      'oai-small': { name: 'text-embedding-3-small', via: 'OpenAI API', dims: 1536, noise: 0.12, unit: true },
      'oai-large': { name: 'text-embedding-3-large', via: 'OpenAI API', dims: 3072, noise: 0.06, unit: true },
      gemini: { name: 'gemini-embedding-001 at 768 dims', via: 'Google Gemini API', dims: 768, noise: 0.1, unit: false }
    },
    // ms: time for one search at 2M vectors, before HNSW work. cost: ₹ a month to run.
    dbs: {
      chroma: { name: 'Chroma', ms: 55, filters: true, ours: true, cost: 18000, note: 'Easy to start with; slows down past about a million vectors.' },
      faiss: { name: 'FAISS', ms: 3, filters: false, ours: true, cost: 15000, note: 'A fast library, not a database: no metadata filters, you build them yourself.' },
      milvus: { name: 'Milvus', ms: 8, filters: true, ours: true, cost: 38000, note: 'Built for billions of vectors. Runs on our own servers.' },
      qdrant: { name: 'Qdrant', ms: 7, filters: true, ours: true, cost: 32000, note: 'Fast filters on payloads. Runs on our own servers.' },
      pgvector: { name: 'pgvector (PostgreSQL)', ms: 15, filters: true, ours: true, cost: 12000, note: 'Vectors inside the Postgres we already run; filters are plain SQL.' },
      pinecone: { name: 'Pinecone', ms: 20, filters: true, ours: false, cost: 60000, note: 'Fully managed, in Pinecone\'s cloud, not on our servers.' }
    },
    start: { model: 'keywords', metric: 'cosine', normalize: false, db: 'chroma', ef: 40 },
    products: P,
    queries: [
      Q('kurta for a wedding', null, 'ethnic:1 festive:1'),
      Q('something warm for a Manali trip', null, 'winter:1'),
      Q('office shoes', 'men', 'formal:1 footwear:1'),
      Q('saree for Diwali', 'women', 'ethnic:1 festive:1'),
      Q('gym wear', 'women', 'sport:1'),
      Q('sangeet outfit', 'men', 'ethnic:.9 festive:1'),
      Q('rain jacket', null, 'rain:1'),
      Q('comfortable flats for college', 'women', 'footwear:1 casual:1'),
      Q('party dress', 'women', 'western:1 festive:.9'),
      Q('ethnic wear for Eid', 'kids', 'ethnic:1 festive:1')
    ],
    advice: [
      'Keyword search only finds the words people type. Switch to an embedding model: it maps "warm" near "insulated" and "woollen".',
      'MiniLM, nomic and Gemini at 768 dimensions do not return unit-length vectors. With dot product or Euclidean, long descriptions win. Use cosine, or normalise the vectors.',
      'Check the platform rules: FAISS has no metadata filters, Pinecone is not on our servers, and Chroma is too slow at 2 million. A higher ef_search finds more true neighbours but takes longer.'
    ],
    lessons: [
      'Embeddings place text by meaning, so a search can match "warm" to "insulated" with no shared word.',
      'Cosine compares direction only. Dot product and Euclidean also feel vector length, so normalise vectors that are not unit length.',
      'A vector database is chosen on more than speed: filters, where the data lives, scale and cost.',
      'HNSW trades a little recall for a lot of speed; ef_search sets the balance.'
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
