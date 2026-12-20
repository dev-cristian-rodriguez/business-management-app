"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { cn, inputClass } from "./ui/core";

export function SearchInput({ initial }: { initial: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const t = useTranslations("search");
  useEffect(() => {
    if (q === initial) return;
    const timer = setTimeout(() => router.replace(q ? `/buscar?q=${encodeURIComponent(q)}` : "/buscar", { scroll: false }), 250);
    return () => clearTimeout(timer);
  }, [q, initial, router]);
  return (
    <div className="relative">
      <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
      <input autoFocus type="search" className={cn(inputClass, "pl-11")} placeholder={t("placeholder")} value={q} onChange={(e) => setQ(e.target.value)} />
    </div>
  );
}
