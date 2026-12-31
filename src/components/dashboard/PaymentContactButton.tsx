"use client";

import { capture } from "@/lib/posthog";

export function PaymentContactButton({
  href,
  paymentStatus,
  remaining,
  className,
  children,
}: {
  href: string;
  paymentStatus: string;
  remaining: number | null;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      onClick={() =>
        capture("order_payment_contact_started", {
          payment_status: paymentStatus,
          remaining_amount: remaining,
        })
      }
    >
      {children}
    </a>
  );
}
