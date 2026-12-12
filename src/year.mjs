const submittedResults = new Set(["Won", "Placed", "Submitted, did not place"]);
const placingResults = new Set(["Won", "Placed"]);

function addMoney(totals, money) {
  if (money) totals[money.currency] += Math.round(money.amount * 100);
}

export function computeTotals(entries) {
  if (entries.length < 1 || entries.length > 12) {
    throw new RangeError("Add between one and twelve entries.");
  }

  let days = 0;
  let submittedDays = 0;
  let submitted = 0;
  let unknown = 0;
  let placed = 0;
  let live = 0;
  const spend = { USD: 0, NGN: 0 };
  const prizes = { USD: 0, NGN: 0 };

  for (const entry of entries) {
    days += entry.days_spent;
    if (submittedResults.has(entry.result)) {
      submitted += 1;
      submittedDays += entry.days_spent;
    }
    if (placingResults.has(entry.result)) placed += 1;
    if (entry.result === "Unknown, GitHub only") unknown += 1;
    if (entry.still_live) live += 1;
    addMoney(spend, entry.money_spent);
    addMoney(prizes, entry.prize_won);
  }

  return {
    entries: entries.length,
    submitted,
    placed_or_won: placed,
    did_not_submit: entries.length - submitted - unknown,
    unknown_result: unknown,
    days_spent: days,
    money_spent: { USD: spend.USD / 100, NGN: spend.NGN / 100 },
    prize_won: { USD: prizes.USD / 100, NGN: prizes.NGN / 100 },
    net_money: {
      USD: (prizes.USD - spend.USD) / 100,
      NGN: (prizes.NGN - spend.NGN) / 100,
    },
    live_builds: live,
    average_days_per_submitted_entry: submitted ? submittedDays / submitted : null,
  };
}

export const sampleEntries = [
  {
    event_name: "Lantern Tools Sprint",
    month: 2,
    build: "A checklist that helps small repair shops hand over jobs.",
    days_spent: 4.5,
    money_spent: { currency: "USD", amount: 5.1 },
    result: "Won",
    prize_won: { currency: "USD", amount: 250 },
    still_live: true,
    gave_you: "A reusable checklist component.",
    hardest_lesson: "Test the handover before adding export.",
    would_enter_again: "yes",
  },
  {
    event_name: "Side Street Data Jam",
    month: 4,
    build: "A parser that cleans inconsistent inventory spreadsheets.",
    days_spent: 3,
    money_spent: { currency: "NGN", amount: 6000 },
    result: "Placed",
    prize_won: { currency: "NGN", amount: 5000 },
    still_live: false,
    gave_you: "A reusable parser and test fixtures.",
    hardest_lesson: "Empty cells broke the demo.",
  },
  {
    event_name: "Wide Field Build Weekend",
    month: 6,
    build: "A board for finding overlapping repair appointments.",
    days_spent: 4,
    money_spent: { currency: "USD", amount: 7.25 },
    result: "Submitted, did not place",
    still_live: true,
    gave_you: "A public demo and a useful filter.",
    hardest_lesson: "Polished the calendar before checking the booking flow.",
  },
  {
    event_name: "Folding Chair Civic Sprint",
    month: 8,
    build: "A list that turns community meeting notes into assigned tasks.",
    days_spent: 2,
    result: "Submitted, did not place",
    still_live: false,
    hardest_lesson: "The demo depended on sample data I prepared by hand.",
  },
  {
    event_name: "After Hours Interface Jam",
    month: 10,
    build: "A working library of mobile forms for repair bookings.",
    days_spent: 4,
    money_spent: { currency: "NGN", amount: 3000 },
    result: "Built, did not submit",
    still_live: true,
    gave_you: "Reusable form components.",
    hardest_lesson: "Stacked deadlines and missed the upload.",
    would_enter_again: "only if it changes",
  },
  {
    event_name: "Porchlight Open Build",
    month: 11,
    build: "Planned a browser tool for repeat bookings.",
    days_spent: 0,
    result: "Registered, did not build",
    still_live: false,
    hardest_lesson: "I could not name a use for it after the event.",
    would_enter_again: "no",
  },
];
