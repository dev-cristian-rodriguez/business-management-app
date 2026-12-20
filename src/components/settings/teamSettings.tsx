"use client";

import type { Role } from "@prisma/client";
import { Trash2, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  ErrorText,
  Field,
  inputClass,
} from "../ui/core";
import { Sheet } from "../ui/sheet";
import { Table, TableCard, Td, Th, THead, Tr } from "../ui/table";
import { useSubmit } from "./useSubmit";

type Member = {
  id: string;
  role: Role;
  user: { id: string; name: string; email: string };
};
export function TeamSettings({
  members,
  meId,
  canManage,
}: {
  members: Member[];
  meId: string;
  canManage: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({
    name: "",
    email: "",
    password: "",
    role: "EMPLOYEE" as "ADMIN" | "EMPLOYEE",
  });
  const { busy, error, run } = useSubmit();
  const [removing, setRemoving] = useState<Member | null>(null);
  const t = useTranslations("settings.team");
  const tc = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const actions = (m: Member) =>
    canManage && m.role !== "OWNER" ? (
      <>
        <select
          aria-label={t("role")}
          className="h-9 rounded-lg border border-line bg-card px-2 text-sm font-medium"
          value={m.role}
          onChange={(e) =>
            run(
              "PATCH",
              `/api/members/${m.id}`,
              { role: e.target.value },
              t("roleUpdated"),
            )
          }
        >
          <option value="ADMIN">{tc("role.ADMIN")}</option>
          <option value="EMPLOYEE">{tc("role.EMPLOYEE")}</option>
        </select>
        <button
          onClick={() => setRemoving(m)}
          className="rounded-lg p-2 text-muted hover:bg-expense-soft hover:text-expense"
          aria-label={t("removeAria")}
        >
          <Trash2 size={17} />
        </button>
      </>
    ) : (
      <Badge tone={m.role === "OWNER" ? "brand" : "neutral"}>
        {tc(`role.${m.role}`)}
      </Badge>
    );
  return (
    <>
      <TableCard
        className="hidden md:block"
        title={t("membersCount", { count: members.length })}
        actions={
          canManage ? (
            <Button size="sm" onClick={() => setAdding(true)}>
              <UserPlus size={16} /> {t("addMember")}
            </Button>
          ) : null
        }
      >
        <Table>
          <THead>
            <Th>{t("col.member")}</Th>
            <Th>{t("col.email")}</Th>
            <Th align="right">
              {canManage ? t("col.actions") : t("col.role")}
            </Th>
          </THead>
          <tbody>
            {members.map((m) => (
              <Tr key={m.id}>
                <Td>
                  <div className="flex items-center gap-3">
                    <Avatar name={m.user.name} size="sm" />
                    <span className="truncate font-semibold">
                      {m.user.name}{" "}
                      {m.user.id === meId ? (
                        <span className="font-normal text-muted">
                          {t("you")}
                        </span>
                      ) : null}
                    </span>
                  </div>
                </Td>
                <Td className="text-muted">{m.user.email}</Td>
                <Td align="right">
                  <div className="inline-flex items-center justify-end gap-1">
                    {actions(m)}
                  </div>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </TableCard>
      <Card className="divide-y divide-line overflow-hidden md:hidden">
        {members.map((m) => (
          <div key={m.id} className="flex items-center gap-3 px-4 py-3.5">
            <Avatar name={m.user.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">
                {m.user.name}{" "}
                {m.user.id === meId ? (
                  <span className="font-normal text-muted">{t("you")}</span>
                ) : null}
              </p>
              <p className="truncate text-sm text-muted">{m.user.email}</p>
            </div>
            {actions(m)}
          </div>
        ))}
      </Card>
      <div className="mt-3 rounded-2xl bg-info-soft p-4 text-sm text-info">
        {t.rich("rolesHelp", { b: (c) => <b>{c}</b> })}
      </div>
      {canManage ? (
        <Button className="mt-4 md:hidden" onClick={() => setAdding(true)}>
          <UserPlus size={18} /> {t("addMember")}
        </Button>
      ) : null}
      <Sheet
        open={adding}
        onClose={() => setAdding(false)}
        title={t("addMember")}
        subtitle={t("addSubtitle")}
        wide
      >
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await run(
              "POST",
              "/api/members",
              {
                email: f.email,
                role: f.role,
                name: f.name || undefined,
                password: f.password || undefined,
              },
              t("memberAdded"),
            );
            if (ok) {
              setAdding(false);
              setF({ name: "", email: "", password: "", role: "EMPLOYEE" });
            }
          }}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={tCommon("email")} required>
              <input
                className={inputClass}
                type="email"
                value={f.email}
                onChange={(e) => setF((s) => ({ ...s, email: e.target.value }))}
                required
              />
            </Field>
            <Field label={tCommon("name")} hint={t("nameHint")}>
              <input
                className={inputClass}
                value={f.name}
                onChange={(e) => setF((s) => ({ ...s, name: e.target.value }))}
              />
            </Field>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t("initialPassword")} hint={t("initialPasswordHint")}>
              <input
                className={inputClass}
                type="text"
                autoComplete="off"
                value={f.password}
                onChange={(e) =>
                  setF((s) => ({ ...s, password: e.target.value }))
                }
              />
            </Field>
            <Field label={t("role")}>
              <select
                className={inputClass}
                value={f.role}
                onChange={(e) =>
                  setF((s) => ({
                    ...s,
                    role: e.target.value as "ADMIN" | "EMPLOYEE",
                  }))
                }
              >
                <option value="EMPLOYEE">{tc("role.EMPLOYEE")}</option>
                <option value="ADMIN">{tc("role.ADMIN")}</option>
              </select>
            </Field>
          </div>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? t("adding") : tCommon("add")}
          </Button>
        </form>
      </Sheet>
      <Sheet
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={t("removeTitle", { name: removing?.user.name ?? "" })}
      >
        <p className="text-[15px] text-muted">{t("removeBody")}</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" onClick={() => setRemoving(null)}>
            {tCommon("cancel")}
          </Button>
          <Button
            variant="expense"
            size="lg"
            disabled={busy}
            onClick={async () =>
              removing &&
              (await run(
                "DELETE",
                `/api/members/${removing.id}`,
                undefined,
                t("memberRemoved"),
              )) &&
              setRemoving(null)
            }
          >
            {tCommon("remove")}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
