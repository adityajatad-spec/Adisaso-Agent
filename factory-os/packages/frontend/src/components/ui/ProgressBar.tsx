import { cn } from "../../lib/cn";

export type ProgressColor = "indigo" | "emerald" | "amber" | "red" | "sky";

const colorClasses: Record<ProgressColor, string> = {
  indigo: "bg-indigo-600",
  emerald: "bg-emerald-600",
  amber: "bg-amber-500",
  red: "bg-red-600",
  sky: "bg-sky-500",
};

const sizeClasses = {
  sm: "h-1.5",
  md: "h-2.5",
  lg: "h-4",
};

export interface ProgressBarProps {
  value: number;
  size?: "sm" | "md" | "lg";
  color?: ProgressColor;
  animated?: boolean;
  label?: string;
  showValue?: boolean;
  className?: string;
}

export default function ProgressBar({
  value,
  size = "md",
  color = "indigo",
  animated = false,
  label,
  showValue = false,
  className,
}: ProgressBarProps) {
  const pct = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  return (
    <div className={className}>
      {(label || showValue) && (
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
          {label && <span className="truncate text-slate-500">{label}</span>}
          {showValue && <span className="shrink-0 font-semibold text-slate-700">{Math.round(pct)}%</span>}
        </div>
      )}
      <div className={cn("w-full overflow-hidden rounded-full bg-slate-200", sizeClasses[size])}>
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500",
            colorClasses[color],
            animated && "progress-stripes",
          )}
          style={{ width: `${pct}%` }}
          role="progressbar"
          aria-valuenow={Math.round(pct)}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>
    </div>
  );
}
