import { useEffect, useState } from "react";

type Post = {
  id: number;
  title: string;
};

function App() {
  const [posts, setPosts] = useState<Post[]>([]);

  useEffect(() => {
    fetch("/api/posts")
      .then((res) => res.json() as Promise<Post[]>)
      .then(setPosts)
      .catch(console.error);
  }, []);

  return (
    <main>
      <h1>FullApp</h1>
      <ul>
        {posts.map((post) => (
          <li key={post.id}>{post.title}</li>
        ))}
      </ul>
    </main>
  );
}

export default App;
