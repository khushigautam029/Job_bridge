import jwt from "jsonwebtoken";
import User from "../models/User.js";

const socketAuthMiddleware = async (socket, next) => {
    try {
        // Get JWT token from frontend socket connection
        const token = socket.handshake.auth?.token;

        if (!token) {
            return next(new Error("Authentication required"));
        }

        // Verify JWT token
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Find authenticated user
        const user = await User.findByPk(decoded.id, {
            attributes: ["id", "role", "isActive"],
        });

        if (!user) {
            return next(new Error("User not found"));
        }

        // Check whether account is active
        if (!user.isActive) {
            return next(new Error("Account is inactive"));
        }

        // Attach authenticated user details to socket
        socket.user = {
            id: user.id,
            role: user.role,
        };
        socket.data.userId = user.id;
        socket.data.role = user.role;

        next();

    } catch (error) {
        if (error.name === "TokenExpiredError") {
            return next(new Error("Token expired"));
        }

        if (error.name === "JsonWebTokenError") {
            return next(new Error("Invalid authentication token"));
        }

        return next(new Error("Socket authentication failed"));
    }
};

export default socketAuthMiddleware;
