  const initialEvents = [
    {
      id: 1,
      title: "Steel Valley Cluster",
      sport: "FastCAT",
      photographer: "Megan Johnson Photography LLC",
      date: "2026-07-31",
      city: "Columbus",
      state: "OH",
      lat: 39.9612,
      lng: -82.9988,
      status: "Gallery Live",
      galleryUrl: "https://meganjohnsonphotographyllc.pixieset.com/folder/4PHqMS5vZyPk/",
      description: "Full action coverage of all runs. Digital pre-orders and instant download packages available."
    },
    {
      id: 2,
      title: "SOTC Agility",
      sport: "Agility",
      photographer: "The Spotted Tongue Photography",
      date: "2026-10-05",
      city: "Pittsburgh",
      state: "PA",
      lat: 40.4406,
      lng: -79.9959,
      status: "Proofing",
      galleryUrl: "https://www.thespottedtongue.com/event-galleries-1/sotc-akc-agility-trial---oct?ct=3",
      description: "Coverage for Rings 1 & 2 across Saturday and Sunday runs."
    },
    {
      id: 3,
      title: "Albany Kennel Club",
      sport: "FastCAT",
      photographer: "Stellicopter Photography",
      date: "2026-09-12",
      city: "Buffalo",
      state: "NY",
      lat: 42.8864,
      lng: -78.8784,
      status: "Pre-Orders Open",
      galleryUrl: "https://stellicopterphotography.smugmug.com/Albany-Kennel-Club-FastCAT-5926-51026",
      description: "Pre-orders open for the entire event."
    },
    {
      id: 4,
      title: "Jack Frost Revenge",
      sport: "Weight Pull",
      photographer: "Megan Johnson Photography LLC",
      date: "2026-12-05",
      city: "Cleveland",
      state: "OH",
      lat: 41.4993,
      lng: -81.6944,
      status: "Gallery Live",
      galleryUrl: "https://meganjohnsonphotographyllc.pixieset.com/jackfrostrevenge/",
      description: "Complete coverage of all weight pull trials."
    },
    {
      id: 5,
      title: "Wine Country Circuit",
      sport: "Conformation",
      photographer: "Charlotte With Dogs",
      date: "2026-09-24",
      city: "Orlando",
      state: "FL",
      lat: 28.5383,
      lng: -81.3792,
      status: "Gallery Live",
      galleryUrl: "https://charlottewithdogs.pixieset.com/winecountrycircuitringsidecandids/",
      description: "Ringside candids only."
    }
  ];
  
  // ==========================================================================
  // Isolated Storage Helpers
  // ==========================================================================
  
  let currentUser = JSON.parse(localStorage.getItem('dsm_user')) || null;
  
  function getStorageKeys() {
    if (!currentUser) {
      return {
        eventsKey: 'dsm_public_events',
        savedKey: null
      };
    }
    if (currentUser.isDemo) {
      return {
        eventsKey: 'dsm_demo_events',
        savedKey: 'dsm_demo_saved'
      };
    }
    const safeEmail = currentUser.email.toLowerCase().replace(/[^a-z0-9]/g, '_');
    return {
      eventsKey: `dsm_events_${safeEmail}`,
      savedKey: `dsm_saved_${safeEmail}`
    };
  }
  
  function loadEventsForCurrentSession() {
    const { eventsKey } = getStorageKeys();
    const stored = localStorage.getItem(eventsKey);
    if (stored) {
      return JSON.parse(stored);
    }
    if (!currentUser || currentUser.isDemo) {
      return [...initialEvents];
    }
    return [];
  }
  
  function saveEventsForCurrentSession(events) {
    const { eventsKey } = getStorageKeys();
    localStorage.setItem(eventsKey, JSON.stringify(events));
  }
  
  function loadSavedIdsForCurrentSession() {
    const { savedKey } = getStorageKeys();
    if (!savedKey) return [];
    return JSON.parse(localStorage.getItem(savedKey)) || [];
  }
  
  function saveSavedIdsForCurrentSession(ids) {
    const { savedKey } = getStorageKeys();
    if (!savedKey) return;
    localStorage.setItem(savedKey, JSON.stringify(ids));
  }
  
  let eventsState = loadEventsForCurrentSession();
  let savedEventIds = loadSavedIdsForCurrentSession();
  let showSavedOnly = false;
  let map = null;
  let mapMarkers = [];
  
  /* ==========================================================================
     Authentication and Guest Login
     ========================================================================== */
  
  function updateAuthUI() {
    const loginNavLink = document.getElementById('login-nav-link');
    const logoutBtn = document.getElementById('logout-btn');
    const userGreeting = document.getElementById('user-greeting');
    const viewSavedBtn = document.getElementById('view-saved-btn');
    const savedCountEl = document.getElementById('saved-count');
  
    if (currentUser) {
      if (loginNavLink) loginNavLink.classList.add('hidden');
      if (logoutBtn) logoutBtn.classList.remove('hidden');
      if (userGreeting) {
        userGreeting.textContent = `Hi, ${currentUser.name} (${currentUser.role})`;
        userGreeting.classList.remove('hidden');
      }
      if (viewSavedBtn) viewSavedBtn.classList.remove('hidden');
    } else {
      if (loginNavLink) loginNavLink.classList.remove('hidden');
      if (logoutBtn) logoutBtn.classList.add('hidden');
      if (userGreeting) userGreeting.classList.add('hidden');
      if (viewSavedBtn) viewSavedBtn.classList.add('hidden');
    }
  
    if (savedCountEl) {
      savedCountEl.textContent = savedEventIds.length;
    }
  }
  
  function loginUser(userObj) {
    currentUser = userObj;
    localStorage.setItem('dsm_user', JSON.stringify(currentUser));
    window.location.href = 'index.html';
  }
  
  function logoutUser() {
    if (currentUser && currentUser.isDemo) {
      localStorage.removeItem('dsm_demo_events');
      localStorage.removeItem('dsm_demo_saved');
    }
  
    currentUser = null;
    localStorage.removeItem('dsm_user');
  
    eventsState = loadEventsForCurrentSession();
    savedEventIds = [];
    showSavedOnly = false;
  
    updateAuthUI();
    if (document.getElementById('events-grid')) {
      applyFilters();
    }
  }
  
  /* ==========================================================================
     Interactive Map from Leaflet
     ========================================================================== */
  
  function initMap() {
    const mapElement = document.getElementById('events-map');
    if (!mapElement || typeof L === 'undefined') return;
  
    map = L.map('events-map').setView([40.0, -82.0], 5);
  
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '© OpenStreetMap contributors'
    }).addTo(map);
  
    updateMapMarkers(eventsState);
  }
  
  function updateMapMarkers(eventsToMap) {
    if (!map) return;
  
    mapMarkers.forEach(marker => map.removeLayer(marker));
    mapMarkers = [];
  
    eventsToMap.forEach(evt => {
      if (evt.lat && evt.lng) {
        const marker = L.marker([evt.lat, evt.lng]).addTo(map);
        marker.bindPopup(`
          <strong>${evt.title}</strong><br>
          <em>${evt.sport} (${evt.city}, ${evt.state})</em><br>
          <button onclick="openDetailModal(${evt.id})" class="btn btn-sm btn-primary" style="margin-top:0.5rem;">View Gallery Info</button>
        `);
        mapMarkers.push(marker);
      }
    });
  }
  
  /* ==========================================================================
     Real-Time Filter Search
     ========================================================================== */
  
  function renderEvents(events) {
    const eventsGrid = document.getElementById('events-grid');
    const noResultsView = document.getElementById('no-results');
    const resultsCountEl = document.getElementById('results-count');
    if (!eventsGrid) return;
  
    eventsGrid.innerHTML = '';
  
    if (events.length === 0) {
      if (noResultsView) noResultsView.classList.remove('hidden');
      if (resultsCountEl) resultsCountEl.textContent = 'Showing 0 events';
      return;
    }
  
    if (noResultsView) noResultsView.classList.add('hidden');
    if (resultsCountEl) {
      resultsCountEl.textContent = `Showing ${events.length} event${events.length === 1 ? '' : 's'}`;
    }
  
    events.forEach(evt => {
      const card = document.createElement('article');
      card.className = 'event-card';
  
      const isSaved = savedEventIds.includes(evt.id);
  
      let statusClass = 'badge-live';
      if (evt.status === 'Pre-Orders Open') statusClass = 'badge-preorder';
      if (evt.status === 'Proofing') statusClass = 'badge-proofing';
  
      card.innerHTML = `
        <div class="card-header">
          <span class="badge ${statusClass}">${evt.status}</span>
          <span class="sport-tag">${evt.sport}</span>
        </div>
        <h3 class="card-title">${evt.title}</h3>
        <p class="card-meta"><strong>Photographer:</strong> ${evt.photographer}</p>
        <p class="card-meta"><strong>Location:</strong> ${evt.city}, ${evt.state}</p>
        <p class="card-meta"><strong>Date:</strong> ${evt.date}</p>
        
        <div class="card-actions">
          <button class="btn btn-secondary btn-sm view-details-btn" data-id="${evt.id}">View Details</button>
          <button class="btn btn-secondary btn-sm save-event-btn" data-id="${evt.id}" aria-label="Save this event">
            ${isSaved ? '★ Saved' : '☆ Save'}
          </button>
          <a href="${evt.galleryUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" aria-label="Open gallery for ${evt.title}">
            Visit Gallery &rarr;
          </a>
        </div>
      `;
  
      eventsGrid.appendChild(card);
    });
  
    document.querySelectorAll('.view-details-btn').forEach(btn => {
      btn.addEventListener('click', (e) => openDetailModal(parseInt(e.target.dataset.id, 10)));
    });
  
    document.querySelectorAll('.save-event-btn').forEach(btn => {
      btn.addEventListener('click', (e) => toggleSaveEvent(parseInt(e.target.dataset.id, 10)));
    });
  }
  
  function applyFilters() {
    const searchTextInput = document.getElementById('search-text');
    if (!searchTextInput) return;
  
    const query = searchTextInput.value.toLowerCase().trim();
    const selectedSport = document.getElementById('sport-filter').value;
    const selectedStatus = document.getElementById('status-filter').value;
    const selectedState = document.getElementById('state-filter').value;
  
    const filtered = eventsState.filter(evt => {
      const matchesKeyword = 
        evt.title.toLowerCase().includes(query) ||
        evt.photographer.toLowerCase().includes(query) ||
        evt.city.toLowerCase().includes(query);
  
      const matchesSport = selectedSport === 'all' || evt.sport === selectedSport;
      const matchesStatus = selectedStatus === 'all' || evt.status === selectedStatus;
      const matchesState = selectedState === 'all' || evt.state === selectedState;
      const matchesSaved = !showSavedOnly || savedEventIds.includes(evt.id);
  
      return matchesKeyword && matchesSport && matchesStatus && matchesState && matchesSaved;
    });
  
    renderEvents(filtered);
    updateMapMarkers(filtered);
  }
  
  function toggleSaveEvent(eventId) {
    if (!currentUser) {
      window.location.href = 'login.html';
      return;
    }
  
    if (savedEventIds.includes(eventId)) {
      savedEventIds = savedEventIds.filter(id => id !== eventId);
    } else {
      savedEventIds.push(eventId);
    }
  
    saveSavedIdsForCurrentSession(savedEventIds);
    updateAuthUI();
    applyFilters();
  }
  
  function openDetailModal(id) {
    const evt = eventsState.find(e => e.id === id);
    const eventModal = document.getElementById('event-modal');
    if (!evt || !eventModal) return;
  
    document.getElementById('modal-title').textContent = evt.title;
    document.getElementById('modal-sport').textContent = evt.sport;
    document.getElementById('modal-status').textContent = evt.status;
    document.getElementById('modal-photographer').textContent = evt.photographer;
    document.getElementById('modal-date').textContent = evt.date;
    document.getElementById('modal-location').textContent = `${evt.city}, ${evt.state}`;
    document.getElementById('modal-description').textContent = evt.description || 'No notes.';
    
    const galleryLink = document.getElementById('modal-gallery-link');
    galleryLink.href = evt.galleryUrl;
    
    const alertEventId = document.getElementById('alert-event-id');
    if (alertEventId) alertEventId.value = evt.id;
  
    eventModal.classList.remove('hidden');
  }
  
  
  document.addEventListener('DOMContentLoaded', () => {
    updateAuthUI();
    initMap();
    applyFilters();
  
    // Logout Listener
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) logoutBtn.addEventListener('click', logoutUser);
  
    // Guest Demo Logins
    const guestExhibitorBtn = document.getElementById('guest-exhibitor-btn');
    if (guestExhibitorBtn) {
      guestExhibitorBtn.addEventListener('click', () => {
        loginUser({
          name: 'Guest',
          email: 'guest.exhibitor@example.com',
          role: 'Exhibitor',
          isDemo: true
        });
      });
    }
  
    const guestPhotographerBtn = document.getElementById('guest-photographer-btn');
    if (guestPhotographerBtn) {
      guestPhotographerBtn.addEventListener('click', () => {
        loginUser({
          name: 'Guest (Photo)',
          email: 'guest.photo@example.com',
          role: 'Photographer',
          isDemo: true
        });
      });
    }
  
    // Standard Account Login
    const pageLoginForm = document.getElementById('page-login-form');
    if (pageLoginForm) {
      pageLoginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('page-login-email').value.trim();
        const roleSelect = document.getElementById('page-login-role').value;
        const roleLabel = roleSelect === 'photographer' ? 'Photographer' : 'Exhibitor';
        loginUser({
          name: email.split('@')[0],
          email: email,
          role: roleLabel,
          isDemo: false
        });
      });
    }
  
    // Filter & Search
    const searchTextInput = document.getElementById('search-text');
    if (searchTextInput) {
      searchTextInput.addEventListener('keyup', applyFilters);
      document.getElementById('sport-filter').addEventListener('change', applyFilters);
      document.getElementById('status-filter').addEventListener('change', applyFilters);
      document.getElementById('state-filter').addEventListener('change', applyFilters);
  
      document.getElementById('reset-filters-btn').addEventListener('click', () => {
        searchTextInput.value = '';
        document.getElementById('sport-filter').value = 'all';
        document.getElementById('status-filter').value = 'all';
        document.getElementById('state-filter').value = 'all';
        showSavedOnly = false;
        document.getElementById('toggle-view-btn').textContent = 'Filter: All Events';
        const viewSavedBtn = document.getElementById('view-saved-btn');
        if (viewSavedBtn) {
          viewSavedBtn.classList.remove('btn-primary');
          viewSavedBtn.classList.add('btn-secondary');
        }
        applyFilters();
      });
  
      const toggleViewBtn = document.getElementById('toggle-view-btn');
      const viewSavedBtn = document.getElementById('view-saved-btn');
  
      function toggleSavedFilter() {
        showSavedOnly = !showSavedOnly;
        if (toggleViewBtn) {
          toggleViewBtn.textContent = showSavedOnly ? 'Filter: Saved Events Only' : 'Filter: All Events';
        }
        if (viewSavedBtn) {
          viewSavedBtn.classList.toggle('btn-primary', showSavedOnly);
          viewSavedBtn.classList.toggle('btn-secondary', !showSavedOnly);
        }
        applyFilters();
      }
  
      if (toggleViewBtn) {
        toggleViewBtn.addEventListener('click', toggleSavedFilter);
      }
  
      if (viewSavedBtn) {
        viewSavedBtn.addEventListener('click', () => {
          toggleSavedFilter();
          const resultsSection = document.querySelector('.results-section');
          if (resultsSection) {
            resultsSection.scrollIntoView({ behavior: 'smooth' });
          }
        });
      }
    }
  
    const eventModal = document.getElementById('event-modal');
    const closeModalBtn = document.getElementById('close-modal');
    if (closeModalBtn) {
      closeModalBtn.addEventListener('click', () => eventModal.classList.add('hidden'));
    }
  
    const flodeskModal = document.getElementById('flodesk-modal');
    const alertSignupBtn = document.getElementById('alert-signup-btn');
    if (alertSignupBtn && flodeskModal) {
      alertSignupBtn.addEventListener('click', () => {
        eventModal.classList.add('hidden');
        flodeskModal.classList.remove('hidden');
      });
    }
  
    const closeFlodeskModalBtn = document.getElementById('close-flodesk-modal');
    if (closeFlodeskModalBtn) {
      closeFlodeskModalBtn.addEventListener('click', () => flodeskModal.classList.add('hidden'));
    }
  
    const flodeskSubscribeForm = document.getElementById('flodesk-subscribe-form');
    if (flodeskSubscribeForm) {
      flodeskSubscribeForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('subscriber-name').value;
        const email = document.getElementById('subscriber-email').value;
        const subscribeStatus = document.getElementById('subscribe-status');
  
        subscribeStatus.classList.remove('hidden', 'success');
        subscribeStatus.textContent = "Connecting to Flodesk API...";
  
        setTimeout(() => {
          subscribeStatus.classList.add('success');
          subscribeStatus.textContent = `Success! ${name} (${email}) subscribed for gallery release alerts.`;
          setTimeout(() => {
            flodeskModal.classList.add('hidden');
            flodeskSubscribeForm.reset();
            subscribeStatus.classList.add('hidden');
          }, 2000);
        }, 800);
      });
    }
  
    const submitModal = document.getElementById('submit-modal');
    const openSubmitBtn = document.getElementById('open-submit-btn');
    const closeSubmitModalBtn = document.getElementById('close-submit-modal');
    const submitForm = document.getElementById('submit-event-form');
  
    if (openSubmitBtn && submitModal) {
      openSubmitBtn.addEventListener('click', () => submitModal.classList.remove('hidden'));
    }
  
    if (closeSubmitModalBtn && submitModal) {
      closeSubmitModalBtn.addEventListener('click', () => submitModal.classList.add('hidden'));
    }
  
    if (submitForm) {
      submitForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const newEvent = {
          id: Date.now(),
          title: document.getElementById('form-title').value.trim(),
          sport: document.getElementById('form-sport').value,
          photographer: document.getElementById('form-photographer').value.trim(),
          date: document.getElementById('form-date').value,
          city: document.getElementById('form-city').value.trim(),
          state: document.getElementById('form-state').value,
          lat: parseFloat(document.getElementById('form-lat').value) || 40.0,
          lng: parseFloat(document.getElementById('form-lng').value) || -82.0,
          status: document.getElementById('form-status').value,
          galleryUrl: document.getElementById('form-url').value.trim(),
          description: document.getElementById('form-desc').value.trim()
        };
  
        eventsState.unshift(newEvent);
        saveEventsForCurrentSession(eventsState);
  
        submitModal.classList.add('hidden');
        submitForm.reset();
  
        if (document.getElementById('events-grid')) {
          applyFilters();
        } else {
          window.location.href = 'index.html';
        }
      });
    }
  });