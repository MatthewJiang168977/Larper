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
  // From the rescue research, 22 December 2026. Overture's default score alone was keeping these out
  // (rule h), and a new release could change it. "Marked" means a listing site says so, nothing dated.
  { id: 'a353ad1d-b2b9-43f9-95d6-b8e2850377d0', name: 'Ayios' }, // closed end of 2017
  { id: 'e56300ac-b3c4-4a2e-ae38-1a243f0ed465', name: 'Bahr che' }, // reported closed
  { id: 'e7c7e2a5-5483-4e84-b240-27b9faa7fd21', name: 'Dinosaur Hill Toys' }, // closed November 2020
  { id: '1a246dc9-1226-49bc-b223-c03d4709112d', name: 'Far Eastern Antiques & Arts' }, // now a showroom in Yonkers
  { id: '51c55966-2a66-4f03-be31-0416cbed1375', name: "Finnerty's" }, // closed December 2020
  { id: 'ee78038a-6662-4301-899c-fc26926d61c8', name: 'Hifi' }, // closed October 2017
  { id: '70a3ec70-1b4d-4748-abe2-abda81fb2b57', name: "Hip's Road Inc" }, // The Stone, now at the New School
  { id: 'df0008a2-20b8-4dae-90c1-1fd80c346a10', name: 'Jammyland' }, // closed 2008
  { id: '839562ba-4dbe-4dd9-9b2c-7f2904bc10b3', name: 'Just Sweet Dessert House' }, // marked closed
  { id: 'e484be79-9701-47a8-8cfb-a2a2b616b6ed', name: 'La Paella' }, // replaced by February 2015
  { id: 'cd38ee04-13d8-4b06-ae17-750ed01490ec', name: 'Roland Auctions' }, // moved to Glen Cove, 2018
  { id: 'fe123b68-140c-4a38-a530-f54e9bc64199', name: "Two-Bit's Retro Arcade" }, // marked permanently closed
  { id: 'ab04afb6-1fbf-47eb-86d9-90a228090b46', name: 'Zirzamin' }, // marked closed
  { id: '0f4a3b5e-bb7b-4bbf-babb-3255b527ce73', name: 'Abigail Cafe & Wine Bar' }, // marked closed
  { id: '5be7fb23-885b-4810-b61c-cc9d0c2b43d3', name: 'Academy Restaurant' }, // closed mid-2019
  { id: '4de7d76f-4de1-4f29-b09e-4a4d6b3de288', name: 'BLK MKT Vintage' }, // shop closed July 2024; online only
  { id: 'a8afc251-2eed-423c-9b5d-04f1f8e55366', name: 'Babouche' }, // marked closed
  { id: '71d761a9-fbf4-4311-becc-0bdc46a3517b', name: 'Bar Prima' }, // marked permanently closed
  { id: '28757c7a-190b-4248-a8d0-9e392258b59e', name: 'Brooklyn Bazaar' }, // closed November 2019
  { id: '2e487d22-2ac6-48cb-b8ba-83519668e3d7', name: 'Brooklyn Vintage' }, // marked closed
  { id: 'c0bfc26a-20cc-4b6a-b5a3-3040ecb5747a', name: 'Cava Wine Bar' }, // closed early 2015
  { id: '463d59f2-b0db-4483-a04a-679e588cdd5a', name: 'Cellar Bar' }, // replaced by another bar
  { id: '9b68018a-9e0c-41c9-9537-2c3fbdaed8da', name: "Dumpling D'or" }, // marked permanently closed
  { id: '0819455c-adbc-4fdc-b928-62f226fa453d', name: 'Galaxy Comics Bay Ridge' }, // closed March 2026; the Park Slope shop is open
  { id: '903ca8be-b06a-4eb3-9b84-09e602a29cc3', name: 'Guss Pickles' }, // reported closed
  { id: '3087d572-b069-4b9c-b187-5bc2de9a2749', name: 'Ippodo Tea' }, // closed September 2022
  { id: '524910c3-b915-4666-a0b2-f47bdb961963', name: 'Jekyll & Hyde Haunted Asylum' }, // closed June 2022
  { id: 'b4046bed-866e-4331-9f6b-c31446c4ea1b', name: 'Lyric Hi Fi & Video' }, // closed April 2021
  { id: 'c58deaf2-9b68-4008-bb50-87c07c452882', name: 'Madame Poupon' }, // marked permanently closed
  { id: '7ae3d9fb-816c-4517-863d-fa3a4fe775b1', name: 'Marcha cocina bar' }, // never reopened after a fire, 2019
  { id: '2fac1b45-f4ee-489f-9a13-22f73612700b', name: 'Nickel & Diner' }, // marked permanently closed
  { id: '0f758eb0-5f84-4532-9819-3002836f3312', name: 'Obscura Antiques and Oddities' }, // closed January 2020
  { id: '550a9857-6d65-4e43-bcb0-707eced8c7cd', name: "Ozzie's Coffee & Tea - 7th Ave." }, // closed August 2011
  { id: '57f8a22c-ca63-4767-90dd-371787106e30', name: "Pelzer's Pretzels" }, // marked closed
  { id: '2e746cfc-6f89-4925-b4b3-995f7f51656b', name: 'Radiance Tea House & Books' }, // marked permanently closed
  { id: 'e43ec6fc-9ba3-4ce9-8677-3e4777d19db0', name: 'Rosé Mansion' }, // out of business
  { id: 'e03575e7-51dd-49f3-a1ef-5f6253ec541f', name: 'Rough Trade Records' }, // its stores are elsewhere
  { id: '660cbf34-cacf-492a-9be9-0a8d408a0ce0', name: 'Rue B' }, // closed October 2021
  { id: 'efeef00a-685f-47d1-81bf-a24c450ab708', name: "Saint's Alp Teahouse" }, // closed October 2015
  { id: '69469b47-5644-40a4-ad41-f708bc5c59cc', name: 'Spacecraft' }, // marked closed
  { id: '643c723f-e42c-4d1b-98e8-3602911e1096', name: 'Squishable' }, // a pop-up in December 2017
  { id: '5ef4e866-619e-4cfb-8c37-3b0587d6f21d', name: 'Tea Lounge' }, // closed December 2014
  { id: 'ffd3d301-12b8-49e4-abe0-4e9ebe51d5ab', name: 'The Candy Rush' }, // shut and replaced
  { id: '069f9693-f7a4-45fd-a48e-5686cd38992f', name: 'The Dove Parlour' }, // closed by 2016
  { id: '53ddfce6-a1dc-4cbf-b2b3-c324b235c058', name: 'The Ship' }, // marked closed
  { id: '4baacaf8-fb20-458f-accb-3cb8ae8224c3', name: 'Vanilla Sky Astoria' }, // closed by 2017
  { id: 'dc1d27a4-dbea-4b51-81bf-21028fdc4932', name: 'Vbar' }, // marked closed
  { id: '53d59a21-5a7d-4b98-9bde-6c22e4cce385', name: 'West Side Kids' }, // closed July 2025
  { id: '8bd686c3-7737-4e7a-9d39-f0fb395bc595', name: 'Zenon Taverna' }, // closed November 2021
  { id: '6671e9e4-96c3-4191-aea4-7004fc969366', name: 'tea+ cafe' }, // marked permanently closed
  // Reported closed by local news (evgrieve.com), found 22 December 2026.
  { id: '965bc893-cc0b-4c91-a6ca-0eeffe6b58b3', name: 'Hunan Slurp' }, // closed October 2026
  { id: '6e04c7fb-4eee-4dc3-8ea2-8b21189b5151', name: '886' }, // closed 31 August 2026
  { id: '8a72de5c-eba4-4957-a80a-ac128a804b95', name: 'Double Zero' }, // closed September 2026
  { id: '86f87743-a009-45f6-8eda-628073820873', name: '345 Cantina' }, // closed October 2026
  { id: 'b5e14972-ff4c-4c24-a0fd-a8930512e5b2', name: 'Two Boots Pizza East Village' }, // 42 Avenue A; closed by August 2026
  { id: '8738b0a9-41fd-4fcb-bd5e-57175125096d', name: 'Francis Kite Club' }, // space for lease August 2026
  { id: 'cf4f277f-e1d1-4d02-b809-282b40976258', name: 'Pardon My French' }, // closed May 2026
  { id: '623f359c-09f0-4742-bf92-f350906ce58f', name: 'Stoned Pizza' }, // replaced by December 2026
  { id: 'ad98f5ab-e706-4a16-aa1e-19b393b21392', name: 'Karma Gallery' }, // 188 E 2nd St only; left by August 2026
  { id: '14bd0d43-4658-4031-8624-d27ec3a95f02', name: 'White Trash' }, // reported in July 2026 as closing; not confirmed since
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
