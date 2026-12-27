# 케셰브 - ZTNA & XDR 보안 Agent

## 1. 프로젝트 목적

케셰브는 사용자가 자신의 로그인 상태, 등록 기기, 현재 세션,
업무 앱 접근 판정, 접속 기록 및 저장된 XDR 경보를 확인하는
Windows 기반 로컬 보안 Agent 학습 프로젝트이다.

AI 연결 점검, 근거 기반 사건 설명, 대응 조치 제안 및 원천 처리 결과,
설치 패키지의 알려진 취약점 조회 결과를 제공한다.

현재 버전은 13~20단계 학생 기능 구현을 마친 검증 중인 버전이다.
운영 환경의 실제 보안 조치 집행과 최종 누적 재현은 미확인 상태이며,
v1.0 완료 제품으로 표시하지 않는다.

기존 1~12단계 BYTE BACK 자료실 및 XDR-01~06 프로젝트를 보존한다.
케셰브는 기존 저장소의 on-client 폴더에서 별도로 실행한다.

## 2. 실행 환경

### 실제 확인한 환경

| 항목 | 확인한 버전 |
|---|---|
| 운영체제 | Windows NT 10.0.26300.0 |
| PowerShell | 5.1.26100.10068 |
| Node.js | v24.19.0 |
| npm | 11.17.0 |
| Git | 2.56.1.windows.2 |
| 시작 틀 | alekov-client-starter 0.2.22 |

확인 날짜: 2026-12-27

### 지원 범위

- Windows PC 및 PC 웹 브라우저
- 실행 도구가 허용하는 Node.js 버전: 22~24
- package.json 지정 및 실제 검증 버전: 24.19.0
- 외부 npm 의존성 없음
- on-client 실행을 위한 별도 npm install 불필요
- Git은 소스 관리 및 제출에 사용
- Workbench는 앱 실행 중 계속 켜 둘 필요 없음

Node.js는 https://nodejs.org 에서 준비한다.

Node.js 26은 실행 도구의 지원 범위에 포함되지 않는다.
Linux, macOS, 모바일 환경의 실행은 검증하지 않았다.
Node.js 22 및 23의 실제 실행도 검증하지 않았다.

## 3. 작업 위치와 프로젝트 구조

실제 작업 폴더:

C:\Users\admin\work\choi-bujang-secret-vault

다른 PC에서는 본인의 저장소 경로로 변경한다.

공개 저장소:

https://github.com/james1061307-crypto/choi-bujang-secret-vault

주요 파일 구조:

```text
choi-bujang-secret-vault/
|-- README.md
|-- aleph.config.json
|-- src/                         기존 방어전 코드
|-- xdr/                         기존 XDR 학습 코드
|-- public/                      기존 자료실
`-- on-client/
    |-- README.md
    |-- package.json
    |-- docs/
    |   |-- STUDENT_RUNBOOK.md
    |   |-- STUDENT_LAUNCH_GUIDE.md
    |   |-- IMPLEMENTATION_CONTRACT.md
    |   |-- CONNECTION_TROUBLESHOOT.md
    |   |-- AI_SETUP_GUIDE.md
    |   |-- SDP_HOST_CONNECTION.md
    |   `-- FINAL_PRODUCT_GUIDE.md
    |-- public/
    |   |-- index.html
    |   |-- app.js
    |   |-- ai-connect.mjs
    |   |-- vulnerabilities-view.mjs
    |   `-- style.css
    |-- student/
    |   |-- extension.mjs
    |   `-- engine-adapter.mjs
    |-- src/
    |   |-- server.mjs
    |   |-- engine.mjs
    |   |-- engine/
    |   |-- connection/
    |   |-- ai/
    |   |-- actions/
    |   `-- vulnerabilities/
    `-- tools/
        |-- start-alekov.ps1
        `-- prepare-native-host.ps1
```

Git 커밋은 저장소 최상위에서 수행한다.
케셰브 실행은 on-client 폴더에서 수행한다.

## 4. 실행 방법

### 4.1 준비

Node.js 24.19.0과 Git을 준비한다.

기존 프로젝트가 있으면 다시 복제하거나 덮어쓰지 않는다.
새 환경에서 저장소를 복제하는 절차는 22단계에서 별도로 검증한다.

실제 사용한 Node.js는 사용자 홈의 portable Node.js이다.
현재 PC에서는 다음 명령으로 PowerShell의 PATH를 설정한다.

```powershell
$env:Path = "$HOME\tools\node-v24.19.0-win-x64;$env:Path"
node -v
npm.cmd -v
git --version
```

위 portable 경로는 현재 PC의 실제 경로이다.
다른 PC에 Node.js가 정상 설치되어 있다면 PATH 추가는 필요 없다.

### 4.2 PowerShell 작업 위치

파일 탐색기에서 on-client 폴더를 열고
주소 표시줄에 powershell을 입력한다.

또는 PowerShell에서 다음 명령을 실행한다.

```powershell
Set-Location "$HOME\work\choi-bujang-secret-vault\on-client"
```

### 4.3 학생 코드 문법 검사

```powershell
npm.cmd run check
```

package.json에 정의된 명령은 다음과 같다.

```text
node --check student/extension.mjs
```

문법 검사는 실제 서버 연결이나 기능 통과를 증명하지 않는다.

### 4.4 서버 실행

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1
```

ExecutionPolicy Bypass는 해당 실행에만 적용한다.
PC 전체의 실행 정책이나 보안 설정은 변경하지 않는다.

실행 도구는 폴더, Node.js 버전, 포트를 확인한다.
계정 연결용 로컬 설정을 준비하고 src/server.mjs를 실행한다.

정상 시작 안내:

```text
계정 연결 준비가 끝났습니다. 앱에서 확인 번호로 로그인·승인을 진행하세요.
케셰브가 켜졌습니다. 브라우저에서 http://127.0.0.1:5189/ 을 여세요.
서버가 응답한 것만 확인했습니다. AI 연결 상태는 화면에서 따로 확인해 주세요.
```

이 안내는 서버 실행을 뜻하며 SDP 또는 AI 연결 성공을 뜻하지 않는다.

### 4.5 브라우저 접속

주소창에 다음 주소를 직접 입력한다.

http://127.0.0.1:5189/

보호 현황, 업무 앱, 보안 기록 메뉴를 확인한다.

기본 실행에서 SDP가 연결되지 않았다면 연결 없음으로 표시된다.
이를 접근 허용, 보안 정상 또는 실제 탐지 성공으로 해석하지 않는다.

## 5. 종료 및 재실행

1. 서버를 실행한 PowerShell 창에서 Ctrl+C를 누른다.
2. 브라우저에서 기존 주소가 더 이상 응답하지 않는지 확인한다.
3. 같은 on-client 폴더에서 실행 명령을 다시 실행한다.
4. 서버 시작 안내를 확인한다.
5. 브라우저에서 Ctrl+Shift+R로 화면을 새로 불러온다.

새 PowerShell 창에서는 필요한 경우 portable Node.js PATH를 다시 설정한다.

기존 프로젝트 파일이나 Git 기록을 삭제하지 않는다.
계정 연결과 AI 승인 상태는 화면에서 다시 확인한다.

## 6. 계정 및 AI 연결 절차

계정 연결과 AI 앱 승인은 별개의 절차이다.

### 계정 연결

1. 보호 현황의 계정 연결 시작을 누른다.
2. 계정 확인 페이지 열기를 누른다.
3. 포털에서 같은 ALEPH 계정과 확인 번호를 확인한다.
4. 앱으로 돌아와 로그인 확인 완료를 누른다.
5. 필요한 경우 현재 로그인 확인을 누른다.

### AI 앱 승인

1. AI 연결 시작을 누른다.
2. 승인 페이지 열기를 누른다.
3. 확인 번호와 승인 대상을 확인하고 승인한다.
4. 승인했으며 연결 확인을 누른다.
5. 필요한 경우 상태 다시 확인을 누른다.
6. AI 연결 점검 버튼을 눌러 모델 응답을 확인한다.

모델 목록 확인은 AI 사건 설명 성공과 다르다.
실제 사건 설명은 보안 기록에서 기록을 선택한 후 별도로 요청한다.

AI 설명은 참고용이며 접근 판정이나 보안 조치를 자동 실행하지 않는다.
실제 보안 조치 집행은 원천 시스템과 사람의 확인이 필요하다.

## 7. 실행 상태 구분

| 상태 | 의미 |
|---|---|
| 연결 없음 | 기존 엔진과의 연결을 확인하지 못함 |
| demo | 예제 자료이며 실제 연결 결과가 아님 |
| unknown | 상태 확인 불가 |
| idle | 아직 요청하지 않음 |
| loading | 요청 또는 조회 진행 중 |
| ok | 해당 응답을 받은 상태 |
| error | 요청 실패 |

ok 상태만으로 모든 외부 시스템의 정상 연결이나 안전성을
보장하지 않는다.

기본 실행과 demo 실행을 실제 운영 연결 성공으로 기록하지 않는다.

## 8. 제공 코드 보존

제공 서버, 인증 설정, 엔진 어댑터 및 공통 UI를 수정하지 않는다.

학생 구현 파일은 student/extension.mjs이다.
13~20단계의 학생 기능은 이 파일에 구현하였다.

기존 자료실의 Vercel 배포 및 aleph.config.json은
케셰브 로컬 실행과 별개의 기존 과제 구성이다.

비밀번호, API 키, 토큰, 인증서, 개인 설정 원문은
문서, 화면, Git 커밋 및 제출물에 포함하지 않는다.

## 9. 참고 문서

- [학생 실행 안내](STUDENT_LAUNCH_GUIDE.md)
- [학생 구현 계약](IMPLEMENTATION_CONTRACT.md)
- [연결 장애 대응](CONNECTION_TROUBLESHOOT.md)
- [AI 연결 안내](AI_SETUP_GUIDE.md)
- [SDP 연결 안내](SDP_HOST_CONNECTION.md)
- [최종 제품 기준](FINAL_PRODUCT_GUIDE.md)

## 10. 시스템 구성도

### 10.1 Mermaid 구성도

```mermaid
flowchart TD
    U["사용자 PC 브라우저<br/>http://127.0.0.1:5189/"]
    L["실행 도구<br/>tools/start-alekov.ps1"]
    P["제공 화면 및 API 처리<br/>public/index.html<br/>public/app.js"]
    S["학생 구현 화면<br/>student/extension.mjs"]
    N["로컬 Node.js 서버<br/>src/server.mjs"]
    E["제공 엔진 연결<br/>src/engine.mjs<br/>src/engine/"]
    X["기존 SDP 및 XDR 시스템"]
    C["계정 연결 관리<br/>src/connection/"]
    A["AI 연결 및 요청 처리<br/>src/ai/"]
    G["CLCO AI 게이트웨이"]
    R["조치 요청 및 결과 처리<br/>src/actions/"]
    V["설치 패키지 대조<br/>src/vulnerabilities/"]
    O["OSV 공개 취약점 정보"]
    H["내 PC 상태 조회<br/>src/pc-status.mjs"]

    L --> N
    U --> P
    P -->|검증된 표시용 입력| S
    P <-->|로컬 HTTP API| N
    N <--> E
    E <-->|운영자 설정 필요| X
    N <--> C
    N <--> A
    A <-->|계정 및 앱 권한 필요| G
    N <--> R
    R -.->|실제 집행 연동 미완료| X
    N <--> V
    V <-->|승인된 공개 패키지만 조회| O
    N --> H

    classDef student fill:#dcfce7,stroke:#16a34a,color:#14532d
    class S student
```

### 10.2 구성 요소별 역할

모든 파일 경로는 on-client 폴더를 기준으로 한다.

| 구성 요소 | 실제 파일 또는 위치 | 역할 |
|---|---|---|
| 실행 도구 | tools/start-alekov.ps1 | 실행 환경과 포트 확인 및 서버 시작 |
| 브라우저 화면 | public/index.html | 보호 현황, 업무 앱, 보안 기록 |
| 공통 UI | public/app.js | API 요청, 응답 검증, 상태 관리, 학생 화면 호출 |
| 학생 구현 | student/extension.mjs | 검증된 입력에 따른 화면 표시 |
| 로컬 서버 | src/server.mjs | 브라우저 요청 및 제공 기능 연결 |
| 엔진 연결 | src/engine.mjs, src/engine/ | 기존 접근 제어 및 XDR 시스템 연결 |
| 계정 연결 | src/connection/ | 포털 계정 연결 관리 |
| AI 처리 | src/ai/ | 앱 권한 및 AI 요청 처리 |
| 조치 처리 | src/actions/ | 조치 준비, 요청 및 원천 결과 처리 |
| 패키지 조회 | src/vulnerabilities/project-scan.mjs | 프로젝트 설치 버전 대조 |
| OSV 연결 | src/vulnerabilities/osv.mjs | 승인된 공개 패키지 취약점 조회 |
| PC 상태 | src/pc-status.mjs | 로컬 PC 상태 조회 |

위 구성도는 모듈의 기능별 관계를 표현한다.
모든 외부 시스템이 실제 연결되었다는 의미는 아니다.

### 10.3 데이터 흐름

1. 실행 도구가 Node.js 서버를 시작한다.
2. 브라우저가 로컬 서버에서 공통 UI를 불러온다.
3. public/app.js가 필요한 로컬 API를 요청한다.
4. 서버가 설정된 엔진 또는 제공 서비스에 요청을 전달한다.
5. 공통 UI가 응답 계약과 현재 요청 상태를 확인한다.
6. 학생 구현 함수가 전달받은 데이터와 오류를 DOM에 표시한다.
7. 학생 함수는 자체적으로 외부 API를 호출하거나
   보안 정책 및 인증 정보를 변경하지 않는다.

AI 설명은 근거를 해석하고 대응 조치를 제안하는 참고 자료이다.
AI 설명으로 접근 판정을 변경하거나 조치를 자동 집행하지 않는다.

보안 기록은 기존 시스템에 저장된 기록을 조회한다.
브라우저에서 새로운 XDR 탐지를 수행하지 않는다.

### 10.4 확인한 로컬 API 경로

다음 경로는 public/app.js의 요청 코드에서 확인하였다.

| API 경로 | 역할 |
|---|---|
| /api/me | 현재 로그인 정보 |
| /api/apps | 업무 앱 목록 |
| /api/events | 본인 접속 기록 및 저장된 XDR 경보 |
| /api/devices | 등록 기기 목록 |
| /api/sessions | 현재 연결 세션 |
| /api/access | 선택한 업무 앱 접근 요청 |
| /api/diagnostics | 연결 진단 정보 |
| /api/ai/check | AI 연결 점검 |
| /api/ai/explain | 선택한 사건의 AI 설명 |
| /api/actions/prepare | 조치 준비 요청 |
| /api/vulnerabilities | 설치 패키지 취약점 조회 |
| /api/pc/status | 내 PC 상태 조회 |

공통 UI에는 /api/actions/ 아래의 조치 단계별 요청 처리도 있다.
학생 구현 함수는 이 요청을 직접 실행하지 않는다.

공개 가능한 외부 주소:

- ALEPH 과제 포털: https://aleph-omega.vercel.app/
- OSV 조회 API: https://api.osv.dev/v1/querybatch

CLCO 및 SDP의 개인 연결 주소, 인증서와 설정값은 공개하지 않는다.

## 11. 학생 구현 함수 및 입력 계약

학생 구현 파일: student/extension.mjs

| 단계 | 함수 | 입력 계약 | 구현 내용 |
|---|---|---|---|
| 13 | renderIdentity | me, devices, sessions | 사용자, 기기, 세션 상태 및 오류 표시 |
| 14 | renderDecision | status, mode, data, error, appId | 업무 앱 접근 판정 및 실패 구분 |
| 15 | renderEvents | status, mode, data, error | 기록 정렬, 필터, 상세 근거 및 규칙 표시 |
| 16 | renderStatus | devices, sessions, notifications, diagnostics, mode | 기기, 세션, 알림, 진단 및 오류 표시 |
| 17 | renderAiConnection | status, mode, data, error, checkedAt, explanationAccepted | AI 연결 점검과 사건 설명 실행 여부 구분 |
| 18 | renderExplanation | event, explanation, checkedAt | 근거 ID 대조, 사건 설명 및 미실행 조치 제안 |
| 19 | renderAction | status, event, actionId, target, receipt, observation, message, confirmationExpiresAt, error | 조치 준비, 접수, 결과 및 효과 관측 구분 |
| 20 | renderVulnerabilities | status, mode, data, error | 설치 버전, 조회 상태, 취약점 ID 및 부분 결과 표시 |

### 11.1 단계별 상태 처리

| 단계 | 주요 상태 및 처리 기준 |
|---|---|
| 13 | loading, ok, error 및 기기와 세션의 unknown 상태 구분 |
| 14 | allow, deny, challenge, unknown 판정과 요청 실패 구분 |
| 15 | access, xdr 기록 분류 및 상태 필터, 최신 기록순 정렬 |
| 16 | 빈 목록, 오류, 진단 정보 및 미지원 조치 구분 |
| 17 | idle, loading, error, 시험 연결 test, 권한 확인 verified 구분 |
| 18 | 근거 불일치와 부족한 근거 거부, 사람 확인 필요 및 미실행 표시 |
| 19 | idle, loading, prepared, executing, pending, succeeded, denied, failed, unknown, expired, error 구분 |
| 20 | complete, partial, not_checked, not_configured, unverifiable 구분 |

### 11.2 표시 범위 및 제한

- 보안 기록은 본인의 최근 40건 조회 범위이다.
- XDR 경보는 서버에 이미 저장된 경보이다.
- 등록 기기는 본인 명의로 등록되고 회수되지 않은 최대 100개이다.
- 세션은 현재 검증된 연결 하나이며 과거 전체 세션이 아니다.
- unknown은 정상이나 안전을 뜻하지 않는다.
- AI 설명은 선택된 사건의 실제 근거 ID와 연결한다.
- AI 제안은 사람의 확인이 필요하며 실행된 조치가 아니다.
- 서버 접수 상태 pending은 조치 효과 확인이 아니다.
- 조치 성공은 원천 결과와 실제 효과 관측을 구분하여 표시한다.
- 취약점 조회 실패는 알려진 취약점 없음과 다르다.
- 부분 조회 실패에서도 전달받은 취약점 ID를 보존한다.
- 설치 버전은 버전 범위가 아닌 정확한 버전으로 표시한다.

### 11.3 주요 DOM 식별 속성

| 함수 | 식별 속성 |
|---|---|
| renderEvents | data-student-event-id |
| renderEvents | data-student-event-detail |
| renderExplanation | data-student-explanation-event |
| renderAction | data-student-action-event |
| renderAction | data-student-action-request |
| renderVulnerabilities | data-student-package-name |
| renderVulnerabilities | data-student-package-version |

학생 화면은 createElement와 textContent를 사용한다.
서버 응답 문자열을 innerHTML로 삽입하지 않는다.

기록 필터에는 접근 가능한 이름을 사용하며
상세 조회 및 진단 정보 복사는 버튼으로 제공한다.
전체 키보드 접근성 검수는 별도로 완료하지 않았다.

## 12. 제공 코드와 학생 코드의 경계

| 기능 | 제공 영역 | 학생 작성 영역 |
|---|---|---|
| 앱 실행 | tools/start-alekov.ps1, src/server.mjs | 실행 설명서 |
| 로그인 및 계정 승인 | src/connection/, 공통 UI | 로그인 결과 표시 |
| 접근 판정 | 기존 SDP 엔진 및 제공 연결 | renderDecision |
| XDR 탐지 | 기존 탐지 시스템 | renderEvents |
| 알림 및 진단 | 제공 API와 응답 처리 | renderStatus |
| AI 권한 및 모델 연결 | src/ai/, 공통 UI | renderAiConnection |
| AI 사건 설명 요청 | 제공 AI 요청 처리 | renderExplanation |
| 보안 조치 요청 | src/actions/, 공통 UI | renderAction |
| 패키지 및 OSV 조회 | src/vulnerabilities/ | renderVulnerabilities |
| 내 PC 상태 조회 | src/pc-status.mjs, 제공 UI | 학생 성취로 계산하지 않음 |
| 단계 공식 판정 | ALEPH 서버 | 학생 소스 및 문서 제출 |

제공 코드가 실행되는 것과 학생 구현 성취는 구분한다.
기존 엔진의 접근 판정, XDR 탐지 및 실제 집행을
학생 화면 함수가 대신 수행하지 않는다.

공통 UI의 응답 검증, 요청 취소 및 이전 응답 차단 구조는
제공 코드의 기능이며 학생이 새로 구현한 것으로 기록하지 않는다.


## 13. 장애 대응 절차

### 13.1 실행 환경 및 서버 오류

| 장애 상황 | 확인 방법 | 대응 방법 |
|---|---|---|
| Node.js 없음 | node -v | Node.js 설치 및 PATH 확인 |
| 지원하지 않는 버전 | node -v | 검증된 24.19.0 사용 |
| 실행 파일 없음 | Get-Location | on-client 폴더 확인 |
| 5189 포트 충돌 | 실행 도구 메시지 | 기존 앱 종료 확인 또는 다른 포트 사용 |
| 서버 시작 실패 | PowerShell 메시지 | 오류 확인 및 담당자 문의 |
| 브라우저 접속 실패 | 서버와 주소 확인 | 정확한 로컬 주소 직접 입력 |
| 수정 화면 미반영 | 서버 재실행 확인 | Ctrl+C 후 재실행 및 Ctrl+Shift+R |

포트 충돌 시 다음 명령을 사용할 수 있다.

    powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1 -Port 5190

변경된 주소: http://127.0.0.1:5190/

5190 포트는 제공 실행 도구가 지원하지만 실제 실행은 검증하지 않았다.
다른 프로그램을 임의로 종료하거나 PC 전체 보안 설정을 변경하지 않는다.

### 13.2 연결 및 API 오류

| 오류 코드 | 의미 | 대응 방법 |
|---|---|---|
| ENGINE_NOT_CONNECTED | SDP 연결 없음 | 기본 실행 상태 및 담당자 안내 확인 |
| QUERY_REJECTED | 허용되지 않은 요청 | 추가 쿼리 없는 기본 주소 사용 |
| CONTRACT_MISMATCH | 응답 계약 불일치 | 이전 결과 폐기 및 도움정보 확인 |
| TIMEOUT | 요청 시간 초과 | 네트워크 확인 후 수동 재요청 |
| CANCELLED | 요청 취소 | 이전 응답을 현재 결과로 사용하지 않음 |
| ON_AI_LOGIN_REQUIRED | 계정 연결 필요 | 계정 연결 진행 |
| ON_AI_LOGIN_EXPIRED | 계정 연결 만료 | 현재 로그인 확인 및 재연결 |
| ON_AI_PROVISIONING_PENDING | AI 권한 준비 중 | 운영자 권한 준비 확인 |
| WB_CLCO_AUTH_REQUIRED | AI 권한 확인 필요 | AI 앱 승인 확인 |
| WB_CLCO_ACCESS_BLOCKED | AI 접근 제한 | 담당자 권한 확인 요청 |
| WB_CLCO_COHORT_BUDGET_EXHAUSTED | 공동 사용량 소진 | 담당자 안내 확인 |
| WB_CLCO_RATE_LIMITED | 요청 빈도 제한 | 제한 확인 후 수동 재시도 |
| ON_AI_INVALID_INPUT | AI 입력 계약 오류 | 선택 기록의 근거 및 규칙 확인 |
| ON_AI_INVALID_OUTPUT | AI 응답 계약 오류 | 설명 및 조치 제안 사용 중단 |
| PROJECT_NOT_CONFIGURED | 조회 프로젝트 미설정 | 담당자 설정 안내 확인 |

위 오류 중 일부는 실제 발생한 오류이며,
나머지는 제공 코드에서 확인한 오류 처리 계약이다.
모든 오류를 실제 발생시켜 검증한 것은 아니다.

### 13.3 도움정보 확인

1. 보호 현황에서 도움정보 불러오기를 누른다.
2. 학생 화면의 연결 진단 정보를 확인한다.
3. 도움정보 복사 버튼을 누른다.
4. 복사된 내용을 확인하고 담당자에게 전달한다.

학생 화면에서 복사하는 허용 필드:

- requestId
- component
- version
- checkedAt
- engine.mode
- engine.code

비밀번호, 토큰, API 키, 인증서 및 개인 설정 원문은 전달하지 않는다.

### 13.4 복구 원칙

- 자동 반복 요청 대신 수동으로 재시도한다.
- 연결 실패와 확인 불가를 성공으로 기록하지 않는다.
- 이전 응답을 현재 결과로 사용하지 않는다.
- 조치 결과가 불명확하면 재집행하지 않고 원천 결과를 재조회한다.
- 요청 취소는 이미 실행된 조치의 원상 복구를 뜻하지 않는다.
- 기존 프로젝트 및 Git 기록을 삭제하지 않는다.
- 운영자 전용 인증 설정을 임의로 변경하지 않는다.

## 14. 학생 구현 검증 기록

확인 날짜: 2026-12-27

### 14.1 단계별 모의 데이터 검증

| 단계 | 검증 대상 | 통과 | 실패 |
|---|---|---:|---:|
| 13 | 로그인, 기기 및 세션 표시 | 20 | 0 |
| 14 | 업무 앱 접근 판정 | 20 | 0 |
| 15 | 보안 기록 정렬, 필터 및 상세 | 30 | 0 |
| 16 | 알림, 오류, 진단 및 미지원 조치 | 30 | 0 |
| 17 | AI 연결 점검 및 설명 기초 | 35 | 0 |
| 18 | 근거 기반 AI 설명 및 조치 제안 | 40 | 0 |
| 19 | 조치 상태 및 원천 결과 표시 | 50 | 0 |
| 20 | 설치 버전 및 취약점 표시 | 50 | 0 |
| 합계 | 단계별 모의 검증 | 275 | 0 |

각 단계 개발 당시 PowerShell에서 실행한 모의 검증 결과이다.
테스트는 단계별로 실행했으며 별도의 테스트 파일로 저장하지 않았다.
실제 운영 서버 연결 및 조치 집행 성공을 뜻하지 않는다.
같은 최종 소스의 누적 재현 검증과도 구분한다.

### 14.2 실제 화면 및 미확인 항목

| 단계 | 실제 확인한 내용 | 미확인 항목 |
|---|---|---|
| 13 | 연결 없음 및 조회 오류 표시 | 실제 사용자 정보 조회 |
| 14 | 접근 요청 전 안내 | 실제 앱 접근 판정 |
| 15 | 조회 범위와 연결 실패 | 실제 기록 필터 및 상세 |
| 16 | 오류, 알림, 도움정보 복사 | 실제 SDP 복구 및 지원 조치 |
| 17 | 계정 연결, 앱 승인, verified 모델 1개 | 모든 권한 오류 및 지연 응답 |
| 18 | 기록 선택 전 안내 | 실제 AI 사건 설명 |
| 19 | 아직 미실행 상태 | 실제 집행 및 효과 관측 |
| 20 | 조회 전 및 PROJECT_NOT_CONFIGURED | 실제 패키지와 OSV 대조 |
| 21 | 학생 설명서 기반 실행 및 화면 표시 확인 | 새 폴더 누적 재현은 22단계에서 확인 |
| 22 | 아직 진행하지 않음 | 최종 소스 누적 재현 |

17단계에서는 실제 계정 연결과 AI 앱 승인을 완료하고
verified 상태의 모델 1개를 확인하였다.

현재 로그인 상태와 권한은 화면에서 별도로 확인해야 한다.
18단계 실제 AI 설명과 19단계 실제 보안 조치는 실행하지 않았다.

20단계 실제 제공 화면에서 확인한 결과:

- 상태: 프로젝트 연결 준비 중
- 코드: PROJECT_NOT_CONFIGURED
- 확인 시각: 2026-12-27T03:49:48.822Z
- 표시 출처: https://api.osv.dev/v1/querybatch

출처 주소 표시만으로 실제 OSV 조회 성공을 판단하지 않는다.
학생 화면의 실제 not_configured 결과는 별도로 확인하지 않았다.

### 14.3 코드 및 설정 확인

- 시작 틀 버전: 0.2.22
- 학생 구현 파일: student/extension.mjs
- 학생 구현 함수: 8개
- npm run check: 문법 검사 통과
- on-client/package-lock.json: 확인 당시 존재하지 않음
- 별도 npm 의존성 설치 및 lock 파일 생성: 수행하지 않음
- 취약점 조회 프로젝트: 미설정 응답 확인

20단계 Git 저장점:

bcf812b62ff3dc793f1cf6d35115ce1421ccacee

해당 저장점의 로컬 HEAD와 GitHub main이 일치함을 확인하였다.
21단계에서는 기존 학생 함수와 제공 코드의 변경 없이 문서를 작성한다.

## 15. 지원 제한 및 최종 완료 조건

현재 앱은 Windows 환경에서 실행을 확인한 학습 프로젝트이다.

다음 항목은 완료 또는 검증된 기능으로 표시하지 않는다.

- 실제 SDP 접근 제어 시스템 연결
- 실제 사용자 보안 기록 조회
- 실시간 신규 XDR 탐지
- 실제 사건에 대한 AI 설명 응답
- 실제 보안 조치 집행 및 효과 관측
- 실제 OSV 취약점 대조
- 전체 키보드 접근성 및 화면 낭독기 검수
- Linux, macOS 및 모바일 실행
- 설치형 전체 앱 및 승인 실행 host 검증
- 새 폴더에서 같은 최종 소스의 누적 재현

실제 보안 조치 집행과 최종 누적 재현이 미확인 상태이므로
현재 버전은 검증 중인 버전이며 v1.0으로 표시하지 않는다.

공식 과제 판정은 제출된 커밋의 코드와 문서를
서버가 읽고 검토하는 별도의 절차이다.
로컬 테스트 통과를 공식 과제 통과로 기록하지 않는다.


## 16. 21단계 설명서 실행 검증

검증 날짜: 2026-12-27
화면 확인 시각: 오후 1:04:17

### 실행 절차

1. 기존 실행 환경을 보존한다.
2. 새 PowerShell 창에서 on-client 폴더로 이동한다.
3. Node.js 24.19.0 실행 환경을 사용한다.
4. 학생 실행 설명서의 실행 도구 명령을 사용한다.
5. 브라우저에서 http://127.0.0.1:5189/ 에 접속한다.

### 실제 화면 확인 결과

| 검증 항목 | 결과 |
|---|---|
| 로컬 앱 실행 및 브라우저 접속 | 정상 |
| 보호 현황, 업무 앱, 보안 기록 메뉴 표시 | 정상 |
| 학생 로그인 정보 화면 | 정상 표시 |
| 학생 기기, 세션 및 알림 화면 | 정상 표시 |
| 연결 오류 및 오류 코드 | 정상 표시 |
| 도움정보 UI | 정상 표시 |
| AI 연결 점검 초기 상태 | 정상 표시 |
| 패키지 취약점 조회 초기 상태 | 정상 표시 |
| 실제 SDP 연결 | 연결 없음 |
| 실제 AI 사건 설명 | 미실행 |
| 실제 보안 조치 집행 | 미실행 |
| 실제 OSV 조회 | 미실행 |

기존 작업 폴더에서 설명서 기반 앱 실행과
학생 화면 표시를 확인하였다.

ENGINE_NOT_CONNECTED는 기본 실행의 연결 없음 상태이다.
실제 접근 허용이나 운영 시스템 연결 성공으로 기록하지 않는다.

이번 확인은 로컬 실행 검증이며 새 폴더에서의
최종 소스 누적 재현은 22단계에서 별도로 진행한다.


---

## 17. 최종 인수인계 문서

22단계 별도 폴더 재현 결과와 데이터 보존 계획은
[FINAL_HANDOVER.md](FINAL_HANDOVER.md)를 참고한다.

실제 재현 결과, 이전 단계 모의 검사 결과,
미확인 기능 및 운영 환경 제한 사항을 구분하여 기록하였다.
