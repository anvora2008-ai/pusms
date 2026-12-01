import type { DateRange } from "@/types";

export type DatePreset = "today" | "week" | "month" | "year" | "all" | "custom";

function localISO(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function rangeForPreset(preset: DatePreset, custom?: DateRange): DateRange {
  const now = new Date();
  const today = localISO(now);
  if (preset === "today") return { from: today, to: today };
  if (preset === "week") {
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    return { from: localISO(monday), to: today };
  }
  if (preset === "month") return { from: `${today.slice(0, 8)}01`, to: today };
  if (preset === "year") return { from: `${now.getFullYear()}-01-01`, to: today };
  if (preset === "custom") return custom ?? { from: "", to: "" };
  return { from: "", to: "" };
}
