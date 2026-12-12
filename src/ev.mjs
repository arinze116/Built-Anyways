// Next-bet expected value. Deterministic code only, working shown.
// Day value is optional with no default: time is never priced silently.
export function priceNextBet(input) {
  const errors = [];
  const num = (v) => Number(v);
  const prizePool = num(input?.prize_pool);
  const prizes = num(input?.prizes);
  const entrants = num(input?.entrants);
  const days = num(input?.days);
  const entryCost = input?.entry_cost === '' || input?.entry_cost == null ? 0 : num(input.entry_cost);
  const dayValue = input?.day_value === '' || input?.day_value == null ? null : num(input.day_value);
  if (!Number.isFinite(prizePool) || prizePool < 0) errors.push('Prize pool must be zero or more.');
  if (!Number.isInteger(prizes) || prizes < 1) errors.push('Number of prizes must be at least one.');
  if (!Number.isInteger(entrants) || entrants < 1) errors.push('Expected entrants must be at least one.');
  if (!Number.isFinite(days) || days <= 0 || days > 60) errors.push('Days it will cost must be between 0 and 60.');
  if (!Number.isFinite(entryCost) || entryCost < 0) errors.push('Entry cost must be zero or more.');
  if (dayValue !== null && (!Number.isFinite(dayValue) || dayValue < 0)) errors.push('Day value must be zero or more.');
  if (errors.length) return { errors };

  const chance = Math.min(prizes / entrants, 1);
  const averagePrize = prizePool / prizes;
  const expectedPrize = chance * averagePrize;
  const timeCost = dayValue === null ? null : days * dayValue;
  const totalCost = entryCost + (timeCost ?? 0);
  const net = expectedPrize - totalCost;
  const freeToBuild = input?.free_to_build === true;
  const worthIfLoses = input?.worth_if_loses === true;

  const conditions = [];
  if (!freeToBuild) conditions.push('Only enter if the build costs nothing beyond your time.');
  if (!worthIfLoses) conditions.push('Only enter if you reshape the build so it is worth having with no prize.');
  if (entrants >= 500) conditions.push('Pick the smallest track you honestly fit, not the headline track.');
  if (days > 5) conditions.push(`Cap the build at ${Math.max(2, Math.floor(days / 2))} days and protect the core journey first.`);
  if (dayValue === null) conditions.push('Price one day of your time and run this again before deciding.');
  if (dayValue !== null && net < 0) conditions.push('Only enter if the build itself, not the prize, justifies the days.');
  if (!conditions.length) conditions.push('Only enter with a hard day cap and the core journey built first.');

  let verdict;
  if (!freeToBuild && !worthIfLoses) verdict = 'Skip';
  else if (dayValue !== null && net > totalCost * 0.5 && freeToBuild && worthIfLoses && entrants < 500) verdict = 'Enter';
  else if (dayValue !== null && net < -totalCost && !worthIfLoses) verdict = 'Skip';
  else if (entrants >= 2000 && expectedPrize < entryCost + (timeCost ?? 0) && !worthIfLoses) verdict = 'Skip';
  else verdict = 'Enter only if';

  return {
    errors: [],
    event_name: String(input?.event_name ?? '').slice(0, 80),
    currency: ['USD', 'NGN'].includes(input?.currency) ? input.currency : 'USD',
    chance_fraction: `${prizes} of ${entrants}`,
    chance_percent: Math.round(chance * 1000) / 10,
    average_prize: Math.round(averagePrize * 100) / 100,
    expected_prize: Math.round(expectedPrize * 100) / 100,
    days,
    entry_cost: entryCost,
    day_value: dayValue,
    time_cost: timeCost === null ? null : Math.round(timeCost * 100) / 100,
    net: Math.round(net * 100) / 100,
    free_to_build: freeToBuild,
    worth_if_loses: worthIfLoses,
    verdict,
    conditions: verdict === 'Enter' ? [] : conditions,
    note: 'Real prizes are uneven and fields are not random. This prices the bet roughly. It does not forecast a win.',
  };
}
