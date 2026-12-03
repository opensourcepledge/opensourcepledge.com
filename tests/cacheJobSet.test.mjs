import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('a failed board keeps its listings while other boards refresh', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'job-listings-'));
  const cwd = process.cwd();
  t.after(() => {
    process.chdir(cwd);
    fs.rmSync(root, { recursive: true, force: true });
  });
  process.chdir(root);
  fs.mkdirSync('data/members', { recursive: true });

  const cached = [{ title: 'Engineer', url: 'https://example.org/jobs/engineer' }];
  const companies = { unavailable: cached, hiring: cached, empty: cached };
  fs.writeFileSync('data/jobSet.json', JSON.stringify({ companies }));
  for (const id of Object.keys(companies)) {
    const member = {
      id, name: id, role: 'Member', active: true, description: '', shortDescription: '',
      url: 'https://example.org', jobsUrl: `https://jobs.lever.co/${id}`, joinDate: '2025-01-01',
      annualReports: [{
        url: 'https://example.org/report', year: '2025', reportDate: '2025-01-01',
        averageNumberOfDevs: 1, usdAmountPaid: 2000,
      }],
    };
    fs.writeFileSync(`data/members/${id}.json`, JSON.stringify(member));
  }

  t.mock.method(globalThis, 'fetch', async (url) => {
    switch (new URL(url).pathname) {
      case '/unavailable': return new Response('Service unavailable', { status: 503 });
      case '/empty': return new Response('<p>No openings</p>');
      case '/hiring': return new Response('<a class="posting-title" href="/ops"><h5>Ops</h5></a>');
      default: throw new Error(`Unexpected request: ${url}`);
    }
  });
  await import('../src/jobs/bin/cacheJobSet.ts');

  assert.deepEqual(JSON.parse(fs.readFileSync('data/jobSet.json', 'utf8')).companies, {
    unavailable: cached,
    hiring: [{ title: 'Ops', url: '/ops' }],
    empty: [],
  });
});
