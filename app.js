// DOM 요소 선택
const audioFileInput = document.getElementById('audioFile');
const audioElement = document.getElementById('audioElement');
const fileName = document.getElementById('fileName');
const playPauseBtn = document.getElementById('playPauseBtn');
const styleBtn = document.getElementById('styleBtn');
const canvas = document.getElementById('visualizationCanvas');
const ctx = canvas.getContext('2d');
const currentColorDisplay = document.getElementById('currentColorDisplay');
const intensitySlider = document.getElementById('intensitySlider');
const intensityValue = document.getElementById('intensityValue');

// Canvas 크기 설정
function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
}

resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// Web Audio API 변수
let audioContext;
let analyser;
let dataArray;
let source;
let animationId;
let isPlaying = false;

// 파형 강도 조절 변수 (1.0 = 100%)
let intensityMultiplier = 1.0;

// 시각화 스타일 종류
const visualizationStyles = ['bars', 'waveform', 'circle'];
let currentStyleIndex = 0;

// 선택된 색상 (null이면 기본 그라데이션 사용)
let selectedColor = null;

// 컬러 팔레트 버튼 이벤트
const colorButtons = document.querySelectorAll('.color-btn');
colorButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        // 모든 버튼에서 active 클래스 제거
        colorButtons.forEach(b => b.classList.remove('active'));
        
        // 클릭한 버튼에 active 클래스 추가
        btn.classList.add('active');
        
        // 선택된 색상 저장
        const colorValue = btn.getAttribute('data-color');
        selectedColor = colorValue === '' ? null : colorValue;
        
        // 색상 이름 업데이트
        if (selectedColor === null) {
            currentColorDisplay.textContent = '기본 (그라데이션)';
        } else {
            const colorNames = {
                '#FF0000': '빨간색',
                '#FF8C00': '주황색',
                '#FFFF00': '노란색',
                '#00FF00': '연두색',
                '#00FFFF': '청록색',
                '#0066FF': '파란색',
                '#FF00FF': '보라색'
            };
            currentColorDisplay.textContent = colorNames[selectedColor];
        }
        
        // 재생 중이면 즉시 업데이트
        if (isPlaying) {
            visualize();
        }
    });
});

// 시스템 테마 감지
function isDarkMode() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

// 테마 변경 감지
const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
darkModeQuery.addEventListener('change', () => {
    // 테마 변경 시 현재 시각화 다시 렌더링
    if (isPlaying) {
        visualize();
    }
});

// 오디오 파일 업로드 처리
audioFileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    fileName.textContent = file.name;
    
    const fileURL = URL.createObjectURL(file);
    audioElement.src = fileURL;
    
    // 오디오 컨텍스트 초기화
    initAudioContext();
    
    playPauseBtn.disabled = false;
});

// 오디오 컨텍스트 초기화
let gainNode = null; // 전역 gainNode

function initAudioContext() {
    // 기존 컨텍스트가 있으면 정리
    if (audioContext) {
        audioContext.close();
    }

    // AudioContext 생성 (브라우저 호환성 처리)
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();

    // Analyser 생성
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 2048;
    
    const bufferLength = analyser.frequencyBinCount;
    dataArray = new Uint8Array(bufferLength);

    // GainNode 생성 (분기용)
    if (gainNode) {
        gainNode.disconnect();
    }
    gainNode = audioContext.createGain();

    // 오디오 소스 연결
    if (source) {
        source.disconnect();
    }
    source = audioContext.createMediaElementSource(audioElement);
    source.connect(gainNode);
    gainNode.connect(analyser);
    analyser.connect(audioContext.destination);

    // 재생 시작 시 컨텍스트 재개 (브라우저 정책)
    audioElement.addEventListener('play', () => {
        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }
    });
}

// 재생/일시정지 버튼
playPauseBtn.addEventListener('click', () => {
    if (isPlaying) {
        audioElement.pause();
        playPauseBtn.textContent = '▶ 재생';
        isPlaying = false;
        if (animationId) {
            cancelAnimationFrame(animationId);
        }
    } else {
        audioElement.play();
        playPauseBtn.textContent = '⏸ 일시정지';
        isPlaying = true;
        visualize();
    }
});

// 스타일 변경 버튼
styleBtn.addEventListener('click', () => {
    currentStyleIndex = (currentStyleIndex + 1) % visualizationStyles.length;
    const styleNames = {
        'bars': '막대 그래프',
        'waveform': '파형',
        'circle': '원형'
    };
    styleBtn.textContent = styleNames[visualizationStyles[currentStyleIndex]];
});

// 파형 강도 조절 슬라이더
intensitySlider.addEventListener('input', (e) => {
    intensityMultiplier = e.target.value / 100; // 0-200% 범위를 0.0-2.0으로 변환
    intensityValue.textContent = e.target.value;
});

// 시각화 렌더링 루프
function visualize() {
    if (!analyser || !isPlaying) return;

    analyser.getByteFrequencyData(dataArray);
    
    const currentStyle = visualizationStyles[currentStyleIndex];
    
    switch (currentStyle) {
        case 'bars':
            drawBars();
            break;
        case 'waveform':
            drawWaveform();
            break;
        case 'circle':
            drawSpectrum(); // 스펙트럼을 원형으로 사용
            break;
    }

    animationId = requestAnimationFrame(visualize);
}

// 막대 그래프 스타일
function drawBars() {
    const width = canvas.width / window.devicePixelRatio;
    const height = canvas.height / window.devicePixelRatio;
    
    // 테마에 따른 배경 그라데이션 (페이지 배경과 조화)
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    if (isDarkMode()) {
        gradient.addColorStop(0, '#1a1a1a');
        gradient.addColorStop(1, '#000000');
    } else {
        gradient.addColorStop(0, '#f5f5f5');
        gradient.addColorStop(1, '#ffffff');
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    
    // 막대 개수 고정 (적절한 수로 제한)
    const barCount = 100;
    // 뷰포트 전체를 채우도록 막대 너비 계산
    const barWidth = width / barCount;
    
    for (let i = 0; i < barCount; i++) {
        // 데이터 배열에서 해당하는 인덱스 찾기
        const dataIndex = Math.floor((i / barCount) * dataArray.length);
        const rawValue = dataArray[dataIndex] / 255;
        // 음향에 더 크게 반응하도록 증폭 적용 (최소 높이 + 증폭된 값)
        const amplifiedValue = Math.pow(rawValue, 0.7); // 제곱근을 사용하여 낮은 값도 더 크게
        const minHeight = height * 0.05; // 최소 높이 (5%)
        const barHeight = minHeight + (amplifiedValue * intensityMultiplier * height * 0.95);
        
        // 선택된 색상이 있으면 사용, 없으면 그라데이션
        if (selectedColor) {
            ctx.fillStyle = selectedColor;
        } else {
            // 그라데이션 색상 (테마에 따라 밝기 조정)
            const hue = (i / barCount) * 360;
            const lightness = isDarkMode() ? 60 : 50;
            ctx.fillStyle = `hsl(${hue}, 100%, ${lightness}%)`;
        }
        
        // 막대를 꽉 채우도록 간격 없이 그리기 (왼쪽 끝부터 오른쪽 끝까지)
        const x = i * barWidth;
        ctx.fillRect(x, height - barHeight, barWidth, barHeight);
    }
}

// 파형 스타일
function drawWaveform() {
    const width = canvas.width / window.devicePixelRatio;
    const height = canvas.height / window.devicePixelRatio;
    
    // 테마에 따른 배경 그라데이션 (페이지 배경과 조화)
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    if (isDarkMode()) {
        gradient.addColorStop(0, '#1a1a1a');
        gradient.addColorStop(1, '#000000');
    } else {
        gradient.addColorStop(0, '#f5f5f5');
        gradient.addColorStop(1, '#ffffff');
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    
    analyser.getByteTimeDomainData(dataArray);
    
    ctx.lineWidth = 2;
    // 선택된 색상이 있으면 사용, 없으면 테마에 따른 기본 색상
    if (selectedColor) {
        ctx.strokeStyle = selectedColor;
        ctx.shadowColor = selectedColor;
    } else {
        // 테마에 따른 선 색상
        if (isDarkMode()) {
            ctx.strokeStyle = '#00ff88';
            ctx.shadowColor = '#00ff88';
        } else {
            ctx.strokeStyle = '#0066ff';
            ctx.shadowColor = '#0066ff';
        }
    }
    ctx.shadowBlur = 10;
    
    ctx.beginPath();
    
    const sliceWidth = width / dataArray.length;
    let x = 0;
    
    for (let i = 0; i < dataArray.length; i++) {
        const rawValue = dataArray[i] / 128.0 - 1;
        // 음향에 더 크게 반응하도록 증폭 적용
        const amplifiedValue = rawValue * Math.pow(Math.abs(rawValue) + 0.5, 0.8);
        const v = amplifiedValue * intensityMultiplier;
        const y = (height / 2) + (v * height * 0.4); // 진폭을 더 크게
        
        if (i === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
        
        x += sliceWidth;
    }
    
    ctx.lineTo(width, height / 2);
    ctx.stroke();
}

// 원형 스타일 - 원형 시각화 (기존 스펙트럼)
function drawSpectrum() {
    const width = canvas.width / window.devicePixelRatio;
    const height = canvas.height / window.devicePixelRatio;
    const centerX = width / 2;
    const centerY = height / 2;
    
    // 테마에 따른 배경 그라데이션 (페이지 배경과 조화)
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    if (isDarkMode()) {
        gradient.addColorStop(0, '#1a1a1a');
        gradient.addColorStop(1, '#000000');
    } else {
        gradient.addColorStop(0, '#f5f5f5');
        gradient.addColorStop(1, '#ffffff');
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    
    // 원의 개수 설정
    const circleCount = 12;
    // 기본 원 크기를 현재의 70%로 줄임
    const maxRadius = Math.min(width, height) * 0.315; // 0.45 * 0.7 = 0.315
    const baseRadius = maxRadius * 0.2;
    
    // 각 원을 그리기
    for (let i = 0; i < circleCount; i++) {
        // 주파수 데이터에서 해당 구간 선택 (낮은 주파수부터 높은 주파수까지)
        const dataStart = Math.floor((i / circleCount) * dataArray.length);
        const dataEnd = Math.floor(((i + 1) / circleCount) * dataArray.length);
        
        // 해당 구간의 평균값 계산
        let sum = 0;
        for (let j = dataStart; j < dataEnd && j < dataArray.length; j++) {
            sum += dataArray[j];
        }
        const avgValue = sum / (dataEnd - dataStart);
        const rawValue = avgValue / 255;
        
        // 음향에 더 크게 반응하도록 증폭 적용
        const amplifiedValue = Math.pow(rawValue, 0.7);
        const minRadius = baseRadius + (i * baseRadius * 0.3);
        
        // 원 그리기
        ctx.beginPath();
        
        // 선택된 색상이 있으면 사용, 없으면 그라데이션
        if (selectedColor) {
            // 색상 선택 시 더 강한 증폭 적용 (가시성 향상)
            const colorAmplifiedValue = Math.pow(rawValue, 0.5); // 더 강한 증폭 (0.7 -> 0.5)
            const colorRadius = minRadius + (colorAmplifiedValue * intensityMultiplier * maxRadius * 1.5); // 0.6 -> 1.5로 증가
            const opacity = 0.4 + (i / circleCount) * 0.4; // 투명도도 약간 증가
            
            ctx.fillStyle = selectedColor;
            ctx.globalAlpha = opacity;
            ctx.arc(centerX, centerY, colorRadius, 0, Math.PI * 2);
            ctx.fill();
        } else {
            // 그라데이션 원 (내부에서 외부로 색상 변화)
            const radius = minRadius + (amplifiedValue * intensityMultiplier * maxRadius * 0.6);
            const gradient = ctx.createRadialGradient(centerX, centerY, minRadius, centerX, centerY, radius);
            const hue = (i / circleCount) * 360;
            const lightness = isDarkMode() ? 60 : 50;
            const innerOpacity = 0.4;
            const outerOpacity = 0.1;
            gradient.addColorStop(0, `hsla(${hue}, 100%, ${lightness}%, ${innerOpacity})`);
            gradient.addColorStop(0.5, `hsla(${hue}, 100%, ${lightness}%, ${innerOpacity * 0.7})`);
            gradient.addColorStop(1, `hsla(${hue}, 100%, ${lightness}%, ${outerOpacity})`);
            ctx.fillStyle = gradient;
            ctx.globalAlpha = 1.0;
            ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
            ctx.fill();
            
            // 원 테두리 그리기 (선택 사항)
            ctx.strokeStyle = `hsla(${(i / circleCount) * 360}, 100%, ${isDarkMode() ? 60 : 50}%, 0.3)`;
            ctx.lineWidth = 1;
            ctx.stroke();
        }
    }
    
    // 투명도 초기화
    ctx.globalAlpha = 1.0;
}

// 오디오 종료 시 처리
audioElement.addEventListener('ended', () => {
    isPlaying = false;
    playPauseBtn.textContent = '▶ 재생';
    if (animationId) {
        cancelAnimationFrame(animationId);
    }
});

// 초기 스타일 버튼 텍스트 설정
styleBtn.textContent = '막대 그래프';

// 기본 버튼을 기본 선택 상태로 설정
const defaultBtn = document.querySelector('.default-btn');
if (defaultBtn) {
    defaultBtn.classList.add('active');
}

