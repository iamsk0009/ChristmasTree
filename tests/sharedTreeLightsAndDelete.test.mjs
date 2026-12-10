import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  canParticipantSelectCatalogType,
  canPersonalSelectCatalogType,
  getParticipantContribution,
  isSingletonActiveOnTree,
  validatePersonalContribution,
  validateSharedContribution,
} from '../src/utils/contributionRules.js';
import { resolveLightsConfig } from '../src/utils/lightsConfigHelper.js';

function createSharedTree(overrides = {}) {
  return {
    id: 'shared-tree-1',
    sharedTreeId: 'shared-tree-1',
    ownerId: 'owner-1',
    memberIds: ['owner-1', 'friend-1', 'friend-2'],
    contributions: [],
    decorations: [],
    lighting: { enabled: false, style: 'warm-white' },
    topper: { type: 'none' },
    ...overrides,
  };
}

describe('Shared Tree Lights & Own Decoration Delete Regression Suite', () => {
  it('allows a verified friend to contribute Lights when global slot is empty and blocks a second participant', () => {
    const emptyTree = createSharedTree();

    assert.equal(isSingletonActiveOnTree(emptyTree, 'lights'), false);
    assert.equal(
      canParticipantSelectCatalogType({
        tree: emptyTree,
        contributorId: 'friend-1',
        catalogId: 'lights',
      }).allowed,
      true
    );
    assert.equal(
      validateSharedContribution({
        tree: emptyTree,
        contributorId: 'friend-1',
        catalogId: 'lights',
      }).allowed,
      true
    );

    const occupiedTree = createSharedTree({
      lighting: {
        enabled: true,
        style: 'multicolor',
        useCustomColor: false,
        contributorId: 'friend-1',
        decorationId: 'lights-dec-1',
      },
      contributions: [
        { participantId: 'friend-1', catalogId: 'lights', status: 'editing' },
      ],
    });

    assert.equal(isSingletonActiveOnTree(occupiedTree, 'lights'), true);
    assert.equal(
      validateSharedContribution({
        tree: occupiedTree,
        contributorId: 'friend-2',
        catalogId: 'lights',
      }).allowed,
      false
    );
  });

  it('allows friend to delete their own Red Ball and switch types before Finish, but locks after Finish', () => {
    const withRedBall = createSharedTree({
      contributions: [
        { participantId: 'friend-1', catalogId: 'classic-bauble', status: 'editing' },
      ],
      decorations: [
        {
          id: 'orn-1',
          decorationId: 'orn-1',
          contributorId: 'friend-1',
          catalogId: 'classic-bauble',
          status: 'active',
        },
      ],
    });

    // Friend-1 cannot select another type while Red Ball is active
    assert.equal(
      canParticipantSelectCatalogType({
        tree: withRedBall,
        contributorId: 'friend-1',
        catalogId: 'golden-bell',
      }).allowed,
      false
    );

    // After deleting own Red Ball (status still 'editing'), friend-1 can switch types
    const afterDelete = createSharedTree({
      contributions: [
        { participantId: 'friend-1', catalogId: 'classic-bauble', status: 'editing' },
      ],
      decorations: [],
    });

    assert.equal(
      canParticipantSelectCatalogType({
        tree: afterDelete,
        contributorId: 'friend-1',
        catalogId: 'golden-bell',
      }).allowed,
      true
    );

    // After Finish Decoration ('completed'), friend-1 is permanently locked
    const afterFinish = createSharedTree({
      contributions: [
        { participantId: 'friend-1', catalogId: 'classic-bauble', status: 'completed' },
      ],
      decorations: [],
    });

    assert.equal(getParticipantContribution(afterFinish, 'friend-1').isCompleted, true);
    assert.equal(
      canParticipantSelectCatalogType({
        tree: afterFinish,
        contributorId: 'friend-1',
        catalogId: 'golden-bell',
      }).allowed,
      false
    );
  });

  it('resolves predefined styles, customColor, legacy color, and Personal vs Shared lights configs', () => {
    const reduxLights = {
      enabled: true,
      style: 'warm-white',
      useCustomColor: false,
      customColor: '#FFF0B8',
      brightness: 1.15,
      glowIntensity: 1.4,
      density: 0.65,
    };

    // Personal Tree uses reduxLights directly
    assert.deepEqual(resolveLightsConfig(null, reduxLights), reduxLights);

    // Shared Tree predefined style
    const predefined = resolveLightsConfig(
      { enabled: true, style: 'candy-cane', useCustomColor: false, customColor: '#FFF0B8' },
      reduxLights
    );
    assert.equal(predefined.useCustomColor, false);
    assert.equal(predefined.style, 'candy-cane');

    // Shared Tree customColor (from Firestore sanitizeLightingConfig)
    const custom = resolveLightsConfig(
      { enabled: true, style: 'warm-white', useCustomColor: true, customColor: '#FF2A85' },
      reduxLights
    );
    assert.equal(custom.useCustomColor, true);
    assert.equal(custom.customColor, '#FF2A85');

    // Legacy color-only override
    const legacy = resolveLightsConfig(
      { enabled: true, style: 'custom', color: '#00FFAA' },
      reduxLights
    );
    assert.equal(legacy.useCustomColor, true);
    assert.equal(legacy.customColor, '#00FFAA');
  });

  it('keeps Personal Tree rules independent of Shared Tree permissions', () => {
    const personalCheck = canPersonalSelectCatalogType({
      items: [],
      lights: { enabled: false },
      topper: { type: 'none' },
      catalogId: 'lights',
    });
    assert.equal(personalCheck.allowed, true);
    assert.equal(
      validatePersonalContribution({
        items: [],
        lights: { enabled: false },
        topper: { type: 'none' },
        catalogId: 'classic-bauble',
      }).allowed,
      true
    );
  });

  it('enforces global Topper exclusivity on Shared Tree and locks Lights/Topper after Finish Decoration', () => {
    const emptyTree = createSharedTree();
    assert.equal(isSingletonActiveOnTree(emptyTree, 'topper'), false);
    assert.equal(
      validateSharedContribution({
        tree: emptyTree,
        contributorId: 'friend-1',
        catalogId: 'topper',
      }).allowed,
      true
    );

    const occupiedTopperTree = createSharedTree({
      topper: {
        type: 'golden-star',
        color: '#FACC15',
        contributorId: 'friend-1',
        decorationId: 'topper-dec-1',
      },
      contributions: [
        { participantId: 'friend-1', catalogId: 'topper', status: 'editing' },
      ],
    });
    assert.equal(isSingletonActiveOnTree(occupiedTopperTree, 'topper'), true);
    assert.equal(
      validateSharedContribution({
        tree: occupiedTopperTree,
        contributorId: 'friend-2',
        catalogId: 'topper',
      }).allowed,
      false
    );

    const finishedTopperTree = createSharedTree({
      topper: {
        type: 'golden-star',
        color: '#FACC15',
        contributorId: 'friend-1',
        decorationId: 'topper-dec-1',
      },
      contributions: [
        { participantId: 'friend-1', catalogId: 'topper', status: 'completed' },
      ],
    });
    assert.equal(
      getParticipantContribution(finishedTopperTree, 'friend-1').isCompleted,
      true
    );
    assert.equal(
      canParticipantSelectCatalogType({
        tree: finishedTopperTree,
        contributorId: 'friend-1',
        catalogId: 'topper',
      }).allowed,
      false
    );
  });
});
