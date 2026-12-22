import { useEffect, useState } from "react";
import { Check, RotateCcw } from "lucide-react";

import { startDemoDashboard } from "@/lib/demoDashboard";

import { FLOOR, SELLABLE, usd } from "../eventshub/data";
import { Reveal } from "./Reveal";
import { reducedMotion, useInView, useTakeover } from "./useAutoplay";

const SOLD = new Set(["A-02", "A-05", "B-02", "C-01", "C-04"]);
const POWER = 200;
const WIFI = 100;

// What the autoplay does, one step at a time: pick stalls, add extras, pay.
type Step =
  | { t: "pick"; id: string }
  | { t: "power" | "wifi" | "pay" | "reset" };
const SCRIPT: [Step, number][] = [
  [{ t: "pick", id: "A-01" }, 1100],
  [{ t: "pick", id: "A-03" }, 1000],
  [{ t: "pick", id: "B-03" }, 1100],
  [{ t: "power" }, 1100],
  [{ t: "wifi" }, 1100],
  [{ t: "pay" }, 1400],
  [{ t: "reset" }, 3400],
];

/** A floor plan you can actually book from, the way an exhibitor does. */
export function FloorPlay() {
  const [picked, setPicked] = useState<string[]>([]);
  const [power, setPower] = useState(false);
  const [wifi, setWifi] = useState(false);
  const [done, setDone] = useState(false);
  const [ref, seen] = useInView<HTMLDivElement>();
  const [paused, touch] = useTakeover();
  const [step, setStep] = useState(0);
  const auto = seen && !paused && !reducedMotion();

  // The page plays itself until the visitor takes over, then resumes.
  useEffect(() => {
    if (!auto) return;
    const [s, wait] = SCRIPT[step % SCRIPT.length];
    const id = window.setTimeout(() => {
      if (s.t === "pick") {
        setDone(false);
        setPicked((p) => (p.includes(s.id) ? p : [...p, s.id]));
      } else if (s.t === "power") setPower(true);
      else if (s.t === "wifi") setWifi(true);
      else if (s.t === "pay") setDone(true);
      else {
        setPicked([]);
        setPower(false);
        setWifi(false);
        setDone(false);
      }
      setStep((n) => n + 1);
    }, wait);
    return () => window.clearTimeout(id);
  }, [auto, step]);

  const cells = SELLABLE.filter((c) => picked.includes(c.id));
  const total =
    cells.reduce((t, c) => t + (c.price ?? 0), 0) +
    cells.length * ((power ? POWER : 0) + (wifi ? WIFI : 0));
  const free = SELLABLE.length - SOLD.size - picked.length;

  const toggle = (id: string) => {
    touch();
    if (SOLD.has(id)) return;
    setDone(false);
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };
  const reset = () => {
    touch();
    setStep(0);
    setPicked([]);
    setPower(false);
    setWifi(false);
    setDone(false);
  };

  return (
    <section className="sg-sec band" id="floor">
      <div className="sg-wrap">
        <Reveal>
          <div className="sg-head">
            <p className="sg-eyebrow">Try it yourself</p>
            <h2 className="sg-h2">
              A floor plan that <em>sells itself</em>.
            </h2>
            <p className="sg-lede">
              This is how an exhibitor books. Click a stall, add power and
              Wi-Fi, and watch the total move.
            </p>
          </div>
        </Reveal>

        <Reveal delay={80}>
          <div className="sg-play" ref={ref} onPointerDown={touch}>
            <div className="sg-play-card">
              <div className="sg-bar">
                <span className="dots">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="url">
                  events.yourbrand.com/<b>summit-2027</b>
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
                  const sold = SOLD.has(c.id);
                  const pick = picked.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={sold}
                      aria-pressed={pick}
                      aria-label={`${c.id}, ${usd(c.price ?? 0)}${sold ? ", sold" : ""}`}
                      className={`sg-cell t-${c.tier}${sold ? " sold" : ""}${pick ? " pick" : ""}`}
                      style={style}
                      onClick={() => toggle(c.id)}
                    >
                      <span>{c.id}</span>
                      <span className="px">{sold ? "sold" : usd(c.price ?? 0)}</span>
                    </button>
                  );
                })}
              </div>
              <div className="sg-legend">
                <span><i style={{ borderColor: "var(--accent)" }} />Tier A</span>
                <span><i style={{ borderColor: "var(--spot)" }} />Tier B</span>
                <span><i style={{ background: "var(--accent)" }} />Yours</span>
                <span><i style={{ borderStyle: "dashed" }} />Sold</span>
              </div>
              <div className="sg-foot">
                <div>
                  <span>Still open</span>
                  <b className="g">{free}</b>
                </div>
                <div>
                  <span>Sold</span>
                  <b>{SOLD.size}</b>
                </div>
              </div>
            </div>

            <div className="sg-side">
              {done ? (
                <div className="sg-booked">
                  <Check size={38} color="var(--ok)" />
                  <b>Booked.</b>
                  <p>
                    {cells.map((c) => c.id).join(", ")} is held for you.
                    In the real thing the payment lands on your ledger by itself.
                  </p>
                  <button type="button" className="sg-btn" onClick={reset}>
                    <RotateCcw size={15} /> Try again
                  </button>
                </div>
              ) : (
                <>
                  <h3>Your booking</h3>
                  <p className="sub">Pick one or more stalls on the plan.</p>
                  <ul>
                    {cells.length === 0 && (
                      <li className="empty" style={{ background: "none", padding: ".4rem 0" }}>
                        Nothing selected yet.
                      </li>
                    )}
                    {cells.map((c) => (
                      <li key={c.id}>
                        <span>Stall {c.id}</span>
                        <b>{usd(c.price ?? 0)}</b>
                      </li>
                    ))}
                  </ul>
                  <div className="sg-add">
                    <label>
                      <input type="checkbox" checked={power} onChange={(e) => { touch(); setPower(e.target.checked); }} />
                      Power point · +{usd(POWER)} each
                    </label>
                    <label>
                      <input type="checkbox" checked={wifi} onChange={(e) => { touch(); setWifi(e.target.checked); }} />
                      Wi-Fi · +{usd(WIFI)} each
                    </label>
                  </div>
                  <div className="sg-total">
                    <span>Total</span>
                    <b>{usd(total)}</b>
                  </div>
                  <button
                    type="button"
                    className="sg-btn p"
                    disabled={cells.length === 0}
                    style={cells.length === 0 ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
                    onClick={() => { touch(); setDone(true); }}
                  >
                    Pay with QR
                  </button>
                  <button
                    type="button"
                    className="sg-btn"
                    onClick={() => startDemoDashboard()}
                  >
                    See the organizer's side
                  </button>
                </>
              )}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
