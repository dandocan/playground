import {
  ImageFetcher,
  ImageFetchError,
  isAllowedImageUrl,
  MAX_IMAGE_BYTES,
} from './image-fetcher.js';

const goodUrl = 'https://images.igdb.com/igdb/image/upload/t_cover_big/coaarl.jpg';

describe('isAllowedImageUrl', () => {
  it('accepts the IGDB image host over https', () => {
    expect(isAllowedImageUrl(goodUrl)).toBe(true);
  });

  it.each([
    ['plain http', 'http://images.igdb.com/a.jpg'],
    ['another host', 'https://example.com/a.jpg'],
    ['a look-alike host', 'https://images.igdb.com.evil.test/a.jpg'],
    ['a sub-domain', 'https://evil.images.igdb.com/a.jpg'],
    ['credentials in the URL', 'https://user:pass@images.igdb.com/a.jpg'],
    ['a custom port', 'https://images.igdb.com:8443/a.jpg'],
    ['a local address', 'https://127.0.0.1/a.jpg'],
    ['a cloud metadata address', 'http://169.254.169.254/latest/meta-data'],
    ['a file URL', 'file:///etc/passwd'],
    ['text that is not a URL', 'not a url'],
    ['an empty string', ''],
  ])('rejects %s', (_name, url) => {
    expect(isAllowedImageUrl(url)).toBe(false);
  });
});

describe('ImageFetcher', () => {
  const fetcher = new ImageFetcher();
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const image = (body: BodyInit | null, init: ResponseInit = {}) =>
    new Response(body, { headers: { 'content-type': 'image/jpeg' }, ...init });

  it('downloads an image', async () => {
    fetchMock.mockResolvedValue(image(Buffer.from([1, 2, 3, 4])));

    expect(await fetcher.fetch(goodUrl)).toEqual(Buffer.from([1, 2, 3, 4]));
  });

  it('never follows redirects and always sets a time limit', async () => {
    fetchMock.mockResolvedValue(image(Buffer.from([1])));

    await fetcher.fetch(goodUrl);

    const options = fetchMock.mock.calls[0][1];
    expect(options.redirect).toBe('error');
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });

  it('does not contact a host that is not allowed', async () => {
    await expect(fetcher.fetch('https://example.com/a.jpg')).rejects.toBeInstanceOf(
      ImageFetchError,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects an error status', async () => {
    fetchMock.mockResolvedValue(image('', { status: 404 }));

    await expect(fetcher.fetch(goodUrl)).rejects.toThrow('404');
  });

  it('rejects something that is not an image', async () => {
    fetchMock.mockResolvedValue(
      new Response('<html></html>', { headers: { 'content-type': 'text/html' } }),
    );

    await expect(fetcher.fetch(goodUrl)).rejects.toThrow('not an image');
  });

  it('rejects an image that announces itself as too large', async () => {
    fetchMock.mockResolvedValue(
      image(Buffer.from([1]), {
        headers: { 'content-type': 'image/jpeg', 'content-length': String(MAX_IMAGE_BYTES + 1) },
      }),
    );

    await expect(fetcher.fetch(goodUrl)).rejects.toThrow('too large');
  });

  it('stops reading an image that turns out too large, whatever its headers claim', async () => {
    fetchMock.mockResolvedValue(image(new Uint8Array(MAX_IMAGE_BYTES + 1)));

    await expect(fetcher.fetch(goodUrl)).rejects.toThrow('too large');
  });

  it('passes network failures on', async () => {
    fetchMock.mockRejectedValue(new Error('network down'));

    await expect(fetcher.fetch(goodUrl)).rejects.toThrow('network down');
  });
});
