/**
 * Script placé en tête du site dans l'aperçu.
 *
 * Le site y tourne dans un document isolé, sans accès à la session de
 * l'utilisateur. Ce script remplace ce que l'isolement retire (stockage local,
 * cookies) et transmet à l'écran ce que l'aperçu ne peut pas faire seul :
 * changer de page, ouvrir un lien, envoyer un formulaire, garder sa position.
 */
export const PREVIEW_RUNTIME = String.raw`(function () {
  function memoryStorage() {
    var data = new Map();
    return {
      getItem: function (key) { key = String(key); return data.has(key) ? data.get(key) : null; },
      setItem: function (key, value) { data.set(String(key), String(value)); },
      removeItem: function (key) { data.delete(String(key)); },
      clear: function () { data.clear(); },
      key: function (index) { var keys = Array.from(data.keys()); return index < keys.length ? keys[index] : null; },
      get length() { return data.size; }
    };
  }
  ["localStorage", "sessionStorage"].forEach(function (name) {
    try { void window[name].length; } catch (err) {
      Object.defineProperty(window, name, { value: memoryStorage(), configurable: true });
    }
  });
  try { void document.cookie; } catch (err) {
    Object.defineProperty(document, "cookie", { get: function () { return ""; }, set: function () {}, configurable: true });
  }

  function send(message) { window.parent.postMessage(message, "*"); }

  function scrollToAnchor(anchor, behavior) {
    var name = anchor;
    try { name = decodeURIComponent(anchor); } catch (err) {}
    var target = document.getElementById(name) || document.getElementsByName(name)[0];
    if (target) target.scrollIntoView({ behavior: behavior });
    return Boolean(target);
  }

  document.addEventListener("click", function (event) {
    if (event.defaultPrevented) return;
    var link = event.target && event.target.closest ? event.target.closest("a[href]") : null;
    if (!link) return;
    var href = link.getAttribute("href").trim();
    event.preventDefault();
    if (href === "" || href === "#" || href === "#top") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (href.charAt(0) === "#") {
      scrollToAnchor(href.slice(1), "smooth");
    } else {
      send({ type: "wp-preview-link", href: href });
    }
  });

  document.addEventListener("submit", function (event) {
    var form = event.target;
    if ((form.getAttribute("method") || "").toLowerCase() !== "post") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    send({ type: "wp-preview-form" });
  }, true);
  window.addEventListener("submit", function (event) {
    if (event.defaultPrevented) return;
    event.preventDefault();
    send({ type: "wp-preview-form" });
  });

  var wanted = null;
  var touched = false;
  ["wheel", "touchstart", "mousedown", "keydown"].forEach(function (name) {
    window.addEventListener(name, function () { touched = true; }, { capture: true, passive: true });
  });
  function restorePosition() {
    if (!wanted || touched) return;
    if (wanted.anchor && scrollToAnchor(wanted.anchor, "instant")) return;
    window.scrollTo({ top: wanted.y || 0, behavior: "instant" });
  }
  window.addEventListener("message", function (event) {
    if (event.source !== window.parent || !event.data) return;
    if (event.data.type === "wp-preview-position") {
      wanted = event.data;
      restorePosition();
    }
  });
  document.addEventListener("DOMContentLoaded", function () { send({ type: "wp-preview-ready" }); });
  window.addEventListener("load", restorePosition);

  window.addEventListener("keydown", function (event) {
    var target = event.target;
    if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
    if (!/^([1-5mfc?]|Escape)$/i.test(event.key)) return;
    if (target && target.closest && (target.isContentEditable || target.closest("input, textarea, select"))) return;
    send({ type: "wp-preview-key", key: event.key });
  });

  var waiting = false;
  window.addEventListener("scroll", function () {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(function () {
      waiting = false;
      send({ type: "wp-preview-scroll", y: Math.round(window.scrollY) });
    });
  }, { passive: true });

  var reported = 0;
  window.addEventListener("error", function (event) {
    if (!event.message || reported >= 3) return;
    reported += 1;
    send({ type: "wp-preview-error", message: String(event.message).slice(0, 300) });
  });
})();`;
