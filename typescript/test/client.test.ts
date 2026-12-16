import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BATCH_MAX_ITEMS,
  FACILITY_KINDS,
  KorzyClient,
  KorzyError,
  LAYER_CREDITS,
  LAYER_IDS,
  PARCEL_FIELD_GROUPS,
} from '../dist/index.js';

function jsonRes(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

test('generated OpenAPI metadata includes all 48 layers, field groups, and facility kinds', () => {
  assert.equal(LAYER_IDS.length, 48);
  assert.equal(LAYER_CREDITS.parcel, 0);
  assert.equal(LAYER_CREDITS.flood_zone, 1);
  assert.equal(LAYER_CREDITS.substations, 1);
  assert.equal(BATCH_MAX_ITEMS, 25);
  assert.ok(PARCEL_FIELD_GROUPS.includes('owner'));
  assert.deepEqual(FACILITY_KINDS.petroleum_facilities, ['refinery', 'terminal']);
  assert.ok(FACILITY_KINDS.natural_gas_facilities.includes('lng_terminal'));
});

test('constructor reads KORZY_API_KEY from env and throws typed error if missing', () => {
  const prev = process.env.KORZY_API_KEY;
  try {
    delete process.env.KORZY_API_KEY;
    assert.throws(
      () => new KorzyClient(),
      (err: unknown) => err instanceof KorzyError && err.code === 'missing_api_key',
    );

    process.env.KORZY_API_KEY = 'korzy_env_test_key';
    const client = new KorzyClient({
      fetch: async (_url, init) => {
        const headers = init?.headers as Record<string, string>;
        assert.equal(headers.Authorization, 'Bearer korzy_env_test_key');
        return jsonRes({
          lookup: { credits: 1, max_parcels: 20, batch_max_items: 25 },
          parcel: { field_groups: {}, default_field_groups: [], includes: {} },
          layers: [],
          records: { credits: 1 },
          ask: { credits: 10, per_org_per_minute: 6, per_org_per_day: 200 },
          support: { credits: 0, per_org_per_hour: 10, per_org_per_day: 30, message_max: 4000 },
        });
      },
    });
    return client.getLayers().then(res => assert.equal(res.lookup.batch_max_items, 25));
  } finally {
    if (prev === undefined) delete process.env.KORZY_API_KEY;
    else process.env.KORZY_API_KEY = prev;
  }
});

test('lookup, geocode, reverseGeocode, batch, getRecord, ask, and submitSupport hit exact OpenAPI paths', async () => {
  const calls: Array<{ method: string; url: string; body: unknown }> = [];

  const mockFetch: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const method = init?.method ?? 'GET';
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    calls.push({ method, url, body });

    if (url.endsWith('/v1/lookup')) {
      return jsonRes({
        point: { longitude: -78.627, latitude: 35.7999 },
        at: { parcel: [{ id: 'parcel:37183-abc', name: '714 MORDECAI TOWNE PL', props: { zoning_code: 'R-10-CU' }, as_of: '2026-11-16' }] },
        near: {},
        coverage: {},
        credits: { charged: 3, refunded: 0 },
        request_id: 'req-lookup',
      });
    }
    if (url.endsWith('/v1/batch')) {
      return jsonRes({
        results: [{ point: { longitude: -78.627, latitude: 35.7999 }, at: {}, near: {}, coverage: {} }],
        credits: { charged: 2, refunded: 0 },
        request_id: 'req-batch',
      });
    }
    if (url.includes('/v1/records/')) {
      assert.ok(url.endsWith('/v1/records/parcel%3A37183-abc'), `Expected URL-encoded record ID, got ${url}`);
      return jsonRes({
        id: 'parcel:37183-abc',
        name: '714 MORDECAI TOWNE PL',
        props: { taxacres: 0.03 },
        geometry: { type: 'Polygon', coordinates: [] },
        as_of: '2026-11-16',
        credits: { charged: 1, refunded: 0 },
        request_id: 'req-record',
      });
    }
    if (url.endsWith('/v1/ask')) {
      return jsonRes({
        answer: 'Public water and sewer are provided by Raleigh [c1].',
        citations: [{ ref: 'c1', id: 'water_service:water:29943', as_of: '2007-03-06' }],
        model: 'gpt-5.4-mini',
        usage: { input_tokens: 1200, output_tokens: 120 },
        credits: 10,
        request_id: 'req-ask',
      });
    }
    if (url.endsWith('/v1/support')) {
      return jsonRes(
        {
          ticket_id: 'tkt-1',
          status: 'open',
          created_at: '2026-12-16T00:00:00Z',
          credits: { charged: 0, refunded: 0 },
          request_id: 'req-support',
        },
        201,
      );
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  const client = new KorzyClient({ apiKey: 'korzy_test_key', fetch: mockFetch });

  const lookupRes = await client.lookup({
    address: '714 Mordecai Towne Pl, Raleigh, NC',
    at: ['parcel', 'zoning', 'flood_zone'],
    near: { substations: { radius_km: 10, limit: 3 } },
  });
  assert.equal(lookupRes.request_id, 'req-lookup');

  await client.geocode('1600 Glenarm Pl, Denver, CO 80202');
  await client.reverseGeocode({ longitude: -104.9895, latitude: 39.7475 }, { limit: 2 });

  const batchRes = await client.batch({
    items: [{ address: '714 Mordecai Towne Pl, Raleigh, NC' }, { korzy_id: '37183-abc' }],
    at: ['parcel', 'zoning'],
  });
  assert.equal(batchRes.results.length, 1);

  const recRes = await client.getRecord('parcel:37183-abc');
  assert.equal(recRes.id, 'parcel:37183-abc');

  const askRes = await client.ask({
    address: '714 Mordecai Towne Pl, Raleigh, NC',
    question: 'Does this parcel have public water and sewer?',
  });
  assert.equal(askRes.credits, 10);

  const supportRes = await client.submitSupport({
    type: 'data',
    message: 'Check zoning boundary update',
    context: { request_id: 'req-lookup' },
  });
  assert.equal(supportRes.ticket_id, 'tkt-1');

  assert.equal(calls.length, 7);
  assert.deepEqual(calls[1].body, { address: '1600 Glenarm Pl, Denver, CO 80202' });
  assert.deepEqual(calls[2].body, {
    point: { longitude: -104.9895, latitude: 39.7475 },
    near: { addresses: { limit: 2 } },
  });
});

test('askStream parses chunked SSE events cleanly across frame boundaries', async () => {
  const chunks = [
    'event: start\ndata: {"request_id":"req-1","model":"gpt-5.4',
    '-mini"}\n\nevent: delta\ndata: {"text":"Zone X"}\n\n',
    'event: done\ndata: {"answer":"Zone X","citations":[],"model":"gpt-5.4-mini","usage":{},"credits":10,"request_id":"req-1"}\n\n',
  ];

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const enc = new TextEncoder();
      for (const c of chunks) controller.enqueue(enc.encode(c));
      controller.close();
    },
  });

  const client = new KorzyClient({
    apiKey: 'korzy_test_key',
    fetch: async () => new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }),
  });

  const events = [];
  for await (const ev of client.askStream({ address: '1600 Glenarm Pl, Denver, CO', question: 'Flood zone?' })) {
    events.push(ev);
  }
  assert.equal(events.length, 3);
  assert.equal(events[0].event, 'start');
  assert.equal(events[1].event, 'delta');
  assert.equal(events[2].event, 'done');
  if (events[2].event === 'done') {
    assert.equal(events[2].data.credits, 10);
  }
});

test('retries transient 503 and 429 honoring Retry-After, and skips retry on monthly quota exhaustion or 4xx', async () => {
  let attempts = 0;
  const delays: number[] = [];

  const client = new KorzyClient({
    apiKey: 'korzy_test_key',
    maxRetries: 2,
    retryBaseDelayMs: 50,
    sleep: async ms => {
      delays.push(ms);
    },
    fetch: async () => {
      attempts++;
      if (attempts === 1) {
        return jsonRes({ detail: 'Rate limit reached', code: 'rate_limited' }, 429, { 'Retry-After': '2' });
      }
      if (attempts === 2) {
        return jsonRes({ detail: 'Temporary upstream outage' }, 503);
      }
      return jsonRes({
        point: { longitude: -77.4874, latitude: 39.0438 },
        at: {},
        near: {},
        coverage: {},
        credits: { charged: 1, refunded: 0 },
        request_id: 'req-ok',
      });
    },
  });

  const res = await client.lookup({ point: { longitude: -77.4874, latitude: 39.0438 } });
  assert.equal(res.request_id, 'req-ok');
  assert.equal(attempts, 3);
  assert.deepEqual(delays, [2000, 100]);

  // Monthly exhaustion (429 with resets_at) should NOT be retried.
  let quotaAttempts = 0;
  const quotaClient = new KorzyClient({
    apiKey: 'korzy_test_key',
    maxRetries: 2,
    sleep: async () => {},
    fetch: async () => {
      quotaAttempts++;
      return jsonRes(
        { detail: 'Monthly credits exhausted', code: 'monthly_limit', resets_at: '2027-01-01T00:00:00Z' },
        429,
        { 'x-request-id': 'req-429' },
      );
    },
  });

  await assert.rejects(
    () => quotaClient.lookup({ address: '1600 Glenarm Pl, Denver, CO' }),
    (err: unknown) =>
      err instanceof KorzyError &&
      err.status === 429 &&
      err.isRateLimit &&
      err.resetsAt === '2027-01-01T00:00:00Z' &&
      err.requestId === 'req-429',
  );
  assert.equal(quotaAttempts, 1);

  // 402 payment required should surface immediately without retrying.
  let payAttempts = 0;
  const payClient = new KorzyClient({
    apiKey: 'korzy_test_key',
    maxRetries: 2,
    fetch: async () => {
      payAttempts++;
      return jsonRes({ detail: 'Subscribe to continue', code: 'subscription_required' }, 402);
    },
  });
  await assert.rejects(
    () => payClient.ask({ address: '1600 Glenarm Pl, Denver, CO', question: 'Test?' }),
    (err: unknown) => err instanceof KorzyError && err.isPaymentRequired && err.code === 'subscription_required',
  );
  assert.equal(payAttempts, 1);
});
