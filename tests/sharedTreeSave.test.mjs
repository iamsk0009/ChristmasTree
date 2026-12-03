import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildSharedTreeSaveMetadataPayload,
  canOwnerSyncSharedTreeToCloud,
  getSharedTreeCloudDocId,
} from '../src/utils/sharedTreeSaveHelper.js';
import {
  CANONICAL_DEFAULT_TREE_CONFIGURATION,
  sanitizeFirestorePayload,
  sanitizeTreeConfiguration,
} from '../src/utils/firestoreSanitizer.js';

describe('Shared Tree Save Changes Helpers', () => {
  const sampleSharedTree = {
    id: 'shared_doc_123',
    sharedTreeId: 'shared_doc_123',
    ownerId: 'owner-uid-1',
    treeConfiguration: {
      styleId: 'slim',
      foliageColor: '#1B5E5A',
      frostAmount: 0.4,
      scale: 1.05,
    },
    themeId: 'winter-snow',
    themeLabel: 'Winter Snow',
    lighting: { enabled: true, contributorId: 'friend-2' },
    topper: { type: 'golden-star', contributorId: 'friend-3' },
  };

  it('uses shared tree document ID rather than any personal tree ID', () => {
    assert.equal(getSharedTreeCloudDocId(sampleSharedTree), 'shared_doc_123');
    assert.equal(
      getSharedTreeCloudDocId({ sharedTreeId: 'legacy_shared_456' }),
      'legacy_shared_456'
    );
    assert.equal(getSharedTreeCloudDocId(null), null);
  });

  it('allows cloud metadata sync only for verified shared-tree owners', () => {
    assert.equal(
      canOwnerSyncSharedTreeToCloud({
        sharedTree: sampleSharedTree,
        canUseCloud: true,
        actorId: 'owner-uid-1',
      }),
      true
    );

    assert.equal(
      canOwnerSyncSharedTreeToCloud({
        sharedTree: sampleSharedTree,
        canUseCloud: true,
        actorId: 'friend-uid-2',
      }),
      false
    );

    assert.equal(
      canOwnerSyncSharedTreeToCloud({
        sharedTree: sampleSharedTree,
        canUseCloud: false,
        actorId: 'owner-uid-1',
      }),
      false
    );
  });

  it('persists only treeConfiguration, themeId, and themeLabel without touching lighting/topper', () => {
    const payload = buildSharedTreeSaveMetadataPayload(sampleSharedTree);
    assert.deepEqual(payload, {
      treeConfiguration: sampleSharedTree.treeConfiguration,
      themeId: 'winter-snow',
      themeLabel: 'Winter Snow',
    });
    assert.equal('lighting' in payload, false);
    assert.equal('topper' in payload, false);
  });

  it('strips undefined scale, trunkColor, and nested undefined fields on update without overwriting valid values', () => {
    const payload = buildSharedTreeSaveMetadataPayload({
      treeConfiguration: {
        styleId: 'slim-tree',
        scale: undefined,
        trunkColor: undefined,
        foliageColor: '#1B5E5A',
        frostAmount: 0.35,
        nested: { a: 1, b: undefined },
      },
      themeId: 'winter-snow',
    });

    assert.equal('scale' in payload.treeConfiguration, false);
    assert.equal('trunkColor' in payload.treeConfiguration, false);
    assert.equal(payload.treeConfiguration.styleId, 'slim-tree');
    assert.equal(payload.treeConfiguration.foliageColor, '#1B5E5A');
    assert.equal(payload.treeConfiguration.frostAmount, 0.35);
    assert.deepEqual(payload.treeConfiguration.nested, { a: 1 });
  });

  it('preserves missing scale on update and fills canonical defaults on create', () => {
    const onUpdate = sanitizeTreeConfiguration(
      { styleId: 'snowy-tree', frostAmount: 0.78 },
      { includeDefaults: false }
    );
    assert.equal('scale' in onUpdate, false);
    assert.equal(onUpdate.frostAmount, 0.78);

    const onCreate = sanitizeTreeConfiguration(
      { styleId: 'snowy-tree', scale: undefined, frostAmount: 0.78 },
      { includeDefaults: true }
    );
    assert.equal(onCreate.scale, CANONICAL_DEFAULT_TREE_CONFIGURATION.scale);
    assert.equal(onCreate.trunkColor, CANONICAL_DEFAULT_TREE_CONFIGURATION.trunkColor);
    assert.equal(onCreate.frostAmount, 0.78);
  });

  it('sanitizes arrays, nested objects, NaN, and preserves class instances/sentinels', () => {
    class MockSentinel {
      constructor(tag) {
        this.tag = tag;
      }
    }
    const sentinel = new MockSentinel('serverTimestamp');
    const cleaned = sanitizeFirestorePayload({
      scale: Number.NaN,
      validScale: 1.25,
      updatedAt: sentinel,
      items: [
        { id: '1', color: undefined, position: [0, undefined, 1] },
        undefined,
      ],
    });

    assert.equal('scale' in cleaned, false);
    assert.equal(cleaned.validScale, 1.25);
    assert.equal(cleaned.updatedAt, sentinel);
    assert.deepEqual(cleaned.items, [{ id: '1', position: [0, 1] }]);
  });
});
