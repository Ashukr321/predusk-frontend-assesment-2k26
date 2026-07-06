"use client";

import { useState } from "react";
import { Provider } from "react-redux";
import { makeStore } from "@/lib/store";

export function Providers({ children }: { children: React.ReactNode }) {
  // Lazy initializer -- makeStore() runs once, on first render, not on every render.
  // (Using a ref here instead would mean reading `.current` during render, which the
  // react-hooks/refs rule correctly flags: refs aren't meant to be read during render.)
  const [store] = useState(() => makeStore());

  return <Provider store={store}>{children}</Provider>;
}
