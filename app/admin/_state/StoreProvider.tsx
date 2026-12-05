"use client";

import { useState } from "react";
import { Provider } from "react-redux";
import { makeStore } from "./store";

/** One Redux store per browser tab for the admin panel. */
export default function StoreProvider({ children }: { children: React.ReactNode }) {
  const [store] = useState(makeStore);
  return <Provider store={store}>{children}</Provider>;
}
