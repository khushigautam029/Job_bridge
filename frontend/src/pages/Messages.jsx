import {
    ArrowLeft, Check, CheckCheck, CheckCircle2, ChevronDown,
    Circle, Clock3, MessageCircle, MoreHorizontal, Paperclip, Search, Send,
    ShieldCheck, Sparkles, Video, X,
} from "lucide-react";
import { useMemo, useState } from "react";

const initialThreads = [
    { id: "t1", name: "Maya Patel", company: "Northstar Labs", role: "Product Designer", initials: "MP", color: "bg-violet-100 text-violet-700", online: true, unread: 2, status: "Accepted", last: "I’ve shared the updated portfolio. Looking forward to your thoughts!", time: "10:42 AM", messages: [
        { from: "them", text: "Hi Alex, thanks for applying to our Product Designer role. Your portfolio really stood out to our team.", time: "10:18 AM" },
        { from: "me", text: "Thank you, Maya! I’m excited to learn more about the team and the role.", time: "10:24 AM", read: true },
        { from: "them", text: "We’d love to chat about your approach to building accessible design systems. Do you have time this week?", time: "10:31 AM" },
        { from: "me", text: "Absolutely. I’ve shared the updated portfolio. Looking forward to your thoughts!", time: "10:42 AM", read: false },
    ] },
    { id: "t2", name: "Jordan Lee", company: "Cedar & Co.", role: "Senior UX Designer", initials: "JL", color: "bg-amber-100 text-amber-700", online: false, unread: 0, status: "Accepted", last: "Thursday at 2 works perfectly. Talk soon!", time: "Yesterday", messages: [
        { from: "them", text: "Hi Alex! We’d like to set up a quick conversation about the Senior UX Designer opening.", time: "Yesterday" },
        { from: "me", text: "That sounds great. What does your availability look like?", time: "Yesterday", read: true },
        { from: "them", text: "Thursday at 2 works perfectly. Talk soon!", time: "Yesterday" },
    ] },
];

const initialCandidates = [
    { id: "c1", name: "Alex Morgan", company: "Brightside Studio", role: "Frontend Engineer", initials: "AM", color: "bg-sky-100 text-sky-700", online: true, unread: 1, status: "Accepted", last: "I can walk you through the project in more detail.", time: "9:18 AM", messages: [{ from: "them", text: "Thanks for connecting, Sam. Your experience with React and design systems looks like a strong fit.", time: "9:05 AM" }, { from: "me", text: "I can walk you through the project in more detail.", time: "9:18 AM", read: false }] },
];

const available = [
    { id: "a1", name: "Priya Shah", company: "Fable Health", role: "Product Designer", initials: "PS", color: "bg-rose-100 text-rose-700", status: "Shortlisted", detail: "Your application has been shortlisted" },
    { id: "a2", name: "Daniel Kim", company: "Orbit Analytics", role: "UX Researcher", initials: "DK", color: "bg-cyan-100 text-cyan-700", status: "Interview", detail: "Interview completed · Application active" },
    { id: "a3", name: "Sofia Reyes", company: "Juniper Works", role: "Product Designer", initials: "SR", color: "bg-emerald-100 text-emerald-700", status: "Interview", detail: "Interview scheduled for Dec 4" },
];

const statusTone = { Accepted: "bg-emerald-50 text-emerald-700", Pending: "bg-amber-50 text-amber-700", Declined: "bg-slate-100 text-slate-500", Shortlisted: "bg-indigo-50 text-indigo-700", Interview: "bg-sky-50 text-sky-700" };

function Avatar({ item, size = "h-11 w-11" }) {
    return <div className={`relative flex ${size} shrink-0 items-center justify-center rounded-full text-sm font-semibold ${item.color}`}>{item.initials}{item.online && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />}</div>;
}

export default function Messages({ recruiter = false }) {
    const [tab, setTab] = useState(recruiter ? "conversations" : "available");
    const [threads, setThreads] = useState(recruiter ? initialCandidates : initialThreads);
    const [requests, setRequests] = useState(recruiter ? [
        { id: "r1", name: "Taylor Brooks", company: "Brightside Studio", role: "Frontend Engineer", initials: "TB", color: "bg-fuchsia-100 text-fuchsia-700", status: "Pending", applicationStatus: "Shortlisted", detail: "Shortlisted · Applied Nov 26" },
        { id: "r2", name: "Jamie Chen", company: "Brightside Studio", role: "Frontend Engineer", initials: "JC", color: "bg-orange-100 text-orange-700", status: "Pending", applicationStatus: "Interview", detail: "Interview completed · Applied Nov 22" },
    ] : available.map((item, index) => ({ ...item, status: ["Available", "Pending", "Declined"][index] })));
    const [activeId, setActiveId] = useState(null);
    const [search, setSearch] = useState("");
    const [draft, setDraft] = useState("");
    const [filter, setFilter] = useState("All");
    const [toast, setToast] = useState("");
    const activeThread = threads.find((thread) => thread.id === activeId);
    const visibleThreads = useMemo(() => threads.filter((thread) => (filter === "All" || (filter === "Unread" && thread.unread > 0)) && `${thread.name} ${thread.company} ${thread.role}`.toLowerCase().includes(search.toLowerCase())), [threads, filter, search]);
    const visibleRequests = requests.filter((item) => (recruiter ? item.status === "Pending" : item.status !== "Accepted") && `${item.name} ${item.company} ${item.role}`.toLowerCase().includes(search.toLowerCase()));
    const notify = (text) => { setToast(text); window.setTimeout(() => setToast(""), 2400); };

    const send = (event) => {
        event.preventDefault();
        if (!draft.trim() || !activeThread) return;
        const message = { from: "me", text: draft.trim(), time: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }), read: false };
        setThreads((current) => current.map((thread) => thread.id === activeId ? { ...thread, last: message.text, time: "Now", messages: [...thread.messages, message] } : thread));
        setDraft("");
    };

    const updateRequest = (id, status) => {
        const request = requests.find((item) => item.id === id);
        setRequests((current) => current.map((item) => item.id === id ? { ...item, status } : item));
        if (status === "Accepted" && request) {
            setThreads((current) => [...current, { ...request, unread: 0, online: false, time: "New chat", last: "You’re connected. Say hello!", messages: [] }]);
            setTab("conversations");
        }
        notify(status === "Accepted" ? "Request accepted" : status === "Declined" ? "Request declined" : "Chat request sent");
    };

    const startRequest = (item) => updateRequest(item.id, "Pending");

    return <div className="mx-auto max-w-[1360px] pb-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div><h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Messages</h1><p className="mt-1 text-sm text-slate-500">{recruiter ? "Connect with candidates and keep every conversation moving." : "Connect with hiring teams and keep your conversations in one place."}</p></div>
            <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 sm:flex"><ShieldCheck size={15} className="text-emerald-600" /> Private conversations</div>
        </div>
        <div className="grid min-h-[650px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[350px_minmax(0,1fr)]">
            <aside className={`${activeThread ? "hidden lg:flex" : "flex"} min-h-[650px] flex-col border-r border-slate-100`}>
                <div className="border-b border-slate-100 px-5 pt-5">
                    <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold text-slate-900">Inbox</h2><button onClick={() => setSearch("")} title="Clear search" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><MoreHorizontal size={19} /></button></div>
                    <div className="relative mb-4"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search people or companies" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100" /></div>
                    <div className="flex gap-1">{(recruiter ? [["conversations", "Conversations"], ["requests", `Requests${requests.filter((r) => r.status === "Pending").length ? ` · ${requests.filter((r) => r.status === "Pending").length}` : ""}`]] : [["available", "Available to chat"], ["conversations", "My conversations"]]).map(([id, label]) => <button key={id} onClick={() => { setTab(id); setActiveId(null); }} className={`flex-1 border-b-2 px-1 pb-3 text-xs font-semibold transition sm:text-sm ${tab === id ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-700"}`}>{label}</button>)}</div>
                </div>
                {tab === "conversations" ? <><div className="flex items-center justify-between px-5 py-3"><span className="text-xs font-medium text-slate-500">{visibleThreads.length} conversations</span><button onClick={() => setFilter(filter === "All" ? "Unread" : "All")} className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium ${filter === "Unread" ? "bg-indigo-50 text-indigo-700" : "text-slate-500 hover:bg-slate-100"}`}>Unread <ChevronDown size={13} /></button></div><div className="flex-1 overflow-y-auto">{visibleThreads.map((thread) => <button key={thread.id} onClick={() => { setActiveId(thread.id); setThreads((current) => current.map((item) => item.id === thread.id ? { ...item, unread: 0 } : item)); }} className={`flex w-full gap-3 border-l-2 px-5 py-4 text-left transition hover:bg-slate-50 ${activeId === thread.id ? "border-indigo-600 bg-indigo-50/50" : "border-transparent"}`}><Avatar item={thread} /><span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold text-slate-800">{thread.name}</span><span className="shrink-0 text-[11px] text-slate-400">{thread.time}</span></span><span className="mt-0.5 block truncate text-xs font-medium text-slate-500">{thread.company} · {thread.role}</span><span className="mt-1.5 flex items-center justify-between gap-2"><span className="truncate text-xs text-slate-500">{thread.last}</span>{thread.unread > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white">{thread.unread}</span>}</span></span></button>)}{!visibleThreads.length && <EmptyList text="No conversations found" />}</div></> : <div className="flex-1 overflow-y-auto p-4">{recruiter && <div className="mb-3 flex items-center gap-2 rounded-xl bg-indigo-50 p-3 text-xs leading-5 text-indigo-800"><Sparkles size={15} className="shrink-0" /> Review requests from candidates whose applications are active.</div>}{visibleRequests.map((item) => <article key={item.id} className="mb-3 rounded-xl border border-slate-200 p-4"><div className="flex items-start gap-3"><Avatar item={item} size="h-10 w-10"/><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><h3 className="truncate text-sm font-semibold text-slate-800">{recruiter ? item.name : item.company}</h3>{item.status !== "Available" && <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${statusTone[item.status]}`}>{item.status}</span>}</div><p className="mt-0.5 truncate text-xs text-slate-500">{recruiter ? `${item.role} · ${item.company}` : `${item.name} · ${item.role}`}</p><span className={`mt-2 inline-flex rounded-full px-2 py-1 text-[10px] font-semibold ${statusTone[item.status] || statusTone.Shortlisted}`}>{recruiter ? item.status : item.status === "Available" ? item.detail.split(" · ")[0] : item.status}</span>{recruiter && item.applicationStatus && <span className="ml-2 inline-flex rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">{item.applicationStatus}</span>}<p className="mt-2 text-xs text-slate-500">{item.detail}</p></div></div>{recruiter ? <div className="mt-3 flex gap-2"><button onClick={() => updateRequest(item.id, "Accepted")} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"><Check size={14}/> Accept</button><button onClick={() => updateRequest(item.id, "Declined")} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"><X size={14}/></button></div> : item.status === "Available" ? <button onClick={() => startRequest(item)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700"><MessageCircle size={14} /> Request to chat</button> : item.status === "Pending" ? <div className="mt-3 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800"><Clock3 size={14} /> Waiting for recruiter approval</div> : null}</article>)}{!visibleRequests.length && <EmptyList text={recruiter ? "No new requests" : "No eligible companies found"} />}</div>}
            </aside>
            <section className={`${activeThread ? "flex" : "hidden lg:flex"} min-h-[650px] flex-col bg-white`}>
                {activeThread ? <><header className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-6"><button onClick={() => setActiveId(null)} aria-label="Back to inbox" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"><ArrowLeft size={18}/></button><Avatar item={activeThread} size="h-10 w-10"/><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><h2 className="truncate text-sm font-semibold text-slate-900">{activeThread.name}</h2><span className={`hidden rounded-full px-2 py-0.5 text-[10px] font-semibold sm:inline-flex ${statusTone.Accepted}`}>{activeThread.status}</span></div><p className="truncate text-xs text-slate-500">{activeThread.company} · {activeThread.role} <span className="mx-1">·</span><span className={activeThread.online ? "text-emerald-600" : "text-slate-400"}>{activeThread.online ? "Online" : "Offline"}</span></p></div><button onClick={() => notify("Video calls are coming soon")} aria-label="Start video call" className="hidden rounded-lg p-2 text-slate-500 hover:bg-slate-100 sm:block"><Video size={18}/></button><button onClick={() => notify("Conversation details are coming soon")} aria-label="More conversation options" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><MoreHorizontal size={19}/></button></header><div className="flex items-center justify-center gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-[11px] text-slate-500"><ShieldCheck size={14} className="text-emerald-600"/> This conversation is private and linked to an active application</div><div className="flex-1 space-y-5 overflow-y-auto px-4 py-6 sm:px-8">{activeThread.messages.length ? activeThread.messages.map((message, index) => <div key={`${index}-${message.time}`} className={`flex ${message.from === "me" ? "justify-end" : "justify-start"}`}><div className={`max-w-[85%] sm:max-w-[72%] ${message.from === "me" ? "items-end" : "items-start"} flex flex-col`}><div className={`rounded-2xl px-4 py-3 text-sm leading-6 ${message.from === "me" ? "rounded-br-md bg-indigo-600 text-white" : "rounded-bl-md bg-slate-100 text-slate-700"}`}>{message.text}</div><div className="mt-1.5 flex items-center gap-1.5 px-1 text-[10px] text-slate-400">{message.time}{message.from === "me" && (message.read ? <CheckCheck size={13} className="text-indigo-500"/> : <Check size={13}/>)}</div></div></div>) : <div className="flex h-full min-h-64 flex-col items-center justify-center text-center"><div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600"><MessageCircle size={25}/></div><p className="font-semibold text-slate-800">Your conversation starts here</p><p className="mt-1 text-sm text-slate-500">Say hello and introduce yourself.</p></div>}<div className="flex items-center gap-2 pl-1 text-xs text-slate-400"><span className="flex gap-0.5"><i className="h-1 w-1 animate-bounce rounded-full bg-slate-400"/><i className="h-1 w-1 animate-bounce rounded-full bg-slate-400 [animation-delay:100ms]"/><i className="h-1 w-1 animate-bounce rounded-full bg-slate-400 [animation-delay:200ms]"/></span>{activeThread.online ? `${activeThread.name.split(" ")[0]} is online` : "Messages are delivered when they’re back online"}</div></div><form onSubmit={send} className="border-t border-slate-100 p-4 sm:px-6"><div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 transition focus-within:border-indigo-300 focus-within:ring-2 focus-within:ring-indigo-100"><button type="button" onClick={() => notify("Attachments are coming soon")} aria-label="Attach a file" className="rounded-xl p-2 text-slate-400 hover:bg-white hover:text-indigo-600"><Paperclip size={18}/></button><textarea rows={1} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(event); } }} placeholder="Write a message…" className="max-h-28 min-h-10 flex-1 resize-y bg-transparent px-2 py-2 text-sm text-slate-700 outline-none placeholder:text-slate-400"/><span className="hidden pb-3 text-[10px] text-slate-400 sm:inline">Enter to send</span><button type="submit" disabled={!draft.trim()} aria-label="Send message" className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"><Send size={16}/></button></div><p className="mt-2 px-1 text-[10px] text-slate-400">Keep your conversation professional and focused on the opportunity.</p></form></> : <div className="flex flex-1 flex-col items-center justify-center px-6 text-center"><div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600"><MessageCircle size={29}/></div><h2 className="text-lg font-semibold text-slate-900">Select a conversation</h2><p className="mt-1 max-w-sm text-sm leading-6 text-slate-500">Choose a conversation from your inbox to pick up where you left off.</p><div className="mt-5 flex items-center gap-2 rounded-full bg-slate-50 px-3 py-2 text-xs text-slate-500"><Circle size={8} className="fill-emerald-500 text-emerald-500"/> Online status updates in real time</div></div>}
            </section>
        </div>
        {toast && <div role="status" className="fixed bottom-5 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-lg"><CheckCircle2 size={17} className="text-emerald-400"/>{toast}</div>}
    </div>;
}

function EmptyList({ text }) { return <div className="px-5 py-12 text-center"><div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400"><Search size={18}/></div><p className="text-sm text-slate-500">{text}</p></div>; }
