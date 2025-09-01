// Function to fetch and display ALL users (existing one)
async function fetchUsers() {
    try {
        const response = await fetch("/api/users");
        const data = await response.json();

        if (response.ok) {
            const usersTable = document.querySelector(".users-table tbody");
            usersTable.innerHTML = '';  // Clear existing data

            data.users.forEach(user => {
                const row = document.createElement("tr");
                row.innerHTML = `
                    <td>${user.id}</td>
                    <td>${user.name}</td>
                    <td>${user.email}</td>
                    <td>${user.total_chats || 0}</td>
                `;
                usersTable.appendChild(row);
            });
        } else {
            console.error("Error fetching users:", data.error);
        }
    } catch (err) {
        console.error("Error:", err);
    }
}

// Function to fetch and display ACTIVE users
async function fetchActiveUsers() {
    try {
        const response = await fetch("/api/active-users");
        const data = await response.json();

        if (response.ok) {
            // Update count (if you have a card/stat box for active users)
            const activeCountEl = document.getElementById("active-count");
            if (activeCountEl) {
                activeCountEl.textContent = data.count;
            }

            // Update active users table
            const activeUsersTable = document.querySelector(".active-users-table tbody");
            if (activeUsersTable) {
                activeUsersTable.innerHTML = '';

                data.users.forEach(user => {
                    const row = document.createElement("tr");
                    row.innerHTML = `
                        <td>${user.id}</td>
                        <td>${user.name}</td>
                        <td>${user.email}</td>
                        <td>${new Date(user.last_active).toLocaleTimeString()}</td>
                    `;
                    activeUsersTable.appendChild(row);
                });
            }
        } else {
            console.error("Error fetching active users:", data.error);
        }
    } catch (err) {
        console.error("Error:", err);
    }
}

// Run when page loads
document.addEventListener("DOMContentLoaded", () => {
    fetchUsers();
    fetchActiveUsers();

    // Keep refreshing all users every 5s
    setInterval(fetchUsers, 5000);

    // Keep refreshing active users every 5s
    setInterval(fetchActiveUsers, 5000);
});
