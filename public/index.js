const labels = {
  preparing: "en préparation",
  shipped: "expédiée",
  delivered: "livrée",
  cancelled: "annulée",
};

const form = document.getElementById("form");
const errorEl = document.getElementById("error");

async function send(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  errorEl.textContent = res.ok ? "" : (await res.json()).error;
}

function getLine(listId, id) {
  const list = document.getElementById(listId);
  let li = list.querySelector(`li[data-id="${id}"]`);
  if (!li) {
    li = document.createElement("li");
    li.dataset.id = id;
    list.appendChild(li);
  }
  return li;
}

function addButton(li, text, action) {
  const button = document.createElement("button");
  button.textContent = text;
  button.onclick = action;
  li.append(" ", button);
}

function renderProduct(product) {
  getLine("products", product.id).textContent = `${product.name} : ${product.stock} en stock`;
}

function renderOrder(order) {
  const li = getLine("orders", order.id);
  const link = document.createElement("a");
  link.href = `/suivi.html?id=${order.id}`;
  link.textContent = `Commande n°${order.id}`;
  li.replaceChildren(link, ` : ${labels[order.status]}`);

  if (order.status === "preparing") {
    addButton(li, "Expédier", () => send("PATCH", `/orders/${order.id}/status`, { status: "shipped" }));
    addButton(li, "Annuler", () => send("POST", `/orders/${order.id}/cancel`));
  }
  if (order.status === "shipped") {
    addButton(li, "Livrer", () => send("PATCH", `/orders/${order.id}/status`, { status: "delivered" }));
  }
}

async function load() {
  const [products, orders] = await Promise.all([
    fetch("/products").then((res) => res.json()),
    fetch("/orders").then((res) => res.json()),
  ]);
  products.forEach(renderProduct);
  orders.forEach(renderOrder);
}

async function fillSelects() {
  for (const [name, url] of [["userId", "/users"], ["productId", "/products"]]) {
    const items = await fetch(url).then((res) => res.json());
    for (const item of items) form.elements[name].add(new Option(item.name, item.id));
  }
}

form.onsubmit = (e) => {
  e.preventDefault();
  send("POST", "/orders", {
    userId: Number(form.elements.userId.value),
    productId: Number(form.elements.productId.value),
    quantity: Number(form.elements.quantity.value),
  });
};

const source = new EventSource("/events");

source.onopen = load;
for (const name of ["order-created", "order-status", "order-cancelled"]) {
  source.addEventListener(name, (e) => renderOrder(JSON.parse(e.data)));
}
source.addEventListener("stock-updated", (e) => renderProduct(JSON.parse(e.data)));

window.addEventListener("pagehide", () => source.close());
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});

fillSelects();
