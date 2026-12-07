import nodemailer from "nodemailer";

const tokenUrl = "https://oauth2.googleapis.com/token";
const sendUrl = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";
const mime = nodemailer.createTransport({ streamTransport: true, buffer: true });

export function gmailApiConfiguration() {
    const { GMAIL_USER, GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN } = process.env;
    if (![GMAIL_USER, GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN].every((value) => value?.trim())) {
        throw new Error("recovery_mail_configuration");
    }
    return {
        client_id: GMAIL_CLIENT_ID,
        client_secret: GMAIL_CLIENT_SECRET,
        refresh_token: GMAIL_REFRESH_TOKEN,
        grant_type: "refresh_token",
    };
}

const deliveryError = (code) => Object.assign(new Error("Gmail API delivery failed"), { code });

async function post(url, options) {
    try {
        return await fetch(url, {
            method: "POST",
            redirect: "error",
            signal: AbortSignal.timeout(10000),
            ...options,
        });
    } catch {
        throw deliveryError("ECONNECTION");
    }
}

export async function sendGmailEmail(message) {
    const response = await post(tokenUrl, { body: new URLSearchParams(gmailApiConfiguration()) });
    if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        throw deliveryError([400, 401, 403].includes(response.status) ? "EAUTH" : "EPROVIDER");
    }
    const token = await response.json().catch(() => null);
    if (typeof token?.access_token !== "string" || !token.access_token) throw deliveryError("EAUTH");

    const { message: encoded } = await mime.sendMail(message);
    const delivery = await post(sendUrl, {
        headers: {
            Authorization: `Bearer ${token.access_token}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ raw: encoded.toString("base64url") }),
    });
    await delivery.body?.cancel().catch(() => {});
    if (!delivery.ok) {
        throw deliveryError([401, 403].includes(delivery.status) ? "EAUTH" : "EPROVIDER");
    }
}
