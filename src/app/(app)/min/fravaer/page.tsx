import { getMyPage } from "../data";
import { MyAbsence } from "./MyAbsence";

export const metadata = { title: "Ferie og fravær" };

export default async function MyAbsencePage() {
  const data = await getMyPage();
  return <MyAbsence absences={data.absences} balance={data.balance} hasEmployee={!!data.me} />;
}
