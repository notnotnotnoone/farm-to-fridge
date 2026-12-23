import { afterEach, describe, expect, it, vi } from 'vitest';
import { getBrand, getProduct } from '../../app/src/api.ts';

afterEach(() => vi.unstubAllGlobals());

describe('api', () => {
  it('sends the barcode in the body, never in the address', async () => {
    const fetchMock = vi.fn(async () => Response.json({ status: 'in-store', code: '1' }));
    vi.stubGlobal('fetch', fetchMock);
    await getProduct('0057858072352', 'ean_13');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/product');
    expect(JSON.parse(String(init.body))).toEqual({ code: '0057858072352', format: 'ean_13' });
  });

  it('sends the brand in the body, never in the address', async () => {
    const fetchMock = vi.fn(async () => Response.json({ status: 'unknown' }));
    vi.stubGlobal('fetch', fetchMock);
    await getBrand('Kraft');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/brand');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({ name: 'Kraft' });
  });

  it('reports offline and server codes', async () => {
    const code = () => getProduct('1').catch((e) => e.code);
    vi.stubGlobal('fetch', async () => { throw new TypeError('failed'); });
    expect(await code()).toBe('offline');
    vi.stubGlobal('fetch', async () => Response.json({ error: 'lookup-unavailable' }, { status: 503 }));
    expect(await code()).toBe('lookup-unavailable');
    vi.stubGlobal('fetch', async () => new Response('<html>', { status: 500 }));
    expect(await code()).toBe('server');
    vi.stubGlobal('fetch', async () => new Response('<html>wifi login</html>'));
    expect(await code()).toBe('server');
  });
});
