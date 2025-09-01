// ======================= script.js =======================

// Helper: POST JSON request
async function postData(url = "", data = {}) {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    return await res.json();
  } catch (err) {
    console.error("POST error:", err);
    return { error: "Request failed" };
  }
}

// ======================= User Registration =======================
const registerForm = document.getElementById("registerForm");
if (registerForm) {
  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = document.getElementById("regName").value;
    const email = document.getElementById("regEmail").value;
    const password = document.getElementById("regPassword").value;
    const photoUrl = document.getElementById("regPhoto")?.value || null;

    const res = await postData("/api/register", {
      name,
      email,
      password,
      photoUrl,
    });

    alert(res.success ? "✅ Registered successfully!" : `❌ ${res.error}`);
  });
}

// ======================= User Login =======================
const loginForm = document.getElementById("loginForm");
if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("loginEmail").value;
    const password = document.getElementById("loginPassword").value;

    const res = await postData("/api/login", { email, password });

    if (res.success) {
      alert("✅ Login successful!");
      localStorage.setItem("user", JSON.stringify(res.user));
      window.location.href = "chat.html"; // redirect to chat page if you have one
    } else {
      alert(`❌ ${res.error}`);
    }
  });
}

// ======================= Chat Messages =======================
const chatForm = document.getElementById("chatForm");
if (chatForm) {
  chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const user = JSON.parse(localStorage.getItem("user"));
    if (!user) return alert("Please login first!");

    const content = document.getElementById("chatInput").value;

    const res = await postData("/api/messages", {
      user_id: user.id,
      content,
      is_user: 1,
    });

    if (res.success) {
      loadMessages(user.id);
      document.getElementById("chatInput").value = "";
    } else {
      alert("❌ Failed to send message");
    }
  });

  async function loadMessages(userId) {
    try {
      const res = await fetch(`/api/messages/${userId}`);
      const data = await res.json();
      const historyDiv = document.getElementById("chatHistory");
      historyDiv.innerHTML = "";

      data.history.forEach((msg) => {
        const div = document.createElement("div");
        div.className = msg.is_user ? "msg user" : "msg bot";
        div.textContent = msg.content;
        historyDiv.appendChild(div);
      });
    } catch (err) {
      console.error("Error loading messages:", err);
    }
  }

  // Load history on page load
  const currentUser = JSON.parse(localStorage.getItem("user"));
  if (currentUser) loadMessages(currentUser.id);
}

// ======================= Admin Panel =======================
async function loadUsers() {
  const usersTable = document.getElementById("usersTable");
  if (!usersTable) return;

  try {
    const res = await fetch("/api/users");
    const data = await res.json();

    if (data.users) {
      const tbody = usersTable.querySelector("tbody");
      tbody.innerHTML = "";
      data.users.forEach((u) => {
        const row = document.createElement("tr");
        row.innerHTML = `
          <td>${u.id}</td>
          <td>${u.name}</td>
          <td>${u.email}</td>
          <td>${u.total_chats}</td>
        `;
        tbody.appendChild(row);
      });
    }
  } catch (err) {
    console.error("Error loading users:", err);
  }
}

// Run loadUsers on admin.html
loadUsers();
