import {
    ArrowLeft, CheckCheck, CircleCheck, Info, MessageCircle,
    MoreHorizontal, Paperclip, Search, Send, ShieldCheck, Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

const previewMembers = [
    { id: 1, name: "Aarav Mehta", title: "Product Designer", initials: "AM", color: "bg-violet-100 text-violet-700", time: "Interview completed Nov 28" },
    { id: 2, name: "Priya Sharma", title: "UX Designer", initials: "PS", color: "bg-rose-100 text-rose-700", time: "Interview completed Nov 27" },
    { id: 3, name: "Rohan Kapoor", title: "Senior Product Designer", initials: "RK", color: "bg-sky-100 text-sky-700", time: "Interview completed Nov 25" },
];

const initialMessages = [
    { id: 1, sender: "recruiter", name: "You", text: "Hi everyone! Thanks for taking the time to interview for this role. I created this group so I can share the next steps with you all.", time: "10:24 AM" },
    { id: 2, sender: "candidate", name: "Priya Sharma", initials: "PS", color: "bg-rose-100 text-rose-700", text: "Thanks for the update. It was great meeting the team!", time: "10:31 AM" },
    { id: 3, sender: "candidate", name: "Aarav Mehta", initials: "AM", color: "bg-violet-100 text-violet-700", text: "Looking forward to hearing about the next steps.", time: "10:36 AM" },
];

function Avatar({ member, size = "h-10 w-10" }) {
    return <div className={`${size} flex shrink-0 items-center justify-center rounded-full text-xs font-bold ${member.color}`}>{member.initials}</div>;
}

export default function RecruiterGroupChat() {
    const { jobId } = useParams();
    const navigate = useNavigate();
    const [messages, setMessages] = useState(initialMessages);
    const [draft, setDraft] = useState("");
    const [memberSearch, setMemberSearch] = useState("");
    const filteredMembers = useMemo(() => previewMembers.filter((member) =>
        `${member.name} ${member.title}`.toLowerCase().includes(memberSearch.toLowerCase())), [memberSearch]);

    const sendMessage = (event) => {
        event.preventDefault();
        const text = draft.trim();
        if (!text) return;
        setMessages((current) => [...current, {
            id: Date.now(), sender: "recruiter", name: "You", text,
            time: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
        }]);
        setDraft("");
    };

    return (
        <main className="mx-auto max-w-[1400px] px-4 py-5 sm:px-7 sm:py-8 lg:px-8">
            <button type="button" onClick={() => navigate(`/recruiter/jobs/${jobId}/applications`)} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-indigo-600">
                <ArrowLeft size={17} /> Back to applications
            </button>

            <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-indigo-700">Job group</span>
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">UI preview</span>
                    </div>
                    <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Senior Product Designer</h1>
                    <p className="mt-1 text-sm text-slate-500">Group conversation for candidates who completed an interview</p>
                </div>
                <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><Users size={19} /></span>
                    <div><p className="text-lg font-bold leading-5 text-slate-900">{previewMembers.length}</p><p className="mt-1 text-xs text-slate-500">eligible candidates</p></div>
                </div>
            </div>

            <div className="grid min-h-[650px] overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[300px_minmax(0,1fr)]">
                <aside className="border-b border-slate-200 bg-slate-50/70 lg:border-b-0 lg:border-r">
                    <div className="border-b border-slate-200 p-5">
                        <div className="flex items-center justify-between">
                            <div><h2 className="font-semibold text-slate-900">Group members</h2><p className="mt-1 text-xs text-slate-500">{previewMembers.length} candidates · you</p></div>
                            <button type="button" aria-label="Group options" className="rounded-lg p-2 text-slate-400 hover:bg-white hover:text-slate-700"><MoreHorizontal size={19} /></button>
                        </div>
                        <label className="mt-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                            <Search size={15} className="text-slate-400" />
                            <input value={memberSearch} onChange={(event) => setMemberSearch(event.target.value)} placeholder="Find a member" className="w-full bg-transparent text-xs outline-none placeholder:text-slate-400" />
                        </label>
                    </div>
                    <div className="space-y-1 p-3">
                        <div className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-100">
                            <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">You<span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" /></div>
                            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-800">You</p><p className="mt-0.5 text-xs text-slate-500">Recruiter · Group admin</p></div>
                            <ShieldCheck size={16} className="text-indigo-500" />
                        </div>
                        {filteredMembers.map((member) => (
                            <div key={member.id} className="flex items-center gap-3 rounded-2xl p-3 transition hover:bg-white">
                                <Avatar member={member} />
                                <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-800">{member.name}</p><p className="mt-0.5 truncate text-xs text-slate-500">{member.title}</p></div>
                                <CircleCheck size={15} className="shrink-0 text-emerald-500" />
                            </div>
                        ))}
                        {filteredMembers.length === 0 && <p className="px-3 py-6 text-center text-xs text-slate-400">No members match your search.</p>}
                    </div>
                    <div className="mx-4 mb-4 flex gap-2 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-xs leading-5 text-indigo-800">
                        <Info size={15} className="mt-0.5 shrink-0" />
                        <p>Only shortlisted candidates with a completed interview can access this group.</p>
                    </div>
                </aside>

                <section className="flex min-h-[560px] flex-col">
                    <header className="flex items-center justify-between border-b border-slate-100 px-4 py-4 sm:px-6">
                        <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><MessageCircle size={19} /></div>
                            <div className="min-w-0"><h2 className="truncate font-semibold text-slate-900">Senior Product Designer · Candidates</h2><p className="mt-0.5 text-xs text-slate-500">{previewMembers.length + 1} participants</p></div>
                        </div>
                        <button type="button" className="hidden rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 sm:inline-flex sm:items-center sm:gap-2"><Users size={15} /> View members</button>
                    </header>

                    <div className="flex flex-1 flex-col gap-5 overflow-y-auto bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-50/40 via-white to-white px-4 py-6 sm:px-7">
                        <div className="mx-auto flex max-w-md items-start gap-2.5 rounded-2xl border border-indigo-100 bg-indigo-50/80 px-4 py-3 text-xs leading-5 text-indigo-800">
                            <ShieldCheck size={16} className="mt-0.5 shrink-0" />
                            This group is for candidates who have completed an interview for this job.
                        </div>
                        <div className="my-1 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400"><span className="h-px flex-1 bg-slate-200" />Today<span className="h-px flex-1 bg-slate-200" /></div>
                        {messages.map((message) => {
                            const mine = message.sender === "recruiter";
                            return <div key={message.id} className={`flex items-end gap-2.5 ${mine ? "justify-end" : "justify-start"}`}>
                                {!mine && <Avatar member={message} size="h-8 w-8" />}
                                <div className={`max-w-[min(85%,520px)] ${mine ? "items-end" : "items-start"}`}>
                                    {!mine && <p className="mb-1 ml-1 text-[11px] font-semibold text-slate-500">{message.name}</p>}
                                    <div className={`rounded-2xl px-4 py-3 text-sm leading-6 ${mine ? "rounded-br-md bg-indigo-600 text-white" : "rounded-bl-md border border-slate-100 bg-white text-slate-700 shadow-sm"}`}>{message.text}</div>
                                    <div className={`mt-1 flex items-center gap-1 text-[10px] text-slate-400 ${mine ? "justify-end" : ""}`}><span>{message.time}</span>{mine && <CheckCheck size={13} className="text-indigo-400" />}</div>
                                </div>
                            </div>;
                        })}
                    </div>

                    <form onSubmit={sendMessage} className="border-t border-slate-100 bg-white p-4 sm:px-6 sm:py-5">
                        <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 transition focus-within:border-indigo-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-indigo-50">
                            <button type="button" aria-label="Attach a file" className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white hover:text-indigo-600"><Paperclip size={18} /></button>
                            <textarea value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); sendMessage(event); } }} rows={1} placeholder="Write a message to the group…" className="max-h-28 min-h-9 flex-1 resize-y bg-transparent py-2 text-sm text-slate-700 outline-none placeholder:text-slate-400" />
                            <button type="submit" disabled={!draft.trim()} aria-label="Send message" className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"><Send size={16} /></button>
                        </div>
                        <p className="mt-2 text-center text-[10px] text-slate-400">Enter to send · Shift + Enter for a new line</p>
                    </form>
                </section>
            </div>
        </main>
    );
}
