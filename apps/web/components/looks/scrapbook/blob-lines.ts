import type { Mood } from "./art";

// Everything the blob says on the quest screen, and the face it says it with. It comments; it
// never carries news. What happened and what to do about it are always said in full beside it.
export const BLOB_LINES = {
  offered: ["smug", "ok this one's good. trust me"],
  whyNot: ["no", "fine."],
  another: ["smug", "noted. here's another one."],
  noneLeft: ["sleepy", "noted. that's all for today."],
  accepted: ["happy", "ok go. i'll wait here."],
  walking: ["happy", "this way. i'm fairly sure."],
  backup: ["idle", "a backup. i like it too."],
  done: ["happy", "you went. you actually went."],
  checking: ["idle", "hold still."],
  notThere: ["no", "you're not there yet."],
  failed: ["no", "that wasn't me."],
  locating: ["sleepy", "where are you?"],
  loading: ["sleepy", "hang on. i'm thinking."],
  surveying: ["idle", "never been here. one minute."],
  surveySlow: ["sleepy", "this is taking a while."],
  outside: ["no", "that's too far for my legs."],
  empty: ["no", "nothing here. weird."],
  newHere: ["smug", "hi. you're new."],
} satisfies Record<string, [Mood, string]>;

export type BlobLine = keyof typeof BLOB_LINES;
