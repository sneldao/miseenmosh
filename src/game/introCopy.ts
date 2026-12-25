/** Intro framing copy — WP0 copy lock.
 *  Single source for title promise, boot lines, and (WP2/WP3) N1 briefing
 *  + service chyrons. No logic, no imports — safe to use from HUD, boot,
 *  and state. Lines kept <90 chars to fit 480px layouts. */

export const INTRO = {
  titleSub: "Spot the inspector. Keep the brigade.",
  titleHint: "Mouse + keyboard · bigger screen plays best",
  residencyLine: "NIGHT 1/9 · 5★ → LE MOSH · 10★ → MOSH & SON",
  arcadeCta: "PLAY TODAY'S SERVICE",
  arcadeNote: "150 seconds · no save",
  arcadeKicker: "ARCADE SLICE — 150 SECONDS",
  residencyCta: "TAKE THE PASS — NINE NIGHTS",
  seasonLine: "THE SEASON — nine nights · four guest chefs · four exams",
  sponsorLine: "Voices: ElevenLabs · Cast & room: Meshy · Dishes: fal",
  n1Head: "NIGHT 1 — STALL 86",
  n1Why:
    "A street stall with delusions. You're the chef because you're the only one who came back.",
  bootLines: [
    "Waking Petra…",
    "Holding the sauce…",
    "Timing the soufflé…",
    "Beefcakes in the alley…",
    "Inspector in the room…",
  ],
  serviceChyrons: [
    { who: "PETRA", text: "Service, chef. First plate is honest." },
    { who: "PETRA", text: "Second one — turn it. Then judge." },
    { who: "THE ROOM", text: "The inspector's out there. Feed them first." },
  ],
  // first shift — three cards a new device sees once, before its first
  // briefing. One idea per card: the job, the loop, the hands. Text channel
  // only; the service is still the real tutorial.
  firstShift: [
    {
      kicker: "FIRST SHIFT · 1 OF 3 · THE JOB",
      head: "FEED THE ROOM IN 150 SECONDS.",
      lines: [
        "Dockets land on the rail. Every plate you get to its table counts.",
        "The inspector is in the room. Read their tell, then flag them before they leave.",
      ],
      rows: [] as [string, string][],
      cta: "NEXT",
    },
    {
      kicker: "FIRST SHIFT · 2 OF 3 · THE PASS",
      head: "CALL IT. FIRE IT. PLATE IT.",
      lines: ["Every dish takes three moves."],
      rows: [
        ["1–9", "Call a docket — or aim at it and click"],
        ["CLICK / F", "Fire when it's cooked to gold, then collect the plate"],
        ["S", "Serve the plate in your hands"],
      ] as [string, string][],
      cta: "NEXT",
    },
    {
      kicker: "FIRST SHIFT · 3 OF 3 · YOUR HANDS",
      head: "ONE PLATE WIDE, THEN THE PASS.",
      lines: [
        "Your first plate is served from the wide view. The clock waits for it.",
        "After that, click to take the pass: the mouse looks around and the reticle names what a click does.",
      ],
      rows: [
        ["CLICK", "Take the pass — the mouse looks around"],
        ["AIM + CLICK", "Fire, collect or flag — the reticle names it"],
        ["I / RIGHT-CLICK", "Inspect the plate before you serve it"],
        ["V", "Switch between the pass and the wide view"],
        ["?", "The full manual, any time"],
      ] as [string, string][],
      cta: "OPEN THE DOORS",
    },
  ],
} as const;
