import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcDir = join(__dirname, '..', 'src');

describe('App.tsx Screen completeness & security invariants', () => {
  const appSource = readFileSync(join(srcDir, 'App.tsx'), 'utf8');

  it('wires all 21 Screen union values to render blocks', () => {
    const screenUnionMatch = appSource.match(/type Screen =([\s\S]*?);/);
    assert.ok(screenUnionMatch, 'Screen type union should be declared in App.tsx');

    const screenValues = [...screenUnionMatch[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
    assert.equal(screenValues.length, 21, 'Expected 21 Screen union values');

    for (const value of screenValues) {
      assert.ok(
        appSource.includes(`screen === '${value}'`),
        `Expected render condition for screen '${value}' in App.tsx`
      );
    }

    const navScreens = screenValues.filter(v => v !== 'login' && v !== 'companies');
    for (const value of navScreens) {
      const hasTrigger =
        appSource.includes(`selectScreen('${value}')`) ||
        (value === 'attendance' && appSource.includes('onClick={navigateToAttendance}'));
      assert.ok(hasTrigger, `Expected sidebar navigation trigger for screen '${value}'`);
    }
  });

  it('contains no hardcoded mock notification fallbacks in notificationService.ts', () => {
    const notifSource = readFileSync(join(srcDir, 'services', 'notificationService.ts'), 'utf8');
    assert.equal(notifSource.includes("'Mock'"), false);
    assert.equal(notifSource.includes('"Mock"'), false);
  });
});
