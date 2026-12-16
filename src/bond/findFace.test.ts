import { describe, expect, it } from "vitest";
import { faceFocus, locateFace, resize, type Gray } from "./findFace";

/** A made-up portrait (512 × 875, as a CE's): soft shapes, every part unlike the others. */
function portrait(): Gray {
  const width = 128, height = 219;
  const data = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      data[y * width + x] = 128 + 60 * Math.sin(x / 7 + y / 23) + 50 * Math.cos(y / 9 - x / 31) + 20 * Math.sin((x * y) / 400);
    }
  }
  return { data, width, height };
}

/** The square at x, y, `size` of `image`, as an icon of 128 × 128. */
function cut(image: Gray, x: number, y: number, size: number): Gray {
  const data = new Float32Array(size * size);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) data[j * size + i] = image.data[(y + j) * image.width + x + i];
  return resize({ data, width: size, height: size }, 128, 128);
}

describe("resize", () => {
  it("averages what each pixel covers", () => {
    const image = { data: [0, 10, 20, 30], width: 2, height: 2 };
    expect(Array.from(resize(image, 1, 1).data)).toEqual([15]);
  });
});

describe("locateFace", () => {
  it("finds where an icon was cut from, at its size", () => {
    const p = portrait();
    for (const [x, y, size] of [[40, 70, 60], [10, 20, 100], [70, 150, 40]]) {
      const found = locateFace(p, cut(p, x, y, size));
      expect(Math.abs(found.x - x)).toBeLessThanOrEqual(2);
      expect(Math.abs(found.y - y)).toBeLessThanOrEqual(2);
      expect(Math.abs(found.size - size)).toBeLessThanOrEqual(3);
    }
  });

  it("gives the height of its middle", () => {
    const p = portrait();
    expect(faceFocus(p, cut(p, 40, 70, 60))).toBeCloseTo(100 / 219, 1);
  });
});
