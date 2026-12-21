"use strict";

const orderList = byId("account-orders");
const filter = byId("order-filter");
const search = byId("order-search");
const sort = byId("order-sort");
const expandedOrders = new Set();
const profileForm = byId("profile-form");
const targetOrder = new URLSearchParams(location.search).get("order");

function showProfile(profile) {
  for (const field of ["name", "phone", "email", "company"]) {
    profileForm.elements.namedItem(field).value = profile[field] ?? "";
  }
  byId("account-greeting").textContent = profile.name
    ? "Здравствуйте, " + profile.name + "! Здесь ваши заявки и контактные данные."
    : "Ваши заявки и данные для перевозок.";
}

function action(label, href) {
  const link = document.createElement("a");
  link.className = "outline";
  link.href = href;
  link.textContent = label;
  return link;
}

function downloadOrder(entry) {
  const title = "Мебель в пути — расчёт перевозки" + (orderNumber(entry) ? " № " + orderNumber(entry) : "");
  const rows = orderDetails(entry).map(([label, value]) => label + " — " + value);
  const text = [title, orderServices[entry.serviceType], "", ...rows, "", "Предварительный расчёт. Подача машины требует подтверждения."].join("\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "mebel-v-puti-" + (orderNumber(entry) || "raschet") + ".txt";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function orderCard(entry) {
  const details = document.createElement("details");
  details.className = "account-order";
  const summary = document.createElement("summary");
  const description = document.createElement("span");
  const title = document.createElement("strong");
  title.textContent = orderServices[entry.serviceType] ?? orderServices.standard;
  const route = document.createElement("span");
  route.className = "order-route";
  route.textContent = [entry.pickup, entry.dropoff].filter(Boolean).join(" → ");
  const meta = document.createElement("small");
  meta.textContent = entry.legacy ? "Сохранённая заявка из предыдущей версии" :
    whenLabel(entry.date, entry.time) + " · Сохранена";
  if (orderNumber(entry)) meta.textContent += " · № " + orderNumber(entry);
  description.append(title, route, meta);
  const price = document.createElement("strong");
  price.className = "account-price";
  price.textContent = entry.quote ? money(entry.quote.total) : Object.fromEntries(entry.legacy ?? [])["Стоимость"] ?? "";
  summary.append(description, price);
  const rows = document.createElement("dl");
  rows.className = "account-details";
  rows.append(...detailNodes(orderDetails(entry)));
  const controls = document.createElement("div");
  controls.className = "page-actions";
  if (!entry.legacy) controls.append(action("Изменить заявку", "raschet.html?edit=" + encodeURIComponent(entry.id)));
  controls.append(action("Повторить расчёт", "raschet.html?repeat=" + encodeURIComponent(entry.id)));
  const download = document.createElement("button");
  download.type = "button";
  download.className = "outline";
  download.textContent = "Скачать расчёт";
  download.addEventListener("click", () => downloadOrder(entry));
  controls.append(download);
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "text-btn";
  remove.textContent = "Удалить заявку";
  const status = document.createElement("p");
  status.className = "field-note";
  status.setAttribute("role", "status");
  remove.addEventListener("click", () => {
    if (!window.confirm("Удалить эту сохранённую заявку из кабинета?")) return;
    try {
      localStorage.setItem(ordersKey, JSON.stringify(readOrders().filter(({ id }) => id !== entry.id)));
      renderOrders();
      filter.focus();
    } catch {
      status.textContent = "Не удалось удалить заявку. Попробуйте ещё раз.";
    }
  });
  controls.append(remove);
  details.append(summary, rows, controls, status);
  details.open = expandedOrders.has(entry.id);
  details.addEventListener("toggle", () => {
    if (details.open) expandedOrders.add(entry.id);
    else expandedOrders.delete(entry.id);
  });
  return details;
}

function searchableText(entry) {
  const values = [orderNumber(entry), orderServices[entry.serviceType], entry.pickup, entry.dropoff,
    fleet.find(({ id }) => id === entry.vehicle)?.name, ...(entry.items ?? []).map(({ name }) => name)];
  return values.filter(Boolean).join(" ").toLowerCase().replaceAll("ё", "е");
}

function sortOrders(orders) {
  if (sort.value === "date") {
    const departure = (entry) => entry.date ? entry.date + "T" + entry.time : "9999";
    orders.sort((a, b) => departure(a).localeCompare(departure(b)));
  }
  if (sort.value === "price") {
    const amount = (entry) => {
      if (entry.quote) return entry.quote.total;
      const price = Object.fromEntries(entry.legacy ?? [])["Стоимость"]?.replace(/\D/g, "");
      return price ? Number(price) : Infinity;
    };
    orders.sort((a, b) => amount(a) - amount(b));
  }
}

function renderOrders() {
  const today = moscowClock();
  const all = readOrders();
  const words = search.value.toLowerCase().replaceAll("ё", "е").trim().split(/\s+/).filter(Boolean);
  const visible = all.filter((entry) => {
    if (words.length && !words.every((word) => searchableText(entry).includes(word))) return false;
    if (filter.value === "all") return true;
    if (!entry.date) return false;
    const past = entry.date < today.date || (entry.date === today.date && entry.time <= today.time);
    return filter.value === "past" ? past : !past;
  });
  sortOrders(visible);
  byId("order-count").textContent = all.length ? "Показано " + visible.length + " из " + all.length : "";
  orderList.replaceChildren();
  if (visible.length) {
    orderList.append(...visible.map(orderCard));
    return;
  }
  const empty = document.createElement("div");
  empty.className = "account-empty";
  const text = document.createElement("p");
  text.textContent = all.length ? "По этим условиям заявок нет." : "Здесь появится маршрут, список мебели и стоимость после первого сохранения.";
  empty.append(text);
  if (!all.length) empty.append(action("Рассчитать перевозку", "raschet.html"));
  orderList.append(empty);
}

if (targetOrder) expandedOrders.add(targetOrder);
filter.addEventListener("change", renderOrders);
search.addEventListener("input", renderOrders);
sort.addEventListener("change", renderOrders);
showProfile(readProfile());
renderOrders();

profileForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = Object.fromEntries([...new FormData(profileForm)].map(([key, value]) => [key, value.trim()]));
  const status = byId("profile-status");
  try {
    localStorage.setItem(profileKey, JSON.stringify(data));
    showProfile(data);
    status.textContent = "Контактные данные сохранены.";
  } catch {
    status.textContent = "Браузер заблокировал сохранение контактов.";
  }
});
window.addEventListener("pageshow", renderOrders);
window.addEventListener("storage", (event) => {
  if (event.key === ordersKey || event.key === null) renderOrders();
});
