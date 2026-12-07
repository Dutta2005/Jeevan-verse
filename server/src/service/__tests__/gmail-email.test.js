import { afterEach, beforeEach, expect, it, vi } from "vitest";
import nodemailer from "nodemailer";
import { sendBloodRequestEmail, sendPasswordResetEmail } from "../email.js";

const to = "recipient@example.test";
const sender = "sender@example.test";
const reset = { to, accountType: "individual", link: "https://jeevan.example/reset-password#token=synthetic" };
const bloodRequest = { to, bloodGroup: "O+", city: "Example City", requestId: "synthetic-request" };
const tokenUrl = "https://oauth2.googleapis.com/token";
const sendUrl = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";
const createTransport = nodemailer.createTransport.bind(nodemailer);
let request;

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("EMAIL_TRANSPORT", "gmail-api");
  vi.stubEnv("GMAIL_USER", sender);
  vi.stubEnv("GMAIL_PASS", "");
  vi.stubEnv("GMAIL_CLIENT_ID", "synthetic-client-id");
  vi.stubEnv("GMAIL_CLIENT_SECRET", "synthetic-client-secret");
  vi.stubEnv("GMAIL_REFRESH_TOKEN", "synthetic-refresh-token");
  vi.stubEnv("MAIL_FROM", "");
  vi.stubEnv("FRONTEND_URL", "https://jeevan.example");
  request = vi.fn()
    .mockResolvedValueOnce(Response.json({ access_token: "synthetic-access-token" }))
    .mockResolvedValueOnce(Response.json({ id: "synthetic-message" }));
  vi.stubGlobal("fetch", request);
  vi.spyOn(nodemailer, "createTransport").mockImplementation((options) => {
    if (options.streamTransport) return createTransport(options);
    return { sendMail: async () => { throw new Error("Unexpected SMTP transport"); } };
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function sentMime() {
  expect(request).toHaveBeenCalledTimes(2);
  const [[authUrl, auth], [emailUrl, email]] = request.mock.calls;
  expect(authUrl).toBe(tokenUrl);
  expect(auth.method).toBe("POST");
  expect(Object.fromEntries(new URLSearchParams(auth.body))).toEqual({
    client_id: "synthetic-client-id",
    client_secret: "synthetic-client-secret",
    refresh_token: "synthetic-refresh-token",
    grant_type: "refresh_token",
  });
  expect(emailUrl).toBe(sendUrl);
  expect(email.method).toBe("POST");
  expect(email.headers.Authorization).toBe("Bearer synthetic-access-token");
  const { raw } = JSON.parse(email.body);
  expect(raw).toMatch(/^[A-Za-z0-9_-]+$/);
  const mime = Buffer.from(raw, "base64url").toString("utf8");
  expect(mime).toContain(`To: ${to}\r\n`);
  expect(mime).toContain(`<${sender}>\r\n`);
  return mime;
}

it("delivers the password reset link through the Gmail HTTPS API", async () => {
  await expect(sendPasswordResetEmail(reset)).resolves.toBeUndefined();
  const mime = sentMime();
  expect(mime).toContain("Subject: Reset your Jeevan Verse password");
  expect(mime.replace(/=\r\n/g, "").replace(/=3D/g, "=")).toContain(reset.link);
});

it("delivers the Blood Bridge alert through the Gmail HTTPS API", async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  await expect(sendBloodRequestEmail(bloodRequest)).resolves.toBe(true);
  const mime = sentMime();
  expect(mime).toContain("Subject: Urgent: Blood Request for O+ in Example City");
  expect(mime.replace(/=\r\n/g, "")).toContain("https://jeevan.example/bloodbridge/request/synthetic-request");
});

it("renders the requester-provided city as text in the alert email", async () => {
  await expect(sendBloodRequestEmail({
    ...bloodRequest,
    city: "<b>Example & Town</b>",
  })).resolves.toBe(true);
  const html = sentMime().split("\r\n\r\n").slice(1).join("\r\n\r\n").replace(/=\r\n/g, "");
  expect(html).toContain("Required in &lt;b&gt;Example &amp; Town&lt;/b&gt;");
});

it("rejects incomplete Gmail API configuration even when SMTP credentials are available", async () => {
  vi.stubEnv("GMAIL_REFRESH_TOKEN", "");
  vi.stubEnv("GMAIL_PASS", "synthetic-smtp-password");
  await expect(sendPasswordResetEmail(reset)).rejects.toThrow("recovery_mail_configuration");
  expect(request).not.toHaveBeenCalled();
});

it("classifies OAuth failures without returning provider details", async () => {
  request.mockReset().mockResolvedValue(Response.json({ error: "synthetic private details" }, { status: 400 }));
  const result = sendPasswordResetEmail(reset);
  await expect(result).rejects.toMatchObject({ code: "EAUTH" });
  await expect(result).rejects.not.toThrow("synthetic private details");
  expect(request).toHaveBeenCalledTimes(1);
});

it("returns a failed Blood Bridge delivery without logging provider details", async () => {
  request.mockReset()
    .mockResolvedValueOnce(Response.json({ access_token: "synthetic-access-token" }))
    .mockResolvedValueOnce(Response.json({ error: "synthetic private details" }, { status: 503 }));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  await expect(sendBloodRequestEmail(bloodRequest)).resolves.toBe(false);
  expect(log).toHaveBeenCalledWith("Blood Bridge: email delivery failed", "provider_failure");
  expect(request).toHaveBeenCalledTimes(2);
});
