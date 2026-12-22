-- The profile a user writes about themselves (docs/milestones/M9-plan.md, "Profile v1"): a
-- class line, up to three answered prompts, an optional MBTI and star sign, and a drawing.
-- One row per user, gone with the user. Everything else on the profile is calculated on read.
--
-- PUT /me/profile validates all of it (apps/api/src/profile/profile-prefs.ts); the checks here
-- are the backstop. No birthday: a star sign is picked from the list, never worked out.
--
-- shown_type is not the user's: it is the Larper type GET /me/profile last returned, kept so a
-- letter changes only past a clear margin. No ranking query reads this table.
--
-- Additive: old pods never touch it. Apply BEFORE the new API pods start.
CREATE TABLE profile_prefs (
  user_id    bigint PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  class_line text   CHECK (char_length(class_line) BETWEEN 1 AND 40),
  -- [{"id": "<prompt id>", "answer": "..."}], in the user's order.
  prompts    jsonb  NOT NULL DEFAULT '[]'
             CHECK (jsonb_typeof(prompts) = 'array' AND jsonb_array_length(prompts) <= 3),
  mbti       text   CHECK (mbti IN ('INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP',
                                    'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP')),
  star_sign  text   CHECK (star_sign IN ('aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra',
                                         'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces')),
  -- Pen and eraser strokes as numbers, never SVG, HTML or an image. json, not jsonb: it is
  -- only read and written whole, and keeps the exact text the size limit was measured on.
  drawing_style   text CHECK (drawing_style IN ('wobbly', 'paper')),
  drawing_strokes json CHECK (json_typeof(drawing_strokes) = 'array' AND octet_length(drawing_strokes::text) <= 65536),
  shown_type text   CHECK (shown_type ~ '^[BT][DN][LR][CW]$'),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((drawing_style IS NULL) = (drawing_strokes IS NULL))
);

-- No DELETE: the row goes with the user (delete_my_account). DELETE /me/history keeps it, as
-- it keeps the taste profile.
GRANT SELECT, INSERT, UPDATE ON profile_prefs TO larper_api;
