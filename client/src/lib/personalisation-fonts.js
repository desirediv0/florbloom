import { Courier_Prime, Dancing_Script, Great_Vibes, Montserrat, Pacifico, Playfair_Display } from "next/font/google";

// Not preloaded: the browser only downloads the ones a personalised product shows
const elegant = Great_Vibes({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
const handwritten = Dancing_Script({ subsets: ["latin"], weight: "600", display: "swap", preload: false });
const classic = Playfair_Display({ subsets: ["latin"], weight: "500", display: "swap", preload: false });
const modern = Montserrat({ subsets: ["latin"], weight: "500", display: "swap", preload: false });
const playful = Pacifico({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
const typewriter = Courier_Prime({ subsets: ["latin"], weight: "400", display: "swap", preload: false });

/** Same ids as server/utils/personalisation.js */
export const FONTS = {
    elegant: { label: "Elegant script", family: elegant.style.fontFamily },
    handwritten: { label: "Handwritten", family: handwritten.style.fontFamily },
    classic: { label: "Classic serif", family: classic.style.fontFamily },
    modern: { label: "Modern", family: modern.style.fontFamily },
    playful: { label: "Playful", family: playful.style.fontFamily },
    typewriter: { label: "Typewriter", family: typewriter.style.fontFamily },
};
