import { describe, it, expect } from "vitest";
import sharp from "sharp";
import { compressImage } from "./compress-image";

async function makePngFile(width: number, height: number, name = "photo.png"): Promise<File> {
  const buffer = await sharp({
    create: { width, height, channels: 3, background: { r: 200, g: 60, b: 60 } },
  })
    .png()
    .toBuffer();
  return new File([new Uint8Array(buffer)], name, { type: "image/png" });
}

describe("compressImage", () => {
  it("downscales an oversized image to fit within the max dimension and re-encodes as JPEG", async () => {
    const file = await makePngFile(4000, 3000);
    const result = await compressImage(file);

    expect(result.contentType).toBe("image/jpeg");
    expect(result.buffer.length).toBeLessThan(file.size);

    const meta = await sharp(result.buffer).metadata();
    expect(meta.width).toBeLessThanOrEqual(1920);
    expect(meta.height).toBeLessThanOrEqual(1920);
    // Aspect ratio preserved (4000x3000 -> 4:3)
    expect(meta.width! / meta.height!).toBeCloseTo(4000 / 3000, 1);
  });

  it("never upscales an image already smaller than the max dimension", async () => {
    const file = await makePngFile(400, 300);
    const result = await compressImage(file);

    const meta = await sharp(result.buffer).metadata();
    expect(meta.width).toBe(400);
    expect(meta.height).toBe(300);
  });

  it("falls back to the original bytes when the input can't be decoded as an image", async () => {
    const garbage = new File([new Uint8Array([1, 2, 3, 4, 5])], "not-an-image.jpg", { type: "image/jpeg" });
    const result = await compressImage(garbage);

    expect(Buffer.from(await garbage.arrayBuffer()).equals(result.buffer)).toBe(true);
    expect(result.contentType).toBe("image/jpeg");
  });
});
