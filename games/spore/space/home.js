/* Missions from home. Ask your own empire for work (Missions in the comm screen) and, like any other
   giver, it offers jobs: the first steps of the game, each paid in credits. They are turned in at home.
   Also: colonies. Hold above a living world and you can settle it; it pays while you play. */
import { HOME_KEY as KEY } from "./world.js";

/** Each step: what home hopes for, how we know it happened, and the thank-you. */
export const STEPS = [
  { id: "sample", title: "Study something living", ask: "Home would love to study something living.", pay: 40, done: (c) => c.maxSpecimens >= 1 },
  { id: "ore", title: "Bring ore for the workshops", ask: "The workshops are short of ore.", pay: 60, done: (c) => c.maxOre >= 5 },
  { id: "away", title: "Visit another star", ask: "Home has never seen another sun up close.", pay: 80, done: (c) => c.S.starId !== c.homeId },
  { id: "contact", title: "Make contact with another people", ask: "Is anyone out there? Home wants to hear a voice.", pay: 120, done: (c) => c.met() },
  { id: "kind", title: "Win a stranger's goodwill", ask: "A friendly word costs nothing.", pay: 80, done: (c) => c.any((r) => r.praised || r.gifts > 0) },
  { id: "job", title: "Finish a job for another people", ask: "Strangers pay well for small favours.", pay: 120, done: (c) => c.any((r) => r.round > 0) },
  { id: "drive", title: "Upgrade your drive", ask: "A stronger drive would take you further.", pay: 150, done: (c) => c.S.drive >= 1 },
  { id: "pirates", title: "Clear pirates from a system", ask: "Pirates linger in the dark between stars.", pay: 150, done: (c) => c.S.cleared.size > 0 },
  { id: "colony", title: "Settle a world of your own", ask: "A world of your own would be a fine thing.", pay: 250, done: (c) => c.colonies.length > 0 },
  { id: "route", title: "Start a trade route", ask: "Ships could run between friends, and pay.", pay: 250, done: (c) => c.any((r) => r.route) },
  { id: "ally", title: "Make an ally", ask: "Friends who would stand with you.", pay: 500, done: (c) => c.any((r) => r.allied) },
];
export const COLONY_COST = { ore: 5, credits: 40 };
export const COLONY_PAY = 3; // credits for each colony every few seconds

export function createHome({ S, comms, homeId, toast, sound }) {
  let st = { done: [], colonies: [], maxOre: 0, maxSpecimens: 0 };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
    if (raw.seed === comms.seed) st = { ...st, ...raw };
  } catch {}
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...st, seed: comms.seed }));
    } catch {}
  };

  const style = document.createElement("style");
  style.textContent = `#bSettle{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(140px + env(safe-area-inset-bottom));padding:10px 18px;border-radius:22px;border:1px solid rgba(92,240,200,.6);background:rgba(10,30,34,.7);color:#cffff1;font:600 14px system-ui,sans-serif;z-index:6;min-height:44px}
#bSettle[hidden],body.stars #bSettle{display:none}`;
  document.head.appendChild(style);
  const settle = document.createElement("button");
  settle.id = "bSettle";
  settle.hidden = true;
  document.body.appendChild(settle);

  const ctx = () => ({
    S,
    homeId,
    colonies: st.colonies,
    maxOre: st.maxOre,
    maxSpecimens: st.maxSpecimens,
    any: (f) => Object.values(comms.rels).some((r) => f(r)),
    met: () => comms.world.empires.some((e) => comms.rels[e.id].met),
  });
  const stepOf = (id) => STEPS.find((x) => x.id === id);
  /** Keep the high-water marks (ore and specimens can be sold again) and the saved state fresh. */
  function track() {
    st.maxOre = Math.max(st.maxOre, S.ore || 0);
    st.maxSpecimens = Math.max(st.maxSpecimens, S.specimens || 0);
  }
  const isDone = (id) => !!stepOf(id)?.done((track(), ctx()));
  /** The next jobs home can give: the first few steps nobody has turned in yet. */
  const offers = () => STEPS.filter((x) => !st.done.includes(x.id)).slice(0, 2).map((x) => ({ kind: "home", id: x.id, base: x.pay }));
  const complete = (id) => {
    if (!st.done.includes(id)) st.done.push(id);
    save();
  };
  const describe = (id) => stepOf(id)?.title || "A job for home";

  /* Colonies: hold above a living world that nobody else holds. */
  const key = (star, body) => star.id + ":" + body.name;
  let target = null;
  function update(sys, orbiting) {
    const b = orbiting;
    const ok = b && !b.type.startsWith("gas") && !b.info?.homeworld && !comms.world.of(sys.star.id) && sys.star.id !== homeId && !st.colonies.includes(key(sys.star, b));
    target = ok ? { sys, b } : null;
    settle.hidden = !ok;
    if (ok) {
      const afford = S.ore >= COLONY_COST.ore && S.credits >= COLONY_COST.credits;
      settle.textContent = `Settle ${b.name}`;
      settle.style.opacity = afford ? 1 : 0.55;
      settle.title = `${COLONY_COST.ore} ore, ${COLONY_COST.credits} credits`;
    }
  }
  settle.onclick = () => {
    if (!target) return;
    if (S.ore < COLONY_COST.ore || S.credits < COLONY_COST.credits) return toast(`Needs ${COLONY_COST.ore} ore and ${COLONY_COST.credits} credits`, 3);
    S.ore -= COLONY_COST.ore;
    S.credits -= COLONY_COST.credits;
    st.colonies.push(key(target.sys.star, target.b));
    toast(`${target.b.name} is settled`, 3.5);
    sound?.tone(300, 900, 0.5, "sine", 0.12);
    comms.showCredits();
    save();
  };
  setInterval(() => {
    if (st.colonies.length) {
      S.credits += st.colonies.length * COLONY_PAY;
      comms.showCredits();
    }
  }, 6000);
  setInterval(track, 1000);
  return { update, offers, isDone, complete, describe, state: () => st, steps: STEPS };
}
