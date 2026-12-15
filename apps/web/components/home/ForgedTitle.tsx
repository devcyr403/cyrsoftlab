import { Fragment } from "react";

/** Titre dont chaque mot sort de la forge l'un après l'autre (animation CSS, coupée si mouvement réduit). */
export function ForgedTitle({ text, id, className }: { text: string; id?: string; className?: string }) {
  const words = text.split(" ");
  return (
    <h1 id={id} className={className} aria-label={text}>
      {words.map((w, i) => (
        <Fragment key={i}>
          <span aria-hidden="true" className="cs-forge-word" style={{ "--i": i } as React.CSSProperties}>
            {w}
          </span>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </h1>
  );
}
