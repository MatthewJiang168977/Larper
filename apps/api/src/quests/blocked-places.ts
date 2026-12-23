// The lists behind the trust gate's rule g (eligibility.ts): places no confidence score or
// category keeps out. Measured on Overture 2026-12-16.0; docs/plans/quest-quality-pilot.md,
// sections 4 and 6.
//
// Places are keyed by Overture id, which survives a reload. Names there are to be read, and are
// not matched. To correct a mistake, delete its line.

import type { ReviewedPlace } from './event-places';

/** Closed for good, though Overture still lists them. */
export const CLOSED_PLACES: readonly ReviewedPlace[] = [
  { id: 'd9b85b82-ab97-4c63-be0b-1a26d977c300', name: "Bleecker Bob's Golden Oldies" }, // closed 2013
  { id: 'c77f620d-d624-442f-936b-9401f03f633f', name: 'Life Cafe - East Village' }, // closed 2011
];

/** Not places: labels, adverts, and listings pinned far from what they name. */
export const NOT_PLACES: readonly ReviewedPlace[] = [
  { id: 'e858b0bb-aa04-49e0-84ed-7b1b46217a16', name: 'Nyc Tri-State Area' },
  { id: 'a94b64ce-41b8-4339-ad2b-7e0d5ee02a95', name: 'New York - Lower East Side' },
  { id: 'c09318fa-f4c0-4470-9ef8-336fa676e6b7', name: 'Estatua De La Libertad, New York' }, // in Midtown
  { id: '367f9a80-07f7-4115-b560-be6136675b37', name: 'Estatua De La Libertad, New York' }, // in Queens
  { id: 'a1ac233a-88a5-4cdd-92d7-2f3d8aad91a8', name: 'Croton Point Park Croton' }, // in Astoria
  { id: '21477767-e40d-40e4-b331-ab82e8faa327', name: 'Maplecrest Park Maplewood Nj' }, // in SoHo
  { id: '9c0dea4e-5745-4078-977e-33c8fa3584a4', name: 'Xuất Khẩu Lao Động Các Nước Uy Tín Nhất' }, // a job advert, filed as karaoke
  { id: 'f4c452d5-5e30-4dd7-87d3-59b111db6c6c', name: 'Mount Sinai Doctors - Centre Street' }, // filed as a wine bar
];

/**
 * Words that say it is a service, not somewhere to go, whatever the category. Matched as whole
 * words on normalizeName(), which folds accents ("Nutrición").
 */
export const JUNK_NAME_TERMS: readonly { term: string; why: string }[] = [
  { term: 'herbalife', why: 'nutrition clubs, filed as juice bars, cafes and tea rooms' },
  { term: 'nutrition', why: 'the same clubs, and supplement shops' },
  { term: 'nutricion', why: 'the same, in Spanish' },
  { term: 'massage', why: 'massage parlors, filed as spas and even as a restaurant' },
  { term: 'nuru', why: 'sex work; one was a Midtown quest, filed as a sauna' },
  { term: 'bodywork', why: 'massage' },
  { term: 'virtual kitchen', why: 'delivery only: nowhere to go' },
  { term: 'laser hair removal', why: 'clinics' },
];

/**
 * The same, but bars and other venues use these as names ("The Rusty Nail", a cocktail bar behind
 * a barber shop), so rule d's venue exceptions apply.
 */
export const JUNK_NAME_TERMS_UNLESS_VENUE: readonly { term: string; why: string }[] = [
  { term: 'nail', why: 'nail salons, filed as fragrance shops' },
  { term: 'nails', why: 'the same' },
  { term: 'hair salon', why: 'filed as fragrance shops; "candy" in the name tagged some as candy' },
  { term: 'beauty salon', why: 'the same' },
  { term: 'barber shop', why: 'the same' },
  { term: 'barbershop', why: 'the same' },
  { term: 'aesthetics', why: 'skin clinics' },
  { term: 'smoke shop', why: 'age-restricted; the category block only sees tobacco_shop' },
  { term: 'vape', why: 'the same' },
  { term: 'cannabis', why: 'the same' },
  { term: 'dispensary', why: 'the same' },
];
