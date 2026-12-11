import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { oidcFederationProvider } from "@anthropic-ai/sdk/lib/credentials/oidc-federation";
import { claudeAuthMode } from "@/lib/env";

/**
 * Claude API 연결을 만드는 한 곳 (2026-11-19).
 *
 * 2026-11-19 실제 사이트의 API 키가 만료돼 Claude 를 쓰는 기능(분석·카드뉴스·블로그·수정·검수·글자 검사)이 모두 401 로 멈춤 →
 * 사용자 결정 "그냥 바로 페더레이션하자": 고정 키 대신 Workload Identity Federation.
 * 서버(Firebase App Hosting = Cloud Run)가 붙어 있는 구글 서비스 계정의 신원 토큰을 메타데이터 서버에서 받아
 * Claude 의 짧은 접근 토큰으로 바꿔 쓴다. 저장해 둔 키가 없어 만료·유출 걱정이 없다.
 * 공식 문서: https://platform.claude.com/docs/en/manage-claude/wif-providers/gcp (Node 예시를 그대로 따름).
 *
 * 콘솔 환경 변수 (값은 저장소에 적지 않는다):
 *   ANTHROPIC_FEDERATION_RULE_ID (fdrl_…) · ANTHROPIC_ORGANIZATION_ID (UUID) — 둘 다 있으면 페더레이션
 *   ANTHROPIC_SERVICE_ACCOUNT_ID (svac_…) · ANTHROPIC_WORKSPACE_ID (wrkspc_…) — 선택
 * 둘이 없으면 예전처럼 ANTHROPIC_API_KEY. 페더레이션일 때는 남아 있는 키를 쓰지 않는다
 * (SDK 는 apiKey 가 있으면 그쪽을 먼저 쓰므로 apiKey·authToken 을 null 로 막음).
 * 토큰 캐시·만료 전 새로 받기는 SDK(TokenCache)가 한다.
 */

/** 구글 신원 토큰 (Cloud Run 메타데이터 서버, 대상 = Claude API, format=full 이어야 email 이 들어감) */
const METADATA_URL =
  "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?audience=https://api.anthropic.com&format=full";

async function googleIdentityToken(): Promise<string> {
  const res = await fetch(METADATA_URL, {
    headers: { "Metadata-Flavor": "Google" },
    signal: AbortSignal.timeout(5_000),
  });
  if (!res.ok) throw new Error(`google identity token ${res.status}`);
  return (await res.text()).trim();
}

const opt = (v: string | undefined) => v?.trim() || undefined;

export function newClaudeClient(o: { timeout: number; maxRetries?: number }): Anthropic {
  const maxRetries = o.maxRetries ?? 2;
  if (claudeAuthMode() === "federation") {
    return new Anthropic({
      apiKey: null,
      authToken: null,
      credentials: oidcFederationProvider({
        identityTokenProvider: googleIdentityToken,
        federationRuleId: (process.env.ANTHROPIC_FEDERATION_RULE_ID ?? "").trim(),
        organizationId: (process.env.ANTHROPIC_ORGANIZATION_ID ?? "").trim(),
        serviceAccountId: opt(process.env.ANTHROPIC_SERVICE_ACCOUNT_ID),
        workspaceId: opt(process.env.ANTHROPIC_WORKSPACE_ID),
        baseURL: "https://api.anthropic.com",
        fetch,
      }),
      maxRetries,
      timeout: o.timeout,
    });
  }
  return new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY?.trim(),
    maxRetries,
    timeout: o.timeout,
  });
}
