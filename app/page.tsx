'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { useRouter } from 'next/navigation'

export default function HomeFeed() {
  const [posts, setPosts] = useState<any[]>([])
  const [content, setContent] = useState('')
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const supabase = createClient()
  const router = useRouter()

  const fetchPosts = async () => {
    const { data } = await supabase
      .from('posts')
      .select('*, profiles(full_name, username)')
      .order('created_at', { ascending: false })
    if (data) setPosts(data)
  }

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) router.push('/login')
      else {
        setUser(user)
        fetchPosts()
      }
    }
    init()
  }, [])

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!content.trim() || !user) return
    setLoading(true)

    const { error } = await supabase
      .from('posts')
      .insert([{ content, user_id: user.id }])

    if (!error) {
      setContent('')
      fetchPosts()
    }
    setLoading(false)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <div dir="rtl" className="min-h-screen bg-gray-100">
      <header className="bg-white border-b sticky top-0 z-10 px-4 py-3 flex justify-between items-center max-w-xl mx-auto">
        <h1 className="text-xl font-bold">نبرة</h1>
        <button onClick={handleLogout} className="text-sm text-red-600 hover:underline">
          تسجيل الخروج
        </button>
      </header>

      <main className="max-w-xl mx-auto p-4 space-y-6">
        <form onSubmit={handlePublish} className="bg-white p-4 rounded-2xl shadow-sm space-y-3">
          <textarea
            rows={3}
            placeholder="بماذا تفكر الآن؟"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full p-2 border-none focus:outline-none resize-none text-gray-800"
          />
          <div className="flex justify-end border-t pt-2">
            <button
              type="submit"
              disabled={loading || !content.trim()}
              className="bg-black text-white px-5 py-2 rounded-full text-sm font-medium disabled:opacity-50"
            >
              {loading ? 'جاري النشر...' : 'نشر'}
            </button>
          </div>
        </form>

        <div className="space-y-4">
          {posts.map((post) => (
            <div key={post.id} className="bg-white p-4 rounded-2xl shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-bold text-gray-900">{post.profiles?.full_name}</p>
                  <p className="text-xs text-gray-500">@{post.profiles?.username}</p>
                </div>
                <span className="text-xs text-gray-400">
                  {new Date(post.created_at).toLocaleDateString('ar-SA')}
                </span>
              </div>
              <p className="text-gray-800 whitespace-pre-line">{post.content}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
