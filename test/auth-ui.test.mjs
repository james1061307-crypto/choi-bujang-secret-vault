import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMemoManager, loadMemos, mountAuthUI } from '../src/auth-ui.mjs';

function createElement(value = '') {
  const listeners = new Map();
  const element = {
    value,
    textContent: '',
    hidden: false,
    disabled: false,
    children: [],
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
    async dispatch(type) {
      const listener = listeners.get(type);
      assert.ok(listener, `Expected a ${type} listener`);
      await listener({ preventDefault() {} });
    },
    append(...children) {
      this.children.push(...children);
    },
    replaceChildren(...children) {
      this.children = children;
    },
    focus() {},
  };
  element.ownerDocument = { createElement: () => createElement() };
  return element;
}

test('Supabase Auth login errors are shown and login/logout update screen state', async () => {
  const form = createElement();
  const email = createElement('a@example.test');
  const password = createElement('wrong-password');
  const loginButton = createElement();
  const logoutButton = createElement();
  const status = createElement();
  const error = createElement();
  let stateListener;
  let loginShouldFail = true;
  let credentials;
  let latestSession;
  const session = { access_token: 'unit-test', user: { email: 'a@example.test' } };
  const client = {
    auth: {
      onAuthStateChange(listener) {
        stateListener = listener;
      },
      async getSession() {
        return { data: { session: null }, error: null };
      },
      async signInWithPassword(value) {
        credentials = value;
        if (loginShouldFail) {
          return { data: { session: null }, error: { message: 'Invalid login credentials' } };
        }
        stateListener('SIGNED_IN', session);
        return { data: { session }, error: null };
      },
      async signOut() {
        stateListener('SIGNED_OUT', null);
        return { error: null };
      },
    },
  };

  await mountAuthUI(client, { form, email, password, loginButton, logoutButton, status, error },
    value => { latestSession = value; });
  assert.equal(status.textContent, '로그아웃 상태');
  assert.equal(form.hidden, false);
  assert.equal(logoutButton.hidden, true);

  await form.dispatch('submit');
  assert.deepEqual(credentials, { email: 'a@example.test', password: 'wrong-password' });
  assert.equal(error.textContent, 'Invalid login credentials');
  assert.equal(status.textContent, '로그아웃 상태');

  loginShouldFail = false;
  password.value = 'correct-password';
  await form.dispatch('submit');
  assert.equal(status.textContent, '로그인됨: a@example.test');
  assert.equal(form.hidden, true);
  assert.equal(logoutButton.hidden, false);
  assert.equal(password.value, '');
  assert.equal(latestSession.access_token, 'unit-test');

  await logoutButton.dispatch('click');
  assert.equal(status.textContent, '로그아웃 상태');
  assert.equal(form.hidden, false);
  assert.equal(logoutButton.hidden, true);
  assert.equal(latestSession, null);
});

test('memo loading requires and sends only the SDK access token', async () => {
  const list = {
    children: [],
    ownerDocument: {
      createElement() {
        return {
          children: [],
          textContent: '',
          append(...children) {
            this.children.push(...children);
          },
        };
      },
    },
    replaceChildren(...children) {
      this.children = children;
    },
  };
  let requestOptions;
  const fetcher = async (_url, options) => {
    requestOptions = options;
    return new Response(JSON.stringify({ notes: [
      { title: '가상 메모', content: '가상 본문' },
    ] }), { status: 200 });
  };

  await loadMemos(null, list, fetcher);
  assert.equal(list.children[0].textContent, '로그인하면 가상 메모를 불러옵니다.');
  assert.equal(requestOptions, undefined);

  await loadMemos({ access_token: 'unit-test' }, list, fetcher);
  assert.deepEqual(requestOptions.headers, { Authorization: 'Bearer unit-test' });
  assert.equal(list.children[0].children[0].textContent, '가상 메모');

  await loadMemos({ access_token: 'mock-expired-token' }, list, async () =>
    new Response(JSON.stringify({ error: 'UNAUTHORIZED' }), { status: 401 }));
  assert.match(list.children[0].textContent, /다시 로그인/u);
  assert.doesNotMatch(JSON.stringify(list.children), /가상 본문/u);

  await loadMemos(null, list, fetcher);
  assert.equal(list.children[0].textContent, '로그인하면 가상 메모를 불러옵니다.');
});

test('personal memo screen creates, edits, deletes, and clears user memos on logout', async () => {
  const elements = {
    section: createElement(),
    form: createElement(),
    title: createElement(),
    body: createElement(),
    submitButton: createElement(),
    cancelButton: createElement(),
    status: createElement(),
    list: createElement(),
  };
  const memo = { id: '11111111-1111-4111-8111-111111111111', title: 'First', body: 'Body' };
  let stored = [];
  const requests = [];
  const fetcher = async (url, options = {}) => {
    requests.push({ url, options });
    if (options.method === 'POST') {
      stored = [{ ...JSON.parse(options.body), id: memo.id }];
      return new Response(JSON.stringify({ id: memo.id }), { status: 201 });
    }
    if (options.method === 'PUT') {
      stored = [{ ...JSON.parse(options.body), id: memo.id }];
      return new Response(JSON.stringify(stored[0]), { status: 200 });
    }
    if (options.method === 'DELETE') {
      stored = [];
      return new Response(JSON.stringify({ id: memo.id }), { status: 200 });
    }
    return new Response(JSON.stringify(stored), { status: 200 });
  };
  const refresh = createMemoManager(elements, fetcher);
  const session = { access_token: 'unit-test' };

  await refresh(session);
  assert.equal(elements.section.hidden, false);
  elements.title.value = 'First';
  elements.body.value = 'Body';
  await elements.form.dispatch('submit');
  assert.deepEqual(requests[1], {
    url: '/api/memos',
    options: {
      method: 'POST',
      cache: 'no-store',
      headers: {
        Authorization: 'Bearer unit-test',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'First', body: 'Body' }),
    },
  });
  assert.equal(elements.list.children[0].children[0].textContent, 'First');
  assert.equal(elements.status.textContent, '메모를 추가했습니다.');

  await elements.list.children[0].children[2].dispatch('click');
  assert.equal(elements.title.value, 'First');
  assert.equal(elements.cancelButton.hidden, false);
  elements.title.value = 'Edited';
  await elements.form.dispatch('submit');
  assert.equal(requests[3].url, `/api/memos/${memo.id}`);
  assert.equal(requests[3].options.method, 'PUT');
  assert.equal(elements.list.children[0].children[0].textContent, 'Edited');

  await elements.list.children[0].children[3].dispatch('click');
  assert.equal(requests[5].url, `/api/memos/${memo.id}`);
  assert.equal(requests[5].options.method, 'DELETE');
  assert.equal(elements.list.children.length, 0);

  await refresh(null);
  assert.equal(elements.section.hidden, true);
  assert.equal(elements.list.children.length, 0);
});
