"use client";

import { Entrance } from "./landing";

/** Where sign-in redirects land: the entrance with the curtains already open. */
export function LoginPage() {
  return <Entrance withCurtain={false} />;
}
