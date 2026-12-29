import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import ShareButtons from "@/components/ShareButtons";
import FediverseHandle from "@/components/FediverseHandle";
import SiteNav from "@/components/SiteNav";
import { pageMetadata } from "@/lib/page-metadata";
import { SEASONS } from "@/utils/rulesStorage";

// Leads with the saying exactly as people search it. Search Console shows the
// slogan searches landing on this page far more than on any other.
export const metadata: Metadata = pageMetadata({
  title: "You Can't Beat Wellington on a Good Day: How Often Is That True?",
  description: "Wellington's most famous weather saying, put on trial. The temperature, wind and rain a day needs to count as a good one in each of the six Wellington seasons.",
  path: "/about",
});

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-yellow-50 to-amber-100">
      <SiteNav current="about" />

      <div className="max-w-2xl mx-auto px-6 py-16">
        <header className="text-center mb-14">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-600 mb-3">
            YCBWOAGD
            <span className="block text-[10px] font-medium tracking-wide text-gray-400 normal-case mt-1">
              You Can&apos;t Beat Wellington On A Good Day
            </span>
          </p>
          <h1 className="text-4xl font-black text-gray-800 mb-2">Why though?</h1>
          <p className="text-gray-500">Wellington&apos;s most famous weather claim, put on trial.</p>
        </header>

        <div className="prose prose-gray max-w-none space-y-6 text-gray-700">
          <p>
            {`"You can't beat Wellington on a good day" (or Welly, if you're local). Wellington's most famous weather saying.
            But how often is it actually true?`}
          </p>
          <p>
            Since 2020, about one day in five has been a good one.{" "}
            <Link href="/wrapped" className="text-amber-700 hover:text-amber-900 underline underline-offset-2">
              Wellington Wrapped
            </Link>{" "}
            has the count for each year.
          </p>
          <p>
            Every day, real weather data for Wellington is fetched and checked against three conditions.
            If all three pass, it&apos;s a good day. If not, well. Wellington.
          </p>

          <h2 className="text-xl font-bold text-gray-800 pt-4">The rules</h2>
          <p>
            Wellington has six seasons, not four, at least according to the locals. The app uses seasonal
            temperature thresholds based on{" "}
            <a href="https://adam.nz/realistic-calendar" data-umami-event="outbound_link" data-umami-event-link="adam_shand_calendar" target="_blank" rel="noopener" className="text-amber-700 hover:text-amber-900 underline underline-offset-2">
              Adam Shand&apos;s Shitsville calendar <ExternalLink className="inline-block w-3.5 h-3.5 ml-0.5" />
            </a>
            , calibrated against six years of actual Wellington weather data. Read the full story behind
            the rule change on{" "}
            <a href="https://radomski.co.nz/blog/shitsville" data-umami-event="outbound_link" data-umami-event-link="blog_shitsville" target="_blank" rel="noopener" className="text-amber-700 hover:text-amber-900 underline underline-offset-2">
              the blog <ExternalLink className="inline-block w-3.5 h-3.5 ml-0.5" />
            </a>. To see where we are in the year right now, check the{" "}
            <Link href="/seasons" className="text-amber-700 hover:text-amber-900 underline underline-offset-2">
              seasons clock
            </Link>.
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-amber-200">
                  <th className="text-left py-2 pr-4 font-semibold text-gray-600">Season</th>
                  <th className="text-left py-2 pr-4 font-semibold text-gray-600">Months</th>
                  <th className="text-left py-2 pr-4 font-semibold text-gray-600">Min temp</th>
                  <th className="text-left py-2 pr-4 font-semibold text-gray-600">Max wind</th>
                  <th className="text-left py-2 font-semibold text-gray-600">Max rain</th>
                </tr>
              </thead>
              <tbody>
                {SEASONS.map(({ label, months, minTemp, maxWind, maxRain }) => (
                  <tr key={label} className="border-b border-amber-100">
                    <td className="py-2 pr-4 font-medium">{label}</td>
                    <td className="py-2 pr-4 text-gray-500">{months.map((m) => MONTHS[m]).join(", ")}</td>
                    <td className="py-2 pr-4">{minTemp}°C</td>
                    <td className="py-2 pr-4">{maxWind} km/h</td>
                    <td className="py-2">{maxRain} mm</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p>
            Autumn gets two rows because the bar drops in May, once it&apos;s properly colder. The wind and
            rain thresholds are the same year-round. Rain is rain, though a trace of it (0.1 mm or less)
            gets let off. And 30 km/h is genuinely light wind for Wellington: the old 20 km/h threshold
            applied to only 12% of all days across six years of data.
          </p>
          <p>
            Some months naturally produce very few good days under these rules, and the rules don&apos;t try
            to paper over that. October manages one about 9% of the time, and Shitsville as a whole (October and
            November) about 16%. That&apos;s not the app being harsh. That&apos;s Wellington being Wellington.
          </p>

          <h2 className="text-xl font-bold text-gray-800 pt-4">Follow on the fediverse or Bluesky</h2>
          <p>
            This site has a Fediverse account that posts whenever it&apos;s a good day, on the first
            day of each season, and when MetService puts out an orange or red warning for Wellington.
            Search for the handle below in Mastodon (or any other ActivityPub-compatible app) and hit follow.
          </p>
          <FediverseHandle />
          <p>
            On Bluesky? The same posts are bridged across as{" "}
            <a href="https://bsky.app/profile/canyoubeat.canyoubeatwellington.nz.ap.brid.gy" data-umami-event="outbound_link" data-umami-event-link="bluesky_bridge" target="_blank" rel="noopener" className="text-amber-700 hover:text-amber-900 underline underline-offset-2 break-all">
              @canyoubeat.canyoubeatwellington.nz.ap.brid.gy <ExternalLink className="inline-block w-3.5 h-3.5 ml-0.5" />
            </a>
            , via Bridgy Fed.
          </p>

          <h2 className="text-xl font-bold text-gray-800 pt-4">Add it to your phone</h2>
          <p>
            You can add this site to your phone&apos;s home screen, like an app. Here&apos;s the{" "}
            <a href="https://radomski.co.nz/blog/can-you-beat-wellington-on-your-mobile" data-umami-event="outbound_link" data-umami-event-link="blog_mobile_guide" target="_blank" rel="noopener" className="text-amber-700 hover:text-amber-900 underline underline-offset-2">
              step-by-step guide <ExternalLink className="inline-block w-3.5 h-3.5 ml-0.5" />
            </a>.
          </p>

          <h2 className="text-xl font-bold text-gray-800 pt-4">Share this</h2>
          <p>
            Got someone who needs convincing you can&apos;t beat Wellington on a good day, or even a bad one? Send them here.
          </p>
          <ShareButtons />
          <p>
            Got a website?{" "}
            <Link href="/embed" className="text-amber-700 hover:text-amber-900 underline underline-offset-2">
              Put today&apos;s verdict on it
            </Link>
            .
          </p>

          <h2 className="text-xl font-bold text-gray-800 pt-4">Support Can You Beat Wellington</h2>
          <p>
            This site is free, has no ads, and is run by one person in Wellington. If it made you smile, you can{" "}
            <a href="https://ko-fi.com/canyoubeatwellington" data-umami-event="outbound_link" data-umami-event-link="kofi" target="_blank" rel="noopener" className="text-amber-700 hover:text-amber-900 underline underline-offset-2">
              help keep it running on Ko-fi <ExternalLink className="inline-block w-3.5 h-3.5 ml-0.5" />
            </a>.
          </p>

          <p className="pt-4 border-t border-amber-200">
            Built by{" "}
            <a href="https://www.radomski.co.nz" data-umami-event="outbound_link" data-umami-event-link="radomski_site" target="_blank" rel="noopener" className="text-amber-700 hover:text-amber-900 underline underline-offset-2">
              Patrick Radomski <ExternalLink className="inline-block w-3.5 h-3.5 ml-0.5" />
            </a>
            , with some AI help. The whole build (and rebuild) story is on{" "}
            <a href="https://radomski.co.nz/blog/tag/can-you-beat-wellington" data-umami-event="outbound_link" data-umami-event-link="blog_build_story" target="_blank" rel="noopener" className="text-amber-700 hover:text-amber-900 underline underline-offset-2">
              the blog <ExternalLink className="inline-block w-3.5 h-3.5 ml-0.5" />
            </a>
            . Say hi on{" "}
            {/* rel="me" so this reciprocates @Pat@mastodon.nz's own "Can you beat
                Wellington?" profile field, which already links here — needed for
                Mastodon's rel=me verification to show that field as verified. */}
            <a href="https://mastodon.nz/@Pat" data-umami-event="outbound_link" data-umami-event-link="mastodon_pat" target="_blank" rel="me noopener" className="text-amber-700 hover:text-amber-900 underline underline-offset-2">
              Mastodon <ExternalLink className="inline-block w-3.5 h-3.5 ml-0.5" />
            </a>.
          </p>
        </div>
      </div>
    </div>
  );
}
