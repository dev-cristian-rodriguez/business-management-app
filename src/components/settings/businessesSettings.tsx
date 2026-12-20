"use client";

import { Building2, Check, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BUSINESS_TYPES } from "@/lib/catalog";
import { useApp } from "../shell/appProvider";
import { Badge, Button, Card, ErrorText, Field, inputClass } from "../ui/core";
import { useSubmit } from "./useSubmit";

export function BusinessesSettings() {
  const { session } = useApp();
  const router = useRouter();
  const [name, setName] = useState("");
  const t = useTranslations("settings.businesses");
  const tc = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const typeLabels = BUSINESS_TYPES.map((k) => tc(`businessType.${k}`));
  const [category, setCategory] = useState(typeLabels[0]);
  const { busy, error, run } = useSubmit();
  return (
    <div className="grid gap-4">
      <Card className="divide-y divide-line overflow-hidden">
        {session.businesses.map((b) => (
          <div key={b.id} className="flex items-center gap-3 px-4 py-3.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft">
              <Building2 size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{b.name}</p>
              <p className="text-sm text-muted">
                {b.category} · {tc(`role.${b.role}`)}
              </p>
            </div>
            {b.id === session.business.id ? (
              <Badge tone="dark">
                <Check size={12} /> {t("active")}
              </Badge>
            ) : (
              <Button
                size="sm"
                variant="soft"
                onClick={async () =>
                  (await run(
                    "POST",
                    "/api/businesses/switch",
                    { businessId: b.id },
                    t("switched", { name: b.name }),
                  )) && router.push("/")
                }
              >
                {t("switch")}
              </Button>
            )}
          </div>
        ))}
      </Card>
      <Card className="p-5">
        <p className="font-semibold">{t("createTitle")}</p>
        <p className="mb-4 text-sm text-muted">{t("createBody")}</p>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await run(
                "POST",
                "/api/businesses",
                { name, category },
                t("created"),
              )
            ) {
              setName("");
              router.push("/");
            }
          }}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={tCommon("name")} required>
              <input
                className={inputClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={120}
                placeholder={t("namePlaceholder")}
              />
            </Field>
            <Field label={t("type")}>
              <select
                className={inputClass}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {typeLabels.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
          </div>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={busy || !name.trim()}>
            <Plus size={18} /> {t("create")}
          </Button>
        </form>
      </Card>
    </div>
  );
}
