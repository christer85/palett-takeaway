import { getPrefs } from "@/lib/i18n/server";
import { getStockContext, getStockOverview } from "@/lib/data/stock";
import { LiveRefresh } from "@/components/ik/LiveRefresh";
import { StockOverviewView } from "./StockOverviewView";

export const metadata = { title: "Lageroversikt" };

export default async function StockOverviewPage({ searchParams }: { searchParams: Promise<{ status?: string; vare?: string }> }) {
  const sp = await searchParams;
  const { dict } = await getPrefs();
  const ctx = await getStockContext();
  const data = await getStockOverview(ctx);
  return (
    <>
      <LiveRefresh locationId={ctx.locationId} tables={["stock_movements"]} />
      <StockOverviewView
        crumbs={[dict.nav.lager, dict.nav.lagerOversikt]}
        data={data}
        isAdmin={ctx.isAdmin}
        isManager={ctx.isManager}
        initialStatus={sp.status === "under" ? "under" : "alle"}
        openId={sp.vare ?? null}
      />
    </>
  );
}
