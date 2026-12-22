import { Link } from "react-router-dom";
import { Menu, Moon, Sun, Ticket, X } from "lucide-react";

import { startDemoDashboard } from "@/lib/demoDashboard";

import { NavSectionProps } from "../types";
import { useTheme } from "./theme";

export function Brand() {
  return (
    <Link to="/" className="sg-brand" aria-label="Eventsh home">
      <span style={{ display: "inline-flex", alignItems: "center", gap: ".55rem" }}>
        <i
          aria-hidden="true"
          style={{
            display: "grid",
            placeItems: "center",
            width: 32,
            height: 32,
            borderRadius: 10,
            background: "linear-gradient(145deg, var(--accent), #5a3bff)",
            color: "#fff",
            transform: "rotate(-12deg)",
          }}
        >
          <Ticket size={18} />
        </i>
        Eventsh
      </span>
    </Link>
  );
}

export function ThemeButton() {
  const [theme, toggle] = useTheme();
  return (
    <button
      type="button"
      className="sg-icon"
      onClick={toggle}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
    >
      {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}

export function Nav({ isOpen, setIsOpen, onShowLogin }: NavSectionProps) {
  const close = () => setIsOpen(false);
  return (
    <header className="sg-nav">
      <div className="sg-nav-in">
        <Brand />
        <nav className="sg-links" aria-label="Primary">
          <a href="#who">What it does</a>
          <a href="#features">Features</a>
          <Link to="/slides">Slides</Link>
          <a href="#faq">FAQ</a>
        </nav>
        <div className="sg-nav-r">
          <ThemeButton />
          <button
            type="button"
            className="sg-ghost acc"
            onClick={() => startDemoDashboard()}
          >
            See it working
          </button>
          <button type="button" className="sg-ghost" onClick={onShowLogin}>
            Sign in
          </button>
          <button
            type="button"
            className="sg-btn p sm t"
            onClick={onShowLogin}
          >
            Get started
          </button>
          <button
            type="button"
            className="sg-icon sg-burger"
            aria-label={isOpen ? "Close menu" : "Open menu"}
            aria-expanded={isOpen}
            onClick={() => setIsOpen(!isOpen)}
          >
            {isOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </div>
      {isOpen && (
        <div className="sg-mobile">
          <a href="#who" onClick={close}>What it does</a>
          <a href="#features" onClick={close}>Features</a>
          <Link to="/slides" onClick={close}>Slides</Link>
          <a href="#faq" onClick={close}>FAQ</a>
          <button
            type="button"
            className="row acc"
            onClick={() => {
              close();
              startDemoDashboard();
            }}
          >
            See it working
          </button>
          <button
            type="button"
            className="row"
            onClick={() => {
              close();
              onShowLogin();
            }}
          >
            Sign in
          </button>
        </div>
      )}
    </header>
  );
}
