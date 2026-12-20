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

export const SAMPLE_CREDITS =
  'Photos d’exemple : Saffron Blaze (CC BY-SA 3.0), Rhododendrites (CC BY-SA 4.0), Acarpentier (CC BY 3.0) — via Wikimedia Commons.';
