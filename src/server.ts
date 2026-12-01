import express from "express";
import type { NextFunction, Request, Response } from "express";
import {
  getOrders,
  getProducts,
  getShippedAt,
  getUsers,
  initDb,
  saveOrders,
  saveProducts,
  saveShippedAt,
} from "./db.js";
import { broadcast, endOrderStreams, loadEvents, subscribeAll, subscribeOrder } from "./sse.js";
import type { Order, Status } from "./types.js";

const app = express();
app.use(express.json());
app.use(express.static("public"));

function isPositiveInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

const nextStatus: Partial<Record<Status, Status>> = {
  preparing: "shipped",
  shipped: "delivered",
};

const DELIVERY_DELAY = 20_000;

async function deliver(id: Order["id"]) {
  const orders = await getOrders();
  const order = orders.find((o) => o.id === id);
  if (!order || order.status !== "shipped") return;
  order.status = "delivered";
  await saveOrders(orders);
  await broadcast("order-status", order, order.id);
  endOrderStreams(order);
}

function scheduleDelivery(id: Order["id"], delay: number) {
  setTimeout(() => deliver(id).catch(console.error), delay);
}

async function resumeDeliveries() {
  const orders = await getOrders();
  const shippedAt = await getShippedAt();
  for (const order of orders) {
    if (order.status !== "shipped") continue;
    const date = shippedAt[order.id];
    const elapsed = date ? Date.now() - new Date(date).getTime() : 0;
    scheduleDelivery(order.id, Math.max(0, DELIVERY_DELAY - elapsed));
  }
}

app.get("/users", async (_req, res) => {
  res.status(200).json(await getUsers());
});

app.get("/products", async (_req, res) => {
  res.status(200).json(await getProducts());
});

app.get("/events", (_req, res) => {
  subscribeAll(res);
});

app.get("/orders", async (_req, res) => {
  res.status(200).json(await getOrders());
});

app.get("/orders/:id", async (req, res) => {
  const id = Number(req.params.id);
  const order = (await getOrders()).find((o) => o.id === id);
  if (!order) {
    res.status(404).json({ error: "Commande introuvable" });
    return;
  }
  res.status(200).json(order);
});

app.get("/orders/:id/events", async (req, res) => {
  const id = Number(req.params.id);
  const order = (await getOrders()).find((o) => o.id === id);
  if (!order) {
    res.status(404).json({ error: "Commande introuvable" });
    return;
  }
  subscribeOrder(res, order, req.get("Last-Event-ID"));
});

app.post("/orders", async (req, res) => {
  const { userId, productId, quantity }: Record<string, unknown> = req.body ?? {};
  if (!isPositiveInt(userId) || !isPositiveInt(productId) || !isPositiveInt(quantity)) {
    res.status(400).json({ error: "userId, productId et quantity doivent être des entiers positifs" });
    return;
  }

  const users = await getUsers();
  const products = await getProducts();
  const orders = await getOrders();

  if (!users.some((u) => u.id === userId)) {
    res.status(404).json({ error: "Client introuvable" });
    return;
  }
  const product = products.find((p) => p.id === productId);
  if (!product) {
    res.status(404).json({ error: "Produit introuvable" });
    return;
  }
  if (product.stock < quantity) {
    res.status(409).json({ error: "Stock insuffisant" });
    return;
  }

  const order: Order = {
    id: orders.length + 1,
    userId,
    productId,
    quantity,
    status: "preparing",
    createdAt: new Date().toISOString(),
  };
  product.stock -= quantity;
  orders.push(order);
  await saveProducts(products);
  await saveOrders(orders);
  await broadcast("order-created", order, order.id);
  await broadcast("stock-updated", product);

  res.status(201).json(order);
});

app.patch("/orders/:id/status", async (req, res) => {
  const id = Number(req.params.id);
  const { status }: Record<string, unknown> = req.body ?? {};
  const orders = await getOrders();

  const order = orders.find((o) => o.id === id);
  if (!order) {
    res.status(404).json({ error: "Commande introuvable" });
    return;
  }
  if (status !== "preparing" && status !== "shipped" && status !== "delivered") {
    res.status(400).json({ error: "Statut invalide" });
    return;
  }
  if (nextStatus[order.status] !== status) {
    res.status(409).json({ error: `Passage de ${order.status} à ${status} impossible` });
    return;
  }

  order.status = status;
  if (status === "shipped") {
    await saveShippedAt(id);
    scheduleDelivery(id, DELIVERY_DELAY);
  }
  await saveOrders(orders);
  await broadcast("order-status", order, order.id);
  endOrderStreams(order);

  res.status(200).json(order);
});

app.post("/orders/:id/cancel", async (req, res) => {
  const id = Number(req.params.id);
  const orders = await getOrders();
  const products = await getProducts();

  const order = orders.find((o) => o.id === id);
  if (!order) {
    res.status(404).json({ error: "Commande introuvable" });
    return;
  }
  if (order.status !== "preparing") {
    res.status(409).json({ error: `Commande ${order.status}, annulation impossible` });
    return;
  }
  const product = products.find((p) => p.id === order.productId);
  if (!product) {
    res.status(404).json({ error: "Produit introuvable" });
    return;
  }

  order.status = "cancelled";
  product.stock += order.quantity;
  await saveOrders(orders);
  await saveProducts(products);
  await broadcast("order-cancelled", order, order.id);
  endOrderStreams(order);
  await broadcast("stock-updated", product);

  res.status(200).json(order);
});

app.use((_req, res) => {
  res.status(404).json({ error: "Route introuvable" });
});

app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err instanceof SyntaxError) {
    res.status(400).json({ error: "JSON invalide" });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Erreur serveur" });
});

await initDb();
await loadEvents();
await resumeDeliveries();

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => console.log(`http://localhost:${PORT}`));
