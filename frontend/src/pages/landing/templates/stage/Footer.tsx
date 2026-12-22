import { useState } from "react";
import { Link } from "react-router-dom";

import { AppFeedbackModal } from "@/components/landing/AppFeedbackModal";

import { BRAND, SITE } from "../eventshub/data";
import { Brand } from "./Nav";

// Contact details carried over from the shared site footer.
const WHATSAPP = "https://wa.me/6590037950";
const MAPS = "https://maps.app.goo.gl/aBrUkFKLBpsg4Csu8";

export function Footer() {
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const year = new Date().getFullYear();

  return (
    <footer className="sg-foot-end">
      <div className="sg-wrap">
        <div className="sg-foot-grid">
          <div>
            <Brand />
            <p>
              The event platform that runs the floor, the guests, the money and
              the suppliers, on one link.
            </p>
          </div>
          <div>
            <h5>Platform</h5>
            <ul>
              <li><a href="#features">Features</a></li>
              <li><a href="#demos">Live demos</a></li>
              <li><Link to="/slides">Slides, 11 languages</Link></li>
              <li><a href="#faq">FAQ</a></li>
            </ul>
          </div>
          <div>
            <h5>Events</h5>
            <ul>
              <li>Expos &amp; trade shows</li>
              <li>Conferences</li>
              <li>Weddings</li>
              <li>Award nights</li>
              <li>Workshops</li>
            </ul>
          </div>
          <div>
            <h5>Company</h5>
            <ul>
              <li><Link to="/about">About</Link></li>
              <li><Link to="/contact">Contact</Link></li>
              <li>
                <button type="button" onClick={() => setFeedbackOpen(true)}>
                  Share feedback
                </button>
              </li>
              <li><a href="mailto:hello@eventsh.com">hello@eventsh.com</a></li>
              <li>
                <a href={WHATSAPP} target="_blank" rel="noopener noreferrer">
                  +65 9003 7950
                </a>
              </li>
              <li>
                <a href={MAPS} target="_blank" rel="noopener noreferrer">
                  3 Central Boulevard, Singapore 018965
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="sg-foot-base">
          <span>
            © {year} {BRAND} · Powered by <a href="https://jicama.tech">Jicama.tech</a>
          </span>
          <span>
            <a href="/privacy-policy">Privacy</a> · <a href="/terms">Terms</a> · {SITE}
          </span>
        </div>
      </div>
      <AppFeedbackModal open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </footer>
  );
}
