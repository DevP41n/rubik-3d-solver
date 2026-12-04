import { describe, expect, it } from 'vitest';
import { SolidColor } from '../cubeModel';
import {
  RgbColor,
  applyWhiteBalance,
  classifyStickerRgb,
  computeMajorityColors,
  detectCubeGridInBuffer,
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

  it('auto-detects an off-center zoomed-out cube square inside a lit room backdrop', () => {
    const W = 160;
    const H = 160;
    const buf = new Uint8ClampedArray(W * H * 4);
    // Warm cream room wall backdrop
    for (let i = 0; i < W * H; i++) {
      buf[i * 4] = 212;
      buf[i * 4 + 1] = 204;
      buf[i * 4 + 2] = 192;
      buf[i * 4 + 3] = 255;
    }

    // Draw a shifted & smaller 78x78 black-plastic cube face at x=60, y=54 (scale ~0.49, off-center)
    const rx = 60;
    const ry = 54;
    const cubeSize = 78;
    for (let y = ry; y < ry + cubeSize; y++) {
      for (let x = rx; x < rx + cubeSize; x++) {
        const idx = (y * W + x) * 4;
        buf[idx] = 16;
        buf[idx + 1] = 16;
        buf[idx + 2] = 18;
      }
    }

    const expected: SolidColor[] = ['R', 'Y', 'B', 'O', 'G', 'W', 'B', 'R', 'O'];
    const palette: Record<SolidColor, RgbColor> = {
      W: [244, 245, 248],
      Y: [242, 210, 32],
      G: [34, 178, 76],
      B: [36, 98, 228],
      R: [215, 34, 40],
      O: [242, 120, 24],
    };

    const cs = cubeSize / 3;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const [r, g, b] = palette[expected[row * 3 + col]];
        const x0 = Math.floor(rx + col * cs + 3);
        const x1 = Math.floor(rx + (col + 1) * cs - 3);
        const y0 = Math.floor(ry + row * cs + 3);
        const y1 = Math.floor(ry + (row + 1) * cs - 3);
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const idx = (y * W + x) * 4;
            buf[idx] = r;
            buf[idx + 1] = g;
            buf[idx + 2] = b;
          }
        }
      }
    }

    const det = detectCubeGridInBuffer(buf, W, H, { expectedCenterColor: 'G' });
    expect(det.found).toBe(true);
    expect(det.confidence).toBeGreaterThan(0.55);
    expect(Math.abs(det.rect.x - rx)).toBeLessThan(12);
    expect(Math.abs(det.rect.y - ry)).toBeLessThan(12);
    expect(det.sample.colors).toEqual(expected);
  });

  it('locks precisely onto off-center black-bezel cube without drifting onto light wall backdrop', () => {
    const W = 240;
    const H = 240;
    const buf = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      buf[i * 4] = 210;
      buf[i * 4 + 1] = 202;
      buf[i * 4 + 2] = 190;
      buf[i * 4 + 3] = 255;
    }

    const rx = 83;
    const ry = 77;
    const sz = 120;
    for (let y = ry; y < ry + sz; y++) {
      for (let x = rx; x < rx + sz; x++) {
        const idx = (y * W + x) * 4;
        buf[idx] = 16;
        buf[idx + 1] = 16;
        buf[idx + 2] = 18;
      }
    }

    const expected: SolidColor[] = ['W', 'B', 'R', 'Y', 'G', 'O', 'R', 'W', 'B'];
    const palette: Record<SolidColor, RgbColor> = {
      W: [244, 245, 248],
      Y: [242, 210, 32],
      G: [34, 178, 76],
      B: [36, 98, 228],
      R: [215, 34, 40],
      O: [242, 120, 24],
    };

    const cs = sz / 3;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const [r, g, b] = palette[expected[row * 3 + col]];
        const x0 = Math.floor(rx + col * cs + 4);
        const x1 = Math.floor(rx + (col + 1) * cs - 4);
        const y0 = Math.floor(ry + row * cs + 4);
        const y1 = Math.floor(ry + (row + 1) * cs - 4);
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const idx = (y * W + x) * 4;
            buf[idx] = r;
            buf[idx + 1] = g;
            buf[idx + 2] = b;
          }
        }
      }
    }

    const det = detectCubeGridInBuffer(buf, W, H, { expectedCenterColor: 'G', minConfidence: 0.45 });
    expect(det.found).toBe(true);
    expect(Math.abs(det.rect.x - rx)).toBeLessThan(12);
    expect(Math.abs(det.rect.y - ry)).toBeLessThan(12);
    expect(det.sample.colors).toEqual(expected);
  });

  it('distinguishes phone AWB shades: warm White, crimson Red vs bright Orange, and cyan-cast Green', () => {
    expect(classifyStickerRgb([242, 224, 176])).toBe('W'); // warm tungsten White without whitePoint
    expect(classifyStickerRgb([224, 82, 48])).toBe('R');   // phone AWB lighter Red (h~14deg)
    expect(classifyStickerRgb([242, 118, 24])).toBe('O');  // genuine Orange
    expect(classifyStickerRgb([238, 206, 36])).toBe('Y');  // bright Yellow
    expect(classifyStickerRgb([24, 168, 146])).toBe('G');  // cyan-cast Green
    expect(classifyStickerRgb([34, 96, 224])).toBe('B');   // Blue
  });

  it('rejects a blank wall with found=false and stabilizes rolling predictions', () => {
    const W = 160;
    const H = 160;
    const wall = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      wall[i * 4] = 185;
      wall[i * 4 + 1] = 182;
      wall[i * 4 + 2] = 176;
      wall[i * 4 + 3] = 255;
    }

    const det = detectCubeGridInBuffer(wall, W, H, { expectedCenterColor: 'W' });
    expect(det.found).toBe(false);

    const smoothed = computeMajorityColors([
      ['W', 'G', 'R', 'B', 'W', 'Y', 'O', 'W', 'G'],
      ['W', 'G', 'R', 'B', 'W', 'Y', 'O', 'W', 'G'],
      ['Y', 'G', 'O', 'B', 'W', 'Y', 'O', 'W', 'G'], // single noisy frame
      ['W', 'G', 'R', 'B', 'W', 'Y', 'O', 'W', 'G'],
      ['W', 'G', 'R', 'B', 'W', 'Y', 'O', 'W', 'G'],
    ]);
    expect(smoothed).toEqual(['W', 'G', 'R', 'B', 'W', 'Y', 'O', 'W', 'G']);
  });
});
