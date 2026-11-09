import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { toBanner } from '../../../service/helper/image';

const picture = (format: 'png' | 'webp', width: number, height: number) =>
  sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 200, g: 30, b: 60 },
    },
  })
    [format]()
    .toBuffer();

describe('toBanner', () => {
  it('[ERROR] fails when the data is not a picture', async () => {
    await expect(toBanner(Buffer.from('not an image'))).rejects.toThrow();
  });

  it('[SUCCESS] makes a 1280x720 JPEG out of a bigger picture', async () => {
    const banner = await toBanner(await picture('png', 1920, 1080));

    const info = await sharp(banner).metadata();
    expect(info).toMatchObject({ format: 'jpeg', width: 1280, height: 720 });
  });

  it('[SUCCESS] crops instead of stretching when the proportions differ', async () => {
    const banner = await toBanner(await picture('webp', 800, 800));

    const info = await sharp(banner).metadata();
    expect(info).toMatchObject({ width: 1280, height: 720 });
  });
});
