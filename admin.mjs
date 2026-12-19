import { createServer } from "node:http";
import { randomUUID, randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync, createReadStream } from "node:fs";
import { pipeline } from "node:stream/promises";

export function controls({ db, run, one, file, check, json, sponsors }) {
  const all = (q, ...p) => db.prepare(q).all(...p);
  db.exec(`
 CREATE TABLE IF NOT EXISTS pricing(id INTEGER PRIMARY KEY, cost INTEGER,reward INTEGER, currency TEXT);
 INSERT OR IGNORE INTO pricing VALUES(1,5,5,'USD');
 CREATE TABLE IF NOT EXISTS suspended(name TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS reviews(id TEXT PRIMARY KEY REFERENCES clips ON DELETE CASCADE, feedback TEXT,cost INTEGER);
 CREATE TABLE IF NOT EXISTS campaigns(id TEXT PRIMARY KEY,brand TEXT,headline TEXT,detail TEXT,image TEXT,url TEXT,rate INTEGER,active INTEGER,demo INTEGER);
 CREATE TABLE IF NOT EXISTS deliveries(campaign TEXT,stamp INTEGER,amount INTEGER);
 CREATE TABLE IF NOT EXISTS payments(id TEXT PRIMARY KEY,day TEXT,source TEXT,note TEXT,amount INTEGER,void INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS history(stamp INTEGER,detail TEXT);
 CREATE TABLE IF NOT EXISTS spending(stamp INTEGER, coins INTEGER);
 `);
  for (const c of sponsors)
    run(
      "INSERT OR IGNORE INTO campaigns VALUES(?,?,?,?,?,?,0,1,?)",
      c.id,
      c.brand,
      c.headline,
      c.detail || "",
      c.image || "",
      c.url || "",
      c.demo ? 1 : 0,
    );
  const prices = () => one("SELECT * FROM pricing");
  const cost = (id) =>
    one("SELECT cost FROM reviews WHERE id=?", id)?.cost ?? prices().cost;
  const campaigns = () =>
    all(
      "SELECT id,brand,headline,detail,image,url,demo FROM campaigns WHERE active=1",
    );
  const blocked = (name) => !!one("SELECT 1 FROM suspended WHERE name=?", name);
  const audit = (detail) =>
    run("INSERT INTO history VALUES(?,?)", Date.now(), detail);
  const amount = (x, max = 1000000, min = 0) => {
    check(
      Number.isSafeInteger(x) && x >= min && x <= max,
      "Check numeric limits",
    );
    return x;
  };
  const str = (x, n = 120, required = true) => {
    check(
      typeof x === "string" && x.length <= n && (!required || x.trim()),
      "Check required fields and lengths",
    );
    return x.trim();
  };
  const link = (x) => {
    if (!x) return "";
    let u;
    try {
      u = new URL(str(x, 1000));
    } catch {}
    check(
      u?.protocol === "https:" && !u.username && !u.password,
      "Use a valid HTTPS link",
    );
    return u.href;
  };
  function snapshot() {
    return {
      prices: prices(),
      users: all(
        "SELECT u.name,coalesce(w.coins,0) coins,w.plusUntil,EXISTS(SELECT 1 FROM suspended WHERE name=u.name) blocked,(SELECT count(*) FROM clips WHERE owner=u.name) clips FROM users u LEFT JOIN wallets w ON w.owner=u.name ORDER BY u.rowid DESC",
      ),
      videos: all(
        "SELECT c.id,c.title,c.owner,c.ai,c.created,c.state,r.feedback,r.cost,EXISTS(SELECT 1 FROM premium WHERE id=c.id) premium FROM clips c LEFT JOIN reviews r ON r.id=c.id WHERE c.state IN ('pending','published','rejected') ORDER BY c.created DESC",
      ),
      ads: all(
        "SELECT a.*,coalesce(t.completed,0) completed,coalesce((SELECT sum(amount) FROM deliveries WHERE campaign=a.id),0) earned FROM campaigns a LEFT JOIN totals t ON a.id=t.campaign ORDER BY a.rowid DESC",
      ),
      payments: all("SELECT * FROM payments ORDER BY day DESC,rowid DESC"),
      daily: all(
        "SELECT date(stamp/1000,'unixepoch') day,count(*) views,sum(amount) earned FROM deliveries GROUP BY day ORDER BY day DESC",
      ),
      spending: all(
        "SELECT date(stamp/1000,'unixepoch') day,sum(coins) coins,count(*) unlocks FROM spending GROUP BY day",
      ),
      history: all("SELECT * FROM history ORDER BY rowid DESC LIMIT 25"),
    };
  }
  function mutate(b) {
    const id = b.id || "";
    switch (b.action) {
      case "user": {
        const u = one("SELECT name FROM users WHERE name=?", id);
        check(u && typeof b.block === "boolean", "User unavailable");
        if (b.block) {
          run("INSERT OR IGNORE INTO suspended VALUES(?)", id);
          run("DELETE FROM sessions WHERE owner=?", id);
        } else run("DELETE FROM suspended WHERE name=?", id);
        audit((b.block ? "Suspended @" : "Restored @") + id);
        break;
      }
      case "balance": {
        check(
          one("SELECT name FROM users WHERE name=?", id),
          "User unavailable",
        );
        const change = amount(b.delta, 100000, -100000);
        check(change, "Choose a nonzero adjustment");
        const reason = str(b.note);
        run(
          "INSERT OR IGNORE INTO wallets(owner,uid) VALUES(?,?)",
          id,
          randomUUID(),
        );
        check(
          run(
            "UPDATE wallets SET coins=coins+? WHERE owner=? AND coins+?>=0",
            change,
            id,
            change,
          ).changes,
          "Balance cannot be negative",
        );
        audit(
          "@" +
            id +
            " · " +
            (change > 0 ? "+" : "") +
            change +
            " coins · " +
            reason,
        );
        break;
      }
      case "review": {
        const c = one(
          "SELECT * FROM clips WHERE id=? AND state IN ('pending','published','rejected')",
          id,
        );
        check(
          c && c.state === b.previous,
          "Video changed. Refresh and try again.",
          409,
        );
        check(["published", "rejected"].includes(b.state), "Invalid decision");
        const feedback = b.state === "rejected" ? str(b.feedback, 300) : "";
        const custom = b.cost == null ? null : amount(b.cost, 100000, 1);
        run(
          "INSERT OR REPLACE INTO reviews VALUES(?,?,?)",
          id,
          feedback,
          custom,
        );
        run(
          "UPDATE clips SET state=?,created=? WHERE id=?",
          b.state,
          c.state === b.state ? c.created : Date.now(),
          id,
        );
        audit(
          (b.state === "published"
            ? c.state === "published"
              ? "Updated"
              : "Approved"
            : "Rejected") +
            " · " +
            c.title +
            " by @" +
            c.owner,
        );
        break;
      }
      case "prices": {
        const cur = str(b.currency, 3).toUpperCase();
        check(/^[A-Z]{3}$/.test(cur), "Enter a three-letter currency code");
        check(
          cur === prices().currency ||
            (!one("SELECT 1 FROM payments") &&
              !one("SELECT 1 FROM deliveries WHERE amount>0") &&
              !one("SELECT 1 FROM campaigns WHERE rate>0")),
          "Currency is fixed after entering financial values",
        );
        run(
          "UPDATE pricing SET cost=?,reward=?,currency=?",
          amount(b.cost, 100000, 1),
          amount(b.reward, 100000, 1),
          cur,
        );
        audit(
          "Pricing · " +
            b.cost +
            " per unlock · " +
            b.reward +
            " daily · " +
            cur,
        );
        break;
      }
      case "campaign": {
        const brand = str(b.brand, 70);
        check(
          !id || one("SELECT 1 FROM campaigns WHERE id=?", id),
          "Unknown campaign",
        );
        const cid = id || randomUUID();
        run(
          "INSERT OR REPLACE INTO campaigns VALUES(?,?,?,?,?,?,?,?,?)",
          cid,
          brand,
          str(b.headline, 100),
          str(b.detail, 240, false),
          link(b.image),
          link(b.url),
          b.demo ? 0 : amount(b.rate),
          b.active ? 1 : 0,
          b.demo ? 1 : 0,
        );
        run("DELETE FROM views WHERE campaign=?", cid);
        audit((b.active ? "Activated" : "Paused") + " · " + brand);
        break;
      }
      case "payment": {
        check(
          ["Sponsorship", "Plus", "Other"].includes(b.source),
          "Invalid source",
        );
        check(
          /^\d{4}-\d\d-\d\d$/.test(b.day) &&
            Number.isFinite(Date.parse(b.day)) &&
            new Date(b.day).toISOString().slice(0, 10) === b.day &&
            b.day <= new Date().toISOString().slice(0, 10),
          "Use a valid receipt date through today",
        );
        const note = str(b.note),
          value = amount(b.amount, 1000000000, -1000000000);
        check(value !== 0, "Enter a nonzero amount");
        check(
          !one(
            "SELECT 1 FROM payments WHERE void=0 AND note=? AND source=?",
            note,
            b.source,
          ),
          "That payment reference has already been used",
        );
        run(
          "INSERT INTO payments VALUES(?,?,?,?,?,0)",
          randomUUID(),
          b.day,
          b.source,
          note,
          value,
        );
        audit("Recorded " + b.source + " · " + note);
        break;
      }
      case "void": {
        const p = one("SELECT note FROM payments WHERE id=? AND void=0", id);
        check(p, "Receipt unavailable");
        run("UPDATE payments SET void=1 WHERE id=?", id);
        audit("Voided · " + p.note);
        break;
      }
      default:
        check(false, "Unknown operation");
    }
  }
  const secret = randomBytes(24).toString("base64url");
  const admin = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; media-src blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    );
    function send(d) {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(d));
    }
    try {
      const host = "127.0.0.1:" + admin.address().port;
      check(
        req.headers.host === host &&
          (!req.headers.origin || req.headers.origin === "http://" + host),
        "Local access only",
        403,
      );
      const path = req.url;
      const assets = {
        "/": ["admin.html", "text/html"],
        "/admin.js": ["admin.js", "application/javascript"],
        "/admin.css": ["admin.css", "text/css"],
      };
      if (req.method === "GET" && Object.hasOwn(assets, path)) {
        const [name, type] = assets[path];
        res.setHeader("Content-Type", type + "; charset=utf-8");
        return res.end(readFileSync(new URL(name, import.meta.url)));
      }
      const auth = Buffer.from(req.headers.authorization || ""),
        expected = Buffer.from("Bearer " + secret);
      check(
        auth.length === expected.length && timingSafeEqual(auth, expected),
        "Open the current dashboard link from the server window.",
        401,
      );
      if (req.method === "GET" && path.startsWith("/preview/")) {
        const clip = one(
          "SELECT id FROM clips WHERE id=? AND state IN ('pending','published','rejected')",
          path.slice(9),
        );
        check(clip, "Preview unavailable", 404);
        res.setHeader("Content-Type", "video/mp4");
        return await pipeline(createReadStream(file(clip.id)), res);
      }
      if (path === "/change" && req.method === "POST") {
        const body = await json(req);
        db.exec("BEGIN IMMEDIATE");
        try {
          mutate(body);
          db.exec("COMMIT");
        } catch (e) {
          db.exec("ROLLBACK");
          throw e;
        }
      } else
        check(
          path === "/state" && req.method === "GET",
          "Page unavailable",
          404,
        );
      send(snapshot());
    } catch (e) {
      if (res.headersSent || res.destroyed) return;
      res.statusCode = e.status || 500;
      send({ error: e.status ? e.message : "Dashboard operation failed" });
    }
  });
  return { admin, secret, prices, cost, campaigns, blocked };
}
