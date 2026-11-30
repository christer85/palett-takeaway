import { getMyPage } from "./data";
import { MyPlan } from "./MyPlan";

export const metadata = { title: "Min side" };

export default async function MyPage() {
  const data = await getMyPage();
  return <MyPlan data={data} />;
}
