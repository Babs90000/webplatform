/**
 * Partie de l'édition visuelle qui tourne dans l'aperçu. Elle s'appuie sur les
 * annotations de `annotateSource` et transmet chaque retouche à l'écran, qui
 * l'applique au HTML d'origine. Les outils flottent au-dessus de la page : rien
 * n'est ajouté à l'intérieur des blocs du site.
 */

export const VISUAL_EDITOR_STYLE = `
:where([data-wp-text]){border-radius:3px;min-width:1ch}
[data-wp-text]{cursor:text;box-shadow:inset 0 0 0 1px rgba(99,102,241,.35)}
[data-wp-text]:hover{box-shadow:inset 0 0 0 2px rgba(99,102,241,.7)}
[data-wp-text]:focus{outline:none;box-shadow:inset 0 0 0 2px #6366f1;background:rgba(99,102,241,.08)}
[data-wp-img]{outline:2px dashed rgba(244,162,97,.85);outline-offset:2px;cursor:pointer}
[data-wp-img]:hover{outline-style:solid;outline-color:#f4a261}
.wp-tool{position:fixed;z-index:2147483646;display:flex;gap:2px;padding:3px;border-radius:9px;background:#111827;
  box-shadow:0 6px 18px rgba(0,0,0,.35);font:600 12px/1 system-ui,sans-serif}
.wp-tool[hidden]{display:none}
.wp-tool button{all:unset;box-sizing:border-box;min-width:28px;height:28px;padding:0 7px;border-radius:6px;color:#fff;
  font:600 13px/28px system-ui,sans-serif;text-align:center;cursor:pointer;white-space:nowrap}
.wp-tool button:hover,.wp-tool button:focus-visible{background:#374151}
.wp-tool button[data-act=drag]{cursor:grab;letter-spacing:-1px}
.wp-tool button[data-act=remove]:hover{background:#b91c1c}
.wp-outline{position:fixed;z-index:2147483645;pointer-events:none;border:2px solid rgba(52,211,153,.75);border-radius:6px}
.wp-outline[hidden]{display:none}
.wp-drop{position:fixed;z-index:2147483646;pointer-events:none;background:#34d399;border-radius:3px}
.wp-drop[hidden]{display:none}
.wp-edit-hint{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:2147483647;padding:10px 18px;
  border-radius:12px;background:#111827;color:#fff;font:600 12px/1.45 system-ui,sans-serif;text-align:center;
  box-shadow:0 8px 24px rgba(0,0,0,.35);pointer-events:none;max-width:min(92vw,520px)}
`;

export const VISUAL_EDITOR_SCRIPT = String.raw`(function () {
  var body = document.body;
  function send(message) { window.parent.postMessage(message, "*"); }
  function edit(change) { send({ type: "wp-edit", edit: change }); }
  function up(node, selector) { return node && node.closest ? node.closest(selector) : null; }
  function path(el) { return el.getAttribute("data-wp-path"); }
  function add(className, html) {
    var el = document.createElement("div");
    el.className = className;
    el.innerHTML = html || "";
    el.hidden = true;
    body.appendChild(el);
    return el;
  }

  /* --- Textes --- */
  var LINES = /^(P|LI|BLOCKQUOTE|DIV|ADDRESS|TD|DD|FIGCAPTION)$/;
  var before = "";
  document.querySelectorAll("[data-wp-text]").forEach(function (el) {
    el.setAttribute("contenteditable", "true");
  });
  document.addEventListener("focusin", function (event) {
    var el = event.target;
    if (el.hasAttribute && el.hasAttribute("data-wp-text")) before = el.innerHTML;
  });
  document.addEventListener("focusout", function (event) {
    var el = event.target;
    if (!el.hasAttribute || !el.hasAttribute("data-wp-text") || el.innerHTML === before) return;
    before = el.innerHTML;
    edit({ kind: "text", path: path(el), value: el.innerHTML });
  });
  document.addEventListener("keydown", function (event) {
    var el = up(event.target, "[data-wp-text]");
    if (!el) return;
    if (event.key === "Escape") {
      el.innerHTML = before;
      el.blur();
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (event.ctrlKey || event.metaKey || (!event.shiftKey && !LINES.test(el.tagName))) el.blur();
      else document.execCommand("insertLineBreak");
    }
  });
  document.addEventListener("paste", function (event) {
    if (!up(event.target, "[data-wp-text]") || !event.clipboardData) return;
    event.preventDefault();
    document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
  });

  /* --- Images et fonds --- */
  function isIcon(svg) {
    if (svg.hasAttribute("data-lucide") || svg.classList.contains("lucide")) return true;
    var box = svg.getBoundingClientRect();
    return Math.max(box.width, box.height) < 40 && !up(svg, "[class*=logo],[class*=brand]");
  }
  function markImages() {
    document.querySelectorAll("img[data-wp-path]").forEach(function (el) { el.setAttribute("data-wp-img", ""); });
    document.querySelectorAll("svg[data-wp-path]").forEach(function (el) {
      if (!isIcon(el)) el.setAttribute("data-wp-img", "");
    });
    document.querySelectorAll("[data-wp-path]").forEach(function (el) {
      if (/^(IMG|SVG|A|BUTTON|SPAN|I)$/i.test(el.tagName) || el.clientWidth < 160 || el.clientHeight < 80) return;
      if (getComputedStyle(el).backgroundImage !== "none") el.setAttribute("data-wp-bg", "");
    });
  }
  markImages();
  window.addEventListener("load", markImages);

  /* --- Blocs --- */
  var BUTTONS =
    '<button type="button" data-act="drag" draggable="true" title="Glisser pour déplacer">⋮⋮</button>' +
    '<button type="button" data-act="up" title="Déplacer avant">↑</button>' +
    '<button type="button" data-act="down" title="Déplacer après">↓</button>' +
    '<button type="button" data-act="duplicate" title="Dupliquer">Dupliquer</button>' +
    '<button type="button" data-act="remove" title="Supprimer">✕</button>';
  var outline = add("wp-outline");
  var drop = add("wp-drop");
  var tools = [
    { el: add("wp-tool", BUTTONS), selector: '[data-wp-block="section"]', align: 1, target: null },
    { el: add("wp-tool", BUTTONS), selector: '[data-wp-block="card"]', align: 0, target: null },
    { el: add("wp-tool", '<button type="button" data-act="background">Changer le fond</button>'), selector: "[data-wp-bg]", align: 0.5, target: null }
  ];
  function place(tool) {
    tool.el.hidden = !tool.target;
    if (!tool.target) return;
    var box = tool.target.getBoundingClientRect();
    var top = Math.max(8, Math.min(Math.max(box.top, 0) + 8, box.bottom - tool.el.offsetHeight - 8));
    var room = Math.max(0, box.width - tool.el.offsetWidth - 16);
    tool.el.style.top = top + "px";
    tool.el.style.left = Math.max(4, box.left + 8 + room * tool.align) + "px";
  }
  function frame(target) {
    outline.hidden = !target;
    if (!target) return;
    var box = target.getBoundingClientRect();
    outline.style.cssText = "top:" + box.top + "px;left:" + box.left + "px;width:" + box.width + "px;height:" + box.height + "px";
  }
  function refresh() { tools.forEach(place); }
  document.addEventListener("mouseover", function (event) {
    var over = up(event.target, ".wp-tool");
    if (over) {
      tools.forEach(function (tool) { if (tool.el === over) frame(tool.target); });
      return;
    }
    frame(null);
    tools.forEach(function (tool) { tool.target = up(event.target, tool.selector); });
    refresh();
  });
  window.addEventListener("scroll", function () { frame(null); refresh(); }, { passive: true });
  window.addEventListener("resize", refresh);

  function neighbour(block, step) {
    var kind = block.getAttribute("data-wp-block");
    var node = block;
    while ((node = step < 0 ? node.previousElementSibling : node.nextElementSibling)) {
      if (node.getAttribute("data-wp-block") === kind) return node;
    }
    return null;
  }
  function act(name, block) {
    if (name === "background") return send({ type: "wp-edit-request", target: "background", path: path(block) });
    if (name === "duplicate" || name === "remove") return edit({ kind: name, path: path(block) });
    var other = neighbour(block, name === "up" ? -1 : 1);
    if (other) edit({ kind: "move", path: path(block), to: path(other), position: name === "up" ? "before" : "after" });
  }

  document.addEventListener("click", function (event) {
    var button = up(event.target, ".wp-tool button");
    if (button) {
      event.preventDefault();
      event.stopPropagation();
      tools.forEach(function (tool) {
        if (tool.el.contains(button) && tool.target && button.dataset.act !== "drag") act(button.dataset.act, tool.target);
      });
      return;
    }
    if (up(event.target, "a, button, summary, label")) event.preventDefault();
    var image = up(event.target, "[data-wp-img]");
    if (!image) return;
    event.preventDefault();
    event.stopPropagation();
    send({ type: "wp-edit-request", target: "image", path: path(image), current: image.getAttribute("src") || "" });
  }, true);

  /* --- Glisser-déposer --- */
  var dragged = null;
  var destination = null;
  function aim(event) {
    var kind = dragged.getAttribute("data-wp-block");
    var card = kind === "card" ? up(event.target, '[data-wp-block="card"]') : null;
    var target = card || up(event.target, '[data-wp-block="section"]');
    if (!target || target.contains(dragged) || dragged.contains(target)) return null;
    var box = target.getBoundingClientRect();
    if (kind === "card" && !card) return { target: target, position: "append", box: box, row: false };
    var other = neighbour(target, 1) || neighbour(target, -1);
    var near = other && other.getBoundingClientRect();
    var row = Boolean(near && near.top < box.bottom && near.bottom > box.top);
    var first = row ? event.clientX < box.left + box.width / 2 : event.clientY < box.top + box.height / 2;
    return { target: target, position: first ? "before" : "after", box: box, row: row };
  }
  function showDrop(goal) {
    drop.hidden = !goal;
    if (!goal) return;
    var box = goal.box;
    var end = goal.position !== "before";
    drop.style.cssText = goal.row
      ? "width:5px;height:" + box.height + "px;top:" + box.top + "px;left:" + (end ? box.right : box.left - 5) + "px"
      : "height:5px;width:" + box.width + "px;left:" + box.left + "px;top:" + (end ? box.bottom - 5 : box.top) + "px";
  }
  document.addEventListener("dragstart", function (event) {
    var handle = up(event.target, '[data-act="drag"]');
    tools.forEach(function (tool) { if (handle && tool.el.contains(handle)) dragged = tool.target; });
    if (!dragged) return;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", "");
  });
  document.addEventListener("dragover", function (event) {
    if (!dragged) return;
    destination = aim(event);
    showDrop(destination);
    if (destination) event.preventDefault();
  });
  document.addEventListener("drop", function (event) {
    if (!dragged || !destination) return;
    event.preventDefault();
    edit({ kind: "move", path: path(dragged), to: path(destination.target), position: destination.position });
  });
  document.addEventListener("dragend", function () {
    dragged = destination = null;
    showDrop(null);
  });

  var hint = document.createElement("div");
  hint.className = "wp-edit-hint";
  hint.textContent = "Cliquez sur un texte ou une image pour le modifier. Survolez un bloc pour le déplacer, le dupliquer ou le supprimer.";
  body.appendChild(hint);
  setTimeout(function () { hint.remove(); }, 7000);
})();`;
