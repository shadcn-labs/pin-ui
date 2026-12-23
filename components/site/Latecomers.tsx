"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useQuiet } from "@/lib/quiet";
import { TOAST_PAGES } from "./star-toast-pages";

const BlocxGate = dynamic(() => import("./BlocxGate"), { ssr: false });
const StarToast = dynamic(() => import("./StarToast"), { ssr: false });

/**
 * What lives on every page and is needed by none of them to start: the way in
 * to Blocx, and the "Liking Pin UI so far?" toast. Their code is fetched once
 * the page is up and quiet, so it is never part of what a visitor waits for —
 * and the toast's only once they reach a page that shows it.
 *
 * It sits in the root layout, so both survive the change of page.
 */
export default function Latecomers() {
  const pathname = usePathname() ?? "";
  const quiet = useQuiet();
  /* once it has been wanted it stays, and remembers having been put away */
  const [toast, setToast] = useState(false);

  useEffect(() => {
    if (TOAST_PAGES.has(pathname)) setToast(true);
  }, [pathname]);

  if (!quiet) return null;
  return (
    <>
      <BlocxGate />
      {toast && <StarToast />}
    </>
  );
}
