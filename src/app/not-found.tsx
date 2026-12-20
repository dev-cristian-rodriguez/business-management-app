import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/core";

export default function NotFound() {
  return (
    <div className="flex min-h-[60dvh] items-center justify-center">
      <EmptyState title="No encontramos esta página" message="Puede que el registro haya sido eliminado o pertenezca a otro negocio." action={<ButtonLink href="/">Ir al inicio</ButtonLink>} />
    </div>
  );
}
