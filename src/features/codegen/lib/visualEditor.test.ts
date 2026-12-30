import { describe, expect, it } from "vitest";
import { annotateSource, applyVisualEdit } from "./visualEditor";

const page = (title: string): string =>
  `<!DOCTYPE html>
<html lang="fr"><head><title>${title}</title></head><body>` +
  '<header><strong>Marque</strong><button class="menu">≡</button></header>' +
  `<main><section id="a"><h1>${title}</h1><img src="a.png" srcset="b.png 2x" alt="A"></section>` +
  '<section id="b"><p>Deux</p></section></main></body></html>';

const files = [
  { path: "index.html", content: page("Accueil") },
  { path: "contact.html", content: page("Contact") },
];
const parse = (html: string): Document => new DOMParser().parseFromString(html, "text/html");
const edited = (result: { path: string; content: string }[], path = "index.html"): Document =>
  parse(result.find((file) => file.path === path)?.content ?? "");

describe("applyVisualEdit", () => {
  it("change un texte et laisse le reste du fichier identique", () => {
    const [file, ...others] = applyVisualEdit(files, "index.html", {
      kind: "text",
      path: "1.0.0",
      value: "Fleurs &amp; co",
    });
    expect(others).toEqual([]);
    expect(file.content).toBe(page("Accueil").replace("<h1>Accueil", "<h1>Fleurs &amp; co"));
  });

  it("retire les scripts et les annotations d'un texte retouché", () => {
    const doc = edited(
      applyVisualEdit(files, "index.html", {
        kind: "text",
        path: "1.0.0",
        value: '<b data-wp-path="1" contenteditable="true">Oui</b><script>x()</script>',
      }),
    );
    expect(doc.querySelector("h1")?.innerHTML).toBe("<b>Oui</b>");
  });

  it("répercute l'en-tête sur toutes les pages", () => {
    const result = applyVisualEdit(files, "index.html", { kind: "text", path: "0.0", value: "Nouvelle" });
    expect(result.map((file) => file.path)).toEqual(["index.html", "contact.html"]);
    expect(edited(result, "contact.html").querySelector("strong")?.textContent).toBe("Nouvelle");
    expect(edited(result, "contact.html").querySelector("h1")?.textContent).toBe("Contact");
  });

  it("remplace une image et ses variantes", () => {
    const image = edited(
      applyVisualEdit(files, "index.html", { kind: "image", path: "1.0.1", value: "/n.webp", alt: "N" }),
    ).querySelector("img");
    expect(image?.getAttribute("src")).toBe("/n.webp");
    expect(image?.hasAttribute("srcset")).toBe(false);
  });

  it("déplace, duplique sans doubler l'identifiant, et supprime", () => {
    const ids = (edit: Parameters<typeof applyVisualEdit>[2]): string[] =>
      Array.from(edited(applyVisualEdit(files, "index.html", edit)).querySelectorAll("section")).map(
        (section) => section.id,
      );
    expect(ids({ kind: "move", path: "1.0", to: "1.1", position: "after" })).toEqual(["b", "a"]);
    expect(ids({ kind: "duplicate", path: "1.0" })).toEqual(["a", "", "b"]);
    expect(ids({ kind: "remove", path: "1.1" })).toEqual(["a"]);
  });

  it("refuse ce qui ne correspond à rien ou ne se supprime pas", () => {
    expect(applyVisualEdit(files, "index.html", { kind: "text", path: "9.9", value: "x" })).toEqual([]);
    expect(applyVisualEdit(files, "index.html", { kind: "remove", path: "0" })).toEqual([]);
    expect(applyVisualEdit(files, "index.html", { kind: "text", path: "../1", value: "x" })).toEqual([]);
  });
});

describe("annotateSource", () => {
  it("propose les textes, pas les pictogrammes", () => {
    const doc = parse(page("Accueil"));
    annotateSource(doc.body);
    expect(doc.querySelector("h1")?.hasAttribute("data-wp-text")).toBe(true);
    expect(doc.querySelector(".menu")?.hasAttribute("data-wp-text")).toBe(false);
  });
});
