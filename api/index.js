require("dotenv").config();
const {
  renderError,
  parseBoolean,
  parseArray,
  clampValue,
  CONSTANTS,
} = require("../src/utils");
const fetchStats = require("../src/fetchStats");
const renderStatsCard = require("../src/renderStatsCard");
const recordHit = require("../src/views");

module.exports = async (req, res) => {
  const {
    username,
    hide,
    hide_title,
    hide_border,
    hide_rank,
    show_icons,
    line_height,
    title_color,
    icon_color,
    text_color,
    bg_color,
    theme,
    cache_seconds,
    namerepo
  } = req.query;
  let stats;

  res.setHeader("Content-Type", "image/svg+xml");

  try {
    stats = await fetchStats(username);
  } catch (err) {
    return res.send(renderError(err.message));
  }
  stats.hits = await recordHit(namerepo);

  const cacheSeconds = clampValue(
    parseInt(cache_seconds || CONSTANTS.THIRTY_MINUTES, 10),
    CONSTANTS.THIRTY_MINUTES,
    CONSTANTS.ONE_DAY
  );

  // A cached card is not a counted visit, so counted cards skip the cache
  // unless the caller asks for one
  const isCounted = stats.hits !== null && !cache_seconds;
  res.setHeader(
    "Cache-Control",
    isCounted
      ? "no-cache, no-store, must-revalidate"
      : `public, max-age=${cacheSeconds}`
  );

  res.send(
    renderStatsCard(stats, {
      hide: parseArray(hide),
      show_icons: parseBoolean(show_icons),
      hide_title: parseBoolean(hide_title),
      hide_border: parseBoolean(hide_border),
      hide_rank: parseBoolean(hide_rank),
      line_height,
      title_color,
      icon_color,
      text_color,
      bg_color,
      theme,
    })
  );
};
