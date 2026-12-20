import { redirect } from "next/navigation";
import { Logo } from "@/components/ui/logo";
import { getContext } from "@/server/auth";
import { CreateBusinessForm } from "./form";

export const dynamic = "force-dynamic";

export default async function CreateBusinessPage() {
  const ctx = await getContext();
  if (ctx === null) redirect("/login");
  if (ctx !== "no-business") redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
      <Logo size={44} />
      <h1 className="mt-6 text-[28px] font-bold tracking-tight">Crea tu negocio</h1>
      <p className="mt-1.5 text-muted">Tu cuenta no tiene negocios activos. Crea uno para empezar.</p>
      <CreateBusinessForm />
    </main>
  );
}
