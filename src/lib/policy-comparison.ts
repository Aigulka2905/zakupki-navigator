export interface PolicyCheck {
  id: string;
  clause?: string;
  rule: string;
  quote: string;
  status: "violation" | "no_contradiction" | "not_applicable" | "insufficient_data" | "needs_review";
  reason: string;
  documentQuote?: string;
  file?: string;
}

export const POLICY_CHECK_LABELS: Record<PolicyCheck["status"], string> = {
  violation: "противоречие",
  no_contradiction: "противоречий не найдено",
  not_applicable: "условие не наступило",
  insufficient_data: "недостаточно данных",
  needs_review: "ручная сверка",
};
export const policyNeedsReview = (c: PolicyCheck) => ["insufficient_data", "needs_review"].includes(c.status);

export function policyComparisonHtml(checks: PolicyCheck[] | undefined, esc: (s: unknown) => string): string {
  if (!checks?.length) return "";
  return `<h2>Сверка с Положением</h2>${checks.map((c) => `<p><b>${esc(c.clause || c.id)}: ${esc(c.rule)}</b><br>${esc(POLICY_CHECK_LABELS[c.status])}: ${esc(c.reason)}${c.documentQuote ? `<br>Документ: «${esc(c.documentQuote)}»` : ""}<br>Положение: «${esc(c.quote)}»</p>`).join("")}`;
}
