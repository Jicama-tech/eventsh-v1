import { LandingTemplate } from "../types";
import { CTA } from "./CTA";
import { Footer } from "./Footer";
import { Hero } from "./Hero";
import { Nav } from "./Nav";
import { HowItWorks, Modules, Replaces, Screens } from "./Sections";
import { SeeItInAction } from "./SeeItInAction";
import { Styles } from "./Styles";

/**
 * The "stage" template, the eventsh homepage: warm ink and paper with a
 * saffron accent, serif headlines with one italic word, a drifting event
 * graph behind the hero and a floor plan that sells itself. It follows the
 * Gurukulam homepage's look.
 *
 * Page order: hero, stat strip and who it is for (Replaces), the twelve
 * capabilities (Modules), the slides band (Screens), live demos, rollout and
 * FAQ (HowItWorks), then the closing call to action.
 */
export const stageTemplate: LandingTemplate = {
  rootClassName: "sg",
  Styles,
  Nav,
  Hero,
  Replaces,
  Modules,
  Screens,
  SeeItInAction,
  HowItWorks,
  CTA,
  Footer,
};
