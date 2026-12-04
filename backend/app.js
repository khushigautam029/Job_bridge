import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import helmet from "helmet";
import { stripeWebhook } from "./controllers/paymentController.js";
import errorMiddleware from "./middleware/errorMiddleware.js";
import notFoundMiddleware from "./middleware/notFoundMiddleware.js";
import aiRoutes from "./routes/aiRoutes.js";
import applicationRoutes from "./routes/applicationRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import candidateEducationRoutes from "./routes/candidateEducationRoutes.js";
import candidateExperienceRoutes from "./routes/candidateExperienceRoutes.js";
import candidateProjectRoutes from "./routes/candidateProjectRoutes.js";
import candidateRoutes from "./routes/candidateRoutes.js";
import candidateSkillRoutes from "./routes/candidateSkillRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import companyRoutes from "./routes/companyRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import interviewRoutes from "./routes/interviewRoutes.js";
import jobRoutes from "./routes/jobRoutes.js";
import jobSkillRoutes from "./routes/jobSkillRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import recruiterRoutes from "./routes/recruiterRoutes.js";
import savedJobRoutes from "./routes/savedJobRoutes.js";
import shortRoutes from "./routes/shortRoutes.js";
import skillRoutes from "./routes/skillRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import {
    authLimiter,
    generalLimiter,
    loginLimiter,
} from "./utils/rateLimiter.js";

dotenv.config();

const app = express();
app.use(helmet());

const allowedOrigins = (
    process.env.FRONTEND_URL || "http://localhost:5173"
)
    .split(",")
    .map((origin) => origin.trim());
app.use(
    cors({

        origin: (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
                callback(null, true);
            } else {
                callback(new Error("Not allowed by CORS"));
            }
        },
        credentials: true,
    })
);

// Stripe webhook must be registered BEFORE express.json()
app.post(
    "/api/payment/webhook",
    express.raw({ type: "application/json" }),
    stripeWebhook
);

app.use(express.json());
app.use(
    express.urlencoded({
        extended: true,
    })
);

app.use("/api", generalLimiter);
app.use("/api/auth", authLimiter);

// Authentication
app.use("/api/auth/login", loginLimiter);
app.use("/api/auth", authRoutes);
// Users
app.use("/api/users", userRoutes);
// Recruiters
app.use("/api/recruiters", recruiterRoutes);
// Companies
app.use("/api/companies", companyRoutes);
// Candidates
app.use("/api/candidates", candidateRoutes);
// Skills
app.use("/api/skills", skillRoutes);
// Candidate Skills
app.use("/api/candidates/skills", candidateSkillRoutes);
// Jobs
app.use("/api/jobs", jobRoutes);
// Job Skills
app.use("/api", jobSkillRoutes);
// Applications
app.use("/api", applicationRoutes);
// Saved Jobs
app.use("/api", savedJobRoutes);
// Interviews
app.use("/api", interviewRoutes);
// Notifications
app.use("/api/notifications", notificationRoutes);
// Dashboard
app.use("/api/dashboard", dashboardRoutes);
app.use("/uploads", express.static("uploads"));
app.use("/api/candidate/education", candidateEducationRoutes);
app.use("/api/candidate/experience", candidateExperienceRoutes);
app.use( "/api/candidate/projects", candidateProjectRoutes);
// AI chatbot
app.use("/api/ai", aiRoutes);

//Payment
app.use("/api/payment",paymentRoutes);
app.use("/api/chat", chatRoutes);

app.use("/api/shorts", shortRoutes);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
