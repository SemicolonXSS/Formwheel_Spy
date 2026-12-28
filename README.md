# Formwheel_Spy

플레이어 중 스파이를 찾아내는 추리형 파티 게임.

- 실행: https://semicolonxss.github.io/Formwheel_Spy/
- 프로젝트 목록: https://semicolonxss.github.io/Formwheel/
- 진행 상태: https://semicolonxss.github.io/Formwheel_Check/

## 사용

브라우저에서 실행 링크를 여세요. 화면에 표시된 설명과 버튼으로 진행합니다. 온라인 기능은 Firebase 연결이 필요하며, 방 게임은 같은 코드로 참가합니다. 로컬 저장은 현재 브라우저에만 남습니다.

## 개발 및 검증

정적 HTML/JavaScript 프로젝트입니다. HTTP 서버로 제공하세요. Firebase 운영 설정·Rules는 이 저장소의 화면 파일만 배포해서 바뀌지 않습니다.

```sh
node scripts/check-syntax.cjs
```

첫 검사는 JavaScript 구문과 상대경로 파일 존재를 확인합니다. 모든 앱의 실제 멀티플레이와 운영 권한을 보증하는 검사는 아닙니다.

## 데이터 및 운영 보안

공통 안내: https://semicolonxss.github.io/Formwheel/privacy.html

닉네임·답안·점수·채팅 등이 서버에 저장될 수 있습니다. 새 보안 스키마와 서버 코드는 [Formwheel/firebase-security](https://github.com/SemicolonXSS/Formwheel/tree/main/firebase-security)에 준비했습니다. 현재 운영 적용 및 기존 경로 전환이 완료되었다고 가정하지 마세요. 계정/제공자 설정, 서버 보안 검증이 필요한 항목은 Check에서 별도로 남겨둡니다.

화면 마크업은 `index.html`, 앱별 스타일과 실행 코드는 `assets/`에 분리했습니다. 공통 UI는 Formwheel 저장소의 `shared/`를 사용합니다.

## 🎮 게임 가이드

**스파이 추리 파티 게임** — 제시어와 질문을 단서로 숨어 있는 스파이를 찾아내는 게임입니다.

### 플레이 방법

1. 방을 만들고 참가자를 모읍니다
2. 역할과 제시어를 확인합니다
3. 차례대로 질문하고 추리합니다
4. 투표로 스파이를 지목합니다
5. 최종 결과를 확인합니다

### 주요 기능

- 스파이 역할 배정
- 질문과 투표
- 온라인 및 오프라인 모드

> 실제 버튼 이름과 지원 모드는 배포 버전에 따라 달라질 수 있습니다.

### Secure online mode (source candidate; not yet deployed)

The former direct `spyRooms` client exposed the secret, spy identity and result writes to all room participants if permitted. That route must stay closed. The browser now uses an authenticated callable, with the online mode gated by the empty `spy-appcheck-site-key` meta tag. The separate pass-a-device local game remains available.

Server source: `functions/`, codebase example: `firebase.spy.example.json`. Private RTDB paths `spySecureV2` and `spySecureRateV2` must remain denied to all database clients (see additive fragment). The callable uses Admin SDK and atomically controls room membership, privately assigns roles and words, validates turns, collects immutable votes, computes results and only reveals the secret once the round ends. Each member receives only their own role and the redacted room view. Room codes are six characters. Room lifespan is 24 hours; physical deletion of expired rows is not automated. Explicit room leave is supported, but lost connections leave membership until explicit departure or room expiry; reconnect uses session-scoped Firebase authentication. A host may start voting early. Poll requests are limited to one per second per UID, and commands to two per second; client polls every two seconds. App Check and anonymous authentication are necessary but cannot stop all multi-device collusion or guarantee a perfect abuse budget. The code is capped at five function instances. No local-only ID is used online.

Before enabling the meta key, the project owner must confirm Blaze billing and cost limits, configure the exact Firebase web app for reCAPTCHA Enterprise and register its public site key for the hosting origin, ensure anonymous authentication is enabled, integrate the two explicit deny paths without altering other rules, install the functions dependencies, and deploy only codebase `spy-secure` to the verified project. Validate callable authentication and App Check, multiple players, reload/rejoin, votes and round restart against staging before enabling production. Do NOT deploy this example config as a replacement for other function codebases or existing Firebase Rules. No secrets or service credentials are stored in this repo.

Tests: `node --test tests/*.cjs` and `node scripts/check-syntax.cjs`. These cover server core, mocked datastore transactions with cold-cache retry, client auth persistence and fail-closed behavior. Production callable, App Check, browser multiplayer, physical TTL cleanup and disconnect behavior require verification; source alone is not a release approval.

Additional isolated tests: service logic exercised against the Realtime Database emulator using privileged REST ETag compare-and-swap transactions, plus authenticated client checks for private-path denial (22 checks passed). This was not a deployed callable or Admin SDK transaction test; the latter stalled in the emulator. Chromium at 390px and 1280px completed/cleared the same-device mode and verified the unconfigured online gate, with no JS errors, using blocked external traffic. The emulator script is in `tests/emulator-service.mjs` and requires firebase, @firebase/rules-unit-testing, an isolated RTDB emulator on 19170, and a local authoritative Rules file via SPY_RULES_PATH. It must never point to production.

### Casual online room recovery (Spark-compatible)

The default `index.html` (also available at the noindex `casual.html` alias) preserves the original remote questions and co-located no-question options, automatic random word/Spy assignment, and participating host. No new game mode is introduced. The separate one-device party remains unchanged. An authenticated host browser relays game actions through `spyCasualV3`; each guest receives only their own role projection and can submit only their own pending action. The host is trusted and can inspect all roles using browser tools; this is not competitive or tamper-proof, and it requires the host to keep the game open. Closing the host room ends play. Locks/limits in the core cover ordinary gameplay, not colluding clients; rooms expire after four hours but physical cleanup is not automated. No real leaderboard/statistic writes are performed by the relay. The original `spyRooms` remains closed, and the previously prepared callable remains intact. The exact additive `spyCasualV3` Rules were published with owner approval on 2026-12-28. The actual full Rules SHA-256 is `511c5a86d5849bb3e978fbeaddfc025c5f3ea7dea6da935829d33144d519df3c`. Three independent browser sessions completed room creation, joins, random roles, question/answer, voting, guess/result, host/guest reload, next round and host room closure; production authenticated REST checks 20/20 and isolated emulator 20/20 passed. First browser test exposed an auth/session conflict; named Firebase app and warm root subscription fixed it. Four REST and three named-browser QA identities were deleted; two QA rooms were cleared; the first browser run used shared authentication and ambiguous accounts were left untouched. No paid Firebase services are required.

Generate the browser core from the existing server game logic with `node scripts/build-casual-core.cjs`. `scripts/test-casual-emulator.cjs` exercises the candidate with an isolated local emulator (never production); set `SPY_RULES_PATH` to the full combined emulator Rules and make `firebase` and `@firebase/rules-unit-testing` available. The default homepage links to its own URL for multiplayer; the alias also works against the same private rooms.
