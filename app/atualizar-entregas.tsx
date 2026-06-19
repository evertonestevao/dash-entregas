"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const INTERVALO_ATUALIZACAO = 5_000;

export default function AtualizarEntregas() {
  const router = useRouter();

  useEffect(() => {
    const intervalo = window.setInterval(() => {
      router.refresh();
    }, INTERVALO_ATUALIZACAO);

    return () => window.clearInterval(intervalo);
  }, [router]);

  return null;
}
