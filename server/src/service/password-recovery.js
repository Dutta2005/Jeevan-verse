import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { RecoveryThrottle } from "../models/recoveryThrottle.model.js";
import { ApiError } from "../utils/apiError.js";
import { sendPasswordResetEmail, validatePasswordResetEmailConfiguration } from "./email.js";
import { disconnectUserSockets } from "../utils/webSocket.js";

export const recoveryConfirmation = "If an account exists with that email address, you will receive a password reset link.";
const digest = (value) => createHash("sha256").update(value).digest("hex");
const invalidLink = () => new ApiError(400, "This reset link is invalid or has expired. Request a new link.");

// Express req.ip respects only the application's configured trust proxy policy.
// _id provides a unique atomic throttle key. TTL cleanup is not relied on for correctness.
export async function throttleRecovery(ip, operation) {
    const now = new Date();
    const _id = digest(`${operation}:${ip || "unknown"}`);
    const expiresAt = new Date(now.getTime() + 15 * 60_000);
    await RecoveryThrottle.updateOne({ _id, expiresAt: { $lte: now } }, { $set: { count: 0, expiresAt } });
    try {
        await RecoveryThrottle.updateOne({ _id }, { $setOnInsert: { count: 0, expiresAt } }, { upsert: true });
    } catch (error) {
        if (error.code !== 11000) throw error;
    }
    const claimed = await RecoveryThrottle.findOneAndUpdate(
        { _id, count: { $lt: 5 }, expiresAt: { $gt: now } },
        { $inc: { count: 1 } }, { new: true },
    );
    if (!claimed) throw new ApiError(429, "Too many recovery attempts. Please try again later.");
}

export function resetLink(accountType, token) {
    let base;
    try { base = new URL(process.env.FRONTEND_URL); } catch { throw new Error("recovery_configuration"); }
    const local = process.env.NODE_ENV !== "production" && ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
    if (base.username || base.password || (base.protocol !== "https:" && !(local && base.protocol === "http:"))) {
        throw new Error("recovery_configuration");
    }
    const path = accountType === "organization" ? "/organisation/reset-password" : "/reset-password";
    const url = new URL(path, base.origin);
    url.hash = `token=${token}`;
    return url.href;
}

export async function requestPasswordRecovery({ model, accountType, email, ip }) {
    if (typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        throw new ApiError(400, "Enter a valid email address.");
    }
    await throttleRecovery(ip, "request");
    const now = new Date();
    const token = randomBytes(32).toString("hex");
    // Validate configuration even for unknown accounts, keeping the API outcome generic.
    let link;
    try {
        link = resetLink(accountType, token);
        validatePasswordResetEmailConfiguration();
    } catch {
        console.error("Password recovery: configuration unavailable");
        throw new ApiError(503, "Password recovery email is not configured. Please contact support.");
    }
    const escaped = email.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const account = await model.findOneAndUpdate({
        email: { $regex: `^${escaped}$`, $options: "i" },
        $or: [{ passwordResetRequestedAt: { $exists: false } }, { passwordResetRequestedAt: { $lte: new Date(now.getTime() - 60_000) } }],
    }, { $set: {
        passwordResetDigest: digest(token),
        passwordResetExpiresAt: new Date(now.getTime() + 15 * 60_000),
        passwordResetRequestedAt: now,
    } }, { new: true }).select("_id email");
    if (!account) return;
    // Delivery must not expose account existence through SMTP response latency.
    // This server is long-lived; a process restart may require requesting another link.
    void Promise.resolve().then(() => sendPasswordResetEmail({ to: account.email, accountType, link }))
        .catch(async (error) => {
            console.error("Password recovery: email delivery failed");
            // Allowlisted categories help diagnose delivery without exposing SMTP
            // responses, credentials, recipient addresses, or reset links.
            const category = error?.code === "EAUTH" ? "authentication" :
                ["ETIMEDOUT", "ESOCKET", "ECONNECTION", "EDNS"].includes(error?.code) ? "connection" :
                error?.message === "recovery_mail_rejected" ? "recipient_rejected" : "provider_failure";
            console.error("Password recovery delivery category:", category);
            await model.updateOne({ _id: account._id, passwordResetDigest: digest(token) }, {
                $unset: { passwordResetDigest: 1, passwordResetExpiresAt: 1 },
            });
        }).catch(() => console.error("Password recovery: cleanup unavailable"));
}

export async function resetPassword({ model, accountType, token, newPassword, confirmPassword, ip }) {
    await throttleRecovery(ip, "reset");
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) throw invalidLink();
    if (typeof newPassword !== "string" || newPassword.length < 8 || Buffer.byteLength(newPassword, "utf8") > 72 ||
        !/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/[0-9]/.test(newPassword) || newPassword !== confirmPassword) {
        throw new ApiError(400, "Passwords must match and contain at least eight characters, uppercase, lowercase, and a number (maximum 72 bytes).");
    }
    const password = await bcrypt.hash(newPassword, 10);
    const account = await model.findOneAndUpdate({
        passwordResetDigest: digest(token), passwordResetExpiresAt: { $gt: new Date() },
    }, {
        $set: { password },
        $unset: { passwordResetDigest: 1, passwordResetExpiresAt: 1, refreshToken: 1 },
        $inc: { tokenVersion: 1 },
    }, { new: true }).select("_id");
    if (!account) throw invalidLink();
    if (accountType === "individual") disconnectUserSockets(account._id);
}
