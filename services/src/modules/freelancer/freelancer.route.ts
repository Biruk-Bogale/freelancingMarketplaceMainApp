import { Router } from "express";
import { isAuthenticated } from "../../middleware/auth.middleware.js";
import {
  getFreelancerJobFeed,
  getLoggedInFreelancerProfile,
  upsertFreelanceProfile,
} from "./freelancer.controller.js";

export const freelancerRouter = Router();

freelancerRouter.get("/profile", isAuthenticated, getLoggedInFreelancerProfile);
freelancerRouter.put("/profile", isAuthenticated, upsertFreelanceProfile);
freelancerRouter.get("/jobs", isAuthenticated, getFreelancerJobFeed);
