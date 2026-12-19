import { controls } from "./admin.mjs";
import { readFileSync, existsSync } from "node:fs";
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  randomUUID,
  createHash,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import {
  mkdirSync,
  createReadStream,
  createWriteStream,
  statSync,
  rmSync,
} from "node:fs";
import { pipeline } from "node:stream/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const hash = (x) => createHash("sha256").update(x).digest("hex");
const derive = promisify(scrypt),
  now = () => Date.now();
function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
async function json(req) {
  let data = "";
  req.setEncoding("utf8");
  for await (const chunk of req) {
    data += chunk;
    check(data.length < 8192, "Request too large");
  }
  try {
    const value = JSON.parse(data);
    if (value && typeof value === "object") return value;
  } catch {}
  check(false, "Invalid request");
}
async function store(source, path) {
  let size = 0,
    header = Buffer.alloc(0);
  try {
    await pipeline(
      source,
      async function* (chunks) {
        for await (const chunk of chunks) {
          size += chunk.length;
          check(size <= 100 * 1024 * 1024, "100 MB maximum");
          if (header.length < 12)
            header = Buffer.concat([header, chunk.subarray(0, 12)]);
          yield chunk;
        }
        check(
          header.toString("ascii", 4, 8) === "ftyp",
          "Choose an MP4 or MOV file",
        );
      },
      createWriteStream(path),
    );
  } catch (e) {
    rmSync(path, { force: true });
    throw e;
  }
}
export function service(
  dir = resolve(process.env.DATA_DIR || "data"),
  remote = fetch,
  key = process.env.REPLICATE_API_TOKEN,
) {
  mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(dir + "/flicker.db");
  db.exec(
    "PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;" +
      "CREATE TABLE IF NOT EXISTS charges(created INTEGER);CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,salt TEXT,password TEXT);" +
      "CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,owner TEXT REFERENCES users ON DELETE CASCADE,expires INTEGER);" +
      "CREATE TABLE IF NOT EXISTS clips(id TEXT PRIMARY KEY,owner TEXT REFERENCES users ON DELETE CASCADE,title TEXT,ai INTEGER,state TEXT,job TEXT,created INTEGER);" +
      "CREATE TABLE IF NOT EXISTS saved(owner TEXT REFERENCES users ON DELETE CASCADE,id TEXT REFERENCES clips ON DELETE CASCADE,PRIMARY KEY(owner,id));" +
      "UPDATE clips SET state='failed' WHERE state='starting'",
  );
  const run = (q, ...a) => db.prepare(q).run(...a),
    one = (q, ...a) => db.prepare(q).get(...a);

  db.exec(
    "CREATE TABLE IF NOT EXISTS wallets(owner TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE, uid TEXT UNIQUE, coins INTEGER DEFAULT 0, day TEXT, plusUntil INTEGER DEFAULT 0);" +
      "CREATE TABLE IF NOT EXISTS premium(id TEXT PRIMARY KEY REFERENCES clips ON DELETE CASCADE);" +
      "CREATE TABLE IF NOT EXISTS grants(owner TEXT REFERENCES users ON DELETE CASCADE,id TEXT REFERENCES clips ON DELETE CASCADE,PRIMARY KEY(owner,id));" +
      "CREATE TABLE IF NOT EXISTS views(owner TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE,id TEXT REFERENCES clips ON DELETE CASCADE, campaign TEXT,start INTEGER);" +
      "CREATE TABLE IF NOT EXISTS totals(campaign TEXT PRIMARY KEY, completed INTEGER DEFAULT 0)",
  );
  const sponsors = existsSync(dir + "/sponsors.json")
    ? JSON.parse(readFileSync(dir + "/sponsors.json", "utf8"))
    : [];
  const seed = sponsors.filter(
    (a) =>
      a.id &&
      a.brand &&
      a.headline &&
      (!a.url || a.url.startsWith("https://")) &&
      (!a.image || a.image.startsWith("https://")),
  );
  const file = (id) => dir + "/" + id + ".mp4";
  const ctl = controls({ db, run, one, file, check, json, sponsors: seed });
  const base = "https://api.replicate.com/v1/";
  async function provider(route, input) {
    const response = await remote(base + route, {
      method: input ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: input && JSON.stringify({ input }),
      signal: AbortSignal.timeout(30000),
    });
    check(response.ok, "Generation provider unavailable", 502);
    return response.json();
  }
  let polling = false;
  async function poll() {
    if (polling || !key) return;
    polling = true;
    try {
      for (const c of db
        .prepare("SELECT * FROM clips WHERE state='rendering'")
        .all()) {
        try {
          check(now() - c.created < 2700000, "Expired");
          const p = await provider("predictions/" + c.job);
          if (["failed", "canceled"].includes(p.status)) throw Error();
          if (p.status !== "succeeded") continue;
          const url = new URL(p.output);
          check(
            url.protocol === "https:" &&
              /(^|\.)replicate\.delivery$/.test(url.hostname),
            "Invalid output",
          );
          const response = await remote(url, {
            redirect: "error",
            signal: AbortSignal.timeout(120000),
          });
          check(response.ok, "Download failed");
          await store(response.body, file(c.id));
          if (!run("UPDATE clips SET state='draft' WHERE id=?", c.id).changes)
            rmSync(file(c.id), { force: true });
        } catch (e) {
          if (
            now() - c.created > 2700000 ||
            (!e.status &&
              !(e instanceof TypeError) &&
              e.name !== "TimeoutError")
          )
            run("UPDATE clips SET state='failed' WHERE id=?", c.id);
        }
      }
    } finally {
      polling = false;
    }
  }
  const interval = setInterval(poll, 6000).unref();
  const rates = new Map();
  const server = createServer(async (req, res) => {
    const send = (value) => {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(value));
    };
    res.setHeader("Cache-Control", "no-store");
    try {
      const route = req.url,
        method = req.method,
        post = method === "POST";
      if (route === "/health") return send({ ok: true, ai: !!key });
      if (post && ["/register", "/login"].includes(route)) {
        const ip = req.socket.remoteAddress;
        let rate = rates.get(ip);
        if (!rate || rate.until < now())
          rates.set(ip, (rate = { until: now() + 60000, count: 0 }));
        check(++rate.count <= 20, "Try again in a minute", 429);
        const { name, password } = await json(req);
        check(
          typeof name === "string" && /^[a-z0-9_]{3,24}$/.test(name),
          "Use 3–24 lowercase letters, digits or underscores",
        );
        check(
          typeof password === "string" &&
            password.length >= 10 &&
            password.length <= 128,
          "Use 10–128 characters for your password",
        );
        const user = one("SELECT * FROM users WHERE name=?", name);
        const salt = user?.salt || randomBytes(16).toString("hex"),
          digest = await derive(password, salt, 64, {
            N: 32768,
            r: 8,
            p: 3,
            maxmem: 67108864,
          });
        if (route === "/register")
          check(
            run("INSERT OR IGNORE INTO users VALUES(?,?,?)", name, salt, digest)
              .changes,
            "Username taken",
            409,
          );
        else
          check(
            user && timingSafeEqual(user.password, digest),
            "Incorrect username or password",
            401,
          );
        check(!ctl.blocked(name), "Account suspended", 403);
        const token = randomBytes(32).toString("hex");
        run("DELETE FROM sessions WHERE expires<=?", now());
        run(
          "INSERT INTO sessions VALUES(?,?,?)",
          hash(token),
          name,
          now() + 2592000000,
        );
        return send({ token });
      }
      const token = hash(
        (req.headers.authorization || "").replace(/^Bearer /, ""),
      );
      const owner = one(
        "SELECT owner FROM sessions WHERE token=? AND expires>?",
        token,
        now(),
      )?.owner;
      check(owner && !ctl.blocked(owner), "Sign in again", 401);
      const prices = ctl.prices();
      if (route === "/logout" && post) {
        run("DELETE FROM sessions WHERE token=?", token);
        return send({});
      }
      if (route === "/account" && method === "DELETE") {
        const files = db
          .prepare("SELECT id FROM clips WHERE owner=?")
          .all(owner);
        run("DELETE FROM users WHERE name=?", owner);
        for (const c of files) rmSync(file(c.id), { force: true });
        return send({});
      }

      run(
        "INSERT OR IGNORE INTO wallets(owner,uid) VALUES(?,?)",
        owner,
        randomUUID(),
      );
      const w = one("SELECT * FROM wallets WHERE owner=?", owner);
      const today = new Date().toISOString().slice(0, 10);
      let plus = w.plusUntil > now();
      const locked = (c) =>
        c.owner !== owner &&
        !plus &&
        !!one(
          "SELECT 1 FROM premium WHERE id=? AND NOT EXISTS(SELECT 1 FROM grants WHERE owner=? AND id=?)",
          c.id,
          owner,
          c.id,
        );
      if (post && route === "/daily") {
        check(
          run(
            "UPDATE wallets SET coins=coins+?,day=? WHERE owner=? AND day IS NOT ?",
            prices.reward,
            today,
            owner,
            today,
          ).changes,
          "Already claimed today",
          409,
        );
        return send({});
      }
      const verifying = post && route === "/verify";
      if (
        verifying ||
        (route === "/feed" &&
          w.plusUntil > 0 &&
          w.plusUntil < now() + 120000 &&
          process.env.RC_SECRET)
      ) {
        const key = process.env.RC_SECRET;
        check(key, "Store unavailable", 503);
        const result = await remote(
          "https://api.revenuecat.com/v1/subscribers/" + w.uid,
          {
            headers: { Authorization: "Bearer " + key },
            signal: AbortSignal.timeout(12000),
          },
        );
        check(result.ok, "Could not verify purchase", 502);
        const pass = (await result.json()).subscriber?.entitlements?.plus;
        const until =
          pass &&
          (pass.expires_date === null || Date.parse(pass.expires_date) > now())
            ? Math.min(
                now() + 3600000,
                pass.expires_date === null
                  ? Infinity
                  : Date.parse(pass.expires_date),
              )
            : 0;
        run(
          "UPDATE wallets SET plusUntil=? WHERE owner=? AND uid=?",
          until,
          owner,
          w.uid,
        );
        plus = !!until;
        if (verifying) {
          check(until, "No active pass found. Try Restore again shortly.", 409);
          return send({});
        }
      }
      if (route === "/feed" && method === "GET")
        return send({
          owner,
          ai: !!key,
          coins: w.coins,
          claimed: w.day === today,
          plus,
          uid: w.uid,
          store: !!process.env.RC_SECRET,
          ads: ctl.campaigns().length > 0,
          reward: prices.reward,
          clips: db
            .prepare(
              "SELECT id,title,owner,ai,state,EXISTS(SELECT 1 FROM saved s WHERE s.id=c.id AND s.owner=?) AS saved FROM clips c WHERE owner=? OR (state='published' AND owner NOT IN(SELECT name FROM suspended)) ORDER BY created DESC",
            )
            .all(owner, owner)
            .map((c) => ({
              ...c,
              cost: ctl.cost(c.id),
              feedback:
                one("SELECT feedback FROM reviews WHERE id=?", c.id)
                  ?.feedback || "",
              locked: locked(c),
              premium: !!one("SELECT 1 FROM premium WHERE id=?", c.id),
            })),
        });
      if (post && (route === "/generate" || route === "/upload")) {
        const ai = route === "/generate",
          id = randomUUID();
        const body = ai
          ? await json(req)
          : { title: decodeURIComponent(req.headers["x-title"] || "") };
        check(
          typeof body.title === "string" &&
            body.title.trim() &&
            body.title.length <= 80,
          "Enter a title up to 80 characters",
        );
        if (ai) {
          check(key, "AI generation is disabled on this server", 503);
          check(
            typeof body.prompt === "string" &&
              body.prompt.trim() &&
              body.prompt.length <= 1200,
            "Describe your scene",
          );
          const cap = Number(process.env.DAILY_AI_LIMIT || 3);
          check(
            one(
              "SELECT count(*) n FROM charges WHERE created>?",
              now() - 86400000,
            ).n < cap,
            "Server generation limit reached",
            429,
          );
          run(
            "INSERT INTO clips VALUES(?,?,?,1,'starting',NULL,?)",
            id,
            owner,
            body.title,
            now(),
          );
          try {
            run("INSERT INTO charges VALUES(?)", now());
            const job = await provider(
              "models/google/veo-3.1-fast/predictions",
              {
                prompt: body.prompt,
                aspect_ratio: "9:16",
                duration: 8,
                resolution: "720p",
              },
            );
            check(job.id, "Could not start generation");
            run(
              "UPDATE clips SET state='rendering',job=? WHERE id=?",
              job.id,
              id,
            );
          } catch {
            run("UPDATE clips SET state='failed' WHERE id=?", id);
            check(
              false,
              "Generation failed. Check provider access and billing.",
              502,
            );
          }
        } else {
          await store(req, file(id));
          try {
            run(
              "INSERT INTO clips VALUES(?,?,?,0,'draft',NULL,?)",
              id,
              owner,
              body.title,
              now(),
            );
          } catch (e) {
            rmSync(file(id), { force: true });
            throw e;
          }
        }
        return send({ id });
      }
      const [, action, raw] = route.split("/");
      const id = raw?.replace(/\.mp4$/, "");
      const c = one(
        "SELECT * FROM clips WHERE id=? AND (owner=? OR (state='published' AND owner NOT IN(SELECT name FROM suspended)))",
        id || "",
        owner,
      );
      check(c, "Clip unavailable", 404);

      if (post && ["unlock", "ad", "finish"].includes(action)) {
        check(locked(c), "Already unlocked", 409);
        if (action === "ad") {
          const campaigns = ctl.campaigns();
          const ad = campaigns[Math.floor(Math.random() * campaigns.length)];
          check(ad, "No sponsor available", 404);
          run(
            "INSERT OR REPLACE INTO views VALUES(?,?,?,?)",
            owner,
            id,
            ad.id,
            now(),
          );
          return send(ad);
        }
        db.exec("BEGIN IMMEDIATE");
        try {
          if (action === "finish") {
            const v = one(
              "SELECT * FROM views WHERE owner=? AND id=?",
              owner,
              id,
            );
            check(
              v && now() - v.start >= 8000 && now() - v.start < 300000,
              "View the sponsor for 8 seconds",
            );
            const camp = one(
              "SELECT rate FROM campaigns WHERE id=? AND active=1",
              v.campaign,
            );
            check(camp, "Campaign ended", 409);
            run(
              "INSERT INTO deliveries VALUES(?,?,?)",
              v.campaign,
              now(),
              camp.rate,
            );
            run("DELETE FROM views WHERE owner=?", owner);
            run(
              "INSERT INTO totals VALUES(?,1) ON CONFLICT(campaign) DO UPDATE SET completed=completed+1",
              v.campaign,
            );
          } else {
            const cost = ctl.cost(id);
            check(
              Number(req.headers["x-cost"] ?? 5) === cost,
              "Price changed. Refresh your feed.",
              409,
            );
            run("INSERT INTO spending VALUES(?,?)", now(), cost);
            check(
              run(
                "UPDATE wallets SET coins=coins-? WHERE owner=? AND coins>=?",
                cost,
                owner,
                cost,
              ).changes,
              "You need " + cost + " coins",
              409,
            );
          }
          run("INSERT INTO grants VALUES(?,?)", owner, id);
          db.exec("COMMIT");
        } catch (e) {
          db.exec("ROLLBACK");
          throw e;
        }
        return send({});
      }
      if (action === "media" && ["GET", "HEAD"].includes(method)) {
        check(!locked(c), "Unlock this video first", 403);
        check(
          ["draft", "published", "pending", "rejected"].includes(c.state),
          "Video unavailable",
        );
        const size = statSync(file(id)).size;
        let start = 0,
          end = size - 1;
        if (req.headers.range) {
          const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
          check(m && (m[1] || m[2]), "Invalid range", 416);
          start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
          if (m[1] && m[2]) end = Math.min(end, Number(m[2]));
          check(start <= end, "Invalid range", 416);
          res.statusCode = 206;
          res.setHeader(
            "Content-Range",
            "bytes " + start + "-" + end + "/" + size,
          );
        }
        res.setHeader("Content-Type", "video/mp4");
        res.setHeader("Accept-Ranges", "bytes");
        res.setHeader("Content-Length", end - start + 1);
        if (method === "HEAD") return res.end();
        return await pipeline(createReadStream(file(id), { start, end }), res);
      }
      if (action === "save" && post && c.state === "published") {
        if (!run("DELETE FROM saved WHERE owner=? AND id=?", owner, id).changes)
          run("INSERT INTO saved VALUES(?,?)", owner, id);
        return send({});
      }
      check(c.owner === owner, "Only the creator can do this", 403);
      if (action === "publish" && post && c.state === "draft") {
        if (req.headers["x-premium"] === "1")
          run("INSERT OR IGNORE INTO premium VALUES(?)", id);
        run("UPDATE clips SET state='pending',created=? WHERE id=?", now(), id);
      } else if (action === "clip" && method === "DELETE") {
        run("DELETE FROM clips WHERE id=?", id);
        rmSync(file(id), { force: true });
      } else check(false, "Invalid action");
      send({});
    } catch (e) {
      if (res.headersSent || res.destroyed) return;
      res.statusCode = e.status || 500;
      send({ error: e.status ? e.message : "Server error" });
    }
  });
  server.on("close", () => {
    clearInterval(interval);
    db.close();
  });
  return Object.assign(server, {
    poll,
    admin: ctl.admin,
    adminKey: ctl.secret,
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const api = service();
  const host = process.env.HOST || "127.0.0.1";
  const port = Number(process.env.PORT || 4000);
  api.listen(port, host, () =>
    console.log("Qicket API http://" + host + ":" + api.address().port),
  );
  api.admin.listen(Number(process.env.ADMIN_PORT || 4100), "127.0.0.1", () =>
    console.log(
      "Private dashboard link (keep secret)\nhttp://127.0.0.1:" +
        api.admin.address().port +
        "/#" +
        api.adminKey,
    ),
  );
}
