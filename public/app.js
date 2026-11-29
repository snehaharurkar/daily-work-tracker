(function () {
  const API_URL = "/api/entries";
  const isRemoteHost =
    window.location.protocol === "http:" || window.location.protocol === "https:";

  let entries = Array.isArray(window.WORK_LOG) ? [...window.WORK_LOG] : [];
  let editingId = null;
  let pendingDeleteEntry = null;

  const summaryEl = document.getElementById("summary-strip");
  const timelineEl = document.getElementById("timeline");
  const statusBanner = document.getElementById("status-banner");
  const addWorkBtn = document.getElementById("add-work-btn");

  const entryDialog = document.getElementById("entry-dialog");
  const entryForm = document.getElementById("entry-form");
  const dialogTitleEl = document.getElementById("dialog-title");
  const dialogCloseBtn = document.getElementById("dialog-close-btn");
  const dialogCancelBtn = document.getElementById("dialog-cancel-btn");
  const dialogSaveBtn = document.getElementById("dialog-save-btn");
  const formErrorEl = document.getElementById("form-error");

  const fieldDate = document.getElementById("field-date");
  const fieldKind = document.getElementById("field-kind");
  const fieldTitle = document.getElementById("field-title");
  const fieldType = document.getElementById("field-type");
  const fieldUrl = document.getElementById("field-url");
  const fieldSummary = document.getElementById("field-summary");

  const deleteDialog = document.getElementById("delete-dialog");
  const deleteCopyEl = document.getElementById("delete-copy");
  const deleteErrorEl = document.getElementById("delete-error");
  const deleteCloseBtn = document.getElementById("delete-close-btn");
  const deleteCancelBtn = document.getElementById("delete-cancel-btn");
  const deleteConfirmBtn = document.getElementById("delete-confirm-btn");

  function parseLocalDate(isoDate) {
    const [y, m, d] = isoDate.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function formatISODate(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatMainDate(dateObj) {
    return dateObj.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  }

  function formatFullDate(dateObj) {
    return dateObj.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function formatWeekday(dateObj, isoDate) {
    const today = new Date();
    const todayISO = formatISODate(today);

    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const yesterdayISO = formatISODate(yesterday);

    const weekday = dateObj.toLocaleDateString("en-US", { weekday: "short" });

    if (isoDate === todayISO) return `${weekday} · Today`;
    if (isoDate === yesterdayISO) return `${weekday} · Yesterday`;
    return `${weekday}, ${dateObj.getFullYear()}`;
  }

  function safeHref(rawUrl) {
    if (typeof rawUrl !== "string") return "#";
    const trimmed = rawUrl.trim();
    if (trimmed.startsWith("./") || trimmed.startsWith("/")) return trimmed;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return trimmed;
      }
    } catch {
      return "#";
    }
    return "#";
  }

  function setStatus(message, isError = false) {
    if (!statusBanner) return;
    if (!message) {
      statusBanner.hidden = true;
      statusBanner.textContent = "";
      statusBanner.classList.remove("is-error");
      return;
    }
    statusBanner.hidden = false;
    statusBanner.textContent = message;
    statusBanner.classList.toggle("is-error", isError);
  }

  function showFormError(el, message) {
    if (!el) return;
    if (!message) {
      el.hidden = true;
      el.textContent = "";
      return;
    }
    el.hidden = false;
    el.textContent = message;
  }

  function render() {
    const byDate = new Map();
    entries
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .forEach((item) => {
        if (!byDate.has(item.date)) {
          byDate.set(item.date, []);
        }
        byDate.get(item.date).push(item);
      });

    const orderedDates = Array.from(byDate.keys()).sort((a, b) => b.localeCompare(a));

    if (summaryEl) {
      if (orderedDates.length > 0) {
        const latestDateObj = parseLocalDate(orderedDates[0]);
        const uniqueLinks = new Set(entries.map((e) => e.url)).size;
        summaryEl.innerHTML = `
          <span class="summary-item"><strong>${orderedDates.length}</strong> ${
            orderedDates.length === 1 ? "day" : "days"
          } logged</span>
          <span class="summary-divider" aria-hidden="true">·</span>
          <span class="summary-item"><strong>${uniqueLinks}</strong> ${
            uniqueLinks === 1 ? "deliverable" : "deliverables"
          }</span>
          <span class="summary-divider" aria-hidden="true">·</span>
          <span class="summary-item">Latest update: <strong>${formatFullDate(latestDateObj)}</strong></span>
        `;
      } else {
        summaryEl.innerHTML = `<span class="summary-item">No work entries logged yet</span>`;
      }
    }

    if (!timelineEl) return;
    timelineEl.innerHTML = "";

    if (orderedDates.length === 0) {
      const emptyLi = document.createElement("li");
      emptyLi.className = "empty-state";
      emptyLi.textContent = "No work entries yet. Click Add Work to log your first entry.";
      timelineEl.appendChild(emptyLi);
      return;
    }

    const todayISO = formatISODate(new Date());

    orderedDates.forEach((isoDate, index) => {
      const dayItems = byDate.get(isoDate);
      const dateObj = parseLocalDate(isoDate);

      const li = document.createElement("li");
      li.className = "day-row";
      if (index === 0) li.classList.add("is-latest");
      if (isoDate === todayISO) li.classList.add("is-today");

      const dateCol = document.createElement("div");
      dateCol.className = "day-date-col";

      const mainSpan = document.createElement("span");
      mainSpan.className = "date-main";
      mainSpan.textContent = formatMainDate(dateObj);

      const subSpan = document.createElement("span");
      subSpan.className = "date-sub";
      subSpan.textContent = formatWeekday(dateObj, isoDate);

      dateCol.appendChild(mainSpan);
      dateCol.appendChild(subSpan);

      const cardsCol = document.createElement("div");
      cardsCol.className = "day-cards";

      dayItems.forEach((item) => {
        const href = safeHref(item.url);
        const isApp = item.kind === "app";

        const card = document.createElement("article");
        card.className = "work-card";

        const mainLink = document.createElement("a");
        mainLink.className = "card-main-link";
        mainLink.href = href;
        mainLink.target = "_blank";
        mainLink.rel = "noopener noreferrer";

        mainLink.innerHTML = `
          <div class="card-top">
            <div class="card-heading-wrap">
              <h2 class="card-title"></h2>
              <span class="type-tag ${isApp ? "is-app" : "is-guide"}"></span>
            </div>
            <span class="card-arrow" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path
                  d="M4.5 11.5L11.5 4.5M11.5 4.5H5.75M11.5 4.5V10.25"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </span>
          </div>
          <p class="card-summary"></p>
        `;

        mainLink.querySelector(".card-title").textContent = item.title;
        mainLink.querySelector(".type-tag").textContent = item.type;
        mainLink.querySelector(".card-summary").textContent = item.summary;

        const footerRow = document.createElement("div");
        footerRow.className = "card-footer-row";

        const sourceLink = document.createElement("a");
        sourceLink.className = "card-source";
        sourceLink.href = href;
        sourceLink.target = "_blank";
        sourceLink.rel = "noopener noreferrer";
        sourceLink.innerHTML = `
          <span class="card-source-dot" aria-hidden="true"></span>
          <span class="card-source-text"></span>
        `;
        sourceLink.querySelector(".card-source-text").textContent =
          item.sourceLabel || item.url;

        const actionsWrap = document.createElement("div");
        actionsWrap.className = "card-actions";

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "card-action-btn";
        editBtn.textContent = "Edit";
        editBtn.addEventListener("click", () => openEditDialog(item));

        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className = "card-action-btn is-danger";
        deleteBtn.textContent = "Delete";
        deleteBtn.addEventListener("click", () => openDeleteDialog(item));

        actionsWrap.appendChild(editBtn);
        actionsWrap.appendChild(deleteBtn);

        footerRow.appendChild(sourceLink);
        footerRow.appendChild(actionsWrap);

        card.appendChild(mainLink);
        card.appendChild(footerRow);
        cardsCol.appendChild(card);
      });

      li.appendChild(dateCol);
      li.appendChild(cardsCol);
      timelineEl.appendChild(li);
    });
  }

  function openAddDialog() {
    editingId = null;
    dialogTitleEl.textContent = "Add Work Entry";
    dialogSaveBtn.textContent = "Add Entry";
    fieldDate.value = formatISODate(new Date());
    fieldKind.value = "app";
    fieldTitle.value = "";
    fieldType.value = "Live Web App";
    fieldUrl.value = "";
    fieldSummary.value = "";
    showFormError(formErrorEl, "");
    entryDialog.showModal();
    fieldTitle.focus();
  }

  function openEditDialog(item) {
    editingId = item.id || null;
    dialogTitleEl.textContent = "Edit Work Entry";
    dialogSaveBtn.textContent = "Save Changes";
    fieldDate.value = item.date || formatISODate(new Date());
    fieldKind.value = item.kind === "guide" ? "guide" : "app";
    fieldTitle.value = item.title || "";
    fieldType.value = item.type || "";
    fieldUrl.value = item.url || "";
    fieldSummary.value = item.summary || "";
    showFormError(formErrorEl, "");
    entryDialog.showModal();
    fieldTitle.focus();
  }

  function closeEntryDialog() {
    entryDialog.close();
  }

  function openDeleteDialog(item) {
    pendingDeleteEntry = item;
    deleteCopyEl.textContent = `Remove "${item.title}" (${item.date}) from your daily work tracker?`;
    showFormError(deleteErrorEl, "");
    deleteDialog.showModal();
  }

  function closeDeleteDialog() {
    pendingDeleteEntry = null;
    deleteDialog.close();
  }

  fieldKind?.addEventListener("change", () => {
    const currentType = fieldType.value.trim();
    if (!currentType || currentType === "Live Web App" || currentType === "Guide / Docs") {
      fieldType.value = fieldKind.value === "guide" ? "Guide / Docs" : "Live Web App";
    }
  });

  addWorkBtn?.addEventListener("click", openAddDialog);
  dialogCloseBtn?.addEventListener("click", closeEntryDialog);
  dialogCancelBtn?.addEventListener("click", closeEntryDialog);
  deleteCloseBtn?.addEventListener("click", closeDeleteDialog);
  deleteCancelBtn?.addEventListener("click", closeDeleteDialog);

  entryForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    showFormError(formErrorEl, "");

    if (!isRemoteHost) {
      showFormError(
        formErrorEl,
        "Saving edits works on the live Netlify URL (https://sneha-work-tracker.netlify.app), not when opened as a local file.",
      );
      return;
    }

    const payload = {
      id: editingId,
      date: fieldDate.value.trim(),
      kind: fieldKind.value === "guide" ? "guide" : "app",
      title: fieldTitle.value.trim(),
      type: fieldType.value.trim(),
      url: fieldUrl.value.trim(),
      summary: fieldSummary.value.trim(),
    };

    const isUpdate = Boolean(editingId);
    dialogSaveBtn.disabled = true;
    dialogSaveBtn.textContent = isUpdate ? "Saving..." : "Adding...";

    try {
      const response = await fetch(API_URL, {
        method: isUpdate ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not save entry.");
      }

      if (Array.isArray(data.entries)) {
        entries = data.entries;
        render();
      }
      setStatus("");
      closeEntryDialog();
    } catch (err) {
      showFormError(formErrorEl, err instanceof Error ? err.message : "Could not save entry.");
    } finally {
      dialogSaveBtn.disabled = false;
      dialogSaveBtn.textContent = isUpdate ? "Save Changes" : "Add Entry";
    }
  });

  deleteConfirmBtn?.addEventListener("click", async () => {
    if (!pendingDeleteEntry) return;
    showFormError(deleteErrorEl, "");

    if (!isRemoteHost) {
      showFormError(
        deleteErrorEl,
        "Deleting entries works on the live Netlify URL (https://sneha-work-tracker.netlify.app), not when opened as a local file.",
      );
      return;
    }

    deleteConfirmBtn.disabled = true;
    deleteConfirmBtn.textContent = "Deleting...";

    try {
      const response = await fetch(
        `${API_URL}?id=${encodeURIComponent(pendingDeleteEntry.id)}`,
        { method: "DELETE" },
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not delete entry.");
      }

      if (Array.isArray(data.entries)) {
        entries = data.entries;
        render();
      }
      setStatus("");
      closeDeleteDialog();
    } catch (err) {
      showFormError(
        deleteErrorEl,
        err instanceof Error ? err.message : "Could not delete entry.",
      );
    } finally {
      deleteConfirmBtn.disabled = false;
      deleteConfirmBtn.textContent = "Delete";
    }
  });

  async function syncFromServer() {
    if (!isRemoteHost) return;
    try {
      const response = await fetch(API_URL, { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      if (Array.isArray(data.entries)) {
        entries = data.entries;
        render();
      }
    } catch {
      // Keep fallback seed rendered if network request fails.
    }
  }

  render();
  syncFromServer();
})();
