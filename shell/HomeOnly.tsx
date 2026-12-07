"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isCurrent } from "./pages";

/** Shows `children` on the home page only, and follows the visitor as they move between pages. */
export function HomeOnly({ children }: { readonly children: ReactNode }) {
  return isCurrent("/", usePathname()) ? children : null;
}
