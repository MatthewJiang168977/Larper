-- What a user kept from a visit (docs/plans/journal-stickers.md): a sticker, a one-line caption
-- and where the sticker sits on the month's page. At most one row per quest, gone with it, so
-- delete_my_history and delete_my_account already remove it.
--
-- PUT /quests/:id/sticker validates all of it; the checks here are the backstop. Postgres logs
-- the whole row, caption included, when a check fails, so the API must never be the looser of
-- the two: stickers.db.spec.ts compares both lists of types, and both caption rules for every
-- character. For the same reason, a migration that adds a type must be applied before the API
-- that accepts it.
--
-- Additive: old pods never touch it. Apply BEFORE the new API pods start: the export reads it.
CREATE TABLE kept_stickers (
  quest_id bigint PRIMARY KEY REFERENCES quests (id) ON DELETE CASCADE,
  -- NULL: skipped or removed. Names are stored for good: never rename or reuse one. The same
  -- list as apps/api/src/stickers/sticker-types.ts: 30 place types, then 12 extras.
  type text CONSTRAINT kept_stickers_type CHECK (type IN (
    'photo', 'ice-cream', 'dumpling', 'noodles', 'fish', 'deli', 'pizza', 'taco', 'pastry', 'boba',
    'tea', 'music', 'disco', 'ticket', 'game', 'sport', 'book', 'art', 'animal', 'water',
    'plant', 'mystic', 'bath', 'find', 'landmark', 'grocery', 'drink', 'coffee', 'plate', 'star',
    'blob', 'trust-me', 'made-it', 'sleepy', 'bwa', 'grumpy', 'frog-mode',
    'rat', 'cherries', 'denim-star', 'red-swirl', 'blue-swirl')),
  -- The user's words: only the journal and the export read them. The same rules as
  -- apps/api/src/text/one-line.ts: no control characters, line breaks or marks that reverse
  -- text, and something to see besides spaces and characters with no shape of their own.
  caption text
    CONSTRAINT kept_stickers_caption_length CHECK (char_length(caption) BETWEEN 1 AND 140)
    CONSTRAINT kept_stickers_caption_line CHECK (caption !~ '[\u0001-\u001F\u007F-\u009F\u2028\u2029\u202A-\u202E\u2066-\u2069]')
    CONSTRAINT kept_stickers_caption_visible CHECK (caption ~ '[^\u0020\u00A0\u00AD\u034F\u061C\u115F\u1160\u1680\u17B4\u17B5\u180B-\u180F\u2000-\u200F\u2028-\u202F\u205F-\u206F\u2800\u3000\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFF0-\uFFF8\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]'),
  -- The sticker's center, as fractions of the page. NULL: the page picks a clear spot.
  pos_x real CHECK (pos_x BETWEEN 0 AND 1),
  pos_y real CHECK (pos_y BETWEEN 0 AND 1),
  CHECK ((pos_x IS NULL) = (pos_y IS NULL))
);

-- No DELETE: removing a sticker or clearing a caption is an update.
GRANT SELECT, INSERT, UPDATE ON kept_stickers TO larper_api;
