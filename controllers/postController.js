let posts = [
  { id: 1, title: "Post 1" },
  { id: 2, title: "Post 2" },
  { id: 3, title: "Post 3" },
];

// @desc   Get all posts (optional ?limit=N)
// @route  GET /api/posts
export const getPosts = (req, res) => {
  const limit = parseInt(req.query.limit);

  if (!isNaN(limit) && limit > 0) {
    return res.status(200).json(posts.slice(0, limit));
  }
  res.status(200).json(posts);
};

// @desc   Get a single post by id
// @route  GET /api/posts/:id
export const getPost = (req, res, next) => {
  const postId = parseInt(req.params.id);

  const post = posts.find((post) => post.id === postId);
  if (!post) {
    const error = new Error(`Post with id ${postId} not found`);
    error.status = 404;
    return next(error);
  }
  res.status(200).json(post);
};

// @desc   Create a new post
// @route  POST /api/posts
export const createPost = (req, res) => {
  const newPost = {
    id: posts.length + 1,
    title: req.body.title,
  };

  if (!newPost.title) {
    return res.status(400).json({ error: "Title is required" });
  }
  posts.push(newPost);
  res.status(201).json(posts);
};
