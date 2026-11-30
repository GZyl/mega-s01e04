import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

// A temp runs dir: runs/ is read-only.
const runsDir = mkdtempSync(join(tmpdir(), 'rig-runs-'));
const config = { adapter: 'shim', installed: '2026-10-29T14:06:00+01:00', beatEverySeconds: 60, runsDir };
const app = () => createApp(config);

beforeAll(() => {
  writeFileSync(
    join(runsDir, '2026-11-01.jsonl'),
    [
      '{"at":"2026-11-01T23:00:00+01:00","job":"b/job","status":"ok","owner":"rook"}',
      '{"at":"2026-11-01T23:01:00+01:00","job":"a/job","status":"retry","owner":null,"error":"x"}',
      '{"at":"2026-11-01T23:02:00+01:00","job":"a/job","status":"retry","owner":null,"error":"x"}',
      '{"at":"2026-11-01T23:03:00+01:00","job":"a/job","status":"retry","owner":null,"error":"x"}',
      '{"at":"2026-11-01T23:04:00+01:00","job":"c/job","status":"fail","owner":"rook","error":"boom"}',
    ].join('\n') + '\n',
  );
  writeFileSync(join(runsDir, '2026-11-02.jsonl'), '');
  writeFileSync(
    join(runsDir, '2026-11-03.jsonl'),
    '{"at":"2026-11-03T23:00:00+01:00","job":"a/job","status":"ok","owner":"rook"}\n{"at":"2026-11-03T23:0',
  );
});

describe('GET /digest/:night', () => {
  it('200 with one row per job, sorted, marks and dashes', async () => {
    const res = await app().request('/digest/2026-11-01');
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html.indexOf('a/job')).toBeLessThan(html.indexOf('b/job'));
    expect(html.indexOf('b/job')).toBeLessThan(html.indexOf('c/job'));
    expect(html).toContain('<td class="warn">3</td>');
    expect(html).toContain('<td class="warn">fail</td>');
    expect(html).toContain('<td>—</td>');
  });

  it('404 for a night with no file', async () => {
    expect((await app().request('/digest/2026-01-01')).status).toBe(404);
  });

  it('renders "nothing ran" for an empty night', async () => {
    const res = await app().request('/digest/2026-11-02');
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('nothing ran');
  });

  it('still renders a night with a bad line, and counts it', async () => {
    const res = await app().request('/digest/2026-11-03');
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain('a/job');
    expect(html).toContain("1 line in the log didn&#39;t parse");
  });
});

describe('GET /api/digest/:night', () => {
  it('200 with the same jobs, in the same order, as the page', async () => {
    const res = await app().request('/api/digest/2026-11-01');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { rows: { job: string }[] };
    expect(body.rows.map((r) => r.job)).toEqual(['a/job', 'b/job', 'c/job']);
  });

  it('404 for a night with no file', async () => {
    expect((await app().request('/api/digest/2026-01-01')).status).toBe(404);
  });

  it('the empty night has no rows', async () => {
    expect(await (await app().request('/api/digest/2026-11-02')).json()).toMatchObject({ rows: [], badLines: 0 });
  });

  it('a night with a bad line keeps its rows and counts the line', async () => {
    expect(await (await app().request('/api/digest/2026-11-03')).json()).toMatchObject({ rows: [{ job: 'a/job' }], badLines: 1 });
  });
});
