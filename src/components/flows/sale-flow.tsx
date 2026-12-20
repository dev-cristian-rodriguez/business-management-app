"use client";

import { useState } from "react";
import type { PartyBrief, ProductPage } from "@/server/queries";
import { CartStep } from "./sale/cart-step";
import { CheckoutStep } from "./sale/checkout-step";
import { ProductStep } from "./sale/product-step";
import type { CartItem, Mode, Step } from "./sale/types";
import { useCart } from "./sale/use-cart";
import { useCheckout } from "./sale/use-checkout";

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
 * Sale / quote / free-sale flow: select products → confirm → checkout. When a sale is queued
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

  if (step === "select") return <ProductStep initialPage={initialPage} cart={cart} backHref={mode === "quote" ? "/cotizaciones" : "/balance"} onNext={() => setStep("confirm")} />;
  if (step === "confirm") return <CartStep mode={mode} cart={cart} onBack={() => setStep("select")} onNext={() => setStep("checkout")} />;
  return <CheckoutStep mode={mode} co={co} count={cart.count} initialClient={initialClient} onBack={mode === "free" ? undefined : () => setStep("confirm")} />;
}
