"use client";

import { useI18n } from "@/lib/i18n-client";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { clinic } from "@/content/site";
import styles from "./LeadFormShell.module.css";

/**
 * The working part of every enquiry form: opens the clinic's WhatsApp with the enquiry written in
 * (the visitor presses Send, clinic's wish 2026-12-01) and also sends it to /api/lead/ (Telegram copy, plan D4).
 * The thank-you page (and its Meta Pixel Lead event) is only reached after the enquiry was really sent.
 * Personal data is never put in the URL.
 */
export default function LeadFormShell({
  className,
  thankYouPath,
  children,
}: {
  className?: string;
  thankYouPath?: string;
  children: ReactNode;
}) {
  const { l, t } = useI18n();
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const sending = useRef(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending.current) return;
    sending.current = true;
    setStatus("sending");
    const form = e.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    // Opened now, while the click still counts, or the browser blocks it
    if (!fields.website) window.open(whatsappLink(fields, t), "_blank", "noopener");
    try {
      const res = await fetch("/api/lead/", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...fields, page: window.location.pathname }),
      });
      if (!res.ok) throw new Error(String(res.status));
      if (thankYouPath) {
        router.push(l(thankYouPath));
        return; // stays "sending" until the thank-you page opens
      }
      form.reset();
      setStatus("sent");
    } catch {
      setStatus("failed");
    }
    sending.current = false;
  }

  return (
    <form onSubmit={onSubmit} className={className} aria-busy={status === "sending"}>
      {children}
      {/* Bots fill this in, people never see it */}
      <div className={styles.trap} aria-hidden="true">
        <label>{t("Website")}<input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <p role="status" className={status === "failed" ? styles.failed : styles.status}>
        {status === "sending" && t("Sending…")}
        {status === "sent" && t("Thank you. Our team will contact you as soon as possible.")}
        {status === "failed" && `${t("Sorry, your message was not sent. Please call us on")} ${t(clinic.phoneDisplay)}.`}
      </p>
    </form>
  );
}

const WA_FIELDS: [string, string][] = [
  ["name", "Name"],
  ["fname", "First name"],
  ["lname", "Last name"],
  ["phone", "Phone"],
  ["email", "Email"],
  ["position", "Position"],
  ["missing", "Teeth to replace"],
  ["message", "Message"],
];

/** wa.me link to the clinic with the visitor's own enquiry as the ready message. */
function whatsappLink(fields: Record<string, FormDataEntryValue>, t: (s: string) => string) {
  const lines = WA_FIELDS.flatMap(([name, label]) => {
    const value = typeof fields[name] === "string" ? fields[name].trim() : "";
    return value ? [`${t(label)}: ${value}`] : [];
  });
  const text = [t("Hello, I would like to book an appointment."), "", ...lines].join("\n");
  return `${clinic.whatsapp}?text=${encodeURIComponent(text)}`;
}
