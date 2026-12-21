"use strict";

for (const weight of [50, 100, 250, 500]) {
  const row = byId("price-examples").insertRow();
  for (const value of [kilograms(weight), money(estimate(weight)), money(estimate(weight, tariff.loaders))]) {
    row.insertCell().textContent = value;
  }
}
