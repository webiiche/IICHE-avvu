import { describe, expect, it } from 'vitest';
import { isValidVapidSubject, resolveVapidSubject } from '@/lib/push/vapid';

describe('resolveVapidSubject', () => {
  it.each([
    'mailto:admin@iicheavvu.in',
    'mailto:mailto:admin@iicheavvu.in',
    'mailto: admin@iicheavvu.in',
    '"admin@iicheavvu.in"',
    'mailto:',
    '',
    undefined,
  ])('turns %s into one clean mailto address', (raw) => {
    expect(resolveVapidSubject(raw)).toBe('mailto:admin@iicheavvu.in');
    expect(isValidVapidSubject(resolveVapidSubject(raw))).toBe(true);
  });

  it('leaves a website address alone', () => {
    expect(resolveVapidSubject('https://www.iicheavvu.in')).toBe('https://www.iicheavvu.in');
  });
});
