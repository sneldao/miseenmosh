// Baked voice, no keys, no network. The brigade chorus is generated audio
// (fal Kokoro → assets/voice/bake.mjs → public/voice/*.mp3) shipped in the
// bundle; the review read-out stays on the platform's own speech synth
// because its text is dynamic. Everything here is best-effort: no synth,
// no files, no voices, no problem — the game never waits on a voice.

import { BRIGADE_RESPONSES } from "./barks";
import {
  TAKEOVER_LINE,
  TAKEOVER_VOICE_FILE,
  type TakeoverKind,
} from "./takeover";
import {
  audioContext,
  duckAmbience,
  isMasterMuted,
  voiceOutput,
} from "./sound";

const VOICE_KEY = "mem-voice";

// on by default — the brigade talks, that is the product. The stored "off"
// (U toggle / title menu) is the only thing that silences it.
let enabled = true;
try {
  enabled = localStorage.getItem(VOICE_KEY) !== "off";
} catch {
  /* private mode — voice stays on unless the player turns it off */
}

export function voiceEnabled(): boolean {
  return enabled;
}

export function setVoiceEnabled(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem(VOICE_KEY, on ? "on" : "off");
  } catch {}
  if (!on) stopVoice();
}

function synth(): SpeechSynthesis | null {
  if (!enabled || isMasterMuted()) return null;
  try {
    if (typeof window === "undefined" || !("speechSynthesis" in window))
      return null;
    return window.speechSynthesis;
  } catch {
    return null;
  }
}

export function stopVoice() {
  if (reviewTimer !== null && typeof window !== "undefined")
    window.clearTimeout(reviewTimer);
  reviewTimer = null;
  try {
    // Cancel even while disabled/muted; synth() deliberately refuses then.
    if (typeof window !== "undefined" && "speechSynthesis" in window)
      window.speechSynthesis.cancel();
  } catch {}
  for (const v of Object.values(baked)) {
    try {
      v.el.pause();
    } catch {}
  }
}

/** Baked chorus takes — one mp3 per BRIGADE_RESPONSES entry, mixed from
 *  per-cook fal stems. A file that 404s or won't decode marks itself dead
 *  and we fall back to the synth forever after. Playback is routed through
 *  the WebAudio voice bus where possible, so host mute and the mix apply. */
interface BakedVoice {
  el: HTMLAudioElement;
  routed: boolean;
  src?: MediaElementAudioSourceNode;
}

const baked: Record<number, BakedVoice> = {};
const bakedDead = new Set<number>();
const namedBaked: Record<string, BakedVoice> = {};
const namedDead = new Set<string>();
// playback is looked up by file — chorus and named takes share the one cache
const bakedByFile: Record<string, BakedVoice> = {};
let lastBakedFailure: string | null = null;

/** Small meter/debug surface for browser QA; never used by gameplay. */
export function voiceDiagnostics() {
  return {
    enabled,
    bakedLoaded: Object.keys(baked).length + Object.keys(namedBaked).length,
    bakedDead: [...bakedDead, ...namedDead],
    lastBakedFailure,
  };
}

function routeBaked(v: BakedVoice, pan = 0) {
  if (v.routed) return;
  const ac = audioContext();
  const out = voiceOutput();
  if (!ac || !out) return;
  try {
    const src = ac.createMediaElementSource(v.el);
    if (pan) {
      const p = ac.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      src.connect(p).connect(out);
    } else {
      src.connect(out);
    }
    v.src = src;
    v.routed = true;
  } catch {
    // A browser that refuses media-element routing still gets the direct tag.
  }
}

function playBaked(idx: number): boolean {
  return playBakedFile(`voice/chorus-${idx}.mp3`, `dead-${idx}`, (v) => {
    baked[idx] = v;
  });
}

/** Named hinge takes — Petra's opening verdicts and house-rule lines, baked
 *  by scripts/elevenlabs-bake.mjs. A missing file marks itself dead and the
 *  synth takes the line, exactly like the chorus. */
const NAMED: Record<string, string> = {
  "You saw it. You sent it anyway. I heard you.":
    "voice/petra-opening-serve.mp3",
  "Dark pastry. Grey centre. You saw it. Back to me.":
    "voice/petra-opening-sendback.mp3",
  "You saw it. Then you chose the tiles. So did I.":
    "voice/petra-opening-smash.mp3",
  "Double shift. Bring a broom.": "voice/petra-rule-double.mp3",
  "No bin. Cook everything.": "voice/petra-rule-nobin.mp3",
  "Short fuse. Move.": "voice/petra-rule-shortfuse.mp3",
  "Play it straight. Good.": "voice/petra-rule-none.mp3",
  // service chyrons (introCopy.ts) — exact-text matches, picked up by speakLine
  "Service, chef. First plate is honest.": "voice/petra-chyron-first.mp3",
  "Second one — turn it. Then judge.": "voice/petra-chyron-second.mp3",
  // coaching notes (serviceReview.ts petraCoachingNote) — the fixed lines a
  // failing night earns; keys are the exact game strings, £ sign included
  "Call tickets in ones. A station drowns at three, and a drowning station burns — and then it leaves.":
    "voice/petra-note-walkouts.mp3",
  "The rail is not a shelf. Oldest docket first: call it, fire it, judge it. Then the next one.":
    "voice/petra-note-misses.mp3",
  "The tiles cost £12 a plate. Send it back instead — it comes out golden the second time.":
    "voice/petra-note-smashed.mp3",
  "Inspect before you judge. The plate tells you everything; you only have to look.":
    "voice/petra-note-served.mp3",
  // pass calls (state.ts shoutLine) — the fire call on every ticket and the
  // SERVICE on every clean plate; keys are the exact strings shoutLine builds
  "Firing Scallop, one!": "voice/petra-fire-scallop.mp3",
  "Firing Beef Wellington!": "voice/petra-fire-wellington.mp3",
  "Firing Red mullet, crying!": "voice/petra-fire-mullet.mp3",
  "Firing Risotto (stood up)!": "voice/petra-fire-risotto.mp3",
  "Firing Lamb sauce (missing)!": "voice/petra-fire-lambsauce.mp3",
  "Firing Pommes purée!": "voice/petra-fire-pommes.mp3",
  "Firing Foie torchon!": "voice/petra-fire-foie.mp3",
  "Firing Soufflé (weeping)!": "voice/petra-fire-souffle.mp3",
  "Firing Tart of the day!": "voice/petra-fire-tart.mp3",
  "Service!": "voice/petra-service-call.mp3",
  // untargeted rage (CHEF_BARKS, index-keyed) — the templated station barks
  // carry cook names, have no fixed string, and stay on the feed as text
  "IT'S STILL RAW.": "voice/petra-bark-0.mp3",
  "WHERE'S THE LAMB SAUCE?": "voice/petra-bark-1.mp3",
  "Perfection is a thousand small things. Do one of them.":
    "voice/petra-bark-2.mp3",
  "It's not the pan. It's you.": "voice/petra-bark-3.mp3",
  "My grandmother plates faster. She's dead.": "voice/petra-bark-4.mp3",
  "The pass does not forgive.": "voice/petra-bark-5.mp3",
  "Season it like you mean it.": "voice/petra-bark-6.mp3",
  "This is a kitchen, not a group therapy session.": "voice/petra-bark-7.mp3",
  "You're so raw you're still swimming.": "voice/petra-bark-8.mp3",
  "This wouldn't pass at a food fight.": "voice/petra-bark-9.mp3",
  "It needs… everything.": "voice/petra-bark-10.mp3",
  "The garnish gave up. Like you.": "voice/petra-bark-11.mp3",
  "I have seen better technique in a food blender.": "voice/petra-bark-12.mp3",
  "One day you'll make me proud. It is not today.": "voice/petra-bark-13.mp3",
};

function playBakedByName(key: string): boolean {
  const file = NAMED[key];
  if (!file) return false;
  return playBakedFile(file, `dead-${key}`, (v) => {
    namedBaked[key] = v;
  });
}

function playBakedFile(
  file: string,
  deadKey: string,
  cache: (v: BakedVoice) => void,
  onDone?: () => void,
  opts: { pan?: number } = {},
): boolean {
  if (!enabled || isMasterMuted() || namedDead.has(deadKey)) {
    lastBakedFailure = !enabled
      ? "voice-disabled"
      : isMasterMuted()
        ? "master-muted"
        : deadKey;
    return false;
  }
  const ac = audioContext();
  if (!ac) {
    lastBakedFailure = "no-audio-context";
    return false;
  }
  if (ac.state === "suspended") void ac.resume();
  try {
    let v = bakedByFile[file];
    if (!v) {
      const el = new Audio(`${import.meta.env.BASE_URL}${file}`);
      el.preload = "auto";
      v = { el, routed: false };
      el.addEventListener("error", () => namedDead.add(deadKey));
      bakedByFile[file] = v;
      cache(v);
    }
    routeBaked(v, opts.pan ?? 0);
    v.el.currentTime = 0;
    const dur =
      Number.isFinite(v.el.duration) && v.el.duration > 0
        ? v.el.duration
        : 1.65;
    duckAmbience(dur + 0.35);
    if (onDone) {
      // fired exactly once: playback can end, fail, or be stopped under the
      // chain, and the caller is a script beat that must not hang either way
      let fired = false;
      const fire = () => {
        if (fired) return;
        fired = true;
        try {
          onDone();
        } catch {}
      };
      v.el.addEventListener("ended", fire, { once: true });
      if (typeof window !== "undefined")
        window.setTimeout(fire, (dur + 0.8) * 1000);
    }
    void v.el.play().catch(() => {});
    lastBakedFailure = null;
    return true;
  } catch (err) {
    lastBakedFailure = err instanceof Error ? err.message : "playback-error";
    namedDead.add(deadKey);
    return false;
  }
}

/** Pick a roughly-local voice so the read-out works in the offline sandbox. */
function pickVoice(
  s: SpeechSynthesis,
  seed: number,
): SpeechSynthesisVoice | null {
  try {
    const vs = s.getVoices();
    if (!vs.length) return null;
    const local = vs.filter((v) => v.localService);
    const pool = local.length ? local : vs;
    return pool[seed % pool.length] ?? null;
  } catch {
    return null;
  }
}

function say(
  text: string,
  opts: {
    pitch?: number;
    rate?: number;
    seed?: number;
    onEnd?: () => void;
  } = {},
): boolean {
  const s = synth();
  if (!s) return false;
  try {
    // one line at a time — the pass talks over itself otherwise
    if (s.speaking) s.cancel();
    duckAmbience(Math.min(4, 0.8 + text.length / 16));
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice(s, opts.seed ?? 0);
    if (v) u.voice = v;
    u.pitch = opts.pitch ?? 1;
    u.rate = opts.rate ?? 1.05;
    u.volume = 0.9;
    if (opts.onEnd) {
      u.onend = () => {
        try {
          opts.onEnd!();
        } catch {
          /* a chained voice is still texture */
        }
      };
    }
    s.speak(u);
    return true;
  } catch {
    /* voice is texture, never load-bearing */
    return false;
  }
}

// Prime the voice list after the first gesture (some browsers load async).
try {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.getVoices();
  }
} catch {}

/** The brigade answers the scream — baked ensemble takes first, the
 *  platform synth behind them if a take is missing. */
export function speakChorus(line: string, over: boolean) {
  if (over) {
    say("...", { pitch: 0.6, rate: 0.9, seed: 7 });
    return;
  }
  const idx = BRIGADE_RESPONSES.indexOf(line);
  if (idx >= 0 && playBaked(idx)) return;
  const clean = line.replace(/[""]/g, "").slice(0, 40) || "Yes, chef!";
  say(clean, {
    pitch: 0.8 + Math.random() * 0.5,
    rate: 1.15,
    seed: Math.floor(Math.random() * 8),
  });
}

/** One scripted line in a cook's voice — hinge moments only (first plate,
 *  house rule), never the running commentary. Best-effort like the rest. */
export function speakLine(text: string, seed = 1) {
  if (playBakedByName(text.trim())) return;
  say(text.slice(0, 140), { pitch: 0.9, rate: 1.0, seed });
}

/** The table's side of a taste card — two takes per band, baked by
 *  scripts/elevenlabs-taste.mjs. The fine band stays unvoiced. */
export const TASTE_VOICE: Record<"nectar" | "delight" | "fine" | "horror", string[]> = {
  nectar: ["voice/taste-nectar-0.mp3", "voice/taste-nectar-1.mp3"],
  delight: ["voice/taste-delight-0.mp3", "voice/taste-delight-1.mp3"],
  fine: ["voice/taste-fine-0.mp3", "voice/taste-fine-1.mp3"],
  horror: ["voice/taste-horror-0.mp3", "voice/taste-horror-1.mp3"],
};

export function speakTaste(
  band: keyof typeof TASTE_VOICE,
  seed: number,
  fallbackText: string,
  pan = 0.4,
): boolean {
  if (band === "fine") return false;
  const list = TASTE_VOICE[band];
  const file = list[Math.abs(Math.floor(seed)) % list.length];
  if (playBakedFile(file, `dead-${file}`, () => {}, undefined, { pan })) return true;
  return say(fallbackText, { pitch: 1, rate: 1.0, seed });
}

/** Z1 station takeovers: the cook's one line as the camera warps to them. */
export function speakTakeover(kind: TakeoverKind): boolean {
  const file = TAKEOVER_VOICE_FILE[kind];
  if (playBakedFile(file, `dead-${file}`, () => {})) return true;
  const text = TAKEOVER_LINE[kind];
  return say(text, {
    pitch: kind === "stay" ? 1.05 : kind === "whisk" ? 0.85 : 0.95,
    rate: 1.0,
    seed: kind === "whisk" ? 2 : kind === "stay" ? 5 : 1,
  });
}

// --- service chatter: the room working -------------------------------------
// Voice-only atmosphere, not copy: it plays whether or not the spoken-copy
// toggle (U) is on, because it is the sound of a kitchen, like the sear —
// the master mute still silences it. Exchanges were baked as one ElevenLabs
// v3 dialogue take (scripts/elevenlabs-chatter.mjs); the call and its answer
// share a file, so the reply lands on the model's own beat. One take at a
// time: the pass talks over itself otherwise.
const CHATTER: Record<string, string> = {
  "Order up! Table four walking!": "voice/chatter-order-up.mp3",
  "Fire two, chef. Both at once.": "voice/chatter-fire-two.mp3",
  "Behind — hot pan! Hot pan!": "voice/chatter-behind.mp3",
  "Two minutes on the fish, chef!": "voice/chatter-two-minutes.mp3",
  "Every night with the soufflé. Every single night.":
    "voice/chatter-souffle.mp3",
  "Six covers, one pan. Again.": "voice/chatter-six-covers.mp3",
  "These tickets are having a laugh.": "voice/chatter-tickets.mp3",
  "That plate's a peach, chef.": "voice/chatter-peach.mp3",
  "Clean fire. Clean pass. Don't jinx it.": "voice/chatter-clean-fire.mp3",
  "We're flying tonight, chef. We're actually flying.":
    "voice/chatter-flying.mp3",
  // the mother tongue (scripts/elevenlabs-room.mjs) — voice-only, like all
  // chatter: the room mutters, swears and celebrates in its own languages
  "Andiamo!": "voice/room-it-andiamo.mp3",
  "Dai, dai, dai!": "voice/room-it-dai.mp3",
  "Cazzo!": "voice/room-it-cazzo.mp3",
  "Madonna mia…": "voice/room-it-madonna.mp3",
  "Brava. Brava.": "voice/room-it-brava.mp3",
  "Opa!": "voice/room-el-opa.mp3",
  "Éla re!": "voice/room-el-ela.mp3",
  "Kalá, kalá.": "voice/room-el-kala.mp3",
  "Sigá, sigá.": "voice/room-el-siga.mp3",
  "Yamas!": "voice/room-el-yamas.mp3",
  "Vamos, vamos!": "voice/room-pt-vamos.mp3",
  "Boa!": "voice/room-pt-boa.mp3",
  "Já está, chef.": "voice/room-pt-jaesta.mp3",
  "Calma, calma.": "voice/room-pt-calma.mp3",
  "Oui, chef!": "voice/room-fr-oui.mp3",
  "Magnifique!": "voice/room-fr-magnifique.mp3",
  "Bravo! Bravo!": "voice/chatter-bravo.mp3",
};

const CHATTER_GAIN = 0.55;
const chatterByFile: Record<string, BakedVoice & { gain?: GainNode }> = {};
let chatterNow: HTMLAudioElement | null = null;
let chatterTimer: number | null = null;

/** Say one chatter take by its exact text; unknown text is silently skipped
 *  (the templated barks are feed lines, not takes). */
export function speakChatter(text: string) {
  const file = CHATTER[text];
  if (file) playChatterFile(file, 0, CHATTER_GAIN);
}

/** The brigade answers the pass — the baked chorus takes ("Heard, chef.",
 *  "On it, chef.") a beat after a fire call, quieter than the chorus itself. */
export function speakChatterAnswer(idx: number, delay = 1.1) {
  playChatterFile(`voice/chorus-${idx}.mp3`, delay, CHATTER_GAIN * 0.9);
}

function stopChatter() {
  if (chatterTimer !== null && typeof window !== "undefined")
    window.clearTimeout(chatterTimer);
  chatterTimer = null;
  if (chatterNow) {
    try {
      chatterNow.pause();
    } catch {}
    chatterNow = null;
  }
}

function playChatterFile(file: string, delay: number, gain: number) {
  if (isMasterMuted()) return;
  const ac = audioContext();
  if (!ac) return;
  if (ac.state === "suspended") void ac.resume();
  try {
    let v = chatterByFile[file];
    if (!v) {
      const el = new Audio(`${import.meta.env.BASE_URL}${file}`);
      el.preload = "auto";
      v = { el, routed: false, gain: ac.createGain() };
      chatterByFile[file] = v;
    }
    const out = voiceOutput();
    if (!v.routed && out && v.gain) {
      try {
        v.src = ac.createMediaElementSource(v.el);
        v.src.connect(v.gain);
        v.gain.connect(out);
        v.routed = true;
      } catch {
        // direct tag fallback: plays, at tag level
      }
    }
    if (v.gain) v.gain.gain.value = gain;
    const start = () => {
      chatterTimer = null;
      stopChatterNow();
      chatterNow = v.el;
      v.el.currentTime = 0;
      duckAmbience(Math.min(3.2, 1.2 + (v.el.duration || 2) * 0.35));
      void v.el.play().catch(() => {});
    };
    stopChatter();
    if (delay > 0 && typeof window !== "undefined") {
      chatterTimer = window.setTimeout(start, delay * 1000);
    } else {
      start();
    }
  } catch {
    /* chatter is texture, never load-bearing */
  }
}

function stopChatterNow() {
  if (chatterNow) {
    try {
      chatterNow.pause();
    } catch {}
    chatterNow = null;
  }
}

/** Baked-or-silent: ambient lines that stay feed text when no take exists.
 *  The templated barks substitute cook names, never match NAMED, and quietly
 *  stay written — only the fixed strings earn Petra's voice out loud. */
export function speakBaked(text: string) {
  playBakedByName(text.trim());
}

// --- visiting chefs: the Order Book speaks --------------------------------
// Six takes per chef, baked by scripts/elevenlabs-chefs.mjs from the exact
// season.ts strings. Keyed by chef id + phase rather than text so the same
// take covers the briefing and the pass; a missing file falls back to the
// platform synth reading the native line.
export type ChefPhase = "demand" | "call" | "kept" | "lost" | "nod" | "miss";

const CHEF_FILES: Record<string, Record<ChefPhase, string>> = {
  carmen: {
    demand: "voice/chef-carmen-demand.mp3",
    call: "voice/chef-carmen-call.mp3",
    kept: "voice/chef-carmen-kept.mp3",
    lost: "voice/chef-carmen-lost.mp3",
    nod: "voice/chef-carmen-nod.mp3",
    miss: "voice/chef-carmen-miss.mp3",
  },
  laurent: {
    demand: "voice/chef-laurent-demand.mp3",
    call: "voice/chef-laurent-call.mp3",
    kept: "voice/chef-laurent-kept.mp3",
    lost: "voice/chef-laurent-lost.mp3",
    nod: "voice/chef-laurent-nod.mp3",
    miss: "voice/chef-laurent-miss.mp3",
  },
  adaeze: {
    demand: "voice/chef-adaeze-demand.mp3",
    call: "voice/chef-adaeze-call.mp3",
    kept: "voice/chef-adaeze-kept.mp3",
    lost: "voice/chef-adaeze-lost.mp3",
    nod: "voice/chef-adaeze-nod.mp3",
    miss: "voice/chef-adaeze-miss.mp3",
  },
  kenji: {
    demand: "voice/chef-kenji-demand.mp3",
    call: "voice/chef-kenji-call.mp3",
    kept: "voice/chef-kenji-kept.mp3",
    lost: "voice/chef-kenji-lost.mp3",
    nod: "voice/chef-kenji-nod.mp3",
    miss: "voice/chef-kenji-miss.mp3",
  },
};

const CHEF_SYNTH: Record<string, { pitch: number; rate: number; seed: number }> = {
  carmen: { pitch: 1.06, rate: 1.02, seed: 11 },
  laurent: { pitch: 0.9, rate: 0.96, seed: 12 },
  adaeze: { pitch: 0.95, rate: 0.99, seed: 13 },
  kenji: { pitch: 1.0, rate: 0.95, seed: 14 },
};

/** A visiting chef's line: baked take first (native voice), the synth's
 *  reading of the same native text as the fallback. `voice` is the chef id
 *  season.ts carries ("carmen" | "laurent" | "adaeze" | "kenji"). */
export function speakChef(voice: string, phase: ChefPhase, text: string) {
  const file = CHEF_FILES[voice]?.[phase];
  if (
    file &&
    playBakedFile(file, `chef-${voice}-${phase}`, (v) => {
      namedBaked[`chef-${voice}-${phase}`] = v;
    })
  )
    return;
  say(text.slice(0, 140), { ...(CHEF_SYNTH[voice] ?? { pitch: 1, rate: 1, seed: 9 }) });
}

/** The same line, then a beat: the review's verdict hands the room to the
 *  critic when the take ends, so two voices never talk over each other. If
 *  voice is off (or mute, or no synth and no file) the beat runs at once —
 *  the read-out is never gated on a voice. */
export function speakChefThen(
  voice: string,
  phase: ChefPhase,
  text: string,
  after: () => void,
) {
  const file = CHEF_FILES[voice]?.[phase];
  if (
    file &&
    playBakedFile(
      file,
      `chef-${voice}-${phase}`,
      (v) => {
        namedBaked[`chef-${voice}-${phase}`] = v;
      },
      after,
    )
  )
    return;
  if (
    !say(text.slice(0, 140), {
      ...(CHEF_SYNTH[voice] ?? { pitch: 1, rate: 1, seed: 9 }),
      onEnd: after,
    })
  )
    after();
}

let reviewTimer: number | null = null;

/** The review read-out: a beat after the sting, then stars and the quotable
 *  line. Slower and lower than the brigade so the critic owns the room. When
 *  the night earned a coaching note, Petra leans in after the critic finishes
 *  — her baked take if the file made it, her synth shadow if not. */
export function speakReview(
  stars: number,
  quote: string,
  coachingNote?: string | null,
) {
  const starLine =
    stars >= 5
      ? "Five stars."
      : stars >= 4
        ? "Four stars."
        : stars === 3
          ? "Three stars."
          : stars === 2
            ? "Two stars."
            : stars === 1
              ? "One star."
              : "No stars.";
  const text = `${starLine} ${quote.slice(0, 220)}`;
  if (reviewTimer !== null && typeof window !== "undefined")
    window.clearTimeout(reviewTimer);
  const read = () => {
    say(text, {
      pitch: 0.86,
      rate: 0.96,
      seed: 3,
      onEnd: coachingNote ? () => speakLine(coachingNote, 3) : undefined,
    });
  };
  if (typeof window === "undefined") {
    read();
    return;
  }
  reviewTimer = window.setTimeout(() => {
    reviewTimer = null;
    read();
  }, 430);
}
