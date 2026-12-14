/**
 * Rewrite the address in place (the map's settings, a collection's filters) without a navigation. The current
 * history state is passed back as it is: the router marks its own entries there, and an entry written this way is
 * left alone by it. (A bare replaceState(null, …) is read by the router as a navigation and can cancel one that is
 * under way, such as closing a file.)
 */
export const setAddress = (url: string | URL) => window.history.replaceState(window.history.state, "", url);
