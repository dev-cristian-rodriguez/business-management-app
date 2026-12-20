export default function FlowLayout({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col md:pb-8">{children}</div>;
}
