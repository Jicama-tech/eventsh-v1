import { useState } from "react";
import { ArrowRight } from "lucide-react";

import { SeeItInActionSectionProps, ShowcaseEvent } from "../types";
import { Reveal } from "./Reveal";

type Kind = "professional" | "personal" | "conference";

const COPY: Record<Kind, { title: string; blurb: string }> = {
  professional: {
    title: "A trade show",
    blurb: "Stalls on a map. People pick one and pay.",
  },
  personal: {
    title: "A wedding",
    blurb: "Guests reply, rooms and tables sort themselves.",
  },
  conference: {
    title: "A conference",
    blurb: "Passes sold, then scanned at the door.",
  },
};

function imageFor(image: string): string {
  if (image.startsWith("http")) return image;
  return `${__API_URL__}${image.startsWith("/") ? "" : "/"}${image}`;
}

/* ---- drawn previews, used when an event has no screenshot ---- */

const SOLD = new Set(["A1", "A3", "A5", "B2", "B4", "C2", "C5"]);
const STALLS = ["A1","A2","A3","A4","A5","A6","B1","B2","B3","B4","B5","B6","C1","C2","C3","C4","C5","C6"];

function Bar({ url }: { url: string }) {
  return (
    <span className="b">
      <i /><i /><i />
      <em>{url}</em>
    </span>
  );
}

function FloorPreview() {
  return (
    <span className="sg-art" aria-hidden="true">
      <Bar url="events.yourbrand.com/expo-2027" />
      <span className="sg-stalls">
        <b>MAIN STAGE</b>
        {STALLS.map((id) => (
          <s key={id} className={SOLD.has(id) ? "on" : undefined}>{id}</s>
        ))}
      </span>
    </span>
  );
}

function GuestPreview() {
  const rows: [string, string, string][] = [
    ["RS", "Rohit & family", "4 coming"],
    ["MP", "Meera Patel", "2 coming"],
    ["AK", "Anand Kumar", "6 coming"],
    ["DS", "Divya Shah", "1 coming"],
  ];
  return (
    <span className="sg-art" aria-hidden="true">
      <Bar url="events.yourname.com/wedding" />
      <span className="sg-list">
        {rows.map(([i, n, c]) => (
          <p key={n}><u>{i}</u>{n}<em>{c}</em></p>
        ))}
      </span>
    </span>
  );
}

const QR = (() => {
  let s = 4242;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  return Array.from({ length: 100 }, () => rnd() > 0.48);
})();

function CheckinPreview() {
  const scans: [string, string][] = [
    ["A. Okonkwo", "Delegate"],
    ["M. Silva", "Speaker"],
    ["R. Haddad", "Visitor"],
  ];
  return (
    <span className="sg-art" aria-hidden="true">
      <Bar url="events.yourbrand.com/summit/check-in" />
      <span className="sg-qrbox">
        <span className="sg-qr">
          {QR.map((on, i) => <i key={i} className={on ? "on" : undefined} />)}
        </span>
        <span className="sg-list" style={{ padding: 0 }}>
          {scans.map(([n, r]) => (
            <p key={n}><u>✓</u>{n}<em>{r}</em></p>
          ))}
        </span>
      </span>
    </span>
  );
}

const PREVIEW: Record<Kind, () => JSX.Element> = {
  professional: FloorPreview,
  personal: GuestPreview,
  conference: CheckinPreview,
};

function startFree() {
  window.location.assign("/organizer/login");
}

function Card({
  kind,
  event,
  onOpenDemo,
  onOpenDemoDashboard,
}: {
  kind: Kind;
  event?: ShowcaseEvent;
  onOpenDemo: (id: string) => void;
  onOpenDemoDashboard: (id: string) => void;
}) {
  const [broken, setBroken] = useState(false);
  const copy = COPY[kind];
  const Preview = PREVIEW[kind];
  const live = Boolean(event);
  const open = () => (event ? onOpenDemoDashboard(event._id) : startFree());

  return (
    <div className="sg-demo">
      <button
        type="button"
        className="sg-shot"
        onClick={open}
        aria-label={
          live
            ? `Open the demo dashboard for ${event?.title || copy.title}`
            : `Start an event like ${copy.title}`
        }
      >
        {event?.image && !broken ? (
          <img
            src={imageFor(event.image)}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setBroken(true)}
          />
        ) : (
          <Preview />
        )}
        <span className="sg-tag">{live ? "Live demo" : "Preview"}</span>
      </button>
      <div className="sg-demo-b">
        <h3>{event?.title || copy.title}</h3>
        <p>{event?.showcaseBlurb || copy.blurb}</p>
        <button type="button" className="sg-go" onClick={open}>
          {live ? "Open the dashboard" : "Make one like this"}{" "}
          <ArrowRight size={15} />
        </button>
        {event && (
          <button
            type="button"
            className="sg-second"
            onClick={() => onOpenDemo(event._id)}
          >
            or see it as a guest →
          </button>
        )}
      </div>
    </div>
  );
}

export function SeeItInAction({
  showcaseEvents,
  onOpenDemo,
  onOpenDemoDashboard,
}: SeeItInActionSectionProps) {
  const personal = showcaseEvents.find((e) => e.showcaseKind === "personal");
  const pros = showcaseEvents.filter((e) => e.showcaseKind !== "personal");
  const slots: { kind: Kind; event?: ShowcaseEvent }[] = [
    { kind: "professional", event: pros[0] },
    { kind: "personal", event: personal },
    { kind: "conference", event: pros[1] },
  ];
  const featured = new Set(slots.map((s) => s.event?._id).filter(Boolean));
  const extras = showcaseEvents.filter((e) => !featured.has(e._id));
  const cards = [
    ...slots.map((s) => ({ key: s.kind as string, kind: s.kind, event: s.event })),
    ...extras.map((e) => ({
      key: e._id,
      kind: (e.showcaseKind === "personal" ? "personal" : "professional") as Kind,
      event: e,
    })),
  ];

  return (
    <section className="sg-sec" id="demos">
      <div className="sg-wrap">
        <Reveal>
          <div className="sg-head">
            <p className="sg-eyebrow">See it working</p>
            <h2 className="sg-h2">
              Poke at a <em>real one</em>.
            </h2>
            <p className="sg-lede">
              Open the organizer dashboard behind these demo events. Look
              around freely; nothing can be changed.
            </p>
          </div>
        </Reveal>
        <Reveal delay={80}>
          <div className="sg-demos">
            {cards.map((c) => (
              <Card
                key={c.key}
                kind={c.kind}
                event={c.event}
                onOpenDemo={onOpenDemo}
                onOpenDemoDashboard={onOpenDemoDashboard}
              />
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
