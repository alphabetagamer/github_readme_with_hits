/**
 * @jest-environment node
 */
jest.mock("mongoose", () => {
  const model = { findOneAndUpdate: jest.fn() };
  return {
    Schema: jest.fn(),
    model: jest.fn(() => model),
    connect: jest.fn(),
    connection: { readyState: 0 },
    testModel: model,
  };
});

const mongoose = require("mongoose");
const recordHit = require("../src/views");
const { findOneAndUpdate } = mongoose.testModel;

beforeEach(() => {
  delete process.env.ALLOWED_COUNTERS;
  mongoose.connection.readyState = 0;
  mongoose.connect.mockResolvedValue();
  findOneAndUpdate.mockResolvedValue({ repo: "alphabetahome", hit: 8 });
});

describe("Visit counter", () => {
  it("should not touch the database when loaded", () => {
    jest.isolateModules(() => require("../src/views"));
    expect(mongoose.connect).not.toHaveBeenCalled();
  });

  it("should increment atomically and return the new total", async () => {
    expect(await recordHit("alphabetahome")).toBe(8);
    expect(findOneAndUpdate).toHaveBeenCalledTimes(1);
    expect(findOneAndUpdate.mock.calls[0].slice(0, 2)).toEqual([
      { repo: "alphabetahome" },
      { $inc: { hit: 1 } },
    ]);
  });

  it("should keep credentials out of the connection URI", async () => {
    process.env.mongo_user = "some-user";
    process.env.mongo_password = "some-secret";
    await recordHit("alphabetahome");
    const [uri, options] = mongoose.connect.mock.calls[0];
    expect(uri).not.toMatch(/some-user|some-secret|@/);
    expect(options).toMatchObject({ user: "some-user", pass: "some-secret" });
  });

  it("should reuse an open connection", async () => {
    mongoose.connection.readyState = 1;
    await recordHit("alphabetahome");
    expect(mongoose.connect).not.toHaveBeenCalled();
  });

  it("should ignore missing, unknown and repeated counter names", async () => {
    expect(await recordHit(undefined)).toBeNull();
    expect(await recordHit("someone-else")).toBeNull();
    expect(await recordHit(["alphabetahome", "x"])).toBeNull();
    expect(findOneAndUpdate).not.toHaveBeenCalled();
  });

  it("should read allowed counters from the environment", async () => {
    process.env.ALLOWED_COUNTERS = "one, two";
    expect(await recordHit("two")).toBe(8);
    expect(await recordHit("alphabetahome")).toBeNull();
  });

  it("should return null when the database is down, then recover", async () => {
    mongoose.connect.mockRejectedValueOnce(new Error("down"));
    expect(await recordHit("alphabetahome")).toBeNull();
    expect(await recordHit("alphabetahome")).toBe(8);
  });
});
