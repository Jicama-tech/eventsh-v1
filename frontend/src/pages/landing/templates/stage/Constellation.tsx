import { useEffect, useRef } from "react";

// Words that drift through the graph: the things an event is made of, in
// several scripts.
const WORDS = [
  "Expo", "Stall A-12", "विवाह", "Keynote", "QR", "Check-in", "પ્રદર્શન",
  "RSVP", "Catering", "திருமணம்", "Agenda", "Booth", "₹ 48,000", "Gala",
  "Seating", "ప్రదర్శన",
];

interface Node {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  label?: string;
}

function rgba(color: string, a: number) {
  const h = color.replace("#", "").trim();
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/**
 * A quiet graph behind the hero: nodes drift, nearby ones connect, and the
 * cursor lights up whatever it passes. Colours come from the page's CSS
 * variables, so it follows light and dark. Pauses while the tab is hidden and
 * draws a single still frame for people who prefer reduced motion.
 */
export function Constellation() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const parent = canvas.parentElement as HTMLElement;
    const root = (canvas.closest(".sg") as HTMLElement) || parent;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0, h = 0, raf = 0, nodes: Node[] = [];
    const mouse = { x: -1e4, y: -1e4 };
    let ink = "#f3ece2", accent = "#ff8a3d";

    const readColors = () => {
      const cs = getComputedStyle(root);
      ink = cs.getPropertyValue("--fg").trim() || ink;
      accent = cs.getPropertyValue("--accent").trim() || accent;
    };

    const seed = () => {
      const count = Math.min(80, Math.max(26, Math.floor((w * h) / 16000)));
      nodes = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.28,
        vy: (Math.random() - 0.5) * 0.28,
        r: Math.random() * 1.5 + 0.9,
        label: i < WORDS.length ? WORDS[i] : undefined,
      }));
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const LINK = 135, NEAR = 190;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < LINK) {
            ctx.strokeStyle = rgba(ink, (1 - d / LINK) * 0.22);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
        const dm = Math.hypot(a.x - mouse.x, a.y - mouse.y);
        if (dm < NEAR) {
          ctx.strokeStyle = rgba(accent, (1 - dm / NEAR) * 0.7);
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.stroke();
        }
      }
      for (const n of nodes) {
        const near = Math.hypot(n.x - mouse.x, n.y - mouse.y) < NEAR;
        ctx.fillStyle = near ? accent : rgba(ink, n.label ? 0.55 : 0.32);
        ctx.beginPath();
        ctx.arc(n.x, n.y, near ? n.r + 1.2 : n.r, 0, Math.PI * 2);
        ctx.fill();
        if (n.label) {
          ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
          ctx.fillStyle = near ? accent : rgba(ink, 0.42);
          ctx.fillText(n.label, n.x + 8, n.y + 4);
        }
      }
    };

    const step = () => {
      for (const n of nodes) {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < -20) n.x = w + 20;
        else if (n.x > w + 20) n.x = -20;
        if (n.y < -20) n.y = h + 20;
        else if (n.y > h + 20) n.y = -20;
      }
      draw();
      raf = requestAnimationFrame(step);
    };

    const resize = () => {
      const r = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width;
      h = r.height;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
      draw();
    };

    const onMove = (e: MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    };
    const onLeave = () => {
      mouse.x = mouse.y = -1e4;
    };
    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduce) raf = requestAnimationFrame(step);
    };

    readColors();
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(parent);
    // re-read the colours when the theme class changes
    const mo = new MutationObserver(() => {
      readColors();
      draw();
    });
    mo.observe(root, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("mousemove", onMove, { passive: true });
    parent.addEventListener("mouseleave", onLeave);
    document.addEventListener("visibilitychange", onVis);
    if (!reduce) raf = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener("mousemove", onMove);
      parent.removeEventListener("mouseleave", onLeave);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  // keep the middle (headline and copy) calm; the graph lives around the edges
  const mask =
    "radial-gradient(ellipse 46% 40% at 50% 38%, transparent 62%, #000 100%)";
  return (
    <canvas
      ref={ref}
      style={{ maskImage: mask, WebkitMaskImage: mask }}
      aria-hidden="true"
    />
  );
}
