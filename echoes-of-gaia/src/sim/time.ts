/** Seconds in one island day, shared by everyone in a room. */
export const DAY = 720, START_CLOCK = DAY * 9 / 24;
export const hourAt = (clock: number) => clock / DAY * 24 % 24, dayAt = (clock: number) => Math.floor(clock / DAY);
