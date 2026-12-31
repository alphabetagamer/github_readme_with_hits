const recordHit = require("../src/views");

const ALLOWED_ORIGIN = "https://lokin.dev";

// GET returns a counter, POST adds one visit to it first
module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json");

  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    res.statusCode = 405;
    return res.end(JSON.stringify({ error: "Method not allowed" }));
  }
  // Keeps other websites from adding visits through their visitors' browsers
  if (req.method === "POST" && req.headers.origin !== ALLOWED_ORIGIN) {
    res.statusCode = 403;
    return res.end(JSON.stringify({ error: "Origin not allowed" }));
  }

  const { name } = req.query;
  const visits =
    req.method === "POST"
      ? await recordHit(name)
      : await recordHit.readHits(name);
  if (visits === null) res.statusCode = 503;
  return res.end(JSON.stringify({ visits }));
};
