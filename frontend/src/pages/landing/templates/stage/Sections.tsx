import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Plus } from "lucide-react";

import { startDemoDashboard } from "@/lib/demoDashboard";
import { LANGUAGES } from "@/lib/slidesLanguages";

import { FAQS, STATS, STEPS, VALUES } from "../eventshub/data";
import { FloorPlay } from "./FloorPlay";
import { ProfitMeter } from "./ProfitMeter";
import { Reveal } from "./Reveal";
import { Ticker } from "./Ticker";

function Head({
  eyebrow,
  title,
  intro,
}: {
  eyebrow: string;
  title: React.ReactNode;
  intro?: string;
}) {
  return (
    <Reveal>
      <div className="sg-head">
        <p className="sg-eyebrow">{eyebrow}</p>
        <h2 className="sg-h2">{title}</h2>
        {intro && <p className="sg-lede">{intro}</p>}
      </div>
    </Reveal>
  );
}

/* ---------------- stat strip + who it is for ---------------- */

const AUDIENCES = [
  {
    tab: "Expos & trade shows",
    title: "Sell the floor, not spreadsheets.",
    text: "Draw the hall, price the stalls and let exhibitors pick one on the map and pay.",
    points: [
      "Venue layout designer: halls, aisles, stages, stalls",
      "A clickable floor plan with tiered prices",
      "Power and Wi-Fi priced into checkout",
      "A separate form for exhibitors, visitors and sponsors",
      "Supplier quotes and purchase orders",
      "Income, expense and net position, live",
    ],
  },
  {
    tab: "Conferences",
    title: "Passes sold, then scanned at the door.",
    text: "Run delegates, speakers and sponsors from one place, with a timeline everyone can follow.",
    points: [
      "Delegate passes, free or paid",
      "Speaker applications with an approval step",
      "Sponsor packages and sponsor forms",
      "An event timeline with owners and dates",
      "QR check-in at the gate",
      "Participant lists you can search and export",
    ],
  },
  {
    tab: "Weddings & personal",
    title: "The same system, in a softer voice.",
    text: "RSVPs, rooms and tables sort themselves, and the family sees the budget as it moves.",
    points: [
      "RSVP links that guests answer themselves",
      "Room allotment for out-of-town guests",
      "Round-table seating with a plan to follow",
      "A ceremony timeline for every ritual and meal",
      "A shared gallery for everyone's photos",
      "An assistant you can ask about your guests",
    ],
  },
  {
    tab: "Workshops & more",
    title: "Caps, approvals and coupons built in.",
    text: "Fill a room without overbooking it, and reward the people who bring others.",
    points: [
      "Capacity caps for each session",
      "Approval gates before anyone is confirmed",
      "Coupon links you can share with one tap",
      "Agents with their own referral links",
      "Dynamic QR, bank transfer, cards and wallets",
      "Custom fields for each role",
    ],
  },
];

export function Replaces() {
  const [i, setI] = useState(0);
  const a = AUDIENCES[i];
  return (
    <>
      <Ticker />
      <div className="sg-stats">
        <div className="sg-wrap">
          <ul>
            {STATS.map((s) => (
              <li key={s.t}>
                <b>{s.n}</b>
                <span>{s.t}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <section className="sg-sec" id="who">
        <div className="sg-wrap">
          <Head
            eyebrow="Built for"
            title={
              <>
                One platform. <em>Every</em> kind of event.
              </>
            }
            intro="Pick the kind of event you run and see what is ready on day one."
          />
          <Reveal delay={80}>
            <div className="sg-tabs" role="tablist">
              {AUDIENCES.map((x, n) => (
                <button
                  key={x.tab}
                  type="button"
                  role="tab"
                  className="sg-tab"
                  aria-selected={n === i}
                  onClick={() => setI(n)}
                >
                  {x.tab}
                </button>
              ))}
            </div>
            <div className="sg-panel" key={i} role="tabpanel">
              <div>
                <h3>{a.title}</h3>
                <p>{a.text}</p>
                <div className="row">
                  <button
                    type="button"
                    className="sg-btn p"
                    onClick={() => startDemoDashboard()}
                  >
                    See it working <ArrowRight size={16} className="nudge" />
                  </button>
                </div>
              </div>
              <ul className="sg-checks">
                {a.points.map((p) => (
                  <li key={p}>
                    <Check size={16} />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}

/* ---------------- marquee + the twelve capabilities ---------------- */

const ROW_A = ["Expo", "प्रदर्शनी", "પ્રદર્શન", "கண்காட்சி", "ప్రదర్శన", "প্রদর্শনী", "ಪ್ರದರ್ಶನ", "പ്രദർശനം", "ਪ੍ਰਦਰਸ਼ਨੀ"];
const ROW_B = ["Wedding", "विवाह", "લગ્ન", "திருமணம்", "పెళ్లి", "বিয়ে", "ಮದುವೆ", "വിവാഹം", "ਵਿਆਹ"];

function Marquee({ words, reverse }: { words: string[]; reverse?: boolean }) {
  return (
    <div className={`sg-marq${reverse ? " rev" : ""}`} aria-hidden="true">
      <div className="sg-marq-t">
        {[0, 1].map((k) => (
          <div key={k}>
            {words.map((w, n) => (
              <span key={`${k}-${n}`} className={n % 3 === 1 ? "i" : undefined}>
                {w}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Modules() {
  return (
    <section className="sg-sec" id="features">
      <div className="sg-wrap">
        <Reveal>
          <div style={{ marginBottom: "3.5rem" }}>
            <Marquee words={ROW_A} />
            <Marquee words={ROW_B} reverse />
          </div>
        </Reveal>
        <Head
          eyebrow="Everything under one link"
          title={
            <>
              Twelve things you used to <em>juggle</em>.
            </>
          }
          intro="No add-ons to buy separately. Pick a format and each of these is already switched on."
        />
        <Reveal delay={80}>
          <div className="sg-grid">
            {VALUES.map((v, n) => (
              <div key={v.t} className={`sg-feat${v.lead ? " lead" : ""}`}>
                <span className="n">{String(n + 1).padStart(2, "0")}</span>
                <h3>{v.t}</h3>
                <p>{v.d}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------------- the slides, in eleven languages ---------------- */

export function Screens() {
  return (
    <>
      <FloorPlay />
      <ProfitMeter />
      <Slides />
    </>
  );
}

function Slides() {
  return (
    <section className="sg-sec band" id="slides">
      <div className="sg-wrap">
        <Reveal>
          <div className="sg-promo">
            <div>
              <p className="sg-eyebrow">Present it</p>
              <h2 className="sg-h2">
                A 13-slide tour, in <em>your</em> language.
              </h2>
              <p className="sg-lede">
                A plain-language walkthrough you can open in the browser and
                show to your team or your client. English and ten Indian
                languages, including Urdu.
              </p>
              <div className="sg-chips">
                {LANGUAGES.map((l) => (
                  <Link key={l.name} to={`/slides?lang=${l.name.toLowerCase()}`}>
                    {l.native}
                  </Link>
                ))}
              </div>
              <div className="sg-cta-row" style={{ justifyContent: "flex-start" }}>
                <Link to="/slides" className="sg-btn accent">
                  Open the slides <ArrowRight size={16} className="nudge" />
                </Link>
              </div>
            </div>
            <div className="sg-deck" aria-hidden="true">
              <i />
              <i />
              <div className="face">
                <small>13 SLIDES · 11 LANGUAGES</small>
                <h4>Eventsh</h4>
                <p>Your whole event, on one link</p>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------------- rollout + FAQ ---------------- */

export function HowItWorks() {
  return (
    <section className="sg-sec band" id="faq">
      <div className="sg-wrap">
        <Head
          eyebrow="Rollout"
          title={
            <>
              Live in an <em>afternoon</em>.
            </>
          }
          intro="Five steps from a blank page to a link that takes bookings."
        />
        <Reveal delay={80}>
          <ol className="sg-steps">
            {STEPS.map((s, n) => (
              <li key={s.h}>
                <span className="n">{n + 1}</span>
                <div>
                  <h3>{s.h}</h3>
                  <p>{s.p}</p>
                </div>
                <time>{s.t}</time>
              </li>
            ))}
          </ol>
        </Reveal>

        <Reveal delay={80}>
          <div className="sg-faq">
            {FAQS.map((f) => (
              <details key={f.q}>
                <summary>
                  {f.q}
                  <Plus size={20} />
                </summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
