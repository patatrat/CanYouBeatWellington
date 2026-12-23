import type { Metadata } from "next";
import CopyCode from "@/components/CopyCode";
import SiteNav from "@/components/SiteNav";
import { pageMetadata } from "@/lib/page-metadata";
import { EMBED_CODE, LINK_CODE, WIDGET_HEIGHT, WIDGET_WIDTH } from "@/lib/widget-html";

export const metadata: Metadata = pageMetadata({
  title: "Free Wellington Weather Widget for Your Website — Can You Beat Wellington?",
  description: "Put today's verdict on your own website. A small, free Wellington weather widget that updates itself every day. Copy one line of code and paste it in.",
  path: "/embed",
});

const STEPS = [
  { site: "WordPress", how: "Edit the page, add a “Custom HTML” block and paste the code into it." },
  { site: "Squarespace", how: "Add an “Embed” block, choose the code option and paste the code in." },
  { site: "Wix", how: "Add an “Embed HTML” element and paste the code in." },
  { site: "Your own HTML", how: "Paste it wherever you want the widget to appear." },
];

export default function EmbedPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-yellow-50 to-amber-100">
      <SiteNav current="embed" />

      <div className="max-w-2xl mx-auto px-6 py-16">
        <header className="text-center mb-10">
          <h1 className="text-4xl font-black text-gray-800 mb-2">Put it on your site</h1>
          <p className="text-gray-500">Today&apos;s verdict, on your own website. It&apos;s free and updates itself.</p>
        </header>

        <div className="space-y-6 text-gray-700">
          {/* Same frame as EMBED_CODE, but from this deployment, so previews
              show their own version. */}
          <iframe
            src="/widget"
            title="Can you beat Wellington today?"
            width={WIDGET_WIDTH}
            height={WIDGET_HEIGHT}
            className="mx-auto block max-w-full rounded-xl border-0 shadow-lg"
          />

          <h2 className="text-xl font-bold text-gray-800 pt-4">Copy this code</h2>
          <CopyCode code={EMBED_CODE} label="widget code" kind="widget" />

          <h2 className="text-xl font-bold text-gray-800 pt-4">Paste it into your site</h2>
          <ul className="space-y-2">
            {STEPS.map(({ site, how }) => (
              <li key={site}>
                <strong className="text-gray-800">{site}:</strong> {how}
              </li>
            ))}
          </ul>

          <h2 className="text-xl font-bold text-gray-800 pt-4">Good to know</h2>
          <ul className="list-disc pl-5 space-y-2">
            <li>It has no ads, cookies or tracking.</li>
            <li>It shrinks to fit narrow columns. If the text gets cut off, make the height number in the code bigger.</li>
            <li>The date is on the card, so your visitors can see which day it&apos;s for.</li>
            <li>Clicking it opens this site in a new tab, where people can vote on the verdict.</li>
          </ul>

          <h2 className="text-xl font-bold text-gray-800 pt-4">Widget not showing?</h2>
          <p>
            Some website plans don&apos;t allow embedded frames, and remove the code when you save.
            A plain link works anywhere:
          </p>
          <CopyCode code={LINK_CODE} label="link code" kind="link" />
        </div>
      </div>
    </div>
  );
}
