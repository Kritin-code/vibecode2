// --- Get references to our HTML elements ---
const videoElement = document.getElementById('user-video');
const controlButton = document.getElementById('control-button');
const statusIndicator = document.getElementById('status-indicator');
const aiQuestionText = document.getElementById('ai-question-text');
const videoContainer = document.querySelector('.video-container');
const chatHistory = document.getElementById('chat-history');
const visualizer = document.getElementById('voice-visualizer');
const visualizerLabel = document.getElementById('visualizer-label');
const visualizerBars = document.querySelectorAll('.voice-visualizer .bar');

// --- State Management ---
let userStream;
let femaleVoice;
let currentButtonState = 'start_interview';

// --- Audio Processing & Synthesis ---
let audioContext, analyser, source, dataArray, animationFrameId;

// --- USING BROWSER'S BUILT-IN SPEECH RECOGNITION ---
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const recognition = new SpeechRecognition();
recognition.continuous = false;
recognition.lang = 'en-US';
recognition.interimResults = false;

const synthesis = window.speechSynthesis;
synthesis.onvoiceschanged = () => {
    const voices = synthesis.getVoices();
    femaleVoice = voices.find(voice => voice.name.includes('Female') && voice.lang.startsWith('en')) || voices.find(voice => voice.lang.startsWith('en-US'));
};

// --- Main Control Logic ---
controlButton.addEventListener('click', handleControlButtonClick);

async function handleControlButtonClick() {
    if (currentButtonState === 'start_interview') {
        await startInterview();
    } else if (currentButtonState === 'start_answering') {
        startListening();
    } else if (currentButtonState === 'stop_answering') {
        stopListening();
    }
}

async function startInterview() {
    controlButton.disabled = true;
    updateStatus("Connecting to camera...", true);
    try {
        if (!userStream) {
            userStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        }
        videoElement.srcObject = userStream;
        if (!audioContext) {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
            analyser = audioContext.createAnalyser();
            source = audioContext.createMediaStreamSource(userStream);
            source.connect(analyser);
            analyser.fftSize = 32;
            dataArray = new Uint8Array(analyser.frequencyBinCount);
        }
        const firstQuestion = "Hello, thanks for coming in today. To start, could you please tell me about yourself?";
        speakAndDisplayAIResponse(firstQuestion);
    } catch (error) {
        console.error("Error accessing media devices.", error);
        updateStatus("Camera/Mic access was denied.", true);
    }
}

function startListening() {
    updateStatus("I'm listening...", false, 'listening');
    controlButton.textContent = "I'm Done Speaking";
    currentButtonState = 'stop_answering';
    visualizerLabel.textContent = "You are speaking...";
    visualize();
    recognition.start();
}

function stopListening() {
    recognition.stop();
    updateStatus("Processing your answer...", true, 'processing');
    visualizerLabel.textContent = "Processing...";
    cancelAnimationFrame(animationFrameId);
    visualizerBars.forEach(bar => bar.style.height = '5%');
}

recognition.onresult = async function(event) {
    const userAnswer = event.results[0][0].transcript;
    addMessageToChat('user', userAnswer);
    const aiResponse = await getAIResponse(userAnswer);
    speakAndDisplayAIResponse(aiResponse);
};

recognition.onerror = function(event) {
    console.error("Speech recognition failed:", event.error);
    updateStatus(`Error: ${event.error}. Please try again.`, false);
    currentButtonState = 'start_answering';
};

function speakAndDisplayAIResponse(text) {
    aiQuestionText.textContent = text;
    addMessageToChat('ai', text);
    visualizerLabel.textContent = "AI is speaking...";
    visualizer.classList.add('ai-speaking');
    const utterance = new SpeechSynthesisUtterance(text);
    if (femaleVoice) utterance.voice = femaleVoice;
    synthesis.speak(utterance);
    utterance.onend = () => {
        visualizer.classList.remove('ai-speaking');
        visualizerLabel.textContent = "Ready";
        updateStatus("Your turn. Click below when you're ready to answer.", false);
        controlButton.textContent = "Start Answering";
        currentButtonState = 'start_answering';
    };
}

/**
 * The 'Smart Placeholder' AI model. No API key needed.
 */
async function getAIResponse(userText) {
    updateStatus("AI is thinking...", true, 'processing');
    
    await new Promise(resolve => setTimeout(resolve, 1500));

    const lowerCaseUserText = userText.toLowerCase();

    const responseMap = {
        'challenge': ["That sounds like a difficult situation. What was the key takeaway for you?", "How did you measure the outcome of how you handled that challenge?"],
        'team': ["What was your specific role within the team dynamic?", "How do you typically handle disagreements with team members?"],
        'leader': ["What is your leadership philosophy?", "Can you give an example of a time you had to lead a project?"],
        'strength': ["How has that strength been beneficial in a professional setting?", "How do you ensure you're still improving in that area?"],
        'weakness': ["What specific steps are you taking to improve in that area?", "How do you manage that weakness to ensure it doesn't affect a project?"],
        'learn': ["How do you typically approach learning a new technology or skill?", "Can you tell me about something new you've learned recently?"]
    };

    const genericResponses = ["Thank you for sharing. Could you tell me more about your previous role?", "I see. What are you looking for in your next position?", "Okay, let's switch gears. What kind of work environment do you thrive in?", "Understood. What's a professional accomplishment you're particularly proud of?"];

    for (const keyword in responseMap) {
        if (lowerCaseUserText.includes(keyword)) {
            const relevantQuestions = responseMap[keyword];
            return relevantQuestions[Math.floor(Math.random() * relevantQuestions.length)];
        }
    }

    return genericResponses[Math.floor(Math.random() * genericResponses.length)];
}

// --- Helper Functions ---
function addMessageToChat(sender, text) {
    const messageElement = document.createElement('div');
    messageElement.classList.add('chat-message', sender === 'ai' ? 'ai-message' : 'user-message');
    const contentElement = document.createElement('p');
    contentElement.innerHTML = `<strong>${sender.toUpperCase()}:</strong> ${text}`;
    messageElement.appendChild(contentElement);
    chatHistory.appendChild(messageElement);
    chatHistory.scrollTop = chatHistory.scrollHeight;
}

function updateStatus(text, buttonDisabled, glowClass = '') {
    statusIndicator.textContent = text;
    controlButton.disabled = buttonDisabled;
    videoContainer.classList.remove('listening', 'processing');
    if (glowClass) videoContainer.classList.add(glowClass);
}

function visualize() {
    analyser.getByteFrequencyData(dataArray);
    for (let i = 0; i < visualizerBars.length; i++) {
        const barHeight = Math.max(5, (dataArray[i] / 255) * 100);
        visualizerBars[i].style.height = `${barHeight}%`;
    }
    animationFrameId = requestAnimationFrame(visualize);
}