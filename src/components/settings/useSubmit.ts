"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/clientApi";
import { useApp } from "../shell/appProvider";

export function useSubmit() {
  const router = useRouter();
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(method: "POST" | "PATCH" | "DELETE", url: string, body: unknown, success: string) {
    setBusy(true);
    setError(null);
    const r = await send(method, url, body);
    setBusy(false);
    if (r.error) {
      setError(r.error);
      return false;
    }
    toast(success);
    router.refresh();
    return true;
  }
  return { busy, error, run, setError };
}
