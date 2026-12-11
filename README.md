# 우리집 냉동실

부부·가족이 같은 냉동실을 같이 보는 웹앱이에요. 링크로 열고, 홈 화면에 추가하면 앱처럼 써요.

- 처음 열면 이름만 적고 우리집 냉동실이 만들어져요. 설정 › **가족 초대**로 링크를 보내면 같은 냉동실에 들어와요.
- 데이터는 Firebase(Firestore)에 집마다 따로 저장돼요. 로그인은 익명이라 따로 가입하지 않아요.

## 처음 한 번 설정 (Firebase 콘솔)

1. **Firestore › 규칙**: `firestore.rules` 내용을 통째로 붙여 넣고 **게시**
2. **Authentication › 로그인 방법**: 익명 사용 설정
3. **Authentication › 설정 › 승인된 도메인**: `ghoonie.github.io` 추가
4. **운영자 등록**: 앱 설정 맨 아래 **내 ID 복사** → Firestore › 데이터에서 컬렉션 `ops`, 문서 `config`, 필드 `operators`(배열)에 그 ID 추가.
   이후 설정에 **운영자 화면**이 생겨요(테스트 현황, 의견, 그림 없이 들어간 이름).

## 주간 알림

- 앱 설정 › **주간 알림**을 켜고 요일·시각을 고르면, 그 요일 그 시각에 **7일 안에 기한이 끝나는 음식**(이미 지난 것 포함)을 한 통으로 보내요. 그런 음식이 없으면 보내지 않아요.
- 아이폰은 Safari에서 **공유 › 홈 화면에 추가** 후, 그 아이콘으로 연 앱에서 켜야 해요.
- 보내는 쪽은 `.github/workflows/weekly-push.yml`이 매시 5분에 `push/send.mjs`를 돌려요. 필요한 비밀 값: 저장소 Settings › Secrets and variables › Actions › `FIREBASE_SERVICE_ACCOUNT` (서비스 계정 키 JSON 전체).
- 바로 시험하려면 Actions 탭 › **이번 주 냉동실 알림** › Run workflow에서 '지금 보내기'를 체크하세요.
- 실행 기록은 공개 저장소라 누구나 볼 수 있어서, 기록에는 보낸 개수만 남기고 이름·음식은 남기지 않아요.

## 게시 (GitHub Pages)

저장소 Settings › Pages › Branch: `main`, 폴더 `/ (root)` → 주소는 `https://ghoonie.github.io/freezer/`

## 파일

| 파일 | 내용 |
|---|---|
| `index.html` | 앱 화면 전체 |
| `fz.js` | Firebase 연결층 묶음 (원본은 `src/fz.js`, `npm run build`로 다시 만듦) |
| `firebase-config.js` | Firebase 웹 설정값 (공개되는 값) |
| `firestore.rules` | 데이터 보호 규칙: 자기 집만, 초대 링크로 자기 자신만 추가, 의견함은 운영자만 |
| `sw.js`, `manifest.webmanifest` | 홈 화면 앱·오프라인 |
| `tests/` | 보안 규칙 테스트, 음식 이름→그림 검사 목록 |
