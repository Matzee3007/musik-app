import { Suspense } from "react";
import HandyRaum from "@/app/ui/handy-raum";

// Der Code ist erst beim Aufruf bekannt, mit Cache Components daher hinter Suspense.
export default function Raum({ params }: PageProps<"/raum/[code]">) {
  return (
    <div className="flex flex-1 flex-col">
      <Suspense>
        {params.then(({ code }) => (
          <HandyRaum code={code} />
        ))}
      </Suspense>
    </div>
  );
}
