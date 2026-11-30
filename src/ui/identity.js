import {LEVEL_ROUTES} from "../levels/campaign.js";
/** Canonical spell identity. Keep formal maths names visible throughout the game. */
export const SPELLS = Object.freeze([
  Object.freeze({"id":"translate","label":"Translation","color":"#4EADC3","description":"Move without turning or resizing.","example":"Four units right, two units down.","icon":"assets/ui/translate.svg"}),
  Object.freeze({"id":"rotate","label":"Rotation","color":"#D5A044","description":"Turn about a chosen centre.","example":"90° clockwise about (2, 3).","icon":"assets/ui/rotate.svg"}),
  Object.freeze({"id":"enlarge","label":"Enlargement","color":"#65A77A","description":"Change size about a centre, preserving shape.","example":"Scale factor 2, centre (1, 1).","icon":"assets/ui/enlarge.svg"}),
  Object.freeze({"id":"reflect","label":"Reflection","color":"#A57ACB","description":"Flip a shape across a mirror line.","example":"Reflection in the line x = 5.","icon":"assets/ui/reflect.svg"}),
]);

export function getSpell(id) {
  return SPELLS.find(spell => spell.id === id) ?? null;
}

/** Title and spellbook are real views; no gameplay is simulated by this menu. */
export function mountIdentity(document, state, onViewChange = () => {}, {continueRoute=()=>"level1"}={}) {
  const title = document.getElementById("title-view");
  const book = document.getElementById("spellbook-view");
  const room = document.getElementById("room-view");
  const results = document.getElementById("results-view");
  const campaign = document.getElementById("campaign-view");
  const wardrobe = document.getElementById("wardrobe-view");
  const art = document.getElementById("title-art");
  const name = document.getElementById("spell-name");
  const description = document.getElementById("spell-description");
  const example = document.getElementById("spell-example");
  const icon = document.getElementById("spell-image");
  const panel = document.getElementById("spell-detail");
  const vector = document.getElementById("translation-vector");
  if (!title || !book || !name || !description || !example || !icon || !panel) return null;
  const buttons = Array.from(document.querySelectorAll("[data-spell]"));
  const listeners = [];
  function on(element, fn) {
    if (!element) return;
    element.addEventListener("click", fn);
    listeners.push([element, fn]);
  }
  function select(id) {
    const spell = getSpell(id);
    if (!spell) return false;
    state.selectedSpell = id;
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.spell === id));
    name.textContent = spell.label;
    description.textContent = spell.description;
    example.textContent = spell.example;
    if (vector) vector.hidden = id !== "translate";
    icon.src = new URL("../../" + spell.icon, import.meta.url).href;
    panel.style.setProperty("--spell-colour", spell.color);
    return true;
  }
  function show(view,options={}) {
    const isRoom = view==="room"||LEVEL_ROUTES.includes(view);
    if (view !== "title" && view !== "spellbook" && !(isRoom && room) && !(view === "results" && results) && !(view === "campaign" && campaign) && !(view==="wardrobe"&&wardrobe)) return false;
    state.view = view;
    if(!isRoom&&typeof document.title==="string")document.title="Shapeweaver";
    title.hidden = view !== "title";
    book.hidden = view !== "spellbook";
    if (room) room.hidden = !isRoom;
    if (results) results.hidden = view !== "results";
    if (campaign) campaign.hidden = view !== "campaign";
    if (wardrobe) wardrobe.hidden = view !== "wardrobe";
    if (art) art.hidden = isRoom;
    onViewChange(view,options);
    document.getElementById(view === "title" ? (document.getElementById("open-continue")?"open-continue":"open-spellbook") : isRoom ? "room-heading" : view === "results" ? "results-heading" : view === "campaign" ? "campaign-heading" : view==="wardrobe"?"wardrobe-heading":"spellbook-heading")?.focus();
    return true;
  }
  for (const button of buttons) on(button, () => select(button.dataset.spell));
  on(document.getElementById("open-home"), event=>{if(event&&(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey))return;event?.preventDefault?.();show("title");});
  on(document.getElementById("open-continue"),()=>show(continueRoute(),{resume:true}));
  on(document.getElementById("open-campaign"), () => show("campaign"));
  on(document.getElementById("open-wardrobe"),()=>show("wardrobe"));
  on(document.getElementById("close-wardrobe"),()=>{show("title");document.getElementById("open-wardrobe")?.focus();});
  on(document.getElementById("close-campaign"), () => show("title"));
  on(document.getElementById("open-spellbook"), () => show("spellbook"));
  on(document.getElementById("close-spellbook"), () => show("title"));
  on(document.getElementById("open-room"), () => show("room"));
  on(document.getElementById("close-room"), () => show(campaign&&state.view!=="room"?"campaign":"title"));
  select(state.selectedSpell);
  return { select, show, destroy() { for (const [element, fn] of listeners) element.removeEventListener("click", fn); } };
}
