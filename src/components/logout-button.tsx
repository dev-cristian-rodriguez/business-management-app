"use client";

import { LogOut } from "lucide-react";
import { logout } from "./shell/business-switcher";

export function LogoutButton() {
  return (
    <button onClick={logout} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-line bg-white font-semibold text-expense transition hover:bg-expense-soft">
      <LogOut size={18} /> Cerrar sesión
    </button>
  );
}
