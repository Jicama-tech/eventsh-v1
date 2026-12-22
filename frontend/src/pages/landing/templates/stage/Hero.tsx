import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Check, ScanLine } from "lucide-react";

import { startDemoDashboard } from "@/lib/demoDashboard";

import { HeroSectionProps } from "../types";

// A hand-drawn block pattern that reads as a QR code without being a real one.
const QR = (() => {
  let s = 777;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  return Array.from({ length: 100 }, () => rnd() > 0.48);
})();

const KINDS = [
  {
    key: "Expo",
    kind: "Expo & trade show",
    title: "Summit Expo 2027",
    date: "14 Mar",
    venue: "Hall B",
    tier: "Stall A-03",
    who: "A. Okonkwo",
    role: "Exhibitor",
  },
  {
    key: "Conference",
    kind: "Conference",
    title: "Future Forum",
    date: "02 Apr",
    venue: "Main stage",
    tier: "Delegate",
    who: "M. Silva",
    role: "Speaker",
  },
  {
    key: "Wedding",
    kind: "Wedding · RSVP",
    title: "Mark & Sophie",
    date: "21 Nov",
    venue: "The Garden",
    tier: "Table 7",
    who: "Patel family",
    role: "4 guests",
  },
  {
    key: "Concert",
    kind: "Concert · Tickets",
    title: "Movie Night Live",
    date: "08 Aug",
    venue: "Open air",
    tier: "Row C · 14",
    who: "R. Haddad",
    role: "Visitor",
  },
];

const TRUST = ["Your own domain", "Works on every phone", "Free tier to start"];

export function Hero({ onShowLogin }: HeroSectionProps) {
  const [i, setI] = useState(0);
  const [hover, setHover] = useState(false);

  // The ticket turns into the next kind of event every few seconds.
  useEffect(() => {
    if (hover || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const id = window.setInterval(() => setI((n) => (n + 1) % KINDS.length), 4500);
    return () => window.clearInterval(id);
  }, [hover]);

  const k = KINDS[i];

  return (
    <section className="sg-hero">
      <div className="sg-beams" aria-hidden="true">
        <i />
        <i />
      </div>

      <div className="sg-wrap sg-hero-grid">
        <div>
          <button
            type="button"
            className="sg-pill sg-rise"
            onClick={() => startDemoDashboard()}
            style={{ cursor: "pointer" }}
          >
            <span className="sg-dot" />
            <span>
              <b>Live demo</b> · read-only, no sign-up{" "}
              <span aria-hidden="true">→</span>
            </span>
          </button>

          <h1 className="sg-rise" style={{ animationDelay: "90ms" }}>
            Sell out your next event from <em>one link</em>.
          </h1>
          <p className="sg-lede sg-rise" style={{ animationDelay: "180ms" }}>
            Floor plans, registrations, payments, suppliers and profit, on your
            own domain. Expos, conferences, weddings and concerts all run on
            the same ticket.
          </p>

          <div className="sg-cta-row sg-rise" style={{ animationDelay: "270ms" }}>
            <button type="button" className="sg-btn p" onClick={onShowLogin}>
              Get started <ArrowRight size={17} className="nudge" />
            </button>
            <button
              type="button"
              className="sg-btn"
              onClick={() => startDemoDashboard()}
            >
              See it working <ArrowUpRight size={16} />
            </button>
          </div>

          <ul className="sg-ticks sg-rise" style={{ animationDelay: "330ms" }}>
            {TRUST.map((t) => (
              <li key={t}>
                <Check size={14} /> {t}
              </li>
            ))}
          </ul>
          <p className="sg-fine sg-rise" style={{ animationDelay: "390ms" }}>
            Prefer slides?{" "}
            <Link to="/slides">Watch the 13-slide tour in 11 languages</Link>
          </p>
        </div>

        <div
          className="sg-rise"
          style={{ animationDelay: "300ms" }}
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
        >
          <div className="sg-kinds" role="tablist" aria-label="Kind of event">
            {KINDS.map((x, n) => (
              <button
                key={x.key}
                type="button"
                role="tab"
                aria-selected={n === i}
                onClick={() => setI(n)}
              >
                {x.key}
              </button>
            ))}
          </div>

          <div className="sg-hero-tk sg-tk-wrap">
            <div className="sg-ticket">
              <div className="tk-main" key={k.key}>
                <div className="tk-top">
                  <span>Admit one</span>
                  <span>No. 04{27 + i * 11}</span>
                </div>
                <h3 className="tk-title">{k.title}</h3>
                <p className="tk-sub">{k.kind}</p>
                <dl className="tk-meta">
                  <div>
                    <dt>Date</dt>
                    <dd>{k.date}</dd>
                  </div>
                  <div>
                    <dt>Where</dt>
                    <dd>{k.venue}</dd>
                  </div>
                  <div>
                    <dt>Seat</dt>
                    <dd>{k.tier}</dd>
                  </div>
                </dl>
              </div>
              <div className="sg-perf" />
              <div className="tk-stub">
                <div className="tk-qr" aria-hidden="true">
                  {QR.map((on, n) => (
                    <i key={n} className={on ? "on" : undefined} />
                  ))}
                </div>
                <div className="tk-scan">
                  <b>{k.who}</b>
                  <span>
                    <ScanLine size={12} /> Checked in
                  </span>
                  <small>{k.role} · scanned at the gate</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
