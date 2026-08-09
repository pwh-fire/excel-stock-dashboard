const TOTAL_ROWS = 25;
let myChart = null; 
let autoRefreshTimer = null; 

function initSheet() {
    if (!document.getElementById('refresh-control')) {
        const controlDiv = document.createElement('div');
        controlDiv.id = 'refresh-control';
        controlDiv.style.position = 'absolute';
        controlDiv.style.right = '15px';
        controlDiv.style.top = '4px';
        controlDiv.style.display = 'flex';
        controlDiv.style.alignItems = 'center';
        controlDiv.style.gap = '5px';
        controlDiv.style.fontSize = '11px';
        controlDiv.style.fontFamily = 'Segoe UI, sans-serif';
        controlDiv.style.color = '#333';
        controlDiv.style.zIndex = '100';

        controlDiv.innerHTML = `
            <span style="font-weight: 600; color: #555;">🔄 자동 갱신:</span>
            <input type="number" id="refresh-interval" value="60" min="1" style="width: 38px; text-align: center; padding: 1px; font-size: 11px; border: 1px solid #ccc; border-radius: 2px;"> 초
            <button id="refresh-btn" onclick="toggleAutoRefresh()" style="padding: 2px 8px; cursor: pointer; background: #107c41; color: white; border: none; border-radius: 2px; font-size: 11px; font-weight: 600;">시작</button>
            <span id="refresh-status" style="color: #666; font-size: 10px; margin-left: 2px;">(정지)</span>
        `;
        
        const fxBar = document.querySelector('div') || document.body;
        fxBar.style.position = fxBar.style.position || 'relative';
        document.body.prepend(controlDiv);
    }

    const tableBody = document.getElementById('stock-data');
    if (!tableBody) return;
    tableBody.innerHTML = '';
    
    const savedStocks = JSON.parse(localStorage.getItem('myStocks'));
    const defaultStocks = ['삼성전자', '현대차', 'KODEX 200', 'TIGER 미국우주테크', '', 'TIGER 미국S&P500', 'KODEX 미국나스닥100', 'KODEX 금액티브', 'TIGER KRX금현물'];
    
    for (let i = 1; i <= TOTAL_ROWS; i++) {
        const initialValue = (savedStocks && savedStocks[i - 1] !== undefined) ? savedStocks[i - 1] : (defaultStocks[i - 1] || '');
        const row = `
            <tr data-row="${i}" onclick="onRowClick(event, this)">
                <td class="row-num">${i}</td>
                <td class="cell-a" style="position: relative; overflow: visible;">
                    <input type="text" class="stock-input" value="${initialValue}" autocomplete="off" oninput="onStockInput(this)" onchange="fetchStockData(this)">
                    <div class="autocomplete-dropdown" style="display:none; position:absolute; left:0; right:0; top:100%; background:#ffffff; border:1px solid #b0b0b0; z-index:99999; max-height:220px; overflow-y:auto; box-shadow: 0 6px 12px rgba(0,0,0,0.15);"></div>
                </td>
                <td class="price-cell">-</td>
                <td class="change-cell">-</td>
                <td class="rate-cell">-</td>
                <td class="volume-cell">-</td>
                <td class="ai-cell"><button class="ai-btn${initialValue.trim() === '' ? ' ai-btn-hidden' : ''}" onclick="event.stopPropagation(); openAiAnalysis(this)">AI 분석</button></td>
            </tr>
        `;
        tableBody.innerHTML += row;
    }

    document.querySelectorAll('.stock-input').forEach(input => {
        if(input.value.trim() !== '') fetchStockData(input);
    });

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.cell-a')) {
            document.querySelectorAll('.autocomplete-dropdown').forEach(d => d.style.display = 'none');
        }
    });

    initPaneResizers();
}

function toggleAutoRefresh() {
    const btn = document.getElementById('refresh-btn');
    const status = document.getElementById('refresh-status');
    const intervalInput = document.getElementById('refresh-interval');

    if (autoRefreshTimer) {
        clearInterval(autoRefreshTimer);
        autoRefreshTimer = null;
        btn.textContent = '시작';
        btn.style.background = '#107c41';
        status.textContent = '(정지)';
        intervalInput.disabled = false;
    } else {
        let sec = parseInt(intervalInput.value);
        if (isNaN(sec) || sec < 1) sec = 60;

        autoRefreshTimer = setInterval(() => {
            refreshAllStocks();
        }, sec * 1000);

        btn.textContent = '정지';
        btn.style.background = '#d9272e';
        status.textContent = `(${sec}초)`;
        intervalInput.disabled = true;
    }
}

function refreshAllStocks() {
    document.querySelectorAll('.stock-input').forEach(input => {
        if (input.value.trim() !== '') fetchStockData(input, true);
    });
}

async function onStockInput(inputElement) {
    const query = inputElement.value.trim();
    const dropdown = inputElement.nextElementSibling;

    updateAiButtonVisibility(inputElement);

    if (!dropdown) return;
    if (query.length === 0) {
        dropdown.style.display = 'none';
        return;
    }

    try {
        const res = await fetch(`http://127.0.0.1:5000/api/search?q=${encodeURIComponent(query)}`);
        const items = await res.json();

        if (!items || items.length === 0) {
            dropdown.style.display = 'none';
            return;
        }

        dropdown.innerHTML = '';
        items.forEach(item => {
            const div = document.createElement('div');
            div.style.padding = '8px 10px';
            div.style.cursor = 'pointer';
            div.style.display = 'flex';
            div.style.justifyContent = 'space-between';
            div.style.alignItems = 'center';
            div.style.fontSize = '12px';
            div.style.borderBottom = '1px solid #eee';
            div.style.backgroundColor = '#ffffff';
            
            div.innerHTML = `
                <span><b style="color:#555; margin-right:8px;">${item.code}</b> <span style="color:#d9272e; font-weight:bold;">${item.name}</span></span>
                <span style="color:#888; font-size:10px; background:#f0f0f0; padding:2px 4px; border-radius:3px;">${item.market}</span>
            `;

            div.onclick = (e) => {
                e.stopPropagation();
                inputElement.value = item.name;
                dropdown.style.display = 'none';
                fetchStockData(inputElement);
            };

            dropdown.appendChild(div);
        });

        dropdown.style.display = 'block';
    } catch (e) {
        dropdown.style.display = 'none';
    }
}

function saveStocks() {
    const inputs = document.querySelectorAll('.stock-input');
    const stockList = Array.from(inputs).map(input => input.value.trim());
    localStorage.setItem('myStocks', JSON.stringify(stockList));
}

async function fetchStockData(inputElement, isAutoRefresh = false) {
    const stockName = inputElement.value.trim();
    const row = inputElement.closest('tr');

    updateAiButtonVisibility(inputElement);

    const dropdown = inputElement.nextElementSibling;
    if(dropdown) dropdown.style.display = 'none';

    if (!isAutoRefresh) saveStocks();

    if (stockName === '') {
        row.querySelector('.price-cell').textContent = '-';
        row.querySelector('.change-cell').textContent = '-';
        row.querySelector('.rate-cell').textContent = '-';
        row.querySelector('.volume-cell').textContent = '-';
        return;
    }

    try {
        const res = await fetch(`http://127.0.0.1:5000/api/stock?name=${encodeURIComponent(stockName)}`);
        if (!res.ok) throw new Error();
        const data = await res.json();
        
        if (data.name && data.name !== stockName && !isAutoRefresh) {
            inputElement.value = data.name;
            saveStocks();
        }

        let color = data.change > 0 ? '#d9272e' : (data.change < 0 ? '#115dcb' : '#333');
        const sign = data.change > 0 ? '▲' : (data.change < 0 ? '▼' : '');

        const priceCell = row.querySelector('.price-cell');
        priceCell.textContent = data.price.toLocaleString();
        priceCell.style.color = color;

        row.querySelector('.change-cell').textContent = `${sign} ${Math.abs(data.change).toLocaleString()}`;
        row.querySelector('.change-cell').style.color = color;
        row.querySelector('.rate-cell').textContent = `${data.rate.toFixed(2)}%`;
        row.querySelector('.rate-cell').style.color = color;
        
        const volumeCell = row.querySelector('.volume-cell');
        volumeCell.textContent = data.volume !== undefined ? data.volume.toLocaleString() : '-';
    } catch (e) {
        row.querySelector('.price-cell').textContent = '없음';
        row.querySelector('.change-cell').textContent = '-';
        row.querySelector('.rate-cell').textContent = '-';
        row.querySelector('.volume-cell').textContent = '-';
    }
}

function onRowClick(event, rowElement) {
    if (event.target.tagName.toLowerCase() === 'input') return;

    const stockName = rowElement.querySelector('.stock-input').value.trim();
    if (!stockName) return;

    loadChart(stockName);
    loadNews(stockName);
    loadInvestor(stockName);
}

async function loadChart(stockName) {
    const titleEl = document.getElementById('chart-title');
    if(!titleEl) return;
    titleEl.textContent = `${stockName} 차트 불러오는 중...`;

    try {
        const res = await fetch(`http://127.0.0.1:5000/api/chart?name=${encodeURIComponent(stockName)}`);
        const data = await res.json();

        if (myChart) myChart.destroy();
        const ctx = document.getElementById('stockChart').getContext('2d');
        myChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: data.labels,
                datasets: [
                    { label: '종가 (원)', data: data.prices, borderColor: '#107c41', backgroundColor: 'rgba(16, 124, 65, 0.1)', fill: true, yAxisID: 'y' },
                    { type: 'bar', label: '거래량', data: data.volumes, backgroundColor: '#d0d0d0', yAxisID: 'y1' }
                ]
            },
            options: { responsive: true, maintainAspectRatio: false, scales: { y1: { display: false } } }
        });
        titleEl.textContent = `${stockName} (최근 30일 일봉)`;
    } catch (e) {
        titleEl.textContent = '차트를 불러올 수 없습니다.';
    }
}

async function loadNews(stockName) {
    const newsList = document.getElementById('news-list');
    if(!newsList) return;
    newsList.innerHTML = '<li>뉴스를 불러오는 중...</li>';
    try {
        const res = await fetch(`http://127.0.0.1:5000/api/news?name=${encodeURIComponent(stockName)}`);
        const data = await res.json();
        newsList.innerHTML = (data.length === 0) ? '<li>관련 뉴스가 없습니다.</li>' : '';
        data.forEach(news => {
            const li = document.createElement('li');
            li.innerHTML = `<a href="${news.url}" target="_blank">${news.title}</a>`;
            newsList.appendChild(li);
        });
    } catch (e) { newsList.innerHTML = '<li>오류 발생</li>'; }
}

function signedNumber(n) {
    // 네이버 표 방식: 양수엔 +, 음수엔 - 그대로, 색상은 호출부에서 처리
    const sign = n > 0 ? '+' : '';
    return sign + n.toLocaleString();
}

function riseFallColor(n) {
    // 국내 증시 관례: 상승/순매수(+) = 빨강, 하락/순매도(-) = 파랑
    return n > 0 ? '#d9272e' : (n < 0 ? '#115dcb' : '#333');
}

async function loadInvestor(stockName) {
    const tbody = document.getElementById('investor-body');
    if(!tbody) return;
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;">불러오는 중...</td></tr>';

    try {
        const res = await fetch(`http://127.0.0.1:5000/api/investor?name=${encodeURIComponent(stockName)}`);
        const data = await res.json();

        if (data.error || !data || data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;">데이터 없음</td></tr>';
            return;
        }

        tbody.innerHTML = '';
        data.forEach(d => {
            const foreColor = riseFallColor(d.foreigner);
            const instColor = riseFallColor(d.institution);
            const indiColor = riseFallColor(d.individual);
            const changeColor = d.direction === 'RISING' ? '#d9272e' : (d.direction === 'FALLING' ? '#115dcb' : '#333');
            const changeArrow = d.direction === 'RISING' ? '▲' : (d.direction === 'FALLING' ? '▼' : '');
            const ownRate = (d.foreignOwnSharesRate !== null && d.foreignOwnSharesRate !== undefined)
                ? (d.foreignOwnSharesRate * 100).toFixed(2) + '%' : '-';

            tbody.innerHTML += `
                <tr>
                    <td>${d.date}</td>
                    <td style="color: ${foreColor}">${signedNumber(d.foreigner)}</td>
                    <td>${ownRate}</td>
                    <td style="color: ${instColor}">${signedNumber(d.institution)}</td>
                    <td style="color: ${indiColor}">${signedNumber(d.individual)}</td>
                    <td>${d.closePrice.toLocaleString()}</td>
                    <td style="color: ${changeColor}">${changeArrow} ${Math.abs(d.change).toLocaleString()}</td>
                    <td>${d.volume.toLocaleString()}</td>
                </tr>
            `;
        });
    } catch (e) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; color:red;">오류</td></tr>';
    }
}

initSheet();
// ===================== AI 분석 (F열) =====================

async function openAiAnalysis(btnEl) {
    const row = btnEl.closest('tr');
    const stockName = row.querySelector('.stock-input').value.trim();
    if (!stockName) return;

    const backdrop = document.getElementById('ai-modal-backdrop');
    const titleEl = document.getElementById('ai-modal-title');
    const bodyEl = document.getElementById('ai-modal-body');

    titleEl.textContent = `${stockName} - AI 분석`;
    bodyEl.innerHTML = '<div class="ai-loading">데이터를 분석하는 중입니다...</div>';
    backdrop.style.display = 'flex';

    const originalText = btnEl.textContent;
    btnEl.disabled = true;
    btnEl.textContent = '분석중...';

    try {
        const res = await fetch(`http://127.0.0.1:5000/api/analysis?name=${encodeURIComponent(stockName)}`);
        const data = await res.json();

        if (data.error) {
            bodyEl.innerHTML = `<div class="ai-error">분석 실패: ${data.error}</div>`;
            return;
        }

        const badgeClass = data.overall.includes('강세') ? 'ai-badge-bull'
            : (data.overall.includes('약세') ? 'ai-badge-bear' : 'ai-badge-neutral');

        const toList = (arr) => arr.map(line => `<li>${line}</li>`).join('');

        bodyEl.innerHTML = `
            <span class="ai-overall-badge ${badgeClass}">종합 판단: ${data.overall}</span>
            <div class="ai-section">
                <h3>1. 데이터분석</h3>
                <ul>${toList(data.dataAnalysis)}</ul>
            </div>
            <div class="ai-section">
                <h3>2. 매매신호분석</h3>
                <ul>${toList(data.signalAnalysis)}</ul>
            </div>
            <div class="ai-section">
                <h3>3. 매매전략수립</h3>
                <ul>${toList(data.strategy)}</ul>
            </div>
        `;
    } catch (e) {
        bodyEl.innerHTML = '<div class="ai-error">서버와 통신 중 오류가 발생했습니다.</div>';
    } finally {
        btnEl.disabled = false;
        btnEl.textContent = originalText;
    }
}

function closeAiModal() {
    document.getElementById('ai-modal-backdrop').style.display = 'none';
}

document.addEventListener('click', (e) => {
    if (e.target.id === 'ai-modal-backdrop') closeAiModal();
});

// ===================== F열 AI 버튼 표시/숨김 =====================

function updateAiButtonVisibility(inputElement) {
    const row = inputElement.closest('tr');
    if (!row) return;
    const btn = row.querySelector('.ai-btn');
    if (!btn) return;
    const hasValue = inputElement.value.trim() !== '';
    btn.classList.toggle('ai-btn-hidden', !hasValue);
}

// ===================== 좌/중/우 패널 드래그 리사이저 =====================

function initPaneResizers() {
    const container = document.querySelector('.main-container');
    const leftPane = document.querySelector('.left-pane');
    const centerPane = document.querySelector('.center-pane');
    const rightPane = document.querySelector('.right-pane');
    const resizerLeft = document.getElementById('resizer-left');   // 좌측 <-> 중앙
    const resizerRight = document.getElementById('resizer-right'); // 중앙 <-> 우측

    if (!container || !leftPane || !centerPane || !rightPane || !resizerLeft || !resizerRight) return;
    if (resizerLeft.dataset.bound === '1') return; // 중복 바인딩 방지 (initSheet 재호출 대비)
    resizerLeft.dataset.bound = '1';

    const MIN_PERCENT = 12; // 각 패널이 최소한 유지해야 할 폭(%)

    function pxToPercent(px) {
        return (px / container.getBoundingClientRect().width) * 100;
    }

    function startDrag(resizer, onMove) {
        resizer.addEventListener('mousedown', (e) => {
            e.preventDefault();
            resizer.classList.add('resizing');
            const startX = e.clientX;
            const startLeftPct = pxToPercent(leftPane.getBoundingClientRect().width);
            const startCenterPct = pxToPercent(centerPane.getBoundingClientRect().width);
            const startRightPct = pxToPercent(rightPane.getBoundingClientRect().width);

            function handleMouseMove(ev) {
                const dxPct = pxToPercent(ev.clientX - startX);
                onMove(dxPct, { startLeftPct, startCenterPct, startRightPct });
            }
            function handleMouseUp() {
                resizer.classList.remove('resizing');
                document.removeEventListener('mousemove', handleMouseMove);
                document.removeEventListener('mouseup', handleMouseUp);
            }
            document.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('mouseup', handleMouseUp);
        });
    }

    // 좌측-중앙 리사이저: 가운데 폭은 고정하고, 좌측이 늘어난 만큼 우측을 줄인다.
    startDrag(resizerLeft, (dxPct, start) => {
        let newLeft = start.startLeftPct + dxPct;
        let newRight = start.startRightPct - dxPct;
        if (newLeft < MIN_PERCENT || newRight < MIN_PERCENT) return;
        leftPane.style.flex = `0 0 ${newLeft}%`;
        centerPane.style.flex = `0 0 ${start.startCenterPct}%`;
        rightPane.style.flex = `0 0 ${newRight}%`;
    });

    // 중앙-우측 리사이저: 좌측 폭은 고정하고, 가운데/우측 사이에서만 폭을 주고받는다.
    startDrag(resizerRight, (dxPct, start) => {
        let newCenter = start.startCenterPct + dxPct;
        let newRight = start.startRightPct - dxPct;
        if (newCenter < MIN_PERCENT || newRight < MIN_PERCENT) return;
        leftPane.style.flex = `0 0 ${start.startLeftPct}%`;
        centerPane.style.flex = `0 0 ${newCenter}%`;
        rightPane.style.flex = `0 0 ${newRight}%`;
    });
}
