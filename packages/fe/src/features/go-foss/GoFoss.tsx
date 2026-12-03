import { isValidElement, useEffect, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import it from "./content/it.md?raw";
import en from "./content/en.md?raw";
import diagramIt from "./assets/diagram-it.svg";
import diagramEn from "./assets/diagram-en.svg";
import dockerIt from "./assets/docker-it.svg";
import dockerEn from "./assets/docker-en.svg";
import imager from "./assets/imager.webp";
import navidromeLogin from "./assets/navidrome-login.webp";
import slskdLogin from "./assets/slskd-login.webp";
import navidromeLibrary from "./assets/navidrome.webp";
import symfonium from "./assets/symfonium.webp";

const guides = { it, en } as const;
type Lang = keyof typeof guides;

const tocTitle: Record<Lang, string> = { it: "indice", en: "contents" };
const libraryAlt: Record<Lang, string> = {
  it: "la libreria musicale nell'interfaccia web di navidrome",
  en: "the music library in the navidrome web interface",
};

// "Cos'è e come funziona" -> "cose-e-come-funziona", used for heading ids and toc links
function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node))
    return textOf(node.props.children);
  return "";
}

// split the guide into the intro (before the first section) and the sections,
// collecting the "## " headings outside code blocks for the table of contents
function parseGuide(markdown: string) {
  const lines = markdown.split("\n");
  const headings: string[] = [];
  let inCode = false;
  let firstSection = lines.length;

  lines.forEach((line, i) => {
    if (line.trimStart().startsWith("```")) inCode = !inCode;
    if (!inCode && line.startsWith("## ")) {
      headings.push(line.slice(3).trim());
      if (firstSection === lines.length) firstSection = i;
    }
  });

  return {
    intro: lines.slice(0, firstSection).join("\n"),
    body: lines.slice(firstSection).join("\n"),
    headings,
  };
}

// images referenced by file name in the markdown, resolved to the bundled url
// (with their size, so the page doesn't shift while they load)
const images: Record<
  string,
  { src: string; width: number; height: number; className?: string }
> = {
  "diagram-it.svg": { src: diagramIt, width: 680, height: 590 },
  "diagram-en.svg": { src: diagramEn, width: 680, height: 590 },
  "docker-it.svg": { src: dockerIt, width: 680, height: 330 },
  "docker-en.svg": { src: dockerEn, width: 680, height: 330 },
  "imager.webp": { src: imager, width: 680, height: 482 },
  "navidrome-login.webp": { src: navidromeLogin, width: 1344, height: 645 },
  "slskd-login.webp": { src: slskdLogin, width: 1344, height: 641 },
  // phone screenshots are portrait: narrower than the column
  "symfonium.webp": {
    src: symfonium,
    width: 600,
    height: 1276,
    className: "phone",
  },
};

const components: Components = {
  h2: ({ children }) => <h2 id={slugify(textOf(children))}>{children}</h2>,
  h3: ({ children }) => <h3 id={slugify(textOf(children))}>{children}</h3>,
  a: ({ href, children }) =>
    href?.startsWith("http") ? (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    ) : (
      <a href={href}>{children}</a>
    ),
  img: ({ src, alt }) => {
    const image = typeof src === "string" ? images[src] : undefined;
    return image ? <img {...image} alt={alt} /> : null;
  },
};

function Markdown({ children }: { children: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
      {children}
    </ReactMarkdown>
  );
}

export default function GoFoss() {
  const [searchParams] = useSearchParams();
  const { hash } = useLocation();
  const lang: Lang = searchParams.get("lang") === "en" ? "en" : "it";
  const { intro, body, headings } = parseGuide(guides[lang]);

  // the page renders after the browser tries to jump to the anchor, so do it here
  useEffect(() => {
    if (hash)
      document
        .getElementById(decodeURIComponent(hash.slice(1)))
        ?.scrollIntoView();
  }, [hash, lang]);

  return (
    <div className="guide">
      <div className="flex justify-end gap-2 text-xs">
        <Link
          to="?lang=it"
          className={lang === "it" ? "underline" : "no-underline"}
        >
          ita
        </Link>
        /
        <Link
          to="?lang=en"
          className={lang === "en" ? "underline" : "no-underline"}
        >
          eng
        </Link>
      </div>

      <Markdown>{intro}</Markdown>

      <img
        src={navidromeLibrary}
        alt={libraryAlt[lang]}
        width={1344}
        height={774}
      />

      {headings.length > 0 && (
        <nav>
          <h2>{tocTitle[lang]}</h2>
          <ol>
            {headings.map((heading) => (
              <li key={heading}>
                <a href={`#${slugify(heading)}`}>{heading}</a>
              </li>
            ))}
          </ol>
        </nav>
      )}

      <Markdown>{body}</Markdown>
    </div>
  );
}
