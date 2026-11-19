# 02. 스플릿 분할 (Split Layout)

화면을 두 면으로 나눠 한쪽에는 사진, 다른 쪽에는 단색 면과 글자를 놓는 기법이다. 사진과 글이 서로 겹치지 않아서 어떤 사진이 들어와도 글자가 잘 읽힌다. PROMO처럼 사진 품질을 예측할 수 없는 서비스에서 **실패율이 가장 낮은 레이아웃**이다.

## 언제 쓰나
- **업종**: 전 업종 (특히 정보가 많은 학원, 필라테스, 병원, 부동산)
- **포맷**: 가로 배너(1200×628), 상세페이지 섹션, 현수막
- **잘 맞는 상황**: 제목, 설명, 가격, 버튼까지 전할 정보가 많을 때

## 구성 규칙
- 비율은 **50:50**(안정감) 또는 **55:45 / 60:40**(사진 강조). 정확히 반으로 나눌 때보다 살짝 비대칭일 때 더 세련돼 보인다.
- 글자 면 안쪽 여백은 최소 **캔버스 짧은 변의 10%**(628px 배너면 60px 이상).
- 글자 면 색은 **사진 속 가장 진한 색**에서 뽑는다. 사진과 같은 계열이어야 두 면이 한 장으로 보인다.
- 두 면을 잇는 요소를 하나 둔다. 분할선에 걸친 작은 원, 상품이 경계를 살짝 넘어가게 배치하기 등.
- 글자 면의 위계: 라벨(20px) → 제목(60~70px) → 설명(22px) → 가격+버튼. 정렬은 왼쪽 정렬로 통일한다.

## 입력 슬롯
| 슬롯 | 들어갈 정보 | 예시 |
|---|---|---|
| eyebrow | 기간·원산지 같은 근거 | 12월 한정 · 논산 딸기 |
| title | 2줄 이내 제목 | 달콤한 겨울, 생딸기 라떼 |
| desc | 한 줄 설명 (30자 이내) | 매일 아침 손질한 생딸기를 듬뿍 갈아 넣었어요. |
| price / cta | 가격, 행동 문구 | 6,500원 / 지금 주문하기 |
| product | 누끼 또는 일반 사진 | — |

## 하지 말 것
- 글자 면에 사진을 반투명하게 깔지 않는다. 분할의 장점인 가독성이 사라진다.
- 세로형(1080×1350)에서는 좌우 분할 대신 **위아래 분할**(사진 60% / 글자 40%)로 바꾼다. 좌우로 나누면 글자 칸이 너무 좁아진다.
- 두 면 모두 채도가 높은 색이면 시끄럽다. 한쪽은 반드시 차분하게 둔다.

## 구현 포인트
```css
.canvas { display:grid; grid-template-columns: 52% 48%; }   /* 세로형: grid-template-rows: 60% 40% */
.seam { position:absolute; left:52%; top:50%; transform:translate(-50%,-50%); } /* 경계 연결 요소 */
```

## 변형
- 대각선 분할 (`clip-path: polygon(...)`)
- 3분할 (메뉴 세 개 비교)
- 비포·애프터: 왼쪽 시술 전, 오른쪽 시술 후 (에스테틱·미용)

## 레퍼런스
- [Beautifully Designed Examples of Asymmetrical Split Screens — Speckyboy](https://speckyboy.com/asymmetrical-split-screens-web-design/): 비대칭 분할 사례 모음
- [Best Practices for Split Screen Design — Babich](https://babich.biz/blog/best-practices-for-split-screen-design/): "한 화면, 두 메시지" 원칙
- [4 Ways To Design a Perfect Split Screen Homepage — Webdesigner Depot](https://webdesignerdepot.com/4-ways-to-design-a-perfect-split-screen-homepage): 분할이 잘 맞는 경우와 피해야 할 경우
- [Examples of beautiful split-screen layouts — InVision](https://invisionapp.com/blog/split-screen-layouts): 대비, 서체, 여백 활용 예시
- 검색 링크: [Pinterest "split layout poster"](https://www.pinterest.com/search/pins/?q=split%20layout%20poster%20design) · [Behance "split screen banner"](https://www.behance.net/search/projects?search=split%20screen%20banner)

> 레퍼런스는 감을 잡기 위한 링크다. 이미지를 내려받아 그대로 쓰거나 베끼지 않는다.
