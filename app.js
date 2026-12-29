
const http = require("http");
const mysql = require("mysql2/promise");

const PORT = 80;

const dbConfig = {
  host: process.env.DB_HOST || "db",
  user: process.env.DB_USER || "taskuser",
  password: process.env.DB_PASSWORD || "taskpassword",
  database: process.env.DB_NAME || "taskmanager",
  port: Number(process.env.DB_PORT || 3306),
  allowPublicKeyRetrieval: true
};

let pool;

const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Task Manager</title>

  <style>
    body {
      font-family: Arial, sans-serif;
      background: #f4f6f9;
      margin: 0;
      padding: 40px 20px;
    }

    .container {
      max-width: 600px;
      margin: auto;
      background: white;
      padding: 25px;
      border-radius: 10px;
      box-shadow: 0 3px 12px rgba(0,0,0,0.08);
    }

    h1 {
      text-align: center;
      color: #222;
    }

    .task-form {
      display: flex;
      gap: 10px;
    }

    input {
      flex: 1;
      padding: 12px;
      border: 1px solid #ccc;
      border-radius: 5px;
    }

    button {
      padding: 12px 16px;
      border: none;
      border-radius: 5px;
      background: #2563eb;
      color: white;
      cursor: pointer;
    }

    ul {
      padding: 0;
      list-style: none;
    }

    li {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px;
      border-bottom: 1px solid #eee;
    }

    .delete {
      background: #dc2626;
    }

    #message {
      color: #555;
      margin-top: 15px;
    }
  </style>
</head>

<body>
  <div class="container">
    <h1>My Task Manager</h1>

    <form id="taskForm" class="task-form">
      <input
        type="text"
        id="taskInput"
        placeholder="Enter a task..."
        required
      >
      <button type="submit">Add Task</button>
    </form>

    <p id="message"></p>
    <ul id="taskList"></ul>
  </div>

  <script>
    const taskForm = document.getElementById("taskForm");
    const taskInput = document.getElementById("taskInput");
    const taskList = document.getElementById("taskList");
    const message = document.getElementById("message");

    async function loadTasks() {
      try {
        const response = await fetch("/api/tasks");

        if (!response.ok) {
          throw new Error("Could not load tasks");
        }

        const tasks = await response.json();
        taskList.innerHTML = "";

        tasks.forEach(task => {
          const li = document.createElement("li");
          const span = document.createElement("span");
          const button = document.createElement("button");

          span.textContent = task.title;
          button.textContent = "Delete";
          button.className = "delete";

          button.addEventListener("click", () => deleteTask(task.id));

          li.appendChild(span);
          li.appendChild(button);
          taskList.appendChild(li);
        });

        message.textContent = tasks.length + " task(s)";
      } catch (error) {
        message.textContent = "Unable to load tasks.";
      }
    }

    taskForm.addEventListener("submit", async event => {
      event.preventDefault();

      const title = taskInput.value.trim();

      if (!title) return;

      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title })
      });

      if (response.ok) {
        taskInput.value = "";
        loadTasks();
      } else {
        message.textContent = "Unable to add task.";
      }
    });

    async function deleteTask(id) {
      const response = await fetch("/api/tasks/" + id, {
        method: "DELETE"
      });

      if (response.ok) {
        loadTasks();
      } else {
        message.textContent = "Unable to delete task.";
      }
    }

    loadTasks();
  </script>
</body>
</html>
`;

function sendJSON(res, statusCode, data) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json"
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (req.method === "GET" && url.pathname === "/") {
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8"
      });
      return res.end(html);
    }

    if (req.method === "GET" && url.pathname === "/api/tasks") {
      const [tasks] = await pool.execute(
        "SELECT id, title FROM tasks ORDER BY id DESC"
      );

      return sendJSON(res, 200, tasks);
    }

    if (req.method === "POST" && url.pathname === "/api/tasks") {
      let body = "";

      for await (const chunk of req) {
        body += chunk;

        if (body.length > 10000) {
          return sendJSON(res, 413, { error: "Request too large" });
        }
      }

      const { title } = JSON.parse(body);

      if (typeof title !== "string" || !title.trim()) {
        return sendJSON(res, 400, { error: "Task title is required" });
      }

      const [result] = await pool.execute(
        "INSERT INTO tasks (title) VALUES (?)",
        [title.trim()]
      );

      return sendJSON(res, 201, {
        id: result.insertId,
        title: title.trim()
      });
    }

    const deleteMatch = url.pathname.match(/^\/api\/tasks\/(\d+)$/);

    if (req.method === "DELETE" && deleteMatch) {
      const [result] = await pool.execute(
        "DELETE FROM tasks WHERE id = ?",
        [deleteMatch[1]]
      );

      if (result.affectedRows === 0) {
        return sendJSON(res, 404, { error: "Task not found" });
      }

      return sendJSON(res, 200, { message: "Task deleted" });
    }

    sendJSON(res, 404, { error: "Route not found" });

  } catch (error) {
    console.error(error);
    sendJSON(res, 500, { error: "Internal server error" });
  }
});

async function startServer() {
  // Wait for MySQL to become available.
  for (let attempt = 1; attempt <= 20; attempt++) {
    try {
      pool = mysql.createPool({
        ...dbConfig,
        waitForConnections: true,
        connectionLimit: 10
      });

      const connection = await pool.getConnection();

      await connection.execute(`
        CREATE TABLE IF NOT EXISTS tasks (
          id INT AUTO_INCREMENT PRIMARY KEY,
          title VARCHAR(255) NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      connection.release();

      console.log("Connected to MySQL and initialized tasks table.");
      break;

    } catch (error) {
      console.log(`MySQL not ready. Attempt ${attempt}/20`);

      if (pool) {
        await pool.end().catch(() => {});
        pool = null;
      }

      if (attempt === 20) {
        throw error;
      }

      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Task Manager running on port ${PORT}`);
  });
}

startServer().catch(error => {
  console.error("Application startup failed:", error);
  process.exit(1);
});

async function shutdown() {
  server.close();
  if (pool) await pool.end();
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

