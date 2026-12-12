import assert from "node:assert/strict";
import test from "node:test";
import { computeTotals, sampleEntries } from "../src/year.mjs";

test("totals preserve half days, outcomes and separate currency ledgers", () => {
  assert.deepEqual(computeTotals(sampleEntries), {
    entries: 6,
    submitted: 4,
    placed_or_won: 2,
    did_not_submit: 2,
    unknown_result: 0,
    days_spent: 17.5,
    money_spent: { USD: 12.35, NGN: 9000 },
    prize_won: { USD: 250, NGN: 5000 },
    net_money: { USD: 237.65, NGN: -4000 },
    live_builds: 3,
    average_days_per_submitted_entry: 3.375,
  });
});

test("spend and net preserve exact hundredths", () => {
  const entries = [0.1, 0.2].map((amount) => ({
    ...sampleEntries[0],
    money_spent: { amount, currency: "USD" },
    prize_won: { amount: 0, currency: "USD" },
  }));
  const totals = computeTotals(entries);
  assert.equal(totals.money_spent.USD, 0.3);
  assert.equal(totals.net_money.USD, -0.3);
});

test("totals require one to twelve entries and leave an undefined average empty", () => {
  assert.throws(() => computeTotals([]), RangeError);
  assert.throws(() => computeTotals(Array(13).fill(sampleEntries[0])), RangeError);
  assert.equal(computeTotals(Array(12).fill(sampleEntries[0])).entries, 12);
  assert.equal(computeTotals([sampleEntries.at(-1)]).average_days_per_submitted_entry, null);
});
