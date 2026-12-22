import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";

import { startDemoDashboard } from "@/lib/demoDashboard";

import { HeroSectionProps } from "../types";
import { FLOOR, SELLABLE, usd } from "../eventshub/data";
import { Constellation } from "./Constellation";

/** The mock behind the hero: stalls sell themselves one at a time, passes tick
 *  up and the net position climbs. A mock, not live data. It stops while the
 *  tab is hidden and does not start at all under reduced motion. */
function useSellingFloor() {
  const seed = useMemo(() => [0, 2, 5, 7, 10], []);
  const [sold, setSold] = useState<number[]>(seed);
  const [passes, setPasses] = useState(306);
  const [spon, setSpon] = useState(16000);
  const paused = useRef(false);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const onVis = () => (paused.current = document.hidden);
    document.addEventListener("visibilitychange", onVis);
    const id = window.setInterval(() => {
      if (paused.current) return;
      setSold((prev) => {
        const open = SELLABLE.map((_, i) => i).filter((i) => !prev.includes(i));
        if (!open.length) {
          setPasses(306);
          setSpon(16000);
          return seed;
        }
        if (Math.random() < 0.62)
          return [...prev, open[Math.floor(Math.random() * open.length)]];
        return prev;
      });
      setPasses((p) => p + 8 + Math.floor(Math.random() * 22));
      if (Math.random() < 0.18) setSpon((s) => s + 8000);
    }, 1200);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [seed]);

  const revenue =
    sold.reduce((t, i) => t + (SELLABLE[i].price ?? 0) + 600, 0) +
    passes * 180 +
    spon;
  return { sold, passes, net: revenue - 76800 };
}

const TRUST = ["Your own domain", "Works on every phone", "Free tier to start"];

export function Hero({ onShowLogin }: HeroSectionProps) {
  const { sold, passes, net } = useSellingFloor();

  return (
    <section className="sg-hero">
      <Constellation />
      <div className="sg-hero-fade" aria-hidden="true" />

      <div className="sg-hero-in">
        <button
          type="button"
          className="sg-pill sg-rise"
          onClick={() => startDemoDashboard()}
          style={{ cursor: "pointer" }}
        >
          <span className="sg-dot" />
          <span>
            <b>New</b> · Open a live demo dashboard, read-only, no sign-up{" "}
            <span aria-hidden="true">→</span>
          </span>
        </button>

        <h1 className="sg-rise" style={{ animationDelay: "90ms" }}>
          The event platform that runs the floor, the guests and the{" "}
          <em>money</em>.
        </h1>
        <p
          className="sg-lede sg-rise"
          style={{ animationDelay: "180ms" }}
        >
          Floor plans, registrations, payments, suppliers and profit on one
          link, under your own domain. You stay in control of everything.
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

      <div className="sg-mock sg-rise" style={{ animationDelay: "450ms" }}>
        <div className="sg-mock-card">
          <div className="sg-bar">
            <span className="dots">
              <i />
              <i />
              <i />
            </span>
            <span className="url">
              events.yourbrand.com/<b>summit-2027</b>
            </span>
            <span className="live">
              <i />
              Selling
            </span>
          </div>
          <div className="sg-floor">
            {FLOOR.map((c) => {
              const style = {
                gridColumn: `${c.c} / span ${c.w}`,
                gridRow: `${c.r} / span ${c.h}`,
              };
              if (c.zone) {
                return (
                  <div
                    key={c.id}
                    className={`sg-zone${c.stage ? " stage" : ""}`}
                    style={style}
                  >
                    {c.label}
                  </div>
                );
              }
              const isSold = sold.includes(
                SELLABLE.findIndex((s) => s.id === c.id),
              );
              return (
                <div
                  key={c.id}
                  className={`sg-cell t-${c.tier}${isSold ? " sold" : ""}`}
                  style={style}
                >
                  <span>{c.id}</span>
                  <span className="px">{usd(c.price ?? 0)}</span>
                </div>
              );
            })}
          </div>
          <div className="sg-foot">
            <div>
              <span>Sold</span>
              <b className="g">
                {sold.length} / {SELLABLE.length}
              </b>
            </div>
            <div>
              <span>Passes</span>
              <b>{passes}</b>
            </div>
            <div className="r">
              <span>Net position</span>
              <b className="a">{usd(net)}</b>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
