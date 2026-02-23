import { useQuery } from "@tanstack/react-query";

import { slaService } from "@/services/slaService";

export function useSlaStatus() {
  return useQuery({
    queryKey: ["sla", "status"],
    queryFn: () => slaService.getStatus(),
    refetchInterval: 60_000,
  });
}

export function useSlaBreaches() {
  return useQuery({
    queryKey: ["sla", "breaches"],
    queryFn: () => slaService.getBreaches(),
    refetchInterval: 60_000,
  });
}
