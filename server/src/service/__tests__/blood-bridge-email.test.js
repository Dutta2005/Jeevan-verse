import { expect, it, vi } from "vitest";
import nodemailer from "nodemailer";
import { sendBloodRequestEmail } from "../email.js";

it("sets explicit timeouts for the SMTP connection, greeting, and socket", async () => {
  const transport = vi.spyOn(nodemailer, "createTransport").mockReturnValue({
    sendMail: vi.fn().mockRejectedValue(Object.assign(new Error("Connection timeout"), { code: "ETIMEDOUT" })),
  });
  vi.spyOn(console, "error").mockImplementation(() => {});

  await expect(sendBloodRequestEmail({
    to: "recipient@example.test",
    bloodGroup: "O+",
    city: "Example City",
    requestId: "request-id",
  })).resolves.toBe(false);

  expect(transport).toHaveBeenCalledWith(expect.objectContaining({
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  }));
});
