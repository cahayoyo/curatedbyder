"use client";

import { useEffect, useRef } from "react";
import { capture } from "@/lib/posthog";

export function TrackEventOnMount({
  event,
  properties,
}: {
  event: string;
  properties?: Record<string, string | number | boolean | null | undefined>;
}) {
  const fired = useRef(false);

  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    capture(event, properties);
  }, [event, properties]);

  return null;
}
