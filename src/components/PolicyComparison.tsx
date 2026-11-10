import { POLICY_CHECK_LABELS, policyNeedsReview, type PolicyCheck } from "@/lib/policy-comparison";

export function PolicyComparison({ checks }: { checks?: PolicyCheck[] }) {
  if (!checks?.length) return null;
  const manual = checks.filter(policyNeedsReview).length;
  return (
    <details className="rounded-lg border border-border" open={manual > 0}>
      <summary className="cursor-pointer px-3 py-2 text-sm font-medium">
        Сверка с Положением: правил {checks.length}, требуют ручной проверки {manual}
      </summary>
      <div className="divide-y border-t">
        {checks.map((c) => (
          <div key={c.id} className="space-y-1 px-3 py-2 text-xs">
            <p className="font-medium">{c.clause ? `Пункт ${c.clause}` : c.id}: {c.rule}</p>
            <p className={policyNeedsReview(c) ? "text-amber-800 dark:text-amber-300" : "text-muted-foreground"}>
              {POLICY_CHECK_LABELS[c.status]} — {c.reason}
            </p>
            {c.documentQuote && <p>В документе{c.file ? ` «${c.file}»` : ""}: «{c.documentQuote}»</p>}
            <p className="italic text-muted-foreground">Положение: «{c.quote}»</p>
          </div>
        ))}
      </div>
      <p className="border-t px-3 py-2 text-xs text-muted-foreground">
        Сверка охватывает извлечённые правила. Отсутствие замечаний не подтверждает соответствие всему Положению.
      </p>
    </details>
  );
}
