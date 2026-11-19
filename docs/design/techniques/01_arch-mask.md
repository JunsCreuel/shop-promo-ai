# 01. 아치·도형 마스크 (Arch / Shape Mask)

사진을 아치, 원, 둥근 사각형 같은 틀 안에 잘라 넣는 기법이다. 사각형 사진을 그대로 놓을 때보다 정돈되고 고급스러워 보이고, 틀이 시선을 상품으로 모아 준다.

## 언제 쓰나
- **업종**: 카페, 베이커리, 꽃집, 에스테틱·네일 등 분위기가 중요한 가게
- **포맷**: 포스터, 카드뉴스 표지, SNS 피드
- **잘 맞는 상황**: 신메뉴·신상품 하나를 단독으로 보여 줄 때

## 구성 규칙
- 캔버스 1080×1350 기준으로 아치 너비는 캔버스의 **50~60%**(550~650px), 높이는 너비의 **1.2~1.35배**로 잡는다.
- 아치 위쪽 반지름은 **너비의 절반**이어야 반원이 된다. 이보다 작으면 둥근 사각형처럼 보인다.
- 아치 밖으로 **얇은 외곽선 아치**를 20px 정도 띄워 한 번 더 그리면 액자처럼 깊이가 생긴다. 선 두께는 2px, 불투명도는 30~40%.
- 아치 안쪽 아래 25~35%에 한 톤 진한 면(테이블)을 깔고, 상품은 그 면 위에 접지 그림자와 함께 세운다.
- 가격 배지는 **아치 테두리에 걸치게** 놓는다. 틀 안팎을 잇는 요소가 하나 있어야 화면이 따로 놀지 않는다.
- 제목은 위쪽 중앙에 두고, 서체는 세리프(명조)나 굵은 고딕 중 하나만 쓴다.

## 입력 슬롯
| 슬롯 | 들어갈 정보 | 예시 |
|---|---|---|
| eyebrow | 짧은 영문 라벨 또는 시즌 | WINTER NEW MENU |
| title | 상품명 (2~8자 권장) | 생딸기 라떼 |
| sub | 한 줄 설명 (25자 이내) | 논산 딸기를 직접 갈아 넣은 12월 한정 메뉴 |
| product | 사장님 사진 누끼 | — |
| price | 가격 숫자 | 6,500 |
| shop | 가게 이름 | 오후 세시 카페 |
| 색 | --bg, --arch, --ink, --accent | 상품 대표색에서 뽑기 |

## 하지 말 것
- 아치 안에 상품을 **꽉 채우지 않는다.** 위쪽에 30% 이상 빈 공간을 남겨야 틀이 보인다.
- 아치와 외곽선 아치의 중심이 어긋나면 실수처럼 보인다. 반드시 같은 중심을 쓴다.
- 아치 색과 바탕색의 명도 차가 너무 작으면 틀이 사라진다. 명도 차를 최소 15% 이상 둔다.

## 구현 포인트
```css
.arch { border-radius: 300px 300px 0 0; overflow: hidden; }       /* 너비 600px 기준 */
.arch-line { position:absolute; inset:-22px; border:2px solid; border-radius:322px 322px 0 0; opacity:.35; }
/* 원형: border-radius:50%  /  물결 테두리: clip-path 또는 SVG mask */
```

## 변형
- 원형 프레임, 물결(스캘럽) 프레임, 아치 두 개를 나란히 놓은 비교형
- 아치 안에 상품 대신 가게 내부 사진을 넣으면 오픈 홍보 포스터가 된다.

## 레퍼런스
- [Monotone Arch Instagram Post — Linearity](https://www.linearity.io/templates/social-media/instagram-posts/monotone-arch-instagram-post/): 가운데 아치 하나를 스포트라이트처럼 쓰는 SNS 템플릿
- [Geometrical Pastel Cafe Instagram Post — Linearity](https://linearity.io/templates/social-media/instagram-posts/geometrical-pastel-cafe-instagram-post): 파스텔 바탕 + 원형 프레임 카페 게시물
- [Coffee Tasting Instagram Post — Vectornator](https://academy.vectornator.io/templates/social-media/instagram-posts/coffee-tasting-instagram-post/): 물결(스캘럽) 프레임 변형
- [Orange Bistro IG Post — Vectornator](https://academy.vectornator.io/templates/social-media/instagram-posts/orange-bistro-ig-post/): 원형 사진 프레임 + 따뜻한 단색 바탕
- [Trend Report: Arches — Astek](https://astek.com/blogs/news/trend-report-arches): 매장 인테리어에서 아치가 유행하는 흐름 (오프라인 감성과 연결)
- 검색 링크: [Pinterest "arch frame poster cafe"](https://www.pinterest.com/search/pins/?q=arch%20frame%20poster%20cafe) · [Behance "arch poster design"](https://www.behance.net/search/projects?search=arch%20poster%20design)

> 레퍼런스는 감을 잡기 위한 링크다. 이미지를 내려받아 그대로 쓰거나 베끼지 않는다.
