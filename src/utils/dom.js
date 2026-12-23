const ALLOWED_TAGS = new Set([
  "B", "STRONG", "I", "EM", "U", "S", "STRIKE", "DEL",
  "UL", "OL", "LI", "BR", "P", "DIV", "SPAN",
]);

/**
 * Create a DOM element with optional class, attributes, and text/children.
 */
export function createEl(tag, options = {}, ...children) {
  const el = document.createElement(tag);
  if (options.className) el.className = options.className;
  if (options.text !== undefined) el.textContent = options.text;
  if (options.attrs) {
    for (const [k, v] of Object.entries(options.attrs)) {
      if (v !== undefined && v !== null) el.setAttribute(k, String(v));
    }
  }
  if (options.dataset) {
    for (const [k, v] of Object.entries(options.dataset)) {
      el.dataset[k] = String(v);
    }
  }
  for (const child of children) {
    if (child !== null && child !== undefined) {
      el.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    }
  }
  return el;
}

/**
 * Escape plain text for safe HTML string interpolation when needed.
 */
export function escapeHtml(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Sanitize user-authored rich-text HTML using an allowlist via DOMParser.
 * Strips scripts, event handlers, styles, iframes, and unsafe tags/attributes.
 */
export function sanitizeHtml(dirtyHtml) {
  if (typeof dirtyHtml !== "string" || !dirtyHtml) return "";
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<body>${dirtyHtml}</body>`, "text/html");
  cleanNode(doc.body);
  return doc.body.innerHTML;
}

function cleanNode(parent) {
  const children = Array.from(parent.childNodes);
  for (const child of children) {
    if (child.nodeType === Node.TEXT_NODE) continue;
    if (child.nodeType !== Node.ELEMENT_NODE) {
      child.remove();
      continue;
    }

    if (child.tagName === "SCRIPT" || child.tagName === "STYLE" || child.tagName === "IFRAME") {
      child.remove();
      continue;
    }

    if (!ALLOWED_TAGS.has(child.tagName)) {
      // Unwrap disallowed element while preserving safe inner text/formatting
      cleanNode(child);
      while (child.firstChild) {
        parent.insertBefore(child.firstChild, child);
      }
      child.remove();
      continue;
    }

    // Strip all attributes to block inline handlers, styles, and javascript: URIs
    for (const attr of Array.from(child.attributes)) {
      child.removeAttribute(attr.name);
    }
    cleanNode(child);
  }
}

/**
 * Convert sanitized HTML content into plain text with preserved line breaks and lists.
 */
export function htmlToPlainText(html) {
  const wrapper = document.createElement("div");
  wrapper.innerHTML = sanitizeHtml(html);
  const lines = [];
  const walk = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      lines.push(node.textContent);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.tagName === "BR") {
      lines.push("\n");
      return;
    }
    if (node.tagName === "LI") {
      const prefix = node.parentElement?.tagName === "OL"
        ? `${Array.from(node.parentElement.children).indexOf(node) + 1}. `
        : "- ";
      lines.push(prefix);
      node.childNodes.forEach(walk);
      lines.push("\n");
      return;
    }
    const isBlock = node.tagName === "DIV" || node.tagName === "P" || node.tagName === "UL" || node.tagName === "OL";
    node.childNodes.forEach(walk);
    if (isBlock && lines.length && !lines[lines.length - 1].endsWith("\n")) {
      lines.push("\n");
    }
  };
  wrapper.childNodes.forEach(walk);
  return lines.join("").replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * Convert sanitized HTML content into simple Markdown.
 */
export function htmlToMarkdown(html) {
  const wrapper = document.createElement("div");
  wrapper.innerHTML = sanitizeHtml(html);
  const render = (node) => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const inner = Array.from(node.childNodes).map(render).join("");
    switch (node.tagName) {
      case "B":
      case "STRONG":
        return inner ? `**${inner}**` : "";
      case "I":
      case "EM":
        return inner ? `*${inner}*` : "";
      case "S":
      case "STRIKE":
      case "DEL":
        return inner ? `~~${inner}~~` : "";
      case "U":
        return inner;
      case "BR":
        return "\n";
      case "LI": {
        const prefix = node.parentElement?.tagName === "OL"
          ? `${Array.from(node.parentElement.children).indexOf(node) + 1}. `
          : "- ";
        return `${prefix}${inner.trim()}\n`;
      }
      case "UL":
      case "OL":
        return `\n${inner}`;
      case "P":
      case "DIV":
        return `${inner}\n`;
      default:
        return inner;
    }
  };
  return render(wrapper).replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * Trigger a client-side file download for text/JSON exports.
 */
export function downloadFile(filename, content, mimeType = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Safely render trusted internal SVG markup strings into an element.
 */
export function setTrustedSvg(element, svgMarkup) {
  if (!element) return;
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgMarkup, "image/svg+xml");
  const svg = doc.documentElement;
  if (svg && svg.nodeName.toLowerCase() === "svg") {
    element.replaceChildren(document.importNode(svg, true));
  }
}
