import assert from 'node:assert/strict';
import fs from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  arrayUnion,
  deleteDoc,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';

const PROJECT_ID = 'christmas-tree-fcdeb-test';
const rules = fs.readFileSync('firestore.rules', 'utf8');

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

async function performSparkContribution(db, treeId, uid, catalogId = 'classic-bauble') {
  const treeRef = doc(db, 'trees', treeId);
  const contribRef = doc(treeRef, 'contributions', uid);
  const ornamentRef = doc(treeRef, 'ornaments', `orn-${uid}`);
  const typeCountRef = doc(treeRef, 'typeCounts', catalogId);

  return runTransaction(db, async (tx) => {
    const [treeSnap, typeSnap] = await Promise.all([tx.get(treeRef), tx.get(typeCountRef)]);
    const treeData = treeSnap.data();
    const nextCount = typeSnap.exists() ? typeSnap.data().count + 1 : 1;

    tx.set(contribRef, {
      contributionId: uid,
      treeId,
      participantId: uid,
      ornamentId: ornamentRef.id,
      catalogId,
      status: 'active',
      createdAt: serverTimestamp(),
    });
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
    tx.update(treeRef, {
      usedContributionUserIds: [...(treeData.usedContributionUserIds || []), uid],
      contributorIds: [...(treeData.contributorIds || []), uid],
      ornamentCount: (treeData.ornamentCount || 0) + 1,
      updatedAt: serverTimestamp(),
    });
  });
}

describe('Phase 6.3 Spark Security Rules (16 Scenarios)', () => {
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

  it('1. Authenticated member can create a valid contribution', async () => {
    const dbA = authedDb('owner-a', 'a@example.com');
    await assertSucceeds(performSparkContribution(dbA, 'tree-1', 'owner-a'));
  });

  it('2. Same user cannot contribute twice', async () => {
    const dbA = authedDb('owner-a', 'a@example.com');
    await assertSucceeds(performSparkContribution(dbA, 'tree-1', 'owner-a'));
    await assertFails(performSparkContribution(dbA, 'tree-1', 'owner-a'));
  });

  it('3. Deleting an ornament does not restore the contribution slot', async () => {
    const dbA = authedDb('owner-a', 'a@example.com');
    await assertSucceeds(performSparkContribution(dbA, 'tree-1', 'owner-a'));

    await assertSucceeds(
      runTransaction(dbA, async (tx) => {
        const treeRef = doc(dbA, 'trees', 'tree-1');
        const contribRef = doc(treeRef, 'contributions', 'owner-a');
        const ornRef = doc(treeRef, 'ornaments', 'orn-owner-a');
        const typeRef = doc(treeRef, 'typeCounts', 'classic-bauble');
        const [treeSnap, typeSnap] = await Promise.all([tx.get(treeRef), tx.get(typeRef)]);
        tx.delete(ornRef);
        tx.update(contribRef, { status: 'deleted', deletedAt: serverTimestamp() });
        tx.update(typeRef, { count: typeSnap.data().count - 1 });
        tx.update(treeRef, {
          contributorIds: [],
          ornamentCount: Math.max(0, (treeSnap.data().ornamentCount || 1) - 1),
        });
      })
    );

    await assertFails(performSparkContribution(dbA, 'tree-1', 'owner-a'));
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

  it('5. Concurrent contribution requests cannot exceed the per-user or per-type limit', async () => {
    await addMemberWithRulesDisabled('tree-1', 'u1', 'u1');
    const db1 = authedDb('u1', 'u1@example.com');
    const results = await Promise.allSettled([
      performSparkContribution(db1, 'tree-1', 'u1', 'classic-bauble'),
      performSparkContribution(db1, 'tree-1', 'u1', 'classic-bauble'),
    ]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    assert.equal(fulfilled.length, 1);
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
        revealAt: '2026-12-25T00:00:00',
        unlockAt: '2026-12-25T00:00:00',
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

  it('19. Owner cannot bypass 1-contribution limit or directly overwrite shared lighting/topper', async () => {
    const dbA = authedDb('owner-a', 'a@example.com');
    await assertSucceeds(performSparkContribution(dbA, 'tree-1', 'owner-a', 'classic-bauble'));
    await assertFails(performSparkContribution(dbA, 'tree-1', 'owner-a', 'lights'));
    await assertFails(
      updateDoc(doc(dbA, 'trees', 'tree-1'), {
        lighting: { enabled: true, style: 'warm-white' },
      })
    );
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

    // Owner still has their 1 contribution slot available
    await assertSucceeds(performSparkContribution(dbOwner, 'shared-copied-tree', 'owner-1', 'classic-bauble'));
    // Owner cannot contribute a 2nd item from another category
    await assertFails(performSparkContribution(dbOwner, 'shared-copied-tree', 'owner-1', 'golden-bell'));

    // Friend joins and gets 1 contribution slot; initial topper/lights remain protected
    await addMemberWithRulesDisabled('shared-copied-tree', 'friend-2', 'Friend');
    const dbFriend = authedDb('friend-2', 'friend2@example.com');
    await assertFails(performSparkContribution(dbFriend, 'shared-copied-tree', 'friend-2', 'topper'));
    await assertSucceeds(performSparkContribution(dbFriend, 'shared-copied-tree', 'friend-2', 'golden-bell'));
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
});
