import { ArrowRight } from "lucide-react";

import { CTASectionProps } from "../types";
import { Reveal } from "./Reveal";

export function CTA({ onShowLogin, onContactUs }: CTASectionProps) {
  return (
    <section className="sg-sec" style={{ paddingBottom: 0 }}>
      <div className="sg-wrap">
        <Reveal>
          <div className="sg-cta">
            <p className="sg-eyebrow">Free to start</p>
            <h2>
              Your next event deserves <em>one link</em>.
            </h2>
            <p className="sg-lede">
              Set it up in an afternoon, put it on your own domain, and take
              the first booking tonight.
            </p>
            <div className="sg-cta-row">
              <button type="button" className="sg-btn p" onClick={onShowLogin}>
                Get started <ArrowRight size={17} className="nudge" />
              </button>
              <button type="button" className="sg-btn" onClick={onContactUs}>
                Talk to a human
              </button>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
