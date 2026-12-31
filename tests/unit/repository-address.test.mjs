import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

// GitHub Pages does not redirect after a repository changes owner, and a workflow
// guard that names the old owner skips the deployment without an error. Every file
// that decides where the site is published must agree with the repository it links to.
const root = new URL('../../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
const all = (text, pattern) => [...text.matchAll(pattern)].map((match) => match[1]);

const repository = /repository = '([^']+)'/.exec(await read('apps/web/src/utils/site.ts'))[1];
const [owner, name] = new URL(repository).pathname.slice(1).split('/');
const { official: home, mirror } = JSON.parse(await read('hosting.json'));
const { origin, pathname } = new URL(home);

test('workflow guards name the repository the site links to', async () => {
  const guards = [];
  for (const file of await readdir(new URL('.github/workflows/', root))) {
    guards.push(...all(await read(`.github/workflows/${file}`), /github\.repository\s*==\s*'([^']+)'/g));
  }
  assert.ok(guards.length >= 3, 'Expected the Pages jobs to be guarded');
  assert.deepEqual([...new Set(guards)], [`${owner}/${name}`]);
});

test('the mirror address belongs to the repository', () => {
  assert.equal(mirror, `https://${owner.toLowerCase()}.github.io/${name}/`);
});

test('the build, its checks and the deployment use the official address', async () => {
  const web = await read('.github/workflows/ci-web.yml');
  assert.ok(all(web, /SITE_URL: (\S+)/g).includes(origin), 'ci-web.yml SITE_URL');
  assert.ok(all(web, /BASE_PATH: (\S+)/g).includes(pathname.slice(0, -1)), 'ci-web.yml BASE_PATH');
  assert.deepEqual(all(await read('.github/workflows/pages.yml'), /indexnow\.mjs plan \S+ "([^"]+)"/g), [home]);
  for (const file of ['apps/web/astro.config.mjs', 'scripts/validate-build.mjs']) {
    assert.deepEqual(all(await read(file), /SITE_URL \|\| '([^']+)'/g), [origin], file);
  }
  assert.deepEqual(all(await read('.env.example'), /^SITE_URL=(\S+)/gm), [origin]);
  assert.deepEqual(all(await read('apps/web/src/utils/content-schema.ts'), /repository: httpUrl\.default\('([^']+)'\)/g), [repository]);
});

test('pages that send people to the site use its current address', async () => {
  for (const file of [
    'README.md', 'apps/web/README.md', 'docs/DEPLOYMENT.md', 'docs/SEO-GEO.md',
    '.github/ISSUE_TEMPLATE/wolfram-review.yml', 'tracks/02-pocketfield/pilot/README.md',
  ]) {
    const origins = all(await read(file), /(https:\/\/(?:[a-z0-9-]+\.github\.io|runlumi\.app))/gi);
    assert.ok(origins.length, `${file}: expected a link to the site`);
    assert.deepEqual([...new Set(origins)], [origin], file);
  }
});
