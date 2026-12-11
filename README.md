# BYTE BACK 방어전 시작 틀 R5

이 저장소는 GitHub 저장소와 Vercel 배포를 이용하는 BYTE BACK 방어전 자료실입니다. 이메일·비밀번호 로그인과 로그아웃은 Supabase Auth 공식 SDK로 처리하고, 자료 API는 `src/verify-login.mjs`로 요청의 Supabase access token을 검증합니다. 브라우저의 자료 요청은 Vercel 서버 함수로 보내며, 브라우저에서 Supabase 메모 테이블을 직접 조회하거나 변경하지 않습니다. 로그인하지 않았거나 검증에 실패하면 메모를 반환하지 않습니다. 실제 학생 자료, 토큰, 비밀키를 넣지 마세요.

## 학생이 하는 일: 세 걸음

1. GitHub 계정을 만듭니다.
2. 방어전 1단계 카드의 **Deploy** 버튼을 누릅니다. Vercel에 GitHub로 로그인하고, 새 저장소가 **본인 계정의 Public 저장소**인지 확인한 뒤 Deploy를 누릅니다.
3. 배포가 끝나면 화면에 나온 `https://…vercel.app` 주소를 방어전 1단계 카드에 붙여넣고 제출합니다. 저장소 주소나 설정 파일은 적지 않습니다.

배포가 끝나면 `/`에서 자료실 화면을 볼 수 있습니다. 화면은 `/api/training-memos`를 호출하며, 이 함수는 서버 환경변수 `SUPABASE_URL`과 `SUPABASE_SECRET_KEY`로 `training_memos`를 조회합니다. 두 값은 Vercel 프로젝트의 환경변수 설정에 서버 전용으로 입력하고, 브라우저 코드·응답·로그·Git에 넣지 마세요. 실제 키를 코드에 입력할 필요는 없습니다.

함수 주소 자체는 공개되어 있어 누구나 직접 호출할 수 있지만, `/api/training-memos`는 `owner_id`가 비어 있는 공유 학습 메모만 반환하며 Supabase Auth access token도 검증합니다. 소유자가 지정된 메모는 이 공유 경로에 나오지 않습니다. 개인 메모 API는 검증된 사용자 ID와 DB의 `owner_id`를 비교해 본인 메모만 조회·추가·수정·삭제하며, 다른 사용자의 메모는 찾을 수 없는 응답(404)으로 처리합니다. 요청의 `owner_id`는 신뢰하지 않습니다.

개인 메모는 `/api/memos`에서 GET(목록)·POST(추가), `/api/memos/:id`에서 GET(단건)·PUT(수정)·DELETE(삭제)로 처리합니다. POST 본문은 `{ "id": "UUID(선택)", "title": "...", "body": "..." }`이며 id를 생략하면 서버가 UUID를 만들어 `{ "id": "..." }`를 반환합니다. 단건 GET은 `{ "id", "title", "body" }`를 반환하고, 삭제 뒤 같은 경로의 GET은 404입니다. `owner_id`는 요청 본문에서 받지 않고 검증된 로그인 사용자 ID로 서버가 설정합니다.

`supabase/migrations/20261207173824_create_training_memos.sql`은 테이블과 기본 권한을 설정하고, `supabase/migrations/20261210114700_grant_training_memo_writes.sql`은 서버용 `service_role`에 INSERT·UPDATE·DELETE를 추가합니다. `public.training_memos`의 PUBLIC·anon·authenticated 직접 권한 회수는 학습 DB에서 완료했다고 확인받았습니다. Supabase의 적용 후 권한 확인 결과 anon과 authenticated의 SELECT·INSERT·UPDATE·DELETE는 모두 false이고, service_role의 네 권한은 모두 true입니다. 이 변경은 다른 테이블이나 service_role 권한을 건드리지 않으며, 서버 함수의 로그인·소유자 검사도 계속 필요합니다. 가상 메모 시드 원문은 로컬 전용 `supabase/seed.local.sql`에 분리되어 `.gitignore` 대상이므로 공개 저장소에 추가하지 마세요. 이미 데이터가 있다면 시드 파일을 다시 실행하지 마세요.

## 현재 배포와 GitHub 최신 파일에서 가상 문장 확인하기

1. 로컬의 무시된 `supabase/seed.local.sql`을 열고 각 메모의 `content` 문장을 검색어로 복사합니다. 이 파일은 Git에 추가하거나 공개 저장소에 올리지 않습니다.
2. Vercel 프로젝트의 **Deployments**에서 현재 Production 배포의 도메인을 확인합니다. 브라우저에서 해당 도메인의 `/`와 `/data.json`을 열고 페이지 소스에서도 각 문장을 검색합니다. 정적 페이지와 `/data.json`에서는 문장이 검색되지 않아야 합니다.
3. `/api/training-memos`는 Supabase의 가상 메모를 반환하는 공개 함수이므로 이 응답에서는 문장이 검색되는 것이 현재 동작입니다. 이는 정적 파일 검사의 결과와 따로 기록하고, 공개 함수 주소 자체를 비공개라고 판단하지 않습니다.
4. GitHub에서 이 저장소의 기본 브랜치 최신 커밋을 연 다음 **Code** 검색에서 저장소 범위를 지정하고 복사한 문장을 하나씩 정확히 검색합니다. 최신 파일 검색 결과에 메모 문장이 없어야 합니다. 예전 커밋이나 배포를 검색 결과에서 제외하거나, 현재 검색 결과가 없다는 이유로 과거 노출까지 없었다고 판단하지 마세요.

옛 공개 커밋이나 옛 배포가 남아 있는 동안 과거 노출이 해소됐다고 쓰지 마세요. 현재 배포·최신 파일의 검색 결과는 그 시점의 파일만 확인하며, 이력에 남은 과거 사본을 제거하거나 과거 접근이 없었음을 증명하지 않습니다.

## 시작 틀의 자동 처리

`vercel.json`은 정적 결과물 `public`을 배포합니다. 빌드 명령 `npm run build`는 Vercel이 제공하는 GitHub 저장소 소유자·이름, 커밋 SHA, 배포 URL을 검증하고 `public/aleph.json`을 생성합니다. 2단계 이후에는 오래된 `public/data.json`을 제거하며 새로 복사하지 않습니다. `/data.json`은 정적 경로로 제공되지 않아야 하며, `aleph.json`은 표시값 없이 계속 생성합니다. 배포 식별 값이 없으면 빌드가 실패하므로, 성공한 것처럼 빈 주소를 내보내지 않습니다. `aleph.json`의 내용만으로 저장소 소유권이나 방어 성공을 인정하지 않습니다. 심판이 공개 저장소의 실제 커밋과 배포된 자료를 따로 대조해야 합니다.

`aleph.config.json`은 7단계이며 Supabase Auth의 issuer, audience, JWKS URL과 인증 대상 API 메서드·경로(`GET /api/training-memos`, `GET|POST /api/memos`, `GET|PUT|DELETE /api/memos/:id`)를 기록합니다. `originalApiUrl`에는 쿼리 없는 원본 자료 HTTPS 경로를 기록합니다. 심판이 anon 키를 사용해 원본 경로의 직접 접근을 확인합니다. `judgeIssuer`는 운영 측에서 제공하는 값이므로 변경하지 않습니다.

정적 화면만 빌드할 때는 `npm run build -- --local`을 사용합니다. 로컬에서 서버 함수를 함께 시험하려면 Vercel Functions를 실행하는 개발 환경을 사용하고, `SUPABASE_URL`과 `SUPABASE_SECRET_KEY`를 서버 환경에 설정합니다. 저장점 제출 묶음은 깨끗한 Git 작업 트리에서 `npm run bundle`로 만들며, 현재 배포에 실제 보낸 익명·잘못된 토큰 요청의 응답만 기록합니다. 이 자체 점검은 심판 판정이 아니며, 원본 API에 대한 anon 키 직접 요청 확인은 심판의 검증입니다.

## 다음 단계의 코딩 도구에 전달할 규칙

[AGENTS.md](AGENTS.md)를 먼저 읽히고 한 번에 한 제작 단위만 요청하세요. 이후 로그인, 허용 경로, 원본 API 주소, 정책 규칙은 해당 단계 원고와 계약에 맞춰 추가합니다. 비밀번호·토큰·서버 전용 키·실제 학생 기록을 코드, Git, 제출 묶음에 넣지 않습니다.

`src/decider.mjs`와 `src/detect.mjs`의 로컬 시험은 반 엔진이나 운영 심판의 결과가 아닙니다. 1단계 이후 제출 묶음 계약 `aleph.defense.submission.v2`는 `scripts/bundle.mjs`에 남아 있으며, 코딩 도구가 해당 단계의 최신 배포 주소와 Git 원격을 맞춘 뒤 사용합니다.

## XDR-02 웹 주입 공격 탐지

- SQL Injection, Script Injection, Path Traversal, Command Injection 및 미확정 주입 의심 신호 탐지
- 원본 경보 26건 처리
- block 8건, alert 9건, record 9건
- 정상 이벤트 오탐 차단 0건
- 차단 후보 8건 생성 및 15분 만료 시간 적용
- 실제 ZTNA 차단 연동은 미구현 상태
- 기존 테스트 31건 통과

### 실행 방법

- node xdr/web-injection/read-alerts.mjs
- node xdr/web-injection/respond.mjs
- npm run xdr:run -- web-injection
- node --test test

## 6단계 - 등록 기기 기반 접근 제어

### 구현 내용

- src/decider.mjs에 device_registered 규칙 구현
- deviceRegistered가 true인 요청만 허용
- 미등록 기기 및 등록 상태 누락 시 접근 거부
- 거부 이유 코드: device_not_registered
- 정상 허용 이유 코드: approved
- aleph.decision.v1 요청 및 응답 계약 준수
- 응답의 ruleIds와 RULE_IDS 일치
- 기존 자료실, Supabase 및 XDR 기능 보존
- aleph.config.json의 step 값을 6으로 변경

### 검증 방법

1. node --check src/decider.mjs
2. npm run decider:test
3. 등록 기기의 정상 요청이 통과하는지 확인
4. 미등록 기기의 가상 요청이 거부되는지 확인

### 로컬 검증 결과

- 공식 판정기 테스트 2건 통과
- 추가 기기 등록 상태 테스트 6건 통과
- 응답 계약 및 규칙 이름 검증 통과
- 미등록, 누락, null, 문자열 true, 숫자 1 모두 거부
- 별도 접속 프로그램 및 인증서 생성 없음

로컬 가상 요청 검증은 실제 mTLS 차단 또는 운영 심판의 통과 증거가 아닙니다.

### 6단계 제출 묶음 자체 점검

- src/attack-check.mjs에 6단계 점검 추가
- 기존 API 접근 거부 점검 7건: HTTP 401
- 등록 및 미등록 기기 가상 요청 점검 3건 통과
- 전체 기존 테스트 31건 통과
- 새 저장소 npm install 성공
- npm run bundle로 제출 묶음 생성
- 실제 mTLS 공격 검증은 운영 심판이 수행

## 7단계 - 복합 이상 접속 및 추가 인증

### 구현 내용

- 기존 device_registered 규칙 유지
- step_up_required 규칙 추가
- judge_fixture 출처의 가상 접속 정보 검사
- 브라우저 위치 및 위조 헤더를 신뢰하지 않음
- 지역 변경만으로 영구 차단하지 않음
- 이상 시각, 낯선 네트워크, 최근 위험 행동이 겹치면 추가 인증 요구
- 자체 정책: 00~05시, unusual 네트워크, 300초 이내 risk_signal 20건 이상
- 유효한 추가 인증 상태의 가상 요청은 허용
- 만료되거나 잘못된 인증 정보는 추가 인증 요구
- 미등록 기기는 추가 인증 여부와 관계없이 거부
- aleph.config.json 단계 7 적용

### 검증 방법

- node --check src/decider.mjs
- npm run decider:test
- npm run fixture:7
- node --test test
- npm run bundle

### 로컬 검증 결과

- 입력 검사 7건 통과
- 복합 이상 접속 검사 9건 통과
- 추가 인증 검사 14건 통과
- 공식 판정기 테스트 4건 통과
- 공식 가상 사건 테스트 2건 통과
- 기존 전체 테스트 31건 통과

실제 운영 엔진의 재로그인 시각 검증 및 추가 인증 전 자료 차단 시험은 미실행 상태입니다.
가상 요청의 판정 결과는 운영 심판의 실제 방어 성공 증거가 아닙니다.
