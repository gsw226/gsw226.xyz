# gsw226.xyz

만든 것들을 모아 둔 한 장짜리 개인 페이지입니다. HTML, CSS, JS만 썼고 빌드 단계가 없습니다. `index.html`을 브라우저로 열면 됩니다.

A one-page personal site with the things I have made. Plain HTML, CSS and JavaScript with no build step: open `index.html` in a browser.

## 계절 테마

지금은 크리스마스입니다. 평소 페이지 위에 덧씌우는 층이라, `index.html`과 `404.html`의 `<html>`에서 `data-season="xmas"`를 지우면 평소의 흰 페이지가 됩니다. 보는 사람은 오른쪽 위의 줄을 당겨 끄고 켤 수 있습니다.

창가와 가로등 도트 장면은 [pixelcore](https://github.com/xikhar/pixelcore)(MIT)로 만들었습니다.

## 파일

| 파일 | 내용 |
|-|-|
| `index.html`, `404.html` | 페이지 |
| `style.css`, `main.js` | 계절과 상관없는 모양과 사진 고르기 |
| `xmas.css`, `xmas.js`, `favicon-xmas.svg` | 크리스마스 색, 눈, 스위치, 장면 재생 |
| `pixel/` | 도트 장면 영상과 정지 화면 |
| `images/`, `fonts/` | 사진, 줄인 글꼴 |
| `scripts/` | 글꼴 줄이기, 화면 점검 |

## 고칠 때

- 글을 바꾸면 글꼴도 다시 줄입니다. 페이지에 나오는 글자만 들어 있어서, 새 글자는 다른 글꼴로 보입니다. Paperlogy와 Pretendard 원본, fonttools, brotli가 필요합니다.

  ```sh
  python3 scripts/fonts.py ~/Library/Fonts
  ```

- 화면을 확인합니다. Node 22 이상과 Chrome이 필요합니다. 너비 360, 768, 1280px에서 크리스마스 장식을 켠 화면과 끈 화면을 찍고, 가로 넘침, 콘솔 오류, 실패한 요청, 외부 요청, 빠진 글자, 대비, 키보드 조작, 움직임 줄이기 설정을 봅니다.

  ```sh
  node scripts/check.mjs
  ```

## 라이선스

코드는 [MIT](LICENSE)입니다. `fonts/`의 글꼴은 SIL Open Font License 1.1을 따릅니다.

- `title.woff2`: Paperlogy SemiBold를 줄인 것 ([라이선스](fonts/Paperlogy-OFL.txt))
- `body.woff2`: Pretendard Regular를 줄이고 이름을 바꾼 것 ([라이선스](fonts/Pretendard-OFL.txt))
