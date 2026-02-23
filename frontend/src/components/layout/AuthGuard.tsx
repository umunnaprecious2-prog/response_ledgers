"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { useAuth } from "@/providers/AuthProvider";
import { PageSpinner } from "@/components/ui";

export function AuthGuard({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted && !isAuthenticated) {
      router.replace("/login");
    }
  }, [mounted, isAuthenticated, router]);

  // Always render spinner during SSR and initial mount to avoid hydration mismatch
  if (!mounted || !isAuthenticated) {
    return <PageSpinner />;
  }

  return <>{children}</>;
}
