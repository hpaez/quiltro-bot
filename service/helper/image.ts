import sharp from 'sharp';

/** Size of the banners in pixels: Discord shows them smaller, this leaves room for zooming. */
const BANNER_WIDTH = 1280;
const BANNER_HEIGHT = 720;
const JPEG_QUALITY = 80;

/**
 * Shrinks a big picture into a light banner for an embed: 1280x720 JPEG, which
 * weighs around 150 KB instead of the several MB of the original.
 *
 * @param image - The original picture (PNG, JPG, WebP...).
 * @returns The banner as JPEG.
 */
export const toBanner = (image: Buffer): Promise<Buffer> =>
  sharp(image)
    .resize(BANNER_WIDTH, BANNER_HEIGHT, { fit: 'cover' })
    .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
    .toBuffer();
