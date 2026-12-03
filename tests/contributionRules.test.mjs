import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  getCatalogItemLimit,
  getParticipantContribution,
  getRemainingTypeSlots,
  validateSharedContribution,
} from '../src/utils/contributionRules.js';

function createBaseTree(overrides = {}) {
  return {
    id: 'tree-1',
    ownerId: 'owner-1',
    isShared: true,
    usedContributionUserIds: [],
    contributors: [],
    contributions: [],
    decorations: [],
    lighting: { enabled: false, contributorId: null },
    topper: { type: 'none', contributorId: null },
    ...overrides,
  };
}

describe('Shared Christmas Tree Contribution Rules', () => {
  it('1. First contribution succeeds for an eligible member', () => {
    const tree = createBaseTree();
    const res = validateSharedContribution({
      tree,
      contributorId: 'friend-1',
      catalogId: 'classic-bauble',
    });
    assert.equal(res.allowed, true);
  });

  it('2-4. Owner and friends cannot contribute a second time', () => {
    const tree = createBaseTree({
      usedContributionUserIds: ['owner-1', 'friend-1'],
      contributions: [
        { participantId: 'owner-1', catalogId: 'classic-bauble', status: 'active' },
        { participantId: 'friend-1', catalogId: 'lights', status: 'active' },
      ],
    });
    assert.equal(
      validateSharedContribution({
        tree,
        contributorId: 'owner-1',
        catalogId: 'champagne-bauble',
      }).allowed,
      false
    );
    assert.equal(
      validateSharedContribution({
        tree,
        contributorId: 'friend-1',
        catalogId: 'topper',
      }).allowed,
      false
    );
  });

  it('5-7. Five Red Balls allowed, 6th rejected, Gold Balls independent', () => {
    const decorations = Array.from({ length: 5 }, (_, i) => ({
      decorationId: `d-${i}`,
      contributorId: `u-${i}`,
      catalogId: 'classic-bauble',
      status: 'active',
    }));
    const tree = createBaseTree({
      usedContributionUserIds: ['u-0', 'u-1', 'u-2', 'u-3', 'u-4'],
      decorations,
    });

    assert.equal(getRemainingTypeSlots(tree.decorations, 'classic-bauble', tree), 0);
    assert.equal(
      validateSharedContribution({
        tree,
        contributorId: 'u-5',
        catalogId: 'classic-bauble',
      }).allowed,
      false
    );

    assert.equal(getRemainingTypeSlots(tree.decorations, 'champagne-bauble', tree), 5);
    assert.equal(
      validateSharedContribution({
        tree,
        contributorId: 'u-5',
        catalogId: 'champagne-bauble',
      }).allowed,
      true
    );
  });

  it('8-11. Lights and Topper each enforce singleton limit of 1', () => {
    assert.equal(getCatalogItemLimit('lights'), 1);
    assert.equal(getCatalogItemLimit('topper'), 1);

    const treeWithLights = createBaseTree({
      usedContributionUserIds: ['friend-1'],
      contributions: [{ participantId: 'friend-1', catalogId: 'lights', status: 'active' }],
      lighting: { enabled: true, contributorId: 'friend-1' },
    });
    assert.equal(getRemainingTypeSlots(treeWithLights.decorations, 'lights', treeWithLights), 0);
    assert.equal(
      validateSharedContribution({
        tree: treeWithLights,
        contributorId: 'friend-2',
        catalogId: 'lights',
      }).allowed,
      false
    );
    assert.equal(
      validateSharedContribution({
        tree: treeWithLights,
        contributorId: 'friend-2',
        catalogId: 'topper',
      }).allowed,
      true
    );

    const treeWithTopper = createBaseTree({
      usedContributionUserIds: ['friend-2'],
      contributions: [{ participantId: 'friend-2', catalogId: 'topper', status: 'active' }],
      topper: { type: 'golden-star', contributorId: 'friend-2' },
    });
    assert.equal(getRemainingTypeSlots(treeWithTopper.decorations, 'topper', treeWithTopper), 0);
    assert.equal(
      validateSharedContribution({
        tree: treeWithTopper,
        contributorId: 'friend-3',
        catalogId: 'topper',
      }).allowed,
      false
    );
  });

  it('12-14. Gift catalog items allow 5 each independently and reject 6th', () => {
    const decorations = Array.from({ length: 5 }, (_, i) => ({
      decorationId: `g-${i}`,
      contributorId: `u-${i}`,
      catalogId: 'crimson-gift',
      status: 'active',
    }));
    const tree = createBaseTree({
      usedContributionUserIds: ['u-0', 'u-1', 'u-2', 'u-3', 'u-4'],
      decorations,
    });

    assert.equal(
      validateSharedContribution({
        tree,
        contributorId: 'u-5',
        catalogId: 'crimson-gift',
      }).allowed,
      false
    );
    assert.equal(
      validateSharedContribution({
        tree,
        contributorId: 'u-5',
        catalogId: 'emerald-gift',
      }).allowed,
      true
    );
  });

  it('15-16. Deleting a decoration restores active catalog slot but NOT participant slot', () => {
    const treeAfterDelete = createBaseTree({
      usedContributionUserIds: ['friend-1'],
      contributions: [{ participantId: 'friend-1', catalogId: 'classic-bauble', status: 'deleted' }],
      decorations: [],
    });

    const participant = getParticipantContribution(treeAfterDelete, 'friend-1');
    assert.equal(participant.hasUsedSlot, true);
    assert.equal(getRemainingTypeSlots(treeAfterDelete.decorations, 'classic-bauble', treeAfterDelete), 5);
    assert.equal(
      validateSharedContribution({
        tree: treeAfterDelete,
        contributorId: 'friend-1',
        catalogId: 'classic-bauble',
      }).allowed,
      false
    );
    assert.equal(
      validateSharedContribution({
        tree: treeAfterDelete,
        contributorId: 'friend-2',
        catalogId: 'classic-bauble',
      }).allowed,
      true
    );
  });

  it('17-18. Legacy active Lights and Topper without contributorId are treated as occupied', () => {
    const legacyTree = createBaseTree({
      lighting: { enabled: true, style: 'warm-white' },
      topper: { type: 'golden-star', color: '#FACC15' },
    });

    assert.equal(getRemainingTypeSlots(legacyTree.decorations, 'lights', legacyTree), 0);
    assert.equal(getRemainingTypeSlots(legacyTree.decorations, 'topper', legacyTree), 0);
    assert.equal(
      validateSharedContribution({
        tree: legacyTree,
        contributorId: 'friend-1',
        catalogId: 'lights',
      }).allowed,
      false
    );
    assert.equal(
      validateSharedContribution({
        tree: legacyTree,
        contributorId: 'friend-1',
        catalogId: 'topper',
      }).allowed,
      false
    );
  });

  it('19. Tracks availability accurately across 0 to 5 placements, deletion, and tree switching (including type-only personal items)', () => {
    const items = [];
    assert.equal(getRemainingTypeSlots(items, 'classic-bauble'), 5);

    for (let placed = 1; placed <= 5; placed += 1) {
      items.push({
        id: `orn-${placed}`,
        type: 'classic-bauble',
        shape: 'bauble',
      });
      assert.equal(getRemainingTypeSlots(items, 'classic-bauble'), 5 - placed);
    }

    // Independent catalog item remains 5/5
    assert.equal(getRemainingTypeSlots(items, 'champagne-bauble'), 5);

    // Deleting one restores availability from 0 to 1
    items.pop();
    assert.equal(getRemainingTypeSlots(items, 'classic-bauble'), 1);

    // Switching to another tree's item list reflects that tree's own counts
    const secondTreeItems = [{ id: 't2-1', catalogId: 'classic-bauble' }];
    assert.equal(getRemainingTypeSlots(secondTreeItems, 'classic-bauble'), 4);
  });
});
