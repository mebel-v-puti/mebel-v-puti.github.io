"use strict";

const tariff = { base: 1490, kilogram: 250, loaders: 2400, packing: 890 };
const fleet = [
  { id: "car", name: "Легковой универсал", capacity: 150, use: "Стулья, коробки и небольшие предметы в разобранном виде." },
  { id: "van", name: "Компактный фургон", capacity: 400, use: "Комоды, небольшие диваны и отдельные предметы мебели." },
  { id: "large-van", name: "Грузовой фургон", capacity: 900, use: "Несколько крупных предметов мебели и коробки." },
  { id: "truck", name: "Грузовик", capacity: 1500, use: "Крупная мебель, офисный или квартирный переезд." },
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

function smallestVehicle(weight) {
  return fleet.find(({ capacity }) => weight <= capacity);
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
