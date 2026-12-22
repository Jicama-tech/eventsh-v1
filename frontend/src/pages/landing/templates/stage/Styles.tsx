import { useEffect } from "react";

import css from "./stage.css?raw";
import { applyTheme, getTheme } from "./theme";

// Serif display (with italics), a rounded sans for body, a mono for eyebrows.
const FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..800;1,9..144,300..800&family=Plus+Jakarta+Sans:wght@300..800&family=JetBrains+Mono:wght@400;500&display=swap";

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
