import { ContactDetailPage } from "@/components/contact-detail-page";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ limite?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  return <ContactDetailPage kind="supplier" id={id} limite={sp.limite} />;
}
