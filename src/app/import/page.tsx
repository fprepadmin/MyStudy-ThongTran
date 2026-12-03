"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function ImportRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/manage?tab=json");
  }, [router]);
  return null;
}
