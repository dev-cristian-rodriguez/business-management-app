import { cookies } from "next/headers";
import { VerifyEmailBanner } from "@/components/account/verifyEmailBanner";
import { AppProvider } from "@/components/shell/appProvider";
import { Sidebar, SIDEBAR_COOKIE } from "@/components/shell/sidebar";
import { TopBar } from "@/components/shell/topBar";
import { todayKey } from "@/lib/dates";
import { getUserOnly, requirePage } from "@/server/auth";

export const dynamic = "force-dynamic";

/**
 * Signed-in shell. Mobile: a single 448px column with the bottom nav. Desktop: sidebar + top bar,
 * content up to 1440px wide (each section layout decides how much of it a page uses).
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requirePage();
  const me = await getUserOnly(); // cached per request: same lookup requirePage already did
  const collapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === "collapsed";
  return (
    <AppProvider session={session} today={todayKey()}>
      <div className="md:flex">
        <Sidebar initialCollapsed={collapsed} />
        <div className="min-w-0 flex-1">
          <TopBar />
          {me && !me.emailVerifiedAt ? <VerifyEmailBanner email={me.email} /> : null}
          <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col md:min-h-[calc(100dvh-4rem)] md:max-w-[1440px] md:px-8 xl:px-10">{children}</main>
        </div>
      </div>
    </AppProvider>
  );
}
