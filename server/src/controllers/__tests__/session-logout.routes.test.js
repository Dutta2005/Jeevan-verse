import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import { User } from "../../models/user.model.js";
import { Organization } from "../../models/organization.model.js";
import userRouter from "../../routes/user.routes.js";
import organizationRouter from "../../routes/organization.routes.js";

const accountId = "507f1f77bcf86cd799439011";
const secret = "synthetic-refresh-secret";
const cookieOptions = { httpOnly: true, secure: true, sameSite: "none", path: "/" };

function post(router, path, cookies = {}, headers = {}) {
  return new Promise((resolve) => {
    const cleared = [];
    const req = { method: "POST", url: path, protocol: "https", headers, cookies, header: () => undefined };
    const res = {
      status(code) { this.code = code; return this; },
      clearCookie(name, options) { cleared.push({ name, options }); return this; },
      json(body) { resolve({ status: this.code, cleared, body }); },
    };
    router.handle(req, res, (error) => resolve({ status: error?.statusCode || 404, cleared }));
  });
}

beforeEach(() => {
  vi.stubEnv("REFRESH_TOKEN_SECRET", secret);
  vi.stubEnv("REFRESH_TOKEN_EXPIARY", "3600s");
  vi.stubEnv("CORS_ORIGIN", "https://jeevan.example");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.unstubAllEnvs());

describe.each([
  ["individual", userRouter, User],
  ["organization", organizationRouter, Organization],
])("%s logout", (_, router, model) => {
  it("clears both cookies without requiring an access token", async () => {
    const revoke = vi.spyOn(model, "updateOne").mockResolvedValue({ matchedCount: 0 });

    await expect(post(router, "/logout")).resolves.toMatchObject({
      status: 200,
      body: { success: true },
      cleared: [
        { name: "accessToken", options: cookieOptions },
        { name: "refreshToken", options: cookieOptions },
      ],
    });
    expect(revoke).not.toHaveBeenCalled();
  });

  it("atomically removes only the stored token that matches the verified cookie", async () => {
    const refreshToken = jwt.sign({ _id: accountId, tokenVersion: 2 }, secret);
    const revoke = vi.spyOn(model, "updateOne")
      .mockResolvedValueOnce({ matchedCount: 1 })
      .mockResolvedValueOnce({ matchedCount: 0 });

    await expect(post(router, "/logout", { refreshToken }, { origin: "https://jeevan.example" })).resolves.toMatchObject({ status: 200 });
    await expect(post(router, "/logout", { refreshToken })).resolves.toMatchObject({ status: 200 });
    expect(revoke.mock.calls).toEqual(Array.from({ length: 2 }, () => [
      { _id: accountId, refreshToken, $or: [{ tokenVersion: 2 }] },
      { $unset: { refreshToken: 1 } },
    ]));
  });

  it("revokes valid legacy refresh cookies for version-zero accounts", async () => {
    const refreshToken = jwt.sign({ _id: accountId }, secret);
    const revoke = vi.spyOn(model, "updateOne").mockResolvedValue({ matchedCount: 1 });
    await expect(post(router, "/logout", { refreshToken })).resolves.toMatchObject({ status: 200 });
    expect(revoke).toHaveBeenCalledWith(
      { _id: accountId, refreshToken, $or: [{ tokenVersion: 0 }, { tokenVersion: { $exists: false } }] },
      { $unset: { refreshToken: 1 } },
    );
  });

  it("clears invalid cookies without touching account records", async () => {
    const refreshToken = jwt.sign({ _id: accountId, tokenVersion: 2 }, "other-synthetic-secret");
    const revoke = vi.spyOn(model, "updateOne").mockResolvedValue({ matchedCount: 0 });

    await expect(post(router, "/logout", { accessToken: "invalid", refreshToken })).resolves.toMatchObject({
      status: 200,
      cleared: [{ name: "accessToken" }, { name: "refreshToken" }],
    });
    expect(revoke).not.toHaveBeenCalled();
  });

  it.each(["https://untrusted.example", "null"])("rejects logout from the browser origin %s before changing the session", async (origin) => {
    const refreshToken = jwt.sign({ _id: accountId, tokenVersion: 2 }, secret);
    const revoke = vi.spyOn(model, "updateOne").mockResolvedValue({ matchedCount: 1 });
    await expect(post(router, "/logout", { refreshToken }, { origin, host: "api.jeevan.example" })).resolves.toMatchObject({
      status: 403,
      cleared: [],
    });
    expect(revoke).not.toHaveBeenCalled();
  });

  it("allows a same-origin deployment to sign out", async () => {
    await expect(post(router, "/logout", {}, { origin: "https://api.jeevan.example", host: "api.jeevan.example" })).resolves.toMatchObject({ status: 200 });
  });

  it("issues distinct refresh credentials for the same account in the same second", () => {
    vi.spyOn(Date, "now").mockReturnValue(1_800_000_000_000);
    vi.spyOn(console, "log").mockImplementation(() => {});
    const account = new model({ _id: accountId, tokenVersion: 2 });
    const first = account.generateRefreshToken();
    const second = account.generateRefreshToken();
    for (const token of [first, second]) {
      expect(jwt.verify(token, secret)).toMatchObject({ _id: accountId, tokenVersion: 2 });
    }
    expect(first).not.toBe(second);
  });

  it("still requires authentication to change a password", async () => {
    await expect(post(router, "/change-password")).resolves.toMatchObject({ status: 401 });
  });
});
