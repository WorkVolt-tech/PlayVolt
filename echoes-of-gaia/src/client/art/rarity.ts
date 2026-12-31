// The colours of rarity, the same everywhere.
import { mat, type Mat } from './sculpt.ts';
/** Fittings of a weapon of each rarity. The last two are lit from within. */
export const TRIM: readonly Mat[] = [mat('#5c4a44 #8c7464 #b8a088 #dcc8ac'), mat('#2c5c34 #4c9448 #84cc68 #c8f4a0'), mat('#24488c #3c80d0 #74b8f8 #d0ecff'), mat('#54288c #8c4cd0 #bc88f8 #ecd4ff'), mat('#f09c28 #ffd05c #fff4b8', { glow: true }), mat('#f0488c #ff94bc #ffe8f4', { glow: true })];
/** The same as flat colours, for menus. */
export const RARITY = ['#cfc6d6', '#93dc78', '#74b8f8', '#c48cff', '#ffc04c', '#ff84b0'] as const;
