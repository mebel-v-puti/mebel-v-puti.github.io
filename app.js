"use strict";

const storageKey = "mebel-v-puti:last-order";
const order = byId("order");
const pickup = byId("pickup");
const dropoff = byId("dropoff");
const date = byId("date");
const time = byId("time");
const weight = byId("weight");
const slider = byId("slider");
const loaders = byId("loaders");
const packing = byId("packing");
let savedOrder = readSavedOrder();

function readSavedOrder() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return Array.isArray(saved) && saved.every((row) =>
      Array.isArray(row) && row.length === 2 && row.every((cell) => typeof cell === "string")
    ) ? saved : null;
  } catch {
    return null;
  }
}

function moscowClock() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Moscow", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const clock = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return { date: [clock.year, clock.month, clock.day].join("-"), time: clock.hour + ":" + clock.minute };
}

function updateTimes() {
  const now = moscowClock();
  const previous = time.value;
  date.min = now.date;
  time.replaceChildren(new Option("Выберите время", ""));
  for (let hour = 8; hour <= 21; hour += 1) {
    for (const minute of [0, 30]) {
      const slot = String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0");
      if (date.value === now.date && slot <= now.time) continue;
      time.add(new Option(slot, slot));
    }
  }
  if ([...time.options].some((option) => option.value === previous)) time.value = previous;
  time.setCustomValidity(
    time.options.length === 1 ? "На сегодня время закончилось. Выберите другую дату." : ""
  );
}

const vehicleOptions = byId("vehicle-options");
renderFleet(vehicleOptions, true);
const requestedVehicle = new URLSearchParams(location.search).get("vehicle");
const initialVehicle = fleet.find(({ id }) => id === requestedVehicle) ?? fleet[0];
order.elements.vehicle.value = initialVehicle.id;

function chosenVehicle() {
  return fleet.find(({ id }) => id === order.elements.vehicle.value);
}

function updateVehicle() {
  const vehicle = chosenVehicle();
  const validWeight = weight.validity.valid;
  const fits = validWeight && vehicle && weight.valueAsNumber <= vehicle.capacity;
  let note = "";
  if (validWeight && vehicle) {
    note = fits
      ? "Проверьте габариты мебели перед выбором машины."
      : "Эта машина рассчитана на вес до " + kilograms(vehicle.capacity) +
        ". Выберите " + smallestVehicle(weight.valueAsNumber).name.toLowerCase() + " или машину большей вместимости.";
  }
  const status = byId("vehicle-note");
  status.textContent = note;
  status.classList.toggle("field-warning", validWeight && !!vehicle && !fits);
  for (const input of order.elements.vehicle) {
    input.setCustomValidity(!fits && validWeight && input.checked ? note : "");
  }
  byId("estimate-vehicle").textContent = vehicle?.name ?? "Выберите машину";
  return fits;
}

function updatePrice() {
  const valid = weight.validity.valid;
  const canTransport = updateVehicle();
  const extras = chosenExtras();
  byId("cargo-price").textContent = valid ? money(weight.valueAsNumber * tariff.kilogram) : "—";
  byId("extras-line").hidden = !extras;
  byId("extras-price").textContent = money(extras);
  byId("total").textContent = canTransport ? money(estimate(weight.valueAsNumber, extras)) : "—";
}

slider.addEventListener("input", () => {
  weight.value = slider.value;
  updatePrice();
});
weight.addEventListener("input", () => {
  if (weight.validity.valid) slider.value = weight.value;
  updatePrice();
});
[loaders, packing].forEach((input) => input.addEventListener("change", updatePrice));
vehicleOptions.addEventListener("change", updatePrice);
date.addEventListener("change", updateTimes);
[date, time].forEach((input) => input.addEventListener("focus", updateTimes));

function clearAddressValidity() {
  pickup.setCustomValidity("");
  dropoff.setCustomValidity("");
}

[pickup, dropoff].forEach((input) => input.addEventListener("input", clearAddressValidity));
byId("swap").addEventListener("click", () => {
  [pickup.value, dropoff.value] = [dropoff.value, pickup.value];
  clearAddressValidity();
});

const receipt = byId("receipt");
const savedButton = byId("saved-button");
function showReceipt(rows, stored = true) {
  byId("receipt-title").textContent = stored ? "Заявка сохранена" : "Заявка подготовлена";
  receipt.querySelector("header p").textContent = stored
    ? "Она хранится в этом браузере."
    : "Браузер заблокировал сохранение. Проверьте детали ниже.";
  byId("receipt-list").replaceChildren(...rows.map(([label, value]) => {
    const row = document.createElement("div");
    const term = document.createElement("dt");
    const detail = document.createElement("dd");
    term.textContent = label;
    detail.textContent = value;
    row.append(term, detail);
    return row;
  }));
  receipt.showModal();
}

savedButton.hidden = !savedOrder;
savedButton.addEventListener("click", () => showReceipt(savedOrder));
order.addEventListener("submit", (event) => {
  event.preventDefault();
  updateTimes();
  updatePrice();
  for (const address of [pickup, dropoff]) {
    address.setCustomValidity(address.value.trim() ? "" : "Введите улицу и номер дома.");
  }
  if (pickup.value.trim() && pickup.value.trim().toLowerCase() === dropoff.value.trim().toLowerCase()) {
    dropoff.setCustomValidity("Укажите другой адрес доставки.");
  }
  if (!order.reportValidity()) return;

  const when = new Intl.DateTimeFormat("ru-RU", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(date.value + "T00:00:00Z"));
  const extras = [
    ...(loaders.checked ? ["два грузчика"] : []),
    ...(packing.checked ? ["упаковка"] : []),
  ];
  const rows = [
    ["Откуда", pickup.value.trim()],
    ["Куда", dropoff.value.trim()],
    ["Дата и время", when + ", " + time.value + " МСК"],
    ["Автомобиль", chosenVehicle().name],
    ["Вес", weight.valueAsNumber.toLocaleString("ru-RU") + " кг"],
    ["Услуги", extras.join(", ") || "Без дополнительных услуг"],
    ["Стоимость", money(estimate(weight.valueAsNumber, chosenExtras()))],
  ];
  try {
    localStorage.setItem(storageKey, JSON.stringify(rows));
  } catch {
    showReceipt(rows, false);
    return;
  }
  savedOrder = rows;
  savedButton.hidden = false;
  showReceipt(rows);
});

updateTimes();
updatePrice();
