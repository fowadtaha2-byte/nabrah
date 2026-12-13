"use client";
import Link from "next/link";
import { useEffect, useState, useCallback } from "react";
import { createClient } from "@supabase/supabase-js";

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}
const sb = getSupabaseClient();

export default function NabrahApp() {
  const [tab, setTab] = useState<"home" | "chats" | "friends" | "profile">("home");
  const [friendSearch, setFriendSearch] = useState("");
  const [sentIds, setSentIds] = useState<string[]>([]);
  const [globalBanner, setGlobalBanner] = useState<{ title: string; body: string; href?: string; isCall?: boolean } | null>(null);
  const [fTab, setFTab] = useState<"all" | "req" | "sug">("all");
  const [pTab, setPTab] = useState<"posts" | "photos" | "videos">("posts");
  const [uid, setUid] = useState<string | null>(null);
  const [me, setMe] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);
  const [stories, setStories] = useState<any[]>([]);
  const [friends, setFriends] = useState<any[]>([]);
  const [msgs, setMsgs] = useState<any[]>([]);
  const [chatWith, setChatWith] = useState<any>(null);
  const [postText, setPostText] = useState("");
  const [postImg, setPostImg] = useState("");
  const [storyText, setStoryText] = useState("");
  const [chatText, setChatText] = useState("");
  const [commentText, setCommentText] = useState("");
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [showPostBox, setShowPostBox] = useState(false);
  const [showStoryBox, setShowStoryBox] = useState(false);
  const [activeStory, setActiveStory] = useState<any>(null);
  const [editProfile, setEditProfile] = useState(false);
  const [editName, setEditName] = useState("");
  const [editBio, setEditBio] = useState("");
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async (id: string, email?: string, metaName?: string) => {
    if (!sb) return;
    let { data: prof } = await sb.from("profiles").select("*").eq("id", id).maybeSingle();
    if (!prof) {
      const display = metaName || (email ? email.split("@")[0] : "مستخدم");
      const { data: created } = await sb.from("profiles").insert({ id, email: email ?? null, full_name: display, username: `u_${id.slice(0, 5)}`, bio: "أهلاً بكم في نبرة" }).select("*").single();
      prof = created;
    }
    if (prof) { setMe(prof); setEditName(prof.full_name); setEditBio(prof.bio ?? ""); }
    let uList: any = null; try { const res = await sb.from("profiles").select("*").order("created_at", { ascending: false }); if (!res.error) uList = res.data; } catch {}
    if (uList) setUsers(uList);
    let sList: any = null; try { const res = await sb.from("stories").select("*, profiles(*)").order("created_at", { ascending: false }); if (!res.error) sList = res.data; } catch {}
    if (sList) setStories(sList);
    let pList: any = null; try { const res = await sb.from("posts").select("*, profiles(*)").order("created_at", { ascending: false }); if (!res.error) pList = res.data; } catch {}
    let lList: any = null; try { const res = await sb.from("post_likes").select("*"); if (!res.error) lList = res.data; } catch {}
    let cList: any = null; try { const res = await sb.from("post_comments").select("*, profiles(*)").order("created_at", { ascending: true }); if (!res.error) cList = res.data; } catch {}
    if (pList) {
      setPosts(pList.map((p: any) => {
        const pl = (lList ?? []).filter((l: any) => l.post_id === p.id);
        return { ...p, likes: pl.length, liked: pl.some((l: any) => l.user_id === id), comments: (cList ?? []).filter((c: any) => c.post_id === p.id) };
      }));
    }
    const { data: fList } = await sb!.from("friendships").select("*").or(`requester_id.eq.${id},addressee_id.eq.${id}`);
    if (fList) setFriends(fList);
    const { data: mList } = await sb!.from("direct_messages").select("*").or(`sender_id.eq.${id},receiver_id.eq.${id}`).order("created_at", { ascending: true });
    if (mList) setMsgs(mList);
  }, []);

  useEffect(() => {
    if (!sb) return;
sb.auth.getSession().then(async ({ data }) => {
    if (!sb) return;
      let u = data.session?.user;
      if (!u && sb) {
        const r = await sb.auth.getUser().catch(() => ({ data: { user: null } }));
        u = r.data?.user ?? undefined;
      }
      if (!u) {
        await new Promise((res) => setTimeout(res, 400));
        if (sb) {
          const retry = await sb.auth.getSession().catch(() => ({ data: { session: null } }));
          u = retry.data?.session?.user;
        }
      }
      if (u) { setUid(u.id); loadData(u.id, u.email, u.user_metadata?.full_name).finally(() => setLoading(false)); }
      else setLoading(false);
    });
    const { data: sub } = sb!.auth.onAuthStateChange((_e, s) => {
      const u = s?.user;
      if (u) { setUid(u.id); loadData(u.id, u.email, u.user_metadata?.full_name); }
      else { setUid(null); setMe(null); }
    });
  useEffect(() => {
    if (!sb || !uid) return;
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      if (typeof Notification !== "undefined" && typeof Notification.requestPermission === "function") { void Notification.requestPermission().catch(() => {}); }
    }
    const ch = sb.channel("global-alerts-listener")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `receiver_id=eq.${uid}` }, (payload: any) => {
        const msg = payload?.new;
        if (!msg || msg.sender_id === uid) return;
        try { const a = typeof window !== "undefined" ? new Audio("/sounds/message-tone.mp3") : undefined; if (a) void a.play().catch(() => {}); } catch {}
        const txt = msg.audio_url ? "رسالة صوتية جديدة" : (msg.content || "رسالة جديدة");
        setGlobalBanner({ title: "رسالة جديدة", body: txt, href: `/chat/${msg.sender_id}` });
        if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted" && document.hidden) {
          try { if (typeof Notification !== "undefined" && Notification.permission === "granted") { try { if (typeof Notification !== "undefined" && Notification.permission === "granted") { new Notification("رسالة جديدة - نبضة", { body: txt }); } } catch {} } } catch {}
        }
      })
      .on("broadcast", { event: "call-signal" }, ({ payload }: any) => {
        if (!payload || payload.targetUserId !== uid || payload.action !== "incoming") return;
        try { const r = typeof window !== "undefined" ? new Audio("/sounds/ringtone.mp3") : undefined; if (r) { r.loop = true; void r.play().catch(() => {}); } setTimeout(() => { if (r) { r.pause(); r.currentTime = 0; } }, 20000); } catch {}
        const label = payload.callType === "video" ? "مكالمة فيديو واردة" : "مكالمة صوتية واردة";
        setGlobalBanner({ title: label, body: payload.senderName || "صديق", href: payload.senderId ? `/chat/${payload.senderId}` : undefined, isCall: true });
        if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted" && document.hidden) {
          try { if (typeof Notification !== "undefined" && Notification.permission === "granted") { try { if (typeof Notification !== "undefined" && Notification.permission === "granted") { new Notification(label, { body: payload.senderName || "مكالمة واردة على نبضة" }); } } catch {} } } catch {}
        }
      })
      .subscribe();
    return () => { void sb.removeChannel(ch); };
  }, [sb, uid]);

    return () => sub.subscription.unsubscribe();
  }, [loadData]);
  async function addPost(e: React.FormEvent) {
    if (!sb) return;
e.preventDefault();
    if (!uid || !postText.trim()) return;
    await sb.from("posts").insert({ user_id: uid, content: postText.trim(), image_url: postImg.trim() || null });
    setPostText(""); setPostImg(""); setShowPostBox(false); loadData(uid);
  }
  async function addStory(e: React.FormEvent) {
    if (!sb) return;
e.preventDefault();
    if (!uid || !storyText.trim()) return;
    await sb.from("stories").insert({ user_id: uid, caption: storyText.trim() });
    setStoryText(""); setShowStoryBox(false); loadData(uid);
  }
  async function toggleLike(p: any) {
    if (!sb) return;
if (!uid) return;
    if (p.liked) await sb.from("post_likes").delete().match({ post_id: p.id, user_id: uid });
    else await sb.from("post_likes").insert({ post_id: p.id, user_id: uid });
    loadData(uid);
  }
  async function addComment(e: React.FormEvent, postId: string) {
    if (!sb) return;
e.preventDefault();
    if (!uid || !commentText.trim()) return;
    await sb.from("post_comments").insert({ post_id: postId, user_id: uid, content: commentText.trim() });
    setCommentText(""); loadData(uid);
  }
  async function sendReq(targetId: string) {
    if (!sb) return;
    setSentIds((prev) => (prev.includes(targetId) ? prev : [...prev, targetId]));
if (!uid) return;
    await sb.from("friendships").insert({ requester_id: uid, addressee_id: targetId, status: "pending" });
    loadData(uid);
  }
  async function acceptReq(id: string) {
    if (!sb) return;
    setFriends((prev: any[]) => prev.map((f) => (f.id === id ? { ...f, status: "accepted" } : f)));
if (!uid) return;
    await sb.from("friendships").update({ status: "accepted" }).eq("id", id);
    loadData(uid);
  }
  async function sendMsg(e: React.FormEvent) {
    if (!sb) return;
e.preventDefault();
    if (!uid || !chatWith || !chatText.trim()) return;
    await sb.from("direct_messages").insert({ sender_id: uid, receiver_id: chatWith.id, content: chatText.trim() });
    setChatText(""); loadData(uid);
  }
  async function saveProfile(e: React.FormEvent) {
    if (!sb) return;
e.preventDefault();
    if (!uid) return;
    await sb.from("profiles").update({ full_name: editName.trim() || "مستخدم", bio: editBio.trim() }).eq("id", uid);
    setEditProfile(false); loadData(uid);
  }

  if (loading) return <div style={{ minHeight: "100vh", background: "#0d0b14", color: "#fff", display: "grid", placeItems: "center" }}>جاري تحميل نبرة...</div>;
  if (!uid) // Global messages & call notifications listener
  return (
    <div style={{ minHeight: "100vh", background: "#0d0b14", color: "#fff", display: "grid", placeItems: "center", padding: 20, direction: "rtl" }}>
          {globalBanner && (<div style={{ position: "fixed", top: 12, left: 12, right: 12, zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "10px 14px", borderRadius: 14, background: globalBanner.isCall ? "#7c2d12" : "#2e1065", border: "1px solid #a855f7", color: "#fff" }}><div><div style={{ fontWeight: 700, fontSize: 13 }}>{globalBanner.title}</div><div style={{ fontSize: 12, opacity: 0.9 }}>{globalBanner.body}</div></div><div style={{ display: "flex", gap: 6 }}>{globalBanner.href && (<a href={globalBanner.href} style={{ padding: "6px 10px", borderRadius: 10, background: "#8b3dff", color: "#fff", textDecoration: "none", fontSize: 12 }}>فتح</a>)}<button type="button" onClick={() => setGlobalBanner(null)} style={{ padding: "6px 10px", borderRadius: 10, border: "none", background: "#171422", color: "#fff", fontSize: 12 }}>إغلاق</button></div></div>)}
      <div style={{ width: "100%", maxWidth: 380, background: "#171422", border: "1px solid #2e2547", borderRadius: 22, padding: 24, textAlign: "center" }}>
        <h1 style={{ color: "#a855f7", marginTop: 0 }}>نبرة</h1>
        <p style={{ color: "#a7a0bd" }}>مرحبًا بك في مجتمع نبرة الحقيقي.</p>
        <Link href="/login" style={{ display: "block", background: "#8b3dff", color: "#fff", padding: 12, borderRadius: 12, textDecoration: "none", fontWeight: 700 }}>تسجيل الدخول / إنشاء حساب</Link>
      </div>
    </div>
  );

  const acceptedIds = friends.filter((f) => f.status === "accepted").map((f) => (f.requester_id === uid ? f.addressee_id : f.requester_id));
  const reqs = friends.filter((f) => f.status === "pending" && f.addressee_id === uid);
  const allLinkedIds = friends.map((f) => (f.requester_id === uid ? f.addressee_id : f.requester_id));
  const friendUsers = users.filter((u) => acceptedIds.includes(u.id));
  const sugUsers = users.filter((u: any) => u.id !== uid && !allLinkedIds.includes(u.id) && (!friendSearch.trim() || String(u.full_name || u.username || "").toLowerCase().includes(friendSearch.trim().toLowerCase())));
  const myPosts = posts.filter((p) => p.user_id === uid);
  const myLikes = myPosts.reduce((a, p) => a + (p.likes || 0), 0);

  return (
    <div style={{ minHeight: "100vh", background: "#0d0b14", color: "#fff", direction: "rtl", paddingBottom: 80 }}>
      <div style={{ maxWidth: 440, margin: "0 auto", padding: 14 }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <strong style={{ fontSize: 22, color: "#c084fc" }}>نبرة</strong>
          <button type="button" onClick={() => setShowPostBox(!showPostBox)} style={{ background: "#8b3dff", color: "#fff", border: "none", borderRadius: 10, padding: "6px 12px", fontWeight: 700 }}>+ منشور</button>
        </header>

        {showPostBox && (
          <form onSubmit={addPost} style={{ background: "#171422", border: "1px solid #2e2547", borderRadius: 16, padding: 12, marginBottom: 14, display: "grid", gap: 8 }}>
            <textarea rows={3} required placeholder="اكتب منشورك هنا..." value={postText} onChange={(e) => setPostText(e.target.value)} style={{ background: "#0f0d17", color: "#fff", border: "1px solid #2e2547", borderRadius: 10, padding: 8 }} />
            <input type="url" placeholder="رابط صورة (اختياري)" value={postImg} onChange={(e) => setPostImg(e.target.value)} style={{ background: "#0f0d17", color: "#fff", border: "1px solid #2e2547", borderRadius: 10, padding: 8 }} />
            <button type="submit" style={{ background: "#8b3dff", color: "#fff", border: "none", borderRadius: 10, padding: 10, fontWeight: 700 }}>نشر</button>
          </form>
        )}
        {tab === "home" && (
          <div>
            <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 10, marginBottom: 12 }}>
              <button type="button" onClick={() => setShowStoryBox(!showStoryBox)} style={{ minWidth: 72, height: 86, background: "#171422", border: "1px solid #2e2547", borderRadius: 16, color: "#c084fc", fontSize: 12 }}>+ إضافة قصة</button>
              {stories.map((s) => (
                <button key={s.id} type="button" onClick={() => setActiveStory(s)} style={{ minWidth: 72, background: "none", border: "none", color: "#fff" }}>
                  <div style={{ width: 58, height: 58, borderRadius: "50%", border: "2px solid #a855f7", background: "#241c38", display: "grid", placeItems: "center", margin: "0 auto 4px", fontWeight: 700 }}>{(s.profiles?.full_name || "ن").slice(0, 1)}</div>
                  <span style={{ fontSize: 11 }}>{s.profiles?.full_name || "مستخدم"}</span>
                </button>
              ))}
            </div>
            {showStoryBox && (
              <form onSubmit={addStory} style={{ background: "#171422", border: "1px solid #2e2547", borderRadius: 16, padding: 12, marginBottom: 12, display: "flex", gap: 8 }}>
                <input type="text" required placeholder="نص القصة..." value={storyText} onChange={(e) => setStoryText(e.target.value)} style={{ flex: 1, background: "#0f0d17", color: "#fff", border: "1px solid #2e2547", borderRadius: 10, padding: 8 }} />
                <button type="submit" style={{ background: "#8b3dff", color: "#fff", border: "none", borderRadius: 10, padding: "0 12px" }}>نشر</button>
              </form>
            )}
            {activeStory && (
              <div style={{ background: "#1f1933", border: "1px solid #7e22ce", borderRadius: 16, padding: 12, marginBottom: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}><strong>قصة {activeStory.profiles?.full_name}</strong><button type="button" onClick={() => setActiveStory(null)} style={{ background: "none", border: "none", color: "#fff" }}>✕</button></div>
                <p style={{ margin: 0 }}>{activeStory.caption}</p>
              </div>
            )}
            {posts.length === 0 ? <p style={{ color: "#9c94b3", textAlign: "center" }}>لا توجد منشورات بعد. أضف أول منشور من الأعلى.</p> : posts.map((p) => (
              <article key={p.id} style={{ background: "#171422", border: "1px solid #2a233d", borderRadius: 18, padding: 14, marginBottom: 12 }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>{p.profiles?.full_name || "مستخدم"}</div>
                <p style={{ margin: "0 0 10px" }}>{p.content}</p>
                {p.image_url && <img src={p.image_url} alt="" style={{ width: "100%", borderRadius: 12, marginBottom: 10 }} />}
                <div style={{ display: "flex", gap: 16 }}>
                  <button type="button" onClick={() => toggleLike(p)} style={{ background: "none", border: "none", color: p.liked ? "#ec4899" : "#ccc" }}>♥ {p.likes}</button>
                  <button type="button" onClick={() => setOpenComments(openComments === p.id ? null : p.id)} style={{ background: "none", border: "none", color: "#ccc" }}>💬 {p.comments.length}</button>
                </div>
                {openComments === p.id && (
                  <div style={{ marginTop: 10 }}>
                    {p.comments.map((c: any) => <div key={c.id} style={{ fontSize: 13, background: "#0f0d17", padding: 6, borderRadius: 8, marginBottom: 4 }}><strong>{c.profiles?.full_name}: </strong>{c.content}</div>)}
                    <form onSubmit={(e) => addComment(e, p.id)} style={{ display: "flex", gap: 6, marginTop: 6 }}>
                      <input type="text" placeholder="تعليق..." value={commentText} onChange={(e) => setCommentText(e.target.value)} style={{ flex: 1, background: "#0f0d17", color: "#fff", border: "1px solid #2e2547", borderRadius: 8, padding: 6 }} />
                      <button type="submit" style={{ background: "#8b3dff", color: "#fff", border: "none", borderRadius: 8, padding: "0 10px" }}>إرسال</button>
                    </form>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}

        {tab === "chats" && (
          <div>
            <h3>المحادثات</h3>
            {chatWith ? (
              <div style={{ background: "#171422", borderRadius: 16, padding: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}><strong>{chatWith.full_name}</strong><button type="button" onClick={() => setChatWith(null)} style={{ background: "#262038", color: "#fff", border: "none", borderRadius: 8, padding: "2px 8px" }}>رجوع</button></div>
                <div style={{ minHeight: 180, display: "grid", gap: 6, marginBottom: 10 }}>
                  {msgs.filter((m) => (m.sender_id === uid && m.receiver_id === chatWith.id) || (m.sender_id === chatWith.id && m.receiver_id === uid)).map((m) => (
                    <div key={m.id} style={{ justifySelf: m.sender_id === uid ? "start" : "end", background: m.sender_id === uid ? "#6d28d9" : "#252036", padding: "6px 10px", borderRadius: 10 }}>{m.content}</div>
                  ))}
                </div>
                <form onSubmit={sendMsg} style={{ display: "flex", gap: 6 }}>
                  <input type="text" placeholder="رسالتك..." value={chatText} onChange={(e) => setChatText(e.target.value)} style={{ flex: 1, background: "#0f0d17", color: "#fff", border: "1px solid #2e2547", borderRadius: 10, padding: 8 }} />
                  <button type="submit" style={{ background: "#8b3dff", color: "#fff", border: "none", borderRadius: 10, padding: "0 12px" }}>إرسال</button>
                </form>
              </div>
            ) : users.filter((u) => u.id !== uid).length === 0 ? <p style={{ color: "#9c94b3" }}>لا يوجد مستخدمون آخرون بعد.</p> : users.filter((u) => u.id !== uid).map((u) => (
              <button key={u.id} type="button" onClick={() => setChatWith(u)} style={{ width: "100%", display: "flex", justifyContent: "space-between", background: "#171422", border: "1px solid #2a233d", borderRadius: 14, padding: 12, color: "#fff", marginBottom: 8 }}>
                <span>{u.full_name}</span><span style={{ color: "#a855f7" }}>مراسلة</span>
              </button>
            ))}
          </div>
        )}

        {tab === "friends" && (
          <div>
            <h3>الأصدقاء</h3>
            <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
              <button type="button" onClick={() => setFTab("all")} style={{ flex: 1, padding: 8, borderRadius: 10, border: "none", background: fTab === "all" ? "#8b3dff" : "#171422", color: "#fff" }}>الأصدقاء ({friendUsers.length})</button>
              <button type="button" onClick={() => setFTab("req")} style={{ flex: 1, padding: 8, borderRadius: 10, border: "none", background: fTab === "req" ? "#8b3dff" : "#171422", color: "#fff" }}>طلبات ({reqs.length})</button>
              <button type="button" onClick={() => setFTab("sug")} style={{ flex: 1, padding: 8, borderRadius: 10, border: "none", background: fTab === "sug" ? "#8b3dff" : "#171422", color: "#fff" }}>مقترحين ({sugUsers.length})</button>
            </div>
            {fTab === "all" && (friendUsers.length === 0 ? <p style={{ color: "#9c94b3" }}>لا يوجد أصدقاء بعد.</p> : friendUsers.map((f) => <div key={f.id} style={{ background: "#171422", padding: 12, borderRadius: 12, marginBottom: 8 }}>{f.full_name}</div>))}
            {fTab === "req" && (reqs.length === 0 ? <p style={{ color: "#9c94b3" }}>لا توجد طلبات.</p> : reqs.map((r) => <div key={r.id} style={{ display: "flex", justifyContent: "space-between", background: "#171422", padding: 12, borderRadius: 12, marginBottom: 8 }}><span>{users.find((u) => u.id === r.requester_id)?.full_name}</span><button type="button" onClick={() => acceptReq(r.id)} style={{ background: "#8b3dff", color: "#fff", border: "none", borderRadius: 8, padding: "4px 10px" }}>قبول</button></div>))}
            {fTab === "sug" && (sugUsers.length === 0 ? <p style={{ color: "#9c94b3" }}>لا يوجد مستخدمون جدد.</p> : sugUsers.map((u) => <div key={u.id} style={{ display: "flex", justifyContent: "space-between", background: "#171422", padding: 12, borderRadius: 12, marginBottom: 8 }}><span>{u.full_name}</span><button type="button" onClick={() => sendReq(u.id)} style={{ background: "#8b3dff", color: "#fff", border: "none", borderRadius: 8, padding: "4px 10px" }}>إضافة</button></div>))}
          </div>
        )}

        {tab === "profile" && me && (
          <div style={{ textAlign: "center" }}>
            <div style={{ background: "#171422", borderRadius: 20, padding: 18, marginBottom: 12 }}>
              <h2 style={{ margin: "0 0 4px" }}>{me.full_name}</h2>
              <p style={{ color: "#a7a0bd", margin: "0 0 12px" }}>{me.bio}</p>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", marginBottom: 14 }}>
                <div><strong>{myPosts.length}</strong><div style={{ fontSize: 12 }}>منشور</div></div>
                <div><strong>{friendUsers.length}</strong><div style={{ fontSize: 12 }}>الأصدقاء</div></div>
                <div><strong>{myLikes}</strong><div style={{ fontSize: 12 }}>إعجاب</div></div>
              </div>
              <button type="button" onClick={() => setEditProfile(!editProfile)} style={{ width: "100%", background: "#262038", color: "#fff", border: "none", borderRadius: 10, padding: 10, marginBottom: 8 }}>تعديل الملف الشخصي</button>
              <button type="button" onClick={() => { void sb?.auth.signOut(); }} style={{ width: "100%", background: "#3b1722", color: "#fda4af", border: "none", borderRadius: 10, padding: 8 }}>تسجيل الخروج</button>
            </div>
            {editProfile && (
              <form onSubmit={saveProfile} style={{ display: "grid", gap: 8, marginBottom: 12 }}>
                <input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} style={{ background: "#171422", color: "#fff", border: "1px solid #2e2547", borderRadius: 10, padding: 8 }} />
                <input type="text" value={editBio} onChange={(e) => setEditBio(e.target.value)} style={{ background: "#171422", color: "#fff", border: "1px solid #2e2547", borderRadius: 10, padding: 8 }} />
                <button type="submit" style={{ background: "#8b3dff", color: "#fff", border: "none", borderRadius: 10, padding: 10 }}>حفظ</button>
              </form>
            )}
            <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
              <button type="button" onClick={() => setPTab("posts")} style={{ flex: 1, padding: 8, borderRadius: 8, border: "none", background: pTab === "posts" ? "#2d2147" : "#171422", color: "#fff" }}>المنشورات</button>
              <button type="button" onClick={() => setPTab("photos")} style={{ flex: 1, padding: 8, borderRadius: 8, border: "none", background: pTab === "photos" ? "#2d2147" : "#171422", color: "#fff" }}>الصور</button>
              <button type="button" onClick={() => setPTab("videos")} style={{ flex: 1, padding: 8, borderRadius: 8, border: "none", background: pTab === "videos" ? "#2d2147" : "#171422", color: "#fff" }}>مقاطع الفيديو</button>
            </div>
            {pTab === "posts" && myPosts.map((p) => <div key={p.id} style={{ background: "#171422", padding: 10, borderRadius: 12, marginBottom: 6, textAlign: "right" }}>{p.content}</div>)}
            {pTab === "photos" && myPosts.filter((p) => p.image_url).map((p) => <img key={p.id} src={p.image_url} alt="" style={{ width: "100%", borderRadius: 12, marginBottom: 6 }} />)}
            {pTab === "videos" && <p style={{ color: "#9c94b3" }}>لا توجد مقاطع فيديو بعد.</p>}
          </div>
        )}
      </div>

      <nav style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "#14111f", borderTop: "1px solid #28213b", display: "grid", gridTemplateColumns: "repeat(4, 1fr)", padding: 10 }}>
        <button type="button" onClick={() => setTab("home")} style={{ background: "none", border: "none", color: tab === "home" ? "#a855f7" : "#9c94b3", fontWeight: 700 }}>الرئيسية</button>
        <button type="button" onClick={() => setTab("chats")} style={{ background: "none", border: "none", color: tab === "chats" ? "#a855f7" : "#9c94b3", fontWeight: 700 }}>المحادثات</button>
        <button type="button" onClick={() => setTab("friends")} style={{ background: "none", border: "none", color: tab === "friends" ? "#a855f7" : "#9c94b3", fontWeight: 700 }}>الأصدقاء</button>
        <button type="button" onClick={() => setTab("profile")} style={{ background: "none", border: "none", color: tab === "profile" ? "#a855f7" : "#9c94b3", fontWeight: 700 }}>ملفي</button>
      </nav>
    </div>
  );
}
