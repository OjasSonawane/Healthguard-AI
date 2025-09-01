// Global state
        let currentUser = null;
        let isListening = false;
        let recognition = null;
        let capturedPhoto = null;
        let currentPage = 'home';
        let stream = null;
        let currentFacingMode = 'user'; // 'user' for front camera, 'environment' for back camera

        // Initialize the application
        document.addEventListener('DOMContentLoaded', function() {
            initializeVoiceRecognition();
            setupEventListeners();
            showPage('home');
            updateNavBasedOnAuth();
        });

        // Check if user is authenticated before accessing chatbot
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

        // Update navigation based on authentication status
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

        // Navigation functions
        function navigateTo(page) {
            if (page === 'chatbot' && !currentUser) {
                checkAuth();
                return;
            }
            showPage(page);
        }

        function showPage(page) {
            // Hide all pages
            document.querySelectorAll('.page').forEach(p => {
                p.classList.add('hidden');
            });
            
            // Show selected page
            document.getElementById(page + 'Page').classList.remove('hidden');
            currentPage = page;
            
            // Update URL hash
            window.location.hash = page;
            
            // Update nav active states
            document.querySelectorAll('.nav-link').forEach(link => {
                link.classList.remove('active');
            });
            
            if (page !== 'home') {
                const navBtn = document.querySelector(`.nav-link[onclick="navigateTo('${page}')"]`);
                if (navBtn) navBtn.classList.add('active');
            }
        }

        // Camera functionality
        async function openCameraModal() {
            const modal = document.getElementById('cameraModal');
            modal.classList.remove('hidden');
            
            try {
                stream = await navigator.mediaDevices.getUserMedia({ 
                    video: { facingMode: currentFacingMode },
                    audio: false 
                });
                
                const video = document.getElementById('cameraVideo');
                video.srcObject = stream;
                
                // Show video, hide canvas and preview
                video.classList.remove('hidden');
                document.getElementById('cameraCanvas').classList.add('hidden');
                document.getElementById('capturePreview').classList.add('hidden');
                document.getElementById('captureBtn').classList.remove('hidden');
                document.getElementById('switchCameraBtn').classList.remove('hidden');
                
            } catch (error) {
                console.error('Error accessing camera:', error);
                alert('Unable to access camera. Please check permissions.');
                closeCameraModal();
            }
        }

        function closeCameraModal() {
            const modal = document.getElementById('cameraModal');
            modal.classList.add('hidden');
            
            // Stop camera stream
            if (stream) {
                stream.getTracks().forEach(track => track.stop());
                stream = null;
            }
        }

        function capturePhoto() {
            const video = document.getElementById('cameraVideo');
            const canvas = document.getElementById('cameraCanvas');
            const context = canvas.getContext('2d');
            
            // Set canvas dimensions to match video
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            
            // Draw current video frame to canvas
            context.drawImage(video, 0, 0, canvas.width, canvas.height);
            
            // Show the captured image, hide video
            const capturedImg = document.getElementById('capturedImg');
            capturedImg.src = canvas.toDataURL('image/png');
            
            video.classList.add('hidden');
            document.getElementById('capturePreview').classList.remove('hidden');
            document.getElementById('captureBtn').classList.add('hidden');
            document.getElementById('switchCameraBtn').classList.add('hidden');
            
            // Stop camera stream to save resources
            if (stream) {
                stream.getTracks().forEach(track => track.stop());
                stream = null;
            }
        }

        function retakePhoto() {
            // Show video again, hide preview
            document.getElementById('cameraVideo').classList.remove('hidden');
            document.getElementById('capturePreview').classList.add('hidden');
            document.getElementById('captureBtn').classList.remove('hidden');
            document.getElementById('switchCameraBtn').classList.remove('hidden');
            
            // Restart camera
            openCameraModal();
        }

        function usePhoto() {
            const canvas = document.getElementById('cameraCanvas');
            capturedPhoto = canvas.toDataURL('image/png');
            
            // Update preview
            document.getElementById('previewImage').src = capturedPhoto;
            document.getElementById('photoPreview').classList.remove('hidden');
            
            // Close modal
            closeCameraModal();
        }

        async function switchCamera() {
            // Stop current stream
            if (stream) {
                stream.getTracks().forEach(track => track.stop());
            }
            
            // Switch camera
            currentFacingMode = currentFacingMode === 'user' ? 'environment' : 'user';
            
            try {
                stream = await navigator.mediaDevices.getUserMedia({ 
                    video: { facingMode: currentFacingMode },
                    audio: false 
                });
                
                const video = document.getElementById('cameraVideo');
                video.srcObject = stream;
            } catch (error) {
                console.error('Error switching camera:', error);
                alert('Unable to switch camera. This device might not have multiple cameras.');
            }
        }

        // Voice Recognition
        function initializeVoiceRecognition() {
            if ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window) {
                const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
                recognition = new SpeechRecognition();
                recognition.continuous = false;
                recognition.lang = 'en-US';
                recognition.interimResults = false;

                recognition.onresult = function(event) {
                    const transcript = event.results[0][0].transcript;
                    document.getElementById('chatInput').value = transcript;
                    stopVoiceRecognition();
                };

                recognition.onerror = function(event) {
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

        // Photo Handling
        function handlePhotoUpload(event) {
            const file = event.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = function(e) {
                    capturedPhoto = e.target.result;
                    document.getElementById('previewImage').src = e.target.result;
                    document.getElementById('photoPreview').classList.remove('hidden');
                };
                reader.readAsDataURL(file);
            }
        }

        // Forms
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
        photo: capturedPhoto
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

        currentUser = userData;
        alert("Registration successful! You are now logged in.");
        updateNavBasedOnAuth();
        showPage("chatbot");
    } catch (err) {
        console.error("Register error:", err);
        alert("Something went wrong during registration.");
    }
}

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

        currentUser = data.user;
        alert("Login successful! Welcome to HealthGuard AI.");
        updateNavBasedOnAuth();
        closeAuthModal();
        showPage("chatbot");
    } catch (err) {
        console.error("Login error:", err);
        alert("Something went wrong during login.");
    }
}


       // Chat functionality
async function sendMessage() {
    const input = document.getElementById('chatInput');
    const message = input.value.trim();

    if (!message) return;

    // Show user message in chat
    addMessageToChat(message, 'user');
    input.value = '';

    try {
        // Call your backend API
        const res = await fetch("/api/ask", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message })
        });
        const data = await res.json();

        if (!res.ok) {
            addMessageToChat("⚠️ Failed to get AI response.", "bot");
            return;
        }

        // Add Gemini’s response to chat
        addMessageToChat(data.answer || "No response from AI", "bot");

    } catch (err) {
        console.error("Chat error:", err);
        addMessageToChat("⚠️ Error connecting to AI service.", "bot");
    }
}

            // Simulate AI typing
            setTimeout(() => {
                const responses = [
                    `I understand you're asking about "${message}". This is an important healthcare topic. In a real implementation, I would provide detailed medical information from verified sources.`,
                    `Thank you for your question about "${message}". Healthcare professionals recommend consulting with a doctor for personalized advice, but I can provide general information.`,
                    `Regarding "${message}", it's great that you're being proactive about your health. Let me share some general information about this topic.`,
                    `Your question about "${message}" is very relevant. Many people have similar concerns about their health and wellness.`
                ];
                
                const response = responses[Math.floor(Math.random() * responses.length)];
                addMessageToChat(response, 'bot');
            }, 2000);
        
        function sendQuickQuestion(question) {
            if (!currentUser) {
                checkAuth();
                return;
            }
            document.getElementById('chatInput').value = question;
            sendMessage();
        }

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

        // Event Listeners
        function setupEventListeners() {
            // Voice button
            document.getElementById('voiceBtn').addEventListener('click', function() {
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

            // Send button
            document.getElementById('sendBtn').addEventListener('click', function() {
                if (!currentUser) {
                    checkAuth();
                    return;
                }
                sendMessage();
            });
            
            document.getElementById('chatInput').addEventListener('keypress', function(e) {
                if (e.key === 'Enter') {
                    if (!currentUser) {
                        checkAuth();
                        return;
                    }
                    sendMessage();
                }
            });

            // Forms
            document.getElementById('registerForm').addEventListener('submit', handleRegister);
            document.getElementById('loginForm').addEventListener('submit', handleLogin);

            // Handle URL hash changes
            window.addEventListener('hashchange', function() {
                const page = window.location.hash.substring(1) || 'home';
                showPage(page);
            });
            
            // Close auth modal when clicking outside
            document.getElementById('authModal').addEventListener('click', function(e) {
                if (e.target === this) closeAuthModal();
            });
            
            // Close camera modal when clicking outside
            document.getElementById('cameraModal').addEventListener('click', function(e) {
                if (e.target === this) closeCameraModal();
            });
        }

        // Handle initial URL hash
        if (window.location.hash) {
            showPage(window.location.hash.substring(1));
        }