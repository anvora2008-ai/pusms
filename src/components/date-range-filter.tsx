import { Button } from "@/components/ui/button";
import { CalendarDays } from "lucide-react";
import { Field, inputClass } from "@/components/ui/composite";
import type { DatePreset } from "@/lib/date-range";
import type { DateRange } from "@/types";

export function DateRangeFilter({ preset, onPresetChange, range, onRangeChange }: {
  preset: DatePreset;
  onPresetChange: (preset: DatePreset) => void;
  range: DateRange;
  onRangeChange: (range: DateRange) => void;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-soft lg:flex-row lg:items-end">
      <div className="flex flex-1 items-center gap-2"><CalendarDays className="h-5 w-5 shrink-0 text-primary" /><div><p className="text-sm font-semibold">Analysis period</p><p className="text-xs text-muted-foreground">Every total and chart uses this date range.</p></div></div>
      <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">{(["today", "week", "month", "year", "all", "custom"] as DatePreset[]).map((item) => <Button variant="ghost" size="sm" key={item} onClick={() => onPresetChange(item)} className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${preset === item ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>{item === "week" ? "This week" : item === "month" ? "This month" : item === "year" ? "This year" : item === "all" ? "All time" : item}</Button>)}</div>
      {preset === "custom" && <div className="grid grid-cols-2 gap-2"><Field label="From"><input type="date" className={inputClass} value={range.from} max={range.to || undefined} onChange={(event) => onRangeChange({ ...range, from: event.target.value })} /></Field><Field label="To"><input type="date" className={inputClass} value={range.to} min={range.from || undefined} onChange={(event) => onRangeChange({ ...range, to: event.target.value })} /></Field></div>}
    </div>
  );
}
