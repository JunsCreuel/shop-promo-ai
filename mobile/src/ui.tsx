import { isLoaded } from "expo-font";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { C, R } from "./theme";

/** 주 버튼 (주황) · 보조 버튼 (테두리) */
export function Btn({
  label,
  onPress,
  kind = "main",
  busy,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: "main" | "line";
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        kind === "main" ? s.main : s.line,
        off && kind === "main" && { backgroundColor: C.brand300 },
        pressed && { opacity: 0.85 },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={kind === "main" ? C.white : C.ink} />
      ) : (
        <Text style={[s.label, kind === "main" ? { color: C.white } : { color: C.ink }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: R.btn,
    alignItems: "center",
    justifyContent: "center",
    flexGrow: 1,
  },
  main: { backgroundColor: C.brand700 },
  line: { borderWidth: 1, borderColor: C.line, backgroundColor: C.white },
  label: { fontSize: 15, fontWeight: "700" },
});

/** PROMO 글자 로고: 검은 PROMO + 주황 점 (웹 components/ui/Logo 와 같은 모양) */
export function Logo({ size = 20 }: { size?: number }) {
  return (
    <Text
      accessibilityLabel="PROMO"
      style={[
        { fontSize: size, letterSpacing: -0.3, color: C.ink },
        isLoaded("GmarketSansBold") ? { fontFamily: "GmarketSansBold" } : { fontWeight: "800" },
      ]}
    >
      PROMO<Text style={{ color: C.brand500 }}>.</Text>
    </Text>
  );
}
