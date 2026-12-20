"use client";

import { useLocale } from "next-intl";
import { useMemo } from "react";
import { createFormatter } from "@/lib/format";
import { isLocale, DEFAULT_LOCALE } from "./config";

/** Formatter bound to the active UI language (client components). */
export function useFmt() {
  const l = useLocale();
  return useMemo(() => createFormatter(isLocale(l) ? l : DEFAULT_LOCALE), [l]);
}
