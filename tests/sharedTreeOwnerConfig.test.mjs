import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  canUpdateSharedTreeConfiguration,
  mergeSharedTreeConfiguration,
  resolveSharedTreeOwnerContext,
} from '../src/utils/sharedTreeConfig.js';

describe('Shared Tree owner configuration', () => {
  const tree = {
    id: 'shared-tree-1',
    ownerId: 'owner-uid',
    treeConfiguration: {
      styleId: 'snowy-tree',
      color: '#1C4D3E',
      frostAmount: 0.78,
    },
  };

  it('resolves Shared Tree owners with canonical config and permits their updates', () => {
    const context = resolveSharedTreeOwnerContext(tree, 'owner-uid');
    assert.equal(context.isSharedMode, true);
    assert.equal(context.isOwner, true);
    assert.equal(context.treeConfiguration.styleId, 'snowy-tree');
    assert.equal(context.treeConfiguration.scale, 1);
    assert.equal(canUpdateSharedTreeConfiguration(tree, 'owner-uid'), true);

    assert.equal(context.treeConfiguration.frostAmount, 0.78);
  });

  it('keeps Shared Tree participants read-only and rejects their config updates', () => {
    const context = resolveSharedTreeOwnerContext(tree, 'member-uid');
    assert.equal(context.isSharedMode, true);
    assert.equal(context.isOwner, false);
    assert.equal(canUpdateSharedTreeConfiguration(tree, 'member-uid'), false);
    assert.equal(canUpdateSharedTreeConfiguration(tree, null), false);
  });

  it('keeps Personal Tree on its existing editable Redux path', () => {
    const context = resolveSharedTreeOwnerContext(null, 'personal-uid');
    assert.equal(context.isSharedMode, false);
    assert.equal(context.isOwner, true);
    assert.equal(context.treeConfiguration, null);
    assert.equal(canUpdateSharedTreeConfiguration(null, 'personal-uid'), false);
  });

  it('merges partial Shared Tree updates without discarding canonical settings', () => {
    const updated = mergeSharedTreeConfiguration(
      tree,
      { widthScale: 1.1 },
      { frostAmount: 0.5 }
    );
    assert.equal(updated.styleId, 'snowy-tree');
    assert.equal(updated.color, '#1C4D3E');
    assert.equal(updated.frostAmount, 0.5);
    assert.equal(updated.widthScale, 1.1);
  });
});
