// How many plays count as having played a match (morale, learned behavior, evolving traits, private talks; the database
// also uses it for the bench streak, team chemistry and sponsor objectives). It was 5 until Step 122: with the clock
// running between plays a punter almost never gets 5. Mirrors database/playing-minimum-staging.sql; change both together.
export const PLAYED_MINIMUM=1;
export const played=(plays:number)=>plays>=PLAYED_MINIMUM;
