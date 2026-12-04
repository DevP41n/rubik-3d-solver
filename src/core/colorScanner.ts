import { SolidColor } from './cubeModel';

export type RgbColor = readonly [number, number, number];
export type LabColor = readonly [number, number, number];

export interface ScannerCalibration {
  references?: Partial<Record<SolidColor, RgbColor>>;
  whitePoint?: RgbColor;
}

export interface GridSampleOptions {
  /** Margin factor for centered square ROI relative to min(width, height), in (0, 1]. */
  roiFraction?: number;
  /** Fraction of each cell width/height sampled around cell center to avoid bezels. */
  cellSampleFraction?: number;
  /** Mirror X horizontally to match flipped webcam preview. */
  flipHorizontal?: boolean;
  /** Optional room-lighting calibration from scanned center stickers. */
  calibration?: ScannerCalibration;
}

export interface GridSampleResult {
  colors: SolidColor[];
  rawRgbs: RgbColor[];
  roiRect: { x: number; y: number; size: number };
}

/** Canonical Lab reference prototypes (sRGB D65) tuned for plastic/stickerless Rubik shades. */
const DEFAULT_LAB_PROTOTYPES: Record<SolidColor, LabColor> = {
  W: [92, 0, 2],
  Y: [84, -4, 82],
  G: [62, -55, 42],
  B: [42, 10, -56],
  R: [44, 62, 42],
  O: [64, 44, 64],
};

function linearizeChannel(c255: number): number {
  const s = Math.max(0, Math.min(1, c255 / 255));
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function labPivot(t: number): number {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
}

/** Convert sRGB [0..255] triplet to CIE L*a*b* (D65). */
export function rgbToLab([r, g, b]: RgbColor): LabColor {
  const lr = linearizeChannel(r);
  const lg = linearizeChannel(g);
  const lb = linearizeChannel(b);

  // sRGB D65 -> XYZ normalized by reference white D65
  const x = (0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb) / 0.95047;
  const y = 0.2126729 * lr + 0.7151522 * lg + 0.072175 * lb;
  const z = (0.0193339 * lr + 0.119192 * lg + 0.9503041 * lb) / 1.08883;

  const fx = labPivot(x);
  const fy = labPivot(y);
  const fz = labPivot(z);

  const l = 116 * fy - 16;
  const a = 500 * (fx - fy);
  const bLab = 200 * (fy - fz);
  return [l, a, bLab];
}

/** Perceptual Euclidean distance in CIE L*a*b*, emphasizing chromatic channels over raw brightness. */
export function labDistance(c1: LabColor, c2: LabColor, lightnessWeight = 0.55): number {
  const dl = (c1[0] - c2[0]) * lightnessWeight;
  const da = c1[1] - c2[1];
  const db = c1[2] - c2[2];
  return Math.sqrt(dl * dl + da * da + db * db);
}

/** Convert sRGB [0..255] to HSV with H in [0, 360), S in [0, 1], V in [0, 1]. */
export function rgbToHsv([r0, g0, b0]: RgbColor): readonly [number, number, number] {
  const r = r0 / 255;
  const g = g0 / 255;
  const b = b0 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  if (delta > 1e-6) {
    if (max === r) {
      h = 60 * (((g - b) / delta) % 6);
    } else if (max === g) {
      h = 60 * ((b - r) / delta + 2);
    } else {
      h = 60 * ((r - g) / delta + 4);
    }
    if (h < 0) h += 360;
  }

  const s = max <= 1e-6 ? 0 : delta / max;
  return [h, s, max];
}

/** Normalize an RGB sample using calibrated room white point when available. */
export function applyWhiteBalance(rgb: RgbColor, whitePoint?: RgbColor): RgbColor {
  if (!whitePoint) return rgb;
  const target = 240;
  const wr = Math.max(85, whitePoint[0]);
  const wg = Math.max(85, whitePoint[1]);
  const wb = Math.max(85, whitePoint[2]);

  // Preserve relative overall exposure while correcting color temperature tint.
  const avgGain = (target / wr + target / wg + target / wb) / 3;
  const scaleR = (target / wr) / avgGain;
  const scaleG = (target / wg) / avgGain;
  const scaleB = (target / wb) / avgGain;

  return [
    Math.min(255, Math.max(0, Math.round(rgb[0] * scaleR))),
    Math.min(255, Math.max(0, Math.round(rgb[1] * scaleG))),
    Math.min(255, Math.max(0, Math.round(rgb[2] * scaleB))),
  ];
}

/**
 * Classify a single sampled RGB color into one of the 6 cube colors (`W`, `Y`, `G`, `B`, `R`, `O`).
 * Uses calibrated camera Lab references when complete/available, blended with white-balanced HSV + Lab rules.
 */
export function classifyStickerRgb(
  rawRgb: RgbColor,
  calibration?: ScannerCalibration,
): SolidColor {
  const whiteRef = calibration?.whitePoint ?? calibration?.references?.W;
  const refs = calibration?.references;

  // If the user has calibrated all 6 face centers from the live feed, direct Lab matching is most accurate.
  if (refs && refs.W && refs.Y && refs.G && refs.B && refs.R && refs.O) {
    const sampleLab = rgbToLab(rawRgb);
    let bestColor: SolidColor = 'W';
    let bestDist = Number.POSITIVE_INFINITY;
    const keys: readonly SolidColor[] = ['W', 'Y', 'G', 'B', 'R', 'O'];
    for (const color of keys) {
      const refRgb = refs[color];
      if (!refRgb) continue;
      const dist = labDistance(sampleLab, rgbToLab(refRgb), 0.72);
      if (dist < bestDist) {
        bestDist = dist;
        bestColor = color;
      }
    }
    return bestColor;
  }

  const balanced = applyWhiteBalance(rawRgb, whiteRef);
  const [l, a, bLab] = rgbToLab(balanced);
  const chroma = Math.hypot(a, bLab);
  const [h, s, v] = rgbToHsv(balanced);

  // If partial references exist, check whether raw sample is already very close to a calibrated swatch.
  if (refs) {
    const rawLab = rgbToLab(rawRgb);
    let bestCalColor: SolidColor | null = null;
    let bestCalDist = 18; // tight match threshold for partial calibration
    for (const color of ['W', 'Y', 'G', 'B', 'R', 'O'] as const) {
      const refRgb = refs[color];
      if (!refRgb) continue;
      const dist = labDistance(rawLab, rgbToLab(refRgb), 0.7);
      if (dist < bestCalDist) {
        bestCalDist = dist;
        bestCalColor = color;
      }
    }
    if (bestCalColor) return bestCalColor;
  }

  // White check: low saturation / chroma and relatively high lightness.
  if ((s < 0.27 && v > 0.36) || (chroma < 22 && l > 52)) {
    return 'W';
  }

  // Chromatic rules in Hue + Lab space:
  if (h >= 39 && h <= 80 && bLab > 20) {
    return 'Y';
  }
  if (h > 80 && h <= 172) {
    return 'G';
  }
  if (h > 172 && h <= 272) {
    return 'B';
  }

  // Distinguish Red vs Orange (around hue 0..39 and 315..360) using both hue angle and Green/Red balance.
  if (h >= 12 && h < 39) {
    return 'O';
  }
  if (h > 272 || h < 12) {
    // Some bright coral reds vs dim orange overlap near 10..16 deg; check lightness & b* excess over a*
    if (h >= 8 && h < 12 && bLab > a * 0.92 && l > 58) {
      return 'O';
    }
    return 'R';
  }

  // Fallback to closest Lab prototype.
  let fallback: SolidColor = 'W';
  let minDist = Number.POSITIVE_INFINITY;
  for (const color of ['W', 'Y', 'G', 'B', 'R', 'O'] as const) {
    const dist = labDistance([l, a, bLab], DEFAULT_LAB_PROTOTYPES[color]);
    if (dist < minDist) {
      minDist = dist;
      fallback = color;
    }
  }
  return fallback;
}

/**
 * Sample an un-glared median RGB color within a rectangular region of an RGBA pixel buffer.
 */
function sampleRegionMedianRgb(
  data: Uint8ClampedArray,
  imgWidth: number,
  imgHeight: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): RgbColor {
  const minX = Math.max(0, Math.floor(x0));
  const maxX = Math.min(imgWidth - 1, Math.ceil(x1));
  const minY = Math.max(0, Math.floor(y0));
  const maxY = Math.min(imgHeight - 1, Math.ceil(y1));

  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const stepX = Math.max(1, Math.floor(spanX / 10));
  const stepY = Math.max(1, Math.floor(spanY / 10));

  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];

  for (let y = minY; y <= maxY; y += stepY) {
    const rowOffset = y * imgWidth;
    for (let x = minX; x <= maxX; x += stepX) {
      const idx = (rowOffset + x) * 4;
      rs.push(data[idx]);
      gs.push(data[idx + 1]);
      bs.push(data[idx + 2]);
    }
  }

  if (rs.length === 0) return [128, 128, 128];

  rs.sort((x, y) => x - y);
  gs.sort((x, y) => x - y);
  bs.sort((x, y) => x - y);

  // Interquartile trimmed mean avoids hot specular glare spots on glossy stickers.
  const start = Math.floor(rs.length * 0.25);
  const end = Math.max(start + 1, Math.ceil(rs.length * 0.75));
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  const count = end - start;
  for (let i = start; i < end; i++) {
    sumR += rs[i];
    sumG += gs[i];
    sumB += bs[i];
  }

  return [
    Math.round(sumR / count),
    Math.round(sumG / count),
    Math.round(sumB / count),
  ];
}

/**
 * Sample a 3x3 facelet grid from the centered square ROI of an RGBA image buffer.
 */
export function sample3x3GridFromBuffer(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options: GridSampleOptions = {},
): GridSampleResult {
  const roiFraction = Math.min(0.95, Math.max(0.3, options.roiFraction ?? 0.64));
  const cellSampleFraction = Math.min(0.7, Math.max(0.2, options.cellSampleFraction ?? 0.42));
  const flipHorizontal = options.flipHorizontal ?? false;

  const minSide = Math.min(width, height);
  const roiSize = Math.floor(minSide * roiFraction);
  const roiX = Math.floor((width - roiSize) / 2);
  const roiY = Math.floor((height - roiSize) / 2);
  const cellSize = roiSize / 3;
  const halfPad = (cellSize * (1 - cellSampleFraction)) / 2;

  const rawRgbs: RgbColor[] = [];
  const colors: SolidColor[] = [];

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const sampleCol = flipHorizontal ? 2 - col : col;
      const x0 = roiX + sampleCol * cellSize + halfPad;
      const x1 = roiX + (sampleCol + 1) * cellSize - halfPad;
      const y0 = roiY + row * cellSize + halfPad;
      const y1 = roiY + (row + 1) * cellSize - halfPad;

      const rgb = sampleRegionMedianRgb(data, width, height, x0, y0, x1, y1);
      rawRgbs.push(rgb);
      colors.push(classifyStickerRgb(rgb, options.calibration));
    }
  }

  return {
    colors,
    rawRgbs,
    roiRect: { x: roiX, y: roiY, size: roiSize },
  };
}
