import {
  Armchair,
  Banknote,
  Briefcase,
  Building2,
  CreditCard,
  Fuel,
  Home,
  Landmark,
  Megaphone,
  Package,
  Phone,
  Receipt,
  Shield,
  Shapes,
  Truck,
  Users,
  Utensils,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { PaymentMethod } from "@prisma/client";

export const CATEGORY_ICON: Record<string, LucideIcon> = {
  package: Package,
  home: Home,
  users: Users,
  zap: Zap,
  truck: Truck,
  wrench: Wrench,
  megaphone: Megaphone,
  armchair: Armchair,
  briefcase: Briefcase,
  landmark: Landmark,
  receipt: Receipt,
  utensils: Utensils,
  fuel: Fuel,
  phone: Phone,
  shield: Shield,
};
export function CategoryIcon({ icon, size = 18, className }: { icon: string; size?: number; className?: string }) {
  const I = CATEGORY_ICON[icon] ?? Receipt;
  return <I size={size} className={className} />;
}

/** Brand-neutral marks for payment methods (wallet apps get a colored monogram). */
export function MethodIcon({ method, size = 28 }: { method: PaymentMethod; size?: number }) {
  switch (method) {
    case "CASH":
      return <Banknote size={size} strokeWidth={1.75} />;
    case "CARD":
      return <CreditCard size={size} strokeWidth={1.75} />;
    case "TRANSFER":
      return <Building2 size={size} strokeWidth={1.75} />;
    case "NEQUI":
      return (
        <span className="flex items-center justify-center rounded-lg bg-[#2b0a3d] font-black text-white" style={{ width: size, height: size, fontSize: size * 0.5 }}>
          N
        </span>
      );
    case "DAVIPLATA":
      return (
        <span className="flex items-center justify-center rounded-lg bg-[#d6001c] font-black text-white" style={{ width: size, height: size, fontSize: size * 0.5 }}>
          D
        </span>
      );
    default:
      return <Shapes size={size} strokeWidth={1.75} />;
  }
}
