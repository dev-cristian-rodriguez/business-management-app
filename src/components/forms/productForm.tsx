"use client";

import type { ProductUnit } from "@prisma/client";
import { Camera, ImagePlus, Trash2, Wand2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState, type ReactNode } from "react";
import { useFmt } from "@/i18n/client";
import { PRODUCT_ICONS, UNIT_DECIMALS, UNITS, type ProductIcon } from "@/lib/catalog";
import { isTaxRate, TAX_RATES, type TaxRate } from "@/lib/tax";
import { BarcodeScanButton } from "../barcodeScanner";
import { send } from "@/lib/clientApi";
import { FEATURES } from "@/lib/features";
import { ComingSoon } from "../ui/comingSoon";
import { PRODUCT_ICON, ProductThumb } from "../productThumb";
import type { ProductDTO } from "@/server/queries";
import { useApp } from "../shell/appProvider";
import { Button, Card, cn, ErrorText, Field, inputClass, StickyFooter } from "../ui/core";
import { MoneyInput, parseQty, Toggle } from "../ui/inputs";
import { Sheet } from "../ui/sheet";

/** Resize to max 800px and encode as WebP in the browser before upload. */
async function resize(file: File, errorMessage: string): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 800 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error(errorMessage))), "image/webp", 0.85));
}

/** `taxRate`/`favorite` may come from the DTO or be passed alongside it by the edit page. */
type EditableProduct = ProductDTO & { taxRate?: number; favorite?: boolean };

export function ProductForm({ product }: { product?: EditableProduct }) {
  const router = useRouter();
  const { toast } = useApp();
  const t = useTranslations("inventory");
  const tc = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const fmt = useFmt();
  const file = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(product?.name ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [sku, setSku] = useState(product?.sku ?? "");
  const [category, setCategory] = useState(product?.category ?? "");
  const [unit, setUnit] = useState<ProductUnit>(product?.unit ?? "UNIT");
  const [trackStock, setTrackStock] = useState(product?.trackStock ?? true);
  const [salePrice, setSalePrice] = useState<number | null>(product?.salePrice ?? null);
  const [costPrice, setCostPrice] = useState<number | null>(product?.costPrice ?? null);
  const [stock, setStock] = useState(product ? "" : "0");
  const [threshold, setThreshold] = useState(() => {
    const v = String(product?.lowStockThreshold ?? 5);
    return fmt.locale === "en" ? v : v.replace(".", ",");
  });
  const [taxRate, setTaxRate] = useState<TaxRate>(isTaxRate(product?.taxRate) ? product.taxRate : 0);
  const [favorite, setFavorite] = useState(product?.favorite ?? false);
  const [imageId, setImageId] = useState<string | null>(product?.imageId ?? null);
  const [icon, setIcon] = useState<ProductIcon | null>(() => (product?.icon && product.icon in PRODUCT_ICON ? (product.icon as ProductIcon) : null));
  const [pickIcon, setPickIcon] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const decimals = UNIT_DECIMALS[unit];
  const unitShort = tc(`unitShort.${unit}`);
  const service = unit === "SERVICE";
  const margin = salePrice && costPrice !== null ? salePrice - costPrice : null;

  async function onFile(f?: File) {
    if (!f) return;
    setUploading(true);
    setError(null);
    try {
      const blob = await resize(f, t("form.imageProcessError"));
      const fd = new FormData();
      fd.append("file", new File([blob], "producto.webp", { type: "image/webp" }));
      const res = await fetch("/api/files", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? t("form.uploadError"));
      setImageId(json.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("form.uploadError"));
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    setError(null);
    if (!name.trim()) return setError(t("form.nameRequired"));
    if (salePrice === null) return setError(t("form.salePriceRequired"));
    setBusy(true);
    const body = {
      name,
      description: description || null,
      sku: sku || null,
      category: category || null,
      unit,
      trackStock: service ? false : trackStock,
      salePrice,
      costPrice: costPrice ?? 0,
      lowStockThreshold: parseQty(threshold, decimals) ?? 0,
      imageId,
      icon,
      taxRate,
      favorite,
    };
    const res = product
      ? await send("PATCH", `/api/products/${product.id}`, body)
      : await send("POST", "/api/products", {
          ...body,
          stockQty: parseQty(stock, decimals) ?? 0,
        });
    setBusy(false);
    if (res.error) return setError(res.error);
    toast(product ? t("form.updated") : t("form.created"));
    router.push("/inventory");
    router.refresh();
  }

  async function remove() {
    if (!product) return;
    setBusy(true);
    const { error } = await send("DELETE", `/api/products/${product.id}`);
    setBusy(false);
    if (error) return setError(error);
    toast(t("form.deleted"));
    router.push("/inventory");
    router.refresh();
  }

  return (
    <div className="flex flex-1 flex-col gap-5 px-4 pt-4 md:px-0 md:pt-2">
      {/* Mobile: one column, fields in the original order (CSS order). Desktop: details | price and stock. */}
      <div className="flex flex-col gap-5 md:grid md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:items-start md:gap-6">
        <section className="contents md:flex md:flex-col md:gap-5 md:rounded-2xl md:border md:border-line md:bg-card md:p-6 md:shadow-card">
          <h2 className="hidden text-[15px] font-semibold md:block">{t("form.sectionDetails")}</h2>
          {!FEATURES.fileUploads ? (
            <Card className="order-1 flex items-center gap-4 p-4 md:order-none md:bg-surface/50 md:shadow-none">
              <span className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-line bg-surface text-subtle">
                {imageId ? (
                  // eslint-disable-next-line @next/next/no-img-element -- /api/files needs the session cookie, which the next/image optimizer does not forward
                  <img src={`/api/files/${imageId}`} alt="" className="h-full w-full object-cover" />
                ) : (
                  <ImagePlus size={28} />
                )}
              </span>
              <div className="flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {t("form.photo")} <ComingSoon label={tCommon("comingSoon")} />
                </p>
                <p className="text-sm text-muted">{t("form.photoComingSoon")}</p>
                <Button size="sm" variant="soft" className="mt-2 cursor-not-allowed opacity-50" disabled title={tCommon("comingSoon")}>
                  <Camera size={16} /> {t("form.uploadPhoto")}
                </Button>
              </div>
            </Card>
          ) : (
            <Card className="order-1 flex items-center gap-4 p-4 md:order-none md:bg-surface/50 md:shadow-none">
              <button
                type="button"
                onClick={() => file.current?.click()}
                className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-line-strong bg-surface text-muted transition hover:border-ink/40"
              >
                {imageId ? (
                  // eslint-disable-next-line @next/next/no-img-element -- /api/files needs the session cookie, which the next/image optimizer does not forward
                  <img src={`/api/files/${imageId}`} alt="" className="h-full w-full object-cover" />
                ) : (
                  <ImagePlus size={28} />
                )}
                {uploading ? <span className="absolute inset-0 flex items-center justify-center bg-card/80 text-xs font-semibold">{t("form.uploading")}</span> : null}
              </button>
              <div className="flex-1">
                <p className="font-semibold">{t("form.photo")}</p>
                <p className="text-sm text-muted">{t("form.photoHint")}</p>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="soft" onClick={() => file.current?.click()}>
                    <Camera size={16} /> {imageId ? t("form.changePhoto") : t("form.uploadPhoto")}
                  </Button>
                  {imageId ? (
                    <Button size="sm" variant="ghost" onClick={() => setImageId(null)}>
                      {tCommon("remove")}
                    </Button>
                  ) : null}
                </div>
              </div>
              <input ref={file} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            </Card>
          )}

          <Card className="order-1 flex items-center gap-4 p-4 md:order-none md:bg-surface/50 md:shadow-none">
            <ProductThumb imageId={null} icon={icon} name={name || "?"} category={category} size="lg" />
            <div className="flex-1">
              <p className="font-semibold">{t("form.icon")}</p>
              <p className="text-sm text-muted">{imageId ? t("form.iconHintPhoto") : icon ? t("form.iconHint") : t("form.iconHintAuto")}</p>
              <Button size="sm" variant="soft" className="mt-2" onClick={() => setPickIcon(true)}>
                {t("form.chooseIcon")}
              </Button>
            </div>
          </Card>

          <div className="order-2 md:order-none">
            <Field label={t("form.name")} required>
              <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder={t("form.namePlaceholder")} />
            </Field>
          </div>
          <div className="order-5 grid grid-cols-2 gap-3 md:order-none">
            <Field label={t("form.soldBy")}>
              <select className={inputClass} value={unit} onChange={(e) => setUnit(e.target.value as ProductUnit)}>
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {tc(`unit.${u}`)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("form.category")}>
              <input className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)} maxLength={60} placeholder={t("form.categoryPlaceholder")} />
            </Field>
          </div>
          <div className="order-7 md:order-none">
            <Field label={t("form.description")}>
              <textarea className={cn(inputClass, "h-24 py-3")} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} placeholder={t("form.descriptionPlaceholder")} />
            </Field>
          </div>
          <div className="order-8 md:order-none">
            <Field label={t("form.sku")}>
              <div className="flex gap-2">
                <input className={inputClass} value={sku} onChange={(e) => setSku(e.target.value)} maxLength={60} inputMode="text" autoComplete="off" />
                <BarcodeScanButton onDetected={(code) => setSku(code.slice(0, 60))} />
              </div>
            </Field>
          </div>
        </section>

        <section className="contents md:flex md:flex-col md:gap-5 md:rounded-2xl md:border md:border-line md:bg-card md:p-6 md:shadow-card">
          <h2 className="hidden text-[15px] font-semibold md:block">{t("form.sectionPricing")}</h2>
          <div className="order-3 grid grid-cols-2 gap-3 md:order-none">
            <Field label={t("form.salePrice")} required>
              <MoneyInput value={salePrice} onChange={setSalePrice} />
            </Field>
            <Field
              label={t("form.unitCost")}
              hint={
                margin !== null
                  ? t("form.profitPer", {
                      unit: unitShort,
                      amount: fmt.cop(margin),
                    })
                  : undefined
              }
            >
              <MoneyInput value={costPrice} onChange={setCostPrice} />
            </Field>
          </div>
          <div className="order-4 md:order-none">
            <Field label={t("form.taxRate")} hint={t("form.taxRateHint")}>
              <select className={inputClass} value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value) as TaxRate)}>
                {TAX_RATES.map((r) => (
                  <option key={r} value={r}>
                    {t(`form.taxOption.${r}`)}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {!service ? (
            <Card className="order-6 space-y-4 p-4 md:order-none md:bg-surface/50 md:shadow-none">
              <Toggle checked={trackStock} onChange={setTrackStock} label={t("form.trackStock")} description={t("form.trackStockHint")} />
              {trackStock ? (
                <div className="grid grid-cols-2 gap-3">
                  {!product ? (
                    <Field label={t("form.initialQty", { unit: unitShort })}>
                      <input className={inputClass} inputMode={decimals ? "decimal" : "numeric"} value={stock} onChange={(e) => setStock(e.target.value)} />
                    </Field>
                  ) : (
                    <div className="rounded-xl bg-surface p-3 text-sm">
                      <p className="text-muted">{t("form.available")}</p>
                      <p className="text-lg font-bold">{fmt.qty(product.stockQty)}</p>
                      <p className="text-xs text-muted">{t("form.adjustHint")}</p>
                    </div>
                  )}
                  <Field label={t("form.lowAlert")}>
                    <input className={inputClass} inputMode={decimals ? "decimal" : "numeric"} value={threshold} onChange={(e) => setThreshold(e.target.value)} />
                  </Field>
                </div>
              ) : null}
            </Card>
          ) : null}

          <Card className="order-9 p-4 md:order-none md:bg-surface/50 md:shadow-none">
            <Toggle checked={favorite} onChange={setFavorite} label={t("form.favorite")} description={t("form.favoriteHint")} />
          </Card>
        </section>
      </div>

      <ErrorText>{error}</ErrorText>
      <StickyFooter>
        <div className="flex gap-2 md:justify-end">
          {product ? (
            <Button variant="danger" size="lg" className="w-14 shrink-0 px-0 md:mr-auto" onClick={() => setConfirmDelete(true)} aria-label={t("form.deleteAria")}>
              <Trash2 size={20} />
            </Button>
          ) : null}
          <Button size="lg" className="flex-1 md:min-w-56 md:flex-none" disabled={busy || uploading || !name.trim() || salePrice === null} onClick={submit}>
            {busy ? tCommon("saving") : product ? tCommon("saveChanges") : t("form.create")}
          </Button>
        </div>
      </StickyFooter>

      <Sheet open={pickIcon} onClose={() => setPickIcon(false)} title={t("form.chooseIcon")} subtitle={t("form.iconHint")}>
        <div className="grid grid-cols-6 gap-2 pt-2 sm:grid-cols-8">
          <IconOption selected={icon === null} label={t("form.iconAuto")} onClick={() => (setIcon(null), setPickIcon(false))}>
            <Wand2 size={20} />
          </IconOption>
          {PRODUCT_ICONS.map((key) => {
            const I = PRODUCT_ICON[key];
            return (
              <IconOption key={key} selected={icon === key} label={key.replace(/-/g, " ")} onClick={() => (setIcon(key), setPickIcon(false))}>
                <I size={20} strokeWidth={1.8} />
              </IconOption>
            );
          })}
        </div>
      </Sheet>

      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title={t("form.deleteTitle")}>
        <p className="text-[15px] text-muted">{t("form.deleteBody")}</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" onClick={() => setConfirmDelete(false)}>
            {tCommon("cancel")}
          </Button>
          <Button variant="expense" size="lg" disabled={busy} onClick={remove}>
            {tCommon("delete")}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}

function IconOption({ selected, label, onClick, children }: { selected: boolean; label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={selected}
      title={label}
      className={cn("flex h-12 items-center justify-center rounded-xl border-2 transition", selected ? "border-ink bg-brand-soft" : "border-line hover:border-line-strong")}
    >
      {children}
    </button>
  );
}
