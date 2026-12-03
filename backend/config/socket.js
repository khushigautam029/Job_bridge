
import { Server } from "socket.io";
import socketAuthMiddleware from "../middleware/socketAuthMiddleware.js";
import { getConversationContext, isConversationParticipant } from "../utils/chatAccess.js";

let io;

const initializeSocket = (httpServer) => {
    const allowedOrigins = (
        process.env.FRONTEND_URL || "http://localhost:5173"
    )
        .split(",")
        .map((origin) => origin.trim());

    // Create Socket.IO Server instance with CORS configuration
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
        socket.data.chatRooms = new Set();

        const sendPresenceSnapshot = async (conversationId) => {
            const context = await getConversationContext(conversationId);
            if (!context || context.conversation.status !== "ACCEPTED" || !isConversationParticipant(userId, context.participants)) return;
            const peerUserIds = context.conversation.type === "JOB_GROUP"
                ? context.participants.userIds.filter((id) => Number(id) !== Number(userId))
                : [Number(userId) === Number(context.participants.candidateUserId)
                    ? context.participants.recruiterUserId : context.participants.candidateUserId];
            const onlineUserIds = [];
            for (const peerUserId of peerUserIds) {
                const peerSockets = await io.in(`user_${peerUserId}`).fetchSockets();
                if (peerSockets.length) onlineUserIds.push(Number(peerUserId));
            }
            socket.emit("chat:presence_snapshot", {
                conversationId: Number(conversationId),
                onlineUserIds,
            });
        };

        const leaveConversation = async (conversationId) => {
            const room = `conversation_${conversationId}`;
            socket.leave(room);
            socket.data.chatRooms.delete(String(conversationId));
            const roomSockets = await io.in(room).fetchSockets();
            if (!roomSockets.some((roomSocket) => Number(roomSocket.data?.userId ?? roomSocket.user?.id) === Number(userId))) {
                socket.to(room).emit("chat:presence", { conversationId: Number(conversationId), userId, online: false });
            }
        };

        socket.on("chat:join", async (payload = {}, acknowledge = () => {}) => {
            try {
                const conversationId = Number(payload.conversationId);
                if (!Number.isInteger(conversationId) || conversationId < 1) {
                    return acknowledge({ success: false, message: "Invalid conversation" });
                }
                const context = await getConversationContext(conversationId);
                if (!context || !isConversationParticipant(userId, context.participants)) {
                    return acknowledge({ success: false, message: "You are not a participant in this conversation" });
                }
                if (context.conversation.status !== "ACCEPTED") {
                    return acknowledge({ success: false, message: "This conversation has not been approved" });
                }
                const room = `conversation_${conversationId}`;
                socket.join(room);
                socket.data.chatRooms.add(String(conversationId));
                await sendPresenceSnapshot(conversationId);
                socket.to(room).emit("chat:presence", { conversationId, userId, online: true });
                acknowledge({ success: true, conversationId });
            } catch (error) {
                acknowledge({ success: false, message: "Unable to join this conversation" });
            }
        });

        socket.on("chat:presence_check", async (payload = {}) => {
            try {
                const conversationId = Number(payload.conversationId);
                if (socket.data.chatRooms.has(String(conversationId))) await sendPresenceSnapshot(conversationId);
            } catch {
                // Presence is advisory and should not affect chat delivery.
            }
        });

        socket.on("chat:leave", async (payload = {}) => {
            const conversationId = String(Number(payload.conversationId));
            if (socket.data.chatRooms.has(conversationId)) await leaveConversation(conversationId);
        });

        socket.on("chat:typing", async (payload = {}) => {
            try {
                const conversationId = String(Number(payload.conversationId));
                if (!socket.data.chatRooms.has(conversationId)) return;
                const context = await getConversationContext(conversationId);
                if (!context || context.conversation.status !== "ACCEPTED" || !isConversationParticipant(userId, context.participants)) return;
                socket.to(`conversation_${conversationId}`).emit("chat:typing", {
                    conversationId: Number(conversationId),
                    userId,
                    isTyping: Boolean(payload.isTyping),
                });
            } catch {
                // A failed typing indicator must not disturb the authenticated connection.
            }
        });

        // console.log(`User ${userId} connected to Socket.IO`);

        socket.on("disconnect", () => {
            for (const conversationId of socket.data.chatRooms || []) {
                const room = `conversation_${conversationId}`;
                io.in(room).fetchSockets().then((roomSockets) => {
                    if (!roomSockets.some((roomSocket) => Number(roomSocket.data?.userId ?? roomSocket.user?.id) === Number(userId))) {
                        socket.to(room).emit("chat:presence", { conversationId: Number(conversationId), userId, online: false });
                    }
                }).catch(() => {});
            }
            // console.log(`User ${userId} disconnected from Socket.IO`);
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

export const getIOIfInitialized = () => io || null;

export default initializeSocket;
