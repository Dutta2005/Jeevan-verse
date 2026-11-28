import { describe, expect, it, vi } from "vitest";
import { RecoveryThrottle } from "../../models/recoveryThrottle.model.js";
import { User } from "../../models/user.model.js";
import { Organization } from "../../models/organization.model.js";
import userRouter from "../../routes/user.routes.js";
import organizationRouter from "../../routes/organization.routes.js";

vi.mock("../../models/recoveryThrottle.model.js", () => ({ RecoveryThrottle: {
  updateOne: vi.fn().mockResolvedValue({}), findOneAndUpdate: vi.fn().mockResolvedValue({ count: 1 }),
} }));

export function invoke(router, path, body, ip = "127.0.0.1") {
  const handler = router.stack.find((layer) => layer.route?.path === path)?.route.stack[0].handle;
  if (!handler) return Promise.resolve({ status: 404 });
  return new Promise((resolve) => {
    const response = { status(code) { this.code = code; return this; }, clearCookie() { return this; }, json(data) { resolve({ status: this.code, data }); } };
    handler({ body, ip }, response, (error) => resolve({ status: error?.statusCode || 500, error }));
  });
}

describe.each([["individual", userRouter, User], ["organization", organizationRouter, Organization]])("%s recovery routes", (_, router, model) => {
  it("returns safe machine-readable invalid-link errors", async () => {
    const result = await invoke(router, "/reset-password", { token: "bad" });
    expect(result.data).toMatchObject({ statusCode: 400, success: false, message: expect.stringContaining("invalid") });
  });
  it("sanitizes database errors instead of returning internal details", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    RecoveryThrottle.updateOne.mockRejectedValueOnce(new Error("synthetic sensitive database details"));
    const result = await invoke(router, "/forgot-password", { email: "member@example.com" });
    expect(result).toMatchObject({ status: 503, data: { success: false } });
    expect(JSON.stringify(result)).not.toContain("sensitive database details");
  });
  it("returns the same public confirmation for an unknown account", async () => {
    vi.stubEnv("FRONTEND_URL", "https://jeevan.example");
    vi.stubEnv("GMAIL_USER", "synthetic@example.test");
    vi.stubEnv("GMAIL_PASS", "synthetic-password");
    vi.spyOn(model, "findOneAndUpdate").mockReturnValue({ select: vi.fn().mockResolvedValue(null) });
    const result = await invoke(router, "/forgot-password", { email: "unknown@example.com" });
    expect(result).toMatchObject({ status: 200, data: { success: true, data: {} } });
    expect(result.data.message).toContain("If an account exists");
  });
  it("rejects malformed reset credentials without authenticating", async () => {
    expect((await invoke(router, "/reset-password", { token: "bad", newPassword: "Password1", confirmPassword: "Password1" })).status).toBe(400);
  });
  it("rejects non-string email input before lookup", async () => {
    expect((await invoke(router, "/forgot-password", { email: { $ne: null } })).status).toBe(400);
  });
});
