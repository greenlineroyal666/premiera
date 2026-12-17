const searchForm = document.querySelector("#flight-search");
const tripRadios = document.querySelectorAll('input[name="trip"]');
const returnField = document.querySelector(".return-field");
const originSelect = searchForm.elements.origin;
const destinationSelect = searchForm.elements.destination;
const departureInput = searchForm.elements.departure;
const returnInput = searchForm.elements.return;
const passengerButton = document.querySelector(".passenger-button");
const passengerPopover = document.querySelector(".passenger-popover");
const passengerCounts = { adults: 1, children: 0, infants: 0 };

const today = new Date();
const todayString = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
departureInput.min = todayString;
returnInput.min = todayString;
const allowedFlightDays = new Set([0, 3, 5]);

function getLocalDate(dateString) {
  return dateString ? new Date(`${dateString}T00:00:00`) : null;
}

function validateFlightDate(input, label) {
  const date = getLocalDate(input.value);
  if (!date) {
    input.setCustomValidity("");
    return true;
  }

  if (!allowedFlightDays.has(date.getDay())) {
    input.setCustomValidity(`${label} must be Wednesday, Friday, or Sunday.`);
    return false;
  }

  input.setCustomValidity("");
  return true;
}

departureInput.title = "Available travel days: Wednesday, Friday, and Sunday";
returnInput.title = "Available travel days: Wednesday, Friday, and Sunday";

function isRoundTrip() {
  return document.querySelector('input[name="trip"]:checked').value === "round-trip";
}

function updateTripFields() {
  const roundTrip = isRoundTrip();
  returnInput.required = roundTrip;
  returnField.hidden = !roundTrip;
  if (!roundTrip) {
    returnInput.value = "";
    returnInput.setCustomValidity("");
  }
}

function updatePassengerCount() {
  const passengerLabels = { adults: ["Adult", "Adults"], children: ["Child", "Children"], infants: ["Infant", "Infants"] };
  const summary = Object.entries(passengerCounts)
    .filter(([, count]) => count > 0)
    .map(([type, count]) => `${count} ${passengerLabels[type][count === 1 ? 0 : 1]}`);
  document.querySelector("#passenger-summary").textContent = summary.join(", ");
  for (const [type, count] of Object.entries(passengerCounts)) {
    document.querySelector(`#${type}-value`).textContent = count;
  }
}

tripRadios.forEach((radio) => radio.addEventListener("change", updateTripFields));

departureInput.addEventListener("change", () => {
  returnInput.min = departureInput.value || todayString;
  if (returnInput.value && returnInput.value < departureInput.value) returnInput.value = "";
  validateFlightDate(departureInput, "Departure");
  if (returnInput.value) validateFlightDate(returnInput, "Return");
});

returnInput.addEventListener("change", () => validateFlightDate(returnInput, "Return"));

document.querySelector(".swap-button").addEventListener("click", () => {
  const origin = originSelect.value;
  originSelect.value = destinationSelect.value;
  destinationSelect.value = origin;
});

passengerButton.addEventListener("click", () => {
  const isExpanded = passengerButton.getAttribute("aria-expanded") === "true";
  passengerButton.setAttribute("aria-expanded", String(!isExpanded));
  passengerPopover.hidden = isExpanded;
});

document.querySelectorAll("[data-count]").forEach((button) => {
  button.addEventListener("click", () => {
    const type = button.dataset.count;
    passengerCounts[type] = Math.max(type === "adults" ? 1 : 0, Math.min(9, passengerCounts[type] + Number(button.dataset.step)));
    updatePassengerCount();
  });
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".passenger-wrap")) {
    passengerPopover.hidden = true;
    passengerButton.setAttribute("aria-expanded", "false");
  }
});

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const message = searchForm.querySelector(".form-message");
  const departureValid = validateFlightDate(departureInput, "Departure");
  const returnValid = !isRoundTrip() || validateFlightDate(returnInput, "Return");
  if (!departureValid || !returnValid) {
    message.textContent = "Flights are available only on Wednesday, Friday, and Sunday.";
    if (!departureValid) departureInput.reportValidity();
    else if (!returnValid) returnInput.reportValidity();
    return;
  }
  if (originSelect.value === destinationSelect.value) {
    message.textContent = "Choose two different cities for your journey.";
    return;
  }
  openBookingFlow();
});

const bookingFlow = document.querySelector("#booking-flow");
const seatGrid = document.querySelector("#seat-grid");
const confirmSeatsButton = document.querySelector(".flow-confirm-seats");
const passengerDetailsForm = document.querySelector("#passenger-details-form");
const passengerFields = document.querySelector("#passenger-fields");
const progressSteps = document.querySelectorAll(".flow-progress span");
const sessionGrid = document.querySelector("#flight-session-grid");
const selectSessionButton = document.querySelector(".flow-select-session");
const fareByCity = {
  Juba: 235,
  Mogadishu: 250,
  Hargeisa: 306,
  Entebbe: 168,
};
let bookingData = null;
let selectedSeats = [];
let selectedSession = null;

function getPassengerCount() {
  return passengerCounts.adults + passengerCounts.children + passengerCounts.infants;
}

function getRouteFare() {
  return fareByCity[originSelect.value] || fareByCity[destinationSelect.value] || 0;
}

function getTripPrice() {
  const fare = getRouteFare();
  return fare * getPassengerCount() * (isRoundTrip() ? 2 : 1);
}

function formatTripType() {
  return isRoundTrip() ? "Round trip" : "One way";
}

function formatDate(dateString) {
  if (!dateString) return "Not selected";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${dateString}T00:00:00`));
}

function summaryMarkup(includeSelectedSeats = false) {
  const journeys = [
    `${originSelect.value} → ${destinationSelect.value}`,
  ];
  if (isRoundTrip()) journeys.push(`${destinationSelect.value} → ${originSelect.value}`);

  return `
    <div class="summary-line"><span>Trip type</span><strong>${formatTripType()}</strong></div>
    ${journeys.map((journey, index) => `<div class="summary-line"><span>Journey ${index + 1}</span><strong>${journey}</strong></div>`).join("")}
    <div class="summary-line"><span>Departure</span><strong>${formatDate(departureInput.value)}</strong></div>
    ${isRoundTrip() ? `<div class="summary-line"><span>Return</span><strong>${formatDate(returnInput.value)}</strong></div>` : ""}
    <div class="summary-line"><span>Passengers</span><strong>${getPassengerCount()}</strong></div>
    ${includeSelectedSeats ? `<div class="summary-line"><span>Fare</span><strong>USD ${getRouteFare()} × ${getPassengerCount()} × ${isRoundTrip() ? 2 : 1}</strong></div>` : ""}
  `;
}

function createRandomSeatGrid() {
  seatGrid.innerHTML = "";
  selectedSeats = [];
  confirmSeatsButton.disabled = true;
  confirmSeatsButton.firstChild.textContent = "Confirm seats ";

  const columns = ["A", "B", "C", "D", "E", "F"];
  for (let row = 1; row <= 12; row += 1) {
    columns.forEach((column, columnIndex) => {
      if (columnIndex === 3) {
        const aisle = document.createElement("span");
        aisle.className = "seat-aisle";
        aisle.setAttribute("aria-hidden", "true");
        seatGrid.appendChild(aisle);
      }

      const seatId = `${row}${column}`;
      const seatButton = document.createElement("button");
      const reserved = Math.random() < 0.28;
      seatButton.type = "button";
      seatButton.className = `seat-button${reserved ? " reserved" : ""}`;
      seatButton.textContent = seatId;
      seatButton.setAttribute("aria-label", `${reserved ? "Reserved" : "Available"} seat ${seatId}`);
      seatButton.disabled = reserved;
      seatButton.addEventListener("click", () => toggleSeat(seatButton, seatId));
      seatGrid.appendChild(seatButton);
    });
  }
}

function toggleSeat(seatButton, seatId) {
  if (seatButton.classList.contains("selected")) {
    selectedSeats = selectedSeats.filter((seat) => seat !== seatId);
    seatButton.classList.remove("selected");
  } else if (selectedSeats.length < getPassengerCount()) {
    selectedSeats.push(seatId);
    seatButton.classList.add("selected");
  }

  confirmSeatsButton.disabled = selectedSeats.length !== getPassengerCount();
  confirmSeatsButton.firstChild.textContent =
    selectedSeats.length === getPassengerCount()
      ? "Confirm seats "
      : `Select ${getPassengerCount() - selectedSeats.length} more `;
}

function setFlowStep(stepName) {
  document.querySelectorAll(".flow-step").forEach((step) => {
    step.classList.toggle("active", step.dataset.step === stepName);
  });
  progressSteps.forEach((step, index) => {
    const activeIndex = {
      sessions: 0,
      seats: 1,
      details: 2,
      confirmed: 3,
    }[stepName];
    step.classList.toggle("active", index === activeIndex);
  });
  bookingFlow.querySelector(".booking-flow-panel").scrollTop = 0;
}

function openBookingFlow() {
  bookingData = {
    origin: originSelect.value,
    destination: destinationSelect.value,
    departure: departureInput.value,
    returnDate: isRoundTrip() ? returnInput.value : "",
    tripType: formatTripType(),
    passengers: getPassengerCount(),
    fare: getRouteFare(),
    session: null,
  };

  const total = getTripPrice();
  document.querySelector("#seat-trip-total").textContent = `USD ${total}`;
  document.querySelector("#details-trip-total").textContent = `USD ${total}`;
  document.querySelector("#seat-trip-summary").innerHTML = summaryMarkup(true);
  document.querySelector("#details-trip-summary").innerHTML = summaryMarkup(true);
  document.querySelector("#session-fare").textContent = `USD ${getRouteFare()}`;
  document.querySelector("#session-summary").innerHTML =
    `<strong>${originSelect.value} → ${destinationSelect.value}</strong> · ${formatDate(departureInput.value)} · ${getPassengerCount()} passenger${getPassengerCount() === 1 ? "" : "s"}`;
  renderFlightSessions();
  createRandomSeatGrid();
  setFlowStep("sessions");
  bookingFlow.hidden = false;
  document.body.style.overflow = "hidden";
  bookingFlow.querySelector(".flow-close").focus();
}

function closeBookingFlow() {
  bookingFlow.hidden = true;
  document.body.style.overflow = "";
}

function renderFlightSessions() {
  const cityCodes = {
    Nairobi: "NBO",
    Mogadishu: "MGQ",
    Juba: "JUB",
  };
  const routeCode = `${cityCodes[originSelect.value] || ""}-${cityCodes[destinationSelect.value] || ""}`;
  const departureDay = getLocalDate(departureInput.value)?.getDay();
  const schedules = {
    3: [
      { route: "NBO-MGQ", period: "Morning", time: "07.00", arrive: "08.30", flight: "PRA 101" },
      { route: "MGQ-GGR", period: "Morning", time: "09.00", arrive: "10.30", flight: "PRA 102" },
      { route: "GGR-MGQ", period: "Midday", time: "11.00", arrive: "12.30", flight: "PRA 103" },
      { route: "MGQ-NBO", period: "Afternoon", time: "13.30", arrive: "15.00", flight: "PRA 104" },
    ],
    5: [
      { route: "NBO-MGQ", period: "Morning", time: "07.00", arrive: "08.30", flight: "PRA 201" },
      { route: "MGQ-NBO", period: "Morning", time: "10.30", arrive: "12.30", flight: "PRA 202" },
      { route: "NBO-JUB", period: "Afternoon", time: "14.00", arrive: "15.30", flight: "PRA 203" },
      { route: "JUB-NBO", period: "Evening", time: "17.00", arrive: "18.30", flight: "PRA 204" },
    ],
    0: [
      { route: "NBO-MGQ", period: "Morning", time: "07.00", arrive: "08.30", flight: "PRA 301" },
      { route: "MGQ-NBO", period: "Morning", time: "10.30", arrive: "12.30", flight: "PRA 302" },
      { route: "NBO-JUB", period: "Afternoon", time: "15.00", arrive: "16.30", flight: "PRA 303" },
      { route: "JUB-NBO", period: "Evening", time: "17.30", arrive: "19.00", flight: "PRA 304" },
    ],
  };
  const sessions = (schedules[departureDay] || []).filter((session) => session.route === routeCode);
  selectedSession = null;
  selectSessionButton.disabled = true;
  sessionGrid.innerHTML = sessions.length
    ? sessions.map((session, index) => `
    <button type="button" class="flight-session" data-session="${index}">
      <span class="session-period">${session.period}</span>
      <span class="session-time">
        <strong>${session.time}</strong>
        <span>→</span>
        <strong>${session.arrive}</strong>
      </span>
      <span class="session-route">${originSelect.value} → ${destinationSelect.value}</span>
      <span class="session-direct">${session.flight} · Non-stop</span>
    </button>
  `).join("")
    : `<p class="session-unavailable">No scheduled flight is available for this route on ${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][departureDay] || "the selected day"}.</p>`;

  sessionGrid.querySelectorAll(".flight-session").forEach((button) => {
    button.addEventListener("click", () => {
      sessionGrid.querySelectorAll(".flight-session").forEach((item) => item.classList.remove("selected"));
      button.classList.add("selected");
      const session = sessions[Number(button.dataset.session)];
      selectedSession = session;
      selectSessionButton.disabled = false;
    });
  });
}

selectSessionButton.addEventListener("click", () => {
  if (!selectedSession) return;
  bookingData.session = `${selectedSession.period} · ${selectedSession.time}–${selectedSession.arrive} · ${selectedSession.flight}`;
  setFlowStep("seats");
});

document.querySelector(".flow-close").addEventListener("click", closeBookingFlow);
document.querySelector(".booking-flow-backdrop").addEventListener("click", closeBookingFlow);

confirmSeatsButton.addEventListener("click", () => {
  if (selectedSeats.length !== getPassengerCount()) return;
  document.querySelector("#selected-seats-summary").textContent = selectedSeats.join(", ");
  renderPassengerFields();
  setFlowStep("details");
});

function passengerEntries() {
  const entries = [];
  ["adults", "children", "infants"].forEach((type) => {
    const label = type === "adults" ? "Adult" : type === "children" ? "Child" : "Infant";
    for (let index = 1; index <= passengerCounts[type]; index += 1) {
      entries.push({ type: label, number: index });
    }
  });
  return entries;
}

function renderPassengerFields() {
  passengerFields.innerHTML = `
    <fieldset class="passenger-card" data-passenger="1">
      <legend class="visually-hidden">Passenger and booking details</legend>
      <h3>Passenger details <span>— Primary contact</span></h3>
      <div class="passenger-fields-grid">
        <label>Full name *
          <input name="fullName1" type="text" autocomplete="name" required />
        </label>
        <label>ID / Passport number *
          <input name="passport1" type="text" required />
        </label>
        <label>Email address *
          <input name="email1" type="email" autocomplete="email" required />
        </label>
        <label>Phone number *
          <input name="phone1" type="tel" autocomplete="tel" required />
        </label>
        <label>Passenger type
          <input name="passengerType1" type="text" value="Adult" readonly />
        </label>
        <label>Special request
          <textarea name="specialRequest1" placeholder="Meal, mobility, or other request"></textarea>
        </label>
      </div>
    </fieldset>
  `;
}

passengerDetailsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!passengerDetailsForm.reportValidity()) return;

  const passengerDetails = [
    "Passenger details",
    `Name: ${passengerDetailsForm.elements.fullName1.value.trim()}`,
    `ID / Passport: ${passengerDetailsForm.elements.passport1.value.trim()}`,
    `Email: ${passengerDetailsForm.elements.email1.value.trim()}`,
    `Phone: ${passengerDetailsForm.elements.phone1.value.trim()}`,
    `Passenger type: ${passengerDetailsForm.elements.passengerType1.value.trim()}`,
    `Special request: ${passengerDetailsForm.elements.specialRequest1.value.trim() || "None"}`,
  ].join("\n");

  const journeys = [
    `Journey 1: ${bookingData.origin} → ${bookingData.destination}`,
  ];
  if (bookingData.tripType === "Round trip") {
    journeys.push(`Journey 2: ${bookingData.destination} → ${bookingData.origin}`);
  }

  const message = [
    "Hello, Premier Airlines.",
    "I would like to confirm my booking.",
    "",
    `Trip type: ${bookingData.tripType}`,
    ...journeys,
    `Flight session: ${bookingData.session || "Not selected"}`,
    `Departure: ${formatDate(bookingData.departure)}`,
    bookingData.returnDate ? `Return: ${formatDate(bookingData.returnDate)}` : "",
    `Fare per passenger: USD ${bookingData.fare}`,
    `Passengers: ${bookingData.passengers}`,
    `Total: USD ${getTripPrice()}`,
    `Selected seats: ${selectedSeats.join(", ")}`,
    "",
    passengerDetails,
    "",
    "Please help me complete this booking.",
  ].filter(Boolean).join("\n");

  const whatsappUrl = `https://wa.me/254752490245?text=${encodeURIComponent(message)}`;
  const whatsappLink = document.querySelector("#whatsapp-link");
  whatsappLink.href = whatsappUrl;
  setFlowStep("confirmed");
  window.open(whatsappUrl, "_blank", "noopener,noreferrer");
});

const slides = [
  {
    title: "Fly Beyond the Expected",
    description: "Discover destinations rich in culture, movement, and moments worth remembering.",
  },
  {
    title: "Uganda",
    description: "Discover Entebbe's beauty, from Lake Victoria to thrilling safaris in Uganda.",
  },
  {
    title: "Kenya's skyline awaits.",
    description: "Daily flights to Nairobi, on time and guaranteed. Business runs smoother when the journey does too.",
  },
];
const carousel = document.querySelector(".story-carousel");
let activeSlide = 0;

function showSlide(index) {
  activeSlide = (index + slides.length) % slides.length;
  carousel.dataset.slide = activeSlide;
  carousel.querySelector("h2").textContent = slides[activeSlide].title;
  carousel.querySelector(".story-copy p").textContent = slides[activeSlide].description;
  carousel.querySelectorAll(".story-dots button").forEach((button, buttonIndex) => {
    if (buttonIndex === activeSlide) {
      button.setAttribute("aria-current", "true");
    } else {
      button.removeAttribute("aria-current");
    }
  });
}

carousel.querySelector(".story-previous").addEventListener("click", () => showSlide(activeSlide - 1));
carousel.querySelector(".story-next").addEventListener("click", () => showSlide(activeSlide + 1));
carousel.querySelectorAll(".story-dots button").forEach((button, index) => {
  button.addEventListener("click", () => showSlide(index));
});

document.querySelectorAll(".destination-card").forEach((card) => {
  card.addEventListener("click", () => {
    const destination = card.dataset.destination;
    if (originSelect.value === destination) {
      originSelect.value = "";
    }
    destinationSelect.value = destination;
  });
});

document.querySelectorAll(".fare-card").forEach((card) => {
  card.addEventListener("click", () => {
    const destination = card.dataset.destination;
    if (originSelect.value === destination) {
      originSelect.value = "";
    }
    destinationSelect.value = destination;
  });
});

document.querySelector("#manage-form").addEventListener("submit", (event) => {
  event.preventDefault();
  event.currentTarget.querySelector(".manage-message").textContent = "Booking lookup is not connected yet. Please contact our team for assistance.";
});

document.querySelector(".login-trips").addEventListener("click", () => {
  document.querySelector(".manage-message").textContent = "Sign-in is not connected yet. Please contact our team for assistance.";
});

const newsletterForm = document.querySelector("#newsletter-form");
const newsletterButton = newsletterForm.querySelector("button");
newsletterButton.addEventListener("click", (event) => {
  if (!newsletterForm.classList.contains("is-collapsed")) return;
  event.preventDefault();
  newsletterForm.classList.remove("is-collapsed");
  newsletterButton.type = "submit";
  newsletterForm.querySelector("input").focus();
});

newsletterForm.addEventListener("submit", (event) => {
  event.preventDefault();
  event.currentTarget.nextElementSibling.textContent = "Thanks for your interest. Newsletter signup is not connected yet.";
  event.currentTarget.reset();
  event.currentTarget.classList.add("is-collapsed");
  newsletterButton.type = "button";
});

const menuToggle = document.querySelector(".menu-toggle");
const mainNav = document.querySelector(".main-nav");
menuToggle.addEventListener("click", () => {
  const isExpanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isExpanded));
  menuToggle.setAttribute("aria-label", isExpanded ? "Open navigation" : "Close navigation");
  mainNav.classList.toggle("is-open", !isExpanded);
});

mainNav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    mainNav.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation");
  });
});

updateTripFields();
updatePassengerCount();
