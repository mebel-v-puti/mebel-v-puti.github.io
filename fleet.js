"use strict";

const tariff = { base: 1490, kilogram: 30, loaders: 2400, packing: 890 };
const fleet = [
  { id: "car", name: "Легковой универсал", capacity: 150, space: [170, 95, 75], use: "Стулья, коробки и небольшие предметы в разобранном виде." },
  { id: "van", name: "Компактный фургон", capacity: 400, space: [220, 130, 120], use: "Комоды, небольшие диваны и отдельные предметы мебели." },
  { id: "large-van", name: "Грузовой фургон", capacity: 900, space: [320, 170, 160], use: "Несколько крупных предметов мебели и коробки." },
  { id: "truck", name: "Грузовик", capacity: 1500, space: [420, 200, 200], use: "Крупная мебель, офисный или квартирный переезд." },
];

const byId = (id) => document.getElementById(id);
const money = (amount) => new Intl.NumberFormat("ru-RU", {
  style: "currency", currency: "RUB", maximumFractionDigits: 0,
}).format(amount);
const kilograms = (weight) => weight.toLocaleString("ru-RU") + " кг";
const maxWeight = fleet.at(-1).capacity;

function estimate(weight, extra = 0) {
  return tariff.base + weight * tariff.kilogram + extra;
}

function vehicleFits(vehicle, weight, items = []) {
  if (weight > vehicle.capacity) return false;
  const toSortedSizes = (sizes) => [...sizes].sort((a, b) => a - b);
  const space = toSortedSizes(vehicle.space);
  return items.every(({ length, width, height }) => {
    const dimensions = [length, width, height];
    return !dimensions.every(Boolean) || toSortedSizes(dimensions).every((size, index) => size <= space[index]);
  });
}

function smallestVehicle(weight, items = []) {
  return fleet.find((vehicle) => vehicleFits(vehicle, weight, items));
}

function chosenExtras() {
  return Number(!!byId("loaders")?.checked) * tariff.loaders +
    Number(!!byId("packing")?.checked) * tariff.packing;
}

function renderFleet(container, selectable) {
  for (const vehicle of fleet) {
    const card = document.createElement(selectable ? "label" : "article");
    card.className = "vehicle-card";
    const title = document.createElement(selectable ? "strong" : "h2");
    const capacity = document.createElement("span");
    capacity.className = "capacity";
    title.textContent = vehicle.name;
    capacity.textContent = "До " + kilograms(vehicle.capacity);
    if (selectable) {
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "vehicle";
      radio.value = vehicle.id;
      radio.required = true;
      card.append(radio);
    }
    const body = document.createElement("span");
    body.className = "vehicle-copy";
    const description = document.createElement("span");
    description.className = "vehicle-description";
    description.textContent = vehicle.use;
    body.append(title, capacity, description);
    if (!selectable) {
      const size = document.createElement("span");
      size.className = "vehicle-description";
      size.textContent = "Ориентир по кузову: " + vehicle.space.join(" × ") + " см";
      body.append(size);
    }
    card.append(body);
    if (!selectable) {
      const action = document.createElement("a");
      action.className = "outline";
      action.href = "raschet.html?vehicle=" + vehicle.id + "#booking";
      action.textContent = "Выбрать машину";
      card.append(action);
    }
    container.append(card);
  }
}

if (byId("fleet-list")) renderFleet(byId("fleet-list"), false);
