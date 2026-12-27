"use client";

import Script from "next/script";
import { openedFromIcon } from "@/lib/home-screen";

// Self-hosted Umami — vercel.json's CSP already allows this origin in
// script-src and connect-src. data-domains limits tracking to the real site,
// so staging/preview deployments and localhost don't get counted. www and the
// old radomski.co.nz address redirect here before the page loads, so they're
// still covered.
//
// Umami can't tell a home-screen visit from a browser one, so those also send
// an event. It goes out once the tracker has loaded, so at most once per page
// load: moving between pages inside the site doesn't load it again.
const Analytics = () => (
  <Script
    src="https://analytics.radomski.co.nz/script.js"
    data-website-id="c5f9b81d-1e6f-4863-98bc-dffa48a21563"
    data-domains="canyoubeatwellington.nz"
    data-performance="true"
    strategy="afterInteractive"
    onLoad={() => {
      if (openedFromIcon(window)) window.umami?.track("home_screen_open");
    }}
  />
);

export default Analytics;
