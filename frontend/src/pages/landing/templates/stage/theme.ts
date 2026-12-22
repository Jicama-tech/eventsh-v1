import { useState } from "react";

// Light / dark for the stage template and the slides page. Dark is the
// default; the choice is remembered. It is applied as a class on every `.sg`
// root, so it never touches the rest of the app's theme.
const KEY = "eventsh_landing_theme";
export type Theme = "dark" | "light";

export function getTheme(): Theme {
  try {
    return localStorage.getItem(KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function applyTheme(t: Theme) {
  document
    .querySelectorAll(".sg")
    .forEach((el) => el.classList.toggle("sg-light", t === "light"));
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(getTheme);
  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* private window: the choice just won't be remembered */
    }
    applyTheme(next);
  };
  return [theme, toggle] as const;
}
