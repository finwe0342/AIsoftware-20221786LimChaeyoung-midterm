## 🤖 Cursor AI 참고 문서: 웹 오디오 시각화 툴

### 1. 프로젝트 개요

**목표:** HTML, CSS, JavaScript(Web Audio API, Canvas)만을 사용하여 사용자가 업로드한 음원 파일(mp3, wav)을 분석하고, 실시간으로 반응하는 시각화 그래픽을 생성하는 클라이언트 사이드 웹 애플리케이션을 구축합니다.

---

### 2. 핵심 기술 스택 (Tech Stack)

* **HTML:** 시맨틱 마크업 (`index.html`)
    * `<input type="file">` (파일 업로더)
    * `<audio>` (음원 제어)
    * `<canvas>` (시각화 렌더링 영역)
    * 버튼 (재생/일시정지, 스타일 변경, 이미지 저장)
* **CSS:** 기본 스타일 및 레이아웃 (`style.css`)
    * Flexbox 또는 Grid를 사용한 중앙 정렬 레이아웃
    * 반응형 디자인
* **JavaScript:** 모든 로직 담당 (`app.js`)
    * **DOM 조작:** UI 요소 선택 및 이벤트 리스너 바인딩
    * **File API:** 업로드된 파일 읽기 (`FileReader`)
    * **Web Audio API:** 오디오 컨텍스트 생성 및 데이터 분석
        * `AudioContext`
        * `createMediaElementSource(audioElement)`
        * `createAnalyser()` (핵심)
        * `analyser.connect(audioContext.destination)`
        * `analyser.fftSize = 2048` (또는 1024)
        * `analyser.getByteFrequencyData(dataArray)` (주파수 막대용)
        * `analyser.getByteTimeDomainData(dataArray)` (파형용)
    * **Canvas API:** 2D 그래픽 렌더링
        * `canvas.getContext('2d')`
        * `requestAnimationFrame(renderLoop)` (지속적인 렌더링)
        * `ctx.clearRect()`, `ctx.fillStyle`, `ctx.fillRect()`, `ctx.beginPath()`, `ctx.moveTo()`, `ctx.lineTo()`, `ctx.stroke()`
    * **Export:** `canvas.toDataURL('image/png')` (이미지 내보내기)

---

### 3. 권장 파일 구조 (File Structure)