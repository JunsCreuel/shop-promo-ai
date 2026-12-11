import { useEffect, useRef, useState } from "react";
import {
  type ScrollViewInstance,
  type TextInputInstance,
  Alert,
  AppState,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, BASE, DEMO, proofUrl, saveToken } from "./api";
import { demoHome } from "./demo";
import { saveProof } from "./save";
import { onPush, registerPush } from "./push";
import { Btn } from "./ui";
import { BriefScreen } from "./BriefScreen";
import { pickAndSend, SentPhoto } from "./photo";
import { C, R } from "./theme";
import {
  changeLines,
  ORDER_STATE,
  type AppMessage,
  type AppProof,
  type Home,
  type Plan,
  type PlanItem,
  type PlanStatus,
} from "./types";

type Tab = "talk" | "plan" | "made" | "shop";
const TABS: Array<[Tab, string]> = [
  ["talk", "대화"],
  ["plan", "홍보 달력"],
  ["made", "받은 홍보물"],
  ["shop", "가게 정보"],
];
const NAME = "PROMO 매니저";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const DEMO_PROOF = require("../assets/demo-proof.webp");
const PROOF_STATE = { sent: "확인 대기", approved: "확정", revise: "수정 요청함" } as const;

/** 시안 카드 (대화 · 받은 홍보물 탭이 같이 씀) */
function ProofCard({
  token,
  p,
  busy,
  onOk,
  onFix,
  onSave,
}: {
  token: string;
  p: AppProof;
  busy: boolean;
  onOk: () => void;
  onFix: () => void;
  onSave: () => void;
}) {
  const [ratio, setRatio] = useState(3 / 4);
  const uri = proofUrl(p.id);
  return (
    <View style={s.card}>
      <View
        style={{ width: "100%", aspectRatio: ratio, backgroundColor: C.subtle, overflow: "hidden" }}
      >
        <Image
          source={DEMO ? DEMO_PROOF : { uri, headers: { authorization: `Bearer ${token}` } }}
          onLoad={(e) => {
            const { width, height } = e.nativeEvent.source ?? {};
            if (width && height) setRatio(width / height);
          }}
          style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]}
          resizeMode="contain"
          accessibilityLabel={p.title}
        />
      </View>
      <View style={{ padding: 12, gap: 6 }}>
        <Text style={s.small}>{PROOF_STATE[p.status]}</Text>
        <Text style={s.bold}>{p.title}</Text>
        {p.status === "revise" && p.note ? <Text style={s.body}>{p.note}</Text> : null}
        {p.status === "approved" ? (
          <Btn label="사진첩에 저장" onPress={onSave} busy={busy} />
        ) : p.status === "sent" ? (
          <View style={s.row}>
            <Btn label="좋아요" onPress={onOk} busy={busy} />
            <Btn label="고쳐 주세요" kind="line" onPress={onFix} disabled={busy} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function OwnerHome({ token, onUnlinked }: { token: string; onUnlinked: () => void }) {
  const inset = useSafeAreaInsets();
  const [home, setHome] = useState<Home | null>(DEMO ? demoHome : null);
  const [tab, setTab] = useState<Tab>("talk");
  const [text, setText] = useState("");
  const [about, setAbout] = useState<AppProof | null>(null);
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  /** 홍보물 만들어 보기 화면 (plan = 홍보 달력 제안에서 시작) */
  const [making, setMaking] = useState<{ plan?: string } | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const input = useRef<TextInputInstance>(null);

  async function load() {
    if (DEMO) return;
    try {
      setHome(await api<Home>(token, "/api/app/home"));
      setError("");
    } catch (e) {
      const status = (e as { status?: number }).status;
      if (status === 401) {
        await saveToken(null);
        onUnlinked();
        return;
      }
      setError(e instanceof Error ? e.message : "불러오지 못했어요.");
    }
  }
  useEffect(() => {
    void load();
    void registerPush(token);
    // 알림(담당자 답 · 새 시안 · 다가온 홍보)이 오면 새로 받고, 다가온 홍보 알림을 눌러 열면 그 제안으로 만들어 보기
    return onPush((opened, data) => {
      void load();
      if (!opened) return;
      if (typeof data.plan === "string" && data.plan) setMaking({ plan: data.plan });
      else setTab("talk");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 알림이 없어도 새 답 · 새 시안이 보이게: 앱으로 돌아올 때 새로 받고, 대화 탭을 보는 동안은 30초마다
  useEffect(() => {
    const back = AppState.addEventListener("change", (s) => {
      if (s === "active") void load();
    });
    const every =
      tab === "talk"
        ? setInterval(() => {
            if (AppState.currentState === "active") void load();
          }, 30_000)
        : null;
    return () => {
      back.remove();
      if (every) clearInterval(every);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const patch = (f: (h: Home) => Home) => setHome((h) => (h ? f(h) : h));
  const mergeProofs = (rows: AppProof[]) =>
    patch((h) => ({ ...h, proofs: h.proofs.map((p) => rows.find((r) => r.id === p.id) ?? p) }));
  const addMessages = (rows: AppMessage[]) =>
    patch((h) => ({ ...h, messages: [...h.messages, ...rows] }));
  async function sendPhoto() {
    setSending(true);
    setError("");
    try {
      const data = await pickAndSend<{ messages: AppMessage[] }>(token);
      if (data) addMessages(data.messages);
    } catch (e) {
      setError(e instanceof Error ? e.message : "보내지 못했어요.");
    }
    setSending(false);
  }

  async function send() {
    const t = text.trim();
    if (!t || sending) return;
    setSending(true);
    setError("");
    const temp: AppMessage = {
      id: `temp-${Date.now()}`,
      who: "owner",
      text: t,
      at: new Date().toISOString(),
      ask: false,
    };
    addMessages([temp]);
    setText("");
    try {
      if (DEMO) throw new Error("미리 보기에서는 보낼 수 없어요.");
      const data = await api<{ messages: AppMessage[]; proofs: AppProof[] }>(
        token,
        "/api/app/chat",
        "POST",
        { text: t, ...(about ? { proof: about.id } : {}) },
      );
      patch((h) => ({
        ...h,
        messages: [...h.messages.filter((m) => m.id !== temp.id), ...data.messages],
      }));
      if (data.proofs?.length) mergeProofs(data.proofs);
      setAbout(null);
    } catch (e) {
      patch((h) => ({ ...h, messages: h.messages.filter((m) => m.id !== temp.id) }));
      setText(t);
      setError(e instanceof Error ? e.message : "보내지 못했어요.");
    }
    setSending(false);
  }
  async function approve(p: AppProof) {
    setBusy(p.id);
    try {
      const data = await api<{ proof: AppProof; messages: AppMessage[] }>(
        token,
        "/api/app/proofs",
        "PATCH",
        { id: p.id },
      );
      mergeProofs([data.proof]);
      addMessages(data.messages);
    } catch (e) {
      setError(e instanceof Error ? e.message : "다시 시도해 주세요.");
    }
    setBusy(null);
  }
  function fix(p: AppProof) {
    setAbout(p);
    setTab("talk");
    setTimeout(() => input.current?.focus(), 80);
  }
  async function save(p: AppProof) {
    setBusy(p.id);
    try {
      Alert.alert("PROMO", await saveProof(token, p.id));
    } catch {
      Alert.alert("PROMO", "저장하지 못했어요. 다시 시도해 주세요.");
    }
    setBusy(null);
  }
  async function answerChange(m: AppMessage, ok: boolean) {
    setBusy(m.id);
    try {
      const data = await api<{ message: AppMessage }>(token, "/api/app/shop", "POST", {
        message: m.id,
        ok,
      });
      patch((h) => ({ ...h, messages: h.messages.map((x) => (x.id === m.id ? data.message : x)) }));
      if (ok) void load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "다시 시도해 주세요.");
    }
    setBusy(null);
  }
  async function askPlan() {
    setBusy("plan");
    try {
      const data = await api<{ plan: Plan }>(token, "/api/app/plan", "POST", {});
      patch((h) => ({ ...h, plan: data.plan }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "다시 시도해 주세요.");
    }
    setBusy(null);
  }
  async function mark(it: PlanItem, status: PlanStatus) {
    setBusy(it.id);
    try {
      const data = await api<{ item: PlanItem; messages: AppMessage[] }>(
        token,
        "/api/app/plan",
        "PATCH",
        { id: it.id, status },
      );
      patch((h) => ({
        ...h,
        plan: h.plan
          ? { ...h.plan, items: h.plan.items.map((x) => (x.id === it.id ? data.item : x)) }
          : h.plan,
      }));
      addMessages(data.messages);
    } catch (e) {
      setError(e instanceof Error ? e.message : "다시 시도해 주세요.");
    }
    setBusy(null);
  }
  function unlink() {
    const go = async () => {
      await api(token, "/api/app/device", "DELETE").catch(() => null);
      await saveToken(null);
      onUnlinked();
    };
    if (Platform.OS === "web") void go();
    else
      Alert.alert(
        "연결 끊기",
        "이 휴대폰과 가게의 연결을 끊을까요? 다시 쓰려면 담당자에게 새 연결 코드를 받아야 해요.",
        [
          { text: "취소", style: "cancel" },
          { text: "연결 끊기", style: "destructive", onPress: () => void go() },
        ],
      );
  }

  function leave() {
    const go = async () => {
      try {
        await api(token, "/api/app/register", "DELETE");
        await saveToken(null);
        onUnlinked();
      } catch (e) {
        setError(e instanceof Error ? e.message : "다시 시도해 주세요.");
      }
    };
    const ask = "가게 정보 · 대화 · 홍보 달력 · 받은 홍보물을 모두 지워요. 되돌릴 수 없어요.";
    if (Platform.OS === "web") void go();
    else
      Alert.alert("탈퇴하기", ask, [
        { text: "취소", style: "cancel" },
        { text: "탈퇴하기", style: "destructive", onPress: () => void go() },
      ]);
  }

  function submitted(rows: AppMessage[]) {
    addMessages(rows);
    setMaking(null);
    setTab("talk");
    void load();
  }
  const makeBtn = (
    <Btn label="홍보물 만들어 보기" onPress={() => setMaking({})} style={{ flexGrow: 0 }} />
  );
  const proofs = home?.proofs ?? [];
  const orders = home?.orders ?? [];
  const card = (p: AppProof) => (
    <ProofCard
      key={p.id}
      token={token}
      p={p}
      busy={busy === p.id}
      onOk={() => approve(p)}
      onFix={() => fix(p)}
      onSave={() => save(p)}
    />
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={[s.wrap, { paddingTop: inset.top }]}
    >
      <View style={s.head}>
        <Text style={s.small}>{home?.shop.name ?? ""}</Text>
        <Text style={s.title}>{NAME}</Text>
      </View>

      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        onContentSizeChange={() =>
          tab === "talk" && scroll.current?.scrollToEnd({ animated: false })
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        {tab === "talk" &&
          home?.messages.map((m) => {
            const mine = m.who === "owner";
            return (
              <View key={m.id} style={{ alignItems: mine ? "flex-end" : "flex-start", gap: 8 }}>
                <View
                  style={[
                    s.bubble,
                    mine ? { backgroundColor: C.brand50 } : { backgroundColor: C.subtle },
                  ]}
                >
                  {!mine && <Text style={s.who}>{m.who === "staff" ? "PROMO 담당자" : NAME}</Text>}
                  {m.photo && !DEMO ? (
                    <SentPhoto token={token} id={m.photo} />
                  ) : (
                    <Text style={s.body}>{m.text}</Text>
                  )}
                </View>
                {!mine && m.proof ? (
                  <View style={{ width: "82%" }}>
                    {proofs.filter((p) => p.id === m.proof).map(card)}
                  </View>
                ) : null}
                {!mine && m.offer === "brief" ? (
                  <Btn
                    label="홍보물 만들어 보기"
                    kind="line"
                    onPress={() => setMaking(m.plan ? { plan: m.plan } : {})}
                    style={{ flexGrow: 0 }}
                  />
                ) : null}
                {m.change ? (
                  <View style={[s.card, { width: "82%", padding: 12, gap: 4 }]}>
                    {changeLines(m.change).map((l) => (
                      <Text key={l} style={s.bold}>
                        {l}
                      </Text>
                    ))}
                    {m.changeState === "pending" ? (
                      <View style={[s.row, { marginTop: 8 }]}>
                        <Btn
                          label="바꾸기"
                          onPress={() => answerChange(m, true)}
                          busy={busy === m.id}
                        />
                        <Btn
                          label="그대로 두기"
                          kind="line"
                          onPress={() => answerChange(m, false)}
                          disabled={busy === m.id}
                        />
                      </View>
                    ) : (
                      <Text style={s.small}>
                        {m.changeState === "done" ? "가게 정보를 바꿨어요." : "그대로 뒀어요."}
                      </Text>
                    )}
                  </View>
                ) : null}
              </View>
            );
          })}
        {tab === "talk" && sending && (
          <View style={[s.bubble, { backgroundColor: C.subtle }]}>
            <Text style={s.small}>…</Text>
          </View>
        )}

        {tab === "plan" && (
          <>
            <Text style={s.h2}>이번 달 홍보</Text>
            {!home?.plan?.items.length ? (
              <Btn
                label={busy === "plan" ? "PROMO 매니저가 정리하는 중…" : "이번 달 홍보 제안 받기"}
                onPress={askPlan}
                busy={busy === "plan"}
                style={{ flexGrow: 0 }}
              />
            ) : (
              home.plan.items.map((it) => (
                <View
                  key={it.id}
                  style={[
                    s.card,
                    { padding: 16, gap: 4, opacity: it.status === "skipped" ? 0.5 : 1 },
                  ]}
                >
                  <Text style={s.small}>
                    {it.when} · {it.kind}
                  </Text>
                  <Text style={s.bold}>{it.title}</Text>
                  {it.why ? <Text style={s.body}>{it.why}</Text> : null}
                  <View style={[s.row, { marginTop: 8 }]}>
                    {it.status === "approved" ? (
                      <Text style={[s.bold, { color: C.brand700, fontSize: 14 }]}>진행 요청함</Text>
                    ) : it.status === "skipped" ? (
                      <Pressable onPress={() => mark(it, "suggested")} accessibilityRole="button">
                        <Text style={[s.small, { textDecorationLine: "underline" }]}>
                          다시 보기
                        </Text>
                      </Pressable>
                    ) : (
                      <>
                        <Btn
                          label="만들어 보기"
                          onPress={() => setMaking({ plan: it.id })}
                          disabled={busy === it.id}
                        />
                        <Btn
                          label="다음에"
                          kind="line"
                          onPress={() => mark(it, "skipped")}
                          disabled={busy === it.id}
                        />
                      </>
                    )}
                  </View>
                </View>
              ))
            )}
          </>
        )}

        {tab === "made" && (
          <>
            {makeBtn}
            {orders
              .filter((o) => o.status === "review" || o.status === "assigned")
              .map((o) => (
                <View key={o.id} style={[s.card, { padding: 16, gap: 4 }]}>
                  <Text style={s.small}>
                    {ORDER_STATE[o.status]} · {o.kind}
                  </Text>
                  <Text style={s.bold}>{o.title}</Text>
                </View>
              ))}
            {proofs.length ? (
              proofs.map(card)
            ) : !orders.length ? (
              <Text style={s.muted}>아직 받은 홍보물이 없어요.</Text>
            ) : null}
          </>
        )}

        {tab === "shop" && (
          <>
            {home?.shop.lines.map(([k, v]) => (
              <View key={k} style={{ gap: 4 }}>
                <Text style={s.small}>{k}</Text>
                <Text style={s.body}>{v}</Text>
              </View>
            ))}
            <Text style={[s.small, { marginTop: 8 }]}>
              가게 정보가 바뀌면 대화에서 말씀해 주세요.
            </Text>
            <View style={{ gap: 8, marginTop: 24 }}>
              <Btn
                label="개인정보처리방침"
                kind="line"
                onPress={() => void Linking.openURL(`${BASE}/privacy`)}
                style={{ flexGrow: 0 }}
              />
              {home?.shop.self ? (
                <Btn label="탈퇴하기" kind="line" onPress={leave} style={{ flexGrow: 0 }} />
              ) : (
                <Btn
                  label="이 휴대폰 연결 끊기"
                  kind="line"
                  onPress={unlink}
                  style={{ flexGrow: 0 }}
                />
              )}
            </View>
          </>
        )}
        {error ? <Text style={s.error}>{error}</Text> : null}
      </ScrollView>

      {tab === "talk" && (
        <View style={s.compose}>
          {!about && (
            <View style={{ paddingBottom: 8 }}>
              <Btn
                label="홍보물 만들어 보기"
                kind="line"
                onPress={() => setMaking({})}
                style={{ flexGrow: 0 }}
              />
            </View>
          )}
          {about && (
            <View style={[s.row, { alignItems: "center", paddingBottom: 6 }]}>
              <Text style={[s.small, { flex: 1 }]} numberOfLines={1}>
                {about.title} 시안을 어떻게 고칠까요?
              </Text>
              <Pressable onPress={() => setAbout(null)} accessibilityRole="button">
                <Text style={[s.small, { textDecorationLine: "underline" }]}>취소</Text>
              </Pressable>
            </View>
          )}
          <View style={[s.row, { alignItems: "flex-end" }]}>
            {!about && (
              <Btn
                label="사진"
                kind="line"
                onPress={() => void sendPhoto()}
                disabled={sending}
                style={{ flexGrow: 0, paddingHorizontal: 12 }}
              />
            )}
            <TextInput
              ref={input}
              value={text}
              onChangeText={setText}
              placeholder="메시지"
              placeholderTextColor={C.muted}
              multiline
              maxLength={500}
              accessibilityLabel="메시지"
              style={s.input}
            />
            <Btn
              label="보내기"
              onPress={send}
              disabled={!text.trim() || sending}
              style={{ flexGrow: 0 }}
            />
          </View>
        </View>
      )}

      <View style={[s.tabs, { paddingBottom: inset.bottom }]}>
        {TABS.map(([id, label]) => (
          <Pressable
            key={id}
            onPress={() => setTab(id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === id }}
            style={s.tab}
          >
            <Text style={[s.tabText, tab === id && { color: C.brand700 }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {making && (
        <BriefScreen
          token={token}
          plan={making.plan}
          onClose={() => setMaking(null)}
          onSubmitted={submitted}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.white },
  head: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: C.lineSoft,
  },
  title: { fontSize: 18, fontWeight: "700", color: C.ink },
  h2: { fontSize: 18, fontWeight: "700", color: C.ink },
  small: { fontSize: 13, color: C.muted },
  muted: { fontSize: 15, color: C.muted },
  body: { fontSize: 15, lineHeight: 22, color: C.ink },
  bold: { fontSize: 15, fontWeight: "700", color: C.ink },
  who: { fontSize: 12, fontWeight: "600", color: C.muted, marginBottom: 4 },
  bubble: { maxWidth: "82%", borderRadius: R.card, paddingHorizontal: 16, paddingVertical: 12 },
  card: {
    borderWidth: 1,
    borderColor: C.lineSoft,
    borderRadius: R.card,
    backgroundColor: C.white,
    overflow: "hidden",
  },
  row: { flexDirection: "row", gap: 8 },
  compose: {
    borderTopWidth: 1,
    borderTopColor: C.lineSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: R.btn,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: C.ink,
  },
  tabs: { flexDirection: "row", borderTopWidth: 1, borderTopColor: C.lineSoft },
  tab: { flex: 1, height: 56, alignItems: "center", justifyContent: "center" },
  tabText: { fontSize: 13, fontWeight: "600", color: C.muted },
  error: { color: C.danger, fontSize: 14 },
});
