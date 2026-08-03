import type { BadgeVariant } from "../components/ui/Badge";

export const workOrderStatus: Record<string, BadgeVariant> = {
  DRAFT: "neutral",
  RELEASED: "info",
  IN_PROGRESS: "primary",
  COMPLETED: "success",
  ON_HOLD: "warning",
  CANCELLED: "danger",
};

export const priorityStatus: Record<string, BadgeVariant> = {
  URGENT: "danger",
  HIGH: "warning",
  NORMAL: "info",
  LOW: "neutral",
};

export const assetStatus: Record<string, BadgeVariant> = {
  ACTIVE: "success",
  INACTIVE: "neutral",
  UNDER_MAINTENANCE: "warning",
  RETIRED: "danger",
};

export const toolStatus: Record<string, BadgeVariant> = {
  AVAILABLE: "success",
  IN_USE: "primary",
  DAMAGED: "danger",
  RETIRED: "neutral",
};

export const attendanceStatus: Record<string, BadgeVariant> = {
  PRESENT: "success",
  LATE: "warning",
  ABSENT: "danger",
  HALF_DAY: "info",
};

export const lotStatus: Record<string, BadgeVariant> = {
  RECEIVED: "info",
  INSPECTION: "warning",
  APPROVED: "success",
  REJECTED: "danger",
};

export const ncStatus: Record<string, BadgeVariant> = {
  OPEN: "danger",
  UNDER_REVIEW: "warning",
  CORRECTIVE_ACTION_ASSIGNED: "primary",
  CLOSED: "success",
};

export const severityStatus: Record<string, BadgeVariant> = {
  Critical: "danger",
  Major: "warning",
  Minor: "info",
};

export const stepStatus: Record<string, BadgeVariant> = {
  PENDING: "neutral",
  IN_PROGRESS: "primary",
  COMPLETED: "success",
  SKIPPED: "neutral",
};

export const actionStatus: Record<string, BadgeVariant> = {
  OPEN: "danger",
  IN_PROGRESS: "primary",
  DONE: "success",
  CLOSED: "success",
  COMPLETED: "success",
  PENDING: "neutral",
};

export function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
