"use client";

import dynamic from "next/dynamic";
import HeroSection from "./HeroSection";
import LazyHydrate from "./LazyHydrate";
import SponsorSection from "@/sponsor/landing/SponsorSection";
import { SPONSOR_ENABLED } from "@/sponsor/config";
import { useQuiet } from "@/lib/quiet";
import { CHRISTMAS } from "@/lib/season";

/*
 * What sits below the first screen is its own chunk. It is still rendered on
 * the server — the HTML, and everything a crawler reads, is unchanged — but
 * React hydrates each of these in a task of its own once its code arrives,
 * rather than all of them inside the one long task that wakes the page up.
 * On a phone that is the difference between the page answering at once and
 * a few hundred milliseconds of nothing.
 */
const DropSection = dynamic(() => import("./christmas/drop/DropSection"));
const UniqueSection = dynamic(() => import("./UniqueSection"));
const Testimonials = dynamic(() => import("./Testimonials"));
const SiteFooter = dynamic(() => import("./SiteFooter"));
/* none of these has anything to show at first: their code is fetched once the page is on screen and quiet */
const SiteRail = dynamic(() => import("./SiteRail"), { ssr: false });
const LenisScroll = dynamic(() => import("./LenisScroll"), { ssr: false });
const SupportCard = dynamic(() => import("./SupportCard"), { ssr: false });

/**
 * The landing page.
 *
 * The wrapper owns the type scale and every colour token, so the hero and the
 * sections under it share one system rather than each carrying its own — the
 * hero is the reference the rest is measured against.
 */
export default function DemoLanding() {
  const quiet = useQuiet();
  return (
    <div className="site landing cards-v2">
      <HeroSection />
      {CHRISTMAS && <DropSection />}
      {/* with the drop above it the shelf is a long way down, so it too waits until someone is on their way */}
      {CHRISTMAS ? (
        <LazyHydrate>
          <UniqueSection />
        </LazyHydrate>
      ) : (
        <UniqueSection />
      )}
      {/* far below the first screen: server-rendered as ever, hydrated as they come near */}
      <LazyHydrate>
        <Testimonials />
      </LazyHydrate>
      {/*
        Parked until sponsor/config.ts switches it on. Far below the first
        screen, like the sections around it: server-rendered for everyone,
        hydrated only as it comes near, so React's work on its markup is not
        part of the page's start-up.
      */}
      {SPONSOR_ENABLED && (
        <LazyHydrate>
          <SponsorSection />
        </LazyHydrate>
      )}
      <LazyHydrate>
        <SiteFooter />
      </LazyHydrate>
      {quiet && <SiteRail />}
      {quiet && <LenisScroll />}
      {/*
        The GitHub star note, only while sponsoring is parked
        (sponsor/config.ts). With sponsoring on, the landing asks for nothing
        in a popup: the Sponsor section and the nav link do that job.
      */}
      {!SPONSOR_ENABLED && <SupportCard />}
    </div>
  );
}
