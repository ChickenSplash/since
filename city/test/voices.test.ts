// Everything that can be clicked has a meow, and no two sound the same.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { MODELS } from '../src/models/models.ts';
import { allVoices } from '../src/sound/voices.ts';
import type { ModelName } from '../src/models/models.ts';
import type { Voice } from '../src/sound/voices.ts';
const seen: (Voice & { name: string })[] = [];
for (const [name, [group]] of Object.entries(MODELS)) if (group || /^(cat|loaf)-/.test(name)) {
  const v = allVoices.get(name as ModelName); assert.ok(v, `${name} has no voice`); assert.ok(v.rate > 0.5 && v.rate < 1.8); assert.ok(existsSync(new URL(`../sounds/meows/${v.clip}.mp3`, import.meta.url)));
  const twin = seen.find((o) => o.clip === v.clip && Math.abs(o.rate / v.rate - 1) < 0.012); assert.ok(!twin, `${name} sounds like ${twin?.name}`); seen.push({ name, ...v });
}
console.log('ok,', seen.length, 'voices');
