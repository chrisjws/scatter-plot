import { airDensity, findWindow, M_PER_IN, MPS_PER_MPH } from './physics/index.ts';
import './style.css';

const { loMps, hiMps } = findWindow({
  orientation: 'sideways',
  gapM: 3 * M_PER_IN,
  floorsDown: 1,
  airDensityKgM3: airDensity(0, 50),
});

const toMph = (speedMps: number) => (speedMps / MPS_PER_MPH).toFixed(1);

const output = document.getElementById('window');
if (output) {
  output.textContent = `To land it on the 3rd floor, you need a steady wind of ${toMph(loMps)} to ${toMph(hiMps)} mph.`;
}
