import Badge, { type BadgeVariant } from "./Badge";

export interface StatusBadgeProps {
  status: string;
  map: Record<string, BadgeVariant>;
  fallback?: BadgeVariant;
  className?: string;
}

export default function StatusBadge({ status, map, fallback = "neutral", className }: StatusBadgeProps) {
  return <Badge variant={map[status] ?? fallback} className={className}>{status}</Badge>;
}
