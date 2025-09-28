document.addEventListener('DOMContentLoaded', () => {
    // --- Element Connections ---
    const canvas = document.getElementById('ftirChart');
    const statusText = document.getElementById('statusText');
    const backgroundScanBtn = document.getElementById('backgroundScanBtn');
    const sampleScanBtn = document.getElementById('sampleScanBtn');
    const sampleSelect = document.getElementById('sampleSelect');
    const analysisSection = document.getElementById('analysis-section');
    const standardSelect = document.getElementById('standardSelect');
    const overlayBtn = document.getElementById('overlayBtn');
    const tutorialBtn = document.getElementById('tutorialBtn');
    const matchResultContainer = document.getElementById('match-result-container');

    let ftirChart = null;
    let currentSampleId = null; // Variable to store the ID of the currently run sample

    // --- Scientific Data Library for Spectra ---
    const spectralData = {
        paracetamol: {
            id: 'paracetamol',
            name: 'Paracetamol',
            peaks: [
                [3320, 50, 80], [3160, 40, 50], [1650, 10, 8], [1560, 20, 15],
                [1505, 25, 10], [1260, 35, 20], [837, 45, 10]
            ]
        },
        ipa: { // Isopropyl Alcohol
            id: 'ipa',
            name: 'Isopropyl Alcohol',
            peaks: [
                [3350, 15, 150], [2970, 10, 20], [1380, 50, 10], [1130, 40, 30], [950, 60, 15]
            ]
        }
    };

    // --- Chart.js Setup and Drawing Functions ---
    function initializeChart() {
        if (ftirChart) { ftirChart.destroy(); }
        const ctx = canvas.getContext('2d');
        ftirChart = new Chart(ctx, {
            type: 'line',
            data: { datasets: [] },
            options: {
                maintainAspectRatio: false, animation: { duration: 0 },
                scales: {
                    x: { type: 'linear', reverse: true, min: 400, max: 4000, title: { display: true, text: 'Wavenumber (cm⁻¹)', color: '#a0aec0' }, ticks: { color: '#a0aec0' }, grid: { color: 'rgba(74, 85, 104, 0.4)' } },
                    y: { min: 0, max: 110, title: { display: true, text: '% Transmittance', color: '#a0aec0' }, ticks: { color: '#a0aec0' }, grid: { color: 'rgba(74, 85, 104, 0.4)' } }
                },
                plugins: { legend: { labels: { color: '#e2e8f0' } } }
            }
        });
    }

    function generateSpectrumData(peaks) {
        const dataPoints = [];
        const resolution = 4;
        for (let wn = 4000; wn >= 400; wn -= resolution) {
            let transmittance = 100 - (Math.random() * 1.5);
            peaks.forEach(peak => {
                const [mean, intensity, width] = peak;
                const stdDev = width / resolution;
                transmittance -= intensity * Math.exp(-Math.pow(wn - mean, 2) / (2 * Math.pow(stdDev, 2)));
            });
            dataPoints.push({ x: wn, y: Math.max(0, transmittance) });
        }
        return dataPoints;
    }

    function animateScan(fullData, completeMessage) {
        let startTime = null;
        const animationDuration = 2500;
        function animationLoop(timestamp) {
            if (!startTime) startTime = timestamp;
            const progress = Math.min((timestamp - startTime) / animationDuration, 1);
            const pointsToShow = Math.floor(progress * fullData.length);
            if (ftirChart.data.datasets.length > 0) {
                ftirChart.data.datasets[0].data = fullData.slice(0, pointsToShow);
                ftirChart.update('none');
            }
            if (progress < 1) { 
                requestAnimationFrame(animationLoop); 
            } else { 
                statusText.textContent = completeMessage; 
                analysisSection.style.visibility = 'visible'; 
            }
        }
        requestAnimationFrame(animationLoop);
    }

    // --- NEW: Match Score Calculation ---
    function calculateMatchScore(sampleId, standardId) {
        if (!sampleId || !standardId || standardId === 'none') {
            return { score: 0, message: "Please select a valid standard." };
        }

        const samplePeaks = spectralData[sampleId].peaks;
        const standardPeaks = spectralData[standardId].peaks;
        const tolerance = 25; // Wavenumber tolerance (cm⁻¹) for a peak to be considered a match
        let matchedPeaks = 0;

        samplePeaks.forEach(samplePeak => {
            const sampleWavenumber = samplePeak[0];
            const isMatch = standardPeaks.some(standardPeak => 
                Math.abs(sampleWavenumber - standardPeak[0]) <= tolerance
            );
            if (isMatch) {
                matchedPeaks++;
            }
        });

        const score = (matchedPeaks / samplePeaks.length) * 100;
        
        // Fudge the score for a perfect match to make it more satisfying
        if (sampleId === standardId) {
            const finalScore = 95 + (Math.random() * 4); // e.g., 95.0% to 99.0%
            return {
                score: finalScore,
                isMatch: true,
                message: `<span class="match-success">✔ Match Found!</span><br>${finalScore.toFixed(1)}% similarity to ${spectralData[standardId].name}.`
            };
        } else {
             const finalScore = score * 0.8 + (Math.random() * 10); // Make incorrect matches have a lower, more random score
            return {
                score: finalScore,
                isMatch: false,
                message: `<span class="match-fail">❌ No Match.</span><br>Only ${finalScore.toFixed(1)}% similarity to ${spectralData[standardId].name}.`
            };
        }
    }

    // --- Workflow Logic ---
    backgroundScanBtn.addEventListener('click', () => {
        statusText.textContent = "Scanning Background...";
        backgroundScanBtn.disabled = true;
        setTimeout(() => {
            statusText.textContent = "Ready for Sample";
            sampleScanBtn.disabled = false;
        }, 2000);
    });

    sampleScanBtn.addEventListener('click', () => {
        statusText.textContent = `Analyzing Sample...`;
        sampleScanBtn.disabled = true;
        analysisSection.style.visibility = 'hidden';
        matchResultContainer.style.display = 'none'; // Hide old result
        
        currentSampleId = sampleSelect.value; // Store the ID of the sample being run
        const peakData = spectralData[currentSampleId].peaks;
        const fullData = generateSpectrumData(peakData);
        
        ftirChart.data.datasets = [{
            label: `Sample: ${sampleSelect.options[sampleSelect.selectedIndex].text}`,
            data: [],
            borderColor: '#00aeff', borderWidth: 1.5, tension: 0.4, pointRadius: 0
        }];
        ftirChart.update();
        animateScan(fullData, 'Sample Scan Complete');
    });
    
    overlayBtn.addEventListener('click', () => {
        const standardId = standardSelect.value;
        if (standardId === 'none') return;
        
        // Remove previous overlay if it exists
        if (ftirChart.data.datasets.length > 1) {
            ftirChart.data.datasets.pop();
        }

        statusText.textContent = `Overlaying Standard...`;
        const peakData = spectralData[standardId].peaks;
        const fullData = generateSpectrumData(peakData);
        
        ftirChart.data.datasets.push({
            label: `Standard: ${spectralData[standardId].name}`,
            data: fullData,
            borderColor: '#e74c3c', borderWidth: 1.5, borderDash: [5, 5], tension: 0.4, pointRadius: 0
        });
        ftirChart.update();
        statusText.textContent = `Overlay Complete`;

        // Calculate and display match score
        const result = calculateMatchScore(currentSampleId, standardId);
        matchResultContainer.innerHTML = result.message;
        matchResultContainer.style.display = 'block';
    });
    
    tutorialBtn.addEventListener('click', startTutorial);
    initializeChart();

    function startTutorial() {
        const tour = new Shepherd.Tour({
            useModalOverlay: true,
            defaultStepOptions: {
                classes: 'shepherd-tour',
                scrollTo: { behavior: 'smooth', block: 'center' },
                cancelIcon: { enabled: true },
            }
        });
        tour.addStep({
            title: 'Welcome to the FTIR Simulator!',
            text: 'This tour explains the authentic workflow of an FTIR analysis.',
            buttons: [{ text: 'Next', action: tour.next }]
        });
        tour.addStep({
            title: 'Step 1: Background Scan',
            text: 'First, scan the empty instrument to measure and subtract the background air (CO₂ and water vapor). Click this button first.',
            attachTo: { element: '#backgroundScanBtn', on: 'right' },
            buttons: [{ text: 'Back', action: tour.back }, { text: 'Next', action: tour.next }]
        });
         tour.addStep({
            title: 'Step 2: Select & Scan Sample',
            text: 'After the background scan, this button becomes active. Choose your sample, then click here to perform the analysis.',
            attachTo: { element: '#sampleScanBtn', on: 'right' },
            buttons: [{ text: 'Back', action: tour.back }, { text: 'Next', action: tour.next }]
        });
        tour.addStep({
            title: 'Step 3: View the Spectrum',
            text: 'The final spectrum, a unique "fingerprint" of the molecule, will be drawn live here.',
            attachTo: { element: '#tour-step-4', on: 'left' },
            buttons: [{ text: 'Back', action: tour.back }, { text: 'Next', action: tour.next }]
        });
        tour.addStep({
            title: 'Step 4: Compare & Analyze',
            text: 'After your analysis, use this section to overlay a known standard and calculate a match score to confirm the identity of your unknown sample.',
            attachTo: { element: '#analysis-section', on: 'right' },
            buttons: [{ text: 'Back', action: tour.back }, { text: 'Finish', action: tour.complete }]
        });
        tour.start();
    }
});