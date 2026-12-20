import { Apple, Beef, Croissant, Egg, Package, Pill, Shirt, Sparkles, Wrench, type LucideIcon } from "lucide-react";
import { cn } from "./ui/core";

/** Placeholder icon for products without a photo, guessed from the product's category or name. */
const GUESS: [RegExp, LucideIcon][] = [
  [/huevo|egg|ovo|cubeta|gallina|pollo|chicken|frango/i, Egg],
  [/carne|res|cerdo|beef|pork|meat|chorizo|costilla/i, Beef],
  [/pan|bread|panader|bakery|torta|cake/i, Croissant],
  [/fruta|verdura|fruit|veg|fruta|legume/i, Apple],
  [/ropa|camis|cloth|shirt|roupa/i, Shirt],
  [/droga|farmac|pharm|medic|pill/i, Pill],
  [/herram|ferreter|tool|hardware/i, Wrench],
  [/belleza|beauty|cosm|uñas|nail/i, Sparkles],
];
const TINTS = ["bg-amber-100 text-amber-700", "bg-emerald-100 text-emerald-700", "bg-sky-100 text-sky-700", "bg-rose-100 text-rose-700", "bg-violet-100 text-violet-700", "bg-orange-100 text-orange-700", "bg-teal-100 text-teal-700"];

export function ProductThumb({ imageId, name, category, size = "md", className }: { imageId: string | null; name: string; category?: string | null; size?: "sm" | "md" | "lg"; className?: string }) {
  const dim = size === "lg" ? "h-24 w-24" : size === "sm" ? "h-10 w-10" : "h-[72px] w-[72px]";
  const text = `${category ?? ""} ${name}`;
  const Icon = GUESS.find(([re]) => re.test(text))?.[1] ?? Package;
  const tint = TINTS[[...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTS.length];
  return (
    <span className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-xl", !imageId && cn(tint, "dark:bg-white/5 dark:text-muted"), dim, className)}>
      {imageId ? (
        // eslint-disable-next-line @next/next/no-img-element -- /api/files needs the session cookie, which the next/image optimizer does not forward
        <img src={`/api/files/${imageId}`} alt={name} className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <Icon size={size === "sm" ? 18 : size === "lg" ? 34 : 26} strokeWidth={1.8} aria-hidden />
      )}
    </span>
  );
}
