// app.js - simple playlist player with local file support

// --- Sample songs list ---
// Add your hosted audio file URLs here OR keep empty and add songs via Add Song button.
// Example format:
// { title: "Song Name", artist: "Your Name", src: "songs/song1.mp3", cover: "" }

const songs = [
  // Example: { title: "Sample Song", artist: "Nilkanth", src: "songs/sample.mp3", cover: "" }
];

// --------------- DOM
const audio = document.getElementById('audio');
const playBtn = document.getElementById('play');
const prevBtn = document.getElementById('prev');
const nextBtn = document.getElementById('next');
const seek = document.getElementById('seek');
const currentTimeEl = document.getElementById('current');
const durationEl = document.getElementById('duration');
const volumeEl = document.getElementById('volume');
const playlistEl = document.getElementById('playlist');
const titleEl = document.getElementById('title');
const artistEl = document.getElementById('artist');
const coverEl = document.getElementById('cover');
const shuffleBtn = document.getElementById('shuffle');
const repeatBtn = document.getElementById('repeat');
const fileInput = document.getElementById('fileInput');

let trackIndex = 0;
let isPlaying = false;
let isShuffle = false;
let isRepeat = false;

// Helper: format seconds to mm:ss
function formatTime(s){
  if (!s || isNaN(s)) return '0:00';
  const m = Math.floor(s/60);
  const sec = Math.floor(s%60).toString().padStart(2,'0');
  return `${m}:${sec}`;
}

// Load playlist from songs[] initial array
let playlist = [...songs]; // clone

function renderPlaylist(){
  playlistEl.innerHTML = '';
  playlist.forEach((s, i) => {
    const li = document.createElement('li');
    li.className = 'play-item' + (i === trackIndex ? ' active' : '');
    li.dataset.index = i;
    li.innerHTML = `
      <div class="play-left">
        <div class="thumb">🎵</div>
        <div class="play-meta">
          <div class="play-title">${s.title || 'Untitled'}</div>
          <div class="play-sub">${s.artist || 'Unknown'}</div>
        </div>
      </div>
      <div class="play-right">
        <small>${s.durationText || ''}</small>
      </div>
    `;
    li.addEventListener('click', () => {
      trackIndex = i;
      loadTrack(trackIndex);
      playTrack();
    });
    playlistEl.appendChild(li);
  });
}

// Load a track by index
function loadTrack(index){
  const track = playlist[index];
  if (!track) {
    audio.src = '';
    titleEl.textContent = 'No song selected';
    artistEl.textContent = '—';
    coverEl.textContent = '🎤';
    return;
  }
  audio.src = track.src;
  titleEl.textContent = track.title || 'Untitled';
  artistEl.textContent = track.artist || 'Unknown';
  coverEl.textContent = track.cover ? '' : '🎤';
  // mark active
  document.querySelectorAll('.play-item').forEach((el) => el.classList.remove('active'));
  const activeEl = document.querySelector(`.play-item[data-index="${index}"]`);
  if (activeEl) activeEl.classList.add('active');
  // reset seek until metadata loaded
  seek.value = 0;
  currentTimeEl.textContent = '0:00';
  durationEl.textContent = '0:00';
}

// Play / Pause
function playTrack(){
  audio.play().then(() => {
    isPlaying = true;
    playBtn.textContent = '⏸';
  }).catch((e) => {
    console.warn('Play blocked or error', e);
  });
}
function pauseTrack(){
  audio.pause();
  isPlaying = false;
  playBtn.textContent = '▶️';
}

// next / prev
function nextTrack(){
  if (isShuffle){
    trackIndex = Math.floor(Math.random() * playlist.length);
  } else {
    trackIndex = (trackIndex + 1) % playlist.length;
  }
  loadTrack(trackIndex);
  playTrack();
}
function prevTrack(){
  if (audio.currentTime > 3) {
    audio.currentTime = 0;
  } else {
    trackIndex = (trackIndex - 1 + playlist.length) % playlist.length;
    loadTrack(trackIndex);
    playTrack();
  }
}

// events
playBtn.addEventListener('click', () => {
  if (!audio.src) {
    if (playlist.length) {
      loadTrack(0);
      playTrack();
      trackIndex = 0;
    }
    return;
  }
  isPlaying ? pauseTrack() : playTrack();
});
nextBtn.addEventListener('click', nextTrack);
prevBtn.addEventListener('click', prevTrack);

audio.addEventListener('timeupdate', () => {
  const cur = audio.currentTime;
  const dur = audio.duration || 0;
  const percent = dur ? (cur / dur) * 100 : 0;
  seek.value = percent;
  seek.style.setProperty('--prog', `${percent}%`);
  currentTimeEl.textContent = formatTime(cur);
});
audio.addEventListener('loadedmetadata', () => {
  durationEl.textContent = formatTime(audio.duration);
});
audio.addEventListener('ended', () => {
  if (isRepeat) {
    audio.currentTime = 0;
    playTrack();
  } else {
    nextTrack();
  }
});

// seek & volume
seek.addEventListener('input', (e) => {
  const val = Number(seek.value);
  const dur = audio.duration || 0;
  audio.currentTime = (val / 100) * dur;
  seek.style.setProperty('--prog', `${val}%`);
});
volumeEl.addEventListener('input', (e) => {
  audio.volume = Number(volumeEl.value);
});

// shuffle / repeat toggle
shuffleBtn.addEventListener('click', () => {
  isShuffle = !isShuffle;
  shuffleBtn.style.opacity = isShuffle ? '1' : '0.6';
});
repeatBtn.addEventListener('click', () => {
  isRepeat = !isRepeat;
  repeatBtn.style.opacity = isRepeat ? '1' : '0.6';
});

// handle file input (local adds)
fileInput.addEventListener('change', (e) => {
  const files = Array.from(e.target.files);
  addLocalFiles(files);
  fileInput.value = ''; // reset
});

// drag & drop to playlist area
['dragenter','dragover'].forEach(ev => {
  playlistEl.addEventListener(ev, (e) => {
    e.preventDefault(); e.stopPropagation();
    playlistEl.classList.add('drag-over');
  });
});
['dragleave','drop'].forEach(ev => {
  playlistEl.addEventListener(ev, (e) => {
    e.preventDefault(); e.stopPropagation();
    playlistEl.classList.remove('drag-over');
  });
});
playlistEl.addEventListener('drop', (e) => {
  const dt = e.dataTransfer;
  const items = dt.files ? Array.from(dt.files) : [];
  const audioFiles = items.filter(f => f.type.startsWith('audio'));
  if (audioFiles.length) addLocalFiles(audioFiles);
});

// convert File objects to playable URLs and add to playlist
function addLocalFiles(files){
  const added = files.map(f => {
    const url = URL.createObjectURL(f);
    // try to parse name into title/artist
    let [title, artist] = [f.name.replace(/\.[^/.]+$/, ''), 'You'];
    if (title.includes('-')) {
      const parts = title.split('-').map(s => s.trim());
      if (parts.length >= 2) { artist = parts[0]; title = parts.slice(1).join('-'); }
    }
    return { title, artist, src: url, isLocal: true };
  });
  playlist = playlist.concat(added);
  renderPlaylist();
  // if no track loaded, load first
  if (!audio.src && playlist.length) {
    loadTrack(0);
  }
}

// initial render
renderPlaylist();
if (playlist.length) {
  loadTrack(0);
}

// OPTIONAL: If you want to display durations from remote files, you can fetch metadata by creating Audio objects and reading duration once loaded.
// For local files we rely on metadata when loaded into <audio>.
