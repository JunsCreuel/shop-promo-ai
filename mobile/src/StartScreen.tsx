import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Hopper, useStill } from "./Mascots";
import { Btn, Logo } from "./ui";
import { C } from "./theme";

const HEAD = ["내 가게의", "홍보 전담 매니저,", "프로모"];
const HEAD_TEXT = HEAD.join("\n");

/** 캐릭터가 뛸 때마다 바뀌는 맡은 일 한 줄 */
const JOBS = [
  "대화로 부탁을 받아요",
  "홍보물을 만들어요",
  "이번 달 홍보 일정을 짜요",
  "가게 사진을 모아 둬요",
  "할인 · 행사를 알려요",
];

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
function JobLine({ i, still }: { i: number; still: boolean }) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (still) return;
    v.setValue(0);
    Animated.spring(v, { toValue: 1, friction: 7, tension: 120, useNativeDriver: true }).start();
  }, [i, v, still]);
  return (
    <View style={s.jobRow} accessibilityLiveRegion="polite">
      <View style={s.dot} />
      <Animated.Text
        style={[
          s.job,
          {
            opacity: v,
            transform: [
              { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
            ],
          },
        ]}
      >
        {JOBS[i]}
      </Animated.Text>
    </View>
  );
}

/** 처음 화면: 로고 · 치는 제목 · 맡은 일 한 줄 · 통통 뛰는 캐릭터 · 아래 버튼 둘 */
export function StartScreen({
  onRegister,
  onCode,
}: {
  onRegister: () => void;
  onCode: () => void;
}) {
  const still = useStill();
  const [i, setI] = useState(0);
  const [beat, setBeat] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  function next() {
    setI((v) => (v + 1) % JOBS.length);
    setBeat((v) => v + 1);
  }
  function cycle() {
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(next, 2600);
  }
  useEffect(() => {
    if (!still) cycle();
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [still]);
  return (
    <SafeAreaView style={s.wrap} edges={["top", "bottom"]}>
      <View style={s.top}>
        <Logo size={20} />
      </View>
      <View style={s.copy}>
        <TypedHead still={still} />
        <JobLine i={i} still={still} />
      </View>
      <View style={s.stage}>
        <Hopper
          key={beat}
          kind="talk"
          size={150}
          seed={1}
          active={beat > 0}
          still={still}
          label={JOBS[i]}
          onPress={() => {
            next();
            if (!still) cycle();
          }}
        />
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
  head: {
    fontSize: 34,
    lineHeight: 44,
    fontWeight: "800",
    letterSpacing: -0.8,
    color: C.ink,
    minHeight: 132,
  },
  bar: { color: C.brand500, fontWeight: "300" },
  jobRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 18,
    height: 26,
    overflow: "hidden",
  },
  dot: { width: 10, height: 10, borderRadius: 10, backgroundColor: "#F2702A" },
  job: { fontSize: 17, fontWeight: "600", color: C.body },
  stage: { flex: 1, justifyContent: "center", alignItems: "center" },
  actions: { gap: 10, paddingBottom: 16 },
  big: { flexGrow: 0, height: 54 },
});
