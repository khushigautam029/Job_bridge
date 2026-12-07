import {
    ArrowUpRight,
    Check,
    Clapperboard,
    Heart,
    LoaderCircle,
    MessageCircle,
    Play,
    Plus,
    Send,
    Share2,
    Upload,
    X
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
    addShortComment as createShortComment,
    deleteShort as deleteShortRequest,
    getCandidateShortsFeed,
    getMyShorts,
    getShortComments,
    getShortUploadSignature,
    likeShort as likeShortRequest,
    publishShort,
    unlikeShort as unlikeShortRequest,
    updateShortComment,
    uploadShortVideo,
} from "../services/shortService";

const getInitials = (name = "") =>
    String(name)
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase() || "JB";

const formatTimeAgo = (date) => {
    const timestamp = new Date(date).getTime();
    if (!Number.isFinite(timestamp)) return "";
    const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return days < 7 ? `${days}d ago` : new Date(date).toLocaleDateString();
};

const normalizeComment = (comment, own = false) => {
    const author = comment.candidate?.user?.name || comment.author || "Candidate";
    return {
        id: String(comment.id),
        author,
        initials: getInitials(author),
        text: comment.comment || comment.text || "",
        own: Boolean(comment.isOwn || own),
    };
};

const normalizeShort = (short, fallbackUser) => {
    const recruiter = short.recruiter || {};
    const company = recruiter.company || {};
    const author = company.name || recruiter.user?.name || fallbackUser?.name || "Recruiter";
    const comments = (short.comments || []).map((comment) => normalizeComment(comment));

    return {
        ...short,
        id: String(short.id),
        recruiterId: recruiter.id || short.recruiterId,
        recruiter: author,
        initials: getInitials(author),
        role: recruiter.designation || "Recruiter",
        time: formatTimeAgo(short.createdAt),
        image: short.thumbnailUrl || company.logo || "",
        videoUrl: short.videoUrl,
        tags: Array.isArray(short.tags) ? short.tags : [],
        color: "from-violet-950 via-indigo-900 to-slate-950",
        likes: Number(short.likeCount) || 0,
        isLiked: Boolean(short.isLiked),
        commentCount: Number(short.commentCount ?? comments.length),
        comments,
    };
};

const getErrorMessage = (error, fallback) =>
    error?.response?.data?.message ||
    error?.response?.data?.error?.message ||
    error?.message ||
    fallback;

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
    const isRecruiter = role === "RECRUITER";
    const videoObjectUrls = useRef(new Set());
    const pendingUploadRef = useRef(null);

    const [shorts, setShorts] = useState([]);
    const [pagination, setPagination] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [loadError, setLoadError] = useState("");
    const [refreshKey, setRefreshKey] = useState(0);
    const [pendingLikes, setPendingLikes] = useState(() => new Set());
    const [pendingDeletes, setPendingDeletes] = useState(() => new Set());
    const [pendingComments, setPendingComments] = useState(() => new Set());
    const [loadingCommentPages, setLoadingCommentPages] = useState(() => new Set());
    const [commentPages, setCommentPages] = useState({});
    const [savingComment, setSavingComment] = useState(false);
    const [commentDrafts, setCommentDrafts] = useState({});
    const [editingComment, setEditingComment] = useState(null);
    const [editDraft, setEditDraft] = useState("");
    const [composerOpen, setComposerOpen] = useState(false);
    const [caption, setCaption] = useState("");
    const [videoUrl, setVideoUrl] = useState("");
    const [videoFileName, setVideoFileName] = useState("");
    const [videoFile, setVideoFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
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

    useEffect(() => {
        const controller = new AbortController();
        let isCurrent = true;

        const loadShorts = async () => {
            try {
                const result = await (isRecruiter
                    ? getMyShorts({ page: 1, limit: 10, signal: controller.signal })
                    : getCandidateShortsFeed({ page: 1, limit: 10, signal: controller.signal }));
                if (!isCurrent) return;
                setShorts(result.shorts.map((short) => normalizeShort(short, user)));
                setPagination(result.pagination);
                setCommentPages({});
            } catch (error) {
                if (!isCurrent || controller.signal.aborted) return;
                setLoadError(getErrorMessage(error, "Unable to load shorts."));
            } finally {
                if (isCurrent) setLoading(false);
            }
        };

        loadShorts();
        return () => {
            isCurrent = false;
            controller.abort();
        };
    }, [isRecruiter, refreshKey, user]);

    const addComment = async (shortId) => {
        const text = (commentDrafts[shortId] || "").trim();
        if (!text) return;
        setPendingComments((current) => new Set(current).add(shortId));
        try {
            const savedComment = await createShortComment(shortId, text);
            const normalizedComment = normalizeComment(savedComment, true);
            setShorts((current) => current.map((short) =>
                short.id === shortId
                    ? {
                        ...short,
                        comments: [normalizedComment, ...short.comments],
                        commentCount: short.commentCount + 1,
                    }
                    : short
            ));
            setCommentDrafts((current) => ({ ...current, [shortId]: "" }));
        } catch (error) {
            toast.error(getErrorMessage(error, "Unable to post your comment."));
        } finally {
            setPendingComments((current) => {
                const next = new Set(current);
                next.delete(shortId);
                return next;
            });
        }
    };

    const saveComment = async (shortId, commentId) => {
        const text = editDraft.trim();
        if (!text || savingComment) return;
        setSavingComment(true);
        try {
            const savedComment = await updateShortComment(shortId, commentId, text);
            const normalizedComment = normalizeComment(savedComment, true);
            setShorts((current) => current.map((short) => short.id === shortId
                ? {
                    ...short,
                    comments: short.comments.map((comment) =>
                        comment.id === commentId ? normalizedComment : comment
                    ),
                }
                : short
            ));
            setEditingComment(null);
            setEditDraft("");
        } catch (error) {
            toast.error(getErrorMessage(error, "Unable to update your comment."));
        } finally {
            setSavingComment(false);
        }
    };

    const loadMore = async () => {
        if (!pagination?.hasNextPage || loadingMore) return;
        setLoadingMore(true);
        try {
            const fetchPage = isRecruiter ? getMyShorts : getCandidateShortsFeed;
            const result = await fetchPage({
                page: pagination.currentPage + 1,
                limit: pagination.limit,
            });
            setShorts((current) => [
                ...current,
                ...result.shorts.map((short) => normalizeShort(short, user)),
            ]);
            setPagination(result.pagination);
        } catch (error) {
            toast.error(getErrorMessage(error, "Unable to load more shorts."));
        } finally {
            setLoadingMore(false);
        }
    };

    const toggleLike = async (short) => {
        if (pendingLikes.has(short.id)) return;
        setPendingLikes((current) => new Set(current).add(short.id));
        try {
            const result = short.isLiked
                ? await unlikeShortRequest(short.id)
                : await likeShortRequest(short.id);
            setShorts((current) => current.map((item) => item.id === short.id
                ? { ...item, isLiked: result.liked, likes: Number(result.likeCount) }
                : item
            ));
        } catch (error) {
            toast.error(getErrorMessage(error, "Unable to update your like."));
        } finally {
            setPendingLikes((current) => {
                const next = new Set(current);
                next.delete(short.id);
                return next;
            });
        }
    };

    const loadMoreComments = async (short) => {
        if (
            loadingCommentPages.has(short.id) ||
            short.comments.length >= short.commentCount
        ) return;
        const page = (commentPages[short.id] || 1) + 1;
        setLoadingCommentPages((current) => new Set(current).add(short.id));
        try {
            const result = await getShortComments(short.id, { page, limit: 3 });
            setShorts((current) => current.map((item) => item.id === short.id
                ? {
                    ...item,
                    comments: [
                        ...item.comments,
                        ...result.comments
                            .map((comment) => normalizeComment(comment))
                            .filter((comment) => !item.comments.some((existing) => existing.id === comment.id)),
                    ],
                    commentCount: result.pagination.totalComments,
                }
                : item
            ));
            setCommentPages((current) => ({ ...current, [short.id]: page }));
        } catch (error) {
            toast.error(getErrorMessage(error, "Unable to load more comments."));
        } finally {
            setLoadingCommentPages((current) => {
                const next = new Set(current);
                next.delete(short.id);
                return next;
            });
        }
    };

    const addShort = async (event) => {
        event.preventDefault();
        if (!caption.trim()) {
            setFormError("Add a caption to share your short.");
            return;
        }
        if (!videoFile && !pendingUploadRef.current) {
            setFormError("Choose an MP4 video to upload.");
            return;
        }

        setUploading(true);
        setUploadProgress(0);
        setFormError("");
        try {
            let uploadedAsset = pendingUploadRef.current;
            if (!uploadedAsset) {
                const signature = await getShortUploadSignature();
                uploadedAsset = await uploadShortVideo(
                    videoFile,
                    signature,
                    (event) => {
                        if (event.total) {
                            setUploadProgress(Math.round((event.loaded / event.total) * 90));
                        }
                    }
                );
                pendingUploadRef.current = uploadedAsset;
            }

            setUploadProgress(95);
            const savedShort = await publishShort({
                publicId: uploadedAsset.public_id,
                caption: caption.trim(),
            });
            const normalizedShort = normalizeShort(savedShort, user);
            setShorts((current) => [
                normalizedShort,
                ...current,
            ].slice(0, pagination?.limit || 10));
            setPagination((current) => {
                if (!current) return current;
                const totalShorts = current.totalShorts + 1;
                const totalPages = Math.ceil(totalShorts / current.limit);
                return {
                    ...current,
                    currentPage: 1,
                    totalShorts,
                    totalPages,
                    hasNextPage: totalPages > 1,
                    hasPreviousPage: false,
                };
            });
            setUploadProgress(100);
            toast.success("Your short is live.");
            clearVideoSelection();
            pendingUploadRef.current = null;
            setCaption("");
            setComposerOpen(false);
        } catch (error) {
            const message = getErrorMessage(error, "Unable to publish your short.");
            setFormError(message);
            toast.error(message);
        } finally {
            setUploading(false);
        }
    };

    const handleVideoSelection = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        if (file.type !== "video/mp4" && !file.name.toLowerCase().endsWith(".mp4")) {
            setFormError("Choose an MP4 video file.");
            event.target.value = "";
            return;
        }
        if (file.size > 100 * 1024 * 1024) {
            setFormError("Video size cannot exceed 100 MB.");
            event.target.value = "";
            return;
        }
        if (videoFileName && videoUrl.startsWith("blob:")) {
            URL.revokeObjectURL(videoUrl);
            videoObjectUrls.current.delete(videoUrl);
        }
        const url = URL.createObjectURL(file);
        videoObjectUrls.current.add(url);
        setVideoUrl(url);
        setVideoFileName(file.name);
        setVideoFile(file);
        pendingUploadRef.current = null;
        setFormError("");
        event.target.value = "";
    };

    const clearVideoSelection = () => {
        if (videoFileName && videoUrl.startsWith("blob:")) {
            URL.revokeObjectURL(videoUrl);
            videoObjectUrls.current.delete(videoUrl);
        }
        setVideoFileName("");
        setVideoUrl("");
        setVideoFile(null);
        pendingUploadRef.current = null;
    };

    const removeShort = async (short) => {
        if (!window.confirm("Delete this short? This cannot be undone.")) return;
        setPendingDeletes((current) => new Set(current).add(short.id));
        try {
            await deleteShortRequest(short.id);
            setShorts((current) => current.filter((item) => item.id !== short.id));
            toast.success("Short deleted.");
            try {
                const result = await getMyShorts({
                    page: 1,
                    limit: pagination?.limit || 10,
                });
                setShorts(result.shorts.map((item) => normalizeShort(item, user)));
                setPagination(result.pagination);
            } catch (refreshError) {
                toast.error(
                    `Short deleted, but the list could not be refreshed: ${getErrorMessage(refreshError, "Please refresh the page.")}`
                );
            }
        } catch (error) {
            toast.error(getErrorMessage(error, "Unable to delete this short."));
        } finally {
            setPendingDeletes((current) => {
                const next = new Set(current);
                next.delete(short.id);
                return next;
            });
        }
    };

    const visibleShorts = shorts;
    const recruiterStories = [...new Map(
        visibleShorts.map((short) => [short.recruiterId, short])
    ).values()];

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

    return (
        <div className="mx-auto min-h-[calc(100vh-9rem)] max-w-[1120px] pb-10">
            <header className="mb-5 flex justify-between gap-4">
                {isRecruiter && (
                    <button
                        type="button"
                        onClick={() => setComposerOpen(true)}
                        className="ml-auto inline-flex shrink-0 items-center gap-2 rounded-full bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                    >
                        <Plus size={17} />
                        <span className="hidden sm:inline">Create short</span>
                        <span className="sm:hidden">Create</span>
                    </button>
                )}
            </header>

            <div className="mb-4 flex items-center justify-between">
                <div>
                    <h2 className="text-lg font-bold text-slate-900">{isRecruiter ? "Your videos" : "For you"}</h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                        {isRecruiter ? "Manage the shorts you’ve shared with candidates." : "Scroll into a new team and their workplace."}
                    </p>
                </div>
                <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-500 shadow-sm">
                    {pagination?.totalShorts ?? visibleShorts.length} {(pagination?.totalShorts ?? visibleShorts.length) === 1 ? "short" : "shorts"}
                </span>
            </div>

            {loading ? (
                <div className="flex min-h-72 items-center justify-center">
                    <LoaderCircle size={30} className="animate-spin text-indigo-600" aria-label="Loading shorts" />
                </div>
            ) : loadError ? (
                <div className="mx-auto max-w-[900px] rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
                    <p className="text-sm font-semibold text-rose-700">{loadError}</p>
                    <button type="button" onClick={() => { setLoadError(""); setLoading(true); setRefreshKey((key) => key + 1); }} className="mt-3 rounded-full bg-white px-4 py-2 text-sm font-semibold text-rose-700 shadow-sm hover:bg-rose-100">Try again</button>
                </div>
            ) : visibleShorts.length ? (
                <div className="space-y-7">
                    {visibleShorts.map((short) => {
                        const liked = short.isLiked;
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
                                            disabled={pendingDeletes.has(short.id)}
                                            className="absolute right-4 top-4 rounded-full border border-white/20 bg-black/25 p-2 text-white backdrop-blur-md transition hover:bg-rose-600 disabled:opacity-50"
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
                                            onClick={() => toggleLike(short)}
                                            disabled={pendingLikes.has(short.id)}
                                            className={`flex flex-col items-center gap-1 drop-shadow transition hover:scale-110 disabled:opacity-60 ${liked ? "text-rose-400" : "text-white"}`}
                                            aria-pressed={liked}
                                            aria-label={liked ? "Unlike short" : "Like short"}
                                        >
                                            <Heart size={25} fill={liked ? "currentColor" : "none"} />
                                            <span className="text-[11px] font-bold">{short.likes}</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => document.getElementById(`comments-${short.id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" })}
                                            className="flex flex-col items-center gap-1 drop-shadow transition hover:scale-110"
                                            aria-label="View comments"
                                        >
                                            <MessageCircle size={24} />
                                            <span className="text-[11px] font-bold">{short.commentCount}</span>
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

                                        {short.commentCount === 0 && (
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
                                                            <button type="button" onClick={() => saveComment(short.id, comment.id)} disabled={savingComment} className="rounded-lg bg-indigo-600 px-2 text-white hover:bg-indigo-700 disabled:opacity-50" aria-label="Save comment"><Check size={14} /></button>
                                                            <button type="button" onClick={() => setEditingComment(null)} className="rounded-lg bg-slate-100 px-2 text-slate-500 hover:bg-slate-200" aria-label="Cancel edit"><X size={14} /></button>
                                                        </div>
                                                    ) : (
                                                        <p className="mt-0.5 break-words text-sm leading-5 text-slate-600">{comment.text}</p>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                        {short.comments.length < short.commentCount && (
                                            <button
                                                type="button"
                                                onClick={() => loadMoreComments(short)}
                                                disabled={loadingCommentPages.has(short.id)}
                                                className="text-xs font-semibold text-slate-500 hover:text-indigo-600 disabled:opacity-50"
                                            >
                                                {loadingCommentPages.has(short.id) ? "Loading comments..." : "View older comments"}
                                            </button>
                                        )}
                                    </div>

                                    {!isRecruiter && (
                                        <form className="border-t border-slate-100 px-4 py-3 sm:px-5" onSubmit={(event) => { event.preventDefault(); addComment(short.id); }}>
                                            <div className="flex items-center gap-2.5">
                                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">YO</div>
                                                <input
                                                    value={commentDrafts[short.id] || ""}
                                                    onChange={(event) => setCommentDrafts((current) => ({ ...current, [short.id]: event.target.value }))}
                                                    placeholder="Add a comment..."
                                                    maxLength={2000}
                                                    className="min-w-0 flex-1 rounded-full bg-slate-50 px-4 py-2.5 text-sm text-slate-700 outline-none ring-indigo-200 transition placeholder:text-slate-400 focus:ring-2"
                                                    aria-label={`Comment on ${short.recruiter}'s short`}
                                                />
                                                <button type="submit" disabled={pendingComments.has(short.id) || !commentDrafts[short.id]?.trim()} className="rounded-full p-2 text-indigo-600 transition hover:bg-indigo-50 disabled:opacity-40" aria-label="Post comment">
                                                    {pendingComments.has(short.id) ? <LoaderCircle size={17} className="animate-spin" /> : <Send size={17} />}
                                                </button>
                                            </div>
                                        </form>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                    {pagination?.hasNextPage && (
                        <div className="flex justify-center">
                            <button
                                type="button"
                                onClick={loadMore}
                                disabled={loadingMore}
                                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-200 hover:text-indigo-700 disabled:opacity-50"
                            >
                                {loadingMore && <LoaderCircle size={16} className="animate-spin" />}
                                {loadingMore ? "Loading..." : "Load more shorts"}
                            </button>
                        </div>
                    )}
                </div>
            ) : isRecruiter ? (
                <div className="mx-auto max-w-[900px] rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600"><Clapperboard size={25} /></div>
                    <h3 className="mt-4 font-bold text-slate-900">Your first short starts here</h3>
                    <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500">Share a quick glimpse of your team and help candidates picture their next chapter.</p>
                    <button type="button" onClick={() => setComposerOpen(true)} className="mt-5 inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"><Plus size={16} /> Create a short</button>
                </div>
            ) : (
                <div className="mx-auto max-w-[900px] rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600"><Clapperboard size={25} /></div>
                    <h3 className="mt-4 font-bold text-slate-900">No shorts yet</h3>
                    <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500">Recruiter videos will show up here when teams start sharing their stories.</p>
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
                                    maxLength={2000}
                                    className="w-full resize-none rounded-xl border border-slate-200 px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50"
                                />
                                <span className="mt-1 block text-right text-xs text-slate-400">{caption.length}/2000</span>
                            </label>
                            <div>
                                <span className="mb-2 block text-sm font-semibold text-slate-700">Video <span className="font-normal text-slate-400">(MP4, up to 100 MB and 60 seconds)</span></span>
                                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700">
                                    <Upload size={17} />
                                    {videoFileName ? "Choose a different video" : "Upload a video"}
                                    <input type="file" accept="video/mp4,.mp4" onChange={handleVideoSelection} disabled={uploading} className="sr-only" />
                                </label>
                                {videoFileName && (
                                    <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                                        <span className="max-w-[18rem] truncate">{videoFileName}</span>
                                        <button type="button" onClick={clearVideoSelection} disabled={uploading} className="font-semibold text-indigo-600 hover:text-indigo-800 disabled:opacity-50">Remove</button>
                                    </div>
                                )}
                                {videoUrl && (
                                    <video src={videoUrl} controls muted playsInline className="mt-3 max-h-48 w-full rounded-xl bg-slate-950 object-contain" />
                                )}
                                {uploading && (
                                    <div className="mt-3">
                                        <div className="mb-1 flex justify-between text-xs font-medium text-slate-500">
                                            <span>{uploadProgress >= 95 ? "Publishing your short..." : "Uploading video..."}</span>
                                            <span>{uploadProgress}%</span>
                                        </div>
                                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                                            <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${uploadProgress}%` }} />
                                        </div>
                                    </div>
                                )}
                                <p className="mt-1.5 text-xs text-slate-400">Videos are uploaded securely and appear in your posts when publishing completes.</p>
                            </div>
                            {formError && <p role="alert" className="text-sm font-medium text-rose-600">{formError}</p>}
                            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                                <button type="button" onClick={() => setComposerOpen(false)} disabled={uploading} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50">Cancel</button>
                                <button type="submit" disabled={uploading || !videoFile} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
                                    {uploading ? <LoaderCircle size={16} className="animate-spin" /> : <Plus size={16} />}
                                    {uploading ? "Publishing..." : "Share short"}
                                </button>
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
