/**
 * Bare interne stier er lov som videresending (hindrer åpen omdirigering).
 * «/\evil.com» tolkes som «//evil.com» av nettlesere, så backslash og kontrolltegn avvises også.
 */
export function safeNext(value: unknown, fallback = "/"): string {
  return typeof value === "string" && /^\/(?![/\\])[^\\\s]*$/.test(value)
    ? value
    : fallback;
}
