"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "../ui/core";

/** Desktop width per kind of flow page: full for selling screens, medium for details, narrow for forms. */
const FULL = [/^\/sales\/new/, /^\/quotes\/new/];
const MEDIUM = [/^\/debts\/.+/, /^\/clients\/.+/, /^\/suppliers\/.+/, /^\/inventory\/[^/]+\/history/, /^\/transactions\/[^/]+$/, /^\/balance\/summary/, /^\/quotes\/[^/]+$/];

export function FlowContainer({ children }: { children: ReactNode }) {
  const path = usePathname();
  const width = FULL.some((r) => r.test(path)) ? "md:max-w-none" : MEDIUM.some((r) => r.test(path)) ? "md:max-w-[1200px]" : "md:max-w-[960px]";
  return <div className={cn("flex flex-1 flex-col md:mx-auto md:w-full md:pb-8", width)}>{children}</div>;
}
