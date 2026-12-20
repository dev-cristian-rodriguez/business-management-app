"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cn, inputClass } from "./ui/core";

export function SearchInput({ initial }: { initial: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  useEffect(() => {
    if (q === initial) return;
    const t = setTimeout(() => router.replace(q ? `/buscar?q=${encodeURIComponent(q)}` : "/buscar", { scroll: false }), 250);
    return () => clearTimeout(t);
  }, [q, initial, router]);
  return (
    <div className="relative">
      <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
      <input autoFocus type="search" className={cn(inputClass, "pl-11")} placeholder="Clientes, productos, ventas, #número..." value={q} onChange={(e) => setQ(e.target.value)} />
    </div>
  );
}
