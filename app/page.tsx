"use client";

function normalizeSupabaseUrl(rawUrl?: string): string {
  const cleaned = (rawUrl ?? "").trim().replace(/^["']+|["']+$/g, "").replace(/\/+$/, "");
  if (!cleaned) return "";
  const withProtocol = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned.replace(/^\.+/, "")}`;
  return withProtocol.replace(/^(https?:\/\/)\.+/, "$1");
}

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from '@/utils/supabase/client';
import {
  Bell,
  Search,
  Plus,
  Heart,
  MessageCircle,
  Share2,
  Sun,
  Moon,
  LogOut,
  UserPlus,
  Check,
  X,
  Image as ImageIcon,
  Send,
  Edit3,
  Sparkles,
} from "lucide-react";
import BottomNav, { type NavTab } from "@/components/BottomNav";
import FriendsHub from "@/components/FriendsHub";

type Profile = {
  id: string;
  full_name: string;
  username: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  bio: string | null;
  city: string | null;
};

type PostRow = {
  id: string;
  user_id: string;
  content: string;
  image_url: string | null;
  created_at: string;
};

type StoryRow = {
  id: string;
  user_id: string;
  media_url: string;
  caption: string | null;
  created_at: string;
};

type CommentRow = {
  id: string;
  post_id: string;
  user_id: string;
  body: string;
  created_at: string;
};

type FriendshipRow = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: "pending" | "accepted" | "blocked";
};

function normalizeFriendshipRows(rows: unknown[], currentUserId: string): FriendshipRow[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((raw, idx) => {
      const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
      const requester = String(r.requester_id ?? r.sender_id ?? r.from_user_id ?? r.user_id ?? "");
      const addressee = String(r.addressee_id ?? r.receiver_id ?? r.to_user_id ?? r.friend_id ?? currentUserId);
      const statusRaw = String(r.status ?? "pending");
      const status: FriendshipRow["status"] =
        statusRaw === "accepted" || statusRaw === "blocked" ? statusRaw : "pending";
      return {
        id: String(r.id ?? `fr-${idx}`),
        requester_id: requester,
        addressee_id: addressee,
        status,
      };
    })
    .filter((item) => Boolean(item.requester_id || item.addressee_id));
}

function getSupabase() {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient();
}


function formatPostTimeHours(iso?: string | null) {
  if (!iso) return "";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return String(iso);
  const diffSec = Math.max(0, Math.floor((Date.now() - t) / 1000));
  const mins = Math.floor(diffSec / 60);
  if (mins < 1) return "الآن";
  if (mins < 60) return `منذ ${mins} د`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `منذ ${hours} س`;
  const days = Math.floor(hours / 24);
  return `منذ ${days} ي`;
}

export default function HomePage() {
  const router = useRouter();
  const supabase = useMemo(() => getSupabase(), []);

  const [tab, setTab] = useState<NavTab | "search">("feed");
  const [showFriendsModal, setShowFriendsModal] = useState(false);
  const [viewingProfileId, setViewingProfileId] = useState<string | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  // POST_MENU_EDIT_DELETE
  const [openMenuPostId, setOpenMenuPostId] = useState<string | number | null>(null);
  const [editingPostId, setEditingPostId] = useState<string | number | null>(null);
  const [openPostMenuId, setOpenPostMenuId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState<string>('');
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [stories, setStories] = useState<StoryRow[]>([]);
  const [friendships, setFriendships] = useState<FriendshipRow[]>([]);
  const [chatPartnerIds, setChatPartnerIds] = useState<string[]>([]);
  const [likesCount, setLikesCount] = useState<Record<string, number>>({});
  const [likedByMe, setLikedByMe] = useState<Record<string, boolean>>({});
  const [commentsByPost, setCommentsByPost] = useState<Record<string, CommentRow[]>>({});
  const [activeCommentPostId, setActiveCommentPostId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");

  const [newPost, setNewPost] = useState("");
  const [newPostImage, setNewPostImage] = useState("");
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [posting, setPosting] = useState(false);

  const [activeStory, setActiveStory] = useState<StoryRow | null>(null);
  const [showStoryModal, setShowStoryModal] = useState(false);
  const [storyCaption, setStoryCaption] = useState("");
  const [storyUrl, setStoryUrl] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [chatSearch, setChatSearch] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileTab, setProfileTab] = useState<"posts" | "photos" | "videos">("posts");

  const [editName, setEditName] = useState("");
  const [editUsername, setEditUsername] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editAvatar, setEditAvatar] = useState("");
  const [editCover, setEditCover] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("nabrah-theme");
      if (saved === "light" || saved === "dark") {
          queueMicrotask(() => setTheme(saved));
        document.documentElement.setAttribute("data-theme", saved);
      }
    } catch {}
  }, []);

  function toggleTheme(next: "dark" | "light") {
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("nabrah-theme", next);
    } catch {}
  }

  const loadData = useCallback(async () => {
    if (!supabase) {
      setError("تعذر الاتصال بـ Supabase. تحقق من متغيرات البيئة.");
      setLoading(false);
      return;
    }

    const { data: authData } = await supabase.auth.getUser();
    const user = authData.user;
    setUserId(user?.id ?? null);
    setUserEmail(user?.email ?? null);

    const { data: profs } = await supabase.from("profiles").select("*");
    if (profs) {
      const map: Record<string, Profile> = {};
      for (const p of profs as Profile[]) map[p.id] = p;
      setProfiles(map);
      if (user && map[user.id]) {
        const me = map[user.id];
        setEditName(me.full_name || "");
        setEditUsername(me.username || "");
        setEditBio(me.bio || "");
        setEditCity(me.city || "");
        setEditAvatar(me.avatar_url || "");
        setEditCover(me.cover_url || "");
      }
    }

    const { data: postRows } = await supabase
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    if (postRows) setPosts(postRows as PostRow[]);

    const { data: storyRows } = await supabase
      .from("stories")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(25);
    if (storyRows) setStories(storyRows as StoryRow[]);

    const { data: likeRows } = await supabase.from("post_likes").select("post_id,user_id");
    if (likeRows) {
      const counts: Record<string, number> = {};
      const mine: Record<string, boolean> = {};
      for (const r of likeRows as { post_id: string; user_id: string }[]) {
        counts[r.post_id] = (counts[r.post_id] ?? 0) + 1;
        if (user && r.user_id === user.id) mine[r.post_id] = true;
      }
      setLikesCount(counts);
      setLikedByMe(mine);
    }

    const { data: commentRows } = await supabase
      .from("post_comments")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(200);
    if (commentRows) {
      const grouped: Record<string, CommentRow[]> = {};
      for (const c of commentRows as CommentRow[]) {
        if (!grouped[c.post_id]) grouped[c.post_id] = [];
        grouped[c.post_id].push(c);
      }
      setCommentsByPost(grouped);
    }

    if (user) {
          const { data: rpcRows, error: rpcErr } = await supabase.rpc("get_my_friend_requests");
          const normalizedRpc = !rpcErr ? normalizeFriendshipRows(rpcRows ?? [], user.id) : [];
          const { data: frRows } = await supabase
            .from("friendships")
            .select("*")
            .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);
          const { data: reqRows } = await supabase
            .from("friend_requests")
            .select("*");
          const merged = [
            ...normalizedRpc,
            ...normalizeFriendshipRows(frRows ?? [], user.id),
            ...normalizeFriendshipRows(reqRows ?? [], user.id),
          ];
          const { data: msgRows } = await supabase
            .from("messages")
            .select("sender_id, receiver_id, created_at")
            .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
            .order("created_at", { ascending: false })
            .limit(200);
          const partnerSet = new Set<string>();
          for (const m of msgRows ?? []) {
            const other = m.sender_id === user.id ? m.receiver_id : m.sender_id;
            if (other && other !== user.id) partnerSet.add(other);
          }
          setChatPartnerIds(Array.from(partnerSet));
          const dedup = new Map<string, FriendshipRow>();
          for (const item of merged) {
            const key = `${item.requester_id}:${item.addressee_id}:${item.status}`;
            if (!dedup.has(key) || item.status === "accepted") {
              dedup.set(key, item);
            }
          }
          setFriendships(Array.from(dedup.values()));
        }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    const id = queueMicrotask(() => {
      void loadData();
    });

    return () => void id;
  }, [loadData]);

  useEffect(() => {
    if (tab === "profile" && userId) {
      queueMicrotask(() => { void loadData(); });
    }
  }, [tab, userId, loadData]);

  useEffect(() => {
    if (!supabase || !userId) return;
    const channel = supabase
      .channel("nabrah-feed-realtime")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "posts" },
        (payload) => {
          const incoming = payload.new as PostRow;
          setPosts((prev) =>
            prev.some((p) => p.id === incoming.id) ? prev : [incoming, ...prev]
          );
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "post_comments" },
        (payload) => {
          const c = payload.new as CommentRow;
          setCommentsByPost((prev) => {
            const list = prev[c.post_id] ?? [];
            if (list.some((item) => item.id === c.id)) return prev;
            return { ...prev, [c.post_id]: [...list, c] };
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, userId]);

  async function uploadToMediaBucket(file: File): Promise<string | null> {
    if (!supabase || !userId) return null;
    setUploadingMedia(true);
    setError(null);
    try {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: upErr } = await supabase.storage.from("media").upload(path, file, {
        cacheControl: "3600",
        upsert: false,
      });
      if (upErr) throw upErr;
      const { data } = supabase.storage.from("media").getPublicUrl(path);
      return data.publicUrl;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "فشل رفع الملف إلى media.");
      return null;
    } finally {
      setUploadingMedia(false);
    }
  }

  async function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !userId) {
      router.push("/login");
      return;
    }
    if (!newPost.trim() && !newPostImage.trim()) return;

    setPosting(true);
    setError(null);
    const { data, error: insErr } = await supabase
      .from("posts")
      .insert({
        user_id: userId,
        content: newPost.trim(),
        image_url: newPostImage.trim() || null,
      })
      .select("*")
      .single();
    setPosting(false);

    if (insErr) {
      setError(insErr.message);
      return;
    }
    if (data) {
      setPosts((prev) => (prev.some((p) => p.id === data.id) ? prev : [data as PostRow, ...prev]));
      setNewPost("");
      setNewPostImage("");
    }
  }

  async function handleCreateStory(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !userId || !storyUrl.trim()) return;
    setPosting(true);
    const { data, error: err } = await supabase
      .from("stories")
      .insert({
        user_id: userId,
        media_url: storyUrl.trim(),
        caption: storyCaption.trim() || null,
      })
      .select("*")
      .single();
    setPosting(false);
    if (err) {
      console.error("[STORY_INSERT_ERR]", err);
          setError(err.message);
      return;
    }
    if (data) {
      setStories((prev) => [data as StoryRow, ...prev]);
      setStoryCaption("");
      setStoryUrl("");
      setShowStoryModal(false);
    }
  }

  async function handleToggleLike(postId: string) {
    if (!supabase || !userId) return;
    const currentlyLiked = !!likedByMe[postId];
    setLikedByMe((m) => ({ ...m, [postId]: !currentlyLiked }));
    setLikesCount((c) => ({
      ...c,
      [postId]: Math.max(0, (c[postId] ?? 0) + (currentlyLiked ? -1 : 1)),
    }));

    if (currentlyLiked) {
      await supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", userId);
    } else {
      await supabase.from("post_likes").insert({ post_id: postId, user_id: userId });
    }
  }

  async function handleAddComment(e: React.FormEvent, postId: string) {
    e.preventDefault();
    if (!supabase || !userId || !commentText.trim()) return;
    const { data, error: err } = await supabase
      .from("post_comments")
      .insert({ post_id: postId, user_id: userId, body: commentText.trim() })
      .select("*")
      .single();
    if (err) {
      setError(err.message);
      return;
    }
    if (data) {
      setCommentsByPost((prev) => {
        const list = prev[postId] ?? [];
        if (list.some((item) => item.id === data.id)) return prev;
        return { ...prev, [postId]: [...list, data as CommentRow] };
      });
      setCommentText("");
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !userId) return;
    const payload: Profile = {
      id: userId,
      full_name: editName.trim() || "مستخدم نبرة",
      username: editUsername.trim() || null,
      bio: editBio.trim() || "",
      city: editCity.trim() || "",
      avatar_url: editAvatar.trim() || null,
      cover_url: editCover.trim() || null,
    };
    const { error: err } = await supabase.from("profiles").upsert(payload);
    if (err) {
      setError(err.message);
      return;
    }
    setProfiles((prev) => ({ ...prev, [userId]: payload }));
    setEditingProfile(false);
  }

  async function handleFriendAction(targetId: string, action: "request" | "accept" | "remove") {
    if (!supabase || !userId) return;
    if (action === "request") {
      const { data } = await supabase
        .from("friendships")
        .insert({ requester_id: userId, addressee_id: targetId, status: "pending" })
        .select("*")
        .single();
      if (data) setFriendships((prev) => [...prev, data as FriendshipRow]);
    } else if (action === "accept") {
      await supabase
        .from("friendships")
        .update({ status: "accepted" })
        .eq("requester_id", targetId)
        .eq("addressee_id", userId);
      setFriendships((prev) =>
        prev.map((f) =>
          f.requester_id === targetId && f.addressee_id === userId ? { ...f, status: "accepted" } : f
        )
      );
    } else {
      await supabase
        .from("friendships")
        .delete()
        .or(
          `and(requester_id.eq.${userId},addressee_id.eq.${targetId}),and(requester_id.eq.${targetId},addressee_id.eq.${userId})`
        );
      setFriendships((prev) =>
        prev.filter(
          (f) =>
            !(
              (f.requester_id === userId && f.addressee_id === targetId) ||
              (f.requester_id === targetId && f.addressee_id === userId)
            )
        )
      );
    }
  }

  async function handleSignOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const allProfiles = Object.values(profiles);
  const myProfile = userId ? profiles[userId] : undefined;

  const acceptedFriendIds = useMemo(() => {
    if (!userId) return new Set<string>();
    const set = new Set<string>();
    for (const f of friendships) {
      if (f.status === "accepted") {
        if (f.requester_id === userId) set.add(f.addressee_id);
        if (f.addressee_id === userId) set.add(f.requester_id);
      }
    }
    return set;
  }, [friendships, userId]);

  const incomingRequests = useMemo(() => {
    if (!userId) return [];
    return friendships.filter((f) => f.status === "pending" && f.addressee_id === userId);
  }, [friendships, userId]);

  if (loading) {
  console.log('AUTH_CHECK', { userId, postUserIds: posts.slice(0, 5).map((item) => item.user_id) });
  if (typeof window !== 'undefined') console.log('POST_OWNER_DEBUG', { userId, sample: posts.slice(0, 3).map((x) => ({ id: x.id, user_id: x.user_id, match: String(x.user_id) === String(userId) })) });


    return (
      <main className="min-h-dvh flex flex-col items-center justify-center gap-4 bg-[radial-gradient(circle_at_top,#3b1675_0%,#09080f_65%)] text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500 via-purple-600 to-indigo-700 text-3xl font-black shadow-lg shadow-purple-800/40">
          N
        </div>
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-violet-400 border-t-transparent" />
        <p className="text-xs text-[#9c96b3]">جاري التحميل...</p>
      </main>
    );
  }

  async function handleDeletePost(postId: string) {
    const uid = userId;
    if (!supabase || !uid) return;
    const { error } = await supabase
      .from("posts")
      .delete()
      .eq("id", postId)
      .eq("user_id", uid);
    if (error) return;
    setPosts((prev) => prev.filter((item) => item.id !== postId));
  }

  async function handleDeleteStory(storyId: string) {
    const uid = userId;
    if (!supabase || !uid) return;
    const { error } = await supabase
      .from("stories")
      .delete()
      .eq("id", storyId)
      .eq("user_id", uid);
    if (error) return;
    setStories((prev) => prev.filter((item) => item.id !== storyId));
  }

  async function handleSaveEditPost(postId: string | number) {
    const trimmed = editingContent.trim();
    if (!trimmed || !supabase || !userId) return;
    const { error } = await supabase
      .from('posts')
      .update({ content: trimmed })
      .eq('id', postId)
      .eq('user_id', userId);
    if (error) {
      console.error('[POST_UPDATE_ERR]', error);
      return;
    }
    setPosts((prev) =>
      prev.map((item: any) => (item.id === postId ? { ...item, content: trimmed } : item))
    );
    setEditingPostId(null);
    setEditingContent('');
  }


  if (!userId) {
    return (
      <main className="min-h-dvh flex items-center justify-center px-4 bg-[radial-gradient(circle_at_top,#3b1675_0%,#09080f_65%)] text-white">
        <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#14121d]/90 p-6 text-center space-y-5 shadow-2xl">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500 via-purple-600 to-indigo-700 text-3xl font-black">
            N
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-bold">نبرة</h1>
            <p className="text-xs text-[#9c96b3]">تواصل .. أصدقاء .. مجتمع أفضل</p>
          </div>
          {error && <p className="text-xs text-red-300">{error}</p>}
          <button
            type="button"
            onClick={() => router.push("/login")}
            className="w-full rounded-2xl bg-gradient-to-r from-purple-600 to-violet-700 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/40"
          >
            تسجيل الدخول / إنشاء حساب
          </button>
        </div>
      </main>
    );



  }

  return (
    <div className="min-h-dvh bg-[var(--bg-app)] text-[var(--text-main)] pb-24">
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3">
          <span className="text-lg font-extrabold tracking-wide bg-gradient-to-r from-fuchsia-400 to-violet-400 bg-clip-text text-transparent">
            NABRA
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab("search")}
              className="rounded-full p-2 bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
              aria-label="بحث"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setTab("friends")}
              className="relative rounded-full p-2 bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
              aria-label="الإشعارات"
            >
              <Bell className="h-4 w-4" />
              {incomingRequests.length > 0 && (
                <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-violet-500" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-md px-4 pt-4 space-y-4">
        {error && (
          <div className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-200 flex items-center justify-between gap-2">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)}>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {tab === "feed" && (
          <>
            <section className="flex gap-3 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setShowStoryModal(true)}
                className="flex shrink-0 flex-col items-center gap-1.5"
              >
                <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-violet-500 bg-[var(--bg-card)]">
                  <Plus className="h-5 w-5 text-violet-400" />
                </div>
                <span className="text-[11px] text-[var(--text-muted)]">إضافة قصة</span>
              </button>
              {stories.map((st) => {
                const author = profiles[st.user_id];
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setActiveStory(st)}
                    className="flex shrink-0 flex-col items-center gap-1.5"
                  >
                    <div className="h-16 w-16 rounded-full p-0.5 bg-gradient-to-tr from-fuchsia-500 to-violet-600">
                      <img
                        src={st.media_url}
                        alt="قصة"
                        className="h-full w-full rounded-full object-cover bg-[var(--bg-card)]"
                      />
                    </div>
                    <span className="max-w-16 truncate text-[11px]">
                      {author?.full_name || "قصة"}
                    </span>
                  </button>
                );
      {/* زر حذف القصة */}
      {st.user_id === userId && (<button type="button" onClick={() => handleDeleteStory(st.id)} className="text-xs text-red-400 hover:underline">حذف</button>)}
              })}
            </section>

            <form
              onSubmit={handleCreatePost}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                {myProfile?.avatar_url ? (
                  <img
                    src={myProfile.avatar_url}
                    alt="صورة الحساب"
                    className="h-9 w-9 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-600 text-xs font-bold text-white">
                    {(myProfile?.full_name || userEmail || "ن").slice(0, 1).toUpperCase()}
                  </div>
                )}
                <input
                  type="text"
                  value={newPost}
                  onChange={(e) => setNewPost(e.target.value)}
                  placeholder="ماذا يدور في ذهنك؟"
                  className="flex-1 rounded-xl bg-[var(--bg-elevated)] px-3.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-violet-500"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--bg-elevated)] px-3 py-1.5 text-xs text-violet-300 hover:bg-violet-950/40">
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>{uploadingMedia ? "جاري الرفع..." : "رفع صورة"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const url = await uploadToMediaBucket(f);
                      if (url) setNewPostImage(url);
                    }}
                  />
                </label>
                {newPostImage && (
                  <button
                    type="button"
                    onClick={() => setNewPostImage("")}
                    className="text-[11px] text-rose-300"
                  >
                    إزالة الصورة
                  </button>
                )}
                <button
                  type="submit"
                  disabled={posting || uploadingMedia}
                  className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-purple-600 to-violet-700 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>نشر</span>
                </button>
              </div>
              {newPostImage && (
                <img
                  src={newPostImage}
                  alt="معاينة"
                  className="w-full max-h-48 rounded-xl object-cover border border-[var(--border-subtle)]"
                />
              )}
          </div>
            </form>

            <section className="space-y-3">
              {posts.length === 0 ? (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-8 text-center text-xs text-[var(--text-muted)]">
                  لا توجد منشورات بعد. ابدأ بأول منشور في نبرة.
                </div>
              ) : (
                posts.map((post) => {
                  const author = profiles[post.user_id];
                  const postComments = commentsByPost[post.id] ?? [];
                  return (
                    <article
                      key={post.id}
                      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-violet-700/40 text-sm font-bold text-violet-200 overflow-hidden">
                          {author?.avatar_url ? (
                            <img
                              src={author.avatar_url}
                              alt={author.full_name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            (author?.full_name || "م").slice(0, 1)
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-semibold">{author?.full_name || "عضو نبرة"}</p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {formatPostTimeHours(post.created_at)}
                          </p>
                        
                {String((post as any).user_id) === String(userId || '') && (
                  <div className="relative z-30">
                    <button
                      type="button"
                      aria-label="خيارات المنشور"
                      onClick={() => setOpenMenuPostId((prev) => (prev === post.id ? null : post.id))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white"
                    >
                      ⋯
                    </button>
                    {openMenuPostId === post.id && (
                      <div className="absolute left-0 top-9 w-36 rounded-xl border border-white/15 bg-zinc-900 py-1 text-sm text-white shadow-xl">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuPostId(null);
                            setEditingPostId(post.id);
                            setEditingContent(String((post as any).content ?? ''));
                          }}
                          className="block w-full px-3 py-2 text-right hover:bg-white/10"
                        >
                          تعديل المنشور
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuPostId(null);
                            void handleDeletePost(post.id);
                          }}
                          className="block w-full px-3 py-2 text-right text-red-400 hover:bg-white/10"
                        >
                          حذف المنشور
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
                      </div>
                      {editingPostId === post.id ? (
                <div className="space-y-2 rounded-xl border border-purple-500/40 bg-zinc-950/80 p-2.5">
                  <textarea
                    value={editingContent}
                    onChange={(e) => setEditingContent(e.target.value)}
                    rows={3}
                    className="w-full rounded-lg border border-white/15 bg-zinc-900 p-2 text-sm text-white"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => { setEditingPostId(null); setEditingContent(''); }}
                      className="rounded-lg bg-zinc-800 px-3 py-1 text-xs text-zinc-300"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={() => { void handleSaveEditPost(post.id); }}
                      className="rounded-lg bg-purple-600 px-3 py-1 text-xs text-white"
                    >
                      حفظ التعديل
                    </button>
                  </div>
                </div>
              ) : (
                post.content && <p className="text-sm leading-relaxed">{post.content}</p>
              )}
                      {post.image_url && (
                        <img
                          src={post.image_url}
                          alt="صورة المنشور"
                          className="w-full max-h-80 rounded-xl object-cover border border-[var(--border-subtle)]"
                        />
                      )}
                      <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5 text-xs text-[var(--text-muted)]">
                        <button
                          type="button"
                          onClick={() => handleToggleLike(post.id)}
                          className={`inline-flex items-center gap-1.5 ${
                            likedByMe[post.id] ? "text-rose-400 font-semibold" : ""
                          }`}
                        >
                          <Heart className="h-4 w-4" />
                          <span>{likesCount[post.id] ?? 0}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveCommentPostId((cur) => (cur === post.id ? null : post.id))
                          }
                          className="inline-flex items-center gap-1.5 hover:text-violet-400"
                        >
                          <MessageCircle className="h-4 w-4" />
                          <span>{postComments.length}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navigator.clipboard?.writeText(window.location.href)}
                          className="inline-flex items-center gap-1.5 hover:text-violet-400"
                        >
                          <Share2 className="h-4 w-4" />
                          <span>مشاركة</span>
                        </button>
                      </div>

                      {activeCommentPostId === post.id && (
                        <div className="space-y-2 border-t border-[var(--border-subtle)] pt-2.5">
                          {postComments.map((c) => (
                            <div
                              key={c.id}
                              className="rounded-xl bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                            >
                              <span className="font-semibold text-violet-300 ml-1.5">
                                {profiles[c.user_id]?.full_name || "عضو"}:
                              </span>
                              <span>{c.body}</span>
                            </div>
                          ))}
                          <form
                            onSubmit={(e) => handleAddComment(e, post.id)}
                            className="flex gap-2"
                          >
                            <input
                              type="text"
                              value={commentText}
                              onChange={(e) => setCommentText(e.target.value)}
                              placeholder="اكتب تعليقاً..."
                              className="flex-1 rounded-xl bg-[var(--bg-elevated)] px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-violet-500"
                            />
                            <button
                              type="submit"
                              className="rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              إرسال
                            </button>
                          </form>
                        </div>
                      )}
                    </article>
                  );
      {/* زر حذف المنشور */}
      {String(post.user_id) === String(userId) && (
  <div className="relative">
    <button
      type="button"
      aria-label="خيارات المنشور"
      onClick={() => setOpenPostMenuId((cur) => (cur === post.id ? null : post.id))}
      className="rounded-lg px-2 py-1 text-sm text-zinc-300 hover:bg-white/10"
    >
      ⋯
    </button>
    {openPostMenuId === post.id && (
      <div className="absolute left-0 top-8 z-20 w-32 rounded-xl border border-white/15 bg-[#141024] py-1 shadow-xl">
        <button
          type="button"
          onClick={() => {
            setOpenPostMenuId(null);
            setEditingPostId(post.id);
            setEditingContent(post.content ?? "");
          }}
          className="block w-full px-3 py-2 text-right text-xs text-violet-300 hover:bg-white/10"
        >
          تعديل
        </button>
        <button
          type="button"
          onClick={() => {
            setOpenPostMenuId(null);
            void handleDeletePost(post.id);
          }}
          className="block w-full px-3 py-2 text-right text-xs text-red-400 hover:bg-white/10"
        >
          حذف
        </button>
      </div>
    )}
  </div>
)}
                })
              )}
            </section>
          </>
        )}

        {tab === "chats" && (
            <section className="space-y-3">
              <h2 className="text-base font-bold">المحادثات</h2>
              <div className="space-y-2">
                {(() => { const chatPartnerSet = new Set(chatPartnerIds); return allProfiles.filter((pr) => pr.id !== userId).sort((a, b) => Number(chatPartnerSet.has(b.id)) - Number(chatPartnerSet.has(a.id))); })()
                  .map((pr) => (
                    <button
                      key={pr.id}
                      type="button"
                      onClick={() => router.push(`/chat/${pr.id}`)}
                      className="flex w-full items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-right"
                    >
                      <span className="text-sm font-semibold">{pr.full_name}</span>
                      <span className="text-xs text-violet-400">فتح المحادثة</span>
                    </button>
                  ))}
              </div>
            </section>
          )}

          {tab === "friends" && (
          <section className="space-y-4">
  {userId ? (
    <FriendsHub currentUserId={userId} onOpenChat={(friendId: string) => router.push(`/chat/${friendId}`)} />
  ) : (
    <p className="text-sm text-zinc-400">سجّل الدخول لعرض الأصدقاء وطلبات الصداقة.</p>
  )}
</section>
        )}

        {tab === "search" && (
          <section className="space-y-3">
            <h2 className="text-base font-bold">البحث</h2>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن أشخاص أو منشورات..."
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-violet-500"
            />
            <div className="space-y-2">
              {allProfiles
                .filter((p) =>
                  `${p.full_name} ${p.username ?? ""} ${p.city ?? ""}`
                    .toLowerCase()
                    .includes(searchQuery.trim().toLowerCase())
                )
                .map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => router.push(`/chat/${p.id}`)}
                    className="flex w-full items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-right"
                  >
                    <span className="text-sm font-semibold">{p.full_name}</span>
                    <span className="text-xs text-violet-400">مراسلة</span>
                  </button>
                ))}
            </div>
          </section>
        )}

        {tab === "profile" && (
          <section className="space-y-4">
            <div className="overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
              <div className="h-28 bg-gradient-to-r from-violet-900 via-purple-700 to-fuchsia-700 overflow-hidden">
                {myProfile?.cover_url && (
                  <img src={myProfile.cover_url} alt="غلاف" className="h-full w-full object-cover" />
                )}
              </div>
              <div className="px-4 pb-4 -mt-10 space-y-3">
                <div className="flex items-end justify-between">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-[var(--bg-card)] bg-violet-600 text-2xl font-black text-white overflow-hidden">
                    {myProfile?.avatar_url ? (
                      <img
                        src={myProfile.avatar_url}
                        alt="الصورة الشخصية"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      (myProfile?.full_name || userEmail || "ن").slice(0, 1).toUpperCase()
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingProfile((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-3 py-2 text-xs font-semibold text-white"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> تعديل
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSettings((v) => !v)}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium"
                    >
                      {showSettings ? "إغلاق" : "الإعدادات"}
                    </button>
                  </div>
                </div>
                <div>
                  <h2 className="text-lg font-bold">
                    {myProfile?.full_name || userEmail || "مستخدم نبرة"}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    {myProfile?.username ? `@${myProfile.username}` : userEmail}
                    {myProfile?.city ? ` • ${myProfile.city}` : ""}
                  </p>
                  {myProfile?.bio && <p className="mt-1 text-xs">{myProfile.bio}</p>}
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[var(--bg-elevated)] p-3 text-center">
                  <div>
                    <p className="text-sm font-bold">
                      {posts.filter((p) => p.user_id === userId).length}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">المنشورات</p>
                  </div>
                  <div role="button" tabIndex={0} onClick={() => setShowFriendsModal(true)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setShowFriendsModal(true); }}>
                    <p className="text-sm font-bold">{acceptedFriendIds.size}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">الأصدقاء</p>
                  </div>
                  <div>
                    <p className="text-sm font-bold">{incomingRequests.length}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">الطلبات</p>
                  </div>
                </div>
              </div>
            </div>

            {editingProfile && (
              <form
                onSubmit={handleSaveProfile}
                className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-2.5 text-xs"
              >
                <h3 className="text-sm font-bold">تعديل الملف الشخصي</h3>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="الاسم الكامل"
                  className="w-full rounded-xl bg-[var(--bg-elevated)] px-3 py-2"
                />
                <input
                  type="text"
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  placeholder="اسم المستخدم (بدون @)"
                  className="w-full rounded-xl bg-[var(--bg-elevated)] px-3 py-2"
                />
                <input
                  type="text"
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  placeholder="المدينة"
                  className="w-full rounded-xl bg-[var(--bg-elevated)] px-3 py-2"
                />
                <textarea
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  placeholder="نبذة تعريفية"
                  rows={2}
                  className="w-full rounded-xl bg-[var(--bg-elevated)] px-3 py-2"
                />
                <div className="grid grid-cols-2 gap-2">
                  <label className="cursor-pointer rounded-xl bg-[var(--bg-elevated)] px-3 py-2 text-center text-violet-300">
                    رفع صورة شخصية
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const url = await uploadToMediaBucket(f);
                        if (url) setEditAvatar(url);
                      }}
                    />
                  </label>
                  <label className="cursor-pointer rounded-xl bg-[var(--bg-elevated)] px-3 py-2 text-center text-violet-300">
                    رفع صورة غلاف
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const url = await uploadToMediaBucket(f);
                        if (url) setEditCover(url);
                      }}
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-gradient-to-r from-purple-600 to-violet-700 py-2.5 font-semibold text-white"
                >
                  حفظ التعديلات
                </button>
              </form>
            )}

            {showSettings && (
              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-3">
                <h3 className="text-sm font-bold">الإعدادات</h3>
                <div className="flex items-center justify-between rounded-2xl bg-[var(--bg-elevated)] p-3">
                  <span className="text-xs font-medium">المظهر</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleTheme("dark")}
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs ${
                        theme === "dark" ? "bg-violet-600 text-white" : ""
                      }`}
                    >
                      <Moon className="h-3.5 w-3.5" /> داكن
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleTheme("light")}
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs ${
                        theme === "light" ? "bg-violet-600 text-white" : ""
                      }`}
                    >
                      <Sun className="h-3.5 w-3.5" /> فاتح
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/15 py-2.5 text-xs font-semibold text-rose-200"
                >
                  <LogOut className="h-4 w-4" />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[var(--bg-card)] p-1 border border-[var(--border-subtle)] text-xs">
              {(["posts", "photos", "videos"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setProfileTab(k)}
                  className={`rounded-xl py-2 font-medium ${
                    profileTab === k ? "bg-violet-600 text-white" : "text-[var(--text-muted)]"
                  }`}
                >
                  {k === "posts" ? "المنشورات" : k === "photos" ? "الصور" : "الفيديوهات"}
                </button>
              ))}
            </div>

            <div className="space-y-2.5">
              {posts
                .filter((p) => p.user_id === userId)
                .filter((p) => (profileTab === "photos" ? !!p.image_url : true))
                .map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 text-sm space-y-2"
                  >
                    {p.content && <p>{p.content}</p>}
                    {p.image_url && (
                      <img
                        src={p.image_url}
                        alt="منشور"
                        className="w-full max-h-60 rounded-xl object-cover"
                      />
                    )}
                  </div>
                ))}
            </div>
          </section>
        )}
      
      {showFriendsModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center"
          onClick={() => setShowFriendsModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-white/10 bg-[#14111f] p-4 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
              <h3 className="text-sm font-bold">الأصدقاء ({acceptedFriendIds.size})</h3>
              <button
                type="button"
                onClick={() => setShowFriendsModal(false)}
                className="rounded-lg bg-white/10 px-2.5 py-1 text-xs hover:bg-white/20"
              >
                إغلاق
              </button>
            </div>
            {acceptedFriendIds.size === 0 ? (
              <p className="py-6 text-center text-xs text-white/60">لا يوجد أصدقاء حتى الآن.</p>
            ) : (
              <ul className="max-h-72 space-y-2 overflow-y-auto">
                {Array.from(acceptedFriendIds).map((fid) => {
                  const prof = profiles[fid];
                  const label = prof?.full_name || prof?.username || fid;
                  return (
                    <li
                      key={fid}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2.5 text-sm"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setShowFriendsModal(false);
                          setViewingProfileId(fid);
                        }}
                        className="min-w-0 flex-1 text-right hover:opacity-85"
                      >
                        <div className="truncate font-medium">{label}</div>
                        {prof?.username && (
                          <div className="truncate text-xs text-white/60">@{prof.username}</div>
                        )}
                      </button>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setShowFriendsModal(false);
                            setViewingProfileId(fid);
                          }}
                          className="rounded-lg bg-white/10 px-2.5 py-1.5 text-xs hover:bg-white/20"
                        >
                          الملف
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowFriendsModal(false);
                            if (typeof router !== "undefined") {
                              router.push(`/chat/${fid}`);
                            } else {
                              window.location.href = `/chat/${fid}`;
                            }
                          }}
                          className="rounded-lg bg-violet-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-violet-500"
                        >
                          محادثة
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {viewingProfileId && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 sm:items-center"
          onClick={() => setViewingProfileId(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-white/10 bg-[#14111f] p-5 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const prof = profiles[viewingProfileId];
              const name = prof?.full_name || prof?.username || viewingProfileId;
              const bio = (prof as { bio?: string | null } | undefined)?.bio;
              const friendPosts = posts.filter((p) => p.user_id === viewingProfileId);
              return (
                <>
                  <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
                    <div>
                      <h3 className="text-base font-bold">{name}</h3>
                      {prof?.username && (
                        <p className="text-xs text-white/60">@{prof.username}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewingProfileId(null)}
                      className="rounded-lg bg-white/10 px-2.5 py-1 text-xs hover:bg-white/20"
                    >
                      إغلاق
                    </button>
                  </div>
                  <p className="mb-4 rounded-xl bg-white/5 p-3 text-xs text-white/80">
                    {bio && bio.trim().length > 0 ? bio : "لا توجد نبذة تعريفية."}
                  </p>
                  <div className="mb-4 text-xs text-white/70">
                    منشوراته: <span className="font-bold text-white">{friendPosts.length}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const target = viewingProfileId;
                        setViewingProfileId(null);
                        if (typeof router !== "undefined") {
                          router.push(`/chat/${target}`);
                        } else {
                          window.location.href = `/chat/${target}`;
                        }
                      }}
                      className="flex-1 rounded-xl bg-violet-600 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
                    >
                      بدء محادثة
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setViewingProfileId(null);
                        setShowFriendsModal(true);
                      }}
                      className="rounded-xl bg-white/10 px-4 py-2.5 text-sm hover:bg-white/20"
                    >
                      الأصدقاء
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
</main>

      {showStoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleCreateStory}
            className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#14121d] p-5 space-y-3 text-white"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-violet-400" /> إضافة قصة جديدة
              </h3>
              <button type="button" onClick={() => setShowStoryModal(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <label className="block cursor-pointer rounded-xl border border-dashed border-violet-500/60 bg-[#0d0b14] p-4 text-center text-xs text-violet-300">
              {uploadingMedia ? "جاري الرفع..." : "اختر صورة للقصة من الجهاز"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setError(null);
                try {
                  const url = await uploadToMediaBucket(f);
                  if (url) setStoryUrl(url);
                } catch (err: any) {
                  console.error("[STORY_UPLOAD_ERR]", err);
                  setError(err?.message || "فشل رفع صورة القصة.");
                } finally {
                  e.target.value = "";
                }
              }}
              />
            </label>
            {storyUrl && (
              <img src={storyUrl} alt="قصة" className="w-full max-h-48 rounded-xl object-cover" />
            )}
                {error && <p data-story-error className="mt-2 text-xs text-red-400">{error}</p>}
            <input
              type="text"
              value={storyCaption}
              onChange={(e) => setStoryCaption(e.target.value)}
              placeholder="تعليق قصير (اختياري)"
              className="w-full rounded-xl bg-[#0d0b14] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={!storyUrl || posting || uploadingMedia}
              className="w-full rounded-xl bg-gradient-to-r from-purple-600 to-violet-700 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              نشر القصة
            </button>
          </form>
        </div>
      )}

      {activeStory && (
        <div
          onClick={() => setActiveStory(null)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4 text-white"
        >
          <img
            src={activeStory.media_url}
            alt="عرض القصة"
            className="max-h-[75dvh] w-full max-w-md rounded-2xl object-contain"
          />
          {activeStory.caption && (
            <p className="mt-3 text-sm text-center">{activeStory.caption}</p>
          )}
        </div>
      )}

      <BottomNav active={tab} onChange={setTab} />
    </div>
  );

}