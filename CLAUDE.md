# 작업 방식 (사용자 지시, 꼭 지킬 것)

- **기능은 하나씩 만든다.** 한 기능을 만들면 사용자가 실제 배포 사이트(Firebase App Hosting)에서 직접 확인하고, "됐다"고 한 뒤에 다음 기능으로 넘어간다.
- **큰 틀로 혼자 몰아서 작업하지 않는다.** 여러 에이전트·워크플로를 동시에 돌리지 않는다. 필요하면 사용량을 먼저 말하고 허락을 받는다.
- **검토에 토큰을 낭비하지 않는다.** 자체 반복 검토·검증 루프를 돌리지 않는다. 사용자가 보면서 수정 방향을 정한다.
- **보안 검토가 필요하면 필요한 부분만 하나씩 사용자에게 보고**하고 진행 여부를 묻는다.
- **저장소는 이 git 저장소(JunsCreuel/shop-promo-ai)를 그대로 쓴다.**
- **환경 변수 값은 절대 저장소·문서·채팅에 적지 않는다.** 키·비밀번호·프로젝트 설정값(공개용 Firebase 웹 설정 포함)은 Firebase App Hosting 콘솔의 환경 변수/Secret Manager 에만 넣는다. 코드와 `.env.example` 에는 변수 이름만 둔다. 사용자가 값을 채팅에 붙여넣으면 저장소에 옮기지 말고 콘솔에 넣도록 안내한다.
- "됐다"는 판단은 실제 배포 환경 기준으로 한다 (에뮬레이터 테스트 통과만으로 완료라고 하지 않는다).

# 디자인 기준

- 모든 화면은 저장소 루트의 `DESIGN.md` 규칙(주황 주색, G마켓 산스, 글자 크기·여백·모서리·그림자 단계)을 따른다. 토큰은 `src/app/globals.css` 의 `@theme`.
- 규칙에 없는 값이 필요하면 DESIGN.md 를 먼저 고친다.
- 디자인 스킬 적용: design-reference·taste·polish·motion 완료 (2026-10-17). **design-qa 는 기능이 다 완성된 뒤에 한다** (사용자 결정).

# 현재 상황 (2026-10-16 기준)

- 기존 코드(mvp 브랜치)는 실제 사이트에서 회원가입부터 실패("잠시 후 다시 시도해주세요"). 실제 환경에서 완성된 기능은 없음.
- 다음 계획: 기능을 처음부터 하나씩 다시 만든다. ① 회원가입·로그인 → ② 가게 정보 입력 → ③ 랜딩 템플릿 표시 → ④ Claude API 랜딩 문구 생성 → …
- 기준 문서: docs/design/ (mvp-spec.md, engine-prompts.md, business.md)
- **배너 자동 제작 스타일 기준: docs/design/design_prompt_guide_2026.pdf** (사용자 작성. 스타일 프리셋 10종, 이미지 생성 프롬프트, 품질 규칙. 초기 6종: directors_cut, neo_vernacular_kr, reality_warp, giant_object, notes_app_chic, opt_out_editorial)
- Firebase 프로젝트: promo-511816 (App Hosting, 브랜치 main)
