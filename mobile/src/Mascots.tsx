import { useEffect, useRef } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View, type ViewStyle } from "react-native";

/** PROMO 캐릭터: 앱이 맡는 일(대화 · 홍보물 · 달력 · 사진 · 할인 배지)을 눈 달린 모양으로. 그림 파일 없이 화면이 그림 */
export type MascotKind = "talk" | "poster" | "calendar" | "photo" | "badge";

const COLOR: Record<MascotKind, string> = {
  talk: "#F2702A",
  poster: "#F8A774",
  calendar: "#2F6BFF",
  photo: "#F3E3CF",
  badge: "#FFC83D",
};

function Eyes({ size, top }: { size: number; top: number }) {
  const w = Math.max(6, size * 0.1);
  const h = w * 1.6;
  const eye: ViewStyle = { width: w, height: h, borderRadius: w, backgroundColor: "#1b1b1b" };
  const shine: ViewStyle = { width: w * 0.36, height: w * 0.36, borderRadius: w, backgroundColor: "#fff", marginTop: h * 0.16, marginLeft: w * 0.2 };
  return (
    <View style={{ position: "absolute", top, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: size * 0.13 }}>
      <View style={eye}><View style={shine} /></View>
      <View style={eye}><View style={shine} /></View>
    </View>
  );
}

export function Mascot({ kind, size }: { kind: MascotKind; size: number }) {
  const c = COLOR[kind];
  if (kind === "talk")
    return (
      <View style={{ width: size, height: size }}>
        <View style={{ position: "absolute", left: size * 0.18, bottom: size * 0.09, width: size * 0.24, height: size * 0.24, backgroundColor: c, borderRadius: size * 0.04, transform: [{ rotate: "45deg" }] }} />
        <View style={{ width: size, height: size * 0.82, borderRadius: size * 0.36, backgroundColor: c }} />
        <Eyes size={size} top={size * 0.28} />
      </View>
    );
  if (kind === "poster")
    return (
      <View style={{ width: size * 0.78, height: size, borderRadius: size * 0.12, backgroundColor: c, overflow: "hidden" }}>
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: size * 0.24, backgroundColor: "#E8864E" }} />
        <Eyes size={size} top={size * 0.3} />
      </View>
    );
  if (kind === "calendar")
    return (
      <View style={{ width: size, height: size * 0.92, borderRadius: size * 0.2, backgroundColor: c, overflow: "hidden" }}>
        <View style={{ height: size * 0.22, backgroundColor: "#1F4FCC" }} />
        <Eyes size={size} top={size * 0.38} />
      </View>
    );
  if (kind === "photo")
    return (
      <View style={{ width: size, height: size * 0.84, borderRadius: size * 0.22, backgroundColor: c, overflow: "hidden" }}>
        <View style={{ position: "absolute", right: size * 0.12, top: size * 0.1, width: size * 0.16, height: size * 0.16, borderRadius: size, backgroundColor: "#F2B33D" }} />
        <Eyes size={size} top={size * 0.32} />
      </View>
    );
  return (
    <View style={{ width: size, height: size, borderRadius: size, backgroundColor: c }}>
      <Eyes size={size} top={size * 0.3} />
    </View>
  );
}

function useReduceMotion() {
  const ref = useRef(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => {
      ref.current = on;
    });
  }, []);
  return ref;
}

/** 한 마리가 살짝 통통 튀며 나타남 (첫 화면) */
export function MascotPop({ kind, size, delay = 0 }: { kind: MascotKind; size: number; delay?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  const still = useReduceMotion();
  useEffect(() => {
    if (still.current) {
      v.setValue(1);
      return;
    }
    Animated.spring(v, { toValue: 1, delay, friction: 6, tension: 90, useNativeDriver: true }).start();
  }, [v, delay, still]);
  return (
    <Animated.View
      style={{
        opacity: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
      }}
    >
      <Mascot kind={kind} size={size} />
    </Animated.View>
  );
}

/** 가운데 캐릭터가 천천히 위아래로 (여는 화면) */
export function MascotBob({ kind, size }: { kind: MascotKind; size: number }) {
  const v = useRef(new Animated.Value(0)).current;
  const still = useReduceMotion();
  useEffect(() => {
    if (still.current) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, still]);
  return (
    <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) }] }}>
      <Mascot kind={kind} size={size} />
    </Animated.View>
  );
}

/** 다섯이 겹쳐 선 줄 (시작 화면) */
export function MascotRow() {
  const row: { kind: MascotKind; size: number }[] = [
    { kind: "photo", size: 62 },
    { kind: "poster", size: 84 },
    { kind: "talk", size: 112 },
    { kind: "calendar", size: 80 },
    { kind: "badge", size: 58 },
  ];
  return (
    <View style={s.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {row.map((m, i) => (
        <View key={m.kind} style={{ marginLeft: i ? -10 : 0, zIndex: m.kind === "talk" ? 2 : 1 }}>
          <MascotPop kind={m.kind} size={m.size} delay={Math.abs(2 - i) * 90} />
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-end", justifyContent: "center" },
});
