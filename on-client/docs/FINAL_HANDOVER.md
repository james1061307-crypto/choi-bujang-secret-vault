# 케셰브 최종 인수인계 및 재현 기록

## 1. 프로젝트 및 버전 정보

- 제품명: 케셰브 ZTNA & XDR 보안 Agent
- 시작 틀: alekov-client-starter 0.2.22
- 릴리스 구분: 검증 중인 버전
- 브랜치: main
- 재현 날짜: 2026-12-27
- 저장소: https://github.com/james1061307-crypto/choi-bujang-secret-vault
- 재현 기준 커밋: d5d256a48956ed61af4cdca1174902f220f700f3

실제 원천 보안 조치 집행이 검증되지 않았으므로
제품 버전을 v1.0으로 선언하지 않는다.

위 커밋은 21단계 문서가 포함된 실제 재현 기준이다.
22단계 문서 추가 후 생성되는 제출 커밋과 구분한다.
최종 제출 시 실행 소스의 동일 여부를 별도로 확인한다.

## 2. 기존 환경 보존 및 별도 폴더 구성

원래 작업 폴더:

    $HOME\work\choi-bujang-secret-vault

별도 재현 폴더:

    $HOME\work\keshev-final-reproduction

기존 프로젝트의 Git 상태가 깨끗하고
기준 커밋이 일치함을 확인한 후 복제하였다.

새 폴더에 GitHub 저장소를 복제하고
지정된 커밋으로 detached HEAD 상태를 구성하였다.

원래 프로젝트, 이전 과제 및 Git 기록은 삭제하지 않았다.
기존 인증 및 개인 설정 파일은 별도로 복사하지 않았다.

## 3. 이동 및 재현 절차

필요 프로그램:

- Windows 및 PowerShell
- Git
- Node.js 22~24
- npm
- 웹 브라우저

기존 개발 환경에서 사용한 Node.js는 24.19.0,
npm은 11.17.0이다.

새 환경에서는 지원되는 Node.js를 설치하고
PATH에서 node와 npm을 사용할 수 있도록 구성한다.

다음 명령은 새 폴더가 존재하지 않는 경우에 실행한다.

    Set-Location $HOME
    git clone --branch main https://github.com/james1061307-crypto/choi-bujang-secret-vault.git keshev-reproduction
    Set-Location .\keshev-reproduction
    git checkout --detach d5d256a48956ed61af4cdca1174902f220f700f3
    git rev-parse HEAD
    Set-Location .\on-client
    node -v
    npm.cmd -v
    npm.cmd run check
    powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1

최종 제출본을 재현할 때는 checkout 뒤의 커밋을
공식 제출에 사용한 40자리 커밋으로 지정한다.

브라우저 주소: http://127.0.0.1:5189/

별도 npm 의존성이 없는 시작 틀이므로
npm install을 추가로 실행하지 않았다.

실행 도구를 사용하며 npm start로 대체하지 않는다.
기존 서버와 포트 충돌이 발생하면 기존 앱을 정상 종료한다.

종료는 실행 PowerShell에서 Ctrl+C를 사용한다.
재실행은 같은 실행 도구를 사용한다.
브라우저는 Ctrl+Shift+R로 새로 고침한다.

상세 설명서: STUDENT_RUNBOOK.md

## 4. 실제 재현 검사 기록

| 검증 대상 | 결과 | 근거 |
|---|---|---|
| 원래 프로젝트 보존 | 확인 | Original project preserved |
| GitHub 복제 | 성공 | Git clone 완료 출력 |
| 기준 커밋 | 일치 | git rev-parse HEAD |
| 복제 폴더 Git 상태 | Clean | git status --short |
| 시작 틀 버전 | 0.2.22 | npm run check 출력 |
| 학생 함수 | 8/8 | createStudentView 반환 객체 검사 |
| JavaScript 문법 | 통과 | 종료 코드 0 |
| package-lock.json | 없음 | Test-Path 결과 False |
| 브라우저 최초 표시 | 정상 | 2026-12-27 13:13:53 |
| 재실행 후 표시 | 정상 | 2026-12-27 13:15:33 |
| 종료 후 포트 검사 | 미확인 | 별도 검사 결과 미수집 |

함수 검사는 모듈의 createStudentView 반환 객체에
8개 함수가 존재하는지 확인한 검사이다.

초기 문자열 검색과 독립 export 검사는 실제 구조와
일치하지 않아 실패하였다. 학생 코드 변경 없이
올바른 반환 객체 검사로 8개 함수를 확인하였다.

함수 존재 및 문법 검사는 전체 기능의 동작 검증과 구분한다.

## 5. 13~21단계 누적 재현 결과

다음 기록은 동일한 21단계 기준 커밋을 복제한
폴더에서 직접 확인한 브라우저 화면에 근거한다.

화면 확인 시각: 2026-12-27 13:13:53

| 단계 | 기능 | 실제 관찰 결과 | 근거 | 미확인 항목 및 원인 |
|---|---|---|---|---|
| 13 | renderIdentity | 연결 실패 정상 표시 | 로그인, 기기, 세션 영역 | SDP 미연결로 실제 정보 미조회 |
| 14 | renderDecision | 요청 전 안내 표시 | 앱을 골라 접속을 요청하세요 | 업무 앱 미조회로 실제 판정 미확인 |
| 15 | renderEvents | 최근 40건 범위 및 조회 실패 표시 | 저장 XDR 기록 안내 | 실제 기록 미조회로 필터 및 상세 미확인 |
| 16 | renderStatus | 오류 알림 5개 및 진단 UI 표시 | ENGINE_NOT_CONNECTED | 실제 연결 복구 및 복사 재검증 미수행 |
| 17 | renderAiConnection | AI 연결 점검 전 표시 | 학생 AI 연결 화면 | 새 폴더 계정 승인 및 모델 점검 미수행 |
| 18 | renderExplanation | 기록 선택 전 안내 | AI 보안 사건 설명 화면 | 실제 사건 및 AI 요청 미실행 |
| 19 | renderAction | 아직 미실행(idle) 표시 | 원천 처리 결과 화면 | 실집행 연결 미준비 |
| 20 | renderVulnerabilities | 아직 조회 전(idle) 표시 | 설치 패키지 조회 화면 | 실제 OSV 조회 미수행 |
| 21 | 실행 설명서 | 별도 폴더 실행 및 세 메뉴 표시 | 복제 및 브라우저 확인 | 다른 PC와 OS 미검증 |

재실행 후 보호 현황 화면은
2026-12-27 13:15:33에 다시 확인하였다.

## 6. 이전 단계 검증과 최종 재현의 구분

13~20단계 개발 당시 모의 검증 결과:

| 단계 | 통과 | 실패 |
|---|---:|---:|
| 13 | 20 | 0 |
| 14 | 20 | 0 |
| 15 | 30 | 0 |
| 16 | 30 | 0 |
| 17 | 35 | 0 |
| 18 | 40 | 0 |
| 19 | 50 | 0 |
| 20 | 50 | 0 |
| 합계 | 275 | 0 |

위 결과는 서로 다른 개발 단계에서 수행한 검사이다.
현재 최종 커밋에서 275개 검사를 다시 실행한 것은 아니다.

17단계 개발 당시 실제 계정 연결, AI 앱 승인 및
verified 모델 1개를 확인하였다.

16단계 개발 당시 도움정보 복사를 확인하였다.

20단계 개발 당시 PROJECT_NOT_CONFIGURED를 확인하였다.

이전 단계의 성공을 새 재현 폴더의 실제 연결 성공으로
합산하거나 최종 운영 검증 성공으로 표시하지 않는다.

이번 재현에서는 demo 모드를 사용하지 않았다.
실제 로컬 앱을 실행했으나 외부 SDP 연결은 없는 상태였다.

## 7. 데이터 보존 및 백업 계획

### 7.1 보존 대상

- 학생 소스와 문서
- Git 커밋 및 브랜치 기록
- 기존 BYTE BACK 및 XDR 과제 기록
- 비밀값이 없는 검증 결과와 제출 기록
- 운영자가 허용한 별도 학생 데이터

서버가 관리하는 접근 기록과 XDR 원본은
학생 Git 저장소의 백업 대상과 구분한다.

### 7.2 소스 백업

기존 GitHub 저장소와 원본 작업 폴더를 유지한다.

추가 오프라인 백업이 필요한 경우 다음 방법을 사용할 수 있다.

    Set-Location "$HOME\work\choi-bujang-secret-vault"
    git bundle create "$HOME\keshev-source-backup.bundle" --all
    git bundle verify "$HOME\keshev-source-backup.bundle"

백업 파일은 프로젝트 밖의 접근이 제한된 위치에 보관한다.
기존 백업을 덮어쓰지 않도록 파일명을 구분한다.

Git bundle에는 커밋된 Git 기록이 포함되며
미커밋 파일과 외부 서버 데이터는 포함되지 않는다.

### 7.3 소스 복원

새 빈 폴더에 다음 방법으로 복원할 수 있다.

    git clone "$HOME\keshev-source-backup.bundle" "$HOME\keshev-restored"

복원 후 git log와 git rev-parse HEAD로
필요한 커밋을 확인하고 학생 실행 설명서대로 실행한다.

기존 프로젝트에 강제로 덮어쓰거나
git reset --hard로 미저장 작업을 삭제하지 않는다.

GitHub 복제는 실제 확인하였다.
별도 Git bundle 백업 및 복원은 계획이며 미실행이다.

### 7.4 개인 설정 및 외부 데이터

계정 연결 정보와 AI 앱 권한은 제공 연결 절차를 사용한다.

비밀번호, 토큰, API 키, 인증서 및 개인 인증 설정은
Git 저장소, 제출 문서 및 일반 백업에 포함하지 않는다.

새 환경에서 필요한 계정 및 AI 승인은
제공 앱의 공식 연결 절차로 다시 진행한다.

운영 서버의 접근 기록 및 XDR 데이터 백업과 복원은
해당 시스템 운영자의 권한 및 절차를 따른다.

학생 앱이 원천 서버 데이터를 백업하거나
복원할 수 있다고 보장하지 않는다.

## 8. 지원 범위 및 설정 설명

- 학생 구현 파일: student/extension.mjs
- 실행 진입점: tools/start-alekov.ps1
- 로컬 서버: src/server.mjs
- 제공 UI: public/app.js
- 설정 및 연결 안내: 제공 시작 틀의 docs 문서
- 학생 실행 안내: docs/STUDENT_RUNBOOK.md

실제 확인한 환경은 동일 Windows PC의 별도 Git 폴더이다.
다른 PC, Linux, macOS 및 모바일은 검증하지 않았다.

개인 PC의 절대 경로를 실행 코드에 추가하지 않았다.
환경에 맞는 Node.js 설치 및 PATH 설정이 필요하다.

운영자 전용 SDP 설정을 임의로 생성하거나 변경하지 않는다.
프로젝트 미설정 상태를 OSV 조회 성공으로 처리하지 않는다.

## 9. 미완료 및 제한 사항

- 실제 SDP 시스템 연결
- 실제 업무 앱 접근 판정
- 실제 보안 기록 조회 및 신규 XDR 탐지
- 실제 사건에 대한 AI 설명
- 실제 보안 조치 집행 및 효과 관측
- 실제 패키지 및 OSV 대조
- 다른 PC 및 운영체제 재현
- 설치형 앱 패키지 검증
- 오프라인 백업 및 복원 실습

현재 릴리스는 검증 중인 버전이다.

## 10. 최종 제출 및 판정

22단계는 제출된 커밋의 코드와 문서에 대한
서버 AI 원문 검토 절차이다.

학생이 기록한 실제 실행 결과와 서버의 원문 검토는
서로 다른 검증이며, 서버가 직접 앱을 실행한 것은 아니다.

공식 통과는 원문 검토 기준의 수료를 의미한다.
실제 운영 인증이나 v1.0 자동 인증을 의미하지 않는다.

최종 제출에는 GitHub 저장소 주소와
실제 생성된 40자리 제출 커밋을 사용한다.