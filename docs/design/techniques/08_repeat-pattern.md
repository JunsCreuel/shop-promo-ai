# 08. 반복 패턴 배경 (Repeat Pattern)

상품 누끼나 로고를 작게 줄여 바둑판처럼 반복해 배경으로 깔고, 그 위에 정보 카드를 얹는 기법이다. **누끼 한 장만 있어도 화면이 꽉 차 보여서** 사진이 한 장뿐인 사장님에게 특히 유용하다. 패키지 디자인에서 브랜드를 기억시키는 방식과 같아서 가게 아이덴티티를 만드는 데도 좋다.

## 언제 쓰나
- **업종**: 도넛·마카롱·빵처럼 모양이 귀여운 상품, 꽃집, 소품샵, 반려동물 용품
- **포맷**: SNS 피드, 포스터, 이벤트 배너, 상세페이지 배경
- **잘 맞는 상황**: 1+1, 데이 이벤트처럼 메시지가 단순하고 분위기가 중요할 때

## 반복 방식
- **정렬 반복**: 가로세로 일정 간격. 깔끔하지만 딱딱하다.
- **하프드롭**: 줄마다 반 칸씩 밀기. 가장 자연스럽고 기본으로 추천한다.
- **흩뿌리기**: 위치·각도를 조금씩 다르게. 손으로 붙인 느낌.

이 템플릿은 하프드롭에 각도만 조금씩 바꿨다 (줄 간격 150px, 열 간격 170px, 홀수 줄 85px 이동, 각도 -18°~18°).

## 구성 규칙
- 패턴 속 상품 크기는 캔버스 너비의 **8~12%**(1080px 기준 90~130px). 너무 크면 배경이 아니라 주인공처럼 보인다.
- 상품 사이 간격은 **상품 크기의 50~70%** 이상. 붙어 있으면 무늬가 아니라 덩어리로 보인다.
- 패턴 위에 **반투명 바탕을 한 겹**(30~50%) 얹어서 패턴을 뒤로 눌러 준다.
- 정보는 **흰 카드** 하나에 모은다. 카드에 큰 그림자를 줘서 패턴과 확실히 떼어 놓는다.
- 카드 안 상품은 패턴과 같은 누끼를 크게 쓰면 통일감이 생긴다.

## 입력 슬롯
| 슬롯 | 들어갈 정보 |
|---|---|
| pattern | 누끼 1~2종 (2종이면 번갈아 배치) |
| bg | 바탕색 (상품 보색 계열의 연한 색) |
| eyebrow / title / desc | 이벤트 라벨 / 핵심 문구 / 한 줄 설명 |
| when | 날짜·가게명 |

## 하지 말 것
- 패턴과 카드 위 글자가 겹쳐 읽기 어려워지면 안 된다. 글자는 반드시 카드 안에 둔다.
- 사람 사진이나 풍경 사진은 패턴으로 쓰지 않는다. 윤곽이 단순한 누끼만 쓴다.
- 패턴 색이 바탕보다 진하면 눈이 아프다. 패턴 위 반투명 바탕으로 대비를 낮춘다.

## 구현 포인트
```js
// 하프드롭 + 각도 변화
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  img.style.left = (c * 170 + (r % 2) * 85) + 'px';
  img.style.top  = (r * 150) + 'px';
  img.style.transform = `rotate(${angles[(r * 3 + c) % angles.length]}deg)`;
}
```
간단한 정렬 반복은 CSS만으로도 된다: `background-image:url(item.png); background-size:120px; background-repeat:repeat;`

## 레퍼런스
- [Where to Find Remarkable Patterns for Packaging Design — Refine Packaging](https://refinepackaging.com/blog/patterns-packaging-design/): 정렬·하프드롭·미러 등 반복 방식 정리
- [How to make repeat pattern designs — OnPrintShop](https://onprintshop.com/blog/how-to-make-repeat-pattern-designs-for-print): 타일 하나로 여러 상품에 적용하는 방식
- [Pattern design in branding — DesignBro](https://designbro.com/blog/?p=10348): 로고를 반복해 패키지 패턴으로 쓰는 사례
- [Patterns and Textures as Brand Differentiation — Girard Media](https://girardmedia.com/blog/brand-pattern-texture-design-system): 패턴을 브랜드 자산으로 쓰는 원칙과 CSS 구현 기준
- [Website background pattern ideas — Canva](https://www.canva.com/learn/website-background-pattern/)
- 검색 링크: [Pinterest "product pattern poster"](https://www.pinterest.com/search/pins/?q=product%20repeat%20pattern%20poster) · [Behance "food pattern design"](https://www.behance.net/search/projects?search=food%20pattern%20design)

> 레퍼런스는 감을 잡기 위한 링크다. 이미지를 내려받아 그대로 쓰거나 베끼지 않는다.
