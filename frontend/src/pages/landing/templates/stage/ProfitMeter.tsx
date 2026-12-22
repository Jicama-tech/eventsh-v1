import { useEffect, useRef, useState } from "react";

import { usd } from "../eventshub/data";
import { Reveal } from "./Reveal";
import { reducedMotion, useInView, useTakeover } from "./useAutoplay";

const STALL = 3500;
const PASS = 180;
const SPONSOR = 8000;

// Scenes the meter drifts through: [stalls, passes, sponsors, costs].
const SCENES: [number, number, number, number][] = [
  [24, 400, 3, 85000],
  [8, 120, 0, 120000],
  [42, 900, 6, 140000],
  [30, 1500, 8, 210000],
  [14, 260, 2, 60000],
];
const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);

function Slider({
  label,
  value,
  set,
  min,
  max,
  step,
  display,
  hint,
}: {
  label: string;
  value: number;
  set: (n: number) => void;
  min: number;
  max: number;
  step: number;
  display: string;
  hint: string;
}) {
  return (
    <label className="sg-slider">
      <div>
        <span>{label}</span>
        <b>{display}</b>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => set(Number(e.target.value))}
      />
      <small>{hint}</small>
    </label>
  );
}

/** Income against cost, live, so "know your profit before the last guest
 *  leaves" is something you can drag rather than read. Example prices only. */
export function ProfitMeter() {
  const [stalls, setStalls] = useState(24);
  const [passes, setPasses] = useState(400);
  const [sponsors, setSponsors] = useState(3);
  const [costs, setCosts] = useState(85000);
  const [ref, seen] = useInView<HTMLDivElement>();
  const [paused, touch] = useTakeover();
  const cur = useRef<number[]>([24, 400, 3, 85000]);
  cur.current = [stalls, passes, sponsors, costs];
  const auto = seen && !paused && !reducedMotion();

  // Slide smoothly from one scene to the next, forever, until touched.
  useEffect(() => {
    if (!auto) return;
    let raf = 0;
    let hold = 0;
    let scene = 0;
    const glide = () => {
      scene = (scene + 1) % SCENES.length;
      const from = [...cur.current];
      const to = SCENES[scene];
      const t0 = performance.now();
      const frame = (now: number) => {
        const k = ease(Math.min(1, (now - t0) / 2400));
        setStalls(Math.round(from[0] + (to[0] - from[0]) * k));
        setPasses(Math.round((from[1] + (to[1] - from[1]) * k) / 10) * 10);
        setSponsors(Math.round(from[2] + (to[2] - from[2]) * k));
        setCosts(Math.round((from[3] + (to[3] - from[3]) * k) / 5000) * 5000);
        if (k < 1) raf = requestAnimationFrame(frame);
        else hold = window.setTimeout(glide, 1300);
      };
      raf = requestAnimationFrame(frame);
    };
    hold = window.setTimeout(glide, 600);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(hold);
    };
  }, [auto]);

  const stallsIn = stalls * STALL;
  const passesIn = passes * PASS;
  const sponIn = sponsors * SPONSOR;
  const income = stallsIn + passesIn + sponIn;
  const net = income - costs;
  const max = Math.max(income, costs, 1);

  return (
    <section className="sg-sec" id="profit">
      <div className="sg-wrap">
        <Reveal>
          <div className="sg-head">
            <p className="sg-eyebrow">Know your numbers</p>
            <h2 className="sg-h2">
              Profit, <em>before</em> the last guest leaves.
            </h2>
            <p className="sg-lede">
              Income and expense sit in one ledger from day one. Drag the
              sliders and see where you break even.
            </p>
          </div>
        </Reveal>
        <Reveal delay={80}>
          <div className="sg-meter" ref={ref} onPointerDown={touch} onKeyDown={touch}>
            <div className="sg-card">
              <Slider label="Stalls sold" value={stalls} set={setStalls} min={0} max={60} step={1} display={String(stalls)} hint={`${usd(STALL)} average per stall`} />
              <Slider label="Delegate passes" value={passes} set={setPasses} min={0} max={2000} step={10} display={String(passes)} hint={`${usd(PASS)} per pass`} />
              <Slider label="Sponsors" value={sponsors} set={setSponsors} min={0} max={10} step={1} display={String(sponsors)} hint={`${usd(SPONSOR)} per package`} />
              <Slider label="Venue, catering, build" value={costs} set={setCosts} min={20000} max={250000} step={5000} display={usd(costs)} hint="Costs post when a purchase order is raised" />
            </div>
            <div className="sg-card">
              <ul className="sg-ledger">
                <li><span>Stall bookings · {stalls}</span><b className="p">+ {usd(stallsIn)}</b></li>
                <li><span>Delegate passes · {passes}</span><b className="p">+ {usd(passesIn)}</b></li>
                <li><span>Sponsorships · {sponsors}</span><b className="p">+ {usd(sponIn)}</b></li>
                <li><span>Venue, catering, build</span><b className="n">− {usd(costs)}</b></li>
              </ul>
              <div className="sg-bars" aria-hidden="true">
                <i className="in" style={{ width: `${(income / (max * 2)) * 100}%` }} />
                <i className="ex" style={{ width: `${(costs / (max * 2)) * 100}%`, marginInlineStart: "auto" }} />
              </div>
              <div className="sg-net">
                <span>Net position</span>
                <b className={net >= 0 ? "pos" : "neg"}>
                  {net < 0 ? "− " : ""}
                  {usd(Math.abs(net))}
                </b>
              </div>
              <p className="sg-note">
                {net >= 0
                  ? "In profit. The real ledger also raises tax-ready invoices for you."
                  : `Short by ${usd(-net)}. Sell more passes or stalls to break even.`}{" "}
                Example prices, not your numbers.
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
