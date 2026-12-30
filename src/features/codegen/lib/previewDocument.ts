import { PREVIEW_RUNTIME } from "./previewRuntime";
import { annotateSource } from "./visualEditor";
import { VISUAL_EDITOR_SCRIPT, VISUAL_EDITOR_STYLE } from "./visualEditorScript";

/**
 * Assemble une page du site en un document autonome pour l'aperçu : feuilles de
 * style et scripts du projet y sont intégrés, dans leur ordre de chargement.
 */

export interface PreviewFile {
  path: string;
  content: string;
}

const normalize = (path: string): string =>
  path.replace(/\\/g, "/").replace(/^(?:\.?\/)+/, "").toLowerCase();

export const isHtmlPath = (path: string): boolean => /\.html?$/i.test(path);

export const findSiteFile = <T extends PreviewFile>(files: T[], path: string): T | null => {
  const wanted = normalize(path);
  return files.find((file) => normalize(file.path) === wanted) ?? null;
};

/** Page demandée ; « services » désigne aussi « services.html ». */
export const findSitePage = <T extends PreviewFile>(files: T[], path: string): T | null =>
  findSiteFile(files, path) ?? findSiteFile(files, `${path}.html`);

export const listSitePages = (files: PreviewFile[]): string[] =>
  files
    .map((file) => file.path)
    .filter(isHtmlPath)
    .sort((a, b) => {
      if (normalize(a) === "index.html") return -1;
      if (normalize(b) === "index.html") return 1;
      return a.localeCompare(b, "fr");
    });

export interface SiteTarget {
  path: string;
  anchor: string;
}

/** Destination d'un lien, vue depuis une page ; `null` s'il sort du site. */
export const resolveSiteLink = (fromPage: string, href: string): SiteTarget | null => {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href.trim())) return null;
  try {
    const url = new URL(href.trim(), `http://site/${normalize(fromPage)}`);
    const path = decodeURIComponent(url.pathname.slice(1));
    return {
      path: path === "" || path.endsWith("/") ? `${path}index.html` : path,
      anchor: url.hash.slice(1),
    };
  } catch {
    return null;
  }
};

const LONE_SURROGATES = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;

/** Un script à la même place que sur le site : `defer` et l'ordre sont respectés. */
const scriptUrl = (code: string): string =>
  `data:text/javascript;charset=utf-8,${encodeURIComponent(code.replace(LONE_SURROGATES, "\ufffd"))}`;

/** Une carte ou une vidéo externe ne fonctionne pas dans un document isolé. */
const replaceEmbed = (frame: Element): void => {
  const notice = frame.ownerDocument.createElement("div");
  for (const { name, value } of Array.from(frame.attributes)) {
    if (name === "class" || name === "id" || name.startsWith("data-wp-")) {
      notice.setAttribute(name, value);
    }
  }
  notice.setAttribute(
    "style",
    `${frame.getAttribute("style") ?? ""};display:flex;align-items:center;justify-content:center;` +
      "min-height:220px;padding:1rem;background:#e8ecf2;color:#334155;text-align:center",
  );
  notice.textContent = "Contenu externe (carte, vidéo) : il s'affichera sur le site publié.";
  frame.replaceWith(notice);
};

export const buildPreviewDocument = (
  files: PreviewFile[],
  page: string,
  options: { editable?: boolean } = {},
): string => {
  const source = findSitePage(files, page);
  if (!source || typeof DOMParser === "undefined") return "";

  const doc = new DOMParser().parseFromString(source.content, "text/html");
  if (options.editable) annotateSource(doc.body);

  const localFile = (element: Element, attribute: string): string | null => {
    const target = resolveSiteLink(source.path, element.getAttribute(attribute) ?? "");
    return target ? (findSiteFile(files, target.path)?.content ?? null) : null;
  };

  for (const link of Array.from(doc.querySelectorAll('link[rel~="stylesheet"][href]'))) {
    const css = localFile(link, "href");
    if (css === null) continue;
    const style = doc.createElement("style");
    style.textContent = css.replace(/<\/style/gi, "<\\/style");
    const media = link.getAttribute("media");
    if (media) style.setAttribute("media", media);
    link.replaceWith(style);
  }
  for (const script of Array.from(doc.querySelectorAll("script[src]"))) {
    const code = localFile(script, "src");
    if (code !== null) script.setAttribute("src", scriptUrl(code));
  }

  doc.querySelectorAll("iframe[src]").forEach(replaceEmbed);

  const runtime = doc.createElement("script");
  runtime.textContent = PREVIEW_RUNTIME;
  doc.head.prepend(runtime);

  if (options.editable) {
    const style = doc.createElement("style");
    style.textContent = VISUAL_EDITOR_STYLE;
    const script = doc.createElement("script");
    script.textContent = VISUAL_EDITOR_SCRIPT;
    doc.body.append(style, script);
  }
  return `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
};
