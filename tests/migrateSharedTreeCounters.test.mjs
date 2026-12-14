import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatDryRunCsv,
  parseCliArgs,
  reconcileSharedTree,
  summarizeDryRunReports,
} from '../scripts/migrateSharedTreeCounters.mjs';

describe('Phase 03C migration dry-run reconciliation helpers', () => {
  it('excludes soft-deleted ornaments, counts legacy unowned in ornamentCount only, and preserves leaderboardOptIn', () => {
    const report = reconcileSharedTree(
      'tree-legacy-1',
      {
        ownerId: 'owner-1',
        visibility: 'public',
        // leaderboardOptIn intentionally omitted -> treated as false
        ornamentCount: 5,
        contributorIds: ['user-a', 'user-b'],
      },
      [
        { id: 'o1', data: { contributorId: 'user-a', catalogId: 'classic-bauble', status: 'active' } },
        { id: 'o2', data: { contributorId: 'user-a', catalogId: 'classic-bauble', status: 'active' } },
        { id: 'o3', data: { contributorId: 'user-b', catalogId: 'lights', status: 'deleted' } },
        { id: 'o4', data: { contributorId: null, isInitialDecoration: true, catalogId: 'golden-bell' } },
      ],
      [
        { id: 'user-a', data: { status: 'editing' } },
        { id: 'user-b', data: { status: 'completed', activeDecorationCount: 1 } },
      ]
    );

    assert.equal(report.visibility, 'public');
    assert.equal(report.leaderboardOptIn, false);
    assert.equal(report.hasLeaderboardOptInField, false);
    assert.equal(report.calculatedOrnamentCount, 3);
    assert.equal(report.softDeletedOrnamentCount, 1);
    assert.equal(report.legacyUnownedDecorationCount, 1);
    assert.equal(report.calculatedActiveContributorCount, 1);
    assert.equal(report.missingCounterFields, true);
    assert.equal(report.needsCorrection, true);
    assert.deepEqual(
      report.contributionCorrections.map((c) => [c.uid, c.calculatedActiveDecorationCount]),
      [
        ['user-a', 2],
        ['user-b', 0],
      ]
    );
  });

  it('summarizes totals and exports valid CSV without PII', () => {
    const r1 = reconcileSharedTree(
      't1',
      { ownerId: 'o1', visibility: 'public', leaderboardOptIn: true, ornamentCount: 1, activeContributorCount: 1 },
      [{ id: 'a', data: { contributorId: 'u1', catalogId: 'lights' } }],
      [{ id: 'u1', data: { activeDecorationCount: 1 } }]
    );
    const r2 = reconcileSharedTree(
      't2',
      { ownerId: 'o2', visibility: 'private', leaderboardOptIn: false, ornamentCount: 0, activeContributorCount: 0 },
      [],
      []
    );

    const summary = summarizeDryRunReports([r1, r2]);
    assert.equal(summary.totalSharedTreesScanned, 2);
    assert.equal(summary.totalPublicTrees, 1);
    assert.equal(summary.totalPrivateTrees, 1);
    assert.equal(summary.totalOptedInTrees, 1);
    assert.equal(summary.treesRequiringCounterCorrections, 0);

    const csv = formatDryRunCsv([r1, r2]);
    assert.equal(csv.includes('treeId,ownerId,visibility,leaderboardOptIn'), true);
    assert.equal(csv.includes('t1,o1,public,true'), true);
  });

  it('defaults CLI arguments to dry-run mode', () => {
    assert.equal(parseCliArgs([]).dryRun, true);
    assert.equal(parseCliArgs([]).apply, false);
    assert.equal(parseCliArgs(['--apply']).dryRun, false);
    assert.equal(parseCliArgs(['--apply']).apply, true);
  });
});
