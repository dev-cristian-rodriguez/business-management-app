import { ContactDetailPage } from "@/components/contactDetailPage";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ limit?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  return <ContactDetailPage kind="supplier" id={id} limit={sp.limit} />;
}
