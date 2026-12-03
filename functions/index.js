const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');

initializeApp();
const db = getFirestore();

const MAX_ORNAMENTS_PER_TYPE = 5;

const ALLOWED_CATALOG_IDS = new Set([
  'classic-bauble',
  'champagne-bauble',
  'sapphire-bauble',
  'golden-bell',
  'silver-bell',
  'star-ornament',
  'crystal-star',
  'candy-cane',
  'gingerbread',
  'snow-globe',
  'velvet-bow',
  'gift',
  'bauble',
  'bell',
  'star',
  'candy',
  'bow',
]);

function assertVerifiedAuth(request) {
  if (!request.auth || !request.auth.uid) {
    throw new HttpsError('unauthenticated', 'Please sign in to contribute to a shared tree.');
  }
  if (request.auth.token?.email_verified !== true) {
    throw new HttpsError(
      'permission-denied',
      'Please verify your email address before contributing to a shared tree.'
    );
  }
  return {
    uid: request.auth.uid,
    name: request.auth.token?.name || request.auth.token?.email || 'Friend',
    photoURL: request.auth.token?.picture || null,
  };
}

function sanitizeVector3(val, fallback) {
  if (!Array.isArray(val) || val.length !== 3) return fallback;
  return val.map((n, idx) => (typeof n === 'number' && Number.isFinite(n) ? Number(n.toFixed(4)) : fallback[idx]));
}

function validateDecorationPayload(decoration) {
  if (!decoration || typeof decoration !== 'object') {
    throw new HttpsError('invalid-argument', 'Decoration configuration is required.');
  }

  const catalogId = String(
    decoration.catalogId || decoration.ornamentId || decoration.decorationType || decoration.shape || ''
  ).trim();
  const decorationType = String(decoration.decorationType || decoration.shape || catalogId).trim();

  if (!catalogId || !ALLOWED_CATALOG_IDS.has(catalogId)) {
    throw new HttpsError('invalid-argument', 'Invalid ornament type selected.');
  }

  return {
    catalogId,
    decorationType,
    name: String(decoration.name || 'Ornament').trim().slice(0, 60),
    color: typeof decoration.color === 'string' ? decoration.color.slice(0, 24) : '#D92626',
    position: sanitizeVector3(decoration.position, [0, 1.5, 0.8]),
    rotation: sanitizeVector3(decoration.rotation, [0, 0, 0]),
    scale:
      typeof decoration.scale === 'number' && Number.isFinite(decoration.scale)
        ? Math.min(2, Math.max(0.05, Number(decoration.scale.toFixed(4))))
        : 0.16,
    metalness:
      typeof decoration.metalness === 'number' && Number.isFinite(decoration.metalness)
        ? Math.min(1, Math.max(0, Number(decoration.metalness)))
        : 0.45,
    roughness:
      typeof decoration.roughness === 'number' && Number.isFinite(decoration.roughness)
        ? Math.min(1, Math.max(0, Number(decoration.roughness)))
        : 0.25,
  };
}

/**
 * Atomically adds a participant's single allowed decoration to a shared tree.
 * Uses trees/{treeId}/contributions/{uid} as a deterministic lock document
 * so concurrent duplicate submissions collide and are rejected by the transaction.
 */
exports.addSharedTreeContribution = onCall(async (request) => {
  const actor = assertVerifiedAuth(request);
  const treeId = String(request.data?.treeId || '').trim();
  if (!treeId) {
    throw new HttpsError('invalid-argument', 'Shared tree ID is required.');
  }

  const config = validateDecorationPayload(request.data?.decoration);
  const treeRef = db.collection('trees').doc(treeId);
  const contributionRef = treeRef.collection('contributions').doc(actor.uid);
  const ornamentRef = treeRef.collection('ornaments').doc();
  const memberRef = treeRef.collection('members').doc(actor.uid);
  const ornamentsCol = treeRef.collection('ornaments');

  const result = await db.runTransaction(async (tx) => {
    const treeSnap = await tx.get(treeRef);
    if (!treeSnap.exists) {
      throw new HttpsError('not-found', 'Shared tree not found.');
    }

    const treeData = treeSnap.data() || {};
    if (treeData.isShared !== true) {
      throw new HttpsError('failed-precondition', 'Target tree is not a shared tree.');
    }

    const memberIds = Array.isArray(treeData.memberIds) ? treeData.memberIds : [];
    const isMember = treeData.ownerId === actor.uid || memberIds.includes(actor.uid);
    if (!isMember) {
      throw new HttpsError('permission-denied', 'You must join this shared tree before contributing.');
    }

    const usedIds = Array.isArray(treeData.usedContributionUserIds)
      ? treeData.usedContributionUserIds
      : [];
    const contribSnap = await tx.get(contributionRef);

    if (contribSnap.exists || usedIds.includes(actor.uid)) {
      throw new HttpsError(
        'already-exists',
        'You have already used your one contribution slot for this shared tree.'
      );
    }

    const sameTypeSnap = await tx.get(
      ornamentsCol.where('catalogId', '==', config.catalogId)
    );
    if (sameTypeSnap.size >= MAX_ORNAMENTS_PER_TYPE) {
      throw new HttpsError(
        'resource-exhausted',
        `Maximum ${MAX_ORNAMENTS_PER_TYPE} of this ornament type reached on this tree.`
      );
    }

    const contributionDoc = {
      contributionId: actor.uid,
      treeId,
      participantId: actor.uid,
      participantName: actor.name,
      participantPhotoUrl: actor.photoURL,
      ornamentId: ornamentRef.id,
      ornamentType: config.decorationType,
      catalogId: config.catalogId,
      decorationConfiguration: config,
      status: 'active',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    const ornamentDoc = {
      id: ornamentRef.id,
      decorationId: ornamentRef.id,
      contributionId: actor.uid,
      treeId,
      sharedTreeId: treeId,
      contributorId: actor.uid,
      contributorName: actor.name,
      catalogId: config.catalogId,
      shape: config.decorationType,
      decorationType: config.decorationType,
      name: config.name,
      color: config.color,
      position: config.position,
      rotation: config.rotation,
      scale: config.scale,
      metalness: config.metalness,
      roughness: config.roughness,
      status: 'active',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    tx.set(contributionRef, contributionDoc);
    tx.set(ornamentRef, ornamentDoc);
    tx.update(treeRef, {
      usedContributionUserIds: FieldValue.arrayUnion(actor.uid),
      contributorIds: FieldValue.arrayUnion(actor.uid),
      ornamentCount: FieldValue.increment(1),
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.set(
      memberRef,
      {
        uid: actor.uid,
        id: actor.uid,
        name: actor.name,
        photoURL: actor.photoURL,
        hasContributed: true,
        contributionStatus: 'active',
        contributedAt: FieldValue.serverTimestamp(),
        ornamentPreview: {
          ornamentId: ornamentRef.id,
          catalogId: config.catalogId,
          decorationType: config.decorationType,
          name: config.name,
          color: config.color,
        },
      },
      { merge: true }
    );

    return {
      contributionId: actor.uid,
      ornamentId: ornamentRef.id,
      decoration: {
        ...ornamentDoc,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    };
  });

  return { ok: true, ...result };
});

/**
 * Atomically marks a participant's contribution as deleted and removes the
 * visible ornament, WITHOUT restoring their contribution slot in usedContributionUserIds.
 */
exports.removeSharedTreeContribution = onCall(async (request) => {
  const actor = assertVerifiedAuth(request);
  const treeId = String(request.data?.treeId || '').trim();
  if (!treeId) {
    throw new HttpsError('invalid-argument', 'Shared tree ID is required.');
  }

  const treeRef = db.collection('trees').doc(treeId);
  const contributionRef = treeRef.collection('contributions').doc(actor.uid);
  const memberRef = treeRef.collection('members').doc(actor.uid);

  await db.runTransaction(async (tx) => {
    const [treeSnap, contribSnap] = await Promise.all([
      tx.get(treeRef),
      tx.get(contributionRef),
    ]);

    if (!treeSnap.exists) {
      throw new HttpsError('not-found', 'Shared tree not found.');
    }
    if (!contribSnap.exists) {
      throw new HttpsError('not-found', 'You do not have a contribution on this shared tree.');
    }

    const contrib = contribSnap.data() || {};
    if (contrib.participantId !== actor.uid) {
      throw new HttpsError('permission-denied', 'You can only remove your own contribution.');
    }
    if (contrib.status === 'deleted') {
      throw new HttpsError('failed-precondition', 'This contribution has already been deleted.');
    }

    if (contrib.ornamentId) {
      tx.delete(treeRef.collection('ornaments').doc(contrib.ornamentId));
    }

    tx.update(contributionRef, {
      status: 'deleted',
      deletedAt: FieldValue.serverTimestamp(),
      deletedBy: actor.uid,
      updatedAt: FieldValue.serverTimestamp(),
    });

    // Critical: do NOT remove actor.uid from usedContributionUserIds.
    tx.update(treeRef, {
      contributorIds: FieldValue.arrayRemove(actor.uid),
      ornamentCount: FieldValue.increment(-1),
      updatedAt: FieldValue.serverTimestamp(),
    });

    tx.set(
      memberRef,
      {
        contributionStatus: 'deleted',
        ornamentPreview: null,
      },
      { merge: true }
    );
  });

  return { ok: true, contributionId: actor.uid, status: 'deleted' };
});

/**
 * Updates position/rotation/scale/color of the participant's active ornament.
 */
exports.updateSharedTreeContribution = onCall(async (request) => {
  const actor = assertVerifiedAuth(request);
  const treeId = String(request.data?.treeId || '').trim();
  const updates = request.data?.updates || {};
  if (!treeId) {
    throw new HttpsError('invalid-argument', 'Shared tree ID is required.');
  }

  const treeRef = db.collection('trees').doc(treeId);
  const contributionRef = treeRef.collection('contributions').doc(actor.uid);

  await db.runTransaction(async (tx) => {
    const contribSnap = await tx.get(contributionRef);
    if (!contribSnap.exists) {
      throw new HttpsError('not-found', 'Contribution not found.');
    }
    const contrib = contribSnap.data() || {};
    if (contrib.participantId !== actor.uid) {
      throw new HttpsError('permission-denied', 'You can only update your own decoration.');
    }
    if (contrib.status !== 'active' || !contrib.ornamentId) {
      throw new HttpsError('failed-precondition', 'Deleted contributions cannot be edited.');
    }

    const safeUpdates = { updatedAt: FieldValue.serverTimestamp() };
    if (Array.isArray(updates.position)) {
      safeUpdates.position = sanitizeVector3(updates.position, [0, 1.5, 0.8]);
    }
    if (Array.isArray(updates.rotation)) {
      safeUpdates.rotation = sanitizeVector3(updates.rotation, [0, 0, 0]);
    }
    if (typeof updates.scale === 'number' && Number.isFinite(updates.scale)) {
      safeUpdates.scale = Math.min(2, Math.max(0.05, Number(updates.scale.toFixed(4))));
    }
    if (typeof updates.color === 'string') {
      safeUpdates.color = updates.color.slice(0, 24);
    }

    tx.update(treeRef.collection('ornaments').doc(contrib.ornamentId), safeUpdates);
    tx.update(contributionRef, {
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  return { ok: true };
});

/**
 * Returns authoritative contribution eligibility and history for the caller.
 */
exports.getContributionStatus = onCall(async (request) => {
  const actor = assertVerifiedAuth(request);
  const treeId = String(request.data?.treeId || '').trim();
  if (!treeId) {
    throw new HttpsError('invalid-argument', 'Shared tree ID is required.');
  }

  const treeRef = db.collection('trees').doc(treeId);
  const [treeSnap, contribSnap] = await Promise.all([
    treeRef.get(),
    treeRef.collection('contributions').doc(actor.uid).get(),
  ]);

  if (!treeSnap.exists) {
    throw new HttpsError('not-found', 'Shared tree not found.');
  }

  const treeData = treeSnap.data() || {};
  const memberIds = Array.isArray(treeData.memberIds) ? treeData.memberIds : [];
  const isMember = treeData.ownerId === actor.uid || memberIds.includes(actor.uid);
  if (!isMember) {
    throw new HttpsError('permission-denied', 'You are not a member of this shared tree.');
  }

  const usedIds = Array.isArray(treeData.usedContributionUserIds)
    ? treeData.usedContributionUserIds
    : [];
  const contribution = contribSnap.exists ? contribSnap.data() : null;

  return {
    isMember: true,
    hasUsedSlot: contribSnap.exists || usedIds.includes(actor.uid),
    status: contribution?.status || 'none',
    contribution,
  };
});

// ---------------------------------------------------------------------------
// Phase 5.2: Trusted Invitation Preview, Acceptance & Membership Management
// ---------------------------------------------------------------------------

async function resolveSharedTreeSnapByShareIdOrToken(shareIdOrToken) {
  const key = String(shareIdOrToken || '').trim();
  if (!key) return null;

  const directSnap = await db.collection('trees').doc(key).get();
  if (directSnap.exists && directSnap.data()?.isShared === true) {
    return directSnap;
  }

  const byShareId = await db
    .collection('trees')
    .where('isShared', '==', true)
    .where('shareId', '==', key)
    .limit(1)
    .get();
  if (!byShareId.empty) return byShareId.docs[0];

  const byToken = await db
    .collection('trees')
    .where('isShared', '==', true)
    .where('shareToken', '==', key)
    .limit(1)
    .get();
  if (!byToken.empty) return byToken.docs[0];

  return null;
}

/**
 * Returns safe invite preview metadata for /join/:shareId without exposing
 * private wishes or full member emails before the user joins.
 */
exports.getSharedTreeInvitePreview = onCall(async (request) => {
  const actor = assertVerifiedAuth(request);
  const shareId = String(request.data?.shareId || '').trim();
  const token = String(request.data?.token || '').trim();
  if (!shareId && !token) {
    throw new HttpsError('invalid-argument', 'Share ID or invitation token is required.');
  }

  let inviteDoc = null;
  if (token) {
    const directInv = await db.collection('invitations').doc(token).get();
    if (directInv.exists) {
      inviteDoc = { id: directInv.id, ...directInv.data() };
    } else {
      const tokenSnap = await db
        .collection('invitations')
        .where('token', '==', token)
        .limit(1)
        .get();
      if (!tokenSnap.empty) {
        inviteDoc = { id: tokenSnap.docs[0].id, ...tokenSnap.docs[0].data() };
      }
    }
  }

  const treeSnap = inviteDoc?.treeId
    ? await db.collection('trees').doc(inviteDoc.treeId).get()
    : await resolveSharedTreeSnapByShareIdOrToken(shareId);

  if (!treeSnap || !treeSnap.exists || treeSnap.data()?.isShared !== true) {
    throw new HttpsError('not-found', 'Shared tree invitation not found.');
  }

  const tree = treeSnap.data() || {};
  const memberIds = Array.isArray(tree.memberIds) ? tree.memberIds : [];
  const isMember = tree.ownerId === actor.uid || memberIds.includes(actor.uid);

  const callerEmail = String(request.auth.token?.email || '').trim().toLowerCase();
  if (
    inviteDoc &&
    inviteDoc.inviteeEmail &&
    callerEmail &&
    inviteDoc.inviteeEmail.toLowerCase() !== callerEmail
  ) {
    throw new HttpsError(
      'permission-denied',
      'This invitation was sent to a different email address.'
    );
  }

  return {
    tree: {
      id: treeSnap.id,
      sharedTreeId: treeSnap.id,
      shareId: tree.shareId || treeSnap.id,
      groupName: tree.groupName || tree.treeName || 'Shared Christmas Tree',
      ownerId: tree.ownerId,
      ownerName: tree.ownerName || 'Friend',
      themeId: tree.themeId || 'classic-red',
      themeLabel: tree.themeLabel || 'Classic Red & Gold',
      visibility: tree.visibility === 'public' ? 'public' : 'private',
      isShared: true,
      treeConfiguration: tree.treeConfiguration || {},
      topper: tree.topper || { type: 'none', color: '#FFD700', scale: 1 },
      lighting: tree.lighting || {},
      contributors: Array.isArray(tree.contributorIds) ? tree.contributorIds : [],
      decorations: [],
      members: isMember && Array.isArray(tree.members) ? tree.members : [],
      isMember,
    },
    invitation: inviteDoc
      ? {
          id: inviteDoc.id,
          treeId: inviteDoc.treeId,
          sharedTreeId: inviteDoc.treeId,
          status: inviteDoc.status,
          inviteeEmail: inviteDoc.inviteeEmail,
          expiresAt: inviteDoc.expiresAt || null,
        }
      : null,
  };
});

/**
 * Atomically validates an invitation (or share link) and adds the verified caller
 * to trees/{treeId}.memberIds and trees/{treeId}/members/{uid}.
 */
exports.acceptTreeInvitation = onCall(async (request) => {
  const actor = assertVerifiedAuth(request);
  const callerEmail = String(request.auth.token?.email || '').trim().toLowerCase();
  const invitationId = request.data?.invitationId
    ? String(request.data.invitationId).trim()
    : null;
  const token = request.data?.token ? String(request.data.token).trim() : null;
  const treeIdInput = request.data?.treeId ? String(request.data.treeId).trim() : null;
  const shareIdInput = request.data?.shareId ? String(request.data.shareId).trim() : null;

  let resolvedInviteRef = null;
  if (invitationId) {
    resolvedInviteRef = db.collection('invitations').doc(invitationId);
  } else if (token) {
    const tokenSnap = await db
      .collection('invitations')
      .where('token', '==', token)
      .limit(1)
      .get();
    if (tokenSnap.empty) {
      throw new HttpsError('not-found', 'Invitation token is invalid.');
    }
    resolvedInviteRef = tokenSnap.docs[0].ref;
  }

  let resolvedTreeRef = treeIdInput ? db.collection('trees').doc(treeIdInput) : null;
  if (!resolvedTreeRef && shareIdInput) {
    const matched = await resolveSharedTreeSnapByShareIdOrToken(shareIdInput);
    if (matched) resolvedTreeRef = matched.ref;
  }

  const result = await db.runTransaction(async (tx) => {
    let inviteData = null;
    if (resolvedInviteRef) {
      const invSnap = await tx.get(resolvedInviteRef);
      if (!invSnap.exists) {
        throw new HttpsError('not-found', 'Invitation could not be found.');
      }
      inviteData = invSnap.data() || {};
      if (inviteData.status !== 'pending') {
        throw new HttpsError('failed-precondition', `This invitation has already been ${inviteData.status}.`);
      }
      if (inviteData.expiresAt && Date.parse(inviteData.expiresAt) < Date.now()) {
        throw new HttpsError('failed-precondition', 'This invitation link has expired.');
      }
      if (inviteData.inviteeEmail && inviteData.inviteeEmail.toLowerCase() !== callerEmail) {
        throw new HttpsError(
          'permission-denied',
          'This invitation was sent to a different email address.'
        );
      }
      if (!resolvedTreeRef && inviteData.treeId) {
        resolvedTreeRef = db.collection('trees').doc(inviteData.treeId);
      }
    }

    if (!resolvedTreeRef) {
      throw new HttpsError('invalid-argument', 'Target shared tree could not be resolved.');
    }

    const treeSnap = await tx.get(resolvedTreeRef);
    if (!treeSnap.exists || treeSnap.data()?.isShared !== true) {
      throw new HttpsError('not-found', 'Shared tree not found.');
    }

    const treeData = treeSnap.data() || {};
    const isValidShareLink =
      Boolean(shareIdInput) &&
      (shareIdInput === treeSnap.id ||
        shareIdInput === treeData.shareId ||
        shareIdInput === treeData.shareToken);

    if (treeData.visibility === 'private' && !resolvedInviteRef && !isValidShareLink) {
      throw new HttpsError(
        'permission-denied',
        'A valid invitation or private share link is required to join this tree.'
      );
    }

    const existingMembers = Array.isArray(treeData.members) ? treeData.members : [];
    const nowIso = new Date().toISOString();
    const nextMembers = existingMembers.some((m) => (m.id || m.uid) === actor.uid)
      ? existingMembers
      : [
          ...existingMembers,
          {
            id: actor.uid,
            uid: actor.uid,
            name: actor.name,
            photoURL: actor.photoURL,
            role: treeData.ownerId === actor.uid ? 'owner' : 'member',
            joinedAt: nowIso,
          },
        ];

    tx.update(resolvedTreeRef, {
      memberIds: FieldValue.arrayUnion(actor.uid),
      members: nextMembers,
      updatedAt: FieldValue.serverTimestamp(),
    });

    tx.set(
      resolvedTreeRef.collection('members').doc(actor.uid),
      {
        uid: actor.uid,
        id: actor.uid,
        name: actor.name,
        email: callerEmail || null,
        photoURL: actor.photoURL,
        role: treeData.ownerId === actor.uid ? 'owner' : 'member',
        joinedAt: FieldValue.serverTimestamp(),
        invitedBy: inviteData?.inviterId || treeData.ownerId || null,
      },
      { merge: true }
    );

    if (resolvedInviteRef) {
      tx.update(resolvedInviteRef, {
        status: 'accepted',
        acceptedAt: FieldValue.serverTimestamp(),
        acceptedBy: actor.uid,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    return { treeId: resolvedTreeRef.id, memberId: actor.uid };
  });

  return { ok: true, ...result };
});

/**
 * Owner-only removal of a non-owner member; preserves historical contributions
 * and never restores the removed member's contribution slot.
 */
exports.removeSharedTreeMember = onCall(async (request) => {
  const actor = assertVerifiedAuth(request);
  const treeId = String(request.data?.treeId || '').trim();
  const memberUid = String(request.data?.memberUid || '').trim();
  if (!treeId || !memberUid) {
    throw new HttpsError('invalid-argument', 'Tree ID and member UID are required.');
  }

  const treeRef = db.collection('trees').doc(treeId);
  await db.runTransaction(async (tx) => {
    const treeSnap = await tx.get(treeRef);
    if (!treeSnap.exists) {
      throw new HttpsError('not-found', 'Shared tree not found.');
    }
    const data = treeSnap.data() || {};
    if (data.ownerId !== actor.uid) {
      throw new HttpsError('permission-denied', 'Only the tree owner can remove members.');
    }
    if (memberUid === data.ownerId) {
      throw new HttpsError('failed-precondition', 'The tree owner cannot be removed.');
    }

    const nextMembers = (Array.isArray(data.members) ? data.members : []).filter(
      (m) => (m.id || m.uid) !== memberUid
    );
    tx.update(treeRef, {
      memberIds: FieldValue.arrayRemove(memberUid),
      members: nextMembers,
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.delete(treeRef.collection('members').doc(memberUid));
  });

  return { ok: true, treeId, memberUid };
});

/**
 * Allows a non-owner member to leave a shared tree without deleting the tree
 * or restoring their contribution slot.
 */
exports.leaveSharedTree = onCall(async (request) => {
  const actor = assertVerifiedAuth(request);
  const treeId = String(request.data?.treeId || '').trim();
  if (!treeId) {
    throw new HttpsError('invalid-argument', 'Tree ID is required.');
  }

  const treeRef = db.collection('trees').doc(treeId);
  await db.runTransaction(async (tx) => {
    const treeSnap = await tx.get(treeRef);
    if (!treeSnap.exists) {
      throw new HttpsError('not-found', 'Shared tree not found.');
    }
    const data = treeSnap.data() || {};
    if (data.ownerId === actor.uid) {
      throw new HttpsError(
        'failed-precondition',
        'Owners cannot leave their own tree; delete it instead.'
      );
    }

    const memberIds = Array.isArray(data.memberIds) ? data.memberIds : [];
    if (!memberIds.includes(actor.uid)) {
      throw new HttpsError('permission-denied', 'You are not a member of this shared tree.');
    }

    const nextMembers = (Array.isArray(data.members) ? data.members : []).filter(
      (m) => (m.id || m.uid) !== actor.uid
    );
    tx.update(treeRef, {
      memberIds: FieldValue.arrayRemove(actor.uid),
      members: nextMembers,
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.delete(treeRef.collection('members').doc(actor.uid));
  });

  return { ok: true, treeId, memberUid: actor.uid };
});
