import jwt from "jsonwebtoken";
import { ApiError } from "../utils/apiError.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asynchandler.js";

const cookieOptions = { httpOnly: true, secure: true, sameSite: "none", path: "/" };

function verifyRefreshCookie(token) {
    if (typeof token !== "string" || !token) return null;
    const secret = process.env.REFRESH_TOKEN_SECRET;
    if (!secret) throw new ApiError(503, "Sign-out is temporarily unavailable. Please try again.");
    try {
        return jwt.verify(token, secret, { algorithms: ["HS256"] });
    } catch {
        return null;
    }
}

export function sessionLogout(model, message) {
    return asyncHandler(async (req, res) => {
        const { origin, host } = req.headers;
        const sameOrigin = `${req.protocol}://${host}`;
        if (origin === "null" || (origin && origin !== sameOrigin && origin !== process.env.CORS_ORIGIN)) {
            return res.status(403).json(new ApiResponse(403, "Origin is not allowed.", null));
        }

        const refreshToken = req.cookies?.refreshToken;
        const claims = verifyRefreshCookie(refreshToken);
        const version = claims?.tokenVersion ?? 0;
        if (typeof claims?._id === "string" && /^[a-f0-9]{24}$/i.test(claims._id) && Number.isInteger(version) && version >= 0) {
            const versions = [{ tokenVersion: version }];
            if (version === 0) versions.push({ tokenVersion: { $exists: false } });
            // A concurrent login or token rotation may already have replaced this session.
            try {
                await model.updateOne({ _id: claims._id, refreshToken, $or: versions }, { $unset: { refreshToken: 1 } });
            } catch {
                throw new ApiError(503, "Sign-out is temporarily unavailable. Please try again.");
            }
        }

        return res
            .status(200)
            .clearCookie("accessToken", cookieOptions)
            .clearCookie("refreshToken", cookieOptions)
            .json(new ApiResponse(200, message, {}));
    });
}
