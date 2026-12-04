import { describe, expect, it } from 'vitest';
import { createNumberStack } from '../src/renderer/src/stage/numberStack';

describe('createNumberStack', () => {
  it('puts a lone number where it lands', () => {
    expect(createNumberStack().next('boss', 0)).toEqual({ dy: 0, dx: 0 });
  });

  it('lifts each number that lands while the others are alive, and sways them apart', () => {
    const s = createNumberStack(700, 0.05, 0.02, 4);
    const a = s.next('boss', 0);
    const b = s.next('boss', 100);
    const c = s.next('boss', 200);
    expect(Math.abs(a.dy)).toBe(0);
    expect(b.dy).toBeCloseTo(-0.05);
    expect(c.dy).toBeCloseTo(-0.1);
    expect(b.dx).toBeCloseTo(0.02);
    expect(c.dx).toBeCloseTo(-0.02);
  });

  it('starts again at the foot once the earlier numbers are gone', () => {
    const s = createNumberStack(700);
    s.next('boss', 0);
    s.next('boss', 100);
    expect(Math.abs(s.next('boss', 900).dy)).toBeLessThan(0.05);
    expect(Math.abs(s.next('boss', 5000).dy)).toBe(0);
  });

  it('keeps boxes apart and wraps after the maximum', () => {
    const s = createNumberStack(700, 0.05, 0.02, 3);
    s.next('a', 0);
    expect(Math.abs(s.next('b', 10).dy)).toBe(0);
    s.next('a', 20);
    s.next('a', 30);
    expect(Math.abs(s.next('a', 40).dy)).toBe(0);
  });
});
