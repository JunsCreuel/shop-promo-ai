# 03. 벤토 그리드 (Bento Grid)

크기가 다른 둥근 칸에 메뉴, 사진, 가격, 영업시간 같은 정보를 도시락처럼 나눠 담는 기법이다. 애플이 제품 발표에서 쓰면서 유행했고, 지금은 SNS 게시물과 메뉴판에도 널리 쓰인다. 정보가 많아도 정리돼 보이는 게 가장 큰 장점이다.

## 언제 쓰나
- **업종**: 메뉴가 여러 개인 음식점·카페·베이커리, 수업이 여러 개인 학원·필라테스
- **포맷**: 카드뉴스, 전단지, 메뉴판, SNS 피드
- **잘 맞는 상황**: 메뉴 3~6개와 가게 정보를 한 장에 담을 때

## 구성 규칙
- 4열 그리드를 기본으로 하고, **가장 큰 칸(대표 메뉴) 하나**가 전체 면적의 25~35%를 차지하게 한다. 큰 칸이 없으면 위계가 사라져 표처럼 보인다.
- 칸 사이 간격(gap)은 **하나로 통일**한다 (1080px 기준 16~20px). 모서리 반지름도 모든 칸이 같아야 한다 (28~36px).
- 칸 색은 **최대 4가지**: 파스텔 2~3개 + 진한 색 1개(강조 칸). 진한 칸은 한 개만 둔다.
- 칸마다 담는 정보는 하나다. 사진 칸, 가격 칸, 목록 칸, 시간 칸처럼 역할을 나눈다.
- 빈 칸이 생기지 않게 칸 배치 패턴을 미리 정해 둔다. 겹침도 없어야 한다 (아래 배치표 참고).

## 미리 정해 둔 배치 (4열 × 5행)
```
[ 대표 메뉴 (2×3) ][ 서브 메뉴 (2×2)        ]
[                 ][ 쿠키 (1×3) ][ 숫자 1×1 ]
[                 ][            ][ 시간 1×2 ]
[ 메뉴 목록 (2×2) ][            ][          ]
[                 ][            ][          ]
```
메뉴 개수에 따라 이 배치를 3~4개 만들어 두고 고르게 한다.

## 입력 슬롯
| 슬롯 | 들어갈 정보 |
|---|---|
| hero | 대표 메뉴 이름 + 누끼 |
| sub1, sub2 | 서브 메뉴 이름·가격·누끼 |
| big | 가장 강조할 숫자 (가격, 할인율) |
| list | 나머지 메뉴 3~4개 (이름·가격) |
| hours | 영업시간, 휴무일 |

## 하지 말 것
- 모든 칸에 사진을 넣지 않는다. 사진 칸은 2~3개면 충분하고, 나머지는 글자 칸으로 숨을 쉬게 한다.
- 칸 안 글자가 칸 모서리 반지름 안쪽에 붙지 않게 안쪽 여백을 28px 이상 둔다.
- 칸 개수가 7개를 넘으면 복잡해진다. 그때는 카드뉴스 두 장으로 나눈다.

## 구현 포인트
```css
.bento { display:grid; grid-template-columns:repeat(4,1fr); grid-template-rows:repeat(5,1fr); gap:18px; }
.hero  { grid-column:1 / span 2; grid-row:1 / span 3; }
.cell  { border-radius:34px; overflow:hidden; padding:30px; }
```

## 레퍼런스
- [Best bento grid examples — wannathis](https://wannathis.one/blog/best-bento-grid-examples): 브랜딩·패키지·SNS로 넘어간 벤토 사례 9개
- [Pink Green Bento Grid Post — Linearity](https://www.linearity.io/templates/social-media/instagram-posts/pink-green-bento-grid-post/): 인스타 게시물용 벤토 템플릿
- [Bento Grid Infographics — Venngage](https://venngage.com/blog/bento-grid-infographics/): 숫자·사진·짧은 글을 칸으로 나누는 인포그래픽 활용
- [Bento Grid CSS recipe — Superdesign](https://superdesign.dev/styles/bento-grid): 큰 칸 하나로 위계를 만드는 CSS 예시
- [Best Bento Grid Design Examples — Mockuuups](https://mockuuups.studio/blog/post/best-bento-grid-design-examples/)
- 검색 링크: [Pinterest "bento grid menu design"](https://www.pinterest.com/search/pins/?q=bento%20grid%20menu%20design) · [Behance "bento grid social media"](https://www.behance.net/search/projects?search=bento%20grid%20social%20media)

> 레퍼런스는 감을 잡기 위한 링크다. 이미지를 내려받아 그대로 쓰거나 베끼지 않는다.
