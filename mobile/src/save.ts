import { Platform } from "react-native";
import { Directory, File, Paths } from "expo-file-system";
import * as MediaLibrary from "expo-media-library";
import { proofUrl } from "./api";

/** 확정한 시안을 휴대폰 사진첩에 저장 (웹 미리 보기에서는 새 창으로 받기) */
export async function saveProof(token: string, id: string): Promise<string> {
  if (Platform.OS === "web") {
    globalThis.open?.(proofUrl(id, true), "_blank");
    return "다운로드를 시작했어요.";
  }
  const perm = await MediaLibrary.requestPermissionsAsync(true);
  if (!perm.granted) return "사진 저장을 허용해 주세요. (설정 > PROMO > 사진)";
  const file: File = await File.downloadFileAsync(proofUrl(id, true), new Directory(Paths.cache), {
    headers: { authorization: `Bearer ${token}` },
    idempotent: true,
  });
  await MediaLibrary.Asset.create(file.uri);
  return "사진첩에 저장했어요.";
}
