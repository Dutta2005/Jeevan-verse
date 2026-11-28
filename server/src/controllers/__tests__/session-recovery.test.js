import { beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import { loginUser, refreshAccessToken as refreshUser } from "../user.controller.js";
import { loginOrganization, refreshAccessToken as refreshOrganization } from "../organization.controller.js";
import { User } from "../../models/user.model.js";
import { Organization } from "../../models/organization.model.js";
function invoke(handler, body, cookies = {}) {
  return new Promise((resolve) => {
    const res = { status(code) { this.code = code; return this; }, cookie() { return this; }, json(data) { resolve({ status: this.code, data }); } };
    handler({ body, cookies }, res, (error) => resolve({ status: error.statusCode, error }));
  });
}
describe.each([["individual", User, loginUser, refreshUser], ["organization", Organization, loginOrganization, refreshOrganization]])("%s session recovery boundaries", (_type, model, login, refresh) => {
  let account;
  let update;
  beforeEach(() => {
    account = { _id: "synthetic", tokenVersion: 1, refreshToken: "stored", isPasswordMatched: vi.fn().mockResolvedValue(true), generateAccessToken: vi.fn().mockReturnValue("access"), generateRefreshToken: vi.fn().mockReturnValue("refresh") };
    vi.spyOn(model, "findOne").mockReturnValue({ select: vi.fn().mockResolvedValue(account) });
    vi.spyOn(model, "findById").mockReturnValue({ select: vi.fn().mockResolvedValue(account) });
    update = vi.spyOn(model, "findOneAndUpdate").mockResolvedValue(account);
    vi.spyOn(jwt, "verify").mockReturnValue({ _id: "synthetic", tokenVersion: 1 });
  });
  it("rejects legacy refresh tokens even if a stored token remains", async () => {
    jwt.verify.mockReturnValue({ _id: "synthetic" });
    expect((await invoke(refresh, {}, { refreshToken: "stored" })).status).toBe(401);
    expect(update).not.toHaveBeenCalled();
  });
  it("binds rotation to the verified version and incoming refresh token", async () => {
    expect((await invoke(refresh, {}, { refreshToken: "stored" })).status).toBe(200);
    expect(update.mock.calls[0][0]).toMatchObject({ _id: "synthetic", refreshToken: "stored", $or: [{ tokenVersion: 1 }] });
  });
  it("rejects rotation when recovery won the conditional database update", async () => {
    update.mockResolvedValue(null);
    expect((await invoke(refresh, {}, { refreshToken: "stored" })).status).toBe(401);
  });
  it("rejects login when recovery occurs after password verification", async () => {
    update.mockResolvedValue(null);
    expect((await invoke(login, { email: "synthetic@example.com", password: "OldPassword1" })).status).toBe(401);
    expect(update.mock.calls[0][0]).toMatchObject({ $or: [{ tokenVersion: 1 }] });
  });
  it("preserves legacy version-zero credential issuance until recovery", async () => {
    delete account.tokenVersion;
    expect((await invoke(login, { email: "synthetic@example.com", password: "Password1" })).status).toBe(200);
    expect(update.mock.calls[0][0].$or).toEqual([{ tokenVersion: 0 }, { tokenVersion: { $exists: false } }]);
  });
});
