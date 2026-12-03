import { describe, expect, it } from 'vitest';
import { ACCESSORIES, BASES } from '../src/lib/avatars';
import { merge, type Synced } from '../src/lib/cloud';

describe('avatars', () => {
  it.each([...Object.entries(BASES), ...Object.entries(ACCESSORIES)])('%s is a 16 × 16 sprite', (_, { sprite }) => {
    expect(sprite.length).toBe(16);
    expect([...sprite].every((row) => row.length === 16)).toBe(true);
  });
});

describe('merging a device with an account', () => {
  const device = {
    passport: { moon: { date: '2026-03-01' }, saturn: { date: '2026-05-01' } },
    roadmap: ['a'], lessons: ['x'], holder: 'Device', passportNo: '', profile: undefined,
  } as unknown as Synced;
  const account = { passport: { moon: { date: '2026-04-01' }, mars: { date: '2026-02-01' } }, roadmap: ['b'], lessons: ['x'], holder: 'Account' } as unknown as Parameters<typeof merge>[1];

  it('keeps every stamp, with its earliest date', () => {
    const { passport } = merge(device, account);
    expect(Object.keys(passport).sort()).toEqual(['mars', 'moon', 'saturn']);
    expect(passport.moon.date).toBe('2026-03-01');
  });
  it('combines progress and prefers the account name', () => {
    const m = merge(device, account);
    expect(m.roadmap.sort()).toEqual(['a', 'b']);
    expect(m.lessons).toEqual(['x']);
    expect(m.holder).toBe('Account');
  });
  it('leaves the device alone on first sign-in', () => expect(merge(device, null)).toBe(device));
});
