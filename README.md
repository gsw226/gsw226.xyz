# gsw226.xyz

만든 것들을 모아 둔 한 장짜리 개인 페이지입니다. HTML, CSS, JS만 썼고 빌드 단계가 없습니다. `index.html`을 브라우저로 열면 됩니다.

A one-page personal site with the things I have made. Plain HTML, CSS and JavaScript with no build step: open `index.html` in a browser.

## 고칠 때

- 글을 바꾸면 글꼴도 다시 줄입니다. 페이지에 나오는 글자만 들어 있어서, 새 글자는 다른 글꼴로 보입니다. Paperlogy와 Pretendard 원본, fonttools, brotli가 필요합니다.

  ```sh
  python3 scripts/fonts.py ~/Library/Fonts
  ```

- 화면을 확인합니다. Node 22 이상과 Chrome이 필요합니다. 너비 360, 768, 1280px에서 화면을 찍고, 가로 넘침, 콘솔 오류, 실패한 요청, 외부 요청, 빠진 글자, 키보드 조작을 봅니다.

  ```sh
  node scripts/check.mjs
  ```

## 라이선스

코드는 [MIT](LICENSE)입니다. `fonts/`의 글꼴은 SIL Open Font License 1.1을 따릅니다.

- `title.woff2`: Paperlogy SemiBold를 줄인 것 ([라이선스](fonts/Paperlogy-OFL.txt))
- `body.woff2`: Pretendard Regular를 줄이고 이름을 바꾼 것 ([라이선스](fonts/Pretendard-OFL.txt))
