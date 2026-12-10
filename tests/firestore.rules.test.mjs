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

    if (contribSnap.exists()) {
      tx.update(contribRef, {
        ornamentId: ornamentRef.id,
        catalogId,
        updatedAt: serverTimestamp(),
      });
    } else {
      tx.set(contribRef, {
        contributionId: uid,
        treeId,
        participantId: uid,
        ornamentId: ornamentRef.id,
        catalogId,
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
    const treePatch = {
      contributorIds: nextContribs,
      ornamentCount: (treeData.ornamentCount || 0) + 1,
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

    await assertSucceeds(
      runTransaction(dbA, async (tx) => {
        const treeRef = doc(dbA, 'trees', 'tree-1');
        const ornRef = doc(treeRef, 'ornaments', 'orn-a1');
        const typeRef = doc(treeRef, 'typeCounts', 'classic-bauble');
        const [treeSnap, typeSnap] = await Promise.all([tx.get(treeRef), tx.get(typeRef)]);
        tx.delete(ornRef);
        tx.update(typeRef, { count: typeSnap.data().count - 1 });
        tx.update(treeRef, {
          ornamentCount: Math.max(0, (treeSnap.data().ornamentCount || 1) - 1),
        });
      })
    );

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
    await assertSucceeds(
      runTransaction(dbFriend, async (tx) => {
        const treeRef = doc(dbFriend, 'trees', 'tree-1');
        const ornRef = doc(treeRef, 'ornaments', 'orn-f-snow');
        const typeRef = doc(treeRef, 'typeCounts', 'frosty-snowman');
        const [treeSnap, typeSnap] = await Promise.all([tx.get(treeRef), tx.get(typeRef)]);
        tx.delete(ornRef);
        tx.update(typeRef, { count: typeSnap.data().count - 1 });
        tx.update(treeRef, {
          ornamentCount: Math.max(0, (treeSnap.data().ornamentCount || 1) - 1),
        });
      })
    );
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
