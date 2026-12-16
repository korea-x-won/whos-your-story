const SITE_ORIGIN = "https://korea-x-won.github.io";
const LOCAL_ORIGIN = "http://localhost:8788";
const RESULTS = new Set(["r10", "r15", "r20", "r25", "r30", "r35", "r40", "r45"]);
const EDGES = {
  q1: { yes: "qA2", no: "qB1" },
  qA2: { yes: "qA3", no: "qB3" },
  qA3: { yes: "qA4", no: "qB4" },
  qA4: { yes: "r15", no: "r10" },
  qB1: { yes: "qC1", no: "qB2" },
  qB2: { yes: "qB3", no: "qA3" },
  qB3: { yes: "qB4", no: "qC4" },
  qB4: { yes: "r25", no: "r20" },
  qC1: { yes: "qD1", no: "qC2" },
  qC2: { yes: "qC3", no: "qB3" },
  qC3: { yes: "qB4", no: "qC4" },
  qC4: { yes: "r35", no: "r30" },
  qD1: { yes: "qC2", no: "qD2" },
  qD2: { yes: "qD3", no: "qC3" },
  qD3: { yes: "qC4", no: "qD4" },
  qD4: { yes: "r40", no: "r45" }
};

function headersFor(origin) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin"
  };
  if (origin === SITE_ORIGIN || origin === LOCAL_ORIGIN) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type";
    headers["Access-Control-Max-Age"] = "86400";
  }
  return headers;
}

function json(body, status, origin) {
  return new Response(JSON.stringify(body), { status, headers: headersFor(origin) });
}

function normalizeAndValidate(payload) {
  if (!payload || !["ja", "ko", "en"].includes(payload.lang)) return null;
  if (!["male", "female"].includes(payload.gender)) return null;
  if (!RESULTS.has(payload.result)) return null;
  if (!Array.isArray(payload.answers) || payload.answers.length < 1 || payload.answers.length > 16) return null;

  let current = "q1";
  const routeParts = [];
  for (let i = 0; i < payload.answers.length; i++) {
    const item = payload.answers[i];
    if (!Array.isArray(item) || item.length !== 2) return null;
    const [questionId, answer] = item;
    if (questionId !== current || typeof answer !== "boolean") return null;
    const next = EDGES[questionId]?.[answer ? "yes" : "no"];
    if (!next) return null;
    routeParts.push(questionId + ":" + (answer ? "Y" : "N"));
    if (RESULTS.has(next)) {
      if (i !== payload.answers.length - 1 || next !== payload.result) return null;
      return {
        lang: payload.lang,
        gender: payload.gender,
        result: payload.result,
        answers: payload.answers,
        routeKey: routeParts.join(">")
      };
    }
    current = next;
  }
  return null;
}

function tokenMatches(expected, supplied) {
  if (!expected || !supplied || expected.length !== supplied.length) return false;
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= expected.charCodeAt(i) ^ supplied.charCodeAt(i);
  return difference === 0;
}

function contextBuckets(request, day) {
  const cf=request.cf||{};
  const code=String(cf.country||"").toUpperCase();
  const country=/^[A-Z]{2}$/.test(code)&&!["XX","T1"].includes(code)?code:"Unknown";
  const rc=String(cf.regionCode||"").toUpperCase();
  const region=country!=="Unknown"&&/^[A-Z0-9-]{1,12}$/.test(rc)?country+"-"+rc:country==="Unknown"?"Unknown":country+"-Unknown";
  const ua=request.headers.get("User-Agent")||"";
  const platform=(request.headers.get("Sec-CH-UA-Platform")||"").replace(/"/g,"");
  const mobile=request.headers.get("Sec-CH-UA-Mobile");
  const ipad=/iPad/i.test(ua)||(/Macintosh/i.test(ua)&&/Mobile\//i.test(ua));
  const ios=ipad||/iPhone|iPod/i.test(ua)||platform==="iOS";
  const android=/Android/i.test(ua)||platform==="Android";
  const os=ios?"iOS/iPadOS":android?"Android":/CrOS/i.test(ua)||platform==="Chrome OS"?"ChromeOS":/Windows/i.test(ua)||platform==="Windows"?"Windows":/Macintosh|Mac OS X/i.test(ua)||platform==="macOS"?"macOS":/Linux/i.test(ua)||platform==="Linux"?"Linux":"Unknown";
  const device=ipad||/Tablet|Kindle|Silk/i.test(ua)||(android&&!/Mobile/i.test(ua)&&mobile!=="?1")?"Tablet":/iPhone|iPod|Mobile/i.test(ua)||mobile==="?1"?"Mobile":os==="Unknown"||ios?"Unknown": "Desktop";
  return [["country",country],["region",region],["os",os],["device",device],["day",day]];
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const originAllowed = origin === SITE_ORIGIN || origin === LOCAL_ORIGIN;

    if (origin && !originAllowed) return json({ error: "origin_not_allowed" }, 403, "");
    if (request.method === "OPTIONS") {
      if (!originAllowed) return json({ error: "origin_not_allowed" }, 403, "");
      return new Response(null, { status: 204, headers: headersFor(origin) });
    }

    if (url.pathname === "/collect" && request.method === "POST") {
      if (!originAllowed) return json({ error: "origin_not_allowed" }, 403, "");
      const contentLength = Number(request.headers.get("Content-Length") || "0");
      if (contentLength > 4096) return json({ error: "payload_too_large" }, 413, origin);
      let raw;
      try {
        raw = await request.text();
      } catch {
        return json({ error: "invalid_body" }, 400, origin);
      }
      if (raw.length > 4096) return json({ error: "payload_too_large" }, 413, origin);
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        return json({ error: "invalid_json" }, 400, origin);
      }
      const event = normalizeAndValidate(body);
      if (!event) return json({ error: "invalid_event" }, 400, origin);

      try {
        const statements = event.answers.map(([questionId, answer]) =>
          env.DB.prepare(
            "INSERT INTO answer_totals (language, character_version, question_id, answer, total) VALUES (?, ?, ?, ?, 1) ON CONFLICT(language, character_version, question_id, answer) DO UPDATE SET total = total + 1, updated_at = CURRENT_TIMESTAMP"
          ).bind(event.lang, event.gender, questionId, answer ? 1 : 0)
        );
        statements.push(
          env.DB.prepare(
            "INSERT INTO result_totals (language, character_version, result_id, total) VALUES (?, ?, ?, 1) ON CONFLICT(language, character_version, result_id) DO UPDATE SET total = total + 1, updated_at = CURRENT_TIMESTAMP"
          ).bind(event.lang, event.gender, event.result)
        );
        statements.push(
          env.DB.prepare(
            "INSERT INTO route_totals (language, character_version, result_id, route_key, total) VALUES (?, ?, ?, ?, 1) ON CONFLICT(language, character_version, result_id, route_key) DO UPDATE SET total = total + 1, updated_at = CURRENT_TIMESTAMP"
          ).bind(event.lang, event.gender, event.result, event.routeKey)
        );
        const contextStatements = contextBuckets(request, new Date().toISOString().slice(0, 10)).map(([dimension,bucket]) =>
          env.DB.prepare("INSERT INTO context_totals (dimension, bucket, language, result_id, total) VALUES (?, ?, ?, ?, 1) ON CONFLICT(dimension, bucket, language, result_id) DO UPDATE SET total = total + 1")
            .bind(dimension, bucket, event.lang, event.result)
        );
        await env.DB.batch([...statements, ...contextStatements]);
        return json({ ok: true }, 200, origin);
      } catch {
        return json({ error: "storage_unavailable" }, 503, origin);
      }
    }

    // Public aggregate only: no language, location, route, or device breakdown.
    if (url.pathname === "/distribution" && request.method === "GET") {
      try {
        const rows = await env.DB.prepare("SELECT result_id, SUM(total) AS total FROM result_totals GROUP BY result_id").all();
        const counts = Object.fromEntries([...RESULTS].map(id => [id, 0]));
        for (const row of rows.results || []) {
          if (!RESULTS.has(row.result_id) || !Number.isSafeInteger(row.total) || row.total < 0) throw Error("invalid count");
          counts[row.result_id] = row.total;
        }
        const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
        if (!Number.isSafeInteger(total)) throw Error("invalid total");
        return json({ total, counts }, 200, originAllowed ? origin : "");
      } catch {
        return json({ error: "storage_unavailable" }, 503, originAllowed ? origin : "");
      }
    }

    if (url.pathname === "/stats" && request.method === "GET") {
      const auth = request.headers.get("Authorization") || "";
      const supplied = auth.startsWith("Bearer ") ? auth.slice(7) : "";
      if (!tokenMatches(env.ADMIN_TOKEN, supplied)) {
        return json({ error: "unauthorized" }, 401, originAllowed ? origin : "");
      }
      try {
        const [answers, results, routes, context] = await Promise.all([
          env.DB.prepare("SELECT language, character_version, question_id, answer, total, updated_at FROM answer_totals ORDER BY language, character_version, question_id, answer").all(),
          env.DB.prepare("SELECT language, character_version, result_id, total, updated_at FROM result_totals ORDER BY language, character_version, result_id").all(),
          env.DB.prepare("SELECT language, character_version, result_id, route_key, total, updated_at FROM route_totals ORDER BY total DESC, language, character_version").all(),
          env.DB.prepare("SELECT dimension, bucket, language, result_id, total FROM context_totals ORDER BY dimension, bucket, language, result_id").all()
        ]);
        return json({
          answers: answers.results || [],
          results: results.results || [],
          routes: routes.results || [],
          context: context.results || []
        }, 200, origin);
      } catch {
        return json({ error: "storage_unavailable" }, 503, originAllowed ? origin : "");
      }
    }

    return json({ error: "not_found" }, 404, originAllowed ? origin : "");
  }
};
