import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, useWindowDimensions, View, type ViewStyle } from "react-native";

/** PROMO 캐릭터: 앱이 맡는 일(대화 · 홍보물 · 달력 · 사진 · 할인 배지)을 눈 달린 모양으로. 그림 파일 없이 화면이 그림 */
export type MascotKind = "talk" | "poster" | "calendar" | "photo" | "badge";

const COLOR: Record<MascotKind, string> = {
  talk: "#F2702A",
  poster: "#F8A774",
  calendar: "#2F6BFF",
  photo: "#F3E3CF",
  badge: "#FFC83D",
};

/** 움직임 줄이기 설정이면 true (켜져 있으면 캐릭터 · 글자가 움직이지 않음) */
export function useStill() {
  const [still, setStill] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setStill);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setStill);
    return () => sub.remove();
  }, []);
  return still;
}

/** 가끔 눈을 깜빡임 */
function useBlink(still: boolean, seed: number) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (still) return;
    let on = true;
    let t: ReturnType<typeof setTimeout>;
    const next = () => {
      t = setTimeout(() => {
        if (!on) return;
        Animated.sequence([
          Animated.timing(v, { toValue: 0.12, duration: 70, useNativeDriver: true }),
          Animated.timing(v, { toValue: 1, duration: 110, useNativeDriver: true }),
        ]).start(next);
      }, 2200 + ((seed * 977) % 2600));
    };
    next();
    return () => {
      on = false;
      clearTimeout(t);
    };
  }, [v, still, seed]);
  return v;
}

function Eyes({ size, top, blink, dx = 0 }: { size: number; top: number; blink?: Animated.Value; dx?: number }) {
  const w = Math.max(6, size * 0.1);
  const h = w * 1.6;
  const eye: ViewStyle = { width: w, height: h, borderRadius: w, backgroundColor: "#1b1b1b" };
  const shine: ViewStyle = { width: w * 0.36, height: w * 0.36, borderRadius: w, backgroundColor: "#fff", marginTop: h * 0.16, marginLeft: w * 0.2 };
  return (
    <Animated.View style={{ position: "absolute", top, left: dx, right: -dx, flexDirection: "row", justifyContent: "center", gap: size * 0.13, transform: blink ? [{ scaleY: blink }] : [] }}>
      <View style={eye}><View style={shine} /></View>
      <View style={eye}><View style={shine} /></View>
    </Animated.View>
  );
}

export function Mascot({ kind, size, blink, eyes = true }: { kind: MascotKind; size: number; blink?: Animated.Value; eyes?: boolean }) {
  const c = COLOR[kind];
  const e = (top: number) => (eyes ? <Eyes size={size} top={top} blink={blink} /> : null);
  if (kind === "talk")
    return (
      <View style={{ width: size, height: size }}>
        <View style={{ position: "absolute", left: size * 0.18, bottom: size * 0.09, width: size * 0.24, height: size * 0.24, backgroundColor: c, borderRadius: size * 0.04, transform: [{ rotate: "45deg" }] }} />
        <View style={{ width: size, height: size * 0.82, borderRadius: size * 0.36, backgroundColor: c }} />
        {e(size * 0.28)}
      </View>
    );
  if (kind === "poster")
    return (
      <View style={{ width: size * 0.78, height: size, borderRadius: size * 0.12, backgroundColor: c, overflow: "hidden" }}>
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: size * 0.24, backgroundColor: "#E8864E" }} />
        {e(size * 0.3)}
      </View>
    );
  if (kind === "calendar")
    return (
      <View style={{ width: size, height: size * 0.92, borderRadius: size * 0.2, backgroundColor: c, overflow: "hidden" }}>
        <View style={{ height: size * 0.22, backgroundColor: "#1F4FCC" }} />
        {e(size * 0.38)}
      </View>
    );
  if (kind === "photo")
    return (
      <View style={{ width: size, height: size * 0.84, borderRadius: size * 0.22, backgroundColor: c, overflow: "hidden" }}>
        <View style={{ position: "absolute", right: size * 0.12, top: size * 0.1, width: size * 0.16, height: size * 0.16, borderRadius: size, backgroundColor: "#F2B33D" }} />
        {e(size * 0.32)}
      </View>
    );
  return (
    <View style={{ width: size, height: size, borderRadius: size, backgroundColor: c }}>
      {e(size * 0.3)}
    </View>
  );
}

/** 통통 뛰는 캐릭터: 늘 작게 뛰고, active 가 되면 크게 한 번 뛰며 몸을 흔듦. 누르면 onPress */
function Hopper({ kind, size, seed, active, still, onPress, label }: { kind: MascotKind; size: number; seed: number; active: boolean; still: boolean; onPress: () => void; label: string }) {
  const idle = useRef(new Animated.Value(0)).current;
  const jump = useRef(new Animated.Value(0)).current;
  const blink = useBlink(still, seed);
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay((seed * 173) % 500),
        Animated.timing(idle, { toValue: 1, duration: 1150, easing: Easing.linear, useNativeDriver: true }),
        Animated.timing(idle, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [idle, still, seed]);
  useEffect(() => {
    if (!active || still) return;
    jump.setValue(0);
    Animated.timing(jump, { toValue: 1, duration: 760, easing: Easing.linear, useNativeDriver: true }).start();
  }, [active, still, jump]);
  const y = Animated.add(
    idle.interpolate({ inputRange: [0, 0.3, 0.55, 0.62, 0.72, 1], outputRange: [0, -9, 0, 0, 0, 0] }),
    jump.interpolate({ inputRange: [0, 0.38, 0.7, 1], outputRange: [0, -30, 0, 0] }),
  );
  const squash = Animated.multiply(
    idle.interpolate({ inputRange: [0, 0.3, 0.55, 0.62, 0.72, 1], outputRange: [1, 1.04, 1, 0.9, 1, 1] }),
    jump.interpolate({ inputRange: [0, 0.38, 0.7, 0.78, 0.9, 1], outputRange: [1, 1.08, 1, 0.84, 1.03, 1] }),
  );
  const stretch = Animated.divide(1, squash);
  const rot = jump.interpolate({ inputRange: [0, 0.2, 0.4, 0.6, 1], outputRange: ["0deg", "-8deg", "8deg", "-3deg", "0deg"] });
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}>
      <Animated.View style={{ transformOrigin: "bottom", transform: [{ translateY: y }, { rotate: rot }, { scaleY: squash }, { scaleX: stretch }] }}>
        <Mascot kind={kind} size={size} blink={blink} />
      </Animated.View>
    </Pressable>
  );
}

/** 시작 화면 무대: 다섯이 모여 통통 뛰고, 지금 일하는 하나가 크게 뜀 */
export const CREW: { kind: MascotKind; size: number; x: number; y: number; z: number }[] = [
  { kind: "poster", size: 96, x: 34, y: 0, z: 1 },
  { kind: "calendar", size: 88, x: 196, y: 14, z: 1 },
  { kind: "photo", size: 74, x: 0, y: 112, z: 2 },
  { kind: "talk", size: 124, x: 98, y: 70, z: 3 },
  { kind: "badge", size: 64, x: 254, y: 128, z: 2 },
];

export function Crew({ active, onPick, still, labels }: { active: MascotKind; onPick: (k: MascotKind) => void; still: boolean; labels: Record<MascotKind, string> }) {
  return (
    <View style={{ width: 318, height: 204, alignSelf: "center" }}>
      {CREW.map((m, i) => (
        <View key={m.kind} style={{ position: "absolute", left: m.x, top: m.y, zIndex: m.z }}>
          <Hopper kind={m.kind} size={m.size} seed={i + 1} active={active === m.kind} still={still} onPress={() => onPick(m.kind)} label={labels[m.kind]} />
        </View>
      ))}
    </View>
  );
}

/** 여는 화면: 화면 가득 주황 → 가운데로 확 줄어들며 말풍선 캐릭터가 되고 → 눈을 뿅 뜸 */
export const OPENING_MS = 2400;
export function OpeningSplash({ size }: { size: number }) {
  const still = useStill();
  const { width, height } = useWindowDimensions();
  const cover = Math.hypot(width, height) * 1.05;
  const shrink = useRef(new Animated.Value(0)).current;
  const show = useRef(new Animated.Value(0)).current;
  const eyes = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) {
      shrink.setValue(1);
      show.setValue(1);
      eyes.setValue(1);
      return;
    }
    const run = Animated.sequence([
      Animated.delay(250),
      Animated.timing(shrink, { toValue: 1, duration: 750, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
      Animated.timing(show, { toValue: 1, duration: 140, useNativeDriver: true }),
      Animated.delay(120),
      Animated.spring(eyes, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
    ]);
    run.start();
    return () => run.stop();
  }, [shrink, show, eyes, still]);
  const end = (size * 0.9) / cover;
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" }}>
      <Animated.View
        style={{
          position: "absolute",
          width: cover,
          height: cover,
          borderRadius: cover,
          backgroundColor: COLOR.talk,
          opacity: show.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          transform: [{ scale: shrink.interpolate({ inputRange: [0, 1], outputRange: [1, end] }) }],
        }}
      />
      <Animated.View style={{ opacity: show, transform: [{ scale: show.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }}>
        <Mascot kind="talk" size={size} eyes={false} />
        <Animated.View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: eyes.interpolate({ inputRange: [0, 0.2], outputRange: [0, 1], extrapolate: "clamp" }), transform: [{ scale: eyes.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }}>
          <Eyes size={size} top={size * 0.28} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}
