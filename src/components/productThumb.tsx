import { Package } from "lucide-react";
import { cn } from "./ui/core";

export function ProductThumb({ imageId, name, size = "md", className }: { imageId: string | null; name: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const dim = size === "lg" ? "h-24 w-24" : size === "sm" ? "h-10 w-10" : "h-[72px] w-[72px]";
  return (
    <span className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-surface to-line/60 text-subtle", dim, className)}>
      {imageId ? (
        // eslint-disable-next-line @next/next/no-img-element -- /api/files needs the session cookie, which the next/image optimizer does not forward
        <img src={`/api/files/${imageId}`} alt={name} className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <span className="flex flex-col items-center">
          {size === "sm" ? <Package size={18} /> : <span className="text-lg font-bold text-muted">{name.slice(0, 2).toUpperCase()}</span>}
        </span>
      )}
    </span>
  );
}
