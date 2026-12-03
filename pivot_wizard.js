/* static/js/pivot_wizard.js */

const PivotWizard = {
    data: [],
    fields: [],
    config: { rows: [], cols: [], vals: [], filters: [], totalOverrides: {}, rowTotalOverride: 'default', showRowTotals: null, showColTotals: null, rowDateGroups: {} },
    filterStates: {},
    sortState: { field: null, dir: 'asc' },
    activeFilterField: null,
    activeTotalOverrideKey: null,
    activeTotalOverrideScope: 'col',
    activeRowDateField: null,
    initialized: false,

    // Kart Ekleme / Düzenleme Ayarları
    CARD_FOLDER_PATH: '\\\\splktfs\\Aktif Pasif Yonetimi\\Aktif Pasif\\PARA PİYASALARI\\İbrahim Çağlayan\\Dashboard\\static\\js\\PIVOT CARDS',
    CARD_API_HOST: 'http://gmwhzn08nb:5000',
    editingCardId: null,
    editingCardSource: null,
    editingCardTitle: '',
    editingCardNote: '',
    editingCustomLabels: {},
    onCardSavedCallback: null,
    _fallbackDownloadPayload: null,
    _fallbackDownloadFilename: null,

    init() {
        if (!this.initialized) {
            window.addEventListener('click', (e) => {
                const popover = document.getElementById('pivot-filter-popover');
                if (popover && popover.style.display !== 'none') {
                    if (!popover.contains(e.target) && !e.target.closest('.pivot-filter-badge')) {
                        this.closePopover();
                    }
                }
                const totalPopover = document.getElementById('pivot-total-agg-popover');
                if (totalPopover && totalPopover.style.display !== 'none') {
                    if (!totalPopover.contains(e.target) && !e.target.closest('.pivot-total-gear')) {
                        this.closeTotalAggPopover();
                    }
                }
                const rowDatePopover = document.getElementById('pivot-row-date-popover');
                if (rowDatePopover && rowDatePopover.style.display !== 'none') {
                    if (!rowDatePopover.contains(e.target) && !e.target.closest('.pivot-row-date-gear')) {
                        this.closeRowDatePopover();
                    }
                }
            });
            this.initialized = true;
        }
        if (document.getElementById('pivot-overlay')) return;
        const html = `
<div id="pivot-overlay" class="pivot-overlay">
<div class="pivot-modal">
<div class="pivot-header">
<span id="pivot-modal-title">Pivot Sihirbazı</span>
<div class="pivot-header-actions">
<button class="pivot-btn" id="pivot-add-card-btn" style="background:#f1c40f; color:#000;" onclick="PivotWizard.openCardEditor()">Kart Ekle</button>
<button class="pivot-btn pivot-btn-secondary" onclick="PivotWizard.clearAll()">Tümünü Temizle</button>
<button class="pivot-btn pivot-btn-secondary" onclick="PivotWizard.exportToExcel()">Excel'e Çıktı Ver</button>
<button class="pivot-btn pivot-btn-secondary" onclick="PivotWizard.saveTemplate()">Şablon Kaydet</button>
<button class="pivot-btn pivot-btn-secondary" onclick="document.getElementById('pivotFileLoader').click()">Şablon Yükle</button>
<input type="file" id="pivotFileLoader" style="display:none" accept=".json" onchange="PivotWizard.loadTemplate(event)">
<button class="pivot-btn" style="background:#ff4444;" onclick="PivotWizard.close()">Kapat</button>
</div>
</div>
<div class="pivot-body">
<div class="pivot-sidebar">
<div class="pivot-drop-zone-title">TÜM ALANLAR</div>
<div id="pivot-fields" class="pivot-drop-zone" style="flex:1; display:block; overflow-y:auto;" ondragover="event.preventDefault()" ondrop="PivotWizard.onDrop(event, 'fields')"></div>
<div style="display:flex; justify-content:space-between; margin-top:5px; gap:5px;">
<button class="pivot-btn pivot-btn-secondary" style="flex:1; padding:4px; font-size:9px;" onclick="PivotWizard.expandAll()">Tümünü Genişlet</button>
<button class="pivot-btn pivot-btn-secondary" style="flex:1; padding:4px; font-size:9px;" onclick="PivotWizard.collapseAll()">Tümünü Daralt</button>
</div>
<div style="display:flex; justify-content:space-between; margin-top:5px; gap:5px;">
<button id="pivot-btn-row-totals" class="pivot-toggle-btn active" style="flex:1;" onclick="PivotWizard.toggleRowTotals()">Satır Toplamları</button>
<button id="pivot-btn-col-totals" class="pivot-toggle-btn active" style="flex:1;" onclick="PivotWizard.toggleColTotals()">Sütun Toplamları</button>
</div>
</div>
<div class="pivot-main">
<div id="pivot-filters-bar" class="pivot-filters-bar" ondragover="event.preventDefault()" ondrop="PivotWizard.onDrop(event, 'filters')">
<span style="color:#666; font-size:11px; pointer-events:none;">Filtrelemek istediğiniz alanları buraya sürükleyin...</span>
</div>
<div id="pivot-filters-summary" style="font-size:11px; color:#ddd; padding:8px 10px; background:#181818; border-bottom:1px solid #444; display:none;"></div>
<div class="pivot-config-area">
<div>
<div class="pivot-drop-zone-title">SATIRLAR</div>
<div id="pivot-rows" class="pivot-drop-zone" ondragover="event.preventDefault()" ondrop="PivotWizard.onDrop(event, 'rows')"></div>
</div>
<div>
<div class="pivot-drop-zone-title">SÜTUNLAR</div>
<div id="pivot-cols" class="pivot-drop-zone" ondragover="event.preventDefault()" ondrop="PivotWizard.onDrop(event, 'cols')"></div>
</div>
<div>
<div class="pivot-drop-zone-title">DEĞERLER</div>
<div id="pivot-vals" class="pivot-drop-zone" ondragover="event.preventDefault()" ondrop="PivotWizard.onDrop(event, 'vals')"></div>
</div>
</div>
<div class="pivot-table-container">
<table class="pivot-table" id="pivot-table-render"></table>
</div>
</div>
</div>
</div>
<div id="pivot-filter-popover" class="pivot-filter-popover">
<div style="font-weight:bold; color:#f1c40f; font-size:12px; margin-bottom:5px; border-bottom:1px solid #444; display:flex; justify-content:space-between; align-items:center;">
<span id="popover-title">Filtre</span>
<span style="cursor:pointer; color:#ff4444; font-size:14px;" onclick="PivotWizard.closePopover()">✖</span>
</div>
<div style="font-size:10px; color:#aaa;">Gelişmiş Filtre</div>
<select id="popover-op" onchange="PivotWizard.onFilterOpChange()"></select>
<input type="text" id="popover-val1" style="display:none;" placeholder="Örn: 2025-02-01 veya 1000">
<input type="text" id="popover-val2" style="display:none;" placeholder="Bitiş Değeri">
<div style="font-size:10px; color:#aaa; margin-top:5px;">Çoklu Seçim (Checkbox)</div>
<input type="text" id="popover-search" placeholder="Listede Ara..." onkeyup="PivotWizard.searchCheckboxes()">
<div style="display:flex; justify-content:space-between; margin-top:5px; margin-bottom:5px;">
<button class="pivot-btn pivot-btn-secondary" style="padding: 2px 5px; font-size: 9px;" onclick="PivotWizard.toggleAllCheckboxes(true)">Tümünü Seç</button>
<button class="pivot-btn pivot-btn-secondary" style="padding: 2px 5px; font-size: 9px;" onclick="PivotWizard.toggleAllCheckboxes(false)">Tüm Seçimleri Kaldır</button>
</div>
<div id="popover-checkboxes" class="pivot-checkbox-list"></div>
<div style="display:flex; justify-content:space-between; margin-top:5px;">
<button class="pivot-btn pivot-btn-secondary" onclick="PivotWizard.clearFilter()">Filtreyi Temizle</button>
<button class="pivot-btn" onclick="PivotWizard.applyFilter()">Uygula</button>
</div>
</div>
<div id="pivot-total-agg-popover" style="display:none; position:fixed; background:#222; border:1px solid #f1c40f; border-radius:4px; padding:6px; z-index:10005; min-width:140px; box-shadow:0 4px 12px rgba(0,0,0,0.8); flex-direction:column; gap:3px;">
<div style="font-weight:bold; color:#f1c40f; font-size:11px; padding-bottom:4px; margin-bottom:2px; border-bottom:1px solid #444; display:flex; justify-content:space-between; align-items:center;">
<span id="pivot-total-agg-title">Dip Hesaplama</span>
<span style="cursor:pointer; color:#ff4444; font-size:12px;" onclick="PivotWizard.closeTotalAggPopover()">✖</span>
</div>
<div id="pivot-total-agg-options" style="display:flex; flex-direction:column; gap:2px;"></div>
</div>
<div id="pivot-row-date-popover" style="display:none; position:fixed; background:#222; border:1px solid #f1c40f; border-radius:4px; padding:6px; z-index:10005; min-width:150px; box-shadow:0 4px 12px rgba(0,0,0,0.8); flex-direction:column; gap:3px;">
<div style="font-weight:bold; color:#f1c40f; font-size:11px; padding-bottom:4px; margin-bottom:2px; border-bottom:1px solid #444; display:flex; justify-content:space-between; align-items:center;">
<span id="pivot-row-date-title">Tarih Gruplama</span>
<span style="cursor:pointer; color:#ff4444; font-size:12px;" onclick="PivotWizard.closeRowDatePopover()">✖</span>
</div>
<div id="pivot-row-date-options" style="display:flex; flex-direction:column; gap:2px;"></div>
</div>
</div>
<div id="pivot-card-editor-overlay" class="pc-editor-overlay">
<div class="pc-editor-modal">
<div class="pc-editor-header">
<span id="pc-editor-heading">Kart Ekle / Özelleştir</span>
<span style="cursor:pointer; color:#ff4444; font-size:16px;" onclick="PivotWizard.closeCardEditor()">✖</span>
</div>
<div class="pc-editor-body">
<div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
<div class="pc-editor-field">
<label>Kart Başlığı</label>
<input type="text" id="pc-input-title" placeholder="Örn: Günlük Swap Hacmi" oninput="PivotWizard.updateCardEditorPreview()">
</div>
<div class="pc-editor-field">
<label>Kart Notu (i simgesinin üzerine gelince görünür)</label>
<input type="text" id="pc-input-note" placeholder="Opsiyonel açıklama / dipnot..." oninput="PivotWizard.updateCardEditorPreview()">
</div>
</div>
<div style="font-size:10px; color:#aaa;">
İpucu: Önizleme üzerindeki <span style="color:#f1c40f; border-bottom:1px dashed #f1c40f;">altı kesik çizgili başlıkları, Satır Etiketleri ve GENEL TOPLAM</span> metinlerini tıklayarak manuel değiştirebilirsiniz.
</div>
<div id="pc-editor-preview" class="pc-editor-preview-box"></div>
</div>
<div class="pc-editor-footer">
<button class="pivot-btn pivot-btn-secondary" onclick="PivotWizard.resetCustomLabels()">Etiketleri Sıfırla</button>
<button class="pivot-btn pivot-btn-secondary" onclick="PivotWizard.closeCardEditor()">Vazgeç</button>
<button class="pivot-btn" id="pc-save-card-btn" onclick="PivotWizard.saveCard()">Kartı Kaydet</button>
</div>
</div>
</div>
<div id="pivot-card-fallback-overlay" class="pc-editor-overlay" style="z-index:4500;">
<div class="pc-editor-modal" style="width:560px;">
<div class="pc-editor-header" style="background:#7f2a1d; border-bottom-color:#ff5252;">
<span id="pc-fallback-title">Sunucuya Ulaşılamadı (Manuel İşlem)</span>
<span style="cursor:pointer; color:#fff; font-size:16px;" onclick="PivotWizard.closeFallbackModal()">✖</span>
</div>
<div class="pc-editor-body">
<div id="pc-fallback-desc" style="font-size:11px; color:#eee; line-height:1.5;"></div>
<div class="pc-editor-field">
<label>Hedef Klasör Yolu</label>
<div style="display:flex; gap:6px;">
<input type="text" id="pc-fallback-path" readonly style="color:#f1c40f;">
<button class="pivot-btn" type="button" onclick="PivotWizard.copyFallbackPath()">Yolu Kopyala</button>
</div>
</div>
<div id="pc-fallback-extra-actions" style="display:flex; gap:8px; justify-content:flex-end; margin-top:4px;"></div>
</div>
</div>
</div>`;
        document.body.insertAdjacentHTML('beforeend', html);
    },

    escapeHtml(str) {
        return String(str === undefined || str === null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    parseDateSafe(str) {
        if (typeof window.parseCustomDate === 'function') {
            return window.parseCustomDate(str);
        }
        if (!str) return null;
        let clean = String(str).trim().split(' ')[0].split('T')[0];
        let p = clean.split(/[\/\.\-]/);
        if (p.length === 3) {
            if (p[0].length === 4) return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
            return new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0]));
        }
        return null;
    },

    parseRowDate(str) {
        if (str === null || str === undefined || str === '') return null;
        let clean = String(str).trim().split(' ')[0].split('T')[0];
        let p = clean.split(/[\/\.\-]/);
        if (p.length !== 3) return null;
        let y, m, d;
        if (p[0].length === 4) {
            y = Number(p[0]); m = Number(p[1]); d = Number(p[2]);
        } else if (p[2].length === 4) {
            d = Number(p[0]); m = Number(p[1]); y = Number(p[2]);
        } else {
            return null;
        }
        if (isNaN(y) || isNaN(m) || isNaN(d) || m < 1 || m > 12 || d < 1 || d > 31) return null;
        let dt = new Date(y, m - 1, d);
        if (isNaN(dt.getTime())) return null;
        return dt;
    },

    isDateField(field) {
        for (let i = 0; i < this.data.length; i++) {
            let val = this.data[i][field];
            if (val !== null && val !== undefined && String(val).trim() !== '') {
                let sVal = String(val).trim();
                if (/^\d{1,2}[\/\.\-]\d{1,2}[\/\.\-]\d{4}([T\s]\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?)?$/.test(sVal) ||
                    /^\d{4}[\/\.\-]\d{1,2}[\/\.\-]\d{1,2}([T\s]\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?Z?)?$/.test(sVal)) {
                    return this.parseRowDate(sVal) !== null;
                }
                return false;
            }
        }
        return false;
    },

    getISOWeekInfo(date) {
        const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
        const dayNum = d.getUTCDay() || 7;
        d.setUTCDate(d.getUTCDate() + 4 - dayNum);
        const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
        const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
        return { year: d.getUTCFullYear(), week: weekNo };
    },

    formatRowDateGroup(rawVal, mode) {
        if (rawVal === undefined || rawVal === null || String(rawVal).trim() === '') {
            return { label: '(Boş)', sortKey: Infinity };
        }
        const dt = this.parseRowDate(rawVal);
        if (!dt) {
            return { label: String(rawVal), sortKey: null };
        }
        const y = dt.getFullYear();
        const m = dt.getMonth();
        const d = dt.getDate();
        const monthNames = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
        switch (mode) {
            case 'day': {
                const dd = String(d).padStart(2, '0');
                const mm = String(m + 1).padStart(2, '0');
                return { label: `${dd}/${mm}/${y}`, sortKey: y * 10000 + (m + 1) * 100 + d };
            }
            case 'week': {
                const info = this.getISOWeekInfo(dt);
                return { label: `${info.week}. Hafta (${info.year})`, sortKey: info.year * 100 + info.week };
            }
            case 'month': {
                return { label: `${monthNames[m]} ${y}`, sortKey: y * 100 + (m + 1) };
            }
            case 'year': {
                return { label: String(y), sortKey: y };
            }
            default:
                return { label: String(rawVal), sortKey: null };
        }
    },

    detectDataSource() {
        if (this.editingCardSource) return this.editingCardSource;
        const href = (window.location.pathname + ' ' + window.location.href).toLowerCase();
        if (href.includes('listeleme')) return 'swap_listeleme';
        if (href.includes('pp_islemler')) return 'pp_islemler';
        if (href.includes('taahhutlu_islemler')) return 'taahhutlu_islemler';
        if (href.includes('sukuk_depo')) return 'sukuk_depo';
        if (href.includes('eft_pos')) return 'eft_pos';
        if (href.includes('teminat_cagrilari')) return 'teminat_cagrilari';
        if (href.includes('cashflow') || href.includes('cash_flow')) return 'cashflow';
        if (href.includes('swap_performans')) return 'swap_performans';
        if (href.includes('swap_donusleri')) return 'swap_donusleri';
        return 'genel';
    },

    open(data) {
        this.init();
        if (!data || data.length === 0) { alert("Pivot için veri bulunamadı."); return; }
        this.data = data;
        this.fields = Object.keys(data[0]);
        this.editingCardId = null;
        this.editingCardSource = null;
        this.editingCardTitle = '';
        this.editingCardNote = '';
        this.editingCustomLabels = {};
        this.onCardSavedCallback = null;

        if (!this.config.totalOverrides) this.config.totalOverrides = {};
        if (!this.config.rowTotalOverride) this.config.rowTotalOverride = 'default';
        if (this.config.showRowTotals === undefined) this.config.showRowTotals = null;
        if (this.config.showColTotals === undefined) this.config.showColTotals = null;
        if (!this.config.rowDateGroups) this.config.rowDateGroups = {};

        const titleEl = document.getElementById('pivot-modal-title');
        if (titleEl) titleEl.innerText = 'Pivot Sihirbazı';
        const addBtn = document.getElementById('pivot-add-card-btn');
        if (addBtn) addBtn.innerText = 'Kart Ekle';

        document.getElementById('pivot-overlay').style.display = 'block';
        this.refreshZonesUI();
        this.computeAndRender();
    },

    openForCardEdit(cardObj, data, onSavedCallback) {
        this.init();
        if (!data || data.length === 0) { alert("Pivot için veri bulunamadı."); return; }
        this.data = data;
        this.fields = Object.keys(data[0]);
        this.editingCardId = cardObj.id;
        this.editingCardSource = cardObj.source || null;
        this.editingCardTitle = cardObj.title || '';
        this.editingCardNote = cardObj.note || '';
        this.editingCustomLabels = JSON.parse(JSON.stringify(cardObj.customLabels || {}));
        this.onCardSavedCallback = onSavedCallback || null;

        this.config = JSON.parse(JSON.stringify(cardObj.config || { rows: [], cols: [], vals: [], filters: [] }));
        if (!this.config.totalOverrides) this.config.totalOverrides = {};
        if (!this.config.rowTotalOverride) this.config.rowTotalOverride = 'default';
        if (this.config.showRowTotals === undefined) this.config.showRowTotals = null;
        if (this.config.showColTotals === undefined) this.config.showColTotals = null;
        if (!this.config.rowDateGroups) this.config.rowDateGroups = {};
        this.filterStates = JSON.parse(JSON.stringify(cardObj.filterStates || {}));
        this.sortState = JSON.parse(JSON.stringify(cardObj.sortState || { field: null, dir: 'asc' }));

        const titleEl = document.getElementById('pivot-modal-title');
        if (titleEl) titleEl.innerText = `Pivot Sihirbazı — Kart Düzenle (${this.editingCardTitle})`;
        const addBtn = document.getElementById('pivot-add-card-btn');
        if (addBtn) addBtn.innerText = 'Kartı Güncelle';

        document.getElementById('pivot-overlay').style.display = 'block';
        this.refreshZonesUI();
        this.computeAndRender();
    },

    close() {
        document.getElementById('pivot-overlay').style.display = 'none';
        this.closePopover();
        this.closeTotalAggPopover();
        this.closeRowDatePopover();
        this.closeCardEditor();
    },

    closePopover() {
        let p = document.getElementById('pivot-filter-popover');
        if (p) p.style.display = 'none';
    },

    closeTotalAggPopover() {
        let p = document.getElementById('pivot-total-agg-popover');
        if (p) p.style.display = 'none';
    },

    closeRowDatePopover() {
        let p = document.getElementById('pivot-row-date-popover');
        if (p) p.style.display = 'none';
    },

    openRowDatePopover(field, e) {
        e.stopPropagation();
        this.closePopover();
        this.closeTotalAggPopover();
        if (!this.config.rowDateGroups) this.config.rowDateGroups = {};
        this.activeRowDateField = field;

        const current = this.config.rowDateGroups[field] || 'raw';
        const titleEl = document.getElementById('pivot-row-date-title');
        if (titleEl) titleEl.innerText = `${field} (Gruplama)`;

        const options = [
            { id: 'raw', label: 'Varsayılan (Ham)' },
            { id: 'day', label: 'Gün' },
            { id: 'week', label: 'Hafta' },
            { id: 'month', label: 'Ay' },
            { id: 'year', label: 'Yıl' }
        ];

        const optsContainer = document.getElementById('pivot-row-date-options');
        optsContainer.innerHTML = options.map(o => {
            const isSelected = o.id === current;
            const bg = isSelected ? '#004d40' : 'transparent';
            const color = isSelected ? '#00e676' : '#ddd';
            const fw = isSelected ? 'bold' : 'normal';
            return `<div onclick="PivotWizard.setRowDateGroup('${o.id}')" style="padding:4px 8px; font-size:11px; cursor:pointer; border-radius:3px; background:${bg}; color:${color}; font-weight:${fw};" onmouseover="if('${o.id}'!=='${current}') this.style.background='#333'" onmouseout="if('${o.id}'!=='${current}') this.style.background='transparent'">${o.label}</div>`;
        }).join('');

        const p = document.getElementById('pivot-row-date-popover');
        p.style.display = 'flex';
        const rect = e.currentTarget.getBoundingClientRect();
        const popW = p.offsetWidth || 155;
        const popH = p.offsetHeight || 165;

        let top = rect.bottom + 4;
        if (top + popH > window.innerHeight - 10) {
            top = Math.max(10, rect.top - popH - 4);
        }
        let left = rect.left;
        if (left + popW > window.innerWidth - 10) {
            left = Math.max(10, window.innerWidth - popW - 10);
        }
        p.style.top = top + 'px';
        p.style.left = left + 'px';
    },

    setRowDateGroup(mode) {
        if (!this.config.rowDateGroups) this.config.rowDateGroups = {};
        if (this.activeRowDateField) {
            if (mode === 'raw') {
                delete this.config.rowDateGroups[this.activeRowDateField];
            } else {
                this.config.rowDateGroups[this.activeRowDateField] = mode;
            }
        }
        this.closeRowDatePopover();
        this.refreshZonesUI();
        this.computeAndRender();
    },

    isSingleCellPivot(cfg, root, sortedColKeys) {
        const rows = cfg.rows || [];
        const cols = cfg.cols || [];
        const vals = cfg.vals || [];
        if (vals.length !== 1) return false;
        if (rows.length === 0 && cols.length === 0) return true;
        if (rows.length > 0 && root && root.sortedChildren && root.sortedChildren.length === 1) {
            const onlyChild = root.sortedChildren[0];
            const noGrandChildren = !onlyChild.sortedChildren || onlyChild.sortedChildren.length === 0;
            const singleCol = (cols.length === 0) || (sortedColKeys && sortedColKeys.length <= 1);
            if (noGrandChildren && singleCol) return true;
        }
        return false;
    },

    getEffectiveTotalsFlags(cfg, root, sortedColKeys) {
        const singleCell = this.isSingleCellPivot(cfg, root, sortedColKeys);
        const showRow = (cfg.showRowTotals === null || cfg.showRowTotals === undefined) ? !singleCell : !!cfg.showRowTotals;
        const showCol = (cfg.showColTotals === null || cfg.showColTotals === undefined) ? !singleCell : !!cfg.showColTotals;
        return { showRow, showCol, singleCell };
    },

    toggleRowTotals() {
        const flags = this.getEffectiveTotalsFlags(this.config, this._lastRoot, this.sortedColKeys || []);
        this.config.showRowTotals = !flags.showRow;
        this.computeAndRender();
    },

    toggleColTotals() {
        const flags = this.getEffectiveTotalsFlags(this.config, this._lastRoot, this.sortedColKeys || []);
        this.config.showColTotals = !flags.showCol;
        this.computeAndRender();
    },

    updateTotalsButtonsUI(showRow, showCol) {
        const btnRow = document.getElementById('pivot-btn-row-totals');
        const btnCol = document.getElementById('pivot-btn-col-totals');
        if (btnRow) btnRow.classList.toggle('active', !!showRow);
        if (btnCol) btnCol.classList.toggle('active', !!showCol);
    },

    openTotalAggPopover(colKey, field, e, scope = 'col') {
        e.stopPropagation();
        this.closePopover();
        this.closeRowDatePopover();
        if (!this.config.totalOverrides) this.config.totalOverrides = {};
        this.activeTotalOverrideScope = scope;

        let current = 'default';
        if (scope === 'row') {
            this.activeTotalOverrideKey = '__rowTotal';
            current = this.config.rowTotalOverride || 'default';
            const titleEl = document.getElementById('pivot-total-agg-title');
            if (titleEl) titleEl.innerText = 'Satır Toplamı';
        } else {
            const key = `${colKey}|||${field}`;
            this.activeTotalOverrideKey = key;
            current = this.config.totalOverrides[key] || 'default';
            const titleEl = document.getElementById('pivot-total-agg-title');
            if (titleEl) titleEl.innerText = 'Dip Hesaplama';
        }

        const options = [
            { id: 'default', label: 'Varsayılan' },
            { id: 'sum', label: 'Toplam' },
            { id: 'avg', label: 'Ortalama' },
            { id: 'min', label: 'Min' },
            { id: 'max', label: 'Max' },
            { id: 'count', label: 'Say' },
            { id: 'blank', label: 'Boş bırak' }
        ];

        const optsContainer = document.getElementById('pivot-total-agg-options');
        optsContainer.innerHTML = options.map(o => {
            const isSelected = o.id === current;
            const bg = isSelected ? '#004d40' : 'transparent';
            const color = isSelected ? '#00e676' : '#ddd';
            const fw = isSelected ? 'bold' : 'normal';
            return `<div onclick="PivotWizard.setTotalAgg('${o.id}')" style="padding:4px 8px; font-size:11px; cursor:pointer; border-radius:3px; background:${bg}; color:${color}; font-weight:${fw};" onmouseover="if('${o.id}'!=='${current}') this.style.background='#333'" onmouseout="if('${o.id}'!=='${current}') this.style.background='transparent'">${o.label}</div>`;
        }).join('');

        const p = document.getElementById('pivot-total-agg-popover');
        p.style.display = 'flex';
        const rect = e.currentTarget.getBoundingClientRect();
        const popW = p.offsetWidth || 150;
        const popH = p.offsetHeight || 200;

        let top = rect.bottom + 4;
        if (top + popH > window.innerHeight - 10) {
            top = Math.max(10, rect.top - popH - 4);
        }
        let left = rect.left;
        if (left + popW > window.innerWidth - 10) {
            left = Math.max(10, window.innerWidth - popW - 10);
        }
        p.style.top = top + 'px';
        p.style.left = left + 'px';
    },

    setTotalAgg(type) {
        if (!this.config.totalOverrides) this.config.totalOverrides = {};
        if (this.activeTotalOverrideScope === 'row') {
            this.config.rowTotalOverride = type;
        } else if (this.activeTotalOverrideKey) {
            if (type === 'default') {
                delete this.config.totalOverrides[this.activeTotalOverrideKey];
            } else {
                this.config.totalOverrides[this.activeTotalOverrideKey] = type;
            }
        }
        this.closeTotalAggPopover();
        this.computeAndRender();
    },

    onDrop(e, targetZone) {
        let field = e.dataTransfer.getData('text/plain');
        if (!field) return;
        if (targetZone === 'fields') return;
        if (targetZone === 'filters') {
            if (!this.config.filters.includes(field)) this.config.filters.push(field);
        } else {
            this.config.rows = this.config.rows.filter(f => f !== field);
            this.config.cols = this.config.cols.filter(f => f !== field);
            this.config.vals = this.config.vals.filter(v => v.field !== field);
            if (targetZone !== 'rows' && this.config.rowDateGroups) {
                delete this.config.rowDateGroups[field];
            }
            if (targetZone === 'vals') {
                this.config.vals.push({ field: field, type: 'sum', weightFields: [] });
            } else {
                this.config[targetZone].push(field);
            }
        }
        this.refreshZonesUI();
        this.computeAndRender();
    },

    removeField(field, zone) {
        if (zone === 'vals') {
            this.config[zone] = this.config[zone].filter(v => v.field !== field);
            if (this.config.totalOverrides) {
                Object.keys(this.config.totalOverrides).forEach(k => {
                    if (k.endsWith(`|||${field}`)) delete this.config.totalOverrides[k];
                });
            }
        } else {
            this.config[zone] = this.config[zone].filter(f => f !== field);
            if (zone === 'rows' && this.config.rowDateGroups) {
                delete this.config.rowDateGroups[field];
            }
        }
        if (zone === 'filters') {
            delete this.filterStates[field];
        }
        this.refreshZonesUI();
        this.computeAndRender();
    },

    changeAgg(field, type) {
        let obj = this.config.vals.find(v => v.field === field);
        if (obj) {
            obj.type = type;
            if (type === 'wavg' && (!obj.weightFields || obj.weightFields.length === 0)) {
                setTimeout(() => this.selectWeights(field), 100);
            }
        }
        this.refreshZonesUI();
        this.computeAndRender();
    },

    selectWeights(field) {
        let v = this.config.vals.find(x => x.field === field);
        let current = (v.weightFields || []).join(', ');
        let input = prompt(
            "Ağırlıklı Ortalama Kriterleri (Virgülle ayırarak yazın)\nÖrn: Miktar, Kur\n\nMevcut Alanlar:\n" + this.fields.join(', '),
            current
        );
        if (input !== null) {
            v.weightFields = input.split(',').map(s => s.trim()).filter(s => this.fields.includes(s));
            this.refreshZonesUI();
            this.computeAndRender();
        }
    },

    refreshZonesUI() {
        let fHtml = '';
        this.fields.forEach(f => {
            fHtml += `<div class="pivot-item" draggable="true" ondragstart="event.dataTransfer.setData('text/plain', '${f}')" style="display:block; width:100%; box-sizing:border-box; text-align:left; margin-bottom:4px;">${f}</div>`;
        });
        document.getElementById('pivot-fields').innerHTML = fHtml;
        document.getElementById('pivot-cols').innerHTML = this.config.cols.map(f => this.buildDraggableItem(f, 'cols')).join('');
        document.getElementById('pivot-rows').innerHTML = this.config.rows.map(f => this.buildDraggableItem(f, 'rows')).join('');
        document.getElementById('pivot-vals').innerHTML = this.config.vals.map(v => {
            let aggSelect = `<select onchange="PivotWizard.changeAgg('${v.field}', this.value)">
<option value="sum" ${v.type==='sum'?'selected':''}>Toplam</option>
<option value="avg" ${v.type==='avg'?'selected':''}>Ortalama</option>
<option value="wavg" ${v.type==='wavg'?'selected':''}>Ağ. Ort.</option>
<option value="count" ${v.type==='count'?'selected':''}>Say</option>
<option value="unique" ${v.type==='unique'?'selected':''}>Eşsiz Say</option>
</select>`;
            let weightTitle = (v.weightFields && v.weightFields.length > 0) ? `Kriterler: ${v.weightFields.join(', ')}` : 'Ağırlık Kriterini Seç';
            let weightBtn = v.type === 'wavg' ? `<button onclick="PivotWizard.selectWeights('${v.field}')" style="background:#444; border:1px solid #777; color:#f1c40f; font-size:10px; margin-left:3px; cursor:pointer; padding:0 3px;" title="${weightTitle}">⚙️</button>` : '';
            return `<div class="pivot-item" draggable="true" ondragstart="event.dataTransfer.setData('text/plain', '${v.field}')">
                ${v.field} ${aggSelect} ${weightBtn} <span class="close-icon" onclick="PivotWizard.removeField('${v.field}', 'vals')">&times;</span>
</div>`;
        }).join('');
        this.renderFilterBar();
    },

    buildDraggableItem(field, zone) {
        const fEsc = String(field).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        let dateGearHtml = '';
        if (zone === 'rows' && this.isDateField(field)) {
            const gMode = (this.config.rowDateGroups && this.config.rowDateGroups[field]) || 'raw';
            const shortMap = { day: 'Gün', week: 'Hafta', month: 'Ay', year: 'Yıl' };
            const fullMap = { raw: 'Varsayılan (Ham)', day: 'Gün', week: 'Hafta', month: 'Ay', year: 'Yıl' };
            const badgeText = gMode !== 'raw' ? ` (${shortMap[gMode]})` : '';
            const gearStyle = gMode !== 'raw'
                ? 'color:#f1c40f; font-size:10px; margin-left:5px; cursor:pointer; font-weight:bold; user-select:none;'
                : 'font-size:10px; margin-left:5px; cursor:pointer; opacity:0.85; user-select:none;';
            dateGearHtml = `<span class="pivot-row-date-gear" style="${gearStyle}" title="Tarih Gruplama: ${fullMap[gMode] || 'Varsayılan'}" onclick="PivotWizard.openRowDatePopover('${fEsc}', event)">${badgeText} ⚙️</span>`;
        }
        return `<div class="pivot-item" draggable="true" ondragstart="event.dataTransfer.setData('text/plain', '${fEsc}')">${field}${dateGearHtml}<span class="close-icon" onclick="PivotWizard.removeField('${fEsc}', '${zone}')">&times;</span></div>`;
    },

    getOpText(op, v1, v2) {
        const map = {
            'today': 'bugün', 'yesterday': 'dün', 'tomorrow': 'yarın',
            'this_week': 'bu hafta', 'last_week': 'geçen hafta', 'next_week': 'önümüzdeki hafta',
            'this_month': 'bu ay', 'last_month': 'geçen ay', 'next_month': 'önümüzdeki ay',
            'this_year': 'bu yıl', 'last_year': 'geçen yıl', 'next_year': 'önümüzdeki yıl',
            '>': `büyüktür ${v1}`, '<': `küçüktür ${v1}`, '=': `eşittir '${v1}'`,
            '>=': `büyük eşittir ${v1}`, '<=': `küçük eşittir ${v1}`, '!=': `eşit değildir '${v1}'`,
            'between': `${v1} ile ${v2} arasında`,
            'contains': `içerir '${v1}'`, 'not_contains': `içermez '${v1}'`,
            'starts_with': `'${v1}' ile başlar`, 'not_starts_with': `'${v1}' ile başlamaz`,
            'ends_with': `'${v1}' ile biter`, 'not_ends_with': `'${v1}' ile bitmez`
        };
        return map[op] || op;
    },

    renderFilterBar() {
        let bar = document.getElementById('pivot-filters-bar');
        let sumDiv = document.getElementById('pivot-filters-summary');
        if (this.config.filters.length === 0) {
            bar.innerHTML = '<span style="color:#666; font-size:11px; pointer-events:none;">Filtrelemek istediğiniz alanları buraya sürükleyin...</span>';
            if (sumDiv) sumDiv.style.display = 'none';
            return;
        }
        bar.innerHTML = '';
        let summaries = [];
        this.config.filters.forEach(f => {
            let state = this.filterStates[f];
            let isActive = state && (state.op !== 'none' || (state.checks && state.checks.length > 0));
            let bg = isActive ? 'background:#f1c40f; color:#000; font-weight:bold;' : '';
            bar.innerHTML += `
<div class="pivot-filter-badge" style="${bg}">
<span onclick="PivotWizard.openPopover('${f}', event)" style="cursor:pointer; flex:1;">${f} ${isActive ? '(Aktif)' : '▼'}</span>
<span class="close-icon" style="margin-left:5px; color:${isActive?'#d32f2f':'#ff4444'}; font-size: 14px;" onclick="PivotWizard.removeField('${f}', 'filters')">&times;</span>
</div>`;
            if (isActive) {
                let parts = [];
                if (state.checks && state.checks.length > 0) {
                    if (state.checks.length > 10) {
                        parts.push(`Çoklu seçim yapıldı`);
                    } else {
                        parts.push(`şöyledir: '${state.checks.join("', '")}'`);
                    }
                }
                if (state.op && state.op !== 'none') {
                    parts.push(this.getOpText(state.op, state.val1, state.val2));
                }
                if (parts.length > 0) {
                    summaries.push(`<span style="color:#f1c40f;">'${f}'</span> ${parts.join(' VE ')}`);
                }
            }
        });
        if (sumDiv) {
            if (summaries.length > 0) {
                sumDiv.innerHTML = `<div style="margin-bottom:4px; font-weight:bold; color:#00e676; font-size:12px;">Aktif Filtreler:</div><div style="display:flex; flex-direction:column; gap:3px;">` + summaries.map(s => `<span>- ${s}</span>`).join('') + `</div>`;
                sumDiv.style.display = 'block';
            } else {
                sumDiv.innerHTML = '';
                sumDiv.style.display = 'none';
            }
        }
    },

    detectType(field) {
        let isDate = false; let isNum = false;
        for (let i = 0; i < this.data.length; i++) {
            let val = this.data[i][field];
            if (val !== null && val !== undefined && val !== '') {
                let sVal = String(val).trim();
                if (/^\d{1,2}[\/\.\-]\d{1,2}[\/\.\-]\d{4}([T\s]\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?)?$/.test(sVal) || /^\d{4}[\/\.\-]\d{1,2}[\/\.\-]\d{1,2}([T\s]\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?Z?)?$/.test(sVal)) {
                    isDate = true;
                } else {
                    let cleanNum = sVal.replace(/\./g, '').replace(',', '.');
                    if (!isNaN(parseFloat(cleanNum)) && isFinite(cleanNum)) {
                        isNum = true;
                    }
                }
                break;
            }
        }
        return isDate ? 'date' : (isNum ? 'number' : 'text');
    },

    openPopover(field, e) {
        this.closeTotalAggPopover();
        this.closeRowDatePopover();
        this.activeFilterField = field;
        let p = document.getElementById('pivot-filter-popover');
        let type = this.detectType(field);
        document.getElementById('popover-title').innerText = field + " Filtresi";
        let op = document.getElementById('popover-op');
        let opts = `<option value="none">-- Seçiniz --</option>`;
        if (type === 'date') {
            opts += `<option value="today">Bugün</option><option value="yesterday">Dün</option><option value="tomorrow">Yarın</option>
<option value="this_week">Bu Hafta</option><option value="last_week">Geçen Hafta</option><option value="next_week">Önümüzdeki Hafta</option>
<option value="this_month">Bu Ay</option><option value="last_month">Geçen Ay</option><option value="next_month">Önümüzdeki Ay</option>
<option value="this_year">Bu Yıl</option><option value="last_year">Geçen Yıl</option><option value="next_year">Önümüzdeki Yıl</option>
<option value="between">Tarih Aralığı (Tarih Seç)</option>`;
        } else if (type === 'number') {
            opts += `<option value=">">Büyüktür (>)</option><option value="<">Küçüktür (<)</option>
<option value="=">Eşittir (=)</option><option value=">=">Büyük Eşittir (>=)</option>
<option value="<=">Küçük Eşittir (<=)</option><option value="!=">Eşit Değildir (!=)</option>
<option value="between">Arasında (Aralık Seç)</option>`;
        } else {
            opts += `<option value="contains">İçerir</option><option value="not_contains">İçermez</option><option value="=">Birebir Eşittir</option>
<option value="starts_with">İle Başlar</option><option value="not_starts_with">İle Başlamaz</option>
<option value="ends_with">İle Biter</option><option value="not_ends_with">İle Bitmez</option>`;
        }
        op.innerHTML = opts;
        let state = this.filterStates[field] || { op: 'none', val1: '', val2: '', checks: [] };
        op.value = state.op;
        document.getElementById('popover-val1').value = state.val1 || '';
        document.getElementById('popover-val2').value = state.val2 || '';
        document.getElementById('popover-search').value = '';
        let uniqueVals = new Set();
        this.data.forEach(r => {
            let v = r[field];
            if (v !== null && v !== undefined && v !== '') uniqueVals.add(String(v));
        });
        let arr = Array.from(uniqueVals).sort();
        let html = '';
        let hasSavedChecks = state.checks && state.checks.length > 0;
        arr.forEach(val => {
            let isChecked = !hasSavedChecks || state.checks.includes(val);
            html += `<label style="font-size:11px; color:#ccc; display:flex; align-items:center; gap:5px; margin:0; cursor:pointer;">
<input type="checkbox" value="${this.escapeHtml(val)}" ${isChecked ? 'checked' : ''} style="width:auto; margin:0;"> ${this.escapeHtml(val)}
</label>`;
        });
        document.getElementById('popover-checkboxes').innerHTML = html;
        p.style.display = 'flex';
        const rect = e.currentTarget.getBoundingClientRect();
        p.style.top = (rect.bottom + 5) + 'px';
        p.style.left = rect.left + 'px';
        this.onFilterOpChange();
    },

    searchCheckboxes() {
        let q = document.getElementById('popover-search').value.toLowerCase();
        let labels = document.querySelectorAll('#popover-checkboxes label');
        labels.forEach(lbl => {
            lbl.style.display = lbl.innerText.toLowerCase().includes(q) ? 'flex' : 'none';
        });
    },

    toggleAllCheckboxes(state) {
        let labels = document.querySelectorAll('#popover-checkboxes label');
        labels.forEach(lbl => {
            if (lbl.style.display !== 'none') {
                let cb = lbl.querySelector('input[type="checkbox"]');
                if (cb) cb.checked = state;
            }
        });
    },

    onFilterOpChange() {
        let op = document.getElementById('popover-op').value;
        let v1 = document.getElementById('popover-val1');
        let v2 = document.getElementById('popover-val2');
        if (op === 'between') {
            v1.style.display = 'block'; v2.style.display = 'block';
        } else if (op === 'none' || ["today", "yesterday", "tomorrow", "this_week", "last_week", "next_week", "this_month", "last_month", "next_month", "this_year", "last_year", "next_year"].includes(op)) {
            v1.style.display = 'none'; v2.style.display = 'none';
        } else {
            v1.style.display = 'block'; v2.style.display = 'none';
        }
    },

    applyFilter() {
        let allCbs = document.querySelectorAll('#popover-checkboxes input[type="checkbox"]');
        let checkedCbs = document.querySelectorAll('#popover-checkboxes input[type="checkbox"]:checked');
        let checks = [];
        if (checkedCbs.length < allCbs.length) {
            checkedCbs.forEach(cb => checks.push(cb.value));
        }
        const opVal = document.getElementById('popover-op').value;
        if (opVal === 'none' && checks.length === 0) {
            delete this.filterStates[this.activeFilterField];
        } else {
            this.filterStates[this.activeFilterField] = {
                op: opVal,
                val1: document.getElementById('popover-val1').value,
                val2: document.getElementById('popover-val2').value,
                checks: checks
            };
        }
        this.closePopover();
        this.renderFilterBar();
        this.computeAndRender();
    },

    clearFilter() {
        delete this.filterStates[this.activeFilterField];
        this.closePopover();
        this.renderFilterBar();
        this.computeAndRender();
    },

    getDateRange(op) {
        let start = new Date(); start.setHours(0, 0, 0, 0);
        let end = new Date(start);
        const day = start.getDay() || 7;
        switch (op) {
            case 'today': break;
            case 'yesterday': start.setDate(start.getDate() - 1); end.setDate(end.getDate() - 1); break;
            case 'tomorrow': start.setDate(start.getDate() + 1); end.setDate(end.getDate() + 1); break;
            case 'this_week': start.setDate(start.getDate() - day + 1); end.setDate(start.getDate() + 6); break;
            case 'last_week': start.setDate(start.getDate() - day - 6); end.setDate(start.getDate() + 6); break;
            case 'next_week': start.setDate(start.getDate() - day + 8); end.setDate(start.getDate() + 6); break;
            case 'this_month': start.setDate(1); end.setMonth(end.getMonth() + 1, 0); break;
            case 'last_month': start.setMonth(start.getMonth() - 1, 1); end.setDate(0); break;
            case 'next_month': start.setMonth(start.getMonth() + 1, 1); end.setMonth(end.getMonth() + 2, 0); break;
            case 'this_year': start.setMonth(0, 1); end.setMonth(11, 31); break;
            case 'last_year': start.setFullYear(start.getFullYear() - 1, 0, 1); end.setFullYear(end.getFullYear() - 1, 11, 31); break;
            case 'next_year': start.setFullYear(start.getFullYear() + 1, 0, 1); end.setFullYear(end.getFullYear() + 1, 11, 31); break;
        }
        return { start, end };
    },

    checkFilterWithStates(row, filterStates) {
        for (let key in filterStates) {
            let f = filterStates[key];
            if (!f) continue;
            let val = row[key];
            if (val === undefined || val === null) val = '';
            let sVal = String(val);
            if (f.checks && f.checks.length > 0 && !f.checks.includes(sVal)) return false;
            if (f.op && f.op !== 'none') {
                if (["today", "yesterday", "tomorrow", "this_week", "last_week", "next_week", "this_month", "last_month", "next_month", "this_year", "last_year", "next_year"].includes(f.op)) {
                    let d = this.parseDateSafe(sVal);
                    if (!d) return false;
                    let range = this.getDateRange(f.op);
                    if (d < range.start || d > range.end) return false;
                    continue;
                }
                let num = parseFloat(sVal.replace(/\./g, '').replace(',', '.'));
                let v1 = parseFloat(String(f.val1).replace(/\./g, '').replace(',', '.'));
                let v2 = parseFloat(String(f.val2).replace(/\./g, '').replace(',', '.'));
                if (f.op === 'between' && String(f.val1).includes('-')) {
                    let d = this.parseDateSafe(sVal);
                    let d1 = new Date(f.val1); let d2 = new Date(f.val2);
                    if (!d || d < d1 || d > d2) return false;
                    continue;
                }
                switch (f.op) {
                    case '>': if (isNaN(num) || num <= v1) return false; break;
                    case '<': if (isNaN(num) || num >= v1) return false; break;
                    case '=':
                        if (!isNaN(num) && !isNaN(v1)) { if (num !== v1) return false; }
                        else { if (sVal.toLowerCase() !== String(f.val1).toLowerCase()) return false; }
                        break;
                    case '>=': if (isNaN(num) || num < v1) return false; break;
                    case '<=': if (isNaN(num) || num > v1) return false; break;
                    case '!=': if (!isNaN(num) && !isNaN(v1)) { if (num === v1) return false; } else { if (sVal.toLowerCase() === String(f.val1).toLowerCase()) return false; } break;
                    case 'between': if (isNaN(num) || num < v1 || num > v2) return false; break;
                    case 'contains': if (!sVal.toLowerCase().includes(String(f.val1).toLowerCase())) return false; break;
                    case 'not_contains': if (sVal.toLowerCase().includes(String(f.val1).toLowerCase())) return false; break;
                    case 'starts_with': if (!sVal.toLowerCase().startsWith(String(f.val1).toLowerCase())) return false; break;
                    case 'not_starts_with': if (sVal.toLowerCase().startsWith(String(f.val1).toLowerCase())) return false; break;
                    case 'ends_with': if (!sVal.toLowerCase().endsWith(String(f.val1).toLowerCase())) return false; break;
                    case 'not_ends_with': if (sVal.toLowerCase().endsWith(String(f.val1).toLowerCase())) return false; break;
                }
            }
        }
        return true;
    },

    checkFilter(row) {
        return this.checkFilterWithStates(row, this.filterStates);
    },

    buildPivotTree(data, cfg, filterStates, sortState) {
        let filtered = (data || []).filter(r => this.checkFilterWithStates(r, filterStates || {}));
        const root = { key: 'Genel Toplam', children: {}, aggregates: {}, isRoot: true };
        const uniqueColKeys = new Set();
        const colField = (cfg.cols || [])[0];
        const vals = cfg.vals || [];
        const rows = cfg.rows || [];
        const rowDateGroups = cfg.rowDateGroups || {};

        const applyAggLocal = (aggContainer, colKey, row) => {
            if (!aggContainer[colKey]) aggContainer[colKey] = {};
            vals.forEach(v => {
                if (!aggContainer[colKey][v.field]) {
                    aggContainer[colKey][v.field] = { sum: 0, count: 0, min: Infinity, max: -Infinity, wSum: 0, wWeightSum: 0, set: new Set() };
                }
                let val = parseFloat(String(row[v.field]).replace(/\./g, '').replace(',', '.')) || 0;
                let d = aggContainer[colKey][v.field];
                d.sum += val;
                d.count++;
                if (val < d.min) d.min = val;
                if (val > d.max) d.max = val;
                if (v.type === 'unique') d.set.add(row[v.field]);
                if (v.type === 'wavg') {
                    let weight = 1;
                    if (v.weightFields && v.weightFields.length > 0) {
                        v.weightFields.forEach(wf => {
                            let wVal = parseFloat(String(row[wf]).replace(/\./g, '').replace(',', '.')) || 0;
                            weight *= wVal;
                        });
                    }
                    d.wSum += (val * weight);
                    d.wWeightSum += weight;
                }
            });
        };

        const aggregateNodeLocal = (node, row) => {
            applyAggLocal(node.aggregates, '__total', row);
            if (colField) {
                let colVal = row[colField];
                if (colVal === undefined || colVal === null || colVal === '') colVal = '(Boş)';
                applyAggLocal(node.aggregates, colVal, row);
                uniqueColKeys.add(colVal);
            }
        };

        filtered.forEach(row => {
            let current = root;
            aggregateNodeLocal(current, row);
            rows.forEach(rowField => {
                let rawVal = row[rowField];
                let val;
                let sortKey = null;
                const dateMode = rowDateGroups[rowField];
                if (dateMode && dateMode !== 'raw') {
                    const grouped = this.formatRowDateGroup(rawVal, dateMode);
                    val = grouped.label;
                    sortKey = grouped.sortKey;
                } else {
                    val = rawVal;
                    if (val === undefined || val === null || val === '') val = '(Boş)';
                }
                if (!current.children[val]) current.children[val] = { key: val, sortKey: sortKey, children: {}, aggregates: {} };
                current = current.children[val];
                aggregateNodeLocal(current, row);
            });
        });

        const sortedColKeys = Array.from(uniqueColKeys).sort();
        this.sortTreeWithState(root, cfg, sortState || { field: null, dir: 'asc' });
        return { root, sortedColKeys };
    },

    computeAndRender() {
        if (this.config.rows.length === 0 && this.config.cols.length === 0 && this.config.vals.length === 0) {
            document.getElementById('pivot-table-render').innerHTML = `<tr><td style="text-align:center; padding:40px; color:#aaa; font-size:12px;">Lütfen pivot tablo oluşturmak için sol menüdeki alanları SATIRLAR, SÜTUNLAR veya DEĞERLER kutularına sürükleyin.</td></tr>`;
            this._lastRoot = null;
            this.sortedColKeys = [];
            this.updateTotalsButtonsUI(true, true);
            return;
        }
        const res = this.buildPivotTree(this.data, this.config, this.filterStates, this.sortState);
        this._lastRoot = res.root;
        this.sortedColKeys = res.sortedColKeys;
        this.renderPivotHTML(res.root);
    },

    getAggFinal(node, colKey, valField, type) {
        if (!node.aggregates[colKey] || !node.aggregates[colKey][valField]) return 0;
        let d = node.aggregates[colKey][valField];
        switch (type) {
            case 'sum': return d.sum;
            case 'avg': return d.count > 0 ? d.sum / d.count : 0;
            case 'min': return d.count > 0 && d.min !== Infinity ? d.min : 0;
            case 'max': return d.count > 0 && d.max !== -Infinity ? d.max : 0;
            case 'count': return d.count;
            case 'unique': return d.set.size;
            case 'wavg': return d.wWeightSum !== 0 ? d.wSum / d.wWeightSum : 0;
            default: return d.sum;
        }
    },

    getRowTotalFinal(node, valObj, cfg, sortedColKeys) {
        const override = (cfg && cfg.rowTotalOverride) || 'default';
        if (override === 'blank') return null;
        if (override === 'default') {
            return this.getAggFinal(node, '__total', valObj.field, valObj.type);
        }
        if (sortedColKeys && sortedColKeys.length > 0) {
            let colVals = [];
            sortedColKeys.forEach(ck => {
                if (node.aggregates[ck] && node.aggregates[ck][valObj.field] && node.aggregates[ck][valObj.field].count > 0) {
                    colVals.push(this.getAggFinal(node, ck, valObj.field, valObj.type));
                }
            });
            if (colVals.length === 0) return 0;
            switch (override) {
                case 'sum': return colVals.reduce((a, b) => a + b, 0);
                case 'avg': return colVals.reduce((a, b) => a + b, 0) / colVals.length;
                case 'min': return Math.min(...colVals);
                case 'max': return Math.max(...colVals);
                case 'count': return colVals.length;
                default: return this.getAggFinal(node, '__total', valObj.field, valObj.type);
            }
        }
        return this.getAggFinal(node, '__total', valObj.field, override);
    },

    getGrandTotalFinal(root, colKey, valObj, cfgOverride) {
        const cfg = cfgOverride || this.config;
        const key = `${colKey}|||${valObj.field}`;
        const override = (cfg.totalOverrides && cfg.totalOverrides[key]) || 'default';
        if (override === 'blank') return null;
        if (override === 'default') {
            return this.getAggFinal(root, colKey, valObj.field, valObj.type);
        }
        if (root.sortedChildren && root.sortedChildren.length > 0) {
            let childVals = [];
            root.sortedChildren.forEach(child => {
                if (child.aggregates[colKey] && child.aggregates[colKey][valObj.field] && child.aggregates[colKey][valObj.field].count > 0) {
                    childVals.push(this.getAggFinal(child, colKey, valObj.field, valObj.type));
                }
            });
            if (childVals.length === 0) return 0;
            switch (override) {
                case 'sum': return childVals.reduce((a, b) => a + b, 0);
                case 'avg': return childVals.reduce((a, b) => a + b, 0) / childVals.length;
                case 'min': return Math.min(...childVals);
                case 'max': return Math.max(...childVals);
                case 'count': return childVals.length;
                default: return this.getAggFinal(root, colKey, valObj.field, valObj.type);
            }
        }
        return this.getAggFinal(root, colKey, valObj.field, override);
    },

    formatNum(v) {
        if (v === null || v === undefined) return '';
        return v === 0 ? '-' : v.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    buildGrandTotalCellHTML(root, colKey, valObj, extraClass = '') {
        const val = this.getGrandTotalFinal(root, colKey, valObj, this.config);
        const key = `${colKey}|||${valObj.field}`;
        const override = (this.config.totalOverrides && this.config.totalOverrides[key]) || 'default';
        const shortLabels = { sum: 'Top.', avg: 'Ort.', min: 'Min', max: 'Max', count: 'Say', blank: 'Boş' };
        const fullLabels = { default: 'Varsayılan', sum: 'Toplam', avg: 'Ortalama', min: 'Min', max: 'Max', count: 'Say', blank: 'Boş bırak' };

        const ckEsc = String(colKey).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        const fEsc = String(valObj.field).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        const badgeText = override !== 'default' ? `(${shortLabels[override] || override}) ` : '';
        const gearStyle = override !== 'default'
            ? 'color:#f1c40f; font-size:10px; margin-left:4px; cursor:pointer; font-weight:bold; user-select:none;'
            : 'font-size:10px; margin-left:4px; cursor:pointer; opacity:0.8; user-select:none;';

        const valStr = override === 'blank' ? '' : this.formatNum(val);
        return `<td class="pivot-val-num ${extraClass}">${valStr}<span class="pivot-total-gear" style="${gearStyle}" title="Dip Hesaplama: ${fullLabels[override] || 'Varsayılan'}" onclick="PivotWizard.openTotalAggPopover('${ckEsc}', '${fEsc}', event, 'col')">${badgeText}⚙️</span></td>`;
    },

    setSort(colKey, fieldKey) {
        if (this.sortState.colKey === colKey && this.sortState.field === fieldKey) {
            this.sortState.dir = this.sortState.dir === 'asc' ? 'desc' : 'asc';
        } else {
            this.sortState.colKey = colKey;
            this.sortState.field = fieldKey;
            this.sortState.dir = 'desc';
        }
        this.computeAndRender();
    },

    sortTreeWithState(node, cfg, sortState) {
        if (!node.children || Object.keys(node.children).length === 0) {
            node.sortedChildren = [];
            return;
        }
        let arr = Object.values(node.children);
        let dir = sortState.dir === 'asc' ? 1 : -1;
        if (sortState.field === '__rowLabels') {
            arr.sort((a, b) => {
                if (typeof a.sortKey === 'number' && typeof b.sortKey === 'number') {
                    return (a.sortKey > b.sortKey ? 1 : (a.sortKey < b.sortKey ? -1 : 0)) * dir;
                }
                let numA = parseFloat(String(a.key).replace(/\./g, '').replace(',', '.'));
                let numB = parseFloat(String(b.key).replace(/\./g, '').replace(',', '.'));
                if (!isNaN(numA) && !isNaN(numB)) return (numA > numB ? 1 : (numA < numB ? -1 : 0)) * dir;
                return String(a.key).localeCompare(String(b.key)) * dir;
            });
        } else if (sortState.field) {
            let cK = sortState.colKey;
            let fK = sortState.field;
            let type = (cfg.vals || []).find(v => v.field === fK)?.type || 'sum';
            arr.sort((a, b) => {
                let vA = this.getAggFinal(a, cK, fK, type);
                let vB = this.getAggFinal(b, cK, fK, type);
                return (vA > vB ? 1 : (vA < vB ? -1 : 0)) * dir;
            });
        } else {
            arr.sort((a, b) => {
                if (typeof a.sortKey === 'number' && typeof b.sortKey === 'number') {
                    return a.sortKey - b.sortKey;
                }
                return String(a.key).localeCompare(String(b.key));
            });
        }
        node.sortedChildren = arr;
        arr.forEach(c => this.sortTreeWithState(c, cfg, sortState));
    },

    renderPivotHTML(root) {
        let t = document.getElementById('pivot-table-render');
        let html = [];
        let flags = this.getEffectiveTotalsFlags(this.config, root, this.sortedColKeys);
        this.updateTotalsButtonsUI(flags.showRow, flags.showCol);

        let rowSortIco = (this.sortState.field === '__rowLabels') ? (this.sortState.dir === 'asc' ? '▲' : '▼') : '↕';
        let hasCols = this.config.cols.length > 0;
        let showRightTotal = hasCols && flags.showRow;
        let rowspan = hasCols ? 2 : 1;

        if (this.config.rows.length === 0 && !hasCols && this.config.vals.length === 1 && !flags.showCol) {
            const v = this.config.vals[0];
            let displayType = v.type === 'wavg' ? 'Ağ.Ort.' : v.type;
            html.push(`<thead><tr><th style="color:#00e676; text-align:center;">${v.field} (${displayType})</th></tr></thead>`);
            html.push(`<tbody><tr><td class="pivot-val-num" style="text-align:center !important; font-size:15px; padding:14px 24px;">${this.formatNum(this.getAggFinal(root, '__total', v.field, v.type))}</td></tr></tbody>`);
            t.innerHTML = html.join('');
            return;
        }

        html.push(`<thead><tr><th rowspan="${rowspan}" onclick="PivotWizard.setSort('__rowLabels', '__rowLabels')">Satır Etiketleri <span style="font-size:9px;color:#f1c40f;">${rowSortIco}</span></th>`);
        if (hasCols) {
            this.sortedColKeys.forEach(ck => {
                html.push(`<th colspan="${this.config.vals.length}" style="text-align:center;">${this.escapeHtml(ck)}</th>`);
            });
            if (showRightTotal && this.config.vals.length > 0) {
                const rtOverride = this.config.rowTotalOverride || 'default';
                const shortLabels = { sum: 'Top.', avg: 'Ort.', min: 'Min', max: 'Max', count: 'Say', blank: 'Boş' };
                const fullLabels = { default: 'Varsayılan', sum: 'Toplam', avg: 'Ortalama', min: 'Min', max: 'Max', count: 'Say', blank: 'Boş bırak' };
                const badgeText = rtOverride !== 'default' ? `(${shortLabels[rtOverride] || rtOverride}) ` : '';
                const gearStyle = rtOverride !== 'default'
                    ? 'color:#f1c40f; font-size:10px; margin-left:5px; cursor:pointer; font-weight:bold; user-select:none;'
                    : 'font-size:10px; margin-left:5px; cursor:pointer; opacity:0.85; user-select:none;';
                html.push(`<th colspan="${this.config.vals.length}" style="text-align:center; background:#004d40;">GENEL TOPLAM<span class="pivot-total-gear" style="${gearStyle}" title="Satır Toplamı: ${fullLabels[rtOverride] || 'Varsayılan'}" onclick="PivotWizard.openTotalAggPopover('__total', '', event, 'row')">${badgeText}⚙️</span></th>`);
            }
            html.push(`</tr><tr>`);
        }

        let valHeaders = this.config.vals.map(v => {
            let sortIco = (this.sortState.field === v.field && this.sortState.colKey === '__total') ? (this.sortState.dir === 'asc' ? '▲' : '▼') : '↕';
            let displayType = v.type === 'wavg' ? 'Ağ.Ort.' : v.type;
            return `<th style="color:#00e676;" onclick="PivotWizard.setSort('__total', '${v.field}')">${v.field} (${displayType}) <span style="font-size:9px;color:#f1c40f;">${sortIco}</span></th>`;
        });

        if (hasCols) {
            this.sortedColKeys.forEach(ck => {
                this.config.vals.forEach(v => {
                    let sortIco = (this.sortState.field === v.field && this.sortState.colKey === ck) ? (this.sortState.dir === 'asc' ? '▲' : '▼') : '↕';
                    let displayType = v.type === 'wavg' ? 'Ağ.Ort.' : v.type;
                    html.push(`<th onclick="PivotWizard.setSort('${ck}', '${v.field}')">${v.field} (${displayType}) <span style="font-size:9px;color:#f1c40f;">${sortIco}</span></th>`);
                });
            });
            if (showRightTotal) {
                html.push(valHeaders.join(''));
            }
        } else {
            html.push(valHeaders.join(''));
        }

        html.push(`</tr></thead><tbody>`);
        let rowIdx = { current: 0 };
        if (this.config.rows.length > 0) {
            this.renderRecursiveRows(root, 0, html, rowIdx, flags);
        } else if (this.config.vals.length > 0) {
            if (flags.showCol || hasCols) {
                html.push(`<tr style="background:#1a5276;"><td class="pivot-indent-0">GENEL TOPLAM</td>`);
                if (hasCols) {
                    this.sortedColKeys.forEach(ck => {
                        this.config.vals.forEach(v => {
                            html.push(this.buildGrandTotalCellHTML(root, ck, v, 'pivot-indent-0'));
                        });
                    });
                }
                if (!hasCols || showRightTotal) {
                    this.config.vals.forEach(v => {
                        html.push(this.buildGrandTotalCellHTML(root, '__total', v, 'pivot-indent-0'));
                    });
                }
                html.push(`</tr>`);
            }
        }
        html.push(`</tbody>`);
        t.innerHTML = html.join('');
    },

    renderRecursiveRows(node, depth, html, rowIdx, flags) {
        const hasCols = this.config.cols.length > 0;
        const showRightTotal = hasCols && flags.showRow;

        if (!node.isRoot) {
            rowIdx.current++;
            let hasChild = node.sortedChildren && node.sortedChildren.length > 0;
            let display = 'table-row';
            let toggleHtml = hasChild ? `<span class="pivot-row-toggle" onclick="PivotWizard.togglePivotRow(this)">[-]</span>` : `<span class="pivot-row-toggle" style="color:transparent;">[-]</span>`;
            let rowClass = depth > 1 ? `pivot-child-row depth-${depth}` : `depth-${depth}`;
            html.push(`<tr class="${rowClass}" style="display:${display}">`);
            html.push(`<td class="pivot-indent-${depth}">${toggleHtml} ${this.escapeHtml(node.key)}</td>`);
            if (hasCols) {
                this.sortedColKeys.forEach(ck => {
                    this.config.vals.forEach(v => {
                        html.push(`<td class="pivot-val-num">${this.formatNum(this.getAggFinal(node, ck, v.field, v.type))}</td>`);
                    });
                });
                if (showRightTotal) {
                    this.config.vals.forEach(v => {
                        let rtVal = this.getRowTotalFinal(node, v, this.config, this.sortedColKeys);
                        html.push(`<td class="pivot-val-num pivot-agg-subtotal">${this.formatNum(rtVal)}</td>`);
                    });
                }
            } else {
                this.config.vals.forEach(v => {
                    html.push(`<td class="pivot-val-num pivot-agg-subtotal">${this.formatNum(this.getAggFinal(node, '__total', v.field, v.type))}</td>`);
                });
            }
            html.push(`</tr>`);
        }
        if (node.sortedChildren) {
            node.sortedChildren.forEach(child => this.renderRecursiveRows(child, depth + 1, html, rowIdx, flags));
        }
        if (node.isRoot && node.sortedChildren.length > 0 && flags.showCol) {
            html.push(`<tr style="background:#1a5276;"><td class="pivot-indent-0">GENEL TOPLAM</td>`);
            if (hasCols) {
                this.sortedColKeys.forEach(ck => {
                    this.config.vals.forEach(v => {
                        html.push(this.buildGrandTotalCellHTML(node, ck, v, 'pivot-indent-0'));
                    });
                });
            }
            if (!hasCols || showRightTotal) {
                this.config.vals.forEach(v => {
                    html.push(this.buildGrandTotalCellHTML(node, '__total', v, 'pivot-indent-0'));
                });
            }
            html.push(`</tr>`);
        }
    },

    // =========================================
    // KART GÖRÜNÜMÜ & ÖNİZLEME MOTORU
    // =========================================
    formatCardTextCell(text) {
        const str = String(text === undefined || text === null ? '' : text);
        const safe = this.escapeHtml(str);
        if (str.length > 30) {
            return `<span class="pc-marquee-wrap" title="${safe}"><span class="pc-marquee-track"><span>${safe}&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span><span>${safe}&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span></span></span>`;
        }
        return safe;
    },

    makeCardLabelHtml(key, defaultText, isEditable, customLabels) {
        const lblMap = customLabels || {};
        const text = (lblMap[key] !== undefined && lblMap[key] !== '') ? lblMap[key] : defaultText;
        if (!isEditable) {
            return this.formatCardTextCell(text);
        }
        const safeText = this.escapeHtml(text);
        const safeKey = this.escapeHtml(key);
        const safeDef = this.escapeHtml(defaultText);
        return `<span class="pc-editable-label" data-label-key="${safeKey}" data-default-label="${safeDef}" title="Değiştirmek için tıklayın" onclick="PivotWizard.startInlineEdit(this, event)">${safeText}</span>`;
    },

    startInlineEdit(spanEl, e) {
        if (e) e.stopPropagation();
        if (spanEl.querySelector('input')) return;
        const key = spanEl.getAttribute('data-label-key');
        const defText = spanEl.getAttribute('data-default-label') || '';
        const currentVal = (this.editingCustomLabels && this.editingCustomLabels[key] !== undefined)
            ? this.editingCustomLabels[key]
            : defText;

        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'pc-inline-edit-input';
        input.value = currentVal;
        input.onclick = (ev) => ev.stopPropagation();

        let committed = false;
        const commit = () => {
            if (committed) return;
            committed = true;
            const newVal = input.value.trim();
            if (!this.editingCustomLabels) this.editingCustomLabels = {};
            if (!newVal || newVal === defText) {
                delete this.editingCustomLabels[key];
            } else {
                this.editingCustomLabels[key] = newVal;
            }
            this.updateCardEditorPreview();
        };

        input.onblur = commit;
        input.onkeydown = (ev) => {
            if (ev.key === 'Enter') { ev.preventDefault(); commit(); }
            else if (ev.key === 'Escape') { committed = true; this.updateCardEditorPreview(); }
        };

        spanEl.innerHTML = '';
        spanEl.appendChild(input);
        input.focus();
        input.select();
    },

    renderCardContentHTML(dataset, cardObj, isEditable = false) {
        const cfg = cardObj.config || { rows: [], cols: [], vals: [], filters: [] };
        const filterStates = cardObj.filterStates || {};
        const sortState = cardObj.sortState || { field: null, dir: 'asc' };
        const customLabels = cardObj.customLabels || {};

        if (!dataset || dataset.length === 0) {
            return `<div style="color:#888; font-size:11px; padding:14px; text-align:center;">Veri bulunamadı.</div>`;
        }
        if ((cfg.vals || []).length === 0 && (cfg.rows || []).length === 0) {
            return `<div style="color:#888; font-size:11px; padding:14px; text-align:center;">Boş pivot tanımı.</div>`;
        }

        const { root, sortedColKeys } = this.buildPivotTree(dataset, cfg, filterStates, sortState);
        const flags = this.getEffectiveTotalsFlags(cfg, root, sortedColKeys);
        const vals = cfg.vals || [];
        const hasCols = (cfg.cols || []).length > 0;
        const hasRows = (cfg.rows || []).length > 0;
        const showRightTotal = hasCols && flags.showRow;

        // 1x1 tek hücre + toplamlar kapalıysa KPI kart görünümü
        if (flags.singleCell && !flags.showRow && !flags.showCol && vals.length === 1) {
            const v = vals[0];
            let displayType = v.type === 'wavg' ? 'Ağ.Ort.' : v.type;
            let kpiVal = 0;
            let defLabel = `${v.field} (${displayType})`;
            if (!hasRows && !hasCols) {
                kpiVal = this.getAggFinal(root, '__total', v.field, v.type);
            } else if (hasRows && root.sortedChildren && root.sortedChildren.length === 1) {
                const onlyRow = root.sortedChildren[0];
                const colKey = hasCols && sortedColKeys.length === 1 ? sortedColKeys[0] : '__total';
                kpiVal = this.getAggFinal(onlyRow, colKey, v.field, v.type);
                defLabel = `${onlyRow.key} - ${v.field}`;
            }
            const lblHtml = this.makeCardLabelHtml('kpi_label', defLabel, isEditable, customLabels);
            return `
                <div class="pc-kpi-box">
                    <div class="pc-kpi-label">${lblHtml}</div>
                    <div class="pc-kpi-value">${this.formatNum(kpiVal)}</div>
                </div>
            `;
        }

        let html = [];
        const rowspan = hasCols ? 2 : 1;
        html.push(`<table class="pc-card-table"><thead><tr>`);
        html.push(`<th rowspan="${rowspan}">${this.makeCardLabelHtml('__rowLabels', 'Satır Etiketleri', isEditable, customLabels)}</th>`);

        if (hasCols) {
            sortedColKeys.forEach(ck => {
                html.push(`<th colspan="${vals.length}" style="text-align:center;">${this.makeCardLabelHtml('col:' + ck, ck, isEditable, customLabels)}</th>`);
            });
            if (showRightTotal && vals.length > 0) {
                html.push(`<th colspan="${vals.length}" style="text-align:center; background:#004d40;">${this.makeCardLabelHtml('__colGrandTotal', 'GENEL TOPLAM', isEditable, customLabels)}</th>`);
            }
            html.push(`</tr><tr>`);
        }

        const buildValTh = (ck, v, isTotalCol) => {
            const displayType = v.type === 'wavg' ? 'Ağ.Ort.' : v.type;
            const defTxt = `${v.field} (${displayType})`;
            const key = `val:${ck}:${v.field}`;
            const style = isTotalCol ? 'color:#00e676;' : '';
            return `<th style="${style}">${this.makeCardLabelHtml(key, defTxt, isEditable, customLabels)}</th>`;
        };

        if (hasCols) {
            sortedColKeys.forEach(ck => {
                vals.forEach(v => html.push(buildValTh(ck, v, false)));
            });
            if (showRightTotal) {
                vals.forEach(v => html.push(buildValTh('__total', v, true)));
            }
        } else {
            vals.forEach(v => html.push(buildValTh('__total', v, true)));
        }

        html.push(`</tr></thead><tbody>`);

        const renderCardRows = (node, depth) => {
            if (!node.isRoot) {
                html.push(`<tr>`);
                const indentPx = Math.max(0, (depth - 1) * 14);
                const depthClass = depth === 1 ? 'pivot-indent-0' : (depth === 2 ? 'pivot-indent-2' : 'pivot-indent-3');
                html.push(`<td class="${depthClass}" style="padding-left:${8 + indentPx}px !important;">${this.formatCardTextCell(node.key)}</td>`);
                if (hasCols) {
                    sortedColKeys.forEach(ck => {
                        vals.forEach(v => {
                            html.push(`<td class="pivot-val-num">${this.formatNum(this.getAggFinal(node, ck, v.field, v.type))}</td>`);
                        });
                    });
                    if (showRightTotal) {
                        vals.forEach(v => {
                            const rtVal = this.getRowTotalFinal(node, v, cfg, sortedColKeys);
                            html.push(`<td class="pivot-val-num pivot-agg-subtotal">${this.formatNum(rtVal)}</td>`);
                        });
                    }
                } else {
                    vals.forEach(v => {
                        html.push(`<td class="pivot-val-num">${this.formatNum(this.getAggFinal(node, '__total', v.field, v.type))}</td>`);
                    });
                }
                html.push(`</tr>`);
            }
            if (node.sortedChildren) {
                node.sortedChildren.forEach(child => renderCardRows(child, depth + 1));
            }
        };

        if (hasRows) {
            renderCardRows(root, 0);
        }

        if (vals.length > 0 && (flags.showCol || (!hasRows && hasCols))) {
            html.push(`<tr style="background:#1a5276;"><td class="pivot-indent-0">${this.makeCardLabelHtml('__rowGrandTotal', 'GENEL TOPLAM', isEditable, customLabels)}</td>`);
            if (hasCols) {
                sortedColKeys.forEach(ck => {
                    vals.forEach(v => {
                        const gVal = this.getGrandTotalFinal(root, ck, v, cfg);
                        html.push(`<td class="pivot-val-num pivot-indent-0">${this.formatNum(gVal)}</td>`);
                    });
                });
            }
            if (!hasCols || showRightTotal) {
                vals.forEach(v => {
                    const gVal = this.getGrandTotalFinal(root, '__total', v, cfg);
                    html.push(`<td class="pivot-val-num pivot-indent-0">${this.formatNum(gVal)}</td>`);
                });
            }
            html.push(`</tr>`);
        }

        html.push(`</tbody></table>`);
        return html.join('');
    },

    openCardEditor() {
        if (this.config.rows.length === 0 && this.config.cols.length === 0 && this.config.vals.length === 0) {
            alert("Kart oluşturmadan önce lütfen pivot tablonuzu hazırlayın.");
            return;
        }
        const overlay = document.getElementById('pivot-card-editor-overlay');
        if (!overlay) return;

        const heading = document.getElementById('pc-editor-heading');
        const saveBtn = document.getElementById('pc-save-card-btn');
        if (this.editingCardId) {
            heading.innerText = 'Kartı Düzenle / Özelleştir';
            saveBtn.innerText = 'Değişiklikleri Kaydet';
        } else {
            heading.innerText = 'Yeni Kart Ekle / Özelleştir';
            saveBtn.innerText = 'Kartı Kaydet';
        }

        const titleInput = document.getElementById('pc-input-title');
        const noteInput = document.getElementById('pc-input-note');
        titleInput.value = this.editingCardTitle || (this.config.vals[0] ? this.config.vals[0].field : 'Yeni Pivot Kartı');
        noteInput.value = this.editingCardNote || '';

        overlay.style.display = 'flex';
        this.updateCardEditorPreview();
    },

    closeCardEditor() {
        const overlay = document.getElementById('pivot-card-editor-overlay');
        if (overlay) overlay.style.display = 'none';
    },

    resetCustomLabels() {
        this.editingCustomLabels = {};
        this.updateCardEditorPreview();
    },

    updateCardEditorPreview() {
        const previewEl = document.getElementById('pc-editor-preview');
        if (!previewEl) return;
        const titleVal = (document.getElementById('pc-input-title')?.value || '').trim() || 'Adsız Kart';
        const noteVal = (document.getElementById('pc-input-note')?.value || '').trim();
        this.editingCardTitle = titleVal;
        this.editingCardNote = noteVal;

        const tempCard = {
            id: this.editingCardId || 'preview',
            title: titleVal,
            note: noteVal,
            source: this.detectDataSource(),
            config: this.config,
            filterStates: this.filterStates,
            sortState: this.sortState,
            customLabels: this.editingCustomLabels
        };

        const bodyHtml = this.renderCardContentHTML(this.data, tempCard, true);
        const infoHtml = noteVal ? `<span class="pc-card-info-btn" title="${this.escapeHtml(noteVal)}">i</span>` : '';

        previewEl.innerHTML = `
            <div class="pc-card" style="cursor:default;">
                <div class="pc-card-header">
                    <span class="pc-card-title">${this.escapeHtml(titleVal)}</span>
                    ${infoHtml}
                </div>
                <div class="pc-card-body">
                    ${bodyHtml}
                </div>
            </div>
        `;
    },

    getCardApiBases() {
        const bases = [];
        if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
            bases.push(window.location.origin);
        }
        if (this.CARD_API_HOST && !bases.includes(this.CARD_API_HOST)) {
            bases.push(this.CARD_API_HOST);
        }
        if (!bases.includes('http://127.0.0.1:5000')) {
            bases.push('http://127.0.0.1:5000');
        }
        return bases;
    },

    async postCardApi(endpoint, payload) {
        const bases = this.getCardApiBases();
        let lastErr = '';
        for (const base of bases) {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 4500);
            try {
                const resp = await fetch(`${base}${endpoint}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                    signal: controller.signal
                });
                clearTimeout(timer);
                if (resp.ok) {
                    const data = await resp.json().catch(() => ({ ok: true }));
                    return { ok: true, data };
                }
                lastErr = `HTTP ${resp.status}`;
            } catch (ex) {
                clearTimeout(timer);
                lastErr = ex.message || String(ex);
            }
        }
        return { ok: false, error: lastErr };
    },

    showFallbackModal(title, descHtml, downloadFilename, downloadPayload) {
        this.init();
        const overlay = document.getElementById('pivot-card-fallback-overlay');
        if (!overlay) return;
        document.getElementById('pc-fallback-title').innerText = title;
        document.getElementById('pc-fallback-desc').innerHTML = descHtml;
        document.getElementById('pc-fallback-path').value = this.CARD_FOLDER_PATH;

        this._fallbackDownloadFilename = downloadFilename || null;
        this._fallbackDownloadPayload = downloadPayload || null;

        const actions = document.getElementById('pc-fallback-extra-actions');
        let btns = '';
        if (downloadFilename && downloadPayload) {
            btns += `<button class="pivot-btn" style="background:#2980b9;" type="button" onclick="PivotWizard.triggerFallbackDownload()">JSON Dosyasını İndir (${this.escapeHtml(downloadFilename)})</button>`;
        }
        btns += `<button class="pivot-btn pivot-btn-secondary" type="button" onclick="PivotWizard.closeFallbackModal()">Kapat</button>`;
        actions.innerHTML = btns;
        overlay.style.display = 'flex';
    },

    closeFallbackModal() {
        const overlay = document.getElementById('pivot-card-fallback-overlay');
        if (overlay) overlay.style.display = 'none';
    },

    copyFallbackPath() {
        const input = document.getElementById('pc-fallback-path');
        if (!input) return;
        input.select();
        input.setSelectionRange(0, 99999);
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(input.value).then(() => alert('Klasör yolu panoya kopyalandı.')).catch(() => {
                document.execCommand('copy');
                alert('Klasör yolu panoya kopyalandı.');
            });
        } else {
            document.execCommand('copy');
            alert('Klasör yolu panoya kopyalandı.');
        }
    },

    triggerFallbackDownload() {
        if (!this._fallbackDownloadPayload || !this._fallbackDownloadFilename) return;
        const blob = new Blob([this._fallbackDownloadPayload], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = this._fallbackDownloadFilename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 150);
    },

    async saveCard() {
        const title = (document.getElementById('pc-input-title')?.value || '').trim();
        if (!title) {
            alert("Lütfen kart için bir başlık giriniz.");
            return;
        }
        const note = (document.getElementById('pc-input-note')?.value || '').trim();
        const cardId = this.editingCardId || ('card_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7));

        const cardObj = {
            id: cardId,
            title: title,
            note: note,
            source: this.detectDataSource(),
            config: JSON.parse(JSON.stringify(this.config)),
            filterStates: JSON.parse(JSON.stringify(this.filterStates)),
            sortState: JSON.parse(JSON.stringify(this.sortState)),
            customLabels: JSON.parse(JSON.stringify(this.editingCustomLabels || {})),
            updatedAt: new Date().toISOString()
        };

        const btn = document.getElementById('pc-save-card-btn');
        if (btn) { btn.disabled = true; btn.innerText = 'Kaydediliyor...'; }

        const res = await this.postCardApi('/api/pivot_cards/save', cardObj);

        if (btn) { btn.disabled = false; btn.innerText = this.editingCardId ? 'Değişiklikleri Kaydet' : 'Kartı Kaydet'; }

        if (res.ok) {
            this.closeCardEditor();
            if (typeof this.onCardSavedCallback === 'function') {
                this.onCardSavedCallback(cardObj);
            }
            this.close();
            alert(`"${title}" kartı başarıyla kaydedildi. KARTLAR sayfasını yenilediğinizde güncel haliyle görünecektir.`);
        } else {
            const filename = `${cardId}.json`;
            const payloadStr = JSON.stringify(cardObj, null, 2);
            this.closeCardEditor();
            this.showFallbackModal(
                'Sunucuya Ulaşılamadı — Dosyayı Manuel Kaydedin',
                `Flask sunucusuna (<b>${this.CARD_API_HOST}</b>) güvenlik duvarı veya bağlantı nedeniyle erişilemedi.<br><br>1. Aşağıdaki <b>JSON Dosyasını İndir</b> butonuna basın.<br>2. İnen <b>${this.escapeHtml(filename)}</b> dosyasını aşağıdaki klasör yoluna yapıştırın.`,
                filename,
                payloadStr
            );
            this.triggerFallbackDownload();
        }
    },

    async deleteCardFromServer(cardObj) {
        const res = await this.postCardApi('/api/pivot_cards/delete', { id: cardObj.id });
        if (res.ok) {
            return { ok: true };
        }
        const filename = `${cardObj.id}.json`;
        this.showFallbackModal(
            'Sunucuya Ulaşılamadı — Dosyayı Manuel Silin',
            `Flask sunucusuna (<b>${this.CARD_API_HOST}</b>) erişilemediği için kart otomatik silinemedi.<br><br>Klasör yolunu kopyalayıp <b>${this.escapeHtml(filename)}</b> dosyasını manuel olarak silebilirsiniz.`,
            null,
            null
        );
        return { ok: false };
    },

    async saveCardOrderToServer(orderArr) {
        return await this.postCardApi('/api/pivot_cards/reorder', { order: orderArr });
    },

    togglePivotRow(btn) {
        let tr = btn.closest('tr');
        let isExpanded = btn.innerText === '[-]';
        btn.innerText = isExpanded ? '[+]' : '[-]';
        let currentDepth = parseInt(tr.className.match(/depth-(\d+)/)[1]);
        let nextTr = tr.nextElementSibling;
        while (nextTr && nextTr.className.includes('pivot-child-row')) {
            let nextDepth = parseInt(nextTr.className.match(/depth-(\d+)/)[1]);
            if (nextDepth <= currentDepth) break;
            if (nextDepth === currentDepth + 1) {
                nextTr.style.display = isExpanded ? 'none' : 'table-row';
                if (isExpanded) {
                    let childBtn = nextTr.querySelector('.pivot-row-toggle');
                    if (childBtn && childBtn.innerText === '[-]') childBtn.innerText = '[+]';
                }
            } else if (isExpanded) {
                nextTr.style.display = 'none';
            }
            nextTr = nextTr.nextElementSibling;
        }
    },

    expandAll() {
        document.querySelectorAll('#pivot-table-render tr.pivot-child-row').forEach(tr => {
            tr.style.display = 'table-row';
        });
        document.querySelectorAll('#pivot-table-render .pivot-row-toggle').forEach(btn => {
            if (btn.innerText === '[+]') btn.innerText = '[-]';
        });
    },

    collapseAll() {
        document.querySelectorAll('#pivot-table-render tr.pivot-child-row').forEach(tr => {
            tr.style.display = 'none';
        });
        document.querySelectorAll('#pivot-table-render .pivot-row-toggle').forEach(btn => {
            if (btn.innerText === '[-]') btn.innerText = '[+]';
        });
    },

    clearAll() {
        this.config = { rows: [], cols: [], vals: [], filters: [], totalOverrides: {}, rowTotalOverride: 'default', showRowTotals: null, showColTotals: null, rowDateGroups: {} };
        this.filterStates = {};
        this.sortState = { field: null, dir: 'asc' };
        this.closeTotalAggPopover();
        this.closeRowDatePopover();
        this.refreshZonesUI();
        this.computeAndRender();
    },

    saveTemplate() {
        let pagePath = window.location.pathname;
        let pageNameStr = pagePath.replace(/[^a-zA-Z0-9]/g, '_').replace(/^_+|_+$/g, '');
        if (!pageNameStr) pageNameStr = 'anasayfa';

        let dateStr = new Date().toISOString().replace(/[:.]/g, '-').substring(0, 19);
        let defaultName = `sablon_${pageNameStr}_${dateStr}`;

        let promptText = "Şablon adı giriniz.";
        let name = prompt(promptText, defaultName);
        if (!name) return;

        const payload = JSON.stringify({ page: pagePath, config: this.config, filterStates: this.filterStates });
        const blob = new Blob([payload], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');

        if (!name.endsWith('.json')) name += '.json';
        a.href = url;
        a.download = name;
        a.click();

        setTimeout(() => URL.revokeObjectURL(url), 100);
    },

    loadTemplate(event) {
        const file = event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);
                let currentPage = window.location.pathname;

                if (data.page && data.page !== currentPage) {
                    alert("Bu şablon bu sayfaya (" + (data.page || 'başka bir sayfa') + ") ait. Mevcut sayfada kullanılamaz!");
                    return;
                }

                this.config = data.config;
                if (!this.config.totalOverrides) this.config.totalOverrides = {};
                if (!this.config.rowTotalOverride) this.config.rowTotalOverride = 'default';
                if (this.config.showRowTotals === undefined) this.config.showRowTotals = null;
                if (this.config.showColTotals === undefined) this.config.showColTotals = null;
                if (!this.config.rowDateGroups) this.config.rowDateGroups = {};
                this.filterStates = data.filterStates;
                this.refreshZonesUI();
                this.computeAndRender();
                alert("Şablon başarıyla yüklendi.");
            } catch (ex) {
                alert("Şablon yüklenirken hata oluştu.");
            }
        };
        reader.readAsText(file);
        event.target.value = '';
    },

    exportToExcel() {
        if (typeof XLSX === 'undefined') {
            alert('SheetJS kütüphanesi bulunamadı! Lütfen ana sayfada yüklü olduğundan emin olun.');
            return;
        }
        const table = document.getElementById('pivot-table-render');
        if (!table || table.rows.length === 0) {
            alert('Dışa aktarılacak tablo verisi bulunamadı.');
            return;
        }
        const cloneTable = document.createElement('table');
        cloneTable.innerHTML = table.innerHTML;
        for (let r = cloneTable.rows.length - 1; r >= 0; r--) {
            if (table.rows[r].style.display === 'none') {
                cloneTable.deleteRow(r);
            }
        }
        cloneTable.querySelectorAll('th, td').forEach(cell => {
            cell.querySelectorAll('span').forEach(s => s.remove());
            let text = cell.innerText.trim();
            text = text.replace(/^\[\+\]\s*/, '').replace(/^\[\-\]\s*/, '');
            text = text.replace(/\s*[▲▼↕]$/, '');
            cell.innerText = text;
        });
        const ws = XLSX.utils.table_to_sheet(cloneTable, { raw: true });
        for (let key in ws) {
            if (key[0] === '!') continue;
            let cell = ws[key];
            if (cell.t === 's') {
                let textVal = cell.v.trim();
                if (textVal === '-') {
                    cell.t = 'n';
                    cell.v = 0;
                    cell.z = '#,##0.00';
                } else {
                    let isDate = /^\d{2}[\/\.\-]\d{2}[\/\.\-]\d{4}$/.test(textVal) || /^\d{4}[\/\.\-]\d{2}[\/\.\-]\d{2}$/.test(textVal);
                    if (!isDate) {
                        let cleanNum = textVal.replace(/\./g, '').replace(',', '.');
                        if (cleanNum !== '' && !isNaN(Number(cleanNum))) {
                            cell.t = 'n';
                            cell.v = parseFloat(cleanNum);
                            cell.z = '#,##0.00';
                        }
                    }
                }
            }
        }
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Pivot_Sonuc");
        XLSX.writeFile(wb, "Pivot_Sonuc.xlsx");
    }
};

/* EOF static/js/pivot_wizard.js */
