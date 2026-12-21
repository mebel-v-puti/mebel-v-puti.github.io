"use strict";

const furniture = [
  ["Стул", 6], ["Кресло", 22], ["Стол", 25], ["Комод", 35], ["Шкаф", 65],
  ["Диван", 65], ["Кровать", 55], ["Коробка с вещами", 12], ["Другое", 10],
];
const cargoRows = byId("cargo-rows");

function cargoRow(item = {}) {
  const row = document.createElement("fieldset");
  row.className = "cargo-row";
  row.innerHTML = `
    <legend>Предмет мебели</legend>
    <div class="cargo-edit">
      <label>Предмет<select data-kind></select></label>
      <label data-custom hidden>Название<input data-field="name" maxlength="60" placeholder="Например, тумба"></label>
      <label>Количество<input data-field="quantity" type="number" min="1" max="200" required></label>
      <label>Вес 1 шт., кг<input data-field="weight" type="number" min="1" max="1500" required></label>
    </div>
    <details class="cargo-dimensions"><summary>Размеры предмета</summary><div class="three">
      <label>Длина, см<input data-field="length" type="number" min="1" max="1000"></label>
      <label>Ширина, см<input data-field="width" type="number" min="1" max="1000"></label>
      <label>Высота, см<input data-field="height" type="number" min="1" max="1000"></label>
    </div></details>
    <button class="text-btn cargo-remove" type="button">Убрать предмет</button>`;
  const kind = row.querySelector("[data-kind]");
  for (const [label] of furniture) kind.add(new Option(label, label));
  kind.value = item.kind ?? "Стул";
  const values = { name: "", quantity: 1, weight: 6, ...item };
  for (const input of row.querySelectorAll("[data-field]")) input.value = values[input.dataset.field] ?? "";
  const name = row.querySelector('[data-field="name"]');
  function toggleName() {
    const custom = kind.value === "Другое";
    row.querySelector("[data-custom]").hidden = !custom;
    name.disabled = !custom;
    name.required = custom;
  }
  toggleName();
  kind.addEventListener("change", () => {
    row.querySelector('[data-field="weight"]').value = furniture.find(([label]) => label === kind.value)[1];
    toggleName();
    updatePrice();
  });
  row.querySelector(".cargo-remove").addEventListener("click", () => {
    row.remove();
    syncCargoRows();
    updatePrice();
    byId("add-cargo").focus();
  });
  row.querySelector("details").open = [item.length, item.width, item.height].some(Boolean);
  cargoRows.append(row);
  syncCargoRows();
  return kind;
}

function syncCargoRows() {
  const count = cargoRows.children.length;
  for (const [i, row] of [...cargoRows.children].entries()) {
    row.querySelector("legend").textContent = "Предмет " + (i + 1);
    row.querySelector(".cargo-remove").disabled = count <= 1;
  }
  byId("add-cargo").disabled = count >= 30;
}

function readCargo() {
  if (byId("weight-mode").value !== "list") return { items: [], valid: true };
  const items = [];
  let valid = true;
  for (const row of cargoRows.children) {
    const kind = row.querySelector("[data-kind]").value;
    const inputs = Object.fromEntries([...row.querySelectorAll("[data-field]")].map((input) => [input.dataset.field, input]));
    const dimensions = [inputs.length, inputs.width, inputs.height];
    const entered = dimensions.filter((input) => input.value !== "").length;
    for (const input of dimensions) {
      input.required = entered > 0;
      if (!input.validity.valid) row.querySelector("details").open = true;
    }
    const name = kind === "Другое" ? inputs.name.value.trim() : kind;
    inputs.name.setCustomValidity(!inputs.name.disabled && !name ? "Введите название предмета." : "");
    valid = valid && Object.values(inputs).every((input) => input.validity.valid);
    items.push({
      kind, name, quantity: inputs.quantity.valueAsNumber, weight: inputs.weight.valueAsNumber,
      length: inputs.length.valueAsNumber || null, width: inputs.width.valueAsNumber || null,
      height: inputs.height.valueAsNumber || null,
    });
  }
  return { items, valid, weight: items.reduce((sum, item) => sum + item.weight * item.quantity, 0) };
}

function toggleCargoMode() {
  const listed = byId("weight-mode").value === "list";
  byId("weight-manual").hidden = listed;
  byId("cargo-list").hidden = !listed;
  for (const row of cargoRows.children) row.disabled = !listed;
  weight.readOnly = listed;
  if (!listed) weight.value = slider.value;
  updatePrice();
}

byId("weight-mode").addEventListener("change", toggleCargoMode);
byId("add-cargo").addEventListener("click", () => {
  cargoRow().focus();
  updatePrice();
});
cargoRows.addEventListener("input", updateCargoInput);

function updateCargoInput(event) {
  if (event.target.dataset.field) updatePrice();
}
