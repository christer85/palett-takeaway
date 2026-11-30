import { cn } from "./cn";

/** Palett-merket: den grønne prikken fra logoen. Brukes der det er lite plass. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} role="img" aria-label="Palett">
      <circle cx="16" cy="16" r="13" fill="#36C17B" />
    </svg>
  );
}

/**
 * Palett-logoen (ordmerke). tone «light» = hvit tekst til mørk bakgrunn, «dark» = svart tekst,
 * «auto» = svart i lys modus og hvit i mørk modus.
 */
export function Wordmark({ className, tone = "auto" }: { className?: string; tone?: "light" | "dark" | "auto" }) {
  const img = (src: string, extra?: string) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="Palett" width={640} height={353} className={cn("h-7 w-auto select-none", className, extra)} draggable={false} />
  );
  if (tone === "light") return img("/brand/palett-logo-white.png");
  if (tone === "dark") return img("/brand/palett-logo.png");
  return (
    <>
      {img("/brand/palett-logo.png", "dark:hidden")}
      {img("/brand/palett-logo-white.png", "hidden dark:block")}
    </>
  );
}
