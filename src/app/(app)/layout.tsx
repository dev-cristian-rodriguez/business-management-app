import { VerifyEmailBanner } from "@/components/account/verify-email-banner";
import { AppProvider } from "@/components/shell/app-provider";
import { Sidebar } from "@/components/shell/sidebar";
import { todayKey } from "@/lib/dates";
import { getUserOnly, requirePage } from "@/server/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requirePage();
  const me = await getUserOnly(); // cached per request: same lookup requirePage already did
  return (
    <AppProvider session={session} today={todayKey()}>
      <div className="md:flex">
        <Sidebar />
        <div className="min-w-0 flex-1">
          <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col md:max-w-[880px] md:px-8">
            {me && !me.emailVerifiedAt ? <VerifyEmailBanner email={me.email} /> : null}
            {children}
          </main>
        </div>
      </div>
    </AppProvider>
  );
}
