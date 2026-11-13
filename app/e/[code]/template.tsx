"use client";

import type { ReactNode } from "react";

import { PageTransition } from "../../_ui/page-transition";
import { AdminShortcut } from "../../_ui/admin-shortcut";
import { MasterOffering } from "../../_ui/master-offering";

export default function EventTemplate({ children }: { children: ReactNode }) {
  return (
    <>
      <MasterOffering />
      <AdminShortcut />
      <PageTransition>{children}</PageTransition>
    </>
  );
}
