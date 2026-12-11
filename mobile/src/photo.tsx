import { Image, Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { ApiError, BASE } from "./api";
import { R } from "./theme";

/**
 * 사진 한 장 고르고 보내기. 휴대폰의 사진 고르기 창으로 사장님이 고른 사진만 받는다 (사진첩 읽기 권한 없음).
 * brief = 정리 중인 "홍보물 만들어 보기" 주문서에 붙임, 없으면 대화에 사진 말풍선. 고르지 않으면 null
 */
export async function pickAndSend<T>(token: string, brief?: string): Promise<T | null> {
  const got = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 0.85,
    allowsMultipleSelection: false,
  });
  const a = got.canceled ? null : got.assets[0];
  if (!a) return null;
  const form = new FormData();
  const type = a.mimeType ?? "image/jpeg";
  const name = a.fileName ?? `photo.${type === "image/png" ? "png" : "jpg"}`;
  if (Platform.OS === "web") form.append("file", await fetch(a.uri).then((r) => r.blob()), name);
  // React Native 의 FormData 는 { uri, name, type } 로 파일을 받는다
  else form.append("file", { uri: a.uri, name, type } as unknown as Blob);
  if (brief) form.append("brief", brief);
  const res = await fetch(`${BASE}/api/app/photos`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
    body: form,
  }).catch(() => null);
  if (!res) throw new ApiError("인터넷 연결을 확인해 주세요.", 0);
  const data = (await res.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!res.ok || !data)
    throw new ApiError(data?.message ?? "잠시 뒤 다시 시도해 주세요.", res.status);
  return data;
}

/** 사장님이 보낸 사진 (그 가게 기기 열쇠로 받음) */
export function SentPhoto({ token, id }: { token: string; id: string }) {
  return (
    <Image
      source={{
        uri: `${BASE}/api/app/photos/${id}`,
        headers: { authorization: `Bearer ${token}` },
      }}
      style={{ width: 180, height: 180, borderRadius: R.btn }}
      resizeMode="cover"
      accessibilityLabel="보낸 사진"
    />
  );
}
