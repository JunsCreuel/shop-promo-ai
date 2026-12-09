import { useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { api, saveToken } from "./api";
import { Btn } from "./ui";
import { C, R } from "./theme";

/** 처음 화면: 담당자에게 받은 연결 코드로 가게에 잇기 (회원 가입 없음) */
export function LinkScreen({ onLinked }: { onLinked: (token: string) => void }) {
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
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, justifyContent: "center", padding: 24, backgroundColor: C.white },
  logo: { fontSize: 18, fontWeight: "800", color: C.brand700 },
  title: { fontSize: 28, fontWeight: "800", color: C.ink, marginTop: 8, marginBottom: 32 },
  label: { fontSize: 14, color: C.muted, marginBottom: 8 },
  input: { height: 48, borderWidth: 1, borderColor: C.line, borderRadius: R.btn, paddingHorizontal: 12, fontSize: 16, color: C.ink },
  error: { color: C.danger, fontSize: 14, marginTop: 8 },
});
