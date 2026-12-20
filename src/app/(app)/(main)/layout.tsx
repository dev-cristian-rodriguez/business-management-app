import { BottomNav } from "@/components/shell/bottom-nav";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="flex flex-1 flex-col pb-20 md:pb-8">{children}</div>
      <BottomNav />
    </>
  );
}
