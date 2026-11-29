"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_CHURCH_DETAILS, type ChurchDetailsData } from "@/lib/church-details-data";

// Contact details reach client components (footer, contact blocks, map) through context, loaded
// once on the server in the root layout.
const ChurchDetailsContext = createContext<ChurchDetailsData>(DEFAULT_CHURCH_DETAILS);

export function ChurchDetailsProvider({ value, children }: { value: ChurchDetailsData; children: ReactNode }) {
  return <ChurchDetailsContext.Provider value={value}>{children}</ChurchDetailsContext.Provider>;
}

export function useChurchDetails() {
  return useContext(ChurchDetailsContext);
}
