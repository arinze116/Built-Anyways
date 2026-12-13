import assert from 'node:assert/strict';
import test from 'node:test';
import { pingGateway, runAutopsy } from '../src/autopsy.mjs';
import { computeTotals, sampleEntries } from '../src/year.mjs';

const entries = [{
  event_name: 'Patch Night',
  month: 'March',
  build: 'A route planner',
  days_spent: 1.5,
  money_spent: { currency: 'USD', amount: 3 },
  result: 'Built, did not submit',
  prize_won: { currency: 'USD', amount: 0 },
  still_live: false,
  hardest_lesson: 'Test the export first',
}];
const totals = { entries: 1, total_days: 1.5 };
const env = {
  OPENAI_API_KEY: 'fixture-secret-not-a-provider-key',
  NETLIFY_AI_GATEWAY_KEY: 'fixture-secret-not-a-provider-key',
  NETLIFY_AI_GATEWAY_URL: 'https://gateway.example.test',
  OPENAI_BASE_URL: 'https://gateway.example.test/v1/',
};

function sampleReport() {
  const body = 'Patch Night gave you a route planner and a clear lesson about the end of a build. The export path needed attention first. Put that path at the start of the next prototype, then decide what deserves to survive.';
  return {
    verdict_stamp: 'Keep the useful part',
    verdict_line: 'The route planner has more to teach you.',
    chapters: [
      { title: 'Starting point', body },
      { title: 'What caught', body },
      { title: 'What is left', body },
    ],
    patterns: [
      {
        title: 'Build before polish',
        finding: 'The experiment yielded a route planner.',
        evidence: ['Patch Night: Build: A route planner'],
        cost: 'The prototype claimed time that could have gone into the export.',
      },
      {
        title: 'Test the ending',
        finding: 'The export path needs to be exercised early.',
        evidence: ['Patch Night: Hardest lesson: Test the export first'],
        cost: 'The export still needs a test you can repeat.',
      },
    ],
    salvage: [{
      event_name: 'Patch Night',
      call: 'Kill it kindly',
      reason: 'The export lesson is worth keeping.',
      next_action: 'Write down the first export test (20 minutes)',
      keep_this: 'The export lesson',
    }],
    proof_bullets: [
      'I built a route planner.',
      'I identified the export as the first path to test.',
      'I can explain the smallest useful part of the route planner.',
      'I can show what the route planner attempted.',
      'I recorded the export lesson for the next build.',
    ],
    one_rule: 'I test the export before I polish the demo.',
    share_post: 'Patch Night gave me a route planner\u2014and a lesson I can use again.',
  };
}

function completion(content, overrides = {}) {
  return {
    model: 'gpt-4.1-mini-2025-04-14',
    usage: { prompt_tokens: 70, completion_tokens: 42, total_tokens: 112 },
    choices: [{ finish_reason: 'stop', message: { content } }],
    ...overrides,
  };
}

function fakeClient(create) {
  return { chat: { completions: { create } } };
}

test('R-GATEWAY-IDENTITY sends a strict report request through the SDK and returns sanitized metadata', async () => {
  let calls = 0;
  const client = fakeClient(async (params, options) => {
    calls += 1;
    assert.equal(options.maxRetries, 0, 'SDK retries could double-spend Gateway credits');
    assert.ok(options.signal instanceof AbortSignal);
    assert.equal(params.model, 'gpt-4.1-mini');
    assert.equal(params.response_format.type, 'json_schema');
    assert.equal(params.response_format.json_schema.strict, true);
    assert.ok(params.max_completion_tokens > 0 && params.max_completion_tokens <= 4000);
    const facts = JSON.parse(params.messages.at(-1).content);
    assert.deepEqual(facts.totals, totals);
    assert.deepEqual(facts.entries, entries);
    return completion(JSON.stringify(sampleReport()));
  });
  const result = await runAutopsy({ entries, totals }, { env, client });
  assert.equal(calls, 1);
  assert.equal(result.report.verdict_stamp, 'Keep the useful part');
  assert.doesNotMatch(JSON.stringify(result), /\u2014|fixture-secret/);
  assert.deepEqual(result.gateway, {
    hostname: 'gateway.example.test',
    model: 'gpt-4.1-mini-2025-04-14',
    apiPath: '/v1/chat/completions',
    attempts: 1,
    usage: { inputTokens: 70, outputTokens: 42, totalTokens: 112 },
  });
});

test('R-GATEWAY-IDENTITY accepts a prefixed injected base URL on the gateway origin', async () => {
  for (const base of ['https://gateway.example.test/openai', 'https://gateway.example.test/openai/v1/']) {
    const result = await runAutopsy({ entries, totals }, {
      env: { ...env, OPENAI_BASE_URL: base },
      client: fakeClient(async () => completion(JSON.stringify(sampleReport()))),
    });
    assert.equal(result.gateway.hostname, 'gateway.example.test');
  }
});

test('R-GATEWAY-IDENTITY stops before fetching if the configured provider is outside the injected gateway origin', async () => {
  let calls = 0;
  const client = fakeClient(async () => {
    calls += 1;
    return completion(JSON.stringify(sampleReport()));
  });
  const outsideGateway = { ...env, OPENAI_BASE_URL: 'https://api.openai.com/v1' };
  const error = await runAutopsy({ entries, totals }, { env: outsideGateway, client }).catch((failure) => failure);
  assert.equal(calls, 0, 'a mismatched provider must receive zero requests');
  assert.equal(error.code, 'gateway_config');
});

test('R-GATEWAY-SCHEMA drops a finding when none of its citations match a source fact', async () => {
  const report = sampleReport();
  report.patterns.push({
    ...report.patterns[0],
    title: 'Fabricated customer',
    evidence: ['Patch Night: What it gave you: A client'],
  });
  const result = await runAutopsy({ entries, totals }, {
    env,
    client: fakeClient(async () => completion(JSON.stringify(report))),
  });
  assert.deepEqual(result.report.patterns.map(({ title }) => title), ['Build before polish', 'Test the ending']);
  assert.equal(result.gateway.attempts, 1);
});

test('R-GATEWAY-SCHEMA preserves per-entry salvage when two entries have the same name', async () => {
  const repeatedEvent = { ...entries[0], month: 'July', build: 'A socket monitor' };
  const report = sampleReport();
  report.salvage.push({
    event_name: 'Patch Night',
    call: 'Archive with pride',
    reason: 'The socket monitor is useful for reference.',
    next_action: 'Document a local setup (40 minutes)',
    keep_this: '',
  });
  const input = { entries: [...entries, repeatedEvent], totals };
  const result = await runAutopsy(input, { env, client: fakeClient(async () => completion(JSON.stringify(report))) });
  assert.deepEqual(result.report.salvage.map(({ call }) => call), ['Kill it kindly', 'Archive with pride']);
  report.salvage.pop();
  const repaired = await runAutopsy(input, { env, client: fakeClient(async () => completion(JSON.stringify(report))) });
  assert.equal(repaired.report.salvage.length, 2);
});

test('R-GATEWAY-SCHEMA repairs invented narrative numbers and unbounded actions in code', async () => {
  const broken = [
    (report) => { report.verdict_line = 'I acquired 800 users.'; },
    (report) => { report.salvage[0].next_action = 'Write a spec (121 minutes)'; },
  ];
  for (const damage of broken) {
    const report = sampleReport();
    damage(report);
    const result = await runAutopsy({ entries, totals }, {
      env,
      client: fakeClient(async () => completion(JSON.stringify(report))),
    });
    assert.doesNotMatch(JSON.stringify(result.report), /800|121 minutes/);
  }
});

test('R-GATEWAY-RETRY repairs malformed JSON once without replaying the invalid output as input', async () => {
  const bodies = [];
  const client = fakeClient(async (params) => {
    bodies.push(params);
    const content = bodies.length === 1 ? 'bad response with unique marker' : JSON.stringify(sampleReport());
    return completion(content);
  });
  const result = await runAutopsy({ entries, totals }, { env, client });
  assert.equal(bodies.length, 2);
  assert.match(bodies[1].messages[0].content, /previous response|repair/i);
  assert.doesNotMatch(JSON.stringify(bodies[1].messages), /unique marker/);
  assert.deepEqual(result.gateway.usage, { inputTokens: 140, outputTokens: 84, totalTokens: 224 });
});

test('R-GATEWAY-RETRY stops after two invalid responses', async () => {
  let calls = 0;
  const client = fakeClient(async () => {
    calls += 1;
    return completion('unstructured');
  });
  const error = await runAutopsy({ entries, totals }, { env, client }).catch((failure) => failure);
  assert.equal(calls, 2, 'one invalid first attempt permits only one repair call');
  assert.equal(error.code, 'invalid_report');
  assert.equal(error.gateway.attempts, 2);
});

test('R-GATEWAY-RETRY surfaces a rejected provider request without retrying or exposing its body', async () => {
  let calls = 0;
  const client = fakeClient(async () => {
    calls += 1;
    throw Object.assign(new Error('upstream-canary'), { status: 401, code: 'invalid_api_key' });
  });
  const error = await runAutopsy({ entries, totals }, { env, client }).catch((failure) => failure);
  assert.equal(calls, 1);
  assert.equal(error.code, 'gateway_rejected');
  assert.equal(error.providerStatus, 401);
  assert.equal(error.providerCode, 'invalid_api_key');
  assert.doesNotMatch(`${error.message} ${JSON.stringify(error)}`, /upstream-canary/);
});

test('R-GATEWAY-TIMEOUT aborts a slow request within the configured budget without retrying', async () => {
  let calls = 0;
  let aborted = false;
  const client = fakeClient(async (_params, { signal }) => {
    calls += 1;
    return new Promise((resolve, reject) => {
      const fallback = setTimeout(() => resolve(completion(JSON.stringify(sampleReport()))), 100);
      signal?.addEventListener('abort', () => {
        aborted = true;
        clearTimeout(fallback);
        reject(signal.reason);
      }, { once: true });
    });
  });
  const error = await runAutopsy({ entries, totals }, { env, client, timeoutMs: 10 }).catch((failure) => failure);
  assert.equal(aborted, true, 'the stalled request must be aborted before it can finish');
  assert.equal(calls, 1);
  assert.equal(error.code, 'gateway_unavailable');
});

test('R-GATEWAY-TIMEOUT gives validation repair one shared twenty-three-second deadline', async (t) => {
  const deadline = new AbortController();
  const timer = t.mock.method(AbortSignal, 'timeout', () => deadline.signal);
  const attemptSignals = [];
  const client = fakeClient(async (_params, { signal }) => {
    attemptSignals.push(signal);
    return completion('malformed report');
  });
  await assert.rejects(runAutopsy({ entries, totals }, { env, client }), {
    code: 'invalid_report',
  });
  assert.deepEqual(attemptSignals, [deadline.signal, deadline.signal]);
  assert.deepEqual(timer.mock.calls.map(({ arguments: args }) => args), [[23_000]]);
});

test('R-GATEWAY-CAP rejects a provider envelope larger than the response byte budget', async () => {
  let calls = 0;
  const client = fakeClient(async () => {
    calls += 1;
    return completion(JSON.stringify(sampleReport()), { ignored: 'x'.repeat(80_000) });
  });
  await assert.rejects(runAutopsy({ entries, totals }, { env, client }), { code: 'invalid_report' });
  assert.equal(calls, 2);
});

function reportForProof(proofEntries) {
  const report = sampleReport();
  report.patterns = proofEntries.slice(0, 2).map(({ event_name, build }) => ({
    title: 'Start with a task that matters',
    finding: 'The build had a workflow you could try away from the event.',
    evidence: [`${event_name}: Build: ${build}`],
    cost: 'Time spent making a demo took time away from testing the workflow.',
  }));
  report.salvage = proofEntries.map(({ event_name }) => ({
    event_name,
    call: 'Kill it kindly',
    reason: 'The work can inform a smaller experiment after this event.',
    next_action: 'Write a short note about the first test you would run (30 minutes)',
    keep_this: 'The build notes and the first test idea.',
  }));
  return report;
}

test('R-GATEWAY-CAP budgets a complete report for six and twelve salvage rows', async () => {
  for (const [proofEntries, tokenCap] of [[sampleEntries, 860], [[...sampleEntries, ...sampleEntries], 1070]]) {
    const report = reportForProof(proofEntries);
    let requestedCap;
    const result = await runAutopsy({ entries: proofEntries, totals: computeTotals(proofEntries) }, {
      env,
      client: fakeClient(async (params) => {
        requestedCap = params.max_completion_tokens;
        return completion(JSON.stringify(report));
      }),
    });
    assert.equal(requestedCap, tokenCap);
    assert.equal(result.report.chapters.length, 3);
    assert.equal(result.report.patterns.length, 2);
    assert.equal(result.report.salvage.length, proofEntries.length);
    assert.equal(result.report.proof_bullets.length, 5);
  }
});

test('R-GATEWAY-PING sends one tiny completion and reports model, usage and env presence', async () => {
  let calls = 0;
  const client = fakeClient(async (params, options) => {
    calls += 1;
    assert.equal(params.model, 'gpt-4.1-mini');
    assert.ok(params.max_completion_tokens <= 16);
    assert.equal(options.maxRetries, 0);
    return completion('OK');
  });
  const result = await pingGateway({ env, client });
  assert.equal(calls, 1);
  assert.equal(result.ok, true);
  assert.equal(result.gateway.model, 'gpt-4.1-mini-2025-04-14');
  assert.deepEqual(result.env_present, {
    OPENAI_API_KEY: true,
    OPENAI_BASE_URL: true,
    NETLIFY_AI_GATEWAY_KEY: true,
    NETLIFY_AI_GATEWAY_URL: true,
  });
  assert.doesNotMatch(JSON.stringify(result), /fixture-secret/);
});

test('R-GATEWAY-PING reports missing injected env names without values', async () => {
  const error = await pingGateway({
    env: {},
    client: fakeClient(async () => { throw new Error('must not be called'); }),
  }).catch((failure) => failure);
  assert.equal(error.code, 'gateway_config');
  assert.deepEqual(error.envPresent, {
    OPENAI_API_KEY: false,
    OPENAI_BASE_URL: false,
    NETLIFY_AI_GATEWAY_KEY: false,
    NETLIFY_AI_GATEWAY_URL: false,
  });
});

test('salvage_retention repair fills empty keep_this from the entry lesson', async () => {
  const report = sampleReport();
  report.salvage[0].keep_this = '';
  const result = await runAutopsy({ entries, totals }, {
    env,
    client: fakeClient(async () => completion(JSON.stringify(report))),
  });
  assert.equal(result.report.salvage[0].keep_this, 'Keep this: Test the export first');
  assert.equal(result.gateway.attempts, 1);
});


test('R-GATEWAY-SHAPE repairs a twelve-entry report with shape errors in one attempt', async () => {
  const many = Array.from({ length: 12 }, (_, i) => ({
    ...entries[0], event_name: `Build ${i}`, build: 'x'.repeat(300),
    gave_you: 'y'.repeat(300), result: 'Unknown, GitHub only',
  }));
  const report = sampleReport();
  report.verdict_stamp = 'one two three four five six seven';
  report.chapters = report.chapters.map(() => ({ title: 'T', body: 'short body with 99 claims' }));
  report.patterns = [{ title: 'P', finding: 'f', evidence: ['not real evidence'], cost: 'c' }];
  report.salvage = many.slice(0, 10).map((e) => ({
    event_name: e.event_name, call: 'Kill it kindly', reason: '', next_action: 'Do a thing', keep_this: '',
  }));
  let calls = 0;
  const result = await runAutopsy(
    { entries: many, totals: computeTotals(many) },
    { env, client: fakeClient(async () => { calls += 1; return completion(JSON.stringify(report)); }) },
  );
  assert.equal(calls, 1);
  assert.equal(result.report.salvage.length, 12);
  assert.equal(result.report.patterns.length, 2);
  assert.ok(result.report.salvage.every((r) => /\(30 minutes\)$/.test(r.next_action) && (r.call !== 'Kill it kindly' || r.keep_this)));
  assert.doesNotMatch(JSON.stringify(result.report.chapters), /99/);
});
