import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  countDecorationType,
  countParticipantDecorationType,
  MAX_ORNAMENTS_PER_TYPE,
} from '../src/utils/contributionRules.js';

describe('Decoration Carousel Placed Counters (Personal + Shared)', () => {
  it('shows 0/5 for zero decorations, 1/5 for one, 5/5 for five, and 4/5 after deleting one on Personal Tree', () => {
    const empty = [];
    assert.equal(
      countParticipantDecorationType({
        items: empty,
        catalogId: 'classic-bauble',
        isShared: false,
      }),
      0
    );

    const oneItem = [{ id: 'o1', catalogId: 'classic-bauble', shape: 'bauble' }];
    assert.equal(
      countParticipantDecorationType({
        items: oneItem,
        catalogId: 'classic-bauble',
        isShared: false,
      }),
      1
    );
    assert.equal(
      countParticipantDecorationType({
        items: oneItem,
        catalogId: 'sapphire-bauble',
        isShared: false,
      }),
      0
    );

    const fiveItems = Array.from({ length: MAX_ORNAMENTS_PER_TYPE }, (_, idx) => ({
      id: `o-${idx}`,
      catalogId: 'classic-bauble',
      shape: 'bauble',
    }));
    assert.equal(
      countParticipantDecorationType({
        items: fiveItems,
        catalogId: 'classic-bauble',
        isShared: false,
      }),
      5
    );

    const afterDelete = fiveItems.slice(0, 4);
    assert.equal(
      countParticipantDecorationType({
        items: afterDelete,
        catalogId: 'classic-bauble',
        isShared: false,
      }),
      4
    );
  });

  it('counts only the authenticated participant decorations in Shared Tree mode', () => {
    const sharedDecorations = [
      {
        id: 'd1',
        contributorId: 'friend-1',
        catalogId: 'classic-bauble',
        status: 'active',
      },
      {
        id: 'd2',
        contributorId: 'friend-1',
        catalogId: 'classic-bauble',
        status: 'active',
      },
      {
        id: 'd3',
        contributorId: 'friend-2',
        catalogId: 'classic-bauble',
        status: 'active',
      },
      {
        id: 'd4',
        contributorId: 'friend-1',
        catalogId: 'classic-bauble',
        status: 'deleted',
      },
    ];

    assert.equal(
      countParticipantDecorationType({
        items: sharedDecorations,
        catalogId: 'classic-bauble',
        isShared: true,
        contributorId: 'friend-1',
      }),
      2
    );

    assert.equal(
      countParticipantDecorationType({
        items: sharedDecorations,
        catalogId: 'classic-bauble',
        isShared: true,
        contributorId: 'friend-2',
      }),
      1
    );

    assert.equal(
      countParticipantDecorationType({
        items: sharedDecorations,
        catalogId: 'classic-bauble',
        isShared: true,
        contributorId: 'owner-1',
      }),
      0
    );
  });

  it('displays total active Crimson Baubles and Frosty Snowmen across initial decorations and multiple contributors while keeping personal allowance separate', () => {
    const sharedDecorations = [
      // 2 initial Crimson Baubles copied from Personal Tree (contributorId: null)
      {
        id: 'init-1',
        catalogId: 'classic-bauble',
        shape: 'bauble',
        color: '#D92626',
        isInitialDecoration: true,
        contributorId: null,
        status: 'active',
      },
      {
        id: 'init-2',
        catalogId: 'classic-bauble',
        shape: 'bauble',
        color: '#D92626',
        isInitialDecoration: true,
        contributorId: null,
        status: 'active',
      },
      // 2 Crimson Baubles from another contributor + 1 deleted
      {
        id: 'f1-b1',
        catalogId: 'classic-bauble',
        shape: 'bauble',
        color: '#D92626',
        contributorId: 'friend-1',
        status: 'active',
      },
      {
        id: 'f2-b1',
        catalogId: 'classic-bauble',
        shape: 'bauble',
        color: '#D92626',
        contributorId: 'friend-2',
        status: 'active',
      },
      {
        id: 'f2-b2-del',
        catalogId: 'classic-bauble',
        shape: 'bauble',
        color: '#D92626',
        contributorId: 'friend-2',
        status: 'deleted',
      },
      // 5 Frosty Snowmen across owner + friend-1
      ...Array.from({ length: 5 }, (_, idx) => ({
        id: `sn-${idx}`,
        catalogId: 'snowman-figure',
        shape: 'snowman',
        color: '#F8FAFC',
        contributorId: idx < 3 ? 'owner-1' : 'friend-1',
        status: 'active',
      })),
    ];

    // Tree-wide displayed counts using the exact same countDecorationType function as Personal Tree
    assert.equal(countDecorationType(sharedDecorations, 'classic-bauble'), 4);
    assert.equal(countDecorationType(sharedDecorations, 'snowman-figure'), 5);

    // Personal contribution allowance for owner-1 remains separate (0 Crimson Baubles used)
    assert.equal(
      countParticipantDecorationType({
        items: sharedDecorations,
        catalogId: 'classic-bauble',
        isShared: true,
        contributorId: 'owner-1',
      }),
      0
    );
  });
});
