// Simplified yet geographically faithful India boundary in [lon, lat] degrees
// Projected cleanly onto an SVG viewBox of 0 0 600 660.

export const MAP_WIDTH = 600;
export const MAP_HEIGHT = 660;

const LON_MIN = 67.2;
const LON_MAX = 98.2;
const LAT_MIN = 6.2;
const LAT_MAX = 37.8;

export function projectCoord(lat: number, lon: number): { x: number; y: number } {
  const x = ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * (MAP_WIDTH - 48) + 24;
  // Latitude decreases downward; slight aspect correction matches standard Atlas proportions
  const y = ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * (MAP_HEIGHT - 48) + 24;
  return { x, y };
}

const INDIA_OUTLINE_LON_LAT: [number, number][] = [
  // Gujarat - Rann of Kutch & Kathiawar
  [68.25, 23.65],
  [68.9, 22.95],
  [69.6, 22.5],
  [69.0, 22.2],
  [69.5, 21.5],
  [70.3, 20.9],
  [71.1, 20.75],
  [72.1, 21.2],
  [72.4, 21.75],
  [72.85, 21.65],
  [72.8, 20.6],
  // Maharashtra & Konkan Coast
  [72.8, 19.1],
  [73.1, 17.6],
  [73.5, 16.0],
  // Goa & Karnataka
  [73.8, 15.2],
  [74.2, 14.5],
  [74.8, 12.8],
  // Kerala (Malabar Coast)
  [75.4, 11.7],
  [76.1, 10.1],
  [76.55, 8.9],
  [77.54, 8.08], // Kanyakumari
  // Tamil Nadu (Coromandel Coast)
  [78.15, 8.75],
  [79.15, 9.28],
  [79.42, 9.18], // Dhanushkodi tip
  [79.85, 10.2],
  [79.85, 11.9],
  [80.3, 13.1],
  // Andhra Pradesh
  [80.1, 14.4],
  [80.35, 15.8],
  [81.1, 16.1],
  [82.3, 16.95],
  [83.35, 17.72],
  [84.4, 18.6],
  // Odisha
  [85.2, 19.6],
  [86.7, 20.4],
  [87.1, 21.5],
  // West Bengal / Sundarbans
  [88.1, 21.65],
  [89.05, 21.75],
  [88.9, 22.9],
  [88.6, 24.4],
  [88.85, 25.3],
  [89.7, 25.9],
  // Meghalaya / Assam / Tripura / Mizoram / Manipur / Nagaland
  [90.0, 25.25],
  [91.8, 25.15],
  [92.35, 24.45],
  [91.3, 23.7],
  [91.45, 23.0],
  [92.25, 22.75],
  [92.95, 22.0],
  [93.3, 23.5],
  [93.85, 24.0],
  [94.7, 24.85],
  [94.9, 25.7],
  [95.35, 26.55],
  // Arunachal Pradesh
  [96.2, 27.15],
  [97.35, 27.95],
  [96.8, 28.5],
  [95.9, 29.15],
  [94.6, 29.3],
  [93.4, 28.55],
  [92.1, 27.8],
  [91.6, 27.7],
  // Bhutan border (Assam north)
  [90.0, 26.75],
  [88.9, 26.9],
  // Sikkim
  [88.9, 27.95],
  [88.1, 28.0],
  [88.1, 27.1],
  // Nepal border (Bihar / UP / Uttarakhand)
  [87.4, 26.45],
  [85.6, 26.7],
  [83.8, 27.4],
  [81.9, 27.9],
  [80.2, 28.8],
  [80.25, 30.15],
  [80.95, 30.25],
  // Himachal / Ladakh / Kashmir
  [79.15, 31.4],
  [78.6, 32.35],
  [79.4, 33.4],
  [79.1, 34.4],
  [79.8, 35.1],
  [78.5, 35.7],
  [76.8, 36.1],
  [75.4, 36.9],
  [74.3, 36.9],
  [73.85, 35.5],
  [73.8, 34.3],
  [74.1, 33.3],
  [74.7, 32.6],
  // Punjab & Rajasthan western border
  [74.6, 31.5],
  [73.9, 30.4],
  [72.9, 29.3],
  [71.6, 28.0],
  [70.1, 27.2],
  [69.5, 26.6],
  [70.7, 25.5],
  [71.0, 24.4],
  [69.6, 24.1],
  [68.6, 24.0],
];

export const INDIA_PATH_D =
  INDIA_OUTLINE_LON_LAT.map(([lon, lat], i) => {
    const { x, y } = projectCoord(lat, lon);
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ') + ' Z';

// Subtle internal geographic gridlines
export const LAT_GRID = [10, 15, 20, 25, 30, 35];
export const LON_GRID = [70, 75, 80, 85, 90, 95];

// Island clusters for cartographic completeness
export const ANDAMAN_NICOBAR: [number, number][] = [
  [92.85, 13.2],
  [92.75, 12.2],
  [92.72, 11.6],
  [92.55, 10.75],
  [92.8, 9.2],
  [93.75, 7.1],
];

export const LAKSHADWEEP: [number, number][] = [
  [72.75, 11.1],
  [72.64, 10.57],
  [73.0, 8.29],
];
