"use client";

import type { ReactNode } from "react";

import { PageTransition } from "../../_ui/page-transition";
import { MasterOffering } from "../../_ui/master-offering";

export default function EventTemplate({ children }: { children: ReactNode }) {
  return (
    <>
      <MasterOffering />
      <PageTransition>{children}</PageTransition>
    </>
  );
}
