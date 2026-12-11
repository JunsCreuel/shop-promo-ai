import { useEffect, useState } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DEMO, loadToken } from "./src/api";
import { LinkScreen } from "./src/LinkScreen";
import { useFonts } from "expo-font";
import { OPENING_MS, OpeningSplash } from "./src/Mascots";
import { OwnerHome } from "./src/OwnerHome";

/** PROMO 매니저 (사장님 앱): 연결 코드로 가게에 이은 뒤 대화 · 홍보 달력 · 받은 홍보물 · 가게 정보 */
export default function App() {
  const [token, setToken] = useState<string | null | undefined>(
    DEMO ? (globalThis.location?.hash === "#start" ? null : "demo") : undefined,
  );
  const [opening, setOpening] = useState(true);
  const [, fontError] = useFonts({
    GmarketSansBold: require("./assets/fonts/GmarketSansBold.otf"),
  });
  useEffect(() => {
    if (fontError) console.warn("[font]", fontError.message);
  }, [fontError]);
  useEffect(() => {
    if (!DEMO) void loadToken().then((t) => setToken(t ?? null));
    const t = setTimeout(() => setOpening(false), OPENING_MS);
    return () => clearTimeout(t);
  }, []);
  return (
    <SafeAreaProvider>
      <StatusBar style={opening ? "light" : "dark"} />
      {token === undefined || opening ? (
        <OpeningSplash size={120} />
      ) : token ? (
        <OwnerHome token={token} onUnlinked={() => setToken(null)} />
      ) : (
        <LinkScreen onLinked={setToken} />
      )}
    </SafeAreaProvider>
  );
}
