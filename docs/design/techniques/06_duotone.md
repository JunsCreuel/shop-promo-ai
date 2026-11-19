# 06. 듀오톤 (Duotone)

사진을 흑백으로 바꾼 뒤 어두운 부분은 한 색, 밝은 부분은 다른 색으로 칠해 **두 가지 색만으로** 표현하는 기법이다. 스포티파이가 아티스트 사진을 자기 브랜드 색으로 통일할 때 쓰면서 널리 알려졌다. PROMO에서는 **사장님 사진의 화질·조명이 들쭉날쭉할 때** 특히 유용하다. 어떤 사진이 들어와도 같은 두 색으로 바뀌니 결과물이 통일돼 보인다.

## 언제 쓰나
- **업종**: 헬스·필라테스·바·펍·공연처럼 강한 인상이 필요한 업종, 사진 품질이 낮은 가게
- **포맷**: 포스터, 배너, SNS 피드 시리즈
- **잘 맞는 상황**: 시즌 캠페인처럼 여러 장을 같은 톤으로 묶어야 할 때

## 구성 규칙
- 두 색은 **명도 차가 커야** 한다. 어두운 색은 명도 15~25%(남색, 진보라, 진녹색), 밝은 색은 명도 70~90%(피치, 민트, 연노랑).
- 원본 사진의 명암 대비가 약하면 결과가 뿌옇게 나온다. 필터 전에 **대비를 먼저 올린다** (밝은 곳은 더 밝게, 어두운 곳은 더 어둡게).
- 제목 글자는 **밝은 색** 또는 흰색으로, 사진에서 어두운 영역 위에 놓는다.
- 가격처럼 가장 중요한 숫자 하나만 흰색으로 빼면 강조가 확실해진다.
- 시리즈로 쓸 때는 색 조합을 3~4개 정해 두고 돌려 쓴다 (남색+피치, 진녹+연노랑, 와인+민트).

## 입력 슬롯
| 슬롯 | 들어갈 정보 |
|---|---|
| photo | 사장님 사진 원본 (누끼 아니어도 됨) |
| --dark / --light | 듀오톤 두 색 (필터의 tableValues와 함께 바뀌어야 함) |
| title | 크고 짧은 단어 (영문 대문자 또는 한글 2~4자) |
| price, info | 가격, 상품명·가게명 |

## 하지 말 것
- 음식 사진에는 조심해서 쓴다. 딸기가 보라색으로 바뀌는 식으로 음식 고유 색이 사라지면 맛없어 보일 수 있다. 음식은 **강조색 하나만 원래 색으로 남기는 변형**(배경만 듀오톤)이 더 안전하다.
- 사람 얼굴이 크게 나온 사진에 채도 높은 두 색을 쓰면 무섭게 보일 수 있다.
- 세 색 이상 섞지 않는다.

## 구현 포인트
```html
<filter id="duotone" color-interpolation-filters="sRGB">
  <feColorMatrix type="matrix" values=".33 .33 .33 0 0 .33 .33 .33 0 0 .33 .33 .33 0 0 0 0 0 1 0"/>
  <feComponentTransfer>
    <feFuncR type="table" tableValues="0.165 1"/>      <!-- 어두운 R → 밝은 R (0~1) -->
    <feFuncG type="table" tableValues="0.106 0.718"/>
    <feFuncB type="table" tableValues="0.361 0.631"/>
  </feComponentTransfer>
</filter>
```
```css
.photo { filter: url(#duotone); }
```
서버에서 이미지 자체를 바꾸려면 sharp 같은 이미지 라이브러리로 흑백 변환 후 두 색 그라디언트 맵을 적용한다.

## 레퍼런스
- [Spotify Case Study — Collins](https://wearecollins.com/case-studies/spotify): 스포티파이 듀오톤 "Lens" 기법을 만든 에이전시의 사례
- [Duotone Color: Tips & Examples — Design Shack](https://designshack.net/articles/graphics/duotone-color-tips-examples-for-this-vibrant-trend): 듀오톤 활용 팁과 예시
- [Duotone Design Inspiration — we.graphics](https://we.graphics/blog/duotone-design-inspiration/): 브랜딩·포스터 듀오톤 모음
- [Duotone website design examples — Designmodo](https://designmodo.com/duotone-website-design/): 대비 강한 조합과 차분한 조합 비교
- [What Is the Duotone Effect — G2](https://learn.g2.com/duotone-effect): 개념 설명과 브랜드 사례
- 검색 링크: [Pinterest "duotone poster"](https://www.pinterest.com/search/pins/?q=duotone%20poster) · [Behance "duotone poster design"](https://www.behance.net/search/projects?search=duotone%20poster%20design)

> 레퍼런스는 감을 잡기 위한 링크다. 이미지를 내려받아 그대로 쓰거나 베끼지 않는다.
