const networkStatus =
  document.querySelector('#network-status');

const installStatus =
  document.querySelector('#install-status');

function updateNetworkStatus() {
  networkStatus.textContent = navigator.onLine
    ? '온라인 상태입니다. 서버 검증이 필요합니다.'
    : '오프라인 상태입니다. 보호 자료를 새로 불러올 수 없습니다.';
}

function updateInstallStatus() {
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches;

  installStatus.textContent = standalone
    ? '설치형 앱 모드입니다. 기기 승인은 별도로 확인해야 합니다.'
    : '브라우저 모드입니다. 앱 설치는 기기 승인을 의미하지 않습니다.';
}

window.addEventListener('online', updateNetworkStatus);
window.addEventListener('offline', updateNetworkStatus);
window.addEventListener('appinstalled', updateInstallStatus);

updateNetworkStatus();
updateInstallStatus();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js', {
    scope: '/',
    updateViaCache: 'none'
  }).catch(() => {
    console.warn('Offline page registration failed.');
  });
}
