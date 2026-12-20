import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/ui/logo";
import { getUserOnly } from "@/server/auth";
import { ChangePasswordForm } from "./form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Cambia tu contraseña" };

/** Forced first-login step for accounts whose password was chosen by someone else. */
export default async function ChangePasswordPage() {
  const user = await getUserOnly();
  if (!user) redirect("/login");
  if (!user.mustChangePassword) redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
      <Logo size={44} />
      <h1 className="mt-6 text-[28px] font-bold tracking-tight">Hola, {user.name.split(" ")[0]}</h1>
      <p className="mt-1.5 text-muted">Tu contraseña fue creada por otra persona. Por seguridad, elige una nueva para continuar.</p>
      <ChangePasswordForm />
    </main>
  );
}
