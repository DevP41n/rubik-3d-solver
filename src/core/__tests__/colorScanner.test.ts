import { describe, expect, it } from 'vitest';
import { SolidColor } from '../cubeModel';
import {
  RgbColor,
  applyWhiteBalance,
  classifyStickerRgb,
  rgbToHsv,
  rgbToLab,
  sample3x3GridFromBuffer,
} from '../colorScanner';

function buildSyntheticFaceImage(
  cellColors: readonly RgbColor[],
  width = 300,
  height = 300,
  roiFraction = 0.64,
): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  // Fill black background plastic
  for (let i = 0; i < width * height; i++) {
    buf[i * 4] = 18;
    buf[i * 4 + 1] = 18;
    buf[i * 4 + 2] = 20;
    buf[i * 4 + 3] = 255;
  }

  const minSide = Math.min(width, height);
  const roiSize = Math.floor(minSide * roiFraction);
  const roiX = Math.floor((width - roiSize) / 2);
  const roiY = Math.floor((height - roiSize) / 2);
  const cellSize = roiSize / 3;

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const [r, g, b] = cellColors[row * 3 + col];
      const x0 = Math.floor(roiX + col * cellSize + 4);
      const x1 = Math.floor(roiX + (col + 1) * cellSize - 4);
      const y0 = Math.floor(roiY + row * cellSize + 4);
      const y1 = Math.floor(roiY + (row + 1) * cellSize - 4);
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const idx = (y * width + x) * 4;
          buf[idx] = r;
          buf[idx + 1] = g;
          buf[idx + 2] = b;
          buf[idx + 3] = 255;
        }
      }
    }
  }

  return buf;
}

describe('colorScanner', () => {
  it('classifies canonical RGB sticker colors accurately', () => {
    const samples: Array<[RgbColor, SolidColor]> = [
      [[244, 245, 248], 'W'],
      [[238, 208, 30], 'Y'],
      [[34, 178, 76], 'G'],
      [[35, 92, 224], 'B'],
      [[210, 32, 38], 'R'],
      [[242, 118, 24], 'O'],
    ];

    for (const [rgb, expected] of samples) {
      expect(classifyStickerRgb(rgb)).toBe(expected);
    }
  });

  it('distinguishes warm indoor White from Yellow using white balance calibration', () => {
    // Under a 2700K tungsten light, a White sticker looks warm cream [245, 226, 178]
    const warmWhite: RgbColor = [245, 226, 178];
    const warmYellow: RgbColor = [248, 220, 42];

    const balancedWhite = applyWhiteBalance(warmWhite, warmWhite);
    const balancedYellow = applyWhiteBalance(warmYellow, warmWhite);

    expect(balancedWhite[0]).toBeGreaterThan(200);
    expect(balancedWhite[2]).toBeGreaterThan(200);

    expect(classifyStickerRgb(warmWhite, { whitePoint: warmWhite })).toBe('W');
    expect(classifyStickerRgb(warmYellow, { whitePoint: warmWhite })).toBe('Y');
    expect(rgbToHsv(balancedYellow)[1]).toBeGreaterThan(0.5);
  });

  it('uses complete 6-center calibration references for dim or non-standard speedcube shades', () => {
    const refs: Record<SolidColor, RgbColor> = {
      W: [200, 196, 190],
      Y: [196, 174, 34],
      G: [26, 128, 72], // darker teal-green plastic
      B: [22, 68, 152],
      R: [158, 24, 34],
      O: [188, 86, 26],
    };

    expect(classifyStickerRgb([28, 130, 74], { references: refs })).toBe('G');
    expect(classifyStickerRgb([190, 88, 28], { references: refs })).toBe('O');
    expect(classifyStickerRgb([155, 28, 36], { references: refs })).toBe('R');
    expect(rgbToLab(refs.W)[0]).toBeGreaterThan(rgbToLab(refs.B)[0]);
  });

  it('samples a 3x3 grid cleanly from a synthetic image buffer and handles horizontal flip', () => {
    const gridRgbs: RgbColor[] = [
      [245, 245, 245], // W
      [240, 205, 28],  // Y
      [35, 180, 75],   // G
      [30, 95, 230],   // B
      [215, 32, 35],   // R
      [245, 118, 22],  // O
      [245, 245, 245], // W
      [35, 180, 75],   // G
      [30, 95, 230],   // B
    ];

    const buffer = buildSyntheticFaceImage(gridRgbs, 320, 240, 0.64);
    const result = sample3x3GridFromBuffer(buffer, 320, 240, { roiFraction: 0.64 });
    expect(result.colors).toEqual(['W', 'Y', 'G', 'B', 'R', 'O', 'W', 'G', 'B']);

    const flipped = sample3x3GridFromBuffer(buffer, 320, 240, {
      roiFraction: 0.64,
      flipHorizontal: true,
    });
    expect(flipped.colors).toEqual(['G', 'Y', 'W', 'O', 'R', 'B', 'B', 'G', 'W']);
  });
});
