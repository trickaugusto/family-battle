"use client";

import type { ReactNode } from "react";

import { PageTransition } from "../../_ui/page-transition";

export default function EventTemplate({ children }: { children: ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
