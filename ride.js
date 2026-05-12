const state = {
  upcoming: [],
  past: [],
  role: "rider", // or 'driver'
  preferences: {
    ac: false,
    favorites: true,
    payment: "cash",
  },
};

async function fetchRidesFromApi() {
  const response = await fetch("/api/rides");
  if (!response.ok) throw new Error("Failed to fetch rides");
  const payload = await response.json();
  return {
    upcoming: Array.isArray(payload.upcoming) ? payload.upcoming : [],
    past: Array.isArray(payload.past) ? payload.past : [],
  };
}

async function saveRidesToApi() {
  try {
    await fetch("/api/rides", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        upcoming: state.upcoming,
        past: state.past,
      }),
    });
  } catch (err) {
    console.warn("Could not sync rides to backend", err);
  }
}

function loadFromStorage() {
  try {
    const savedRides = JSON.parse(localStorage.getItem("sr_rides") || "{}");
    state.upcoming = savedRides.upcoming || [];
    state.past = savedRides.past || [];

    const savedPrefs = JSON.parse(localStorage.getItem("sr_prefs") || "{}");
    state.preferences = {
      ...state.preferences,
      ...savedPrefs,
    };
  } catch {
    // ignore
  }
}

function syncRidesFromStorageAndRender() {
  loadFromStorage();
  renderRides();
  renderStats();
}

function saveToStorage() {
  localStorage.setItem(
    "sr_rides",
    JSON.stringify({
      upcoming: state.upcoming,
      past: state.past,
    })
  );
  saveRidesToApi();
}

function savePrefsToStorage() {
  localStorage.setItem("sr_prefs", JSON.stringify(state.preferences));
}

function formatTimeLabel(minutesFromNow) {
  if (minutesFromNow <= 2) return "Arriving now";
  if (minutesFromNow <= 60) return `${minutesFromNow} min`;
  const hours = Math.round(minutesFromNow / 60);
  return `${hours} hr${hours > 1 ? "s" : ""}`;
}

function estimatePrice(distanceKm, type) {
  const base = 25;
  const perKm = {
    Go: 12,
    Comfort: 16,
    XL: 20,
    Bike: 8,
    Auto: 10,
    "7-Seater": 22,
  }[type];
  // Add a small dynamic factor so prices change on each search
  const variability = 0.9 + Math.random() * 0.4; // between 0.9x and 1.3x
  return Math.round((base + perKm * distanceKm) * variability);
}

function randomDistance() {
  return 3 + Math.random() * 12;
}

function randomDriverToPickupKm() {
  return 0.8 + Math.random() * 5.2;
}

function mapsUrl(label) {
  const q = encodeURIComponent(label || "");
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}

function mapsEmbedUrl(label) {
  const q = encodeURIComponent(label || "");
  return `https://maps.google.com/maps?q=${q}&z=14&output=embed`;
}

function createOtpCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function formatDistanceKm(km) {
  const n = Number(km || 0);
  if (!n) return "Distance unavailable";
  return `${n.toFixed(1)} km away`;
}

function getSeatCountLabel(type) {
  if (type === "Bike") return "1-2";
  if (type === "Auto") return "3";
  if (type === "XL") return "6";
  if (type === "7-Seater") return "7";
  return "4";
}

function generateOptions() {
  const listEl = document.getElementById("ride-options-list");
  listEl.innerHTML = "";

  const types = ["Go", "Comfort", "XL", "Bike", "Auto", "7-Seater"];
  types.forEach((type, idx) => {
    const dist = randomDistance();
    const price = estimatePrice(dist, type);
    const eta = 3 + idx * 3;

    const card = document.createElement("button");
    card.type = "button";
    card.className = "sr-option-card";
    card.dataset.type = type;

    const seatLabel = getSeatCountLabel(type);

    card.innerHTML = `
      <div class="sr-option-main">
        <div class="sr-option-name">${type}</div>
        <div class="sr-option-meta">${dist.toFixed(1)} km • up to ${seatLabel} seats</div>
      </div>
      <div style="text-align:right;">
        <div class="sr-option-price">₹${price}</div>
        <div class="sr-option-eta">${eta} min away</div>
      </div>
    `;

    card.addEventListener("click", () => {
      const group = document.getElementById("ride-type-group");
      group.querySelectorAll(".sr-chip").forEach((chip) => chip.classList.remove("sr-chip-active"));
      const matchingChip = group.querySelector(`[data-type="${type}"]`);
      if (matchingChip) matchingChip.classList.add("sr-chip-active");
    });

    listEl.appendChild(card);
  });
}

function renderStats() {
  const totalCompleted = state.past.length;
  const statEl = document.getElementById("stat-completed-count");
  const profileTotalEl = document.getElementById("profile-total-rides");
  if (statEl) statEl.textContent = String(totalCompleted);
  if (profileTotalEl) profileTotalEl.textContent = String(totalCompleted);
}

function renderRides() {
  const upcomingEmpty = document.getElementById("upcoming-rides-empty");
  const upcomingList = document.getElementById("upcoming-rides-list");
  const pastEmpty = document.getElementById("past-rides-empty");
  const pastList = document.getElementById("past-rides-list");

  upcomingList.innerHTML = "";
  pastList.innerHTML = "";

  if (!state.upcoming.length) {
    upcomingEmpty.classList.remove("d-none");
  } else {
    upcomingEmpty.classList.add("d-none");
    let mutated = false;
    state.upcoming.forEach((ride) => {
      const status = ride.status || "requested";
      let statusLabel = "Upcoming";
      let statusClass = "sr-status-upcoming";
      let trailingText = formatTimeLabel(ride.etaMinutes);

      if (status === "requested") {
        statusLabel = "Requested";
      } else if (status === "accepted") {
        statusLabel = "Accepted";
        trailingText = `Driver is ${formatDistanceKm(ride.driverToPickupKm)}`;
      } else if (status === "pickup_reached") {
        statusLabel = "Driver arrived";
        trailingText = "Share your OTP with driver to start trip";
        if (!ride.pickupOtp) {
          ride.pickupOtp = createOtpCode();
          mutated = true;
        }
      } else if (status === "in_progress") {
        statusLabel = "In journey";
        trailingText = "Heading to your drop location";
        if (!ride.pickupOtp) {
          ride.pickupOtp = createOtpCode();
          mutated = true;
        }
      } else if (status === "rejected") {
        statusLabel = "Rejected";
        trailingText = "Driver has rejected this ride";
      }

      const otpLine =
        (status === "pickup_reached" || status === "in_progress") && ride.pickupOtp
          ? `<div class="sr-ride-row" style="margin-top:6px;"><span>Your trip OTP: <strong>${ride.pickupOtp}</strong></span></div>`
          : "";

      const otpHint =
        status === "accepted"
          ? `<div class="sr-ride-row" style="margin-top:6px;"><span style="font-size:0.82rem;color:var(--sr-text-subtle);">OTP will appear once the driver reaches your pickup.</span></div>`
          : "";

      const mapLine = `<div class="sr-ride-row" style="margin-top:8px;">
          <div style="width:100%;">
            <div style="font-size:0.78rem;color:var(--sr-text-subtle);margin-bottom:6px;">Final stop map</div>
            <iframe
              src="${mapsEmbedUrl(ride.drop)}"
              title="Final stop map"
              loading="lazy"
              referrerpolicy="no-referrer-when-downgrade"
              style="width:100%;height:170px;border:1px solid rgba(148,163,184,0.35);border-radius:10px;"
            ></iframe>
          </div>
        </div>`;
      const completionAction =
        status === "in_progress"
          ? `<button type="button" class="sr-secondary-btn sr-btn-sm js-mark-completed">Mark as completed</button>`
          : `<span style="font-size:0.82rem;color:var(--sr-text-subtle);">Trip completion is enabled after OTP verification.</span>`;

      const card = document.createElement("div");
      card.className = "sr-ride-card";
      card.dataset.rideId = String(ride.id);
      card.innerHTML = `
        <div class="sr-ride-row sr-ride-locations">
          <span>${ride.pickup}</span>
          <span>→</span>
          <span>${ride.drop}</span>
        </div>
        <div class="sr-ride-row">
          <span class="sr-ride-status">
            <span class="sr-status-pill ${statusClass}">${statusLabel}</span>
            • ${ride.type} • ${ride.paymentLabel}
          </span>
          <span>₹${ride.price} • ${trailingText}</span>
        </div>
        ${otpHint}
        ${otpLine}
        ${mapLine}
        <div class="sr-ride-row" style="margin-top:6px;">
          ${completionAction}
        </div>
      `;
      upcomingList.appendChild(card);
    });
    if (mutated) saveToStorage();
  }

  if (!state.past.length) {
    pastEmpty.classList.remove("d-none");
  } else {
    pastEmpty.classList.add("d-none");
    state.past.forEach((ride) => {
      const card = document.createElement("div");
      card.className = "sr-ride-card";
      card.dataset.rideId = String(ride.id);

      const rating = Number(ride.rating || 0);
      const stars = [1, 2, 3, 4, 5]
        .map(
          (n) =>
            `<button type="button" class="sr-rating-star js-rate-ride${
              rating >= n ? " sr-rating-star-active" : ""
            }" data-rating="${n}">★</button>`
        )
        .join("");

      const ratingLabel = rating
        ? `You rated this ${rating}/5`
        : "Rate your ride and driver:";

      card.innerHTML = `
        <div class="sr-ride-row sr-ride-locations">
          <span>${ride.pickup}</span>
          <span>→</span>
          <span>${ride.drop}</span>
        </div>
        <div class="sr-ride-row">
          <span class="sr-ride-status">
            <span class="sr-status-pill sr-status-completed">Completed</span>
            • ${ride.type}
          </span>
          <span>₹${ride.price} • ${ride.completedAtLabel}</span>
        </div>
        <div class="sr-ride-row sr-ride-rating-row" style="margin-top:6px; gap:8px; flex-wrap:wrap;">
          <span>${ratingLabel}</span>
          <div class="sr-rating-stars">
            ${stars}
          </div>
        </div>
      `;
      pastList.appendChild(card);
    });
  }

  renderPhoneNextRide();
  renderStats();
}

function renderPhoneNextRide() {
  const emptyEl = document.getElementById("phone-next-ride-empty");
  const rideEl = document.getElementById("phone-next-ride");
  if (!emptyEl || !rideEl) return;

  if (!state.upcoming.length) {
    emptyEl.classList.remove("d-none");
    rideEl.classList.add("d-none");
    return;
  }

  const ride = state.upcoming[0];
  emptyEl.classList.add("d-none");
  rideEl.classList.remove("d-none");

  rideEl.innerHTML = `
    <div class="sr-phone-locations">
      <div class="sr-phone-loc">
        <div style="font-size:0.7rem;color:#9ca3af;">Pickup</div>
        <div>${ride.pickup}</div>
      </div>
      <div class="sr-phone-loc" style="text-align:right;">
        <div style="font-size:0.7rem;color:#9ca3af;">Drop</div>
        <div>${ride.drop}</div>
      </div>
    </div>
    <div class="sr-phone-meta">
      <span>${ride.type} • ${ride.paymentLabel}</span>
      <span>${formatTimeLabel(ride.etaMinutes)}</span>
    </div>
  `;
}

function setRole(role) {
  state.role = role;
  const toggleBtn = document.getElementById("toggle-role-btn");
  const roleLabel = document.getElementById("role-label");
  const profilePill = document.getElementById("profile-role-pill");

  if (role === "driver") {
    if (toggleBtn) toggleBtn.textContent = "Switch to Rider";
    if (roleLabel) roleLabel.textContent = "Driver view";
    if (profilePill) profilePill.textContent = "Driver mode";
  } else {
    if (toggleBtn) toggleBtn.textContent = "Switch to Driver";
    if (roleLabel) roleLabel.textContent = "Rider view";
    if (profilePill) profilePill.textContent = "Rider mode";
  }
}

function handleNav(target) {
  document.querySelectorAll(".sr-section").forEach((sec) => {
    sec.classList.toggle("sr-section-active", sec.dataset.section === target);
  });
  document.querySelectorAll(".sr-nav-link").forEach((btn) => {
    btn.classList.toggle("sr-nav-link-active", btn.dataset.target === target);
  });
}

function initNav() {
  document.querySelectorAll(".sr-nav-link").forEach((btn) => {
    btn.addEventListener("click", () => handleNav(btn.dataset.target));
  });

  document.querySelectorAll("[data-target]").forEach((btn) => {
    if (btn.classList.contains("sr-nav-link")) return;
    btn.addEventListener("click", () => handleNav(btn.dataset.target));
  });

  handleNav("home");
}

function initRideTypeChips() {
  const group = document.getElementById("ride-type-group");
  if (!group) return;
  group.querySelectorAll(".sr-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      group.querySelectorAll(".sr-chip").forEach((c) => c.classList.remove("sr-chip-active"));
      chip.classList.add("sr-chip-active");
    });
  });
}

function initForm() {
  const form = document.getElementById("ride-form");
  if (!form) return;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const pickup = document.getElementById("pickup-input").value.trim();
    const drop = document.getElementById("drop-input").value.trim();
    const when = document.getElementById("time-input").value;
    const payment = document.getElementById("payment-input").value;

    if (!pickup || !drop) return;

    const typeBtn = document.querySelector("#ride-type-group .sr-chip-active");
    const type = typeBtn ? typeBtn.dataset.type : "Go";
    const paymentLabel =
      payment === "cash" ? "Cash" : payment === "card" ? "Card" : "Wallet";

    const dist = randomDistance();
    const price = estimatePrice(dist, type);
    let etaMinutes = 4 + Math.round(Math.random() * 6);

    if (when !== "now") {
      etaMinutes += parseInt(when, 10);
    }

    const ride = {
      id: Date.now(),
      pickup,
      drop,
      type,
      payment,
      paymentLabel,
      etaMinutes,
      price,
      status: "requested",
      driverToPickupKm: Number(randomDriverToPickupKm().toFixed(1)),
      pickupOtp: createOtpCode(),
      otpVerified: false,
      createdAt: new Date().toISOString(),
      completedAtLabel: "Just now",
    };

    state.upcoming.unshift(ride);
    saveToStorage();
    renderRides();

    form.reset();
    initRideTypeChips();
    handleNav("rides");
  });
}

function initPreferences() {
  const ac = document.getElementById("pref-ac");
  const fav = document.getElementById("pref-favorites");
  const pay = document.getElementById("pref-payment");
  const form = document.getElementById("preferences-form");
  const msg = document.getElementById("pref-saved-msg");

  if (!ac || !fav || !pay || !form) return;

  ac.checked = !!state.preferences.ac;
  fav.checked = !!state.preferences.favorites;
  pay.value = state.preferences.payment || "cash";

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    state.preferences.ac = ac.checked;
    state.preferences.favorites = fav.checked;
    state.preferences.payment = pay.value;
    savePrefsToStorage();
    msg.classList.remove("d-none");
    setTimeout(() => msg.classList.add("d-none"), 2200);
  });
}

function initRideCompletion() {
  const upcomingList = document.getElementById("upcoming-rides-list");
  if (!upcomingList) return;

  upcomingList.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    if (!target.classList.contains("js-mark-completed")) return;

    const card = target.closest(".sr-ride-card");
    if (!card) return;
    const rideId = card.dataset.rideId;
    if (!rideId) return;

    const index = state.upcoming.findIndex((r) => String(r.id) === rideId);
    if (index === -1) return;

    const ride = state.upcoming.splice(index, 1)[0];
    ride.completedAtLabel = "Completed just now";
    ride.completedAtMs = Date.now();
    state.past.unshift(ride);
    saveToStorage();
    renderRides();
  });
}

function initRatings() {
  const pastList = document.getElementById("past-rides-list");
  if (!pastList) return;

  pastList.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    if (!target.classList.contains("js-rate-ride")) return;

    const rating = Number(target.dataset.rating || "0");
    if (!rating) return;

    const card = target.closest(".sr-ride-card");
    if (!card) return;
    const rideId = card.dataset.rideId;
    if (!rideId) return;

    const index = state.past.findIndex((r) => String(r.id) === rideId);
    if (index === -1) return;

    state.past[index].rating = rating;
    saveToStorage();
    renderRides();
  });
}

function initRoleToggle() {
  const btn = document.getElementById("toggle-role-btn");
  if (!btn) return;
  btn.addEventListener("click", () => {
    setRole(state.role === "rider" ? "driver" : "rider");
  });
}

function initUserIdentity() {
  try {
    const storedName = localStorage.getItem("sr_user_name");
    const storedEmail = localStorage.getItem("sr_user_email");

    const headerName = document.querySelector(".sr-user-name");
    const headerAvatar = document.querySelector(".sr-user-avatar");
    const profileName = document.querySelector(".sr-profile-name");
    const profileEmail = document.querySelector(".sr-profile-email");

    if (storedName && headerName) {
      headerName.textContent = "Hi, " + storedName;
    }

    if (storedName && headerAvatar) {
      const initials = storedName
        .split(/\s+/)
        .filter(Boolean)
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
      headerAvatar.textContent = initials || headerAvatar.textContent || "US";
    }

    if (storedName && profileName) {
      profileName.textContent = storedName;
    }
    if (storedEmail && profileEmail) {
      profileEmail.textContent = storedEmail;
    }
  } catch {
    // ignore identity errors
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  try {
    const apiRides = await fetchRidesFromApi();
    state.upcoming = apiRides.upcoming;
    state.past = apiRides.past;
    localStorage.setItem("sr_rides", JSON.stringify(apiRides));
  } catch (_err) {
    loadFromStorage();
  }
  generateOptions();
  renderRides();
  renderStats();
  initNav();
  initRideTypeChips();
  initForm();
  initPreferences();
   initRideCompletion();
   initRatings();
  initRoleToggle();
  initUserIdentity();
  setRole("rider");

  // Live sync across tabs (driver actions like raise fare/accept/reject, and ratings)
  window.addEventListener("storage", (e) => {
    if (e && e.key === "sr_rides") {
      syncRidesFromStorageAndRender();
    }
  });
});

