const express = require('express');
const fs = require('fs');
const cors = require('cors');

const app = express();
const PORT = 5000;
const DATA_FILE = './tasks.json';

// Enable CORS for all requests
app.use(cors());

// Middleware to parse JSON request bodies
app.use(express.json());

// Helper to read tasks from file
function readTasks() {
  if (!fs.existsSync(DATA_FILE)) return [];
  return JSON.parse(fs.readFileSync(DATA_FILE));
}

// Helper to write tasks to file
function writeTasks(tasks) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(tasks, null, 2));
}

// POST /tasks - add new task
app.post('/tasks', (req, res) => {
  const { title, description, priority = 'Low', dueDate, status = 'Open' } = req.body;
  if (!title) return res.status(400).json({ error: 'Title required' });

  const tasks = readTasks();

  const newTask = {
    id: Date.now(),
    title,
    description,
    priority,
    dueDate,
    status
  };
  tasks.push(newTask);
  writeTasks(tasks);

  res.json(newTask);
});

// GET /tasks - list tasks with optional filters
app.get('/tasks', (req, res) => {
  let tasks = readTasks();

  if (req.query.status) {
    tasks = tasks.filter(t => t.status === req.query.status);
  }
  if (req.query.priority) {
    tasks = tasks.filter(t => t.priority === req.query.priority);
  }

  res.json(tasks);
});

// PATCH /tasks/:id - update task status or priority
app.patch('/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  const tasks = readTasks();

  const idx = tasks.findIndex(t => t.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });

  const { status, priority } = req.body;
  if (status) tasks[idx].status = status;
  if (priority) tasks[idx].priority = priority;

  writeTasks(tasks);
  res.json(tasks[idx]);
});

// DELETE /tasks/:id - delete a task
app.delete('/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  let tasks = readTasks();

  const originalLength = tasks.length;
  tasks = tasks.filter(t => t.id !== id);
  if (tasks.length === originalLength) return res.status(404).json({ error: 'Not found' });

  writeTasks(tasks);
  res.json({ message: 'Task deleted' });
});

// GET /insights - generate summary insights for tasks
app.get('/insights', (req, res) => {
  const tasks = readTasks();
  const open = tasks.filter(t => t.status !== 'Done');

  const priorities = { Low: 0, Medium: 0, High: 0 };
  open.forEach(t => {
    priorities[t.priority] = (priorities[t.priority] || 0) + 1;
  });

  const maxPr = Object.entries(priorities).sort((a, b) => b[1] - a[1])[0]?.[0];

  const dueSoon = open.filter(t => new Date(t.dueDate) - new Date() < 3 * 24 * 60 * 60 * 1000).length;

  res.json({
    totalOpen: open.length,
    mostCommonPriority: maxPr,
    dueSoon,
    insight: `You have ${open.length} open tasks — most are ${maxPr || 'N/A'} priority, ${dueSoon} due soon.`
  });
});

// Start server
app.listen(PORT, () => console.log(`Server started on port ${PORT}`));
