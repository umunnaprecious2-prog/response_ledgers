import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { policyService } from "@/services/policyService";
import type { PolicyCreateRequest } from "@/types";

export function usePolicies() {
  return useQuery({
    queryKey: ["policies"],
    queryFn: () => policyService.list(),
  });
}

export function useCreatePolicy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: PolicyCreateRequest) =>
      policyService.create(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["policies"] });
    },
  });
}

export function useActivatePolicy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (policyId: string) => policyService.activate(policyId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["policies"] });
    },
  });
}
