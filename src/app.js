import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

const allowedFields = ["title", "price", "description", "category", "image", "rating"];

function validateProduct(body, { partial = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Request body must be a JSON object";
  }

  const unexpected = Object.keys(body).filter((key) => !allowedFields.includes(key));
  if (unexpected.length) return `Unknown field: ${unexpected[0]}`;

  if (!partial) {
    for (const field of ["title", "price", "category"]) {
      if (body[field] === undefined) return `${field} is required`;
    }
  }

  if (body.title !== undefined && (typeof body.title !== "string" || !body.title.trim())) {
    return "title must be a non-empty string";
  }
  if (body.price !== undefined && (!Number.isFinite(Number(body.price)) || Number(body.price) < 0)) {
    return "price must be a non-negative number";
  }
  if (body.category !== undefined && (typeof body.category !== "string" || !body.category.trim())) {
    return "category must be a non-empty string";
  }
  if (body.description !== undefined && typeof body.description !== "string") {
    return "description must be a string";
  }
  if (body.image !== undefined && typeof body.image !== "string") {
    return "image must be a string";
  }
  if (body.rating !== undefined) {
    if (!body.rating || typeof body.rating !== "object") return "rating must be an object";
    if (body.rating.rate !== undefined && (!Number.isFinite(Number(body.rating.rate)) || Number(body.rating.rate) < 0 || Number(body.rating.rate) > 5)) {
      return "rating.rate must be between 0 and 5";
    }
    if (body.rating.count !== undefined && (!Number.isInteger(Number(body.rating.count)) || Number(body.rating.count) < 0)) {
      return "rating.count must be a non-negative integer";
    }
  }

  return null;
}

function mapProduct(row) {
  return {
    id: row.id,
    title: row.title,
    price: Number(row.price),
    description: row.description,
    category: row.category,
    image: row.image,
    rating: { rate: Number(row.rating_rate), count: row.rating_count },
  };
}

export function createApp(pool) {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: "100kb" }));
  app.use(morgan(process.env.NODE_ENV === "test" ? "tiny" : "combined"));

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.get("/api/products", async (req, res, next) => {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
      const offset = (page - 1) * limit;
      const conditions = [];
      const values = [];

      if (req.query.category) {
        values.push(req.query.category);
        conditions.push(`category = $${values.length}`);
      }
      if (req.query.search) {
        values.push(`%${req.query.search}%`);
        conditions.push(`title ILIKE $${values.length}`);
      }

      const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
      const countResult = await pool.query(`SELECT COUNT(*) FROM products ${where}`, values);
      values.push(limit, offset);
      const result = await pool.query(
        `SELECT * FROM products ${where} ORDER BY id ASC LIMIT $${values.length - 1} OFFSET $${values.length}`,
        values,
      );

      res.json({
        data: result.rows.map(mapProduct),
        pagination: { page, limit, total: Number(countResult.rows[0].count) },
      });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/products/:id", async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid product id" });
      const result = await pool.query("SELECT * FROM products WHERE id = $1", [id]);
      if (!result.rows.length) return res.status(404).json({ error: "Product not found" });
      res.json(mapProduct(result.rows[0]));
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/products", async (req, res, next) => {
    try {
      const error = validateProduct(req.body);
      if (error) return res.status(400).json({ error });
      const rating = req.body.rating || {};
      const result = await pool.query(
        `INSERT INTO products
          (title, price, description, category, image, rating_rate, rating_count)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [req.body.title.trim(), req.body.price, req.body.description || "", req.body.category.trim(), req.body.image || "", rating.rate ?? 0, rating.count ?? 0],
      );
      res.status(201).json(mapProduct(result.rows[0]));
    } catch (error) {
      next(error);
    }
  });

  app.put("/api/products/:id", async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid product id" });
      const error = validateProduct(req.body);
      if (error) return res.status(400).json({ error });
      const rating = req.body.rating || {};
      const result = await pool.query(
        `UPDATE products SET title = $1, price = $2, description = $3, category = $4, image = $5,
          rating_rate = $6, rating_count = $7, updated_at = NOW() WHERE id = $8 RETURNING *`,
        [req.body.title.trim(), req.body.price, req.body.description || "", req.body.category.trim(), req.body.image || "", rating.rate ?? 0, rating.count ?? 0, id],
      );
      if (!result.rows.length) return res.status(404).json({ error: "Product not found" });
      res.json(mapProduct(result.rows[0]));
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/products/:id", async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid product id" });
      const error = validateProduct(req.body, { partial: true });
      if (error) return res.status(400).json({ error });

      const fields = [];
      const values = [];
      const add = (column, value) => {
        values.push(value);
        fields.push(`${column} = $${values.length}`);
      };

      if (req.body.title !== undefined) add("title", req.body.title.trim());
      if (req.body.price !== undefined) add("price", req.body.price);
      if (req.body.description !== undefined) add("description", req.body.description);
      if (req.body.category !== undefined) add("category", req.body.category.trim());
      if (req.body.image !== undefined) add("image", req.body.image);
      if (req.body.rating?.rate !== undefined) add("rating_rate", req.body.rating.rate);
      if (req.body.rating?.count !== undefined) add("rating_count", req.body.rating.count);

      if (!fields.length) return res.status(400).json({ error: "At least one field is required" });
      values.push(id);
      fields.push("updated_at = NOW()");
      const result = await pool.query(
        `UPDATE products SET ${fields.join(", ")} WHERE id = $${values.length} RETURNING *`,
        values,
      );
      if (!result.rows.length) return res.status(404).json({ error: "Product not found" });
      res.json(mapProduct(result.rows[0]));
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/products/:id", async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid product id" });
      const result = await pool.query("DELETE FROM products WHERE id = $1 RETURNING id", [id]);
      if (!result.rows.length) return res.status(404).json({ error: "Product not found" });
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  app.use((req, res) => res.status(404).json({ error: "Route not found" }));
  app.use((error, _req, res, _next) => {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
