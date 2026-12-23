import { createEl } from "../utils/dom.js";

let activeCloseHandler = null;

function ensureBackdrop() {
  let modal = document.getElementById("appDialogModal");
  if (!modal) {
    modal = createEl("div", {
      className: "app-modal-backdrop",
      attrs: { id: "appDialogModal", role: "dialog", "aria-modal": "true" },
    });
    document.body.appendChild(modal);
  }
  return modal;
}

export function closeAppModal() {
  const modal = document.getElementById("appDialogModal");
  if (!modal) return;
  modal.classList.remove("is-open");
  if (activeCloseHandler) {
    const fn = activeCloseHandler;
    activeCloseHandler = null;
    fn();
  }
}

export function isAppModalOpen() {
  const modal = document.getElementById("appDialogModal");
  return Boolean(modal?.classList.contains("is-open"));
}

/**
 * Open a custom confirmation dialog replacing native window.confirm().
 */
export function openConfirmModal({ title, message, confirmLabel = "Confirm", danger = false }) {
  return new Promise((resolve) => {
    const modal = ensureBackdrop();
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      activeCloseHandler = null;
      modal.classList.remove("is-open");
      resolve(value);
    };

    const card = createEl(
      "div",
      { className: "app-modal-card" },
      createEl("div", { className: "app-modal-title", text: title }),
      createEl("div", { className: "app-modal-message", text: message }),
      createEl(
        "div",
        { className: "app-modal-actions" },
        createEl("button", { className: "app-modal-btn", text: "Cancel", attrs: { type: "button" } }),
        createEl("button", {
          className: `app-modal-btn ${danger ? "is-danger" : "is-primary"}`,
          text: confirmLabel,
          attrs: { type: "button" },
        })
      )
    );

    const [cancelBtn, confirmBtn] = card.querySelectorAll("button");
    cancelBtn.addEventListener("click", () => finish(false));
    confirmBtn.addEventListener("click", () => finish(true));

    modal.replaceChildren(card);
    modal.onclick = (e) => {
      if (e.target === modal) finish(false);
    };
    activeCloseHandler = () => finish(false);

    modal.classList.add("is-open");
    confirmBtn.focus();
  });
}

/**
 * Open a reusable form modal for editing shortcuts or custom quotes.
 */
export function openFormModal({ title, fields, submitLabel = "Save", validate }) {
  return new Promise((resolve) => {
    const modal = ensureBackdrop();
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      activeCloseHandler = null;
      modal.classList.remove("is-open");
      resolve(value);
    };

    const form = createEl("form", { className: "app-modal-form" });
    const inputs = {};
    const errorEl = createEl("div", { className: "app-modal-error" });

    for (const field of fields) {
      let input;
      if (field.type === "textarea") {
        input = createEl("textarea", {
          className: "app-modal-input app-modal-textarea",
          attrs: {
            placeholder: field.placeholder || "",
            rows: String(field.rows || 3),
            maxlength: String(field.maxLength || 500),
          },
        });
      } else if (field.type === "select") {
        input = createEl("select", { className: "app-modal-input" });
        (field.options || []).forEach((opt) => {
          const optValue = typeof opt === "object" ? opt.value : opt;
          const optLabel = typeof opt === "object" ? opt.label : opt;
          const optEl = createEl("option", { text: optLabel, attrs: { value: optValue } });
          if (String(optValue) === String(field.value ?? "")) optEl.selected = true;
          input.appendChild(optEl);
        });
      } else {
        input = createEl("input", {
          className: "app-modal-input",
          attrs: {
            type: field.type || "text",
            placeholder: field.placeholder || "",
            maxlength: String(field.maxLength || 160),
          },
        });
      }

      if (field.type !== "select") {
        input.value = field.value ?? "";
      }
      inputs[field.name] = input;
      form.appendChild(
        createEl(
          "label",
          { className: "app-modal-field" },
          createEl("span", { text: field.label }),
          input
        )
      );
    }

    const cancelBtn = createEl("button", { className: "app-modal-btn", text: "Cancel", attrs: { type: "button" } });
    const submitBtn = createEl("button", { className: "app-modal-btn is-primary", text: submitLabel, attrs: { type: "submit" } });
    form.appendChild(errorEl);
    form.appendChild(createEl("div", { className: "app-modal-actions" }, cancelBtn, submitBtn));

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const values = Object.fromEntries(Object.entries(inputs).map(([k, el]) => [k, el.value]));
      if (validate) {
        const err = validate(values);
        if (err) {
          errorEl.textContent = err;
          return;
        }
      }
      finish(values);
    });

    cancelBtn.addEventListener("click", () => finish(null));

    const card = createEl(
      "div",
      { className: "app-modal-card" },
      createEl("div", { className: "app-modal-title", text: title }),
      form
    );

    modal.replaceChildren(card);
    modal.onclick = (e) => {
      if (e.target === modal) finish(null);
    };
    activeCloseHandler = () => finish(null);

    modal.classList.add("is-open");
    const firstInput = Object.values(inputs)[0];
    if (firstInput) firstInput.focus();
  });
}
