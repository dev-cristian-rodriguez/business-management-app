"use client";

import { useState } from "react";
import type { PartyBrief, ProductPage } from "@/server/queries";
import { CartStep } from "./sale/cartStep";
import { CheckoutStep } from "./sale/checkoutStep";
import { PosSkeleton, PosView } from "./sale/posView";
import { ProductStep } from "./sale/productStep";
import type { CartItem, Mode, Step } from "./sale/types";
import { useCart } from "./sale/useCart";
import { useCheckout } from "./sale/useCheckout";
import { useIsDesktop } from "./sale/useIsDesktop";

export type { CartItem, CartLine } from "./sale/types";

type Props = {
  /** Server-rendered first page of the catalog (favorites first, then by name). */
  initialPage: ProductPage;
  initialClient?: PartyBrief | null;
  mode: Mode;
  initialCart?: CartItem[];
  initialClientId?: string;
  initialDebt?: boolean;
  quoteId?: string;
  defaultDate?: string;
};

/**
 * Sale / quote / free-sale flow. Mobile: select products → confirm → checkout. Desktop: products
 * and quotes use the point-of-sale view (grid + cart/checkout panel). When a sale is queued
 * offline the whole flow is remounted (fresh cart and a new clientRef).
 */
export function SaleFlow(props: Props) {
  const [run, setRun] = useState(0);
  return <SaleFlowRun key={run} {...props} initialCart={run ? [] : props.initialCart} quoteId={run ? undefined : props.quoteId} onQueued={() => setRun((n) => n + 1)} />;
}

function SaleFlowRun({ initialPage, initialClient, mode, initialCart = [], initialClientId, initialDebt, quoteId, defaultDate, onQueued }: Props & { onQueued: () => void }) {
  const [step, setStep] = useState<Step>(mode === "free" ? "checkout" : initialCart.length ? "confirm" : "select");
  const cart = useCart(initialCart);
  const lines = cart.items.map(({ productId, quantity, unitPrice }) => ({ productId, quantity, unitPrice }));
  const co = useCheckout({ mode, lines, subtotal: cart.subtotal, quoteId, initialClientId, initialDebt, defaultDate, onQueued });

  const desktop = useIsDesktop();
  const backHref = mode === "quote" ? "/quotes" : "/balance";

  if (mode !== "free" && desktop) return <PosView mode={mode} initialPage={initialPage} cart={cart} co={co} initialClient={initialClient} backHref={backHref} />;

  const steps =
    step === "select" ? (
      <ProductStep initialPage={initialPage} cart={cart} backHref={backHref} onNext={() => setStep("confirm")} />
    ) : step === "confirm" ? (
      <CartStep mode={mode} cart={cart} onBack={() => setStep("select")} onNext={() => setStep("checkout")} />
    ) : (
      <CheckoutStep mode={mode} co={co} count={cart.count} initialClient={initialClient} onBack={mode === "free" ? undefined : () => setStep("confirm")} />
    );
  if (mode === "free") return steps;
  // Before the viewport is known (server render + hydration) the mobile steps render, hidden on
  // desktop behind a skeleton; the wrapper stays the same element so mobile never remounts.
  return (
    <>
      <div className={desktop === null ? "flex flex-1 flex-col md:hidden" : "flex flex-1 flex-col"}>{steps}</div>
      {desktop === null ? <PosSkeleton /> : null}
    </>
  );
}
