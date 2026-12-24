// A signed-in person's home page, in today's look. Built with NEXT_PUBLIC_LOOK=scrapbook,
// next.config.ts puts home.scrapbook.ts here instead. It's swapped, not chosen in app/page.tsx,
// because a page downloads every component it imports, shown or not.
export { QuestHome as Home } from "./quest-home";
