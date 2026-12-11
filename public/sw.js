self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method !== 'GET' ||
    request.mode !== 'navigate' ||
    url.origin !== self.location.origin ||
    url.pathname !== '/'
  ) {
    return;
  }

  event.respondWith(
    fetch(request, { cache: 'no-store' }).catch(() =>
      new Response(
        '<!doctype html><html lang="ko">' +
        '<meta charset="utf-8">' +
        '<meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<title>BYTE BACK Offline</title>' +
        '<body style="background:#101a28;color:#ecf4ff;font-family:sans-serif;padding:32px">' +
        '<h1>BYTE BACK</h1>' +
        '<h2>오프라인 상태입니다.</h2>' +
        '<p>네트워크 연결을 확인한 뒤 다시 접속해 주세요.</p>' +
        '<p>오프라인에서는 보호 자료를 제공하지 않습니다.</p>' +
        '<a href="/" style="color:#8ad8df">다시 연결하기</a>' +
        '</body></html>',
        {
          status: 503,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store'
          }
        }
      )
    )
  );
});
