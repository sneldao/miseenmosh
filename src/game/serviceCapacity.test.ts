import { afterEach, expect, it, vi } from "vitest";
import type { DeliveryState, ServedPlate, Trip } from "./delivery";
import { HATCH_RELAY } from "../scene/livingPass";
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

function outstandingTrips({ active, pending, arrivals, relay }: DeliveryState) {
  // Count physical owners, not actors: both can be walking home empty.
  const open: Trip[] = [];
  if (relay?.waiter && relay.waiter.id !== arrivals.at(-1)?.trip.id) open.push(relay.waiter);
  if (relay?.shelf) open.push(relay.shelf);
  if (active && (relay ? active.handedAt == null : active.id !== arrivals.at(-1)?.trip.id)) open.push(active);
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
  const accepted = new Map<number, { plate: ServedPlate; table: number; guestId: number; at: number }>();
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
          accepted.set(held.id, { plate: d.plates[0], guestId: d.guestId, table: held.table, at: d.at });
        }
      } else if (ready) s.collectPlate(ready.id);
      else if (next) s.plateToPass(next.id);
    }
    read().tick(SIM_STEP);
    const { serviceTime, delivery } = read();
    const open = outstandingTrips(delivery);
    const { active, relay } = delivery;
    if (relay?.waiter && active && relay.waiter.id !== active.id) concurrent = true;
    if (relay?.shelf) shelfWait = Math.max(shelfWait, serviceTime - relay.shelf.handedAt!);
    peak = Math.max(peak, open.length);
    if (open.length) oldest = Math.max(oldest, serviceTime - open[0].at);
    if (delivery.relay) {
      const ids = [...delivery.arrivals.map(a => a.trip), ...open].flatMap(t => t.plates.map(p => p.ticketId));
      expect(ids).toEqual([...accepted.keys()]);
    }
  }
  const { served, serviceTime, phase, delivery } = read();
  expect(phase).toBe("review");
  expect(serviceTime).toBeCloseTo(SERVICE_LEN, 0);
  expect(served).toBeGreaterThan(1);
  expect(accepted.size).toBe(served);
  const arrived = new Set<number>();
  const waits: number[] = [];
  for (const { trip, at } of delivery.arrivals) {
    for (const plate of trip.plates) {
      expect(accepted.get(plate.ticketId)).toEqual({ plate, table: trip.table, guestId: trip.guestId, at: trip.at });
      expect(arrived.has(plate.ticketId)).toBe(false);
      arrived.add(plate.ticketId);
      waits.push(at - trip.at);
    }
  }
  const outstanding = outstandingTrips(delivery).flatMap(t => t.plates.map(p => {
    expect(accepted.get(p.ticketId)).toEqual({ plate: p, table: t.table, guestId: t.guestId, at: t.at });
    return p.ticketId;
  }));
  expect([...arrived, ...outstanding]).toEqual([...accepted.keys()]);
  expect(waits.length).toBeGreaterThan(0);
  if (HATCH_RELAY) {
    expect(concurrent).toBe(true);
    expect(arrived.size).toBeGreaterThan(night === 2 ? 9 : 10);
  }
  console.info({ night, seed, relay: HATCH_RELAY, served, landed: arrived.size, outstanding: outstanding.length,
    peak, oldest: +oldest.toFixed(1), shelfWait: +shelfWait.toFixed(1),
    longestCompleted: +Math.max(...waits).toFixed(1) });
});
