import React from "react";
import type { AuditProgress } from "../lib/audit-logic";
import { cn } from "../lib/utils";
import { t } from "../../../lib/i18n";

interface ProgressBarSegmentedProps {
  progress: AuditProgress;
  showLegend?: boolean;
  className?: string;
}

export function ProgressBarSegmented({
  progress,
  showLegend = true,
  className,
}: ProgressBarSegmentedProps) {
  const total = progress.total || 1;
  const approvedPct = (progress.approved / total) * 100;
  const failedPct = (progress.completedFailed / total) * 100;
  const remarkPct = (progress.completedRemark / total) * 100;
  const naPct = (progress.notApplicable / total) * 100;

  return (
    <div className={cn("space-y-2", className)}>
      <div
        className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={progress.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={t("Progress: :percent%").replace(":percent", String(progress.percent))}
      >
        {approvedPct > 0 && (
          <div
            className="h-full ce-bar-ok transition-all duration-300"
            style={{ width: `${approvedPct}%` }}
          />
        )}
        {failedPct > 0 && (
          <div
            className="h-full ce-bar-deviation transition-all duration-300"
            style={{ width: `${failedPct}%` }}
          />
        )}
        {naPct > 0 && (
          <div
            className="h-full ce-bar-na transition-all duration-300"
            style={{ width: `${naPct}%` }}
          />
        )}
        {remarkPct > 0 && (
          <div
            className="h-full ce-bar-partial transition-all duration-300"
            style={{ width: `${remarkPct}%` }}
          />
        )}
      </div>

      {showLegend && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 font-medium ce-tone-ok ce-num">
              {progress.approved}
            </span>
            {t("Approved")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 font-medium ce-tone-deviation ce-num">
              {progress.failed}
            </span>
            {t("Nonconformity")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 font-medium ce-tone-partial ce-num">
              {progress.remark}
            </span>
            {t("Observation")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 font-medium ce-tone-na ce-num">
              {progress.notApplicable}
            </span>
            {t("Not applicable")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-muted px-1.5 font-medium text-muted-foreground ce-num">
              {progress.unanswered}
            </span>
            {t("Not assessed")}
          </span>
        </div>
      )}
    </div>
  );
}
