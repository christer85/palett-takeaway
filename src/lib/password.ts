// Passordkrav (samme som i Supabase: Authentication → Providers → Email)
export const PASSWORD_MIN = 8;

export const PASSWORD_RULES = [
  {
    key: "length",
    label: `Minst ${PASSWORD_MIN} tegn`,
    test: (p: string) => p.length >= PASSWORD_MIN,
  },
  {
    key: "letter",
    label: "Minst én bokstav",
    test: (p: string) => /\p{L}/u.test(p),
  },
  { key: "digit", label: "Minst ett tall", test: (p: string) => /\d/.test(p) },
] as const;

/** Returnerer feilmelding, eller null hvis passordet er godt nok. */
export function passwordProblem(
  password: string,
  email?: string | null,
): string | null {
  if (password.length > 72) return "Passordet kan ha maks 72 tegn.";
  for (const r of PASSWORD_RULES)
    if (!r.test(password)) return `Passordet må ha ${r.label.toLowerCase()}.`;
  const local = email?.split("@")[0]?.toLowerCase();
  if (local && local.length >= 4 && password.toLowerCase().includes(local))
    return "Passordet kan ikke inneholde e-postadressen din.";
  if (
    /^(.)\1+$/.test(password) ||
    /^(12345678|passord1|password1|qwerty12)/i.test(password)
  )
    return "Velg et mindre vanlig passord.";
  return null;
}
