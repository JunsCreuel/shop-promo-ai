import type { ComponentProps } from "react";

/** 공용 부품이 부르는 next/link 자리 (프로그램에는 주소 이동이 없다) */
export default function Link(props: ComponentProps<"a">) {
  return <a {...props} />;
}
