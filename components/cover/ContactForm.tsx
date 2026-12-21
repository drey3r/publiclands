"use client";

// The cover's contact form: name, email and a message, to the address in ./content.ts (build.form.to).
// With NEXT_PUBLIC_CONTACT_KEY set (a Web3Forms access key tied to that address) the browser posts straight to the
// relay, and the visitor's address is the reply-to. Without it, Send opens the visitor's own mail app with the
// message filled in, so the form is never dead. No account, no database, nothing kept here.
import { useRef, useState } from "react";
import { COVER as C } from "./content";

const KEY = process.env.NEXT_PUBLIC_CONTACT_KEY ?? "";
const RELAY = "https://api.web3forms.com/submit";
/** A person takes longer than this to fill in three fields. */
const TOO_FAST_MS = 3000;
const F = C.build.form;

export default function ContactForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed" | "mailto">("idle");
  const opened = useRef(Date.now());
  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const d = new FormData(form);
    const name = String(d.get("name") ?? "").trim(), email = String(d.get("email") ?? "").trim(), message = String(d.get("message") ?? "").trim();
    if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { form.reportValidity(); return; }
    // A filled trap field, or a form sent the moment it appeared: not a person. It is told it worked, and nothing is sent.
    if (String(d.get("company") ?? "") || Date.now() - opened.current < TOO_FAST_MS) { setState("sent"); return; }
    const subject = F.subject.replace("{name}", name);
    if (!KEY) {
      window.location.href = `mailto:${F.to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${message}\n\n${name}\n${email}`)}`;
      setState("mailto");
      return;
    }
    setState("sending");
    try {
      const body = new FormData();
      for (const [k, v] of Object.entries({ access_key: KEY, subject, from_name: "publiclands.dev", name, email, message })) body.append(k, v);
      const r = await fetch(RELAY, { method: "POST", body, headers: { Accept: "application/json" } });
      const j = (await r.json().catch(() => null)) as { success?: boolean } | null;
      if (!r.ok || !j?.success) throw new Error(String(r.status));
      form.reset();
      setState("sent");
    } catch {
      setState("failed");
    }
  };
  return (
    <form className="cv-form" id="cover-contact" onSubmit={onSubmit} data-relay={KEY ? "on" : "mailto"} data-state={state} noValidate={false}>
      <h3>{F.title}</h3>
      <input name="name" placeholder={F.name} aria-label={F.name} required autoComplete="name" maxLength={120} />
      <input name="email" type="email" placeholder={F.email} aria-label={F.email} required autoComplete="email" maxLength={200} />
      <textarea name="message" rows={3} placeholder={F.message} aria-label={F.message} required maxLength={4000} />
      {/* The trap: off-screen, out of the tab order, and not for people. */}
      <input name="company" tabIndex={-1} autoComplete="off" aria-hidden className="cv-trap" />
      <div className="cv-form-foot">
        <button type="submit" className="cv-cta cv-cta-small" disabled={state === "sending"}>{state === "sending" ? F.sending : F.button}</button>
        <p role="status" data-kind={state}>{state === "sent" ? F.sent : state === "failed" ? F.failed : state === "mailto" ? F.mailto : ""}</p>
      </div>
    </form>
  );
}
