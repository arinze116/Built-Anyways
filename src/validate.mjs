export const RESULTS = [
  'Won',
  'Placed',
  'Submitted, did not place',
  'Built, did not submit',
  'Registered, did not build',
  'Unknown, GitHub only',
];

const clean = (v, max) => (typeof v === 'string' ? v.replaceAll('\u2014', '-').trim().slice(0, max) : '');

function money(value, field, errors) {
  if (value === undefined || value === null || value === '') return undefined;
  const amount = Number(value.amount);
  if (!['USD', 'NGN'].includes(value.currency) || !Number.isFinite(amount) || amount < 0 || amount > 100_000_000) {
    errors.push(`${field} must be a non-negative amount in USD or NGN.`);
    return undefined;
  }
  if (amount === 0) return undefined;
  return { currency: value.currency, amount: Math.round(amount * 100) / 100 };
}

function url(value, field, errors) {
  const text = clean(value, 300);
  if (!text) return undefined;
  try {
    const parsed = new URL(text);
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('protocol');
    return parsed.href;
  } catch {
    errors.push(`${field} must be a valid http or https link.`);
    return undefined;
  }
}

// Server-side validation. Returns { entries, errors } with cleaned entries.
// Only known fields survive; lengths are capped; numbers are bounded.
export function validateEntries(input) {
  const errors = [];
  if (!Array.isArray(input) || input.length < 1 || input.length > 12) {
    return { entries: [], errors: ['Add between one and twelve entries.'] };
  }
  const entries = input.map((raw, i) => {
    const at = `Entry ${i + 1}`;
    const entry = {};
    entry.event_name = clean(raw?.event_name, 80);
    if (!entry.event_name) errors.push(`${at}: event name is required.`);
    entry.month = Number(raw?.month);
    if (!Number.isInteger(entry.month) || entry.month < 1 || entry.month > 12) {
      errors.push(`${at}: choose a month.`);
    }
    entry.build = clean(raw?.build, 240);
    if (!entry.build) errors.push(`${at}: say what you built.`);
    entry.days_spent = Number(raw?.days_spent);
    if (!Number.isFinite(entry.days_spent) || entry.days_spent < 0 || entry.days_spent > 120) {
      errors.push(`${at}: days spent must be between 0 and 120.`);
    }
    entry.result = clean(raw?.result, 40);
    if (!RESULTS.includes(entry.result)) errors.push(`${at}: choose a result.`);
    entry.still_live = raw?.still_live === true || raw?.still_live === 'yes';
    const spent = money(raw?.money_spent, `${at} money spent`, errors);
    if (spent) entry.money_spent = spent;
    const prize = money(raw?.prize_won, `${at} prize won`, errors);
    if (prize) entry.prize_won = prize;
    const liveUrl = url(raw?.live_url, `${at} live link`, errors);
    if (liveUrl) entry.live_url = liveUrl;
    const repoUrl = url(raw?.repo_url, `${at} repo link`, errors);
    if (repoUrl) entry.repo_url = repoUrl;
    const gave = clean(raw?.gave_you, 240);
    if (gave) entry.gave_you = gave;
    const lesson = clean(raw?.hardest_lesson, 240);
    if (lesson) entry.hardest_lesson = lesson;
    if (raw?.source === 'github') entry.source = 'github';
    const again = clean(raw?.would_enter_again, 30);
    if (again) {
      if (!['yes', 'no', 'only if it changes'].includes(again)) {
        errors.push(`${at}: would-enter-again must be yes, no, or only if it changes.`);
      } else entry.would_enter_again = again;
    }
    return entry;
  });
  return { entries: errors.length ? [] : entries, errors };
}

const CALLS = ['Keep alive', 'Turn into client proof', 'Archive with pride', 'Kill it kindly'];

// Loose shape check for a report being saved. The report was already
// strictly validated when generated; this stops junk rows in the database.
export function validateReport(report, entries) {
  const errors = [];
  if (!report || typeof report !== 'object') return ['Report is missing.'];
  if (!clean(report.verdict_stamp, 80)) errors.push('Report verdict stamp is missing.');
  if (!Array.isArray(report.chapters) || report.chapters.length !== 3) errors.push('Report needs three chapters.');
  if (!Array.isArray(report.patterns) || report.patterns.length < 2 || report.patterns.length > 4) {
    errors.push('Report needs two to four patterns.');
  }
  if (!Array.isArray(report.salvage) || report.salvage.length !== entries.length
    || report.salvage.some((row) => !CALLS.includes(row?.call))) {
    errors.push('Report salvage rows must match the entries.');
  }
  if (!Array.isArray(report.proof_bullets) || report.proof_bullets.length !== 5) {
    errors.push('Report needs five proof bullets.');
  }
  if (JSON.stringify(report).length > 32_768) errors.push('Report is too large to save.');
  return errors;
}
