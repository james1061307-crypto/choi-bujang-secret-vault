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
    renderDecision() { return '학생 구현 대기: 서버의 판정과 이유를 연결하세요.'; },
    renderEvents() { return '학생 구현 대기: 본인 접속·XDR 기록을 연결하세요.'; },
    renderStatus() { return '학생 구현 대기: 기기·세션·알림과 연결 점검 상태를 구분하세요.'; },
    renderVulnerabilities() { return '학생 구현 대기: 정확한 설치 버전·OSV 출처·조회 시각·부분 결과·조회 실패를 구분하세요.'; },
    renderAiConnection() { return '학생 구현 대기: 모델 응답 점검과 실제 사건 설명을 구분하고 AI 오류·취소·수동 복구를 안내하세요.'; },
    renderExplanation() { return '학생 구현 대기: 선택한 사건의 근거·규칙·현재 상태와 AI 설명을 연결하세요. 제안은 자동 실행하지 않습니다.'; },
    renderAction() { return '학생 구현 대기: 현재 사건·조치·실제 대상·사람 확인·ACK와 원천 효과·unknown을 구분하세요.'; },
  };
}
