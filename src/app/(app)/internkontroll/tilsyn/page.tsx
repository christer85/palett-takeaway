import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getIkContext, userNames } from "@/lib/data/ik";
import { getStore } from "@/lib/data/store";
import { addDays, formatOrgNumber, osloDateString } from "@/lib/format";
import { toUtc } from "@/lib/period";
import { CATEGORY, HANDBOOK_CATEGORY, RISK, SEVERITY, STATUS, deviationNo, ikDate, ikDateTime, type IkCategory } from "@/lib/ik";
import { ALLERGENS, type AllergenCode } from "@/lib/allergens";
import { PrintButton } from "@/components/ik/PrintButton";
import { ReportFilter } from "./ReportFilter";

export const metadata = { title: "Tilsynsrapport" };

type SP = Promise<Record<string, string | string[] | undefined>>;
type Kind = "alle" | "mattilsynet" | "arbeidstilsynet";

const s = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const t = (v: number | null | undefined) => (v === null || v === undefined ? "–" : String(Number(v)).replace(".", ","));
const timeOf = (iso: string) => new Intl.DateTimeFormat("nb-NO", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Europe/Oslo" }).format(new Date(iso));

export default async function InspectionReport({ searchParams }: { searchParams: SP }) {
  const ctx = await getIkContext();
  if (!ctx.isManager) notFound();
  const sp = await searchParams;
  const today = osloDateString();
  const kind: Kind = s(sp.type) === "mattilsynet" || s(sp.type) === "arbeidstilsynet" ? (s(sp.type) as Kind) : "alle";
  const from = isDate(s(sp.fra)) ? s(sp.fra) : addDays(today, -89);
  const to = isDate(s(sp.til)) && s(sp.til) >= from ? s(sp.til) : today;
  const fromTs = toUtc(from), toTs = toUtc(addDays(to, 1));
  const food = kind !== "arbeidstilsynet";
  const work = kind !== "mattilsynet";
  const cats: IkCategory[] = kind === "mattilsynet" ? ["mattrygghet"] : kind === "arbeidstilsynet" ? ["hms", "miljo"] : ["hms", "mattrygghet", "miljo", "kunde"];
  const loc = ctx.locationId;
  const supabase = await createClient();

  const [store, settings, deviations, risks, books, versions, acks, access, certs, units, temps, receipts, lists, cleaning, occ, products] = await Promise.all([
    getStore(loc),
    supabase.from("ik_settings").select("hms_responsible_id, safety_rep_id, general_manager_id, food_safety_responsible_id").eq("location_id", loc).maybeSingle(),
    supabase.from("ik_deviations").select("id, year, number, title, category, severity, status, occurred_at, closed_at, closing_comment, immediate_action, cause, ik_deviation_actions (description, done_at, due_date, deleted_at)")
      .eq("location_id", loc).is("deleted_at", null).in("category", cats).gte("occurred_at", fromTs).lt("occurred_at", toTs).order("occurred_at"),
    supabase.from("ik_risk_assessments").select("id, title, area, category, reviewed_on, next_review_on, approved_at, ik_risk_items (hazard, probability, consequence, score, level, existing_measures, deleted_at, ik_risk_actions (description, done_at, due_date, deleted_at))")
      .eq("location_id", loc).is("deleted_at", null).in("category", cats).order("title"),
    supabase.from("ik_handbooks").select("id, title, category, current_version_id").eq("location_id", loc).is("deleted_at", null).order("title"),
    supabase.from("ik_handbook_versions").select("id, version_no, published_at, requires_ack").eq("location_id", loc).not("published_at", "is", null),
    supabase.from("ik_handbook_acks").select("version_id, user_id").eq("location_id", loc),
    supabase.from("user_access").select("user_id").eq("location_id", loc).not("user_id", "is", null),
    supabase.from("ik_certifications").select("employee_id, title, taken_on, expires_on").eq("location_id", loc).is("deleted_at", null).order("title"),
    food ? supabase.from("ik_cold_units").select("id, name, kind, min_c, max_c").eq("location_id", loc).is("deleted_at", null).order("sort_order") : Promise.resolve({ data: [] }),
    food ? supabase.from("ik_temperature_logs").select("unit_id, value_c, measured_at").eq("location_id", loc).is("deleted_at", null).gte("measured_at", fromTs).lt("measured_at", toTs).order("measured_at").limit(10000) : Promise.resolve({ data: [] }),
    food ? supabase.from("ik_goods_receipts").select("received_at, supplier, items, temperature_c, packaging_ok, dates_ok, labelling_ok, accepted, comment, performed_by").eq("location_id", loc).is("deleted_at", null).gte("received_at", fromTs).lt("received_at", toTs).order("received_at") : Promise.resolve({ data: [] }),
    food ? supabase.from("ik_cleaning_checklists").select("id, name, frequency, items").eq("location_id", loc).is("deleted_at", null).order("sort_order") : Promise.resolve({ data: [] }),
    food ? supabase.from("ik_cleaning_logs").select("checklist_id, done_at, items_done, completed_at").eq("location_id", loc).is("deleted_at", null).gte("done_at", fromTs).lt("done_at", toTs).order("done_at") : Promise.resolve({ data: [] }),
    supabase.from("ik_activity_occurrences").select("due_date, status, done_at, comment, ik_activities (title, category)").eq("location_id", loc).is("deleted_at", null).gte("due_date", from).lte("due_date", to).order("due_date"),
    food ? supabase.from("products").select("name, allergens, may_contain, categories (name)").eq("location_id", loc).eq("kind", "product").eq("is_active", true).order("name") : Promise.resolve({ data: [] }),
  ]);

  const emp = (id: string | null | undefined) => ctx.employees.find((e) => e.id === id)?.name ?? "Ikke satt";
  const userCount = new Set((access.data ?? []).map((a) => a.user_id)).size;
  const printedBy = (await userNames([ctx.userId]))[ctx.userId] ?? "";
  const riskFiles = (await supabase.from("ik_attachments").select("entity_id, file_name").eq("location_id", loc).eq("entity", "risiko").is("deleted_at", null)).data ?? [];
  const bookCats = kind === "mattilsynet" ? ["ikmat"] : kind === "arbeidstilsynet" ? ["hms", "personal", "annet"] : ["hms", "ikmat", "personal", "annet"];
  const occList = ((occ.data ?? []) as unknown as { due_date: string; status: string; done_at: string | null; comment: string | null; ik_activities: { title: string; category: IkCategory } | null }[])
    .filter((o) => o.ik_activities && cats.includes(o.ik_activities.category));
  const unitList = (units.data ?? []) as { id: string; name: string; kind: string; min_c: number; max_c: number }[];
  const tempList = (temps.data ?? []) as { unit_id: string; value_c: number; measured_at: string }[];
  const days = [...new Set(tempList.map((l) => osloDateString(new Date(l.measured_at))))].sort();
  // Skiller «ingen avvik» (kontroller er gjort) fra «ingen registreringer» (ingenting logget)
  const nTemps = tempList.length;
  const nReceipts = receipts.data?.length ?? 0;
  const nCleaning = cleaning.data?.length ?? 0;
  const nActivities = occList.filter((o) => o.done_at).length;
  const nControls = nTemps + nReceipts + nCleaning + nActivities;
  const controlsText = [nTemps && `${nTemps} temperaturmålinger`, nReceipts && `${nReceipts} varemottak`, nCleaning && `${nCleaning} renhold`, nActivities && `${nActivities} aktiviteter i årshjulet`].filter(Boolean).join(", ");
  const nothing = <p className="font-semibold">Ingen registreringer i perioden.</p>;

  const title = kind === "mattilsynet" ? "Internkontroll mattrygghet – rapport til Mattilsynet" : kind === "arbeidstilsynet" ? "Internkontroll HMS – rapport til Arbeidstilsynet" : "Internkontroll – samlet rapport";
  let n = 0;
  const sec = (label: React.ReactNode) => <h2 className="mt-8 mb-2 break-after-avoid border-b-2 border-black pb-1 text-lg font-bold">{++n}. {label}</h2>;
  const th = "border border-gray-400 bg-gray-100 px-2 py-1 text-left font-semibold";
  const td = "border border-gray-300 px-2 py-1 align-top";

  return (
    <div className="min-h-dvh bg-white p-6 text-[12px] text-black print:p-0">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 print:hidden">
          <ReportFilter kind={kind} from={from} to={to} />
          <div className="mt-3 flex items-center justify-end"><PrintButton /></div>
          <p className="mt-2 text-[12px] text-gray-500">Tips: Velg «Lagre som PDF» i utskriftsvinduet. Slå av «Topptekst og bunntekst» for et renere resultat.</p>
        </div>

        <header className="flex items-start justify-between gap-6 border-b-4 border-black pb-3">
          <div>
            <h1 className="text-2xl font-bold">{title}</h1>
            <p className="mt-1 text-sm">{store.settings.company_name || store.location.name}{store.settings.org_number && ` · org.nr. ${formatOrgNumber(store.settings.org_number)}`}</p>
            <p className="text-sm">{[store.location.name, store.location.street, [store.location.postal_code, store.location.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")}</p>
            <p className="mt-1 text-sm"><b>Periode:</b> {ikDate(from)} – {ikDate(to)} · <b>Utskrevet:</b> {ikDateTime(new Date().toISOString())}{printedBy && ` av ${printedBy}`}</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/palett-logo.png" alt="Palett" className="h-8" />
        </header>

        {sec(<>Roller og ansvar</>)}
        <table className="w-full border-collapse"><tbody>
          <tr><td className={th}>Daglig leder</td><td className={td}>{emp(settings.data?.general_manager_id)}</td>
            {work && <><td className={th}>Verneombud</td><td className={td}>{emp(settings.data?.safety_rep_id)}</td></>}</tr>
          <tr>{work && <><td className={th}>HMS-ansvarlig</td><td className={td}>{emp(settings.data?.hms_responsible_id)}</td></>}
            {food && <><td className={th}>Ansvarlig mattrygghet</td><td className={td}>{emp(settings.data?.food_safety_responsible_id)}</td></>}</tr>
        </tbody></table>

        {sec(<>Avvik i perioden ({deviations.data?.length ?? 0})</>)}
        {!deviations.data?.length ? (
          nControls > 0 ? (
            <p>Ingen avvik registrert. Det er gjort kontroller i perioden: {controlsText}.</p>
          ) : (
            <p className="font-semibold">Ingen registreringer i perioden. Det er ikke logget kontroller, så rapporten kan ikke vise at alt er i orden.</p>
          )
        ) : (
          <table className="w-full border-collapse">
            <thead><tr><th className={th}>Nr.</th><th className={th}>Dato</th><th className={th}>Kategori</th><th className={th}>Avvik</th><th className={th}>Alvor</th><th className={th}>Strakstiltak / årsak</th><th className={th}>Tiltak</th><th className={th}>Status</th></tr></thead>
            <tbody>
              {deviations.data.map((d) => (
                <tr key={d.id} className="break-inside-avoid">
                  <td className={td + " whitespace-nowrap"}>{deviationNo(d.year, d.number)}</td>
                  <td className={td + " whitespace-nowrap"}>{ikDate(d.occurred_at)}</td>
                  <td className={td}>{CATEGORY[d.category as IkCategory]}</td>
                  <td className={td}>{d.title}</td>
                  <td className={td}>{SEVERITY[d.severity].label}</td>
                  <td className={td}>{[d.immediate_action, d.cause && `Årsak: ${d.cause}`].filter(Boolean).join(" · ") || "–"}</td>
                  <td className={td}>{(d.ik_deviation_actions ?? []).filter((a) => !a.deleted_at).map((a, i) => <div key={i}>{a.done_at ? "✓" : "○"} {a.description}{a.done_at ? ` (${ikDate(a.done_at)})` : a.due_date ? ` (frist ${ikDate(a.due_date)})` : ""}</div>)}</td>
                  <td className={td + " whitespace-nowrap"}>{STATUS[d.status].label}{d.closed_at && <div>{ikDate(d.closed_at)}</div>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {sec(<>Risikoanalyser</>)}
        {!risks.data?.length ? <p>Ingen risikoanalyser.</p> : risks.data.map((r) => {
          const items = (r.ik_risk_items ?? []).filter((i) => !i.deleted_at).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
          return (
            <div key={r.id} className="mb-4 break-inside-avoid">
              <p className="font-semibold">{r.title}{r.area && ` – ${r.area}`} <span className="font-normal">· gjennomgått {ikDate(r.reviewed_on)} · neste revisjon {ikDate(r.next_review_on)} · {r.approved_at ? `godkjent ${ikDate(r.approved_at)}` : "ikke godkjent"}</span></p>
              {riskFiles.some((f) => f.entity_id === r.id) && (
                <p className="mt-0.5">Vedlegg: {riskFiles.filter((f) => f.entity_id === r.id).map((f) => f.file_name).join(", ")} (følger som eget dokument)</p>
              )}
              {items.length > 0 && <table className="mt-1 w-full border-collapse">
                <thead><tr><th className={th}>Fare</th><th className={th}>S</th><th className={th}>K</th><th className={th}>Risiko</th><th className={th}>Eksisterende tiltak</th><th className={th}>Nye tiltak</th></tr></thead>
                <tbody>{items.map((i, k) => (
                  <tr key={k}>
                    <td className={td}>{i.hazard}</td><td className={td}>{i.probability}</td><td className={td}>{i.consequence}</td>
                    <td className={td + " whitespace-nowrap font-semibold"}>{i.score} {i.level ? RISK[i.level].label : ""}</td>
                    <td className={td}>{i.existing_measures ?? "–"}</td>
                    <td className={td}>{(i.ik_risk_actions ?? []).filter((a) => !a.deleted_at).map((a, j) => <div key={j}>{a.done_at ? "✓" : "○"} {a.description}{a.due_date && !a.done_at ? ` (frist ${ikDate(a.due_date)})` : ""}</div>)}</td>
                  </tr>
                ))}</tbody>
              </table>}
            </div>
          );
        })}

        {food && (
          <>
            {sec(<>Temperaturlogg</>)}
            {!unitList.length ? <p>Ingen enheter.</p> : (
              <>
                <table className="mb-3 w-full border-collapse">
                  <thead><tr><th className={th}>Enhet</th><th className={th}>Grense</th><th className={th}>Målinger</th><th className={th}>Laveste</th><th className={th}>Høyeste</th><th className={th}>Utenfor grense</th><th className={th}>Dager uten måling</th></tr></thead>
                  <tbody>{unitList.map((u) => {
                    const l = tempList.filter((x) => x.unit_id === u.id);
                    const out = l.filter((x) => x.value_c < u.min_c || x.value_c > u.max_c).length;
                    const daysWith = new Set(l.map((x) => osloDateString(new Date(x.measured_at)))).size;
                    const total = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
                    return (
                      <tr key={u.id}>
                        <td className={td}>{u.name}</td><td className={td}>{t(u.min_c)} til {t(u.max_c)} °C</td><td className={td}>{l.length}</td>
                        <td className={td}>{l.length ? t(Math.min(...l.map((x) => x.value_c))) : "–"}</td><td className={td}>{l.length ? t(Math.max(...l.map((x) => x.value_c))) : "–"}</td>
                        <td className={td + (out ? " font-bold" : "")}>{out}</td><td className={td}>{Math.max(0, total - daysWith)}</td>
                      </tr>
                    );
                  })}</tbody>
                </table>
                {days.length > 0 && (
                  <table className="w-full border-collapse">
                    <thead><tr><th className={th}>Dato</th>{unitList.map((u) => <th key={u.id} className={th}>{u.name}</th>)}</tr></thead>
                    <tbody>{days.map((d) => (
                      <tr key={d} className="break-inside-avoid">
                        <td className={td + " whitespace-nowrap"}>{ikDate(d)}</td>
                        {unitList.map((u) => {
                          const l = tempList.filter((x) => x.unit_id === u.id && osloDateString(new Date(x.measured_at)) === d);
                          return <td key={u.id} className={td}>{l.map((x, i) => {
                            const bad = x.value_c < u.min_c || x.value_c > u.max_c;
                            return <span key={i} className={bad ? "font-bold underline" : ""}>{i > 0 && ", "}{t(x.value_c)}° <span className="text-gray-500">{timeOf(x.measured_at)}</span></span>;
                          })}</td>;
                        })}
                      </tr>
                    ))}</tbody>
                  </table>
                )}
                {nTemps === 0 ? nothing : (
                  tempList.every((x) => { const u = unitList.find((y) => y.id === x.unit_id); return !u || (x.value_c >= u.min_c && x.value_c <= u.max_c); })
                    ? <p className="mt-1">Ingen avvik registrert – alle {nTemps} målinger var innenfor grensen.</p>
                    : <p className="mt-1 text-[11px] text-gray-600">Understreket = utenfor grensen (avvik opprettes automatisk).</p>
                )}
              </>
            )}

            {sec(<>Varemottak ({receipts.data?.length ?? 0})</>)}
            {!receipts.data?.length ? nothing : (
              <table className="w-full border-collapse">
                <thead><tr><th className={th}>Dato</th><th className={th}>Leverandør</th><th className={th}>Varer</th><th className={th}>°C</th><th className={th}>Emballasje</th><th className={th}>Holdbarhet</th><th className={th}>Merking</th><th className={th}>Mottatt</th><th className={th}>Kommentar</th><th className={th}>Utført av</th></tr></thead>
                <tbody>{(receipts.data as { received_at: string; supplier: string; items: string | null; temperature_c: number | null; packaging_ok: boolean; dates_ok: boolean; labelling_ok: boolean; accepted: boolean; comment: string | null; performed_by: string | null }[]).map((r, i) => (
                  <tr key={i} className="break-inside-avoid">
                    <td className={td + " whitespace-nowrap"}>{ikDate(r.received_at)}</td><td className={td}>{r.supplier}</td><td className={td}>{r.items ?? ""}</td><td className={td}>{t(r.temperature_c)}</td>
                    <td className={td}>{r.packaging_ok ? "OK" : "Avvik"}</td><td className={td}>{r.dates_ok ? "OK" : "Avvik"}</td><td className={td}>{r.labelling_ok ? "OK" : "Avvik"}</td>
                    <td className={td}>{r.accepted ? "Ja" : "Avvist"}</td><td className={td}>{r.comment ?? ""}</td><td className={td}>{ctx.employees.find((e) => e.id === r.performed_by)?.name ?? ""}</td>
                  </tr>
                ))}</tbody>
              </table>
            )}

            {sec(<>Renhold</>)}
            {!lists.data?.length ? <p>Ingen renholdslister.</p> : (
              <table className="w-full border-collapse">
                <thead><tr><th className={th}>Liste</th><th className={th}>Hyppighet</th><th className={th}>Ganger utført</th><th className={th}>Ufullstendige</th><th className={th}>Sist utført</th></tr></thead>
                <tbody>{(lists.data as { id: string; name: string; frequency: string; items: string[] }[]).map((l) => {
                  const logs = (cleaning.data as { checklist_id: string; done_at: string; items_done: string[]; completed_at: string | null }[] ?? []).filter((c) => c.checklist_id === l.id);
                  // Fullført med alle punkter = utført. Påbegynt eller fullført med mangler = ufullstendig.
                  const full = logs.filter((c) => c.completed_at && (c.items_done?.length ?? 0) >= (l.items?.length ?? 0));
                  const partial = logs.length - full.length;
                  const lastDone = logs.filter((c) => c.completed_at).at(-1);
                  return <tr key={l.id}><td className={td}>{l.name}</td><td className={td}>{l.frequency}</td><td className={td}>{full.length}</td><td className={td}>{partial}</td><td className={td}>{lastDone ? ikDateTime(lastDone.completed_at!) : "–"}</td></tr>;
                })}</tbody>
              </table>
            )}
            {(lists.data?.length ?? 0) > 0 && nCleaning === 0 && nothing}

            {sec(<>Allergener</>)}
            {(() => {
              const ps = (products.data ?? []) as unknown as { name: string; allergens: AllergenCode[] | null; may_contain: AllergenCode[]; categories: { name: string } | null }[];
              const missing = ps.filter((p) => p.allergens === null);
              return (
                <>
                  <p className="mb-1">{ps.length} aktive retter · {ps.length - missing.length} med registrerte allergener · {missing.length} mangler registrering.</p>
                  <table className="w-full border-collapse">
                    <thead><tr><th className={th}>Rett</th>{ALLERGENS.map((a) => <th key={a.code} className={th + " text-center text-[10px]"}>{a.short}</th>)}</tr></thead>
                    <tbody>{ps.map((p, i) => (
                      <tr key={i} className="break-inside-avoid">
                        <td className={td}>{p.name}</td>
                        {ALLERGENS.map((a) => <td key={a.code} className={td + " text-center"}>{p.allergens === null ? "?" : p.allergens.includes(a.code) ? "●" : p.may_contain?.includes(a.code) ? "(●)" : ""}</td>)}
                      </tr>
                    ))}</tbody>
                  </table>
                  <p className="mt-1 text-[11px] text-gray-600">● inneholder · (●) kan inneholde spor · ? ikke registrert</p>
                </>
              );
            })()}
          </>
        )}

        {sec(<>Årshjul – planlagte aktiviteter i perioden</>)}
        {!occList.length ? <p>Ingen aktiviteter i perioden.</p> : (
          <table className="w-full border-collapse">
            <thead><tr><th className={th}>Frist</th><th className={th}>Aktivitet</th><th className={th}>Status</th><th className={th}>Utført</th><th className={th}>Kommentar</th></tr></thead>
            <tbody>{occList.map((o, i) => (
              <tr key={i} className="break-inside-avoid">
                <td className={td + " whitespace-nowrap"}>{ikDate(o.due_date)}</td><td className={td}>{o.ik_activities?.title}</td>
                <td className={td}>{o.status === "utfort" ? "Utført" : o.status === "hoppet_over" ? "Hoppet over" : o.due_date < today ? "Ikke utført" : "Planlagt"}</td>
                <td className={td}>{o.done_at ? ikDate(o.done_at) : "–"}</td><td className={td}>{o.comment ?? ""}</td>
              </tr>
            ))}</tbody>
          </table>
        )}

        {sec(<>Håndbøker og rutiner</>)}
        {(() => {
          const bs = (books.data ?? []).filter((b) => bookCats.includes(b.category));
          if (!bs.length) return <p>Ingen håndbøker.</p>;
          return (
            <table className="w-full border-collapse">
              <thead><tr><th className={th}>Håndbok</th><th className={th}>Kategori</th><th className={th}>Gjeldende versjon</th><th className={th}>Publisert</th><th className={th}>Lest og forstått</th></tr></thead>
              <tbody>{bs.map((b) => {
                const v = (versions.data ?? []).find((x) => x.id === b.current_version_id);
                const n2 = v ? (acks.data ?? []).filter((a) => a.version_id === v.id).length : 0;
                return <tr key={b.id}><td className={td}>{b.title}</td><td className={td}>{HANDBOOK_CATEGORY[b.category] ?? b.category}</td><td className={td}>{v ? v.version_no : "Ikke publisert"}</td><td className={td}>{v ? ikDate(v.published_at) : "–"}</td><td className={td}>{v?.requires_ack ? `${n2} av ${userCount}` : "Ikke påkrevd"}</td></tr>;
              })}</tbody>
            </table>
          );
        })()}

        {sec(<>Kompetanse</>)}
        {!certs.data?.length ? <p>Ingen kurs registrert.</p> : (
          <table className="w-full border-collapse">
            <thead><tr><th className={th}>Medarbeider</th><th className={th}>Kurs / sertifikat</th><th className={th}>Tatt</th><th className={th}>Utløper</th></tr></thead>
            <tbody>{certs.data.map((c, i) => (
              <tr key={i}><td className={td}>{emp(c.employee_id)}</td><td className={td}>{c.title}</td><td className={td}>{ikDate(c.taken_on)}</td>
                <td className={td + (c.expires_on && c.expires_on < today ? " font-bold" : "")}>{c.expires_on ? ikDate(c.expires_on) : "Utløper ikke"}{c.expires_on && c.expires_on < today && " (utløpt)"}</td></tr>
            ))}</tbody>
          </table>
        )}

        <footer className="mt-10 border-t border-gray-400 pt-2 text-[11px] text-gray-600">
          Generert fra Palett Backoffice. Alle registreringer har historikk med tidspunkt og bruker, og kan ikke slettes for godt.
        </footer>
      </div>
    </div>
  );
}
