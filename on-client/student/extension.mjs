// 이 파일은 학생이 같은 프로젝트에서 이어서 구현합니다.
// 제공 UI를 받은 것만으로 단계 완료를 인정하지 않습니다.
export function createStudentView() {
  return {
    renderIdentity({ me, devices, sessions }) {
      const root = document.createElement('div');

      const deviceStatus = {
        compliant: '보안 기준 충족',
        noncompliant: '보안 기준 미충족',
        unknown: '확인 불가',
      };

      const sessionStatus = {
        active: '활성',
        expired: '만료',
        revoked: '철회됨',
        unknown: '확인 불가',
      };

      const modeLabels = {
        demo: '예제 자료',
        disconnected: '연결 없음',
        unknown: '확인 불가',
      };

      function add(parent, tag, text) {
        const element = document.createElement(tag);
        element.textContent = text;
        parent.appendChild(element);
        return element;
      }

      function value(input) {
        return input == null || input === ''
          ? '확인 불가'
          : String(input);
      }

      function statusLabel(labels, status) {
        return Object.hasOwn(labels, status)
          ? labels[status]
          : '확인 불가';
      }

      function renderResource(title, resource, renderData) {
        const section = document.createElement('section');
        root.appendChild(section);
        add(section, 'h3', title);

        if (!resource) {
          add(section, 'p', '확인 불가');
          return;
        }

        if (Object.hasOwn(modeLabels, resource.mode)) {
          add(section, 'p', modeLabels[resource.mode]);
        }

        if (resource.status === 'loading') {
          add(section, 'p', '불러오는 중');
          return;
        }

        if (resource.status === 'error') {
          add(section, 'p',
            '연결 실패: ' + value(resource.error?.message));
          return;
        }

        if (resource.status !== 'ok') {
          add(section, 'p', '확인 불가');
          return;
        }

        if (resource.mode === 'disconnected' ||
            resource.mode === 'unknown') {
          return;
        }

        if (resource.data == null) {
          add(section, 'p', '확인 불가');
          return;
        }

        renderData(section, resource.data);
      }

      renderResource('현재 로그인 정보', me, (section, data) => {
        add(section, 'h4', '사용자');
        add(section, 'p', '사용자 이름: ' + value(data.user?.label));
        add(section, 'p', '사용자 ID: ' + value(data.user?.id));

        add(section, 'h4', '현재 기기');
        add(section, 'p', '기기 이름: ' + value(data.device?.label));
        add(section, 'p', '기기 ID: ' + value(data.device?.id));
        add(section, 'p', '기기 보안 상태: ' +
          statusLabel(deviceStatus, data.device?.status));

        add(section, 'h4', '현재 로그인 세션');
        add(section, 'p', '세션 ID: ' + value(data.session?.id));
        add(section, 'p', '세션 상태: ' +
          statusLabel(sessionStatus, data.session?.status));
      });

      renderResource('기기 목록', devices, (section, data) => {
        if (!Array.isArray(data)) {
          add(section, 'p', '확인 불가');
          return;
        }

        if (data.length === 0) {
          add(section, 'p', '등록된 기기 없음');
          return;
        }

        const list = document.createElement('ul');
        section.appendChild(list);

        for (const device of data) {
          add(list, 'li',
            '기기 이름: ' + value(device?.label) +
            ' / 기기 ID: ' + value(device?.id) +
            ' / 보안 상태: ' +
            statusLabel(deviceStatus, device?.status));
        }
      });

      renderResource('로그인 세션 목록', sessions, (section, data) => {
        if (!Array.isArray(data)) {
          add(section, 'p', '확인 불가');
          return;
        }

        if (data.length === 0) {
          add(section, 'p', '로그인 세션 없음');
          return;
        }

        const list = document.createElement('ul');
        section.appendChild(list);

        for (const session of data) {
          add(list, 'li',
            '세션 ID: ' + value(session?.id) +
            ' / 상태: ' +
            statusLabel(sessionStatus, session?.status));
        }
      });

      return root;
    },
    renderDecision({ status, mode, data, error, appId }) {
      const root = document.createElement('section');

      function add(tag, text) {
        const element = document.createElement(tag);
        element.textContent = text;
        root.appendChild(element);
        return element;
      }

      function value(input) {
        return input == null || input === ''
          ? '확인 불가'
          : String(input);
      }

      const decisions = {
        allow: '접근 허용(allow)',
        deny: '접근 거부(deny)',
        challenge: '추가 인증 또는 확인 필요(challenge)',
        unknown: '판정 확인 불가(unknown)',
      };

      const modeLabels = {
        demo: '예제 자료',
        disconnected: '연결 없음',
        unknown: '확인 불가',
      };

      add('h3', '업무 앱 접근 판정');

      if (Object.hasOwn(modeLabels, mode)) {
        add('p', '데이터 상태: ' + modeLabels[mode]);
      }

      if (status === 'idle') {
        add('p', '앱을 골라 접속을 요청하세요.');
        return root;
      }

      if (status === 'loading') {
        add('p', '업무 앱 ID: ' + value(appId));
        add('p', '판정 확인 중');
        return root;
      }

      if (status === 'error') {
        add('p', '업무 앱 ID: ' + value(appId));
        add('p', '요청 실패: ' + value(error?.message));
        add('p', '요청 실패는 접근 거부 판정이 아닙니다.');
        return root;
      }

      if (status !== 'ok' || !data ||
          mode === 'disconnected' || mode === 'unknown' ||
          (appId != null && data.appId !== appId)) {
        add('p', '판정 확인 불가(unknown)');
        return root;
      }

      const decision = Object.hasOwn(decisions, data.decision)
        ? data.decision
        : 'unknown';

      add('p', '업무 앱 ID: ' + value(data.appId ?? appId));
      add('p', '판정 결과: ' + decisions[decision]);
      add('p', '판정 이유: ' + value(data.reason));
      add('p', '판정 시각: ' + value(data.checkedAt));

      if (decision === 'allow') {
        add('p', '정책상 접근 허용이며 실제 앱 접속 성공을 보장하지 않습니다.');
      }

      if (decision === 'challenge') {
        add('p', '이 앱은 추가 인증 또는 확인 절차를 대신 수행하지 않습니다.');
      }

      if (decision === 'unknown') {
        add('p', '접근 가능 여부를 확인할 수 없습니다.');
      }

      return root;
    },
    renderEvents({ status, mode, data, error }) {
      const root = document.createElement('section');

      function add(parent, tag, text) {
        const element = document.createElement(tag);
        element.textContent = text;
        parent.appendChild(element);
        return element;
      }

      function value(input) {
        return input == null || input === ''
          ? '확인 불가'
          : String(input);
      }

      const kindLabels = {
        access: '접속 기록',
        xdr: 'XDR 경보',
      };

      const accessLabels = {
        allowed: '접근 허용',
        denied: '접근 거부',
        unknown: '확인 불가',
      };

      const sessionLabels = {
        active: '활성',
        expired: '만료',
        revoked: '철회됨',
        unknown: '확인 불가',
      };

      const deviceLabels = {
        compliant: '보안 기준 충족',
        noncompliant: '보안 기준 미충족',
        unknown: '확인 불가',
      };

      const modeLabels = {
        demo: '예제 자료',
        disconnected: '연결 없음',
        unknown: '확인 불가',
      };

      function stateLabel(labels, raw) {
        const code = raw == null || raw === ''
          ? 'unknown'
          : String(raw);

        const label = Object.hasOwn(labels, code)
          ? labels[code]
          : '확인 불가';

        return label + '(' + code + ')';
      }

      function kindLabel(kind) {
        return Object.hasOwn(kindLabels, kind)
          ? kindLabels[kind]
          : '종류 확인 불가';
      }

      function appLabel(appId) {
        return appId == null || appId === ''
          ? '앱 확인 불가'
          : String(appId);
      }

      add(root, 'h3', '본인 접속 기록 및 XDR 경보');

      add(root, 'p',
        '현재 등록 정보와 대조한 본인의 최근 40건 조회 범위입니다.');

      add(root, 'p',
        'XDR 경보는 서버에 저장된 기록이며 실시간 신규 탐지 결과가 아닙니다.');

      if (Object.hasOwn(modeLabels, mode)) {
        add(root, 'p', '데이터 상태: ' + modeLabels[mode]);
      }

      if (error?.code === 'CONTRACT_MISMATCH') {
        add(root, 'p',
          '기록을 불러오지 못했습니다: ' + value(error.message));
        add(root, 'p',
          '응답 계약 불일치로 기록 확인 불가(CONTRACT_MISMATCH)');
        return root;
      }

      if (status === 'loading') {
        add(root, 'p', '보안 기록을 불러오는 중');
        return root;
      }

      if (status === 'error') {
        add(root, 'p',
          '기록을 불러오지 못했습니다: ' + value(error?.message));
        return root;
      }

      if (status !== 'ok' || !Array.isArray(data) ||
          mode === 'disconnected' || mode === 'unknown') {
        add(root, 'p', '보안 기록 확인 불가');
        return root;
      }

      if (data.length === 0) {
        add(root, 'p', '표시할 기록이 없습니다');
        return root;
      }

      // Copy the array before sorting.
      const records = [...data].sort(
        (a, b) => Date.parse(b.at) - Date.parse(a.at)
      );

      const filters = document.createElement('div');
      root.appendChild(filters);

      function makeFilter(name, values, format) {
        const label = document.createElement('label');
        label.textContent = name + ': ';

        const select = document.createElement('select');
        select.setAttribute('aria-label', name);

        const all = add(select, 'option', '전체');
        all.value = 'all';

        for (const raw of new Set(values)) {
          if (raw == null || raw === '') continue;

          const option = add(select, 'option', format(raw));
          option.value = String(raw);
        }

        select.value = 'all';

        label.appendChild(select);
        filters.appendChild(label);

        return select;
      }

      const kindFilter = makeFilter(
        '기록 종류',
        records.map(event => event.kind),
        kindLabel
      );

      const appFilter = makeFilter(
        '업무 앱',
        records.map(event => event.appId),
        appLabel
      );

      const accessFilter = makeFilter(
        '접속 상태',
        records.map(event => event.state.access),
        raw => stateLabel(accessLabels, raw)
      );

      const count = add(root, 'p', '');
      count.setAttribute('aria-live', 'polite');

      const list = document.createElement('ul');
      root.appendChild(list);

      const detail = document.createElement('section');
      detail.setAttribute('aria-live', 'polite');
      root.appendChild(detail);

      function clearDetail() {
        detail.replaceChildren();
        detail.removeAttribute('data-student-event-detail');
      }

      function renderTextRows(title, rows) {
        add(detail, 'h4', title);

        if (!Array.isArray(rows)) {
          add(detail, 'p', '확인 불가');
          return;
        }

        if (rows.length === 0) {
          add(detail, 'p', '제공된 항목 없음');
          return;
        }

        const items = document.createElement('ul');
        detail.appendChild(items);

        for (const row of rows) {
          add(items, 'li',
            value(row.id) + ': ' + value(row.text));
        }
      }

      function showDetail(event) {
        clearDetail();

        detail.setAttribute(
          'data-student-event-detail',
          String(event.id)
        );

        add(detail, 'h3', event.id + ' 상세 정보');
        add(detail, 'p', '사건 ID: ' + value(event.id));
        add(detail, 'p', '업무 앱: ' + appLabel(event.appId));
        add(detail, 'p', '기록 시각: ' + value(event.at));
        add(detail, 'p', '기록 종류: ' + kindLabel(event.kind));
        add(detail, 'p', '요약: ' + value(event.summary));

        renderTextRows('근거(evidence)', event.evidence);
        renderTextRows('규칙(rules)', event.rules);

        add(detail, 'h4', '기록 상태');

        add(detail, 'p', '접속 상태: ' +
          stateLabel(accessLabels, event.state.access));

        add(detail, 'p', '세션 상태: ' +
          stateLabel(sessionLabels, event.state.session));

        add(detail, 'p', '기기 상태: ' +
          stateLabel(deviceLabels, event.state.device));

        // Stage 16: unsupported action notices only.
        if (Array.isArray(event.supportedActions) &&
            event.supportedActions.length > 0) {

          add(detail, 'h4', '미지원 조치 안내');

          add(detail, 'p',
            '조치 실행 연결은 준비 중입니다.');

          for (const action of event.supportedActions) {
            if (typeof action !== 'string' ||
                action.trim() === '') {
              continue;
            }

            const button = add(
              detail, 'button', action + ' 미지원'
            );

            button.type = 'button';
            button.disabled = true;
          }

          add(detail, 'p',
            '아직 지원하지 않는 조치이며 실제 조치 요청을 전송하지 않습니다.');
        }
      }

      function renderList() {
        list.replaceChildren();
        clearDetail();

        const filtered = records.filter(event =>
          (kindFilter.value === 'all' ||
            event.kind === kindFilter.value) &&
          (appFilter.value === 'all' ||
            event.appId === appFilter.value) &&
          (accessFilter.value === 'all' ||
            event.state.access === accessFilter.value)
        );

        count.textContent =
          '표시 기록: ' + filtered.length +
          '건 / 받은 기록: ' + records.length + '건';

        if (filtered.length === 0) {
          add(list, 'li', '필터 조건에 맞는 기록이 없습니다');
          return;
        }

        for (const event of filtered) {
          const row = document.createElement('li');

          row.setAttribute(
            'data-student-event-id',
            String(event.id)
          );

          add(row, 'h4', '사건 ID: ' + value(event.id));
          add(row, 'p', '시각: ' + value(event.at));
          add(row, 'p', '종류: ' + kindLabel(event.kind) +
            ' (' + value(event.kind) + ')');
          add(row, 'p', '업무 앱: ' + appLabel(event.appId));
          add(row, 'p', '요약: ' + value(event.summary));

          add(row, 'p', '접속 상태: ' +
            stateLabel(accessLabels, event.state.access));

          const button = add(
            row, 'button', event.id + ' 상세'
          );

          button.type = 'button';

          button.addEventListener('click', () => {
            showDetail(event);
          });

          list.appendChild(row);
        }
      }

      for (const filter of [
        kindFilter, appFilter, accessFilter
      ]) {
        filter.addEventListener('change', renderList);
      }

      renderList();

      return root;
    },
    renderStatus({ devices, sessions, notifications, diagnostics, mode }) {
      const root = document.createElement('section');

      function add(parent, tag, text) {
        const element = document.createElement(tag);
        element.textContent = text;
        parent.appendChild(element);
        return element;
      }

      function value(input) {
        return input == null || input === ''
          ? '확인 불가'
          : String(input);
      }

      const deviceLabels = {
        compliant: '보안 기준 충족',
        noncompliant: '보안 기준 미충족',
        unknown: '확인 불가',
      };

      const sessionLabels = {
        active: '활성',
        expired: '만료',
        revoked: '철회됨',
        unknown: '확인 불가',
      };

      const modeLabels = {
        connected: '연결됨',
        demo: '예제 자료(실제 연결 아님)',
        disconnected: '연결 없음',
        unknown: '확인 불가',
      };

      function stateLabel(labels, raw) {
        const code = raw == null || raw === ''
          ? 'unknown'
          : String(raw);

        const label = Object.hasOwn(labels, code)
          ? labels[code]
          : '확인 불가';

        return label + '(' + code + ')';
      }

      function section(title) {
        const element = document.createElement('section');
        root.appendChild(element);
        add(element, 'h3', title);
        return element;
      }

      function retry(parent) {
        add(parent, 'p',
          '다시 시도는 위쪽 다시 불러오기 버튼을 직접 누르세요.');
      }

      function failure(parent, title, error) {
        const code = value(error?.code);

        add(parent, 'p',
          title + '을(를) 불러오지 못했습니다: ' +
          value(error?.message));

        add(parent, 'p', '오류 코드: ' + code);

        if (code.includes('TIMEOUT')) {
          add(parent, 'p', '서버 응답 시간 초과');
        }

        if (code === 'CONTRACT_MISMATCH') {
          add(parent, 'p', '응답 계약 불일치: 확인 불가');
        }

        retry(parent);
      }

      function showMode(parent, resourceMode) {
        if (Object.hasOwn(modeLabels, resourceMode)) {
          add(parent, 'p',
            '데이터 상태: ' + modeLabels[resourceMode]);
        }
      }

      function renderResource(parent, title, resource, renderData) {
        showMode(parent, resource?.mode);

        if (resource?.status === 'idle') {
          add(parent, 'p', '아직 조회하지 않았습니다.');
          return;
        }

        if (resource?.status === 'loading') {
          add(parent, 'p', '불러오는 중');
          return;
        }

        if (resource?.status === 'error') {
          failure(parent, title, resource.error);
          return;
        }

        if (resource?.status !== 'ok' || resource.data == null) {
          add(parent, 'p', title + ' 확인 불가');
          retry(parent);
          return;
        }

        renderData(parent, resource.data);
      }

      add(root, 'h2', '기기·세션·알림 및 연결 점검');
      showMode(root, mode);

      const deviceSection = section('등록 기기');

      add(deviceSection, 'p',
        '본인 명의로 등록되고 회수되지 않은 기기 최대 100개입니다.');

      renderResource(deviceSection, '기기 목록', devices,
        (parent, data) => {
          if (!Array.isArray(data)) {
            add(parent, 'p', '기기 목록 확인 불가');
            retry(parent);
            return;
          }

          if (data.length === 0) {
            add(parent, 'p', '등록된 기기가 없습니다.');
            return;
          }

          const list = document.createElement('ul');
          parent.appendChild(list);

          for (const device of data) {
            add(list, 'li',
              '기기 이름: ' + value(device.label) +
              ' / 보안 상태: ' +
              stateLabel(deviceLabels, device.status));
          }
        });

      const sessionSection = section('현재 연결 세션');

      add(sessionSection, 'p',
        '현재 검증된 연결 한 개만 조회하며 과거 세션 전체 목록이 아닙니다.');

      renderResource(sessionSection, '세션 목록', sessions,
        (parent, data) => {
          if (!Array.isArray(data)) {
            add(parent, 'p', '세션 목록 확인 불가');
            retry(parent);
            return;
          }

          if (data.length === 0) {
            add(parent, 'p', '현재 연결 없음');
            return;
          }

          const list = document.createElement('ul');
          parent.appendChild(list);

          for (const session of data) {
            add(list, 'li',
              '세션 ID: ' + value(session.id) +
              ' / 세션 상태: ' +
              stateLabel(sessionLabels, session.status));
          }
        });

      const notificationSection = section('보안 알림');

      if (!Array.isArray(notifications)) {
        add(notificationSection, 'p', '알림 확인 불가');
      } else if (notifications.length === 0) {
        add(notificationSection, 'p', '주의할 알림이 없습니다.');
      } else {
        const list = document.createElement('ul');
        notificationSection.appendChild(list);

        for (const notification of notifications) {
          const item = document.createElement('li');
          list.appendChild(item);

          add(item, 'p',
            '자료(resource): ' + value(notification.resource));

          add(item, 'p',
            '코드(code): ' + value(notification.code));

          add(item, 'p',
            '메시지(message): ' + value(notification.message));
        }
      }

      const diagnosticSection = section('연결 진단 정보');

      add(diagnosticSection, 'p',
        '도움 요청에 필요한 허용된 진단 정보만 복사합니다.');

      const copyButton = add(
        diagnosticSection, 'button', '도움정보 복사'
      );

      copyButton.type = 'button';
      copyButton.disabled = true;

      const copyStatus = add(diagnosticSection, 'p', '');
      copyStatus.setAttribute('aria-live', 'polite');

      if (diagnostics?.status === 'idle') {
        add(diagnosticSection, 'p',
          '제공 화면의 도움정보 불러오기 버튼을 직접 누르세요.');
      }

      renderResource(
        diagnosticSection, '진단 정보', diagnostics,
        (parent, data) => {
          if (typeof data !== 'object' || Array.isArray(data)) {
            add(parent, 'p', '진단 정보 확인 불가');
            return;
          }

          if (Object.keys(data).length === 0) {
            add(parent, 'p', '표시할 진단 정보가 없습니다.');
            return;
          }

          // Only explicitly permitted scalar fields.
          function safeField(input) {
            return typeof input === 'string' && input.length > 0
              ? input
              : '확인 불가';
          }

          const safeDiagnostics = {
            requestId: safeField(data.requestId),
            component: safeField(data.component),
            version: safeField(data.version),
            checkedAt: safeField(data.checkedAt),
            engine: {
              mode: safeField(data.engine?.mode),
              code: safeField(data.engine?.code),
            },
          };

          add(parent, 'p',
            'requestId: ' + safeDiagnostics.requestId);

          add(parent, 'p',
            'component: ' + safeDiagnostics.component);

          add(parent, 'p',
            'version: ' + safeDiagnostics.version);

          add(parent, 'p',
            'checkedAt: ' + safeDiagnostics.checkedAt);

          add(parent, 'p',
            'engine.mode: ' + safeDiagnostics.engine.mode);

          add(parent, 'p',
            'engine.code: ' + safeDiagnostics.engine.code);

          copyButton.disabled = false;

          copyButton.addEventListener('click', async () => {
            try {
              await navigator.clipboard.writeText(
                JSON.stringify(safeDiagnostics, null, 2)
              );

              copyStatus.textContent =
                '도움정보를 클립보드에 복사했습니다.';
            } catch {
              copyStatus.textContent =
                '복사하지 못했습니다. 표시된 진단 정보를 직접 선택해 복사하세요.';
            }
          });
        }
      );

      return root;
    },
    renderVulnerabilities({
      status,
      mode,
      data,
      error
    } = {}) {
      const root = document.createElement('section');

      const add = (tag, text) => {
        const node = document.createElement(tag);
        node.textContent = String(text);
        root.appendChild(node);
        return node;
      };

      const retry = () => {
        add('p',
          '필요한 경우 제공 화면의 설치 패키지 조회 버튼을 직접 누르세요.');
      };

      add('h3', '설치 패키지 및 알려진 취약점 조회');

      add('p',
        'package-lock.json과 실제 설치된 패키지 메타데이터를 대조한 조회 결과를 표시합니다.');

      add('p',
        'OSV 조회 결과만으로 패키지나 앱 전체의 안전성을 보장할 수 없습니다.');

      if (mode === 'demo') {
        add('p', '데이터 상태: 예제 자료(demo)');
        add('p', '실제 설치 패키지의 조회 결과가 아닙니다.');
      } else if (mode === 'disconnected') {
        add('p', '데이터 상태: 연결 없음(disconnected)');
      } else if (mode === 'unknown') {
        add('p', '데이터 상태: 확인 불가(unknown)');
      }

      if (status === 'idle') {
        add('p', '아직 조회 전(idle)');
        retry();
        return root;
      }

      if (status === 'loading') {
        add('p', '취약점 정보 조회 중(loading)');
        add('p',
          '이전 조회 결과는 현재 확인 결과로 표시하지 않습니다.');
        return root;
      }

      if (status === 'error') {
        const code =
          typeof error?.code === 'string'
            ? error.code
            : 'UNVERIFIED';

        const message =
          typeof error?.message === 'string'
            ? error.message
            : '패키지 조회 결과를 확인할 수 없습니다.';

        add('p', '조회 실패: ' + message);
        add('p', '오류 코드: ' + code);

        if (code === 'CANCELLED') {
          add('p', '조회가 취소되었습니다.');
        } else if (code.includes('TIMEOUT')) {
          add('p', '조회 제한 시간이 초과되었습니다.');
        } else if (code === 'CONTRACT_MISMATCH') {
          add('p', '조회 응답 계약을 확인할 수 없습니다.');
        }

        add('p',
          '조회 실패는 알려진 취약점이 없다는 의미가 아닙니다.');

        add('p',
          '이전 조회 결과는 현재 확인 결과로 표시하지 않습니다.');

        retry();
        return root;
      }

      if (status !== 'ok' ||
          !data ||
          !Array.isArray(data.packages)) {
        add('p', '조회 결과 확인 불가');
        retry();
        return root;
      }

      add('h4', '전체 조회 상태');

      switch (data.status) {
        case 'complete':
          add('p', '모두 조회(complete)');
          add('p',
            '설정된 조회 범위의 패키지 조회가 완료되었습니다.');
          break;

        case 'partial':
          add('p', '일부 조회 실패(partial)');
          add('p',
            '일부 패키지의 조회 결과를 확인할 수 없습니다.');
          add('p',
            '이미 전달받은 취약점 정보는 유지합니다.');
          break;

        case 'not_checked':
          add('p', '아직 조회 안 함(not_checked)');
          add('p',
            '승인된 공개 패키지 조회 대상이 없거나 아직 조회하지 않았습니다.');
          break;

        case 'not_configured':
          add('p', '조회 준비 미완료(not_configured)');
          add('p',
            '조회 대상 프로젝트 설정이 필요합니다.');
          add('p',
            '대상 프로젝트와 허용 패키지는 운영자가 설정합니다.');
          break;

        case 'unverifiable':
          add('p', 'lock 파일 확인 불가(unverifiable)');
          add('p',
            '정확한 설치 버전과 취약점 조회 결과를 확인할 수 없습니다.');
          break;

        default:
          add('p', '전체 조회 상태 확인 불가');
          retry();
          return root;
      }

      if (data.status !== 'complete') {
        add('p',
          '미조회 또는 조회 실패를 취약점 없음으로 판단하지 마세요.');
      }

      const hasText = value =>
        typeof value === 'string' && value.trim() !== '';

      const addField = (label, value) => {
        if (hasText(value) || Number.isSafeInteger(value)) {
          add('p', label + ': ' + value);
        }
      };

      add('h4', '전체 조회 정보');

      addField('lockfileVersion', data.lockfileVersion);
      addField('lockfileHash', data.lockfileHash);
      addField('전체 조회 시각(checkedAt)', data.checkedAt);

      add('h4', '설치 패키지별 조회 결과');

      if (data.packages.length === 0) {
        add('p', '표시할 패키지 조회 결과가 없습니다.');
        add('p',
          '패키지 결과가 비어 있다는 사실만으로 취약점이 없다고 판단할 수 없습니다.');
        retry();
        return root;
      }

      const exactVersion =
        /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

      const append = (parent, tag, text) => {
        const node = document.createElement(tag);

        if (text !== undefined) {
          node.textContent = String(text);
        }

        parent.appendChild(node);
        return node;
      };

      const table = append(root, 'table');

      append(table, 'caption',
        '전달받은 설치 패키지 버전 및 취약점 조회 정보');

      const thead = append(table, 'thead');
      const header = append(thead, 'tr');

      for (const label of [
        '패키지 이름',
        '설치 버전',
        '조회 상태',
        '조회 출처',
        '조회 시각',
        '취약점 정보'
      ]) {
        const th = append(header, 'th', label);
        th.setAttribute('scope', 'col');
      }

      const tbody = append(table, 'tbody');

      for (const pkg of data.packages) {
        if (!pkg || typeof pkg !== 'object') {
          add('p', '패키지 응답 항목을 확인할 수 없습니다.');
          continue;
        }

        const validName = hasText(pkg.name);

        const validVersion =
          hasText(pkg.version) &&
          exactVersion.test(pkg.version);

        const row = append(tbody, 'tr');

        if (validName) {
          row.setAttribute(
            'data-student-package-name',
            pkg.name
          );
        }

        if (validVersion) {
          row.setAttribute(
            'data-student-package-version',
            pkg.version
          );
        }

        append(row, 'td',
          validName ? pkg.name : '확인 불가');

        append(row, 'td',
          validVersion
            ? pkg.version
            : '정확한 설치 버전 확인 불가');

        const vulnerabilities =
          Array.isArray(pkg.vulnerabilities)
            ? pkg.vulnerabilities
            : [];

        const validVulnerabilities =
          vulnerabilities.filter(item =>
            item && hasText(item.id)
          );

        const statusCell = append(row, 'td');

        if (!validName || !validVersion) {
          append(statusCell, 'p',
            '패키지 식별 정보 확인 불가(unverifiable)');

        } else if (pkg.status === 'known_vulnerabilities') {
          if (validVulnerabilities.length > 0) {
            append(statusCell, 'p',
              '알려진 항목 있음(known_vulnerabilities)');
          } else {
            append(statusCell, 'p',
              '취약점 상세 정보 확인 불가(unverifiable)');
          }

        } else if (pkg.status === 'none_found') {
          if (Array.isArray(pkg.vulnerabilities) &&
              vulnerabilities.length === 0) {
            append(statusCell, 'p',
              '알려진 항목 없음(none_found)');

            append(statusCell, 'p',
              '조회 범위에서 알려진 취약점이 발견되지 않았습니다.');

            append(statusCell, 'p',
              '패키지의 안전성을 보장하지 않습니다.');
          } else {
            append(statusCell, 'p',
              '조회 결과 불일치(unverifiable)');
          }

        } else if (pkg.status === 'unverifiable') {
          if (validVulnerabilities.length > 0) {
            append(statusCell, 'p',
              '일부 확인·전체 조회 확인 불가(unverifiable)');
          } else {
            append(statusCell, 'p',
              '조회 확인 불가(unverifiable)');
          }

          append(statusCell, 'p',
            '조회 실패를 취약점 없음으로 판단하지 마세요.');

        } else {
          append(statusCell, 'p',
            '조회 상태 확인 불가(unverifiable)');
        }

        append(row, 'td',
          hasText(pkg.source)
            ? pkg.source
            : '확인 불가');

        append(row, 'td',
          hasText(pkg.checkedAt)
            ? pkg.checkedAt
            : '확인 불가');

        const vulnerabilityCell = append(row, 'td');

        if (validVulnerabilities.length > 0) {
          const list = append(vulnerabilityCell, 'ul');

          for (const item of validVulnerabilities) {
            const li = append(list, 'li');

            append(li, 'p', '취약점 ID: ' + item.id);

            append(li, 'p',
              '수정 시각(modified): ' +
              (hasText(item.modified)
                ? item.modified
                : '확인 불가'));
          }

          if (pkg.status === 'unverifiable' ||
              data.status === 'partial') {
            append(vulnerabilityCell, 'p',
              '이미 전달받은 취약점 ID는 유지합니다.');
          }
        } else {
          append(vulnerabilityCell, 'p',
            '전달된 취약점 ID 없음');
        }
      }

      retry();

      return root;
    },
    renderAiConnection({
      status, mode, data, error, checkedAt, explanationAccepted
    } = {}) {
      const root = document.createElement('section');

      const add = (tag, text) => {
        const node = document.createElement(tag);
        node.textContent = String(text);
        root.appendChild(node);
        return node;
      };

      const retry = () => {
        add('p',
          '다시 점검하려면 제공 화면의 AI 연결 점검 버튼을 직접 누르세요.');
      };

      add('h3', 'AI 연결 점검 결과');

      if (status === 'idle') {
        add('p', 'AI 연결 점검 전');
        add('p', '아직 모델 응답과 앱 이용 권한을 점검하지 않았습니다.');
        return root;
      }

      if (status === 'loading') {
        add('p', 'AI 연결 점검 중');
        add('p', '현재 계정의 앱 권한과 모델 응답을 확인하고 있습니다.');
        add('p', '필요하면 제공 화면의 AI 연결 점검 취소 버튼을 누르세요.');
        return root;
      }

      if (status === 'ok') {
        if (!data ||
            data.transportChecked !== true ||
            !['test', 'verified'].includes(data.audienceAuthorization) ||
            !Number.isInteger(data.modelCount) ||
            data.modelCount < 0) {
          add('p', 'AI 연결 점검 결과 확인 불가');
          retry();
          return root;
        }

        if (data.audienceAuthorization === 'test') {
          add('p', '시험 연결 점검(test)');
          add('p', '시험 모델 응답이며 실제 앱 이용 권한 확인은 아닙니다.');
        } else {
          add('p', '앱 권한 확인 후 점검(verified)');
          add('p', '점검 시각 기준 앱 권한과 모델 응답을 확인했습니다.');
        }

        if (mode === 'demo') {
          add('p', '예제 응답(demo): 실제 AI 연결 성공이 아닙니다.');
        }

        add('p', '응답 모델 수: ' + data.modelCount);
        add('p', '점검 시각: ' + (checkedAt || '확인 불가'));

        if (data.modelCount === 0) {
          add('p', '사용 가능한 모델이 없습니다. 담당자에게 모델 허용 설정을 확인하세요.');
        }

        add('p', '사건 설명은 아직 실행하지 않았습니다.');
        add('p', '모델 응답 점검과 실제 사건 설명 실행은 별개입니다.');
        add('p', '사건 설명 결과는 보안 기록에서 별도로 확인하세요.');

        retry();
        return root;
      }

      if (status === 'error') {
        const code = typeof error?.code === 'string'
          ? error.code : 'UNVERIFIED';

        const message = typeof error?.message === 'string'
          ? error.message : 'AI 연결 결과를 확인할 수 없습니다.';

        add('p', 'AI 연결 점검 실패');
        add('p', '오류 코드: ' + code);
        add('p', '오류 메시지: ' + message);

        switch (code) {
          case 'ON_AI_LOGIN_REQUIRED':
            add('p', '학생 앱에서 먼저 포털 계정을 연결하세요.');
            break;

          case 'ON_AI_PROVISIONING_PENDING':
          case 'ON_AI_TRANSPORT_PENDING':
            add('p', '앱 이용 권한 준비 중입니다.');
            add('p', '담당자에게 계정 연결과 앱 권한 발급 상태를 확인하세요.');
            break;

          case 'ON_AI_LOGIN_EXPIRED':
          case 'ON_AI_LOGIN_REJECTED':
          case 'ON_AI_AUTHORIZATION_CHANGED':
          case 'WB_CLCO_AUTH_REQUIRED':
            add('p', '인증 또는 계정 권한 확인이 필요합니다.');
            add('p', '계정 연결 상태를 다시 확인하고 담당자에게 문의하세요.');
            break;

          case 'WB_CLCO_ACCESS_BLOCKED':
            add('p', 'AI 접근 권한이 제한되었습니다.');
            add('p', '담당자에게 앱 이용 권한을 확인하세요.');
            break;

          case 'WB_CLCO_COHORT_BUDGET_EXHAUSTED':
            add('p', '반의 AI 사용량이 소진되었습니다.');
            add('p', '담당자에게 사용량을 확인하세요.');
            break;

          case 'WB_CLCO_LIMIT_REACHED':
            add('p', 'AI 이용 한도에 도달했습니다.');
            add('p', '담당자에게 이용 한도를 확인하세요.');
            break;

          case 'WB_CLCO_SESSION_CLOSED':
            add('p', '현재 AI 이용 시간이 아닙니다.');
            add('p', '이용 가능 시간을 확인하세요.');
            break;

          case 'WB_CLCO_RATE_LIMITED':
            add('p', 'AI 요청 제한 상태입니다.');
            add('p', '잠시 후 직접 다시 점검하세요.');
            break;

          case 'ON_AI_LOGIN_TIMEOUT':
          case 'WB_CLCO_TIMEOUT':
          case 'REQUEST_TIMEOUT':
          case 'ENGINE_TIMEOUT':
          case 'TIMEOUT':
            add('p', 'AI 연결 또는 서버 응답 시간이 초과되었습니다.');
            break;

          case 'ON_AI_LOGIN_UNAVAILABLE':
          case 'NETWORK_ERROR':
            add('p', '네트워크 또는 서버 연결을 확인하세요.');
            break;

          case 'CANCELLED':
            add('p', 'AI 연결 점검이 취소되었습니다.');
            add('p', '이전 점검 결과는 현재 결과가 아닙니다.');
            break;

          case 'ON_AI_MODEL_LIST_EMPTY':
            add('p', '사용 가능한 모델이 없습니다.');
            add('p', '담당자에게 모델 허용 설정을 확인하세요.');
            break;

          case 'NATIVE_HOST_DISABLED':
            add('p', 'start-alekov.ps1 실행 도구로 앱을 시작했는지 확인하세요.');
            break;

          default:
            add('p', 'AI 연결 상태 확인 불가');
            add('p', '담당자에게 계정 연결과 앱 권한을 확인하세요.');
        }

        retry();
        return root;
      }

      add('p', 'AI 연결 상태 확인 불가');
      retry();
      return root;
    },
    renderExplanation({
      event, explanation, checkedAt
    } = {}) {
      const root = document.createElement('section');

      const add = (tag, text) => {
        const node = document.createElement(tag);
        node.textContent = String(text);
        root.appendChild(node);
        return node;
      };

      add('h3', 'AI 보안 사건 설명');

      const status = explanation?.status ?? 'idle';

      if (status === 'error') {
        const code = typeof explanation.error?.code === 'string'
          ? explanation.error.code : 'UNVERIFIED';

        const message = typeof explanation.error?.message === 'string'
          ? explanation.error.message : 'AI 설명 결과를 확인할 수 없습니다.';

        add('p', 'AI 설명 실패: ' + message);
        add('p', '오류 코드: ' + code);

        if (event?.id) {
          add('p', '사건 ID: ' + event.id);
        }

        if (code === 'ON_AI_INVALID_INPUT') {
          add('p', '설명에 필요한 사건 근거 또는 규칙이 부족하거나 확인되지 않았습니다.');
        } else if (code === 'ON_AI_INVALID_OUTPUT') {
          add('p', '근거 ID, 조치 또는 응답 형식이 기록과 맞지 않아 이 설명을 사용할 수 없습니다.');
          add('p', '이미 조치를 실행했다고 주장하는 설명도 사용할 수 없습니다.');
        } else if (code === 'SUBJECT_SCOPE_UNVERIFIED') {
          add('p', '현재 로그인과 선택한 사건의 연결을 확인할 수 없습니다.');
        } else if (code === 'CANCELLED') {
          add('p', '사건 설명 요청이 취소되었습니다.');
          add('p', '이전 설명 결과는 현재 결과가 아닙니다.');
        } else if (code.includes('TIMEOUT')) {
          add('p', 'AI 설명 응답 시간이 초과되었습니다.');
        }

        add('p', '기존 보안 기록은 그대로 유지됩니다.');
        add('p', 'AI 설명 실패는 기존 업무 앱 판정이나 보안 기록을 변경하지 않습니다.');
        add('p', 'AI 연결 또는 응답 문제 자체는 과제 실패를 뜻하지 않습니다.');
        add('p', '필요하면 보안 기록에서 직접 다시 요청하세요.');

        return root;
      }

      if (!event) {
        add('p', '보안 기록에서 기록을 먼저 고르세요.');
        return root;
      }


      if (status === 'idle') {
        add('p', '사건 설명 실행 전');
        add('p', 'AI 연결 점검과 사건 설명 실행은 별개입니다.');
        add('p', '보안 기록에서 사건을 선택한 뒤 설명을 요청하세요.');
        return root;
      }

      if (status === 'loading') {
        add('p', 'AI 사건 설명 요청 중');

        if (event?.id) {
          add('p', '사건 ID: ' + event.id);
        }

        add('p', '현재 선택한 사건의 설명 응답을 기다리고 있습니다.');
        return root;
      }

      if (status === 'ok') {
        if (typeof event?.id !== 'string' ||
            event.id.trim() === '' ||
            typeof explanation.data?.summary !== 'string' ||
            explanation.data.summary.trim() === '') {
          add('p', 'AI 사건 설명 확인 불가');
          add('p', '사건 ID 또는 설명 응답을 확인할 수 없습니다.');
          add('p', '기존 보안 기록은 그대로 유지됩니다.');
          return root;
        }

        const data = explanation.data;

        const reject = (reason) => {
          add('p', 'AI 설명 확인 불가: ' + reason);
          add('p', '기존 보안 기록은 그대로 유지됩니다.');
          return root;
        };

        if (data.executed === true) {
          return reject(
            '이미 조치를 실행했다고 주장하는 설명은 사용할 수 없습니다.'
          );
        }

        if (data.executed !== false ||
            data.requiresHumanConfirmation !== true) {
          return reject(
            '사람 확인 및 미실행 상태가 응답 계약과 일치하지 않습니다.'
          );
        }

        const validTextRow = (row) =>
          typeof row?.id === 'string' &&
          row.id.trim() !== '' &&
          typeof row.text === 'string' &&
          row.text.trim() !== '';

        if (!Array.isArray(event.evidence) ||
            event.evidence.length === 0 ||
            !event.evidence.every(validTextRow)) {
          return reject('설명에 필요한 사건 근거가 부족합니다.');
        }

        if (!Array.isArray(event.rules) ||
            event.rules.length === 0 ||
            !event.rules.every(validTextRow)) {
          return reject('설명에 필요한 사건 규칙이 부족합니다.');
        }

        const evidenceMap = new Map(
          event.evidence.map(row => [row.id, row.text])
        );

        if (evidenceMap.size !== event.evidence.length) {
          return reject('사건 기록에 중복된 근거 ID가 있습니다.');
        }

        if (!Array.isArray(data.evidenceIds) ||
            data.evidenceIds.length === 0) {
          return reject('AI 설명에 인용된 근거가 부족합니다.');
        }

        const citedIds = new Set(data.evidenceIds);

        if (citedIds.size !== data.evidenceIds.length) {
          return reject('AI 설명에 중복된 근거 ID가 있습니다.');
        }

        const unmatchedIds = data.evidenceIds.filter(
          id => !evidenceMap.has(id)
        );

        if (unmatchedIds.length > 0) {
          return reject(
            '근거가 맞지 않습니다. 선택한 사건에 없는 근거 ID: ' +
            unmatchedIds.join(', ')
          );
        }

        if (citedIds.size !== evidenceMap.size) {
          return reject(
            '선택한 사건의 근거가 빠짐없이 인용되지 않았습니다.'
          );
        }


        if (!event.state ||
            !['allowed', 'denied', 'unknown'].includes(event.state.access) ||
            !['active', 'expired', 'revoked', 'unknown'].includes(event.state.session) ||
            !['compliant', 'noncompliant', 'unknown'].includes(event.state.device)) {
          return reject('사건의 현재 상태가 응답 계약과 일치하지 않습니다.');
        }

        if (!Array.isArray(event.supportedActions) ||
            !Array.isArray(data.proposals) ||
            data.proposals.length > 3) {
          return reject('조치 제안 자료를 확인할 수 없습니다.');
        }

        for (const proposal of data.proposals) {
          if (!proposal ||
              typeof proposal.action !== 'string' ||
              !event.supportedActions.includes(proposal.action)) {
            return reject(
              '연동 시스템이 지원하지 않는 조치가 포함되어 있습니다.'
            );
          }

          if (typeof proposal.reason !== 'string' ||
              proposal.reason.trim() === '') {
            return reject('조치 제안의 이유를 확인할 수 없습니다.');
          }

          if (!Array.isArray(proposal.evidenceIds) ||
              proposal.evidenceIds.length === 0 ||
              new Set(proposal.evidenceIds).size !== proposal.evidenceIds.length ||
              !proposal.evidenceIds.every(id => evidenceMap.has(id))) {
            return reject('조치 제안의 근거가 선택한 사건과 맞지 않습니다.');
          }
        }


        root.setAttribute(
          'data-student-explanation-event',
          event.id
        );

        add('p', '사건 ID: ' + event.id);
        add('p', '설명 응답 시각: ' + (checkedAt || '확인 불가'));

        if (explanation.mode === 'demo') {
          add('p', '예제 응답(demo): 실제 AI 사건 설명 성공이 아닙니다.');
        } else {
          add('p', 'AI 사건 설명 응답 확인');
        }

        add('h4', 'AI 설명(참고용)');
        add('p', data.summary);

        add('p',
          'AI 설명은 해석이며 사실 판단은 실제 근거와 연동 시스템의 상태를 기준으로 합니다.');

        add('h4', '인용한 근거');

        const evidenceList = add('ul', '');

        for (const id of data.evidenceIds) {
          const item = document.createElement('li');
          item.textContent = id + ' — ' + evidenceMap.get(id);
          evidenceList.appendChild(item);
        }

        add('h4', '현재 적용 규칙');

        const ruleList = add('ul', '');

        for (const rule of event.rules) {
          const item = document.createElement('li');
          item.textContent = rule.id + ' — ' + rule.text;
          ruleList.appendChild(item);
        }

        add('h4', '확인되지 않은 현재 상태');

        const stateNames = {
          access: '접속',
          session: '세션',
          device: '기기'
        };

        const unknownStates = Object.keys(stateNames).filter(
          key => event.state[key] === 'unknown'
        );

        if (unknownStates.length === 0) {
          add('p', '없음');
        } else {
          const stateList = add('ul', '');

          for (const key of unknownStates) {
            const item = document.createElement('li');
            item.textContent =
              stateNames[key] + ': 확인 불가(unknown)';
            stateList.appendChild(item);
          }
        }

        add('h4', 'AI 대응 조치 제안');

        if (data.proposals.length === 0) {
          if (event.supportedActions.length === 0) {
            add('p',
              '연동 시스템이 지원하는 조치가 없어 제안이 없습니다(정상).');
          } else {
            add('p',
              'AI가 이 기록에 대해 제안한 조치가 없습니다.');
          }
        } else {
          const proposalList = add('ul', '');

          for (const proposal of data.proposals) {
            const item = document.createElement('li');

            const action = document.createElement('p');
            action.textContent = '제안 조치: ' + proposal.action;
            item.appendChild(action);

            const reason = document.createElement('p');
            reason.textContent = '제안 이유: ' + proposal.reason;
            item.appendChild(reason);

            const references = document.createElement('p');
            references.textContent =
              '인용 근거 ID: ' + proposal.evidenceIds.join(', ');
            item.appendChild(references);

            const execution = document.createElement('p');
            execution.textContent =
              '사람 확인이 필요하며 실행되지 않았습니다.';
            item.appendChild(execution);

            proposalList.appendChild(item);
          }
        }

        add('p', '사람 확인 필요: true');
        add('p', '실행 여부: 미실행(executed: false)');
        add('p',
          'AI 설명이나 제안만으로 보안 조치가 실행되지는 않습니다.');

        add('p', 'AI 설명은 참고용이며 기존 보안 기록을 변경하지 않습니다.');
        add('p', '조치 제안은 자동으로 실행하지 않습니다.');

        return root;
      }



      add('p', 'AI 사건 설명 상태 확인 불가');
      add('p', '기존 보안 기록은 그대로 유지됩니다.');

      return root;
    },
    renderAction({
      status,
      event,
      actionId,
      target,
      receipt,
      observation,
      message,
      confirmationExpiresAt,
      error
    } = {}) {
      const root = document.createElement('section');

      const add = (tag, text) => {
        const node = document.createElement(tag);
        node.textContent = String(text);
        root.appendChild(node);
        return node;
      };

      add('h3', '보안 조치 요청 및 원천 처리 결과');

      add('p',
        'AI 조치 제안, 사람 확인, 서버 접수 및 실제 효과 관측은 서로 다른 단계입니다.');

      const showUnknown = () => {
        add('p', '결과 불명(unknown)');
        add('p', '성공이나 효과 없음으로 판단하지 마세요.');
        add('p',
          '조치를 다시 집행하지 말고 제공 화면의 원천 결과만 재조회 버튼을 사용하세요.');
      };

      const hasId = value =>
        typeof value === 'string' && value.trim() !== '';

      const addField = (label, value) => {
        if (hasId(value) || Number.isSafeInteger(value)) {
          add('p', label + ': ' + value);
        }
      };

      // Render only the current input. Never retain previous action data.
      if (status !== 'idle') {
        const mismatchedReceipt =
          (hasId(receipt?.eventId) &&
            receipt.eventId !== event?.id) ||
          (hasId(receipt?.actionId) &&
            receipt.actionId !== actionId);

        if (mismatchedReceipt) {
          add('p',
            '현재 사건 또는 조치와 서버 응답의 식별자가 일치하지 않습니다.');
          showUnknown();
          return root;
        }

        add('h4', '현재 사건 및 조치 정보');

        if (hasId(event?.id)) {
          root.setAttribute(
            'data-student-action-event',
            event.id
          );

          addField('사건 ID', event.id);
        }

        if (Array.isArray(event?.evidence)) {
          const evidenceIds = event.evidence
            .map(item => item?.id)
            .filter(hasId);

          if (evidenceIds.length > 0) {
            add('p', '근거 ID: ' + evidenceIds.join(', '));
          }
        }

        addField('조치 ID(actionId)', actionId);
        addField('실제 대상 ID(target.id)', target?.id);
        addField('대상 세대(generation)', target?.generation);

        if (hasId(receipt?.requestId)) {
          root.setAttribute(
            'data-student-action-request',
            receipt.requestId
          );

          addField('요청 ID(requestId)', receipt.requestId);
        }

        addField('처리 영수증 ID(receiptId)', receipt?.receiptId);
        addField('응답 버전(version)', receipt?.version);

        if (receipt?.replayed === true) {
          add('p', '기존 응답 재전달(replayed: true)');
          add('p',
            '기존 응답의 재전달은 새로운 조치 집행을 의미하지 않습니다.');
        } else if (receipt?.replayed === false) {
          add('p', '응답 재전달 여부(replayed: false)');
        }

        if (receipt?.superseded === true) {
          add('p',
            '이전 조회 결과는 최신 결과를 대신하지 않습니다(superseded).');
          showUnknown();
          return root;
        }
      }

      add('h4', '현재 처리 상태');

      switch (status) {
        case 'idle':
          add('p', '아직 미실행(idle)');
          add('p', 'AI 조치 제안만으로 조치가 실행되지는 않습니다.');

          if (message) {
            add('p', message);
          }

          add('p',
            '연동 시스템이 지원하는 조치가 없으면 조치 준비 버튼이 표시되지 않는 것이 정상입니다.');
          break;

        case 'loading':
          add('p', '조치 준비 또는 원천 결과 조회 중(loading)');
          add('p', '현재 처리 결과는 아직 확인되지 않았습니다.');

          if (message) {
            add('p', message);
          }
          break;

        case 'prepared':
          add('p', '준비됨·미실행(prepared)');
          add('p',
            '실제 대상과 조치 내용을 확인한 후 별도의 사람 확인이 필요합니다.');

          if (confirmationExpiresAt) {
            add('p', '사람 확인 기한: ' + confirmationExpiresAt);
          } else {
            add('p', '사람 확인 기한: 확인 불가');
          }

          add('p',
            '제공 화면의 대상과 조치를 확인했으며 집행합니다 버튼을 사용하세요.');
          break;

        case 'executing':
          add('p', '서버에 전달 중(executing)');
          add('p',
            '사람 확인 후 요청을 전달하는 중이며 처리 결과는 아직 확인되지 않았습니다.');
          break;

        case 'pending':
          add('p', '서버 접수·처리 중(pending)');
          add('p', '요청 접수 응답(ACK)은 실제 조치 효과가 아닙니다.');
          add('p', '연동 시스템의 실제 처리 결과는 아직 확인되지 않았습니다.');
          break;

        case 'succeeded':
          if (observation?.effectApplied === true &&
              typeof observation.observedAt === 'string' &&
              Number.isFinite(Date.parse(observation.observedAt)) &&
              typeof receipt?.receiptId === 'string' &&
              receipt.receiptId.trim() !== '') {
            add('p', '효과 확인(succeeded)');
            add('p', '관측 시각: ' + observation.observedAt);
            add('p', 'effectApplied: true');
            add('p', 'receiptId: ' + receipt.receiptId);
          } else {
            showUnknown();
          }
          break;

        case 'denied':
          add('p', '연동 시스템 거절(denied)');
          add('p', message || '연동 시스템이 조치 요청을 거절했습니다.');
          break;

        case 'failed':
          add('p', '연동 시스템 처리 실패(failed)');
          add('p', message || '연동 시스템에서 조치 처리에 실패했습니다.');
          break;

        case 'unknown':
          showUnknown();
          break;

        case 'expired':
          add('p', '확인 기한 지남(expired)');
          add('p', '이번 준비 상태로는 조치를 집행할 수 없습니다.');
          add('p', '필요한 경우 제공 화면에서 조치를 다시 준비하세요.');
          break;

        case 'error':
          add('p', '요청 처리 안 됨(error)');
          add('p', '요청 오류의 원인을 확인하세요.');
          break;

        default:
          add('p', '조치 상태 확인 불가');
          showUnknown();
          break;
      }

      if (typeof error?.code === 'string') {
        add('p', '오류 코드: ' + error.code);
      }

      if (typeof error?.message === 'string') {
        add('p', '오류 메시지: ' + error.message);
      }

      add('p',
        '조치 화면 취소는 이미 서버에 전달된 조치의 효과를 되돌리는 기능이 아닙니다.');

      return root;
    },
  };
}
