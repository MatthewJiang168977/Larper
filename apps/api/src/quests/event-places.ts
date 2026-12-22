// The reviewed list behind the trust gate's event rule (eligibility.ts, f): places that are a
// one-off or yearly event, not somewhere to visit any day.
//
// Keyed by Overture id, which survives a reload (our own place ids do not). Names are here to
// be read, and are not matched. Judged from each listing's name and category in Overture
// 2026-12-16.0; none was visited or looked up. To correct a mistake, delete its line; if the
// name rule would still catch it, add it to NOT_EVENTS.

export interface ReviewedPlace {
  id: string;
  name: string;
}

/** One-off or yearly: festivals, fairs, shows, parades, open studios. */
export const YEARLY_EVENTS: readonly ReviewedPlace[] = [
  { id: '923955ee-7c92-4478-8f8a-ddcea29d4835', name: '116th Street Festival' },
  { id: '70966fbb-342d-4abe-8496-2d442f33241c', name: 'Affordable Art Fair' },
  { id: '78035e79-bd33-42f6-bf7a-e30bbafae166', name: 'Affordable Art Fair' },
  { id: 'fbafada1-a94d-4a0d-b7f9-59c9e07523e7', name: 'Armory Show' },
  { id: '272a4db7-1411-4a74-abd8-b3a7e6e1aa6b', name: 'Armory Show' },
  { id: 'd8a649af-46dd-47b9-9499-42840d23a0e7', name: 'Affordable Art Fair & PULSE HQ' },
  { id: '9620bf83-244b-467e-8df6-1e70ecb6bc12', name: 'Affordable Art Fair @ The Tunnel' },
  { id: '2e94d6db-ea2d-46c7-a7a0-11b8df0d1cd9', name: 'Annual Children\'s Festival "the World Of Dance"' },
  { id: '8829f7d9-7d5c-4566-91f2-3b0979426dff', name: 'Art Fair 14C' },
  { id: '90d28e53-368a-44cc-866f-bfcf73a95346', name: 'BC/EFA Broadway Flea Market' },
  { id: 'c89b9a8c-22db-478f-acfe-a61f73cf2a91', name: 'Big Apple Circus' },
  { id: 'b825a8f5-437b-493c-bedb-e0392ade8b0b', name: 'Big Apple Circus' },
  { id: '147621b4-2931-4f85-b1de-d26abd5095f3', name: 'Big Apple Circus' },
  { id: 'b69ea378-edfa-4626-831e-d27640f7b5c7', name: 'Big Apple Circus' },
  { id: '35cc3cbb-ed10-4123-85ba-d6ac11a571e6', name: 'Black Women in Comedy Laff Fest' },
  { id: '3af5e2ab-8438-43fe-badd-facae12550bf', name: 'Bushwick Open Studios' },
  { id: 'f58324aa-8f36-475e-a9a5-1cc83a9ed913', name: 'Carroll Park Fair' },
  { id: 'ec4b0814-c18d-48ab-a96e-7565b2ba0573', name: 'Crossing The Line Festival' },
  { id: '78c65059-fede-4bc8-bb1b-2cba092f430a', name: 'Electric Daisy Carnival' },
  { id: '236dd501-e6a4-4399-acd0-b204db5f47ff', name: 'Ferragosto festival' },
  { id: 'cb277070-e262-484e-8d18-e0a27580cfcf', name: 'Festival of Cinema NYC' },
  { id: 'ee1533bb-973d-4e61-b02b-e2b3b9e0192d', name: 'Fine Art & Craft Fair' },
  { id: '53910ec8-bef3-41e6-bca9-2b30e372600f', name: 'Fine Art and Craft Fair' },
  { id: 'c586e7e2-d806-45d6-9615-418a104f29e2', name: 'Focus Art Fair' },
  { id: '63447662-b30d-4ce3-996e-bfa456f6a3fb', name: 'Fulton Art Fair Inc.' },
  { id: 'ffc4afbd-9550-4a36-9bc2-a0fec9a0ceae', name: 'Future Fair' },
  { id: '9fb79c77-a18e-4381-b330-eccdf1337767', name: 'Garden State Comic Fest' },
  { id: 'b58858c5-a734-48bf-addb-9839100dc4de', name: 'Garret Mountain Festival' },
  { id: '6975d46b-4c80-4df3-8050-e59077313487', name: 'Golden Door International Film Festival' },
  { id: 'a176ec34-b713-4177-99b6-594b83720082', name: 'Hamptons Fashion Week' },
  { id: 'c8fb1865-eeec-4ab2-ba67-98b392093275', name: 'Harlem Biennale' },
  { id: '61345be0-10cd-4495-a787-855c725f1bf3', name: 'High Line Open Studios' },
  { id: '5076641b-b3b3-4a07-8fa3-8c9b27e86386', name: 'Independent Art Fair' },
  { id: '6477df8a-c692-4a72-a68f-8a71c6a098cb', name: 'International African Arts Festival' },
  { id: '14562c38-c972-44c3-bcb2-2a51cf52f240', name: 'Latino International Theater Festival of New York' },
  { id: 'b5adbe78-23b3-4612-ab0f-840398ebdcdf', name: 'Montclair Jazz Festival' },
  { id: '3800667e-77b2-4f0f-9f8c-0d34196a9ed1', name: 'NADA Art Fair NYC @ Center548' },
  { id: '9739c088-e512-46cb-85e7-62a2e104840a', name: 'New York Coffee Festival' },
  { id: 'f47d7cdb-8da0-41ae-bee4-6b002f88b84f', name: 'Northeast Film Festival Horror Fest' },
  { id: '35f52463-82df-41a3-a82b-bb84ae2be60b', name: 'Ny Art Book Fair' },
  { id: '36862e9d-87a4-410b-bda6-98ab69cac818', name: 'Ny Empire State Tattoo Expo' },
  { id: 'f4a370c4-8d53-4ddd-89dc-f056cd5edd57', name: 'NYC Hip Hop Theater Festival' },
  { id: 'c90010e5-2396-4532-98a3-c1f241e567a0', name: 'Outsider Art Fair' },
  { id: '3c644a7d-361e-4085-aa12-6119601a9afb', name: 'Peterstown Cultural Festival / Festa Di San Vito' },
  { id: 'c0fe75b8-d57e-405f-bbbe-00cb98b10186', name: 'Pride of Brooklyn Homebrew Festival' },
  { id: '52cde162-7504-444e-bb76-7faaedb3f750', name: 'Printed Matter Zine Fair' },
  { id: '6220884f-3e0b-4ff4-900d-7a3438da9c25', name: 'Queens Beer Festival' },
  { id: 'bafffe03-94d1-4c41-81ef-e5bdc7618457', name: 'Satellite Art Show' },
  { id: '004372e0-6b30-4996-8414-0ae06f7acac5', name: 'SC state fair' },
  { id: 'afe39772-5a06-4d87-8262-22dd9a2dc265', name: 'Seaport Music Festival' },
  { id: 'da2e3a18-c0cd-4564-81ef-6ebd4bbbdab1', name: 'Second Ave Art Expo' },
  { id: 'e1197c86-3a75-486c-af23-855718b1a033', name: 'Seventh Heaven Street Fair' },
  { id: '6ac07973-27b1-42cd-84e1-3bd63085d43f', name: 'Spring/break Art Show' },
  { id: 'b431aa80-7fc7-437b-b04c-c85402d923c9', name: 'SPRING/BREAK Art Show' },
  { id: '7c1a653e-2804-4d71-9faf-04a43f373264', name: 'St Patricks Forest Ave parade' },
  { id: '26c28100-2b62-412c-b829-1eb5690df867', name: 'The Governors Ball Music Festival' },
  { id: '8d72b5d2-2f22-4275-835c-6eb5e4986f8f', name: 'The Great Northeast Cheese Fest' },
  { id: '1f597322-cc61-4962-a7cc-7f5fac676795', name: 'The Newtown Road Backyard Film Festival' },
  { id: '34ae3a9d-cbd4-4209-837f-1e0c70055afb', name: 'The Other Art Fair' },
  { id: '60794347-2c22-426e-8fc0-fbb96ba60fd1', name: 'U-Haul Art Fair' },
  { id: '199df0c3-319d-4bf7-8e8e-c24bafd05c4a', name: 'Van Houten Street Fair' },
  { id: '256925a8-b027-4997-b310-fa19a90b1fd9', name: 'West Chelsea Artists Open Studios' },
  { id: '9d4fdb1a-ec4d-4b3f-b5ff-ff0202716047', name: 'Winter Lantern Festival' },
];

/** Holiday markets, tree stands, light shows and winter villages: a few weeks a year, and we
 *  hold no season dates. */
export const HOLIDAY_MARKETS: readonly ReviewedPlace[] = [
  { id: 'eb80009d-1bc1-404d-a118-dd6ead52e484', name: 'Bank Of America Winter Village At Bryant Park' },
  { id: '2ec7d450-2552-4a6e-b754-634c0650db2c', name: 'Biang Biang Noodles - Herald Square Holiday Market' },
  { id: 'eb3c6036-025b-4a23-9abf-36d6750f3ba0', name: 'Columbus Circle Holiday Market' },
  { id: 'f1b75877-c588-48c9-959d-45ef6b7c90e6', name: 'Hickory Farms Holiday Market' },
  { id: '285784f1-b644-4a77-ad56-0f4dd80626a2', name: 'Le Parker Meridien Christmas Market' },
  { id: '02bf86e8-c45d-4ed4-bdcd-233f45a7ef3f', name: 'Holiday Lights At the Bronx Zoo' },
  { id: '86e3db09-9363-4e69-9225-adc967214971', name: 'SoHo Trees' },
  { id: '0e787c43-6e07-4d62-a943-b86ffbb864f8', name: 'SoHo Trees: Christmas Trees and Market' },
  { id: '5b2036f6-72be-4ced-949e-8480e9243e4f', name: 'SoHo Trees: Christmas Trees and Market' },
  { id: 'd1360f2f-a1f4-4568-b30e-e0b8f91d4239', name: 'Soho Trees' },
  { id: 'fb0cc1e8-c038-4603-bfe5-e4b2e30a72bd', name: 'Soho Trees' },
  { id: '92927a3a-63cd-4f9b-bc83-659a0b948a6d', name: 'Soho Trees: Christmas Tree Shop In Nyc' },
];

/** The name rule would block these, and should not. */
export const NOT_EVENTS: readonly ReviewedPlace[] = [
  // Its name holds "theatre festival", but it is a festival's year-round office.
  { id: '4a9b5160-ae1f-465c-b56f-2826dd1eeac9', name: 'Williamstown Theatre Festival NYC Offices' },
];
