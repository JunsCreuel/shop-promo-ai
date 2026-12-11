import { useState } from "react";
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { api, BASE, saveToken } from "./api";
import { Btn } from "./ui";
import { C, R } from "./theme";

/** 업종 (웹 src/components/auto-banner/brief.ts INDUSTRY_TILES 의 id 와 같게) */
const INDUSTRIES: Array<[string, string]> = [
  ["food", "음식점"],
  ["cafe", "카페·디저트·베이커리"],
  ["fitness", "헬스·필라테스·요가"],
  ["skin", "에스테틱"],
  ["hair", "헤어"],
  ["nail", "네일·속눈썹·왁싱"],
  ["clinic", "병원"],
  ["academy", "학원·교육"],
  ["store", "꽃집·옷가게·소품"],
];

/** 사장님이 직접 가게를 등록하고 시작 (담당자 연결 코드 없이) */
export function RegisterScreen({
  onLinked,
  onBack,
}: {
  onLinked: (token: string) => void;
  onBack: () => void;
}) {
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [area, setArea] = useState("");
  const [phone, setPhone] = useState("");
  const [menu, setMenu] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = name.trim() && industry && area.trim() && agree;

  async function register() {
    setBusy(true);
    setError("");
    try {
      const data = await api<{ token: string }>(null, "/api/app/register", "POST", {
        name: name.trim(),
        industry,
        area: area.trim(),
        phone: phone.trim(),
        menu: menu.trim(),
        agree: true,
        label: Platform.OS,
      });
      await saveToken(data.token);
      onLinked(data.token);
    } catch (e) {
      setError(e instanceof Error ? e.message : "다시 시도해 주세요.");
    }
    setBusy(false);
  }

  const field = (
    label: string,
    value: string,
    set: (v: string) => void,
    placeholder: string,
    extra: object = {},
  ) => (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={set}
        placeholder={placeholder}
        placeholderTextColor={C.muted}
        style={s.input}
        accessibilityLabel={label}
        {...extra}
      />
    </View>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: C.white }}
    >
      <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
        <Pressable accessibilityRole="button" onPress={onBack} hitSlop={12}>
          <Text style={s.back}>뒤로</Text>
        </Pressable>
        <Text style={s.title}>가게 등록</Text>
        {field("가게 이름", name, setName, "예: 느린 오후", { maxLength: 40 })}
        <View style={{ gap: 8 }}>
          <Text style={s.label}>업종</Text>
          <View style={s.chips}>
            {INDUSTRIES.map(([id, label]) => (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityState={{ selected: industry === id }}
                onPress={() => setIndustry(id)}
                style={[s.chip, industry === id && s.chipOn]}
              >
                <Text style={[s.chipText, industry === id && { color: C.brand700 }]}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        {field("지역", area, setArea, "예: 부산 해운대구", { maxLength: 40 })}
        {field("전화번호 (선택)", phone, setPhone, "홍보물에 넣을 번호", {
          maxLength: 30,
          keyboardType: "phone-pad",
        })}
        {field("메뉴 · 가격 (선택)", menu, setMenu, "예: 아메리카노 4,500원", {
          maxLength: 600,
          multiline: true,
          style: [s.input, { height: 96, paddingTop: 12, textAlignVertical: "top" }],
        })}
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: agree }}
          onPress={() => setAgree(!agree)}
          style={s.agree}
        >
          <View style={[s.box, agree && s.boxOn]}>
            {agree ? <Text style={s.tick}>✓</Text> : null}
          </View>
          <Text style={s.agreeText}>가게 정보 수집 · 이용에 동의해요 (필수)</Text>
        </Pressable>
        <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(`${BASE}/privacy`)}>
          <Text style={s.link}>개인정보처리방침 보기</Text>
        </Pressable>
        {error ? <Text style={s.error}>{error}</Text> : null}
        <Btn
          label="등록하고 시작하기"
          onPress={register}
          busy={busy}
          disabled={!ready}
          style={{ flexGrow: 0, marginTop: 8 }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { padding: 24, paddingTop: 56, gap: 20 },
  back: { fontSize: 15, color: C.muted },
  title: { fontSize: 28, fontWeight: "800", color: C.ink },
  label: { fontSize: 14, color: C.muted },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: R.btn,
    paddingHorizontal: 12,
    fontSize: 16,
    color: C.ink,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    height: 40,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
    justifyContent: "center",
  },
  chipOn: { borderColor: C.brand700, backgroundColor: C.brand50 },
  chipText: { fontSize: 15, color: C.ink, fontWeight: "600" },
  agree: { flexDirection: "row", alignItems: "center", gap: 10 },
  box: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: "center",
    justifyContent: "center",
  },
  boxOn: { backgroundColor: C.brand700, borderColor: C.brand700 },
  tick: { color: C.white, fontSize: 14, fontWeight: "800" },
  agreeText: { fontSize: 15, color: C.ink },
  link: {
    fontSize: 14,
    color: C.muted,
    textDecorationLine: "underline",
    marginLeft: 32,
    marginTop: -12,
  },
  error: { color: C.danger, fontSize: 14 },
});
