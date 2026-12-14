import test from 'node:test';
import assert from 'node:assert/strict';
import { updateRecordById } from '../../src/lib/inventory-state.ts';

interface StockVariant {
  id: string;
  totalStock: number;
  availableStock: number;
}

test('updating one inventory variant leaves every other variant unchanged', () => {
  const variants: StockVariant[] = [
    { id: 'variant-a', totalStock: 4, availableStock: 3 },
    { id: 'variant-b', totalStock: 7, availableStock: 6 },
    { id: 'variant-c', totalStock: 2, availableStock: 2 },
  ];

  const updated = updateRecordById(variants, 'variant-a', (variant) => ({
    ...variant,
    totalStock: 5,
    availableStock: 4,
  }));

  assert.deepEqual(updated, [
    { id: 'variant-a', totalStock: 5, availableStock: 4 },
    { id: 'variant-b', totalStock: 7, availableStock: 6 },
    { id: 'variant-c', totalStock: 2, availableStock: 2 },
  ]);
  assert.equal(updated[1], variants[1]);
  assert.equal(updated[2], variants[2]);
});
