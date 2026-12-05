import { mountRocket } from "./rocket-scene";
import "./style.css";

const params = new URLSearchParams(location.search);
document.documentElement.classList.toggle("embed", params.has("embed"));
const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const button = document.querySelector<HTMLButtonElement>("#rocket");
const canvas = button?.querySelector("canvas");
if (!button || !canvas) throw new Error("Missing page elements");

mountRocket({ root: button, canvas, trigger: button, still });
