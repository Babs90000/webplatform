/**
 * Édition visuelle : applique au HTML d'origine ce que le client fait à l'écran.
 *
 * L'aperçu est construit depuis ce même HTML, annoté : position de chaque élément
 * (« 2.0.1 »), textes modifiables, blocs déplaçables. Une retouche désigne donc
 * toujours l'élément d'origine, même si les scripts du site ont modifié la page.
 */

const PATH = "data-wp-path";
const TEXT = "data-wp-text";
const BLOCK = "data-wp-block";

export type VisualMovePosition = "before" | "after" | "append";

export type VisualEdit =
  | { kind: "text"; path: string; value: string }
  | { kind: "image"; path: string; value: string; alt?: string }
  | { kind: "background"; path: string; value: string }
  | { kind: "move"; path: string; to: string; position: VisualMovePosition }
  | { kind: "duplicate"; path: string }
  | { kind: "remove"; path: string };

const tagOf = (element: Element): string => element.tagName.toLowerCase();
const firstClass = (element: Element): string =>
  (element.getAttribute("class") ?? "").trim().split(/\s+/)[0];

const CARD_TAGS = new Set(["div", "article", "section", "li", "figure", "details", "blockquote", "a"]);
const CARD_CONTAINER = /(?:^|\s)(?:[\w-]+-)?(?:features|cards|grid|grid-cards)(?=\s|$)/i;

/** Suite d'éléments semblables : cartes de services, avis, étapes, questions… */
const isCardList = (parent: Element): boolean => {
  if (CARD_CONTAINER.test(parent.getAttribute("class") ?? "")) return true;
  const [first, ...others] = Array.from(parent.children);
  if (!first || others.length === 0 || !CARD_TAGS.has(tagOf(first))) return false;
  const name = firstClass(first);
  if (!name && /^(?:div|a)$/.test(tagOf(first))) return false;
  return others.every((item) => item.tagName === first.tagName && firstClass(item) === name);
};

/** Section de la page, carte d'une liste, ou `null` si l'élément ne se déplace pas. */
const blockKind = (element: Element): "section" | "card" | null => {
  const parent = element.parentElement;
  if (!parent || element.closest("nav, header, footer")) return null;
  const tag = tagOf(element);
  if (tag === "section" && !parent.closest("section")) return "section";
  if (tag === "article" && /^(?:main|body)$/.test(tagOf(parent))) return "section";
  return CARD_TAGS.has(tag) && isCardList(parent) ? "card" : null;
};

const TEXT_TAGS = new Set(
  ("h1 h2 h3 h4 h5 h6 p li figcaption blockquote caption dt dd legend summary td th address " +
    "label a button span div strong em b i u small mark cite q time").split(" "),
);
const INLINE_TAGS = new Set(
  ("a span strong em b i u small mark sub sup code abbr time q cite s del ins kbd br wbr " +
    "img picture source svg").split(" "),
);

const isInline = (element: Element): boolean =>
  INLINE_TAGS.has(tagOf(element)) || element.closest("svg") !== null;

/** Élément qui porte lui-même du texte (pas un simple « ≡ »), sans bloc à l'intérieur. */
const holdsText = (element: Element): boolean =>
  TEXT_TAGS.has(tagOf(element)) &&
  Array.from(element.childNodes).some(
    (node) => node.nodeType === Node.TEXT_NODE && /[\p{L}\p{N}]/u.test(node.textContent ?? ""),
  ) &&
  Array.from(element.querySelectorAll("*")).every(isInline);

/** Annote la page d'origine avant son affichage en mode édition. */
export const annotateSource = (parent: Element, prefix = "", insideText = false): void => {
  Array.from(parent.children).forEach((child, index) => {
    const path = `${prefix}${index}`;
    const text = !insideText && holdsText(child);
    child.setAttribute(PATH, path);
    if (text) child.setAttribute(TEXT, "");
    const block = blockKind(child);
    if (block) child.setAttribute(BLOCK, block);
    annotateSource(child, `${path}.`, insideText || text);
  });
};

const elementAt = (body: Element, path: string): Element | null => {
  if (!/^\d+(?:\.\d+)*$/.test(path)) return null;
  let node: Element | null = body;
  for (const index of path.split(".")) node = node?.children[Number(index)] ?? null;
  return node;
};

const canMove = (from: Element, to: Element, position: VisualMovePosition): boolean => {
  if (from === to || from.contains(to) || to.contains(from)) return false;
  const source = blockKind(from);
  const target = blockKind(to);
  if (source === "section") return target === "section" && position !== "append";
  if (source !== "card" || target === null) return false;
  return target === "section" ? position === "append" : position !== "append";
};

const move = (from: Element, to: Element, position: VisualMovePosition): boolean => {
  if (!canMove(from, to, position)) return false;
  if (position === "append") {
    const grid = Array.from(to.querySelectorAll("*")).find(isCardList);
    (grid ?? to).append(from);
  } else if (position === "before") {
    to.before(from);
  } else {
    to.after(from);
  }
  return true;
};

const withoutIds = (element: Element): Element => {
  for (const node of [element, ...Array.from(element.querySelectorAll("[id]"))]) {
    node.removeAttribute("id");
  }
  return element;
};

/** Icône dessinée par Lucide dans l'aperçu : on garde sa balise d'origine. */
const restoreIcon = (svg: Element): void => {
  const name = svg.getAttribute("data-lucide");
  if (!name) return;
  const icon = svg.ownerDocument.createElement("i");
  icon.setAttribute("data-lucide", name);
  const classes = (svg.getAttribute("class") ?? "")
    .split(/\s+/)
    .filter((token) => token && !/^lucide(?:-|$)/.test(token));
  if (classes.length > 0) icon.setAttribute("class", classes.join(" "));
  const style = svg.getAttribute("style");
  if (style) icon.setAttribute("style", style);
  svg.replaceWith(icon);
};

/** Retire du texte retouché tout ce que l'aperçu y avait ajouté. */
const cleanFragment = (doc: Document, html: string): DocumentFragment => {
  const template = doc.createElement("template");
  template.innerHTML = html;
  const { content } = template;
  content.querySelectorAll("script, style").forEach((node) => node.remove());
  content.querySelectorAll("svg[data-lucide]").forEach(restoreIcon);
  content.querySelectorAll("*").forEach((node) => {
    for (const { name } of Array.from(node.attributes)) {
      if (name.startsWith("data-wp-") || name === "contenteditable" || name === "spellcheck") {
        node.removeAttribute(name);
      }
    }
  });
  return content;
};

/** Remplace un logo dessiné en SVG par une image, à la même taille. */
const replaceSvg = (svg: Element, url: string, alt: string): void => {
  const image = svg.ownerDocument.createElement("img");
  image.setAttribute("src", url);
  image.setAttribute("alt", alt);
  for (const name of ["class", "width", "height", "style"]) {
    const value = svg.getAttribute(name);
    if (value) image.setAttribute(name, value);
  }
  svg.replaceWith(image);
};

const replaceImage = (target: Element, url: string, alt?: string): boolean => {
  const tag = target.tagName.toLowerCase();
  if (tag === "svg") {
    replaceSvg(target, url, alt ?? "Logo");
    return true;
  }
  const image = tag === "picture" ? target.querySelector("img") : target;
  if (image?.tagName.toLowerCase() !== "img") return false;
  image.setAttribute("src", url);
  if (alt !== undefined) image.setAttribute("alt", alt);
  // Variantes de l'ancienne image : le navigateur les préférerait à la nouvelle.
  image.removeAttribute("srcset");
  image.removeAttribute("sizes");
  image.closest("picture")?.querySelectorAll("source").forEach((source) => source.remove());
  return true;
};

const cssUrl = (url: string): string => `url("${url.replace(/["\\\n]/g, (char) => encodeURIComponent(char))}")`;

const replaceBackground = (target: Element, url: string): void => {
  const { style } = target as HTMLElement;
  style.backgroundImage = `linear-gradient(rgba(0,0,0,.45), rgba(0,0,0,.45)), ${cssUrl(url)}`;
  style.backgroundSize = "cover";
  style.backgroundPosition = "center";
  style.backgroundRepeat = "no-repeat";
};

const apply = (doc: Document, edit: VisualEdit): boolean => {
  const target = elementAt(doc.body, edit.path);
  if (!target) return false;
  switch (edit.kind) {
    case "text":
      target.replaceChildren(cleanFragment(doc, edit.value));
      return true;
    case "image":
      return replaceImage(target, edit.value, edit.alt);
    case "background":
      replaceBackground(target, edit.value);
      return true;
    case "move": {
      const destination = elementAt(doc.body, edit.to);
      return destination !== null && move(target, destination, edit.position);
    }
    case "duplicate":
      if (!blockKind(target)) return false;
      target.after(withoutIds(target.cloneNode(true) as Element));
      return true;
    case "remove":
      if (!blockKind(target)) return false;
      target.remove();
      return true;
  }
};

interface EditableFile {
  path: string;
  content: string;
}

const parse = (html: string): Document => new DOMParser().parseFromString(html, "text/html");
const serialize = (doc: Document): string =>
  `${doc.doctype ? "<!DOCTYPE html>\n" : ""}${doc.documentElement.outerHTML}`;

const zoneOf = (element: Element): string | null => {
  const zone = element.closest("header, footer, nav");
  return zone ? tagOf(zone) : null;
};

/** Contenu qui permet de reconnaître le même élément sur une autre page. */
const signatureOf = (element: Element): string =>
  tagOf(element) === "img"
    ? `img ${element.getAttribute("src") ?? ""}`
    : `${tagOf(element)} ${element.innerHTML.replace(/\s+/g, " ").trim()}`;

/** Chemin du même élément sur une autre page, ou `null` s'il n'y est pas. */
const findTwin = (doc: Document, zone: string, signature: string, rank: number): string | null => {
  const twins = Array.from(doc.body.querySelectorAll(`${zone} *`)).filter(
    (element) => zoneOf(element) === zone && signatureOf(element) === signature,
  );
  const twin = twins[rank] ?? twins[0];
  if (!twin) return null;
  const path: number[] = [];
  for (let node: Element = twin; node !== doc.body && node.parentElement; node = node.parentElement) {
    path.unshift(Array.from(node.parentElement.children).indexOf(node));
  }
  return path.join(".");
};

/**
 * Fichiers modifiés par une retouche ; aucun si elle ne correspond à rien.
 * L'en-tête et le pied de page se répètent sur chaque page : un texte ou une image
 * retouchés à cet endroit le sont dans tout le site.
 */
export const applyVisualEdit = <T extends EditableFile>(
  files: T[],
  pagePath: string,
  edit: VisualEdit,
): T[] => {
  const page = files.find((file) => file.path === pagePath);
  if (!page || typeof DOMParser === "undefined") return [];
  const doc = parse(page.content);
  const target = elementAt(doc.body, edit.path);
  const zone = target && (edit.kind === "text" || edit.kind === "image") ? zoneOf(target) : null;
  const signature = target && zone ? signatureOf(target) : "";
  const rank =
    target && zone
      ? Array.from(doc.body.querySelectorAll(`${zone} *`))
          .filter((element) => zoneOf(element) === zone && signatureOf(element) === signature)
          .indexOf(target)
      : 0;
  if (!apply(doc, edit)) return [];

  const changed = [{ ...page, content: serialize(doc) }];
  if (!zone) return changed;
  for (const file of files) {
    if (file === page || !/\.html?$/i.test(file.path)) continue;
    const other = parse(file.content);
    const path = findTwin(other, zone, signature, rank);
    if (path !== null && apply(other, { ...edit, path })) {
      changed.push({ ...file, content: serialize(other) });
    }
  }
  return changed;
};
