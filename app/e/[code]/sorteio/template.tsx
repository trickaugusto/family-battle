"use client";

import type { ReactNode } from "react";

import { PageTransition } from "../../../_ui/page-transition";

export default function SorteioTemplate({ children }: { children: ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
