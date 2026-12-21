"use strict";

const order = byId("order");
const pickup = byId("pickup");
const dropoff = byId("dropoff");
const date = byId("date");
const time = byId("time");
const weight = byId("weight");
const slider = byId("slider");
const loaders = byId("loaders");
const packing = byId("packing");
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
const params = new URLSearchParams(location.search);
const source = readOrders().find(({ id }) => id === (params.get("edit") || params.get("repeat")));
const editing = Boolean(source && !source.legacy && params.has("edit"));
const service = byId("service-type");
let recommended;
let currentCargo;

function chosenVehicle() {
  return fleet.find(({ id }) => id === order.elements.vehicle.value);
}

function weightForQuote() {
  const cargo = readCargo();
  const listed = byId("weight-mode").value === "list";
  const amount = listed ? cargo.weight : weight.valueAsNumber;
  const valid = cargo.valid && Number.isInteger(amount) && amount >= 1 && amount <= maxWeight;
  if (listed) {
    weight.value = valid ? amount : "";
    byId("cargo-summary").textContent = valid ? "Общий вес: " + kilograms(amount) :
      cargo.valid && amount > maxWeight ? "Общий вес превышает предел " + kilograms(maxWeight) + "." :
      "Проверьте вес, количество и размеры предметов.";
  }
  return { ...cargo, amount, valid };
}

function updateVehicle(cargo) {
  const vehicle = chosenVehicle();
  recommended = cargo.valid ? smallestVehicle(cargo.amount, cargo.items) : null;
  const fits = cargo.valid && !!vehicle && vehicleFits(vehicle, cargo.amount, cargo.items);
  let note = "";
  if (cargo.valid && recommended) {
    note = fits
      ? "По введённым данным подойдёт " + recommended.name.toLowerCase() + ". Проверьте проёмы и объём всей партии."
      : "Для этого веса или размеров выберите " + recommended.name.toLowerCase() + " или машину большей вместимости.";
  } else if (cargo.valid) {
    note = "Для указанных размеров не подходит ни одна машина. Проверьте замеры или укажите размеры после разборки.";
  }
  const status = byId("vehicle-note");
  status.textContent = note;
  status.classList.toggle("field-warning", cargo.valid && !fits);
  for (const input of order.elements.vehicle) {
    input.setCustomValidity(!fits && cargo.valid && input.checked ? note : "");
  }
  byId("estimate-vehicle").textContent = vehicle?.name ?? "Выберите машину";
  byId("apply-vehicle").hidden = !recommended || recommended.id === vehicle?.id;
  return fits;
}

function updatePrice() {
  currentCargo = weightForQuote();
  const { amount, valid } = currentCargo;
  const canTransport = updateVehicle(currentCargo);
  const extras = chosenExtras();
  byId("cargo-price").textContent = valid ? money(amount * tariff.kilogram) : "—";
  byId("extras-line").hidden = !extras;
  byId("extras-price").textContent = money(extras);
  byId("total").textContent = canTransport ? money(estimate(amount, extras)) : "—";
  const withoutLoaders = valid ? estimate(amount, packing.checked ? tariff.packing : 0) : 0;
  byId("without-loaders").textContent = valid ? money(withoutLoaders) : "—";
  byId("with-loaders").textContent = valid ? money(withoutLoaders + tariff.loaders) : "—";
  return canTransport;
}

byId("apply-vehicle").addEventListener("click", () => {
  order.elements.vehicle.value = recommended.id;
  order.querySelector('input[name="vehicle"]:checked').focus();
  updatePrice();
});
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
  for (const type of ["Floor", "Lift"]) {
    const from = order.elements["pickup" + type];
    const to = order.elements["dropoff" + type];
    [from.value, to.value] = [to.value, from.value];
  }
  clearAddressValidity();
});


const receipt = byId("receipt");

function showReceipt(record, stored = true, message = "") {
  byId("receipt-title").textContent = stored ? "Заявка сохранена" : "Заявка подготовлена";
  receipt.querySelector("header p").textContent = stored
    ? "Она появится в личном кабинете. Подача машины пока не подтверждена."
    : message;
  byId("receipt-list").replaceChildren(...detailNodes(orderDetails(record)));
  const accountLink = byId("open-account");
  accountLink.hidden = !stored;
  if (stored) accountLink.href = "kabinet.html?order=" + encodeURIComponent(record.id) + "#history";
  receipt.showModal();
}

function loadForm() {
  const profile = readProfile();
  const fields = source?.fields ?? {};
  renderFleet(vehicleOptions, true);
  order.elements.vehicle.value = fleet.find(({ id }) => id === (source?.vehicle || params.get("vehicle")))?.id ?? fleet[0].id;
  const initialService = source?.serviceType ?? params.get("service");
  service.value = Object.hasOwn(orderServices, initialService) ? initialService : "standard";
  pickup.value = source?.pickup ?? "";
  dropoff.value = source?.dropoff ?? "";
  if (source?.weight >= 1 && source.weight <= maxWeight) slider.value = source.weight;
  loaders.checked = !!source?.loaders;
  packing.checked = !!source?.packing;
  for (const field of savedFields) order.elements[field].value = fields[field] ?? "";
  order.elements.disassembly.checked = !!source?.disassembly;
  const contacts = { contactName: profile.name, contactPhone: profile.phone, contactEmail: profile.email, company: profile.company };
  for (const [field, value] of Object.entries(contacts)) order.elements[field].value = fields[field] ?? value ?? "";
  byId("contact-details").open = service.value === "office" || Object.keys(contacts).some((key) => order.elements[key].value);
  byId("handling-details").open = !!source?.disassembly || savedFields.slice(0, 5).some((key) => fields[key]);
  for (const item of source?.items?.length ? source.items : [{}]) cargoRow(item);
  byId("weight-mode").value = source?.items?.length ? "list" : "manual";
  if (editing && source.date >= moscowClock().date) date.value = source.date;
  updateTimes();
  if (editing && date.value) time.value = source.time;
  if (editing) {
    const editNote = byId("edit-note");
    editNote.hidden = false;
    if (Number.isFinite(savedRate(source)) && savedRate(source) !== tariff.kilogram) {
      editNote.textContent += " При сохранении сумма обновится по тарифу " + money(tariff.kilogram) + "/кг.";
    }
  }
  toggleCargoMode();
}

service.addEventListener("change", () => {
  if (service.value === "office") byId("contact-details").open = true;
});

order.addEventListener("invalid", (event) => {
  const details = event.target.closest("details");
  if (details) details.open = true;
}, true);

order.addEventListener("submit", (event) => {
  event.preventDefault();
  updateTimes();
  const canTransport = updatePrice();
  for (const address of [pickup, dropoff]) {
    address.setCustomValidity(address.value.trim() ? "" : "Введите улицу и номер дома.");
  }
  if (pickup.value.trim() && pickup.value.trim().toLowerCase() === dropoff.value.trim().toLowerCase()) {
    dropoff.setCustomValidity("Укажите другой адрес доставки.");
  }
  if (!order.reportValidity()) return;
  if (!canTransport) {
    if (!currentCargo.valid && byId("weight-mode").value === "list") byId("weight-mode").focus();
    return;
  }

  const amount = currentCargo.amount;
  const extra = chosenExtras();
  const entry = {
    pickup: pickup.value.trim(), dropoff: dropoff.value.trim(), date: date.value, time: time.value,
    serviceType: service.value, vehicle: chosenVehicle().id, weight: amount, items: currentCargo.items,
    loaders: loaders.checked, packing: packing.checked, disassembly: order.elements.disassembly.checked,
    fields: Object.fromEntries(savedFields.map((field) => [field, order.elements[field].value.trim()])),
    quote: { base: tariff.base, kilogram: tariff.kilogram, cargo: amount * tariff.kilogram, extras: extra, total: estimate(amount, extra) },
  };
  if (editing) {
    entry.id = source.id;
    entry.expectedUpdate = source.updatedAt;
  }
  let record;
  try {
    record = storeOrder(entry);
  } catch (error) {
    const message = error.message === "stale-order"
      ? "Заявка изменилась в другой вкладке. Откройте свежую версию в личном кабинете."
      : "Браузер заблокировал сохранение. Проверьте детали ниже.";
    showReceipt(entry, false, message);
    return;
  }
  if (editing) source.updatedAt = record.updatedAt;
  showReceipt(record);
});

loadForm();
