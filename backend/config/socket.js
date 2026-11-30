
import { Server } from "socket.io";
import socketAuthMiddleware from "../middleware/socketAuthMiddleware.js";

let io;

const initializeSocket = (httpServer) => {
    const allowedOrigins = (
        process.env.FRONTEND_URL || "http://localhost:5173"
    )
        .split(",")
        .map((origin) => origin.trim());

    io = new Server(httpServer, {
        cors: {
            origin: allowedOrigins,
            methods: ["GET", "POST"],
            credentials: true,
        },
    });

    // Authenticate every socket connection
    io.use(socketAuthMiddleware);

    // Handle authenticated connections
    io.on("connection", (socket) => {
        const userId = socket.user.id;

        // Create a private room for each user
        socket.join(`user_${userId}`);

        console.log(`User ${userId} connected to Socket.IO`);

        socket.on("disconnect", () => {
            console.log(`User ${userId} disconnected from Socket.IO`);
        });
    });

    console.log("Socket.IO server initialized successfully");

    return io;
};

// Access Socket.IO instance from other backend files later
export const getIO = () => {
    if (!io) {
        throw new Error("Socket.IO has not been initialized");
    }

    return io;
};

export default initializeSocket;
