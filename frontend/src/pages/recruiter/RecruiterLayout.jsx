import {
    BriefcaseBusiness,
    CalendarDays,
    ChevronDown,
    Clapperboard,
    FileText,
    LogOut,
    Menu,
    MessageCircle,
    Settings,
    Trash2,
    User,
    UserCircle,
    Users,
    X
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import AIChatbot from "../../components/AIChatbot";
import useRoleHeaderData from "../../hooks/useRoleHeaderData";
import { deleteAccount } from "../../services/userService";
import NotificationDropdown from "../Notification";

const RecruiterLayout = () => {
    const navigate = useNavigate();
    const location = useLocation();

    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [profileMenuOpen, setProfileMenuOpen] = useState(false);
    const profileMenuRef = useRef(null);

    const { user, profile } = useRoleHeaderData("RECRUITER");

    const userName = profile?.user?.name || user?.name || "Recruiter";
    const userEmail = profile?.user?.email || user?.email || "";
    const avatarUrl = profile?.company?.logo || user?.recruiterProfile?.company?.logo;

    useEffect(() => {
        if (!profileMenuOpen) return undefined;

        const closeOnOutsideInteraction = (event) => {
            if (!profileMenuRef.current?.contains(event.target)) {
                setProfileMenuOpen(false);
            }
        };

        const closeOnEscape = (event) => {
            if (event.key === "Escape") setProfileMenuOpen(false);
        };

        document.addEventListener("pointerdown", closeOnOutsideInteraction);
        document.addEventListener("keydown", closeOnEscape);

        return () => {
            document.removeEventListener("pointerdown", closeOnOutsideInteraction);
            document.removeEventListener("keydown", closeOnEscape);
        };
    }, [profileMenuOpen]);

    // const [isDarkMode, setIsDarkMode] = useState(() => {
    //     localStorage.getItem("jobbridge-theme") === "dark"
    // });

    // RECRUITER NAVIGATION
    const navigation = [
        {
            title: "Jobs",
            icon: BriefcaseBusiness,
            path: "/recruiter/jobs",
        },
        {
            title: "Applications",
            icon: FileText,
            path: "/recruiter/applications",
        },
        {
            title: "Candidates",
            icon: Users,
            path: "/recruiter/candidates",
        },
        {
            title: "Interviews",
            icon: CalendarDays,
            path: "/recruiter/interviews",
        },
        {
            title: "Shorts",
            icon: Clapperboard,
            path: "/recruiter/shorts",
        },
    ];

    // CLOSE MENUS
    const closeMenus = () => {
        setMobileMenuOpen(false);
        setProfileMenuOpen(false);
    };

    const handleDelete = async () => {
        const currentPassword = window.prompt(
            "Enter your current password to delete your account:"
        );

        if (!currentPassword) return;

        const confirmDelete = window.confirm(
            "Are you sure you want to permanently delete your JobBridge account?"
        );

        if (!confirmDelete) return;

        try {
            await deleteAccount({ currentPassword });

            localStorage.removeItem("token");
            localStorage.removeItem("user");

            sessionStorage.removeItem("token");
            sessionStorage.removeItem("user");

            setProfileMenuOpen(false);

            navigate("/", { replace: true });
            window.location.reload();

        } catch (error) {
            console.error("Delete account error:", error);

            alert(
                error?.response?.data?.message ||
                "Unable to delete your account. Please try again."
            );
        }
    };

    // LOGOUT
    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        sessionStorage.removeItem("token");
        sessionStorage.removeItem("user");

        closeMenus();

        navigate("/login");
    };

    // PROFILE
    const handleProfile = () => {
        closeMenus();

        navigate("/recruiter/profile");
    };

    // SETTINGS
    const handleSettings = () => {
        closeMenus();

        navigate("/recruiter/settings");
    };

    return (
        <div className="recruiter-layout min-h-screen bg-slate-50 text-slate-800">
            <style>{`
                @keyframes recruiterHeaderIn {
                    from { opacity: 0; transform: translateY(-16px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                @keyframes recruiterDropdownIn {
                    from { opacity: 0; transform: translateY(-7px) scale(.985); }
                    to { opacity: 1; transform: translateY(0) scale(1); }
                }
                @keyframes recruiterLogoGlow {
                    0%, 100% { box-shadow: 0 4px 12px rgba(79, 70, 229, .16); }
                    50% { box-shadow: 0 5px 20px rgba(79, 70, 229, .34); }
                }
                @keyframes recruiterBadgePulse {
                    0%, 100% { box-shadow: 0 0 0 2px rgba(79, 70, 229, .16); }
                    50% { box-shadow: 0 0 0 3px white, 0 0 0 5px rgba(239, 68, 68, .12); }
                }
                @keyframes recruiterShimmer {
                    0% { background-position: 200% 0; }
                    100% { background-position: -200% 0; }
                }
                .recruiter-header {
                    animation: recruiterHeaderIn .55s cubic-bezier(.2,.75,.25,1) both;
                }
                .recruiter-logo-mark {
                    animation: recruiterLogoGlow 3.2s ease-in-out infinite;
                    transition: transform .28s ease, border-radius .28s ease;
                }
                .recruiter-logo:hover .recruiter-logo-mark {
                    transform: rotate(-7deg) scale(1.07);
                    border-radius: 13px;
                }
                .recruiter-logo-word {
                    background: linear-gradient(100deg, #0f172a 10%, #4f46e5 45%, #0f172a 75%);
                    background-size: 220% auto;
                    background-clip: text;
                    -webkit-background-clip: text;
                    color: transparent;
                    transition: background-position .4s ease;
                }
                .recruiter-logo:hover .recruiter-logo-word { background-position: right center; }
                .recruiter-nav-link { position: relative; overflow: hidden; transition: color .22s ease, background .22s ease, transform .22s ease; }
                .recruiter-nav-link::after {
                    content: "";
                    position: absolute;
                    left: 13px;
                    right: 13px;
                    bottom: 4px;
                    height: 2px;
                    border-radius: 99px;
                    background:  #4f46e5;
                    transform: scaleX(0);
                    transform-origin: left;
                    transition: transform .24s ease;
                }
                .recruiter-nav-link:hover { transform: translateY(-1px); }
                .recruiter-nav-link:hover::after, .recruiter-nav-link.is-active::after { transform: scaleX(1); }
                .recruiter-nav-link.is-active::after { opacity: .75; }
                .recruiter-icon-button { transition: transform .2s ease, background .2s ease, color .2s ease; }
                .recruiter-icon-button:hover { transform: translateY(-2px); }
                .recruiter-icon-button:active { transform: scale(.94); }
                .recruiter-dropdown { transform-origin: top right; animation: recruiterDropdownIn .2s cubic-bezier(.2,.8,.2,1) both; }
                .recruiter-dropdown-item { transition: background .18s ease, transform .18s ease, padding-left .18s ease; }
                .recruiter-dropdown-item:hover { transform: translateX(2px); }
                .recruiter-avatar { transition: transform .25s ease, box-shadow .25s ease; }
                .recruiter-profile-trigger:hover .recruiter-avatar { transform: scale(1.07); box-shadow: 0 0 0 3px rgba(99,102,241,.12); }
                .recruiter-unread-badge { animation: recruiterBadgePulse 2.2s ease-in-out infinite; }
                .recruiter-mobile-menu { animation: recruiterDropdownIn .22s ease-out both; transform-origin: top; }
                .recruiter-layout button:focus-visible, .recruiter-layout a:focus-visible {
                    outline: 3px solid rgba(99,102,241,.35);
                    outline-offset: 3px;
                }
                @media (prefers-reduced-motion: reduce) {
                    .recruiter-layout *, .recruiter-layout *::before, .recruiter-layout *::after {
                        animation-duration: .01ms !important;
                        animation-iteration-count: 1 !important;
                        scroll-behavior: auto !important;
                        transition-duration: .01ms !important;
                    }
                }
            `}</style>

            {/* HEADER */}

            <header className="recruiter-header relative z-50 border-b border-slate-200 bg-white-50">
                <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-4 sm:px-7 lg:px-8">
                    {/* LOGO */}
                    <button
                        type="button"
                        onClick={() => navigate("/", { replace: true })}
                        className="recruiter-logo flex shrink-0 items-center gap-2"
                    >
                        <div className="recruiter-logo-mark flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
                            <BriefcaseBusiness size={19} />
                        </div>

                        <span className="recruiter-logo-word text-lg font-bold tracking-tight">
                            Job
                            <span className="text-indigo-600">Bridge</span>
                        </span>
                    </button>

                    {/* DESKTOP NAVIGATION */}
                    <nav className="hidden items-center gap-0.5 lg:flex">
                        {navigation.map((item) => {
                            const Icon = item.icon;

                            return (
                                <NavLink
                                    key={item.title}
                                    to={item.path}
                                    end={item.path === "/recruiter/jobs"}
                                    className={({ isActive }) =>
                                        `recruiter-nav-link flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium ${isActive
                                            ? "is-active  bg-blue-50 text-indigo-700"
                                            : " text-slate-600 transition hover:bg-slate-50 hover:text-indigo-600"
                                        }`
                                    }
                                >
                                    <Icon size={16} />
                                    {item.title}
                                </NavLink>
                            );
                        })}
                    </nav>

                    {/* RIGHT SIDE */}
                    <div className="flex items-center gap-1.5">

                        <NotificationDropdown
                            onOpen={() => setProfileMenuOpen(false)}
                            closeSignal={profileMenuOpen}
                        />

                        {/* PROFILE */}
                        <div className="relative" ref={profileMenuRef}>
                            <button
                                type="button"
                                onClick={() =>
                                    setProfileMenuOpen((previous) => {
                                        return !previous;
                                    })
                                }
                                className={`recruiter-profile-trigger flex items-center gap-2 rounded-lg px-2 py-1.5 transition ${profileMenuOpen
                                    ? "bg-slate-100"
                                    : "hover:bg-slate-50"
                                    }`}
                            >
                                <div className="recruiter-avatar flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-indigo-100 text-indigo-600">
                                    {avatarUrl ? <img src={avatarUrl} alt="" className="h-full w-full object-cover" /> : <User size={17} />}
                                </div>

                                <div className="hidden text-left sm:block">
                                    <p className="max-w-[120px] truncate text-sm font-semibold leading-4 text-slate-800">
                                        {userName}
                                    </p>

                                    <p className="mt-0.5 text-[11px] text-slate-400">
                                        Recruiter
                                    </p>
                                </div>

                                <ChevronDown
                                    size={15}
                                    className={`hidden text-slate-400 transition-transform sm:block ${profileMenuOpen ? "rotate-180" : ""
                                        }`}
                                />
                            </button>

                            {/* PROFILE DROPDOWN */}
                            {profileMenuOpen && (
                                <div className="recruiter-dropdown absolute right-0 top-11 z-50 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-200/70">

                                    <div className="border-b border-slate-100 px-4 py-3">
                                        <div className="flex items-center gap-3">
                                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                                                <User size={17} />
                                            </div>

                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-semibold text-slate-900">
                                                    {userName}
                                                </p>

                                                <p className="truncate text-xs text-slate-500">
                                                    {userEmail}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="p-1.5">
                                        <button
                                            type="button"
                                            onClick={handleProfile}
                                            className="recruiter-dropdown-item flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-indigo-600"
                                        >
                                            <UserCircle size={17} />
                                            View and Update profile
                                        </button>

                                        <button
                                            type="button"
                                            onClick={handleSettings}
                                            className="recruiter-dropdown-item flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-indigo-600"
                                        >
                                            <Settings size={17} />
                                            Settings
                                        </button>
                                    </div>

                                    <div className="border-t border-slate-100 p-1.5">
                                        <button
                                            type="button"
                                            onClick={handleDelete}
                                            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-red-500 transition hover:bg-red-50"
                                        >
                                            <Trash2 size={17} />
                                            Delete Account
                                        </button>
                                    </div>

                                    <div className="border-t border-slate-100 p-1.5">
                                        <button
                                            type="button"
                                            onClick={handleLogout}
                                            className="recruiter-dropdown-item flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-red-500 transition hover:bg-red-50"
                                        >
                                            <LogOut size={17} />
                                            Logout
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={() => navigate("/recruiter/messages")}
                            title="Messages"
                            aria-label="Messages"
                            className={`relative flex h-10 w-10 items-center justify-center rounded-lg transition ${location.pathname.startsWith("/recruiter/messages") ? "bg-indigo-50 text-indigo-600" : "text-slate-600 hover:bg-indigo-50 hover:text-indigo-600"}`}
                        >
                            <MessageCircle size={21} strokeWidth={1.8} />
                            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full border border-white bg-indigo-500" />
                        </button>

                        {/* DARK MODE TOGGLE
                        <button
                            type="button"
                            onClick={() =>
                                setIsDarkMode((previous) => !previous)
                            }
                            aria-label={
                                isDarkMode
                                    ? "Switch to light mode"
                                    : "Switch to dark mode"
                            }
                            title={
                                isDarkMode
                                    ? "Switch to light mode"
                                    : "Switch to dark mode"
                            }
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-all duration-200 ${isDarkMode
                                ? "border-slate-700 bg-slate-800 text-amber-300 hover:bg-slate-700"
                                : "border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                                }`}
                        >
                            {isDarkMode ? (
                                <Sun size={19} />
                            ) : (
                                <Moon size={19} />
                            )}
                        </button>
 */}

                        {/* MOBILE MENU BUTTON */}
                        <button
                            type="button"
                            onClick={() =>
                                setMobileMenuOpen((previous) => !previous)
                            }
                            className="recruiter-icon-button rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden"
                            aria-label="Toggle navigation menu"
                        >
                            {mobileMenuOpen ? (
                                <X size={20} />
                            ) : (
                                <Menu size={20} />
                            )}
                        </button>
                    </div>
                </div>

                {/* MOBILE MENU */}
                {mobileMenuOpen && (
                    <div className="recruiter-mobile-menu max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-slate-100 bg-white lg:hidden">
                        <nav className="mx-auto max-w-[1400px] px-5 py-3 sm:px-7 lg:px-8">
                            <div className="space-y-1">
                                {navigation.map((item) => {
                                    const Icon = item.icon;

                                    return (
                                        <NavLink
                                            key={item.title}
                                            to={item.path}
                                            end={item.path === "/recruiter/jobs"}
                                            onClick={() => setMobileMenuOpen(false)}
                                            className={({ isActive }) =>
                                                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${isActive
                                                    ? "bg-indigo-50 text-indigo-600"
                                                    : "text-slate-600 hover:bg-slate-50"
                                                }`
                                            }
                                        >
                                            <Icon size={18} />
                                            {item.title}
                                        </NavLink>
                                    );
                                })}
                            </div>
                        </nav>
                    </div>
                )}
            </header>


            {/* PAGE CONTENT */}
            <main className="mx-auto w-full min-w-0 max-w-[1440px] px-4 py-4 sm:px-7 sm:py-6 lg:px-10">
                <section key={location.pathname} className="min-w-0">
                    <Outlet />
                </section>
            </main>

            <AIChatbot role="RECRUITER" />
        </div>
    );
};

export default RecruiterLayout;
