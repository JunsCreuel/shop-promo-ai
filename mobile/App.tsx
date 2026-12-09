import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DEMO, loadToken } from "./src/api";
import { LinkScreen } from "./src/LinkScreen";
import { OwnerHome } from "./src/OwnerHome";
import { C } from "./src/theme";

/** PROMO 매니저 (사장님 앱): 연결 코드로 가게에 이은 뒤 대화 · 홍보 달력 · 받은 홍보물 · 가게 정보 */
export default function App() {
  const [token, setToken] = useState<string | null | undefined>(DEMO ? (globalThis.location?.hash === "#start" ? null : "demo") : undefined);
  useEffect(() => {
    if (!DEMO) void loadToken().then((t) => setToken(t ?? null));
  }, []);
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {token === undefined ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.white }}>
          <ActivityIndicator color={C.brand700} />
        </View>
      ) : token ? (
        <OwnerHome token={token} onUnlinked={() => setToken(null)} />
      ) : (
        <LinkScreen onLinked={setToken} />
      )}
    </SafeAreaProvider>
  );
}
