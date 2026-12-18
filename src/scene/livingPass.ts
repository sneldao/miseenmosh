/** Packet B/C: prototype art + new service route, opt-in only. */
export const LIVING_PASS = import.meta.env.VITE_LIVING_PASS === "1";
/** Packet F: two-leg hatch relay — a kitchen runner shelves the tray at the
 *  drop bench and a room waiter carries it on to the table. Opt-in only. */
export const HATCH_RELAY = LIVING_PASS && import.meta.env.VITE_HATCH_RELAY === "1";
/** Packet G: coordinated service — queued singles pack onto one tray at
 *  lift (up to four to one table, or two rows of two for two stops).
 *  Opt-in only, on top of the relay. */
export const GROUPED_LOADS = HATCH_RELAY && import.meta.env.VITE_GROUPED_LOADS === "1";
/** Packet J: signature service — the pan stir, hero whisk, sculpted brigade
 *  heads, framed saucepan and presentation-only first bite. Opt-in only,
 *  on top of Living Pass. */
export const SIGNATURE_SERVICE = LIVING_PASS && import.meta.env.VITE_SIGNATURE_SERVICE === "1";
