import birdData from './data/birds.json';

const normalize = (value) => value.replace(/\s+/g, ' ').trim().toUpperCase();
const SMALL_WORDS = new Set(['and', 'of', 'the', 'in', 'a', 'an']);

function prettyEnglish(rawLabel) {
  return String(rawLabel)
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((word, index) =>
      word
        .split('-')
        .map((part) => {
          const lower = part.toLowerCase();
          if (index > 0 && SMALL_WORDS.has(lower)) return lower;
          return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
        })
        .join('-')
    )
    .join(' ');
}

export function getSpecies(rawLabel) {
  const label = String(rawLabel ?? '');
  const info = birdData[normalize(label)];
  if (info) return { en: info.en, fr: info.fr || null };
  return { en: prettyEnglish(label), fr: null };
}


// Sélectionne le nom selon la langue, sans modifier les prédictions.
export function getSpeciesName(species, language = 'fr') {
  if (language === 'en') return species?.en || species?.sci || 'Bird';
  return species?.fr || species?.en || species?.sci || 'Oiseau';
}

// Les familles françaises de la table GBIF utilisent le suffixe -idés.
export function getFamilyName(family, language = 'fr') {
  if (!family || language !== 'en') return family;
  if (family === 'Pélicanidés') return 'Pelecanidae';
  return family.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ides$/, 'idae');
}
