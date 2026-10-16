import type { CheckoutStart } from "@/lib/billing/clientTypes";

/**
 * 토스페이먼츠 JavaScript SDK v2 (결제창) 불러오기 — 브라우저 전용.
 * 문서: https://docs.tosspayments.com/sdk/v2/js/payment#paymentrequestbillingauth
 *
 * 카드 번호는 토스 창에만 입력되고 우리 서버로 오지 않는다.
 * 등록이 끝나면 토스가 successUrl(?customerKey=..&authKey=..) 또는 failUrl(?code=..&message=..)로 보낸다.
 * (휴대폰은 화면 전체가 토스 창으로 바뀌고, 큰 화면은 창이 위에 뜬다)
 */

const SDK_URL = "https://js.tosspayments.com/v2/standard";

interface TossBillingAuthRequest {
  method: "CARD";
  successUrl: string;
  failUrl: string;
  customerEmail?: string;
  customerName?: string;
}
interface TossPaymentsPayment {
  requestBillingAuth(request: TossBillingAuthRequest): Promise<void>;
}
interface TossPaymentsInstance {
  payment(options: { customerKey: string }): TossPaymentsPayment;
}
type TossPaymentsFactory = (clientKey: string) => TossPaymentsInstance;

declare global {
  interface Window {
    TossPayments?: TossPaymentsFactory;
  }
}

let loading: Promise<TossPaymentsFactory> | null = null;

function loadTossSdk(): Promise<TossPaymentsFactory> {
  if (window.TossPayments) return Promise.resolve(window.TossPayments);
  if (!loading) {
    loading = new Promise<TossPaymentsFactory>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SDK_URL;
      script.async = true;
      script.onload = () => (window.TossPayments ? resolve(window.TossPayments) : reject(new Error("toss_sdk_missing")));
      script.onerror = () => {
        loading = null;
        script.remove();
        reject(new Error("toss_sdk_load_failed"));
      };
      document.head.appendChild(script);
    });
  }
  return loading;
}

/** SDK 오류에서 코드 꺼내기 (예: 창을 닫으면 USER_CANCEL) */
export function tossErrorCode(err: unknown): string | null {
  if (typeof err === "object" && err !== null && "code" in err && typeof err.code === "string") return err.code;
  return null;
}

/** 카드 등록창 열기. 성공하면 토스가 successUrl 로 이동시키므로 이 함수 뒤의 코드는 보통 실행되지 않는다. */
export async function openCardRegistration(checkout: CheckoutStart): Promise<void> {
  const TossPayments = await loadTossSdk();
  const payment = TossPayments(checkout.clientKey).payment({ customerKey: checkout.customerKey });
  await payment.requestBillingAuth({
    method: "CARD",
    successUrl: checkout.successUrl,
    failUrl: checkout.failUrl,
    customerEmail: checkout.customerEmail,
    customerName: checkout.customerName,
  });
}

/** 카드 등록창을 못 열었을 때 보여 줄 문장 */
export function openFailMessage(err: unknown): string {
  const code = tossErrorCode(err);
  if (code === "USER_CANCEL" || code === "PAY_PROCESS_CANCELED") return "카드 등록을 취소했어요. 결제는 되지 않았어요.";
  if (err instanceof Error && err.message.startsWith("toss_sdk")) {
    return "결제창을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.";
  }
  return "결제창을 열지 못했어요. 잠시 후 다시 시도해 주세요.";
}
