import { useEffect, useRef, useState } from "react";
import {
  type ScrollViewInstance,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, DEMO } from "./api";
import { demoBrief } from "./demo";
import { Btn } from "./ui";
import { pickAndSend, SentPhoto } from "./photo";
import { C, R } from "./theme";
import { summaryLines, type AppMessage, type Brief } from "./types";

/**
 * 홍보물 만들어 보기: PROMO 매니저와 대화로 원하는 홍보물(무엇 · 내용 · 느낌)을 정리 → "이대로 맡기기".
 * 맡기면 정리본과 대화 전체가 PROMO 로 가고, 담당자가 시안을 만들어 대화로 보낸다.
 */
export function BriefScreen({
  token,
  plan,
  onClose,
  onSubmitted,
}: {
  token: string;
  plan?: string;
  onClose: () => void;
  onSubmitted: (messages: AppMessage[]) => void;
}) {
  const inset = useSafeAreaInsets();
  const [brief, setBrief] = useState<Brief | null>(DEMO ? demoBrief : null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"" | "send" | "submit" | "photo">("");
  const [error, setError] = useState("");
  const scroll = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    if (DEMO) return;
    api<{ brief: Brief }>(token, "/api/app/brief", "POST", plan ? { plan } : {})
      .then((d) => setBrief(d.brief))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "다시 시도해 주세요."));
  }, [token, plan]);

  async function send() {
    const t = text.trim();
    if (!t || !brief || busy) return;
    setBusy("send");
    setError("");
    setText("");
    setBrief({
      ...brief,
      talk: [...brief.talk, { who: "owner", text: t, at: new Date().toISOString() }],
    });
    try {
      if (DEMO) throw new Error("미리 보기에서는 보낼 수 없어요.");
      setBrief(
        (await api<{ brief: Brief }>(token, "/api/app/brief", "PUT", { id: brief.id, text: t }))
          .brief,
      );
    } catch (e) {
      setBrief(brief);
      setText(t);
      setError(e instanceof Error ? e.message : "보내지 못했어요.");
    }
    setBusy("");
  }
  async function sendPhoto() {
    if (!brief) return;
    setBusy("photo");
    setError("");
    try {
      const data = await pickAndSend<{ brief: Brief }>(token, brief.id);
      if (data) setBrief(data.brief);
    } catch (e) {
      setError(e instanceof Error ? e.message : "다시 시도해 주세요.");
    }
    setBusy("");
  }
  async function submit() {
    if (!brief) return;
    setBusy("submit");
    setError("");
    try {
      if (DEMO) throw new Error("미리 보기에서는 맡길 수 없어요.");
      const d = await api<{ messages: AppMessage[] }>(token, "/api/app/brief", "PATCH", {
        id: brief.id,
        action: "submit",
      });
      onSubmitted(d.messages);
    } catch (e) {
      setError(e instanceof Error ? e.message : "다시 시도해 주세요.");
    }
    setBusy("");
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={[s.wrap, { paddingTop: inset.top }]}
    >
      <View style={s.head}>
        <Text style={s.title}>홍보물 만들어 보기</Text>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="닫기"
          hitSlop={12}
        >
          <Text style={s.close}>닫기</Text>
        </Pressable>
      </View>
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
      >
        {!brief && !error ? (
          <ActivityIndicator color={C.brand700} style={{ marginTop: 40 }} />
        ) : null}
        {brief?.from ? <Text style={s.small}>홍보 달력 제안 · {brief.from}</Text> : null}
        {brief?.talk.map((l, i) => {
          const mine = l.who === "owner";
          return (
            <View
              key={i}
              style={[
                s.bubble,
                mine
                  ? { alignSelf: "flex-end", backgroundColor: C.brand50 }
                  : { alignSelf: "flex-start", backgroundColor: C.subtle },
              ]}
            >
              {!mine && <Text style={s.who}>PROMO 매니저</Text>}
              <Text style={s.body}>{l.text}</Text>
            </View>
          );
        })}
        {busy === "send" && (
          <View style={[s.bubble, { alignSelf: "flex-start", backgroundColor: C.subtle }]}>
            <Text style={s.small}>…</Text>
          </View>
        )}
        {brief?.photos?.length && !DEMO ? (
          <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
            {brief.photos.map((p) => (
              <SentPhoto key={p} token={token} id={p} />
            ))}
          </ScrollView>
        ) : null}
        {brief?.summary && busy !== "send" ? (
          <View style={s.card}>
            <Text style={s.cardTitle}>정리본</Text>
            {summaryLines(brief.summary).map(([k, v]) => (
              <View key={k} style={{ gap: 2 }}>
                <Text style={s.small}>{k}</Text>
                <Text style={k === "제목" ? s.bold : s.body}>{v}</Text>
              </View>
            ))}
            <Btn
              label="이대로 맡기기"
              onPress={submit}
              busy={busy === "submit"}
              style={{ flexGrow: 0, marginTop: 8 }}
            />
          </View>
        ) : null}
        {error ? <Text style={s.error}>{error}</Text> : null}
      </ScrollView>
      <View style={[s.compose, { paddingBottom: 8 + inset.bottom }]}>
        <Btn
          label="사진"
          kind="line"
          onPress={() => void sendPhoto()}
          disabled={!brief || !!busy}
          busy={busy === "photo"}
          style={{ flexGrow: 0, paddingHorizontal: 12 }}
        />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={brief?.summary ? "고칠 곳" : "편하게 말씀해 주세요"}
          placeholderTextColor={C.muted}
          multiline
          maxLength={500}
          accessibilityLabel="메시지"
          style={s.input}
        />
        <Btn
          label="보내기"
          onPress={send}
          disabled={!text.trim() || !brief || !!busy}
          style={{ flexGrow: 0 }}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: C.white,
    zIndex: 10,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.lineSoft,
  },
  title: { fontSize: 18, fontWeight: "700", color: C.ink },
  close: { fontSize: 15, fontWeight: "600", color: C.muted },
  small: { fontSize: 13, color: C.muted },
  body: { fontSize: 15, lineHeight: 22, color: C.ink },
  bold: { fontSize: 16, fontWeight: "700", color: C.ink },
  who: { fontSize: 12, fontWeight: "600", color: C.muted, marginBottom: 4 },
  bubble: { maxWidth: "82%", borderRadius: R.card, paddingHorizontal: 16, paddingVertical: 12 },
  card: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: R.card,
    padding: 16,
    gap: 10,
    backgroundColor: C.white,
  },
  cardTitle: { fontSize: 16, fontWeight: "800", color: C.ink },
  compose: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: C.lineSoft,
    paddingHorizontal: 12,
    paddingTop: 8,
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
  error: { color: C.danger, fontSize: 14 },
});
