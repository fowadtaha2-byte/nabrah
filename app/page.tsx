"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const asText = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));
const asRecord = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" ? (v as Record<string, unknown>) : {};
const asComments = (v: unknown): Array<Record<string, unknown>> =>
  Array.isArray(v) ? v.map(asRecord) : [];
const asKey = (v: unknown, fallback: string | number): string | number =>
  typeof v === "string" || typeof v === "number" ? v : fallback;


const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const sb = url && key ? createClient(url, key) : null;

const panel: React.CSSProperties = {
  background: "#171422",
  border: "1px solid #2a233d",
  borderRadius: 16,
  padding: 12,
  marginBottom: 10,
};

const field: React.CSSProperties = {
  background: "#0f0d17",
  color: "#fff",
  border: "1px solid #2e2547",
  borderRadius: 10,
  padding: 10,
  width: "100%",
};

const purple: React.CSSProperties = {
  background: "#8b3dff",
  color: "#fff",
  border: "none",
  borderRadius: 10,
  padding: "9px 14px",
  cursor: "pointer",
};

export default function NabrahApp() {
  const [tab, setTab] = useState<"home" | "chats" | "friends" | "profile">("home");
  const [uid, setUid] = useState<string | null>(null);
  const [me, setMe] = useState<Record<string, unknown> | null>(null);
  const [users, setUsers] = useState<Record<string, unknown>[]>([]);
  const [posts, setPosts] = useState<Record<string, unknown>[]>([]);
  const [stories, setStories] = useState<Record<string, unknown>[]>([]);
  const [requests, setRequests] = useState<Record<string, unknown>[]>([]);
  const [friends, setFriends] = useState<Record<string, unknown>[]>([]);
  const [messages, setMessages] = useState<Record<string, unknown>[]>([]);
  const [chatWith, setChatWith] = useState<Record<string, unknown> | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [postText, setPostText] = useState("");
  const [postImg, setPostImg] = useState("");
  const [storyText, setStoryText] = useState("");
  const [chatText, setChatText] = useState("");
  const [commentText, setCommentText] = useState("");
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [activeStory, setActiveStory] = useState<Record<string, unknown> | null>(null);
  const [showPostBox, setShowPostBox] = useState(false);
  const [showStoryBox, setShowStoryBox] = useState(false);
  const [editProfile, setEditProfile] = useState(false);
  const [editName, setEditName] = useState("");
  const [editBio, setEditBio] = useState("");
  const [friendSearch, setFriendSearch] = useState("");
  const [friendTab, setFriendTab] = useState<"all" | "requests" | "suggestions">("all");
  const [profileTab, setProfileTab] = useState<"posts" | "photos">("posts");

  const loadData = useCallback(async (id: string) => {
    if (!sb) return;

    try {
      const profileResult = await sb
        .from("profiles")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (profileResult.error) throw profileResult.error;

      let profile = profileResult.data;

      if (!profile) {
        const { data: authData } = await sb.auth.getUser();
        const user = authData.user;

        const { data, error: insertError } = await sb
          .from("profiles")
          .insert({
            id,
            email: user?.email ?? "",
            full_name:
              user?.user_metadata?.full_name ||
              user?.email?.split("@")[0] ||
              "مستخدم نبرة",
            username: `user_${id.slice(0, 8)}`,
          })
          .select("*")
          .single();

        if (insertError) throw insertError;
        profile = data;
      }

      setMe(profile);
      setEditName(profile.full_name || "");
      setEditBio(profile.bio || "");

      const [usersResult, postsResult, likesResult, commentsResult, storiesResult, requestsResult, friendsResult, messagesResult] =
        await Promise.all([
          sb.from("profiles").select("*").order("updated_at", { ascending: false }),
          sb.from("posts").select("*, profiles!posts_author_id_fkey(*)").order("created_at", { ascending: false }),
          sb.from("post_likes").select("*"),
          sb.from("post_comments").select("*, profiles!post_comments_author_id_fkey(*)").order("created_at", { ascending: true }),
          sb.from("stories").select("*, profiles!stories_author_id_fkey(*)").gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }),
          sb.from("friend_requests").select("*").or(`sender_id.eq.${id},receiver_id.eq.${id}`),
          sb.from("friendships").select("*").or(`user_id.eq.${id},friend_id.eq.${id}`),
          sb.from("messages").select("*").or(`sender_id.eq.${id},receiver_id.eq.${id}`).order("created_at", { ascending: true }),
        ]);

      if (usersResult.error) throw usersResult.error;
      if (postsResult.error) throw postsResult.error;
      if (likesResult.error) throw likesResult.error;
      if (commentsResult.error) throw commentsResult.error;
      if (storiesResult.error) throw storiesResult.error;
      if (requestsResult.error) throw requestsResult.error;
      if (friendsResult.error) throw friendsResult.error;
      if (messagesResult.error) throw messagesResult.error;

      setUsers(usersResult.data || []);
      setStories(storiesResult.data || []);
      setRequests(requestsResult.data || []);
      setFriends(friendsResult.data || []);
      setMessages(messagesResult.data || []);

      const likes = likesResult.data || [];
      const comments = commentsResult.data || [];

      setPosts(
        (postsResult.data || []).map((post: Record<string, unknown>) => ({
          ...post,
          likes: likes.filter((like: Record<string, unknown>) => like.post_id === post.id).length,
          liked: likes.some(
            (like: Record<string, unknown>) => like.post_id === post.id && like.user_id === id
          ),
          comments: comments.filter(
            (comment: Record<string, unknown>) => comment.post_id === post.id
          ),
        }))
      );

      setError("");
    } catch (err: unknown) {
      console.error("NABRA load error:", err);
      setError(err instanceof Error ? err.message : "حدث خطأ أثناء تحميل البيانات");
    }
  }, []);

  useEffect(() => {
    if (!sb) { queueMicrotask(() => { setError("تعذر الاتصال بـ Supabase. تحقق من متغيرات البيئة."); setLoading(false); }); return; }

    let active = true;

    const checkSession = async () => {
      const { data, error: sessionError } = await sb.auth.getSession();

      if (!active) return;

      if (sessionError) {
        setError(sessionError.message);
        setLoading(false);
        return;
      }

      const user = data.session?.user;

      if (user) {
        setUid(user.id);
        await loadData(user.id);
      }

      if (active) setLoading(false);
    };

    void checkSession();

    const { data: listener } = sb.auth.onAuthStateChange(
      async (_event, session) => {
        if (!active) return;

        const user = session?.user;

        if (user) {
          setUid(user.id);
          await loadData(user.id);
        } else {
          setUid(null);
          setMe(null);
          setUsers([]);
          setPosts([]);
          setStories([]);
          setFriends([]);
          setRequests([]);
          setMessages([]);
        }

        if (active) setLoading(false);
      }
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadData]);

  useEffect(() => {
    if (!sb || !uid) return;

    const channel = sb
      .channel(`nabra-messages-${uid}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `receiver_id=eq.${uid}`,
        },
        (payload) => {
          const message = payload.new as Record<string, unknown>;
          setMessages((old) => [...old, message]);
        }
      )
      .subscribe();

    return () => {
      void sb.removeChannel(channel);
    };
  }, [uid]);

  async function addPost(e: React.FormEvent) {
    e.preventDefault();
    if (!sb || !uid || !postText.trim()) return;

    const { error } = await sb.from("posts").insert({
      author_id: uid,
      content: postText.trim(),
      media_url: postImg.trim(),
      media_type: postImg.trim() ? "image" : "none",
    });

    if (error) {
      alert(error.message);
      return;
    }

    setPostText("");
    setPostImg("");
    setShowPostBox(false);
    await loadData(uid);
  }

  async function addStory(e: React.FormEvent) {
    e.preventDefault();
    if (!sb || !uid || !storyText.trim()) return;

    const { error } = await sb.from("stories").insert({
      author_id: uid,
      caption: storyText.trim(),
      media_url: "",
      media_type: "image",
    });

    if (error) {
      alert(error.message);
      return;
    }

    setStoryText("");
    setShowStoryBox(false);
    await loadData(uid);
  }

  async function toggleLike(post: Record<string, unknown>) {
    if (!sb || !uid) return;

    if (post.liked) {
      await sb.from("post_likes").delete()
        .eq("post_id", post.id)
        .eq("user_id", uid);
    } else {
      await sb.from("post_likes").insert({
        post_id: post.id,
        user_id: uid,
      });
    }

    await loadData(uid);
  }

  async function addComment(e: React.FormEvent, postId: string | number ) {
    e.preventDefault();
    if (!sb || !uid || !commentText.trim()) return;

    const { error } = await sb.from("post_comments").insert({
      post_id: postId,
      author_id: uid,
      body: commentText.trim(),
    });

    if (error) {
      alert(error.message);
      return;
    }

    setCommentText("");
    await loadData(uid);
  }

  async function sendRequest(targetId: unknown) {
    if (!sb || !uid || targetId === uid) return;

    const { error } = await sb.from("friend_requests").insert({
      sender_id: uid,
      receiver_id: targetId,
      status: "pending",
    });

    if (error) {
      alert(error.message);
      return;
    }

    await loadData(uid);
  }

  async function acceptRequest(request: Record<string, unknown>) {
    if (!sb || !uid) return;

    const { error } = await sb
      .from("friend_requests")
      .update({ status: "accepted" })
      .eq("id", request.id)
      .eq("receiver_id", uid);

    if (error) {
      alert(error.message);
      return;
    }

    await sb.from("friendships").upsert([
      { user_id: uid, friend_id: request.sender_id },
      { user_id: request.sender_id, friend_id: uid },
    ]);

    await loadData(uid);
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!sb || !uid || !chatWith || !chatText.trim()) return;

    const { error } = await sb.from("messages").insert({
      sender_id: uid,
      receiver_id: chatWith.id,
      msg_type: "text",
      content: chatText.trim(),
    });

    if (error) {
      alert(error.message);
      return;
    }

    setChatText("");
    await loadData(uid);
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!sb || !uid) return;

    const { error } = await sb
      .from("profiles")
      .update({
        full_name: editName.trim() || "مستخدم",
        bio: editBio.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", uid);

    if (error) {
      alert(error.message);
      return;
    }

    setEditProfile(false);
    await loadData(uid);
  }

  async function logout() {
    if (!sb) return;
    await sb.auth.signOut();
    window.location.assign("/login");
  }

  if (loading) {
    return (
      <main style={{
        minHeight: "100vh",
        background: "#0d0b14",
        color: "#fff",
        display: "grid",
        placeItems: "center",
      }}>
        جاري تحميل نبرة...
      </main>
    );
  }

  if (!uid) {
    return (
      <main style={{
        minHeight: "100vh",
        background: "#0d0b14",
        color: "#fff",
        display: "grid",
        placeItems: "center",
        padding: 20,
        direction: "rtl",
      }}>
        <div style={{ ...panel, width: "100%", maxWidth: 380, textAlign: "center", padding: 24 }}>
          <h1 style={{ color: "#c084fc" }}>نبرة</h1>
          <p style={{ color: "#aaa" }}>مرحباً بك في مجتمع نبرة</p>
          {error && <p style={{ color: "#fda4af" }}>{error}</p>}
          <Link href="/login" style={{ ...purple, display: "block", textDecoration: "none" }}>
            تسجيل الدخول / إنشاء حساب
          </Link>
        </div>
      </main>
    );
  }

  const acceptedIds = friends
    .filter((f) => f.user_id === uid)
    .map((f) => f.friend_id);

  const friendUsers = users.filter((u) => acceptedIds.includes(u.id));

  const incomingRequests = requests.filter(
    (r) => r.receiver_id === uid && r.status === "pending"
  );

  const linkedIds = [
    ...friends.map((f) => f.user_id === uid ? f.friend_id : f.user_id),
    ...requests.map((r) => r.sender_id === uid ? r.receiver_id : r.sender_id),
  ];

  const suggestions = users.filter(
    (u) =>
      u.id !== uid &&
      !linkedIds.includes(u.id) &&
      String(u.full_name || "")
        .toLowerCase()
        .includes(friendSearch.toLowerCase())
  );

  const myPosts = posts.filter((p) => p.author_id === uid);

  return (
    <main style={{
      minHeight: "100vh",
      background: "#0d0b14",
      color: "#fff",
      direction: "rtl",
      paddingBottom: 75,
    }}>
      <div style={{ maxWidth: 440, margin: "auto", padding: 14 }}>

        <header style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}>
          <strong style={{ fontSize: 23, color: "#c084fc" }}>نبرة</strong>
          <button style={purple} onClick={() => setShowPostBox(!showPostBox)}>
            + منشور
          </button>
        </header>

        {error && (
          <div style={{ ...panel, color: "#fda4af" }}>{error}</div>
        )}

        {showPostBox && (
          <form onSubmit={addPost} style={{ ...panel, display: "grid", gap: 8 }}>
            <textarea
              required
              rows={3}
              placeholder="اكتب منشورك هنا..."
              value={postText}
              onChange={(e) => setPostText(e.target.value)}
              style={field}
            />
            <input
              type="url"
              placeholder="رابط صورة اختياري"
              value={postImg}
              onChange={(e) => setPostImg(e.target.value)}
              style={field}
            />
            <button style={purple}>نشر</button>
          </form>
        )}

        {tab === "home" && (
          <>
            <section style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 12 }}>
              <button
                onClick={() => setShowStoryBox(!showStoryBox)}
                style={{ ...panel, minWidth: 85, color: "#c084fc" }}
              >
                + إضافة قصة
              </button>

              {stories.map((story) => (
                <button
                  key={asKey(story.id, 0)}
                  onClick={() => setActiveStory(story)}
                  style={{
                    background: "transparent",
                    color: "#fff",
                    border: "none",
                    minWidth: 70,
                  }}
                >
                  <div style={{
                    width: 58,
                    height: 58,
                    borderRadius: "50%",
                    border: "2px solid #a855f7",
                    display: "grid",
                    placeItems: "center",
                    margin: "auto",
                  }}>
                    {asText((story.profiles as Record<string, unknown> | undefined)?.full_name || "ن").slice(0, 1)}
                  </div>
                  <small>{asText((story.profiles as Record<string, unknown> | undefined)?.full_name) || "مستخدم"}</small>
                </button>
              ))}
            </section>

            {showStoryBox && (
              <form onSubmit={addStory} style={{ ...panel, display: "flex", gap: 8 }}>
                <input
                  required
                  value={storyText}
                  onChange={(e) => setStoryText(e.target.value)}
                  placeholder="اكتب قصتك..."
                  style={field}
                />
                <button style={purple}>نشر</button>
              </form>
            )}

            {activeStory && (
              <div style={panel}>
                <button onClick={() => setActiveStory(null)} style={purple}>إغلاق</button>
                <h3>{asText(asRecord(activeStory.profiles).full_name)}</h3>
                <p>{asText(activeStory.caption)}</p>
                {Boolean(activeStory.media_url) && (
                  <img src={asText(activeStory.media_url)} alt="" style={{ width: "100%", borderRadius: 12 }} />
                )}
              </div>
            )}

            {posts.length === 0 && (
              <p style={{ textAlign: "center", color: "#aaa" }}>لا توجد منشورات بعد.</p>
            )}

            {posts.map((post) => (
              <article key={asKey(post?.id, 0)} style={panel}>
                <strong>{asText(asRecord(post.profiles).full_name) || "مستخدم"}</strong>
                <p>{asText(post?.content)}</p>

                {Boolean(post.media_url) && post.media_type === "image" && (
                  <img
                    src={asText(post?.media_url)}
                    alt=""
                    style={{ width: "100%", borderRadius: 12 }}
                  />
                )}

                {Boolean(post.media_url) && post.media_type === "video" && (
                  <video src={asText(post?.media_url)} controls style={{ width: "100%" }} />
                )}

                <div style={{ display: "flex", gap: 18, marginTop: 10 }}>
                  <button
                    onClick={() => toggleLike(post)}
                    style={{ background: "none", border: 0, color: Boolean(post.liked) ? "#ec4899" : "#ccc" }}
                  >
                    ♥ {asText(post.likes)}
                  </button>
                  <button
                    onClick={() => setOpenComments((prev) => { const k = String(post.id ?? ''); return prev === k ? null : k; })}
                    style={{ background: "none", border: 0, color: "#ccc" }}
                  >
                    💬 {asComments(post.comments).length}
                  </button>
                </div>

                {openComments === post.id && (
                  <div style={{ marginTop: 10 }}>
                    {asComments(post.comments).map((comment) => (
                      <p key={asKey(comment.id, 0)} style={{ background: "#0f0d17", padding: 8, borderRadius: 8 }}>
                        <strong>{asText(asRecord(comment.profiles).full_name)}: </strong>
                        {asText(comment.body)}
                      </p>
                    ))}

                    <form onSubmit={(e) => addComment(e, asKey(post.id, 0))} style={{ display: "flex", gap: 6 }}>
                      <input
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="اكتب تعليقاً..."
                        style={field}
                      />
                      <button style={purple}>إرسال</button>
                    </form>
                  </div>
                )}
              </article>
            ))}
          </>
        )}

        {tab === "chats" && (
          <section>
            <h3>المحادثات</h3>

            {chatWith ? (
              <div style={panel}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <strong>{asText(chatWith.full_name)}</strong>
                  <button style={purple} onClick={() => setChatWith(null)}>رجوع</button>
                </div>

                <div style={{ minHeight: 200, marginTop: 12 }}>
                  {messages
                    .filter((m) =>
                      (m.sender_id === uid && m.receiver_id === chatWith.id) ||
                      (m.sender_id === chatWith.id && m.receiver_id === uid)
                    )
                    .map((message) => (
                      <div
                        key={asKey(message.id, 0)}
                        style={{
                          background: message.sender_id === uid ? "#6d28d9" : "#252036",
                          padding: 10,
                          borderRadius: 10,
                          marginBottom: 7,
                          maxWidth: "85%",
                          marginRight: message.sender_id === uid ? "auto" : 0,
                        }}
                      >
                        {asText(message.content)}
                      </div>
                    ))}
                </div>

                <form onSubmit={sendMessage} style={{ display: "flex", gap: 6 }}>
                  <input
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="اكتب رسالتك..."
                    style={field}
                  />
                  <button style={purple}>إرسال</button>
                </form>
              </div>
            ) : (
              users.filter((u) => u.id !== uid).map((user) => (
                <button
                  key={asKey(user.id, 0)}
                  onClick={() => setChatWith(user)}
                  style={{ ...panel, width: "100%", color: "#fff", textAlign: "right" }}
                >
                  {asText(user.full_name)}
                  <span style={{ float: "left", color: "#c084fc" }}>مراسلة</span>
                </button>
              ))
            )}
          </section>
        )}

        {tab === "friends" && (
          <section>
            <h3>الأصدقاء</h3>

            <div style={{ display: "flex", gap: 5, marginBottom: 12 }}>
              <button style={purple} onClick={() => setFriendTab("all")}>الأصدقاء</button>
              <button style={purple} onClick={() => setFriendTab("requests")}>الطلبات</button>
              <button style={purple} onClick={() => setFriendTab("suggestions")}>مقترحون</button>
            </div>

            {friendTab === "all" && friendUsers.map((user) => (
              <div key={asKey(user.id, 0)} style={panel}>{asText(user.full_name)}</div>
            ))}

            {friendTab === "requests" && incomingRequests.map((request) => (
              <div key={asKey(request.id, 0)} style={{ ...panel, display: "flex", justifyContent: "space-between" }}>
                <span>{asText(asRecord(users.find((u) => u.id === request.sender_id)).full_name) || "مستخدم"}</span>
                <button style={purple} onClick={() => acceptRequest(request)}>قبول</button>
              </div>
            ))}

            {friendTab === "suggestions" && (
              <>
                <input
                  value={friendSearch}
                  onChange={(e) => setFriendSearch(e.target.value)}
                  placeholder="ابحث عن مستخدم..."
                  style={{ ...field, marginBottom: 10 }}
                />
                {suggestions.map((user) => (
                  <div key={asKey(user.id, 0)} style={{ ...panel, display: "flex", justifyContent: "space-between" }}>
                    <span>{asText(user.full_name)}</span>
                    <button style={purple} onClick={() => sendRequest(asKey(user.id, ""))}>إضافة</button>
                  </div>
                ))}
              </>
            )}
          </section>
        )}

        {tab === "profile" && me && (
          <section style={{ textAlign: "center" }}>
            <div style={panel}>
              <h2>{asText(me.full_name)}</h2>
              <p style={{ color: "#aaa" }}>{asText(me?.bio)}</p>

              <div style={{ display: "flex", justifyContent: "space-around", margin: "18px 0" }}>
                <div>{myPosts.length}<small style={{ display: "block" }}>منشورات</small></div>
                <div>{friendUsers.length}<small style={{ display: "block" }}>أصدقاء</small></div>
              </div>

              <button style={{ ...purple, width: "100%", marginBottom: 8 }} onClick={() => setEditProfile(!editProfile)}>
                تعديل الملف الشخصي
              </button>
              <button
                style={{ ...purple, width: "100%", background: "#3b1722", color: "#fda4af" }}
                onClick={logout}
              >
                تسجيل الخروج
              </button>
            </div>

            {editProfile && (
              <form onSubmit={saveProfile} style={{ ...panel, display: "grid", gap: 8 }}>
                <input value={editName} onChange={(e) => setEditName(e.target.value)} style={field} placeholder="الاسم" />
                <input value={editBio} onChange={(e) => setEditBio(e.target.value)} style={field} placeholder="نبذة عنك" />
                <button style={purple}>حفظ التعديلات</button>
              </form>
            )}

            <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
              <button style={purple} onClick={() => setProfileTab("posts")}>المنشورات</button>
              <button style={purple} onClick={() => setProfileTab("photos")}>الصور</button>
            </div>

            {profileTab === "posts" && myPosts.map((post) => (
              <div key={asKey(post?.id, 0)} style={{ ...panel, textAlign: "right" }}>{asText(post?.content)}</div>
            ))}

            {profileTab === "photos" && myPosts.filter((post) => post.media_url && post.media_type === "image").map((post) => (
              <img key={asKey(post?.id, 0)} src={asText(post?.media_url)} alt="" style={{ width: "100%", borderRadius: 12, marginBottom: 8 }} />
            ))}
          </section>
        )}
      </div>

      <nav style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        background: "#14111f",
        borderTop: "1px solid #28213b",
        display: "grid",
        gridTemplateColumns: "repeat(4, 1fr)",
        padding: 10,
      }}>
        {([
          ["home", "الرئيسية"],
          ["chats", "المحادثات"],
          ["friends", "الأصدقاء"],
          ["profile", "ملفي"],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            style={{
              background: "none",
              border: "none",
              color: tab === value ? "#a855f7" : "#9c94b3",
              fontWeight: 700,
              padding: 8,
            }}
          >
            {label}
          </button>
        ))}
      </nav>
    </main>
  );
}
