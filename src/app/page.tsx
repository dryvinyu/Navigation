"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase";
import "./page.css";

type NewsItem = {
    meta: string;
    title: string;
    description?: string;
    href: string;
};

type LinkRow = {
    id: number;
    name: string;
    url: string;
    description: string | null;
    category: string;
};

type RoleRow = {
    role: "admin" | "user";
};

function LinkIcon() {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 12a3 3 0 0 1 3-3h4a3 3 0 1 1 0 6h-4" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="M15 12a3 3 0 0 1-3 3H8a3 3 0 1 1 0-6h4" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
    );
}

function toCategoryId(category: string) {
    return `cat-${category.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")}`;
}

export default function Home() {
    const supabase = useMemo(() => createBrowserSupabaseClient(), []);
    const [dbLinks, setDbLinks] = useState<LinkRow[]>([]);
    const [loadingLinks, setLoadingLinks] = useState(false);
    const [linksError, setLinksError] = useState("");

    const [email, setEmail] = useState("");
    const [authMessage, setAuthMessage] = useState("");
    const [userId, setUserId] = useState<string | null>(null);
    const [isAdmin, setIsAdmin] = useState(false);
    const [showAuthForm, setShowAuthForm] = useState(false);
    const [showAddForm, setShowAddForm] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [activeCategory, setActiveCategory] = useState("");
    const [form, setForm] = useState({ name: "", url: "", description: "", category: "General" });

    const loadLinks = useCallback(async () => {
        if (!supabase) {
            setLinksError("Missing Supabase environment config, showing placeholder links.");
            return;
        }

        setLoadingLinks(true);
        setLinksError("");

        const { data, error } = await supabase
            .from("links")
            .select("id, name, url, description, category")
            .order("created_at", { ascending: false })
            .limit(12);

        if (error) {
            setLinksError("Failed to load links from database, showing placeholder links.");
        } else {
            setDbLinks(data ?? []);
        }

        setLoadingLinks(false);
    }, [supabase]);

    const syncAuthAndRole = useCallback(async () => {
        if (!supabase) {
            setUserId(null);
            setIsAdmin(false);
            return;
        }

        const { data: authData } = await supabase.auth.getUser();
        const currentUser = authData.user;

        if (!currentUser) {
            setUserId(null);
            setIsAdmin(false);
            return;
        }

        setUserId(currentUser.id);

        const { data: roleData } = await supabase
            .from("user_roles")
            .select("role")
            .eq("user_id", currentUser.id)
            .maybeSingle<RoleRow>();

        setIsAdmin(roleData?.role === "admin");
    }, [supabase]);

    useEffect(() => {
        queueMicrotask(() => {
            void loadLinks();
            void syncAuthAndRole();
        });

        if (!supabase) {
            return;
        }

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange(() => {
            void syncAuthAndRole();
        });

        return () => {
            subscription.unsubscribe();
        };
    }, [supabase, loadLinks, syncAuthAndRole]);

    const handleEmailLogin = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!supabase) {
            setAuthMessage("Missing Supabase environment config.");
            return;
        }

        setAuthMessage("");

        const { error } = await supabase.auth.signInWithOtp({
            email,
            options: {
                emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
            },
        });

        if (error) {
            setAuthMessage(`Login failed: ${error.message}`);
            return;
        }

        setAuthMessage("Magic link sent. Please check your email.");
        setEmail("");
        setShowAuthForm(false);
    };

    const handleLogout = async () => {
        if (!supabase) {
            return;
        }

        await supabase.auth.signOut();
        setIsAdmin(false);
        setUserId(null);
        setShowAddForm(false);
        setAuthMessage("Signed out.");
    };

    const handleAddLink = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!supabase || !userId || !isAdmin) {
            setAuthMessage("Only admin can add links.");
            return;
        }

        setSubmitting(true);

        const { error } = await supabase.from("links").insert({
            name: form.name.trim(),
            url: form.url.trim(),
            description: form.description.trim() || null,
            category: form.category.trim() || "General",
            created_by: userId,
        });

        if (error) {
            setAuthMessage(`Add link failed: ${error.message}`);
            setSubmitting(false);
            return;
        }

        setForm({ name: "", url: "", description: "", category: "General" });
        setShowAddForm(false);
        setAuthMessage("Link added successfully.");
        setSubmitting(false);
        await loadLinks();
    };

    const importantLinks =
        dbLinks.map((item) => ({
            meta: item.category || "Link",
            title: item.name,
            description: item.description ?? undefined,
            href: item.url,
        }));

    const groupedLinks = useMemo(() => {
        const bucket = new Map<string, NewsItem[]>();

        importantLinks.forEach((item) => {
            const category = item.meta || "General";
            if (!bucket.has(category)) {
                bucket.set(category, []);
            }
            bucket.get(category)!.push(item);
        });

        return Array.from(bucket.entries()).map(([category, items]) => ({
            category,
            items,
        }));
    }, [importantLinks]);

    const currentCategory = activeCategory || groupedLinks[0]?.category || "";

    useEffect(() => {
        if (groupedLinks.length === 0) {
            return;
        }

        const categoryById = new Map<string, string>();
        const sectionElements: HTMLElement[] = [];

        groupedLinks.forEach((group) => {
            const id = toCategoryId(group.category);
            categoryById.set(id, group.category);
            const element = document.getElementById(id);
            if (element) {
                sectionElements.push(element);
            }
        });

        const observer = new IntersectionObserver(
            (entries) => {
                const visibleEntries = entries
                    .filter((entry) => entry.isIntersecting)
                    .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

                if (visibleEntries.length === 0) {
                    return;
                }

                const topEntry = visibleEntries[0];
                const id = topEntry.target.id;
                const category = categoryById.get(id);

                if (category) {
                    setActiveCategory(category);
                }
            },
            {
                root: null,
                rootMargin: "-110px 0px -60% 0px",
                threshold: [0, 0.1, 0.4],
            }
        );

        sectionElements.forEach((element) => observer.observe(element));

        return () => {
            observer.disconnect();
        };
    }, [groupedLinks]);

    return (
        <>
            <header className="global-header">
                <div className="header-inner">
                    <div className="header-left">
                        <div className="logo-box" aria-hidden="true">
                            BASF
                        </div>
                        <p className="slogan">IOU Navigation Portal</p>
                    </div>

                    <div className="header-actions">
                        <div className="auth-controls">
                            {!userId && (
                                <button type="button" className="header-auth-btn" onClick={() => setShowAuthForm((v) => !v)}>
                                    Admin Sign In
                                </button>
                            )}
                            {userId && (
                                <>
                                    <span className="role-tag role-tag-header">{isAdmin ? "Admin" : "User"}</span>
                                    <button type="button" className="header-auth-btn" onClick={handleLogout}>
                                        Sign Out
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {showAuthForm && !userId && (
                    <form className="header-auth-form" onSubmit={handleEmailLogin}>
                        <input type="email" placeholder="admin email" value={email} onChange={(event) => setEmail(event.target.value)} required />
                        <button type="submit">Send Link</button>
                    </form>
                )}

                {authMessage && <p className="header-auth-msg">{authMessage}</p>}
            </header>

            <main>
                <section className="content" aria-label="Portal content">
                    <div className="content-grid">
                        <aside className="category-sidebar" aria-label="Category directory">
                            <h3 className="sidebar-title">Categories</h3>
                            <ul className="sidebar-list">
                                {groupedLinks.map((group) => (
                                    <li key={`nav-${group.category}`}>
                                        <a
                                            className={`sidebar-link${currentCategory === group.category ? " active" : ""}`}
                                            href={`#${toCategoryId(group.category)}`}
                                            aria-current={currentCategory === group.category ? "true" : undefined}
                                        >
                                            <span>{group.category}</span>
                                            <span className="sidebar-count">{group.items.length}</span>
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </aside>

                        <section className="card" aria-label="Important Links">
                            <div className="card-top">
                                <h2>Navigation Directory</h2>
                                <div className="card-actions">
                                    {isAdmin && (
                                        <button type="button" className="card-button" onClick={() => setShowAddForm((value) => !value)}>
                                            Add Link
                                        </button>
                                    )}
                                </div>
                            </div>

                            {showAddForm && isAdmin && (
                                <form className="add-form" onSubmit={handleAddLink}>
                                    <input placeholder="Name" value={form.name} onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))} required />
                                    <input type="url" placeholder="URL" value={form.url} onChange={(event) => setForm((prev) => ({ ...prev, url: event.target.value }))} required />
                                    <input placeholder="Category" value={form.category} onChange={(event) => setForm((prev) => ({ ...prev, category: event.target.value }))} required />
                                    <textarea placeholder="Description (optional)" value={form.description} onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))} />
                                    <button type="submit" disabled={submitting}>
                                        {submitting ? "Saving..." : "Save"}
                                    </button>
                                </form>
                            )}

                            {loadingLinks && <p className="state-text">Loading links from database...</p>}
                            {!loadingLinks && linksError && <p className="state-text">{linksError}</p>}

                            <div className="category-list">
                                {groupedLinks.map((group) => (
                                    <section
                                        key={group.category}
                                        id={toCategoryId(group.category)}
                                        className="category-box"
                                        aria-label={group.category}
                                    >
                                        <h3 className="category-title">{group.category}</h3>
                                        <ul className="links-list category-links">
                                            {group.items.map((link) => (
                                                <li key={`${group.category}-${link.title}`}>
                                                    <a href={link.href} className="link-box" target="_blank" rel="noreferrer">
                                                        <span className="icon-wrap" aria-hidden="true">
                                                            <LinkIcon />
                                                        </span>
                                                        <div>
                                                            <p className="title-link">{link.title}</p>
                                                            {link.description && <p className="desc">{link.description}</p>}
                                                        </div>
                                                    </a>
                                                </li>
                                            ))}
                                        </ul>
                                    </section>
                                ))}
                            </div>
                        </section>
                    </div>
                </section>
            </main>

            <footer>
                <div className="footer-inner">© 2026 Internal Navigation Portal</div>
            </footer>
        </>
    );
}
