import { mountOrbit } from "./orbit-scene";
import "./style.css";

const params = new URLSearchParams(location.search);
document.documentElement.classList.toggle("embed", params.has("embed"));
const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const root = document.querySelector<HTMLElement>("#orbit");
const canvas = root?.querySelector("canvas");
const caption = document.querySelector<HTMLElement>("#caption");
if (!root || !canvas || !caption) throw new Error("Missing page elements");

const links = [...root.querySelectorAll<HTMLAnchorElement>(".orbit-labels a")];

// The demo has nowhere to navigate to, so clicking a planet just names it.
for (const a of links) {
  a.addEventListener("click", (e) => {
    e.preventDefault();
    caption.textContent = `${a.textContent} → ${a.getAttribute("href")}`;
  });
}

mountOrbit({ root, canvas, links, still });
