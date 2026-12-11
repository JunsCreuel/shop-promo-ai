/**
 * 에뮬레이터에 예시 데이터를 넣는다.
 *
 * 실행: npm run emulators (다른 터미널) → npm run seed
 * - 에뮬레이터가 아니면 실행을 거부한다 (실제 데이터를 지우지 않도록).
 * - 실행할 때마다 에뮬레이터의 Firestore·Auth 데이터를 지우고 다시 넣는다.
 *
 * 계정 (비밀번호는 모두 password123)
 * - manager@example.com : 매니저
 * - owner@example.com   : "예시 피부관리실" (라이트, 수동 활성화, 공개 중, 주소 example-skin)
 * - owner2@example.com  : 비어 있는 가게 (결제 전) — 정보가 없을 때 화면 시험용
 * - owner3@example.com  : "예시 프리미엄 에스테틱" (프리미엄, 담당 매니저·방문 기록 있음)
 */

import { auth } from "@/lib/firebase/admin";
import {
  createShop,
  createVisit,
  setLandingSlots,
  setShopSlug,
  setUser,
  updateShop,
  upsertSubscription,
  type AdoptTextInput,
} from "@/lib/db";
import { getProjectId } from "@/lib/env";
import { addDays, kstDate, nowIso } from "@/lib/utils/time";

const PASSWORD = "password123";

function assertEmulator() {
  const projectId = getProjectId();
  const missing = ["FIRESTORE_EMULATOR_HOST", "FIREBASE_AUTH_EMULATOR_HOST"].filter(
    (k) => !process.env[k],
  );
  if (missing.length > 0 || !projectId.startsWith("demo-")) {
    console.error(
      `[seed] 에뮬레이터에서만 실행할 수 있어요. (없는 값: ${missing.join(", ") || "-"}, 프로젝트: ${projectId})\n` +
        "       npm run emulators 를 켠 뒤 npm run seed 로 실행하세요.",
    );
    process.exit(1);
  }
  return projectId;
}

/** 에뮬레이터 데이터 지우기 (에뮬레이터 전용 주소) */
async function clearEmulators(projectId: string) {
  const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  await fetch(
    `http://${firestoreHost}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    {
      method: "DELETE",
    },
  );
  await fetch(`http://${authHost}/emulator/v1/projects/${projectId}/accounts`, {
    method: "DELETE",
    headers: { Authorization: "Bearer owner" },
  });
}

/**
 * 예시 계정을 만든다. 역할(role)은 users 문서에 직접 넣는다 (scripts/grant-manager.ts 와 같은 방식).
 * emailVerified: 예시 계정은 이메일 인증이 끝난 것으로 둔다.
 */
async function createAccount(
  uid: string,
  email: string,
  name: string,
  role: "owner" | "manager",
  phone = "",
) {
  await auth.createUser({ uid, email, password: PASSWORD, displayName: name, emailVerified: true });
  await setUser({ uid, email, name, phone, role, createdAt: nowIso() });
}

function adopted(text: string): AdoptTextInput {
  return { text, source: "ai", generationId: null };
}

async function seedExampleShop(today: string) {
  const shop = await createShop(
    {
      ownerUid: "seed-owner",
      name: "예시 피부관리실",
      tagline: "성수동 골목 안 조용한 관리실",
      category: "피부관리실",
      region: {
        city: "서울",
        district: "성동구",
        neighborhood: "성수동",
        station: "성수역",
        stationExit: "3번 출구",
        landmark: "성수역에서 가까운 골목 안 건물",
        searchNames: ["서울숲"],
      },
      address: "서울 성동구 성수동 (예시 주소)",
      phone: "02-000-0000",
      intro:
        "성수동 골목 안에 있는 작은 피부관리실입니다. 원장이 상담부터 관리까지 직접 진행하고, 관리실마다 개별 공간이라 조용히 쉬어 가실 수 있어요.",
      strengths: ["원장 1인이 처음부터 끝까지 관리", "관리 전 꼼꼼한 상담", "관리실마다 개별 공간"],
      firstVisitFacts: {
        membershipPolicy: "회원권 권유 없음",
        careBy: "원장 직접 관리",
        afterCare: "관리 후 바로 메이크업 가능",
        amenities: "세안대, 파우더룸",
        menWelcome: "",
      },
      menus: [
        {
          id: "m1",
          name: "수분 진정 관리",
          description: "건조하고 예민해진 피부를 편안하게 가라앉히고 수분을 채워 주는 관리예요.",
          isSignature: true,
          price: 70000,
          durationMin: 60,
          order: 1,
        },
        {
          id: "m2",
          name: "각질 정돈 관리",
          description: "묵은 각질을 부드럽게 정돈하고 피부결을 매끄럽게 가꿔요.",
          price: 60000,
          durationMin: 50,
          order: 2,
        },
        {
          id: "m3",
          name: "데콜테·어깨 관리",
          description: "목과 어깨, 데콜테를 부드럽게 풀어 주는 관리예요.",
          price: 55000,
          durationMin: 40,
          order: 3,
        },
        // 설명·소요 시간이 비어 있는 메뉴 (정보가 부족할 때 시험용)
        { id: "m4", name: "원데이 클래식 관리", price: 50000, order: 4 },
      ],
      events: [
        {
          id: "e1",
          title: "가을 첫 방문 이벤트",
          benefitText: "첫 방문 20% 할인",
          conditions: "1인 1회, 다른 이벤트와 중복 적용 불가",
          target: "첫 방문 손님",
          startDate: `${today.slice(0, 7)}-01`,
          endDate: addDays(today, 45),
          active: true,
          benefitType: "discount",
          linkedMenuIds: ["m1"],
        },
      ],
      hours: {
        text: "평일 10:00~21:00 · 토요일 10:00~18:00 · 일요일 휴무",
        summary: "평일 저녁까지 운영, 일요일 휴무",
      },
      parking: "건물 뒤 주차 가능",
      booking: { channel: "naverBooking", url: "https://example.com/booking", phone: "" },
      mood: "차분한",
      avoidWords: ["저렴", "싸게"],
      templateId: "basic",
      ownerMemo: "(예시) 원장님 내부 메모 — AI 프롬프트에 들어가면 안 됨",
      managerMemo: "(예시) 매니저 메모 — AI 프롬프트에 들어가면 안 됨",
    },
    { id: "example-shop" },
  );

  await setShopSlug(shop.id, "example-skin");
  await upsertSubscription(shop.id, {
    plan: "lite",
    status: "manual",
    provider: "manual",
    note: "예시 데이터: 수동 활성화",
  });

  // 채택된 랜딩 문구 예시 (모듈 C 가 페이지를 그릴 때 바로 볼 수 있게)
  await setLandingSlots(
    shop.id,
    {
      "hero.headline": adopted("성수동 골목 안 조용한 관리실"),
      "hero.subcopy": adopted("원장이 상담부터 관리까지 직접 챙기는 성수역 근처 피부관리실이에요"),
      "hero.ctaLabel": adopted("네이버 예약하기"),
      "benefit1.title": adopted("원장 직접 관리"),
      "benefit1.desc": adopted("상담부터 마무리까지 원장이 처음부터 끝까지 직접 진행해요."),
      "benefit2.title": adopted("꼼꼼한 상담"),
      "benefit2.desc": adopted("관리 전에 피부 컨디션과 원하시는 방향을 먼저 여쭤봐요."),
      "benefit3.title": adopted("개별 관리실"),
      "benefit3.desc": adopted("관리실마다 따로 나뉜 공간이라 조용히 쉬어 가실 수 있어요."),
      recommend1: adopted("조용히 혼자 관리받고 싶은 분"),
      recommend2: adopted("회원권 권유가 부담스러운 분"),
      recommend3: adopted("관리 후 바로 일정이 있는 분"),
      "menu.m1.intro": adopted(
        "건조함이 느껴지는 날 찾기 좋은 관리예요. 수분을 채우는 동안 편안하게 쉬어 가세요.",
      ),
      "menu.m2.intro": adopted(
        "피부결이 거칠게 느껴지는 분께 맞는 관리예요. 묵은 각질을 부드럽게 정돈해요.",
      ),
      "menu.m3.intro": adopted(
        "목과 어깨가 무겁게 느껴지는 분께 권해요. 데콜테까지 부드럽게 풀어 드려요.",
      ),
      "event.e1.intro": adopted("처음 오시는 분을 위해 준비한 이벤트예요"),
      "faq1.question": adopted("회원권을 꼭 끊어야 하나요?"),
      "faq1.answer": adopted("아니요. 회원권 권유 없이 원하시는 관리만 받으실 수 있어요."),
      "faq2.question": adopted("원장님이 직접 관리하시나요?"),
      "faq2.answer": adopted("네, 상담부터 관리까지 원장이 직접 진행해요."),
      "faq3.question": adopted("관리 후 바로 화장할 수 있나요?"),
      "faq3.answer": adopted("네, 관리 후 바로 메이크업하실 수 있어요. 파우더룸도 있어요."),
      "faq4.question": adopted("세안할 곳이 있나요?"),
      "faq4.answer": adopted("세안대와 파우더룸이 있어서 편하게 이용하실 수 있어요."),
      "faq5.question": adopted("주차할 수 있나요?"),
      "faq5.answer": adopted("건물 뒤에 주차하실 수 있어요."),
      "location.guide": adopted("성수역 3번 출구에서 가까운 골목 안 건물이에요"),
      "closing.line": adopted("편안한 시간 보내러 들러 주세요"),
    },
    { templateId: "basic" },
  );

  await updateShop(shop.id, { status: "published", publishedAt: nowIso() });
}

async function seedEmptyShop() {
  // 가게 문서만 있고 내용은 비어 있는 상태 (결제 전)
  await createShop({ ownerUid: "seed-owner2", name: "" }, { id: "empty-shop" });
}

async function seedPremiumShop(today: string) {
  const shop = await createShop(
    {
      ownerUid: "seed-owner3",
      managerUid: "seed-manager",
      name: "예시 프리미엄 에스테틱",
      category: "에스테틱",
      region: {
        city: "부산",
        district: "해운대구",
        neighborhood: "우동",
        station: "센텀시티역",
        stationExit: "",
        landmark: "",
        searchNames: ["센텀"],
      },
      address: "부산 해운대구 우동 (예시 주소)",
      phone: "051-000-0000",
      intro: "센텀 근처에서 바디와 얼굴 관리를 함께 하는 에스테틱입니다.",
      strengths: ["관리 전 상담", "바디·얼굴 관리를 한 번에"],
      menus: [
        {
          id: "m1",
          name: "바디 밸런스 관리",
          description: "등과 어깨를 중심으로 부드럽게 풀어 주는 관리예요.",
          isSignature: true,
          price: 90000,
          durationMin: 80,
          order: 1,
        },
        {
          id: "m2",
          name: "얼굴 보습 관리",
          description: "",
          price: 65000,
          durationMin: 60,
          order: 2,
        },
      ],
      // 이벤트 없음 (이벤트가 없을 때 시험용)
      hours: { text: "매일 11:00~20:00", summary: "매일 저녁까지 운영" },
      booking: { channel: "kakaoChannel", url: "https://example.com/kakao", phone: "" },
      mood: "고급스러운",
      templateId: "basic",
    },
    { id: "premium-shop" },
  );
  await setShopSlug(shop.id, "premium-skin");
  await upsertSubscription(shop.id, {
    plan: "premium",
    status: "manual",
    provider: "manual",
    note: "예시 데이터: 수동 활성화",
  });

  await createVisit({
    shopId: shop.id,
    managerUid: "seed-manager",
    date: today,
    notes: "(예시) 첫 방문 점검. 대표 사진 교체가 필요함.",
    visitNotes: {
      atmosphere: "따뜻한 조명, 조용한 음악",
      signature: "바디 밸런스 관리",
      ownerConcerns: "평일 낮 시간이 비는 편",
      monthSchedule: "(예시) 이번 달 마지막 주 월요일 휴무",
      placeCheck: "대표 사진이 오래됨, 메뉴 가격 최신화 필요",
      instagramCheck: "프로필 링크 없음",
    },
    todo: [
      { id: "t1", text: "플레이스 대표 사진 교체", done: false },
      { id: "t2", text: "인스타그램 프로필 링크 연결", done: false },
    ],
    nextVisitAt: addDays(today, 30),
  });
}

async function main() {
  const projectId = assertEmulator();
  const today = kstDate();
  console.log(`[seed] 에뮬레이터(${projectId}) 데이터를 지우고 예시 데이터를 넣어요...`);
  await clearEmulators(projectId);

  // 이름은 실제 이름처럼 (화면이 "박지은 원장님"처럼 뒤에 원장님을 붙인다)
  await createAccount("seed-manager", "manager@example.com", "김하늘", "manager", "010-0000-0000");
  await createAccount("seed-owner", "owner@example.com", "박지은", "owner", "010-0000-0001");
  await createAccount("seed-owner2", "owner2@example.com", "이수민", "owner", "010-0000-0002");
  await createAccount("seed-owner3", "owner3@example.com", "최유진", "owner", "010-0000-0003");

  await seedExampleShop(today);
  await seedEmptyShop();
  await seedPremiumShop(today);

  console.log("[seed] 완료! 비밀번호는 모두 password123");
  console.log(
    "       manager@example.com / owner@example.com / owner2@example.com / owner3@example.com",
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("[seed] 실패", err);
  process.exit(1);
});
