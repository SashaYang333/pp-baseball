"use client";

import { useEffect } from "react";
import { TimeoutFallback } from "@/components/common/TimeoutFallback";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    if (process.env.NODE_ENV === "production") {
      console.error("[RootError]", error);
    }
  }, [error]);

  return <TimeoutFallback onRetry={retry} showHeader />;
}
