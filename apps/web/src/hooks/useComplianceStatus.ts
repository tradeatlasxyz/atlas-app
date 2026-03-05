"use client";

import { useQuery } from "@tanstack/react-query";

interface ComplianceStatus {
  countryCode: string | null;
  isRestricted: boolean;
  restrictedJurisdictions: string[];
}

const fetchComplianceStatus = async (): Promise<ComplianceStatus> => {
  const response = await fetch("/api/compliance/status", {
    method: "GET",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to fetch compliance status");
  }

  return response.json();
};

export function useComplianceStatus() {
  return useQuery({
    queryKey: ["compliance-status"],
    queryFn: fetchComplianceStatus,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}
