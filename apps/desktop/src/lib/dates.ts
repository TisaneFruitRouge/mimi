/**
 * How every date is written: day first, in English like the rest of the app ("Wed 18
 * Nov", "18 November 2026"), whatever language the browser is set to. It matches what
 * the daemon writes ("Every year on 18 November") and the date fields. Times of day are
 * `clock()` (`features/reminders/time.ts`).
 */
export const DATE_LOCALE = "en-GB";
