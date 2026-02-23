import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { overrideService } from "@/services/overrideService";
import type {
  OverrideApproval,
  OverrideQueryParams,
  OverrideRejection,
  OverrideRequestCreate,
} from "@/types";

export function useOverrides(params?: OverrideQueryParams) {
  return useQuery({
    queryKey: ["overrides", params],
    queryFn: () => overrideService.list(params),
  });
}

export function useCreateOverride() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: OverrideRequestCreate) =>
      overrideService.create(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["overrides"] });
      void qc.invalidateQueries({ queryKey: ["tickets"] });
    },
  });
}

export function useApproveOverride() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      overrideId,
      payload,
    }: {
      overrideId: string;
      payload: OverrideApproval;
    }) => overrideService.approve(overrideId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["overrides"] });
      void qc.invalidateQueries({ queryKey: ["tickets"] });
    },
  });
}

export function useRejectOverride() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      overrideId,
      payload,
    }: {
      overrideId: string;
      payload: OverrideRejection;
    }) => overrideService.reject(overrideId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["overrides"] });
    },
  });
}
