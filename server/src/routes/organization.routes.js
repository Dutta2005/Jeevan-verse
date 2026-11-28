import { Router } from "express";
import {
    registerOrganization,
    loginOrganization,
    logoutOrganization,
    refreshAccessToken,
    changePassword,
    updateOrganization,
    getOrganizationProfile,
    getOrganizationProfileById
} from "../controllers/organization.controller.js";
import { verifyJWT } from "../middlewares/org.middleware.js";
import { Organization } from "../models/organization.model.js";
import { recoveryControllers } from "../controllers/password-recovery.controller.js";

const router = Router();
const recovery = recoveryControllers(Organization, "organization");
router.post("/forgot-password", recovery.forgot);
router.post("/reset-password", recovery.reset);

// /api/v1/organizations


router.post("/register", registerOrganization);
router.post("/login", loginOrganization);
router.get("/profile/:id", getOrganizationProfileById);


router.post("/logout", verifyJWT, logoutOrganization);
router.post("/refresh-token", refreshAccessToken);

router.use(verifyJWT)
router.post("/change-password", changePassword);
router.patch("/update", updateOrganization);
router.get("/profile", getOrganizationProfile);



export default router;
