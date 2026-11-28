// ============================================
// PERSONAL DIGITAL DIARY - MAIN APPLICATION
// ============================================

// State Management
const state = {
    currentEmotion: null,
    currentLocation: null,
    isRecording: false,
    mediaRecorder: null,
    audioChunks: [],
    recordingStartTime: null,
    recordingTimer: null,
    entries: [],
    currentFilter: 'all',
    searchQuery: '',
};

// Initialize app on load
document.addEventListener('DOMContentLoaded', () => {
    loadEntriesFromStorage();
    setupEventListeners();
    renderTimeline();
    drawMoodChart();
    startParticleAnimation();
});

// ============================================
// EVENT LISTENERS
// ============================================

function setupEventListeners() {
    // Emotion selector
    document.querySelectorAll('.emotion-btn').forEach(btn => {
        btn.addEventListener('click', (e) => handleEmotionSelect(e.target.closest('.emotion-btn')));
    });

    // Location input
    document.getElementById('locationInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            addLocationTag(e.target.value);
            e.target.value = '';
        }
    });

    // Voice recorder
    document.getElementById('recordBtn').addEventListener('click', toggleRecording);

    // Photo uploader
    document.getElementById('photoInput').addEventListener('change', handlePhotoUpload);

    // Save entry
    document.getElementById('saveBtn').addEventListener('click', saveEntry);

    // Search and filter
    document.getElementById('searchInput').addEventListener('input', (e) => {
        state.searchQuery = e.target.value.toLowerCase();
        renderTimeline();
    });

    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            state.currentFilter = e.target.dataset.filter;
            renderTimeline();
        });
    });

    // Modal close
    document.querySelector('.modal-close').addEventListener('click', closeModal);
    document.getElementById('memoryModal').addEventListener('click', (e) => {
        if (e.target.id === 'memoryModal') closeModal();
    });
}

// ============================================
// EMOTION SELECTION
// ============================================

function handleEmotionSelect(btn) {
    document.querySelectorAll('.emotion-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.currentEmotion = btn.dataset.emotion;
    
    // Update UI theme based on emotion
    updateThemeForEmotion(state.currentEmotion);
}

function updateThemeForEmotion(emotion) {
    const emotionColors = {
        'Serene': '#87CEEB',
        'Joyful': '#FFD700',
        'Nostalgic': '#DEB887',
        'Melancholic': '#4A5568',
        'Adventurous': '#FF6347',
        'Anxious': '#9370DB',
        'Inspired': '#32CD32',
    };

    const color = emotionColors[emotion] || '#3498db';
    document.documentElement.style.setProperty('--accent-color', color);
}

// ============================================
// LOCATION TAGGING
// ============================================

function addLocationTag(location) {
    if (!location.trim()) return;

    const tag = document.createElement('div');
    tag.className = 'location-tag';
    tag.textContent = location;
    tag.addEventListener('click', () => {
        state.currentLocation = location;
        tag.style.opacity = '0.7';
    });

    document.getElementById('locationTags').appendChild(tag);
    state.currentLocation = location;
}

// ============================================
// VOICE RECORDING
// ============================================

async function toggleRecording() {
    const recordBtn = document.getElementById('recordBtn');

    if (!state.isRecording) {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            state.mediaRecorder = new MediaRecorder(stream);
            state.audioChunks = [];

            state.mediaRecorder.ondataavailable = (e) => {
                state.audioChunks.push(e.data);
            };

            state.mediaRecorder.onstop = () => {
                const audioBlob = new Blob(state.audioChunks, { type: 'audio/wav' });
                displayAudioPlayer(audioBlob);
                transcribeAudio(audioBlob);
            };

            state.mediaRecorder.start();
            state.isRecording = true;
            state.recordingStartTime = Date.now();
            recordBtn.textContent = '⏹️ Stop Recording';
            recordBtn.classList.add('recording');
            startRecordingTimer();
            startWaveformVisualizer(stream);
        } catch (error) {
            console.error('Microphone access denied:', error);
            alert('Please allow microphone access to record audio.');
        }
    } else {
        state.mediaRecorder.stop();
        state.isRecording = false;
        recordBtn.textContent = '🎤 Start Recording';
        recordBtn.classList.remove('recording');
        clearInterval(state.recordingTimer);
        document.getElementById('recordingTime').textContent = '00:00';
    }
}

function startRecordingTimer() {
    state.recordingTimer = setInterval(() => {
        const elapsed = Math.floor((Date.now() - state.recordingStartTime) / 1000);
        const minutes = Math.floor(elapsed / 60);
        const seconds = elapsed % 60;
        document.getElementById('recordingTime').textContent = 
            `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }, 100);
}

function displayAudioPlayer(audioBlob) {
    const audioUrl = URL.createObjectURL(audioBlob);
    const audioPlayer = document.getElementById('audioPlayer');
    const playbackAudio = document.getElementById('playbackAudio');

    playbackAudio.src = audioUrl;
    audioPlayer.style.display = 'flex';

    // Store audio blob for later
    state.audioBlob = audioBlob;

    document.getElementById('deleteAudioBtn').addEventListener('click', () => {
        audioPlayer.style.display = 'none';
        state.audioBlob = null;
    });
}

function startWaveformVisualizer(stream) {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const analyser = audioContext.createAnalyser();
    const microphone = audioContext.createMediaStreamSource(stream);
    const canvas = document.getElementById('waveformCanvas');
    const canvasCtx = canvas.getContext('2d');

    microphone.connect(analyser);
    analyser.fftSize = 256;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    function draw() {
        if (!state.isRecording) return;

        requestAnimationFrame(draw);
        analyser.getByteFrequencyData(dataArray);

        canvasCtx.fillStyle = 'rgba(52, 152, 219, 0.05)';
        canvasCtx.fillRect(0, 0, canvas.width, canvas.height);

        const barWidth = (canvas.width / bufferLength) * 2.5;
        let barHeight;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
            barHeight = (dataArray[i] / 255) * canvas.height;

            canvasCtx.fillStyle = `hsl(${(i / bufferLength) * 360}, 100%, 50%)`;
            canvasCtx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);

            x += barWidth + 1;
        }
    }

    draw();
}

// ============================================
// AUDIO TRANSCRIPTION (PLACEHOLDER)
// ============================================

function transcribeAudio(audioBlob) {
    // Placeholder: In production, connect to a speech-to-text API
    // For now, we'll use Web Speech API if available
    
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        console.log('Speech Recognition not supported in this browser');
        return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();

    recognition.onstart = () => {
        console.log('Transcription started...');
    };

    recognition.onresult = (event) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript;
        }
        document.getElementById('transcript').textContent = transcript;
    };

    recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
    };

    // Note: Web Speech API works with live audio, not blobs
    // For offline transcription, you'd need to send the blob to a backend service
    console.log('Audio recorded. Transcription ready for API integration.');
}

// ============================================
// PHOTO UPLOAD
// ============================================

function handlePhotoUpload(e) {
    const files = Array.from(e.target.files);
    const preview = document.getElementById('photoPreview');

    files.forEach(file => {
        const reader = new FileReader();
        reader.onload = (event) => {
            const card = document.createElement('div');
            card.className = 'photo-card';

            const img = document.createElement('img');
            img.src = event.target.result;

            const removeBtn = document.createElement('button');
            removeBtn.className = 'photo-remove';
            removeBtn.textContent = '✕';
            removeBtn.addEventListener('click', () => card.remove());

            card.appendChild(img);
            card.appendChild(removeBtn);
            preview.appendChild(card);

            // Store photo data
            if (!state.photos) state.photos = [];
            state.photos.push(event.target.result);
        };
        reader.readAsDataURL(file);
    });
}

// ============================================
// SAVE ENTRY
// ============================================

function saveEntry() {
    if (!state.currentEmotion) {
        alert('Please select an emotion for today.');
        return;
    }

    const entry = {
        id: Date.now(),
        title: document.getElementById('entryTitle').value || 'Untitled Entry',
        emotion: state.currentEmotion,
        location: state.currentLocation || 'Not specified',
        date: new Date().toLocaleDateString(),
        timestamp: new Date().toISOString(),
        transcript: document.getElementById('transcript').textContent,
        journal: document.getElementById('journalText').value,
        photos: state.photos || [],
        audio: state.audioBlob ? URL.createObjectURL(state.audioBlob) : null,
    };

    state.entries.push(entry);
    saveEntriesToStorage();
    clearForm();
    renderTimeline();
    drawMoodChart();
    alert('✨ Entry saved successfully!');
}

function clearForm() {
    document.getElementById('entryTitle').value = '';
    document.getElementById('locationInput').value = '';
    document.getElementById('transcript').textContent = '';
    document.getElementById('journalText').value = '';
    document.getElementById('photoPreview').innerHTML = '';
    document.getElementById('audioPlayer').style.display = 'none';
    document.getElementById('locationTags').innerHTML = '';
    document.querySelectorAll('.emotion-btn').forEach(b => b.classList.remove('active'));
    state.currentEmotion = null;
    state.currentLocation = null;
    state.photos = [];
    state.audioBlob = null;
}

// ============================================
// STORAGE MANAGEMENT
// ============================================

function saveEntriesToStorage() {
    const entriesToStore = state.entries.map(entry => ({
        ...entry,
        audio: null, // Don't store audio blobs in localStorage
    }));
    localStorage.setItem('diaryEntries', JSON.stringify(entriesToStore));
}

function loadEntriesFromStorage() {
    const stored = localStorage.getItem('diaryEntries');
    if (stored) {
        state.entries = JSON.parse(stored);
    } else {
        // Load sample entries for demo
        loadSampleEntries();
    }
}

function loadSampleEntries() {
    state.entries = [
        {
            id: 1,
            title: 'Morning Coffee at the Park',
            emotion: 'Serene',
            location: 'Central Park',
            date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toLocaleDateString(),
            timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
            transcript: 'Woke up early today and decided to take a walk to the park. The morning air was crisp and refreshing. I grabbed my favorite coffee and sat by the lake for a while.',
            journal: 'The sunrise was absolutely beautiful. I felt at peace with myself and the world around me. Sometimes all you need is a quiet moment and a good cup of coffee.',
            photos: [],
            audio: null,
        },
        {
            id: 2,
            title: 'Adventure Day with Friends',
            emotion: 'Adventurous',
            location: 'Mountain Trail',
            date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toLocaleDateString(),
            timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
            transcript: 'Had an amazing hiking adventure with friends today. We explored a new mountain trail and the views were incredible.',
            journal: 'Pushed myself physically and mentally. The sense of accomplishment at the top was worth every step. Made some great memories with the crew.',
            photos: [],
            audio: null,
        },
        {
            id: 3,
            title: 'Rainy Day Reflections',
            emotion: 'Melancholic',
            location: 'Home',
            date: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toLocaleDateString(),
            timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
            transcript: 'It was raining all day. I stayed home and reflected on the past year. Lots of changes, lots of growth.',
            journal: 'Sometimes you need a day to just be with your thoughts. The rain outside matched my mood perfectly. But I know tomorrow will be brighter.',
            photos: [],
            audio: null,
        },
        {
            id: 4,
            title: 'Celebrating a Big Win',
            emotion: 'Joyful',
            location: 'Office',
            date: new Date().toLocaleDateString(),
            timestamp: new Date().toISOString(),
            transcript: 'Got promoted today! I can hardly believe it. All the hard work and dedication finally paid off.',
            journal: 'This is one of those days I will remember forever. My team surprised me with a celebration. I feel so grateful and excited about what comes next.',
            photos: [],
            audio: null,
        },
    ];
    saveEntriesToStorage();
}

// ============================================
// TIMELINE RENDERING
// ============================================

function renderTimeline() {
    const container = document.getElementById('timelineContainer');
    container.innerHTML = '';

    let filteredEntries = state.entries.filter(entry => {
        const matchesEmotion = state.currentFilter === 'all' || entry.emotion === state.currentFilter;
        const matchesSearch = state.searchQuery === '' || 
            entry.title.toLowerCase().includes(state.searchQuery) ||
            entry.location.toLowerCase().includes(state.searchQuery) ||
            entry.emotion.toLowerCase().includes(state.searchQuery) ||
            entry.transcript.toLowerCase().includes(state.searchQuery) ||
            entry.journal.toLowerCase().includes(state.searchQuery);
        
        return matchesEmotion && matchesSearch;
    });

    // Sort by date (newest first)
    filteredEntries.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    if (filteredEntries.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #7f8c8d; padding: 2rem;">No entries found. Start journaling today!</p>';
        return;
    }

    filteredEntries.forEach(entry => {
        const card = createTimelineCard(entry);
        container.appendChild(card);
    });
}

function createTimelineCard(entry) {
    const card = document.createElement('div');
    card.className = 'timeline-card';

    const emotionColors = {
        'Serene': '#87CEEB',
        'Joyful': '#FFD700',
        'Nostalgic': '#DEB887',
        'Melancholic': '#4A5568',
        'Adventurous': '#FF6347',
        'Anxious': '#9370DB',
        'Inspired': '#32CD32',
    };

    const emotionColor = emotionColors[entry.emotion] || '#3498db';

    card.innerHTML = `
        <div class="card-header">
            <h3 class="card-title">${entry.title}</h3>
            <span class="card-emotion" style="background: ${emotionColor};">${entry.emotion}</span>
        </div>
        <div class="card-meta">
            <span>📅 ${entry.date}</span>
            <span>📍 ${entry.location}</span>
        </div>
        <div class="card-preview">${entry.transcript || entry.journal}</div>
        <div class="card-photos">
            ${entry.photos.map(photo => `<img src="${photo}" class="card-photo-thumb" alt="Memory">`).join('')}
        </div>
        <div class="card-footer">
            ${entry.audio ? `<button class="card-audio-btn">🔊 Play Audio</button>` : ''}
            <button class="card-view-btn">👁️ View Full Memory</button>
        </div>
    `;

    // Add event listeners
    const viewBtn = card.querySelector('.card-view-btn');
    viewBtn.addEventListener('click', () => openMemoryModal(entry));

    const audioBtn = card.querySelector('.card-audio-btn');
    if (audioBtn) {
        audioBtn.addEventListener('click', () => {
            const audio = new Audio(entry.audio);
            audio.play();
        });
    }

    return card;
}

// ============================================
// MOOD CHART
// ============================================

function drawMoodChart() {
    const canvas = document.getElementById('moodChart');
    const ctx = canvas.getContext('2d');

    // Calculate mood distribution
    const moodCounts = {
        'Serene': 0,
        'Joyful': 0,
        'Nostalgic': 0,
        'Melancholic': 0,
        'Adventurous': 0,
        'Anxious': 0,
        'Inspired': 0,
    };

    state.entries.forEach(entry => {
        if (moodCounts[entry.emotion] !== undefined) {
            moodCounts[entry.emotion]++;
        }
    });

    const moods = Object.keys(moodCounts);
    const counts = Object.values(moodCounts);
    const colors = ['#87CEEB', '#FFD700', '#DEB887', '#4A5568', '#FF6347', '#9370DB', '#32CD32'];

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Set canvas size to match container
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    // Draw bar chart
    const barWidth = canvas.width / moods.length;
    const maxCount = Math.max(...counts, 1);
    const padding = 40;

    // Draw axes
    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padding, canvas.height - padding);
    ctx.lineTo(canvas.width - padding, canvas.height - padding);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(padding, canvas.height - padding);
    ctx.lineTo(padding, padding);
    ctx.stroke();

    // Draw bars
    moods.forEach((mood, index) => {
        const count = counts[index];
        const barHeight = (count / maxCount) * (canvas.height - 2 * padding);
        const x = padding + index * barWidth + barWidth / 4;
        const y = canvas.height - padding - barHeight;

        ctx.fillStyle = colors[index];
        ctx.fillRect(x, y, barWidth / 2, barHeight);

        // Draw label
        ctx.fillStyle = '#2c3e50';
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(mood, x + barWidth / 4, canvas.height - padding + 20);

        // Draw count
        ctx.fillText(count, x + barWidth / 4, y - 10);
    });
}

// ============================================
// MEMORY MODAL
// ============================================

function openMemoryModal(entry) {
    const modal = document.getElementById('memoryModal');
    const emotionColors = {
        'Serene': '#87CEEB',
        'Joyful': '#FFD700',
        'Nostalgic': '#DEB887',
        'Melancholic': '#4A5568',
        'Adventurous': '#FF6347',
        'Anxious': '#9370DB',
        'Inspired': '#32CD32',
    };

    document.getElementById('modalTitle').textContent = entry.title;
    document.getElementById('modalDate').textContent = `📅 ${entry.date}`;
    document.getElementById('modalLocation').textContent = `📍 ${entry.location}`;

    // Audio
    const audioContainer = document.getElementById('modalAudio');
    if (entry.audio) {
        audioContainer.innerHTML = `<audio controls style="width: 100%; height: 40px;"><source src="${entry.audio}" type="audio/wav"></audio>`;
    } else {
        audioContainer.innerHTML = '<p style="color: #7f8c8d;">No audio recording for this entry.</p>';
    }

    // Transcript
    document.getElementById('modalTranscript').textContent = entry.transcript || 'No transcript available.';

    // Journal
    document.getElementById('modalJournal').textContent = entry.journal || 'No journal entry.';

    // Photos
    const photosContainer = document.getElementById('modalPhotos');
    photosContainer.innerHTML = entry.photos.map(photo => 
        `<img src="${photo}" class="modal-photo" alt="Memory">`
    ).join('');

    // Draw ambient animation
    drawAmbientAnimation(entry.emotion);

    modal.style.display = 'flex';
}

function closeModal() {
    document.getElementById('memoryModal').style.display = 'none';
}

function drawAmbientAnimation(emotion) {
    const canvas = document.getElementById('modalCanvas');
    const ctx = canvas.getContext('2d');

    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    const emotionColors = {
        'Serene': ['#87CEEB', '#E0F6FF', '#B0E0E6'],
        'Joyful': ['#FFD700', '#FFF8DC', '#FFEB3B'],
        'Nostalgic': ['#DEB887', '#D2B48C', '#CD853F'],
        'Melancholic': ['#4A5568', '#2D3748', '#1A202C'],
        'Adventurous': ['#FF6347', '#FF7F50', '#FF4500'],
        'Anxious': ['#9370DB', '#BA55D3', '#8A2BE2'],
        'Inspired': ['#32CD32', '#00FF00', '#00FA9A'],
    };

    const colors = emotionColors[emotion] || emotionColors['Serene'];
    let time = 0;

    function animate() {
        time += 0.02;

        // Create gradient background
        const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        gradient.addColorStop(0, colors[0]);
        gradient.addColorStop(0.5, colors[1]);
        gradient.addColorStop(1, colors[2]);

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Draw floating particles
        for (let i = 0; i < 20; i++) {
            const x = (Math.sin(time + i) * canvas.width / 2) + canvas.width / 2;
            const y = (Math.cos(time * 0.7 + i) * canvas.height / 2) + canvas.height / 2;
            const size = Math.abs(Math.sin(time + i * 0.5)) * 10 + 5;

            ctx.fillStyle = `rgba(255, 255, 255, ${Math.abs(Math.sin(time + i)) * 0.5})`;
            ctx.beginPath();
            ctx.arc(x, y, size, 0, Math.PI * 2);
            ctx.fill();
        }

        requestAnimationFrame(animate);
    }

    animate();
}

// ============================================
// PARTICLE ANIMATION
// ============================================

function startParticleAnimation() {
    // Background particle effect (optional enhancement)
    // This creates a subtle floating effect in the background
}

// ============================================
// PLACEHOLDER FOR AI VIDEO GENERATION
// ============================================

async function generateAIVideoScene(transcript, emotion) {
    // Placeholder function for connecting to external AI APIs
    // Examples: Runway, Luma, Pika, or custom backend
    
    console.log('Generating AI visual scene for:', emotion);
    console.log('Transcript:', transcript);

    // Example structure for API call:
    /*
    const response = await fetch('https://api.example.com/generate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            prompt: transcript,
            emotion: emotion,
            duration: 30,
        }),
    });
    
    const data = await response.json();
    return data.videoUrl;
    */

    return null; // Placeholder
}

console.log('✨ Personal Digital Diary App Initialized');