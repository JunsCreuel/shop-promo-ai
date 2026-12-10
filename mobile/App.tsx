import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DEMO, loadToken } from "./src/api";
import { LinkScreen } from "./src/LinkScreen";
import { useFonts } from "expo-font";
import { OpeningBubble } from "./src/Mascots";
import { Logo } from "./src/ui";
import { OwnerHome } from "./src/OwnerHome";
import { C } from "./src/theme";

/** PROMO 매니저 (사장님 앱): 연결 코드로 가게에 이은 뒤 대화 · 홍보 달력 · 받은 홍보물 · 가게 정보 */
export default function App() {
  const [token, setToken] = useState<string | null | undefined>(DEMO ? (globalThis.location?.hash === "#start" ? null : "demo") : undefined);
  const [opening, setOpening] = useState(true);
  const [, fontError] = useFonts({ GmarketSansBold: require("./assets/fonts/GmarketSansBold.otf") });
  useEffect(() => {
    if (fontError) console.warn("[font]", fontError.message);
  }, [fontError]);
  useEffect(() => {
    if (!DEMO) void loadToken().then((t) => setToken(t ?? null));
    const t = setTimeout(() => setOpening(false), 1700);
    return () => clearTimeout(t);
  }, []);
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {token === undefined || opening ? (
        <View style={s.opening}>
          <OpeningBubble size={120} />
          <View style={s.mark}>
            <Logo size={22} />
          </View>
        </View>
      ) : token ? (
        <OwnerHome token={token} onUnlinked={() => setToken(null)} />
      ) : (
        <LinkScreen onLinked={setToken} />
      )}
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  opening: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.white },
  mark: { position: "absolute", bottom: 56 },
});
