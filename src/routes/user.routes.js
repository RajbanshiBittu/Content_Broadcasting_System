import express from 'express';
import { authMiddleware } from "../middlewares/authenticate.middleware.js";
import validate from "../models/validate.middleware.js";
import authValidators from "../validators/auth.validator.js";
import {
    signupController, loginController, logoutController
} from "../controllers/user.controller.js";

const router = express.Router();

router.post("/register", validate(authValidators.register), signupController);
router.post("/login", validate(authValidators.login), loginController);
router.post("/logout", authMiddleware, logoutController);

export { router as userRoutes };
