import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildSharedTreeSaveMetadataPayload,
  canOwnerSyncSharedTreeToCloud,
  getSharedTreeCloudDocId,
} from '../src/utils/sharedTreeSaveHelper.js';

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
});
