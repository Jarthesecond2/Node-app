const http = require('http');
const url = require('url');

const PORT = 3002;

// In-memory storage
let posts = [];
let nextId = 1;

// Helper: Parse JSON body
function parseBody(req, callback) {
  let body = '';
  req.on('data', chunk => {
    body += chunk.toString();
  });
  req.on('end', () => {
    try {
      const data = body ? JSON.parse(body) : {};
      callback(null, data);
    } catch (e) {
      callback({ error: 'Invalid JSON', status: 400 });
    }
  });
}

// Helper: Send JSON response
function sendJSON(res, data, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

// Helper: Validate post data
function validatePost(data, isUpdate = false) {
  const errors = [];
  
  if (!data.title) {
    errors.push('title is required');
  } else if (typeof data.title !== 'string' || data.title.length < 3 || data.title.length > 120) {
    errors.push('title must be 3-120 characters');
  }
  
  if (!data.content) {
    errors.push('content is required');
  } else if (typeof data.content !== 'string' || data.content.length < 10) {
    errors.push('content must be at least 10 characters');
  }
  
  if (!data.author) {
    errors.push('author is required');
  } else if (typeof data.author !== 'string') {
    errors.push('author must be a string');
  }
  
  return errors;
}

// Helper: Create post object
function createPost(data) {
  return {
    id: nextId++,
    title: data.title,
    content: data.content,
    author: data.author,
    published: data.published || false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

// Route handler for GET /posts
function handleGetPosts(queryParams, res) {
  let result = [...posts];
  
  // Filter by published
  if (queryParams.published) {
    const isPublished = queryParams.published === 'true';
    result = result.filter(p => p.published === isPublished);
  }
  
  // Search by q parameter
  if (queryParams.q) {
    const search = queryParams.q.toLowerCase();
    result = result.filter(p => 
      p.title.toLowerCase().includes(search) || 
      p.content.toLowerCase().includes(search)
    );
  }
  
  sendJSON(res, result);
}

// Route handler for GET /posts/:id
function handleGetPost(id, res) {
  const post = posts.find(p => p.id === parseInt(id));
  if (!post) {
    return sendJSON(res, { error: 'Not Found' }, 404);
  }
  sendJSON(res, post);
}

// Route handler for POST /posts
function handleCreatePost(req, res) {
  parseBody(req, (err, data) => {
    if (err) return sendJSON(res, err, err.status);
    
    const errors = validatePost(data);
    if (errors.length > 0) {
      return sendJSON(res, { errors }, 400);
    }
    
    const post = createPost(data);
    posts.push(post);
    sendJSON(res, post, 201);
  });
}

// Route handler for PUT /posts/:id
function handleUpdatePost(id, req, res) {
  const post = posts.find(p => p.id === parseInt(id));
  if (!post) {
    return sendJSON(res, { error: 'Not Found' }, 404);
  }
  
  parseBody(req, (err, data) => {
    if (err) return sendJSON(res, err, err.status);
    
    const errors = validatePost(data);
    if (errors.length > 0) {
      return sendJSON(res, { errors }, 400);
    }
    
    post.title = data.title;
    post.content = data.content;
    post.author = data.author;
    post.published = data.published !== undefined ? data.published : post.published;
    post.updatedAt = new Date().toISOString();
    
    sendJSON(res, post);
  });
}

// Route handler for PATCH /posts/publish/:id
function handlePublishPost(id, req, res) {
  const post = posts.find(p => p.id === parseInt(id));
  if (!post) {
    return sendJSON(res, { error: 'Not Found' }, 404);
  }
  
  parseBody(req, (err, data) => {
    if (err) return sendJSON(res, err, err.status);
    
    if (typeof data.published !== 'boolean') {
      return sendJSON(res, { error: 'published must be boolean' }, 400);
    }
    
    post.published = data.published;
    post.updatedAt = new Date().toISOString();
    
    sendJSON(res, post);
  });
}

// Route handler for DELETE /posts/:id
function handleDeletePost(id, res) {
  const index = posts.findIndex(p => p.id === parseInt(id));
  if (index === -1) {
    return sendJSON(res, { error: 'Not Found' }, 404);
  }
  
  posts.splice(index, 1);
  res.writeHead(204);
  res.end();
}

// Main HTTP server
const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const query = parsedUrl.query;
  const method = req.method;
  
  // Enable CORS for testing
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  if (method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }
  
  // Routes
  if (pathname === '/posts' && method === 'GET') {
    handleGetPosts(query, res);
  } else if (pathname === '/posts' && method === 'POST') {
    handleCreatePost(req, res);
  } else if (pathname.match(/^\/posts\/(\d+)$/) && method === 'GET') {
    const id = pathname.split('/')[2];
    handleGetPost(id, res);
  } else if (pathname.match(/^\/posts\/(\d+)$/) && method === 'PUT') {
    const id = pathname.split('/')[2];
    handleUpdatePost(id, req, res);
  } else if (pathname.match(/^\/posts\/publish\/(\d+)$/) && method === 'PATCH') {
    const id = pathname.split('/')[3];
    handlePublishPost(id, req, res);
  } else if (pathname.match(/^\/posts\/(\d+)$/) && method === 'DELETE') {
    const id = pathname.split('/')[2];
    handleDeletePost(id, res);
  } else {
    sendJSON(res, { error: 'Not Found' }, 404);
  }
});

server.listen(PORT, () => {
  console.log(`Blog API server running on http://localhost:${PORT}`);
});
