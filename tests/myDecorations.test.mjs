import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildMyDecorationsList } from '../src/utils/myDecorationsHelper.js';

describe('My Decorations Feature (Personal Tree)', () => {
  it('lists all ornaments, gifts, lights, and topper for Personal Tree owner with delete enabled', () => {
    const items = [
      {
        id: 'p-orn-1',
        catalogId: 'classic-bauble',
        name: 'Crimson Bauble',
        shape: 'bauble',
        category: 'balls',
        color: '#D92626',
      },
      {
        id: 'p-gift-1',
        catalogId: 'ruby-gift',
        name: 'Ruby Gift',
        shape: 'gift',
        category: 'gifts',
        color: '#B91C1C',
      },
    ];
    const lights = { enabled: true, style: 'warm-white', useCustomColor: false };
    const topper = { type: 'golden-star', color: '#FACC15' };

    const list = buildMyDecorationsList({
      isShared: false,
      personalItems: items,
      personalLights: lights,
      personalTopper: topper,
    });

    assert.equal(list.length, 4);
    assert.deepEqual(
      list.map((d) => [d.id, d.category, d.canDelete, d.isSelectableOnTree]),
      [
        ['p-orn-1', 'Ornaments', true, true],
        ['p-gift-1', 'Gifts', true, true],
        ['personal-lights', 'Lights', true, false],
        ['personal-topper', 'Topper', true, false],
      ]
    );
  });

  it('returns an empty list in Shared Tree mode', () => {
    const list = buildMyDecorationsList({
      isShared: true,
      personalItems: [{ id: 'p-1', catalogId: 'classic-bauble' }],
    });
    assert.deepEqual(list, []);
  });
});
