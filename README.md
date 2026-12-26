# gsw226.xyz

만든 것들을 모아 둔 한 장짜리 개인 페이지입니다. HTML, CSS, JS만 썼고 빌드 단계가 없습니다. `index.html`을 브라우저로 열면 됩니다.

A one-page personal site with the things I have made. Plain HTML, CSS and JavaScript with no build step: open `index.html` in a browser.

## 계절 테마

지금은 크리스마스입니다. 평소 페이지 위에 덧씌우는 층이라, `index.html`과 `404.html`의 `<html>`에서 `data-season="xmas"`를 지우면 평소의 흰 페이지가 됩니다. 시즌이 끝나면 이 속성만 지우면 됩니다.

이 테마에는 밤과 아침, 두 모습이 있습니다. 처음에는 보는 사람의 시계를 따라 6시부터 18시 전까지는 아침, 나머지는 밤으로 열립니다. 오른쪽 위의 줄을 당기면 둘이 바뀌고, 고른 것은 그 브라우저에 남습니다. 속성을 지우면 줄도 함께 사라집니다.

도트 장면은 폭 560px부터 1120px까지 페이지에 맞춰 커집니다. 움직임 줄이기 설정을 켜면 영상과 눈 없이 정지 화면만 나옵니다.

창가와 가로등 도트 장면은 [pixelcore](https://github.com/xikhar/pixelcore)(MIT)로 만들었습니다. 장면마다 정한 것은 [`pixel/hero/DECISIONS.md`](pixel/hero/DECISIONS.md)와 [`pixel/lamp/DECISIONS.md`](pixel/lamp/DECISIONS.md)에 있고, 다시 만드는 순서는 가로등 쪽 문서의 Rebuild에 적혀 있습니다.

## 파일

| 파일 | 내용 |
|-|-|
| `index.html`, `404.html` | 페이지 |
| `style.css`, `main.js` | 계절과 상관없는 모양과 사진 고르기 |
| `xmas.css`, `xmas.js`, `favicon-xmas.svg` | 크리스마스의 밤과 아침 색, 눈, 당김줄, 장면 재생 |
| `pixel/` | 도트 장면 영상과 정지 화면(`-day`가 붙은 것이 아침), 장면을 만든 코드 |
| `og.png` | 링크를 공유할 때 나오는 그림 |
| `images/`, `fonts/` | 사진, 줄인 글꼴 |
| `scripts/` | 글꼴 줄이기, 화면 점검 |

## 고칠 때

- 글을 바꾸면 글꼴도 다시 줄입니다. 페이지에 나오는 글자만 들어 있어서, 새 글자는 다른 글꼴로 보입니다. Paperlogy와 Pretendard 원본, fonttools, brotli가 필요합니다.

  ```sh
  python3 scripts/fonts.py ~/Library/Fonts
  ```

- 화면을 확인합니다. Node 22 이상과 Chrome이 필요합니다. 너비 280px부터 1920px까지 밤, 아침, 속성을 지운 페이지를 열어 화면을 찍고, 가로 넘침, 장면 크기, 콘솔 오류, 실패한 요청, 외부 요청, 빠진 글자, 대비, 키보드 조작, 시계에 따른 모습, 움직임 줄이기 설정을 봅니다.

  ```sh
  node scripts/check.mjs
  ```

## 라이선스

코드는 [MIT](LICENSE)입니다. `fonts/`의 글꼴은 SIL Open Font License 1.1을 따릅니다.

- `title.woff2`: Paperlogy SemiBold를 줄인 것 ([라이선스](fonts/Paperlogy-OFL.txt))
- `body.woff2`: Pretendard Regular를 줄이고 이름을 바꾼 것 ([라이선스](fonts/Pretendard-OFL.txt))
