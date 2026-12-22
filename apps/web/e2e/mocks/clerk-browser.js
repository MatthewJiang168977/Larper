// Stands in for clerk-js, the script Clerk's React components load from Clerk's servers.
// @clerk/nextjs itself is the real one. Signed in when the session cookie is there.
(() => {
  const token = document.cookie.match(/(?:^|; )__session=([^;]+)/)?.[1];
  // useAuth() only counts a session that comes with its token's claims.
  const claims = token && JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  const user = token
    ? { id: "user_e2e", firstName: "Test", lastName: "Explorer", hasImage: false, imageUrl: "", primaryEmailAddress: null }
    : null;
  const session = token
    ? { id: "sess_e2e", status: "active", user, lastActiveToken: { jwt: { claims } }, getToken: async () => token }
    : null;
  const sessions = session ? [session] : [];
  const client = { id: "client_e2e", sessions, signedInSessions: sessions };
  const resources = { client, session, user, organization: null };
  const noop = () => {};
  const listeners = new Set();

  // What useSignIn() reads: only the one-time ticket the demo uses (e2e/demo.ts). finalize
  // leaves with a full page load; the session cookie is already set by then.
  const signIn = {
    status: "needs_identifier",
    async ticket({ ticket }) {
      if (ticket !== "e2e-demo-ticket") return { error: new Error("not the ticket the API gave") };
      signIn.status = "complete";
      return { error: null };
    },
    async finalize({ navigate }) {
      await navigate({ session, decorateUrl: (path) => new URL(path, window.location.origin).href });
      return { error: null };
    },
  };
  const signInSignal = { signIn, errors: {}, fetchStatus: "idle" };

  window.Clerk = {
    ...resources,
    loaded: false,
    status: "loading",
    version: "e2e",
    isSignedIn: !!session,
    __internal_lastEmittedResources: resources,
    __internal_state: {
      signInSignal: () => signInSignal,
      __internal_effect(effect) {
        effect();
        return noop;
      },
    },
    async load() {
      this.loaded = true;
      this.status = "ready";
    },
    addListener(listener, options) {
      if (!options?.skipInitialEmit) listener(this.__internal_lastEmittedResources);
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    // With the two hooks @clerk/nextjs gives clerk-js, so the server pages see it too.
    async signOut(callback) {
      await window.__internal_onBeforeSetActive?.("sign-out");
      for (const name of ["__session", "__client_uat"]) document.cookie = `${name}=; Max-Age=0; path=/`;
      const gone = { client: { ...client, sessions: [], signedInSessions: [] }, session: null, user: null, organization: null };
      Object.assign(this, gone, { isSignedIn: false, __internal_lastEmittedResources: gone });
      for (const listener of listeners) listener(gone);
      await callback?.();
      await window.__internal_onAfterSetActive?.();
    },
    // Of the account window, only Larper's own pages inside it: Clerk's are Clerk's to draw.
    mountUserProfile(node, props) {
      const url = window.location.pathname.slice(props.path.length + 1);
      const page = props.customPages?.find((p) => p.url === url && p.mount);
      if (!page) return;
      const content = document.createElement("div");
      node.replaceChildren(content);
      page.mount(content);
    },
    unmountUserProfile: (node) => node.replaceChildren(),
    on(event, handler, options) {
      if (event === "status" && options?.notify) handler(this.status);
    },
    off: noop,
    __internal_updateProps: noop,
    async redirectToSignIn() {
      const url = new URL("/sign-in", window.location.origin);
      url.searchParams.set("redirect_url", window.location.href);
      window.location.assign(url);
    },
    mountUserButton(node) {
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-label", "Open user menu"); // Clerk's own name for it
      button.style.cssText = "width: 44px; height: 44px";
      node.replaceChildren(button);
    },
    unmountUserButton: (node) => node.replaceChildren(),
    mountSignIn: noop,
    unmountSignIn: noop,
    mountSignUp: noop,
    unmountSignUp: noop,
  };
  window.__internal_ClerkUICtor = class {};
})();
