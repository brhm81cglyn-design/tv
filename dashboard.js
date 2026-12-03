/* static/js/dashboard.js */
let activeDateField = '';
let viewDate = new Date();
let holidayDates = []; 

// Tam ekran yönetimi fonksiyonu
window.toggleFS = function(elId) {
    const el = document.getElementById(elId);
    if (!el) return;

    if (el.classList.contains('fs-active')) {
        el.classList.remove('fs-active');
        const closeBtn = el.querySelector('.fs-close-btn');
        if (closeBtn) closeBtn.remove();
    } else {
        el.classList.add('fs-active');
        const closeBtn = document.createElement('button');
        closeBtn.innerHTML = '✖';
        closeBtn.className = 'fs-close-btn';
        closeBtn.title = 'Kapat';
        closeBtn.style.cssText = 'position:absolute; top:5px; right:20px; font-size:24px; color:#fff; background:transparent; border:none; cursor:pointer; z-index:9999; font-weight:bold; text-shadow: 0 0 5px black; padding: 0;';
        closeBtn.onclick = (e) => { e.stopPropagation(); toggleFS(elId); };
        el.appendChild(closeBtn);
    }
};

document.addEventListener("DOMContentLoaded", function() {
    fetchTatilGunleri();

    const inputs = document.querySelectorAll('.calc-input');
    if(inputs.length > 0) {
        inputs.forEach(input => {
            input.addEventListener('blur', (e) => onFieldChange(e.target.id));
            input.addEventListener('keydown', (e) => {
                const idx = parseInt(e.target.getAttribute('data-idx'));
                if (e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "Enter") {
                    e.preventDefault();
                    if(inputs[(idx + 1) % inputs.length]) inputs[(idx + 1) % inputs.length].focus();
                }
                else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                    e.preventDefault();
                    if(inputs[(idx - 1 + inputs.length) % inputs.length]) inputs[(idx - 1 + inputs.length) % inputs.length].focus();
                }
            });
        });
    }
});

function fetchTatilGunleri() {
    let paths = ['/data/tatil_gunleri.json', 'data/tatil_gunleri.json', '../data/tatil_gunleri.json'];
    function tryFetch(index) {
        if (index >= paths.length) return;
        fetch(paths[index])
            .then(res => { if (res.ok) return res.json(); throw new Error(); })
            .then(data => {
                const colIdx = data.columns.findIndex(c => c.toUpperCase().includes('TARİH') || c.toUpperCase().includes('TARIH') || c.toUpperCase().includes('DATE'));
                if (colIdx > -1) {
                    holidayDates = data.data.map(row => {
                        let raw = row[colIdx];
                        if (!raw) return null;

                        let d;
                        if (typeof raw === 'number') {
                            d = new Date(raw);
                        } else {
                            let dateStr = raw.toString().split('T')[0];
                            let parts = dateStr.split('-');
                            if (parts.length === 3) {
                                d = new Date(parts[0], parseInt(parts[1]) - 1, parts[2]);
                            } else {
                                d = new Date(raw);
                            }
                        }

                        if (d && !isNaN(d.getTime())) {
                            return formatTurkishDate(d);
                        }
                        return null;
                    }).filter(Boolean);
                }
            })
            .catch(() => tryFetch(index + 1));
    }
    tryFetch(0);
}

function toggleCurrency() {
    const usdToggle = document.getElementById('usdToggle');
    if (!usdToggle) return;
    const isUsd = usdToggle.checked;
    const origCells = document.querySelectorAll('.val-orig');
    const usdCells = document.querySelectorAll('.val-usd');
    if (isUsd) {
        origCells.forEach(cell => cell.style.display = 'none');
        usdCells.forEach(cell => {
            cell.style.display = 'table-cell';
            cell.classList.remove('hidden-row');
        });
    } else {
        origCells.forEach(cell => cell.style.display = 'table-cell');
        usdCells.forEach(cell => {
            cell.classList.remove('hidden-row');
            cell.style.display = 'none';
        });
    }
}

function parseTurkishFloat(val) {
    if (!val) return 0;
    let str = val.toString().trim();
    if (str.indexOf(',') === -1) return parseFloat(str) || 0;
    str = str.replace(/\./g, '').replace(',', '.');
    return parseFloat(str) || 0;
}

function formatTurkishDate(date) { return `${String(date.getDate()).padStart(2,'0')}/${String(date.getMonth()+1).padStart(2,'0')}/${date.getFullYear()}`; }

function parseTurkishDate(str) {
    if (!str) return null;
    let parts = str.split(/[\/\.\-]/);
    if (parts.length === 3) {
        if (parts[0].length === 4) {
            return new Date(parts[0], parseInt(parts[1]) - 1, parts[2]);
        } else {
            return new Date(parts[2], parseInt(parts[1]) - 1, parts[0]);
        }
    }
    let clean = str.replace(/[^0-9]/g, "");
    if (clean.length === 8) {
        let firstFour = parseInt(clean.substring(0, 4));
        if (firstFour > 1900 && firstFour < 2100) {
            return new Date(clean.substring(0, 4), parseInt(clean.substring(4, 6)) - 1, clean.substring(6, 8));
        } else {
            return new Date(clean.substring(4, 8), parseInt(clean.substring(2, 4)) - 1, clean.substring(0, 2));
        }
    }
    return null;
}

function onFieldChange(id) {
    calculate(id);
    formatFields();
}

function formatFields() {
    const fields = ["SPOT_RATE", "SWAP_POINT", "FORWARD_RATE", "BASE_RATE", "PROFIT_RATE"];
    fields.forEach(id => {
        const el = document.getElementById(id);
        if (el && el.value !== '') {
            const num = parseTurkishFloat(el.value);
            el.value = num.toLocaleString('tr-TR', { minimumFractionDigits: 5, maximumFractionDigits: 5 });
        }
    });
}

function calculate(triggeredField) {
    const spot = parseTurkishFloat(document.getElementById('SPOT_RATE').value);
    const swap = parseTurkishFloat(document.getElementById('SWAP_POINT').value);
    const base = parseTurkishFloat(document.getElementById('BASE_RATE').value);
    const daysIn = document.getElementById('DAYS').value;
    let spotDt = parseTurkishDate(document.getElementById('SPOT_DATE').value);
    let valDt = parseTurkishDate(document.getElementById('VALUE_DATE').value);

    const basisRadios = document.getElementsByName('calc_basis');
    let basis = 36000; 
    for(let i=0; i<basisRadios.length; i++){
        if(basisRadios[i].checked) {
            basis = basisRadios[i].value === '365' ? 36500 : 36000;
            break;
        }
    }

    if (["SPOT_DATE", "VALUE_DATE"].includes(triggeredField)) {
        if (spotDt) document.getElementById('SPOT_DATE').value = formatTurkishDate(spotDt);
        if (valDt) document.getElementById('VALUE_DATE').value = formatTurkishDate(valDt);
        if (spotDt && valDt) document.getElementById('DAYS').value = Math.round((valDt - spotDt) / 86400000);
    }

    if (triggeredField === "DAYS" && daysIn) {
        if (!spotDt) { spotDt = new Date(); document.getElementById('SPOT_DATE').value = formatTurkishDate(spotDt); }
        let resDt = new Date(spotDt); resDt.setDate(resDt.getDate() + parseInt(daysIn));
        document.getElementById('VALUE_DATE').value = formatTurkishDate(resDt);
    }

    const days = parseInt(document.getElementById('DAYS').value) || 0;
    const fwdEl = document.getElementById('FORWARD_RATE'), swpEl = document.getElementById('SWAP_POINT'), prfEl = document.getElementById('PROFIT_RATE');

    if (["SPOT_RATE", "SWAP_POINT"].includes(triggeredField) && spot && swap) fwdEl.value = (spot + (swap / 10000)).toFixed(5);
    else if (triggeredField === "FORWARD_RATE" && spot) swpEl.value = ((parseTurkishFloat(fwdEl.value) - spot) * 10000).toFixed(5);

    const fwd = parseTurkishFloat(fwdEl.value);

    if (spot > 0 && days !== 0) {
        if (triggeredField !== "PROFIT_RATE") prfEl.value = (((fwd * (1 + (base * days / basis)) / spot) - 1) * basis / days).toFixed(5);
        else {
            const p = parseTurkishFloat(prfEl.value), nF = (p * days / basis + 1) * spot / (1 + (base * days / basis));
            fwdEl.value = nF.toFixed(5); swpEl.value = ((nF - spot) * 10000).toFixed(5);
        }
    }
}

function openCalendar(id, event) {
    activeDateField = id;

    let existingVal = document.getElementById(id).value;
    let parsed = parseTurkishDate(existingVal);
    viewDate = parsed ? new Date(parsed) : new Date();

    initYearSelect();
    updateCalendarView();

    let modal = document.getElementById('calendarModal');

    if(!document.getElementById('calCloseBtn')) {
        let closeBtn = document.createElement('span');
        closeBtn.id = 'calCloseBtn';
        closeBtn.innerHTML = '&times;';
        closeBtn.style.position = 'absolute';
        closeBtn.style.top = '4px';
        closeBtn.style.right = '12px';
        closeBtn.style.color = '#fff';
        closeBtn.style.fontSize = '22px';
        closeBtn.style.cursor = 'pointer';
        closeBtn.style.fontWeight = 'bold';
        closeBtn.style.lineHeight = '1';
        closeBtn.onclick = () => modal.style.display = 'none';
        modal.appendChild(closeBtn);
    }

    if (event && event.target) {
        const rect = event.target.getBoundingClientRect();
        modal.style.position = 'fixed';
        modal.style.top = (rect.bottom + 5) + 'px';

        if (rect.left + 230 > window.innerWidth) {
            modal.style.left = (rect.right - 230) + 'px';
        } else {
            modal.style.left = rect.left + 'px';
        }

        modal.style.transform = 'none'; 
        modal.style.zIndex = '2500';
    } else {
        const calcWrapper = document.querySelector('.calc-wrapper');
        if (calcWrapper) {
            const rect = calcWrapper.getBoundingClientRect();
            modal.style.position = 'fixed'; 
            modal.style.top = (rect.top + rect.height / 2) + 'px';
            modal.style.left = (rect.left + rect.width / 2) + 'px';
            modal.style.transform = 'translate(-50%, -50%)';
            modal.style.zIndex = '2500'; 
        } else {
            modal.style.position = 'fixed';
            modal.style.top = '50%';
            modal.style.left = '50%';
            modal.style.transform = 'translate(-50%, -50%)';
            modal.style.zIndex = '2500';
        }
    }
    modal.style.display = 'block';
}

function initYearSelect() {
    const select = document.getElementById('yearSelect');
    if (!select) return;
    select.innerHTML = '';
    const currentYear = new Date().getFullYear();
    for (let i = currentYear - 10; i <= currentYear + 10; i++) {
        const opt = document.createElement('option');
        opt.value = i; opt.innerText = i;
        select.appendChild(opt);
    }
    select.value = viewDate.getFullYear();
    select.style.width = '80%';
}

function changeMonth(step) {
    if (step === 0) {
        const select = document.getElementById('yearSelect');
        if (select) viewDate.setFullYear(parseInt(select.value));
    } else {
        viewDate.setMonth(viewDate.getMonth() + step);
        const select = document.getElementById('yearSelect');
        if (select) select.value = viewDate.getFullYear();
    }
    updateCalendarView();
}

function updateCalendarView() {
    const grid = document.getElementById('calendarGrid');
    if (!grid) return;
    grid.innerHTML = '';

    const monthNames = ["OCAK", "ŞUBAT", "MART", "NİSAN", "MAYIS", "HAZİRAN", "TEMMUZ", "AĞUSTOS", "EYLÜL", "EKİM", "KASIM", "ARALIK"];
    document.getElementById('calendarTitle').innerText = monthNames[viewDate.getMonth()];

    const dayNames = ['PZT', 'S', 'Ç', 'P', 'C', 'CT', 'PZ'];
    dayNames.forEach((d, idx) => {
        let dayDiv = document.createElement('div');
        dayDiv.innerText = d;
        dayDiv.style.textAlign = 'center';
        dayDiv.style.fontSize = '9px';
        dayDiv.style.fontWeight = 'bold';
        dayDiv.style.color = (idx === 5 || idx === 6) ? '#ff4444' : '#aaa';
        dayDiv.style.marginBottom = '2px';
        grid.appendChild(dayDiv);
    });

    const firstDay = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1).getDay();
    const daysInMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate();
    const today = new Date();

    for (let i = 0; i < (firstDay === 0 ? 6 : firstDay - 1); i++) {
        grid.appendChild(document.createElement('div'));
    }

    for (let i = 1; i <= daysInMonth; i++) {
        const btn = document.createElement('button');
        btn.innerText = i;
        btn.type = "button";

        let currentDayObj = new Date(viewDate.getFullYear(), viewDate.getMonth(), i);
        let dStr = formatTurkishDate(currentDayObj);

        if (holidayDates.includes(dStr)) {
            btn.style.color = '#ff4444';
            btn.style.fontWeight = 'bold';
        } else {
            btn.style.color = '#fff';
            btn.style.fontWeight = 'normal';
        }

        if (i === today.getDate() && viewDate.getMonth() === today.getMonth() && viewDate.getFullYear() === today.getFullYear()) {
            btn.classList.add('today-highlight');
        }

        btn.onclick = () => {
            document.getElementById(activeDateField).value = formatTurkishDate(currentDayObj);
            document.getElementById('calendarModal').style.display = 'none';
            if (typeof onFieldChange === 'function') onFieldChange(activeDateField);
        };
        grid.appendChild(btn);
    }
}

function setToday() {
    const d = new Date();
    document.getElementById(activeDateField).value = formatTurkishDate(d);
    document.getElementById('calendarModal').style.display = 'none';
    if (typeof onFieldChange === 'function') onFieldChange(activeDateField);
}

function clearAll() {
    const inputs = document.querySelectorAll('.calc-input');
    inputs.forEach(i => i.value = '');
    if(inputs[0]) inputs[0].focus();
}

window.onclick = (e) => {
    if (e.target == document.getElementById('calendarModal')) document.getElementById('calendarModal').style.display = 'none';
}

let delayAlertShown = false;
setInterval(() => {
    const s = document.getElementById('srv_val');
    const delayEl = document.getElementById('delay_val');
    if(!s || !s.innerText || !delayEl) return;
    try {
        const p = s.innerText.split(' '), d = p[0].split('/'), t = p[1].split(':');
        const sd = new Date(d[2], d[1]-1, d[0], t[0], t[1], t[2].split('.')[0]);
        const df = Math.floor((new Date() - sd)/1000);

        if (df > 7200) { // 2 saat (7200 saniye) gecikme aşımı kontrolü
            const hours = Math.floor(df / 3600);
            const minutes = Math.floor((df % 3600) / 60);
            const seconds = df % 60;
            delayEl.innerText = `(${hours} saat ${minutes} dakika ${seconds} saniye gecikme)`;

            if(!delayAlertShown) {
                const modal = document.getElementById('delayWarningModal');
                if(modal) modal.style.display = 'flex';
                delayAlertShown = true;
            }
        } else if(df > 2) {
            const hours = Math.floor(df / 3600);
            const minutes = Math.floor((df % 3600) / 60);
            const seconds = df % 60;
            if(hours > 0) delayEl.innerText = `(${hours} saat ${minutes} dakika ${seconds} saniye gecikme)`;
            else delayEl.innerText = `(${minutes} dakika ${seconds} saniye gecikme)`;
        } else {
            delayEl.innerText = "";
        }
    } catch(e){}
}, 1000);
/* EOF static/js/dashboard.js */