const labels = {
  preparing: "En préparation",
  shipped: "Expédiée",
  delivered: "Livrée",
  cancelled: "Annulée",
};

const id = new URLSearchParams(location.search).get("id");
const statusEl = document.getElementById("status");
const detailsEl = document.getElementById("details");
const messageEl = document.getElementById("message");
const historyEl = document.getElementById("history");

document.getElementById("order-id").textContent = id;

function render(e) {
  const order = JSON.parse(e.data);
  const label = labels[order.status];
  statusEl.textContent = label;
  detailsEl.textContent = `Produit n°${order.productId}, quantité ${order.quantity}`;

  const li = document.createElement("li");
  li.textContent = `${new Date().toLocaleTimeString()} : ${label}`;
  historyEl.appendChild(li);

  if (order.status === "delivered" || order.status === "cancelled") {
    source.close();
    messageEl.textContent = "Suivi terminé";
  }
}

const source = new EventSource(`/orders/${encodeURIComponent(id)}/events`);

source.addEventListener("order-state", render);
source.addEventListener("order-status", render);
source.addEventListener("order-cancelled", render);

source.onopen = () => {
  messageEl.textContent = "";
};

source.onerror = () => {
  messageEl.textContent =
    source.readyState === EventSource.CLOSED ? "Commande introuvable" : "Connexion perdue, reconnexion...";
};

window.addEventListener("pagehide", () => source.close());
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
