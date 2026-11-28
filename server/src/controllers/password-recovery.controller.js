import { asyncHandler } from "../utils/asynchandler.js";
import { ApiError } from "../utils/apiError.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { recoveryConfirmation, requestPasswordRecovery, resetPassword } from "../service/password-recovery.js";

export function recoveryControllers(model, accountType) {
    const safe = (action) => asyncHandler(async (req, res) => {
        try { await action(req, res); } catch (error) {
            const safeError = error instanceof ApiError ? error : new ApiError(503, "Password recovery is temporarily unavailable. Please try again later.");
            if (!(error instanceof ApiError)) console.error("Password recovery: operation unavailable");
            // This application has no JSON error middleware. Keep recovery errors
            // safe and machine-readable instead of Express's default HTML stack.
            return res.status(safeError.statusCode).json(new ApiResponse(safeError.statusCode, safeError.message, null));
        }
    });
    return {
        forgot: safe(async (req, res) => {
            await requestPasswordRecovery({ model, accountType, email: req.body?.email, ip: req.ip });
            res.status(200).json(new ApiResponse(200, recoveryConfirmation, {}));
        }),
        reset: safe(async (req, res) => {
            await resetPassword({ ...req.body, model, accountType, ip: req.ip });
            const options = { httpOnly: true, secure: true, sameSite: "none", path: "/" };
            res.status(200).clearCookie("accessToken", options).clearCookie("refreshToken", options)
                .json(new ApiResponse(200, "Password reset successfully. Sign in with your new password.", {}));
        }),
    };
}
