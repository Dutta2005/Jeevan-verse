import { beforeEach, afterEach, expect, it, vi } from "vitest";
import nodemailer from "nodemailer";
import { sendPasswordResetEmail } from "../email.js";

const message = { to: "recipient@example.test", accountType: "individual", link: "https://example.test/reset-password#token=synthetic" };
let send;
beforeEach(() => {
  for (const key of ["GMAIL_USER", "GMAIL_PASS", "MAILTRAP_USER", "MAILTRAP_PASS", "MAIL_FROM"]) vi.stubEnv(key, "");
  vi.stubEnv("NODE_ENV", "development");
  send = vi.fn().mockResolvedValue({ accepted: [message.to], rejected: [] });
  vi.spyOn(nodemailer, "createTransport").mockReturnValue({ sendMail: send });
});
afterEach(() => vi.unstubAllEnvs());

it("uses configured Gmail in development and defaults to its authenticated sender", async () => {
  vi.stubEnv("GMAIL_USER", "sender@example.test");
  vi.stubEnv("GMAIL_PASS", "synthetic-app-password");
  await sendPasswordResetEmail(message);
  expect(nodemailer.createTransport).toHaveBeenCalledWith(expect.objectContaining({ host: "smtp.gmail.com", port: 465, secure: true }));
  expect(send).toHaveBeenCalledWith(expect.objectContaining({ from: '"Jeevan Verse" <sender@example.test>' }));
});

it("keeps explicitly configured development Mailtrap available", async () => {
  vi.stubEnv("MAILTRAP_USER", "synthetic-user");
  vi.stubEnv("MAILTRAP_PASS", "synthetic-password");
  await sendPasswordResetEmail(message);
  expect(nodemailer.createTransport).toHaveBeenCalledWith(expect.objectContaining({ host: "sandbox.smtp.mailtrap.io" }));
});

it("rejects missing configuration before trying SMTP", async () => {
  await expect(sendPasswordResetEmail(message)).rejects.toThrow("recovery_mail_configuration");
  expect(nodemailer.createTransport).not.toHaveBeenCalled();
});

it("does not treat SMTP recipient rejection as delivered", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("GMAIL_USER", "sender@example.test");
  vi.stubEnv("GMAIL_PASS", "synthetic-password");
  send.mockResolvedValue({ accepted: [], rejected: [message.to] });
  await expect(sendPasswordResetEmail(message)).rejects.toThrow("recovery_mail_rejected");
});
