// Handle Login Form Submission
document.getElementById("loginForm").addEventListener("submit", function(event) {
    event.preventDefault();

    const username = event.target.username.value;
    const password = event.target.password.value;

    // Simple login check (you can replace this with backend authentication)
    if (username === "admin" && password === "123456") {
        // Store login state in localStorage (or sessionStorage)
        localStorage.setItem("isLoggedIn", "true");

        // Redirect to admin panel
        window.location.href = "admin.html"; // You can change this path if needed
    } else {
        alert("Invalid credentials, please try again.");
    }
});
