import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { api, DEMO } from "./api";

/** 앱이 열려 있을 때도 알림 띠를 보여 준다 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/**
 * 담당자 답 · 새 시안 알림을 받게 이 휴대폰을 서버에 적는다.
 * 실제 휴대폰 + 스토어 빌드(EAS 프로젝트 번호가 있을 때)만. 거절하면 조용히 넘어간다 (대화는 그대로 됨).
 */
export async function registerPush(token: string): Promise<void> {
  if (DEMO || Platform.OS === "web" || !Device.isDevice) return;
  const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return;
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", { name: "PROMO 매니저", importance: Notifications.AndroidImportance.HIGH });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== "granted") return;
    const push = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await api(token, "/api/app/device", "PUT", { push });
  } catch {
    // 알림은 덤 — 실패해도 앱은 그대로
  }
}

/** 알림을 눌러 앱을 열거나, 열려 있을 때 알림이 오면 부른다 */
export function onPush(run: () => void): () => void {
  if (Platform.OS === "web") return () => undefined;
  const a = Notifications.addNotificationReceivedListener(run);
  const b = Notifications.addNotificationResponseReceivedListener(run);
  return () => {
    a.remove();
    b.remove();
  };
}
