import { cn } from "@/components/ui/cn";

export const inputClass =
  "h-10 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink outline-none transition-shadow placeholder:text-muted/60 focus:ring-2 focus:ring-ring disabled:bg-card-muted disabled:text-muted aria-[invalid=true]:border-crit-fg";

export function Field({
  label,
  name,
  error,
  hint,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; name: string; error?: string; hint?: string }) {
  const id = `f-${name}`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={id}
        name={name}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
        className={cn(inputClass)}
        {...props}
      />
      {error ? (
        <p id={`${id}-err`} className="mt-1 text-[13px] text-crit-fg">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 text-[13px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function FormMessage({ ok, message }: { ok: boolean | null; message?: string }) {
  if (ok === null || !message) return null;
  return (
    <p role="status" className={cn("text-sm", ok ? "text-ok-fg" : "text-crit-fg")}>
      {message}
    </p>
  );
}
