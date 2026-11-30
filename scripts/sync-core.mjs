#!/usr/bin/env node
// Copies template/core into every game so each stays independently deployable,
// and the seasonal looks (seasons.js, hallows.js, christmas.js) into the hub page (site/).
import { cp, copyFile, rm } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { ROOT, appDirs } from './lib.mjs';

const source = join(ROOT, 'template', 'core');
for (const dir of (await appDirs()).slice(1)) {
  await rm(join(dir, 'core'), { recursive: true, force: true });
  await cp(source, join(dir, 'core'), { recursive: true });
  console.log(`synced core → ${relative(ROOT, dir)}`);
}

// The hub page shares the seasons and draws the same scenery as the games.
for (const f of ['seasons.js', 'hallows.js', 'christmas.js']) {
  await copyFile(join(source, f), join(ROOT, 'site', f));
  console.log(`synced core/${f} → site`);
}
