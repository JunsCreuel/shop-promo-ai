import type { EventForm, StoreForm } from "./schema";

/**
 * 고정 시험 데이터: 뷰티샵 첫 방문 이벤트 예시 입력 3개 (2026-11-13 사용자 지시).
 * 지시문을 고칠 때마다 이 3개로 다시 돌려 결과를 비교한다 (2단계부터 결과를 파일로 저장).
 * 이 값은 바꾸지 않는다. 바꾸면 예전 결과와 비교가 안 되므로, 새 경우가 필요하면 4번째를 더한다.
 * 기간은 테스트가 오래 지나도 쓸 수 있게 먼 날짜로 둔다 (검사할 때 today 를 고정해서 넘김).
 * 가게·전화·주소는 지어낸 예시다 (실제 가게 아님).
 */

export type EventFixture = { id: string; note: string; store: StoreForm; event: EventForm };

export const FIXTURE_TODAY = "2026-11-13";

export const EVENT_FIXTURES: EventFixture[] = [
  {
    id: "skin-basic",
    note: "피부관리샵 · 시술 1개 · 정가 있음 · 네이버 예약 · 시작일 없음",
    store: { name: "라온 에스테틱", area: "용호동", phone: "010-1234-5678", address: "부산 남구 용호로 100, 2층", naverBookingUrl: "https://naver.me/abcd1234" },
    event: {
      treatments: [{ name: "수분 진정 관리", regularPrice: "70,000", eventPrice: "39,000" }],
      target: "첫 방문 고객, 1인 1회",
      startDate: "",
      endDate: "2027-12-31",
      booking: "naver",
      intro: "",
      notice: "다른 할인과 중복 불가",
    },
  },
  {
    id: "waxing-three",
    note: "왁싱샵 · 시술 3개 · 정가 일부 없음 · 전화 예약 · 기간 있음",
    store: { name: "온결 왁싱", area: "서면", phone: "051-765-4321", address: "", naverBookingUrl: "" },
    event: {
      treatments: [
        { name: "브라질리언 왁싱", regularPrice: "80000", eventPrice: "49000" },
        { name: "겨드랑이 왁싱", regularPrice: "", eventPrice: "15000" },
        { name: "인중 왁싱", regularPrice: "15,000", eventPrice: "9,900" },
      ],
      target: "첫 방문 여성 고객",
      startDate: "2027-11-01",
      endDate: "2027-11-30",
      booking: "phone",
      intro: "1인 원장이 끝까지 직접 관리해요",
      notice: "",
    },
  },
  {
    id: "head-spa-both",
    note: "헤드스파 · 시술 2개 · 해가 바뀌는 기간 · 둘 다 · 소개·주의사항 모두 있음",
    store: { name: "숨 헤드스파", area: "망원동", phone: "02-333-4444", address: "서울 마포구 망원로 12", naverBookingUrl: "https://booking.naver.com/booking/13/bizes/000000" },
    event: {
      treatments: [
        { name: "두피 스케일링 헤드스파 60분", regularPrice: "90,000", eventPrice: "55,000" },
        { name: "목·어깨 릴렉스 30분 추가", regularPrice: "30,000", eventPrice: "15,000" },
      ],
      target: "첫 방문 고객, 예약 시 1인 1회",
      startDate: "2027-12-20",
      endDate: "2028-01-10",
      booking: "both",
      intro: "조용한 1인실에서 받는 헤드스파",
      notice: "당일 취소 시 다음 예약 불가",
    },
  },
];
