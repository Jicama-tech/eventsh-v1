import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Armchair, ArrowLeft, ArrowRight, BedDouble, Building2, CalendarDays, Check,
  ChevronLeft, ChevronRight, ClipboardList, Download, Gift, Globe, Handshake,
  Image as ImageIcon, Languages, Layers, LifeBuoy, Link2, Mail, Maximize2,
  MessageCircle, Mic, Minimize2, Moon, PartyPopper, Palette, QrCode, Receipt,
  ScanLine, Shield, Smartphone, Sparkles, Store, Sun, Tag, Ticket, Truck,
  UserCog, Users, Wallet, X, type LucideIcon,
} from "lucide-react";

import { LANGUAGES, isRtl } from "@/lib/slidesLanguages";
import en from "@/lib/slides-i18n/en.json";
import { FLOOR, SELLABLE } from "@/pages/landing/templates/eventshub/data";
import { Styles } from "@/pages/landing/templates/stage/Styles";
import { useTheme } from "@/pages/landing/templates/stage/theme";

type Dict = Record<string, string>;
type T = (k: string) => string;

// The English text ships with the page; each other language loads on demand.
const LOADERS: Record<string, () => Promise<{ default: Dict }>> = {
  Hindi: () => import("@/lib/slides-i18n/hi.json"),
  Gujarati: () => import("@/lib/slides-i18n/gu.json"),
  Marathi: () => import("@/lib/slides-i18n/mr.json"),
  Tamil: () => import("@/lib/slides-i18n/ta.json"),
  Telugu: () => import("@/lib/slides-i18n/te.json"),
  Bengali: () => import("@/lib/slides-i18n/bn.json"),
  Kannada: () => import("@/lib/slides-i18n/kn.json"),
  Malayalam: () => import("@/lib/slides-i18n/ml.json"),
  Punjabi: () => import("@/lib/slides-i18n/pa.json"),
  Urdu: () => import("@/lib/slides-i18n/ur.json"),
};
const LANG_KEY = "eventsh_slides_lang";
const TOTAL = 13;

function Badge({ icon: I, i = 0, size = 40 }: { icon: LucideIcon; i?: number; size?: number }) {
  return (
    <span className={`sd-badge b${i % 3}`} style={{ width: size, height: size }}>
      <I size={size * 0.46} aria-hidden />
    </span>
  );
}

function Feature({ icon, i, title, text }: { icon: LucideIcon; i: number; title: string; text: string }) {
  return (
    <div className="sd-feat">
      <Badge icon={icon} i={i} />
      <div>
        <b>{title}</b>
        <span className="t">{text}</span>
      </div>
    </div>
  );
}

function FeatureGrid({ t, p, items }: { t: T; p: string; items: [LucideIcon, string][] }) {
  return (
    <div className="sd-grid sd-g2" style={{ gap: "1.1rem 2rem" }}>
      {items.map(([ic, k], i) => (
        <Feature key={k} icon={ic} i={i} title={t(`${p}.${k}.h`)} text={t(`${p}.${k}.t`)} />
      ))}
    </div>
  );
}

const Heading = ({ children }: { children: React.ReactNode }) => <h2 className="sd-h">{children}</h2>;

function OldNew({ t, which }: { t: T; which: "old" | "new" }) {
  const old = which === "old";
  const Icon = old ? X : Check;
  return (
    <div className="sd-card" style={{ flex: 1 }}>
      <h3>{t(`s2.${which}.h`)}</h3>
      <p className="sd-sub">{t(`s2.${which}.s`)}</p>
      <ul className={`sd-list-r ${old ? "bad" : "ok"}`}>
        {[1, 2, 3, 4].map((n) => (
          <li key={n}>
            <Icon size={16} aria-hidden />
            {t(`s2.${which}.${n}`)}
          </li>
        ))}
      </ul>
      <p className={`sd-take ${old ? "bad" : "ok"}`}>{t(`s2.${which}.take`)}</p>
    </div>
  );
}

const SOLD = [0, 2, 5, 7, 10];
const ZONE_LABEL: Record<string, string> = { stage: "s3.stage", aisle: "s3.aisle", entry: "s3.entry" };

const BODIES: ((t: T) => React.ReactNode)[] = [
  // 1 cover is handled separately
  () => null,
  // 2
  (t) => (
    <>
      <Heading>{t("s2.title")}</Heading>
      <div className="sd-body" style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
        <OldNew t={t} which="old" />
        <OldNew t={t} which="new" />
      </div>
    </>
  ),
  // 3
  (t) => (
    <>
      <div className="sd-hrow">
        <Heading>{t("s3.title")}</Heading>
        <span className="sd-note">{t("s3.note")}</span>
      </div>
      <div className="sd-body sd-two">
        <ol className="sd-steps4">
          {([[Layers, "a"], [Tag, "b"], [Link2, "c"], [Sparkles, "d"]] as [LucideIcon, string][]).map(([ic, k], i) => (
            <li key={k} className="sd-feat">
              <Badge icon={ic} i={i % 2} />
              <div>
                <b>{i + 1}. {t(`s3.${k}.h`)}</b>
                <span className="t">{t(`s3.${k}.t`)}</span>
              </div>
            </li>
          ))}
        </ol>
        <div className="sd-card" style={{ padding: ".6rem" }}>
          <div className="sg-floor" style={{ gridAutoRows: "2rem", padding: ".4rem" }} dir="ltr">
            {FLOOR.map((c) => {
              const style = { gridColumn: `${c.c} / span ${c.w}`, gridRow: `${c.r} / span ${c.h}` };
              if (c.zone) {
                const label = ZONE_LABEL[c.id] ? t(ZONE_LABEL[c.id]) : c.label;
                return <div key={c.id} className={`sg-zone${c.stage ? " stage" : ""}`} style={style}>{label}</div>;
              }
              const sold = SOLD.includes(SELLABLE.findIndex((s) => s.id === c.id));
              return (
                <div key={c.id} className={`sg-cell t-${c.tier}${sold ? " sold" : ""}`} style={style}>
                  <span>{c.id}</span>
                </div>
              );
            })}
          </div>
          <p className="sd-sub" style={{ padding: ".5rem .6rem .3rem" }}>
            {t("s3.count")}: <b style={{ color: "var(--teal)" }}>{SOLD.length} / {SELLABLE.length}</b>
          </p>
        </div>
      </div>
    </>
  ),
  // 4
  (t) => (
    <>
      <Heading>{t("s4.title")}</Heading>
      <p style={{ marginTop: "1rem", maxWidth: "48rem", fontSize: "1.15rem", lineHeight: 1.5 }}>{t("s4.lead")}</p>
      <div className="sd-body sd-grid sd-g3">
        {([[Ticket, "sell"], [ClipboardList, "reg"], [ScanLine, "run"]] as [LucideIcon, string][]).map(([ic, k], i) => (
          <div key={k} className="sd-card sd-feat" style={{ alignItems: "center" }}>
            <Badge icon={ic} i={i} size={44} />
            <div><b>{t(`s4.${k}.h`)}</b><span className="t">{t(`s4.${k}.t`)}</span></div>
          </div>
        ))}
      </div>
      <div className="sd-grid sd-g4" style={{ marginTop: ".9rem" }}>
        {([[Building2, "org"], [Store, "exh"], [Users, "vis"], [Mic, "del"]] as [LucideIcon, string][]).map(([ic, k], i) => (
          <div key={k} className="sd-card">
            <Badge icon={ic} i={i} size={48} />
            <p style={{ marginTop: ".8rem", fontWeight: 700 }}>{t(`s4.${k}.h`)}</p>
            <p className="sd-sub">{t(`s4.${k}.t`)}</p>
          </div>
        ))}
      </div>
    </>
  ),
  // 5
  (t) => (
    <>
      <div className="sd-hrow">
        <Heading>{t("s5.title")}</Heading>
        <span style={{ borderRadius: 99, background: "var(--accent)", color: "var(--accent-ink)", padding: ".25rem .8rem", fontSize: 12, fontWeight: 700 }}>{t("s5.new")}</span>
      </div>
      <div className="sd-body sd-grid sd-g2">
        <div className="sd-card">
          <h3>{t("s5.pro")}</h3>
          <div className="sd-chipset">{[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <span key={n}>{t(`s5.p${n}`)}</span>)}</div>
        </div>
        <div className="sd-card">
          <h3 style={{ color: "var(--accent)" }}>{t("s5.per")}</h3>
          <div className="sd-chipset">{[1, 2, 3, 4, 5, 6, 7].map((n) => <span key={n}>{t(`s5.q${n}`)}</span>)}</div>
        </div>
      </div>
      <p className="sd-sub" style={{ marginTop: "1.2rem", fontSize: "1rem" }}>{t("s5.cap")}</p>
    </>
  ),
  // 6
  (t) => (
    <>
      <Heading>{t("s6.title")}</Heading>
      <div className="sd-body sd-flow">
        {(["a", "b", "c", "d", "e"] as const).map((k, i) => (
          <div key={k}>
            <small>{i + 1} · {t(`s6.h${i + 1}`)}</small>
            <b>{t(`s6.${k}.h`)}</b>
            <span>{t(`s6.${k}.t`)}</span>
          </div>
        ))}
      </div>
      <p className="sd-sub" style={{ marginTop: "1.2rem", fontSize: "1rem" }}>{t("s6.cap")}</p>
    </>
  ),
  // 7
  (t) => (
    <>
      <Heading>{t("s7.title")}</Heading>
      <div className="sd-body" style={{ display: "grid", gap: "1.5rem", alignItems: "start" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "1.5rem" }}>
          <p className="sd-big">{t("s7.n")}</p>
          <div style={{ maxWidth: "26rem" }}>
            <p style={{ fontSize: "1.3rem", fontWeight: 700 }}>{t("s7.qt")}</p>
            <p className="sd-sub" style={{ marginTop: ".3rem", fontSize: "1rem" }}>{t("s7.qtd")}</p>
          </div>
        </div>
        <div className="sd-grid sd-g4">
          {([[Store, "a"], [Users, "b"], [Ticket, "c"], [Handshake, "d"]] as [LucideIcon, string][]).map(([ic, k], i) => (
            <div key={k} className="sd-card">
              <div className="sd-feat" style={{ alignItems: "center" }}><Badge icon={ic} i={i} /><b>{t(`s7.${k}.h`)}</b></div>
              <p className="sd-sub" style={{ marginTop: ".6rem", fontSize: "1rem" }}>{t(`s7.${k}.t`)}</p>
            </div>
          ))}
        </div>
      </div>
    </>
  ),
  // 8
  (t) => (
    <>
      <Heading>{t("s8.title")}</Heading>
      <div className="sd-body sd-two">
        <div>
          <div className="sd-feat"><Badge icon={Wallet} i={0} size={48} /><div><div className="sd-pay" style={{ marginTop: 0 }}>{[1, 2, 3, 4].map((n) => <span key={n}>{t(`s8.m${n}`)}</span>)}</div></div></div>
          <p style={{ marginTop: "1.3rem", fontSize: "1.1rem", lineHeight: 1.5 }}>{t("s8.cap")}</p>
        </div>
        <div className="sd-card">
          <div className="sd-hrow" style={{ alignItems: "center" }}>
            <h3>{t("s8.ledger")}</h3>
            <span className="sd-note">{t("s8.note")}</span>
          </div>
          <ul className="sd-ledger" style={{ marginTop: ".6rem" }}>
            <li><span>{t("s8.l1")} · 14</span><b className="p" dir="ltr">+ $53,200</b></li>
            <li><span>{t("s8.l2")} · 412</span><b className="p" dir="ltr">+ $74,160</b></li>
            <li><span>{t("s8.l3")}</span><b className="p" dir="ltr">+ $30,000</b></li>
            <li><span>{t("s8.l4")}</span><b className="n" dir="ltr">− $84,900</b></li>
            <li className="tot"><span>{t("s8.net")}</span><b className="p" dir="ltr">$72,460</b></li>
          </ul>
        </div>
      </div>
    </>
  ),
  // 9
  (t) => (
    <>
      <Heading>{t("s9.title")}</Heading>
      <div className="sd-body sd-two">
        <div className="sd-panel">
          <Receipt size={32} aria-hidden />
          <p className="h">{t("s9.panel")}</p>
          <p className="t">{t("s9.panelt")}</p>
        </div>
        <FeatureGrid t={t} p="s9" items={[[ClipboardList, "a"], [Truck, "b"], [Wallet, "c"], [Download, "d"], [Receipt, "e"], [Tag, "f"]]} />
      </div>
    </>
  ),
  // 10
  (t) => (
    <>
      <Heading>{t("s10.title")}</Heading>
      <div className="sd-body">
        <FeatureGrid t={t} p="s10" items={[[QrCode, "a"], [Link2, "b"], [Gift, "c"], [UserCog, "d"], [Users, "e"], [MessageCircle, "f"], [Mail, "g"], [ClipboardList, "h"]]} />
      </div>
    </>
  ),
  // 11
  (t) => (
    <>
      <Heading>{t("s11.title")}</Heading>
      <div className="sd-body">
        <FeatureGrid t={t} p="s11" items={[[PartyPopper, "a"], [Users, "b"], [BedDouble, "c"], [Armchair, "d"], [CalendarDays, "e"], [ImageIcon, "f"], [Wallet, "g"], [MessageCircle, "h"]]} />
      </div>
    </>
  ),
  // 12
  (t) => (
    <>
      <Heading>{t("s12.title")}</Heading>
      <div className="sd-body">
        <FeatureGrid t={t} p="s12" items={[[Globe, "a"], [Palette, "b"], [Mail, "c"], [Smartphone, "d"], [Gift, "e"], [Shield, "f"], [Layers, "g"], [Sparkles, "h"], [Download, "i"], [LifeBuoy, "j"]]} />
      </div>
    </>
  ),
  // 13 closing is handled separately
  () => null,
];

function Cover({ t, next }: { t: T; next: () => void }) {
  return (
    <div className="sd-cover">
      <div>
        <h1>EventSH</h1>
        <p className="sub">{t("c.sub")}</p>
        <p className="tag">{t("c.tag")}</p>
        <button type="button" className="sd-start" onClick={next}>
          {t("c.start")} <ArrowRight size={16} className="rtl-flip" aria-hidden />
        </button>
      </div>
      <div className="sd-tiles" aria-hidden="true">
        {([[CalendarDays, ""], [Ticket, "t"], [Wallet, "t"], [Users, ""]] as [LucideIcon, string][]).map(([I, c], i) => (
          <div key={i} className={`sd-tile ${c}`}><I size={44} /></div>
        ))}
      </div>
    </div>
  );
}

function Closing({ t }: { t: T }) {
  return (
    <>
      <h2 className="sd-h">{t("s13.title")}</h2>
      <div className="sd-body sd-steps3">
        {(["a", "b", "c"] as const).map((k, i) => (
          <div key={k}>
            <span className="num">{i + 1}</span>
            <h3>{t(`s13.${k}.h`)}</h3>
            <p>{t(`s13.${k}.t`)}</p>
          </div>
        ))}
      </div>
      <p style={{ marginTop: "1.5rem", fontSize: "1.1rem" }}>{t("s13.guide")}</p>
      <p style={{ marginTop: "1rem", fontSize: "1.4rem" }}>
        {t("s13.try")}{" "}
        <Link to="/" style={{ fontWeight: 700, color: "#c9ff3d" }}>eventsh.jicama.tech</Link>
      </p>
    </>
  );
}

function initialLang(): string {
  const q = new URLSearchParams(window.location.search).get("lang")?.toLowerCase();
  const hit = q && LANGUAGES.find((l) => l.name.toLowerCase() === q || l.code === q);
  if (hit) return hit.name;
  try {
    const s = localStorage.getItem(LANG_KEY);
    if (s && (s === "English" || LOADERS[s])) return s;
  } catch {
    /* fine */
  }
  return "English";
}

/** Public page: the product presentation, in the browser, in any supported language. */
export default function Slides() {
  const [lang, setLang] = useState<string>(initialLang);
  const [dict, setDict] = useState<Dict>(en);
  const [i, setI] = useState(() => {
    const n = parseInt(window.location.hash.replace("#", ""), 10);
    return n >= 1 && n <= TOTAL ? n - 1 : 0;
  });
  const [full, setFull] = useState(false);
  const [theme, toggleTheme] = useTheme();
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    if (lang === "English") {
      setDict(en);
      return;
    }
    LOADERS[lang]()
      .then((m) => live && setDict(m.default))
      .catch(() => live && setDict(en));
    return () => {
      live = false;
    };
  }, [lang]);
  const t: T = useMemo(() => (k) => dict[k] ?? (en as Dict)[k] ?? k, [dict]);

  const next = useCallback(() => setI((c) => Math.min(TOTAL - 1, c + 1)), []);
  const prev = useCallback(() => setI((c) => Math.max(0, c - 1)), []);
  useEffect(() => {
    history.replaceState(null, "", `${window.location.pathname}${window.location.search}#${i + 1}`);
  }, [i]);
  useEffect(() => {
    const rtl = isRtl(lang);
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "SELECT") return;
      const fwd = rtl ? "ArrowLeft" : "ArrowRight";
      const back = rtl ? "ArrowRight" : "ArrowLeft";
      if (e.key === fwd || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        next();
      } else if (e.key === back || e.key === "PageUp") {
        e.preventDefault();
        prev();
      } else if (e.key === "Home") setI(0);
      else if (e.key === "End") setI(TOTAL - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lang, next, prev]);
  useEffect(() => {
    const f = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  useEffect(() => {
    document.title = `${t("ui.title")} · EventSH`;
  }, [t]);

  const pick = (l: string) => {
    setLang(l);
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch {
      /* fine */
    }
  };
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stage.current?.requestFullscreen?.();
  };
  const rtl = isRtl(lang);
  const code = LANGUAGES.find((l) => l.name === lang)?.code ?? "en";
  const dark = i === 0 || i === TOTAL - 1;

  return (
    <div ref={stage} dir={rtl ? "rtl" : "ltr"} lang={code} className="sg sd">
      <Styles />
      <header className="sd-top">
        <Link to="/" className="sd-back">
          <ArrowLeft size={15} className="rtl-flip" aria-hidden /> {t("ui.back")}
        </Link>
        <div className="sd-tools">
          <label className="sd-lang">
            <Languages size={16} aria-hidden />
            <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{t("ui.language")}</span>
            <select value={lang} onChange={(e) => pick(e.target.value)}>
              {LANGUAGES.map((l) => (
                <option key={l.name} value={l.name}>
                  {l.native === l.name ? l.name : `${l.native} · ${l.name}`}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="sg-icon" onClick={toggleFull} aria-label={full ? t("ui.exit") : t("ui.fullscreen")} title={full ? t("ui.exit") : t("ui.fullscreen")}>
            {full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
          <button type="button" className="sg-icon" onClick={toggleTheme} aria-label="Theme">
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </header>

      <main className="sd-main">
        <section
          key={`${i}-${lang}`}
          aria-live="polite"
          aria-label={`${t("ui.slide")} ${i + 1} / ${TOTAL}`}
          className={`sd-slide${dark ? " dark" : ""}`}
        >
          {i === 0 ? <Cover t={t} next={next} /> : i === TOTAL - 1 ? <Closing t={t} /> : BODIES[i](t)}
        </section>
      </main>

      <footer className="sd-bot">
        <button type="button" className="sd-nav" onClick={prev} disabled={i === 0}>
          <ChevronLeft size={16} className="rtl-flip" aria-hidden /> {t("ui.prev")}
        </button>
        <div>
          <div className="sd-dots" role="tablist" aria-label={t("ui.title")}>
            {Array.from({ length: TOTAL }, (_, n) => (
              <button
                key={n}
                type="button"
                role="tab"
                aria-selected={n === i}
                aria-label={`${t("ui.slide")} ${n + 1}`}
                onClick={() => setI(n)}
              />
            ))}
          </div>
          <p className="sd-count">{t("ui.slide")} {i + 1} / {TOTAL} · {t("ui.hint")}</p>
        </div>
        <button type="button" className="sd-nav n" onClick={next} disabled={i === TOTAL - 1}>
          {t("ui.next")} <ChevronRight size={16} className="rtl-flip" aria-hidden />
        </button>
      </footer>
    </div>
  );
}
