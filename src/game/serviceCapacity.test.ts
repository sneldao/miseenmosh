import { afterEach, expect, it, vi } from "vitest";
import type { DeliveryState, ServedPlate, Trip } from "./delivery";
import { GROUPED_LOADS, HATCH_RELAY } from "../scene/livingPass";
import { createReplayPlayer } from "./replay";
import { SIM_STEP } from "./timing";

vi.mock("./sound", () => ({ sfx: vi.fn(), playCookCell: vi.fn(), duckAmbience: vi.fn(), unlockAudio: vi.fn(), setMasterMuted: vi.fn() }));
vi.mock("./voice", () => ({
  speakBaked: vi.fn(), speakChorus: vi.fn(), speakChatter: vi.fn(), speakChatterAnswer: vi.fn(),
  speakLine: vi.fn(), speakTaste: vi.fn(), speakTakeover: vi.fn(), speakReview: vi.fn(), speakChef: vi.fn(),
  speakChefThen: vi.fn(),
}));
vi.mock("./og", () => ({ initOg: vi.fn(), submitBoard: vi.fn(), unlockAch: vi.fn(), trackEvent: vi.fn() }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function outstandingStops({ active, pending, arrivals, relay }: DeliveryState) {
  // The first row can already be on the table while the second is still
  // aboard. A runner returning empty owns neither row.
  const open: Trip[] = [];
  for (const load of [relay?.waiter, relay?.shelf, active?.handedAt == null ? active : null]) {
    if (!load) continue;
    if (load.id !== arrivals.at(-1)?.trip.id) open.push(load);
    if (load.nextStop) open.push(load.nextStop);
  }
  return [...open, ...pending];
}

// Exercise the actual producers in a rush. No manual queue pops or substitute
// guests. Count work still in transit at the bell separately from lost plates.
it.each([2, 9])("accounts for every served plate at close on Night %i", async night => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: vi.fn(), removeItem: vi.fn() });
  vi.useFakeTimers();
  const { useGame, SERVICE_LEN } = await import("./state");
  const read = useGame.getState;
  const seed = 9001;
  createReplayPlayer(useGame, { name: "capacity", seed, start: { night }, steps: [] }).start();
  const accepted = new Map<number, { plate: ServedPlate; table: number; guestId: number; at: number; courseId: number }>();
  const lifts = new Set<number>();
  let shared = 0;
  let twoStops = 0;
  let peak = 0;
  let oldest = 0;
  let concurrent = false;
  let shelfWait = 0;
  for (let step = 0; step < SERVICE_LEN / SIM_STEP + 2 && read().phase === "service"; step++) {
    // One decision per half second. Keep the stations busy and serve as
    // singles, the least favourable batching policy for a single runner.
    if (step % 5 === 0) {
      const s = read();
      const held = s.tickets.find(t => t.state === "pass");
      const ready = s.tickets.find(t => t.state === "ready");
      const next = s.tickets.find(t => t.state === "rail" &&
        !s.tickets.some(p => p.station === t.station && p.state === "plating"));
      if (s.sauce) s.whisk();
      else if (held) {
        s.judge("serve");
        if (read().served > s.served) {
          const d = read().lastDispatch;
          if (d?.kind !== "course") throw Error(`No course for ${held.id}`);
          const guest = s.guests.find(g => g.table === held.table);
          expect(guest?.id).toBe(d.guestId);
          expect(d.plates).toHaveLength(1);
          expect(d.plates[0].ticketId).toBe(held.id);
          expect(accepted.has(held.id)).toBe(false);
          accepted.set(held.id, { plate: d.plates[0], guestId: d.guestId, table: held.table, at: d.at, courseId: d.id });
        }
      } else if (ready) s.collectPlate(ready.id);
      else if (next) s.plateToPass(next.id);
    }
    read().tick(SIM_STEP);
    const { serviceTime, delivery } = read();
    const open = outstandingStops(delivery);
    const { active, relay } = delivery;
    if (active && !lifts.has(active.id)) {
      lifts.add(active.id);
      const n = active.plates.length + (active.nextStop?.plates.length ?? 0);
      expect(n).toBeLessThanOrEqual(4);
      if (n > 1) shared++;
      if (active.nextStop) twoStops++;
    }
    if (relay?.waiter && active && relay.waiter.id !== active.id) concurrent = true;
    if (relay?.shelf) shelfWait = Math.max(shelfWait, serviceTime - relay.shelf.handedAt!);
    peak = Math.max(peak, open.reduce((n, stop) => n + stop.plates.length, 0));
    if (open.length) oldest = Math.max(oldest, serviceTime - open[0].at);
    if (delivery.relay) {
      const ids = [...delivery.arrivals.map(a => a.trip), ...open].flatMap(t => t.plates.map(p => p.ticketId));
      expect(ids).toEqual([...accepted.keys()]);
    }
  }
  const { served, serviceTime, phase, delivery } = read();
  expect(phase).toBe("review");
  expect(serviceTime).toBeCloseTo(SERVICE_LEN, 0);
  expect(served).toBe(45);
  expect(accepted.size).toBe(served);
  // Count the actual plates at the stop. Using the head trip's timestamp
  // for the whole tray would overstate the later orders' delivery times.
  function checkStop(stop: Trip) {
    const orders = stop.orders ?? [stop];
    expect(orders.map(o => o.plates[0].ticketId)).toEqual(stop.plates.map(p => p.ticketId));
    return stop.plates.map((plate, i) => {
      const { courseId, at } = orders[i];
      expect(accepted.get(plate.ticketId)).toEqual({ plate, table: stop.table, guestId: stop.guestId, courseId, at });
      expect(orders[i].plates[0]).toBe(plate);
      return { id: plate.ticketId, dispatched: at };
    });
  }
  const arrived = new Set<number>();
  const waits: number[] = [];
  for (const { trip, at } of delivery.arrivals) {
    expect(at).toBeLessThanOrEqual(SERVICE_LEN);
    for (const { id, dispatched } of checkStop(trip)) {
      expect(arrived.has(id)).toBe(false);
      expect(at).toBeGreaterThan(dispatched);
      arrived.add(id);
      waits.push(at - dispatched);
    }
  }
  const outstanding = outstandingStops(delivery).flatMap(checkStop).map(o => o.id);
  expect([...arrived, ...outstanding]).toEqual([...accepted.keys()]);
  expect(waits.length).toBeGreaterThan(0);
  if (HATCH_RELAY) {
    expect(concurrent).toBe(true);
    expect(arrived.size).toBeGreaterThan(night === 2 ? 9 : 10);
  }
  if (GROUPED_LOADS) {
    expect(twoStops).toBeGreaterThan(0);
    expect(arrived.size).toBeGreaterThan(night === 2 ? 30 : 29);
  }
  console.info({ night, seed, relay: HATCH_RELAY, grouped: GROUPED_LOADS, served, landed: arrived.size,
    outstanding: outstanding.length, queuedAtPass: delivery.pending.length, lifts: lifts.size, shared, twoStops,
    peak, oldest: +oldest.toFixed(1), shelfWait: +shelfWait.toFixed(1),
    longestCompleted: +Math.max(...waits).toFixed(1) });
});
