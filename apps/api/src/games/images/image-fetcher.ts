import { Injectable } from '@nestjs/common';

// Only these hosts are ever contacted, so a bad row in the catalogue cannot make the API fetch
// arbitrary addresses (server-side request forgery).
export const ALLOWED_IMAGE_HOSTS = ['images.igdb.com'];

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const IMAGE_TIMEOUT_MS = 8_000;

export function isAllowedImageUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    url.protocol === 'https:' &&
    ALLOWED_IMAGE_HOSTS.includes(url.hostname) &&
    url.port === '' &&
    url.username === '' &&
    url.password === ''
  );
}

export class ImageFetchError extends Error {}

// Downloads a source picture. No redirects (they could lead off the allowed hosts), a time limit,
// and a size limit enforced while reading, not only from the headers.
@Injectable()
export class ImageFetcher {
  async fetch(url: string): Promise<Buffer> {
    if (!isAllowedImageUrl(url)) throw new ImageFetchError('Image host not allowed.');

    const response = await fetch(url, {
      redirect: 'error',
      signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
    });
    if (!response.ok) throw new ImageFetchError(`Image request failed (${response.status}).`);
    if (!response.headers.get('content-type')?.startsWith('image/')) {
      throw new ImageFetchError('The response is not an image.');
    }
    const declared = Number(response.headers.get('content-length'));
    if (declared > MAX_IMAGE_BYTES) throw new ImageFetchError('The image is too large.');
    if (!response.body) throw new ImageFetchError('The image has no content.');

    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.byteLength;
      if (size > MAX_IMAGE_BYTES) throw new ImageFetchError('The image is too large.');
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }
}
