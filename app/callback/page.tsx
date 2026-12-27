"use client";

import { useRouter } from "next/navigation";
import Rueckruf from "@/app/ui/rueckruf";

export default function Callback() {
  const router = useRouter();
  return <Rueckruf onFertig={() => router.replace("/")} />;
}
