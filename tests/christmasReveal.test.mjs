import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CHRISTMAS_REVEAL_TIME_ZONE,
  formatRevealDateLabel,
  getNextChristmasRevealAt,
  getRevealTimestamp,
  isWishRevealed,
} from '../src/utils/christmasReveal.js';
import { canViewTreeWishes, sanitizeWishForDisplay } from '../src/utils/wishHelpers.js';

describe('Christmas wish reveal policy', () => {
  const revealAt = '2026-12-25T00:00:00.000Z';
  const revealMs = Date.parse(revealAt);

  it('keeps wishes locked before and unlocks exactly at the UTC reveal instant', () => {
    assert.equal(isWishRevealed({ revealAt }, new Date(revealMs - 1)), false);
    assert.equal(isWishRevealed({ revealAt }, new Date(revealMs)), true);
    assert.equal(isWishRevealed({ revealAt }, new Date(revealMs + 1)), true);
  });

  it('interprets the same instant consistently when callers express different timezone offsets', () => {
    assert.equal(getRevealTimestamp('2026-12-25T05:30:00+05:30'), revealMs);
    assert.equal(getRevealTimestamp('2026-12-24T19:00:00-05:00'), revealMs);
    assert.equal(isWishRevealed({ revealAt }, new Date('2026-12-24T23:59:59.999Z')), false);
    assert.equal(isWishRevealed({ revealAt }, new Date('2026-12-25T00:00:00.000Z')), true);
  });

  it('treats legacy timezone-less Christmas values as the historical UTC instant', () => {
    assert.equal(getRevealTimestamp('2026-12-25T00:00:00'), revealMs);
    assert.equal(isWishRevealed({ revealAt: '2026-12-25T00:00:00' }, new Date(revealMs)), true);
  });

  it('chooses this year before the boundary and next year on or after the boundary', () => {
    assert.equal(getNextChristmasRevealAt(new Date('2026-12-24T23:59:59.999Z')), revealAt);
    assert.equal(
      getNextChristmasRevealAt(new Date('2026-12-25T00:00:00.000Z')),
      '2027-12-25T00:00:00.000Z'
    );
    assert.equal(
      getNextChristmasRevealAt(new Date('2027-01-01T00:00:00.000Z')),
      '2027-12-25T00:00:00.000Z'
    );
  });

  it('formats the reveal date in the canonical timezone and keeps wishes member-only', () => {
    assert.equal(CHRISTMAS_REVEAL_TIME_ZONE, 'UTC');
    assert.equal(formatRevealDateLabel(revealAt), 'December 25');
    const tree = { id: 'tree-1', ownerId: 'owner-a', members: [{ id: 'member-b' }] };
    assert.equal(canViewTreeWishes(tree, 'member-b'), true);
    assert.equal(canViewTreeWishes(tree, 'stranger'), false);
    assert.equal(canViewTreeWishes(tree, 'owner-a'), true);
  });

  it('masks locked messages while retaining safe metadata, then exposes text at reveal', () => {
    const wish = {
      id: 'wish-1',
      treeId: 'tree-1',
      senderId: 'member-b',
      senderName: 'Private Sender Name',
      isAnonymous: true,
      senderPhotoURL: 'private-photo',
      message: 'Keep this private until Christmas.',
      revealAt,
      ornamentId: 'red-bauble',
      createdAt: '2026-12-20T12:00:00.000Z',
    };
    const locked = sanitizeWishForDisplay(wish, new Date(revealMs - 1));
    assert.equal(locked.message, null);
    assert.equal(locked.publicSenderName, 'Anonymous');
    assert.equal(locked.senderPhotoURL, null);
    assert.equal(locked.ornamentId, 'red-bauble');
    assert.equal('senderName' in locked, false);

    const opened = sanitizeWishForDisplay(wish, new Date(revealMs));
    assert.equal(opened.message, wish.message);
    assert.equal(opened.isRevealed, true);
  });
});
