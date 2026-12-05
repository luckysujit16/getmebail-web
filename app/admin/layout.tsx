import { Suspense } from "react";
import StoreProvider from "./_state/StoreProvider";
import Toaster from "./Toaster";

/** Wraps the whole admin area (panel and sign-in page) in the Redux store and the toast area. */
export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      {children}
      <Suspense fallback={null}>
        <Toaster />
      </Suspense>
    </StoreProvider>
  );
}
