import assert from 'node:assert/strict';
import fs from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Bytes,
  Timestamp,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

const PROJECT_ID = 'christmas-tree-fcdeb-test';
const rules = fs.readFileSync('firestore.rules', 'utf8');

function getUpcomingChristmasRevealTimestamp() {
  const now = new Date();
  const currentCampaign = new Date(Date.UTC(now.getUTCFullYear(), 11, 25));
  return Timestamp.fromDate(
    now.getTime() < currentCampaign.getTime()
      ? currentCampaign
      : new Date(Date.UTC(now.getUTCFullYear() + 1, 11, 25))
  );
}

const TEST_REVEAL_AT = getUpcomingChristmasRevealTimestamp();

let testEnv;

function authedDb(uid, email, emailVerified = true) {
  return testEnv
    .authenticatedContext(uid, { email, email_verified: emailVerified })
    .firestore();
}

function unauthedDb() {
  return testEnv.unauthenticatedContext().firestore();
}

async function seedPrivateSharedTree(treeId = 'tree-1', ownerUid = 'owner-a') {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'trees', treeId), {
      ownerId: ownerUid,
      ownerName: 'Owner A',
      isShared: true,
      visibility: 'private',
      shareId: `${treeId}-share`,
      memberIds: [ownerUid],
      contributorIds: [],
      usedContributionUserIds: [],
      ornamentCount: 0,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    await setDoc(doc(db, 'trees', treeId, 'members', ownerUid), {
      uid: ownerUid,
      id: ownerUid,
      name: 'Owner A',
      role: 'owner',
      joinedAt: Timestamp.now(),
    });
    await setDoc(doc(db, 'shareLinks', `${treeId}-share`), {
      token: `${treeId}-share`,
      shareId: `${treeId}-share`,
      treeId,
      ownerId: ownerUid,
      active: true,
      createdAt: Timestamp.now(),
    });
  });
}

async function addMemberWithRulesDisabled(treeId, uid, name = 'Friend') {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const treeSnap = await getDoc(doc(db, 'trees', treeId));
    const current = treeSnap.data()?.memberIds || [];
    if (!current.includes(uid)) {
      await updateDoc(doc(db, 'trees', treeId), {
        memberIds: [...current, uid],
      });
    }
    await setDoc(doc(db, 'trees', treeId, 'members', uid), {
      uid,
      id: uid,
      name,
      role: 'member',
      joinedAt: Timestamp.now(),
    });
  });
}

async function performSparkContribution(
  db,
  treeId,
  uid,
  catalogId = 'classic-bauble',
  ornamentId = null
) {
  const treeRef = doc(db, 'trees', treeId);
  const contribRef = doc(treeRef, 'contributions', uid);
  const resolvedOrnId =
    ornamentId || `orn-${uid}-${catalogId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const ornamentRef = doc(treeRef, 'ornaments', resolvedOrnId);
  const typeCountRef = doc(treeRef, 'typeCounts', catalogId);

  return runTransaction(db, async (tx) => {
    const [treeSnap, contribSnap, typeSnap] = await Promise.all([
      tx.get(treeRef),
      tx.get(contribRef),
      tx.get(typeCountRef),
    ]);
    const treeData = treeSnap.data();
    const nextCount = typeSnap.exists() ? typeSnap.data().count + 1 : 1;
    const prevActive = contribSnap.exists() ? contribSnap.data().activeDecorationCount || 0 : 0;
    const nextActive = prevActive + 1;

    if (contribSnap.exists()) {
      tx.update(contribRef, {
        ornamentId: ornamentRef.id,
        catalogId,
        activeDecorationCount: nextActive,
        updatedAt: serverTimestamp(),
      });
    } else {
      tx.set(contribRef, {
        contributionId: uid,
        treeId,
        participantId: uid,
        ornamentId: ornamentRef.id,
        catalogId,
        activeDecorationCount: nextActive,
        status: 'editing',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    tx.set(ornamentRef, {
      id: ornamentRef.id,
      treeId,
      contributorId: uid,
      contributionId: uid,
      catalogId,
      status: 'active',
      createdAt: serverTimestamp(),
    });
    if (typeSnap.exists()) {
      tx.update(typeCountRef, { catalogId, count: nextCount, updatedAt: serverTimestamp() });
    } else {
      tx.set(typeCountRef, { catalogId, count: 1, updatedAt: serverTimestamp() });
    }
    const existingContribs = Array.isArray(treeData.contributorIds) ? treeData.contributorIds : [];
    const nextContribs = existingContribs.includes(uid)
      ? existingContribs
      : [...existingContribs, uid];
    const nextActiveContributors =
      prevActive === 0
        ? (treeData.activeContributorCount || 0) + 1
        : treeData.activeContributorCount || 0;
    const treePatch = {
      contributorIds: nextContribs,
      ornamentCount: (treeData.ornamentCount || 0) + 1,
      activeContributorCount: nextActiveContributors,
      lastMutationOp: 'add',
      lastMutationOrnamentId: ornamentRef.id,
      lastMutationUid: uid,
      updatedAt: serverTimestamp(),
    };
    if (catalogId === 'lights') {
      treePatch.lighting = { enabled: true, contributorId: uid, style: 'warm-white' };
    } else if (catalogId === 'topper') {
      treePatch.topper = { type: 'golden-star', contributorId: uid, color: '#FACC15' };
    }
    tx.update(treeRef, treePatch);
  });
}

async function performSparkDelete(db, treeId, ornamentId) {
  const treeRef = doc(db, 'trees', treeId);
  const ornRef = doc(treeRef, 'ornaments', ornamentId);

  return runTransaction(db, async (tx) => {
    const [treeSnap, ornSnap] = await Promise.all([tx.get(treeRef), tx.get(ornRef)]);
    if (!ornSnap.exists()) throw new Error('Ornament not found');
    const treeData = treeSnap.data();
    const ornData = ornSnap.data();
    const targetUid = ornData.contributorId || null;
    const typeRef = doc(treeRef, 'typeCounts', ornData.catalogId);
    const contribRef = targetUid ? doc(treeRef, 'contributions', targetUid) : null;
    const [typeSnap, contribSnap] = await Promise.all([
      tx.get(typeRef),
      contribRef ? tx.get(contribRef) : Promise.resolve(null),
    ]);

    tx.delete(ornRef);
    if (typeSnap.exists()) {
      tx.update(typeRef, {
        count: Math.max(0, (typeSnap.data().count || 1) - 1),
        updatedAt: serverTimestamp(),
      });
    }
    const prevActive = contribSnap?.exists() ? contribSnap.data().activeDecorationCount || 0 : 0;
    const nextActive = Math.max(0, prevActive - 1);
    if (contribRef && contribSnap?.exists() && prevActive > 0) {
      tx.update(contribRef, {
        activeDecorationCount: nextActive,
        updatedAt: serverTimestamp(),
      });
    }
    const nextActiveContributors =
      targetUid && prevActive === 1
        ? Math.max(0, (treeData.activeContributorCount || 0) - 1)
        : treeData.activeContributorCount || 0;

    tx.update(treeRef, {
      ornamentCount: Math.max(0, (treeData.ornamentCount || 1) - 1),
      activeContributorCount: nextActiveContributors,
      lastMutationOp: 'delete',
      lastMutationOrnamentId: ornamentId,
      lastMutationUid: targetUid,
      updatedAt: serverTimestamp(),
    });
  });
}

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await seedPrivateSharedTree('tree-1', 'owner-a');
});

after(async () => {
  await testEnv.cleanup();
});

describe('Phase 6.3 Spark Security Rules (16 Scenarios)', () => {

  it('1. Authenticated member can create a valid contribution', async () => {
    const dbA = authedDb('owner-a', 'a@example.com');
    await assertSucceeds(performSparkContribution(dbA, 'tree-1', 'owner-a'));
  });

  it('2. Participant can add multiple decorations while editing, then Finish Decoration locks permanently (one-way)', async () => {
    const dbA = authedDb('owner-a', 'a@example.com');
    await assertSucceeds(performSparkContribution(dbA, 'tree-1', 'owner-a', 'classic-bauble', 'orn-a1'));
    await assertSucceeds(performSparkContribution(dbA, 'tree-1', 'owner-a', 'champagne-bauble', 'orn-a2'));

    // Explicit Finish Decoration (one-way transition to completed)
    await assertSucceeds(
      updateDoc(doc(dbA, 'trees', 'tree-1', 'contributions', 'owner-a'), {
        status: 'completed',
        completedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Cannot revert completed back to editing
    await assertFails(
      updateDoc(doc(dbA, 'trees', 'tree-1', 'contributions', 'owner-a'), {
        status: 'editing',
        updatedAt: serverTimestamp(),
      })
    );

    // Cannot add, update, or delete ornaments after completion (even via direct writes)
    await assertFails(performSparkContribution(dbA, 'tree-1', 'owner-a', 'golden-bell', 'orn-a3'));
    await assertFails(
      updateDoc(doc(dbA, 'trees', 'tree-1', 'ornaments', 'orn-a1'), { color: '#00FF00' })
    );
    await assertFails(deleteDoc(doc(dbA, 'trees', 'tree-1', 'ornaments', 'orn-a1')));
  });

  it('3. Deleting an ornament while editing restores catalog availability and allows replacing', async () => {
    const dbA = authedDb('owner-a', 'a@example.com');
    await assertSucceeds(performSparkContribution(dbA, 'tree-1', 'owner-a', 'classic-bauble', 'orn-a1'));

    await assertSucceeds(performSparkDelete(dbA, 'tree-1', 'orn-a1'));

    // Restored catalog slot allows adding the same type again while still editing
    await assertSucceeds(performSparkContribution(dbA, 'tree-1', 'owner-a', 'classic-bauble', 'orn-a2'));
  });

  it('4. Sixth active ornament of the same catalog type is rejected', async () => {
    const users = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'];
    for (const u of users) {
      await addMemberWithRulesDisabled('tree-1', u, u);
    }
    for (let i = 0; i < 5; i += 1) {
      const db = authedDb(users[i], `${users[i]}@example.com`);
      await assertSucceeds(performSparkContribution(db, 'tree-1', users[i], 'classic-bauble'));
    }
    const db6 = authedDb(users[5], `${users[5]}@example.com`);
    await assertFails(performSparkContribution(db6, 'tree-1', users[5], 'classic-bauble'));
  });

  it('5. Concurrent contribution requests cannot exceed the per-type limit', async () => {
    const users = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'];
    for (const u of users) {
      await addMemberWithRulesDisabled('tree-1', u, u);
    }
    const results = await Promise.allSettled(
      users.map((u) =>
        performSparkContribution(authedDb(u, `${u}@example.com`), 'tree-1', u, 'classic-bauble')
      )
    );
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    assert.equal(fulfilled.length <= 5, true);
  });

  it('6. Unauthenticated users cannot contribute', async () => {
    const guestDb = unauthedDb();
    await assertFails(
      setDoc(doc(guestDb, 'trees', 'tree-1', 'ornaments', 'orn-guest'), {
        contributorId: 'guest',
        contributionId: 'guest',
        catalogId: 'classic-bauble',
      })
    );
  });

  it('7. Non-members cannot read private trees', async () => {
    const strangerDb = authedDb('stranger', 'stranger@example.com');
    await assertFails(getDoc(doc(strangerDb, 'trees', 'tree-1')));
  });

  it('8. Unauthorized users cannot add themselves to private trees', async () => {
    const strangerDb = authedDb('stranger', 'stranger@example.com');
    await assertFails(
      updateDoc(doc(strangerDb, 'trees', 'tree-1'), {
        memberIds: arrayUnion('stranger'),
      })
    );
  });

  it('9. Valid invite can be accepted atomically', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'invitations', 'inv-valid'), {
        treeId: 'tree-1',
        inviterId: 'owner-a',
        inviteeEmail: 'friend@example.com',
        status: 'pending',
        expiresAt: Timestamp.fromMillis(Date.now() + 3600 * 1000),
      });
    });

    const friendDb = authedDb('friend-b', 'friend@example.com');
    const batch = writeBatch(friendDb);
    batch.update(doc(friendDb, 'trees', 'tree-1'), {
      memberIds: arrayUnion('friend-b'),
      lastJoinProof: { type: 'invite', id: 'inv-valid' },
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(friendDb, 'invitations', 'inv-valid'), {
      status: 'accepted',
      acceptedBy: 'friend-b',
      acceptedAt: serverTimestamp(),
    });
    batch.set(doc(friendDb, 'trees', 'tree-1', 'members', 'friend-b'), {
      uid: 'friend-b',
      id: 'friend-b',
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    await assertSucceeds(batch.commit());
  });

  it('10. Expired invite is rejected', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'invitations', 'inv-exp'), {
        treeId: 'tree-1',
        inviterId: 'owner-a',
        inviteeEmail: 'friend@example.com',
        status: 'pending',
        expiresAt: Timestamp.fromMillis(Date.now() - 60 * 1000),
      });
    });

    const friendDb = authedDb('friend-b', 'friend@example.com');
    const batch = writeBatch(friendDb);
    batch.update(doc(friendDb, 'trees', 'tree-1'), {
      memberIds: arrayUnion('friend-b'),
      lastJoinProof: { type: 'invite', id: 'inv-exp' },
    });
    batch.update(doc(friendDb, 'invitations', 'inv-exp'), {
      status: 'accepted',
      acceptedBy: 'friend-b',
    });
    batch.set(doc(friendDb, 'trees', 'tree-1', 'members', 'friend-b'), {
      uid: 'friend-b',
      role: 'member',
    });
    await assertFails(batch.commit());
  });

  it('11. Email-specific invitation rejects the wrong account', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'invitations', 'inv-email'), {
        treeId: 'tree-1',
        inviterId: 'owner-a',
        inviteeEmail: 'intended@example.com',
        status: 'pending',
        expiresAt: Timestamp.fromMillis(Date.now() + 3600 * 1000),
      });
    });

    const wrongDb = authedDb('wrong-user', 'wrong@example.com');
    const batch = writeBatch(wrongDb);
    batch.update(doc(wrongDb, 'trees', 'tree-1'), {
      memberIds: arrayUnion('wrong-user'),
      lastJoinProof: { type: 'invite', id: 'inv-email' },
    });
    batch.update(doc(wrongDb, 'invitations', 'inv-email'), {
      status: 'accepted',
      acceptedBy: 'wrong-user',
    });
    batch.set(doc(wrongDb, 'trees', 'tree-1', 'members', 'wrong-user'), {
      uid: 'wrong-user',
      role: 'member',
    });
    await assertFails(batch.commit());
  });

  it('12. Non-owner cannot remove another member', async () => {
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'B');
    await addMemberWithRulesDisabled('tree-1', 'member-c', 'C');
    const dbB = authedDb('member-b', 'b@example.com');
    await assertFails(deleteDoc(doc(dbB, 'trees', 'tree-1', 'members', 'member-c')));
  });

  it('13. Member can leave their own tree', async () => {
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'B');
    const dbB = authedDb('member-b', 'b@example.com');
    await assertSucceeds(
      runTransaction(dbB, async (tx) => {
        const treeRef = doc(dbB, 'trees', 'tree-1');
        const memRef = doc(dbB, 'trees', 'tree-1', 'members', 'member-b');
        const snap = await tx.get(treeRef);
        tx.update(treeRef, {
          memberIds: snap.data().memberIds.filter((id) => id !== 'member-b'),
        });
        tx.delete(memRef);
      })
    );
  });

  it('14. Removed member loses private tree access', async () => {
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'B');
    const dbA = authedDb('owner-a', 'a@example.com');
    const dbB = authedDb('member-b', 'b@example.com');

    await assertSucceeds(
      runTransaction(dbA, async (tx) => {
        const treeRef = doc(dbA, 'trees', 'tree-1');
        const memRef = doc(dbA, 'trees', 'tree-1', 'members', 'member-b');
        const snap = await tx.get(treeRef);
        tx.update(treeRef, {
          memberIds: snap.data().memberIds.filter((id) => id !== 'member-b'),
        });
        tx.delete(memRef);
      })
    );

    await assertFails(getDoc(doc(dbB, 'trees', 'tree-1')));
  });

  it('15. Contribution history survives member removal', async () => {
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'B');
    const dbA = authedDb('owner-a', 'a@example.com');
    const dbB = authedDb('member-b', 'b@example.com');

    await assertSucceeds(performSparkContribution(dbB, 'tree-1', 'member-b'));

    await assertSucceeds(
      runTransaction(dbA, async (tx) => {
        const treeRef = doc(dbA, 'trees', 'tree-1');
        const memRef = doc(dbA, 'trees', 'tree-1', 'members', 'member-b');
        const snap = await tx.get(treeRef);
        tx.update(treeRef, {
          memberIds: snap.data().memberIds.filter((id) => id !== 'member-b'),
        });
        tx.delete(memRef);
      })
    );

    const contribSnap = await getDoc(doc(dbA, 'trees', 'tree-1', 'contributions', 'member-b'));
    assert.equal(contribSnap.exists(), true);
  });

  it('16. Wishes remain private and preserve December 25 reveal rules', async () => {
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'B');
    const dbB = authedDb('member-b', 'b@example.com');
    const strangerDb = authedDb('stranger', 'stranger@example.com');

    await assertSucceeds(
      setDoc(doc(dbB, 'trees', 'tree-1', 'wishes', 'wish-1'), {
        treeId: 'tree-1',
        senderId: 'member-b',
        message: 'Merry Christmas to everyone!',
        revealAt: TEST_REVEAL_AT,
        unlockAt: TEST_REVEAL_AT,
        createdAt: serverTimestamp(),
      })
    );

    // Non-member cannot read wish
    await assertFails(getDoc(doc(strangerDb, 'trees', 'tree-1', 'wishes', 'wish-1')));
    // Sender cannot tamper with revealAt
    await assertFails(
      updateDoc(doc(dbB, 'trees', 'tree-1', 'wishes', 'wish-1'), {
        revealAt: '2026-01-01T00:00:00',
      })
    );

    const previousCampaign = Timestamp.fromDate(
      new Date(Date.UTC(TEST_REVEAL_AT.toDate().getUTCFullYear() - 1, 11, 25))
    );
    await assertFails(
      setDoc(doc(dbB, 'trees', 'tree-1', 'wishes', 'wish-past-campaign'), {
        treeId: 'tree-1',
        senderId: 'member-b',
        message: 'This cannot be born already unlocked.',
        revealAt: previousCampaign,
        unlockAt: previousCampaign,
        createdAt: serverTimestamp(),
      })
    );

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'trees', 'tree-1', 'wishes', 'wish-legacy-2026'), {
        treeId: 'tree-1',
        senderId: 'member-b',
        message: 'This existing wish keeps its original reveal date.',
        revealAt: '2026-12-25T00:00:00',
        unlockAt: '2026-12-25T00:00:00',
        createdAt: Timestamp.fromDate(new Date('2026-12-01T00:00:00.000Z')),
      });
    });
    await assertSucceeds(getDoc(doc(dbB, 'trees', 'tree-1', 'wishes', 'wish-legacy-2026')));
    const dbOwner = authedDb('owner-a', 'a@example.com');
    const ownerWishRead = getDoc(doc(dbOwner, 'trees', 'tree-1', 'wishes', 'wish-legacy-2026'));
    if (Date.now() < Date.parse('2026-12-25T00:00:00.000Z')) {
      await assertFails(ownerWishRead);
    } else {
      await assertSucceeds(ownerWishRead);
    }
  });

  it('17. Lights singleton allows 1 contribution and rejects a 2nd Lights contribution', async () => {
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'B');
    const dbA = authedDb('owner-a', 'a@example.com');
    const dbB = authedDb('member-b', 'b@example.com');

    await assertSucceeds(performSparkContribution(dbA, 'tree-1', 'owner-a', 'lights'));
    await assertFails(performSparkContribution(dbB, 'tree-1', 'member-b', 'lights'));
  });

  it('18. Topper singleton allows 1 contribution and rejects a 2nd Topper contribution', async () => {
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'B');
    const dbA = authedDb('owner-a', 'a@example.com');
    const dbB = authedDb('member-b', 'b@example.com');

    await assertSucceeds(performSparkContribution(dbA, 'tree-1', 'owner-a', 'topper'));
    await assertFails(performSparkContribution(dbB, 'tree-1', 'member-b', 'topper'));
  });

  it('19. Owner cannot directly overwrite shared lighting/topper without typeCounts or bypass completed lock', async () => {
    const dbA = authedDb('owner-a', 'a@example.com');
    await assertSucceeds(performSparkContribution(dbA, 'tree-1', 'owner-a', 'classic-bauble', 'orn-a1'));
    await assertFails(
      updateDoc(doc(dbA, 'trees', 'tree-1'), {
        lighting: { enabled: true, style: 'warm-white' },
      })
    );
    await assertSucceeds(performSparkContribution(dbA, 'tree-1', 'owner-a', 'lights', 'orn-a-lights'));
    await assertSucceeds(
      updateDoc(doc(dbA, 'trees', 'tree-1', 'contributions', 'owner-a'), {
        status: 'completed',
        completedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(performSparkContribution(dbA, 'tree-1', 'owner-a', 'topper', 'orn-a-topper'));
  });

  it('20. Gift catalog items enforce 5-per-item independently', async () => {
    const giftMembers = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'];
    for (const m of giftMembers) {
      await addMemberWithRulesDisabled('tree-1', m, m);
    }
    for (let i = 0; i < 5; i += 1) {
      const db = authedDb(giftMembers[i], `${giftMembers[i]}@example.com`);
      await assertSucceeds(performSparkContribution(db, 'tree-1', giftMembers[i], 'crimson-gift'));
    }
    const db6 = authedDb('m6', 'm6@example.com');
    await assertFails(performSparkContribution(db6, 'tree-1', 'm6', 'crimson-gift'));
    await assertSucceeds(performSparkContribution(db6, 'tree-1', 'm6', 'emerald-gift'));
  });

  it('21. Direct ornament creation without incrementing typeCounts is rejected', async () => {
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'B');
    const dbA = authedDb('owner-a', 'a@example.com');
    const dbB = authedDb('member-b', 'b@example.com');

    await assertSucceeds(performSparkContribution(dbA, 'tree-1', 'owner-a', 'lights'));

    // Member B attempts to skip updating typeCounts/lights while creating contributions/member-b + ornament
    await assertFails(
      runTransaction(dbB, async (tx) => {
        const treeRef = doc(dbB, 'trees', 'tree-1');
        const contribRef = doc(treeRef, 'contributions', 'member-b');
        const ornamentRef = doc(treeRef, 'ornaments', 'orn-bypass');
        const treeSnap = await tx.get(treeRef);
        const treeData = treeSnap.data();

        tx.set(contribRef, {
          contributionId: 'member-b',
          participantId: 'member-b',
          treeId: 'tree-1',
          ornamentId: 'orn-bypass',
          catalogId: 'lights',
          status: 'active',
          createdAt: serverTimestamp(),
        });
        tx.set(ornamentRef, {
          id: 'orn-bypass',
          contributorId: 'member-b',
          contributionId: 'member-b',
          catalogId: 'lights',
          treeId: 'tree-1',
        });
        tx.update(treeRef, {
          usedContributionUserIds: [...treeData.usedContributionUserIds, 'member-b'],
          contributorIds: [...treeData.contributorIds, 'member-b'],
          ornamentCount: (treeData.ornamentCount || 0) + 1,
          updatedAt: serverTimestamp(),
        });
      })
    );
  });

  it('22. Legacy active Lights/Topper without contributorId cannot be overwritten', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'trees', 'tree-1'), {
        lighting: { enabled: true, style: 'warm-white' },
        topper: { type: 'golden-star', color: '#FACC15' },
      });
    });
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'B');
    const dbB = authedDb('member-b', 'b@example.com');

    await assertFails(performSparkContribution(dbB, 'tree-1', 'member-b', 'lights'));
    await assertFails(performSparkContribution(dbB, 'tree-1', 'member-b', 'topper'));
  });

  it('23. Legacy ornament deletion enforces ownership and rejects unrelated members', async () => {
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'B');
    await addMemberWithRulesDisabled('tree-1', 'member-c', 'C');
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'trees', 'tree-1', 'ornaments', 'legacy-orn-b'), {
        id: 'legacy-orn-b',
        contributorId: 'member-b',
        catalogId: 'classic-bauble',
        treeId: 'tree-1',
      });
    });

    const dbC = authedDb('member-c', 'c@example.com');
    const dbB = authedDb('member-b', 'b@example.com');
    await assertFails(deleteDoc(doc(dbC, 'trees', 'tree-1', 'ornaments', 'legacy-orn-b')));
    await assertSucceeds(deleteDoc(doc(dbB, 'trees', 'tree-1', 'ornaments', 'legacy-orn-b')));
  });

  it('24. Owner can seed initial copied decorations on shared tree creation without consuming contribution slots', async () => {
    const dbOwner = authedDb('owner-1', 'owner1@example.com');
    const batch = writeBatch(dbOwner);
    const treeRef = doc(dbOwner, 'trees', 'shared-copied-tree');
    batch.set(treeRef, {
      ownerId: 'owner-1',
      ownerName: 'Owner',
      isShared: true,
      visibility: 'private',
      shareId: 'copied-tree-slug',
      memberIds: ['owner-1'],
      contributorIds: [],
      usedContributionUserIds: [],
      ornamentCount: 2,
      topper: { type: 'golden-star', color: '#FACC15', scale: 1 },
      lighting: { enabled: true, style: 'warm-white' },
    });
    batch.set(doc(dbOwner, 'trees', 'shared-copied-tree', 'members', 'owner-1'), {
      uid: 'owner-1',
      id: 'owner-1',
      name: 'Owner',
      role: 'owner',
    });
    batch.set(doc(dbOwner, 'shareLinks', 'copied-tree-slug'), {
      shareId: 'copied-tree-slug',
      treeId: 'shared-copied-tree',
      ownerId: 'owner-1',
      active: true,
    });
    batch.set(doc(dbOwner, 'trees', 'shared-copied-tree', 'typeCounts', 'classic-bauble'), {
      catalogId: 'classic-bauble',
      count: 2,
    });
    batch.set(doc(dbOwner, 'trees', 'shared-copied-tree', 'ornaments', 'init-1'), {
      id: 'init-1',
      treeId: 'shared-copied-tree',
      catalogId: 'classic-bauble',
      isInitialDecoration: true,
      contributorId: null,
      contributionId: null,
    });
    batch.set(doc(dbOwner, 'trees', 'shared-copied-tree', 'ornaments', 'init-2'), {
      id: 'init-2',
      treeId: 'shared-copied-tree',
      catalogId: 'classic-bauble',
      isInitialDecoration: true,
      contributorId: null,
      contributionId: null,
    });
    await assertSucceeds(batch.commit());

    // Owner and friend can decorate independently within remaining catalog limits while editing
    await assertSucceeds(performSparkContribution(dbOwner, 'shared-copied-tree', 'owner-1', 'classic-bauble', 'orn-o1'));
    await assertSucceeds(performSparkContribution(dbOwner, 'shared-copied-tree', 'owner-1', 'golden-bell', 'orn-o2'));

    // Friend joins and can add non-singleton items; initial topper/lights remain protected
    await addMemberWithRulesDisabled('shared-copied-tree', 'friend-2', 'Friend');
    const dbFriend = authedDb('friend-2', 'friend2@example.com');
    await assertFails(performSparkContribution(dbFriend, 'shared-copied-tree', 'friend-2', 'topper', 'orn-f-top'));
    await assertSucceeds(performSparkContribution(dbFriend, 'shared-copied-tree', 'friend-2', 'golden-bell', 'orn-f1'));
  });

  it('25. Initial decoration creation rule cannot be used after tree creation', async () => {
    const dbOwner = authedDb('owner-1', 'owner1@example.com');
    await assertFails(
      setDoc(doc(dbOwner, 'trees', 'tree-1', 'ornaments', 'post-create-init'), {
        id: 'post-create-init',
        treeId: 'tree-1',
        catalogId: 'classic-bauble',
        isInitialDecoration: true,
        contributorId: null,
        contributionId: null,
      })
    );
  });

  it('26. Unrelated verified user cannot create a forged invitation for another private tree', async () => {
    const strangerDb = authedDb('stranger-1', 'stranger@example.com');
    await assertFails(
      setDoc(doc(strangerDb, 'invitations', 'forged-inv-1'), {
        treeId: 'tree-1',
        inviterId: 'stranger-1',
        inviteeEmail: 'stranger@example.com',
        token: 'tok-forged-1234567890',
        status: 'pending',
        expiresAt: Timestamp.fromMillis(Date.now() + 3600 * 1000),
        createdAt: serverTimestamp(),
      })
    );

    // Even a regular member cannot forge an invitation if only owner is authorized
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'Member B');
    const memberDb = authedDb('member-b', 'b@example.com');
    await assertFails(
      setDoc(doc(memberDb, 'invitations', 'member-inv-1'), {
        treeId: 'tree-1',
        inviterId: 'member-b',
        inviteeEmail: 'other@example.com',
        token: 'tok-member-1234567890',
        status: 'pending',
        expiresAt: Timestamp.fromMillis(Date.now() + 3600 * 1000),
        createdAt: serverTimestamp(),
      })
    );
  });

  it('27. Authorized owner can create a valid invitation and unrelated user cannot revoke or accept it', async () => {
    const dbOwner = authedDb('owner-a', 'a@example.com');
    await assertSucceeds(
      setDoc(doc(dbOwner, 'invitations', 'owner-inv-1'), {
        treeId: 'tree-1',
        inviterId: 'owner-a',
        inviteeEmail: 'friend@example.com',
        token: 'tok-owner-1234567890',
        status: 'pending',
        expiresAt: Timestamp.fromMillis(Date.now() + 3600 * 1000),
        createdAt: serverTimestamp(),
      })
    );

    const wrongDb = authedDb('wrong-user', 'wrong@example.com');
    await assertFails(
      updateDoc(doc(wrongDb, 'invitations', 'owner-inv-1'), {
        status: 'revoked',
      })
    );
    await assertFails(
      updateDoc(doc(wrongDb, 'invitations', 'owner-inv-1'), {
        status: 'declined',
      })
    );
  });

  it('28. Share link join, revocation, rotation, and non-owner protection', async () => {
    const dbOwner = authedDb('owner-a', 'a@example.com');
    const dbFriend1 = authedDb('friend-1', 'f1@example.com');
    const dbFriend2 = authedDb('friend-2', 'f2@example.com');

    // Active share link allows joining
    const join1 = writeBatch(dbFriend1);
    join1.update(doc(dbFriend1, 'trees', 'tree-1'), {
      memberIds: arrayUnion('friend-1'),
      lastJoinProof: { type: 'shareLink', id: 'tree-1-share' },
      updatedAt: serverTimestamp(),
    });
    join1.set(doc(dbFriend1, 'trees', 'tree-1', 'members', 'friend-1'), {
      uid: 'friend-1',
      id: 'friend-1',
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    await assertSucceeds(join1.commit());

    // Non-owner member cannot revoke or rotate the share link
    await assertFails(
      updateDoc(doc(dbFriend1, 'shareLinks', 'tree-1-share'), {
        active: false,
      })
    );

    // Owner revokes current share link
    const revokeBatch = writeBatch(dbOwner);
    revokeBatch.update(doc(dbOwner, 'trees', 'tree-1'), {
      shareLinkEnabled: false,
      updatedAt: serverTimestamp(),
    });
    revokeBatch.update(doc(dbOwner, 'shareLinks', 'tree-1-share'), {
      active: false,
      revokedAt: serverTimestamp(),
    });
    await assertSucceeds(revokeBatch.commit());

    // Revoked share link fails
    const joinRevoked = writeBatch(dbFriend2);
    joinRevoked.update(doc(dbFriend2, 'trees', 'tree-1'), {
      memberIds: arrayUnion('friend-2'),
      lastJoinProof: { type: 'shareLink', id: 'tree-1-share' },
      updatedAt: serverTimestamp(),
    });
    joinRevoked.set(doc(dbFriend2, 'trees', 'tree-1', 'members', 'friend-2'), {
      uid: 'friend-2',
      id: 'friend-2',
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    await assertFails(joinRevoked.commit());

    // Owner rotates to a new share link
    const rotateBatch = writeBatch(dbOwner);
    rotateBatch.set(doc(dbOwner, 'shareLinks', 'tree-1-share-v2'), {
      token: 'tree-1-share-v2',
      shareId: 'tree-1-share-v2',
      treeId: 'tree-1',
      ownerId: 'owner-a',
      active: true,
      createdAt: serverTimestamp(),
    });
    rotateBatch.update(doc(dbOwner, 'trees', 'tree-1'), {
      shareId: 'tree-1-share-v2',
      shareLinkEnabled: true,
      updatedAt: serverTimestamp(),
    });
    await assertSucceeds(rotateBatch.commit());

    // Old share link still fails; new link succeeds
    const joinOldAfterRotate = writeBatch(dbFriend2);
    joinOldAfterRotate.update(doc(dbFriend2, 'trees', 'tree-1'), {
      memberIds: arrayUnion('friend-2'),
      lastJoinProof: { type: 'shareLink', id: 'tree-1-share' },
      updatedAt: serverTimestamp(),
    });
    joinOldAfterRotate.set(doc(dbFriend2, 'trees', 'tree-1', 'members', 'friend-2'), {
      uid: 'friend-2',
      id: 'friend-2',
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    await assertFails(joinOldAfterRotate.commit());
    const joinV2 = writeBatch(dbFriend2);
    joinV2.update(doc(dbFriend2, 'trees', 'tree-1'), {
      memberIds: arrayUnion('friend-2'),
      lastJoinProof: { type: 'shareLink', id: 'tree-1-share-v2' },
      updatedAt: serverTimestamp(),
    });
    joinV2.set(doc(dbFriend2, 'trees', 'tree-1', 'members', 'friend-2'), {
      uid: 'friend-2',
      id: 'friend-2',
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    await assertSucceeds(joinV2.commit());
  });

  it('29. Ornament updates require active membership & immutable ownership; owner can clean up legacy ornaments', async () => {
    const dbOwner = authedDb('owner-a', 'a@example.com');
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'B');
    const dbB = authedDb('member-b', 'b@example.com');
    const dbStranger = authedDb('stranger', 'stranger@example.com');

    await assertSucceeds(performSparkContribution(dbB, 'tree-1', 'member-b', 'classic-bauble', 'orn-member-b'));

    // Active member can update own ornament
    await assertSucceeds(
      updateDoc(doc(dbB, 'trees', 'tree-1', 'ornaments', 'orn-member-b'), {
        color: '#FFD700',
      })
    );
    // Cannot change contributorId
    await assertFails(
      updateDoc(doc(dbB, 'trees', 'tree-1', 'ornaments', 'orn-member-b'), {
        contributorId: 'owner-a',
      })
    );
    // Unrelated user cannot update
    await assertFails(
      updateDoc(doc(dbStranger, 'trees', 'tree-1', 'ornaments', 'orn-member-b'), {
        color: '#000000',
      })
    );

    // Remove member-b -> removed member can no longer update their ornament
    const removeBatch = writeBatch(dbOwner);
    removeBatch.update(doc(dbOwner, 'trees', 'tree-1'), {
      memberIds: ['owner-a'],
      updatedAt: serverTimestamp(),
    });
    removeBatch.delete(doc(dbOwner, 'trees', 'tree-1', 'members', 'member-b'));
    await assertSucceeds(removeBatch.commit());

    await assertFails(
      updateDoc(doc(dbB, 'trees', 'tree-1', 'ornaments', 'orn-member-b'), {
        color: '#FFFFFF',
      })
    );

    // Owner uses their own contribution slot, then cleans up a legacy ornament without contributorId
    await assertSucceeds(performSparkContribution(dbOwner, 'tree-1', 'owner-a', 'golden-bell'));
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'trees', 'tree-1', 'ornaments', 'legacy-unowned'), {
        id: 'legacy-unowned',
        treeId: 'tree-1',
        catalogId: 'classic-bauble',
      });
    });

    const cleanupBatch = writeBatch(dbOwner);
    cleanupBatch.delete(doc(dbOwner, 'trees', 'tree-1', 'ornaments', 'legacy-unowned'));
    cleanupBatch.update(doc(dbOwner, 'trees', 'tree-1'), {
      usedContributionUserIds: ['member-b', 'owner-a'],
      contributorIds: ['member-b', 'owner-a'],
      ornamentCount: 1,
      activeContributorCount: 2,
      lastMutationOp: 'delete',
      lastMutationOrnamentId: 'legacy-unowned',
      lastMutationUid: null,
      updatedAt: serverTimestamp(),
    });
    await assertSucceeds(cleanupBatch.commit());
  });

  it('30. Wishes updates and deletion require active membership & protect immutable fields', async () => {
    const dbOwner = authedDb('owner-a', 'a@example.com');
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'B');
    const dbB = authedDb('member-b', 'b@example.com');
    const dbStranger = authedDb('stranger', 'stranger@example.com');

    await assertSucceeds(
      setDoc(doc(dbB, 'trees', 'tree-1', 'wishes', 'wish-b'), {
        senderId: 'member-b',
        treeId: 'tree-1',
        message: 'Merry Christmas to everyone!',
        revealAt: TEST_REVEAL_AT,
        unlockAt: TEST_REVEAL_AT,
        status: 'locked',
      })
    );

    // Active sender can edit message
    await assertSucceeds(
      updateDoc(doc(dbB, 'trees', 'tree-1', 'wishes', 'wish-b'), {
        message: 'Happy Holidays and Merry Christmas!',
      })
    );
    // Cannot change senderId or status
    await assertFails(
      updateDoc(doc(dbB, 'trees', 'tree-1', 'wishes', 'wish-b'), {
        senderId: 'owner-a',
      })
    );
    await assertFails(
      updateDoc(doc(dbB, 'trees', 'tree-1', 'wishes', 'wish-b'), {
        status: 'unlocked',
      })
    );
    // Unrelated user cannot edit or delete
    await assertFails(
      updateDoc(doc(dbStranger, 'trees', 'tree-1', 'wishes', 'wish-b'), {
        message: 'Tampered wish!',
      })
    );
    await assertFails(deleteDoc(doc(dbStranger, 'trees', 'tree-1', 'wishes', 'wish-b')));

    // Remove member-b -> removed member cannot edit or delete their old wish
    const removeBatch = writeBatch(dbOwner);
    removeBatch.update(doc(dbOwner, 'trees', 'tree-1'), {
      memberIds: ['owner-a'],
      updatedAt: serverTimestamp(),
    });
    removeBatch.delete(doc(dbOwner, 'trees', 'tree-1', 'members', 'member-b'));
    await assertSucceeds(removeBatch.commit());

    await assertFails(
      updateDoc(doc(dbB, 'trees', 'tree-1', 'wishes', 'wish-b'), {
        message: 'Should fail after removal',
      })
    );
    await assertFails(deleteDoc(doc(dbB, 'trees', 'tree-1', 'wishes', 'wish-b')));

    // Owner can moderate/delete wish
    await assertSucceeds(deleteDoc(doc(dbOwner, 'trees', 'tree-1', 'wishes', 'wish-b')));
  });

  it('31. Invitation queries scoped by inviterId/inviteeEmail and shareLinks get succeed; unscoped queries fail', async () => {
    const dbOwner = authedDb('owner-a', 'a@example.com');
    const dbFriend = authedDb('friend-b', 'friend@example.com');
    const dbStranger = authedDb('stranger', 'stranger@example.com');

    await assertSucceeds(
      setDoc(doc(dbOwner, 'invitations', 'inv-query-1'), {
        treeId: 'tree-1',
        inviterId: 'owner-a',
        inviteeEmail: 'friend@example.com',
        token: 'tok-query-1234567890',
        status: 'pending',
        expiresAt: Timestamp.fromMillis(Date.now() + 3600 * 1000),
        createdAt: serverTimestamp(),
      })
    );

    // Owner scoped query succeeds
    const ownerSnap = await assertSucceeds(
      getDocs(query(collection(dbOwner, 'invitations'), where('inviterId', '==', 'owner-a')))
    );
    assert.equal(ownerSnap.size, 1);

    // Invitee scoped query succeeds
    const friendSnap = await assertSucceeds(
      getDocs(
        query(
          collection(dbFriend, 'invitations'),
          where('inviteeEmail', '==', 'friend@example.com')
        )
      )
    );
    assert.equal(friendSnap.size, 1);

    // Unscoped treeId or token query is rejected by rules
    await assertFails(
      getDocs(query(collection(dbStranger, 'invitations'), where('treeId', '==', 'tree-1')))
    );
    await assertFails(
      getDocs(
        query(
          collection(dbStranger, 'invitations'),
          where('token', '==', 'tok-query-1234567890')
        )
      )
    );

    // shareLinks get succeeds for verified user, list is denied
    await assertSucceeds(getDoc(doc(dbFriend, 'shareLinks', 'tree-1-share')));
    await assertFails(getDocs(collection(dbFriend, 'shareLinks')));
  });

  it('32. Shared tree deletion via deleting flag cleans up all subcollections, shareLinks, and invitations while blocking non-owners', async () => {
    await seedPrivateSharedTree('tree-1', 'owner-a');
    await addMemberWithRulesDisabled('tree-1', 'friend-b', 'Friend B');
    const dbOwner = authedDb('owner-a', 'owner@example.com');
    const dbFriend = authedDb('friend-b', 'friend@example.com');

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const adminDb = ctx.firestore();
      await setDoc(doc(adminDb, 'trees', 'tree-1', 'ornaments', 'orn-friend'), {
        id: 'orn-friend',
        treeId: 'tree-1',
        catalogId: 'classic-bauble',
        contributorId: 'friend-b',
        contributionId: 'friend-b',
      });
      await setDoc(doc(adminDb, 'trees', 'tree-1', 'contributions', 'friend-b'), {
        contributionId: 'friend-b',
        participantId: 'friend-b',
        treeId: 'tree-1',
        ornamentId: 'orn-friend',
        catalogId: 'classic-bauble',
        status: 'active',
      });
      await setDoc(doc(adminDb, 'trees', 'tree-1', 'typeCounts', 'classic-bauble'), {
        catalogId: 'classic-bauble',
        count: 1,
      });
      await setDoc(doc(adminDb, 'trees', 'tree-1', 'wishes', 'wish-friend'), {
        senderId: 'friend-b',
        treeId: 'tree-1',
        message: 'Merry Christmas!',
        revealAt: TEST_REVEAL_AT,
        unlockAt: TEST_REVEAL_AT,
      });
      await setDoc(doc(adminDb, 'invitations', 'inv-del-1'), {
        treeId: 'tree-1',
        inviterId: 'owner-a',
        inviteeEmail: 'friend@example.com',
        status: 'accepted',
      });
    });

    // Non-owner cannot mark tree deleting or delete subcollections
    await assertFails(
      updateDoc(doc(dbFriend, 'trees', 'tree-1'), {
        deleting: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(deleteDoc(doc(dbFriend, 'trees', 'tree-1', 'contributions', 'friend-b')));

    // Owner marks deleting: true (one-way)
    await assertSucceeds(
      updateDoc(doc(dbOwner, 'trees', 'tree-1'), {
        deleting: true,
        updatedAt: serverTimestamp(),
      })
    );

    // Owner cannot revert deleting back to false
    await assertFails(
      updateDoc(doc(dbOwner, 'trees', 'tree-1'), {
        deleting: false,
        updatedAt: serverTimestamp(),
      })
    );

    // Friends cannot create new wishes while tree is deleting
    await assertFails(
      setDoc(doc(dbFriend, 'trees', 'tree-1', 'wishes', 'wish-new'), {
        senderId: 'friend-b',
        treeId: 'tree-1',
        message: 'Should fail while deleting',
        revealAt: TEST_REVEAL_AT,
        unlockAt: TEST_REVEAL_AT,
      })
    );

    // Owner deletes all subcollections, shareLink, invitation, and finally tree doc
    await assertSucceeds(deleteDoc(doc(dbOwner, 'trees', 'tree-1', 'ornaments', 'orn-friend')));
    await assertSucceeds(deleteDoc(doc(dbOwner, 'trees', 'tree-1', 'members', 'owner-a')));
    await assertSucceeds(deleteDoc(doc(dbOwner, 'trees', 'tree-1', 'members', 'friend-b')));
    await assertSucceeds(deleteDoc(doc(dbOwner, 'trees', 'tree-1', 'wishes', 'wish-friend')));
    await assertSucceeds(deleteDoc(doc(dbOwner, 'trees', 'tree-1', 'contributions', 'friend-b')));
    await assertSucceeds(deleteDoc(doc(dbOwner, 'trees', 'tree-1', 'typeCounts', 'classic-bauble')));
    await assertSucceeds(deleteDoc(doc(dbOwner, 'invitations', 'inv-del-1')));
    await assertSucceeds(deleteDoc(doc(dbOwner, 'shareLinks', 'tree-1-share')));
    await assertSucceeds(deleteDoc(doc(dbOwner, 'trees', 'tree-1')));
  });

  it('33. Removed member loses all write/delete/private-read permissions while contribution history stays intact', async () => {
    await seedPrivateSharedTree('tree-1', 'owner-a');
    await addMemberWithRulesDisabled('tree-1', 'friend-b', 'Friend B');
    const dbOwner = authedDb('owner-a', 'owner@example.com');
    const dbFriend = authedDb('friend-b', 'friend@example.com');

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const adminDb = ctx.firestore();
      await updateDoc(doc(adminDb, 'trees', 'tree-1'), {
        contributorIds: ['friend-b'],
        usedContributionUserIds: ['friend-b'],
        ornamentCount: 1,
      });
      await setDoc(doc(adminDb, 'trees', 'tree-1', 'ornaments', 'orn-b'), {
        id: 'orn-b',
        treeId: 'tree-1',
        catalogId: 'classic-bauble',
        contributorId: 'friend-b',
        contributionId: 'friend-b',
      });
      await setDoc(doc(adminDb, 'trees', 'tree-1', 'contributions', 'friend-b'), {
        contributionId: 'friend-b',
        participantId: 'friend-b',
        treeId: 'tree-1',
        ornamentId: 'orn-b',
        catalogId: 'classic-bauble',
        status: 'active',
      });
      await setDoc(doc(adminDb, 'trees', 'tree-1', 'wishes', 'wish-b'), {
        senderId: 'friend-b',
        treeId: 'tree-1',
        message: 'My wish before removal',
        revealAt: TEST_REVEAL_AT,
        unlockAt: TEST_REVEAL_AT,
      });
    });

    // Owner removes friend-b in a batch (memberIds + members/friend-b), leaving usedContributionUserIds intact
    const removeBatch = writeBatch(dbOwner);
    removeBatch.update(doc(dbOwner, 'trees', 'tree-1'), {
      memberIds: ['owner-a'],
      updatedAt: serverTimestamp(),
    });
    removeBatch.delete(doc(dbOwner, 'trees', 'tree-1', 'members', 'friend-b'));
    await assertSucceeds(removeBatch.commit());

    // Removed member cannot read private tree, update ornaments, delete their ornament/contribution, or touch wishes
    await assertFails(getDoc(doc(dbFriend, 'trees', 'tree-1')));
    await assertFails(
      updateDoc(doc(dbFriend, 'trees', 'tree-1', 'ornaments', 'orn-b'), {
        color: '#00FF00',
      })
    );
    await assertFails(deleteDoc(doc(dbFriend, 'trees', 'tree-1', 'ornaments', 'orn-b')));
    await assertFails(
      updateDoc(doc(dbFriend, 'trees', 'tree-1', 'contributions', 'friend-b'), {
        status: 'completed',
        completedAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(dbFriend, 'trees', 'tree-1', 'wishes', 'wish-b')));
    await assertFails(deleteDoc(doc(dbFriend, 'trees', 'tree-1', 'wishes', 'wish-b')));

    // Contribution history remains recorded
    const treeSnap = await assertSucceeds(getDoc(doc(dbOwner, 'trees', 'tree-1')));
    assert.deepEqual(treeSnap.data().usedContributionUserIds, ['friend-b']);
  });

  it('34. Prevent duplicate joining: first join succeeds once, second join fails, two friends join independently, stranger blocked', async () => {
    const dbOwner = authedDb('owner-a', 'a@example.com');
    const dbFriendB = authedDb('friend-b', 'friendb@example.com');
    const dbFriendC = authedDb('friend-c', 'friendc@example.com');
    const dbStranger = authedDb('stranger', 'stranger@example.com');

    await assertSucceeds(
      setDoc(doc(dbOwner, 'invitations', 'inv-dup-b'), {
        treeId: 'tree-1',
        inviterId: 'owner-a',
        inviteeEmail: 'friendb@example.com',
        token: 'tok-dup-b-123456',
        status: 'pending',
        expiresAt: Timestamp.fromMillis(Date.now() + 3600 * 1000),
        createdAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(dbOwner, 'invitations', 'inv-dup-c'), {
        treeId: 'tree-1',
        inviterId: 'owner-a',
        inviteeEmail: 'friendc@example.com',
        token: 'tok-dup-c-123456',
        status: 'pending',
        expiresAt: Timestamp.fromMillis(Date.now() + 3600 * 1000),
        createdAt: serverTimestamp(),
      })
    );

    // First join by friend-b succeeds
    const joinB1 = writeBatch(dbFriendB);
    joinB1.update(doc(dbFriendB, 'trees', 'tree-1'), {
      memberIds: ['owner-a', 'friend-b'],
      lastJoinProof: { type: 'invite', id: 'inv-dup-b' },
      updatedAt: serverTimestamp(),
    });
    joinB1.update(doc(dbFriendB, 'invitations', 'inv-dup-b'), {
      status: 'accepted',
      acceptedBy: 'friend-b',
      acceptedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    joinB1.set(doc(dbFriendB, 'trees', 'tree-1', 'members', 'friend-b'), {
      uid: 'friend-b',
      id: 'friend-b',
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    await assertSucceeds(joinB1.commit());

    // Second join attempt by friend-b (via invite or shareLink) is rejected
    const joinB2 = writeBatch(dbFriendB);
    joinB2.update(doc(dbFriendB, 'trees', 'tree-1'), {
      memberIds: ['owner-a', 'friend-b'],
      lastJoinProof: { type: 'shareLink', id: 'tree-1-share' },
      updatedAt: serverTimestamp(),
    });
    joinB2.set(doc(dbFriendB, 'trees', 'tree-1', 'members', 'friend-b'), {
      uid: 'friend-b',
      id: 'friend-b',
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    await assertFails(joinB2.commit());

    // Second invited friend (friend-c) can join independently
    const joinC = writeBatch(dbFriendC);
    joinC.update(doc(dbFriendC, 'trees', 'tree-1'), {
      memberIds: ['owner-a', 'friend-b', 'friend-c'],
      lastJoinProof: { type: 'invite', id: 'inv-dup-c' },
      updatedAt: serverTimestamp(),
    });
    joinC.update(doc(dbFriendC, 'invitations', 'inv-dup-c'), {
      status: 'accepted',
      acceptedBy: 'friend-c',
      acceptedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    joinC.set(doc(dbFriendC, 'trees', 'tree-1', 'members', 'friend-c'), {
      uid: 'friend-c',
      id: 'friend-c',
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    await assertSucceeds(joinC.commit());

    // Unauthorized stranger cannot join private tree using friend-b's invite
    await assertFails(
      updateDoc(doc(dbStranger, 'trees', 'tree-1'), {
        memberIds: ['owner-a', 'friend-b', 'friend-c', 'stranger'],
        lastJoinProof: { type: 'invite', id: 'inv-dup-b' },
        updatedAt: serverTimestamp(),
      })
    );

    const finalSnap = await assertSucceeds(getDoc(doc(dbOwner, 'trees', 'tree-1')));
    assert.deepEqual(finalSnap.data().memberIds, ['owner-a', 'friend-b', 'friend-c']);
  });

  it('35. Joined friend can add Frosty Snowman, add another ornament, delete & replace, then lock; stranger blocked', async () => {
    const dbOwner = authedDb('owner-a', 'a@example.com');
    const dbFriend = authedDb('friend-b', 'friendb@example.com');
    const dbStranger = authedDb('stranger', 'stranger@example.com');

    await assertSucceeds(
      setDoc(doc(dbOwner, 'invitations', 'inv-flow-b'), {
        treeId: 'tree-1',
        inviterId: 'owner-a',
        inviteeEmail: 'friendb@example.com',
        token: 'tok-flow-b-123456',
        status: 'pending',
        expiresAt: Timestamp.fromMillis(Date.now() + 3600 * 1000),
        createdAt: serverTimestamp(),
      })
    );

    // 1. Friend joins once
    const joinBatch = writeBatch(dbFriend);
    joinBatch.update(doc(dbFriend, 'trees', 'tree-1'), {
      memberIds: ['owner-a', 'friend-b'],
      lastJoinProof: { type: 'invite', id: 'inv-flow-b' },
      updatedAt: serverTimestamp(),
    });
    joinBatch.update(doc(dbFriend, 'invitations', 'inv-flow-b'), {
      status: 'accepted',
      acceptedBy: 'friend-b',
      acceptedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    joinBatch.set(doc(dbFriend, 'trees', 'tree-1', 'members', 'friend-b'), {
      uid: 'friend-b',
      id: 'friend-b',
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    await assertSucceeds(joinBatch.commit());

    // 2. Friend adds Frosty Snowman and another decoration without re-joining
    await assertSucceeds(
      performSparkContribution(dbFriend, 'tree-1', 'friend-b', 'frosty-snowman', 'orn-f-snow')
    );
    await assertSucceeds(
      performSparkContribution(dbFriend, 'tree-1', 'friend-b', 'classic-bauble', 'orn-f-bauble')
    );

    // 3. Friend deletes Frosty Snowman and replaces it while editing
    await assertSucceeds(performSparkDelete(dbFriend, 'tree-1', 'orn-f-snow'));
    await assertSucceeds(
      performSparkContribution(dbFriend, 'tree-1', 'friend-b', 'frosty-snowman', 'orn-f-snow-2')
    );

    // 4. Friend finishes decoration and is locked
    await assertSucceeds(
      updateDoc(doc(dbFriend, 'trees', 'tree-1', 'contributions', 'friend-b'), {
        status: 'completed',
        completedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      performSparkContribution(dbFriend, 'tree-1', 'friend-b', 'golden-bell', 'orn-f-bell')
    );

    // 5. Uninvited stranger cannot decorate
    await assertFails(
      performSparkContribution(dbStranger, 'tree-1', 'stranger', 'classic-bauble', 'orn-s1')
    );
  });
});

describe('treePreviews/{treeId} security & atomic consistency', () => {
  async function writeAtomicPreview(db, treeId, ownerId, isShared, version, overrides = {}) {
    const batch = writeBatch(db);
    const treeRef = doc(db, 'trees', treeId);
    const previewRef = doc(db, 'treePreviews', treeId);
    batch.update(treeRef, {
      previewVersion: version,
      previewUpdatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(previewRef, {
      treeId,
      ownerId,
      isShared,
      imageBytes: Bytes.fromUint8Array(new Uint8Array([82, 73, 70, 70, 1, 2, 3, 4])),
      contentType: 'image/webp',
      width: 360,
      height: 420,
      previewVersion: version,
      captureSchemaVersion: 4,
      updatedAt: serverTimestamp(),
      ...overrides,
    });
    return batch.commit();
  }

  it('allows personal tree owner read/write/delete and denies strangers and unauthenticated users', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'trees', 'p-tree-1'), {
        ownerId: 'owner-a',
        isShared: false,
        visibility: 'private',
        memberIds: ['owner-a'],
        contributorIds: [],
        usedContributionUserIds: [],
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    });

    const dbOwner = authedDb('owner-a', 'owner@example.com', true);
    const dbStranger = authedDb('stranger', 'stranger@example.com', true);
    const dbAnon = unauthedDb();

    await assertSucceeds(writeAtomicPreview(dbOwner, 'p-tree-1', 'owner-a', false, 1));
    await assertSucceeds(getDoc(doc(dbOwner, 'treePreviews', 'p-tree-1')));
    await assertFails(getDoc(doc(dbStranger, 'treePreviews', 'p-tree-1')));
    await assertFails(getDoc(doc(dbAnon, 'treePreviews', 'p-tree-1')));
    await assertFails(getDocs(collection(dbOwner, 'treePreviews')));
    await assertFails(writeAtomicPreview(dbStranger, 'p-tree-1', 'owner-a', false, 2));
    await assertSucceeds(deleteDoc(doc(dbOwner, 'treePreviews', 'p-tree-1')));
  });

  it('enforces shared tree owner-only writes, member-only reads on private, and public revocation + member removal', async () => {
    await seedPrivateSharedTree('s-tree-1', 'owner-a');
    await addMemberWithRulesDisabled('s-tree-1', 'friend-b', 'Friend B');

    const dbOwner = authedDb('owner-a', 'owner@example.com', true);
    const dbFriend = authedDb('friend-b', 'friend@example.com', true);
    const dbStranger = authedDb('stranger', 'stranger@example.com', true);
    const dbAnon = unauthedDb();

    // Owner writes preview atomically
    await assertSucceeds(writeAtomicPreview(dbOwner, 's-tree-1', 'owner-a', true, 1));

    // Accepted member can read private preview, cannot overwrite or delete it
    await assertSucceeds(getDoc(doc(dbFriend, 'treePreviews', 's-tree-1')));
    await assertFails(writeAtomicPreview(dbFriend, 's-tree-1', 'owner-a', true, 2));
    await assertFails(deleteDoc(doc(dbFriend, 'treePreviews', 's-tree-1')));

    // Non-member and unauthenticated denied on private shared preview
    await assertFails(getDoc(doc(dbStranger, 'treePreviews', 's-tree-1')));
    await assertFails(getDoc(doc(dbAnon, 'treePreviews', 's-tree-1')));

    // Owner publishes tree -> unauthenticated & stranger can get (still cannot list)
    await assertSucceeds(
      updateDoc(doc(dbOwner, 'trees', 's-tree-1'), { visibility: 'public', updatedAt: serverTimestamp() })
    );
    await assertSucceeds(getDoc(doc(dbAnon, 'treePreviews', 's-tree-1')));
    await assertSucceeds(getDoc(doc(dbStranger, 'treePreviews', 's-tree-1')));
    await assertFails(getDocs(collection(dbAnon, 'treePreviews')));

    // Owner reverts to private -> unauthenticated & stranger immediately denied
    await assertSucceeds(
      updateDoc(doc(dbOwner, 'trees', 's-tree-1'), { visibility: 'private', updatedAt: serverTimestamp() })
    );
    await assertFails(getDoc(doc(dbAnon, 'treePreviews', 's-tree-1')));
    await assertFails(getDoc(doc(dbStranger, 'treePreviews', 's-tree-1')));

    // Owner removes friend-b -> friend-b immediately denied
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'trees', 's-tree-1'), { memberIds: ['owner-a'] });
    });
    await assertFails(getDoc(doc(dbFriend, 'treePreviews', 's-tree-1')));
  });

  it('rejects oversized images, invalid contentType, mismatched fields, and non-atomic version skew', async () => {
    await seedPrivateSharedTree('s-tree-2', 'owner-a');
    const dbOwner = authedDb('owner-a', 'owner@example.com', true);
    const dbUnverified = authedDb('owner-a', 'owner@example.com', false);

    // Unverified owner denied
    await assertFails(writeAtomicPreview(dbUnverified, 's-tree-2', 'owner-a', true, 1));

    // Oversized (> 153600 bytes) denied
    await assertFails(
      writeAtomicPreview(dbOwner, 's-tree-2', 'owner-a', true, 1, {
        imageBytes: Bytes.fromUint8Array(new Uint8Array(153601)),
      })
    );

    // Invalid contentType denied
    await assertFails(
      writeAtomicPreview(dbOwner, 's-tree-2', 'owner-a', true, 1, {
        contentType: 'image/png',
      })
    );

    // Extra / invalid field denied
    await assertFails(
      writeAtomicPreview(dbOwner, 's-tree-2', 'owner-a', true, 1, {
        extraField: 'not-allowed',
      })
    );

    // Ownership mismatch denied
    await assertFails(
      writeAtomicPreview(dbOwner, 's-tree-2', 'owner-a', true, 1, {
        ownerId: 'someone-else',
      })
    );

    // Non-atomic write (treePreviews without matching trees.previewVersion) denied
    await assertFails(
      setDoc(doc(dbOwner, 'treePreviews', 's-tree-2'), {
        treeId: 's-tree-2',
        ownerId: 'owner-a',
        isShared: true,
        imageBytes: Bytes.fromUint8Array(new Uint8Array([1, 2, 3])),
        contentType: 'image/webp',
        width: 360,
        height: 420,
        previewVersion: 99,
        captureSchemaVersion: 4,
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('allows verified owner to delete orphaned preview even when parent tree is missing, and denies strangers', async () => {
    await seedPrivateSharedTree('s-tree-orphan', 'owner-a');
    const dbOwner = authedDb('owner-a', 'owner@example.com', true);
    const dbStranger = authedDb('stranger', 'stranger@example.com', true);

    await assertSucceeds(writeAtomicPreview(dbOwner, 's-tree-orphan', 'owner-a', true, 1));

    // Simulate missing parent tree
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await deleteDoc(doc(ctx.firestore(), 'trees', 's-tree-orphan'));
    });

    await assertFails(deleteDoc(doc(dbStranger, 'treePreviews', 's-tree-orphan')));
    await assertSucceeds(deleteDoc(doc(dbOwner, 'treePreviews', 's-tree-orphan')));
  });
});

describe('wishDecorations/{wishId} safe keepsake metadata security', () => {
  async function seedSharedTreeWithMember(treeId = 'w-tree-1') {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'trees', treeId), {
        id: treeId,
        ownerId: 'owner-a',
        visibility: 'private',
        isShared: true,
        memberIds: ['owner-a', 'member-b'],
        contributorIds: [],
        usedContributionUserIds: [],
        previewVersion: 1,
      });
    });
  }

  function validDecPayload(treeId, wishId, senderId, overrides = {}) {
    return {
      wishId,
      treeId,
      senderId,
      senderLabel: 'Member B',
      isAnonymous: false,
      ornamentStyle: 'wish-keepsake',
      createdAt: serverTimestamp(),
      ...overrides,
    };
  }

  it('allows accepted members to read/create safe metadata, denies non-members/unauthenticated, and blocks message/unknown/spoofed fields', async () => {
    await seedSharedTreeWithMember('w-tree-1');
    const dbOwner = authedDb('owner-a', 'owner@example.com', true);
    const dbMember = authedDb('member-b', 'member@example.com', true);
    const dbStranger = authedDb('stranger', 'stranger@example.com', true);
    const dbAnon = testEnv.unauthenticatedContext().firestore();

    // Verified member creates their own valid keepsake metadata
    await assertSucceeds(
      setDoc(
        doc(dbMember, 'trees', 'w-tree-1', 'wishDecorations', 'wish-1'),
        validDecPayload('w-tree-1', 'wish-1', 'member-b')
      )
    );

    // Accepted member (owner) can read metadata immediately
    await assertSucceeds(getDoc(doc(dbOwner, 'trees', 'w-tree-1', 'wishDecorations', 'wish-1')));

    // Non-member and unauthenticated user cannot read metadata
    await assertFails(getDoc(doc(dbStranger, 'trees', 'w-tree-1', 'wishDecorations', 'wish-1')));
    await assertFails(getDoc(doc(dbAnon, 'trees', 'w-tree-1', 'wishDecorations', 'wish-1')));

    // Member cannot create metadata for another sender
    await assertFails(
      setDoc(
        doc(dbMember, 'trees', 'w-tree-1', 'wishDecorations', 'wish-spoof'),
        validDecPayload('w-tree-1', 'wish-spoof', 'owner-a')
      )
    );

    // Member cannot write a message field or unknown field into metadata
    await assertFails(
      setDoc(
        doc(dbMember, 'trees', 'w-tree-1', 'wishDecorations', 'wish-msg'),
        validDecPayload('w-tree-1', 'wish-msg', 'member-b', { message: 'Secret text' })
      )
    );
    await assertFails(
      setDoc(
        doc(dbMember, 'trees', 'w-tree-1', 'wishDecorations', 'wish-extra'),
        validDecPayload('w-tree-1', 'wish-extra', 'member-b', { extraField: true })
      )
    );

    // Anonymous metadata cannot expose a real sender name
    await assertFails(
      setDoc(
        doc(dbMember, 'trees', 'w-tree-1', 'wishDecorations', 'wish-anon-leak'),
        validDecPayload('w-tree-1', 'wish-anon-leak', 'member-b', {
          isAnonymous: true,
          senderLabel: 'Real Name',
        })
      )
    );
    await assertSucceeds(
      setDoc(
        doc(dbMember, 'trees', 'w-tree-1', 'wishDecorations', 'wish-anon-ok'),
        validDecPayload('w-tree-1', 'wish-anon-ok', 'member-b', {
          isAnonymous: true,
          senderLabel: 'Anonymous',
        })
      )
    );
  });

  it('protects immutable metadata fields on update and restricts delete to sender or tree owner', async () => {
    await seedSharedTreeWithMember('w-tree-2');
    const dbOwner = authedDb('owner-a', 'owner@example.com', true);
    const dbMember = authedDb('member-b', 'member@example.com', true);
    const dbStranger = authedDb('stranger', 'stranger@example.com', true);

    await assertSucceeds(
      setDoc(
        doc(dbMember, 'trees', 'w-tree-2', 'wishDecorations', 'wish-2'),
        validDecPayload('w-tree-2', 'wish-2', 'member-b')
      )
    );

    // Cannot mutate immutable senderId, treeId, wishId, or ornamentStyle
    await assertFails(
      updateDoc(doc(dbMember, 'trees', 'w-tree-2', 'wishDecorations', 'wish-2'), {
        senderId: 'owner-a',
      })
    );
    await assertFails(
      updateDoc(doc(dbMember, 'trees', 'w-tree-2', 'wishDecorations', 'wish-2'), {
        ornamentStyle: 'custom-hack',
      })
    );
    // Another member (even owner) cannot alter sender's metadata
    await assertFails(
      updateDoc(doc(dbOwner, 'trees', 'w-tree-2', 'wishDecorations', 'wish-2'), {
        senderLabel: 'Tampered',
      })
    );

    // Unauthorized user cannot delete another member's metadata
    await assertFails(
      deleteDoc(doc(dbStranger, 'trees', 'w-tree-2', 'wishDecorations', 'wish-2'))
    );

    // Authorized sender can delete their own metadata
    await assertSucceeds(
      deleteDoc(doc(dbMember, 'trees', 'w-tree-2', 'wishDecorations', 'wish-2'))
    );
  });

  it('allows owner and accepted member to atomically batch-create wish + wishDecorations and denies non-members', async () => {
    await seedSharedTreeWithMember('w-tree-batch');
    const dbOwner = authedDb('owner-a', 'owner@example.com', true);
    const dbMember = authedDb('member-b', 'member@example.com', true);
    const dbStranger = authedDb('stranger', 'stranger@example.com', true);

    const runAtomicWishCreate = async (db, uid, wishId, { isAnonymous = false, senderLabel = 'Friend' } = {}) => {
      const batch = writeBatch(db);
      batch.set(doc(db, 'trees', 'w-tree-batch', 'wishes', wishId), {
        wishId,
        treeId: 'w-tree-batch',
        senderId: uid,
        senderName: isAnonymous ? 'Anonymous' : senderLabel,
        senderPhotoURL: null,
        isAnonymous,
        message: 'Merry Christmas from the batch test!',
        ornamentId: null,
        visibility: 'friends',
        revealAt: TEST_REVEAL_AT,
        unlockAt: TEST_REVEAL_AT,
        status: 'locked',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(
        doc(db, 'trees', 'w-tree-batch', 'wishDecorations', wishId),
        validDecPayload('w-tree-batch', wishId, uid, {
          isAnonymous,
          senderLabel: isAnonymous ? 'Anonymous' : senderLabel,
        })
      );
      return batch.commit();
    };

    // Owner and accepted member can submit named & anonymous wishes atomically
    await assertSucceeds(runAtomicWishCreate(dbOwner, 'owner-a', 'w-owner-1', { senderLabel: 'Owner A' }));
    await assertSucceeds(runAtomicWishCreate(dbMember, 'member-b', 'w-member-anon', { isAnonymous: true }));

    // Non-member cannot submit
    await assertFails(runAtomicWishCreate(dbStranger, 'stranger', 'w-stranger-1'));

    // Before Dec 25, owner sees member's keepsake metadata, but cannot read member's locked wish message
    await assertSucceeds(getDoc(doc(dbOwner, 'trees', 'w-tree-batch', 'wishDecorations', 'w-member-anon')));
    await assertFails(getDoc(doc(dbOwner, 'trees', 'w-tree-batch', 'wishes', 'w-member-anon')));
  });
});

describe('Leaderboard opt-in rules', () => {
  async function seedReconciledTree(treeId, ownerUid = 'owner-a') {
    await seedPrivateSharedTree(treeId, ownerUid);
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'trees', treeId), {
        countersReconciled: true,
        activeContributorCount: 0,
        leaderboardOptIn: false,
      });
    });
  }

  it('1-2. allows owner to enable leaderboardOptIn on public tree and disable it', async () => {
    await seedReconciledTree('lb-tree-1', 'owner-a');
    const dbOwner = authedDb('owner-a', 'owner@example.com', true);
    const treeRef = doc(dbOwner, 'trees', 'lb-tree-1');

    // Make public and enable leaderboardOptIn
    await assertSucceeds(
      updateDoc(treeRef, {
        visibility: 'public',
        published: true,
        leaderboardOptIn: true,
        updatedAt: serverTimestamp(),
      })
    );

    // Disable leaderboardOptIn while remaining public
    await assertSucceeds(
      updateDoc(treeRef, {
        leaderboardOptIn: false,
        updatedAt: serverTimestamp(),
      })
    );

    // Re-enable, then verify switching to private without disabling leaderboardOptIn fails
    await assertSucceeds(
      updateDoc(treeRef, {
        leaderboardOptIn: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(treeRef, {
        visibility: 'private',
        published: false,
        updatedAt: serverTimestamp(),
      })
    );

    // Switching to private together with leaderboardOptIn: false succeeds
    await assertSucceeds(
      updateDoc(treeRef, {
        visibility: 'private',
        published: false,
        leaderboardOptIn: false,
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('3. rejects enabling leaderboardOptIn on private tree, non-boolean values, and counter tampering in metadata', async () => {
    await seedReconciledTree('lb-tree-2', 'owner-a');
    const dbOwner = authedDb('owner-a', 'owner@example.com', true);
    const treeRef = doc(dbOwner, 'trees', 'lb-tree-2');

    // Cannot enable leaderboardOptIn on a private tree
    await assertFails(
      updateDoc(treeRef, {
        leaderboardOptIn: true,
        updatedAt: serverTimestamp(),
      })
    );

    // Make public first, then reject non-boolean leaderboardOptIn and ornamentCount tampering
    await assertSucceeds(
      updateDoc(treeRef, {
        visibility: 'public',
        published: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(treeRef, {
        leaderboardOptIn: 'yes',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(treeRef, {
        leaderboardOptIn: true,
        ornamentCount: 99,
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('4-5. rejects non-owner member and non-member changing leaderboardOptIn', async () => {
    await seedReconciledTree('lb-tree-3', 'owner-a');
    await addMemberWithRulesDisabled('lb-tree-3', 'member-b', 'Member B');
    const dbOwner = authedDb('owner-a', 'owner@example.com', true);
    const dbMember = authedDb('member-b', 'member@example.com', true);
    const dbStranger = authedDb('stranger', 'stranger@example.com', true);

    await assertSucceeds(
      updateDoc(doc(dbOwner, 'trees', 'lb-tree-3'), {
        visibility: 'public',
        published: true,
        updatedAt: serverTimestamp(),
      })
    );

    await assertFails(
      updateDoc(doc(dbMember, 'trees', 'lb-tree-3'), {
        leaderboardOptIn: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(dbStranger, 'trees', 'lb-tree-3'), {
        leaderboardOptIn: true,
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('6-8. preserves owner metadata updates, public/private tree reads, and private wishes/members', async () => {
    await seedReconciledTree('lb-tree-4', 'owner-a');
    await addMemberWithRulesDisabled('lb-tree-4', 'member-b', 'Member B');
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'trees', 'lb-tree-4', 'wishes', 'wish-1'), {
        wishId: 'wish-1',
        treeId: 'lb-tree-4',
        senderId: 'member-b',
        senderName: 'Member B',
        isAnonymous: false,
        message: 'Private holiday wish',
        visibility: 'friends',
        revealAt: TEST_REVEAL_AT,
        unlockAt: TEST_REVEAL_AT,
        status: 'locked',
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    });

    const dbOwner = authedDb('owner-a', 'owner@example.com', true);
    const dbUnauthed = unauthedDb();
    const dbStranger = authedDb('stranger', 'stranger@example.com', true);

    // Private tree cannot be read by unauthenticated or non-member
    await assertFails(getDoc(doc(dbUnauthed, 'trees', 'lb-tree-4')));
    await assertFails(getDoc(doc(dbStranger, 'trees', 'lb-tree-4')));

    // Owner can still update permitted metadata and opt in once public
    await assertSucceeds(
      updateDoc(doc(dbOwner, 'trees', 'lb-tree-4'), {
        groupName: 'Updated Evergreen Circle',
        visibility: 'public',
        published: true,
        leaderboardOptIn: true,
        updatedAt: serverTimestamp(),
      })
    );

    // Raw public trees remain strictly private to members even when visibility == 'public'
    await assertFails(getDoc(doc(dbUnauthed, 'trees', 'lb-tree-4')));
    await assertFails(getDoc(doc(dbStranger, 'trees', 'lb-tree-4')));
    await assertSucceeds(getDoc(doc(dbOwner, 'trees', 'lb-tree-4')));

    // Member records and wishes remain strictly private even when public + opted in
    await assertFails(getDoc(doc(dbUnauthed, 'trees', 'lb-tree-4', 'members', 'owner-a')));
    await assertFails(getDoc(doc(dbStranger, 'trees', 'lb-tree-4', 'members', 'member-b')));
    await assertFails(getDoc(doc(dbUnauthed, 'trees', 'lb-tree-4', 'wishes', 'wish-1')));
    await assertFails(getDoc(doc(dbStranger, 'trees', 'lb-tree-4', 'wishes', 'wish-1')));
  });
});

describe('Phase 03B Active Contributor Tracking & Security', () => {
  it('1-4. tracks activeDecorationCount and activeContributorCount across first add, additional add, partial delete, and final delete', async () => {
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'Member B');
    const dbB = authedDb('member-b', 'b@example.com');

    // 1. First decoration: 0 -> 1, activeContributorCount +1
    await assertSucceeds(performSparkContribution(dbB, 'tree-1', 'member-b', 'classic-bauble', 'b-orn-1'));
    let treeSnap = await getDoc(doc(dbB, 'trees', 'tree-1'));
    let contribSnap = await getDoc(doc(dbB, 'trees', 'tree-1', 'contributions', 'member-b'));
    assert.equal(treeSnap.data().activeContributorCount, 1);
    assert.equal(treeSnap.data().ornamentCount, 1);
    assert.equal(contribSnap.data().activeDecorationCount, 1);

    // 2. Additional decoration: 1 -> 2, activeContributorCount unchanged
    await assertSucceeds(performSparkContribution(dbB, 'tree-1', 'member-b', 'classic-bauble', 'b-orn-2'));
    treeSnap = await getDoc(doc(dbB, 'trees', 'tree-1'));
    contribSnap = await getDoc(doc(dbB, 'trees', 'tree-1', 'contributions', 'member-b'));
    assert.equal(treeSnap.data().activeContributorCount, 1);
    assert.equal(treeSnap.data().ornamentCount, 2);
    assert.equal(contribSnap.data().activeDecorationCount, 2);

    // 3. Delete one of several decorations: 2 -> 1, activeContributorCount unchanged
    await assertSucceeds(performSparkDelete(dbB, 'tree-1', 'b-orn-1'));
    treeSnap = await getDoc(doc(dbB, 'trees', 'tree-1'));
    contribSnap = await getDoc(doc(dbB, 'trees', 'tree-1', 'contributions', 'member-b'));
    assert.equal(treeSnap.data().activeContributorCount, 1);
    assert.equal(treeSnap.data().ornamentCount, 1);
    assert.equal(contribSnap.data().activeDecorationCount, 1);

    // 4. Delete final decoration: 1 -> 0, activeContributorCount -1
    await assertSucceeds(performSparkDelete(dbB, 'tree-1', 'b-orn-2'));
    treeSnap = await getDoc(doc(dbB, 'trees', 'tree-1'));
    contribSnap = await getDoc(doc(dbB, 'trees', 'tree-1', 'contributions', 'member-b'));
    assert.equal(treeSnap.data().activeContributorCount, 0);
    assert.equal(treeSnap.data().ornamentCount, 0);
    assert.equal(contribSnap.data().activeDecorationCount, 0);
  });

  it('5. owner deletes participant decoration and updates participant counts accurately', async () => {
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'Member B');
    const dbOwner = authedDb('owner-a', 'a@example.com');
    const dbB = authedDb('member-b', 'b@example.com');

    await assertSucceeds(performSparkContribution(dbB, 'tree-1', 'member-b', 'classic-bauble', 'b-orn-1'));
    await assertSucceeds(performSparkDelete(dbOwner, 'tree-1', 'b-orn-1'));

    const treeSnap = await getDoc(doc(dbOwner, 'trees', 'tree-1'));
    const contribSnap = await getDoc(doc(dbOwner, 'trees', 'tree-1', 'contributions', 'member-b'));
    assert.equal(treeSnap.data().activeContributorCount, 0);
    assert.equal(treeSnap.data().ornamentCount, 0);
    assert.equal(contribSnap.data().activeDecorationCount, 0);
  });

  it('6. position/style updates leave activeContributorCount and ornamentCount unchanged', async () => {
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'Member B');
    const dbB = authedDb('member-b', 'b@example.com');

    await assertSucceeds(performSparkContribution(dbB, 'tree-1', 'member-b', 'lights', 'b-lights'));
    await assertSucceeds(
      runTransaction(dbB, async (tx) => {
        const treeRef = doc(dbB, 'trees', 'tree-1');
        const ornRef = doc(treeRef, 'ornaments', 'b-lights');
        const treeSnap = await tx.get(treeRef);
        tx.update(ornRef, { color: '#FFEEAA', updatedAt: serverTimestamp() });
        tx.update(treeRef, {
          lighting: { enabled: true, contributorId: 'member-b', style: 'warm-white', brightness: 1.5 },
          ornamentCount: treeSnap.data().ornamentCount,
          activeContributorCount: treeSnap.data().activeContributorCount,
          updatedAt: serverTimestamp(),
        });
      })
    );

    const treeSnap = await getDoc(doc(dbB, 'trees', 'tree-1'));
    assert.equal(treeSnap.data().activeContributorCount, 1);
    assert.equal(treeSnap.data().ornamentCount, 1);
  });

  it('7-10. rejects direct standalone ornamentCount, activeContributorCount, and activeDecorationCount modifications', async () => {
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'Member B');
    const dbB = authedDb('member-b', 'b@example.com');

    await assertSucceeds(performSparkContribution(dbB, 'tree-1', 'member-b', 'classic-bauble', 'b-orn-1'));

    // 7. Direct ornamentCount increment
    await assertFails(updateDoc(doc(dbB, 'trees', 'tree-1'), { ornamentCount: 10, updatedAt: serverTimestamp() }));
    // 8. Direct ornamentCount decrement
    await assertFails(updateDoc(doc(dbB, 'trees', 'tree-1'), { ornamentCount: 0, updatedAt: serverTimestamp() }));
    // 9. Direct activeContributorCount modification
    await assertFails(updateDoc(doc(dbB, 'trees', 'tree-1'), { activeContributorCount: 5, updatedAt: serverTimestamp() }));
    // 10. Direct activeDecorationCount modification
    await assertFails(
      updateDoc(doc(dbB, 'trees', 'tree-1', 'contributions', 'member-b'), {
        activeDecorationCount: 5,
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('11-16. rejects phantom ornaments, fake mutation IDs, fake UIDs, unauthorized deletes, and unpaired mutations', async () => {
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'Member B');
    await addMemberWithRulesDisabled('tree-1', 'member-c', 'Member C');
    const dbB = authedDb('member-b', 'b@example.com');
    const dbC = authedDb('member-c', 'c@example.com');

    await assertSucceeds(performSparkContribution(dbB, 'tree-1', 'member-b', 'classic-bauble', 'b-orn-1'));

    // 11. Phantom ornament creation without updating tree counters
    await assertFails(
      setDoc(doc(dbB, 'trees', 'tree-1', 'ornaments', 'phantom-1'), {
        id: 'phantom-1',
        treeId: 'tree-1',
        contributorId: 'member-b',
        contributionId: 'member-b',
        catalogId: 'classic-bauble',
        status: 'active',
        createdAt: serverTimestamp(),
      })
    );

    // 12. Fake mutation ID on tree update (no ornament created)
    await assertFails(
      updateDoc(doc(dbB, 'trees', 'tree-1'), {
        ornamentCount: 2,
        activeContributorCount: 1,
        lastMutationOp: 'add',
        lastMutationOrnamentId: 'does-not-exist',
        lastMutationUid: 'member-b',
        updatedAt: serverTimestamp(),
      })
    );

    // 13. Fake contributor UID on add (member-c tries to attribute to member-b)
    await assertFails(
      runTransaction(dbC, async (tx) => {
        const treeRef = doc(dbC, 'trees', 'tree-1');
        const ornRef = doc(treeRef, 'ornaments', 'fake-uid-orn');
        const typeRef = doc(treeRef, 'typeCounts', 'classic-bauble');
        const contribRef = doc(treeRef, 'contributions', 'member-b');
        const [treeSnap, typeSnap, contribSnap] = await Promise.all([
          tx.get(treeRef),
          tx.get(typeRef),
          tx.get(contribRef),
        ]);
        tx.set(ornRef, {
          id: 'fake-uid-orn',
          treeId: 'tree-1',
          contributorId: 'member-c',
          contributionId: 'member-c',
          catalogId: 'classic-bauble',
        });
        tx.update(typeRef, { count: typeSnap.data().count + 1 });
        tx.update(contribRef, { activeDecorationCount: contribSnap.data().activeDecorationCount + 1 });
        tx.update(treeRef, {
          ornamentCount: treeSnap.data().ornamentCount + 1,
          activeContributorCount: treeSnap.data().activeContributorCount,
          lastMutationOp: 'add',
          lastMutationOrnamentId: 'fake-uid-orn',
          lastMutationUid: 'member-b',
        });
      })
    );

    // 14. Deleting another contributor's decoration without owner permission
    await assertFails(performSparkDelete(dbC, 'tree-1', 'b-orn-1'));

    // 15. Counter changes without ornament mutation (reusing existing b-orn-1 ID)
    await assertFails(
      runTransaction(dbB, async (tx) => {
        const treeRef = doc(dbB, 'trees', 'tree-1');
        const contribRef = doc(treeRef, 'contributions', 'member-b');
        const [treeSnap, contribSnap] = await Promise.all([tx.get(treeRef), tx.get(contribRef)]);
        tx.update(contribRef, { activeDecorationCount: contribSnap.data().activeDecorationCount + 1 });
        tx.update(treeRef, {
          ornamentCount: treeSnap.data().ornamentCount + 1,
          activeContributorCount: treeSnap.data().activeContributorCount,
          lastMutationOp: 'add',
          lastMutationOrnamentId: 'b-orn-1',
          lastMutationUid: 'member-b',
        });
      })
    );

    // 16. Ornament deletion without matching counter update
    await assertFails(deleteDoc(doc(dbB, 'trees', 'tree-1', 'ornaments', 'b-orn-1')));
  });

  it('17-20. maintains consistent counters under concurrent adds, mixed add/delete, owner moderation, and repeated concurrency', async () => {
    await addMemberWithRulesDisabled('tree-1', 'member-b', 'Member B');
    await addMemberWithRulesDisabled('tree-1', 'member-c', 'Member C');
    const dbOwner = authedDb('owner-a', 'a@example.com');
    const dbB = authedDb('member-b', 'b@example.com');
    const dbC = authedDb('member-c', 'c@example.com');

    // Helper: inspect every individual concurrent result; fail on any unexpected error,
    // verify at least one transaction succeeded immediately, and retry contended ones cleanly.
    const runConcurrentAndVerify = async (tasks) => {
      const results = await Promise.allSettled(tasks.map((t) => t.run()));
      let immediateSuccesses = 0;
      const contended = [];
      for (let i = 0; i < results.length; i += 1) {
        const res = results[i];
        if (res.status === 'fulfilled') {
          immediateSuccesses += 1;
        } else {
          const code = res.reason?.code || '';
          assert.equal(
            code === 'permission-denied' || code === 'aborted' || code === 'failed-precondition',
            true,
            `Unexpected error in concurrent task ${tasks[i].label}: ${res.reason?.message || res.reason}`
          );
          contended.push(tasks[i]);
        }
      }
      assert.equal(immediateSuccesses >= 1, true, 'At least one concurrent transaction must succeed immediately');
      for (const task of contended) {
        await assertSucceeds(task.run());
      }
    };

    // Helper: read actual ornaments & contributions via rules-disabled snapshot to verify exact consistency.
    const assertExactTreeConsistency = async (expectedTotalOrnaments, expectedActiveContributors, expectedPerUser) => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        const treeSnap = await getDoc(doc(db, 'trees', 'tree-1'));
        const ornSnap = await getDocs(collection(db, 'trees', 'tree-1', 'ornaments'));
        const contribSnap = await getDocs(collection(db, 'trees', 'tree-1', 'contributions'));

        const actualOrnaments = ornSnap.docs.filter((d) => d.data()?.status !== 'deleted');
        const actualCountsByUid = new Map();
        for (const d of actualOrnaments) {
          const cUid = d.data()?.contributorId;
          if (cUid) actualCountsByUid.set(cUid, (actualCountsByUid.get(cUid) || 0) + 1);
        }

        assert.equal(actualOrnaments.length, expectedTotalOrnaments);
        assert.equal(treeSnap.data().ornamentCount, expectedTotalOrnaments);
        assert.equal(actualCountsByUid.size, expectedActiveContributors);
        assert.equal(treeSnap.data().activeContributorCount, expectedActiveContributors);

        for (const cDoc of contribSnap.docs) {
          const cUid = cDoc.id;
          const expectedCount = expectedPerUser[cUid] ?? 0;
          assert.equal(cDoc.data().activeDecorationCount, expectedCount);
          assert.equal(actualCountsByUid.get(cUid) || 0, expectedCount);
        }
      });
    };

    // 17. Two participants add decorations concurrently
    await runConcurrentAndVerify([
      { label: 'b1-add', run: () => performSparkContribution(dbB, 'tree-1', 'member-b', 'classic-bauble', 'conc-b1') },
      { label: 'c1-add', run: () => performSparkContribution(dbC, 'tree-1', 'member-c', 'golden-bell', 'conc-c1') },
    ]);
    await assertExactTreeConsistency(2, 2, { 'member-b': 1, 'member-c': 1 });

    // Same participant adds multiple decorations concurrently
    await runConcurrentAndVerify([
      { label: 'b2-add', run: () => performSparkContribution(dbB, 'tree-1', 'member-b', 'classic-bauble', 'conc-b2') },
      { label: 'b3-add', run: () => performSparkContribution(dbB, 'tree-1', 'member-b', 'classic-bauble', 'conc-b3') },
    ]);
    await assertExactTreeConsistency(4, 2, { 'member-b': 3, 'member-c': 1 });

    // 18. Repeated mixed add/delete + owner deleting participant decoration while another adds
    await runConcurrentAndVerify([
      { label: 'b4-add', run: () => performSparkContribution(dbB, 'tree-1', 'member-b', 'classic-bauble', 'conc-b4') },
      { label: 'c1-del', run: () => performSparkDelete(dbC, 'tree-1', 'conc-c1') },
    ]);
    await assertExactTreeConsistency(4, 1, { 'member-b': 4, 'member-c': 0 });

    await runConcurrentAndVerify([
      { label: 'c2-add', run: () => performSparkContribution(dbC, 'tree-1', 'member-c', 'golden-bell', 'conc-c2') },
      { label: 'owner-del-b4', run: () => performSparkDelete(dbOwner, 'tree-1', 'conc-b4') },
    ]);
    await assertExactTreeConsistency(4, 2, { 'member-b': 3, 'member-c': 1 });

    // 19-20. Two decorations from same contributor deleted concurrently, then final deletes
    await runConcurrentAndVerify([
      { label: 'b1-del', run: () => performSparkDelete(dbB, 'tree-1', 'conc-b1') },
      { label: 'b2-del', run: () => performSparkDelete(dbB, 'tree-1', 'conc-b2') },
    ]);
    await assertExactTreeConsistency(2, 2, { 'member-b': 1, 'member-c': 1 });

    await runConcurrentAndVerify([
      { label: 'b3-final-del', run: () => performSparkDelete(dbB, 'tree-1', 'conc-b3') },
      { label: 'c2-final-del', run: () => performSparkDelete(dbC, 'tree-1', 'conc-c2') },
    ]);
    await assertExactTreeConsistency(0, 0, { 'member-b': 0, 'member-c': 0 });
  });

  it('21-22. new trees initialize countersReconciled safely; unreconciled legacy trees are excluded from opt-in/leaderboard yet work normally', async () => {
    const dbOwner = authedDb('owner-a', 'a@example.com');
    const dbUnauthed = unauthedDb();

    // New shared tree initializes with activeContributorCount: 0, leaderboardOptIn: false, countersReconciled: true
    await assertSucceeds(
      setDoc(doc(dbOwner, 'trees', 'new-reconciled-tree'), {
        ownerId: 'owner-a',
        isShared: true,
        visibility: 'public',
        memberIds: ['owner-a'],
        contributorIds: [],
        usedContributionUserIds: [],
        ornamentCount: 0,
        activeContributorCount: 0,
        countersReconciled: true,
        leaderboardOptIn: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(dbOwner, 'trees', 'new-reconciled-tree'), {
        leaderboardOptIn: true,
        updatedAt: serverTimestamp(),
      })
    );

    // Legacy unreconciled tree (seedPrivateSharedTree has no countersReconciled)
    await updateDoc(doc(dbOwner, 'trees', 'tree-1'), {
      visibility: 'public',
      updatedAt: serverTimestamp(),
    });

    // Legacy tree owner CANNOT opt in or forge countersReconciled: true
    await assertFails(
      updateDoc(doc(dbOwner, 'trees', 'tree-1'), {
        leaderboardOptIn: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(dbOwner, 'trees', 'tree-1'), {
        countersReconciled: true,
        updatedAt: serverTimestamp(),
      })
    );

    // Legacy tree continues working normally for contributions
    await assertSucceeds(performSparkContribution(dbOwner, 'tree-1', 'owner-a', 'classic-bauble', 'leg-orn-1'));

    // Raw trees query is blocked for non-members; public discovery uses publicLeaderboard
    await assertFails(
      getDocs(
        query(
          collection(dbUnauthed, 'trees'),
          where('isShared', '==', true),
          where('visibility', '==', 'public'),
          where('leaderboardOptIn', '==', true),
          where('countersReconciled', '==', true)
        )
      )
    );

    // Wishes and members on opted-in public tree remain strictly inaccessible to non-members
    await assertFails(getDocs(collection(dbUnauthed, 'trees', 'new-reconciled-tree', 'wishes')));
    await assertFails(getDocs(collection(dbUnauthed, 'trees', 'new-reconciled-tree', 'members')));
  });
});

describe('Phase 03H.2 Public Leaderboard Projection Security', () => {
  const validProjection = (treeId, overrides = {}) => ({
    treeId,
    shareId: `${treeId}-share`,
    groupName: 'Evergreen Circle',
    treeName: 'Evergreen Circle',
    ownerName: 'Owner A',
    themeId: 'classic-red',
    themeLabel: 'Classic Red & Gold',
    treeType: 'classic',
    treeConfiguration: { type: 'classic' },
    lighting: { enabled: false },
    topper: { type: 'none' },
    previewVersion: 0,
    activeContributorCount: 0,
    ornamentCount: 0,
    projectionReady: true,
    updatedAt: serverTimestamp(),
    ...overrides,
  });

  const validPublicOrn = (id = 'pub-orn-1') => ({
    id,
    catalogId: 'classic-bauble',
    shape: 'bauble',
    decorationType: 'bauble',
    name: 'Red Bauble',
    color: '#FF0000',
    position: [0, 1.5, 0.8],
    rotation: [0, 0, 0],
    scale: 1,
    metalness: 0.3,
    roughness: 0.4,
    status: 'active',
  });

  it('1-6. isolates raw trees/ornaments, enforces projection field whitelists, and strips contributor identities', async () => {
    await seedPrivateSharedTree('proj-tree-1', 'owner-a');
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'trees', 'proj-tree-1'), {
        countersReconciled: true,
        activeContributorCount: 0,
        ornamentCount: 0,
        ownerEmail: 'owner-secret@example.com',
        shareToken: 'secret-token-123',
      });
    });

    const dbOwner = authedDb('owner-a', 'a@example.com');
    const dbUnauthed = unauthedDb();
    const dbStranger = authedDb('stranger', 'stranger@example.com');

    // Private tree cannot publish projection
    const privBatch = writeBatch(dbOwner);
    privBatch.update(doc(dbOwner, 'trees', 'proj-tree-1'), {
      leaderboardOptIn: false,
      updatedAt: serverTimestamp(),
    });
    privBatch.set(doc(dbOwner, 'publicLeaderboard', 'proj-tree-1'), validProjection('proj-tree-1'));
    await assertFails(privBatch.commit());

    // Owner publishes tree and opts in atomically with publicLeaderboard projection
    const optInBatch = writeBatch(dbOwner);
    optInBatch.update(doc(dbOwner, 'trees', 'proj-tree-1'), {
      visibility: 'public',
      published: true,
      leaderboardOptIn: true,
      groupName: 'Evergreen Circle',
      treeName: 'Evergreen Circle',
      updatedAt: serverTimestamp(),
    });
    optInBatch.set(doc(dbOwner, 'publicLeaderboard', 'proj-tree-1'), validProjection('proj-tree-1'));
    await assertSucceeds(optInBatch.commit());

    // Non-members CANNOT read raw trees/{treeId} or raw ornaments, even though visibility == 'public'
    await assertFails(getDoc(doc(dbUnauthed, 'trees', 'proj-tree-1')));
    await assertFails(getDoc(doc(dbStranger, 'trees', 'proj-tree-1')));
    await assertFails(getDocs(collection(dbUnauthed, 'trees', 'proj-tree-1', 'ornaments')));
    await assertFails(getDocs(collection(dbStranger, 'trees', 'proj-tree-1', 'ornaments')));

    // Non-members CAN read approved publicLeaderboard projection
    const pubSnap = await assertSucceeds(getDoc(doc(dbUnauthed, 'publicLeaderboard', 'proj-tree-1')));
    assert.equal(pubSnap.data().groupName, 'Evergreen Circle');
    assert.equal('ownerEmail' in pubSnap.data(), false);
    assert.equal('memberIds' in pubSnap.data(), false);
    assert.equal('shareToken' in pubSnap.data(), false);

    // Extra / private fields on publicLeaderboard are rejected
    await assertFails(
      setDoc(
        doc(dbOwner, 'publicLeaderboard', 'proj-tree-1'),
        validProjection('proj-tree-1', { ownerEmail: 'leak@example.com' })
      )
    );
    await assertFails(
      setDoc(
        doc(dbOwner, 'publicLeaderboard', 'proj-tree-1'),
        validProjection('proj-tree-1', { memberIds: ['owner-a'] })
      )
    );
    await assertFails(
      setDoc(
        doc(dbOwner, 'publicLeaderboard', 'proj-tree-1'),
        validProjection('proj-tree-1', {
          lighting: { enabled: true, contributorId: 'owner-a' },
        })
      )
    );

    // Independent count spoofing on publicLeaderboard (mismatching trees/{treeId}) is rejected
    await assertFails(
      updateDoc(doc(dbOwner, 'publicLeaderboard', 'proj-tree-1'), {
        activeContributorCount: 99,
        ornamentCount: 99,
        updatedAt: serverTimestamp(),
      })
    );

    // Public ornament projection rejects contributor identity or phantom ornaments
    await assertFails(
      setDoc(
        doc(dbOwner, 'publicLeaderboard', 'proj-tree-1', 'ornaments', 'phantom-orn'),
        validPublicOrn('phantom-orn')
      )
    );

    // Legitimate add synced to raw ornaments + publicLeaderboard + public ornament projection
    await assertSucceeds(
      runTransaction(dbOwner, async (tx) => {
        const treeRef = doc(dbOwner, 'trees', 'proj-tree-1');
        const contribRef = doc(treeRef, 'contributions', 'owner-a');
        const typeRef = doc(treeRef, 'typeCounts', 'classic-bauble');
        const rawOrnRef = doc(treeRef, 'ornaments', 'pub-orn-1');
        const pubRef = doc(dbOwner, 'publicLeaderboard', 'proj-tree-1');
        const pubOrnRef = doc(pubRef, 'ornaments', 'pub-orn-1');
        const treeSnap = await tx.get(treeRef);
        tx.set(contribRef, {
          contributionId: 'owner-a',
          treeId: 'proj-tree-1',
          participantId: 'owner-a',
          ornamentId: 'pub-orn-1',
          catalogId: 'classic-bauble',
          activeDecorationCount: 1,
          status: 'editing',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        tx.set(typeRef, { catalogId: 'classic-bauble', count: 1, updatedAt: serverTimestamp() });
        tx.set(rawOrnRef, {
          id: 'pub-orn-1',
          treeId: 'proj-tree-1',
          contributorId: 'owner-a',
          contributionId: 'owner-a',
          contributorName: 'a@example.com',
          catalogId: 'classic-bauble',
          shape: 'bauble',
          decorationType: 'bauble',
          name: 'Red Bauble',
          color: '#FF0000',
          position: [0, 1.5, 0.8],
          rotation: [0, 0, 0],
          scale: 1,
          metalness: 0.3,
          roughness: 0.4,
          status: 'active',
          createdAt: serverTimestamp(),
        });
        tx.update(treeRef, {
          contributorIds: ['owner-a'],
          ornamentCount: 1,
          activeContributorCount: 1,
          lastMutationOp: 'add',
          lastMutationOrnamentId: 'pub-orn-1',
          lastMutationUid: 'owner-a',
          updatedAt: serverTimestamp(),
        });
        tx.set(
          pubRef,
          validProjection('proj-tree-1', {
            activeContributorCount: 1,
            ornamentCount: 1,
          })
        );
        tx.set(pubOrnRef, validPublicOrn('pub-orn-1'));
      })
    );

    // Public ornament with contributorId / contributorName is rejected
    await assertFails(
      setDoc(doc(dbOwner, 'publicLeaderboard', 'proj-tree-1', 'ornaments', 'pub-orn-1'), {
        ...validPublicOrn('pub-orn-1'),
        contributorId: 'owner-a',
      })
    );
    await assertFails(
      setDoc(doc(dbOwner, 'publicLeaderboard', 'proj-tree-1', 'ornaments', 'pub-orn-1'), {
        ...validPublicOrn('pub-orn-1'),
        contributorName: 'a@example.com',
      })
    );

    // Non-members CAN read public ornament projection (with zero contributor identity)
    const pubOrnSnap = await assertSucceeds(
      getDoc(doc(dbUnauthed, 'publicLeaderboard', 'proj-tree-1', 'ornaments', 'pub-orn-1'))
    );
    assert.equal('contributorId' in pubOrnSnap.data(), false);
    assert.equal('contributorName' in pubOrnSnap.data(), false);

    // Unauthorized stranger cannot create, update, or delete projections
    await assertFails(
      setDoc(doc(dbStranger, 'publicLeaderboard', 'proj-tree-1'), validProjection('proj-tree-1'))
    );
    await assertFails(deleteDoc(doc(dbStranger, 'publicLeaderboard', 'proj-tree-1')));

    // Opt-out deletes publicLeaderboard/{treeId} and IMMEDIATELY blocks orphaned ornament reads
    const optOutBatch = writeBatch(dbOwner);
    optOutBatch.update(doc(dbOwner, 'trees', 'proj-tree-1'), {
      leaderboardOptIn: false,
      updatedAt: serverTimestamp(),
    });
    optOutBatch.delete(doc(dbOwner, 'publicLeaderboard', 'proj-tree-1'));
    await assertSucceeds(optOutBatch.commit());

    const afterOptOutSnap = await assertSucceeds(
      getDoc(doc(dbUnauthed, 'publicLeaderboard', 'proj-tree-1'))
    );
    assert.equal(afterOptOutSnap.exists(), false);
    await assertFails(
      getDoc(doc(dbUnauthed, 'publicLeaderboard', 'proj-tree-1', 'ornaments', 'pub-orn-1'))
    );

    // ShareLink public get works without list; wishes remain private
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'shareLinks', 'proj-tree-1-share'), {
        visibility: 'public',
      });
    });
    await assertSucceeds(getDoc(doc(dbUnauthed, 'shareLinks', 'proj-tree-1-share')));
    await assertFails(getDocs(collection(dbUnauthed, 'shareLinks')));
    await assertFails(getDocs(collection(dbUnauthed, 'trees', 'proj-tree-1', 'wishes')));
  });

  it('7-12. enforces owner-only projection create/metadata, strict nested map whitelists, visual parity, and chunked readiness', async () => {
    await seedPrivateSharedTree('proj-tree-2', 'owner-a');
    await addMemberWithRulesDisabled('proj-tree-2', 'member-b', 'Member B');
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'trees', 'proj-tree-2'), {
        groupName: 'Evergreen Circle',
        treeName: 'Evergreen Circle',
        visibility: 'public',
        published: true,
        leaderboardOptIn: true,
        countersReconciled: true,
        activeContributorCount: 0,
        ornamentCount: 0,
      });
    });

    const dbOwner = authedDb('owner-a', 'a@example.com');
    const dbMember = authedDb('member-b', 'b@example.com');
    const dbUnauthed = unauthedDb();

    // 7. Non-owner member CANNOT create publicLeaderboard projection
    await assertFails(
      setDoc(doc(dbMember, 'publicLeaderboard', 'proj-tree-2'), validProjection('proj-tree-2'))
    );

    // Owner creates projection with projectionReady: false (simulating multi-chunk sync)
    await assertSucceeds(
      setDoc(
        doc(dbOwner, 'publicLeaderboard', 'proj-tree-2'),
        validProjection('proj-tree-2', { projectionReady: false })
      )
    );

    // Incomplete projection (projectionReady: false) is excluded from ready query
    const readySnap1 = await getDocs(
      query(collection(dbUnauthed, 'publicLeaderboard'), where('projectionReady', '==', true))
    );
    assert.equal(readySnap1.docs.some((d) => d.id === 'proj-tree-2'), false);

    // Owner finalizes projectionReady: true
    await assertSucceeds(
      setDoc(
        doc(dbOwner, 'publicLeaderboard', 'proj-tree-2'),
        validProjection('proj-tree-2', { projectionReady: true })
      )
    );
    const readySnap2 = await getDocs(
      query(collection(dbUnauthed, 'publicLeaderboard'), where('projectionReady', '==', true))
    );
    assert.equal(readySnap2.docs.some((d) => d.id === 'proj-tree-2'), true);

    // 8. Nested map containing unexpected identity fields is rejected
    await assertFails(
      setDoc(
        doc(dbOwner, 'publicLeaderboard', 'proj-tree-2'),
        validProjection('proj-tree-2', {
          treeConfiguration: { type: 'classic', ownerEmail: 'leak@example.com' },
        })
      )
    );
    await assertFails(
      setDoc(
        doc(dbOwner, 'publicLeaderboard', 'proj-tree-2'),
        validProjection('proj-tree-2', {
          lighting: { enabled: true, decorationId: 'orn-1', uid: 'owner-a' },
        })
      )
    );
    await assertFails(
      setDoc(
        doc(dbOwner, 'publicLeaderboard', 'proj-tree-2'),
        validProjection('proj-tree-2', {
          topper: { type: 'golden-star', decorationId: 'top-1' },
        })
      )
    );

    // 9. Non-owner member CANNOT modify projection metadata (e.g. groupName)
    await assertFails(
      updateDoc(doc(dbMember, 'publicLeaderboard', 'proj-tree-2'), {
        groupName: 'Hijacked Group',
        updatedAt: serverTimestamp(),
      })
    );

    // 10. Member CAN add ornament atomically with raw + projection updates,
    //     but visual-field tampering in projection ornament is REJECTED
    await assertFails(
      runTransaction(dbMember, async (tx) => {
        const treeRef = doc(dbMember, 'trees', 'proj-tree-2');
        const contribRef = doc(treeRef, 'contributions', 'member-b');
        const typeRef = doc(treeRef, 'typeCounts', 'classic-bauble');
        const rawOrnRef = doc(treeRef, 'ornaments', 'tamper-orn');
        const pubRef = doc(dbMember, 'publicLeaderboard', 'proj-tree-2');
        const pubOrnRef = doc(pubRef, 'ornaments', 'tamper-orn');
        tx.set(contribRef, {
          contributionId: 'member-b',
          treeId: 'proj-tree-2',
          participantId: 'member-b',
          ornamentId: 'tamper-orn',
          catalogId: 'classic-bauble',
          activeDecorationCount: 1,
          status: 'editing',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        tx.set(typeRef, { catalogId: 'classic-bauble', count: 1, updatedAt: serverTimestamp() });
        tx.set(rawOrnRef, {
          id: 'tamper-orn',
          treeId: 'proj-tree-2',
          contributorId: 'member-b',
          contributionId: 'member-b',
          catalogId: 'classic-bauble',
          shape: 'bauble',
          decorationType: 'bauble',
          name: 'Red Bauble',
          color: '#FF0000',
          position: [0, 1.5, 0.8],
          rotation: [0, 0, 0],
          scale: 1,
          metalness: 0.3,
          roughness: 0.4,
          status: 'active',
          createdAt: serverTimestamp(),
        });
        tx.update(treeRef, {
          contributorIds: ['member-b'],
          ornamentCount: 1,
          activeContributorCount: 1,
          lastMutationOp: 'add',
          lastMutationOrnamentId: 'tamper-orn',
          lastMutationUid: 'member-b',
          updatedAt: serverTimestamp(),
        });
        tx.set(pubRef, validProjection('proj-tree-2', { activeContributorCount: 1, ornamentCount: 1 }));
        tx.set(pubOrnRef, {
          ...validPublicOrn('tamper-orn'),
          color: '#000000', // visual tampering mismatching raw ornament
        });
      })
    );

    // 11. Projection creation for a deleted ornament is rejected
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'trees', 'proj-tree-2', 'ornaments', 'deleted-orn'), {
        id: 'deleted-orn',
        treeId: 'proj-tree-2',
        contributorId: 'member-b',
        catalogId: 'classic-bauble',
        status: 'deleted',
      });
    });
    await assertFails(
      setDoc(
        doc(dbOwner, 'publicLeaderboard', 'proj-tree-2', 'ornaments', 'deleted-orn'),
        validPublicOrn('deleted-orn')
      )
    );

    // 12. Owner opts out -> non-owner member CANNOT recreate projection
    const optOutBatch = writeBatch(dbOwner);
    optOutBatch.update(doc(dbOwner, 'trees', 'proj-tree-2'), {
      leaderboardOptIn: false,
      updatedAt: serverTimestamp(),
    });
    optOutBatch.delete(doc(dbOwner, 'publicLeaderboard', 'proj-tree-2'));
    await assertSucceeds(optOutBatch.commit());

    await assertFails(
      setDoc(doc(dbMember, 'publicLeaderboard', 'proj-tree-2'), validProjection('proj-tree-2'))
    );
  });

  it('62. Standalone personal wishes under users/{uid}/personalWishes are strictly private to the verified owner', async () => {
    const dbOwner = authedDb('personal-owner', 'owner@example.com');
    const dbOther = authedDb('personal-other', 'other@example.com');
    const dbUnverified = authedDb('personal-unverified', 'unverified@example.com', false);

    const validPersonalWish = {
      wishId: 'pw-1',
      treeId: 'personal_personal-owner',
      senderId: 'personal-owner',
      senderName: 'Owner',
      isAnonymous: false,
      message: 'Wishing myself a peaceful Christmas!',
      ornamentId: null,
      visibility: 'private',
      revealAt: TEST_REVEAL_AT,
      unlockAt: TEST_REVEAL_AT,
      status: 'locked',
      createdAt: '2026-12-16T00:00:00.000Z',
    };

    // Unverified owner cannot create
    await assertFails(
      setDoc(doc(dbUnverified, 'users', 'personal-unverified', 'personalWishes', 'pw-u'), {
        ...validPersonalWish,
        wishId: 'pw-u',
        treeId: 'personal_personal-unverified',
        senderId: 'personal-unverified',
      })
    );

    // Other user cannot create in owner's personalWishes
    await assertFails(
      setDoc(doc(dbOther, 'users', 'personal-owner', 'personalWishes', 'pw-1'), validPersonalWish)
    );

    // Non-private visibility is rejected
    await assertFails(
      setDoc(doc(dbOwner, 'users', 'personal-owner', 'personalWishes', 'pw-bad-vis'), {
        ...validPersonalWish,
        wishId: 'pw-bad-vis',
        visibility: 'friends',
      })
    );

    // Verified owner can create, read, update message, and delete without any tree/group doc
    await assertSucceeds(
      setDoc(doc(dbOwner, 'users', 'personal-owner', 'personalWishes', 'pw-1'), validPersonalWish)
    );
    await assertSucceeds(getDoc(doc(dbOwner, 'users', 'personal-owner', 'personalWishes', 'pw-1')));

    // Other user cannot read, update, or delete
    await assertFails(getDoc(doc(dbOther, 'users', 'personal-owner', 'personalWishes', 'pw-1')));
    await assertFails(
      updateDoc(doc(dbOther, 'users', 'personal-owner', 'personalWishes', 'pw-1'), {
        message: 'Tampered wish',
      })
    );
    await assertFails(deleteDoc(doc(dbOther, 'users', 'personal-owner', 'personalWishes', 'pw-1')));

    // Owner cannot mutate immutable fields (revealAt / senderId)
    await assertFails(
      updateDoc(doc(dbOwner, 'users', 'personal-owner', 'personalWishes', 'pw-1'), {
        revealAt: new Date('2020-01-01T00:00:00.000Z'),
      })
    );

    // Owner can update message and delete their personal wish
    await assertSucceeds(
      updateDoc(doc(dbOwner, 'users', 'personal-owner', 'personalWishes', 'pw-1'), {
        message: 'Updated personal Christmas wish!',
      })
    );
    await assertSucceeds(deleteDoc(doc(dbOwner, 'users', 'personal-owner', 'personalWishes', 'pw-1')));
  });
});
