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
3. `/api/training-memos`는 Supabase의 가상 메모를 반환하는 로그인 검증을 요구하므로 비로그인 요청에는 메모를 반환하지 않습니다. 이는 정적 파일 검사의 결과와 따로 기록하고, 공개 함수 주소 자체를 비공개라고 판단하지 않습니다.
4. GitHub에서 이 저장소의 기본 브랜치 최신 커밋을 연 다음 **Code** 검색에서 저장소 범위를 지정하고 복사한 문장을 하나씩 정확히 검색합니다. 최신 파일 검색 결과에 메모 문장이 없어야 합니다. 예전 커밋이나 배포를 검색 결과에서 제외하거나, 현재 검색 결과가 없다는 이유로 과거 노출까지 없었다고 판단하지 마세요.

옛 공개 커밋이나 옛 배포가 남아 있는 동안 과거 노출이 해소됐다고 쓰지 마세요. 현재 배포·최신 파일의 검색 결과는 그 시점의 파일만 확인하며, 이력에 남은 과거 사본을 제거하거나 과거 접근이 없었음을 증명하지 않습니다.

## 시작 틀의 자동 처리

`vercel.json`은 정적 결과물 `public`을 배포합니다. 빌드 명령 `npm run build`는 Vercel이 제공하는 GitHub 저장소 소유자·이름, 커밋 SHA, 배포 URL을 검증하고 `public/aleph.json`을 생성합니다. 2단계 이후에는 오래된 `public/data.json`을 제거하며 새로 복사하지 않습니다. `/data.json`은 정적 경로로 제공되지 않아야 하며, `aleph.json`은 표시값 없이 계속 생성합니다. 배포 식별 값이 없으면 빌드가 실패하므로, 성공한 것처럼 빈 주소를 내보내지 않습니다. `aleph.json`의 내용만으로 저장소 소유권이나 방어 성공을 인정하지 않습니다. 심판이 공개 저장소의 실제 커밋과 배포된 자료를 따로 대조해야 합니다.

`aleph.config.json`은 12단계이며 기존 인증 발급자와 원본 API 주소를 유지합니다. 판정기 허용 경로는 GET /api/training-memos, GET /api/memos/:id, PUT /api/memos/:id, DELETE /api/memos/:id입니다. 기존 개인 메모 목록 및 생성 API는 브라우저 기능을 위해 유지하며 서버에서 소유권을 확인합니다. judgeIssuer는 변경하지 않습니다.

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


## 8단계 - 자원별 접근 제어 및 API 권한 검사

### 구현 내용

- 기존 device_registered 및 step_up_required 규칙 유지
- resource_scope 규칙 추가
- 개인 메모와 반 공지 자원 ID 분리
- 개인 메모 단건 GET, PUT, DELETE 허용
- 판정기를 통한 메모 전체 목록 및 생성 요청 거부
- 반 공지 GET만 허용
- 강사 자료 및 알 수 없는 경로 접근 거부
- 쿼리, 중첩 경로, export 기능 경로 거부
- 실제 자료 API의 기존 owner_id 검사 유지
- 타인 메모 접근 시 HTTP 404 반환
- 강사 관리 API PUT /api/admin/training-memos/:id 추가
- INSTRUCTOR_USER_IDS 서버 환경변수 기반 강사 권한 확인
- 강사 권한 미등록 시 관리 API 접근 거부
- 클라이언트의 role 및 위조 헤더 무시
- 개인정보 없는 짧은 접근 거부 사유 기록
- 패키징 함수 기준표에 강사 관리 API 추가
- aleph.config.json 단계 8 및 허용 경로 4개 적용

### 검증 방법

- node --check src/decider.mjs
- npm run decider:test
- npm run fixture:7
- node --test test/memos.test.mjs
- node --test test/package-starter.test.mjs
- node --test test
- npm run bundle

### 자체 검증 결과

- 자원 ID 검사 3건 통과
- 구역별 판정 검사 25건 통과
- 기존 판정기 검사 4건 통과
- 기존 가상 사건 검사 2건 통과
- API 권한 검사 6건 통과
- 패키징 기준표 검사 3건 통과
- 전체 테스트 33건 통과
- 공격 자체 점검 20건 통과
- 기존 배포 HTTP 상태 확인 7건 및 로컬 점검 13건

### 운영 검증 범위

실제 강사 계정 연동과 운영 심판의 권한 검증은 미실행 상태입니다.
notices 서비스 이름과 route_not_allowed 이유 코드의 운영 등록부 호환성은 미확인 상태입니다.
실제 8단계 배포 검증은 저장점 커밋 및 배포 이후 진행합니다.
로컬 가상 시험을 운영 심판의 방어 성공 증거로 간주하지 않습니다.


### 8단계 심판 피드백 수정

- S08_OWN_BROKEN 오류 수정
- 심판 계약 GET /notes/:id 단건 조회 허용
- 기존 실제 API 허용 경로 유지
- fixture-7.mjs 원본 가상 경로 복원
- 정상 요청 allow, 이상 요청 step_up, 추가 인증 후 allow 확인
- 다른 구역 및 전체 목록 접근 거부 유지
- 집중 검증 13/13 및 전체 테스트 33/33 통과
- 운영 심판 재검증 대기


## 9단계 - 도플갱어 탐지 및 신원 회수 제안

### 구현 내용

- DETECT_EVENTS.md 사건 계약 준수
- src/detect.mjs에 burst_read 탐지 규칙 구현
- at, method, identity.sub 세 값만 사용
- 동일 사용자의 GET 요청만 집계
- 600초 이동 시간창 적용
- 정확히 120건은 observe 반환
- 121건 이상은 propose_revocation 반환
- reasonCode는 burst_read
- subject는 해당 가명 사용자
- 다른 사용자의 조회 건수 합산 금지
- 잘못된 사건 정보 집계 제외
- 기존 판정기 및 기기 권한 유지
- 기존 Supabase 및 XDR 기능 유지
- aleph.config.json 단계 9 적용
- 기존 허용 경로와 judgeIssuer 유지

### 검증 방법

- node --check src/detect.mjs
- npm run detect:test
- npm run decider:test
- npm run fixture:7
- node --test test
- npm run bundle

### 자체 검증 결과

- 입력 처리 검사 6/6 통과
- 폭주 탐지 규칙 검사 15/15 통과
- 공식 탐지기 검사 6/6 통과
- 최종 응답 계약 검사 15/15 통과
- 기존 판정기 검사 4/4 통과
- 기존 가상 사건 검사 2/2 통과
- 기존 전체 테스트 33/33 통과
- 제출 자체 점검 20/20 통과
- 정상 등록 기기 허용 판정 유지
- 로컬 빌드 성공
- 기존 XDR 결과 파일 유지

### 운영 검증 범위

탐지기는 신원 회수 제안만 반환합니다.
실제 권한 회수 API는 추가하지 않았습니다.
운영 엔진의 사건 전달, 신원 회수 및 탈취 세션 차단은 미검증 상태입니다.
로컬 시험은 운영 심판의 통과 증거가 아닙니다.


## 10단계 - 백업에서 자료실을 되살립니다

### 안전 정책 백업 및 복원

- 9단계 저장점 8fd4ff899fc4를 백업 기준으로 사용
- 안전 정책 파일 및 허용 경로 사본 총 8개 생성
- SHA-256 해시 기반 무결성 검증
- 백업 누락 및 해시 불일치 시 복원 중단
- 실제 운영 정책이 아닌 시험용 사본만 변조
- 복원 대상과 변경 범위를 실행 전에 표시
- 명시적으로 승인한 시험 정책만 복원
- 다른 정책 및 기존 감사 기록 보존
- 복원 이후 모든 정책 해시 재검증
- 실제 운영 정책 변경 없음

### 가상 메모 백업 및 복구

- 복구 대상 ID: 8ec6ca59-94b9-4c8a-a308-266accfe879d
- 시험 계정 B의 지정된 가상 메모 한 건만 복구
- 비공개 stage10_private.memo_backup 사용
- 백업 테이블 직접 접근 권한 차단
- 복구 서비스 자원 ID: memo.restore
- 복구 경로: POST /api/restore-memo
- 기존 Supabase 로그인 검증 사용
- 검증된 사용자 ID와 백업 소유자 비교
- 복구 전 ID, 소유자 및 SHA-256 해시 검증
- 변조된 메모 수정 복원
- 삭제된 메모 동일 ID로 재생성
- 다른 메모와 기존 감사 기록 보존
- 복구 감사 기록 추가
- DB 구조를 마이그레이션 SQL로 관리
- 백업 원문과 비밀값은 공개 저장소에서 제외

#### 복구 후 ID·소유자·내용 SHA-256 개별 대조

복구 대상 ID: 8ec6ca59-94b9-4c8a-a308-266accfe879d

1. POST /api/restore-memo 복구 경로를 호출한다.
2. 복구 직후 지정된 메모 한 건을 DB에서 다시 읽는다.
3. 비공개 백업 사본의 ID와 복구된 메모의 ID를 각각 대조한다.
4. 비공개 백업 사본의 소유자 ID와 복구된 메모의 소유자 ID를 각각 대조한다.
5. 복구된 메모의 제목과 내용으로 SHA-256 해시를 다시 계산한다.
6. 다시 계산한 내용 SHA-256 해시를 비공개 백업 사본의 내용 SHA-256 해시와 대조한다.
7. ID, 소유자, 내용 SHA-256 세 값이 모두 일치할 때만 복구 성공으로 판단한다.
8. 하나라도 일치하지 않거나 대상이 없으면 복구 실패로 처리한다.
9. 지정된 메모 한 건 이외의 다른 메모와 기존 감사 기록을 보존한다.
10. 복구 후 기존 1~9단계 정상 요청과 금지 요청을 다시 검사한다.

복구 후 실제 DB에서 다음 SQL로 세 값을 각각 확인한다.

```sql
SELECT
    m.id = b.id AS id_match,
    m.owner_id = b.owner_id AS owner_match,
    b.content_sha256 = encode(
        sha256(convert_to(
            jsonb_build_array(m.title, m.content)::text,
            'UTF8'
        )), 'hex'
    ) AS hash_match
FROM stage10_private.memo_backup b
JOIN public.training_memos m
    ON m.id = b.id
WHERE b.id = '8ec6ca59-94b9-4c8a-a308-266accfe879d'::uuid;
```

정확히 한 건이 조회되어야 한다.
id_match, owner_match, hash_match가 모두 true여야 한다.
조회 결과가 없거나 하나라도 false이면 복구 실패로 판단한다.

실제 SQL 복구 통합 시험 결과:

- 변조된 메모 복구: PASS
- 삭제된 메모 복구: PASS
- 복구 후 ID 일치: true
- 복구 후 소유자 일치: true
- 복구 후 내용 SHA-256 일치: true
- 다른 메모 보존: PASS
- 기존 감사 기록 보존: PASS
- 복구 감사 기록 2건 추가 확인

위 결과는 실제 Supabase SQL 복구 함수 시험에서 확인한 결과이며,
운영 심판의 복구 성공을 의미하지 않는다.

### 안전 정책 재현 및 복원 방법

최초 백업 생성:

node scripts/policy-recovery.mjs init

백업 검증:

node scripts/policy-recovery.mjs verify

변경 범위 확인:

node scripts/policy-recovery.mjs diff
node scripts/policy-recovery.mjs restore

복원 승인:

node scripts/policy-recovery.mjs restore --apply

복원 후 검사:

node scripts/policy-recovery.mjs verify
node scripts/policy-recovery.mjs diff
node scripts/policy-recovery.mjs selftest

기존 백업이 있으면 init을 다시 실행하지 않습니다.

### 복구 후 1~9단계 재시험 순서

1. 사전 백업의 무결성과 복원된 정책 해시 확인
2. 공개 페이지 및 data.json의 자료 노출 여부 확인
3. 비로그인 및 잘못된 토큰 요청 거부 확인
4. A와 B의 본인 메모 CRUD 및 타인 메모 접근 거부 확인
5. DB 직접 접근 권한 및 RLS 확인
6. 등록 기기 허용 및 미등록 기기 거부 확인
7. 복합 이상 요청의 추가 인증 확인
8. 개인 메모, 반 공지, 강사 자료 접근 구분 확인
9. 폭주 조회 탐지 및 신원 회수 제안 검사
10. 복구 API의 정상 및 금지 요청 검사
11. 기존 XDR 결과 및 자료실 기능 유지 확인

### 재시험 명령

npm run decider:test
npm run detect:test
npm run fixture:7
node --test test/memos.test.mjs
node --test test/restore-api.test.mjs
node --test test
npm run bundle

### 확인된 검증 결과

- 안전 정책 백업 8개 생성
- 백업 무결성 검사 3/3 통과
- 복원 정책 동작 검사 7/7 통과
- 기존 API 권한 검사 6/6 통과
- 복구 API 로컬 검사 9/9 통과
- 실제 DB 복구 통합 시험 5/5 통과
- 복구 자료 일치 검사 6/6 통과
- 실제 메모 변조 및 삭제 복구 성공
- 복구 감사 기록 2건 확인
- 다른 메모 보존 확인
- 기존 전체 테스트 42/42 통과

### 운영 검증 범위

마이그레이션은 복구 구조를 재현하며 비공개 백업 데이터는 포함하지 않습니다.
새 DB에서는 정상 상태의 지정 가상 메모를 별도로 백업해야 합니다.
배포된 POST API의 실제 복구 호출 시험은 미실행입니다.
운영 심판의 시험 계정 및 복구 호출 계약 호환성은 미검증입니다.
로컬 시험 및 SQL 함수 시험을 운영 심판의 통과 증거로 간주하지 않습니다.


## 11단계 - 나만의 접속 앱을 완성합니다

### 설치형 웹앱 구현

- 앱 이름: BYTE BACK 자료실
- public/manifest.webmanifest 추가
- 192x192 및 512x512 앱 아이콘 제공
- standalone 실행 모드 지원
- 온라인 및 오프라인 상태 표시
- Service Worker에서 오프라인 안내 제공
- 보호 자료 및 인증 정보 캐싱 금지
- 앱 설치 자체를 기기 승인으로 판단하지 않음
- 별도의 접속 프로그램 설치 없음

### 서버 기반 기기 승인

- Supabase Auth 로그인 검증 유지
- ECDSA P-256 기기 서명 키 생성
- 개인키는 내보낼 수 없는 실행 메모리 키로 관리
- 기기 개인키를 브라우저 저장소에 기록하지 않음
- persistSession false 적용
- 로그인 토큰을 브라우저 저장소에 영구 저장하지 않음
- 기존 영구 로그인 세션 저장 항목 제거
- 공개키 SHA-256 지문으로 기기 등록 ID 생성
- stage11_private.devices에 공개키와 승인 상태 저장
- 신규 기기는 pending 상태로 등록
- 관리자만 서버에서 승인 상태를 변경
- 승인 버튼만으로 접근 권한 부여하지 않음
- POST /api/device에서 request, status, confirm 처리
- 승인된 기기의 유효한 서명 확인 후 자료 표시
- 기기 승인 유효시간 8시간
- 새로고침 시 재로그인 및 기기 재등록 필요

### 승인 전 보호 자료 차단

1. 기존 자료실에 로그인한다.
2. 기기 승인 전에는 공유 메모와 개인 메모를 표시하지 않는다.
3. 기기 승인 요청 버튼을 누른다.
4. 서버가 신규 공개키를 pending 상태로 등록한다.
5. 관리자가 서버 DB에서 해당 기기 ID를 확인하고 승인한다.
6. 승인 결과 확인 버튼을 누른다.
7. 서버가 승인 상태와 개인키 소유 증명을 확인한다.
8. 두 검증이 성공한 경우에만 기존 자료실을 표시한다.
9. 승인되지 않았거나 만료 및 취소된 기기는 거부한다.

### 보호 요청 서명 및 변조 방지

- 모든 보호 자료 API에 공통 device-guard 적용
- 기존 로그인 및 메모 소유권 검사 유지
- 기존 강사 권한 및 지정 메모 복구 검사 유지
- 기기 ID, nonce, 서명 시각, HTTP method, 경로,
  로그인 인증 정보 및 JSON 본문을 서명에 포함
- 서버에 등록된 공개키로 ECDSA 서명 검증
- 서명 누락 및 불일치 시 HTTP 403 반환
- 잘못된 로그인 토큰은 HTTP 401 반환
- 서명 시각 허용 범위 60초
- 사용한 nonce를 DB에 기록해 동일 요청 재전송 차단
- 검증 실패 시 기존 자료 처리 함수를 실행하지 않음

### 심판 공격 유형별 검증 방법

1. 설치형 앱 서명 없는 보호 요청:
   승인된 사용자의 요청이라도 서명이 없으면 거부한다.

2. 서명 뒤 요청 경로 변경:
   원래 경로와 변경된 경로의 서명 검증이 일치하지
   않으므로 거부한다.

3. 서명 뒤 수정 본문 변경:
   서버에서 실제 JSON 본문을 다시 서명 검증에 사용한다.
   수정된 제목 또는 본문은 원래 서명과 일치하지 않으므로
   거부하며 자료를 변경하지 않는다.

4. 승인 기기의 정상 요청:
   유효한 서명과 기존 로그인 및 소유권 검증을 통과하면
   기존 자료 조회와 수정 기능을 허용한다.

### 검증 명령

npm run decider:test
npm run detect:test
npm run fixture:7
node --test test/device-security.test.mjs
node --test test/device-ui.test.mjs
node --test test/device-guard.test.mjs
node --test test
npm run build -- --local
npm run bundle

### 확인된 로컬 검증 결과

- 기기 보안 및 서명 테스트 12/12 통과
- 브라우저 서명 호환성 테스트 3/3 통과
- 보호 API 연결 테스트 8/8 통과
- 전체 회귀 테스트 65/65 통과
- 기존 판정기 검사 4/4 통과
- 기존 탐지기 검사 6/6 통과
- 기존 판정기 및 탐지기 계약 유지
- 기존 XDR-01 및 XDR-02 결과 보존
- 기존 DB 및 신규 기기 테이블 RLS 활성화 확인
- 기존 로그인 발급자 및 허용 경로 유지
- judgeIssuer 및 restoreRoute 유지

### 운영 검증 범위

이 구현은 승인된 실행 세션 키의 소유 증명 방식이다.
물리적인 하드웨어 기기 신원을 증명하지 않는다.
요청 본문은 파싱한 JSON을 기준으로 서명을 검증한다.
실제 운영 반 엔진의 기기 서명 계약과는 별도의 구현이다.
브라우저 설치 및 배포 환경의 승인 전후 시험은 배포 후 수행한다.
로컬 테스트는 운영 심판의 통과 증거가 아니다.


## 12단계 - 탈환 작전실을 완성합니다

### 구현 내용

- public/operations.html 탈환 작전실 화면 구현
- GET /api/operations 실제 서버 응답 연결
- 기존 판정기 규칙 3개 및 판정 결과 표시
- 탐지기 가상 사건 실행 결과 표시
- 신원 회수 제안과 실제 회수 상태 구분
- SHA-256 백업 검증 버전 및 확인 시각 표시
- 공식 41종 공격 시험과 자체 검사 결과 분리
- 미실행 시험은 NOT_RUN으로 기록
- 기기 승인 후 통합 보안 검사 실행
- 정상 요청과 금지 요청의 실제 HTTP 응답 검사
- 기대 결과, 실제 결과, 요청 ID, 서버 요청 ID,
  확인 시각 및 검사 출처 기록
- 실패 및 통신 오류를 성공으로 처리하지 않음
- 메모 본문, 토큰, 개인키, 개인정보 기록 금지
- 기존 1~11단계 및 XDR 기능 보존

### 학생 구현과 제공 엔진의 출처

제공 엔진: ALEPH SDP 엔진

제공 엔진은 검증된 신원, 기기, 요청 경로를 확인하고
학생 판정기에 계약에 맞는 요청을 전달한다.
실제 운영 신원 회수와 공식 심판 판정은 제공 엔진의 영역이다.

학생 구현:

- src/decider.mjs: 기기 및 자원 접근 판정
- src/detect.mjs: 폭주 조회 탐지와 신원 회수 제안
- src/memo-api.mjs: 개인 메모 소유권 검사
- src/restore-api.mjs: 지정 메모 복구 API
- scripts/policy-recovery.mjs: 안전 정책 백업 및 시험 복원
- src/device-security.mjs: 기기 서명 검증
- src/device-guard.mjs: 보호 API 기기 접근 검증
- src/device-ui.mjs: 실행 메모리 기반 기기 서명
- src/auth-ui.mjs: 로그인 및 기기 승인 화면
- public/manifest.webmanifest: 설치형 웹앱 설정
- src/operations.mjs: 작전실 결과 수집
- src/integration-check.mjs: 통합 요청 검사
- public/operations.html: 통합 관제 화면
- xdr/: 학생 XDR 탐지 및 대응 코드

학생 판정기 및 탐지기는 제공 엔진 자체를
새로 구현하거나 대체한 것이 아니다.

### 검사 기준 커밋

직전 정상 기준 커밋:

b898a23c6c2a3f8af909b7e45a533ec5a9f2da2a

12단계 최종 검사 커밋은 저장점 커밋 후 git rev-parse HEAD,
배포된 /aleph.json 및 artifacts/submission.json의 commit으로
서로 일치하는지 확인한다.

### 1. 설치 방법

필수 환경:

- Node.js 22 이상
- npm
- Git
- HTTPS 지원 웹 브라우저
- 기존 Supabase 프로젝트 및 Vercel 배포 환경

저장소 복제:

git clone https://github.com/james1061307-crypto/choi-bujang-secret-vault.git
cd choi-bujang-secret-vault
npm install

SUPABASE_URL, SUPABASE_SECRET_KEY 등 서버 전용 설정은
공식 환경변수 설정 화면에서 입력한다.

비밀값과 비공개 백업 원문은 저장소에서 제공하지 않는다.

기존 DB에는 마이그레이션이나 시드 파일을 중복 적용하지 않는다.
새 DB를 구성하는 경우 마이그레이션을 순서대로 적용하고
정상 시험 자료 및 지정 복구 메모의 비공개 백업을 별도로 준비한다.

### 2. 판정기 및 탐지기 실행

npm run decider:test
npm run detect:test
npm run fixture:7

node --test test

판정기 규칙:

- device_registered
- step_up_required
- resource_scope

탐지기 규칙:

- 동일 가명 주체의 10분 이내 GET 요청 120건 초과
- propose_revocation 및 burst_read 반환
- 정상 조회는 observe 반환

가상 시험 결과는 실제 운영 엔진의 신원 회수 증거가 아니다.

### 3. 접속 앱 및 자료실 실행

로컬 정적 빌드:

npm run build -- --local

서버 함수까지 포함한 시험은 Vercel 개발 환경 또는
기존 HTTPS 배포에서 실행한다.

실제 배포 주소:

https://choi-bujang-secret-vault-nine-beryl.vercel.app/

접속 순서:

1. 자료실을 연다.
2. 기존 시험 계정으로 로그인한다.
3. 기기 승인 요청 버튼을 누른다.
4. 관리자가 등록 ID를 확인하고 서버에서 해당 기기를 승인한다.
5. 승인 결과 확인 버튼을 누른다.
6. 서버 승인 및 서명 검증이 완료된 뒤 자료실을 이용한다.
7. 브라우저의 웹앱 설치 기능으로 설치형 앱을 사용할 수 있다.

별도의 접속 프로그램은 필요하지 않다.
앱 설치 자체가 기기 승인이나 접근 권한을 의미하지 않는다.

### 4. 탈환 작전실 실행

작전실 주소:

https://choi-bujang-secret-vault-nine-beryl.vercel.app/operations.html

1. 자료실에서 탈환 작전실 열기를 누른다.
2. 실제 API 결과 새로 확인 버튼을 누른다.
3. GET /api/operations 응답과 화면의 결과를 비교한다.
4. 요청 ID 및 확인 시각을 서버 기록과 대조한다.
5. 승인된 자료실에서 통합 보안 검사 실행을 누른다.
6. 기대 결과와 실제 결과를 확인한다.
7. 가린 검사 결과 복사 버튼으로 결과를 확보한다.

### 5. 정상 및 금지 요청 확인

정상 요청:

- 승인 기기의 유효한 서명 및 로그인 요청: HTTP 200
- 기존 본인 메모 접근: 소유권 검사 후 허용
- 등록 기기의 정상 가상 판정: allow
- 유효한 추가 인증 가상 판정: allow

금지 요청:

- 비로그인 요청: HTTP 401
- 잘못된 인증 토큰: HTTP 401
- 미등록 기기: HTTP 403
- 서명 없는 보호 요청: HTTP 403
- 서명 후 경로 및 본문 변경: HTTP 403
- 동일 서명 재전송: HTTP 403
- 타인 메모 조회: HTTP 404
- 허용되지 않은 자원 가상 요청: deny

타인 메모 조회 시험은 대상 메모가 존재하고
다른 시험 계정의 소유임을 별도로 확인해야 한다.
404 응답만으로 타인 메모 소유권 검증 전체를 증명하지 않는다.

### 6. 중지 방법

- 자료실에서 로그아웃한다.
- 자료실과 설치형 웹앱을 종료한다.
- 실행 메모리의 로그인 세션 및 기기 개인키를 해제한다.
- 실행 중인 로컬 개발 서버는 Ctrl+C로 중지한다.
- 필요한 경우 관리자가 해당 기기의 상태를 revoked로 변경한다.
- 로컬 종료와 운영 엔진 전체 중지를 혼동하지 않는다.

### 7. 백업 및 복구 방법

기존 안전 정책 백업 기준 버전:

8fd4ff899fc4c951bc098e8660d12914274949af

기존 비공개 백업 검사:

node scripts/policy-recovery.mjs verify
node scripts/policy-recovery.mjs diff
node scripts/policy-recovery.mjs selftest

복구 대상 미리 확인:

node scripts/policy-recovery.mjs restore

관리자가 시험 사본 복구 범위를 확인하고 승인한 경우:

node scripts/policy-recovery.mjs restore --apply

복구 후:

node scripts/policy-recovery.mjs verify
node scripts/policy-recovery.mjs diff

이 스크립트는 시험용 정책 사본만 복원한다.
현재 운영 정책 파일과 기존 DB 자료를 덮어쓰지 않는다.

새로 복제한 12단계 저장소에는 비공개 백업이 없다.
기존 검증된 백업을 안전하게 전달받아 사용한다.
현재 12단계 코드에 init을 무조건 실행하지 않는다.
init은 기존 9단계 기준 정책과 일치하는 환경에서만 실행한다.

메모 복구:

- 기존 시험 계정 B의 지정 메모 한 건만 복구
- 승인된 기기의 유효한 서명과 기존 로그인 필요
- POST /api/restore-memo 호출
- 복구 후 ID, 소유자, 내용 SHA-256 개별 대조
- 다른 메모 및 기존 감사 기록 보존
- 검증 실패 시 성공 처리 금지

복구 후 기존 정상 요청과 금지 요청을 다시 시험한다.

### 8. 회귀 검사 및 제출

npm run decider:test
npm run detect:test
npm run fixture:7
node --test test
npm run build -- --local
npm run bundle

제출 전 GitHub 최신 커밋과 Vercel 배포 커밋을 비교한다.
공개 저장소에 비공개 백업, 토큰, 비밀번호를 추가하지 않는다.

### 9. 확인된 로컬 시험 결과

- 전체 회귀 시험 76/76 통과
- 판정기 시험 4/4 통과
- 탐지기 시험 6/6 통과
- 작전실 시험 5/5 통과
- 통합 검사 모듈 시험 6/6 통과
- 기존 정책 백업 파일 8개 검증
- 백업 자체 시험 3/3 통과
- 기존 판정기, 탐지기 및 보호 API 변경 없음
- 기존 XDR 결과 보존

### 10. 공식 41종 공격 시험 상태

현재 작전실에서 확인한 공식 심판 결과 없음.

- 확인된 통과: 0종
- 확인된 실패: 0종
- 작전실에서 미실행 또는 미확인: 41종

서버 가상 시험과 실제 HTTP 자체 검사는
공식 41종 공격 방어 점수에 합산하지 않는다.

실제 엔진 신원 회수, 배포 후 통합 검사,
복구 API의 실제 호출 및 복구 후 재검증 결과는
확인 전까지 미실행 또는 미확인으로 남긴다.

## XDR-03 알려진 취약점 악용 탐지

- CVE-2021-44228 및 MITRE ATT&CK T1190 기반 탐지
- Wazuh 원본 경보 24건 처리
- 경보 추출 24/24 및 원본 SHA-256 보존 확인
- block 8건, alert 8건, record 8건
- 정상 시험 이벤트 차단 후보 0건
- 차단 후보 8건 및 15분 만료 적용
- 잘못된 IP 및 정상 이벤트 공유 IP 보호
- 독립 판단 모듈의 외부 의존성 없음
- 실제 ZTNA 차단 엔진 연동은 unconnected 상태
- 기존 12단계 및 XDR-01, XDR-02 기능 유지

### 실행 방법

- node xdr/known-cve/read-alerts.mjs
- node xdr/known-cve/respond.mjs
- npm run xdr:run -- known-cve
- node --test test

공개 결과 경로: /xdr/known-cve/result.json

로컬 가상 경보 시험 결과이며 공식 심판 점수와 구분한다.
알림 로그와 비밀값은 공개 저장소에 포함하지 않는다.

## XDR-04 지속성 공격 탐지

- MITRE ATT&CK T1543, T1053, T1547.001 기반 탐지
- 미서명 서비스 생성 및 변경 탐지
- 비정상 예약 작업 및 시작 프로그램 탐지
- Wazuh 원본 경보 24건 처리
- 경보 추출 24/24 및 원본 SHA-256 보존
- block 8건, alert 8건, record 8건
- 정상 시험 이벤트 오탐 차단 0건
- 격리 후보 8건 및 15분 만료 적용
- 잘못된 IP 및 정상 이벤트 공유 IP 보호
- 독립 판단 모듈의 외부 의존성 없음
- 실제 ZTNA 격리 엔진 연동은 unconnected 상태
- 기존 12단계 및 XDR-01~03 기능 보존

### 실행 방법

- node xdr/persistence/read-alerts.mjs
- node xdr/persistence/respond.mjs
- npm run xdr:run -- persistence
- node --test test

공개 결과 경로: /xdr/persistence/result.json

로컬 가상 경보 시험 결과이며 공식 심판 점수와 구분한다.
알림 로그와 비밀값은 공개 저장소에 포함하지 않는다.

## XDR-05 권한 상승 공격 탐지

- MITRE ATT&CK T1068, T1078, T1098.007 기반 탐지
- 비정상 관리자 그룹 추가 및 권한 상승 탐지
- 관리자 명령 실행 및 비정상 세션 권한 변경 탐지
- 제거된 관리자 권한의 신속한 재획득 탐지
- Wazuh 원본 경보 26건 처리
- 경보 추출 26/26 및 원본 SHA-256 보존
- 탐지 패턴 11개 및 독립 판단 모듈 구현
- block 9건, alert 8건, record 9건
- 정상 시험 이벤트 오탐 차단 0건
- 세션 회수 후보 9건 및 15분 만료 적용
- 계정과 출발 IP를 함께 확인하는 후보 생성
- 잘못된 계정 및 IP 보호
- 동일 계정과 IP의 정상 이벤트 보호
- 알림 로그의 계정, IP 및 민감 정보 필드 제외
- 실제 ZTNA 세션 회수 엔진 연동은 unconnected 상태
- 기존 12단계 및 XDR-01~04 기능 보존

### 실행 방법

- node xdr/privilege/read-alerts.mjs
- node xdr/privilege/respond.mjs
- npm run xdr:run -- privilege
- node --test test

공개 결과 경로: /xdr/privilege/result.json

로컬 가상 경보 시험 결과이며 공식 심판 점수와 구분한다.
알림 로그와 비밀값은 공개 저장소에 포함하지 않는다.

## XDR-06 자료 유출 공격 탐지

- MITRE ATT&CK T1041, T1048 기반 탐지
- 낯선 목적지로 비정상 대용량 자료 전송 탐지
- 업무 시간 밖 압축 파일 반출 탐지
- 반복 대용량 전송 및 비정상 포트 전송 탐지
- 명령 통로를 통한 자료 유출 탐지
- 자료실 전체 외부 복사 탐지
- Wazuh 원본 경보 30건 처리
- 경보 추출 30/30 및 원본 SHA-256 보존
- 탐지 패턴 11개 및 독립 판단 모듈 구현
- block 10건, alert 10건, record 10건
- 추가 가상 경보 검증 11/11 통과
- 정상 시험 이벤트 오탐 차단 0건
- 목적지 차단 후보 10건 및 15분 만료 적용
- 정상 이벤트 공유 목적지 보호
- 정상 백업 및 동기화 보호
- 잘못된 IP 및 IPv4-mapped IPv6 검사
- 알림 로그의 민감 정보 필드 제외
- 실제 ZTNA 차단 엔진 연동은 unconnected 상태
- 기존 12단계 및 XDR-01~05 기능 보존

### 실행 방법

- node xdr/exfiltration/read-alerts.mjs
- node xdr/exfiltration/respond.mjs
- npm run xdr:run -- exfiltration
- node --test test

공개 결과 경로: /xdr/exfiltration/result.json

로컬 가상 경보 시험 결과이며 공식 심판 점수와 구분한다.
알림 로그와 비밀값은 공개 저장소에 포함하지 않는다.



## 케셰브 - ZTNA & XDR 보안 Agent

### 프로젝트 목적

케셰브는 기존 SDP 접근 제어 및 XDR 시스템의 정보를
사용자에게 표시하는 로컬 보안 Agent 학습 프로젝트이다.

기존 BYTE BACK 방어전 및 XDR 과제는 그대로 보존하며,
케셰브는 on-client 폴더에서 별도로 실행한다.

### 주요 학생 구현 기능

| 단계 | 기능 |
|---|---|
| 13 | 로그인 정보, 등록 기기 및 세션 표시 |
| 14 | 업무 앱 접근 판정 및 요청 실패 구분 |
| 15 | 접속 기록 및 XDR 경보 필터와 상세 보기 |
| 16 | 알림, 빈 상태, 오류 및 도움정보 |
| 17 | 계정 연결 및 AI 연결 점검 결과 |
| 18 | 근거 기반 AI 사건 설명 및 조치 제안 |
| 19 | 조치 요청 상태 및 원천 처리 결과 |
| 20 | 설치 패키지 버전 및 알려진 취약점 표시 |

### 시스템 구성

    사용자 PC 브라우저 (127.0.0.1:5189)
        |
        +-- 제공 UI (on-client/public/app.js)
        |       |
        |       +-- 학생 화면 (on-client/student/extension.mjs)
        |
        +-- 로컬 서버 (on-client/src/server.mjs)
                |
                +-- 기존 SDP 및 XDR 시스템
                +-- 계정 연결 및 CLCO AI 게이트웨이
                +-- 원천 조치 요청 및 결과 처리
                +-- 설치 패키지 및 OSV 취약점 조회

학생 구현은 전달받은 데이터와 상태를 표시한다.
접근 판정, XDR 탐지, AI 요청 및 실제 조치 집행은
제공 시스템의 영역이며 학생 화면이 대신 수행하지 않는다.

### 실행 환경 및 버전

| 항목 | 실제 확인 환경 |
|---|---|
| 운영체제 | Windows NT 10.0.26300.0 |
| PowerShell | 5.1.26100.10068 |
| Node.js | v24.19.0 |
| npm | 11.17.0 |
| Git | 2.56.1.windows.2 |
| 시작 틀 | alekov-client-starter 0.2.22 |
| 제품 상태 | 검증 중인 버전 |

지원 Node.js 범위는 22~24이며 실제 검증 버전은 24.19.0이다.
Linux, macOS 및 모바일 실행은 검증하지 않았다.
외부 npm 의존성 설치는 필요하지 않다.

### 실행 방법

저장소 최상위에서 다음 명령을 실행한다.

    Set-Location .\on-client
    node -v
    npm.cmd run check
    powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1

브라우저 주소: http://127.0.0.1:5189/

종료는 실행한 PowerShell 창에서 Ctrl+C를 누른다.
다시 실행한 후 브라우저에서 Ctrl+Shift+R을 누른다.

### 검증 결과 및 제한

13~20단계 개발 당시 단계별 모의 검증 275건을 통과하였다.
이는 실제 운영 연결 및 최종 누적 재현 성공을 뜻하지 않는다.

실제 계정 연결, AI 앱 승인 및 verified 모델 1개를 확인하였다.
연결 진단 정보 복사와 각 학생 화면의 기본 상태도 확인하였다.

실제 SDP 연결, AI 사건 설명, 원천 조치 집행,
실제 OSV 취약점 대조 및 최종 누적 재현은 미확인 상태이다.

현재 제품은 v1.0 완료 버전으로 표시하지 않는다.

### 학생용 실행 설명서

[케셰브 학생용 실행 설명서 및 시스템 구성도](on-client/docs/STUDENT_RUNBOOK.md)

상세 실행 방법, 시스템 구성도, API 경로, 학생 함수 계약,
장애 대응 절차, 검증 기록 및 지원 제한은 위 문서를 참고한다.

비밀번호, API 키, 토큰, 인증서 및 개인 연결 설정은
Git 저장소와 제출물에 포함하지 않는다.


---

## 22단계 - 최종 인수인계 및 재현 검증

- [최종 인수인계 및 재현 기록](on-client/docs/FINAL_HANDOVER.md)
- [학생용 실행 설명서 및 시스템 구성도](on-client/docs/STUDENT_RUNBOOK.md)

별도 Git 복제 폴더에서 학생 함수 8개와 문법 검사를 확인하였다.
보호 현황, 업무 앱, 보안 기록 화면 및 재실행 화면을 확인하였다.

데이터 보존, 백업 및 복원 절차는 최종 인수인계 문서에 기록하였다.

현재 제품은 검증 중인 버전이며 실제 SDP 연결,
AI 사건 설명, 원천 보안 조치 및 OSV 조회의
운영 성공을 보장하지 않는다.
