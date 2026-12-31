import birdData from './data/birds.json';
import outsideEuropeData from './data/outsideEurope.json';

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
  if (info) return { en: info.en, fr: info.fr || null, family: info.family || null };
  return { en: prettyEnglish(label), fr: null, family: null };
}


// Picks the displayed species name for the current language, without changing predictions.
// Only French and English names exist in the data; other languages fall back to English
// and then to the scientific name.
export function getSpeciesName(species, language = 'fr') {
  if (language === 'fr') return species?.fr || species?.en || species?.sci || 'Oiseau';
  return species?.en || species?.sci || 'Bird';
}

const OUTSIDE_EUROPE_SPECIES = new Set(outsideEuropeData.species);
const OUTSIDE_EUROPE_LABELS = new Set(outsideEuropeData.labels);

// True when the species is known to breed outside Europe. The geographic table
// comes from the IOC World Bird List and the EBCC Atlas of European Breeding Birds.
export function isOutsideEurope(prediction, label = prediction?.label) {
  if (!prediction) return false;
  if (prediction.sci && OUTSIDE_EUROPE_SPECIES.has(prediction.sci)) return true;
  return Boolean(label) && OUTSIDE_EUROPE_LABELS.has(normalize(label));
}

// The GBIF family table uses French names ending in -idés; other languages show Latin names.
export function getFamilyName(family, language = 'fr') {
  if (!family || language === 'fr') return family;
  if (family === 'Pélicanidés') return 'Pelecanidae';
  return family.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ides$/, 'idae');
}
