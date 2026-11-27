export const SIMULATED_CURRENT_USER = {
  id: 'user-local',
  name: 'You',
  email: 'you@christmastree.app',
};

// Helper to generate deterministic, stable surface coordinates along the tree cone
function treePos(y, angle, treeHeight = 4.15, maxRadius = 1.38) {
  const t = Math.min(1, Math.max(0, (y - 0.6) / (treeHeight - 0.6)));
  const r = Math.max(0.2, Math.pow(1 - t, 0.82) * maxRadius * 0.96);
  return [
    Number((Math.cos(angle) * r).toFixed(3)),
    Number(y.toFixed(3)),
    Number((Math.sin(angle) * r).toFixed(3)),
  ];
}

function giftPos(angle, r = 1.05) {
  return [
    Number((Math.cos(angle) * r).toFixed(3)),
    0,
    Number((Math.sin(angle) * r).toFixed(3)),
  ];
}

function buildDecorations(sharedTreeId, specs) {
  return specs.map((s, idx) => {
    const num = String(idx + 1).padStart(3, '0');
    const isGift = s.type === 'gift';
    return {
      decorationId: `${sharedTreeId}-dec-${num}`,
      sharedTreeId,
      contributorId: `${sharedTreeId}-user-${num}`,
      contributorName: s.contributor,
      decorationType: s.type,
      color: s.color,
      position: isGift ? giftPos(s.angle, s.r ?? 1.05) : treePos(s.y, s.angle),
      rotation: [0, Number((-s.angle + Math.PI / 2).toFixed(3)), 0],
      scale: s.scale ?? (isGift ? 0.33 : 0.16),
      createdAt: `2026-11-${String(10 + (idx % 16)).padStart(2, '0')}T12:00:00Z`,
    };
  });
}

const squadDecorations = buildDecorations('shared-christmas-squad', [
  { contributor: 'Ayaan', type: 'bauble', color: '#D92626', y: 1.0, angle: 0.2 },
  { contributor: 'Maya', type: 'bauble', color: '#E6C35C', y: 1.15, angle: 1.3 },
  { contributor: 'Liam', type: 'bell', color: '#D6AD43', y: 1.32, angle: 2.4 },
  { contributor: 'Zara', type: 'bauble', color: '#D92626', y: 1.48, angle: 3.5 },
  { contributor: 'Noah', type: 'star', color: '#FACC15', y: 1.65, angle: 4.6 },
  { contributor: 'Aria', type: 'bauble', color: '#E6C35C', y: 1.82, angle: 5.7 },
  { contributor: 'Ethan', type: 'bauble', color: '#D92626', y: 1.98, angle: 0.8 },
  { contributor: 'Chloe', type: 'bell', color: '#D6AD43', y: 2.15, angle: 1.9 },
  { contributor: 'Omar', type: 'bauble', color: '#D92626', y: 2.32, angle: 3.0 },
  { contributor: 'Elena', type: 'star', color: '#FACC15', y: 2.5, angle: 4.1 },
  { contributor: 'Lucas', type: 'bauble', color: '#E6C35C', y: 2.68, angle: 5.2 },
  { contributor: 'Nina', type: 'bauble', color: '#D92626', y: 2.86, angle: 0.4 },
  { contributor: 'Sam', type: 'bow', color: '#D92626', y: 3.04, angle: 2.2 },
  { contributor: 'Priya', type: 'bauble', color: '#E6C35C', y: 3.22, angle: 4.0 },
  { contributor: 'Leo', type: 'gift', color: '#B91C1C', angle: 0.5, scale: 0.35 },
  { contributor: 'Hana', type: 'gift', color: '#D6AD43', angle: 2.0, scale: 0.34 },
  { contributor: 'Dev', type: 'gift', color: '#B91C1C', angle: 3.6, scale: 0.33 },
  { contributor: 'Sofia', type: 'gift', color: '#15803D', angle: 5.1, scale: 0.32 },
]);

const winterDecorations = buildDecorations('shared-winter-crew', [
  { contributor: 'Sara', type: 'bauble', color: '#E2E8F0', y: 1.05, angle: 0.5 },
  { contributor: 'Kai', type: 'bauble', color: '#93C5FD', y: 1.25, angle: 1.7 },
  { contributor: 'Mila', type: 'star', color: '#E2E8F0', y: 1.5, angle: 2.9 },
  { contributor: 'Finn', type: 'bauble', color: '#F8FAFC', y: 1.75, angle: 4.1 },
  { contributor: 'Vera', type: 'bauble', color: '#93C5FD', y: 2.0, angle: 5.3 },
  { contributor: 'Owen', type: 'star', color: '#BAE6FD', y: 2.25, angle: 0.9 },
  { contributor: 'Tessa', type: 'bauble', color: '#E2E8F0', y: 2.52, angle: 2.3 },
  { contributor: 'Jude', type: 'bauble', color: '#93C5FD', y: 2.8, angle: 3.8 },
  { contributor: 'Clara', type: 'bauble', color: '#F8FAFC', y: 3.08, angle: 5.0 },
  { contributor: 'Max', type: 'gift', color: '#E2E8F0', angle: 0.6, scale: 0.34 },
  { contributor: 'Isla', type: 'gift', color: '#3B82F6', angle: 2.6, scale: 0.32 },
  { contributor: 'Nolan', type: 'gift', color: '#CBD5E1', angle: 4.5, scale: 0.32 },
]);

const snowBuddiesDecorations = buildDecorations('shared-snow-buddies', [
  { contributor: 'Rohan', type: 'bauble', color: '#DC2626', y: 1.05, angle: 0.3 },
  { contributor: 'Anya', type: 'bauble', color: '#F8FAFC', y: 1.3, angle: 1.5 },
  { contributor: 'Kiran', type: 'candycane', color: '#EF4444', y: 1.6, angle: 2.7 },
  { contributor: 'Mei', type: 'bauble', color: '#DC2626', y: 1.9, angle: 3.9 },
  { contributor: 'Theo', type: 'bow', color: '#DC2626', y: 2.2, angle: 5.1 },
  { contributor: 'Tara', type: 'bauble', color: '#F8FAFC', y: 2.5, angle: 0.9 },
  { contributor: 'Ben', type: 'candycane', color: '#EF4444', y: 2.8, angle: 2.4 },
  { contributor: 'Sana', type: 'bauble', color: '#DC2626', y: 3.05, angle: 4.1 },
  { contributor: 'Yusuf', type: 'gift', color: '#B91C1C', angle: 0.9, scale: 0.34 },
  { contributor: 'Ria', type: 'gift', color: '#F8FAFC', angle: 3.4, scale: 0.32 },
]);

const goldenGlowDecorations = buildDecorations('shared-golden-glow', [
  { contributor: 'Neha', type: 'bauble', color: '#D6AD43', y: 1.1, angle: 0.4 },
  { contributor: 'Arjun', type: 'star', color: '#FDE68A', y: 1.4, angle: 1.8 },
  { contributor: 'Kavya', type: 'bell', color: '#D6AD43', y: 1.75, angle: 3.2 },
  { contributor: 'Rishi', type: 'bauble', color: '#FACC15', y: 2.1, angle: 4.6 },
  { contributor: 'Dia', type: 'bauble', color: '#FDE68A', y: 2.45, angle: 0.9 },
  { contributor: 'Kabir', type: 'star', color: '#D6AD43', y: 2.8, angle: 2.7 },
  { contributor: 'Ira', type: 'bauble', color: '#FACC15', y: 3.1, angle: 4.9 },
  { contributor: 'Veer', type: 'gift', color: '#D6AD43', angle: 1.1, scale: 0.34 },
  { contributor: 'Anvi', type: 'gift', color: '#FDE68A', angle: 4.0, scale: 0.32 },
]);

const evergreenDecorations = buildDecorations('shared-evergreen-circle', [
  { contributor: 'Olivia', type: 'bauble', color: '#D92626', y: 1.02, angle: 0.3 },
  { contributor: 'Mason', type: 'star', color: '#FACC15', y: 1.25, angle: 1.5 },
  { contributor: 'Emma', type: 'bauble', color: '#E6C35C', y: 1.48, angle: 2.7 },
  { contributor: 'Liam', type: 'bell', color: '#D6AD43', y: 1.72, angle: 3.9 },
  { contributor: 'Sophia', type: 'bauble', color: '#D92626', y: 1.96, angle: 5.1 },
  { contributor: 'Noah', type: 'bow', color: '#D92626', y: 2.2, angle: 0.8 },
  { contributor: 'Ava', type: 'bauble', color: '#E6C35C', y: 2.45, angle: 2.2 },
  { contributor: 'Elijah', type: 'star', color: '#FACC15', y: 2.7, angle: 3.6 },
  { contributor: 'Mia', type: 'bauble', color: '#D92626', y: 2.95, angle: 5.0 },
  { contributor: 'James', type: 'candycane', color: '#EF4444', y: 3.18, angle: 1.1 },
  { contributor: 'Amelia', type: 'bauble', color: '#E6C35C', y: 3.35, angle: 4.1 },
  { contributor: 'Lucas', type: 'gift', color: '#B91C1C', angle: 0.7, scale: 0.34 },
  { contributor: 'Harper', type: 'gift', color: '#D6AD43', angle: 2.4, scale: 0.33 },
  { contributor: 'Henry', type: 'gift', color: '#15803D', angle: 4.1, scale: 0.32 },
  { contributor: 'Evelyn', type: 'gift', color: '#B91C1C', angle: 5.5, scale: 0.33 },
]);

function buildInitialMembers(ownerId, ownerName, decorations, extraMembers = []) {
  const members = [
    {
      id: ownerId,
      name: ownerName,
      role: 'owner',
      joinedAt: '2026-11-01T10:00:00Z',
    },
  ];
  const seen = new Set([ownerId]);

  decorations.forEach((d) => {
    if (!seen.has(d.contributorId)) {
      seen.add(d.contributorId);
      members.push({
        id: d.contributorId,
        name: d.contributorName,
        role: 'member',
        joinedAt: d.createdAt || '2026-11-10T12:00:00Z',
      });
    }
  });

  extraMembers.forEach((m) => {
    if (!seen.has(m.id)) {
      seen.add(m.id);
      members.push({
        id: m.id,
        name: m.name,
        role: 'member',
        joinedAt: m.joinedAt || '2026-11-24T12:00:00Z',
      });
    }
  });

  return members;
}

export const DEFAULT_SHARED_INVITATIONS = [
  {
    id: 'inv_seed_1',
    sharedTreeId: 'shared-christmas-squad',
    email: 'alex@festive.app',
    status: 'pending',
    createdAt: '2026-11-25T09:00:00Z',
  },
  {
    id: 'inv_seed_2',
    sharedTreeId: 'shared-winter-crew',
    email: 'nora@winter.app',
    status: 'pending',
    createdAt: '2026-11-25T11:30:00Z',
  },
];

export const DEFAULT_SHARED_TREES = [
  {
    id: 'shared-christmas-squad',
    sharedTreeId: 'shared-christmas-squad',
    shareId: 'christmas-squad-2026',
    groupName: 'Christmas Squad',
    themeId: 'classic-red',
    themeLabel: 'Classic Red & Gold',
    ownerId: 'user-ayaan',
    ownerName: 'Ayaan Khan',
    visibility: 'private',
    published: true,
    lastUpdated: '26 Nov 2026',
    updatedAt: '2026-11-26T09:00:00Z',
    updatedTs: 1795651200000,
    treeConfiguration: {
      treeStyle: 'classic',
      foliageColor: '#176B38',
      colorModified: false,
      trunkColor: '#4E3524',
      scale: 1,
      widthScale: 1,
      frostAmount: 0.04,
    },
    topper: { type: 'golden-star', color: '#FACC15', scale: 1.05 },
    lighting: {
      enabled: true,
      style: 'golden-glow',
      colors: ['#FFD166', '#FFF3D6'],
      color: '#FFD166',
      brightness: 1.65,
    },
    contributors: squadDecorations.map((d) => d.contributorId),
    usedContributionUserIds: squadDecorations.map((d) => d.contributorId),
    members: buildInitialMembers('user-ayaan', 'Ayaan Khan', squadDecorations, [
      { id: SIMULATED_CURRENT_USER.id, name: SIMULATED_CURRENT_USER.name },
      { id: 'shared-christmas-squad-wait-1', name: 'Riya' },
    ]),
    decorations: squadDecorations,
  },
  {
    id: 'shared-winter-crew',
    sharedTreeId: 'shared-winter-crew',
    shareId: 'winter-crew-2026',
    groupName: 'Winter Crew',
    themeId: 'winter-snow',
    themeLabel: 'Frosted Silver',
    ownerId: 'user-sara',
    ownerName: 'Sara Ali',
    visibility: 'public',
    published: true,
    lastUpdated: '25 Nov 2026',
    updatedAt: '2026-11-25T14:00:00Z',
    updatedTs: 1795564800000,
    treeConfiguration: {
      treeStyle: 'snowy',
      foliageColor: '#1C4D3E',
      colorModified: true,
      trunkColor: '#4A372C',
      scale: 1,
      widthScale: 1,
      frostAmount: 0.85,
    },
    topper: { type: 'silver-star', color: '#E2E8F0', scale: 1.05 },
    lighting: {
      enabled: true,
      style: 'cool-white',
      colors: ['#E0F2FE', '#BAE6FD'],
      color: '#BAE6FD',
      brightness: 1.6,
    },
    contributors: winterDecorations.map((d) => d.contributorId),
    usedContributionUserIds: winterDecorations.map((d) => d.contributorId),
    members: buildInitialMembers('user-sara', 'Sara Ali', winterDecorations, [
      { id: 'shared-winter-crew-wait-1', name: 'Lucas' },
    ]),
    decorations: winterDecorations,
  },
  {
    id: 'shared-snow-buddies',
    sharedTreeId: 'shared-snow-buddies',
    shareId: 'snow-buddies-2026',
    groupName: 'Snow Buddies',
    themeId: 'classic-red',
    themeLabel: 'Traditional Festive',
    ownerId: 'user-rohan',
    ownerName: 'Rohan Mehta',
    visibility: 'private',
    published: false,
    lastUpdated: '24 Nov 2026',
    updatedAt: '2026-11-24T12:00:00Z',
    updatedTs: 1795478400000,
    treeConfiguration: {
      treeStyle: 'traditional',
      foliageColor: '#0F4C29',
      colorModified: true,
      trunkColor: '#3D2817',
      scale: 1,
      widthScale: 0.96,
      frostAmount: 0.2,
    },
    topper: { type: 'golden-bow', color: '#D6AD43', scale: 1 },
    lighting: {
      enabled: true,
      style: 'warm-white',
      colors: ['#FFF3D6', '#FDE68A'],
      color: '#FFF3D6',
      brightness: 1.55,
    },
    contributors: snowBuddiesDecorations.map((d) => d.contributorId),
    usedContributionUserIds: snowBuddiesDecorations.map((d) => d.contributorId),
    members: buildInitialMembers('user-rohan', 'Rohan Mehta', snowBuddiesDecorations, [
      { id: SIMULATED_CURRENT_USER.id, name: SIMULATED_CURRENT_USER.name },
    ]),
    decorations: snowBuddiesDecorations,
  },
  {
    id: 'shared-golden-glow',
    sharedTreeId: 'shared-golden-glow',
    shareId: 'golden-glow-2026',
    groupName: 'Golden Glow',
    themeId: 'golden-glow',
    themeLabel: 'Elegant Gold',
    ownerId: 'user-neha',
    ownerName: 'Neha Sharma',
    visibility: 'public',
    published: false,
    lastUpdated: '22 Nov 2026',
    updatedAt: '2026-11-22T10:00:00Z',
    updatedTs: 1795305600000,
    treeConfiguration: {
      treeStyle: 'luxury',
      foliageColor: '#1E5631',
      colorModified: true,
      trunkColor: '#4E3524',
      scale: 1,
      widthScale: 1.04,
      frostAmount: 0.08,
    },
    topper: { type: 'golden-star', color: '#FACC15', scale: 1.05 },
    lighting: {
      enabled: true,
      style: 'golden-glow',
      colors: ['#FFD166', '#F59E0B'],
      color: '#FFD166',
      brightness: 1.7,
    },
    contributors: goldenGlowDecorations.map((d) => d.contributorId),
    usedContributionUserIds: goldenGlowDecorations.map((d) => d.contributorId),
    members: buildInitialMembers('user-neha', 'Neha Sharma', goldenGlowDecorations, [
      { id: 'shared-golden-glow-wait-1', name: 'Aarav' },
    ]),
    decorations: goldenGlowDecorations,
  },
  {
    id: 'shared-evergreen-circle',
    sharedTreeId: 'shared-evergreen-circle',
    shareId: 'evergreen-circle-2026',
    groupName: 'Evergreen Circle',
    themeId: 'classic-red',
    themeLabel: 'Classic Red & Gold',
    ownerId: 'user-olivia',
    ownerName: 'Olivia Brooks',
    visibility: 'public',
    published: true,
    lastUpdated: '26 Nov 2026',
    updatedAt: '2026-11-26T08:00:00Z',
    updatedTs: 1795647600000,
    treeConfiguration: {
      treeStyle: 'classic',
      foliageColor: '#166534',
      colorModified: true,
      trunkColor: '#4E3524',
      scale: 1,
      widthScale: 1,
      frostAmount: 0.12,
    },
    topper: { type: 'golden-star', color: '#FACC15', scale: 1.08 },
    lighting: {
      enabled: true,
      style: 'golden-glow',
      colors: ['#FFD166', '#FFF3D6'],
      color: '#FFD166',
      brightness: 1.7,
    },
    contributors: evergreenDecorations.map((d) => d.contributorId),
    usedContributionUserIds: evergreenDecorations.map((d) => d.contributorId),
    members: buildInitialMembers('user-olivia', 'Olivia Brooks', evergreenDecorations, [
      { id: 'shared-evergreen-wait-1', name: 'Chloe' },
    ]),
    decorations: evergreenDecorations,
  },
];
