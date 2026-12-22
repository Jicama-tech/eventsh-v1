import { useEffect } from "react";

import css from "./stage.css?raw";
import { applyTheme, getTheme } from "./theme";

// Sora for the big geometric headlines, Inter for body, a mono for labels.
const FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700;800&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap";

/**
 * Route-scoped stylesheet and webfonts for the stage template and the slides
 * page: added to <head> on mount, removed on unmount. The fonts go in as a
 * <link>, never a CSS @import (see eventshub/Styles.tsx for why).
 */
export function Styles() {
  useEffect(() => {
    const style = document.createElement("style");
    style.setAttribute("data-landing", "stage");
    style.textContent = css;
    const fonts = document.createElement("link");
    fonts.rel = "stylesheet";
    fonts.setAttribute("data-landing", "stage-fonts");
    fonts.href = FONTS_HREF;
    document.head.append(fonts, style);
    applyTheme(getTheme());
    return () => {
      style.remove();
      fonts.remove();
    };
  }, []);
  return null;
}
