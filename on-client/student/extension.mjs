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

        // No security action buttons or requests in stage 15.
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
    renderStatus() { return '학생 구현 대기: 기기·세션·알림과 연결 점검 상태를 구분하세요.'; },
    renderVulnerabilities() { return '학생 구현 대기: 정확한 설치 버전·OSV 출처·조회 시각·부분 결과·조회 실패를 구분하세요.'; },
    renderAiConnection() { return '학생 구현 대기: 모델 응답 점검과 실제 사건 설명을 구분하고 AI 오류·취소·수동 복구를 안내하세요.'; },
    renderExplanation() { return '학생 구현 대기: 선택한 사건의 근거·규칙·현재 상태와 AI 설명을 연결하세요. 제안은 자동 실행하지 않습니다.'; },
    renderAction() { return '학생 구현 대기: 현재 사건·조치·실제 대상·사람 확인·ACK와 원천 효과·unknown을 구분하세요.'; },
  };
}
