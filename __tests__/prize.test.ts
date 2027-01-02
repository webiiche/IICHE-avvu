import { expect, test } from 'vitest';
import { prizeText } from '@/lib/prize';

test('no prize shows nothing, and a real one reads well', () => {
  expect([null, '', '0', ' 0 ', '₹0', 'Rs. 0', '0.00', 'Nil', 'none', 'No', 'Free', 'NA', '-'].map(prizeText)).toEqual(Array(13).fill(null));
  expect(['5000', '₹5000', 'Rs 500', 'Certificates', 'Notebooks'].map(prizeText)).toEqual([
    'Prizes worth ₹5000', 'Prizes worth ₹5000', 'Prizes worth Rs 500', 'Prizes: Certificates', 'Prizes: Notebooks',
  ]);
});
