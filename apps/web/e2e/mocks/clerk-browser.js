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

  window.Clerk = {
    ...resources,
    loaded: false,
    status: "loading",
    version: "e2e",
    isSignedIn: !!session,
    __internal_lastEmittedResources: resources,
    async load() {
      this.loaded = true;
      this.status = "ready";
    },
    addListener(listener, options) {
      if (!options?.skipInitialEmit) listener(resources);
      return noop;
    },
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
  };
  window.__internal_ClerkUICtor = class {};
})();
