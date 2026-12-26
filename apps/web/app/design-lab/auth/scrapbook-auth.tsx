import { ClerkLoading, SignIn, SignUp } from "@clerk/nextjs";
import { DemoPanel } from "@/components/auth/try-demo";
import { AuthShell, authClasses, signInAppearance, signUpAppearance } from "@/components/front/auth.scrapbook";

/**
 * Scrapbook's sign-in or sign-up around Clerk's real form, on whichever Clerk instance this build
 * has the keys of: on a Vercel preview, the development one. Everything but the address is as in
 * app/sign-in and app/sign-up. The steps are after a #, since these pages' own paths are the lab's.
 */
export function ScrapbookAuth({ page }: { page: "sign in" | "sign up" }) {
  const up = page === "sign up";
  return (
    <AuthShell page={page} demo={!up && <DemoPanel signUpMode="restricted" classes={authClasses.demo} />}>
      <ClerkLoading>
        <p className={authClasses.loading} role="status">loading {up ? "sign-up" : "sign-in"}…</p>
      </ClerkLoading>
      {up ? <SignUp routing="hash" signInUrl="/design-lab/auth?look=scrapbook" appearance={signUpAppearance} />
        : <SignIn routing="hash" signUpUrl="/design-lab/auth/sign-up?look=scrapbook" appearance={signInAppearance("restricted")} />}
    </AuthShell>
  );
}
