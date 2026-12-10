import { useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, saveToken } from "./api";
import { MascotRow } from "./Mascots";
import { RegisterScreen } from "./RegisterScreen";
import { Btn } from "./ui";
import { C, R } from "./theme";

/** 처음 화면: 가게를 직접 등록하거나, 담당자에게 받은 연결 코드로 가게에 잇기 (회원 가입 없음) */
export function LinkScreen({ onLinked }: { onLinked: (token: string) => void }) {
  const [mode, setMode] = useState<"start" | "code" | "register">("start");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function link() {
    setBusy(true);
    setError("");
    try {
      const data = await api<{ token: string }>(null, "/api/app/device", "POST", { code: code.trim(), label: Platform.OS });
      await saveToken(data.token);
      onLinked(data.token);
    } catch (e) {
      setError(e instanceof Error ? e.message : "다시 시도해 주세요.");
    }
    setBusy(false);
  }
  if (mode === "register") return <RegisterScreen onLinked={onLinked} onBack={() => setMode("start")} />;
  if (mode === "start")
    return (
      <SafeAreaView style={s.start} edges={["top", "bottom"]}>
        <View style={s.hero}>
          <MascotRow />
          <Text style={[s.lead, { marginTop: 40 }]}>가게 마케팅은 프로모로</Text>
          <Text style={s.lead}>홍보물 · 홍보 일정을 맡아요</Text>
        </View>
        <View style={s.actions}>
          <Btn label="가게 등록하기" onPress={() => setMode("register")} style={s.big} />
          <Btn label="연결 코드로 시작하기" kind="line" onPress={() => setMode("code")} style={s.big} />
        </View>
      </SafeAreaView>
    );
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={s.wrap}>
      <Text style={s.logo}>PROMO.</Text>
      <Text style={s.title}>PROMO 매니저</Text>
      <Text style={s.label}>연결 코드</Text>
      <TextInput
        value={code}
        onChangeText={setCode}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="담당자에게 받은 코드"
        placeholderTextColor={C.muted}
        style={s.input}
        accessibilityLabel="연결 코드"
        onSubmitEditing={link}
      />
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Btn label="연결하기" onPress={link} busy={busy} disabled={code.trim().length < 16} style={{ flexGrow: 0, marginTop: 16 }} />
      <Btn label="뒤로" kind="line" onPress={() => setMode("start")} style={{ flexGrow: 0, marginTop: 8 }} />
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  start: { flex: 1, backgroundColor: C.white, paddingHorizontal: 24 },
  hero: { flex: 1, alignItems: "center", justifyContent: "center", gap: 4 },
  lead: { fontSize: 22, fontWeight: "700", color: C.ink, textAlign: "center", lineHeight: 32 },
  actions: { gap: 10, paddingBottom: 16 },
  big: { flexGrow: 0, height: 54 },
  wrap: { flex: 1, justifyContent: "center", padding: 24, backgroundColor: C.white },
  logo: { fontSize: 18, fontWeight: "800", color: C.brand700 },
  title: { fontSize: 28, fontWeight: "800", color: C.ink, marginTop: 8, marginBottom: 32 },
  label: { fontSize: 14, color: C.muted, marginBottom: 8 },
  input: { height: 48, borderWidth: 1, borderColor: C.line, borderRadius: R.btn, paddingHorizontal: 12, fontSize: 16, color: C.ink },
  error: { color: C.danger, fontSize: 14, marginTop: 8 },
});
