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
        await env.DB.batch(statements);
        return json({ ok: true }, 200, origin);
      } catch {
        return json({ error: "storage_unavailable" }, 503, origin);
      }
    }

    if (url.pathname === "/stats" && request.method === "GET") {
      const auth = request.headers.get("Authorization") || "";
      const supplied = auth.startsWith("Bearer ") ? auth.slice(7) : "";
      if (!tokenMatches(env.ADMIN_TOKEN, supplied)) {
        return json({ error: "unauthorized" }, 401, originAllowed ? origin : "");
      }
      try {
        const [answers, results, routes] = await Promise.all([
          env.DB.prepare("SELECT language, character_version, question_id, answer, total, updated_at FROM answer_totals ORDER BY language, character_version, question_id, answer").all(),
          env.DB.prepare("SELECT language, character_version, result_id, total, updated_at FROM result_totals ORDER BY language, character_version, result_id").all(),
          env.DB.prepare("SELECT language, character_version, result_id, route_key, total, updated_at FROM route_totals ORDER BY total DESC, language, character_version").all()
        ]);
        return json({
          answers: answers.results || [],
          results: results.results || [],
          routes: routes.results || []
        }, 200, origin);
      } catch {
        return json({ error: "storage_unavailable" }, 503, originAllowed ? origin : "");
      }
    }

    return json({ error: "not_found" }, 404, originAllowed ? origin : "");
  }
};
