import sharp from "sharp";

const MAX_DIMENSION = 1920;
const JPEG_QUALITY = 80;

/**
 * Phone camera photos routinely run several MB each, and a single site visit
 * can produce dozens - re-encoding at a documentation-appropriate resolution
 * keeps Blob storage growth manageable. `.rotate()` with no args applies the
 * EXIF orientation before resizing, since phone cameras store landscape
 * shots as raw sensor data plus an orientation tag rather than pre-rotated
 * pixels. Falls back to the original bytes untouched if sharp can't decode
 * the input, so an upload is never blocked by a compression failure.
 */
export async function compressImage(file: File): Promise<{ buffer: Buffer; contentType: string }> {
  const original = Buffer.from(await file.arrayBuffer());

  try {
    const compressed = await sharp(original)
      .rotate()
      .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: JPEG_QUALITY })
      .toBuffer();
    return { buffer: compressed, contentType: "image/jpeg" };
  } catch {
    return { buffer: original, contentType: file.type || "application/octet-stream" };
  }
}
