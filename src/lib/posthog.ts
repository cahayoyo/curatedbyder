"use client";

import posthog from "posthog-js";

export type EventProperties = Record<string, string | number | boolean | null | undefined>;

export function capture(event: string, properties?: EventProperties) {
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY || !process.env.NEXT_PUBLIC_POSTHOG_HOST) {
    return;
  }

  posthog.capture(event, properties);
}

export function captureException(error: unknown, properties?: EventProperties) {
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY || !process.env.NEXT_PUBLIC_POSTHOG_HOST) {
    return;
  }

  posthog.captureException(error, properties);
}
