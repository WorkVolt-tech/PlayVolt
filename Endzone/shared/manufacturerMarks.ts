import type {ManufacturerId} from './equipment';
// Original fictional manufacturer marks, local vector coordinates in a 16x16 square.
export const MANUFACTURER_MARKS:Record<ManufacturerId,string>={
 ironfield:'M3 3H13 M8 3V13 M3 13H13',
 gridline:'M3 3H13V13H3Z M3 8H13 M8 3V13',
 'velocity-forge':'M2 4L6 13 14 3 M6 4L8 8',
 'aegis-athletics':'M8 2L14 4V8Q14 12 8 15Q2 12 2 8V4Z M5 8L7 10 11 6',
 'apex-crown':'M2 4L5 8 8 2 11 8 14 4 12 13H4Z',
 pocketcraft:'M4 14V2H10Q14 2 14 6Q14 10 10 10H4',
 stonewall:'M2 3H14V13H2Z M2 8H14 M6 3V8 M10 8V13',
 arcstrike:'M9 1L3 9H8L7 15 14 6H9Z'
};
