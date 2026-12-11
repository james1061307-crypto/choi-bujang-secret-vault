function base64url(buffer) {
  return btoa(
    String.fromCharCode(...new Uint8Array(buffer))
  )
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

export async function createDeviceSession() {
  const keys = await crypto.subtle.generateKey(
    {
      name: 'ECDSA',
      namedCurve: 'P-256'
    },
    false,
    ['sign', 'verify']
  );

  const publicKey = base64url(
    await crypto.subtle.exportKey(
      'spki',
      keys.publicKey
    )
  );

  const hash = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(publicKey)
  );

  const deviceId = Array.from(
    new Uint8Array(hash),
    byte => byte.toString(16).padStart(2, '0')
  ).join('');

  async function signedFetch(
    path,
    options = {},
    fetcher = fetch
  ) {
    if (
      typeof path !== 'string' ||
      !/^\/api\/[A-Za-z0-9/_-]+$/u.test(path) ||
      path.includes('//')
    ) {
      throw new Error('INVALID_REQUEST_PATH');
    }

    const method = (options.method ?? 'GET')
      .toUpperCase();

    if (!['GET', 'POST', 'PUT', 'DELETE']
      .includes(method)) {
      throw new Error('INVALID_METHOD');
    }

    const headers = new Headers(options.headers);
    const authorization = headers.get('Authorization');

    if (!authorization) {
      throw new Error('LOGIN_REQUIRED');
    }

    const nonce = crypto.randomUUID();
    const signedAt = new Date().toISOString();

    const body = options.body == null
      ? null
      : JSON.parse(options.body);

    const message = JSON.stringify([
      'byte-back.device-proof.v1',
      deviceId,
      nonce,
      signedAt,
      method,
      path,
      authorization,
      body
    ]);

    const signature = await crypto.subtle.sign(
      {
        name: 'ECDSA',
        hash: 'SHA-256'
      },
      keys.privateKey,
      new TextEncoder().encode(message)
    );

    headers.set('X-Device-Id', deviceId);
    headers.set('X-Device-Nonce', nonce);
    headers.set('X-Device-Time', signedAt);

    headers.set(
      'X-Device-Signature',
      base64url(signature)
    );

    return fetcher(path, {
      ...options,
      method,
      headers,
      cache: 'no-store',
      redirect: 'error'
    });
  }

  return Object.freeze({
    deviceId,
    publicKey,
    signedFetch
  });
}

export async function deviceAction(
  session,
  body,
  fetcher = fetch
) {
  if (!session?.access_token) {
    throw new Error('LOGIN_REQUIRED');
  }

  const response = await fetcher('/api/device', {
    method: 'POST',
    cache: 'no-store',
    redirect: 'error',
    headers: {
      Authorization: 'Bearer ' + session.access_token,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    throw new Error('DEVICE_REQUEST_FAILED');
  }

  return response.json();
}
