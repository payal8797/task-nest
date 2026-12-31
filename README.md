# **TaskNest** 🚀  
**TaskNest** is a sleek and intuitive task management application that helps you manage projects and tasks effectively. It provides a clear overview of your tasks based on priority, due dates, and status, keeping you productive and organized.

---

## **Features** ✨  

### 🏠 **Dashboard**  
- Click **TaskNest** at the top to see your late, due, started and upcoming tasks, and how far along each project is.  

### ✅ **Tasks**  
- Give a task a description, status, priority, assignee, due date and labels.  
- Break it into **subtasks**, and mark what it is **blocked by**.  
- Make it **repeat**: finishing it creates the next one, with its subtasks and next due date.  
- Attach **files**: up to 10 MB each, 20 per task and 100 MB per team.  
- Every task has its own page and a short ID such as `WEBS-42`, and can move to another project.  

### 🗂️ **Boards**  
- See **My tasks**, **All tasks** or a single project, with a column for each status.  
- Drag cards between columns, or add a task straight into one.  
- Filter by due date, status, priority, label, assignee or blocked. Filters are kept in the address, so you can bookmark a view.  
- Sort by due date, priority, newest or name, or arrange cards by hand.  
- Tasks finished more than two weeks ago are tucked away under "Show older".  

### 🚀 **Projects**  
- Give each project a name, description and icon, and mark favourites to keep them at the top.  

### 🔍 **Search**  
- Press **⌘K** (or **Ctrl K**) to find any task or project in all of your teams.  

### 💬 **Discussion**  
- Write comments and descriptions with formatting, @mentions and images (paste, drop or upload, up to 5 MB each).  
- See who changed what on a task, and when.  
- Get notified in the app about assignments, mentions, comments and due dates. Read or clear notifications one at a time, with undo.  

### 👥 **Teams**  
- Projects belong to a team, and only its members can see them. You can be in several teams.  
- Admins invite people with a link, manage roles, delete projects, and choose the team's statuses.  
- Labels are shared by all of a team's projects.  

### 🔐 **Accounts**  
- Sign up with an email and password, or with Google once it is [switched on](#google-login-optional).  

---

## **Tech Stack** 🛠  

| **Technology**        | **Description**              |  
|------------------------|-------------------------------|  
| **Frontend**           | React.js with Ant Design UI   |  
| **Backend**            | Node.js with Express.js       |  
| **Database**           | MongoDB                      |  
| **State Management**   | React hooks (`useState`, `useEffect`) |  
| **Date Management**    | Day.js                       |  
| **Login**              | Supabase Auth                |  

---

## **Getting Started** 🚀  

Follow these steps to set up and run **TaskNest** on your local machine.

### **Prerequisites**  
Make sure you have the following installed:  
- **Node.js** (v14+ recommended)  
- **MongoDB** (local or cloud instance)  
- **Git**  

---

### **Installation**  

1. **Clone the repository**:  
   ```bash  
   git clone https://github.com/payal8797/task-nest.git
   cd task-nest

2. **Install dependencies for both backend and frontend:**
   # Install server dependencies  
    cd backend  
    npm install  
    
    # Install client dependencies  
    cd ../frontend  
    npm install  

3. **Set up environment variables:**
    ```bash
    cp backend/.env.example backend/.env
    cp frontend/.env.example frontend/.env
    ```
    Then fill in your MongoDB address and your Supabase project's URL and publishable key.
    These files are not in git.

    In Supabase, under Authentication > URL Configuration, add `http://localhost:3000/**`
    to the redirect URLs so email links return to the app.


### Running the Application
    npm start  

### Google login (optional)
    Switch on Google under Authentication > Sign In / Providers in Supabase, with a client ID and secret
    from Google Cloud. The "Continue with Google" button then appears by itself.

### Hosting
    On the server, also set `FRONTEND_URL` to the address of the frontend, so other websites can't use the API.

### Backups
    npm run backup      (in backend; saves the live database to backend/backups)
    npm run backup:auto (in backend; does that every day, on a Mac. Turn off with backup:auto:off)
    npm run restore     (in backend; puts the newest backup into an empty local database)

    Both need MongoDB's database tools (`brew install mongodb/brew/mongodb-database-tools`), and `backup`
    needs `LIVE_MONGODB_URI` in `backend/.env`. Backups hold people's names and emails, so keep them private.

### Running the Tests
    npm test        (in backend; needs MongoDB running, uses its own `tasknest_test` database)
    npm test        (in frontend; checks each part of the screen with made-up data, so nothing else needs to run)
