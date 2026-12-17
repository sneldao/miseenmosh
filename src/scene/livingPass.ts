/** Packet B/C: prototype art + new service route, opt-in only. */
export const LIVING_PASS = import.meta.env.VITE_LIVING_PASS === "1";
/** Packet F: two-leg hatch relay — a kitchen runner shelves the tray at the
 *  drop bench and a room waiter carries it on to the table. Opt-in only. */
export const HATCH_RELAY = LIVING_PASS && import.meta.env.VITE_HATCH_RELAY === "1";
