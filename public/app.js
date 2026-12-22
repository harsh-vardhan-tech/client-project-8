(function () {
  "use strict";

  const STORAGE_KEY = "boutique_hotel_amenities_v1";
  const ANALYTICS_PREFIX = "[Analytics] User interacted with Boutique Hotel Amenities UI";

  const DEFAULT_AMENITIES = [
    {
      id: "am-101",
      name: "Egyptian Cotton Towels",
      category: "Bath & Linen",
      location: "Floor 1 - Suites 101-108",
      quantity: 24,
      status: "Available",
      notes: "Fresh batch folded in linen closet A.",
      updatedAt: "2026-12-22T09:00:00.000Z"
    },
    {
      id: "am-102",
      name: "Artisanal Bath Robes",
      category: "Bath & Linen",
      location: "Floor 2 - Suites 201-206",
      quantity: 4,
      status: "Low Stock",
      notes: "Request laundry replenishment before 3 PM.",
      updatedAt: "2026-12-22T09:15:00.000Z"
    },
    {
      id: "am-103",
      name: "Single-Origin Espresso Capsules",
      category: "Room Bar",
      location: "Floor 3 - Penthouse",
      quantity: 0,
      status: "Out of Stock",
      notes: "Restock ordered from main pantry.",
      updatedAt: "2026-12-22T09:30:00.000Z"
    },
    {
      id: "am-104",
      name: "Lavender Pillow Mist",
      category: "Wellness",
      location: "All Floors - Turndown Cart",
      quantity: 14,
      status: "Available",
      notes: "Evening turndown service supply.",
      updatedAt: "2026-12-22T09:45:00.000Z"
    }
  ];

  function sanitizeInput(rawValue) {
    if (typeof rawValue !== "string") {
      return "";
    }

    return rawValue
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
      .replace(/<[^>]*>/g, " ")
      .replace(/(javascript|vbscript|data:text\/html)\s*:/gi, "")
      .replace(/on\w+\s*=/gi, "")
      .replace(/[<>]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function computeStatus(quantity) {
    if (quantity <= 0) {
      return "Out of Stock";
    }
    if (quantity <= 5) {
      return "Low Stock";
    }
    return "Available";
  }

  function validateAmenityInput(fields) {
    const errors = {};
    const name = sanitizeInput(fields.name);
    const category = sanitizeInput(fields.category);
    const location = sanitizeInput(fields.location);
    const rawQty = String(fields.quantity ?? "").trim();
    const parsedQty = Number(rawQty);

    if (!name || name.length < 2) {
      errors.name = "Enter an amenity name (at least 2 characters).";
    }
    if (!category) {
      errors.category = "Select a valid category.";
    }
    if (!location) {
      errors.location = "Enter a floor or suite location.";
    }
    if (
      rawQty === "" ||
      Number.isNaN(parsedQty) ||
      !Number.isInteger(parsedQty) ||
      parsedQty < 0 ||
      parsedQty > 9999
    ) {
      errors.quantity = "Enter a whole quantity between 0 and 9999.";
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors
    };
  }

  function logAnalytics(action) {
    console.log(`${ANALYTICS_PREFIX}: ${action}`);
  }

  function cloneDefaults() {
    return DEFAULT_AMENITIES.map((item) => ({ ...item }));
  }

  function loadStoredAmenities() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return cloneDefaults();
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return cloneDefaults();
      }
      return parsed;
    } catch (_error) {
      return cloneDefaults();
    }
  }

  function saveStoredAmenities(items) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (_error) {
      // Ignore storage quota errors in restricted browser modes
    }
  }

  function wait(ms) {
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }

  function createAmenitiesApp(options = {}) {
    const baseDelayMs = typeof options.syncDelayMs === "number" ? options.syncDelayMs : 250;
    const pendingTasks = new Set();

    const loadingEl = document.getElementById("loading-indicator");
    const connectionNoticeEl = document.getElementById("connection-notice");
    const connectionNoticeTextEl = document.getElementById("connection-notice-text");
    const retrySyncBtn = document.getElementById("retry-sync-btn");
    const slow3gToggle = document.getElementById("simulate-slow-3g");
    const offlineToggle = document.getElementById("simulate-offline");

    const metricTotalEl = document.getElementById("metric-total");
    const metricAvailableEl = document.getElementById("metric-available");
    const metricLowEl = document.getElementById("metric-low");
    const metricOutEl = document.getElementById("metric-out");

    const formEl = document.getElementById("amenity-form");
    const submitBtn = document.getElementById("submit-amenity-btn");
    const errorSummaryEl = document.getElementById("form-error-summary");

    const nameInput = document.getElementById("amenity-name");
    const categoryInput = document.getElementById("amenity-category");
    const locationInput = document.getElementById("amenity-location");
    const quantityInput = document.getElementById("amenity-quantity");
    const notesInput = document.getElementById("amenity-notes");

    const searchInput = document.getElementById("search-input");
    const filterCategory = document.getElementById("filter-category");
    const filterStatus = document.getElementById("filter-status");
    const clearFiltersBtn = document.getElementById("clear-filters-btn");
    const resetDemoBtn = document.getElementById("reset-demo-btn");
    const emptyStateEl = document.getElementById("empty-state");
    const listEl = document.getElementById("amenities-list");

    const fieldMap = {
      name: {
        input: nameInput,
        errorEl: document.getElementById("error-amenity-name")
      },
      category: {
        input: categoryInput,
        errorEl: document.getElementById("error-amenity-category")
      },
      location: {
        input: locationInput,
        errorEl: document.getElementById("error-amenity-location")
      },
      quantity: {
        input: quantityInput,
        errorEl: document.getElementById("error-amenity-quantity")
      }
    };

    const state = {
      items: [],
      search: "",
      category: "All",
      status: "All",
      activeOps: 0,
      pendingSync: false
    };

    function isOfflineMode() {
      const browserOffline = typeof navigator !== "undefined" && navigator.onLine === false;
      return Boolean(offlineToggle?.checked || browserOffline);
    }

    function getSyncDelay() {
      if (slow3gToggle?.checked) {
        return Math.max(baseDelayMs, 1400);
      }
      return baseDelayMs;
    }

    function setLoading(isLoading) {
      if (!loadingEl) return;
      loadingEl.hidden = !isLoading;
      if (submitBtn) {
        submitBtn.disabled = isLoading;
      }
    }

    function showConnectionNotice(show, message) {
      if (!connectionNoticeEl) return;
      connectionNoticeEl.hidden = !show;
      if (message && connectionNoticeTextEl) {
        connectionNoticeTextEl.textContent = message;
      }
    }

    function clearFieldErrors() {
      Object.values(fieldMap).forEach(({ input, errorEl }) => {
        if (input) {
          input.classList.remove("input-invalid");
          input.removeAttribute("aria-invalid");
        }
        if (errorEl) {
          errorEl.textContent = "";
          errorEl.hidden = true;
        }
      });

      if (errorSummaryEl) {
        errorSummaryEl.textContent = "";
        errorSummaryEl.hidden = true;
      }
    }

    function renderFieldErrors(errors) {
      const messages = [];
      let firstInvalidInput = null;

      Object.entries(errors).forEach(([key, message]) => {
        const entry = fieldMap[key];
        if (!entry) return;

        if (!firstInvalidInput) {
          firstInvalidInput = entry.input;
        }

        if (entry.input) {
          entry.input.classList.add("input-invalid");
          entry.input.setAttribute("aria-invalid", "true");
        }
        if (entry.errorEl) {
          entry.errorEl.textContent = message;
          entry.errorEl.hidden = false;
        }
        messages.push(message);
      });

      if (errorSummaryEl && messages.length > 0) {
        errorSummaryEl.textContent = `Please fix ${messages.length} highlighted field(s) before submitting.`;
        errorSummaryEl.hidden = false;
      }

      if (firstInvalidInput && typeof firstInvalidInput.focus === "function") {
        firstInvalidInput.focus();
      }
    }

    function renderSummary() {
      const total = state.items.length;
      const available = state.items.filter((item) => item.status === "Available").length;
      const low = state.items.filter((item) => item.status === "Low Stock").length;
      const out = state.items.filter((item) => item.status === "Out of Stock").length;

      metricTotalEl.textContent = String(total);
      metricAvailableEl.textContent = String(available);
      metricLowEl.textContent = String(low);
      metricOutEl.textContent = String(out);
    }

    function getFilteredItems() {
      const query = state.search.toLowerCase();
      return state.items.filter((item) => {
        const matchesCategory = state.category === "All" || item.category === state.category;
        const matchesStatus = state.status === "All" || item.status === state.status;
        const matchesSearch =
          !query ||
          item.name.toLowerCase().includes(query) ||
          item.location.toLowerCase().includes(query) ||
          (item.notes && item.notes.toLowerCase().includes(query));

        return matchesCategory && matchesStatus && matchesSearch;
      });
    }

    function buildStatusTagClass(status) {
      if (status === "Out of Stock") {
        return "status-tag status-tag--out";
      }
      if (status === "Low Stock") {
        return "status-tag status-tag--low";
      }
      return "status-tag";
    }

    function renderList() {
      renderSummary();
      const visibleItems = getFilteredItems();

      listEl.textContent = "";

      if (visibleItems.length === 0) {
        emptyStateEl.hidden = false;
        return;
      }

      emptyStateEl.hidden = true;

      visibleItems.forEach((item) => {
        const li = document.createElement("li");
        li.className = "amenity-card";
        li.setAttribute("data-amenity-id", item.id);

        const topRow = document.createElement("div");
        topRow.className = "amenity-top";

        const titleWrap = document.createElement("div");
        const titleEl = document.createElement("h3");
        titleEl.textContent = item.name;

        const metaEl = document.createElement("p");
        metaEl.className = "amenity-meta";
        const updatedLabel = item.updatedAt
          ? new Date(item.updatedAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit"
            })
          : "";
        metaEl.textContent = updatedLabel
          ? `${item.category} | ${item.location} | Updated ${updatedLabel}`
          : `${item.category} | ${item.location}`;

        titleWrap.appendChild(titleEl);
        titleWrap.appendChild(metaEl);

        const statusTag = document.createElement("span");
        statusTag.className = buildStatusTagClass(item.status);
        statusTag.textContent = item.status;

        topRow.appendChild(titleWrap);
        topRow.appendChild(statusTag);
        li.appendChild(topRow);

        if (item.notes) {
          const notesEl = document.createElement("p");
          notesEl.className = "amenity-notes";
          notesEl.textContent = item.notes;
          li.appendChild(notesEl);
        }

        const actionsRow = document.createElement("div");
        actionsRow.className = "amenity-actions";

        const qtyControls = document.createElement("div");
        qtyControls.className = "qty-controls";

        const decBtn = document.createElement("button");
        decBtn.type = "button";
        decBtn.className = "btn btn-secondary btn-compact";
        decBtn.textContent = "-";
        decBtn.setAttribute("data-action", "decrement");
        decBtn.setAttribute("data-id", item.id);
        decBtn.setAttribute("aria-label", `Decrease stock for ${item.name}`);
        decBtn.disabled = item.quantity <= 0;

        const qtyValue = document.createElement("span");
        qtyValue.className = "qty-value";
        qtyValue.setAttribute("data-testid", "item-quantity");
        qtyValue.textContent = String(item.quantity);

        const incBtn = document.createElement("button");
        incBtn.type = "button";
        incBtn.className = "btn btn-secondary btn-compact";
        incBtn.textContent = "+";
        incBtn.setAttribute("data-action", "increment");
        incBtn.setAttribute("data-id", item.id);
        incBtn.setAttribute("aria-label", `Increase stock for ${item.name}`);

        qtyControls.appendChild(decBtn);
        qtyControls.appendChild(qtyValue);
        qtyControls.appendChild(incBtn);

        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className = "btn btn-secondary btn-compact";
        deleteBtn.textContent = "Remove";
        deleteBtn.setAttribute("data-action", "delete");
        deleteBtn.setAttribute("data-id", item.id);
        deleteBtn.setAttribute("aria-label", `Remove ${item.name}`);

        actionsRow.appendChild(qtyControls);
        actionsRow.appendChild(deleteBtn);
        li.appendChild(actionsRow);

        listEl.appendChild(li);
      });
    }

    function trackAsync(taskPromise) {
      pendingTasks.add(taskPromise);
      return taskPromise.finally(() => {
        pendingTasks.delete(taskPromise);
      });
    }

    async function runSyncOperation(actionLabel, mutateFn) {
      state.activeOps += 1;
      setLoading(true);

      const delay = getSyncDelay();
      if (delay > 0) {
        await wait(delay);
      }

      if (mutateFn) {
        mutateFn();
        saveStoredAmenities(state.items);
      }

      if (isOfflineMode()) {
        state.pendingSync = true;
        showConnectionNotice(
          true,
          "Spotty or offline connection detected. Changes saved locally and queued for sync."
        );
      } else {
        state.pendingSync = false;
        showConnectionNotice(false);
      }

      renderList();
      logAnalytics(actionLabel);

      state.activeOps = Math.max(0, state.activeOps - 1);
      if (state.activeOps === 0) {
        setLoading(false);
      }
    }

    function handleSubmit(event) {
      event.preventDefault();
      clearFieldErrors();

      const rawPayload = {
        name: nameInput.value,
        category: categoryInput.value,
        location: locationInput.value,
        quantity: quantityInput.value,
        notes: notesInput.value
      };

      const validation = validateAmenityInput(rawPayload);
      if (!validation.isValid) {
        renderFieldErrors(validation.errors);
        return;
      }

      const quantity = Number(String(rawPayload.quantity).trim());
      const newAmenity = {
        id: `am-${Date.now()}`,
        name: sanitizeInput(rawPayload.name),
        category: sanitizeInput(rawPayload.category),
        location: sanitizeInput(rawPayload.location),
        quantity,
        status: computeStatus(quantity),
        notes: sanitizeInput(rawPayload.notes),
        updatedAt: new Date().toISOString()
      };

      trackAsync(
        runSyncOperation(`Added amenity "${newAmenity.name}"`, () => {
          state.items = [newAmenity, ...state.items];
          formEl.reset();
        })
      );
    }

    function handleListClick(event) {
      const button = event.target.closest("button[data-action]");
      if (!button) return;

      const action = button.getAttribute("data-action");
      const id = button.getAttribute("data-id");
      const target = state.items.find((item) => item.id === id);
      if (!target) return;

      if (action === "increment") {
        trackAsync(
          runSyncOperation(`Incremented stock for "${target.name}"`, () => {
            state.items = state.items.map((item) => {
              if (item.id !== id) return item;
              const nextQty = item.quantity + 1;
              return {
                ...item,
                quantity: nextQty,
                status: computeStatus(nextQty),
                updatedAt: new Date().toISOString()
              };
            });
          })
        );
      } else if (action === "decrement") {
        trackAsync(
          runSyncOperation(`Decremented stock for "${target.name}"`, () => {
            state.items = state.items.map((item) => {
              if (item.id !== id) return item;
              const nextQty = Math.max(0, item.quantity - 1);
              return {
                ...item,
                quantity: nextQty,
                status: computeStatus(nextQty),
                updatedAt: new Date().toISOString()
              };
            });
          })
        );
      } else if (action === "delete") {
        trackAsync(
          runSyncOperation(`Removed amenity "${target.name}"`, () => {
            state.items = state.items.filter((item) => item.id !== id);
          })
        );
      }
    }

    function clearFilters() {
      state.search = "";
      state.category = "All";
      state.status = "All";
      searchInput.value = "";
      filterCategory.value = "All";
      filterStatus.value = "All";
      renderList();
      logAnalytics("Cleared search and filters");
    }

    formEl.addEventListener("submit", handleSubmit);
    listEl.addEventListener("click", handleListClick);

    searchInput.addEventListener("input", () => {
      state.search = sanitizeInput(searchInput.value);
      renderList();
      logAnalytics("Searched amenities");
    });

    filterCategory.addEventListener("change", () => {
      state.category = filterCategory.value;
      renderList();
      logAnalytics(`Filtered category: ${state.category}`);
    });

    filterStatus.addEventListener("change", () => {
      state.status = filterStatus.value;
      renderList();
      logAnalytics(`Filtered status: ${state.status}`);
    });

    clearFiltersBtn.addEventListener("click", clearFilters);

    resetDemoBtn.addEventListener("click", () => {
      trackAsync(
        runSyncOperation("Reset amenities to default inventory", () => {
          state.items = cloneDefaults();
        })
      );
    });

    if (retrySyncBtn) {
      retrySyncBtn.addEventListener("click", () => {
        if (offlineToggle && offlineToggle.checked) {
          offlineToggle.checked = false;
        }
        trackAsync(runSyncOperation("Retried inventory sync", null));
      });
    }

    if (offlineToggle) {
      offlineToggle.addEventListener("change", () => {
        if (offlineToggle.checked) {
          showConnectionNotice(
            true,
            "Offline simulation enabled. Updates will be preserved locally."
          );
        } else if (!state.pendingSync) {
          showConnectionNotice(false);
        }
      });
    }

    Object.values(fieldMap).forEach(({ input, errorEl }) => {
      if (!input) return;
      input.addEventListener("input", () => {
        if (input.classList.contains("input-invalid")) {
          input.classList.remove("input-invalid");
          input.removeAttribute("aria-invalid");
          if (errorEl) {
            errorEl.textContent = "";
            errorEl.hidden = true;
          }
        }
      });
    });

    if (typeof window !== "undefined") {
      window.addEventListener("offline", () => {
        showConnectionNotice(
          true,
          "Internet connection lost. Updates are saved locally until reconnected."
        );
      });

      window.addEventListener("online", () => {
        if (state.pendingSync) {
          trackAsync(runSyncOperation("Auto-synced after connection restored", null));
        } else {
          showConnectionNotice(false);
        }
      });
    }

    const ready = trackAsync(
      runSyncOperation("Loaded inventory dashboard", () => {
        state.items = loadStoredAmenities();
      })
    );

    return {
      ready,
      flushAsync: async () => {
        while (pendingTasks.size > 0) {
          await Promise.allSettled(Array.from(pendingTasks));
        }
      }
    };
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", () => {
      if (document.getElementById("amenity-form")) {
        createAmenitiesApp();
      }
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      sanitizeInput,
      computeStatus,
      validateAmenityInput,
      createAmenitiesApp
    };
  }
})();
