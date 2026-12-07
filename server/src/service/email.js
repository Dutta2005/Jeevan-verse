import nodemailer from 'nodemailer';
import bloodBridgeTemplate from './emailTemplates/bloodBridge.js';
import { gmailApiConfiguration, sendGmailEmail } from './gmail-email.js';

const smtpTimeouts = {
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
};

const useGmailApi = () => process.env.EMAIL_TRANSPORT === "gmail-api";

export function emailDeliveryCategory(error) {
    if (error?.code === "EAUTH") return "authentication";
    if (["ETIMEDOUT", "ESOCKET", "ECONNECTION", "EDNS"].includes(error?.code)) return "connection";
    if (error?.message === "recovery_mail_rejected") return "recipient_rejected";
    if (error?.message === "recovery_mail_configuration") return "configuration";
    return "provider_failure";
}

const initializeTransporter = async () => {
    const transporter = nodemailer.createTransport({
        host: process.env.NODE_ENV === "production" ? "smtp.gmail.com" : process.env.MAILTRAP_HOST || "sandbox.smtp.mailtrap.io",
        port: process.env.NODE_ENV === "production" ? 465 : process.env.MAILTRAP_PORT || 2525,
        secure: process.env.NODE_ENV === "production", // true for 465, false for other ports
        ...smtpTimeouts,
        auth: {
            user: process.env.NODE_ENV === "production" ? process.env.GMAIL_USER : process.env.MAILTRAP_USER,
            pass: process.env.NODE_ENV === "production" ? process.env.GMAIL_PASS : process.env.MAILTRAP_PASS,
        }
    });

    return transporter;
}

const sendBloodRequestEmail = async ({ to, bloodGroup, city, requestId }) => {
    try {
        const gmailApi = useGmailApi();
        const mailOptions = {
            from: process.env.MAIL_FROM || (gmailApi ? `"BloodBridge" <${process.env.GMAIL_USER}>` : '"BloodBridge" <noreply@bloodbridge.com>'),
            to,
            subject: `Urgent: Blood Request for ${bloodGroup} in ${city}`,
            html: bloodBridgeTemplate({
                bloodGroup,
                city,
                requestId,
                frontendUrl: process.env.FRONTEND_URL
            })
        };

        if (gmailApi) {
            await sendGmailEmail(mailOptions);
        } else {
            const transporter = await initializeTransporter();
            await transporter.sendMail(mailOptions);
        }
        return true;
    } catch (error) {
        console.error("Blood Bridge: email delivery failed", emailDeliveryCategory(error));
        return false;
    }
};

export function validatePasswordResetEmailConfiguration() {
    if (useGmailApi()) {
        gmailApiConfiguration();
        return true;
    }
    const gmail = Boolean(process.env.GMAIL_USER && process.env.GMAIL_PASS);
    const sandbox = process.env.NODE_ENV !== "production" && process.env.MAILTRAP_USER && process.env.MAILTRAP_PASS;
    if (!gmail && !sandbox) throw new Error("recovery_mail_configuration");
    return gmail;
}

const sendPasswordResetEmail = async ({ to, accountType, link }) => {
    // Credentials determine availability; local development can deliver through Gmail.
    // Mailtrap's sandbox captures messages rather than delivering to real inboxes.
    const gmail = validatePasswordResetEmailConfiguration();
    const message = {
        from: process.env.MAIL_FROM || (gmail ? `"Jeevan Verse" <${process.env.GMAIL_USER}>` : '"Jeevan Verse" <noreply@jeevanverse.com>'),
        to,
        subject: "Reset your Jeevan Verse password",
        text: `A password reset was requested for your Jeevan Verse ${accountType} account.\n\n${link}\n\nThis single-use link expires in 15 minutes. If you did not request it, you can ignore this email.`,
    };
    if (useGmailApi()) {
        await sendGmailEmail(message);
        return;
    }
    const transporter = nodemailer.createTransport({
        host: gmail ? "smtp.gmail.com" : process.env.MAILTRAP_HOST || "sandbox.smtp.mailtrap.io",
        port: gmail ? 465 : Number(process.env.MAILTRAP_PORT || 2525),
        secure: gmail,
        auth: { user: gmail ? process.env.GMAIL_USER : process.env.MAILTRAP_USER, pass: gmail ? process.env.GMAIL_PASS : process.env.MAILTRAP_PASS },
        ...smtpTimeouts,
    });
    const info = await transporter.sendMail(message);
    if (!info.accepted?.length) throw new Error("recovery_mail_rejected");
};

export { sendBloodRequestEmail, sendPasswordResetEmail };
