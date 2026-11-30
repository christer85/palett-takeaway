"use client";

import { ALLERGENS } from "@/lib/allergens";
import { cn } from "@/components/ui/cn";

/** Velg allergener som små brikker. `tone` styrer fargen på valgte brikker. */
export function AllergenChips({
  value,
  onChange,
  disabled,
  tone = "crit",
  exclude = [],
  size = "md",
}: {
  value: string[];
  onChange: (v: string[]) => void;
  disabled?: boolean;
  tone?: "crit" | "warn";
  exclude?: string[];
  size?: "sm" | "md";
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {ALLERGENS.filter((a) => !exclude.includes(a.code)).map((a) => {
        const on = value.includes(a.code);
        return (
          <label
            key={a.code}
            title={a.label}
            className={cn(
              "inline-flex cursor-pointer items-center rounded-lg border transition-colors",
              size === "sm" ? "h-7 px-2 text-[12px]" : "h-8 px-2.5 text-[13px]",
              on
                ? tone === "crit"
                  ? "border-crit-fg/40 bg-crit-bg font-medium text-crit-fg"
                  : "border-warn-fg/40 bg-warn-bg font-medium text-warn-fg"
                : "border-line bg-card text-muted hover:text-ink",
              disabled && "cursor-not-allowed opacity-60",
            )}
          >
            <input
              type="checkbox"
              className="sr-only"
              checked={on}
              disabled={disabled}
              onChange={(e) =>
                onChange(
                  e.target.checked
                    ? [...value, a.code]
                    : value.filter((x) => x !== a.code),
                )
              }
            />
            {a.short}
          </label>
        );
      })}
    </div>
  );
}
