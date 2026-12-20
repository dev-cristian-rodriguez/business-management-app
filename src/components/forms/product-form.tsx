"use client";

import type { ProductUnit } from "@prisma/client";
import { Camera, ImagePlus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { UNIT_LABEL, UNITS } from "@/lib/catalog";
import { send } from "@/lib/client-api";
import { FEATURES } from "@/lib/features";
import { ComingSoon } from "../ui/coming-soon";
import { formatCOP } from "@/lib/format";
import type { ProductDTO } from "@/server/queries";
import { useApp } from "../shell/app-provider";
import { Button, Card, cn, ErrorText, Field, inputClass, StickyFooter } from "../ui/core";
import { MoneyInput, parseQty, Toggle } from "../ui/inputs";
import { Sheet } from "../ui/sheet";

/** Resize to max 800px and encode as WebP in the browser before upload. */
async function resize(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 800 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("No se pudo procesar la imagen"))), "image/webp", 0.85));
}

export function ProductForm({ product }: { product?: ProductDTO }) {
  const router = useRouter();
  const { toast } = useApp();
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
  const [threshold, setThreshold] = useState(String(product?.lowStockThreshold ?? 5).replace(".", ","));
  const [imageId, setImageId] = useState<string | null>(product?.imageId ?? null);
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const decimals = UNIT_LABEL[unit].decimals;
  const service = unit === "SERVICE";
  const margin = salePrice && costPrice !== null ? salePrice - costPrice : null;

  async function onFile(f?: File) {
    if (!f) return;
    setUploading(true);
    setError(null);
    try {
      const blob = await resize(f);
      const fd = new FormData();
      fd.append("file", new File([blob], "producto.webp", { type: "image/webp" }));
      const res = await fetch("/api/files", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Error al subir la imagen");
      setImageId(json.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al subir la imagen");
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    setError(null);
    if (!name.trim()) return setError("El nombre es obligatorio");
    if (salePrice === null) return setError("Ingresa el precio de venta");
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
    };
    const res = product ? await send("PATCH", `/api/products/${product.id}`, body) : await send("POST", "/api/products", { ...body, stockQty: parseQty(stock, decimals) ?? 0 });
    setBusy(false);
    if (res.error) return setError(res.error);
    toast(product ? "Producto actualizado" : "Producto creado");
    router.push("/inventario");
    router.refresh();
  }

  async function remove() {
    if (!product) return;
    setBusy(true);
    const { error } = await send("DELETE", `/api/products/${product.id}`);
    setBusy(false);
    if (error) return setError(error);
    toast("Producto eliminado");
    router.push("/inventario");
    router.refresh();
  }

  return (
    <div className="flex flex-1 flex-col gap-5 px-4 pt-4 md:px-0">
      {!FEATURES.fileUploads ? (
        <Card className="flex items-center gap-4 p-4">
          <span className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-line bg-surface text-subtle">
            {imageId ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/files/${imageId}`} alt="" className="h-full w-full object-cover" />
            ) : (
              <ImagePlus size={28} />
            )}
          </span>
          <div className="flex-1">
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              Foto del producto <ComingSoon />
            </p>
            <p className="text-sm text-muted">Podrás agregar fotos cuando se active el almacenamiento de archivos.</p>
            <Button size="sm" variant="soft" className="mt-2 cursor-not-allowed opacity-50" disabled title="Próximamente">
              <Camera size={16} /> Subir foto
            </Button>
          </div>
        </Card>
      ) : (
      <Card className="flex items-center gap-4 p-4">
        <button type="button" onClick={() => file.current?.click()} className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-line-strong bg-surface text-muted transition hover:border-ink/40">
          {imageId ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/files/${imageId}`} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus size={28} />
          )}
          {uploading ? <span className="absolute inset-0 flex items-center justify-center bg-white/80 text-xs font-semibold">Subiendo...</span> : null}
        </button>
        <div className="flex-1">
          <p className="font-semibold">Foto del producto</p>
          <p className="text-sm text-muted">Ayuda a encontrarlo rápido al vender.</p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="soft" onClick={() => file.current?.click()}>
              <Camera size={16} /> {imageId ? "Cambiar" : "Subir foto"}
            </Button>
            {imageId ? (
              <Button size="sm" variant="ghost" onClick={() => setImageId(null)}>
                Quitar
              </Button>
            ) : null}
          </div>
        </div>
        <input ref={file} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      </Card>
      )}

      <Field label="Nombre del producto" required>
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="Ej: Carne molida, Cubeta de huevos, Corte de cabello" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Precio de venta" required>
          <MoneyInput value={salePrice} onChange={setSalePrice} />
        </Field>
        <Field label="Costo unitario" hint={margin !== null ? `Ganancia por ${UNIT_LABEL[unit].short}: ${formatCOP(margin)}` : undefined}>
          <MoneyInput value={costPrice} onChange={setCostPrice} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Se vende por">
          <select className={inputClass} value={unit} onChange={(e) => setUnit(e.target.value as ProductUnit)}>
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {UNIT_LABEL[u].name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Categoría">
          <input className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)} maxLength={60} placeholder="Ej: Carnes" />
        </Field>
      </div>

      {!service ? (
        <Card className="space-y-4 p-4">
          <Toggle checked={trackStock} onChange={setTrackStock} label="Controlar inventario" description="Descuenta unidades al vender y avisa cuando queden pocas." />
          {trackStock ? (
            <div className="grid grid-cols-2 gap-3">
              {!product ? (
                <Field label={`Cantidad inicial (${UNIT_LABEL[unit].short})`}>
                  <input className={inputClass} inputMode={decimals ? "decimal" : "numeric"} value={stock} onChange={(e) => setStock(e.target.value)} />
                </Field>
              ) : (
                <div className="rounded-xl bg-surface p-3 text-sm">
                  <p className="text-muted">Disponibles</p>
                  <p className="text-lg font-bold">{String(product.stockQty).replace(".", ",")}</p>
                  <p className="text-xs text-muted">Ajusta desde “Actualizar unidades”.</p>
                </div>
              )}
              <Field label="Alerta de unidades bajas">
                <input className={inputClass} inputMode={decimals ? "decimal" : "numeric"} value={threshold} onChange={(e) => setThreshold(e.target.value)} />
              </Field>
            </div>
          ) : null}
        </Card>
      ) : null}

      <Field label="Descripción">
        <textarea className={cn(inputClass, "h-24 py-3")} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} placeholder="Detalles para ti o para compartir con clientes" />
      </Field>
      <Field label="Código o código de barras">
        <input className={inputClass} value={sku} onChange={(e) => setSku(e.target.value)} maxLength={60} />
      </Field>

      <ErrorText>{error}</ErrorText>
      <StickyFooter>
        <div className="flex gap-2">
          {product ? (
            <Button variant="danger" size="lg" className="w-14 shrink-0 px-0" onClick={() => setConfirmDelete(true)} aria-label="Eliminar producto">
              <Trash2 size={20} />
            </Button>
          ) : null}
          <Button size="lg" className="flex-1" disabled={busy || uploading || !name.trim() || salePrice === null} onClick={submit}>
            {busy ? "Guardando..." : product ? "Guardar cambios" : "Crear producto"}
          </Button>
        </div>
      </StickyFooter>

      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title="¿Eliminar este producto?">
        <p className="text-[15px] text-muted">Se eliminará de tu inventario. Las ventas registradas conservan su historial.</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" onClick={() => setConfirmDelete(false)}>
            Cancelar
          </Button>
          <Button variant="expense" size="lg" disabled={busy} onClick={remove}>
            Eliminar
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
