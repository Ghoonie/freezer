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
