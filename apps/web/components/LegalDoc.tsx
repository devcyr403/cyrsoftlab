import type { ReactNode } from "react";

/** Mise en page des textes légaux : colonne de lecture, titres et paragraphes. */
export function LegalDoc({ children }: { children: ReactNode }) {
  return (
    <div className="cs-chapter !pt-0">
      <div className="flex max-w-[72ch] flex-col gap-4 text-ink [&_h2]:heading-2 [&_h2]:m-0 [&_h2]:mt-8 [&_h3]:heading-3 [&_h3]:m-0 [&_h3]:mt-4 [&_li]:body [&_ol]:m-0 [&_ol]:flex [&_ol]:flex-col [&_ol]:gap-2 [&_ol]:pl-6 [&_p]:body [&_p]:m-0 [&_ul]:m-0 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-6">
        {children}
      </div>
    </div>
  );
}
