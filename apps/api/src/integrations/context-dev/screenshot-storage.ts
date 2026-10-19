import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { apiDirectory } from '../../config/database.js';
import { AppError } from '../../utils/app-error.js';

export const screenshotDirectory = join(apiDirectory, 'storage', 'screenshots');

export class ScreenshotStorage {
  constructor(private readonly publicUrl: string) {}

  async save(dataUrl: string): Promise<string> {
    const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=\r\n]+)$/.exec(dataUrl);
    if (!match?.[1] || !match[2] || match[2].length > 7_000_000)
      throw new AppError('Invalid or oversized screenshot output', 502, 'INVALID_SCREENSHOT');
    const buffer = Buffer.from(match[2], 'base64');
    const filename = `${createHash('sha256').update(buffer).digest('hex')}.${match[1] === 'jpeg' ? 'jpg' : match[1]}`;
    await mkdir(screenshotDirectory, { recursive: true });
    await writeFile(join(screenshotDirectory, filename), buffer);
    return `${this.publicUrl.replace(/\/$/, '')}/screenshots/${filename}`;
  }
}
