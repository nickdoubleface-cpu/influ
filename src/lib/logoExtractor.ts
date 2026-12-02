export const INFLU_LOGO_SOURCE_URL =
  '/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg';

export interface EmblemParticleSample {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
}

export interface ExtractedInfluLogos {
  emblemDataUrl: string;
  emblemCanvas: HTMLCanvasElement;
  wordmarkLightDataUrl: string;
  wordmarkLightCanvas: HTMLCanvasElement;
  subtitleLightDataUrl: string;
  subtitleLightCanvas: HTMLCanvasElement;
  lockupLightDataUrl: string;
  lockupDarkDataUrl: string;
  emblemParticles: EmblemParticleSample[];
}

let cachedPromise: Promise<ExtractedInfluLogos | null> | null = null;

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(width));
  c.height = Math.max(1, Math.round(height));
  return c;
}

function cropCanvas(
  source: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  pad = 8
): HTMLCanvasElement {
  const out = createCanvas(sw + pad * 2, sh + pad * 2);
  const ctx = out.getContext('2d');
  if (ctx) {
    ctx.drawImage(source, sx, sy, sw, sh, pad, pad, sw, sh);
  }
  return out;
}

function findRegionBounds(
  data: Uint8ClampedArray,
  w: number,
  yStart: number,
  yEnd: number
): { minX: number; maxX: number; minY: number; maxY: number } | null {
  let minX = w;
  let maxX = -1;
  let minY = yEnd;
  let maxY = -1;

  for (let y = yStart; y <= yEnd; y++) {
    for (let x = 0; x < w; x++) {
      const a = data[(y * w + x) * 4 + 3];
      if (a > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  return { minX, maxX, minY, maxY };
}

export function loadExtractedInfluLogos(): Promise<ExtractedInfluLogos | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  if (cachedPromise) return cachedPromise;

  cachedPromise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(null);
          return;
        }

        const baseCanvas = createCanvas(w, h);
        const baseCtx = baseCanvas.getContext('2d', { willReadFrequently: true });
        if (!baseCtx) {
          resolve(null);
          return;
        }
        baseCtx.drawImage(img, 0, 0, w, h);
        const raw = baseCtx.getImageData(0, 0, w, h);
        const src = raw.data;

        // Prepare two alpha-keyed full canvases:
        // 1) Dark-mode/cosmic (dark charcoal text lifted to luminous platinum silver)
        // 2) Light-mode (dark charcoal text preserved)
        const lightTextCanvas = createCanvas(w, h);
        const darkTextCanvas = createCanvas(w, h);
        const lCtx = lightTextCanvas.getContext('2d', { willReadFrequently: true })!;
        const dCtx = darkTextCanvas.getContext('2d', { willReadFrequently: true })!;
        const lightImg = lCtx.createImageData(w, h);
        const darkImg = dCtx.createImageData(w, h);
        const ld = lightImg.data;
        const dd = darkImg.data;

        // Sample average paper brightness from corners
        let cornerSum = 0;
        let cornerSamples = 0;
        const samplePts = [
          [12, 12],
          [w - 13, 12],
          [12, h - 13],
          [w - 13, h - 13],
        ];
        for (const [px, py] of samplePts) {
          const i = (py * w + px) * 4;
          cornerSum += (src[i] + src[i + 1] + src[i + 2]) / 3;
          cornerSamples++;
        }
        const paperLum = cornerSamples > 0 ? cornerSum / cornerSamples : 225;

        const rowCounts = new Int32Array(h);

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            const r = src[i];
            const g = src[i + 1];
            const b = src[i + 2];
            const maxC = Math.max(r, g, b);
            const minC = Math.min(r, g, b);
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            const chroma = maxC - minC;

            // Compute distance from neutral textured gray paper background
            const lumDrop = Math.max(0, paperLum - lum);
            // Saturated blue/violet emblem pixels stand out via chroma; dark text stands out via lumDrop
            const signal = Math.max(chroma * 1.45, lumDrop * 1.35);

            // Smooth alpha ramp to eliminate gray paper noise while keeping clean anti-aliased edges
            let alpha = 0;
            if (signal > 26) {
              alpha = Math.min(255, Math.round(((signal - 26) / 48) * 255));
            }
            if (alpha > 32) {
              rowCounts[y]++;
            }

            // Dark-text canvas (for light surfaces)
            dd[i] = r;
            dd[i + 1] = g;
            dd[i + 2] = b;
            dd[i + 3] = alpha;

            // Light-text canvas (for dark/cosmic backgrounds): keep colorful emblem intact, lift low-chroma dark letters to crisp platinum
            if (chroma < 32 && lum < 175 && alpha > 0) {
              const lift = Math.min(255, Math.round(236 + (1 - lum / 175) * 18));
              ld[i] = lift - 6;
              ld[i + 1] = lift - 2;
              ld[i + 2] = Math.min(255, lift + 4);
              ld[i + 3] = alpha;
            } else {
              // Slightly boost vibrancy on colorful emblem pixels against deep black space
              ld[i] = r;
              ld[i + 1] = g;
              ld[i + 2] = b;
              ld[i + 3] = alpha;
            }
          }
        }

        lCtx.putImageData(lightImg, 0, 0);
        dCtx.putImageData(darkImg, 0, 0);

        // Identify vertical bands separated by horizontal whitespace gaps (emblem -> INFLU -> subtitle)
        const bands: Array<{ start: number; end: number }> = [];
        let inBand = false;
        let bandStart = 0;
        let emptyRun = 0;

        for (let y = 0; y < h; y++) {
          const active = rowCounts[y] > 4;
          if (active) {
            if (!inBand) {
              inBand = true;
              bandStart = y;
            }
            emptyRun = 0;
          } else if (inBand) {
            emptyRun++;
            if (emptyRun >= 4) {
              bands.push({ start: bandStart, end: y - emptyRun });
              inBand = false;
            }
          }
        }
        if (inBand) {
          bands.push({ start: bandStart, end: h - 1 });
        }

        // Default fallback bands in case detection finds fewer than 3 segments
        const emblemBand = bands[0] || { start: Math.round(h * 0.18), end: Math.round(h * 0.58) };
        const wordmarkBand = bands[1] || { start: Math.round(h * 0.6), end: Math.round(h * 0.74) };
        const subtitleBand = bands[2] || { start: Math.round(h * 0.75), end: Math.round(h * 0.83) };

        const emblemBounds = findRegionBounds(ld, w, emblemBand.start, emblemBand.end) || {
          minX: Math.round(w * 0.36),
          maxX: Math.round(w * 0.64),
          minY: emblemBand.start,
          maxY: emblemBand.end,
        };
        const wordmarkBounds = findRegionBounds(ld, w, wordmarkBand.start, wordmarkBand.end) || {
          minX: Math.round(w * 0.34),
          maxX: Math.round(w * 0.66),
          minY: wordmarkBand.start,
          maxY: wordmarkBand.end,
        };
        const subtitleBounds = findRegionBounds(ld, w, subtitleBand.start, subtitleBand.end) || {
          minX: Math.round(w * 0.32),
          maxX: Math.round(w * 0.68),
          minY: subtitleBand.start,
          maxY: subtitleBand.end,
        };
        const fullBounds = findRegionBounds(ld, w, 0, h - 1) || emblemBounds;

        // Make emblem crop square so circular mark stays perfectly centered and aspect-locked
        const ew = emblemBounds.maxX - emblemBounds.minX + 1;
        const eh = emblemBounds.maxY - emblemBounds.minY + 1;
        const eSize = Math.max(ew, eh);
        const eCenterX = (emblemBounds.minX + emblemBounds.maxX) / 2;
        const eCenterY = (emblemBounds.minY + emblemBounds.maxY) / 2;
        const eSx = Math.max(0, Math.round(eCenterX - eSize / 2));
        const eSy = Math.max(0, Math.round(eCenterY - eSize / 2));

        const emblemCanvas = cropCanvas(lightTextCanvas, eSx, eSy, eSize, eSize, 10);
        const wordmarkLightCanvas = cropCanvas(
          lightTextCanvas,
          wordmarkBounds.minX,
          wordmarkBounds.minY,
          wordmarkBounds.maxX - wordmarkBounds.minX + 1,
          wordmarkBounds.maxY - wordmarkBounds.minY + 1,
          8
        );
        const subtitleLightCanvas = cropCanvas(
          lightTextCanvas,
          subtitleBounds.minX,
          subtitleBounds.minY,
          subtitleBounds.maxX - subtitleBounds.minX + 1,
          subtitleBounds.maxY - subtitleBounds.minY + 1,
          8
        );
        const lockupLightCanvas = cropCanvas(
          lightTextCanvas,
          fullBounds.minX,
          fullBounds.minY,
          fullBounds.maxX - fullBounds.minX + 1,
          fullBounds.maxY - fullBounds.minY + 1,
          12
        );
        const lockupDarkCanvas = cropCanvas(
          darkTextCanvas,
          fullBounds.minX,
          fullBounds.minY,
          fullBounds.maxX - fullBounds.minX + 1,
          fullBounds.maxY - fullBounds.minY + 1,
          12
        );

        // Sample up to 2400 glowing particles from the exact emblem alpha/color pixels
        const eCtx = emblemCanvas.getContext('2d', { willReadFrequently: true })!;
        const eData = eCtx.getImageData(0, 0, emblemCanvas.width, emblemCanvas.height).data;
        const candidates: EmblemParticleSample[] = [];
        const step = Math.max(2, Math.floor(emblemCanvas.width / 80));
        for (let py = 0; py < emblemCanvas.height; py += step) {
          for (let px = 0; px < emblemCanvas.width; px += step) {
            const idx = (py * emblemCanvas.width + px) * 4;
            if (eData[idx + 3] > 110) {
              candidates.push({
                x: (px / emblemCanvas.width) * 2 - 1,
                y: 1 - (py / emblemCanvas.height) * 2,
                r: eData[idx] / 255,
                g: eData[idx + 1] / 255,
                b: eData[idx + 2] / 255,
              });
            }
          }
        }

        const emblemParticles: EmblemParticleSample[] = [];
        const targetCount = 2200;
        if (candidates.length > 0) {
          for (let k = 0; k < targetCount; k++) {
            const pick = candidates[Math.floor((k / targetCount) * candidates.length)];
            emblemParticles.push({
              x: pick.x + (Math.random() - 0.5) * 0.014,
              y: pick.y + (Math.random() - 0.5) * 0.014,
              r: pick.r,
              g: pick.g,
              b: pick.b,
            });
          }
        }

        resolve({
          emblemDataUrl: emblemCanvas.toDataURL('image/png'),
          emblemCanvas,
          wordmarkLightDataUrl: wordmarkLightCanvas.toDataURL('image/png'),
          wordmarkLightCanvas,
          subtitleLightDataUrl: subtitleLightCanvas.toDataURL('image/png'),
          subtitleLightCanvas,
          lockupLightDataUrl: lockupLightCanvas.toDataURL('image/png'),
          lockupDarkDataUrl: lockupDarkCanvas.toDataURL('image/png'),
          emblemParticles,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = INFLU_LOGO_SOURCE_URL;
  });

  return cachedPromise;
}
