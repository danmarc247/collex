import { describe, expect, test, vi } from 'vitest';
import { createFilePrefetcher } from '../../../src/engine/assets/filePrefetch';

/** Requests that finish only when the test says so. */
function slowServer() {
  const asked: {
    url: string;
    init: RequestInit;
    finish: (status?: number) => Promise<void>;
    fail: () => void;
  }[] = [];
  const fetchFile = (url: string, init: RequestInit) =>
    new Promise<Response>((resolve, reject) => {
      asked.push({
        url,
        init,
        finish: (status = 200) => {
          const response = new Response('x', { status });
          const readBody = response.arrayBuffer.bind(response);
          let markBodyRead!: () => void;
          const bodyRead = new Promise<void>((done) => {
            markBodyRead = done;
          });
          response.arrayBuffer = async () => {
            const buffer = await readBody();
            markBodyRead();
            return buffer;
          };
          resolve(response);
          return bodyRead;
        },
        fail: () => reject(new Error('offline')),
      });
    });
  return { asked, fetchFile, urls: () => asked.map((a) => a.url) };
}

describe('file prefetch', () => {
  test('One low-priority request at a time', async () => {
    const s = slowServer();
    const files = createFilePrefetcher({ base: '/g/', enabled: true, fetchFile: s.fetchFile });
    files.want(['a', 'b', 'a']);
    expect(s.urls()).toEqual(['/g/a']);
    expect(s.asked[0]?.init.priority).toBe('low');
    s.asked[0]?.finish();
    await vi.waitFor(() => expect(s.urls()).toEqual(['/g/a', '/g/b']));
    s.asked[1]?.finish();
    files.want(['a', 'b', 'c']);
    await vi.waitFor(() => expect(s.urls()).toEqual(['/g/a', '/g/b', '/g/c']));
  });

  test('Waiting downloads give way: loading place', async () => {
    const s = slowServer();
    const files = createFilePrefetcher({ base: '/', enabled: true, fetchFile: s.fetchFile });
    files.want(['a', 'b']);
    files.setPaused(true);
    await s.asked[0]?.finish();
    await Promise.resolve();
    await Promise.resolve();
    expect(s.urls()).toEqual(['/a']);
    files.setPaused(false);
    expect(s.urls()).toEqual(['/a', '/b']);
  });

  test('Waiting downloads give way: the browser saves data', () => {
    vi.stubGlobal('navigator', { connection: { saveData: true } });
    const s = slowServer();
    createFilePrefetcher({ base: '/', fetchFile: s.fetchFile }).want(['a']);
    vi.unstubAllGlobals();
    expect(s.urls()).toEqual([]);
  });

  test('Failed background download: goes on, and asks again when wanted again', async () => {
    const s = slowServer();
    const files = createFilePrefetcher({ base: '/', enabled: true, fetchFile: s.fetchFile });
    files.want(['a', 'b', 'c']);
    s.asked[0]?.fail();
    await vi.waitFor(() => expect(s.urls()).toEqual(['/a', '/b']));
    s.asked[1]?.finish(404);
    await vi.waitFor(() => expect(s.urls()).toEqual(['/a', '/b', '/c']));
    s.asked[2]?.finish();
    files.want(['a', 'b', 'c']);
    await vi.waitFor(() => expect(s.urls()).toEqual(['/a', '/b', '/c', '/a']));
  });
});
