
import "dotenv/config";

import { createServer } from "http";
import app from "./app.js";
import sequelize from "./config/database.js";
import initializeSocket from "./config/socket.js";
// import startAiMessageCleanup from "./jobs/aiMessageCleanup.js";
import "./models/index.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        await sequelize.authenticate();

        console.log("---------------------------------------------");
        console.log("MySQL database connected successfully");

        // Start AI message cleanup
        // --------------------------------   await startAiMessageCleanup();

        // Create HTTP server
        const httpServer = createServer(app);

        console.log("Initializing Socket.IO...");

        // Initialize Socket.IO
        const io = initializeSocket(httpServer);

        console.log("Socket.IO initialization completed");

        // Start HTTP + Socket.IO server
        httpServer.listen(PORT, () => {
            console.log(`JobBridge server running on port ${PORT}`);
            console.log("Socket.IO is ready");
            console.log("---------------------------------------------");
        });

    } catch (error) {
        console.error("Unable to start server:", error);
        process.exit(1);
    }
};

startServer();
