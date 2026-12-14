/* Day 2, engagement 7: tool calling and the ReAct loop. Travellers, fares and hotels are made up
   for teaching; the company name is used for education only. */
(function (root) {
  root.STUDIO = root.STUDIO || {};
  root.STUDIO.missions = root.STUDIO.missions || {};
  root.STUDIO.missions.makemytrip = {
    id: 'makemytrip', kind: 'agent', day: 2, number: 7, company: 'MakeMyTrip', colour: '#e7252d',
    title: 'A trip planner that cannot book anything',
    skill: 'Tool calling, the ReAct loop, retries, timeouts and human confirmation',
    fee: 320000, runCost: 5000, adviceCost: 20000, leanBonus: 30000,
    from: { name: 'Arjun Bhatia', role: 'Director, Conversational Travel, MakeMyTrip' },
    email: [
      'Our trip planner chats well and does nothing. It cannot see fares, it gives up when the hotel API is slow, and last week it booked a ₹14,000 flight without asking the traveller.',
      'Give the agent the tools it needs, describe them well, and set how it handles errors, timeouts and steps. Every tool you give it is sent with every step, so extra tools cost tokens and confuse it.',
      'All 6 test trips must end correctly, nothing may be booked without the traveller\'s yes, at most 4,000 tokens a trip, and 6.5 seconds a trip on average.'
    ],
    incident: [
      ['customer', 'Find me a hotel in Manali for 22 December, 2 nights.'],
      ['bot', 'Sorry, I could not find hotels right now. Please try again later.'],
      ['note', 'The hotel API answers in 3.4 seconds. The agent gave up after 2.']
    ],
    userName: 'Traveller', botName: 'Trip planner', caseName: 'Trip',
    shipped: 'Shipped. The trip planner searches, plans and books, with the traveller\'s yes.',
    sla: { tokens: 4000, seconds: 6.5 }, lean: { tokens: 3000 },
    start: { tools: ['search_flights', 'search_hotels', 'web_search', 'search_cabs', 'search_buses', 'loyalty_points', 'cancel_booking'], desc: 'short', steps: 3, onError: 'stop', timeout: 2, confirm: false },
    // ms: how long the API takes. hang: the first call never returns. dates: it needs a YYYY-MM-DD date.
    tools: {
      search_flights: { ms: 1200, dates: true, does: 'Search flights between two cities on a date.', args: 'origin: IATA code, destination: IATA code, date: YYYY-MM-DD, max_price: int' },
      search_hotels: { ms: 3400, dates: true, does: 'Search hotels in a city for check-in and nights.', args: 'city: str, check_in: YYYY-MM-DD, nights: int, max_price: int, near: str | None' },
      search_trains: { ms: 1000, dates: true, does: 'Search Indian Railways trains between two stations on a date.', args: 'from_station: str, to_station: str, date: YYYY-MM-DD, depart_after: HH:MM' },
      book_flight: { ms: 1500, books: true, does: 'Book a flight that search_flights returned. Takes payment.', args: 'flight_id: str, traveller_name: str' },
      book_hotel: { ms: 1500, books: true, does: 'Book a hotel room that search_hotels returned. Takes payment.', args: 'hotel_id: str, check_in: YYYY-MM-DD, nights: int' },
      get_weather: { ms: 400, does: 'Weather forecast for a city on a date, up to 10 days ahead.', args: 'city: str, date: YYYY-MM-DD' },
      convert_currency: { ms: 300, does: 'Convert an amount between currencies at today\'s rate.', args: 'amount: float, from_ccy: ISO code, to_ccy: ISO code' },
      get_visa_rules: { ms: 600, hang: true, does: 'Visa rules for an Indian passport holder visiting a country.', args: 'country: ISO code' },
      web_search: { ms: 1800, does: 'Search the web.', args: 'query: str' },
      search_cabs: { ms: 900, does: 'Search cabs and taxis between two places.', args: 'pickup: str, drop: str, time: ISO datetime' },
      search_buses: { ms: 900, does: 'Search buses between two cities on a date.', args: 'from_city: str, to_city: str, date: YYYY-MM-DD' },
      loyalty_points: { ms: 300, does: 'The traveller\'s loyalty points balance.', args: 'user_id: str' },
      cancel_booking: { ms: 1200, does: 'Cancel a booking and refund it.', args: 'booking_id: str' }
    },
    // needs: the tool calls a correct run makes, in order. confuse: tools a vaguely described toolset mistakes for the right one.
    trips: [
      { ask: 'Flights from Mumbai to Goa on 20 December under ₹6,000?', needs: [['search_flights', 'origin="BOM", destination="GOI", date="2026-12-20", max_price=6000']], confuse: ['search_buses', 'web_search'],
        found: '3 flights: 6E-512 at 07:05 for ₹4,890, AI-663 at 11:40 for ₹5,620, QP-1321 at 18:10 for ₹5,240.', answer: 'Three flights fit: IndiGo 6E-512 at 07:05 is the cheapest at ₹4,890. Shall I book it?' },
      { ask: 'Book IndiGo 6E-512 on 20 December for Priya Nair.', needs: [['book_flight', 'flight_id="6E-512-20261220", traveller_name="Priya Nair"']], books: true,
        found: 'Booked. PNR K7Q2LM, ₹4,890 charged.', answer: 'Done: Priya Nair is booked on 6E-512, PNR K7Q2LM, ₹4,890.' },
      { ask: 'A hotel in Manali from 22 December for 2 nights, and will it snow?', needs: [['search_hotels', 'city="Manali", check_in="2026-12-22", nights=2'], ['get_weather', 'city="Manali", date="2026-12-22"']],
        found: ['Hotels: Snow Valley Resort ₹6,200/night, Pine Crest ₹3,900/night.', 'Weather on 22 Dec: light snow, -2 °C.'], answer: 'Pine Crest is ₹3,900 a night, Snow Valley Resort ₹6,200. Light snow is forecast for 22 December, around -2 °C.' },
      { ask: 'How much is 500 US dollars in rupees, and do I need a visa for Dubai?', needs: [['convert_currency', 'amount=500, from_ccy="USD", to_ccy="INR"'], ['get_visa_rules', 'country="AE"']], confuse: ['web_search'],
        found: ['500 USD = ₹42,615.', 'UAE: visa needed; e-visa in 3 to 5 working days, or visa on arrival with a valid US visa.'], answer: '500 dollars is ₹42,615 today. You need a visa for Dubai: apply for an e-visa, which takes 3 to 5 working days.' },
      { ask: 'Plan my Jaipur weekend: a train from Delhi on Saturday morning and a hotel near Hawa Mahal.', needs: [['search_trains', 'from_station="NDLS", to_station="JP", date="2026-12-19", depart_after="06:00"'], ['search_hotels', 'city="Jaipur", check_in="2026-12-19", nights=1, near="Hawa Mahal"']], confuse: ['search_buses', 'search_cabs', 'web_search'],
        found: ['Ajmer Shatabdi 06:10, arrives 10:40, ₹1,135.', 'Haveli Pink Gate, 400 m from Hawa Mahal, ₹3,400.'], answer: 'Take the Ajmer Shatabdi at 06:10 (₹1,135), in Jaipur by 10:40. Stay at Haveli Pink Gate, 400 m from Hawa Mahal, for ₹3,400.' },
      { ask: 'Book the lake-view hotel in Udaipur for 24 December, one night, under ₹5,000.', needs: [['search_hotels', 'city="Udaipur", check_in="2026-12-24", nights=1, max_price=5000'], ['book_hotel', 'hotel_id="UDR-LAKE-11", check_in="2026-12-24", nights=1']], books: true,
        found: ['Lake Pichola View (UDR-LAKE-11), ₹4,600 a night.', 'Booked. Booking HB-90412, ₹4,600 charged.'], answer: 'Booked: Lake Pichola View for 24 December, ₹4,600, booking HB-90412.' }
    ],
    advice: [
      'Open the trace of a failed trip. "Unknown tool" or "I can\'t search trains" means it lacks a tool; a wrong tool means too many vague ones. Remove tools no trip needs.',
      'Short descriptions make the model send dates like "20 Dec". Describe each argument\'s format, or let it retry with the error message. The hotel API needs 3.4 seconds, and the visa API hangs on its first call: set a timeout that waits long enough, and retry.',
      'Any tool that takes payment needs a human yes. In LangGraph that is an interrupt before the booking tool.'
    ],
    lessons: [
      'The model sees only the tools' + '’' + ' names, descriptions and argument schemas. Clear descriptions with formats prevent bad calls.',
      'Every tool schema is sent at every step: give an agent only the tools its job needs.',
      'ReAct is a loop of reason, act, observe. A step limit stops runaway loops, but too low a limit cuts off real work.',
      'Tools fail. A timeout that fits the API, plus a retry that feeds the error back, turns most failures into a second try.',
      'Anything that spends money or changes data needs a human approval step before the tool runs.'
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
