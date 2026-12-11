import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { readExtensions } from '../src/main/adapters/claude/extensions';
import { ProfileStore } from '../src/main/profiles/store';

let tmp: string;
let root: string;
let outside: string;

async function write(file: string, content: string) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, content);
}

const md = (name: string, description: string, body = 'content') =>
  `---\nname: ${name}\ndescription: ${description}\n---\n\n${body}\n`;

beforeEach(async () => {
  tmp = await realpath(await mkdtemp(path.join(os.tmpdir(), 'ai-manager-')));
  root = path.join(tmp, '.claude');
  outside = path.join(tmp, 'my-agent');
  await mkdir(root);
});
afterEach(() => rm(tmp, { recursive: true, force: true }));

it('lists own, synced and plugin agents and skills', async () => {
  await write(path.join(root, 'agents', 'review.md'), md('review', '"Reviews code"'));
  await write(
    path.join(root, 'skills', 'plan', 'SKILL.md'),
    '---\nname: plan\ndescription: >\n  Makes\n  a plan\n---\nbody'
  );
  await write(path.join(root, 'skills', 'synced', 'acc', 'pdf', 'SKILL.md'), md('pdf', 'PDF'));
  await write(
    path.join(root, 'plugins', 'synced', 'acc', 'writer', 'skills', 'write', 'SKILL.md'),
    md('write', 'Writes')
  );
  // the marketplace catalog is not installed, so it must not show up
  await write(
    path.join(root, 'plugins', 'marketplaces', 'm', 'plugins', 'x', 'agents', 'x.md'),
    md('x', 'x')
  );

  const { agents, skills } = await readExtensions(root, []);
  expect(agents.map((a) => [a.name, a.description, a.body])).toEqual([
    ['review', 'Reviews code', 'content'],
  ]);
  expect(skills.map((s) => [s.name, s.description, s.source])).toEqual([
    ['plan', 'Makes a plan', 'Tự cài'],
    ['pdf', 'PDF', 'claude.ai'],
    ['write', 'Writes', 'Plugin writer'],
  ]);
});

it('does not read a link leading outside until that file is allowed', async () => {
  const agent = path.join(outside, 'secret-agent.md');
  await write(agent, md('real name', 'hidden description', 'hidden body'));
  await write(path.join(outside, 'skill', 'SKILL.md'), md('s', 'hidden skill'));
  await mkdir(path.join(root, 'agents'));
  await mkdir(path.join(root, 'skills'));
  await symlink(agent, path.join(root, 'agents', 'linked.md'));
  await symlink(path.join(outside, 'skill'), path.join(root, 'skills', 'linked'));

  const locked = await readExtensions(root, []);
  expect(locked.agents).toEqual([
    { name: 'linked', description: '', source: 'Tự cài', path: agent, body: null },
  ]);
  expect(JSON.stringify(locked)).not.toContain('hidden');

  const allowed = await readExtensions(root, [agent]);
  expect(allowed.agents[0]?.body).toBe('hidden body');
  // allowing one file does not allow the others
  expect(allowed.skills[0]?.body).toBeNull();
});

it('ignores a link to something that is not markdown', async () => {
  await write(path.join(outside, 'auth.json'), '{}');
  await mkdir(path.join(root, 'agents'));
  await symlink(path.join(outside, 'auth.json'), path.join(root, 'agents', 'trap.md'));
  expect((await readExtensions(root, [])).agents).toEqual([]);
});

it('forgets allowed links when the profile is removed', async () => {
  const store = new ProfileStore(path.join(tmp, 'data', 'p.json'), tmp);
  const [profile] = await store.add(root);
  await store.allowLinks(root, ['/somewhere/a.md']);
  expect(store.linkedFiles(root)).toEqual(['/somewhere/a.md']);
  await store.remove(profile.id);
  expect(store.linkedFiles(root)).toEqual([]);
});
