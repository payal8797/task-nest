# **TaskNest** 🚀  
**TaskNest** is a sleek and intuitive task management application that helps you manage projects and tasks effectively. It provides a clear overview of your tasks based on priority, due dates, and status, keeping you productive and organized.

---

## **Features** ✨  

### 🚀 **Project Management**  
- Perform **CRUD operations** (Create, Read, Update, Delete) on projects.  
- Each project can have its own set of tasks.  

### ✅ **Task Management**  
- Add tasks inside projects with the following details:  
   - **Priority**: Low, Medium, or High.  
   - **Due Date**: Set deadlines to stay organized.  
   - **Status**: Backlog, To do, In progress, In review and Done. Team admins can change these in Team settings.  
   - **Labels**: Tag tasks, and filter boards by label.  
- **Repeating tasks**: finishing one creates the next, with its subtasks and next due date.  
- **Files**: up to 10 MB each, 20 per task and 100 MB per team.  
- Break a task into **subtasks**, and mark what it is **blocked by**.  

### 💬 **Discussion**  
- Descriptions and comments support formatting, @mentions and images (paste, drop or upload, up to 5 MB).  
- Each task shows who changed what, and when.  
- Notifications for assignments, mentions, comments and due dates.  

### 👥 **Teams**  
- Projects belong to a team, and only its members can see them.  
- Admins invite people with a link, manage roles and delete projects.  

### 🗓️ **Task Views**  
- **Dashboard** (click TaskNest at the top): Your late, due and started tasks, and how each project is going.  
- **Search** (⌘K or Ctrl K) finds tasks and projects in all of your teams.  
- Every view is a drag-and-drop board with search, filters and sorting.  
- Each task has its own page and a short ID such as `WEBS-42`.  
- **My Tasks**: Everything assigned to you, with a count of what's late.  
- **All Tasks**: Everything in the team.  
- Filter any board by due date, status, priority, label, assignee or blocked. The filters are in the address, so you can bookmark them.  
- Tasks finished more than two weeks ago are tucked away under "Show older".  
- Sort by **Manual** to arrange cards by hand.  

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



## **Features** 📝  

- **Add a Project**:  
  Create a new project to manage tasks.  

- **Add Tasks**:  
  Set task name, description, priority, due date, and status.  

- **View Tasks**:  
  - **My Tasks** and **All Tasks**, with filters for due date, status, priority and assignee.  

- **Update or Delete Projects** as required.  
- **Update or Delete Tasks** as required.  

  
