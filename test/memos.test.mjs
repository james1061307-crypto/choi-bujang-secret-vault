import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMemoHandlers } from '../src/memo-api.mjs';
import config from '../aleph.config.json' with { type: 'json' };

const USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const MEMO_A = '11111111-1111-4111-8111-111111111111';
const MEMO_B = '22222222-2222-4222-8222-222222222222';
const SHARED_ID = '33333333-3333-4333-8333-333333333333';

function createResponse() {
  const headers = new Map();
  return {
    headers,
    statusCode: undefined,
    body: undefined,
    setHeader(name, value) {
      headers.set(name.toLowerCase(), value);
    },
    status(value) {
      this.statusCode = value;
      return this;
    },
    json(value) {
      this.body = value;
      return this;
    },
  };
}

function createStore(initialRows = []) {
  const rows = [...initialRows];
  const client = {
    from(table) {
      assert.equal(table, 'training_memos');
      let action = 'select';
      let values;
      let fields = [];
      const filters = [];
      const builder = {
        select(selection) {
          fields = selection.split(',').map(field => field.trim());
          return this;
        },
        eq(field, value) {
          filters.push([field, value]);
          return this;
        },
        is(field, value) {
          filters.push([field, value]);
          return this;
        },
        order() {
          return this;
        },
        insert(input) {
          action = 'insert';
          values = input;
          return this;
        },
        update(input) {
          action = 'update';
          values = input;
          return this;
        },
        delete() {
          action = 'delete';
          return this;
        },
        async single() {
          return execute(true);
        },
        async maybeSingle() {
          return execute(true);
        },
        then(resolve, reject) {
          return execute(false).then(resolve, reject);
        },
      };

      function project(row) {
        return Object.fromEntries(fields.map(field => [field, row[field]]));
      }

      async function execute(single) {
        if (action === 'insert') {
          if (rows.some(row => row.id === values.id)) {
            return { data: null, error: { code: '23505' } };
          }
          const row = { ...values, created_at: '2026-01-01T00:00:00.000Z' };
          rows.push(row);
          return { data: project(row), error: null };
        }

        const matched = rows.filter(row => filters.every(([field, value]) => row[field] === value));
        if (action === 'update') {
          for (const row of matched) Object.assign(row, values);
        }
        if (action === 'delete') {
          for (const row of matched) rows.splice(rows.indexOf(row), 1);
        }
        const projected = matched.map(project);
        return { data: single ? projected[0] ?? null : projected, error: null };
      }

      return builder;
    },
  };
  return { rows, client };
}

function withServerConfig(run) {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SECRET_KEY;
  process.env.SUPABASE_URL = 'https://bdjcehbhptrbzefwgtrh.supabase.co';
  process.env.SUPABASE_SECRET_KEY = 'test-only-server-key';
  return Promise.resolve()
    .then(run)
    .finally(() => {
      if (previousUrl === undefined) delete process.env.SUPABASE_URL;
      else process.env.SUPABASE_URL = previousUrl;
      if (previousKey === undefined) delete process.env.SUPABASE_SECRET_KEY;
      else process.env.SUPABASE_SECRET_KEY = previousKey;
    });
}

function request(method, user = 'A', rest = {}) {
  return {
    method,
    headers: user ? { authorization: `Bearer test-${user}` } : {},
    ...rest,
  };
}

async function invoke(handler, input) {
  const response = createResponse();
  await handler(input, response);
  return response;
}

function createHandlers(store) {
  return createMemoHandlers({
    verifyAuthorization: async authorization => {
      if (authorization === 'Bearer test-A') return { kind: 'student', userId: USER_A };
      if (authorization === 'Bearer test-B') return { kind: 'student', userId: USER_B };
      return null;
    },
    clientFactory: () => store.client,
  });
}

test('stage-five allowed routes declare the actual methods and paths', () => {
  assert.ok(Number.isInteger(config.step) && config.step >= 5 && config.step <= 12);
  assert.deepEqual(config.allowedRoutes, config.step >= 8 ? [
    'GET /api/training-memos',
    'GET /api/memos/:id',
    'PUT /api/memos/:id',
    'DELETE /api/memos/:id',
  ] : [
    'GET /api/training-memos',
    'GET /api/memos',
    'POST /api/memos',
    'GET /api/memos/:id',
    'PUT /api/memos/:id',
    'DELETE /api/memos/:id',
  ]);
});

test('memo routes deny anonymous requests without returning memo data', () => withServerConfig(async () => {
  const store = createStore();
  const handlers = createHandlers(store);
  const requests = [
    [handlers.collection, request('GET', null)],
    [handlers.collection, request('POST', null, { body: { title: 'T', body: 'B' } })],
    [handlers.item, request('GET', null, { query: { id: MEMO_A } })],
    [handlers.item, request('PUT', null, { query: { id: MEMO_A }, body: { title: 'T', body: 'B' } })],
    [handlers.item, request('DELETE', null, { query: { id: MEMO_A } })],
  ];

  for (const [handler, input] of requests) {
    const response = await invoke(handler, input);
    assert.equal(response.statusCode, 401);
    assert.deepEqual(response.body, { error: 'UNAUTHORIZED' });
  }
  assert.deepEqual(store.rows, []);
}));

test('verified user can create, read, update, and delete only their own memos', () => withServerConfig(async () => {
  const store = createStore([
    { id: MEMO_A, owner_id: USER_A, title: 'A title', content: 'A body' },
    { id: MEMO_B, owner_id: USER_B, title: 'B title', content: 'B body' },
    { id: SHARED_ID, owner_id: null, title: 'Shared title', content: 'Shared body' },
  ]);
  const handlers = createHandlers(store);

  const list = await invoke(handlers.collection, request('GET'));
  assert.equal(list.statusCode, 200);
  assert.deepEqual(list.body, [{ id: MEMO_A, title: 'A title', body: 'A body' }]);

  const created = await invoke(handlers.collection, request('POST', 'A', {
    body: { title: 'New memo', body: 'New body', owner_id: USER_B },
  }));
  assert.equal(created.statusCode, 400);
  assert.deepEqual(created.body, { error: 'INVALID_MEMO' });

  const createdOwned = await invoke(handlers.collection, request('POST', 'A', {
    body: { title: 'New memo', body: 'New body' },
  }));
  assert.equal(createdOwned.statusCode, 201);
  assert.match(createdOwned.body.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu);
  assert.equal(store.rows.find(row => row.id === createdOwned.body.id).owner_id, USER_A);

  const suppliedId = '44444444-4444-4444-8444-444444444444';
  const supplied = await invoke(handlers.collection, request('POST', 'A', {
    body: { id: suppliedId, title: 'Supplied ID', body: 'Supplied body' },
  }));
  assert.equal(supplied.statusCode, 201);
  assert.deepEqual(supplied.body, { id: suppliedId });
  assert.equal(store.rows.find(row => row.id === suppliedId).owner_id, USER_A);
  const invalidId = await invoke(handlers.collection, request('POST', 'A', {
    body: { id: 'not-a-uuid', title: 'Invalid ID', body: 'Invalid body' },
  }));
  assert.equal(invalidId.statusCode, 400);

  const item = await invoke(handlers.item, request('GET', 'A', {
    query: { id: MEMO_A, owner_id: USER_B },
  }));
  assert.equal(item.statusCode, 200);
  assert.deepEqual(item.body, { id: MEMO_A, title: 'A title', body: 'A body' });

  const rejectedOwnerChange = await invoke(handlers.item, request('PUT', 'A', {
    query: { id: MEMO_A },
    body: { title: 'Should not update', body: 'Body', owner_id: USER_B },
  }));
  assert.equal(rejectedOwnerChange.statusCode, 400);
  assert.equal(store.rows.find(row => row.id === MEMO_A).owner_id, USER_A);
  assert.equal(store.rows.find(row => row.id === MEMO_A).title, 'A title');

  const updated = await invoke(handlers.item, request('PUT', 'A', {
    query: { id: MEMO_A },
    body: { title: 'Updated title', body: 'Updated body' },
  }));
  assert.equal(updated.statusCode, 200);
  assert.deepEqual(updated.body, { id: MEMO_A, title: 'Updated title', body: 'Updated body' });
  assert.equal(store.rows.find(row => row.id === MEMO_A).owner_id, USER_A);

  for (const [method, body] of [
    ['GET'],
    ['PUT', { title: 'Unauthorized', body: 'Unauthorized' }],
    ['DELETE'],
  ]) {
    const response = await invoke(handlers.item, request(method, 'A', {
      query: { id: MEMO_B, owner_id: USER_A },
      body,
    }));
    assert.equal(response.statusCode, 404);
    assert.deepEqual(response.body, { error: 'NOT_FOUND' });
  }

  for (const [handler, method, body] of [
    [handlers.item, 'GET'],
    [handlers.item, 'PUT', { title: 'Unauthorized', body: 'Unauthorized' }],
    [handlers.item, 'DELETE'],
  ]) {
    const response = await invoke(handler, request(method, 'B', { query: { id: MEMO_A, owner_id: USER_B }, body }));
    assert.equal(response.statusCode, 404);
    assert.deepEqual(response.body, { error: 'NOT_FOUND' });
  }

  const deleted = await invoke(handlers.item, request('DELETE', 'A', { query: { id: MEMO_A } }));
  assert.equal(deleted.statusCode, 200);
  assert.deepEqual(deleted.body, { id: MEMO_A });
  const missing = await invoke(handlers.item, request('GET', 'A', { query: { id: MEMO_A } }));
  assert.equal(missing.statusCode, 404);
  assert.deepEqual(missing.body, { error: 'NOT_FOUND' });
}));

test('B keeps full CRUD on B-owned memos only', () => withServerConfig(async () => {
  const store = createStore([
    { id: MEMO_A, owner_id: USER_A, title: 'A title', content: 'A body' },
    { id: MEMO_B, owner_id: USER_B, title: 'B title', content: 'B body' },
  ]);
  const handlers = createHandlers(store);

  const list = await invoke(handlers.collection, request('GET', 'B'));
  assert.equal(list.statusCode, 200);
  assert.deepEqual(list.body, [{ id: MEMO_B, title: 'B title', body: 'B body' }]);

  const created = await invoke(handlers.collection, request('POST', 'B', {
    body: { title: 'B new memo', body: 'B new body' },
  }));
  assert.equal(created.statusCode, 201);
  const createdMemoId = created.body.id;
  assert.equal(store.rows.find(row => row.id === createdMemoId).owner_id, USER_B);

  const item = await invoke(handlers.item, request('GET', 'B', { query: { id: MEMO_B } }));
  assert.equal(item.statusCode, 200);
  assert.deepEqual(item.body, { id: MEMO_B, title: 'B title', body: 'B body' });

  const updated = await invoke(handlers.item, request('PUT', 'B', {
    query: { id: createdMemoId },
    body: { title: 'Updated B title', body: 'Updated B body' },
  }));
  assert.equal(updated.statusCode, 200);
  assert.deepEqual(updated.body, {
    id: createdMemoId,
    title: 'Updated B title',
    body: 'Updated B body',
  });
  assert.equal(store.rows.find(row => row.id === createdMemoId).owner_id, USER_B);

  for (const [handler, method, body] of [
    [handlers.item, 'GET'],
    [handlers.item, 'PUT', { title: 'Unauthorized', body: 'Unauthorized' }],
    [handlers.item, 'DELETE'],
  ]) {
    const response = await invoke(handler, request(method, 'B', { query: { id: MEMO_A }, body }));
    assert.equal(response.statusCode, 404);
    assert.deepEqual(response.body, { error: 'NOT_FOUND' });
  }

  const deleted = await invoke(handlers.item, request('DELETE', 'B', { query: { id: createdMemoId } }));
  assert.equal(deleted.statusCode, 200);
  assert.deepEqual(deleted.body, { id: createdMemoId });
  const missing = await invoke(handlers.item, request('GET', 'B', { query: { id: createdMemoId } }));
  assert.equal(missing.statusCode, 404);
  assert.deepEqual(missing.body, { error: 'NOT_FOUND' });
}));


test('stage-eight instructor authorization', () => withServerConfig(async () => {
  const previous = process.env.INSTRUCTOR_USER_IDS;

  const store = createStore([
    {
      id: MEMO_A,
      owner_id: USER_A,
      title: 'Personal A',
      content: 'Private A'
    },
    {
      id: MEMO_B,
      owner_id: USER_B,
      title: 'Personal B',
      content: 'Private B'
    },
    {
      id: SHARED_ID,
      owner_id: null,
      title: 'Class notice',
      content: 'Original notice'
    }
  ]);

  const handlers = createHandlers(store);

  const body = {
    title: 'Updated notice',
    body: 'Updated content'
  };

  const update = (user, id, input = body) =>
    invoke(handlers.noticeAdmin, request('PUT', user, {
      query: { id },
      body: input
    }));

  try {
    delete process.env.INSTRUCTOR_USER_IDS;

    const noConfig = await update('A', SHARED_ID);
    assert.equal(noConfig.statusCode, 403);

    process.env.INSTRUCTOR_USER_IDS = USER_A;

    const anonymous = await update(null, SHARED_ID);
    assert.equal(anonymous.statusCode, 401);

    const student = await update('B', SHARED_ID);
    assert.equal(student.statusCode, 403);

    const forgedRole = await invoke(
      handlers.noticeAdmin,
      request('PUT', 'B', {
        query: { id: SHARED_ID, role: 'instructor' },
        headers: {
          authorization: 'Bearer test-B',
          'x-role': 'instructor'
        },
        body: {
          ...body,
          role: 'instructor'
        }
      })
    );

    assert.equal(forgedRole.statusCode, 403);

    assert.equal(
      store.rows.find(row => row.id === SHARED_ID).title,
      'Class notice'
    );

    const instructor = await update('A', SHARED_ID);
    assert.equal(instructor.statusCode, 200);

    assert.equal(
      store.rows.find(row => row.id === SHARED_ID).title,
      'Updated notice'
    );

    const privateMemo = await update('A', MEMO_B);
    assert.equal(privateMemo.statusCode, 404);

    assert.equal(
      store.rows.find(row => row.id === MEMO_B).title,
      'Personal B'
    );

    process.env.INSTRUCTOR_USER_IDS = 'invalid-id';

    const badConfig = await update('A', SHARED_ID);
    assert.equal(badConfig.statusCode, 403);

  } finally {
    if (previous === undefined) {
      delete process.env.INSTRUCTOR_USER_IDS;
    } else {
      process.env.INSTRUCTOR_USER_IDS = previous;
    }
  }
}));

test('stage-eight memo scope cannot be changed by client input', () => withServerConfig(async () => {
  const store = createStore([
    { id: MEMO_A, owner_id: USER_A, title: 'A', content: 'A' },
    { id: MEMO_B, owner_id: USER_B, title: 'B', content: 'B' },
    { id: SHARED_ID, owner_id: null, title: 'Notice', content: 'Notice' }
  ]);

  const handlers = createHandlers(store);

  const list = await invoke(
    handlers.collection,
    request('GET', 'A', {
      query: { owner_id: USER_B, role: 'instructor' }
    })
  );

  assert.equal(list.statusCode, 200);
  assert.deepEqual(list.body.map(row => row.id), [MEMO_A]);

  for (const id of [MEMO_B, SHARED_ID]) {
    for (const method of ['GET', 'PUT', 'DELETE']) {
      const result = await invoke(
        handlers.item,
        request(method, 'A', {
          query: { id, owner_id: USER_A },
          body: {
            title: 'Changed',
            body: 'Changed',
            role: 'instructor'
          }
        })
      );

      assert.equal(result.statusCode, 404);
      assert.deepEqual(result.body, { error: 'NOT_FOUND' });
    }
  }

  assert.equal(store.rows.length, 3);
  assert.equal(store.rows.find(row => row.id === MEMO_B).title, 'B');
  assert.equal(store.rows.find(row => row.id === SHARED_ID).title, 'Notice');
}));
