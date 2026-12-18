document.addEventListener('DOMContentLoaded', () => {
    // Welcome Page Logic
    const welcomePage = document.getElementById('welcome-page');      // Login / Sign Up screen
    const welcomeScreen = document.getElementById('welcome-screen');  // Intro / welcome after auth
    const mainApp = document.getElementById('main-app');              // Prediction dashboard
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');
    const showSignupBtn = document.getElementById('showSignup');
    const showLoginBtn = document.getElementById('showLogin');
    const authTitle = document.getElementById('authTitle');
    const authSubtitle = document.getElementById('authSubtitle');
    const continueToAppBtn = document.getElementById('continueToAppBtn');

    // Auth view switching (Login <-> Sign Up)
    if (showSignupBtn && showLoginBtn && loginForm && signupForm && authTitle && authSubtitle) {
        showSignupBtn.addEventListener('click', () => {
            loginForm.classList.add('hidden');
            signupForm.classList.remove('hidden');
            authTitle.textContent = 'Sign Up';
            authSubtitle.textContent = 'Create a new account to continue.';
        });

        showLoginBtn.addEventListener('click', () => {
            signupForm.classList.add('hidden');
            loginForm.classList.remove('hidden');
            authTitle.textContent = 'Login';
            authSubtitle.textContent = 'Enter your details to sign in.';
        });
    }

    // --- Auth via Flask API + current user storage ---
    const API_BASE = 'http://127.0.0.1:8000';

    // Show backend connection status on auth screen
    (async () => {
        if (!authSubtitle) return;
        try {
            const res = await fetch(`${API_BASE}/health`, { method: 'GET' });
            if (res.ok) {
                authSubtitle.textContent = `${authSubtitle.textContent} (Backend Connected)`;
            } else {
                authSubtitle.textContent = `${authSubtitle.textContent} (Backend Error: ${res.status})`;
            }
        } catch {
            authSubtitle.textContent = `${authSubtitle.textContent} (Backend Not Connected)`;
        }
    })();

    function getStoredUser() {
        try {
            const raw = localStorage.getItem('crop_current_user');
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    }

    function storeUser(user) {
        try {
            // Store only safe fields (no password)
            localStorage.setItem('crop_current_user', JSON.stringify({
                _id: user._id,
                name: user.name,
                email: user.email
            }));
        } catch {
            // ignore storage errors
        }
    }

    // Login handler (MongoDB via Flask API)
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const email = document.getElementById('loginEmail').value.trim();
            const password = document.getElementById('loginPassword').value.trim();

            if (!email || !password) {
                alert('Please enter email and password.');
                return;
            }

            try {
                const res = await fetch(`${API_BASE}/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password })
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    console.error('Login failed:', res.status, data);
                    alert(data.error || `Login failed. Status: ${res.status}`);
                    return;
                }

                storeUser(data);
                alert('Login successful!');
                if (welcomePage) welcomePage.style.display = 'none';
                if (welcomeScreen) welcomeScreen.classList.remove('hidden');
            } catch (err) {
                console.error('Login API error:', err);
                alert('Backend connect nahi ho raha. Flask server (8000) ON hai kya?');
            }
        });
    }

    // Sign up handler (MongoDB via Flask API)
    if (signupForm) {
        signupForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const name = document.getElementById('signupName').value.trim();
            const email = document.getElementById('signupEmail').value.trim();
            const password = document.getElementById('signupPassword').value.trim();

            if (!name || !email || !password) {
                alert('Please fill all sign up fields.');
                return;
            }

            try {
                const res = await fetch(`${API_BASE}/signup`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, email, password })
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    console.error('Signup failed:', res.status, data);
                    alert(data.error || `Sign up failed. Status: ${res.status}`);
                    return;
                }

                storeUser(data);
                alert('Account created. You are now logged in.');
                if (welcomePage) welcomePage.style.display = 'none';
                if (welcomeScreen) welcomeScreen.classList.remove('hidden');
            } catch (err) {
                console.error('Signup API error:', err);
                alert('Backend connect nahi ho raha. Flask server (8000) ON hai kya?');
            }
        });
    }

    // Step 4: From welcome page to prediction dashboard
    if (continueToAppBtn) {
        continueToAppBtn.addEventListener('click', () => {
            if (welcomeScreen) welcomeScreen.classList.add('hidden');
            if (mainApp) mainApp.classList.remove('hidden');
            // Refresh greeting when entering the main dashboard
            updateGreeting();
        });
    }

    // Auto-fill login with last user if available (for convenience)
    const lastUser = getStoredUser();
    if (lastUser) {
        const loginEmailInput = document.getElementById('loginEmail');
        if (loginEmailInput) loginEmailInput.value = lastUser.email || '';
    }

    const form = document.getElementById('predictionForm');
    const resultSection = document.getElementById('resultSection');
    const yieldResult = document.getElementById('yieldResult');
    const yieldStatus = document.getElementById('yieldStatus');
    const yieldExplanation = document.getElementById('yieldExplanation');
    const optimizationList = document.getElementById('optimizationList');
    const optimizationForm = document.getElementById('optimizationForm');
    const recommendationResult = document.getElementById('recommendationResult');

    // Sidebar Navigation Functions
    window.showDashboard = function() {
        switchView('dashboard-view');
        updateNavActive('Dashboard');
    };

    window.showPredictionView = function() {
        switchView('prediction-view');
        updateNavActive('New Prediction');
    };

    window.showHistory = function() {
        switchView('history-view');
        updateNavActive('History');
        updateDashboard(); // Ensure full history list is populated
    };

    window.showOptimizationView = function() {
        switchView('optimization-view');
        updateNavActive('Optimization');
    };

    window.showCharts = function() {
        // Open dedicated charts view
        switchView('charts-view');
        updateNavActive('Charts');
        // Recalculate dashboard data so charts render when canvases exist
        updateDashboard();
    };

    window.showReports = function() {
        switchView('reports-view');
        updateNavActive('Reports');
        updateReports();
    };

    function updateReports() {
        const history = JSON.parse(localStorage.getItem('prediction_history') || '[]');
        const repAvgYield = document.getElementById('rep-avg-yield');
        const repMaxYield = document.getElementById('rep-max-yield');
        const repMaxCrop = document.getElementById('rep-max-crop');
        const repTotalPts = document.getElementById('rep-total-pts');
        const repPerformanceList = document.getElementById('rep-performance-list');
        const repRegionList = document.getElementById('rep-region-list');

        if (history.length === 0) {
            if (repAvgYield) repAvgYield.textContent = '--';
            if (repMaxYield) repMaxYield.textContent = '--';
            if (repMaxCrop) repMaxCrop.textContent = '--';
            if (repTotalPts) repTotalPts.textContent = '0';
            return;
        }

        // Summary Stats
        const totalYield = history.reduce((sum, p) => sum + p.yieldValue, 0);
        const avgYield = Math.round(totalYield / history.length);
        const maxPrediction = history.reduce((max, p) => p.yieldValue > max.yieldValue ? p : max, history[0]);

        if (repAvgYield) repAvgYield.textContent = avgYield.toLocaleString();
        if (repMaxYield) repMaxYield.textContent = maxPrediction.yieldValue.toLocaleString();
        if (repMaxCrop) repMaxCrop.textContent = `${maxPrediction.crop} (${maxPrediction.area})`;
        if (repTotalPts) repTotalPts.textContent = history.length;

        // Performance Analysis (By Crop)
        const cropStats = {};
        const regionStats = {};
        history.forEach(p => {
            if (!cropStats[p.crop]) cropStats[p.crop] = { total: 0, count: 0 };
            cropStats[p.crop].total += p.yieldValue;
            cropStats[p.crop].count++;

            if (!regionStats[p.area]) regionStats[p.area] = { total: 0, count: 0 };
            regionStats[p.area].total += p.yieldValue;
            regionStats[p.area].count++;
        });

        if (repPerformanceList) {
            repPerformanceList.innerHTML = Object.entries(cropStats)
                .sort((a, b) => (b[1].total / b[1].count) - (a[1].total / a[1].count))
                .map(([crop, stats]) => `
                    <div class="analysis-item">
                        <strong>${crop}</strong>
                        <span>Avg: ${Math.round(stats.total / stats.count).toLocaleString()} hg/ha</span>
                    </div>
                `).join('');
        }

        if (repRegionList) {
            repRegionList.innerHTML = Object.entries(regionStats)
                .sort((a, b) => (b[1].total / b[1].count) - (a[1].total / a[1].count))
                .slice(0, 5)
                .map(([region, stats]) => `
                    <div class="region-item">
                        <strong>${region}</strong>
                        <span>${Math.round(stats.total / stats.count).toLocaleString()} hg/ha</span>
                    </div>
                `).join('');
        }

        // Distribution Chart
        const distCtx = document.getElementById('rep-distribution-chart');
        if (distCtx) {
            if (window.repDistChart) window.repDistChart.destroy();
            window.repDistChart = new Chart(distCtx, {
                type: 'doughnut',
                data: {
                    labels: Object.keys(cropStats),
                    datasets: [{
                        data: Object.values(cropStats).map(s => s.count),
                        backgroundColor: ['#66bb6a', '#ffa726', '#ef5350', '#2196f3', '#9c27b0', '#76b041', '#ffc107', '#03a9f4', '#e91e63'],
                        borderWidth: 0
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'right', labels: { color: '#8a9e8b', font: { size: 10 } } }
                    }
                }
            });
        }
    }

    window.showSettings = function() {
        switchView('settings-view');
        updateNavActive('Settings');
        
        // Auto-fill support form with current user info
        const user = getStoredUser();
        if (user) {
            const supName = document.getElementById('sup-name');
            const supEmail = document.getElementById('sup-email');
            if (supName) supName.value = user.name || '';
            if (supEmail) supEmail.value = user.email || '';
        }
    };

    // Settings Handlers
    const supportForm = document.getElementById('contactSupportForm');
    if (supportForm) {
        supportForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = document.getElementById('sup-name').value;
            const email = document.getElementById('sup-email').value;
            const phone = document.getElementById('sup-phone').value;
            const message = document.getElementById('sup-message').value;

            // Simple validation feedback
            const btn = supportForm.querySelector('button');
            const originalText = btn.textContent;
            btn.textContent = "Sending...";
            btn.disabled = true;

            setTimeout(() => {
                alert(`Thank you, ${name}! Your message has been sent to our support team.\n\nWe will contact you at ${email} or ${phone} shortly.`);
                supportForm.reset();
                btn.textContent = originalText;
                btn.disabled = false;
                
                // Re-fill name/email after reset
                const user = getStoredUser();
                if (user) {
                    document.getElementById('sup-name').value = user.name || '';
                    document.getElementById('sup-email').value = user.email || '';
                }
            }, 1000);
        });
    }
    window.clearHistory = function() {
        if (confirm('Are you sure you want to delete all prediction history? This action cannot be undone.')) {
            localStorage.removeItem('prediction_history');
            updateDashboard();
            alert('History cleared successfully.');
        }
    };

    window.exportData = function() {
        const history = JSON.parse(localStorage.getItem('prediction_history') || '[]');
        if (history.length === 0) {
            alert('No data to export.');
            return;
        }

        const headers = ['Crop', 'Area', 'Year', 'Yield (hg/ha)', 'Status', 'Date'];
        const csvContent = [
            headers.join(','),
            ...history.map(p => [
                p.crop,
                p.area,
                p.year,
                p.yieldValue,
                p.status,
                new Date(p.timestamp).toLocaleDateString()
            ].join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.setAttribute('hidden', '');
        a.setAttribute('href', url);
        a.setAttribute('download', 'crop_prediction_history.csv');
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };

    const profileForm = document.getElementById('profileSettingsForm');
    if (profileForm) {
        profileForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = document.getElementById('set-name').value;
            const email = document.getElementById('set-email').value;
            
            // Update stored user
            const user = getStoredUser() || {};
            user.name = name;
            user.email = email;
            storeUser(user);
            
            // Update UI elements
            const userNameDisplay = document.querySelector('.user-name');
            const userEmailDisplay = document.querySelector('.user-email');
            const userAvatar = document.querySelector('.user-avatar');
            
            if (userNameDisplay) userNameDisplay.textContent = name;
            if (userEmailDisplay) userEmailDisplay.textContent = email;
            if (userAvatar) userAvatar.textContent = name.split(' ').map(n => n[0]).join('').toUpperCase();
            
            updateGreeting();
            alert('Profile updated successfully!');
        });
    }

    // Theme Toggle Logic
    const darkModeToggle = document.getElementById('darkModeToggle');
    if (darkModeToggle) {
        // Load initial state
        const isDarkMode = localStorage.getItem('dark_mode') !== 'false';
        darkModeToggle.checked = isDarkMode;
        if (!isDarkMode) document.body.classList.add('light-mode');

        darkModeToggle.addEventListener('change', () => {
            if (darkModeToggle.checked) {
                document.body.classList.remove('light-mode');
                localStorage.setItem('dark_mode', 'true');
            } else {
                document.body.classList.add('light-mode');
                localStorage.setItem('dark_mode', 'false');
            }
            // Update charts if they exist to match theme
            if (typeof updateCharts === 'function') {
                const history = JSON.parse(localStorage.getItem('prediction_history') || '[]');
                const cropStats = {}; // Recalculate if needed or pass stored
                updateCharts(history, cropStats);
            }
        });
    }

    window.logout = function() {
        if (confirm('Are you sure you want to logout?')) {
            const welcomePage = document.getElementById('welcome-page');
            const mainApp = document.getElementById('main-app');
            if (welcomePage) welcomePage.style.display = 'flex';
            if (mainApp) mainApp.classList.add('hidden');
        }
    };

    function switchView(viewId) {
        const views = document.querySelectorAll('.view-content');
        views.forEach(view => {
            view.classList.remove('active');
            view.classList.add('hidden');
            view.style.display = 'none';
        });
        const targetView = document.getElementById(viewId);
        if (targetView) {
            targetView.classList.remove('hidden');
            targetView.style.display = 'block';
            targetView.classList.add('active');
            // Scroll to top
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            console.error('View not found:', viewId);
        }
    }

    function updateNavActive(activeItem) {
        const navItems = document.querySelectorAll('.nav-item');
        navItems.forEach(item => item.classList.remove('active'));
        navItems.forEach(item => {
            const itemText = item.textContent.trim();
            // Handle different text matches
            if (itemText === activeItem || 
                (activeItem === 'Charts' && itemText.includes('Charts')) ||
                (activeItem === 'New Prediction' && itemText.includes('New Prediction')) ||
                (activeItem === 'History' && itemText.includes('History'))) {
                item.classList.add('active');
            }
        });
    }

    // Tab Switching Logic (only for Dashboard now, but keeping for future)
    const tabs = document.querySelectorAll('.tab');
    const tabContents = document.querySelectorAll('.tab-content');

    tabs.forEach((tab, index) => {
        tab.addEventListener('click', () => {
            // Remove active class from all tabs and contents
            tabs.forEach(t => t.classList.remove('active'));
            tabContents.forEach(c => c.classList.add('hidden'));
            tabContents.forEach(c => c.classList.remove('active'));

            // Add active class to clicked tab and corresponding content
            tab.classList.add('active');
            
            // Map index to specific view IDs
            const viewIds = ['dashboard-view', 'prediction-view', 'optimization-view'];
            const viewId = viewIds[index];
            const activeContent = document.getElementById(viewId);
            if (activeContent) {
                activeContent.classList.remove('hidden');
                activeContent.classList.add('active');
            }
        });
    });

    // Mock data for ideal conditions
    const cropStandards = {
        'Maize': { idealTemp: 24, idealRain: 600, baseYield: 40000 },
        'Potatoes': { idealTemp: 18, idealRain: 700, baseYield: 65000 },
        'Rice, paddy': { idealTemp: 28, idealRain: 1500, baseYield: 30000 },
        'Sorghum': { idealTemp: 26, idealRain: 500, baseYield: 15000 },
        'Soybeans': { idealTemp: 25, idealRain: 600, baseYield: 8000 },
        'Wheat': { idealTemp: 20, idealRain: 500, baseYield: 35000 },
        'Cassava': { idealTemp: 27, idealRain: 1200, baseYield: 100000 },
        'Sweet potatoes': { idealTemp: 24, idealRain: 900, baseYield: 90000 },
        'Yams': { idealTemp: 28, idealRain: 1300, baseYield: 85000 }
    };

    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            console.log("Form submitted");

            // Get values
            const area = document.getElementById('area').value;
            const crop = document.getElementById('crop').value;
            const rainfallInput = document.getElementById('rainfall').value;
            const pesticidesInput = document.getElementById('pesticides').value;
            const tempInput = document.getElementById('temperature').value;

            // Explicit Validation
            if (!area) {
                alert('Please select an Area (Country).');
                return;
            }
            if (!crop) {
                alert('Please select a Crop.');
                return;
            }
            if (!rainfallInput) {
                alert('Please enter Rainfall value.');
                return;
            }
            if (!pesticidesInput) {
                alert('Please enter Pesticides value.');
                return;
            }
            if (!tempInput) {
                alert('Please enter Temperature value.');
                return;
            }

            const rainfall = parseFloat(rainfallInput);
            const pesticides = parseFloat(pesticidesInput);
            const temp = parseFloat(tempInput);

            if (!cropStandards[crop]) {
                alert('Selected crop data not found.');
                return;
            }

            // Perform Prediction (API Call)
            // Backend ke CROP_STANDARDS me "Rice" hai, frontend me "Rice, paddy"
            let apiCrop = crop;
            if (apiCrop === 'Rice, paddy') apiCrop = 'Rice';

            const inputData = {
                area: area,
                crop: apiCrop,
                rainfall: rainfall,
                pesticides: pesticides,
                temperature: temp
            };

            // Loading state
            const btn = form.querySelector('button');
            const originalText = btn.textContent;
            btn.textContent = "Connecting to API...";
            btn.disabled = true;

            try {
                const response = await fetch('http://127.0.0.1:8000/predict', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(inputData)
                });

                const prediction = await response.json().catch(() => ({}));
                if (!response.ok || prediction.error) {
                    const msg = prediction.error || `Server error: ${response.status}`;
                    alert(msg);
                    return;
                }

                // `displayResults` already saves to history
                displayResults(prediction);
            } catch (error) {
                console.error("API error:", error);
                // Fallback to local logic if API is not running
                console.log("Using local fallback logic...");
                const prediction = predictYield(crop, rainfall, pesticides, temp);
                displayResults(prediction);
            } finally {
                btn.textContent = originalText;
                btn.disabled = false;
            }
        });
    } else {
        console.error("Prediction form not found!");
    }

    // Optimization Form Handler
    if (optimizationForm) {
        optimizationForm.addEventListener('submit', (e) => {
            e.preventDefault();
            console.log("Optimization form submitted");
            
            const area = document.getElementById('opt-area').value;
            const rainInput = document.getElementById('opt-rainfall').value;
            const tempInput = document.getElementById('opt-temp').value;

            if (!area || !rainInput || !tempInput) {
                alert("Please fill all fields for recommendations.");
                return;
            }

            const rain = parseFloat(rainInput);
            const temp = parseFloat(tempInput);

            // Visual feedback: Show loading
            const btn = optimizationForm.querySelector('button');
            const originalBtnText = btn.textContent;
            btn.textContent = "Analyzing climate data...";
            btn.disabled = true;

            setTimeout(() => {
                // Get recommendations based on climate
                const crops = getDetailedRecommendations(rain, temp);
                
                if (!crops || crops.length === 0) {
                    alert("No recommendations found for these conditions.");
                    btn.textContent = originalBtnText;
                    btn.disabled = false;
                    return;
                }

                const best = crops[0];

                // Update UI elements - Ensure elements exist before updating
                const recommendedCropName = document.getElementById('recommendedCropName');
                const matchPercentage = document.getElementById('matchPercentage');
                const waterStrategy = document.getElementById('waterStrategy');
                const tempStrategy = document.getElementById('tempStrategy');
                const soilStrategy = document.getElementById('soilStrategy');
                const pestStrategy = document.getElementById('pestStrategy');
                const altCropsList = document.getElementById('alternativeCropsList');
                const recommendationResult = document.getElementById('recommendationResult');

                if (recommendedCropName) recommendedCropName.textContent = best.name;
                if (matchPercentage) matchPercentage.textContent = `${best.match}% Match with your climate`;
                
                if (waterStrategy) waterStrategy.textContent = getWaterStrategy(rain, best.idealRain);
                if (tempStrategy) tempStrategy.textContent = getTempStrategy(temp, best.idealTemp);
                if (soilStrategy) soilStrategy.textContent = `Best for ${best.name}: ${getSoilTip(best.name)}`;
                if (pestStrategy) pestStrategy.textContent = `Warning: ${getPestTip(best.name)}`;

                // Alternative Crops
                if (altCropsList) {
                    altCropsList.innerHTML = crops.slice(1, 5).map(c => `
                        <div class="alt-crop-item">
                            <strong>${c.name}</strong>
                            <span>${c.match}% Match</span>
                        </div>
                    `).join('');
                }

                // Show results
                if (recommendationResult) {
                    recommendationResult.classList.remove('hidden');
                    recommendationResult.style.display = 'block';
                    
                    // Force a layout recalculation and scroll
                    setTimeout(() => {
                        recommendationResult.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 50);
                }

                // Save optimization run to backend (MongoDB)
                try {
                    fetch('http://127.0.0.1:8000/optimization', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            area: area,
                            rainfall: rain,
                            temperature: temp,
                            bestCrop: best.name
                        })
                    }).catch(err => {
                        console.warn('Failed to save optimization:', err);
                    });
                } catch (err) {
                    console.warn('Optimization save error:', err);
                }

                // Restore button
                btn.textContent = originalBtnText;
                btn.disabled = false;
            }, 800);
        });
    }

    function getDetailedRecommendations(rain, temp) {
        if (!cropStandards) return [];
        let results = [];
        for (const [crop, data] of Object.entries(cropStandards)) {
            const tempDiff = Math.abs(data.idealTemp - temp);
            const rainDiff = Math.abs(data.idealRain - rain);
            
            // Match calculation: Higher diff = Lower match
            const tempMatch = Math.max(0, 100 - (tempDiff * 4));
            const rainMatch = Math.max(0, 100 - (rainDiff / 15));
            const totalMatch = Math.round((tempMatch * 0.4) + (rainMatch * 0.6));

            results.push({
                name: crop,
                match: totalMatch,
                idealTemp: data.idealTemp,
                idealRain: data.idealRain
            });
        }
        return results.sort((a, b) => b.match - a.match);
    }

    function getWaterStrategy(current, ideal) {
        const diff = current - ideal;
        if (Math.abs(diff) < 150) return "Rainfall is optimal. Focus on maintaining current soil moisture level.";
        if (diff < 0) return `Low rainfall (-${Math.abs(diff)}mm). Use drip irrigation or mulching to conserve water.`;
        return `High rainfall (+${diff}mm). Ensure proper drainage and avoid waterlogging.`;
    }

    function getTempStrategy(current, ideal) {
        const diff = current - ideal;
        if (Math.abs(diff) < 2) return "Temperature is ideal for this crop's metabolic processes.";
        if (diff < 0) return "Cooler than ideal. Use greenhouses or floating row covers for warmth.";
        return "Warmer than ideal. Use shade nets and increase morning irrigation.";
    }

    function getSoilTip(crop) {
        const tips = {
            'Maize': 'Requires fertile loamy soil with high nitrogen content.',
            'Potatoes': 'Needs well-drained soil with plenty of organic matter.',
            'Rice, paddy': 'Best in heavy clay soils that can retain water.',
            'Wheat': 'Thrives in well-drained loamy or clay-loam soils.',
            'Soybeans': 'Needs soil with good phosphorus and potassium levels.',
            'Sorghum': 'Can adapt to various soils but prefers sandy loams.',
            'Cassava': 'Grows best in deep, friable soils with low salinity.',
            'Sweet potatoes': 'Prefers sandy loam soil with good drainage.',
            'Yams': 'Requires deep, well-drained, fertile soil.'
        };
        return tips[crop] || 'General fertile soil with balanced NPK fertilizer.';
    }

    function getPestTip(crop) {
        const tips = {
            'Maize': 'Stem borers and fall armyworms are major threats.',
            'Potatoes': 'Blight and potato beetles require regular monitoring.',
            'Rice, paddy': 'Planthoppers and blast disease are common.',
            'Wheat': 'Rust and aphids should be checked frequently.',
            'Soybeans': 'Stink bugs and pod borers can affect yields.',
            'Sorghum': 'Shoot fly and midge are common pests.',
            'Cassava': 'Mealybugs and green mites can damage leaves.',
            'Sweet potatoes': 'Weevils are the most significant pest.',
            'Yams': 'Nematodes and scale insects should be managed.'
        };
        return tips[crop] || 'Inspect regularly for aphids and local soil-borne pests.';
    }
    
    function predictYield(crop, rain, pest, temp) {
        const standard = cropStandards[crop];
        let yieldVal = standard.baseYield;
        let tips = [];

        // 1. Rainfall Impact
        const rainDiff = Math.abs(rain - standard.idealRain);
        const rainDeviation = rainDiff / standard.idealRain;

        if (rainDeviation > 0.5) {
            yieldVal *= 0.6;
            if (rain < standard.idealRain) {
                tips.push(`Rainfall is significantly low for ${crop}. Consider installing an efficient irrigation system.`);
            } else {
                tips.push(`Rainfall is very high. Ensure proper drainage to prevent waterlogging.`);
            }
        } else if (rainDeviation > 0.2) {
            yieldVal *= 0.85;
            if (rain < standard.idealRain) {
                tips.push(`Moisture levels are slightly low. Monitor soil moisture regularly.`);
            }
        }

        // 2. Temperature Impact
        const tempDiff = Math.abs(temp - standard.idealTemp);
        if (tempDiff > 10) {
            yieldVal *= 0.5;
            tips.push(`Temperature is extreme for ${crop}. Consider shifting planting season or using shade nets/greenhouses.`);
        } else if (tempDiff > 5) {
            yieldVal *= 0.8;
            tips.push(`Temperature is slightly off from ideal (${standard.idealTemp}°C). Select heat/cold resistant varieties if possible.`);
        }

        // 3. Pesticide Impact
        if (pest < 10) {
            yieldVal *= 0.9;
            tips.push(`Pesticide use is very low. Ensure integrated pest management is in place to prevent crop loss.`);
        } else if (pest > 200) {
            tips.push(`High pesticide usage detected. Consider biological pest control methods to reduce costs and environmental impact.`);
        }

        // Randomness
        const randomFactor = 0.9 + Math.random() * 0.2;
        yieldVal = Math.floor(yieldVal * randomFactor);

        // Status (Low / Medium / High style)
        let status = 'High Yield';
        if (yieldVal < standard.baseYield * 0.5) status = 'Low Yield';
        else if (yieldVal < standard.baseYield * 0.85) status = 'Medium Yield';
        else if (yieldVal > standard.baseYield * 1.1) status = 'Exceptional Yield';

        // Short explanation based on how close conditions are to ideal
        const rainCondition =
            rainDeviation <= 0.15
                ? 'close to the ideal level'
                : rain < standard.idealRain
                    ? 'lower than the ideal level'
                    : 'higher than the ideal level';

        const tempCondition =
            tempDiff <= 2
                ? 'close to the ideal'
                : temp < standard.idealTemp
                    ? 'lower than the ideal'
                    : 'higher than the ideal';

        const explanation = `Temperature is ${tempCondition} for ${crop} and rainfall is ${rainCondition}, so the expected yield is ${status.toLowerCase()}.`;

        if (tips.length === 0) {
            tips.push('Conditions look great! Continue with current best practices.');
            tips.push('Regular soil testing is recommended to maintain nutrient balance.');
        }

        return {
            yieldValue: yieldVal,
            status: status,
            tips: tips,
            explanation: explanation
        };
    }

    function savePredictionToHistory(crop, area, yieldValue, status, year, temp, rainfall) {
        try {
            let history = JSON.parse(localStorage.getItem('prediction_history') || '[]');
            history.unshift({
                crop,
                area,
                yieldValue,
                status,
                temperature: typeof temp === 'number' ? temp : null,
                rainfall: typeof rainfall === 'number' ? rainfall : null,
                year: year || new Date().getFullYear(),
                timestamp: new Date().toISOString()
            });
            // Keep only last 20 predictions
            if (history.length > 20) history = history.slice(0, 20);
            localStorage.setItem('prediction_history', JSON.stringify(history));
            updateDashboard();
        } catch (e) {
            console.error('Failed to save prediction history:', e);
        }
    }

    let yieldTrendChart = null;
    let cropComparisonChart = null;

    function updateCharts(history, cropStats) {
        if (!history || history.length === 0) {
            return;
        }

        // Sort history by time once, use for both charts
        const sortedHistory = [...history].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        const trendLabels = sortedHistory.map((p, index) => `Prediction ${index + 1}`);
        const trendYields = sortedHistory.map(p => p.yieldValue);

        // Yield Trend Chart (Line Chart)
        const trendCtx = document.getElementById('yieldTrendChart');
        if (trendCtx) {
            if (yieldTrendChart) {
                yieldTrendChart.destroy();
            }

            yieldTrendChart = new Chart(trendCtx, {
                type: 'line',
                data: {
                    labels: trendLabels,
                    datasets: [{
                        label: 'Yield (hg/ha)',
                        data: trendYields,
                        borderColor: '#76b041',
                        backgroundColor: 'rgba(118, 176, 65, 0.1)',
                        borderWidth: 2,
                        fill: true,
                        tension: 0.4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    plugins: {
                        legend: {
                            display: true,
                            labels: {
                                color: '#e8f5e9'
                            }
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: false,
                            ticks: {
                                color: '#8a9e8b'
                            },
                            grid: {
                                color: '#2c382d'
                            }
                        },
                        x: {
                            ticks: {
                                color: '#8a9e8b'
                            },
                            grid: {
                                color: '#2c382d'
                            }
                        }
                    }
                }
            });
        }

        // Crop Comparison Chart (Bar Chart) – one bar per prediction, with crop name
        const comparisonCtx = document.getElementById('cropComparisonChart');
        if (comparisonCtx) {
            if (cropComparisonChart) {
                cropComparisonChart.destroy();
            }

            const compLabels = sortedHistory.map((p, index) => `P${index + 1} - ${p.crop}`);
            const compYields = sortedHistory.map(p => p.yieldValue);

            cropComparisonChart = new Chart(comparisonCtx, {
                type: 'bar',
                data: {
                    labels: compLabels,
                    datasets: [{
                        label: 'Yield (hg/ha)',
                        data: compYields,
                        backgroundColor: '#76b041',
                        borderColor: '#5d8e32',
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    plugins: {
                        legend: {
                            display: true,
                            labels: {
                                color: '#e8f5e9'
                            }
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: {
                                color: '#8a9e8b'
                            },
                            grid: {
                                color: '#2c382d'
                            }
                        },
                        x: {
                            ticks: {
                                color: '#8a9e8b',
                                maxRotation: 45,
                                minRotation: 45
                            },
                            grid: {
                                color: '#2c382d'
                            }
                        }
                    }
                }
            });
        }
    }

    function displayResults(data) {
        if (!yieldResult || !yieldStatus || !yieldExplanation || !optimizationList || !resultSection) {
            console.error("Result elements not found!");
            return;
        }

        yieldResult.textContent = `${data.yieldValue.toLocaleString()} hg/ha`;
        yieldStatus.textContent = data.status;
        yieldExplanation.textContent = data.explanation;
        
        if (data.status === 'Low Yield') yieldStatus.style.color = '#ef5350';
        else if (data.status === 'Medium Yield') yieldStatus.style.color = '#ffa726';
        else yieldStatus.style.color = '#66bb6a';

        optimizationList.innerHTML = '';
        data.tips.forEach(tip => {
            const li = document.createElement('li');
            li.textContent = tip;
            optimizationList.appendChild(li);
        });

        // Update dashboard weather widget based on latest prediction inputs
        const area = document.getElementById('area').value;
        const tempInput = document.getElementById('temperature').value;
        const rainfallInput = document.getElementById('rainfall').value;

        const weatherTempEl = document.querySelector('.weather-widget .temp');
        const weatherCondEl = document.querySelector('.weather-widget .condition');
        const weatherLocEl = document.querySelector('.weather-widget .location');

        if (weatherTempEl && tempInput) {
            const t = parseFloat(tempInput);
            weatherTempEl.textContent = `${t.toFixed(1)}°C`;
        }

        if (weatherCondEl && rainfallInput) {
            const r = parseFloat(rainfallInput);
            let cond = 'Clear';
            if (r > 1500) cond = 'Heavy Rain';
            else if (r > 900) cond = 'Rainy';
            else if (r > 400) cond = 'Partly Cloudy';
            weatherCondEl.textContent = cond;
        }

        if (weatherLocEl && area) {
            weatherLocEl.innerHTML = `<i class="fas fa-map-marker-alt"></i> ${area}`;
        }

        resultSection.classList.remove('hidden');
        resultSection.scrollIntoView({ behavior: 'smooth' });

        // Save to history (also store temp & rainfall for dashboard/weather)
        const crop = document.getElementById('crop').value;
        const year = document.getElementById('year').value || new Date().getFullYear();
        const tempVal = tempInput ? parseFloat(tempInput) : null;
        const rainVal = rainfallInput ? parseFloat(rainfallInput) : null;
        savePredictionToHistory(crop, area, data.yieldValue, data.status, year, tempVal, rainVal);
    }

    // Update dashboard on page load
    updateGreeting();
    updateDashboard();

    function updateGreeting() {
        const greetingText = document.getElementById('greetingText');
        if (!greetingText) return;

        const hour = new Date().getHours();
        let greeting = 'Good Morning';
        if (hour >= 5 && hour < 12) {
            greeting = 'Good Morning';
        } else if (hour >= 12 && hour < 17) {
            greeting = 'Good Afternoon';
        } else {
            greeting = 'Good Evening';
        }

        // Try to get user name from localStorage
        const user = getStoredUser();
        const name = user ? user.name.split(' ')[0] : 'Farmer';
        greetingText.textContent = `${greeting}, ${name}!`;
    }

    let miniYieldChart = null;
    function initMiniChart(history) {
        const miniCtx = document.getElementById('miniYieldChart');
        if (!miniCtx) return;

        if (miniYieldChart) miniYieldChart.destroy();

        if (history.length === 0) {
            // Placeholder data if no history
            miniYieldChart = new Chart(miniCtx, {
                type: 'doughnut',
                data: {
                    labels: ['No Data'],
                    datasets: [{
                        data: [1],
                        backgroundColor: ['#2c382d'],
                        borderWidth: 0
                    }]
                },
                options: {
                    cutout: '80%',
                    plugins: { legend: { display: false }, tooltip: { enabled: false } }
                }
            });
            return;
        }

        // Group by status
        const statusCounts = { 'High Yield': 0, 'Medium Yield': 0, 'Low Yield': 0, 'Exceptional Yield': 0 };
        history.forEach(p => {
            if (statusCounts[p.status] !== undefined) statusCounts[p.status]++;
        });

        miniYieldChart = new Chart(miniCtx, {
            type: 'doughnut',
            data: {
                labels: Object.keys(statusCounts),
                datasets: [{
                    data: Object.values(statusCounts),
                    backgroundColor: ['#66bb6a', '#ffa726', '#ef5350', '#4caf50'],
                    hoverOffset: 4,
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '70%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { color: '#8a9e8b', padding: 20, usePointStyle: true, font: { size: 11 } }
                    }
                }
            }
        });
    }

    function updateDashboard() {
        try {
            const history = JSON.parse(localStorage.getItem('prediction_history') || '[]');
            const totalPredictions = document.getElementById('totalPredictions');
            const bestCrop = document.getElementById('bestCrop');
            const recentPredictions = document.getElementById('recentPredictions');
            const fullHistoryList = document.getElementById('fullHistoryList');
            const avgTempStat = document.getElementById('avgTempStat');
            const avgRainStat = document.getElementById('avgRainStat');

            if (totalPredictions) totalPredictions.textContent = history.length;

            if (history.length === 0) {
                if (bestCrop) bestCrop.textContent = '--';
                if (avgTempStat) avgTempStat.textContent = '--';
                if (avgRainStat) avgRainStat.textContent = '--';
                if (recentPredictions) {
                    recentPredictions.innerHTML = '<p class="no-data">No predictions yet. Start predicting to see your history here.</p>';
                }
                if (fullHistoryList) {
                    fullHistoryList.innerHTML = '<p class="no-data">No history yet.</p>';
                }
                updateCharts([], {});
                initMiniChart([]);
                return;
            }

            // Calculate best crop
            const cropStats = {};
            let totalTemp = 0;
            let totalRain = 0;

            history.forEach(p => {
                if (!cropStats[p.crop]) cropStats[p.crop] = { total: 0, count: 0 };
                cropStats[p.crop].total += p.yieldValue;
                cropStats[p.crop].count++;
                
                // Use stored temperature/rainfall if available; otherwise fall back to mock values
                if (typeof p.temperature === 'number') {
                    totalTemp += p.temperature;
                } else {
                    totalTemp += 22 + Math.random() * 8;
                }
                if (typeof p.rainfall === 'number') {
                    totalRain += p.rainfall;
                } else {
                    totalRain += 400 + Math.random() * 1200;
                }
            });

            let bestCropName = '--';
            let bestAvg = 0;
            for (const [crop, stats] of Object.entries(cropStats)) {
                const avg = stats.total / stats.count;
                if (avg > bestAvg) {
                    bestAvg = avg;
                    bestCropName = crop;
                }
            }
            if (bestCrop) bestCrop.textContent = bestCropName;
            
            if (avgTempStat) avgTempStat.textContent = (totalTemp / history.length).toFixed(1) + '°C';
            if (avgRainStat) avgRainStat.textContent = Math.round(totalRain / history.length) + 'mm';

            // Update dashboard weather widget from most recent prediction (history[0])
            const latest = history[0];
            const weatherTempEl = document.querySelector('.weather-widget .temp');
            const weatherCondEl = document.querySelector('.weather-widget .condition');
            const weatherLocEl = document.querySelector('.weather-widget .location');

            if (latest) {
                if (weatherTempEl && typeof latest.temperature === 'number') {
                    weatherTempEl.textContent = `${latest.temperature.toFixed(1)}°C`;
                }
                if (weatherCondEl && typeof latest.rainfall === 'number') {
                    const r = latest.rainfall;
                    let cond = 'Clear';
                    if (r > 1500) cond = 'Heavy Rain';
                    else if (r > 900) cond = 'Rainy';
                    else if (r > 400) cond = 'Partly Cloudy';
                    weatherCondEl.textContent = cond;
                }
                if (weatherLocEl && latest.area) {
                    weatherLocEl.innerHTML = `<i class="fas fa-map-marker-alt"></i> ${latest.area}`;
                }
            }

            // Recent predictions list (Dashboard summary)
            if (recentPredictions) {
                recentPredictions.innerHTML = history.slice(0, 5).map(p => {
                    const statusClass = p.status.toLowerCase().replace(' ', '-');
                    return `
                        <div class="prediction-item">
                            <div class="prediction-info">
                                <strong>${p.crop}</strong>
                                <div class="prediction-details">${p.area} • ${p.year}</div>
                            </div>
                            <div class="prediction-result" style="text-align: right;">
                                <span class="yield-value" style="font-size: 1.1rem;">${p.yieldValue.toLocaleString()}</span>
                                <span class="yield-status status-${statusClass}" style="font-size: 0.75rem;">${p.status}</span>
                            </div>
                        </div>
                    `;
                }).join('');
            }

            // Full history list (Dedicated view)
            if (fullHistoryList) {
                fullHistoryList.innerHTML = history.map(p => {
                    const statusClass = p.status.toLowerCase().replace(' ', '-');
                    const dateStr = new Date(p.timestamp).toLocaleDateString();
                    return `
                        <div class="prediction-item">
                            <div class="prediction-info">
                                <strong>${p.crop} - ${p.area} (${p.year})</strong>
                                <div class="prediction-details">Predicted on ${dateStr}</div>
                            </div>
                            <div class="prediction-result" style="text-align: right;">
                                <span class="yield-value" style="font-size: 1.2rem;">${p.yieldValue.toLocaleString()} hg/ha</span>
                                <span class="yield-status status-${statusClass}">${p.status}</span>
                            </div>
                        </div>
                    `;
                }).join('');
            }

            updateCharts(history, cropStats);
            initMiniChart(history);
        } catch (e) {
            console.error('Failed to update dashboard:', e);
        }
    }
});
