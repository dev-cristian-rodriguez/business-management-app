"use client";

import { ChevronDown, FileText, MinusCircle, Package, Plus, ShoppingBag, Truck, User, Wallet, Zap } from "lucide-react";
import { useTranslations } from "next-intl";
import { can } from "@/lib/catalog";
import { useApp } from "./appProvider";
import { buttonClass } from "../ui/core";
import { Menu, MenuLabel, MenuLink, MenuSeparator } from "../ui/menu";

/** "+ New" dropdown in the desktop top bar: every kind of record in one place. */
export function NewMenu() {
  const { session } = useApp();
  const t = useTranslations("shell.newMenu");
  return (
    <Menu
      label={t("button")}
      trigger={({ open, toggle, id }) => (
        <button type="button" onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} className={buttonClass("primary", "sm", "h-9 gap-1.5 pl-3 pr-2.5")}>
          <Plus size={16} strokeWidth={2.5} /> {t("button")} <ChevronDown size={15} className={open ? "rotate-180 transition" : "transition"} />
        </button>
      )}
    >
      {(close) => (
        <>
          <MenuLabel>{t("records")}</MenuLabel>
          <MenuLink href="/sales/new?type=products" onSelect={close} icon={<ShoppingBag size={16} className="text-income" />}>
            {t("sale")}
          </MenuLink>
          <MenuLink href="/sales/new?type=free" onSelect={close} icon={<Zap size={16} className="text-income" />}>
            {t("quickSale")}
          </MenuLink>
          <MenuLink href="/expenses/new" onSelect={close} icon={<MinusCircle size={16} className="text-expense" />}>
            {t("expense")}
          </MenuLink>
          <MenuLink href="/quotes/new" onSelect={close} icon={<FileText size={16} className="text-violet" />}>
            {t("quote")}
          </MenuLink>
          <MenuLink href="/cash" onSelect={close} icon={<Wallet size={16} />}>
            {t("cashClosing")}
          </MenuLink>
          <MenuSeparator />
          <MenuLabel>{t("catalog")}</MenuLabel>
          {can.manageCatalog(session.role) ? (
            <MenuLink href="/inventory/new" onSelect={close} icon={<Package size={16} />}>
              {t("product")}
            </MenuLink>
          ) : null}
          <MenuLink href="/clients?new=1" onSelect={close} icon={<User size={16} />}>
            {t("customer")}
          </MenuLink>
          <MenuLink href="/suppliers?new=1" onSelect={close} icon={<Truck size={16} />}>
            {t("supplier")}
          </MenuLink>
        </>
      )}
    </Menu>
  );
}
