"use client";

import { useState } from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { PASSWORD_RULES } from "@/lib/password";

const field =
  "h-11 w-full rounded-xl border border-line bg-card px-3 pr-11 text-[15px] text-ink outline-none placeholder:text-muted/60 focus:ring-2 focus:ring-ring";

/** Nytt passord + gjenta, med synlige krav. */
export function PasswordFields({
  password,
  repeat,
  onPassword,
  onRepeat,
  disabled,
}: {
  password: string;
  repeat: string;
  onPassword: (v: string) => void;
  onRepeat: (v: string) => void;
  disabled?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="space-y-3">
      <div>
        <label
          htmlFor="new-password"
          className="mb-1.5 block text-sm font-medium text-ink"
        >
          Nytt passord
        </label>
        <div className="relative">
          <input
            id="new-password"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            value={password}
            onChange={(e) => onPassword(e.target.value)}
            disabled={disabled}
            className={field}
          />
          <button
            type="button"
            onClick={() => setShow(!show)}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1.5 text-muted hover:text-ink"
            aria-label={show ? "Skjul passord" : "Vis passord"}
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        <ul className="mt-2 space-y-0.5">
          {PASSWORD_RULES.map((r) => {
            const ok = r.test(password);
            return (
              <li
                key={r.key}
                className={cn(
                  "flex items-center gap-1.5 text-[13px]",
                  ok ? "text-ok-fg" : "text-muted",
                )}
              >
                <Check className={cn("size-3.5", !ok && "opacity-30")} />
                {r.label}
              </li>
            );
          })}
        </ul>
      </div>
      <div>
        <label
          htmlFor="repeat-password"
          className="mb-1.5 block text-sm font-medium text-ink"
        >
          Gjenta passordet
        </label>
        <input
          id="repeat-password"
          type={show ? "text" : "password"}
          autoComplete="new-password"
          value={repeat}
          onChange={(e) => onRepeat(e.target.value)}
          disabled={disabled}
          className={field}
        />
        {repeat && repeat !== password && (
          <p className="mt-1.5 text-[13px] text-crit-fg">
            Passordene er ikke like.
          </p>
        )}
      </div>
    </div>
  );
}
