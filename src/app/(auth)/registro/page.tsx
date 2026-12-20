import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Crear cuenta" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="text-[28px] font-bold tracking-tight">Crea tu cuenta</h1>
      <p className="mt-1.5 text-muted">Configura tu negocio en menos de un minuto.</p>
      <RegisterForm />
      <p className="mt-8 text-center text-sm text-muted">
        ¿Ya tienes cuenta?{" "}
        <Link href="/login" className="font-semibold text-ink underline underline-offset-2">
          Inicia sesión
        </Link>
      </p>
    </>
  );
}
