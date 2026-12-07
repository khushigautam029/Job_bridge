import {
    ArrowUpRight,
    Check,
    Clapperboard,
    Heart,
    MessageCircle,
    Play,
    Plus,
    Send,
    Share2,
    Sparkles,
    Upload,
    X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

const demoShorts = [
    {
        id: "short-1",
        recruiterId: "northstar",
        recruiter: "Northstar Studio",
        initials: "NS",
        role: "Talent team",
        time: "2h ago",
        caption: "A little look inside our creative studio ✨ We’re growing the product design team — come build with us.",
        tags: ["#LifeAtNorthstar", "#Design"],
        image:
            "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=800&q=85",
        color: "from-violet-950 via-fuchsia-900 to-indigo-950",
        likes: 128,
        comments: [
            { id: "comment-1", author: "Maya R.", initials: "MR", text: "The workspace looks amazing!", own: false },
        ],
    },
    {
        id: "short-2",
        recruiterId: "brightpath",
        recruiter: "Brightpath Tech",
        initials: "BT",
        role: "People & Culture",
        time: "Yesterday",
        caption: "Meet the people behind the product. Real problems, kind teammates, and plenty of coffee ☕",
        tags: ["#TeamBrightpath", "#Engineering"],
        image:
            "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=800&q=85",
        color: "from-sky-950 via-blue-900 to-indigo-950",
        likes: 86,
        comments: [
            { id: "comment-2", author: "Arjun K.", initials: "AK", text: "Love the team energy!", own: false },
        ],
    },
    {
        id: "short-3",
        recruiterId: "current-recruiter",
        recruiter: "Your team",
        initials: "YT",
        role: "Recruiter",
        time: "3 days ago",
        caption: "Our team is building something meaningful. Take a peek at what makes our culture special.",
        tags: ["#OurCulture", "#NowHiring"],
        image:
            "https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=800&q=85",
        color: "from-emerald-950 via-teal-900 to-slate-950",
        likes: 42,
        comments: [],
    },
];

const getStoredUser = () => {
    try {
        return JSON.parse(
            localStorage.getItem("user") || sessionStorage.getItem("user") || "null"
        );
    } catch {
        return null;
    }
};

const Shorts = ({ role }) => {
    const [user] = useState(getStoredUser);
    const recruiterName =
        user?.name || (role === "RECRUITER" ? "Your company" : "Recruiter");
    const recruiterId = user?._id || "current-recruiter";
    const isRecruiter = role === "RECRUITER";
    const videoObjectUrls = useRef(new Set());

    const [shorts, setShorts] = useState(() =>
        isRecruiter
            ? demoShorts
                .filter((short) => short.recruiterId === "current-recruiter")
                .map((short) => ({ ...short, recruiter: recruiterName }))
            : demoShorts
    );
    const [likedShorts, setLikedShorts] = useState([]);
    const [commentDrafts, setCommentDrafts] = useState({});
    const [editingComment, setEditingComment] = useState(null);
    const [editDraft, setEditDraft] = useState("");
    const [composerOpen, setComposerOpen] = useState(false);
    const [caption, setCaption] = useState("");
    const [videoUrl, setVideoUrl] = useState("");
    const [videoFileName, setVideoFileName] = useState("");
    const [shareShort, setShareShort] = useState(null);
    const [copied, setCopied] = useState(false);
    const [formError, setFormError] = useState("");

    useEffect(
        () => () => {
            videoObjectUrls.current.forEach((url) => URL.revokeObjectURL(url));
            videoObjectUrls.current.clear();
        },
        []
    );

    const updateComments = (shortId, update) => {
        setShorts((current) =>
            current.map((short) =>
                short.id === shortId
                    ? { ...short, comments: update(short.comments) }
                    : short
            )
        );
    };

    const addComment = (shortId) => {
        const text = (commentDrafts[shortId] || "").trim();
        if (!text) return;
        updateComments(shortId, (comments) => [
            ...comments,
            {
                id: `comment-${Date.now()}`,
                author: "You",
                initials: user?.name?.slice(0, 2).toUpperCase() || "YO",
                text,
                own: true,
            },
        ]);
        setCommentDrafts((current) => ({ ...current, [shortId]: "" }));
    };

    const saveComment = (shortId, commentId) => {
        const text = editDraft.trim();
        if (!text) return;
        updateComments(shortId, (comments) =>
            comments.map((comment) =>
                comment.id === commentId ? { ...comment, text } : comment
            )
        );
        setEditingComment(null);
        setEditDraft("");
    };

    const addShort = (event) => {
        event.preventDefault();
        if (!caption.trim()) {
            setFormError("Add a caption to share your short.");
            return;
        }

        const nextShort = {
            id: `short-${Date.now()}`,
            recruiterId,
            recruiter: recruiterName,
            initials: recruiterName.slice(0, 2).toUpperCase(),
            role: "Recruiter",
            time: "Just now",
            caption: caption.trim(),
            tags: [],
            image: "",
            videoUrl: videoUrl.trim(),
            color: "from-violet-950 via-indigo-900 to-slate-950",
            likes: 0,
            comments: [],
        };
        setShorts((current) => [nextShort, ...current]);
        setCaption("");
        setVideoUrl("");
        setVideoFileName("");
        setFormError("");
        setComposerOpen(false);
    };

    const handleVideoSelection = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        if (videoFileName && videoUrl.startsWith("blob:")) {
            URL.revokeObjectURL(videoUrl);
            videoObjectUrls.current.delete(videoUrl);
        }
        const url = URL.createObjectURL(file);
        videoObjectUrls.current.add(url);
        setVideoUrl(url);
        setVideoFileName(file.name);
    };

    const clearVideoSelection = () => {
        if (videoFileName && videoUrl.startsWith("blob:")) {
            URL.revokeObjectURL(videoUrl);
            videoObjectUrls.current.delete(videoUrl);
        }
        setVideoFileName("");
        setVideoUrl("");
    };

    const removeShort = (short) => {
        if (short.videoUrl?.startsWith("blob:")) {
            URL.revokeObjectURL(short.videoUrl);
            videoObjectUrls.current.delete(short.videoUrl);
        }
        setShorts((current) => current.filter((item) => item.id !== short.id));
    };

    const openShare = (short) => {
        setShareShort(short);
        setCopied(false);
    };

    const copyShareLink = async () => {
        const link = `${window.location.origin}/candidate/shorts#${shareShort.id}`;
        try {
            await navigator.clipboard.writeText(link);
        } catch {
            // Keep the share link visible so it can still be selected and copied manually.
        }
        setCopied(true);
    };

    const visibleShorts = isRecruiter
        ? shorts.filter((short) => short.recruiterId === recruiterId || short.recruiterId === "current-recruiter")
        : shorts;

    return (
        <div className="mx-auto min-h-[calc(100vh-9rem)] max-w-[1120px] pb-10">
            <header className="mb-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-lg shadow-indigo-200">
                        <Clapperboard size={21} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Shorts</h1>
                        <p className="text-sm text-slate-500">
                            {isRecruiter ? "Your team stories, all in one place." : "Meet the people behind your next opportunity."}
                        </p>
                    </div>
                </div>
                {isRecruiter && (
                    <button
                        type="button"
                        onClick={() => setComposerOpen(true)}
                        className="inline-flex shrink-0 items-center gap-2 rounded-full bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                    >
                        <Plus size={17} />
                        <span className="hidden sm:inline">Create short</span>
                        <span className="sm:hidden">Create</span>
                    </button>
                )}
            </header>

            {!isRecruiter && (
                <section className="mb-6 rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm sm:px-6">
                    <div className="mb-3 flex items-center gap-2">
                        <Sparkles size={16} className="text-fuchsia-500" />
                        <h2 className="text-sm font-bold text-slate-800">Discover teams</h2>
                        <span className="text-xs text-slate-400">Stories from recruiters</span>
                    </div>
                    <div className="flex gap-5 overflow-x-auto pb-1">
                        {demoShorts.map((short) => (
                            <button
                                key={short.recruiterId}
                                type="button"
                                onClick={() => document.getElementById(short.id)?.scrollIntoView({ behavior: "smooth", block: "center" })}
                                className="group flex w-[72px] shrink-0 flex-col items-center gap-1.5"
                            >
                                <span className="rounded-full bg-gradient-to-tr from-amber-400 via-fuchsia-500 to-violet-600 p-[2px] transition group-hover:scale-105">
                                    <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white bg-indigo-50 text-xs font-extrabold text-indigo-700">
                                        {short.initials}
                                    </span>
                                </span>
                                <span className="w-full truncate text-center text-[11px] font-medium text-slate-600">{short.recruiter}</span>
                            </button>
                        ))}
                    </div>
                </section>
            )}

            <div className="mb-4 flex items-center justify-between">
                <div>
                    <h2 className="text-lg font-bold text-slate-900">{isRecruiter ? "Your videos" : "For you"}</h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                        {isRecruiter ? "Manage the shorts you’ve shared with candidates." : "Scroll into a new team and their workplace."}
                    </p>
                </div>
                <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-500 shadow-sm">
                    {visibleShorts.length} {visibleShorts.length === 1 ? "short" : "shorts"}
                </span>
            </div>

            {visibleShorts.length ? (
                <div className="space-y-7">
                    {visibleShorts.map((short) => {
                        const liked = likedShorts.includes(short.id);
                        return (
                            <article
                                id={short.id}
                                key={short.id}
                                className="mx-auto flex max-w-[900px] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm shadow-slate-200/70 md:flex-row"
                            >
                                <div className={`group relative aspect-[9/16] w-full shrink-0 overflow-hidden bg-gradient-to-br ${short.color} md:aspect-auto md:h-[min(72vh,680px)] md:w-[390px]`}>
                                    {short.videoUrl ? (
                                        <video
                                            src={short.videoUrl}
                                            controls
                                            playsInline
                                            className="absolute inset-0 h-full w-full bg-black object-cover"
                                            aria-label={`${short.recruiter}'s short`}
                                        />
                                    ) : (
                                        short.image && (
                                            <img
                                                src={short.image}
                                                alt=""
                                                className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]"
                                            />
                                        )
                                    )}
                                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/80" />
                                    <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full border border-white/20 bg-black/25 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md">
                                        <Play size={11} fill="currentColor" />
                                        SHORT
                                    </div>
                                    {isRecruiter && (
                                        <button
                                            type="button"
                                            onClick={() => removeShort(short)}
                                            className="absolute right-4 top-4 rounded-full border border-white/20 bg-black/25 p-2 text-white backdrop-blur-md transition hover:bg-rose-600"
                                            aria-label="Remove short"
                                        >
                                            <X size={16} />
                                        </button>
                                    )}

                                    <div className="absolute bottom-5 left-4 right-[4.5rem] text-white">
                                        <div className="mb-3 flex items-center gap-2.5">
                                            <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white/80 bg-indigo-600 text-[11px] font-bold">
                                                {short.initials}
                                            </span>
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-bold drop-shadow">{short.recruiter}</p>
                                                <p className="text-[11px] text-white/75">{short.role} · {short.time}</p>
                                            </div>
                                        </div>
                                        <p className="line-clamp-3 text-sm leading-5 drop-shadow-md">{short.caption}</p>
                                        {short.tags.length > 0 && (
                                            <p className="mt-2 truncate text-xs font-semibold text-white/90">{short.tags.join(" ")}</p>
                                        )}
                                    </div>

                                    <div className="absolute bottom-5 right-3 flex flex-col items-center gap-4 text-white">
                                        <button
                                            type="button"
                                            onClick={() => setLikedShorts((current) => liked ? current.filter((id) => id !== short.id) : [...current, short.id])}
                                            className={`flex flex-col items-center gap-1 drop-shadow transition hover:scale-110 ${liked ? "text-rose-400" : "text-white"}`}
                                            aria-pressed={liked}
                                            aria-label={liked ? "Unlike short" : "Like short"}
                                        >
                                            <Heart size={25} fill={liked ? "currentColor" : "none"} />
                                            <span className="text-[11px] font-bold">{short.likes + (liked ? 1 : 0)}</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => document.getElementById(`comments-${short.id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" })}
                                            className="flex flex-col items-center gap-1 drop-shadow transition hover:scale-110"
                                            aria-label="View comments"
                                        >
                                            <MessageCircle size={24} />
                                            <span className="text-[11px] font-bold">{short.comments.length}</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => openShare(short)}
                                            className="flex flex-col items-center gap-1 drop-shadow transition hover:scale-110"
                                            aria-label="Share short"
                                        >
                                            <Share2 size={23} />
                                            <span className="text-[11px] font-bold">Share</span>
                                        </button>
                                    </div>
                                </div>

                                <div className="flex min-h-[440px] min-w-0 flex-1 flex-col md:min-h-0">
                                    <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
                                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-extrabold text-indigo-700">
                                            {short.initials}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-bold text-slate-900">{short.recruiter}</p>
                                            <p className="text-xs text-slate-500">{short.role} · {short.time}</p>
                                        </div>
                                        <button type="button" onClick={() => openShare(short)} className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600" aria-label="Share short">
                                            <ArrowUpRight size={19} />
                                        </button>
                                    </div>

                                    <div id={`comments-${short.id}`} className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
                                        <div className="flex items-start gap-3">
                                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-bold text-indigo-700">{short.initials}</div>
                                            <div className="min-w-0 flex-1">
                                                <p className="text-sm leading-6 text-slate-700"><span className="mr-1.5 font-bold text-slate-900">{short.recruiter}</span>{short.caption}</p>
                                                {short.tags.length > 0 && <p className="mt-1 text-xs font-semibold text-indigo-600">{short.tags.join(" ")}</p>}
                                            </div>
                                        </div>

                                        {short.comments.length === 0 && (
                                            <div className="flex h-32 flex-col items-center justify-center text-center">
                                                <MessageCircle size={23} className="text-slate-300" />
                                                <p className="mt-2 text-sm font-semibold text-slate-600">Start the conversation</p>
                                                <p className="mt-1 text-xs text-slate-400">Be the first to comment on this short.</p>
                                            </div>
                                        )}
                                        {short.comments.map((comment) => (
                                            <div key={comment.id} className="flex items-start gap-3">
                                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">{comment.initials}</div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-xs font-bold text-slate-800">{comment.author}</span>
                                                        {comment.own && editingComment !== `${short.id}:${comment.id}` && (
                                                            <button type="button" onClick={() => { setEditingComment(`${short.id}:${comment.id}`); setEditDraft(comment.text); }} className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800">Edit</button>
                                                        )}
                                                    </div>
                                                    {editingComment === `${short.id}:${comment.id}` ? (
                                                        <div className="mt-1 flex gap-2">
                                                            <input value={editDraft} onChange={(event) => setEditDraft(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-indigo-400" aria-label="Edit your comment" />
                                                            <button type="button" onClick={() => saveComment(short.id, comment.id)} className="rounded-lg bg-indigo-600 px-2 text-white hover:bg-indigo-700" aria-label="Save comment"><Check size={14} /></button>
                                                            <button type="button" onClick={() => setEditingComment(null)} className="rounded-lg bg-slate-100 px-2 text-slate-500 hover:bg-slate-200" aria-label="Cancel edit"><X size={14} /></button>
                                                        </div>
                                                    ) : (
                                                        <p className="mt-0.5 break-words text-sm leading-5 text-slate-600">{comment.text}</p>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {!isRecruiter && (
                                        <form className="border-t border-slate-100 px-4 py-3 sm:px-5" onSubmit={(event) => { event.preventDefault(); addComment(short.id); }}>
                                            <div className="flex items-center gap-2.5">
                                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">YO</div>
                                                <input
                                                    value={commentDrafts[short.id] || ""}
                                                    onChange={(event) => setCommentDrafts((current) => ({ ...current, [short.id]: event.target.value }))}
                                                    placeholder="Add a comment..."
                                                    className="min-w-0 flex-1 rounded-full bg-slate-50 px-4 py-2.5 text-sm text-slate-700 outline-none ring-indigo-200 transition placeholder:text-slate-400 focus:ring-2"
                                                    aria-label={`Comment on ${short.recruiter}'s short`}
                                                />
                                                <button type="submit" className="rounded-full p-2 text-indigo-600 transition hover:bg-indigo-50" aria-label="Post comment">
                                                    <Send size={17} />
                                                </button>
                                            </div>
                                        </form>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </div>
            ) : (
                <div className="mx-auto max-w-[900px] rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600"><Clapperboard size={25} /></div>
                    <h3 className="mt-4 font-bold text-slate-900">Your first short starts here</h3>
                    <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500">Share a quick glimpse of your team and help candidates picture their next chapter.</p>
                    <button type="button" onClick={() => setComposerOpen(true)} className="mt-5 inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"><Plus size={16} /> Create a short</button>
                </div>
            )}

            {composerOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setComposerOpen(false); }}>
                    <div role="dialog" aria-modal="true" aria-labelledby="short-composer-title" className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
                        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
                            <div>
                                <h2 id="short-composer-title" className="text-lg font-bold text-slate-900">Create a short</h2>
                                <p className="mt-1 text-sm text-slate-500">Share a quick moment from your team.</p>
                            </div>
                            <button type="button" onClick={() => setComposerOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close dialog"><X size={19} /></button>
                        </div>
                        <form onSubmit={addShort} className="space-y-5 px-5 py-5 sm:px-6">
                            <label className="block">
                                <span className="mb-2 block text-sm font-semibold text-slate-700">Caption</span>
                                <textarea
                                    value={caption}
                                    onChange={(event) => { setCaption(event.target.value); setFormError(""); }}
                                    placeholder="What would you like candidates to know?"
                                    rows={4}
                                    maxLength={500}
                                    className="w-full resize-none rounded-xl border border-slate-200 px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50"
                                />
                                <span className="mt-1 block text-right text-xs text-slate-400">{caption.length}/500</span>
                            </label>
                            <div>
                                <span className="mb-2 block text-sm font-semibold text-slate-700">Video <span className="font-normal text-slate-400">(optional)</span></span>
                                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700">
                                    <Upload size={17} />
                                    {videoFileName ? "Choose a different video" : "Upload a video"}
                                    <input type="file" accept="video/*" onChange={handleVideoSelection} className="sr-only" />
                                </label>
                                {videoFileName && (
                                    <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                                        <span className="max-w-[18rem] truncate">{videoFileName}</span>
                                        <button type="button" onClick={clearVideoSelection} className="font-semibold text-indigo-600 hover:text-indigo-800">Remove</button>
                                    </div>
                                )}
                                <label className="mt-3 block">
                                    <span className="mb-1.5 block text-xs font-medium text-slate-500">Or paste a video URL</span>
                                    <input
                                        type="url"
                                        value={videoFileName ? "" : videoUrl}
                                        onChange={(event) => {
                                            if (videoFileName) clearVideoSelection();
                                            setVideoUrl(event.target.value);
                                        }}
                                        placeholder="https://..."
                                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50"
                                    />
                                </label>
                                <p className="mt-1.5 text-xs text-slate-400">Demo posts stay in this page session until the backend is connected.</p>
                            </div>
                            {formError && <p role="alert" className="text-sm font-medium text-rose-600">{formError}</p>}
                            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                                <button type="button" onClick={() => setComposerOpen(false)} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancel</button>
                                <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"><Plus size={16} /> Share short</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {shareShort && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setShareShort(null); }}>
                    <div role="dialog" aria-modal="true" aria-labelledby="share-short-title" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
                        <div className="flex items-center justify-between">
                            <h2 id="share-short-title" className="text-lg font-bold text-slate-900">Share this short</h2>
                            <button type="button" onClick={() => setShareShort(null)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" aria-label="Close share dialog"><X size={18} /></button>
                        </div>
                        <p className="mt-2 text-sm text-slate-500">Send {shareShort.recruiter}’s story to someone who’d love to see it.</p>
                        <div className="mt-5 flex gap-2">
                            <input readOnly value={`${window.location.origin}/candidate/shorts#${shareShort.id}`} onFocus={(event) => event.target.select()} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600" aria-label="Share link" />
                            <button type="button" onClick={copyShareLink} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
                                {copied ? <Check size={16} /> : <Share2 size={16} />}
                                {copied ? "Copied" : "Copy"}
                            </button>
                        </div>
                        {copied && <p className="mt-3 text-xs font-medium text-emerald-600">Link ready to share.</p>}
                    </div>
                </div>
            )}
        </div>
    );
};

export default Shorts;
