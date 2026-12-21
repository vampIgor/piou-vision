const BASE = import.meta.env.BASE_URL;

export const SAMPLES = [
  {
    slug: 'bald-eagle',
    src: `${BASE}samples/bald-eagle.jpg`,
    name: 'Pygargue à tête blanche',
    hint: 'Rapace',
  },
  {
    slug: 'house-sparrow',
    src: `${BASE}samples/house-sparrow.jpg`,
    name: 'Moineau domestique',
    hint: 'Passereau',
  },
  {
    slug: 'mallard',
    src: `${BASE}samples/mallard.jpg`,
    name: 'Canard colvert',
    hint: "Oiseau d'eau",
  },
];
