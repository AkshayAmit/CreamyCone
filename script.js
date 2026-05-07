const STORAGE_KEY = "beautyState";
const CATALOG_VERSION = 2;
const API_BASE_URL = window.API_BASE_URL || "/api";

const defaultState = {
    catalogVersion: CATALOG_VERSION,
    services: [
        { id: 1, title: "Precision Haircut", description: "Shape, texture, and finish tailored to your face frame.", price: 799, duration: "45 mins" },
        { id: 2, title: "Color & Highlights", description: "Rich global color, balayage, or soft highlights with tonal balance.", price: 1499, duration: "90 mins" },
        { id: 3, title: "Blowout & Style", description: "Smooth, airy styling for daily polish or evening plans.", price: 599, duration: "40 mins" },
        { id: 4, title: "Scalp Spa Ritual", description: "Deep cleansing, massage, and hydration for a calmer scalp.", price: 1099, duration: "75 mins" },
        { id: 5, title: "Keratin Gloss", description: "Frizz control and luminous softness with a premium gloss finish.", price: 2399, duration: "120 mins" },
        { id: 6, title: "Bridal Trial", description: "Consultation, styling test, and a refined camera-ready look.", price: 2999, duration: "150 mins" },
        { id: 7, title: "Root Touch-Up", description: "Fresh root coverage with seamless tone matching and shine care.", price: 999, duration: "60 mins" },
        { id: 8, title: "Luxury Manicure", description: "Nail shaping, cuticle care, massage, and a clean gloss finish.", price: 899, duration: "50 mins" },
        { id: 9, title: "Clean-Up Facial", description: "Gentle cleansing, exfoliation, mask therapy, and skin hydration.", price: 1299, duration: "60 mins" },
        { id: 10, title: "Saree Draping & Styling", description: "Occasion-ready draping, hair touch-up, and final styling details.", price: 1199, duration: "45 mins" }
    ],
    locations: [
        { id: 1, name: "Bandra Atelier", address: "14 Linking Road", city: "Mumbai" },
        { id: 2, name: "Indiranagar Studio", address: "7 12th Main Road", city: "Bengaluru" },
        { id: 3, name: "Khan Market Suite", address: "22 Middle Lane", city: "New Delhi" }
    ],
    experiences: [
        { id: 1, title: "Luxury Comfort", description: "Quiet styling suites, measured lighting, and refreshments throughout your visit." },
        { id: 2, title: "Expert Guidance", description: "Stylists recommend cuts, color, and care routines for your hair type." },
        { id: 3, title: "Modern Ambience", description: "A calm deep-blue interior palette keeps the space polished and easy on the eyes." },
        { id: 4, title: "Trusted Quality", description: "Premium products and consistent salon standards for every appointment." }
    ],
    bookings: []
};

const aboutFeatures = [
    { title: "Expert Stylists", description: "Certified professionals for every hair type, texture, and finish." },
    { title: "Premium Products", description: "Care products are selected for shine, comfort, and lasting softness." },
    { title: "Easy Booking", description: "Reserve your seat instantly with saved appointment details." },
    { title: "Personalized Care", description: "Treatments are adapted to your mood, routine, and styling goals." },
    { title: "Relaxed Atmosphere", description: "A quiet studio setting designed to help you unwind." },
    { title: "Consistent Service", description: "Clear pricing, prepared slots, and thoughtful customer care." }
];

let appState = clone(defaultState);
let backendAvailable = true;
const pageBody = document.body.dataset.page;

function clone(data) {
    return JSON.parse(JSON.stringify(data));
}

function normalizeState(data) {
    const parsed = data && typeof data === "object" ? data : {};
    const refreshCatalog = parsed.catalogVersion !== CATALOG_VERSION;

    return {
        catalogVersion: CATALOG_VERSION,
        services: refreshCatalog || !Array.isArray(parsed.services) ? clone(defaultState.services) : parsed.services,
        locations: refreshCatalog || !Array.isArray(parsed.locations) ? clone(defaultState.locations) : parsed.locations,
        experiences: refreshCatalog || !Array.isArray(parsed.experiences) ? clone(defaultState.experiences) : parsed.experiences,
        bookings: Array.isArray(parsed.bookings) ? parsed.bookings : []
    };
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#039;"
    }[char]));
}

function formatPriceINR(price) {
    const amount = Number(price) || 0;
    return `\u20B9${amount.toLocaleString("en-IN")}`;
}

function loadLocalState() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        return saved ? normalizeState(JSON.parse(saved)) : clone(defaultState);
    } catch (error) {
        console.warn("Invalid saved state, restoring defaults.", error);
        return clone(defaultState);
    }
}

function saveLocalState() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    } catch (error) {
        console.warn("Unable to save fallback state locally.", error);
    }
}

async function apiRequest(path, options = {}) {
    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {})
    };

    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok || payload.success === false) {
        const error = new Error(payload.error || `Request failed with status ${response.status}`);
        error.status = response.status;
        throw error;
    }

    return payload.data;
}

async function hydrateState() {
    try {
        appState = normalizeState(await apiRequest("/state"));
        backendAvailable = true;
        saveLocalState();
    } catch (error) {
        backendAvailable = false;
        appState = loadLocalState();
        console.warn("Backend unavailable. Using local fallback state.", error);
    }
}

async function syncStateChange(path, options, fallbackMutator) {
    try {
        appState = normalizeState(await apiRequest(path, options));
        backendAvailable = true;
        saveLocalState();
        return true;
    } catch (error) {
        if (error.status && error.status < 500) {
            throw error;
        }

        backendAvailable = false;
        if (fallbackMutator) {
            fallbackMutator();
            appState = normalizeState(appState);
            saveLocalState();
        }
        console.warn("Backend write failed. Applied local fallback where possible.", error);
        return false;
    }
}

function getServiceByTitle(title) {
    return appState.services.find((service) => service.title === title) || null;
}

function initHome() {
    renderServiceCarousel();
    renderLocations();
    renderExperience();
    renderAboutMarquee();
    populateBookingOptions();
    setMinimumBookingDate();
    updateBookingSummary();
    initServiceMarquee();

    document.getElementById("bookingForm")?.addEventListener("submit", handleBookingSubmit);
    document.getElementById("customerService")?.addEventListener("change", updateBookingSummary);
    document.getElementById("customerDate")?.addEventListener("input", updateBookingSummary);
    document.getElementById("customerTime")?.addEventListener("change", updateBookingSummary);
}

function initAdmin() {
    renderAdminServices();
    renderAdminBookings();
    updateAdminCounts();

    document.getElementById("serviceForm")?.addEventListener("submit", handleAddService);
    document.getElementById("clearBookings")?.addEventListener("click", handleClearBookings);
    document.getElementById("refreshData")?.addEventListener("click", handleRefreshData);
    document.getElementById("restoreDefaults")?.addEventListener("click", handleRestoreDefaults);
    document.getElementById("adminServices")?.addEventListener("click", handleServiceManagerClick);
}

function initNavigation() {
    const menuButton = document.getElementById("menuToggle");
    const nav = document.getElementById("primaryNav");
    if (!menuButton || !nav) return;

    menuButton.addEventListener("click", () => {
        const isOpen = nav.classList.toggle("open");
        menuButton.setAttribute("aria-expanded", String(isOpen));
    });

    nav.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => {
            nav.classList.remove("open");
            menuButton.setAttribute("aria-expanded", "false");
        });
    });
}

function setMinimumBookingDate() {
    const dateInput = document.getElementById("customerDate");
    if (!dateInput) return;

    const today = new Date();
    dateInput.min = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

function renderServiceCarousel() {
    const carousel = document.getElementById("serviceCarousel");
    if (!carousel) return;

    carousel.innerHTML = appState.services.map((service) => `
        <article class="carousel-card card animate-fade-in">
            <div class="card-top">
                <span class="card-pill">${escapeHTML(service.duration)}</span>
                <span class="card-pill">${escapeHTML(formatPriceINR(service.price))}</span>
            </div>
            <h3 class="card-title">${escapeHTML(service.title)}</h3>
            <p>${escapeHTML(service.description)}</p>
        </article>
    `).join("");
}

function initServiceMarquee() {
    const carousel = document.getElementById("serviceCarousel");
    if (!carousel) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion || carousel.scrollWidth <= carousel.clientWidth) return;

    let isPaused = false;
    let previousTime = 0;
    const speed = 34;

    const pause = () => { isPaused = true; };
    const play = () => { isPaused = false; };

    carousel.addEventListener("mouseenter", pause);
    carousel.addEventListener("mouseleave", play);
    carousel.addEventListener("focusin", pause);
    carousel.addEventListener("focusout", play);
    carousel.addEventListener("pointerdown", pause);
    carousel.addEventListener("pointerup", play);

    function moveMarquee(timestamp) {
        if (!previousTime) previousTime = timestamp;
        const elapsed = timestamp - previousTime;
        previousTime = timestamp;

        const maxScroll = carousel.scrollWidth - carousel.clientWidth;
        if (!isPaused && maxScroll > 0) {
            carousel.scrollLeft += (speed * elapsed) / 1000;
            if (carousel.scrollLeft >= maxScroll - 1) {
                carousel.scrollLeft = 0;
            }
        }

        requestAnimationFrame(moveMarquee);
    }

    requestAnimationFrame(moveMarquee);
}

function renderAboutMarquee() {
    const marquee = document.getElementById("aboutMarquee");
    if (!marquee) return;

    const marqueeFeatures = [...aboutFeatures, ...aboutFeatures];
    marquee.innerHTML = marqueeFeatures.map((feature) => `
        <div class="feature-card animate-fade-in">
            <strong>${escapeHTML(feature.title)}</strong>
            <p>${escapeHTML(feature.description)}</p>
        </div>
    `).join("");
}

function renderLocations() {
    const container = document.getElementById("locationCards");
    if (!container) return;

    container.innerHTML = appState.locations.map((location) => `
        <article class="location-card animate-slide-up">
            <h3 class="location-title">${escapeHTML(location.name)}</h3>
            <p>${escapeHTML(location.address)}</p>
            <p>${escapeHTML(location.city)}</p>
        </article>
    `).join("");
}

function renderExperience() {
    const container = document.getElementById("experienceCards");
    if (!container) return;

    container.innerHTML = appState.experiences.map((item) => `
        <article class="experience-card animate-slide-up">
            <h3 class="experience-title">${escapeHTML(item.title)}</h3>
            <p>${escapeHTML(item.description)}</p>
        </article>
    `).join("");
}

function populateBookingOptions() {
    const select = document.getElementById("customerService");
    if (!select) return;

    if (!appState.services.length) {
        select.innerHTML = '<option value="">No services available</option>';
        select.disabled = true;
        return;
    }

    select.disabled = false;
    select.innerHTML = appState.services.map((service) => `
        <option value="${escapeHTML(service.title)}">${escapeHTML(service.title)} - ${escapeHTML(formatPriceINR(service.price))}</option>
    `).join("");
}

function updateBookingSummary() {
    const selectedTitle = document.getElementById("customerService")?.value || "";
    const selectedService = getServiceByTitle(selectedTitle);
    const selectedDate = document.getElementById("customerDate")?.value;
    const selectedTime = document.getElementById("customerTime")?.value;

    const summaryService = document.getElementById("summaryService");
    const summaryPrice = document.getElementById("summaryPrice");
    const summaryDate = document.getElementById("summaryDate");
    const summaryTime = document.getElementById("summaryTime");

    if (summaryService) summaryService.textContent = selectedService ? selectedService.title : "Select a service";
    if (summaryPrice) summaryPrice.textContent = selectedService ? formatPriceINR(selectedService.price) : "\u20B90";
    if (summaryDate) summaryDate.textContent = selectedDate || "No date selected";
    if (summaryTime) summaryTime.textContent = selectedTime || "No time selected";
}

async function handleBookingSubmit(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const booking = {
        name: document.getElementById("customerName")?.value.trim(),
        email: document.getElementById("customerEmail")?.value.trim(),
        phone: document.getElementById("customerPhone")?.value.trim(),
        service: document.getElementById("customerService")?.value,
        date: document.getElementById("customerDate")?.value,
        time: document.getElementById("customerTime")?.value
    };

    if (!booking.name || !booking.email || !booking.phone || !booking.service || !booking.date || !booking.time) {
        showBookingMessage("Please fill out every field.", false);
        return;
    }

    try {
        const synced = await syncStateChange("/bookings", {
            method: "POST",
            body: JSON.stringify(booking)
        }, () => {
            appState.bookings.unshift({
                id: Date.now(),
                ...booking,
                createdAt: new Date().toISOString()
            });
        });

        const suffix = synced ? "We will email confirmation to" : "Saved in this browser while the server is unreachable. Confirmation email:";
        showBookingMessage(`Your seat is booked for ${booking.date} at ${booking.time}. ${suffix} ${booking.email}.`, true);
        form.reset();
        updateBookingSummary();
    } catch (error) {
        showBookingMessage(error.message || "Unable to save this booking.", false);
    }
}

function showBookingMessage(message, success) {
    const result = document.getElementById("bookingResult");
    if (!result) return;

    result.textContent = message;
    result.style.color = success ? "#a9d8b0" : "#e7a2a2";
    setTimeout(() => {
        result.textContent = "";
    }, 7000);
}

function renderAdminBookings() {
    const wrapper = document.getElementById("adminBookings");
    if (!wrapper) return;

    if (!appState.bookings.length) {
        wrapper.innerHTML = '<div class="admin-table"><p>No bookings yet. Bookings appear when users reserve a seat.</p></div>';
        return;
    }

    wrapper.innerHTML = `
        <div class="admin-table">
            <table>
                <thead>
                    <tr><th>Name</th><th>Service</th><th>Date</th><th>Time</th><th>Contact</th></tr>
                </thead>
                <tbody>
                    ${appState.bookings.map((booking) => `
                        <tr>
                            <td>${escapeHTML(booking.name)}</td>
                            <td>${escapeHTML(booking.service)}</td>
                            <td>${escapeHTML(booking.date)}</td>
                            <td>${escapeHTML(booking.time)}</td>
                            <td>${escapeHTML(booking.email)}<br>${escapeHTML(booking.phone || "")}</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}

function renderAdminServices() {
    const manager = document.getElementById("adminServices");
    if (!manager) return;

    if (!appState.services.length) {
        manager.innerHTML = '<p class="form-note">No services available. Add one below or restore defaults.</p>';
        return;
    }

    manager.innerHTML = appState.services.map((service) => `
        <div class="service-item animate-fade-in">
            <div>
                <h4>${escapeHTML(service.title)}</h4>
                <p>${escapeHTML(service.description)}</p>
            </div>
            <div class="service-actions">
                <span>${escapeHTML(formatPriceINR(service.price))}</span>
                <button class="btn btn-outline" type="button" data-delete-service="${escapeHTML(service.id)}">Delete</button>
            </div>
        </div>
    `).join("");
}

function updateAdminCounts() {
    const bookingCount = document.getElementById("bookingCount");
    const serviceCount = document.getElementById("serviceCount");

    if (bookingCount) bookingCount.textContent = String(appState.bookings.length);
    if (serviceCount) serviceCount.textContent = String(appState.services.length);
}

async function handleAddService(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const service = {
        title: document.getElementById("newServiceName")?.value.trim(),
        description: document.getElementById("newServiceDesc")?.value.trim(),
        price: Number(document.getElementById("newServicePrice")?.value),
        duration: document.getElementById("newServiceDuration")?.value.trim()
    };

    if (!service.title || !service.description || !service.price || !service.duration) return;

    try {
        await syncStateChange("/services", {
            method: "POST",
            body: JSON.stringify(service)
        }, () => {
            const nextId = Math.max(0, ...appState.services.map((item) => Number(item.id) || 0)) + 1;
            appState.services.push({ id: nextId, ...service });
        });

        renderAdminServices();
        updateAdminCounts();
        form.reset();
    } catch (error) {
        alert(error.message || "Unable to add service.");
    }
}

function handleServiceManagerClick(event) {
    const button = event.target.closest("[data-delete-service]");
    if (!button) return;

    deleteService(Number(button.dataset.deleteService));
}

async function deleteService(id) {
    if (!Number.isInteger(id)) return;

    try {
        await syncStateChange(`/services/${id}`, {
            method: "DELETE"
        }, () => {
            appState.services = appState.services.filter((service) => Number(service.id) !== id);
        });

        renderAdminServices();
        updateAdminCounts();
    } catch (error) {
        alert(error.message || "Unable to delete service.");
    }
}

async function handleClearBookings() {
    if (!confirm("Clear all bookings from the salon dashboard?")) return;

    try {
        await syncStateChange("/bookings", {
            method: "DELETE"
        }, () => {
            appState.bookings = [];
        });

        renderAdminBookings();
        updateAdminCounts();
    } catch (error) {
        alert(error.message || "Unable to clear bookings.");
    }
}

async function handleRefreshData() {
    await hydrateState();
    renderAdminServices();
    renderAdminBookings();
    updateAdminCounts();
}

async function handleRestoreDefaults() {
    if (!confirm("Restore the default service list?")) return;

    try {
        await syncStateChange("/services/restore-defaults", {
            method: "POST"
        }, () => {
            appState.catalogVersion = CATALOG_VERSION;
            appState.services = clone(defaultState.services);
            appState.locations = clone(defaultState.locations);
            appState.experiences = clone(defaultState.experiences);
        });

        renderAdminServices();
        renderAdminBookings();
        updateAdminCounts();
    } catch (error) {
        alert(error.message || "Unable to restore defaults.");
    }
}

window.deleteService = deleteService;

window.addEventListener("DOMContentLoaded", async () => {
    initNavigation();
    await hydrateState();
    if (pageBody === "home") initHome();
    if (pageBody === "admin") initAdmin();

    if (!backendAvailable) {
        console.info("Using browser fallback state until the backend is reachable.");
    }
});
