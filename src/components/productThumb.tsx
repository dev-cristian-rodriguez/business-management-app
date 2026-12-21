import {
  Apple,
  Banana,
  Bean,
  Beef,
  Beer,
  Bird,
  Bone,
  Book,
  Boxes,
  CakeSlice,
  Candy,
  Carrot,
  Cherry,
  Citrus,
  Coffee,
  Cookie,
  Croissant,
  CupSoda,
  Drumstick,
  Egg,
  EggFried,
  Fish,
  Flower,
  Gift,
  Grape,
  Ham,
  Hammer,
  Leaf,
  Lightbulb,
  Milk,
  Package,
  PawPrint,
  Pill,
  Pizza,
  Sandwich,
  Scissors,
  Shirt,
  ShoppingBag,
  Shovel,
  Smartphone,
  Soup,
  Sparkles,
  SprayCan,
  Sprout,
  Syringe,
  Tag,
  Tractor,
  Utensils,
  Wheat,
  Wine,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { createElement } from "react";
import type { ProductIcon } from "@/lib/catalog";
import { cn } from "./ui/core";

/** Icons a product can pick (keys: PRODUCT_ICONS in src/lib/catalog.ts). */
export const PRODUCT_ICON: Record<ProductIcon, LucideIcon> = {
  package: Package,
  boxes: Boxes,
  "shopping-bag": ShoppingBag,
  gift: Gift,
  tag: Tag,
  egg: Egg,
  "egg-fried": EggFried,
  bird: Bird,
  drumstick: Drumstick,
  beef: Beef,
  ham: Ham,
  fish: Fish,
  milk: Milk,
  wheat: Wheat,
  bean: Bean,
  sprout: Sprout,
  leaf: Leaf,
  flower: Flower,
  carrot: Carrot,
  apple: Apple,
  banana: Banana,
  citrus: Citrus,
  grape: Grape,
  cherry: Cherry,
  croissant: Croissant,
  "cake-slice": CakeSlice,
  cookie: Cookie,
  candy: Candy,
  pizza: Pizza,
  sandwich: Sandwich,
  soup: Soup,
  utensils: Utensils,
  coffee: Coffee,
  "cup-soda": CupSoda,
  beer: Beer,
  wine: Wine,
  "paw-print": PawPrint,
  bone: Bone,
  tractor: Tractor,
  shovel: Shovel,
  pill: Pill,
  syringe: Syringe,
  "spray-can": SprayCan,
  sparkles: Sparkles,
  scissors: Scissors,
  shirt: Shirt,
  wrench: Wrench,
  hammer: Hammer,
  lightbulb: Lightbulb,
  smartphone: Smartphone,
  book: Book,
};

/** Fallback for products without a photo or a chosen icon, guessed from the product's category or name. */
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

/** The icon a product shows without a photo: the one it picked, else a guess from its name/category. */
export function productIconFor(icon: string | null | undefined, name: string, category?: string | null): LucideIcon {
  if (icon && icon in PRODUCT_ICON) return PRODUCT_ICON[icon as ProductIcon];
  const text = `${category ?? ""} ${name}`;
  return GUESS.find(([re]) => re.test(text))?.[1] ?? Package;
}

export function ProductThumb({
  imageId,
  icon,
  name,
  category,
  size = "md",
  className,
}: {
  imageId: string | null;
  icon?: string | null;
  name: string;
  category?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const dim = size === "lg" ? "h-24 w-24" : size === "sm" ? "h-10 w-10" : "h-[72px] w-[72px]";
  const tint = TINTS[[...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTS.length];
  return (
    <span className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-xl", !imageId && cn(tint, "dark:bg-white/5 dark:text-muted"), dim, className)}>
      {imageId ? (
        // eslint-disable-next-line @next/next/no-img-element -- /api/files needs the session cookie, which the next/image optimizer does not forward
        <img src={`/api/files/${imageId}`} alt={name} className="h-full w-full object-cover" loading="lazy" />
      ) : (
        createElement(productIconFor(icon, name, category), { size: size === "sm" ? 18 : size === "lg" ? 34 : 26, strokeWidth: 1.8, "aria-hidden": true })
      )}
    </span>
  );
}
