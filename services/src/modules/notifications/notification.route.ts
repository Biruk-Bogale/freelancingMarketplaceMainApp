import { Router } from "express";
import { isAuthenticated } from "../../middleware/auth.middleware.js";
import {
  listNotifications,
  markAllNotificationsRead,
  notificationStream,
} from "./notification.controller.js";

export const notificationRouter = Router();

notificationRouter.use(isAuthenticated);
notificationRouter.get("/", listNotifications);
notificationRouter.patch("/read-all", markAllNotificationsRead);
notificationRouter.get("/stream", notificationStream);
