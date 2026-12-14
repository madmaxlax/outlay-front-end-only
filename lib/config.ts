// The settings. This copy of Outlay runs entirely in the browser, so there is
// no port, no database file and no environment to read. What is left is the
// shared secret the in-browser card feed signs with, and the clock.

export const config = {
  /** A demo value. A real product would never keep a secret in source. */
  webhookSecret: 'outlay-training-secret',
};

export type Clock = () => Date;

/** The app's clock: the real time. Tests pass their own clock to each service. */
export function now(): Date {
  return new Date();
}
