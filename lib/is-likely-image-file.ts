// Mobile browsers (iOS Safari with HEIC camera photos in particular) sometimes
// submit an empty or generic file.type for a genuine photo, so MIME type
// alone isn't reliable - a filename with a known image extension counts too.
// Only a file that fails both checks gets rejected.
const IMAGE_EXTENSIONS = /\.(jpe?g|png|gif|webp|svg|bmp|heic|heif|avif)$/i;

export function isLikelyImageFile(file: File): boolean {
  if (file.type.startsWith("image/")) return true;
  return IMAGE_EXTENSIONS.test(file.name);
}

export function isLikelyImageUrl(url: string): boolean {
  return IMAGE_EXTENSIONS.test(new URL(url).pathname);
}
