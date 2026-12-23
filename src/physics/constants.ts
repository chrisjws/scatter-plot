/** All numbers come from docs/PHYSICS.md. SI units unless the name says otherwise. */

export const MPS_PER_MPH = 0.44704;
export const M_PER_IN = 0.0254;
export const M_PER_FT = 0.3048;

export const GRAVITY_MPS2 = 9.81;

/** Section 1. Heights are measured down from the release point (top of the dropper's rail). */
export const FLOOR_SPACING_M = 12 * M_PER_FT;
export const RAIL_HEIGHT_M = 3 * M_PER_FT;
/** The bottom balcony sits half a story up, so the ground is 6 ft short of a full story lower. */
const GROUND_OFFSET_M = 6 * M_PER_FT;

export const railTopDepthM = (floorsDown: number): number => floorsDown * FLOOR_SPACING_M;
export const floorDepthM = (floorsDown: number): number =>
  railTopDepthM(floorsDown) + RAIL_HEIGHT_M;
export const groundDepthM = (floors: number): number => floors * FLOOR_SPACING_M - GROUND_OFFSET_M;

/** Section 2. */
const LOG_LENGTH_M = 6 * M_PER_IN;
const LOG_DIAMETER_M = 1.25 * M_PER_IN;
const LOG_DENSITY_KG_M3 = 1050;
const END_AREA_M2 = (Math.PI / 4) * LOG_DIAMETER_M ** 2;

export const LOG = {
  lengthM: LOG_LENGTH_M,
  diameterM: LOG_DIAMETER_M,
  massKg: END_AREA_M2 * LOG_LENGTH_M * LOG_DENSITY_KG_M3,
  sideAreaM2: LOG_LENGTH_M * LOG_DIAMETER_M,
  endAreaM2: END_AREA_M2,
  tumblingAreaM2: (Math.PI * LOG_DIAMETER_M * LOG_LENGTH_M + 2 * END_AREA_M2) / 4,
} as const;

/** Section 4. Time steps for steady-wind windows and for gusty falls. */
export const WINDOW_DT_S = 0.0005;
export const GUST_DT_S = 0.002;
