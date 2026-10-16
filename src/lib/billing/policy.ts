/**
 * 결제 규칙에 쓰는 숫자 모음 (가격 아님 — 가격은 src/config/plans.ts 의 monthlyPrice).
 *
 * ⚠️ 재시도 날짜·유예 기간은 아직 정하지 않았다. 아래는 개발용 임시값이다 — 두 분이 정해서 바꾸세요.
 *    (이용약관·환불 규정과 같이 정해야 한다: mvp-spec "출시 전 확인")
 */

/** 한 번 결제하면 이용하는 기간 (달) */
export const BILLING_PERIOD_MONTHS = 1;

/**
 * 정기결제가 실패했을 때 다시 시도하는 날. 처음 실패한 날부터 며칠 뒤인지.
 * 예: [1, 3, 5] → 실패 다음 날, 3일 뒤, 5일 뒤에 다시 결제해 본다. — 임시값
 */
export const RETRY_AFTER_DAYS: readonly number[] = [1, 3, 5];

/**
 * 유예 기간(일). 처음 실패한 날부터 이 기간이 지나도 결제가 안 되면 해지한다.
 * 유예 기간 동안은 서비스를 그대로 쓸 수 있다 (isSubscriptionUsable: past_due → 사용 가능). — 임시값
 */
export const GRACE_PERIOD_DAYS = 7;

/**
 * 수동 구독(계좌이체)의 이용 기간이 끝난 뒤 해지까지 기다리는 날 수.
 * 매니저가 입금 확인을 늦게 해도 가게 페이지가 바로 꺼지지 않게 한다. — 임시값
 */
export const MANUAL_GRACE_DAYS = 7;

/** 카드 등록창을 연 뒤 이 시간 안에 결제를 마쳐야 한다 (분) */
export const CHECKOUT_TTL_MINUTES = 30;

/**
 * 결과를 모르는 결제(네트워크 끊김 등)는 이 시간이 지난 뒤 토스에 주문번호로 다시 확인한다 (분).
 * 토스 자동결제 승인은 최대 60초가 걸린다 → 넉넉히 10분.
 */
export const UNKNOWN_RECHECK_MINUTES = 10;

/** 한 가게의 결제를 동시에 두 번 하지 않게 잡아 두는 시간 (초). 결제 한 번(최대 60초)보다 길게. */
export const LOCK_TTL_SECONDS = 180;

/** 예약 작업 한 번이 쓸 수 있는 시간 (밀리초). 남은 가게는 다음 실행 때 이어서 한다. */
export const CRON_TIME_BUDGET_MS = 240_000;
