/**
 * 토스 오류 코드 → 원장님께 보여 줄 한국어 문장 (순수 함수, 화면에서도 import 가능).
 * 토스가 준 문장을 그대로 보여 주지 않는다 (주소창으로 넘어오는 값은 누구나 바꿔 보낼 수 있어서).
 */

const DECLINE_MESSAGES: Record<string, string> = {
  REJECT_CARD_PAYMENT: "한도 초과나 잔액 부족으로 결제되지 않았어요.",
  REJECT_CARD_COMPANY: "카드사에서 결제를 거절했어요. 카드사에 확인하거나 다른 카드로 바꿔 주세요.",
  INVALID_CARD_EXPIRATION: "카드 유효기간이 지났어요. 다른 카드로 바꿔 주세요.",
  INVALID_STOPPED_CARD: "정지된 카드예요. 다른 카드로 바꿔 주세요.",
  INVALID_CARD_LOST_OR_STOLEN: "분실·도난 신고된 카드예요. 다른 카드로 바꿔 주세요.",
  INVALID_CARD_NUMBER: "카드 번호가 맞지 않아요. 카드를 다시 등록해 주세요.",
  EXCEED_MAX_DAILY_PAYMENT_COUNT: "오늘 카드 사용 횟수를 넘었어요. 내일 다시 시도해 주세요.",
  EXCEED_MAX_PAYMENT_AMOUNT: "카드 결제 한도를 넘었어요.",
  EXCEED_MAX_AMOUNT: "카드 결제 한도를 넘었어요.",
  INVALID_BILL_KEY_REQUEST: "등록된 카드를 쓸 수 없어요. 카드를 다시 등록해 주세요.",
  NOT_AVAILABLE_PAYMENT: "지금은 결제할 수 없는 시간이에요. 잠시 뒤 다시 시도해 주세요.",
};

/** 결제가 거절됐을 때 */
export function declineMessage(code: string | null | undefined): string {
  if (code && DECLINE_MESSAGES[code]) return DECLINE_MESSAGES[code];
  return "카드사에서 결제를 승인하지 않았어요. 카드를 확인하거나 다른 카드로 바꿔 주세요.";
}

/** 카드 등록창에서 실패해 failUrl 로 돌아왔을 때 (?code=...) */
export function cardAuthFailMessage(code: string | null | undefined): string {
  switch (code) {
    case "PAY_PROCESS_CANCELED":
      return "카드 등록을 취소했어요. 결제는 되지 않았어요.";
    case "PAY_PROCESS_ABORTED":
      return "카드 등록이 중간에 멈췄어요. 결제는 되지 않았어요. 다시 시도해 주세요.";
    case "REJECT_CARD_COMPANY":
      return "카드 정보를 확인하지 못했어요. 카드 번호·유효기간·생년월일을 다시 확인해 주세요.";
    default:
      return "카드 등록을 마치지 못했어요. 결제는 되지 않았어요. 다시 시도해 주세요.";
  }
}

/** 빌링키 발급(카드 등록 확인)이 거절됐을 때 */
export function cardRegisterFailMessage(code: string | null | undefined): string {
  if (code === "INVALID_CARD_EXPIRATION" || code === "INVALID_STOPPED_CARD" || code === "INVALID_CARD_LOST_OR_STOLEN") {
    return declineMessage(code);
  }
  return "카드를 등록하지 못했어요. 결제는 되지 않았어요. 다시 시도하거나 다른 카드를 써 주세요.";
}

/** 결제 설정 문제(우리 쪽)일 때 원장님께 보여 줄 문장 */
export const CONFIG_ERROR_MESSAGE = "결제 설정에 문제가 있어 결제하지 못했어요. 돈은 나가지 않았어요. 담당 매니저에게 알려 주세요.";

/** 결과를 아직 모를 때 */
export const PENDING_MESSAGE = "결제 결과를 확인하고 있어요. 잠시 뒤 다시 확인해 주세요. 두 번 결제되지는 않아요.";
