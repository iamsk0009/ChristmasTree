import treeClassicImg from '../assets/trees/classic-christmas-tree.jpg';
import treeSnowyImg from '../assets/trees/snowy-christmas-tree.jpg';
import treeLuxuryImg from '../assets/trees/luxury-christmas-tree.jpg';
import treeSlimImg from '../assets/trees/slim-christmas-tree.jpg';
import treeTraditionalImg from '../assets/trees/traditional-christmas-tree.jpg';
import treeModernImg from '../assets/trees/modern-christmas-tree.jpg';

import themeClassicRedImg from '../assets/themes/classic-red.jpg';
import themeWinterSnowImg from '../assets/themes/winter-snow.jpg';
import themeGoldenGlowImg from '../assets/themes/golden-glow.jpg';
import themeCandyLandImg from '../assets/themes/candy-land.jpg';

export const TREE_OPTIONS = [
  {
    id: 'classic-tree',
    name: 'Classic Christmas Tree',
    shortName: 'Classic',
    description: 'Timeless full-bodied fir with warm golden lights.',
    foliageColor: '#176B38',
    previewImage: treeClassicImg,
  },
  {
    id: 'snowy-tree',
    name: 'Snowy Christmas Tree',
    shortName: 'Snowy',
    description: 'Frosted alpine spruce dusted in fresh winter snow.',
    foliageColor: '#2B5B53',
    previewImage: treeSnowyImg,
  },
  {
    id: 'luxury-tree',
    name: 'Luxury Christmas Tree',
    shortName: 'Luxury',
    description: 'Grand evergreen glowing with champagne gold lights.',
    foliageColor: '#0F4C29',
    previewImage: treeLuxuryImg,
  },
  {
    id: 'slim-tree',
    name: 'Slim Christmas Tree',
    shortName: 'Slim',
    description: 'Refined narrow silhouette tailored for cozy spaces.',
    foliageColor: '#1B5E5A',
    previewImage: treeSlimImg,
  },
  {
    id: 'traditional-tree',
    name: 'Traditional Christmas Tree',
    shortName: 'Traditional',
    description: 'Warm woodland pine with crimson and gold charm.',
    foliageColor: '#1E5631',
    previewImage: treeTraditionalImg,
  },
  {
    id: 'modern-tree',
    name: 'Modern Christmas Tree',
    shortName: 'Modern',
    description: 'Crisp sculptural tiers with warm micro-lights.',
    foliageColor: '#2D6A4F',
    previewImage: treeModernImg,
  },
];

export const THEME_OPTIONS = [
  {
    id: 'classic-red',
    name: 'Classic Red',
    description: 'Traditional red & green with warm golden lights.',
    previewImage: themeClassicRedImg,
    colors: {
      primary: '#176B38',
      accent: '#B91C1C',
      gold: '#D6AD43',
      backdropFrom: '#1a2e22',
      backdropTo: '#06150f',
      glow: 'rgba(214, 173, 67, 0.32)',
    },
    swatches: ['#176B38', '#B91C1C', '#D6AD43'],
  },
  {
    id: 'winter-snow',
    name: 'Winter Snow',
    description: 'Snowy atmosphere with silver and icy-blue glow.',
    previewImage: themeWinterSnowImg,
    colors: {
      primary: '#2C5E6B',
      accent: '#93C5FD',
      gold: '#E2E8F0',
      backdropFrom: '#142c44',
      backdropTo: '#06121f',
      glow: 'rgba(147, 197, 253, 0.34)',
    },
    swatches: ['#2C5E6B', '#93C5FD', '#E2E8F0'],
  },
  {
    id: 'golden-glow',
    name: 'Golden Glow',
    description: 'Champagne gold lights and warm ambient luxury.',
    previewImage: themeGoldenGlowImg,
    colors: {
      primary: '#0F4C29',
      accent: '#D6AD43',
      gold: '#FDE68A',
      backdropFrom: '#292011',
      backdropTo: '#09140e',
      glow: 'rgba(253, 230, 138, 0.36)',
    },
    swatches: ['#0F4C29', '#D6AD43', '#FDE68A'],
  },
  {
    id: 'candy-land',
    name: 'Candy Land',
    description: 'Playful multicolor ornaments and festive lights.',
    previewImage: themeCandyLandImg,
    colors: {
      primary: '#1D6B42',
      accent: '#E11D48',
      gold: '#38BDF8',
      backdropFrom: '#2b1829',
      backdropTo: '#071411',
      glow: 'rgba(244, 114, 182, 0.30)',
    },
    swatches: ['#E11D48', '#38BDF8', '#FACC15'],
  },
];
