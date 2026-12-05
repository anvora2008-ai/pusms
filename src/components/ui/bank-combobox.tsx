import { useEffect, useId, useState } from "react";
import { Check, ChevronDown, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/composite";
import { mergeBankNames, searchBankNames } from "@/lib/banks";

export function BankCombobox({ label, value, onChange, customBanks = [] }: {
  label: string; value: string; onChange: (value: string) => void; customBanks?: string[];
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const matches = searchBankNames(query, [...customBanks, value]);
  const trimmed = query.trim();
  const canAdd = trimmed.length > 0 && !mergeBankNames([...customBanks, value]).some((name) => name.toLowerCase() === trimmed.toLowerCase());
  const options = [...matches, ...(canAdd ? [trimmed] : [])];
  useEffect(() => {
    if (open) document.getElementById(`${id}-option-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, open, query, id]);
  function choose(name: string) { onChange(name); setOpen(false); setQuery(""); }
  return <div className="relative min-w-0" onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) { setOpen(false); setQuery(""); }
  }}>
    <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label} <span className="font-normal text-muted-foreground">(optional)</span></label>
    <div className="relative">
      <input id={id} title={value || label} role="combobox" aria-label={label} aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-activedescendant={open && options[active] ? `${id}-option-${active}` : undefined}
        className={`${inputClass} pr-16`} placeholder="Select or search bank" value={open ? query : value}
        onFocus={() => { setOpen(true); setQuery(""); setActive(0); }}
        onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(0); }}
        onKeyDown={(event) => {
          if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setOpen(false); }
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault(); setOpen(true);
            setActive((current) => Math.max(0, Math.min(options.length - 1, current + (event.key === "ArrowDown" ? 1 : -1))));
          }
          if (event.key === "Enter" && open) { event.preventDefault(); const option = options[active]; if (option) choose(option); }
        }} />
      <div className="absolute inset-y-0 right-1 flex items-center">
        {value && <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title={`Clear ${label}`} aria-label={`Clear ${label}`} onClick={() => choose("")}><X /></Button>}
        <ChevronDown className="mx-1 h-4 w-4 text-muted-foreground" />
      </div>
    </div>
    {open && <div id={`${id}-list`} role="listbox" aria-label={`${label} options`} className="absolute z-50 mt-1 max-h-52 w-full overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md">
      {options.map((name, index) => <Button id={`${id}-option-${index}`} type="button" role="option" aria-selected={value === name} key={name}
        variant="ghost" onMouseDown={(event) => event.preventDefault()} onClick={() => choose(name)}
        className={`h-auto min-h-9 w-full justify-start whitespace-normal px-2 py-2 text-left text-xs ${active === index ? "bg-accent text-accent-foreground" : ""}`}>
        {canAdd && index === options.length - 1 ? <Plus /> : value === name ? <Check /> : null}
        <span className="min-w-0 break-words">{canAdd && index === options.length - 1 ? `Add “${name}”` : name}</span>
      </Button>)}
    </div>}
  </div>;
}