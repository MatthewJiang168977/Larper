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
  // Downtown and Life Cafe 983, checked 22 December 2026: a page says each one closed or left.
  { id: '54bc2b2d-eb20-485d-9452-fc28dcd0884b', name: 'Life Cafe 983' }, // closed 2012
  { id: '77de61c9-ca4c-42c2-b57f-3aa2fa0c4703', name: "Mimi Cheng's Dumplings" }, // 179 2nd Ave only, closed September 2026
  { id: 'd011c054-fa5f-45ce-9cf5-86167fb70e03', name: 'Arcadia Earth' }, // out of business
  { id: '0c528157-bb50-459e-812a-891888fe7150', name: 'Bao By Kaya' }, // 124 E 14th St only; its food hall closed March 2025
  { id: 'f8111397-0b2d-4fbe-b501-3b1d5f10586a', name: 'Good Records NYC' }, // closed March 2019
  { id: '72efd521-2fee-4421-bb09-20f59855f41b', name: "Kent's Dumpling House" }, // closed July 2022
  { id: '6a3196e7-7a4b-4b71-981c-66978f63d377', name: 'New York Central Art Supply' }, // closed September 2016
  { id: 'c7b22a01-caba-4c61-b1e1-db2dde65bd00', name: "O'sullivan Antiques" }, // moved to Lexington Ave
  { id: '3109ce06-8300-4343-b087-7f42247182e4', name: 'One Zo NY' }, // closed by July 2021
  { id: '8d016590-4f27-4d4c-87dc-0842a88e25bc', name: 'Rockit Scientist Records' }, // closed April 2012
  { id: 'cc1d7d9f-5209-4c30-a168-56eaaed670b5', name: 'Shambhala Meditation Center Of New York' }, // has no fixed home now
  { id: 'e63320a7-97d1-4bca-8c60-fd9926aa0bcd', name: 'St Marks Sounds Inc' }, // closed October 2015
  { id: '6a3bdd26-65ea-4317-8cd6-033ac1d83655', name: 'St. Marks Karaoke' }, // reported as former
  { id: 'dd72d877-2408-425f-899d-7e1c2c10073e', name: 'Swiss Institute' }, // left July 2026; reopens at 250 Bowery in spring 2027
  { id: 'f44082fe-7c7f-4991-8b7f-9642002f0309', name: 'Utrecht Art Supplies' }, // a Blick store since June 2022
  { id: '8fda19e7-859a-434b-9f71-e23303d5f2e2', name: 'Ănjelly' }, // closed May 2025
  { id: '01946734-3e67-4c12-9381-76aeab491297', name: 'Sincerely, Ophelia' }, // gone by June 2026
  { id: 'c814f84f-659c-4ae1-ad10-80d823b2d1e3', name: 'Sanpoutei -gyoza & Ramen-' }, // never reopened after March 2020
  { id: '6a16d787-4bc5-4fba-b4db-553800c960a5', name: 'Marufuku Ramen' }, // closed October 2025
  { id: 'ccb26ce3-5f99-401c-b54b-d1055259f840', name: 'Kettl Tea - Bowery' }, // closed with the Bowery Market, 2025
  { id: 'cdf5c16c-0aa2-49b8-a4af-d76b2b56886d', name: 'Rai Rai Ken' }, // replaced by June 2026
  { id: '8dc1af2f-7cfb-44ce-a5ba-4155254f5653', name: 'Biang' }, // several tenants ago
  { id: '8cdfbd4f-1ee0-4b78-8d6e-5c518ec98785', name: 'Marylou' }, // closed May 2026
  { id: '174f7ddb-09ef-4b82-9ffa-6ca53e5f6f30', name: 'Nai' }, // closed November 2025
  { id: '741fa28c-1664-41b3-8bc5-859e9d369343', name: 'Cozy Soup & Burger' }, // closed June 2026
  { id: 'a5948328-7e58-4d87-83ea-2517d3c77ae8', name: 'Odessa' }, // closed July 2020
  { id: 'f9f7ba04-3928-4333-a44d-b6440c72c88e', name: 'Coyote Ugly Saloon' }, // 153 1st Ave only; moved to E 14th St
  { id: 'f2467d93-a667-4d5d-b7b4-fb6067cec5d9', name: 'Tudor Rose Antiques' }, // moved to Greenwich Ave
  { id: 'b9cd9e57-5239-4e07-8c11-daed30879e03', name: 'Corkbuzz' }, // 13 E 13th St; out of business
  // The same, but MapQuest's "permanently closed" is the only source.
  { id: 'd83c7c13-1477-4f5e-a482-6a688e34f1cf', name: 'Library Of Distilled Spirits' },
  { id: '39cce51f-2e28-486f-94c3-fa8a466e0951', name: 'Boba Guys Greenwich Village' },
  { id: '19565191-6e5c-46fe-97a9-eb38733f5551', name: 'Lazy Sundaes' }, // 11 Waverly Pl only
  { id: 'd80d2d14-c50a-401e-8aac-972a15fb61d0', name: 'Wanpo Tea Shop' }, // 37 E 8th St only
  { id: '79a80326-027d-48a5-ab8c-43327f091b24', name: 'The Braised Shop' },
  { id: 'dfae9cf1-7879-4384-a90b-c6dcc2ac455a', name: 'Kindred' },
  { id: '169298ca-b10b-4fbb-869c-2021c44928c9', name: 'Karaoke NEMO' },
];

/** Closed for now. Delete the line once the place says it is open again. */
export const CLOSED_FOR_NOW: readonly ReviewedPlace[] = [
  { id: '3afadb5b-670b-40d0-88e2-73b64e2b1cb6', name: 'Ukrainian Museum' }, // from 8 November 2026; says early 2027
];

/** Not places: labels, adverts, offices, and listings pinned far from what they name. */
export const NOT_PLACES: readonly ReviewedPlace[] = [
  { id: 'e858b0bb-aa04-49e0-84ed-7b1b46217a16', name: 'Nyc Tri-State Area' },
  { id: 'a94b64ce-41b8-4339-ad2b-7e0d5ee02a95', name: 'New York - Lower East Side' },
  { id: 'c09318fa-f4c0-4470-9ef8-336fa676e6b7', name: 'Estatua De La Libertad, New York' }, // in Midtown
  { id: '367f9a80-07f7-4115-b560-be6136675b37', name: 'Estatua De La Libertad, New York' }, // in Queens
  { id: 'a1ac233a-88a5-4cdd-92d7-2f3d8aad91a8', name: 'Croton Point Park Croton' }, // in Astoria
  { id: '21477767-e40d-40e4-b331-ab82e8faa327', name: 'Maplecrest Park Maplewood Nj' }, // in SoHo
  { id: '9c0dea4e-5745-4078-977e-33c8fa3584a4', name: 'Xuất Khẩu Lao Động Các Nước Uy Tín Nhất' }, // a job advert, filed as karaoke
  { id: 'f4c452d5-5e30-4dd7-87d3-59b111db6c6c', name: 'Mount Sinai Doctors - Centre Street' }, // filed as a wine bar
  { id: '2815e02b-e702-49db-ad5e-889cfdefd76b', name: 'K Bc Of America' }, // a wholesaler
  { id: '9b8bdb37-1f65-456b-a027-63c6abd8755d', name: 'Bullion Trading llc' }, // a gold dealer, filed as antiques
  { id: 'ac838dd1-763b-4cb5-a3f8-68263c5f50bf', name: 'The Toy Foundation' }, // an office, filed as a toy store
  { id: 'a65f6a8d-5836-45a1-80a9-96dc8c4fc51b', name: 'The Toy Foundation' }, // its other listing
  { id: '7213798b-d422-4571-aee5-6ba3d058462e', name: 'East Village Wines & Spirits' }, // a liquor store, filed as a wine bar
  { id: 'd9e59108-6ca9-4d2f-86b4-32ac86d7940b', name: 'Orchard Beach, Bronx, NY' }, // near Union Square
  { id: 'a55e5331-8ae3-4677-86d9-3276f38f132b', name: 'Parc East' }, // apartments, filed as a park
  { id: 'a57361ab-8c3d-4ec9-964f-2787a5a4e62d', name: 'Super Mario Bros.' }, // a game, filed as an arcade
  { id: '0e28b235-1e30-487c-b556-27d89ad5bbfd', name: 'The NYC Luxury Homes' }, // a realtor, filed as a craft store
  { id: 'c54b877d-28fc-436a-bad1-4621a984a1b5', name: 'Manhatten' }, // filed as a beach
];

/**
 * Open places that rule h would drop: Overture has nothing but a default score for them, but a
 * page dated 2026 shows each one running. Checked by hand, 22 December 2026.
 */
export const CHECKED_OPEN: readonly ReviewedPlace[] = [
  { id: 'eaba2eaa-4169-4a67-b9c3-151ea69e8212', name: 'MooMooChaa' },
  { id: '1707f7e6-f3b9-40f0-9626-9d38f08d4798', name: 'Vinyl Fantasy' },
  { id: '96dc8fcc-76bb-4d0e-b7fc-8f61bd653b43', name: 'MoCADA Museum' },
  { id: 'f16a8479-6a4b-41a1-8213-8bd15179000e', name: 'Rosicrucian Cultural Center Of New York City' },
  { id: '91e7103d-7dcb-4b71-9472-7eb5b9e39b2a', name: 'Manhattan Meditation Center - Brahma Kumaris' },
  { id: 'fc6f4518-543a-43e9-bae4-3f65a8cdb62e', name: 'Lucky Pig Pottery' },
  { id: '840dbc18-38a3-4295-ba57-9fae021b9abb', name: 'Golden Pastry Shop' },
  { id: 'c5546859-53bc-4686-bef7-b2fa65c53539', name: 'Selfup Cooking Classes' },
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
