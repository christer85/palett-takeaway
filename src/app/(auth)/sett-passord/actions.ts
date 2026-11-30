"use server";

import { createClient } from "@/lib/supabase/server";
import { passwordProblem } from "@/lib/password";

export type PasswordResult = { ok: boolean; message?: string };

export async function setPassword(
  password: string,
  repeat: string,
): Promise<PasswordResult> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user)
    return {
      ok: false,
      message: "Du er ikke logget inn. Logg inn med kode på e-post først.",
    };
  if (password !== repeat)
    return { ok: false, message: "Passordene er ikke like." };
  const problem = passwordProblem(password, user.email);
  if (problem) return { ok: false, message: problem };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    const code = (error as { code?: string }).code ?? "";
    const m = error.message.toLowerCase();
    if (code === "same_password" || m.includes("different from the old"))
      return {
        ok: false,
        message: "Det nye passordet må være forskjellig fra det gamle.",
      };
    if (
      code === "weak_password" ||
      m.includes("weak") ||
      m.includes("characters")
    )
      return {
        ok: false,
        message:
          "Passordet er for svakt. Bruk minst 8 tegn med både bokstaver og tall.",
      };
    if (code === "reauthentication_needed" || m.includes("reauthentic"))
      return {
        ok: false,
        message:
          "Av sikkerhetshensyn må du logge ut og inn igjen med kode på e-post før du bytter passord.",
      };
    if (error.status === 429)
      return {
        ok: false,
        message: "For mange forsøk. Vent litt før du prøver igjen.",
      };
    return {
      ok: false,
      message: "Kunne ikke lagre passordet. Prøv igjen om litt.",
    };
  }
  return { ok: true, message: "Passordet er lagret." };
}
