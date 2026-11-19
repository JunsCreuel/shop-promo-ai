# 04. 스티커 배지 (Sticker Badge)

"12월 한정", "BEST", 가격 같은 핵심 정보를 살짝 기울어진 스티커처럼 붙이는 기법이다. 독립된 템플릿이라기보다 **다른 모든 템플릿 위에 얹는 부품**이다. 부품 몇 개만 만들어 두면 같은 레이아웃도 매번 다르게 보여서, 적은 비용으로 디자인 다양성을 크게 늘릴 수 있다.

## 언제 쓰나
- **업종**: 전 업종
- **포맷**: 모든 포맷 (포스터, 배너, 카드뉴스, 전단지, 상세페이지)
- **잘 맞는 상황**: 한정·할인·인기·원산지처럼 "한눈에 꽂혀야 하는" 정보가 있을 때

## 부품 3종
1. **회전 글자 원형 배지**: 원 둘레를 따라 글자가 돌아가고 가운데에 큰 단어. 기간·시즌 표시용. (SVG `textPath`)
2. **별(버스트) 배지**: 뾰족한 별 모양 안에 가격·할인율. 가장 눈에 띄는 숫자용. (`clip-path: polygon`)
3. **알약 라벨**: 둥근 직사각형에 짧은 문구. 원산지, 수량 한정 등 보조 정보용.

## 구성 규칙
- 한 화면에 스티커는 **최대 3개**. 4개부터는 전단지가 아니라 낙서처럼 보인다.
- 회전 각도는 **-15°~+15°**. 스티커끼리는 서로 다른 방향으로 기울인다.
- 모든 스티커에 **흰 테두리(4~6px) + 얕은 그림자**를 줘서 실제로 붙인 느낌을 낸다.
- 스티커는 상품이나 제목에 **살짝 겹치게** 둔다. 완전히 떨어져 있으면 붙인 느낌이 안 난다. 단, 상품 얼굴(라벨, 핵심 부분)은 가리지 않는다.
- 스티커 색은 템플릿 강조색 1개 + 노랑(#FFD84D 계열) 1개 정도로 제한한다.

## 입력 슬롯
| 부품 | 들어갈 정보 | 글자 수 |
|---|---|---|
| 원형 배지 둘레 | 반복 문구 | 6~10자 ×3회 반복 |
| 원형 배지 가운데 | 영문 한 단어 + 한글 짧은 말 | 영문 8자 이내 |
| 별 배지 | 가격 또는 할인율 | 숫자 5자 이내 |
| 알약 라벨 | 근거·특징 | 10자 이내 |

## 하지 말 것
- 가운데 큰 글자가 원 밖으로 넘치지 않게 글자 수에 맞춰 크기를 자동으로 줄인다. (예: 8자 이상이면 글자 크기 25% 축소)
- 스티커끼리 겹치지 않는다.
- 정보가 없는데 장식으로 스티커를 붙이지 않는다. 스티커는 반드시 의미 있는 정보를 담는다.

## 구현 포인트
```css
.sticker { position:absolute; transform:rotate(-12deg); filter:drop-shadow(0 6px 10px rgba(0,0,0,.18)); }
.s-burst { clip-path: polygon(50% 0%, 59% 12%, 73% 5%, ...); } /* 별 꼭짓점 26개 */
```
```html
<svg viewBox="0 0 200 200"><defs><path id="ring" d="M100,100 m-74,0 a74,74 0 1,1 148,0 a74,74 0 1,1 -148,0"/></defs>
  <text><textPath href="#ring">12월 한정 판매 · 12월 한정 판매 ·</textPath></text></svg>
```

## 레퍼런스
- [Stickers collection — Dribbble (giyu)](https://dribbble.com/giyu/collections/6353835-stickers): 배지·씰·패치 형태 스티커 모음
- [Stickers collection — Dribbble (jeremynolancherry)](https://dribbble.com/jeremynolancherry/collections/1809904-Stickers?page=1): 브랜드 스티커 콘셉트 모음
- [Logo Trends 2025: Sticker Logos — BrandCrowd](https://www.brandcrowd.com/blog/logo-trends-2025-sticker-logos): 스티커형 로고가 SNS에서 쓰이는 방식
- [Sticker design trends for 2025 — Sticker Mule](https://www.stickermule.com/blog/sticker-trends-for-2025): 레트로·배지형 스티커 흐름
- 검색 링크: [Pinterest "sticker badge poster design"](https://www.pinterest.com/search/pins/?q=sticker%20badge%20poster%20design) · [Behance "rotating text badge"](https://www.behance.net/search/projects?search=rotating%20text%20badge)

> 레퍼런스는 감을 잡기 위한 링크다. 이미지를 내려받아 그대로 쓰거나 베끼지 않는다.
