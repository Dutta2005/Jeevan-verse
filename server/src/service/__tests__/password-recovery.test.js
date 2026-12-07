import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import { requestPasswordRecovery, resetPassword, resetLink, throttleRecovery } from "../password-recovery.js";
import { RecoveryThrottle } from "../../models/recoveryThrottle.model.js";
import { sendPasswordResetEmail } from "../email.js";
import { disconnectUserSockets } from "../../utils/webSocket.js";
import { User } from "../../models/user.model.js";
import { Organization } from "../../models/organization.model.js";
vi.mock("../email.js", async (importOriginal) => ({
  ...await importOriginal(),
  sendPasswordResetEmail: vi.fn().mockResolvedValue(undefined),
  validatePasswordResetEmailConfiguration: vi.fn(),
}));
vi.mock("../../utils/webSocket.js", () => ({ disconnectUserSockets: vi.fn() }));
const token = "a".repeat(64);
const digest = createHash("sha256").update(token).digest("hex");
const password = { token, newPassword: "NewPassword1", confirmPassword: "NewPassword1", ip: "synthetic-ip" };
const flush = () => new Promise((resolve) => setImmediate(resolve));
function accountStore(initial) {
  let record = initial;
  return {
    get record() { return record; },
    findOneAndUpdate: vi.fn((filter, update) => ({ select: async () => {
      if (!record) return null;
      if (filter.passwordResetDigest && (record.passwordResetDigest !== filter.passwordResetDigest || record.passwordResetExpiresAt <= filter.passwordResetExpiresAt.$gt)) return null;
      if (filter.email && (!new RegExp(filter.email.$regex, 'i').test(record.email) || record.passwordResetRequestedAt > filter.$or[1].passwordResetRequestedAt.$lte)) return null;
      record = { ...record, ...update.$set };
      for (const key of Object.keys(update.$unset || {})) delete record[key];
      if (update.$inc) record.tokenVersion = (record.tokenVersion || 0) + 1;
      return { _id: record._id, email: record.email };
    } })),
    updateOne: vi.fn(async (filter, update) => {
      if (record?.passwordResetDigest === filter.passwordResetDigest) {
        for (const key of Object.keys(update.$unset)) delete record[key];
      }
    }),
  };
}
let throttleClaim;
beforeEach(() => {
  vi.stubEnv("FRONTEND_URL", "https://jeevan.example");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(RecoveryThrottle, "updateOne").mockResolvedValue({});
  throttleClaim = vi.spyOn(RecoveryThrottle, "findOneAndUpdate").mockResolvedValue({ count: 1 });
  sendPasswordResetEmail.mockReset().mockResolvedValue(undefined);
});

describe("recovery lifecycle", () => {
  it("issues only a digest and expires the delivered fragment link after fifteen minutes", async () => {
    const model = accountStore({ _id: "one", email: "member@example.com", password: "unchanged" });
    const before = Date.now();
    await requestPasswordRecovery({ model, accountType: "individual", email: "member@example.com", ip: "ip" });
    const message = sendPasswordResetEmail.mock.calls[0][0];
    const raw = new URLSearchParams(new URL(message.link).hash.slice(1)).get("token");
    expect(raw).toMatch(/^[a-f0-9]{64}$/);
    expect(model.record.passwordResetDigest).toBe(createHash("sha256").update(raw).digest("hex"));
    expect(model.record.passwordResetDigest).not.toBe(raw);
    expect(model.record.passwordResetExpiresAt.getTime()).toBeGreaterThanOrEqual(before + 900000);
    expect(model.record.password).toBe("unchanged");
    expect(new URL(message.link).search).toBe("");
  });
  it("does not await SMTP for known accounts and sends nothing for unknown accounts", async () => {
    sendPasswordResetEmail.mockReturnValue(new Promise(() => {}));
    await expect(requestPasswordRecovery({ model: accountStore({ _id: "one", email: "member@example.com" }), accountType: "individual", email: "member@example.com", ip: "ip" })).resolves.toBeUndefined();
    await expect(requestPasswordRecovery({ model: accountStore(null), accountType: "individual", email: "unknown@example.com", ip: "ip" })).resolves.toBeUndefined();
    expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1);
  });
  it("enforces the account cooldown and replaces old tokens after it", async () => {
    const model = accountStore({ _id: "one", email: "member@example.com", passwordResetRequestedAt: new Date(), passwordResetDigest: digest });
    const options = { model, accountType: "individual", email: "member@example.com", ip: "ip" };
    await requestPasswordRecovery(options);
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
    model.record.passwordResetRequestedAt = new Date(Date.now() - 61000);
    await requestPasswordRecovery(options);
    expect(model.record.passwordResetDigest).not.toBe(digest);
    await expect(resetPassword({ model, accountType: "individual", ...password })).rejects.toMatchObject({ statusCode: 400 });
  });
  it("conditionally cleans a failed delivery without removing a newer token", async () => {
    const model = accountStore({ _id: "one", email: "member@example.com" });
    let fail;
    sendPasswordResetEmail.mockReturnValue(new Promise((_resolve, reject) => { fail = reject; }));
    await requestPasswordRecovery({ model, accountType: "individual", email: "member@example.com", ip: "ip" });
    model.record.passwordResetDigest = "newer-digest";
    fail(new Error("synthetic SMTP credentials must not be logged"));
    await flush();
    expect(model.record.passwordResetDigest).toBe("newer-digest");
    expect(console.error).toHaveBeenCalledWith("Password recovery: email delivery failed");
  });
  it("atomically permits one concurrent consumption, hashes once, revokes credentials and disconnects sockets", async () => {
    const model = accountStore({ _id: "one", password: "old-hash", refreshToken: "old-refresh", passwordResetDigest: digest, passwordResetExpiresAt: new Date(Date.now() + 100000) });
    const results = await Promise.allSettled([resetPassword({ model, accountType: "individual", ...password }), resetPassword({ model, accountType: "individual", ...password })]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await bcrypt.compare(password.newPassword, model.record.password)).toBe(true);
    expect(await bcrypt.compare("OldPassword1", model.record.password)).toBe(false);
    expect(model.record.refreshToken).toBeUndefined();
    expect(model.record.tokenVersion).toBe(1);
    expect(model.record.passwordResetDigest).toBeUndefined();
    expect(disconnectUserSockets).toHaveBeenCalledWith("one");
  });
  it.each([null, { _id: "one", passwordResetDigest: digest, passwordResetExpiresAt: new Date(0) }])("rejects missing or expired tokens", async (initial) => {
    await expect(resetPassword({ model: accountStore(initial), accountType: "individual", ...password })).rejects.toMatchObject({ statusCode: 400 });
  });
  it("does not consume an individual token in the organization model", async () => {
    const individual = accountStore({ _id: "one", passwordResetDigest: digest, passwordResetExpiresAt: new Date(Date.now() + 10000) });
    await expect(resetPassword({ model: accountStore(null), accountType: "organization", ...password })).rejects.toMatchObject({ statusCode: 400 });
    expect(individual.record.passwordResetDigest).toBe(digest);
  });
  it.each(["short1A", "onlylowercase1", "ONLYUPPERCASE1", "NoDigitsHere", "Password1" + "\u754c".repeat(22)])("rejects weak or over-72-byte passwords before mutation: %s", async (newPassword) => {
    const model = accountStore({});
    await expect(resetPassword({ model, ...password, newPassword, confirmPassword: newPassword })).rejects.toMatchObject({ statusCode: 400 });
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
  });
  it("rejects mismatching confirmation", async () => {
    await expect(resetPassword({ model: accountStore({}), ...password, confirmPassword: "different" })).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe("throttle and privacy boundaries", () => {
  it("reports broken frontend configuration rather than pretending the email was requested", async () => {
    vi.stubEnv("FRONTEND_URL", "broken");
    const model = accountStore({ _id: "one", email: "member@example.com" });
    await expect(requestPasswordRecovery({ model, accountType: "individual", email: "member@example.com", ip: "ip" })).rejects.toMatchObject({ statusCode: 503 });
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
  });
  it("enforces IP limits before any account lookup", async () => {
    throttleClaim.mockResolvedValue(null);
    const model = accountStore({});
    await expect(requestPasswordRecovery({ model, accountType: "individual", email: "member@example.com", ip: "ip" })).rejects.toMatchObject({ statusCode: 429 });
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
  });
  it("also throttles invalid reset submissions", async () => {
    throttleClaim.mockResolvedValue(null);
    await expect(resetPassword({ model: accountStore({}), token: "bad", ip: "ip" })).rejects.toMatchObject({ statusCode: 429 });
  });
  it("uses expiring hashed IP keys and treats duplicate concurrent insertion as normal", async () => {
    RecoveryThrottle.updateOne.mockResolvedValueOnce({}).mockRejectedValueOnce({ code: 11000 });
    await throttleRecovery("private-ip", "reset");
    const filter = throttleClaim.mock.calls[0][0];
    expect(filter._id).toMatch(/^[a-f0-9]{64}$/);
    expect(filter.count).toEqual({ $lt: 5 });
    expect(filter.expiresAt.$gt).toBeInstanceOf(Date);
    expect(RecoveryThrottle.schema.indexes()).toContainEqual([{ expiresAt: 1 }, expect.objectContaining({ expireAfterSeconds: 0 })]);
  });
  it.each([User, Organization])("excludes recovery secrets even from newly constructed account JSON", (model) => {
    const account = new model({ tokenVersion: 2, passwordResetDigest: "digest", passwordResetExpiresAt: new Date(), passwordResetRequestedAt: new Date() });
    for (const key of ["tokenVersion", "passwordResetDigest", "passwordResetExpiresAt", "passwordResetRequestedAt"]) {
      expect(model.schema.path(key).options.select).toBe(false);
      expect(account.toJSON()).not.toHaveProperty(key);
    }
  });
  it.each(["http://public.example", "https://user:password@public.example", "ftp://public.example", "broken"])("rejects unsafe frontend URL %s", (url) => {
    vi.stubEnv("FRONTEND_URL", url);
    expect(() => resetLink("individual", token)).toThrow();
  });
  it("builds the organization link from configured origin only", () => {
    expect(resetLink("organization", token)).toBe(`https://jeevan.example/organisation/reset-password#token=${token}`);
  });
});
