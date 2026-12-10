import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Crew, type MascotKind, useStill } from "./Mascots";
import { Btn, Logo } from "./ui";
import { C } from "./theme";

const HEAD = ["내 가게의", "홍보 전담 매니저,", "프로모"];
const HEAD_TEXT = HEAD.join("\n");

/** 캐릭터마다 맡은 일 (지금 뛰는 캐릭터의 일이 제목 아래에 바뀌어 나옴) */
const JOBS: Record<MascotKind, string> = {
  talk: "대화로 부탁을 받아요",
  poster: "홍보물을 만들어요",
  calendar: "이번 달 홍보 일정을 짜요",
  photo: "가게 사진을 모아 둬요",
  badge: "할인 · 행사를 알려요",
};
const ORDER: MascotKind[] = ["talk", "poster", "calendar", "photo", "badge"];
const DOT: Record<MascotKind, string> = { talk: "#F2702A", poster: "#F8A774", calendar: "#2F6BFF", photo: "#E0C9AA", badge: "#FFC83D" };

/** 제목을 한 글자씩 치고 끝에 주황 막대가 깜빡임 (웹 첫 화면 제목과 같은 방식) */
function TypedHead({ still }: { still: boolean }) {
  const [n, setN] = useState(0);
  const [bar, setBar] = useState(true);
  useEffect(() => {
    if (still) {
      setN(HEAD_TEXT.length);
      return;
    }
    const t = setInterval(() => setN((v) => (v >= HEAD_TEXT.length ? v : v + 1)), 75);
    return () => clearInterval(t);
  }, [still]);
  useEffect(() => {
    const t = setInterval(() => setBar((v) => !v), 520);
    return () => clearInterval(t);
  }, []);
  return (
    <Text style={s.head} accessibilityRole="header" accessibilityLabel={HEAD.join(" ")}>
      {HEAD_TEXT.slice(0, n)}
      <Text style={[s.bar, { opacity: bar ? 1 : 0 }]}>|</Text>
    </Text>
  );
}

/** 맡은 일 한 줄: 바뀔 때 아래에서 올라옴 */
function JobLine({ kind, still }: { kind: MascotKind; still: boolean }) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (still) return;
    v.setValue(0);
    Animated.spring(v, { toValue: 1, friction: 7, tension: 120, useNativeDriver: true }).start();
  }, [kind, v, still]);
  return (
    <View style={s.jobRow} accessibilityLiveRegion="polite">
      <View style={[s.dot, { backgroundColor: DOT[kind] }]} />
      <Animated.Text style={[s.job, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>{JOBS[kind]}</Animated.Text>
    </View>
  );
}

/** 처음 화면: 로고 · 치는 제목 · 맡은 일 한 줄 · 통통 뛰는 캐릭터 · 아래 버튼 둘 */
export function StartScreen({ onRegister, onCode }: { onRegister: () => void; onCode: () => void }) {
  const still = useStill();
  const [active, setActive] = useState<MascotKind>("talk");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  function cycle() {
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => setActive((k) => ORDER[(ORDER.indexOf(k) + 1) % ORDER.length]), 2600);
  }
  useEffect(() => {
    if (!still) cycle();
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [still]);
  function pick(k: MascotKind) {
    setActive(k);
    if (!still) cycle();
  }
  return (
    <SafeAreaView style={s.wrap} edges={["top", "bottom"]}>
      <View style={s.top}>
        <Logo size={20} />
      </View>
      <View style={s.copy}>
        <TypedHead still={still} />
        <JobLine kind={active} still={still} />
      </View>
      <View style={s.stage}>
        <Crew active={active} onPick={pick} still={still} labels={JOBS} />
      </View>
      <View style={s.actions}>
        <Btn label="가게 등록하기" onPress={onRegister} style={s.big} />
        <Btn label="연결 코드로 시작하기" kind="line" onPress={onCode} style={s.big} />
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.white, paddingHorizontal: 24 },
  top: { paddingTop: 12 },
  copy: { marginTop: 36 },
  head: { fontSize: 34, lineHeight: 44, fontWeight: "800", letterSpacing: -0.8, color: C.ink, minHeight: 132 },
  bar: { color: C.brand500, fontWeight: "300" },
  jobRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 18, height: 26, overflow: "hidden" },
  dot: { width: 10, height: 10, borderRadius: 10 },
  job: { fontSize: 17, fontWeight: "600", color: C.body },
  stage: { flex: 1, justifyContent: "center" },
  actions: { gap: 10, paddingBottom: 16 },
  big: { flexGrow: 0, height: 54 },
});
