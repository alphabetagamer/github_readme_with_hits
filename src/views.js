const mongoose = require("mongoose");
const { logger } = require("./utils");

const viewSchema = new mongoose.Schema(
  { repo: { type: String }, hit: { type: Number } },
  { strict: true }
);
const Views = mongoose.model("views", viewSchema, "views");

// Counters that may be incremented. Override with a comma separated
// ALLOWED_COUNTERS environment variable.
const DEFAULT_COUNTERS = "alphabetahome,lokin-dev";

const isAllowedCounter = (name) =>
  typeof name === "string" &&
  (process.env.ALLOWED_COUNTERS || DEFAULT_COUNTERS)
    .split(",")
    .map((counter) => counter.trim())
    .filter(Boolean)
    .includes(name);

// Credentials are passed as options, never in the URI: Node prints the URI in
// a deprecation warning, which ends up in the logs
const getUri = () =>
  `mongodb+srv://cluster0.qj9o0.mongodb.net/${process.env.mongo_col}` +
  `?retryWrites=true&w=majority`;

// Reused between requests while the serverless instance stays warm
let connecting = null;

const connect = async () => {
  if (mongoose.connection.readyState === 1) return;
  if (!connecting) {
    connecting = mongoose
      .connect(getUri(), {
        user: process.env.mongo_user,
        pass: process.env.mongo_password,
        authSource: "admin",
        useNewUrlParser: true,
        useUnifiedTopology: true,
        serverSelectionTimeoutMS: 4000,
      })
      .finally(() => {
        connecting = null;
      });
  }
  await connecting;
};

/**
 * Adds one visit to a counter and returns the new total.
 * Returns null when the counter is not allowed or the database is unavailable,
 * so that the rest of the card can still be rendered.
 */
const recordHit = async (name) => {
  if (!isAllowedCounter(name)) return null;

  try {
    await connect();
    const counter = await Views.findOneAndUpdate(
      { repo: name },
      { $inc: { hit: 1 } },
      { new: true, upsert: true, useFindAndModify: false }
    );
    return counter.hit;
  } catch (err) {
    // Only the error name: messages can include connection details
    logger.error(`Could not update visit counter: ${err.name}`);
    return null;
  }
};

// Returns the current total without changing it, or null like recordHit
const readHits = async (name) => {
  if (!isAllowedCounter(name)) return null;

  try {
    await connect();
    const counter = await Views.findOne({ repo: name });
    return counter ? counter.hit : 0;
  } catch (err) {
    logger.error(`Could not read visit counter: ${err.name}`);
    return null;
  }
};

module.exports = recordHit;
module.exports.readHits = readHits;
