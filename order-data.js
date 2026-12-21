"use strict";

const ordersKey = "mebel-v-puti:orders";
const profileKey = "mebel-v-puti:profile";
const legacyKey = "mebel-v-puti:last-order";
const orderServices = {
  standard: "Перевозка мебели", item: "Один предмет", home: "Квартирный переезд",
  shop: "Доставка из магазина", office: "Офисный переезд",
};
const savedFields = [
  "pickupFloor", "dropoffFloor", "pickupLift", "dropoffLift", "accessNote",
  "contactName", "contactPhone", "contactEmail", "company",
];

function readLocal(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function readOrders() {
  const orders = readLocal(ordersKey);
  if (Array.isArray(orders)) return orders;
  const legacy = readLocal(legacyKey);
  if (Array.isArray(legacy) && legacy.every((pair) =>
    Array.isArray(pair) && pair.length === 2 && pair.every((value) => typeof value === "string")
  )) {
    const details = Object.fromEntries(legacy);
    return [{
      id: "previous", legacy, serviceType: "standard",
      pickup: details["Откуда"], dropoff: details["Куда"],
      vehicle: fleet.find(({ name }) => name === details["Автомобиль"])?.id,
      weight: Number(details["Вес"]?.replace(/[^0-9]/g, "")),
      loaders: details["Услуги"]?.includes("грузчика") ?? false,
      packing: details["Услуги"]?.includes("упаковка") ?? false,
    }];
  }
  return [];
}

function storeOrder(entry) {
  const orders = readOrders();
  const existing = orders.find(({ id }) => id === entry.id);
  if (entry.id && (!existing || existing.updatedAt !== entry.expectedUpdate)) {
    throw new Error("stale-order");
  }
  const { expectedUpdate, ...data } = entry;
  const now = new Date().toISOString();
  const record = {
    ...data, id: existing?.id ?? crypto.randomUUID(),
    createdAt: existing?.createdAt ?? now, updatedAt: now,
  };
  localStorage.setItem(ordersKey, JSON.stringify([record, ...orders.filter(({ id }) => id !== record.id)]));
  return record;
}

function readProfile() {
  return readLocal(profileKey) ?? {};
}

function moscowClock() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Moscow", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const clock = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return { date: [clock.year, clock.month, clock.day].join("-"), time: clock.hour + ":" + clock.minute };
}

function whenLabel(day, time) {
  const formatted = new Intl.DateTimeFormat("ru-RU", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(day + "T00:00:00Z"));
  return formatted + ", " + time + " МСК";
}

function orderNumber(entry) {
  return entry.legacy ? "" : entry.id.slice(0, 8).toUpperCase();
}

function savedRate(entry) {
  return entry.quote?.kilogram ?? (entry.weight > 0 ? entry.quote?.cargo / entry.weight : NaN);
}

function orderDetails(entry) {
  if (entry.legacy) return entry.legacy;
  const fields = entry.fields ?? {};
  const estimate = entry.quote;
  const extras = [
    ...(entry.loaders ? ["Два грузчика"] : []),
    ...(entry.packing ? ["Упаковка мебели"] : []),
  ];
  const handling = (floor, lift) => [floor !== "" && floor != null ? "этаж " + floor : "", lift].filter(Boolean).join(", ");
  return [
    ["Откуда", entry.pickup], ["Куда", entry.dropoff],
    ["Дата и время", whenLabel(entry.date, entry.time)],
    ["Автомобиль", fleet.find(({ id }) => id === entry.vehicle)?.name],
    ["Общий вес", kilograms(entry.weight)],
    ["Список мебели", entry.items?.map((item) => {
      const size = [item.length, item.width, item.height].every(Boolean)
        ? ", " + [item.length, item.width, item.height].join(" × ") + " см" : "";
      return item.name + " × " + item.quantity + " (" + kilograms(item.weight) + " за шт." + size + ")";
    }).join("\n")],
    ["Погрузка", handling(fields.pickupFloor, fields.pickupLift)],
    ["Выгрузка", handling(fields.dropoffFloor, fields.dropoffLift)],
    ["Подъезд", fields.accessNote],
    ["Разборка", entry.disassembly ? "Понадобится. Условия согласовываются отдельно." : ""],
    ["Услуги", extras.join(", ") || "Без дополнительных услуг"],
    ["Контактное лицо", fields.contactName], ["Телефон", fields.contactPhone],
    ["Почта", fields.contactEmail], ["Организация", fields.company],
    ["Подача машины", money(estimate.base)], ["Плата за вес · " + money(savedRate(entry)) + "/кг", money(estimate.cargo)],
    ["Дополнительные услуги", estimate.extras ? money(estimate.extras) : ""],
    ["Итого", money(estimate.total)],
  ].filter(([, value]) => value);
}

function detailNodes(rows) {
  return rows.map(([label, value]) => {
    const row = document.createElement("div");
    const term = document.createElement("dt");
    const detail = document.createElement("dd");
    term.textContent = label;
    detail.textContent = value;
    row.append(term, detail);
    return row;
  });
}
