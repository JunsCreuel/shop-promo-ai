# 07. 영수증·티켓 목업 (Receipt / Ticket)

메뉴판을 영수증처럼, 쿠폰을 절취선 있는 티켓처럼 만드는 기법이다. 일상에서 보던 물건을 흉내 내서 친근하고 재미있다. "이거 귀엽다"며 저장하고 공유하기 좋은 형태라 SNS 확산에 유리하다.

## 언제 쓰나
- **업종**: 카페, 베이커리, 분식, 술집, 소품샵
- **포맷**: 메뉴판, 쿠폰, 전단지, 카드뉴스, 이벤트 안내
- **잘 맞는 상황**: 메뉴·가격 목록을 보여 줄 때(영수증), 할인·증정 쿠폰을 줄 때(티켓)

## 구성 규칙
### 영수증
- 종이색은 순백이 아닌 **아이보리**(#FFFDF8 근처), 바탕은 대비되는 진한 단색.
- 아래쪽(또는 위아래) 가장자리는 **지그재그나 물결**로 찢긴 느낌을 낸다.
- 위에서부터 **가게명(크게) → 날짜·라벨(작게) → 점선 → 품목 목록 → 점선 → 합계/추천 → 바코드 → THANK YOU** 순서를 지킨다. 이 순서가 영수증다움을 만든다.
- 품목과 가격 사이는 **점선 리더**로 잇는다.
- -3°~-5° 정도 살짝 기울이고 그림자를 준다.

### 티켓(쿠폰)
- 본문과 떼는 부분(stub)을 **7:3**으로 나누고, 그 경계에 **절취선(점선) + 위아래 반원 홈**을 낸다.
- 떼는 부분에는 쿠폰 번호를 세로쓰기로 넣는다.
- 본문에는 혜택(크게), 조건과 기한(작게)을 넣는다.

## 입력 슬롯
| 슬롯 | 들어갈 정보 |
|---|---|
| shop | 가게 이름 |
| meta | 라벨·날짜 (WINTER MENU · 2026.12) |
| items[] | 메뉴 이름·가격 3~6개 |
| highlight | 오늘의 추천 또는 합계 |
| coupon | 혜택 / 조건 / 기한 / 번호 |

## 하지 말 것
- 영수증에 품목을 8개 넘게 넣지 않는다. 길어지면 카드뉴스 두 장으로 나눈다.
- 실제 결제 영수증으로 오해될 만한 정보(카드번호, 승인번호, 사업자 정보 전체)는 넣지 않는다.
- 쿠폰에는 **기한과 조건을 반드시** 넣는다. 빠지면 가게에 분쟁이 생긴다.

## 구현 포인트
```css
/* 영수증 아래 물결 가장자리 */
.receipt { mask: radial-gradient(14px at 50% 100%, #0000 98%, #000) 50% / 28px 100%; }
/* 품목 점선 리더 */
.item .lead { flex:1; border-bottom:2px dotted #BDB3A8; margin:0 10px; }
/* 바코드 */
.barcode { background: repeating-linear-gradient(90deg, #222 0 3px, transparent 3px 6px, #222 6px 7px, transparent 7px 11px); }
/* 티켓 반원 홈: 위/아래 radial-gradient 마스크 두 장 */
```

## 레퍼런스
- [Green and cream receipt style take out menu — Venngage](https://venngage.com/templates/menus/green-and-cream-simple-receipt-style-take-out-menu-c34a174f-bf01-4de6-9e3d-e5db3d9cfe6d): 영수증형 포장 메뉴판 템플릿
- [Minimal Café Receipt Layout — Orshot](https://orshot.com/templates/105-minimal-caf-receipt-layout): 카페용 영수증 레이아웃 (API로 자동 생성하는 예)
- [15 inspiring examples of ticket design — Creative Bloq](https://creativebloq.com/design/ticket-design-2131860/2): 티켓 디자인 사례 모음
- [Retro Boarding Pass Menus — The Knot](https://www.theknot.com/paper/product/retro-boarding-pass-menus): 항공권(보딩패스) 형식 메뉴 변형
- 검색 링크: [Pinterest "receipt menu design"](https://www.pinterest.com/search/pins/?q=receipt%20menu%20design) · [Behance "ticket coupon design"](https://www.behance.net/search/projects?search=ticket%20coupon%20design)

> 레퍼런스는 감을 잡기 위한 링크다. 이미지를 내려받아 그대로 쓰거나 베끼지 않는다.
