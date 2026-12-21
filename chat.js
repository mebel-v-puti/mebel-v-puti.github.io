"use strict";

const knowledge = [
  { topic: "weight", pattern: /вес|сколько\s+вес|килограмм|оценить|тяжел|масса/, answer: "Для прикидки: стул обычно весит 4–10 кг, комод — 25–50 кг, двухместный диван — 45–80 кг. Сложите вес всех предметов и коробок. Для точного расчёта проверьте характеристики мебели или взвесьте съёмные детали отдельно." },
  { topic: "pack", pattern: /упаков|пленк|пузыр|картон|заверн|царап|коробк/, answer: "Снимите полки и ручки, сложите крепёж в подписанный пакет. Закройте углы картоном, оберните мебель плёнкой. Мягкую мебель накройте чехлом, чтобы защитить обивку от грязи." },
  { topic: "glass", pattern: /стекл|зеркал|хрупк/, answer: "Снимите стеклянные полки и зеркала, закройте углы и оберните каждую деталь пузырчатой плёнкой. Поставьте их вертикально в жёсткую коробку, заполните пустоты и подпишите «Хрупкое»." },
  { topic: "disassembly", pattern: /разобра|разбор|собира|разбирать|крепеж|инструмент|открут|демонтаж/, answer: "Измерьте мебель и проёмы. Если предмет не проходит целиком, снимите ножки, дверцы или разберите его по инструкции. Сфотографируйте крепления, а винты сложите в пакет с названием предмета." },
  { topic: "measure", pattern: /габарит|размер|проем|лифт|лестниц|этаж|пройдет|влезет/, answer: "Измерьте ширину и высоту мебели, дверей и лифта. Проверьте глубину кабины и место на лестничных поворотах. Если мебель не проходит, посмотрите, какие детали можно снять, и заранее учтите перенос по лестнице." },
  { topic: "loaders", pattern: /грузчик|погруз|выгруз|поднять|спустить/, answer: "В форме можно добавить двух грузчиков за 2 400 ₽. Услуга включает погрузку и выгрузку. Для тяжёлой или крупной мебели заранее подготовьте вес, габариты, этажи и информацию о лифте." },
  { topic: "schedule", pattern: /время|дат[ауые]|слот|подач[уа]|сегодня|завтра|вечером|утром|когда/, answer: "В форме можно выбрать дату и время по Москве с 08:00 до 21:30 с шагом в полчаса. Прошедшие интервалы скрываются. Выбранное время сохраняется в заявке как пожелание." },
  { topic: "route", pattern: /адрес|маршрут|москв|достав|забер|подъезд|останов|парков/, answer: "Укажите улицу и дом, откуда забрать мебель и куда её доставить. Проверьте возможность подъезда к обоим домам. В этом калькуляторе адреса сохраняются в заявке, стоимость определяется весом и услугами." },
  { topic: "save", pattern: /заявк|заказ|отправ|контакт|позвон|телефон|оплат|отмен|перенести/, answer: "Заполните маршрут, дату, время, вес и тип машины, затем нажмите «Сохранить заявку». История и подробности заявок доступны в личном кабинете. В этой версии она хранится в браузере, а время подачи и оплата не подтверждаются." },
];

function answerTo(question) {
  const normalized = question.toLowerCase().replaceAll("ё", "е");
  const amount = normalized.match(/(?:^|[^\d.,])(\d[\d \u00a0\u202f]*(?:[.,]\d+)?)\s*(?:кг|килограм[а-я]*)(?![а-я])/);
  const wantsVehicle = /машин|авто|фургон|грузовик|универсал|транспорт/.test(normalized);
  const wantsPrice = /цен[аыуе]|стоит|стоимост|тариф|рассчита|рубл|дорог|платить/.test(normalized);
  if (amount && (wantsPrice || wantsVehicle)) {
    const cargoWeight = Number(amount[1].replace(/\s/g, "").replace(",", "."));
    if (!Number.isInteger(cargoWeight) || cargoWeight < 1 || cargoWeight > maxWeight) {
      return "Калькулятор принимает целый вес от 1 до " + maxWeight.toLocaleString("ru-RU") + " кг. Уточните вес, и я пересчитаю стоимость.";
    }
    const vehicle = smallestVehicle(cargoWeight);
    if (!wantsPrice) {
      return "Для " + kilograms(cargoWeight) + " по весу подойдёт " +
        vehicle.name.toLowerCase() + ". Его предел — " + vehicle.capacity.toLocaleString("ru-RU") +
        " кг. Проверьте габариты самого крупного предмета.";
    }
    const extras = chosenExtras();
    const explanation = money(tariff.base) + " за подачу и " + money(cargoWeight * tariff.kilogram) + " за вес";
    return "Для " + kilograms(cargoWeight) + " предварительная стоимость — " +
      money(estimate(cargoWeight, extras)) + ". В расчёте " + explanation +
      (extras ? ", плюс выбранные услуги на " + money(extras) : "") + ". По весу подойдёт " + vehicle.name.toLowerCase() + ".";
  }
  const weight = byId("weight");
  if (wantsPrice && /текущ|в форме|мой расчет|с грузчиками и упаковкой/.test(normalized) && weight?.valueAsNumber >= 1 && weight.valueAsNumber <= maxWeight) {
    const vehicle = fleet.find(({ id }) => id === byId("order").elements.vehicle.value);
    const items = byId("weight-mode") ? readCargo().items : [];
    const fallbackVehicle = smallestVehicle(weight.valueAsNumber, items);
    if (vehicle && !vehicleFits(vehicle, weight.valueAsNumber, items)) {
      return fallbackVehicle
        ? "По введённым данным подойдёт " + fallbackVehicle.name.toLowerCase() + "."
        : "Проверьте размеры предметов. По введённым данным ни одна машина не подходит.";
    }
    return "В вашем текущем расчёте " + weight.valueAsNumber + " кг. Итого " +
      money(estimate(weight.valueAsNumber, chosenExtras())) + " с учётом выбранных услуг.";
  }
  if (wantsPrice && /грузчик|упаков/.test(normalized)) {
    return "Два грузчика стоят дополнительно 2 400 ₽, упаковка мебели — 890 ₽. Отметьте нужные услуги в форме, чтобы увидеть общую стоимость.";
  }
  if (wantsPrice) {
    return "Подача машины стоит " + money(tariff.base) + ", каждый килограмм — " + money(tariff.kilogram) + ". Например, 100 кг без дополнительных услуг обойдутся в " +
      money(estimate(100)) + ". Напишите, сколько килограммов нужно перевезти.";
  }
  if (wantsVehicle) {
    const options = fleet.map((vehicle) => vehicle.name + " — до " + kilograms(vehicle.capacity)).join("\n");
    return options + "\n\nНапишите общий вес, например «Какую машину выбрать для 300 кг?». Проверьте габариты мебели перед выбором.";
  }
  if (/спис(?:ок|к)|габарит|размер|чего не хватает/.test(normalized) && byId("weight-mode")?.value === "list") {
    const cargo = readCargo();
    const missingSizes = cargo.items.filter(({ length, width, height }) => !(length && width && height));
    if (missingSizes.length) {
      return "Для подбора по размерам добавьте длину, ширину и высоту: " +
        missingSizes.map(({ name }) => name || "предмет без названия").slice(0, 4).join(", ") +
        ". Измеряйте в том виде, в котором мебель поедет.";
    }
    return cargo.valid
      ? "Размеры всех предметов заполнены. Проверьте вес и количество, затем примените подбор машины."
      : "Проверьте выделенные поля. Для расчёта нужны название, количество и вес каждого предмета.";
  }
  const matches = knowledge.filter(({ pattern }) => pattern.test(normalized));
  if (matches.length) return matches.slice(0, 2).map(({ answer }) => answer).join("\n\n");
  if (/спасиб/.test(normalized)) return "Пожалуйста! Если появится ещё вопрос о перевозке, напишите.";
  return "Помогу с вопросами о перевозке мебели. Например, спросите, сколько стоит перевезти 200 кг, как упаковать зеркало или как выбрать время подачи.";
}

const chat = byId("chat");
const chatInput = byId("chat-input");
const messages = byId("messages");
let previousQuestionAskedForWeight = false;
function appendMessage(message, type) {
  const item = document.createElement("p");
  item.className = "message " + type;
  item.textContent = message;
  messages.append(item);
  messages.scrollTop = messages.scrollHeight;
  return item;
}

function sendChat(value) {
  const question = value.trim();
  if (!question) return;
  const text = previousQuestionAskedForWeight && /^\d[\d ]*(?:\s*кг)?[.! ]*$/i.test(question)
    ? "Стоимость " + question.trim().replace(/кг[.! ]*$/i, "").replace(/[.! ]+$/, "") + " кг"
    : question;
  const response = answerTo(text);
  previousQuestionAskedForWeight = response.endsWith("сколько килограммов нужно перевезти.");
  appendMessage(question, "question");
  const pending = appendMessage("…", "pending");
  window.setTimeout(() => {
    pending.className = "message answer";
    pending.textContent = response;
    messages.scrollTop = messages.scrollHeight;
  }, 300);
}

document.querySelectorAll("[data-chat]").forEach((button) => {
  button.addEventListener("click", () => {
    if (!chat.open) chat.showModal();
    if (button.dataset.chat) sendChat(button.dataset.chat);
    chatInput.focus();
  });
});
chat.querySelectorAll(".prompts button").forEach((button) => {
  button.addEventListener("click", () => sendChat(button.textContent));
});
byId("chat-form").addEventListener("submit", (event) => {
  event.preventDefault();
  sendChat(chatInput.value);
  chatInput.value = "";
  chatInput.focus();
});
document.querySelectorAll("[data-close]").forEach((button) => {
  button.addEventListener("click", () => button.closest("dialog").close());
});
[chat, byId("receipt")].filter(Boolean).forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
});

