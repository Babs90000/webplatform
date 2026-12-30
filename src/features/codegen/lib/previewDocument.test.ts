import { describe, expect, it } from "vitest";
import { buildPreviewDocument, listSitePages, resolveSiteLink } from "./previewDocument";

const files = [
  {
    path: "services.html",
    content: "<!DOCTYPE html><html><head></head><body><h1>Services</h1></body></html>",
  },
  {
    path: "index.html",
    content:
      '<!DOCTYPE html><html><head><link rel="stylesheet" href="css/style.css"></head>' +
      '<body><h1>Accueil</h1><iframe src="https://carte.test"></iframe>' +
      '<script src="js/app.js" defer></script></body></html>',
  },
  { path: "css/style.css", content: "h1{color:red}/*</style>*/" },
  { path: "js/app.js", content: "alert('été')" },
];

describe("resolveSiteLink", () => {
  it("suit les liens du site, avec leur ancre", () => {
    expect(resolveSiteLink("index.html", "services.html#prix")).toEqual({
      path: "services.html",
      anchor: "prix",
    });
    expect(resolveSiteLink("blog/article.html", "../contact.html")?.path).toBe("contact.html");
    expect(resolveSiteLink("services.html", "/")?.path).toBe("index.html");
  });

  it("reconnaît ce qui sort du site", () => {
    for (const href of ["https://exemple.test", "//exemple.test", "mailto:a@b.fr", "javascript:x()"]) {
      expect(resolveSiteLink("index.html", href)).toBeNull();
    }
  });
});

describe("buildPreviewDocument", () => {
  const html = buildPreviewDocument(files, "index.html");

  it("place l'accueil en premier", () => {
    expect(listSitePages(files)).toEqual(["index.html", "services.html"]);
  });

  it("intègre styles et scripts sans laisser une feuille de style se refermer", () => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(doc.querySelector("link")).toBeNull();
    expect(doc.querySelector("style")?.textContent).toContain("color:red");
    expect(doc.querySelectorAll("h1")).toHaveLength(1);
    expect(decodeURIComponent(doc.querySelector("script[src]")?.getAttribute("src") ?? "")).toContain(
      "alert('été')",
    );
    expect(doc.querySelector("iframe")).toBeNull();
  });

  it("n'annote la page qu'en mode édition", () => {
    expect(html).not.toContain('data-wp-path="');
    expect(buildPreviewDocument(files, "index.html", { editable: true })).toContain('data-wp-path="0"');
  });

  it("renvoie un document vide pour une page absente", () => {
    expect(buildPreviewDocument(files, "tarifs.html")).toBe("");
  });
});
