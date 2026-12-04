import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  canParticipantSelectCatalogType,
  canPersonalSelectCatalogType,
  getCatalogItemLimit,
  getParticipantContribution,
  getPersonalActiveCatalogId,
  getRemainingTypeSlots,
  ONE_TYPE_AT_A_TIME_MESSAGE,
  validatePersonalContribution,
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

  it('2-4. Owner and friends can edit multiple decorations within limits until completed, then are locked', () => {
    const editingTree = createBaseTree({
      contributions: [
        { participantId: 'owner-1', catalogId: 'classic-bauble', status: 'editing' },
        { participantId: 'friend-1', catalogId: 'lights', status: 'editing' },
      ],
      decorations: [
        { decorationId: 'd-1', contributorId: 'owner-1', catalogId: 'classic-bauble', status: 'active' },
      ],
    });
    assert.equal(
      validateSharedContribution({
        tree: editingTree,
        contributorId: 'owner-1',
        catalogId: 'classic-bauble',
      }).allowed,
      true
    );
    assert.equal(
      validateSharedContribution({
        tree: editingTree,
        contributorId: 'owner-1',
        catalogId: 'champagne-bauble',
      }).allowed,
      false
    );
    assert.equal(
      validateSharedContribution({
        tree: editingTree,
        contributorId: 'friend-1',
        catalogId: 'classic-bauble',
      }).allowed,
      true
    );

    const completedTree = createBaseTree({
      contributions: [
        { participantId: 'owner-1', catalogId: 'classic-bauble', status: 'completed' },
        { participantId: 'friend-1', catalogId: 'lights', status: 'completed' },
      ],
    });
    assert.equal(
      validateSharedContribution({
        tree: completedTree,
        contributorId: 'owner-1',
        catalogId: 'champagne-bauble',
      }).allowed,
      false
    );
    assert.equal(
      validateSharedContribution({
        tree: completedTree,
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

  it('15-16. Deleting a decoration while editing restores catalog availability; completed lock blocks further edits', () => {
    const treeWhileEditing = createBaseTree({
      contributions: [{ participantId: 'friend-1', catalogId: 'classic-bauble', status: 'editing' }],
      decorations: [],
    });

    const participantEditing = getParticipantContribution(treeWhileEditing, 'friend-1');
    assert.equal(participantEditing.isCompleted, false);
    assert.equal(getRemainingTypeSlots(treeWhileEditing.decorations, 'classic-bauble', treeWhileEditing), 5);
    assert.equal(
      validateSharedContribution({
        tree: treeWhileEditing,
        contributorId: 'friend-1',
        catalogId: 'classic-bauble',
      }).allowed,
      true
    );

    const treeAfterFinish = createBaseTree({
      contributions: [{ participantId: 'friend-1', catalogId: 'classic-bauble', status: 'completed' }],
      decorations: [{ decorationId: 'd-1', contributorId: 'friend-1', catalogId: 'classic-bauble' }],
    });
    assert.equal(getParticipantContribution(treeAfterFinish, 'friend-1').isCompleted, true);
    assert.equal(
      validateSharedContribution({
        tree: treeAfterFinish,
        contributorId: 'friend-1',
        catalogId: 'champagne-bauble',
      }).allowed,
      false
    );
    assert.equal(
      validateSharedContribution({
        tree: treeAfterFinish,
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

  it('20. Enforces one-decoration-type-at-a-time per participant across add, partial delete, final delete, and Finish Decoration', () => {
    // 1. Add 2 Frosty Snowmen for friend-1: Frosty Snowman allowed, other types locked
    const treeWith2Snowmen = createBaseTree({
      contributions: [{ participantId: 'friend-1', catalogId: 'snowman', status: 'editing' }],
      decorations: [
        { decorationId: 's-1', contributorId: 'friend-1', catalogId: 'snowman', status: 'active' },
        { decorationId: 's-2', contributorId: 'friend-1', catalogId: 'snowman', status: 'active' },
      ],
    });
    assert.equal(getParticipantContribution(treeWith2Snowmen, 'friend-1').activeCatalogId, 'snowman');
    assert.equal(
      validateSharedContribution({
        tree: treeWith2Snowmen,
        contributorId: 'friend-1',
        catalogId: 'snowman',
      }).allowed,
      true
    );

    // 2. Try selecting Golden Star: blocked with exact message
    const starSelectBlocked = canParticipantSelectCatalogType({
      tree: treeWith2Snowmen,
      contributorId: 'friend-1',
      catalogId: 'star-ornament',
    });
    assert.equal(starSelectBlocked.allowed, false);
    assert.equal(starSelectBlocked.reason, ONE_TYPE_AT_A_TIME_MESSAGE);

    const starPlaceBlocked = validateSharedContribution({
      tree: treeWith2Snowmen,
      contributorId: 'friend-1',
      catalogId: 'star-ornament',
    });
    assert.equal(starPlaceBlocked.allowed, false);
    assert.equal(starPlaceBlocked.reason, ONE_TYPE_AT_A_TIME_MESSAGE);

    // 3. Delete 1 snowman (1 remains): Golden Star remains blocked
    const treeWith1Snowman = createBaseTree({
      contributions: [{ participantId: 'friend-1', catalogId: 'snowman', status: 'editing' }],
      decorations: [
        { decorationId: 's-1', contributorId: 'friend-1', catalogId: 'snowman', status: 'active' },
      ],
    });
    const stillBlocked = canParticipantSelectCatalogType({
      tree: treeWith1Snowman,
      contributorId: 'friend-1',
      catalogId: 'star-ornament',
    });
    assert.equal(stillBlocked.allowed, false);
    assert.equal(stillBlocked.reason, ONE_TYPE_AT_A_TIME_MESSAGE);

    // 6. Another participant (friend-2) can independently choose a different decoration type
    const friend2SelectStar = canParticipantSelectCatalogType({
      tree: treeWith1Snowman,
      contributorId: 'friend-2',
      catalogId: 'star-ornament',
    });
    assert.equal(friend2SelectStar.allowed, true);
    assert.equal(
      validateSharedContribution({
        tree: treeWith1Snowman,
        contributorId: 'friend-2',
        catalogId: 'star-ornament',
      }).allowed,
      true
    );

    // 4 & 5. Delete final snowman: Golden Star becomes selectable and placement succeeds
    const treeWith0Snowmen = createBaseTree({
      contributions: [{ participantId: 'friend-1', catalogId: 'snowman', status: 'editing' }],
      decorations: [],
    });
    assert.equal(getParticipantContribution(treeWith0Snowmen, 'friend-1').activeCatalogId, null);
    assert.equal(
      canParticipantSelectCatalogType({
        tree: treeWith0Snowmen,
        contributorId: 'friend-1',
        catalogId: 'star-ornament',
      }).allowed,
      true
    );
    assert.equal(
      validateSharedContribution({
        tree: treeWith0Snowmen,
        contributorId: 'friend-1',
        catalogId: 'star-ornament',
      }).allowed,
      true
    );

    // 7. Existing quantity limits (max 5) and Finish Decoration locking still work
    const treeWith5Stars = createBaseTree({
      contributions: [{ participantId: 'friend-1', catalogId: 'star-ornament', status: 'editing' }],
      decorations: Array.from({ length: 5 }, (_, i) => ({
        decorationId: `st-${i}`,
        contributorId: 'friend-1',
        catalogId: 'star-ornament',
        status: 'active',
      })),
    });
    assert.equal(
      validateSharedContribution({
        tree: treeWith5Stars,
        contributorId: 'friend-1',
        catalogId: 'star-ornament',
      }).allowed,
      false
    );

    const lockedTree = createBaseTree({
      contributions: [{ participantId: 'friend-1', catalogId: 'star-ornament', status: 'completed' }],
      decorations: [],
    });
    assert.equal(
      canParticipantSelectCatalogType({
        tree: lockedTree,
        contributorId: 'friend-1',
        catalogId: 'star-ornament',
      }).allowed,
      false
    );
    assert.equal(
      validateSharedContribution({
        tree: lockedTree,
        contributorId: 'friend-1',
        catalogId: 'star-ornament',
      }).allowed,
      false
    );
  });

  it('21. Enforces global one-decoration-type-at-a-time rule for Personal Tree owner and Shared Tree owner', () => {
    // Personal Tree owner: add 2 Snowmen -> Golden Star blocked -> delete 1 (still blocked) -> delete final (unlocked) -> add Golden Star (succeeds)
    const personalItems = [
      { id: 'p-1', catalogId: 'snowman', shape: 'snowman' },
      { id: 'p-2', catalogId: 'snowman', shape: 'snowman' },
    ];
    assert.equal(getPersonalActiveCatalogId({ items: personalItems }), 'snowman');

    const personalStarBlocked = canPersonalSelectCatalogType({
      items: personalItems,
      catalogId: 'star-ornament',
    });
    assert.equal(personalStarBlocked.allowed, false);
    assert.equal(personalStarBlocked.reason, ONE_TYPE_AT_A_TIME_MESSAGE);
    assert.equal(
      validatePersonalContribution({
        items: personalItems,
        catalogId: 'star-ornament',
      }).allowed,
      false
    );

    // Delete 1 Snowman -> still blocked
    personalItems.pop();
    assert.equal(
      canPersonalSelectCatalogType({
        items: personalItems,
        catalogId: 'star-ornament',
      }).allowed,
      false
    );

    // Delete final Snowman -> unlocked
    personalItems.pop();
    assert.equal(getPersonalActiveCatalogId({ items: personalItems }), null);
    assert.equal(
      canPersonalSelectCatalogType({
        items: personalItems,
        catalogId: 'star-ornament',
      }).allowed,
      true
    );
    assert.equal(
      validatePersonalContribution({
        items: personalItems,
        catalogId: 'star-ornament',
      }).allowed,
      true
    );

    // Personal Tree quantity limit (max 5) still enforced
    const fivePersonalStars = Array.from({ length: 5 }, (_, i) => ({
      id: `ps-${i}`,
      catalogId: 'star-ornament',
    }));
    assert.equal(
      validatePersonalContribution({
        items: fivePersonalStars,
        catalogId: 'star-ornament',
      }).allowed,
      false
    );

    // Shared Tree owner follows the exact same rule independently of friends
    const sharedTree = createBaseTree({
      ownerId: 'owner-1',
      decorations: [
        { decorationId: 'o-1', contributorId: 'owner-1', catalogId: 'snowman', status: 'active' },
        { decorationId: 'o-2', contributorId: 'owner-1', catalogId: 'snowman', status: 'active' },
        { decorationId: 'f-1', contributorId: 'friend-1', catalogId: 'classic-bauble', status: 'active' },
      ],
    });
    assert.equal(
      canParticipantSelectCatalogType({
        tree: sharedTree,
        contributorId: 'owner-1',
        catalogId: 'star-ornament',
      }).allowed,
      false
    );
    assert.equal(
      canParticipantSelectCatalogType({
        tree: sharedTree,
        contributorId: 'friend-1',
        catalogId: 'classic-bauble',
      }).allowed,
      true
    );
    assert.equal(
      canParticipantSelectCatalogType({
        tree: sharedTree,
        contributorId: 'friend-1',
        catalogId: 'star-ornament',
      }).allowed,
      false
    );
  });
});
