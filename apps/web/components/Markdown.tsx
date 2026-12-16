import ReactMarkdown from "react-markdown";

/**
 * Texte Markdown saisi dans l'admin (pages légales). Rendu côté serveur ; le HTML brut est ignoré
 * et les liens javascript: sont neutralisés par react-markdown. Liens soulignés (contraste axe).
 */
export function Markdown({ children }: { children: string }) {
  return (
    <ReactMarkdown
      components={{
        a: ({ href, children: c }) => {
          const externe = !!href && /^https?:/.test(href);
          return (
            <a
              href={href}
              className="cs-focusable text-ember-text underline"
              {...(externe ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            >
              {c}
            </a>
          );
        },
        h1: ({ children: c }) => <h2>{c}</h2>,
      }}
    >
      {children}
    </ReactMarkdown>
  );
}
