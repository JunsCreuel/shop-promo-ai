"use client";

import { useState } from "react";
import { Button, type ButtonSize, type ButtonVariant } from "./Button";
import { Icon } from "./Icon";

/** 글자를 복사하는 버튼. 예: 가게 주소, 인스타그램 캡션 */
export function CopyButton({
  text,
  label = "복사",
  copiedLabel = "복사했어요",
  variant = "secondary",
  size = "sm",
  className,
}: {
  text: string;
  label?: string;
  copiedLabel?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // 오래된 브라우저: 숨긴 입력 칸으로 복사
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Button variant={variant} size={size} onClick={copy} className={className}>
      <Icon name={copied ? "check" : "copy"} className="h-4 w-4" />
      {copied ? copiedLabel : label}
    </Button>
  );
}
