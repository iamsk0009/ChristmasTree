import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

/**
 * Classifies and reconciles a single shared tree's ornament and contribution records
 * without mutating any input objects.
 */
export function reconcileSharedTree(treeId, treeData = {}, ornamentDocs = [], contributionDocs = []) {
  const safeTree = treeData && typeof treeData === 'object' ? treeData : {};
  const visibility = safeTree.visibility === 'public' ? 'public' : 'private';
  const hasLeaderboardOptIn = typeof safeTree.leaderboardOptIn === 'boolean';
  const leaderboardOptIn = visibility === 'public' && safeTree.leaderboardOptIn === true;

  let calculatedOrnamentCount = 0;
  let softDeletedCount = 0;
  let legacyUnownedCount = 0;
  const malformedOrnamentIds = [];
  const activeCountByContributor = new Map();

  for (const orn of ornamentDocs) {
    if (!orn || typeof orn !== 'object') continue;
    const data = orn.data || orn;
    const ornId = orn.id || data.id || 'unknown';

    if (data.status === 'deleted') {
      softDeletedCount += 1;
      continue;
    }

    calculatedOrnamentCount += 1;

    const hasCatalogInfo = Boolean(data.catalogId || data.decorationType || data.shape);
    if (!hasCatalogInfo) {
      malformedOrnamentIds.push(ornId);
    }

    const rawContributor = data.contributorId;
    const contributorId =
      typeof rawContributor === 'string' && rawContributor.trim()
        ? rawContributor.trim()
        : null;

    if (!contributorId) {
      legacyUnownedCount += 1;
    } else {
      activeCountByContributor.set(
        contributorId,
        (activeCountByContributor.get(contributorId) || 0) + 1
      );
    }
  }

  const calculatedActiveContributorCount = activeCountByContributor.size;
  const existingOrnamentCount =
    typeof safeTree.ornamentCount === 'number' && Number.isFinite(safeTree.ornamentCount)
      ? safeTree.ornamentCount
      : null;
  const existingActiveContributorCount =
    typeof safeTree.activeContributorCount === 'number' &&
    Number.isFinite(safeTree.activeContributorCount)
      ? safeTree.activeContributorCount
      : null;

  const existingContribMap = new Map();
  for (const cDoc of contributionDocs) {
    if (!cDoc || typeof cDoc !== 'object') continue;
    const data = cDoc.data || cDoc;
    const uid = cDoc.id || data.participantId || data.contributionId;
    if (!uid) continue;
    existingContribMap.set(uid, {
      id: uid,
      exists: true,
      existingActiveDecorationCount:
        typeof data.activeDecorationCount === 'number' &&
        Number.isFinite(data.activeDecorationCount)
          ? data.activeDecorationCount
          : null,
      status: data.status || 'editing',
    });
  }

  const contributionCorrections = [];
  const allContributorIds = new Set([
    ...existingContribMap.keys(),
    ...activeCountByContributor.keys(),
  ]);

  for (const uid of allContributorIds) {
    const calculatedCount = activeCountByContributor.get(uid) || 0;
    const existingEntry = existingContribMap.get(uid);
    if (existingEntry) {
      if (existingEntry.existingActiveDecorationCount !== calculatedCount) {
        contributionCorrections.push({
          uid,
          action: 'update',
          existingActiveDecorationCount: existingEntry.existingActiveDecorationCount,
          calculatedActiveDecorationCount: calculatedCount,
          status: existingEntry.status,
        });
      }
    } else if (calculatedCount > 0) {
      contributionCorrections.push({
        uid,
        action: 'missing_contribution_doc',
        existingActiveDecorationCount: null,
        calculatedActiveDecorationCount: calculatedCount,
        status: null,
      });
    }
  }

  const treeNeedsOrnamentCountUpdate = existingOrnamentCount !== calculatedOrnamentCount;
  const treeNeedsActiveContributorUpdate =
    existingActiveContributorCount !== calculatedActiveContributorCount;
  const missingCounterFields =
    existingOrnamentCount === null || existingActiveContributorCount === null;
  const needsCorrection =
    treeNeedsOrnamentCountUpdate ||
    treeNeedsActiveContributorUpdate ||
    contributionCorrections.length > 0;

  return {
    treeId,
    ownerId: safeTree.ownerId || null,
    visibility,
    leaderboardOptIn,
    hasLeaderboardOptInField: hasLeaderboardOptIn,
    existingOrnamentCount,
    calculatedOrnamentCount,
    existingActiveContributorCount,
    calculatedActiveContributorCount,
    uniqueActiveContributors: calculatedActiveContributorCount,
    softDeletedOrnamentCount: softDeletedCount,
    legacyUnownedDecorationCount: legacyUnownedCount,
    malformedOrnamentIds,
    contributionCorrections,
    treeNeedsOrnamentCountUpdate,
    treeNeedsActiveContributorUpdate,
    missingCounterFields,
    needsCorrection,
  };
}

/**
 * Formats per-tree reconciliation summaries as RFC 4180 CSV (no PII/wishes/tokens).
 */
export function formatDryRunCsv(treeReports = []) {
  const headers = [
    'treeId',
    'ownerId',
    'visibility',
    'leaderboardOptIn',
    'hasLeaderboardOptInField',
    'existingOrnamentCount',
    'calculatedOrnamentCount',
    'existingActiveContributorCount',
    'calculatedActiveContributorCount',
    'legacyUnownedDecorationCount',
    'softDeletedOrnamentCount',
    'contributionCorrectionCount',
    'malformedOrnamentCount',
    'missingCounterFields',
    'needsCorrection',
  ];

  const escapeCell = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = [headers.join(',')];
  for (const r of treeReports) {
    rows.push(
      [
        r.treeId,
        r.ownerId,
        r.visibility,
        r.leaderboardOptIn,
        r.hasLeaderboardOptInField,
        r.existingOrnamentCount,
        r.calculatedOrnamentCount,
        r.existingActiveContributorCount,
        r.calculatedActiveContributorCount,
        r.legacyUnownedDecorationCount,
        r.softDeletedOrnamentCount,
        r.contributionCorrections.length,
        r.malformedOrnamentIds.length,
        r.missingCounterFields,
        r.needsCorrection,
      ]
        .map(escapeCell)
        .join(',')
    );
  }
  return `${rows.join('\n')}\n`;
}

export function summarizeDryRunReports(treeReports = []) {
  return treeReports.reduce(
    (acc, r) => {
      acc.totalSharedTreesScanned += 1;
      if (r.visibility === 'public') {
        acc.totalPublicTrees += 1;
        if (r.leaderboardOptIn) acc.totalOptedInTrees += 1;
        else acc.totalPublicOptedOutTrees += 1;
      } else {
        acc.totalPrivateTrees += 1;
      }
      if (!r.hasLeaderboardOptInField) acc.treesMissingLeaderboardOptIn += 1;
      acc.totalValidDecorations += r.calculatedOrnamentCount;
      acc.totalActiveContributors += r.calculatedActiveContributorCount;
      if (r.needsCorrection) acc.treesRequiringCounterCorrections += 1;
      if (r.missingCounterFields) acc.treesWithMissingCounterFields += 1;
      if (r.malformedOrnamentIds.length > 0) acc.treesWithMalformedData += 1;
      return acc;
    },
    {
      totalSharedTreesScanned: 0,
      totalPublicTrees: 0,
      totalPrivateTrees: 0,
      totalOptedInTrees: 0,
      totalPublicOptedOutTrees: 0,
      treesMissingLeaderboardOptIn: 0,
      totalValidDecorations: 0,
      totalActiveContributors: 0,
      treesRequiringCounterCorrections: 0,
      treesWithMissingCounterFields: 0,
      treesWithMalformedData: 0,
    }
  );
}

export function parseCliArgs(argv = []) {
  const args = {
    dryRun: true,
    apply: false,
    outDir: path.resolve(process.cwd(), 'reports', 'phase-03c-dry-run'),
    rollbackFile: null,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--apply') {
      args.apply = true;
      args.dryRun = false;
    } else if (token === '--dry-run') {
      args.dryRun = true;
      args.apply = false;
    } else if (token === '--out-dir' && argv[i + 1]) {
      args.outDir = path.resolve(process.cwd(), argv[i + 1]);
      i += 1;
    } else if (token === '--rollback' && argv[i + 1]) {
      args.rollbackFile = path.resolve(process.cwd(), argv[i + 1]);
      args.dryRun = false;
      i += 1;
    }
  }
  return args;
}

function loadFirebaseAdmin() {
  const require = createRequire(import.meta.url);
  const candidatePaths = [
    'firebase-admin',
    path.resolve(process.cwd(), 'functions', 'node_modules', 'firebase-admin'),
  ];
  for (const candidate of candidatePaths) {
    try {
      const app = require(`${candidate}/app`);
      const firestore = require(`${candidate}/firestore`);
      return { ...app, ...firestore };
    } catch {
      // Try next path
    }
  }
  throw new Error(
    'firebase-admin is not installed. Run `npm install --prefix functions` or install firebase-admin locally before running this script.'
  );
}

async function scanAndOptionallyApply({ apply, outDir }) {
  const admin = loadFirebaseAdmin();
  const projectId = process.env.FIREBASE_PROJECT_ID || 'christmas-tree-fcdeb';
  if (admin.getApps().length === 0) {
    admin.initializeApp({ projectId });
  }
  const db = admin.getFirestore();

  const reports = [];
  const executionResults = [];
  const pageSize = 100;
  let lastDoc = null;

  while (true) {
    let q = db
      .collection('trees')
      .where('isShared', '==', true)
      .orderBy(admin.FieldPath.documentId())
      .limit(pageSize);
    if (lastDoc) {
      q = q.startAfter(lastDoc);
    }

    const treesSnap = await q.get();
    if (treesSnap.empty) break;

    for (const treeDoc of treesSnap.docs) {
      const treeId = treeDoc.id;
      let attempt = 0;
      let handled = false;

      while (attempt < 3 && !handled) {
        attempt += 1;
        const freshTreeSnap =
          attempt === 1 ? treeDoc : await db.collection('trees').doc(treeId).get();
        if (!freshTreeSnap.exists) {
          handled = true;
          break;
        }

        const beforeUpdateTime = freshTreeSnap.updateTime;
        const [ornSnap, contribSnap] = await Promise.all([
          freshTreeSnap.ref.collection('ornaments').get(),
          freshTreeSnap.ref.collection('contributions').get(),
        ]);

        const report = reconcileSharedTree(
          treeId,
          freshTreeSnap.data(),
          ornSnap.docs.map((d) => ({ id: d.id, data: d.data() })),
          contribSnap.docs.map((d) => ({ id: d.id, data: d.data() }))
        );

        if (!apply) {
          reports.push(report);
          handled = true;
          break;
        }

        if (!report.needsCorrection) {
          reports.push(report);
          executionResults.push({ treeId, status: 'unchanged' });
          handled = true;
          break;
        }

        try {
          if (!apply) {
            throw new Error('Dry-run mode cannot perform writes.');
          }
          await db.runTransaction(async (tx) => {
            const txTreeSnap = await tx.get(freshTreeSnap.ref);
            if (!txTreeSnap.exists) return;
            if (!txTreeSnap.updateTime.isEqual(beforeUpdateTime)) {
              const staleErr = new Error('STALE_SCAN');
              staleErr.code = 'STALE_SCAN';
              throw staleErr;
            }

            if (
              report.treeNeedsOrnamentCountUpdate ||
              report.treeNeedsActiveContributorUpdate
            ) {
              tx.update(freshTreeSnap.ref, {
                ornamentCount: report.calculatedOrnamentCount,
                activeContributorCount: report.calculatedActiveContributorCount,
              });
            }

            for (const corr of report.contributionCorrections) {
              if (corr.action === 'update') {
                tx.update(freshTreeSnap.ref.collection('contributions').doc(corr.uid), {
                  activeDecorationCount: corr.calculatedActiveDecorationCount,
                });
              }
            }
          });

          reports.push(report);
          executionResults.push({ treeId, status: 'updated' });
          handled = true;
        } catch (err) {
          if (err?.code === 'STALE_SCAN' && attempt < 3) {
            continue;
          }
          reports.push(report);
          executionResults.push({
            treeId,
            status: 'skipped_concurrent_modification',
            reason: err?.message || 'Concurrent modification detected',
          });
          handled = true;
        }
      }
    }

    if (treesSnap.size < pageSize) break;
    lastDoc = treesSnap.docs[treesSnap.docs.length - 1];
  }

  const summary = summarizeDryRunReports(reports);
  fs.mkdirSync(outDir, { recursive: true });
  const jsonPath = path.join(outDir, 'dry-run-report.json');
  const csvPath = path.join(outDir, 'dry-run-report.csv');

  fs.writeFileSync(
    jsonPath,
    JSON.stringify({ generatedAt: new Date().toISOString(), mode: apply ? 'apply' : 'dry-run', summary, trees: reports, executionResults }, null, 2),
    'utf8'
  );
  fs.writeFileSync(csvPath, formatDryRunCsv(reports), 'utf8');

  console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', summary, jsonPath, csvPath }, null, 2));
}

async function runCli() {
  const args = parseCliArgs(process.argv.slice(2));
  if (args.rollbackFile) {
    throw new Error('Rollback mode requires explicit implementation verification before execution.');
  }
  await scanAndOptionallyApply(args);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli().catch((err) => {
    console.error(err?.message || err);
    process.exit(1);
  });
}
