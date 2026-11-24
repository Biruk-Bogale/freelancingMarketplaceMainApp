import { Router } from "express";
import { isAuthenticated } from "../../middleware/auth.middleware.js";
import { createProposal } from "./proposals.controller.js";

export const proposalRouter = Router();

proposalRouter.post("/", isAuthenticated, createProposal);
