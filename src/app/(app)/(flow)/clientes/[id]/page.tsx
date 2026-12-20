import { ContactDetailPage } from "@/components/contact-detail-page";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ContactDetailPage kind="client" id={(await params).id} />;
}
