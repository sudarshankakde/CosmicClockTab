const INLINE_TAG_MAP = {
  bold: { tag: "STRONG", matches: ["STRONG", "B"] },
  italic: { tag: "EM", matches: ["EM", "I"] },
  underline: { tag: "U", matches: ["U"] },
  strikeThrough: { tag: "S", matches: ["S", "STRIKE", "DEL"] },
};

/**
 * Apply basic rich-text formatting inside a contenteditable element
 * using the Selection & Range API (avoiding deprecated document.execCommand).
 */
export function applyRichFormat(editor, command) {
  if (!editor) return;
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return;
  const range = selection.getRangeAt(0);
  if (!editor.contains(range.commonAncestorContainer)) return;

  if (INLINE_TAG_MAP[command]) {
    toggleInlineTag(editor, selection, range, INLINE_TAG_MAP[command]);
  } else if (command === "insertUnorderedList") {
    toggleList(editor, selection, range, "UL");
  } else if (command === "insertOrderedList") {
    toggleList(editor, selection, range, "OL");
  } else if (command === "removeFormat") {
    clearFormatting(editor, selection, range);
  }
}

function findAncestor(node, editor, tagNames) {
  let current = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  while (current && current !== editor) {
    if (tagNames.includes(current.tagName)) return current;
    current = current.parentElement;
  }
  return null;
}

function unwrapElement(el) {
  const parent = el.parentNode;
  if (!parent) return;
  while (el.firstChild) {
    parent.insertBefore(el.firstChild, el);
  }
  el.remove();
}

function toggleInlineTag(editor, selection, range, config) {
  const existing = findAncestor(range.commonAncestorContainer, editor, config.matches);
  if (existing && (range.collapsed || existing.contains(range.startContainer))) {
    const newRange = document.createRange();
    newRange.selectNodeContents(existing);
    unwrapElement(existing);
    selection.removeAllRanges();
    selection.addRange(newRange);
    return;
  }

  if (range.collapsed) return;
  const wrapper = document.createElement(config.tag);
  wrapper.appendChild(range.extractContents());
  range.insertNode(wrapper);

  const nextRange = document.createRange();
  nextRange.selectNodeContents(wrapper);
  selection.removeAllRanges();
  selection.addRange(nextRange);
}

function toggleList(editor, selection, range, listTag) {
  const existingList = findAncestor(range.commonAncestorContainer, editor, ["UL", "OL"]);
  if (existingList) {
    const frag = document.createDocumentFragment();
    Array.from(existingList.querySelectorAll("li")).forEach((li) => {
      const div = document.createElement("div");
      while (li.firstChild) div.appendChild(li.firstChild);
      frag.appendChild(div);
    });
    existingList.replaceWith(frag);
    return;
  }

  const list = document.createElement(listTag);
  const selectedText = range.collapsed ? editor.textContent.trim() : range.toString();
  const lines = selectedText ? selectedText.split(/\r?\n/).filter(Boolean) : [""];

  lines.forEach((line) => {
    const li = document.createElement("li");
    li.textContent = line;
    list.appendChild(li);
  });

  if (range.collapsed) {
    editor.replaceChildren(list);
  } else {
    range.deleteContents();
    range.insertNode(list);
  }

  const focusLi = list.lastElementChild;
  if (focusLi) {
    const nextRange = document.createRange();
    nextRange.selectNodeContents(focusLi);
    nextRange.collapse(false);
    selection.removeAllRanges();
    selection.addRange(nextRange);
  }
}

function clearFormatting(editor, selection, range) {
  if (range.collapsed) return;
  const plain = document.createTextNode(range.toString());
  range.deleteContents();
  range.insertNode(plain);
  const nextRange = document.createRange();
  nextRange.selectNodeContents(plain);
  selection.removeAllRanges();
  selection.addRange(nextRange);
}

/**
 * Strip unsafe pasted markup and insert clean plain text at cursor.
 */
export function handlePlainPaste(event) {
  event.preventDefault();
  const text = event.clipboardData?.getData("text/plain") ?? "";
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return;
  const range = selection.getRangeAt(0);
  range.deleteContents();
  const textNode = document.createTextNode(text);
  range.insertNode(textNode);
  range.setStartAfter(textNode);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}
