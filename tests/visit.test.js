/**
 * @jest-environment node
 */
jest.mock("../src/views", () =>
  Object.assign(jest.fn(), { readHits: jest.fn() })
);
const recordHit = require("../src/views");
const visit = require("../api/visit");

const call = async (method, origin) => {
  const res = { statusCode: 200, setHeader: jest.fn(), end: jest.fn() };
  await visit({ method, headers: { origin }, query: { name: "lokin-dev" } }, res);
  return { status: res.statusCode, body: JSON.parse(res.end.mock.calls[0][0]) };
};

beforeEach(() => {
  recordHit.mockResolvedValue(8);
  recordHit.readHits.mockResolvedValue(7);
});

describe("Test /api/visit", () => {
  it("should add a visit on POST from the website", async () => {
    expect(await call("POST", "https://lokin.dev")).toEqual({ status: 200, body: { visits: 8 } });
    expect(recordHit).toHaveBeenCalledWith("lokin-dev");
  });

  it("should only read on GET", async () => {
    expect(await call("GET")).toEqual({ status: 200, body: { visits: 7 } });
    expect(recordHit).not.toHaveBeenCalled();
  });

  it("should reject visits from other websites and other methods", async () => {
    expect((await call("POST", "https://example.com")).status).toBe(403);
    expect((await call("DELETE", "https://lokin.dev")).status).toBe(405);
    expect(recordHit).not.toHaveBeenCalled();
  });

  it("should report an unavailable database", async () => {
    recordHit.readHits.mockResolvedValue(null);
    expect((await call("GET")).status).toBe(503);
  });
});
