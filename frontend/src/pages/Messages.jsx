import {
    ArrowLeft, BriefcaseBusiness, Check, CheckCheck, ChevronDown, Circle,
    Download, FileText,
    MapPin,
    MessageCircle, MoreHorizontal, Paperclip,
    Plus,
    Search, Send,
    ShieldCheck, Sparkles, UserRoundCheck, Users, Video, X
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { io } from "socket.io-client";
import { getRecruiterApplications } from "../services/applicationService";
import getAssetUrl from "../services/assetUrl";
import {
    createJobGroupChat, downloadChatAttachment, getChatInbox, getChatMessages,
    getMyGroupChats, markChatRead, requestChat, sendChatMessage, updateChatRequest,
} from "../services/chatService";

const statusLabel = { PENDING: "Pending", ACCEPTED: "Accepted", DECLINED: "Declined" };
const statusTone = { ACCEPTED: "bg-emerald-50 text-emerald-700", PENDING: "bg-amber-50 text-amber-700", DECLINED: "bg-slate-100 text-slate-500", SHORTLISTED: "bg-indigo-50 text-indigo-700", INTERVIEW: "bg-sky-50 text-sky-700", SELECTED: "bg-emerald-50 text-emerald-700" };
const colors = ["bg-violet-100 text-violet-700", "bg-sky-100 text-sky-700", "bg-rose-100 text-rose-700", "bg-amber-100 text-amber-700", "bg-emerald-100 text-emerald-700", "bg-fuchsia-100 text-fuchsia-700"];
const eligibleForGroupChat = (application) => {
    const interviews = application.interviews || [];
    return application.status === "SHORTLISTED"
        || (application.status === "INTERVIEW" && interviews.some((interview) => ["SCHEDULED", "RESCHEDULED", "COMPLETED"].includes(interview.status)));
};
const initials = (name = "") => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "JB";
const getCurrentUserId = () => {
    try {
        const storedUser = localStorage.getItem("user") || sessionStorage.getItem("user");
        return storedUser ? JSON.parse(storedUser)?.id : null;
    } catch { return null; }
};
const timeLabel = (date) => {
    if (!date) return "";
    const value = new Date(date);
    const today = new Date();
    const time = value.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    if (value.toDateString() === today.toDateString()) return time;
    if (Date.now() - value.getTime() < 6 * 24 * 60 * 60 * 1000) return `${value.toLocaleDateString([], { weekday: "short" })}, ${time}`;
    return `${value.toLocaleDateString([], { month: "short", day: "numeric" })}, ${time}`;
};
const formatBytes = (bytes = 0) => bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
const normalizeEntry = (entry, index) => {
    const company = entry.job?.company?.name || "Company";
    return {
        id: String(entry.conversation?.id || `application-${entry.application?.id}`),
        conversationId: entry.conversation?.id || null,
        applicationId: entry.application?.id,
        personId: entry.person?.id ?? null,
        name: entry.person?.name || "JobBridge member",
        company,
        role: entry.job?.title || "Open role",
        initials: initials(entry.person?.name),
        color: colors[index % colors.length],
        image: entry.person?.profileImage || entry.job?.company?.logo,
        status: entry.conversation?.status || "AVAILABLE",
        applicationStatus: entry.application?.status,
        interviewCompleted: entry.application?.interviewCompleted,
        online: false,
        unread: entry.conversation?.unreadCount || 0,
        last: entry.conversation?.lastMessage?.message || (entry.conversation?.lastMessage?.attachmentName ? `📎 ${entry.conversation.lastMessage.attachmentName}` : "Chat request approved. Say hello!"),
        time: timeLabel(entry.conversation?.lastMessage?.createdAt || entry.conversation?.createdAt || entry.application?.appliedAt),
        messages: [],
    };
};

function Avatar({ item, size = "h-11 w-11", online = item.online }) {
    return <div className={`relative flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-semibold ${item.color}`}>{item.image ? <img src={getAssetUrl(item.image)} alt="" className="h-full w-full object-cover" /> : item.initials}{online && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />}</div>;
}

export default function Messages({ recruiter = false }) {
    const [tab, setTab] = useState(recruiter ? "conversations" : "available");
    const [inbox, setInbox] = useState({ available: [], conversations: [], requests: [] });
    const [activeId, setActiveId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [search, setSearch] = useState("");
    const [draft, setDraft] = useState("");
    const [filter, setFilter] = useState("All");
    const [loading, setLoading] = useState(true);
    const [messagesLoading, setMessagesLoading] = useState(false);
    const [sending, setSending] = useState(false);
    const [selectedAttachment, setSelectedAttachment] = useState(null);
    const [error, setError] = useState("");
    const [onlineIds, setOnlineIds] = useState([]);
    const [typingUser, setTypingUser] = useState(null);
    const [groupWizardOpen, setGroupWizardOpen] = useState(false);
    const [groupChats, setGroupChats] = useState([]);
    const [groupJobs, setGroupJobs] = useState([]);
    const [groupJobsLoading, setGroupJobsLoading] = useState(false);
    const [groupJobsError, setGroupJobsError] = useState("");
    const [selectedGroupJob, setSelectedGroupJob] = useState(null);
    const [activeGroupChat, setActiveGroupChat] = useState(null);
    const [groupDraft, setGroupDraft] = useState("");
    const [groupMessages, setGroupMessages] = useState([]);
    const [currentUserId] = useState(getCurrentUserId);
    const socketRef = useRef(null);
    const activeIdRef = useRef(null);
    const groupConversationIdRef = useRef(null);
    const typingTimeoutRef = useRef(null);
    const messagesEndRef = useRef(null);
    const attachmentInputRef = useRef(null);
    groupConversationIdRef.current = activeGroupChat?.conversation?.id || null;

    const refreshInbox = useCallback(async (showLoading = false) => {
        if (showLoading) setLoading(true);
        try {
            const [result, groupResult] = await Promise.all([
                getChatInbox(),
                getMyGroupChats().catch(() => ({ groups: [] })),
            ]);
            setGroupChats(groupResult.groups || []);
            setInbox({
                available: (result.available || []).map(normalizeEntry),
                conversations: (result.conversations || []).map(normalizeEntry),
                requests: (result.requests || []).map(normalizeEntry),
            });
            setError("");
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Unable to load your messages. Please try again.");
        } finally {
            setLoading(false);
        }
    }, [recruiter]);

    useEffect(() => {
        refreshInbox(true);
        const interval = window.setInterval(() => refreshInbox(), 30000);
        const onFocus = () => refreshInbox();
        window.addEventListener("focus", onFocus);
        return () => {
            window.clearInterval(interval);
            window.removeEventListener("focus", onFocus);
        };
    }, [refreshInbox]);

    useEffect(() => {
        const token = localStorage.getItem("token") || sessionStorage.getItem("token");
        if (!token) return undefined;
        const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
        const socketUrl = import.meta.env.VITE_SOCKET_URL || apiUrl.replace(/\/api\/?$/, "");
        const socket = io(socketUrl, { auth: { token }, transports: ["websocket", "polling"] });
        socketRef.current = socket;

        socket.on("connect", () => {
            refreshInbox();
            if (activeIdRef.current) socket.emit("chat:join", { conversationId: Number(activeIdRef.current) });
            if (groupConversationIdRef.current) socket.emit("chat:join", { conversationId: Number(groupConversationIdRef.current) });
        });

        socket.on("chat:new_message", (incoming) => {
            if (String(incoming.conversationId) === String(groupConversationIdRef.current)) {
                setGroupMessages((current) => current.some((message) => message.id === incoming.id) ? current : [...current, incoming]);
                markChatRead(incoming.conversationId).catch(() => {});
            }
            if (String(incoming.conversationId) === activeIdRef.current) {
                setMessages((current) => current.some((message) => message.id === incoming.id) ? current : [...current, incoming]);
                markChatRead(incoming.conversationId).catch(() => {});
            }
            refreshInbox();
        });
        socket.on("chat:request", () => refreshInbox());
        socket.on("chat:status", () => refreshInbox());
        socket.on("chat:group_added", () => refreshInbox());
        socket.on("chat:typing", ({ conversationId, userId, isTyping }) => {
            if (String(conversationId) !== activeIdRef.current) return;
            setTypingUser(isTyping ? userId : null);
            if (isTyping) {
                window.clearTimeout(typingTimeoutRef.current);
                typingTimeoutRef.current = window.setTimeout(() => setTypingUser(null), 2400);
            }
        });
        socket.on("chat:presence_snapshot", ({ conversationId, onlineUserIds: ids = [] }) => {
            if (String(conversationId) === activeIdRef.current) setOnlineIds(ids.map(Number));
        });
        socket.on("chat:presence", ({ conversationId, userId, online }) => {
            if (String(conversationId) !== activeIdRef.current) return;
            setOnlineIds((current) => online ? [...new Set([...current, Number(userId)])] : current.filter((id) => id !== Number(userId)));
        });
        socket.on("chat:read_receipt", ({ conversationId, readerId }) => {
            if (String(conversationId) !== activeIdRef.current) return;
            setMessages((current) => current.map((message) => Number(message.senderId) !== Number(readerId) ? { ...message, isRead: true } : message));
        });
        socket.on("connect_error", (socketError) => {
            if (socketError.message?.toLowerCase().includes("token")) setError("Your session has expired. Please sign in again.");
        });
        return () => {
            window.clearTimeout(typingTimeoutRef.current);
            socket.disconnect();
            socketRef.current = null;
        };
    }, [refreshInbox]);

    const conversationRows = useMemo(() => inbox.conversations.map((row) => ({ ...row, online: row.personId != null && onlineIds.includes(Number(row.personId)) })), [inbox.conversations, onlineIds]);
    const availableRows = useMemo(() => inbox.available.map((row) => ({ ...row, online: row.personId != null && onlineIds.includes(Number(row.personId)) })), [inbox.available, onlineIds]);
    const requestRows = useMemo(() => inbox.requests.map((row) => ({ ...row, online: row.personId != null && onlineIds.includes(Number(row.personId)) })), [inbox.requests, onlineIds]);
    const activeThread = conversationRows.find((thread) => thread.id === activeId) || null;
    const rows = tab === "conversations" ? conversationRows : recruiter ? requestRows : [...availableRows, ...requestRows];
    const visibleRows = rows.filter((thread) => (tab !== "conversations" || filter === "All" || thread.unread > 0) && `${thread.name} ${thread.company} ${thread.role}`.toLowerCase().includes(search.toLowerCase()));

    useEffect(() => {
        activeIdRef.current = activeId;
        const socket = socketRef.current;
        if (!activeId || !activeThread?.conversationId) {
            setMessages([]);
            setOnlineIds([]);
            setTypingUser(null);
            return undefined;
        }
        let mounted = true;
        const conversationId = activeThread.conversationId;
        setMessagesLoading(true);
        setTypingUser(null);
        const presenceTimer = window.setInterval(() => {
            if (socket?.connected) socket.emit("chat:presence_check", { conversationId });
        }, 12000);
        getChatMessages(conversationId).then(async (result) => {
            if (!mounted) return;
            setMessages(result.messages || []);
            if (socket?.connected) socket.emit("chat:join", { conversationId }, (response) => {
                if (response && !response.success) toast.error(response.message || "Unable to join this conversation");
            });
            try { await markChatRead(conversationId); } catch { /* Inbox unread state will refresh on next load. */ }
            refreshInbox();
        }).catch((requestError) => {
            if (mounted) toast.error(requestError.response?.data?.message || "Unable to load this conversation");
        }).finally(() => { if (mounted) setMessagesLoading(false); });
        return () => {
            mounted = false;
            window.clearInterval(presenceTimer);
            if (socket?.connected) socket.emit("chat:leave", { conversationId });
        };
    }, [activeId, activeThread?.conversationId, refreshInbox]);

    useEffect(() => {
        const conversationId = activeGroupChat?.conversation?.id;
        if (!conversationId) {
            setGroupMessages([]);
            return undefined;
        }
        let mounted = true;
        const socket = socketRef.current;
        getChatMessages(conversationId).then(async (result) => {
            if (!mounted) return;
            setGroupMessages(result.messages || []);
            if (socket?.connected) socket.emit("chat:join", { conversationId }, (response) => {
                if (response && !response.success) toast.error(response.message || "Unable to join this group chat");
            });
            try { await markChatRead(conversationId); } catch { /* The read state refreshes on the next inbox load. */ }
        }).catch((requestError) => {
            if (mounted) toast.error(requestError.response?.data?.message || "Unable to load group messages");
        });
        return () => {
            mounted = false;
            if (socket?.connected) socket.emit("chat:leave", { conversationId });
        };
    }, [activeGroupChat?.conversation?.id]);

    useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, typingUser]);

    const chooseConversation = (thread) => {
        setActiveGroupChat(null);
        setTab("conversations");
        setActiveId(thread.id);
        setInbox((current) => ({ ...current, conversations: current.conversations.map((item) => item.id === thread.id ? { ...item, unread: 0 } : item) }));
    };

    const chooseGroupConversation = (group) => {
        const recruiterMember = (group.members || []).find((member) => member.role === "RECRUITER");
        setActiveId(null);
        setActiveGroupChat({
            id: group.conversation.id,
            title: group.job?.title || "Job candidate group",
            company: "JobBridge group chat",
            conversation: group.conversation,
            recruiterUserId: recruiterMember?.userId,
            currentUserId,
            currentUserId,
            members: group.members || [],
            candidates: (group.members || []).filter((member) => member.role === "CANDIDATE").map((member) => ({
                id: member.userId,
                userId: member.userId,
                name: member.name,
                initials: initials(member.name),
                color: colors[Number(member.userId) % colors.length],
                email: "",
            })),
        });
    };

    const openCreateGroupWizard = async () => {
        setSelectedGroupJob(null);
        setGroupJobsError("");
        setGroupWizardOpen(true);
        setGroupJobsLoading(true);
        try {
            const applications = await getRecruiterApplications();
            const jobsById = new Map();
            applications.forEach((application, index) => {
                const job = application.job || {};
                const id = Number(job.id || application.jobId);
                if (!id) return;
                if (!jobsById.has(id)) jobsById.set(id, {
                    id,
                    title: job.title || "Untitled job",
                    company: job.company?.name || "Your company",
                    location: job.location || job.workMode || "Location not specified",
                    applicants: 0,
                    candidates: [],
                });
                const groupJob = jobsById.get(id);
                groupJob.applicants += 1;
                if (!eligibleForGroupChat(application)) return;
                const candidate = application.candidate || {};
                const candidateUser = candidate.user || {};
                const candidateInterviews = application.interviews || [];
                const completedInterview = candidateInterviews.find((interview) => interview.status === "COMPLETED");
                const hasPendingInterview = candidateInterviews.some((interview) => ["SCHEDULED", "RESCHEDULED"].includes(interview.status));
                groupJob.candidates.push({
                    id: application.id,
                    userId: candidateUser.id,
                    name: candidateUser.name || "Candidate",
                    email: candidateUser.email || "",
                    phone: candidateUser.phone || "",
                    location: candidate.location || "Location not specified",
                    experience: `${candidate.experienceYears ?? 0} years experience`,
                    skills: (candidate.skills || []).map((skill) => skill.name).filter(Boolean),
                    applicationStatus: application.status,
                    eligibilityReason: application.status === "SHORTLISTED"
                        ? "Shortlisted"
                        : completedInterview && !hasPendingInterview
                            ? "Interview completed · result pending"
                            : "Selected for interview",
                    interview: completedInterview?.scheduledAt
                        ? `completed ${new Date(completedInterview.scheduledAt).toLocaleDateString()}`
                        : "completed",
                    initials: initials(candidateUser.name),
                    color: colors[index % colors.length],
                    profileImage: candidate.profileImage,
                });
            });
            setGroupJobs([...jobsById.values()].sort((first, second) => first.title.localeCompare(second.title)));
        } catch (requestError) {
            setGroupJobsError(requestError.response?.data?.message || "Unable to load your applied jobs. Please try again.");
        } finally {
            setGroupJobsLoading(false);
        }
    };

    const openGroupChat = async () => {
        if (!selectedGroupJob) return;
        setSending(true);
        try {
            const result = await createJobGroupChat(selectedGroupJob.id);
            const recruiterMember = (result.members || []).find((member) => member.role === "RECRUITER");
            const allowedIds = new Set((result.members || []).filter((member) => member.role === "CANDIDATE").map((member) => Number(member.userId)));
            const candidates = selectedGroupJob.candidates.filter((candidate) => allowedIds.has(Number(candidate.userId)));
            const group = {
                ...selectedGroupJob,
                conversation: result.conversation,
                members: result.members || [],
                recruiterUserId: recruiterMember?.userId,
                currentUserId,
                candidates,
            };
            setActiveGroupChat(group);
            groupConversationIdRef.current = result.conversation.id;
            setGroupWizardOpen(false);
            setSelectedGroupJob(null);
            setActiveId(null);
            setTab("conversations");
            setGroupDraft("");
            await refreshInbox();
        } catch (requestError) {
            toast.error(requestError.response?.data?.message || "Unable to create the group chat");
        } finally { setSending(false); }
    };

    const sendGroupMessage = async (event) => {
        event.preventDefault();
        const message = groupDraft.trim();
        if ((!message && !selectedAttachment) || !activeGroupChat || sending) return;
        setSending(true);
        try {
            const result = await sendChatMessage(activeGroupChat.conversation.id, message, selectedAttachment);
            const sent = result.chatMessage;
            setGroupMessages((current) => current.some((item) => item.id === sent.id) ? current : [...current, sent]);
            setGroupDraft("");
            setSelectedAttachment(null);
            if (attachmentInputRef.current) attachmentInputRef.current.value = "";
            refreshInbox();
        } catch (requestError) {
            toast.error(requestError.response?.data?.message || "Unable to send the group message");
        } finally { setSending(false); }
    };

    const handleRequest = async (thread) => {
        try {
            await requestChat(thread.applicationId);
            toast.success("Chat request sent to the recruiter");
            await refreshInbox();
        } catch (requestError) {
            toast.error(requestError.response?.data?.message || "Unable to send chat request");
        }
    };

    const reviewRequest = async (thread, status) => {
        try {
            await updateChatRequest(thread.conversationId, status);
            toast.success(status === "ACCEPTED" ? "Chat request accepted" : "Chat request declined");
            await refreshInbox();
            if (status === "ACCEPTED") {
                setTab("conversations");
                setActiveId(thread.id);
            }
        } catch (requestError) {
            toast.error(requestError.response?.data?.message || "Unable to update chat request");
        }
    };

    const send = async (event) => {
        event.preventDefault();
        const value = draft.trim();
        if ((!value && !selectedAttachment) || !activeThread || sending) return;
        setSending(true);
        socketRef.current?.emit("chat:typing", { conversationId: activeThread.conversationId, isTyping: false });
        try {
            const result = await sendChatMessage(activeThread.conversationId, value, selectedAttachment);
            const saved = result.chatMessage;
            setMessages((current) => current.some((message) => message.id === saved.id) ? current : [...current, saved]);
            setDraft("");
            setSelectedAttachment(null);
            if (attachmentInputRef.current) attachmentInputRef.current.value = "";
            refreshInbox();
        } catch (requestError) {
            toast.error(requestError.response?.data?.message || "Unable to send message");
        } finally { setSending(false); }
    };

    const handleAttachmentSelect = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        if (file.size > 10 * 1024 * 1024) {
            toast.error("Attachments must be 10 MB or smaller");
            event.target.value = "";
            return;
        }
        setSelectedAttachment(file);
    };

    const handleAttachmentDownload = async (message) => {
        try {
            const blob = await downloadChatAttachment(message.id);
            const objectUrl = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = objectUrl;
            link.download = message.attachmentName || "chat-attachment";
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
        } catch (downloadError) {
            toast.error(downloadError.response?.data?.message || "Unable to download this attachment");
        }
    };

    const updateDraft = (value) => {
        setDraft(value);
        if (!activeThread) return;
        socketRef.current?.emit("chat:typing", { conversationId: activeThread.conversationId, isTyping: Boolean(value.trim()) });
        window.clearTimeout(typingTimeoutRef.current);
        if (value.trim()) typingTimeoutRef.current = window.setTimeout(() => socketRef.current?.emit("chat:typing", { conversationId: activeThread.conversationId, isTyping: false }), 1400);
    };

    const unreadTotal = conversationRows.reduce((total, row) => total + row.unread, 0);

    return <div className="mx-auto max-w-[1360px] pb-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div><h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Messages</h1><p className="mt-1 text-sm text-slate-500">{recruiter ? "Connect with candidates and keep every conversation moving." : "Connect with hiring teams and keep your conversations in one place."}</p></div>
            <div className="flex items-center gap-2">
                {recruiter && <button type="button" onClick={openCreateGroupWizard} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 sm:px-4 sm:text-sm"><Plus size={16} /><span>Create group</span></button>}
                <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 sm:flex"><ShieldCheck size={15} className="text-emerald-600" /> Private conversations</div>
            </div>
        </div>
        {error && <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"><span>{error}</span><button onClick={() => refreshInbox(true)} className="font-semibold underline">Retry</button></div>}
        <div className="grid min-h-[650px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[350px_minmax(0,1fr)]">
            <aside className={`${activeThread ? "hidden lg:flex" : "flex"} min-h-[650px] flex-col border-r border-slate-100`}>
                <div className="border-b border-slate-100 px-5 pt-5">
                    <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold text-slate-900">Inbox</h2>{tab === "conversations" && unreadTotal > 0 && <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">{unreadTotal} unread</span>}</div>
                    <div className="relative mb-4"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search people or companies" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100" /></div>
                    <div className="flex gap-1">{(recruiter ? [["conversations", "Conversations"], ["requests", `Requests${requestRows.length ? `· ${requestRows.length}` : ""}`]] : [["available", "Available to chat"], ["conversations", "My conversations"]]).map(([id, label]) => <button key={id} onClick={() => { setTab(id); setActiveId(null); }} className={`flex-1 border-b-2 px-1 pb-3 text-xs font-semibold transition sm:text-sm ${tab === id ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-700"}`}>{label}</button>)}</div>
                </div>
                {tab === "conversations" ? <><div className="flex items-center justify-between px-5 py-3"><span className="text-xs font-medium text-slate-500">{conversationRows.length + groupChats.length} conversations</span><button onClick={() => setFilter(filter === "All" ? "Unread" : "All")} className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium ${filter === "Unread" ? "bg-indigo-50 text-indigo-700" : "text-slate-500 hover:bg-slate-100"}`}>{filter === "Unread" ? "Unread" : "All"}<ChevronDown size={13} /></button></div><div className="flex-1 overflow-y-auto">{!loading && groupChats.map((group) => <button key={`group-${group.conversation.id}`} onClick={() => chooseGroupConversation(group)} className={`flex w-full gap-3 border-l-2 px-5 py-4 text-left transition hover:bg-indigo-50/40 ${String(activeGroupChat?.conversation?.id) === String(group.conversation.id) ? "border-indigo-600 bg-indigo-50/50" : "border-transparent"}`}><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600"><Users size={18}/></div><span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold text-slate-800">{group.job?.title || "Job candidate group"}</span><span className="text-[10px] font-semibold text-indigo-600">GROUP</span></span><span className="mt-0.5 block truncate text-xs text-slate-500">{group.members?.filter((member) => member.role === "CANDIDATE").length || 0} eligible candidates</span><span className="mt-1.5 block truncate text-xs text-slate-400">Open group conversation</span></span></button>)}{loading ? <LoadingList /> : visibleRows.map((thread) => <button key={thread.id} onClick={() => chooseConversation(thread)} className={`flex w-full gap-3 border-l-2 px-5 py-4 text-left transition hover:bg-slate-50 ${activeId === thread.id ? "border-indigo-600 bg-indigo-50/50" : "border-transparent"}`}><Avatar item={thread} /><span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold text-slate-800">{thread.name}</span><span className="shrink-0 text-[11px] text-slate-400">{thread.time}</span></span><span className="mt-0.5 block truncate text-xs font-medium text-slate-500">{thread.company} · {thread.role}</span><span className="mt-1.5 flex items-center justify-between gap-2"><span className="truncate text-xs text-slate-500">{thread.last}</span>{thread.unread > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white">{thread.unread}</span>}</span></span></button>)}{!loading && !visibleRows.length && !groupChats.length && <EmptyList text="No conversations yet" />}</div></> : <div className="flex-1 overflow-y-auto p-4">{!recruiter && groupChats.length > 0 && <section className="mb-4 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3"><div className="mb-2 flex items-center justify-between"><h3 className="text-xs font-semibold text-indigo-900">Job group chats</h3><span className="text-[10px] text-indigo-600">{groupChats.length}</span></div>{groupChats.map((group) => <button key={`available-group-${group.conversation.id}`} onClick={() => chooseGroupConversation(group)} className="flex w-full items-center gap-3 rounded-xl bg-white px-3 py-3 text-left shadow-sm transition hover:bg-indigo-50"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600"><Users size={16}/></span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-slate-800">{group.job?.title || "Job candidate group"}</span><span className="mt-0.5 block text-[10px] text-slate-500">{group.members?.filter((member) => member.role === "CANDIDATE").length || 0} candidates · group chat</span></span><MessageCircle size={15} className="text-indigo-600"/></button>)}</section>}{recruiter && <div className="mb-3 flex items-center gap-2 rounded-xl bg-indigo-50 p-3 text-xs leading-5 text-indigo-800"><Sparkles size={15} className="shrink-0" /> Requests are from candidates with active, eligible applications.</div>}{loading ? <LoadingList /> : visibleRows.map((thread) => <article key={thread.id} className="mb-3 rounded-xl border border-slate-200 p-4"><div className="flex items-start gap-3"><Avatar item={thread} size="h-10 w-10"/><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><h3 className="truncate text-sm font-semibold text-slate-800">{recruiter ? thread.name : thread.company}</h3>{thread.status !== "AVAILABLE" && <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${statusTone[thread.status]}`}>{statusLabel[thread.status]}</span>}</div><p className="mt-0.5 truncate text-xs text-slate-500">{recruiter ? `${thread.role} · ${thread.company}` : `${thread.name} · ${thread.role}`}</p><span className={`mt-2 inline-flex rounded-full px-2 py-1 text-[10px] font-semibold ${statusTone[thread.applicationStatus] || "bg-slate-100 text-slate-600"}`}>{thread.applicationStatus?.replaceAll("_", " ")}</span>{thread.interviewCompleted && <span className="ml-2 inline-flex rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">Interview completed</span>}<p className="mt-2 text-xs text-slate-500">{thread.status === "PENDING" ? recruiter ? "This candidate would like to start a conversation." : "Waiting for recruiter approval." : thread.status === "DECLINED" ? "This chat request was declined." : thread.status === "AVAILABLE" ? "Your application is eligible for a recruiter chat." : "Request to chat"}</p></div></div>{recruiter ? <div className="mt-3 flex gap-2"><button onClick={() => reviewRequest(thread, "ACCEPTED")} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"><Check size={14}/> Accept</button><button onClick={() => reviewRequest(thread, "DECLINED")} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"><X size={14}/> Decline</button></div> : thread.status === "AVAILABLE" ? <button onClick={() => handleRequest(thread)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700"><MessageCircle size={14}/> Request to chat</button> : null}</article>)}{!loading && !visibleRows.length && <EmptyList text={recruiter ? "No incoming requests" : tab === "available" ? "No eligible companies right now" : "No chat requests yet"} />}</div>}
            </aside>
            <section className={`${activeThread || activeGroupChat ? "flex" : "hidden lg:flex"} min-h-[650px] flex-col bg-white`}>
                {activeGroupChat ? <>
                    <header className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-6">
                        <button onClick={() => setActiveGroupChat(null)} aria-label="Back to inbox" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"><ArrowLeft size={18}/></button>
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><Users size={19}/></div>
                        <div className="min-w-0 flex-1"><h2 className="truncate text-sm font-semibold text-slate-900">{activeGroupChat.title}</h2><p className="truncate text-xs text-slate-500">{activeGroupChat.company} · {activeGroupChat.candidates.length} eligible candidates</p></div>
                        <span className="hidden rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 sm:inline-flex">{activeGroupChat.candidates.length + 1} members</span>
                    </header>
                    <div className="flex flex-1 flex-col gap-5 overflow-y-auto bg-slate-50/40 px-4 py-5 sm:px-6">
                        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/80 p-4">
                            <div className="flex items-start gap-3"><UserRoundCheck size={18} className="mt-0.5 shrink-0 text-indigo-600"/><div><p className="text-sm font-semibold text-indigo-950">Eligible candidates</p><p className="mt-1 text-xs leading-5 text-indigo-800">Candidates qualify if they are shortlisted, selected for an interview, or have completed an interview and are waiting for the result.</p></div></div>
                            <div className="mt-3 flex flex-wrap gap-2">{activeGroupChat.candidates.map((candidate) => <span key={candidate.id} title={`${candidate.name} · ${candidate.email}`} className="inline-flex items-center gap-1.5 rounded-full border border-white bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"><span className={`flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold ${candidate.color}`}>{candidate.initials}</span>{candidate.name}</span>)}</div>
                        </div>
                        <div className="my-1 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400"><span className="h-px flex-1 bg-slate-200"/>Today<span className="h-px flex-1 bg-slate-200"/></div>
                        {groupMessages.map((message) => {
                            const mine = Number(message.senderId) === Number(activeGroupChat.currentUserId || activeGroupChat.recruiterUserId);
                            return <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}><div className="max-w-[82%]">{!mine && <p className="mb-1 ml-1 text-[11px] font-semibold text-slate-500">{message.sender?.name || "Candidate"}</p>}<div className={`rounded-2xl px-4 py-3 text-sm leading-6 ${mine ? "rounded-br-md bg-indigo-600 text-white" : "rounded-bl-md bg-slate-100 text-slate-700"}`}>{message.message && <p className="whitespace-pre-wrap">{message.message}</p>}{message.attachmentName && <button type="button" onClick={() => handleAttachmentDownload(message)} className={`mt-2 flex w-full min-w-0 items-center gap-2 rounded-xl border px-3 py-2 text-left ${mine ? "border-white/20 bg-indigo-500/50 text-white" : "border-slate-200 bg-white text-slate-700"}`}><FileText size={18} className="shrink-0"/><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{message.attachmentName}</span><span className={`block text-[10px] ${mine ? "text-indigo-100" : "text-slate-400"}`}>{formatBytes(message.attachmentSize)}</span></span><Download size={15} className="shrink-0"/></button>}</div><p className={`mt-1 text-[10px] text-slate-400 ${mine ? "text-right" : ""}`}>{timeLabel(message.createdAt)}</p></div></div>;
                        })}
                    </div>
                    <form onSubmit={sendGroupMessage} className="border-t border-slate-100 p-4 sm:px-6">{selectedAttachment && <div className="mb-3 flex items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50 px-3 py-2 text-xs text-indigo-800"><Paperclip size={14}/><span className="min-w-0 flex-1 truncate font-medium">{selectedAttachment.name}</span><span className="text-indigo-500">{formatBytes(selectedAttachment.size)}</span><button type="button" onClick={() => { setSelectedAttachment(null); if (attachmentInputRef.current) attachmentInputRef.current.value = ""; }} aria-label="Remove attachment" className="rounded p-1 hover:bg-indigo-100"><X size={14}/></button></div>}<div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 focus-within:border-indigo-300 focus-within:bg-white focus-within:ring-2 focus-within:ring-indigo-100"><input ref={attachmentInputRef} type="file" className="hidden" onChange={handleAttachmentSelect}/><button type="button" onClick={() => attachmentInputRef.current?.click()} aria-label="Attach a file" title="Attach a file" className="rounded-xl p-2 text-slate-400 hover:bg-white hover:text-indigo-600"><Paperclip size={18}/></button><textarea rows={1} value={groupDraft} onChange={(event) => setGroupDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); sendGroupMessage(event); } }} placeholder="Write a message to the group" className="max-h-28 min-h-10 flex-1 resize-y bg-transparent px-2 py-2 text-sm text-slate-700 outline-none placeholder:text-slate-400"/><button type="submit" disabled={(!groupDraft.trim() && !selectedAttachment) || sending} aria-label="Send group message" className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"><Send size={16}/></button></div><p className="mt-2 text-[10px] text-slate-400">Messages and attachments are shared with eligible members of this job group.</p></form>
                </> : activeThread ? <><header className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-6"><button onClick={() => setActiveId(null)} aria-label="Back to inbox" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"><ArrowLeft size={18}/></button><Avatar item={activeThread} size="h-10 w-10"/><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><h2 className="truncate text-sm font-semibold text-slate-900">{activeThread.name}</h2><span className="hidden rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 sm:inline-flex">Accepted</span></div><p className="truncate text-xs text-slate-500">{activeThread.company} · {activeThread.role} <span className="mx-1">·</span><span className={activeThread.online ? "text-emerald-600" : "text-slate-400"}>{activeThread.online ? "Online" : "Offline"}</span></p></div><button onClick={() => toast("Video calls are not available yet")} aria-label="Start video call" className="hidden rounded-lg p-2 text-slate-500 hover:bg-slate-100 sm:block"><Video size={18}/></button><button onClick={() => toast("Conversation details are not available yet")} aria-label="More conversation options" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><MoreHorizontal size={19}/></button></header><div className="flex-1 space-y-5 overflow-y-auto px-4 py-6 sm:px-8">{messagesLoading ? <LoadingList /> : messages.length ? messages.map((message) => { const mine = activeThread.personId != null && Number(message.senderId) !== Number(activeThread.personId); return <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}><div className={`flex max-w-[85%] flex-col sm:max-w-[72%] ${mine ? "items-end" : "items-start"}`}><div className={`rounded-2xl px-4 py-3 text-sm leading-6 ${mine ? "rounded-br-md bg-indigo-600 text-white" : "rounded-bl-md bg-slate-100 text-slate-700"}`}>{message.message && <p className="whitespace-pre-wrap">{message.message}</p>}{message.attachmentName && <button type="button" onClick={() => handleAttachmentDownload(message)} className={`mt-2 flex w-full min-w-0 items-center gap-2 rounded-xl border px-3 py-2 text-left ${mine ? "border-white/20 bg-indigo-500/50 text-white" : "border-slate-200 bg-white text-slate-700"}`}><FileText size={18} className="shrink-0"/><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{message.attachmentName}</span><span className={`block text-[10px] ${mine ? "text-indigo-100" : "text-slate-400"}`}>{formatBytes(message.attachmentSize)}</span></span><Download size={15} className="shrink-0"/></button>}</div><div className="mt-1.5 flex items-center gap-1.5 px-1 text-[10px] text-slate-400">{timeLabel(message.createdAt)}{mine && (message.isRead ? <CheckCheck size={13} className="text-indigo-500"/> : <Check size={13}/>)}</div></div></div>; }) : <div className="flex h-full min-h-64 flex-col items-center justify-center text-center"><div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600"><MessageCircle size={25}/></div><p className="font-semibold text-slate-800">Your conversation starts here</p><p className="mt-1 text-sm text-slate-500">Say hello and introduce yourself.</p></div>}{typingUser && <div className="flex items-center gap-2 pl-1 text-xs text-slate-400"><span className="flex gap-0.5"><i className="h-1 w-1 animate-bounce rounded-full bg-slate-400"/><i className="h-1 w-1 animate-bounce rounded-full bg-slate-400 [animation-delay:100ms]"/><i className="h-1 w-1 animate-bounce rounded-full bg-slate-400 [animation-delay:200ms]"/></span>{activeThread.name.split(" ")[0]} is typing¦</div>}<div ref={messagesEndRef}/></div><form onSubmit={send} className="border-t border-slate-100 p-4 sm:px-6">{selectedAttachment && <div className="mb-3 flex items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50 px-3 py-2 text-xs text-indigo-800"><Paperclip size={14}/><span className="min-w-0 flex-1 truncate font-medium">{selectedAttachment.name}</span><span className="text-indigo-500">{formatBytes(selectedAttachment.size)}</span><button type="button" onClick={() => { setSelectedAttachment(null); if (attachmentInputRef.current) attachmentInputRef.current.value = ""; }} aria-label="Remove attachment" className="rounded p-1 hover:bg-indigo-100"><X size={14}/></button></div>}<div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 transition focus-within:border-indigo-300 focus-within:ring-2 focus-within:ring-indigo-100"><input ref={attachmentInputRef} type="file" className="hidden" onChange={handleAttachmentSelect}/><button type="button" onClick={() => attachmentInputRef.current?.click()} aria-label="Attach a file" title="Attach a file" className="rounded-xl p-2 text-slate-400 hover:bg-white hover:text-indigo-600"><Paperclip size={18}/></button><textarea rows={1} value={draft} onChange={(event) => updateDraft(event.target.value)} onBlur={() => socketRef.current?.emit("chat:typing", { conversationId: activeThread.conversationId, isTyping: false })} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(event); } }} placeholder="Write a message" className="max-h-28 min-h-10 flex-1 resize-y bg-transparent px-2 py-2 text-sm text-slate-700 outline-none placeholder:text-slate-400"/><span className="hidden pb-3 text-[10px] text-slate-400 sm:inline">Enter to send</span><button type="submit" disabled={(!draft.trim() && !selectedAttachment) || sending || messagesLoading} aria-label="Send message" className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"><Send size={16}/></button></div><p className="mt-2 px-1 text-[10px] text-slate-400">Keep your conversation professional and focused on the opportunity.</p></form></> : <div className="flex flex-1 flex-col items-center justify-center px-6 text-center"><div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600"><MessageCircle size={29}/></div><h2 className="text-lg font-semibold text-slate-900">Select a conversation</h2><p className="mt-1 max-w-sm text-sm leading-6 text-slate-500">Choose a conversation from your inbox to pick up where you left off.</p><div className="mt-5 flex items-center gap-2 rounded-full bg-slate-50 px-3 py-2 text-xs text-slate-500"><Circle size={8} className="fill-emerald-500 text-emerald-500"/> Online status updates in real time</div></div>}
            </section>
        </div>
        {groupWizardOpen && recruiter && <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-slate-950/45 p-3 backdrop-blur-[2px] sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) setGroupWizardOpen(false); }}>
            <section role="dialog" aria-modal="true" aria-labelledby="group-wizard-title" className="my-auto max-h-[92vh] w-full max-w-3xl overflow-hidden rounded-3xl bg-white shadow-2xl shadow-slate-950/20">
                <header className="flex items-start justify-between border-b border-slate-100 px-5 py-5 sm:px-7">
                    <div><div className="flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><Users size={18}/></span><span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700">Recruiter tools</span></div><h2 id="group-wizard-title" className="mt-3 text-xl font-bold text-slate-900">Create a candidate group</h2><p className="mt-1 text-sm text-slate-500">Choose a job to see which applicants qualify for its group chat.</p></div>
                    <button type="button" onClick={() => setGroupWizardOpen(false)} aria-label="Close group creation" className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><X size={19}/></button>
                </header>
                <div className="max-h-[calc(92vh-190px)] overflow-y-auto p-5 sm:p-7">
                    {!selectedGroupJob ? <>
                        <div className="mb-4 flex items-center justify-between"><h3 className="text-sm font-semibold text-slate-800">Your jobs with applicants</h3><span className="text-xs text-slate-400">{groupJobs.length} jobs</span></div>
                        {groupJobsLoading ? <LoadingList /> : groupJobsError ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{groupJobsError}<button type="button" onClick={openCreateGroupWizard} className="ml-2 font-semibold underline">Try again</button></div> : groupJobs.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center"><BriefcaseBusiness size={24} className="mx-auto text-slate-400"/><p className="mt-2 text-sm font-semibold text-slate-700">No applied jobs found</p><p className="mt-1 text-xs text-slate-500">Jobs will appear here after candidates apply.</p></div> : <div className="space-y-3">{groupJobs.map((job) => <button key={job.id} type="button" onClick={() => setSelectedGroupJob(job)} className="group flex w-full flex-col gap-4 rounded-2xl border border-slate-200 p-4 text-left transition hover:border-indigo-300 hover:bg-indigo-50/30 sm:flex-row sm:items-center sm:p-5">
                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 transition group-hover:bg-indigo-100 group-hover:text-indigo-600"><BriefcaseBusiness size={21}/></span>
                            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-900">{job.title}</span><span className="mt-1 block text-xs font-medium text-slate-500">{job.company}</span><span className="mt-2 flex items-center gap-1 text-xs text-slate-400"><MapPin size={13}/>{job.location}</span></span>
                            <span className="flex shrink-0 items-center gap-4 text-center"><span><span className="block text-sm font-bold text-slate-800">{job.applicants}</span><span className="mt-0.5 block text-[10px] text-slate-400">Applicants</span></span><span className="h-8 w-px bg-slate-200"/><span><span className="block text-sm font-bold text-emerald-700">{job.candidates.length}</span><span className="mt-0.5 block text-[10px] text-slate-400">Eligible</span></span><span className="ml-1 hidden text-indigo-600 sm:block"><ArrowLeft size={17} className="rotate-180"/></span></span>
                        </button>)}</div>}
                    </> : <>
                        <button type="button" onClick={() => setSelectedGroupJob(null)} className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800"><ArrowLeft size={15}/> Choose another job</button>
                        <div className="mb-5 flex items-start gap-3 rounded-2xl bg-slate-50 p-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm"><BriefcaseBusiness size={19}/></span><div className="min-w-0 flex-1"><h3 className="truncate text-sm font-bold text-slate-900">{selectedGroupJob.title}</h3><p className="mt-1 text-xs text-slate-500">{selectedGroupJob.company} · {selectedGroupJob.location}</p><p className="mt-2 text-[11px] text-slate-400">{selectedGroupJob.applicants} applicants · {selectedGroupJob.candidates.length} meet the chat requirements</p></div></div>
                        <div className="mb-3 flex items-start gap-2 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-xs leading-5 text-indigo-800"><ShieldCheck size={15} className="mt-0.5 shrink-0"/><p>A candidate is eligible if they are shortlisted, selected for an interview, or have completed an interview and are waiting for the result. The backend verifies eligibility when the group is created.</p></div>
                        <div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-semibold text-slate-800">Candidates added to this group</h3><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">{selectedGroupJob.candidates.length} eligible</span></div>
                        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">{selectedGroupJob.candidates.map((candidate) => <article key={candidate.id} className="flex items-start gap-3 p-4"><span className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-bold ${candidate.color}`}>{candidate.profileImage ? <img src={getAssetUrl(candidate.profileImage)} alt="" className="h-full w-full object-cover"/> : candidate.initials}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h4 className="text-sm font-semibold text-slate-800">{candidate.name}</h4><span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700"><UserRoundCheck size={11}/>{candidate.eligibilityReason}</span></div><p className="mt-1 truncate text-xs text-slate-500">{candidate.email || "Email not shared"} · {candidate.experience}</p><p className="mt-1 text-[11px] text-slate-400">{candidate.location}{candidate.interview ? ` · Interview ${candidate.interview}` : ""}</p>{candidate.skills.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{candidate.skills.slice(0, 5).map((skill) => <span key={skill} className="rounded-md bg-slate-100 px-2 py-1 text-[10px] text-slate-600">{skill}</span>)}</div>}</div></article>)}</div>
                        {!selectedGroupJob.candidates.length && <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center"><Users size={22} className="mx-auto text-slate-400"/><p className="mt-2 text-sm font-semibold text-slate-700">No eligible candidates yet</p><p className="mt-1 text-xs text-slate-500">Candidates appear here after meeting the interview requirements.</p></div>}
                    </>}
                </div>
                {selectedGroupJob && <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:justify-end sm:px-7"><button type="button" onClick={() => { setGroupWizardOpen(false); setSelectedGroupJob(null); }} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50">Cancel</button><button type="button" disabled={!selectedGroupJob.candidates.length || sending} onClick={openGroupChat} className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"><MessageCircle size={16}/>{sending ? "Creating…" : "Create group chat"}</button></footer>}
            </section>
        </div>}
    </div>;
}

function EmptyList({ text }) { return <div className="px-5 py-12 text-center"><div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400"><Search size={18}/></div><p className="text-sm text-slate-500">{text}</p></div>; }
function LoadingList() { return <div className="space-y-3 p-5" aria-label="Loading"><div className="h-12 animate-pulse rounded-xl bg-slate-100"/><div className="h-12 animate-pulse rounded-xl bg-slate-100"/><div className="h-12 animate-pulse rounded-xl bg-slate-100"/></div>; }
