import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildPublicLeaderboardPayload,
  isEligiblePublicLeaderboardTree,
  rankLeaderboardTrees,
  sanitizePublicOrnamentDoc,
  serializePublicLeaderboardTree,
} from '../src/utils/leaderboardHelpers.js';

describe('Friends Group Leaderboard eligibility, privacy, and ranking', () => {
  const baseEligible = {
    isShared: true,
    visibility: 'public',
    leaderboardOptIn: true,
    countersReconciled: true,
    activeContributorCount: 3,
    ornamentCount: 8,
    groupName: 'Evergreen Circle',
    ownerName: 'Alice',
    ownerEmail: 'alice@example.com',
    memberIds: ['u1', 'u2', 'u3'],
    members: [{ id: 'u1', email: 'alice@example.com' }],
    contributorIds: ['u1', 'u2', 'u3', 'u4-deleted'],
    usedContributionUserIds: ['u1', 'u2', 'u3', 'u4-deleted'],
    shareToken: 'secret-token',
    lastJoinProof: { type: 'invite', id: 'inv-1' },
    updatedAt: '2026-12-10T10:00:00.000Z',
  };

  it('requires all eligibility conditions and rejects private, unreconciled, or missing-counter trees', () => {
    assert.equal(isEligiblePublicLeaderboardTree(baseEligible), true);
    assert.equal(isEligiblePublicLeaderboardTree({ ...baseEligible, visibility: 'private' }), false);
    assert.equal(isEligiblePublicLeaderboardTree({ ...baseEligible, leaderboardOptIn: false }), false);
    assert.equal(isEligiblePublicLeaderboardTree({ ...baseEligible, countersReconciled: false }), false);
    assert.equal(isEligiblePublicLeaderboardTree({ ...baseEligible, isShared: false }), false);
    assert.equal(isEligiblePublicLeaderboardTree({ ...baseEligible, deleting: true }), false);

    const missingActive = { ...baseEligible };
    delete missingActive.activeContributorCount;
    assert.equal(isEligiblePublicLeaderboardTree(missingActive), false);

    const missingOrnaments = { ...baseEligible };
    delete missingOrnaments.ornamentCount;
    assert.equal(isEligiblePublicLeaderboardTree(missingOrnaments), false);
  });

  it('strips private membership, UIDs, emails, and tokens from serialized public leaderboard trees', () => {
    const serialized = serializePublicLeaderboardTree('tree-pub-1', baseEligible);
    assert.equal(serialized.id, 'tree-pub-1');
    assert.equal(serialized.groupName, 'Evergreen Circle');
    assert.equal(serialized.activeContributorCount, 3);
    assert.equal(serialized.ornamentCount, 8);
    assert.equal('members' in serialized, false);
    assert.equal('memberIds' in serialized, false);
    assert.equal('contributorIds' in serialized, false);
    assert.equal('usedContributionUserIds' in serialized, false);
    assert.equal('ownerEmail' in serialized, false);
    assert.equal('shareToken' in serialized, false);
    assert.equal('lastJoinProof' in serialized, false);
  });

  it('ranks by activeContributorCount DESC, then ornamentCount DESC, then updatedTs DESC', () => {
    const ranked = rankLeaderboardTrees([
      { id: 't-low', activeContributorCount: 2, ornamentCount: 20, updatedTs: 999 },
      { id: 't-tie-older', activeContributorCount: 4, ornamentCount: 10, updatedTs: 100 },
      { id: 't-tie-newer', activeContributorCount: 4, ornamentCount: 10, updatedTs: 500 },
      { id: 't-tie-more-orn', activeContributorCount: 4, ornamentCount: 12, updatedTs: 50 },
    ]);

    assert.deepEqual(
      ranked.map((t) => t.id),
      ['t-tie-more-orn', 't-tie-newer', 't-tie-older', 't-low']
    );
  });

  it('sanitizes publicLeaderboard and public ornament projection payloads without contributor identity or email', () => {
    const pubDoc = buildPublicLeaderboardPayload(
      'tree-pub-1',
      {
        ...baseEligible,
        ownerName: 'alice@example.com',
        lighting: {
          enabled: true,
          style: 'warm-white',
          contributorId: 'u1',
          contributionId: 'u1',
          decorationId: 'dec-1',
          unexpectedSecret: 'nope',
        },
        topper: {
          type: 'golden-star',
          contributorId: 'u2',
          contributionId: 'u2',
          decorationId: 'dec-2',
          unexpectedSecret: 'nope',
        },
      },
      'ts-placeholder'
    );
    assert.equal(pubDoc.ownerName, 'Host');
    assert.equal(pubDoc.projectionReady, true);
    assert.equal('ownerId' in pubDoc, false);
    assert.equal('ownerEmail' in pubDoc, false);
    assert.equal('memberIds' in pubDoc, false);
    assert.equal('contributorIds' in pubDoc, false);
    assert.equal('shareToken' in pubDoc, false);
    assert.equal('contributorId' in pubDoc.lighting, false);
    assert.equal('decorationId' in pubDoc.lighting, false);
    assert.equal('unexpectedSecret' in pubDoc.lighting, false);
    assert.equal('contributorId' in pubDoc.topper, false);
    assert.equal('decorationId' in pubDoc.topper, false);
    assert.equal('unexpectedSecret' in pubDoc.topper, false);

    // Incomplete projection (projectionReady: false) is rejected by eligibility check
    assert.equal(
      isEligiblePublicLeaderboardTree({ ...pubDoc, projectionReady: false }),
      false
    );

    const pubOrn = sanitizePublicOrnamentDoc('orn-1', {
      id: 'orn-1',
      catalogId: 'classic-bauble',
      contributorId: 'u1',
      contributionId: 'u1',
      contributorName: 'alice@example.com',
      color: '#FF0000',
      position: [0, 1, 0],
      status: 'active',
    });
    assert.equal(pubOrn.id, 'orn-1');
    assert.equal('contributorId' in pubOrn, false);
    assert.equal('contributionId' in pubOrn, false);
    assert.equal('contributorName' in pubOrn, false);
  });
});
