# 05. 손글씨 주석 (Hand-drawn Annotation)

사진 위에 화살표, 동그라미, 형광펜 밑줄, 손글씨 메모를 얹는 기법이다. 사장님이 직접 펜으로 설명을 적어 준 것 같은 느낌이 난다. 매끈하게 다듬은 AI 이미지가 넘쳐나는 피드에서 사람 손길이 느껴져 **AI 티를 줄이는 효과가 가장 큰 기법**이다.

## 언제 쓰나
- **업종**: 전 업종, 특히 동네 가게·1인 사업자처럼 친근함이 강점인 곳
- **포맷**: 카드뉴스, 상세페이지, SNS 피드
- **잘 맞는 상황**: 상품의 특징을 2~3군데 짚어 설명하고 싶을 때 ("여기 딸기 듬뿍", "우유 폼 가득")

## 구성 요소
1. **손글씨 메모**: 손글씨 서체(나눔펜, 개구 등)로 쓴 짧은 말. 메모 하나에 6~10자.
2. **화살표**: 메모에서 상품의 해당 부분으로. 곡선으로 그리고 끝에 짧은 꺾쇠.
3. **동그라미**: 가격이나 핵심 숫자를 감싸기. 시작점과 끝점이 살짝 겹치게.
4. **형광펜 밑줄**: 제목의 핵심 단어 아래쪽 절반만 칠하기.
5. **반짝이·별**: 빈 공간에 2~3개.

## 구성 규칙
- 손그림 선은 **일부러 조금 흔들리게** 그린다. 완벽한 원, 자로 잰 직선은 손그림 느낌을 없앤다. 미리 그려 둔 SVG 손그림 소스를 10~20종 준비해 두고 골라 쓰게 한다.
- 펜 색은 **하나**만 쓴다 (빨강 #E2483D 계열 또는 진한 갈색). 형광펜은 노랑 하나.
- 메모 글자는 **-6°~+6°** 사이로 기울인다.
- 메모 개수는 **2~3개**. 화살표는 메모마다 하나씩, 상품의 서로 다른 부분을 가리킨다.
- 손글씨 서체는 메모에만 쓰고, 제목·가격 같은 핵심 정보는 일반 고딕으로 둔다. 다 손글씨면 읽기 어렵다.

## 입력 슬롯
| 슬롯 | 들어갈 정보 | 예시 |
|---|---|---|
| title + highlight | 제목과 형광펜 칠할 단어 | 딸기를 / **통째로 갈았어요** |
| note1~3 | 상품 특징 메모 | 생딸기 듬뿍!! / 얼음 대신 우유 폼 가득 |
| note 위치 | 상품의 어느 부분을 가리킬지 | 아래층 / 가운데 |
| price | 동그라미 칠 숫자 | 6,500원 |

메모가 가리킬 위치는 누끼의 영역(위·가운데·아래)으로 단순화해서 받는다.

## 하지 말 것
- 화살표가 상품을 가로질러 가리지 않게 한다. 화살표 끝은 상품 가장자리에서 멈춘다.
- 손그림 요소가 5개를 넘으면 지저분해진다.
- 메모 내용이 제목과 같은 말을 반복하지 않는다. 메모는 사진을 봐야 알 수 있는 디테일을 짚는다.

## 구현 포인트
```css
.hl { background: linear-gradient(transparent 58%, rgba(255,214,77,.75) 58%, rgba(255,214,77,.75) 92%, transparent 92%); }
.note { font-family:'Nanum Pen Script', cursive; color:#E2483D; transform:rotate(-6deg); }
```
```html
<!-- 흔들리는 동그라미: 시작과 끝이 겹치는 곡선 -->
<path d="M700 1110 C700 1060 820 1052 930 1058 C1000 1064 1004 1130 960 1150 C900 1176 760 1176 712 1150 C686 1136 690 1104 724 1090"/>
```

## 레퍼런스
- [What is the AI doodle trend — Picsart](https://picsart.com/blog/ai-doodle-trend/): 사진은 그대로 두고 흰 낙서·화살표·손글씨를 얹는 SNS 유행
- [Japanese Hand-Drawn Plog — WeShop](https://www.weshop.ai/blog/?p=125514): 음식 사진 위 손글씨 메모·화살표로 개인적인 시선을 더하는 방식
- [Blending hand-drawn elements with photo editing — Don Corgi](https://doncorgi.com/blog/blending-hand-drawn-elements-with-photo-editing/): AI·스톡 이미지가 넘칠 때 손그림이 주는 차별화
- [How to Draw on Instagram Stories — JoinBrands](https://joinbrands.com/blog/how-to-draw-on-instagram-stories/): 가격에 동그라미, 화살표 등 실전 활용
- 검색 링크: [Pinterest "hand drawn annotation food photo"](https://www.pinterest.com/search/pins/?q=hand%20drawn%20annotation%20food%20photo) · [Behance "doodle annotation poster"](https://www.behance.net/search/projects?search=doodle%20annotation%20poster)

> 레퍼런스는 감을 잡기 위한 링크다. 이미지를 내려받아 그대로 쓰거나 베끼지 않는다.
