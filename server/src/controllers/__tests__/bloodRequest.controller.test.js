import { describe, expect, it, vi } from "vitest";
import nodemailer from "nodemailer";
import {
  createBloodRequest,
  getAllBloodRequests,
} from "../bloodRequest.controller.js";
import { BloodRequest } from "../../models/bloodRequest.model.js";
import { Notification } from "../../models/notification.model.js";
import { User } from "../../models/user.model.js";
import * as webSocket from "../../utils/webSocket.js";

function invoke(handler, request) {
  return new Promise((resolve, reject) => {
    const response = {
      status(statusCode) {
        return { json: (body) => resolve({ statusCode, body }) };
      },
    };

    handler(request, response, reject);
  });
}

function listBloodRequests(query) {
  return invoke(getAllBloodRequests, { query });
}

describe("createBloodRequest", () => {
  it.each(["accepted", "connection timeout"])(
    "counts the saved in-app notification when SMTP reports %s",
    async (delivery) => {
      const requestId = "request-id";
      const recipient = { _id: "recipient-id", email: "recipient@example.test" };
      vi.spyOn(BloodRequest, "create").mockResolvedValue({ _id: requestId });
      vi.spyOn(User, "find").mockResolvedValue([recipient]);
      const saveNotification = vi
        .spyOn(Notification, "create")
        .mockImplementation(async (record) => ({ ...record, _id: "notification-id" }));
      const emit = vi.fn();
      const to = vi.fn().mockReturnValue({ emit });
      vi.spyOn(webSocket, "getIO").mockReturnValue({ to });
      vi.spyOn(console, "log").mockImplementation(() => {});
      vi.spyOn(console, "error").mockImplementation(() => {});
      const sendMail = vi.fn();
      if (delivery === "accepted") {
        sendMail.mockResolvedValue({ messageId: "email-id", accepted: [recipient.email] });
      } else {
        sendMail.mockRejectedValue(Object.assign(new Error("Connection timeout"), { code: "ETIMEDOUT" }));
      }
      vi.spyOn(nodemailer, "createTransport").mockReturnValue({ sendMail });

      const response = await invoke(createBloodRequest, {
        user: { _id: "requester-id" },
        body: {
          bloodGroup: "O+",
          urgency: "high",
          status: "pending",
          contactDetails: { phone: "0000000000" },
          address: { city: "Example City" },
        },
      });

      expect(saveNotification).toHaveBeenCalledWith(expect.objectContaining({
        userId: recipient._id,
        data: { bloodRequestId: requestId },
      }));
      expect(to).toHaveBeenCalledWith(recipient._id);
      expect(emit).toHaveBeenCalledWith("bloodRequest");
      expect(sendMail).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
        to: recipient.email,
      }));
      expect(response).toMatchObject({
        statusCode: 201,
        body: { data: { notificationsSent: 1 } },
      });
    }
  );
});

describe("getAllBloodRequests", () => {
  it.each([
    [{ bloodGroup: "invalid" }, "Invalid blood group"],
    [{ status: "invalid" }, "Invalid request status"],
  ])(
    "rejects unsupported filters before querying MongoDB",
    async (query, message) => {
      const countDocuments = vi
        .spyOn(BloodRequest, "countDocuments")
        .mockResolvedValue(0);
      const find = vi.spyOn(BloodRequest, "find").mockImplementation(() => {
        throw new Error("Invalid filters must never reach the database");
      });

      await expect(listBloodRequests(query)).resolves.toEqual({
        statusCode: 400,
        body: { statusCode: 400, success: false, message },
      });
      expect(countDocuments).not.toHaveBeenCalled();
      expect(find).not.toHaveBeenCalled();
    }
  );

  it("uses the same filters for the count and the newest-first page", async () => {
    const requests = [{ bloodGroup: "O+", status: "pending" }];
    const databaseQuery = BloodRequest.find({
      bloodGroup: "O+",
      status: "pending",
    });
    vi.spyOn(databaseQuery, "exec").mockResolvedValue(requests);
    const countDocuments = vi
      .spyOn(BloodRequest, "countDocuments")
      .mockResolvedValue(5);
    const find = vi.spyOn(BloodRequest, "find").mockReturnValue(databaseQuery);

    await expect(
      listBloodRequests({
        bloodGroup: "O+",
        status: "pending",
        page: "3",
        limit: "2",
      })
    ).resolves.toMatchObject({
      statusCode: 200,
      body: {
        success: true,
        data: {
          bloodRequests: requests,
          currentPage: 3,
          totalPages: 3,
          totalRequests: 5,
          hasNext: false,
          hasPrev: true,
        },
      },
    });
    expect(countDocuments).toHaveBeenCalledWith({
      bloodGroup: "O+",
      status: "pending",
    });
    expect(find).toHaveBeenCalledWith({ bloodGroup: "O+", status: "pending" });
    expect(databaseQuery.getOptions()).toMatchObject({
      sort: { createdAt: -1 },
      skip: 4,
      limit: 2,
    });
  });
});
