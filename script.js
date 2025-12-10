console.log("--> Scriptul v8.0 (OFFICIAL REAL URLs) a pornit...");

// --- 1. CONFIGURARE ---
const CLIENT_ID = 'b3a8f97d731145a980900e354a18d5e5'; // <--- PUNE ID-UL TĂU AICI
const REDIRECT_URI = 'http://127.0.0.1:5500/index.html'; 

// !!! ADRESELE OFICIALE SPOTIFY (Acum sunt corecte) !!!
const AUTH_ENDPOINT = 'https://accounts.spotify.com/authorize';
const API_BASE_URL = 'https://api.spotify.com/v1';

const SCOPES = 'user-read-private user-read-email user-top-read';

// --- 2. ELEMENTE DOM ---
const loginBtn = document.getElementById('login-btn');
const logoutBtn = document.getElementById('logout-btn');
const appSection = document.getElementById('app-section');
const searchInput = document.getElementById('search-input');

// --- 3. LOGICA LOGIN / LOGOUT ---

// Butonul de Login (pe login.html)
if (loginBtn) {
    loginBtn.addEventListener('click', () => {
        // Construim link-ul oficial
        const url = `${AUTH_ENDPOINT}?client_id=${CLIENT_ID}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&scope=${encodeURIComponent(SCOPES)}&response_type=token&show_dialog=true`;
        console.log("Navighez spre Spotify (Oficial):", url);
        window.location.href = url;
    });
}

// Butonul de Logout (pe index.html)
if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('spotify_token');
        window.location.href = 'login.html';
    });
}

// Funcție extragere token
const getTokenFromUrl = () => {
    return window.location.hash
        .substring(1)
        .split('&')
        .reduce((initial, item) => {
            if (item) {
                let parts = item.split('=');
                initial[parts[0]] = decodeURIComponent(parts[1]);
            }
            return initial;
        }, {});
}

// --- 4. LOGICA DE PORNIRE (Load) ---
window.addEventListener('load', async () => {
    // Verificăm erorile din URL (cum ar fi cea din screenshot-ul tau)
    if (window.location.hash.includes('error=')) {
        console.error("Eroare de la Spotify detectată în URL!");
        alert("Eroare de configurare Spotify! Asigură-te că Redirect URI din cod este identic cu cel din Spotify Dashboard.");
        window.location.hash = "";
        return;
    }

    const hash = getTokenFromUrl();
    const urlToken = hash.access_token;
    const storedToken = localStorage.getItem('spotify_token');

    // Curățăm URL-ul
    window.location.hash = "";

    // 1. Dacă avem token nou din URL, îl salvăm
    if (urlToken) {
        console.log("Token nou primit! Il salvez.");
        localStorage.setItem('spotify_token', urlToken);
        
        // Dacă suntem pe login.html, mergem la index
        if (window.location.pathname.includes('login.html')) {
            window.location.href = 'index.html';
        } else {
            showApp(urlToken);
        }
    } 
    // 2. Dacă avem token vechi în memorie
    else if (storedToken) {
        if (window.location.pathname.includes('login.html')) {
            window.location.href = 'index.html';
        } else {
            showApp(storedToken);
        }
    } 
    // 3. Nu avem token deloc
    else {
        // Dacă suntem pe index.html și nu avem token, mergem la login
        if (!window.location.pathname.includes('login.html')) {
            window.location.href = 'login.html';
        }
    }
});

// --- 5. APLICATIA PROPRIU-ZISA ---
async function showApp(token) {
    if(appSection) appSection.style.display = 'block';
    
    // Incarcam datele
    await fetchProfile(token);
    await fetchTopTracks(token);
    await fetchTopArtists(token);
    await fetchTopAlbums(token);
}

// API FETCH (Cu adresa reală https://api.spotify.com/v1)
async function fetchSpotifyApi(endpoint, token) {
    try {
        const result = await fetch(`${API_BASE_URL}/${endpoint}`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        if (result.status === 401) {
            console.warn("Token expirat. Logout.");
            localStorage.removeItem('spotify_token');
            window.location.href = 'login.html';
            return null;
        }

        return await result.json();
    } catch (error) {
        console.error("Eroare API:", error);
    }
}

// --- SECTIUNI ---
async function fetchProfile(token) {
    const data = await fetchSpotifyApi('me', token);
    if (data && !data.error) {
        const img = data.images?.[0]?.url || 'https://via.placeholder.com/50';
        const profileEl = document.getElementById('user-profile');
        if(profileEl) {
            profileEl.innerHTML = `
            <div class="profile-card">
                <img src="${img}" class="profile-img">
                <div>
                    <h3>${data.display_name}</h3>
                    <p style="font-size:0.8rem">${data.email}</p>
                </div>
            </div>`;
        }
    }
}

async function fetchTopTracks(token) {
    const data = await fetchSpotifyApi('me/top/tracks?limit=5', token);
    if (data && data.items) renderGrid(data.items, 'top-tracks');
}

async function fetchTopArtists(token) {
    const data = await fetchSpotifyApi('me/top/artists?limit=5', token);
    if (data && data.items) renderGrid(data.items, 'top-artists');
}

async function fetchTopAlbums(token) {
    // Hack: luam tracks si extragem albumele
    const data = await fetchSpotifyApi('me/top/tracks?limit=30', token);
    if (data && data.items) {
        const uniqueAlbums = [];
        const seen = new Set();
        data.items.forEach(item => {
            if (!seen.has(item.album.id)) {
                seen.add(item.album.id);
                uniqueAlbums.push(item.album);
            }
        });
        renderGrid(uniqueAlbums.slice(0, 5), 'top-albums');
    }
}

// Search
let timeout = null;
if (searchInput) {
    searchInput.addEventListener('input', (e) => {
        clearTimeout(timeout);
        const query = e.target.value;
        const token = localStorage.getItem('spotify_token');
        if (query.length > 0) {
            timeout = setTimeout(async () => {
                const data = await fetchSpotifyApi(`search?q=${encodeURIComponent(query)}&type=track,artist,album&limit=5`, token);
                if (data) {
                    let results = [];
                    if (data.tracks) results = results.concat(data.tracks.items);
                    if (data.artists) results = results.concat(data.artists.items);
                    renderGrid(results.slice(0, 10), 'search-results');
                }
            }, 500);
        } else {
            const r = document.getElementById('search-results');
            if(r) r.innerHTML = '';
        }
    });
}

function renderGrid(items, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';

    items.forEach(item => {
        let title = item.name;
        let subtitle = item.type;
        let imgUrl = 'https://via.placeholder.com/150';

        if (item.type === 'artist' && item.images.length > 0) imgUrl = item.images[0].url;
        else if (item.type === 'album' && item.images.length > 0) imgUrl = item.images[0].url;
        else if (item.type === 'track' && item.album.images.length > 0) {
            imgUrl = item.album.images[0].url;
            subtitle = 'Piesă';
        }

        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `<img src="${imgUrl}"><h3>${title}</h3><p>${subtitle}</p>`;
        container.appendChild(card);
    });
}