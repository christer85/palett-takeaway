import { getMyPage } from "../data";
import { AvailabilityView } from "./AvailabilityView";

export const metadata = { title: "Min tilgjengelighet" };

export default async function AvailabilityPage() {
  const data = await getMyPage();
  return <AvailabilityView items={data.availability} hasEmployee={!!data.me} />;
}
