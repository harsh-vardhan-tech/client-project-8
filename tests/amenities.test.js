const fs = require("fs");
const path = require("path");
const {
  sanitizeInput,
  computeStatus,
  validateAmenityInput,
  createAmenitiesApp
} = require("../public/app");

const htmlMarkup = fs.readFileSync(
  path.join(__dirname, "../public/index.html"),
  "utf8"
);

function mountApp(options = {}) {
  const bodyMatch = htmlMarkup.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  document.body.innerHTML = bodyMatch ? bodyMatch[1] : htmlMarkup;
  localStorage.clear();
  return createAmenitiesApp({ syncDelayMs: 0, ...options });
}

describe("Boutique Hotel Amenities UI (ENG-19777)", () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(console, "log").mockImplementation(() => {});
  });

  describe("Security & Validation helpers", () => {
    test("sanitizes XSS payloads before storing in state", () => {
      const dirty = '<script>alert("xss")</script>Egyptian Towels<img src=x onerror=alert(1)>';
      const cleaned = sanitizeInput(dirty);

      expect(cleaned).not.toContain("<script>");
      expect(cleaned).not.toContain("<img");
      expect(cleaned).not.toContain("onerror=");
      expect(cleaned).toContain("Egyptian Towels");
    });

    test("neutralizes javascript: protocol strings", () => {
      expect(sanitizeInput("javascript:alert(1)")).not.toMatch(/javascript:/i);
    });

    test("computes consistent stock status labels", () => {
      expect(computeStatus(0)).toBe("Out of Stock");
      expect(computeStatus(3)).toBe("Low Stock");
      expect(computeStatus(12)).toBe("Available");
    });

    test("rejects invalid form inputs and returns field errors", () => {
      const result = validateAmenityInput({
        name: "   ",
        category: "",
        location: "",
        quantity: "-4"
      });

      expect(result.isValid).toBe(false);
      expect(result.errors.name).toBeTruthy();
      expect(result.errors.category).toBeTruthy();
      expect(result.errors.location).toBeTruthy();
      expect(result.errors.quantity).toBeTruthy();
    });
  });

  describe("Happy Path & Telemetry", () => {
    test("renders initial amenities and logs analytics on primary actions", async () => {
      const app = mountApp();
      await app.ready;

      const rows = document.querySelectorAll("#amenities-list [data-amenity-id]");
      expect(rows.length).toBeGreaterThan(0);

      const nameInput = document.getElementById("amenity-name");
      const categoryInput = document.getElementById("amenity-category");
      const locationInput = document.getElementById("amenity-location");
      const quantityInput = document.getElementById("amenity-quantity");
      const form = document.getElementById("amenity-form");

      nameInput.value = "Cedarwood Slippers";
      categoryInput.value = "Wellness";
      locationInput.value = "Floor 3 - Suites";
      quantityInput.value = "18";

      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await app.flushAsync();

      const updatedRows = document.querySelectorAll("#amenities-list [data-amenity-id]");
      expect(updatedRows.length).toBe(rows.length + 1);
      expect(document.getElementById("amenities-list").textContent).toContain("Cedarwood Slippers");

      expect(console.log).toHaveBeenCalledWith(
        expect.stringContaining("[Analytics] User interacted with Boutique Hotel Amenities UI")
      );
    });

    test("increments and decrements quantity cleanly", async () => {
      const app = mountApp();
      await app.ready;

      const firstIncBtn = document.querySelector('[data-action="increment"]');
      const qtyBefore = Number(
        document.querySelector('[data-testid="item-quantity"]').textContent
      );

      firstIncBtn.click();
      await app.flushAsync();

      const qtyAfter = Number(
        document.querySelector('[data-testid="item-quantity"]').textContent
      );
      expect(qtyAfter).toBe(qtyBefore + 1);
    });
  });

  describe("Unhappy Path (Empty States, Bad Connectivity, Invalid Inputs)", () => {
    test("displays 'No data found' when search matches no amenities", async () => {
      const app = mountApp();
      await app.ready;

      const searchInput = document.getElementById("search-input");
      searchInput.value = "nonexistent-item-xyz";
      searchInput.dispatchEvent(new Event("input", { bubbles: true }));

      const emptyState = document.getElementById("empty-state");
      expect(emptyState.hidden).toBe(false);
      expect(emptyState.textContent).toContain("No data found");
    });

    test("highlights invalid fields in red and prevents submission", async () => {
      const app = mountApp();
      await app.ready;

      const initialCount = document.querySelectorAll("#amenities-list [data-amenity-id]").length;
      const form = document.getElementById("amenity-form");
      const nameInput = document.getElementById("amenity-name");
      const locationInput = document.getElementById("amenity-location");
      const quantityInput = document.getElementById("amenity-quantity");

      nameInput.value = "";
      locationInput.value = "";
      quantityInput.value = "-1";

      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await app.flushAsync();

      expect(nameInput.getAttribute("aria-invalid")).toBe("true");
      expect(nameInput.classList.contains("input-invalid")).toBe(true);
      expect(locationInput.getAttribute("aria-invalid")).toBe("true");
      expect(quantityInput.getAttribute("aria-invalid")).toBe("true");

      const alertBanner = document.getElementById("form-error-summary");
      expect(alertBanner.hidden).toBe(false);

      const finalCount = document.querySelectorAll("#amenities-list [data-amenity-id]").length;
      expect(finalCount).toBe(initialCount);
    });

    test("shows loading indicator during slow 3G async operations and recovers on offline error", async () => {
      jest.useFakeTimers();
      const app = mountApp({ syncDelayMs: 600 });

      const loadingBanner = document.getElementById("loading-indicator");
      expect(loadingBanner.hidden).toBe(false);
      expect(loadingBanner.getAttribute("role")).toBe("status");

      await jest.advanceTimersByTimeAsync(650);
      await app.ready;
      expect(loadingBanner.hidden).toBe(true);

      // Simulate spotty internet failure on submit; data must remain safely stored locally
      const offlineToggle = document.getElementById("simulate-offline");
      offlineToggle.checked = true;
      offlineToggle.dispatchEvent(new Event("change", { bubbles: true }));

      document.getElementById("amenity-name").value = "Herbal Tea Set";
      document.getElementById("amenity-category").value = "Room Bar";
      document.getElementById("amenity-location").value = "Floor 1";
      document.getElementById("amenity-quantity").value = "10";

      document
        .getElementById("amenity-form")
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));

      expect(loadingBanner.hidden).toBe(false);
      await jest.advanceTimersByTimeAsync(650);
      await app.flushAsync();

      const connectionNotice = document.getElementById("connection-notice");
      expect(connectionNotice.hidden).toBe(false);
      expect(document.getElementById("amenities-list").textContent).toContain("Herbal Tea Set");

      jest.useRealTimers();
    });

    test("prevents XSS HTML injection inside rendered DOM", async () => {
      const app = mountApp();
      await app.ready;

      document.getElementById("amenity-name").value = '<img src=x onerror=alert(1)>Bath Salts';
      document.getElementById("amenity-category").value = "Bath & Linen";
      document.getElementById("amenity-location").value = "<script>evil()</script>Suite 101";
      document.getElementById("amenity-quantity").value = "6";

      document
        .getElementById("amenity-form")
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await app.flushAsync();

      const listEl = document.getElementById("amenities-list");
      expect(listEl.querySelector("img")).toBeNull();
      expect(listEl.querySelector("script")).toBeNull();
      expect(listEl.textContent).toContain("Bath Salts");
      expect(listEl.textContent).toContain("Suite 101");
    });
  });
});
