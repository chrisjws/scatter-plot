const TEMPERATURE_K = 293.15;
const SATURATION_PRESSURE_PA = 2339;
const DEFAULT_DENSITY_KG_M3 = 1.2;

function rawAirDensity(elevationM: number, humidityPct: number): number {
  const pressurePa = 101325 * (1 - 2.25577e-5 * elevationM) ** 5.25588;
  const vaporPa = (humidityPct / 100) * SATURATION_PRESSURE_PA;
  return ((pressurePa - vaporPa) / 287.05 + vaporPa / 461.5) / TEMPERATURE_K;
}

const NORMALIZER = DEFAULT_DENSITY_KG_M3 / rawAirDensity(0, 50);

/** Air density in kg/m3 at 20 C, scaled so sea level at 50% humidity is 1.2 (PHYSICS.md section 3). */
export function airDensity(elevationM: number, humidityPct: number): number {
  return rawAirDensity(elevationM, humidityPct) * NORMALIZER;
}
