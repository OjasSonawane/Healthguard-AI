// ================= GLOBAL STATE =================
let currentUser = null;
let isListening = false;
let recognition = null;
let capturedPhoto = null;
let currentPage = 'home';
let stream = null;

// ================= INITIALIZATION =================
document.addEventListener('DOMContentLoaded', function () {
    initializeVoiceRecognition();
    setupEventListeners();
    showPage('home');
    updateNavBasedOnAuth();

    // If already logged in, load chat history
    if (localStorage.getItem("user_id")) {
        currentUser = { user_id: localStorage.getItem("user_id") };
        loadChatHistory();
    }
});

// ================= AUTH CHECK =================
function checkAuth() {
    if (currentUser) {
        navigateTo('chatbot');
    } else {
        document.getElementById('authModal').classList.remove('hidden');
    }
}

function closeAuthModal() {
    document.getElementById('authModal').classList.add('hidden');
}

// ================= NAVIGATION =================
function updateNavBasedOnAuth() {
    const chatbotNavBtn = document.getElementById('chatbotNavBtn');
    if (currentUser) {
        chatbotNavBtn.onclick = () => navigateTo('chatbot');
        chatbotNavBtn.classList.remove('opacity-50');
    } else {
        chatbotNavBtn.onclick = () => checkAuth();
        chatbotNavBtn.classList.add('opacity-50');
    }
}

function navigateTo(page) {
    if (page === 'chatbot' && !currentUser) {
        checkAuth();
        return;
    }
    showPage(page);

    if (page === "chatbot") {
        loadChatHistory();
    }
}

function showPage(page) {
    document.querySelectorAll('.page').forEach(p => {
        p.classList.add('hidden');
    });

    document.getElementById(page + 'Page').classList.remove('hidden');
    currentPage = page;
    window.location.hash = page;

    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });

    if (page !== 'home') {
        const navBtn = document.querySelector(`.nav-link[onclick="navigateTo('${page}')"]`);
        if (navBtn) navBtn.classList.add('active');
    }
}

// ================= VOICE RECOGNITION =================
function initializeVoiceRecognition() {
    if ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.lang = 'en-US';
        recognition.interimResults = false;

        recognition.onresult = function (event) {
            const transcript = event.results[0][0].transcript;
            document.getElementById('chatInput').value = transcript;
            stopVoiceRecognition();
        };

        recognition.onerror = function (event) {
            console.error('Speech recognition error', event.error);
            stopVoiceRecognition();
        };
    }
}

function startVoiceRecognition() {
    if (recognition && !isListening) {
        recognition.start();
        isListening = true;
        document.getElementById('voiceStatus').classList.remove('hidden');
        document.getElementById('voiceBtn').classList.add('bg-orange-500');
    }
}

function stopVoiceRecognition() {
    if (recognition && isListening) {
        recognition.stop();
        isListening = false;
        document.getElementById('voiceStatus').classList.add('hidden');
        document.getElementById('voiceBtn').classList.remove('bg-orange-500');
    }
}

// ================= REGISTER =================
async function handleRegister(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const password = formData.get('password');
    const confirmPassword = formData.get('confirmPassword');

    if (password !== confirmPassword) {
        alert('Passwords do not match!');
        return;
    }

    const userData = {
        name: formData.get('name'),
        email: formData.get('email'),
        password: password,
        gender: formData.get('gender'),
        country_code: formData.get('country_code'),
        phone_number: formData.get('phone_number'),
    };

    try {
        const res = await fetch("/api/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(userData)
        });
        const data = await res.json();

        if (!res.ok) {
            alert(data.error || "Registration failed");
            return;
        }

        // ✅ Save user_id
        localStorage.setItem("user_id", data.user_id);
        currentUser = { ...userData, user_id: data.user_id };

        alert("Registration successful! You are now logged in.");
        updateNavBasedOnAuth();
        showPage("chatbot");
        loadChatHistory();
    } catch (err) {
        console.error("Register error:", err);
        alert("Something went wrong during registration.");
    }
}

// ================= LOGIN =================
async function handleLogin(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const loginData = {
        email: formData.get('email'),
        password: formData.get('password')
    };

    try {
        const res = await fetch("/api/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(loginData)
        });
        const data = await res.json();

        if (!res.ok) {
            alert(data.error || "Login failed");
            return;
        }

        // ✅ Save user_id
        localStorage.setItem("user_id", data.user.user_id);
        currentUser = data.user;

        alert("Login successful! Welcome to HealthGuard AI.");
        updateNavBasedOnAuth();
        closeAuthModal();
        showPage("chatbot");
        loadChatHistory();
    } catch (err) {
        console.error("Login error:", err);
        alert("Something went wrong during login.");
    }
}

// ================= CHAT =================
async function sendMessage() {
    const input = document.getElementById('chatInput');
    const message = input.value.trim();
    const userId = localStorage.getItem("user_id");

    if (!message || !userId) return;

    addMessageToChat(message, 'user');
    input.value = '';

    try {
        // 1️⃣ Save user message
        await fetch("/api/messages", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                user_id: userId,
                content: message,
                is_user: true
            })
        });

        // 2️⃣ Get AI reply
        const res = await fetch("/api/ask", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message })
        });
        const data = await res.json();
        const botReply = data.answer || "⚠️ No response from AI";

        addMessageToChat(botReply, "bot");

        // 3️⃣ Save bot reply
        await fetch("/api/messages", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                user_id: userId,
                content: botReply,
                is_user: false
            })
        });

    } catch (err) {
        console.error("Chat error:", err);
        addMessageToChat("⚠️ Error connecting to AI service.", "bot");
    }
}

// ================= LOAD CHAT HISTORY =================
async function loadChatHistory() {
    const userId = localStorage.getItem("user_id");
    if (!userId) return;

    try {
        const res = await fetch(`/api/messages/${userId}`);
        const data = await res.json();

        const chatMessages = document.getElementById('chatMessages');
        chatMessages.innerHTML = "";

        data.messages.forEach(msg => {
            addMessageToChat(msg.content, msg.is_user ? "user" : "bot");
        });
    } catch (err) {
        console.error("Failed to load chat history:", err);
    }
}

// ================= CHAT UI =================
function addMessageToChat(message, sender) {
    const chatMessages = document.getElementById('chatMessages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message-bubble ${sender}-bubble`;

    const messageText = document.createElement('p');
    messageText.className = 'text-white';
    messageText.textContent = message;

    const timestamp = document.createElement('span');
    timestamp.className = 'text-xs text-gray-300 block mt-2';
    timestamp.textContent = new Date().toLocaleTimeString();

    messageDiv.appendChild(messageText);
    messageDiv.appendChild(timestamp);

    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function sendQuickQuestion(question) {
    if (!currentUser) {
        checkAuth();
        return;
    }
    document.getElementById('chatInput').value = question;
    sendMessage();
}

// ================= EVENT LISTENERS =================
function setupEventListeners() {
    document.getElementById('voiceBtn').addEventListener('click', function () {
        if (!currentUser) {
            checkAuth();
            return;
        }
        if (isListening) {
            stopVoiceRecognition();
        } else {
            startVoiceRecognition();
        }
    });

    document.getElementById('sendBtn').addEventListener('click', function () {
        if (!currentUser) {
            checkAuth();
            return;
        }
        sendMessage();
    });

    document.getElementById('chatInput').addEventListener('keypress', function (e) {
        if (e.key === 'Enter') {
            if (!currentUser) {
                checkAuth();
                return;
            }
            sendMessage();
        }
    });

    document.getElementById('registerForm').addEventListener('submit', handleRegister);
    document.getElementById('loginForm').addEventListener('submit', handleLogin);

    window.addEventListener('hashchange', function () {
        const page = window.location.hash.substring(1) || 'home';
        showPage(page);
    });

    document.getElementById('authModal').addEventListener('click', function (e) {
        if (e.target === this) closeAuthModal();
    });

    document.getElementById('cameraModal').addEventListener('click', function (e) {
        if (e.target === this) closeCameraModal();
    });
}

// ================= INITIAL HASH =================
if (window.location.hash) {
    showPage(window.location.hash.substring(1));
}
