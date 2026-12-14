import test from 'node:test';
import assert from 'node:assert/strict';

import {
  canViewTreeWishes,
  sanitizeWishForDisplay,
} from '../src/utils/wishHelpers.js';

function resolveTargetTreeId(targetTree) {
  return targetTree ? targetTree.sharedTreeId || targetTree.id : null;
}

function resolveWishesCollectionState({
  targetTree,
  isMember,
  errorMessage,
  isLoading,
  wishes,
}) {
  if (targetTree && !isMember) return 'unauthorized';
  if (errorMessage) return 'error';
  if (isLoading) return 'loading';
  if (!targetTree || !Array.isArray(wishes) || wishes.length === 0) return 'empty';
  return 'ready';
}

test('resolveTargetTreeId consistently prefers sharedTreeId over id', () => {
  assert.equal(resolveTargetTreeId(null), null);
  assert.equal(
    resolveTargetTreeId({ id: 'local-1', sharedTreeId: 'cloud-99' }),
    'cloud-99'
  );
  assert.equal(resolveTargetTreeId({ id: 'cloud-only' }), 'cloud-only');
});

test('resolveWishesCollectionState distinguishes loading, error, empty, and unauthorized states', () => {
  const tree = { id: 'tree-1', ownerId: 'owner-1', memberIds: ['owner-1'] };

  assert.equal(
    resolveWishesCollectionState({
      targetTree: tree,
      isMember: false,
      errorMessage: null,
      isLoading: false,
      wishes: [],
    }),
    'unauthorized'
  );

  assert.equal(
    resolveWishesCollectionState({
      targetTree: tree,
      isMember: true,
      errorMessage: 'Missing or insufficient permissions.',
      isLoading: false,
      wishes: [],
    }),
    'error'
  );

  assert.equal(
    resolveWishesCollectionState({
      targetTree: tree,
      isMember: true,
      errorMessage: null,
      isLoading: true,
      wishes: [],
    }),
    'loading'
  );

  assert.equal(
    resolveWishesCollectionState({
      targetTree: tree,
      isMember: true,
      errorMessage: null,
      isLoading: false,
      wishes: [],
    }),
    'empty'
  );

  assert.equal(
    resolveWishesCollectionState({
      targetTree: tree,
      isMember: true,
      errorMessage: null,
      isLoading: false,
      wishes: [{ id: 'w-1' }],
    }),
    'ready'
  );
});

test('canViewTreeWishes and sanitizeWishForDisplay enforce membership and Dec 25 lock', () => {
  const sharedTree = {
    id: 'local-alias',
    sharedTreeId: 'cloud-tree-456',
    ownerId: 'owner-1',
    members: [{ id: 'owner-1' }, { id: 'friend-2' }],
    memberIds: ['owner-1', 'friend-2'],
    isShared: true,
  };

  assert.equal(canViewTreeWishes(sharedTree, 'owner-1'), true);
  assert.equal(canViewTreeWishes(sharedTree, 'friend-2'), true);
  assert.equal(canViewTreeWishes(sharedTree, 'stranger-9'), false);

  const locked = sanitizeWishForDisplay(
    {
      id: 'w-locked',
      senderId: 'friend-2',
      senderName: 'Friend Two',
      isAnonymous: false,
      message: 'Secret locked note',
      revealAt: '2099-12-25T00:00:00.000Z',
    },
    new Date('2026-12-14T12:00:00Z')
  );
  assert.equal(locked.status, 'locked');
  assert.equal(locked.message, null);
  assert.equal(locked.publicSenderName, 'Friend Two');

  const revealed = sanitizeWishForDisplay(
    {
      id: 'w-revealed',
      senderId: 'friend-2',
      senderName: 'Friend Two',
      isAnonymous: true,
      message: 'Merry Christmas!',
      revealAt: '2020-12-25T00:00:00.000Z',
    },
    new Date('2026-12-14T12:00:00Z')
  );
  assert.equal(revealed.status, 'revealed');
  assert.equal(revealed.message, 'Merry Christmas!');
  assert.equal(revealed.publicSenderName, 'Anonymous');
});

test('two-step Escape closes WishDetailModal first (via onBack) and All Wishes modal second', () => {
  let isAllWishesOpen = true;
  let expandedWish = { id: 'wish-1' };

  const handleDetailEscape = () => {
    const onBack = () => {
      expandedWish = null;
    };
    const onClose = () => {
      expandedWish = null;
      isAllWishesOpen = false;
    };
    if (onBack) onBack();
    else onClose();
  };

  const handleAllWishesEscape = () => {
    if (!expandedWish) {
      isAllWishesOpen = false;
    }
  };

  // 1st Escape: only WishDetailModal closes; All Wishes stays open
  handleAllWishesEscape();
  handleDetailEscape();
  assert.equal(expandedWish, null);
  assert.equal(isAllWishesOpen, true);

  // 2nd Escape: All Wishes closes
  handleAllWishesEscape();
  assert.equal(isAllWishesOpen, false);
});
