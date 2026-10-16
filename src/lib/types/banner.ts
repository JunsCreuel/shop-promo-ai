import { z } from "zod";

/**
 * 배너 종류와 크기 id. 자세한 크기(px)·글 칸은 src/lib/banner/spec.ts.
 * (가게 데이터의 events[].conditionsShort 에서도 크기 id 를 써서 여기 둔다.)
 */
export const BANNER_TYPES = ["event", "menuBoard", "notice"] as const;
export const bannerTypeSchema = z.enum(BANNER_TYPES);
/** event = 이벤트 배너, menuBoard = 메뉴·가격표, notice = 공지(휴무·영업시간 변경) */
export type BannerType = z.infer<typeof bannerTypeSchema>;

export const BANNER_SIZES = ["square", "portrait", "story"] as const;
export const bannerSizeSchema = z.enum(BANNER_SIZES);
/** square 1080x1080, portrait 1080x1350, story 1080x1920 */
export type BannerSize = z.infer<typeof bannerSizeSchema>;

/** 공지 배너·공지 게시물의 입력 (원장님이 확정한 공지). 날짜는 템플릿이 따로 표시한다. */
export const noticeInputSchema = z.object({
  /** 예: "휴무", "영업시간 변경", "기타" */
  kind: z.string().min(1),
  /** 공지 내용 원문 */
  text: z.string().min(1),
  startDate: z.string().nullable().default(null),
  endDate: z.string().nullable().default(null),
});
export type NoticeInput = z.infer<typeof noticeInputSchema>;
