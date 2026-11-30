import { MyNav } from "./MyNav";

export default function MyLayout({ children }: LayoutProps<"/min">) {
  return (
    <div className="pb-20 lg:pb-0">
      <MyNav />
      {children}
    </div>
  );
}
