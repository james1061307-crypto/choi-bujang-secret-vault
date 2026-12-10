import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://bdjcehbhptrbzefwgtrh.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_SZ62lNDG-DRDCKaLT9OdrA_TedfZrxj';

function messageOf(error) {
  return typeof error?.message === 'string' && error.message.trim()
    ? error.message
    : 'Supabase Auth 요청에 실패했습니다. 연결과 계정 상태를 확인해 주세요.';
}

function messageItem(list, text) {
  const item = list.ownerDocument.createElement('li');
  item.textContent = text;
  return item;
}

export async function loadMemos(session, list, fetcher = fetch) {
  const accessToken = session?.access_token;
  if (typeof accessToken !== 'string' || !accessToken) {
    list.replaceChildren(messageItem(list, '로그인하면 가상 메모를 불러옵니다.'));
    return;
  }

  list.replaceChildren(messageItem(list, '가상 자료를 불러오는 중입니다.'));
  try {
    const response = await fetcher('/api/training-memos', {
      cache: 'no-store',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (response.status === 401) {
      throw new Error('로그인이 확인되지 않아 메모를 불러올 수 없습니다. 다시 로그인해 주세요.');
    }
    if (!response.ok) throw new Error('가상 메모를 불러올 수 없습니다.');
    const data = await response.json();
    if (!Array.isArray(data.notes) || data.notes.some(note =>
      typeof note?.title !== 'string' || typeof note.content !== 'string')) {
      throw new Error('메모 응답 형식이 맞지 않습니다.');
    }
    if (data.notes.length === 0) {
      list.replaceChildren(messageItem(list, '공개된 메모가 없습니다.'));
      return;
    }

    list.replaceChildren(...data.notes.map(note => {
      const item = list.ownerDocument.createElement('li');
      const title = list.ownerDocument.createElement('strong');
      const content = list.ownerDocument.createElement('span');
      title.textContent = note.title;
      content.textContent = note.content;
      item.append(title, content);
      return item;
    }));
  } catch (error) {
    list.replaceChildren(messageItem(list, messageOf(error)));
  }
}

export function createMemoManager(elements, fetcher = fetch) {
  let session = null;
  let editingId = null;
  let requestNumber = 0;

  function resetForm() {
    editingId = null;
    elements.title.value = '';
    elements.body.value = '';
    elements.submitButton.textContent = '메모 추가';
    elements.cancelButton.hidden = true;
  }

  function showMessage(text) {
    elements.status.textContent = text;
  }

  function errorMessage(status) {
    if (status === 401) return '로그인이 확인되지 않아 메모 작업을 거부했습니다. 다시 로그인해 주세요.';
    if (status === 404) return '메모를 찾을 수 없거나 수정 권한이 없습니다.';
    if (status === 409) return '이미 사용 중인 메모 ID입니다.';
    if (status === 400) return '제목과 본문을 확인해 주세요.';
    return '메모 요청을 처리하지 못했습니다.';
  }

  function renderMemo(memo) {
    const item = elements.list.ownerDocument.createElement('li');
    const title = elements.list.ownerDocument.createElement('strong');
    const body = elements.list.ownerDocument.createElement('p');
    const editButton = elements.list.ownerDocument.createElement('button');
    const deleteButton = elements.list.ownerDocument.createElement('button');
    title.textContent = memo.title;
    body.textContent = memo.body;
    editButton.type = 'button';
    editButton.textContent = '수정';
    deleteButton.type = 'button';
    deleteButton.textContent = '삭제';
    editButton.addEventListener('click', () => {
      editingId = memo.id;
      elements.title.value = memo.title;
      elements.body.value = memo.body;
      elements.submitButton.textContent = '수정 저장';
      elements.cancelButton.hidden = false;
      elements.title.focus();
    });
    deleteButton.addEventListener('click', () => deleteMemo(memo.id));
    item.append(title, body, editButton, deleteButton);
    return item;
  }

  async function refresh(nextSession = session) {
    session = nextSession;
    const currentRequest = ++requestNumber;
    const token = session?.access_token;
    if (typeof token !== 'string' || !token) {
      elements.section.hidden = true;
      elements.list.replaceChildren();
      elements.form.hidden = true;
      resetForm();
      showMessage('로그인하면 내 메모를 관리할 수 있습니다.');
      return;
    }

    elements.section.hidden = false;
    elements.form.hidden = false;
    showMessage('내 메모를 불러오는 중입니다.');
    try {
      const response = await fetcher('/api/memos', {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (currentRequest !== requestNumber) return;
      if (!response.ok) {
        elements.list.replaceChildren();
        showMessage(errorMessage(response.status));
        return;
      }
      const memos = await response.json();
      if (!Array.isArray(memos) || memos.some(memo =>
        typeof memo?.id !== 'string' || typeof memo.title !== 'string'
        || typeof memo.body !== 'string')) {
        throw new Error('메모 응답 형식이 맞지 않습니다.');
      }
      if (currentRequest !== requestNumber) return;
      if (memos.length === 0) {
        elements.list.replaceChildren();
        showMessage('아직 추가한 메모가 없습니다.');
      } else {
        elements.list.replaceChildren(...memos.map(renderMemo));
        showMessage(`내 메모 ${memos.length}건`);
      }
    } catch (error) {
      if (currentRequest !== requestNumber) return;
      elements.list.replaceChildren();
      showMessage(messageOf(error));
    }
  }

  async function submitMemo(event) {
    event.preventDefault();
    const token = session?.access_token;
    if (typeof token !== 'string' || !token) {
      showMessage('로그인이 필요합니다.');
      return;
    }

    const isEditing = Boolean(editingId);
    const id = editingId;
    const requestBody = { title: elements.title.value, body: elements.body.value };
    elements.submitButton.disabled = true;
    showMessage(isEditing ? '메모를 수정하는 중입니다.' : '메모를 추가하는 중입니다.');
    try {
      const response = await fetcher(isEditing
        ? `/api/memos/${encodeURIComponent(id)}`
        : '/api/memos', {
        method: isEditing ? 'PUT' : 'POST',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });
      if (!response.ok) {
        showMessage(errorMessage(response.status));
        return;
      }
      resetForm();
      await refresh(session);
      showMessage(isEditing ? '메모를 수정했습니다.' : '메모를 추가했습니다.');
    } catch (error) {
      showMessage(messageOf(error));
    } finally {
      elements.submitButton.disabled = false;
    }
  }

  async function deleteMemo(id) {
    const token = session?.access_token;
    if (typeof token !== 'string' || !token) {
      showMessage('로그인이 필요합니다.');
      return;
    }
    showMessage('메모를 삭제하는 중입니다.');
    try {
      const response = await fetcher(`/api/memos/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        showMessage(errorMessage(response.status));
        return;
      }
      if (editingId === id) resetForm();
      await refresh(session);
      showMessage('메모를 삭제했습니다.');
    } catch (error) {
      showMessage(messageOf(error));
    }
  }

  elements.form.addEventListener('submit', submitMemo);
  elements.cancelButton.addEventListener('click', resetForm);
  elements.form.hidden = true;
  elements.section.hidden = true;
  return refresh;
}

export async function mountAuthUI(client, elements, onSessionChange = () => {}) {
  const renderSession = (session) => {
    const user = session?.user;
    const loggedIn = Boolean(user);
    elements.status.textContent = loggedIn
      ? `로그인됨: ${user.email || '계정'}`
      : '로그아웃 상태';
    elements.form.hidden = loggedIn;
    elements.logoutButton.hidden = !loggedIn;
    elements.logoutButton.disabled = !loggedIn;
    onSessionChange(session);
  };

  elements.form.addEventListener('submit', async (event) => {
    event.preventDefault();
    elements.error.textContent = '';
    elements.loginButton.disabled = true;
    try {
      const { data, error } = await client.auth.signInWithPassword({
        email: elements.email.value.trim(),
        password: elements.password.value,
      });
      if (error) {
        elements.error.textContent = messageOf(error);
        return;
      }
      elements.password.value = '';
      renderSession(data.session);
    } catch (error) {
      elements.error.textContent = messageOf(error);
    } finally {
      elements.loginButton.disabled = false;
    }
  });

  elements.logoutButton.addEventListener('click', async (event) => {
    event.preventDefault();
    elements.error.textContent = '';
    elements.logoutButton.disabled = true;
    try {
      const { error } = await client.auth.signOut();
      if (error) {
        elements.error.textContent = messageOf(error);
        return;
      }
      renderSession(null);
    } catch (error) {
      elements.error.textContent = messageOf(error);
    } finally {
      elements.logoutButton.disabled = elements.logoutButton.hidden;
    }
  });

  client.auth.onAuthStateChange((_event, session) => renderSession(session));
  elements.status.textContent = '로그인 상태를 확인하고 있습니다.';
  elements.loginButton.disabled = true;
  try {
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    renderSession(data.session);
  } catch (error) {
    renderSession(null);
    elements.error.textContent = messageOf(error);
  } finally {
    elements.loginButton.disabled = false;
  }
}

if (typeof document !== 'undefined') {
  const client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  const list = document.querySelector('#notes');
  const memoManager = createMemoManager({
    section: document.querySelector('#personal-memos'),
    form: document.querySelector('#memo-form'),
    title: document.querySelector('#memo-title'),
    body: document.querySelector('#memo-body'),
    submitButton: document.querySelector('#memo-submit'),
    cancelButton: document.querySelector('#memo-cancel'),
    status: document.querySelector('#memo-status'),
    list: document.querySelector('#personal-notes'),
  });
  let lastAccessToken;
  let hasSessionState = false;
  const onSessionChange = (session) => {
    const accessToken = session?.access_token ?? null;
    if (hasSessionState && accessToken === lastAccessToken) return;
    hasSessionState = true;
    lastAccessToken = accessToken;
    void loadMemos(session, list);
    void memoManager(session);
  };
  void mountAuthUI(client, {
    form: document.querySelector('#auth-form'),
    email: document.querySelector('#auth-email'),
    password: document.querySelector('#auth-password'),
    loginButton: document.querySelector('#login-button'),
    logoutButton: document.querySelector('#logout-button'),
    status: document.querySelector('#auth-status'),
    error: document.querySelector('#auth-error'),
  }, onSessionChange);
}
