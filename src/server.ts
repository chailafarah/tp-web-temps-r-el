import express from "express";
import { getOrders, getProducts, getUsers, initDb, saveOrders, saveProducts } from "./db.js";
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

app.get("/users", async (_req, res) => {
  res.status(200).json(await getUsers());
});

app.get("/products", async (_req, res) => {
  res.status(200).json(await getProducts());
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
  await saveOrders(orders);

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

  res.status(200).json(order);
});

await initDb();

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => console.log(`http://localhost:${PORT}`));
