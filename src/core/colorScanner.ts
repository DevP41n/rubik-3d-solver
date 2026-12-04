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

/** Check whether a sampled RGB looks bright & neutral enough to safely serve as white-balance reference. */
export function isNeutralWhiteSample([r, g, b]: RgbColor): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const s = max <= 0 ? 1 : (max - min) / max;
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  return luma >= 105 && s <= 0.36;
}

/**
 * Classify a single sampled RGB color into one of the 6 cube colors (`W`, `Y`, `G`, `B`, `R`, `O`).
 * Uses calibrated camera Lab references when all 6 centers exist, blended with phone-AWB-resilient HSV + Lab rules.
 */
export function classifyStickerRgb(
  rawRgb: RgbColor,
  calibration?: ScannerCalibration,
): SolidColor {
  const rawWhiteRef = calibration?.whitePoint ?? calibration?.references?.W;
  const safeWhiteRef = rawWhiteRef && isNeutralWhiteSample(rawWhiteRef) ? rawWhiteRef : undefined;
  const refs = calibration?.references;

  // Use direct perceptual Lab matching only once all 6 centers have been calibrated cleanly.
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

  const balanced = applyWhiteBalance(rawRgb, safeWhiteRef);
  const [l, a, bLab] = rgbToLab(balanced);
  const chroma = Math.hypot(a, bLab);
  const [h, s, v] = rgbToHsv(balanced);
  const [br, bg, bb] = balanced;

  // White check: tolerates warm indoor tungsten light without misclassifying saturated Yellow.
  if ((s < 0.35 && v > 0.38 && chroma < 34) || (chroma < 24 && l > 50)) {
    return 'W';
  }

  // Green vs Blue separation (handles slightly cyan LED casts on Green stickers)
  if (h > 78 && h <= 182 && bg >= bb * 0.94) {
    return 'G';
  }
  if ((h > 175 && h <= 275) || (bb > bg * 1.12 && bLab < -14)) {
    return 'B';
  }

  // Red / Orange / Yellow separation using both Hue angle and G-over-R luminance proportion
  const baseMin = Math.min(bg, bb);
  const rgSpan = Math.max(1, br - baseMin);
  const rgFraction = (bg - baseMin) / rgSpan;

  if ((h >= 42 && h <= 80) || (h >= 37 && rgFraction >= 0.74 && bLab > 24)) {
    return 'Y';
  }

  if (h > 275 || h < 42) {
    if (h < 18 && rgFraction < 0.28) {
      return 'R';
    }
    if (h > 275 || rgFraction < 0.22) {
      return 'R';
    }
    if (rgFraction >= 0.74 && bLab > 32 && l > 65) {
      return 'Y';
    }
    return 'O';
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

export interface SquareRect {
  x: number;
  y: number;
  size: number;
}

export interface GridDetectOptions extends GridSampleOptions {
  /** Fallback square ROI fraction when cube contour confidence is low. */
  roiFraction?: number;
  /** Expected center color of the target face (used only as a soft tie-breaker). */
  expectedCenterColor?: SolidColor;
  /** Minimum confidence in [0, 1] required to lock onto a detected square. */
  minConfidence?: number;
}

export interface GridDetectResult {
  found: boolean;
  confidence: number;
  rect: SquareRect;
  sample: GridSampleResult;
}

/**
 * Sample a 3x3 facelet grid from an explicit square region `{ x, y, size }` inside an RGBA buffer.
 */
export function sample3x3FromSquareRect(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  rect: SquareRect,
  options: Pick<GridSampleOptions, 'cellSampleFraction' | 'flipHorizontal' | 'calibration'> = {},
): GridSampleResult {
  const cellSampleFraction = Math.min(0.7, Math.max(0.2, options.cellSampleFraction ?? 0.42));
  const flipHorizontal = options.flipHorizontal ?? false;

  const roiX = Math.max(0, Math.min(width - 9, Math.round(rect.x)));
  const roiY = Math.max(0, Math.min(height - 9, Math.round(rect.y)));
  const roiSize = Math.max(9, Math.min(width - roiX, height - roiY, Math.round(rect.size)));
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
  const minSide = Math.min(width, height);
  const roiSize = Math.floor(minSide * roiFraction);
  const roiX = Math.floor((width - roiSize) / 2);
  const roiY = Math.floor((height - roiSize) / 2);

  return sample3x3FromSquareRect(data, width, height, { x: roiX, y: roiY, size: roiSize }, options);
}

interface IntegralStats {
  w: number;
  h: number;
  sumR: Int32Array;
  sumG: Int32Array;
  sumB: Int32Array;
  sumY: Int32Array;
  sumY2: Float64Array;
}

function buildIntegralStats(data: Uint8ClampedArray, w: number, h: number): IntegralStats {
  const stride = w + 1;
  const len = stride * (h + 1);
  const sumR = new Int32Array(len);
  const sumG = new Int32Array(len);
  const sumB = new Int32Array(len);
  const sumY = new Int32Array(len);
  const sumY2 = new Float64Array(len);

  for (let y = 1; y <= h; y++) {
    const rowBase = y * stride;
    const prevRowBase = (y - 1) * stride;
    const imgRow = (y - 1) * w;

    let rowR = 0;
    let rowG = 0;
    let rowB = 0;
    let rowY = 0;
    let rowY2 = 0;

    for (let x = 1; x <= w; x++) {
      const p = (imgRow + (x - 1)) * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const luma = Math.round(0.299 * r + 0.587 * g + 0.114 * b);

      rowR += r;
      rowG += g;
      rowB += b;
      rowY += luma;
      rowY2 += luma * luma;

      const idx = rowBase + x;
      const up = prevRowBase + x;
      sumR[idx] = sumR[up] + rowR;
      sumG[idx] = sumG[up] + rowG;
      sumB[idx] = sumB[up] + rowB;
      sumY[idx] = sumY[up] + rowY;
      sumY2[idx] = sumY2[up] + rowY2;
    }
  }

  return { w, h, sumR, sumG, sumB, sumY, sumY2 };
}

function queryStats(
  sat: IntegralStats,
  x0Raw: number,
  y0Raw: number,
  x1Raw: number,
  y1Raw: number,
): { r: number; g: number; b: number; y: number; varY: number } {
  const x0 = Math.max(0, Math.min(sat.w - 1, Math.floor(x0Raw)));
  const y0 = Math.max(0, Math.min(sat.h - 1, Math.floor(y0Raw)));
  const x1 = Math.max(x0 + 1, Math.min(sat.w, Math.ceil(x1Raw)));
  const y1 = Math.max(y0 + 1, Math.min(sat.h, Math.ceil(y1Raw)));

  const area = (x1 - x0) * (y1 - y0);
  const stride = sat.w + 1;
  const a = y0 * stride + x0;
  const b = y0 * stride + x1;
  const c = y1 * stride + x0;
  const d = y1 * stride + x1;

  const meanR = (sat.sumR[d] - sat.sumR[b] - sat.sumR[c] + sat.sumR[a]) / area;
  const meanG = (sat.sumG[d] - sat.sumG[b] - sat.sumG[c] + sat.sumG[a]) / area;
  const meanB = (sat.sumB[d] - sat.sumB[b] - sat.sumB[c] + sat.sumB[a]) / area;
  const meanY = (sat.sumY[d] - sat.sumY[b] - sat.sumY[c] + sat.sumY[a]) / area;
  const meanY2 = (sat.sumY2[d] - sat.sumY2[b] - sat.sumY2[c] + sat.sumY2[a]) / area;
  const varY = Math.max(0, meanY2 - meanY * meanY);

  return { r: meanR, g: meanG, b: meanB, y: meanY, varY };
}

function evaluateCandidateSquare(
  sat: IntegralStats,
  rx: number,
  ry: number,
  size: number,
  expectedCenterColor?: SolidColor,
  calibration?: ScannerCalibration,
  flipHorizontal?: boolean,
): number {
  const cellSize = size / 3;
  const pad = cellSize * 0.28;

  let sumVar = 0;
  let sumCoreY = 0;
  let sumCoreR = 0;
  let sumCoreG = 0;
  let sumCoreB = 0;
  const cellMeans: Array<{ r: number; g: number; b: number; y: number }> = [];

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const sampleCol = flipHorizontal ? 2 - col : col;
      const cx0 = rx + sampleCol * cellSize + pad;
      const cx1 = rx + (sampleCol + 1) * cellSize - pad;
      const cy0 = ry + row * cellSize + pad;
      const cy1 = ry + (row + 1) * cellSize - pad;
      const st = queryStats(sat, cx0, cy0, cx1, cy1);
      sumVar += st.varY;
      sumCoreY += st.y;
      sumCoreR += st.r;
      sumCoreG += st.g;
      sumCoreB += st.b;
      cellMeans.push(st);
    }
  }

  const avgStd = Math.sqrt(sumVar / 9);
  if (avgStd > 42) return 0; // noisy background textures fail fast
  const flatness = Math.max(0, 1 - avgStd / 36);

  // Measure dark/grooved internal grid seams at 1/3 and 2/3 tracks individually against flanking cells
  const seamHalf = Math.max(1.5, cellSize * 0.06);
  const v1 = queryStats(sat, rx + cellSize - seamHalf, ry + 2, rx + cellSize + seamHalf, ry + size - 2);
  const v2 = queryStats(sat, rx + 2 * cellSize - seamHalf, ry + 2, rx + 2 * cellSize + seamHalf, ry + size - 2);
  const h1 = queryStats(sat, rx + 2, ry + cellSize - seamHalf, rx + size - 2, ry + cellSize + seamHalf);
  const h2 = queryStats(sat, rx + 2, ry + 2 * cellSize - seamHalf, rx + size - 2, ry + 2 * cellSize + seamHalf);

  const colY = [
    (cellMeans[0].y + cellMeans[3].y + cellMeans[6].y) / 3,
    (cellMeans[1].y + cellMeans[4].y + cellMeans[7].y) / 3,
    (cellMeans[2].y + cellMeans[5].y + cellMeans[8].y) / 3,
  ];
  const rowY = [
    (cellMeans[0].y + cellMeans[1].y + cellMeans[2].y) / 3,
    (cellMeans[3].y + cellMeans[4].y + cellMeans[5].y) / 3,
    (cellMeans[6].y + cellMeans[7].y + cellMeans[8].y) / 3,
  ];
  const seamDrops = [
    Math.min(colY[0], colY[1]) - v1.y,
    Math.min(colY[1], colY[2]) - v2.y,
    Math.min(rowY[0], rowY[1]) - h1.y,
    Math.min(rowY[1], rowY[2]) - h2.y,
  ].sort((a, b) => a - b);

  const weakestSeamAvg = Math.max(0, (seamDrops[0] + seamDrops[1]) * 0.5);
  const avgSeamDrop = Math.max(0, (seamDrops[0] + seamDrops[1] + seamDrops[2] + seamDrops[3]) / 4);
  const seamFactor = Math.min(1, (weakestSeamAvg * 0.7 + avgSeamDrop * 0.3) / 34);

  // Measure neighbor color variation across cells (distinguishes colorful cube grid from plain surfaces)
  let adjDeltaSum = 0;
  let adjPairs = 0;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const a = cellMeans[row * 3 + col];
      if (col < 2) {
        const b = cellMeans[row * 3 + col + 1];
        adjDeltaSum += (Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b)) / 3;
        adjPairs++;
      }
      if (row < 2) {
        const b = cellMeans[(row + 1) * 3 + col];
        adjDeltaSum += (Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b)) / 3;
        adjPairs++;
      }
    }
  }
  const avgAdjDelta = adjDeltaSum / Math.max(1, adjPairs);

  // Measure per-side perimeter contrast against background on ALL 4 edges individually
  // so boxes overlapping half background + half cube score ~0 on the exposed edges and are rejected.
  const outerPad = Math.max(3, Math.round(size * 0.1));
  const rimStrip = Math.max(2, Math.round(size * 0.04));
  const rgbDiff = (a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }) =>
    (Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b)) / 3;

  const avgCellsRgb = (indices: readonly number[]) => {
    let r = 0, g = 0, b = 0;
    for (const idx of indices) {
      r += cellMeans[idx].r;
      g += cellMeans[idx].g;
      b += cellMeans[idx].b;
    }
    return { r: r / indices.length, g: g / indices.length, b: b / indices.length };
  };

  const outL = queryStats(sat, rx - outerPad, ry + 2, rx - 1, ry + size - 2);
  const rimL = queryStats(sat, rx, ry + 2, rx + rimStrip, ry + size - 2);
  const sideL = Math.max(rgbDiff(outL, avgCellsRgb([0, 3, 6])), rgbDiff(outL, rimL) * 0.8);

  const outR = queryStats(sat, rx + size + 1, ry + 2, rx + size + outerPad, ry + size - 2);
  const rimR = queryStats(sat, rx + size - rimStrip, ry + 2, rx + size, ry + size - 2);
  const sideR = Math.max(rgbDiff(outR, avgCellsRgb([2, 5, 8])), rgbDiff(outR, rimR) * 0.8);

  const outT = queryStats(sat, rx + 2, ry - outerPad, rx + size - 2, ry - 1);
  const rimT = queryStats(sat, rx + 2, ry, rx + size - 2, ry + rimStrip);
  const sideT = Math.max(rgbDiff(outT, avgCellsRgb([0, 1, 2])), rgbDiff(outT, rimT) * 0.8);

  const outB = queryStats(sat, rx + 2, ry + size + 1, rx + size - 2, ry + size + outerPad);
  const rimB = queryStats(sat, rx + 2, ry + size - rimStrip, rx + size - 2, ry + size);
  const sideB = Math.max(rgbDiff(outB, avgCellsRgb([6, 7, 8])), rgbDiff(outB, rimB) * 0.8);

  const sortedSides = [sideL, sideR, sideT, sideB].sort((a, b) => a - b);
  // All 4 perimeter sides of a real cube must separate cleanly from surrounding backdrop
  if (sortedSides[0] < 6 || sortedSides[1] < 12) return 0;

  const avgEdgeContrast = (sortedSides[0] + sortedSides[1] + sortedSides[2] + sortedSides[3]) / 4;
  const minEdgeScore = Math.min(1, sortedSides[0] / 40);
  const edgeScore = Math.min(1, avgEdgeContrast / 60) * 0.55 + minEdgeScore * 0.45;
  const adjScore = Math.min(1, avgAdjDelta / 45);
  const structureContrast = edgeScore * 0.75 + adjScore * 0.25;
  if (seamFactor < 0.06 && structureContrast < 0.25) return 0;

  // Keep unused core RGB aggregate cleanly referenced only via per-side contrast
  void (sumCoreY + sumCoreR + sumCoreG + sumCoreB);

  let score = flatness * 0.32 + seamFactor * 0.34 + structureContrast * 0.34;

  if (expectedCenterColor) {
    const center = cellMeans[4];
    const pred = classifyStickerRgb(
      [Math.round(center.r), Math.round(center.g), Math.round(center.b)],
      calibration,
    );
    if (pred === expectedCenterColor) {
      score += 0.08;
    }
  }

  return Math.min(1, score);
}

/**
 * Automatically locate the 3x3 Rubik cube square within an RGBA buffer using an Integral Image search,
 * supporting shifted/zoomed cubes while rejecting blank walls or noisy backgrounds.
 */
export function detectCubeGridInBuffer(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options: GridDetectOptions = {},
): GridDetectResult {
  const minSide = Math.min(width, height);
  const fallbackFraction = Math.min(0.95, Math.max(0.3, options.roiFraction ?? 0.68));
  const fallbackSize = Math.floor(minSide * fallbackFraction);
  const fallbackRect: SquareRect = {
    x: Math.floor((width - fallbackSize) / 2),
    y: Math.floor((height - fallbackSize) / 2),
    size: fallbackSize,
  };

  if (width < 48 || height < 48) {
    return {
      found: false,
      confidence: 0,
      rect: fallbackRect,
      sample: sample3x3FromSquareRect(data, width, height, fallbackRect, options),
    };
  }

  const sat = buildIntegralStats(data, width, height);
  const scales = [0.44, 0.50, 0.56, 0.62, 0.68, 0.74, 0.80];
  const offsets = [-0.14, -0.07, 0, 0.07, 0.14];

  let bestScore = -1;
  let bestRect: SquareRect = fallbackRect;

  for (const scale of scales) {
    const size = Math.floor(minSide * scale);
    const maxOffsetBase = minSide;
    for (const dxFrac of offsets) {
      for (const dyFrac of offsets) {
        const cx = width / 2 + dxFrac * maxOffsetBase;
        const cy = height / 2 + dyFrac * maxOffsetBase;
        const rx = Math.round(cx - size / 2);
        const ry = Math.round(cy - size / 2);

        if (rx < 2 || ry < 2 || rx + size > width - 2 || ry + size > height - 2) {
          continue;
        }

        const centerBias =
          0.01 * (1 - (Math.abs(dxFrac) + Math.abs(dyFrac)) / 0.28);
        const s =
          evaluateCandidateSquare(
            sat,
            rx,
            ry,
            size,
            options.expectedCenterColor,
            options.calibration,
            options.flipHorizontal,
          ) + centerBias;

        if (s > bestScore) {
          bestScore = s;
          bestRect = { x: rx, y: ry, size };
        }
      }
    }
  }

  // Micro-refine winning rectangle in +-3% steps
  const minThreshold = options.minConfidence ?? 0.52;
  if (bestScore >= minThreshold) {
    const stepXY = Math.max(2, Math.round(bestRect.size * 0.03));
    const base = { ...bestRect };
    for (const dSize of [-stepXY * 2, 0, stepXY * 2]) {
      const sz = Math.max(36, Math.min(minSide - 4, base.size + dSize));
      for (const dx of [-stepXY, 0, stepXY]) {
        for (const dy of [-stepXY, 0, stepXY]) {
          const rx = base.x + dx - Math.round(dSize / 2);
          const ry = base.y + dy - Math.round(dSize / 2);
          if (rx < 2 || ry < 2 || rx + sz > width - 2 || ry + sz > height - 2) continue;
          const s = evaluateCandidateSquare(
            sat,
            rx,
            ry,
            sz,
            options.expectedCenterColor,
            options.calibration,
            options.flipHorizontal,
          );
          if (s > bestScore) {
            bestScore = s;
            bestRect = { x: rx, y: ry, size: sz };
          }
        }
      }
    }
  }

  const normalizedConfidence = Math.max(0, Math.min(1, bestScore));
  const found = normalizedConfidence >= minThreshold;
  const chosenRect = found ? bestRect : fallbackRect;

  return {
    found,
    confidence: Number(normalizedConfidence.toFixed(3)),
    rect: chosenRect,
    sample: sample3x3FromSquareRect(data, width, height, chosenRect, options),
  };
}

/**
 * Compute per-sticker majority color vote across recent rolling prediction frames to eliminate flicker.
 */
export function computeMajorityColors(frames: readonly (readonly SolidColor[])[]): SolidColor[] {
  if (frames.length === 0) return [];
  const out: SolidColor[] = [];
  for (let i = 0; i < 9; i++) {
    const tally = new Map<SolidColor, number>();
    let best: SolidColor = frames[frames.length - 1][i];
    let bestCount = 0;
    for (const frame of frames) {
      const c = frame[i];
      const next = (tally.get(c) ?? 0) + 1;
      tally.set(c, next);
      // Tie-break gently toward newest frame via >=
      if (next >= bestCount) {
        bestCount = next;
        best = c;
      }
    }
    out.push(best);
  }
  return out;
}
