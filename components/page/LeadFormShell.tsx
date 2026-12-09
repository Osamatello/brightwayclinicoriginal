"use client";

import { useI18n } from "@/lib/i18n-client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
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
  const { l, t, lang } = useI18n();
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed" | "robot">("idle");
  const sending = useRef(false);
  const captchaBox = useRef<HTMLDivElement>(null);
  const captchaId = useRef<number | null>(null);
  const captchaBlocked = useRef(false);

  // "I'm not a robot" box (reCAPTCHA v2), shown only once NEXT_PUBLIC_RECAPTCHA_SITE_KEY is set
  useEffect(() => {
    const box = captchaBox.current;
    if (!SITE_KEY || !box) return;
    let gone = false;
    loadRecaptcha(lang).then((g) => {
      if (gone || captchaId.current !== null) return;
      captchaId.current = g.render(box, { sitekey: SITE_KEY, callback: () => setStatus((s) => (s === "robot" ? "idle" : s)) });
    }, () => { captchaBlocked.current = true; });
    return () => { gone = true; };
  }, [lang]);

  function captchaToken() {
    // No box (no key, or Google's script blocked): send anyway, the server decides
    if (!SITE_KEY || captchaBlocked.current) return "";
    return captchaId.current === null ? null : window.grecaptcha?.getResponse(captchaId.current) || null;
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending.current) return;
    const form = e.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const captcha = fields.website ? "" : captchaToken();
    if (captcha === null) {
      setStatus("robot");
      return;
    }
    sending.current = true;
    setStatus("sending");
    // Opened now, while the click still counts, or the browser blocks it
    if (!fields.website) window.open(whatsappLink(fields, t), "_blank", "noopener");
    try {
      const res = await fetch("/api/lead/", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...fields, captcha, page: window.location.pathname }),
      });
      // A box ticket works once: a new tick is needed for the next enquiry
      if (captchaId.current !== null) window.grecaptcha?.reset(captchaId.current);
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
      <CaptchaSlot.Provider value={captchaBox}>{children}</CaptchaSlot.Provider>
      {/* Bots fill this in, people never see it */}
      <div className={styles.trap} aria-hidden="true">
        <label>{t("Website")}<input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <p role="status" className={status === "failed" || status === "robot" ? styles.failed : styles.status}>
        {status === "robot" && t("Please tick the box to confirm you are not a robot.")}
        {status === "sending" && t("Sending…")}
        {status === "sent" && t("Thank you. Our team will contact you as soon as possible.")}
        {status === "failed" && `${t("Sorry, your message was not sent. Please call us on")} ${t(clinic.phoneDisplay)}.`}
      </p>
    </form>
  );
}

const SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY?.trim() ?? "";

const CaptchaSlot = createContext<RefObject<HTMLDivElement | null> | null>(null);

/** Where the "I'm not a robot" box sits in a form: put it just above the send button. */
export function LeadFormCaptcha() {
  const box = useContext(CaptchaSlot);
  return SITE_KEY && box ? <div ref={box} className={styles.captcha} /> : null;
}

type Grecaptcha = {
  render: (el: HTMLElement, opts: { sitekey: string; callback?: () => void }) => number;
  getResponse: (id: number) => string;
  reset: (id: number) => void;
};
declare global {
  interface Window { grecaptcha?: Grecaptcha; brightwayRecaptchaReady?: () => void }
}

let recaptchaLoading: Promise<Grecaptcha> | null = null;

/** Google's script is fetched once, only on pages that have a form, in the page's language. */
function loadRecaptcha(lang: string) {
  recaptchaLoading ??= new Promise<Grecaptcha>((resolve, reject) => {
    window.brightwayRecaptchaReady = () => resolve(window.grecaptcha!);
    const script = document.createElement("script");
    script.src = `https://www.google.com/recaptcha/api.js?render=explicit&onload=brightwayRecaptchaReady&hl=${lang}`;
    script.async = true;
    script.onerror = () => { recaptchaLoading = null; reject(new Error("reCAPTCHA did not load")); };
    document.head.appendChild(script);
  });
  return recaptchaLoading;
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
