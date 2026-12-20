import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <>
      <h1 className="text-[28px] font-bold tracking-tight">Bienvenido de nuevo</h1>
      <p className="mt-1.5 text-muted">Ingresa a tu cuenta para continuar.</p>
      <LoginForm next={next?.startsWith("/") && !next.startsWith("//") ? next : "/"} />
      <p className="mt-8 text-center text-sm text-muted">
        ¿No tienes cuenta?{" "}
        <Link href="/registro" className="font-semibold text-ink underline underline-offset-2">
          Crea una gratis
        </Link>
      </p>
    </>
  );
}
