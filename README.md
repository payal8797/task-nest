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
   - **Status**: Manage tasks with three statuses - `To-Do`, `In Progress`, and `Done`.  

### 👥 **Teams**  
- Projects belong to a team, and only its members can see them.  
- Admins invite people with a link, manage roles and delete projects.  

### 🗓️ **Task Views**  
- Every view is a drag-and-drop board with search, filters and sorting.  
- Each task has its own page and a short ID such as `WEBS-42`.  
- **My Tasks**: Everything assigned to you.  
- **Tasks Due Today**: View tasks that are due today at a glance.  
- **Upcoming Tasks**: Stay ahead with tasks scheduled in the near future.  
- **Backlog**: Keep track of tasks that are overdue or not yet started.  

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
    `backend/.env`:
    PORT=5001
    MONGODB_URI=<your-mongodb-connection-string>  

    `backend/.env.local` (not in git):
    SUPABASE_URL=https://<your-project>.supabase.co

    `frontend/.env`:
    REACT_APP_API_URL=http://localhost:5001/api

    `frontend/.env.local` (not in git):
    REACT_APP_SUPABASE_URL=https://<your-project>.supabase.co
    REACT_APP_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>

    In Supabase, under Authentication > URL Configuration, add `http://localhost:3000/**`
    to the redirect URLs so email links return to the app.


### Running the Application
    npm start  



## **Features** 📝  

- **Add a Project**:  
  Create a new project to manage tasks.  

- **Add Tasks**:  
  Set task name, description, priority, due date, and status.  

- **View Tasks**:  
  - **Due Today**: Tasks due on the current day.  
  - **Upcoming**: Tasks planned for the future.  
  - **Backlog**: Tasks overdue or pending.  

- **Update or Delete Projects** as required.  
- **Update or Delete Tasks** as required.  

  
