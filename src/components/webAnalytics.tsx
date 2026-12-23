"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { redactUrl } from "@/lib/analytics";

const beforeSend = (event: BeforeSendEvent): BeforeSendEvent => ({ ...event, url: redactUrl(event.url) });

/** Vercel Web Analytics: counts page views, including client-side navigations. Sets no cookies. */
export function WebAnalytics() {
  return <Analytics beforeSend={beforeSend} />;
}
