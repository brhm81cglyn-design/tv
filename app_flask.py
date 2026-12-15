# app_flask.py
from flask import Flask, render_template, send_from_directory, request, jsonify, make_response
import pandas as pd
import os, json, datetime, re

app = Flask(__name__, static_folder='static', template_folder='templates')

BASE_PATH = r"\\splktfs\Aktif Pasif Yonetimi\Aktif Pasif\PARA PİYASALARI\İbrahim Çağlayan\Dashboard"
DATA_PATH = os.path.join(BASE_PATH, "data")
HTML_OUTPUT_PATH = os.path.join(BASE_PATH, "majula")
PIVOT_CARDS_PATH = os.path.join(BASE_PATH, "static", "js", "PIVOT CARDS")

for _p in [PIVOT_CARDS_PATH, HTML_OUTPUT_PATH]:
    if not os.path.exists(_p):
        try:
            os.makedirs(_p, exist_ok=True)
        except:
            pass

STATIC_PAGES_MAP = {
    "/": "majula.html",
    "/kartlar": "majula_kartlar.html",
    "/cashflow": "majula_cashflow.html",
    "/listeleme": "majula_listeleme.html",
    "/swap_donusleri": "majula_swap_donusleri.html",
    "/gun_ici_likidite": "majula_gun_ici_likidite.html",
    "/pp_islemler": "majula_pp_islemler.html",
    "/pp_detay": "majula_pp_detay.html",
    "/taahhutlu_islemler": "majula_taahhutlu_islemler.html",
    "/taahhutlu_detay": "majula_taahhutlu_detay.html",
    "/sukuk_depo": "majula_sukuk_depo.html",
    "/swap_detay": "majula_swap_detay.html",
    "/teminat_cagrilari": "majula_teminat_cagrilari.html",
    "/teminat_projeksiyon": "majula_teminat_projeksiyon.html",
    "/turev_sihirbazi": "majula_turev_sihirbazi.html",
    "/eft_pos": "majula_eft_pos.html",
    "/risk": "majula_risk.html"
}

@app.after_request
def add_cors_headers(response):
    response.headers['Access-Control-Allow-Origin'] = '*'
    response.headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization'
    response.headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS'
    response.headers['Access-Control-Allow-Private-Network'] = 'true'
    return response

@app.route('/data/<path:filename>')
def custom_static(filename):
    return send_from_directory(DATA_PATH, filename)

def format_value(val, pair=""):
    try:
        if val is None or pd.isna(val) or val == "":
            return "0"
        val = float(val)
        if str(pair).upper().startswith('X'):
            return "{:,.0f} Kg".format(val / 1000).replace(",", ".")
        m_val = val / 1_000_000
        formatted = "{:,.1f}M".format(m_val) if m_val != int(m_val) else "{:,.0f}M".format(m_val)
        return formatted.replace(".", "temp").replace(",", ".").replace("temp", ",")
    except:
        return "0"

def format_custom_bMK(val):
    try:
        if val is None or pd.isna(val) or val == "":
            return "0"
        val = float(val)
        abs_val = abs(val)
        sign = "-" if val < 0 else ""
        if abs_val >= 1_000_000_000:
            return f"{sign}{abs_val / 1_000_000_000:,.1f}B".replace(",", ".")
        elif abs_val >= 1_000_000:
            return f"{sign}{abs_val / 1_000_000:,.1f}M".replace(",", ".")
        elif abs_val >= 1_000:
            return f"{sign}{abs_val / 1_000:,.1f}K".replace(",", ".")
        else:
            return f"{sign}{abs_val:,.0f}".replace(",", ".")
    except:
        return "0"

def format_cf_value(val):
    try:
        val = float(val)
        is_negative = val < 0
        if val == 0:
            return "0,00", False
        abs_val = abs(val)
        fmt = "{:,.2f}".format(abs_val)
        return fmt.replace(",", "X").replace(".", ",").replace("X", "."), is_negative
    except:
        return "0,00", False

def format_turev(val):
    try:
        val = float(val)
        res = "{:,.2f}B".format(val / 1e9) if abs(val) >= 1e9 else "{:,.2f}M".format(val / 1e6)
        return res.replace(".", "temp").replace(",", ".").replace("temp", ",")
    except:
        return "0"

def format_likidite_decimal(val):
    try:
        if val is None or pd.isna(val) or val == "":
            return "0,00"
        val = float(val)
        return f"{val:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    except:
        return str(val)

def get_box_data(df):
    boxes = {}
    box_keys = ['T1 Giriş', 'TD Giriş', 'TM Giriş', 'T1 Valör', 'TD Valör', 'TM Valör']
    for label in box_keys:
        t_col = 'Giriş' if 'Giriş' in label else 'Çıkış'
        if t_col in df.columns:
            temp = df[df[t_col] == label].copy()
            if not temp.empty:
                temp = temp.fillna("")
                if 'TransactionType2' not in temp.columns:
                    temp['TransactionType2'] = ""
                if 'BaseAmount2' in temp.columns:
                    temp['FormattedAmount'] = temp['BaseAmount2'].astype(str)
                else:
                    temp['FormattedAmount'] = temp.apply(lambda x: format_value(x.get('BaseAmount', 0), x.get('Pair', '')), axis=1)
                boxes[label] = temp.to_dict(orient='records')
            else:
                boxes[label] = []
    return boxes

def get_server_time():
    try:
        with open(os.path.join(DATA_PATH, "sunucu_saati.json"), 'r') as f:
            st = json.load(f)
            return str(st['data'][0][0]) if st.get('data') else ""
    except:
        return ""

def get_split_json_scalar(filename, target_col):
    try:
        p = os.path.join(DATA_PATH, filename)
        if os.path.exists(p):
            df = pd.read_json(p, orient="split")
            df.columns = [str(c).strip() for c in df.columns]
            if target_col in df.columns and not df.empty:
                return float(df[target_col].iloc[0])
    except:
        pass
    return 0.0

def load_split_json_table(filename):
    try:
        p = os.path.join(DATA_PATH, filename)
        if os.path.exists(p):
            df = pd.read_json(p, orient="split")
            df.columns = [str(c).strip() for c in df.columns]
            return df
    except:
        pass
    return pd.DataFrame()

def _format_df_for_pivot(df):
    if df.empty:
        return []
    df = df.copy()
    df.columns = [str(c).strip() for c in df.columns]
    for col in df.columns:
        if pd.api.types.is_numeric_dtype(df[col]):
            if df[col].dtype == 'float64':
                df[col] = df[col].apply(lambda x: f"{float(x):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".") if pd.notna(x) else "")
            elif df[col].dtype == 'int64':
                df[col] = df[col].apply(lambda x: f"{int(x):,d}".replace(",", ".") if pd.notna(x) else "")
        else:
            df[col] = df[col].fillna("").astype(str)
    return df.to_dict(orient='records')

def _load_pivot_source_dataset(source):
    source_file_map = {
        'swap_listeleme': 'swap_listeleme.json',
        'pp_islemler': 'pp_islemler.json',
        'taahhutlu_islemler': 'taahhutlu_islemler.json',
        'sukuk_depo': 'sukuk_depo.json',
        'eft_pos': 'transferler.json',
        'swap_donusleri': 'swap_donusleri.json',
        'teminat_cagrilari': 'margin_calls_islemler.json'
    }
    try:
        if source == 'cashflow':
            data_frames = {}
            target_cols = ['MUHABİR', 'FEC', 'BAKİYE', 'BAKİYE (USD)']
            for q in ['cashflow_t1', 'cashflow_td', 'cashflow_tm']:
                p = os.path.join(DATA_PATH, f"{q}.json")
                if os.path.exists(p):
                    df_temp = pd.read_json(p, orient="split")
                    df_temp.columns = [c.strip() for c in df_temp.columns]
                    data_frames[q] = df_temp[target_cols].copy()
                else:
                    data_frames[q] = pd.DataFrame(columns=target_cols)
            t1 = data_frames['cashflow_t1'].rename(columns={'BAKİYE': 'BAKİYE_T1', 'BAKİYE (USD)': 'BAKİYE_USD_T1'})
            td = data_frames['cashflow_td'].rename(columns={'BAKİYE': 'BAKİYE_TD', 'BAKİYE (USD)': 'BAKİYE_USD_TD'})
            tm = data_frames['cashflow_tm'].rename(columns={'BAKİYE': 'BAKİYE_TM', 'BAKİYE (USD)': 'BAKİYE_USD_TM'})
            merged = pd.merge(t1, td, on=['MUHABİR', 'FEC'], how='outer')
            final_df = pd.merge(merged, tm, on=['MUHABİR', 'FEC'], how='outer').fillna(0)
            return _format_df_for_pivot(final_df)

        filename = source_file_map.get(source, f"{source}.json")
        json_path = os.path.join(DATA_PATH, filename)
        if not os.path.exists(json_path):
            return []
        df = pd.read_json(json_path, orient="split")
        return _format_df_for_pivot(df)
    except Exception as e:
        print(f"Pivot kart veri kaynağı yükleme hatası ({source}): {e}")
        return []

def _load_all_pivot_cards():
    cards = []
    card_order = []
    if not os.path.exists(PIVOT_CARDS_PATH):
        return cards, card_order

    order_file = os.path.join(PIVOT_CARDS_PATH, "_order.json")
    if os.path.exists(order_file):
        try:
            with open(order_file, 'r', encoding='utf-8') as f:
                order_data = json.load(f)
                if isinstance(order_data, list):
                    card_order = [str(x) for x in order_data]
                elif isinstance(order_data, dict) and isinstance(order_data.get('order'), list):
                    card_order = [str(x) for x in order_data['order']]
        except Exception as e:
            print(f"Kart sırası okuma hatası: {e}")

    for fname in sorted(os.listdir(PIVOT_CARDS_PATH)):
        if not fname.endswith('.json') or fname.startswith('_'):
            continue
        fpath = os.path.join(PIVOT_CARDS_PATH, fname)
        try:
            with open(fpath, 'r', encoding='utf-8') as f:
                c = json.load(f)
                if isinstance(c, dict):
                    if not c.get('id'):
                        c['id'] = fname[:-5]
                    cards.append(c)
        except Exception as e:
            print(f"Kart okuma hatası ({fname}): {e}")

    return cards, card_order

def _regenerate_static_kartlar():
    try:
        cards, card_order = _load_all_pivot_cards()
        sources = sorted(set(c.get('source', '') for c in cards if c.get('source')))
        datasets = {src: _load_pivot_source_dataset(src) for src in sources}

        with app.test_request_context('/kartlar'):
            html_content = render_template(
                'kartlar.html',
                cards=cards,
                datasets=datasets,
                card_order=card_order,
                server_time=get_server_time()
            )

        for route in sorted(STATIC_PAGES_MAP.keys(), key=len, reverse=True):
            filename = STATIC_PAGES_MAP[route]
            html_content = re.sub(rf'href="{route}"', f'href="{filename}"', html_content)
            html_content = re.sub(rf"href='{route}'", f"href='{filename}'", html_content)

        current_dir = os.path.dirname(os.path.abspath(__file__))
        css_path = os.path.join(current_dir, "static", "css", "style.css")
        js_path = os.path.join(current_dir, "static", "js", "dashboard.js")
        js_pivot_path = os.path.join(current_dir, "static", "js", "pivot_wizard.js")

        css_content, js_content, js_pivot_content = "", "", ""
        if os.path.exists(css_path):
            with open(css_path, "r", encoding="utf-8") as f:
                css_content = f.read()
        if os.path.exists(js_path):
            with open(js_path, "r", encoding="utf-8") as f:
                js_content = f.read()
        if os.path.exists(js_pivot_path):
            with open(js_pivot_path, "r", encoding="utf-8") as f:
                js_pivot_content = f.read()

        if css_content:
            css_pattern = r'<link\s+[^>]*href="[^"]*style\.css"[^>]*>'
            html_content = re.sub(css_pattern, lambda m: f"<style>\n{css_content}\n</style>", html_content, flags=re.IGNORECASE)

        pivot_js_pattern = r'<script\s+[^>]*src="[^"]*pivot_wizard\.js"[^>]*><\/script>'
        html_content = re.sub(pivot_js_pattern, "", html_content, flags=re.IGNORECASE)

        if js_content or js_pivot_content:
            js_pattern = r'<script\s+[^>]*src="[^"]*dashboard\.js"[^>]*><\/script>'
            def replace_js(m):
                res = ""
                if js_content:
                    res += f"<script>\n{js_content}\n</script>\n"
                if js_pivot_content:
                    res += f"<script>\n{js_pivot_content}\n</script>\n"
                return res
            html_content = re.sub(js_pattern, replace_js, html_content, flags=re.IGNORECASE)

        temp_file = os.path.join(HTML_OUTPUT_PATH, "temp_majula_kartlar.html")
        final_file = os.path.join(HTML_OUTPUT_PATH, "majula_kartlar.html")
        with open(temp_file, "w", encoding="utf-8") as f:
            f.write(html_content)
        os.replace(temp_file, final_file)
    except Exception as e:
        print(f"Statik majula_kartlar.html anlık güncelleme hatası: {e}")

@app.route('/kartlar')
def kartlar_page():
    try:
        cards, card_order = _load_all_pivot_cards()
        sources = sorted(set(c.get('source', '') for c in cards if c.get('source')))
        datasets = {src: _load_pivot_source_dataset(src) for src in sources}
        return render_template(
            'kartlar.html',
            cards=cards,
            datasets=datasets,
            card_order=card_order,
            server_time=get_server_time()
        )
    except Exception as e:
        return f"Kartlar Sayfa Hatası: {str(e)}"

@app.route('/api/pivot_cards/save', methods=['POST', 'OPTIONS'])
def api_save_pivot_card():
    if request.method == 'OPTIONS':
        return make_response('', 204)
    try:
        payload = request.get_json(force=True)
        if not isinstance(payload, dict) or not payload.get('id'):
            return jsonify({'ok': False, 'error': 'Geçersiz kart verisi'}), 400

        safe_id = re.sub(r'[^a-zA-Z0-9_\-]', '_', str(payload['id']))
        payload['id'] = safe_id
        os.makedirs(PIVOT_CARDS_PATH, exist_ok=True)

        target_path = os.path.join(PIVOT_CARDS_PATH, f"{safe_id}.json")
        temp_path = os.path.join(PIVOT_CARDS_PATH, f"temp_{safe_id}.json")
        with open(temp_path, 'w', encoding='utf-8') as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
        os.replace(temp_path, target_path)

        # Sıralama dosyasına ekle (yoksa)
        order_file = os.path.join(PIVOT_CARDS_PATH, "_order.json")
        order_list = []
        if os.path.exists(order_file):
            try:
                with open(order_file, 'r', encoding='utf-8') as f:
                    od = json.load(f)
                    if isinstance(od, list):
                        order_list = od
                    elif isinstance(od, dict) and isinstance(od.get('order'), list):
                        order_list = od['order']
            except:
                order_list = []
        if safe_id not in order_list:
            order_list.append(safe_id)
            with open(order_file, 'w', encoding='utf-8') as f:
                json.dump(order_list, f, ensure_ascii=False, indent=2)

        _regenerate_static_kartlar()
        return jsonify({'ok': True, 'id': safe_id})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)}), 500

@app.route('/api/pivot_cards/delete', methods=['POST', 'OPTIONS'])
def api_delete_pivot_card():
    if request.method == 'OPTIONS':
        return make_response('', 204)
    try:
        payload = request.get_json(force=True)
        if not isinstance(payload, dict) or not payload.get('id'):
            return jsonify({'ok': False, 'error': 'Geçersiz kart kimliği'}), 400

        safe_id = re.sub(r'[^a-zA-Z0-9_\-]', '_', str(payload['id']))
        target_path = os.path.join(PIVOT_CARDS_PATH, f"{safe_id}.json")
        if os.path.exists(target_path):
            os.remove(target_path)

        order_file = os.path.join(PIVOT_CARDS_PATH, "_order.json")
        if os.path.exists(order_file):
            try:
                with open(order_file, 'r', encoding='utf-8') as f:
                    od = json.load(f)
                    order_list = od if isinstance(od, list) else (od.get('order', []) if isinstance(od, dict) else [])
                order_list = [x for x in order_list if x != safe_id]
                with open(order_file, 'w', encoding='utf-8') as f:
                    json.dump(order_list, f, ensure_ascii=False, indent=2)
            except:
                pass

        _regenerate_static_kartlar()
        return jsonify({'ok': True, 'id': safe_id})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)}), 500

@app.route('/api/pivot_cards/reorder', methods=['POST', 'OPTIONS'])
def api_reorder_pivot_cards():
    if request.method == 'OPTIONS':
        return make_response('', 204)
    try:
        payload = request.get_json(force=True)
        order_list = payload.get('order', []) if isinstance(payload, dict) else []
        if not isinstance(order_list, list):
            return jsonify({'ok': False, 'error': 'Geçersiz sıralama listesi'}), 400

        os.makedirs(PIVOT_CARDS_PATH, exist_ok=True)
        clean_order = [re.sub(r'[^a-zA-Z0-9_\-]', '_', str(x)) for x in order_list]
        order_file = os.path.join(PIVOT_CARDS_PATH, "_order.json")
        with open(order_file, 'w', encoding='utf-8') as f:
            json.dump(clean_order, f, ensure_ascii=False, indent=2)

        _regenerate_static_kartlar()
        return jsonify({'ok': True})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)}), 500

@app.route('/')
def index():
    try:
        df_list = pd.read_json(os.path.join(DATA_PATH, "swap_listesi.json"), orient="split")
        df_list.columns = [str(c).strip() for c in df_list.columns]
        df_list = df_list.fillna("")

        volume_data = []
        try:
            p_listeleme = os.path.join(DATA_PATH, "swap_listeleme.json")
            if os.path.exists(p_listeleme):
                df_sl = pd.read_json(p_listeleme, orient="split")
                df_sl.columns = [str(c).strip() for c in df_sl.columns]
                if set(['Yakın Vade', 'Uzak Vade', 'Müşteri', 'Çift', 'USD Karşılığı']).issubset(df_sl.columns):
                    today = datetime.date.today()
                    df_sl['Yakın Vade Dt'] = pd.to_datetime(df_sl['Yakın Vade'], errors='coerce').dt.date
                    df_sl['Uzak Vade Dt'] = pd.to_datetime(df_sl['Uzak Vade'], errors='coerce').dt.date
                    mask = (df_sl['Yakın Vade Dt'] <= today) & (df_sl['Uzak Vade Dt'] > today)
                    df_active = df_sl[mask].copy()
                    df_active['USD Karşılığı'] = pd.to_numeric(df_active['USD Karşılığı'], errors='coerce').fillna(0)
                    for cust, g1 in df_active.groupby('Müşteri'):
                        total_vol = g1['USD Karşılığı'].sum()
                        if total_vol == 0:
                            continue
                        pairs_list = []
                        for pr, g2 in g1.groupby('Çift'):
                            p_vol = g2['USD Karşılığı'].sum()
                            if p_vol != 0:
                                pairs_list.append({
                                    'Pair': str(pr),
                                    'FormattedVolume': format_custom_bMK(p_vol)
                                })
                        if pairs_list:
                            volume_data.append({
                                'customername': str(cust),
                                'FormattedTotalVolume': format_custom_bMK(total_vol),
                                'pairs': pairs_list,
                                'raw_total': total_vol
                            })
                    volume_data = sorted(volume_data, key=lambda x: x['raw_total'], reverse=True)
        except Exception as e:
            print(f"Hacim hesabı hatası: {e}")

        df_limit = pd.read_json(os.path.join(DATA_PATH, "swap_limitleri.json"), orient="split")
        df_limit = df_limit.fillna("")
        df_limit['FormattedTotalLimit'] = df_limit['Total Limit'].apply(format_value)
        df_limit['FormattedRiskAmount'] = df_limit['RiskAmount'].apply(format_value)
        df_limit['FormattedLimit'] = df_limit['Limit'].apply(format_value)

        turev_limits = []
        try:
            p_turev = os.path.join(DATA_PATH, "turev_limitleri.json")
            if os.path.exists(p_turev):
                df_t = pd.read_json(p_turev, orient="split")
                df_t.columns = [str(c).strip().upper() for c in df_t.columns]
                tarih_col = next((c for c in df_t.columns if 'TAR' in c), None)
                lim_col = next((c for c in df_t.columns if 'LİM' in c or 'LIM' in c), None)
                gun_col = next((c for c in df_t.columns if 'GÜN' in c or 'GUN' in c), None)
                if not df_t.empty:
                    for _, r in df_t.iterrows():
                        turev_limits.append({
                            'Tarih': str(r[tarih_col]) if tarih_col and pd.notna(r[tarih_col]) else "",
                            'FormattedTurevLimit': format_turev(r[lim_col]) if lim_col and pd.notna(r[lim_col]) else "0",
                            'Gün': str(r[gun_col]) if gun_col and pd.notna(r[gun_col]) else ""
                        })
        except Exception as e:
            print(f"Türev Limitleri hesabı hatası: {e}")

        vadesiz_data = {}
        try:
            p_vadesiz = os.path.join(DATA_PATH, "vadesiz_limitleri.json")
            if os.path.exists(p_vadesiz):
                df_v = pd.read_json(p_vadesiz, orient="split")
                df_v.columns = [str(c).strip().upper() for c in df_v.columns]
                mus_col = None
                for c in df_v.columns:
                    if c in ['MÜŞTERİ', 'MUSTERI']:
                        mus_col = c
                        break
                if not mus_col:
                    mus_col = next((c for c in df_v.columns if ('MÜŞ' in c or 'MUS' in c) and 'NO' not in c), None)
                if not mus_col:
                    mus_col = next((c for c in df_v.columns if 'MÜŞ' in c or 'MUS' in c), None)
                limit_col = next((c for c in df_v.columns if 'LİM' in c or 'LIM' in c), None)
                risk_col = next((c for c in df_v.columns if 'RİS' in c or 'RIS' in c), None)
                ref_col = next((c for c in df_v.columns if 'REF' in c), None)
                if mus_col and limit_col and risk_col:
                    df_v[limit_col] = pd.to_numeric(df_v[limit_col], errors='coerce').fillna(0)
                    df_v[risk_col] = pd.to_numeric(df_v[risk_col], errors='coerce').fillna(0)
                    for mus, g1 in df_v.groupby(mus_col):
                        mus_str = str(mus).strip()
                        top_limit = g1[limit_col].max()
                        top_risk = g1[risk_col].sum()
                        kalan = top_limit - top_risk
                        try:
                            doluluk = (top_risk / top_limit) * 100 if top_limit > 0 else 0
                        except:
                            doluluk = 0
                        fec_list = []
                        for _, row in g1.iterrows():
                            if ref_col and pd.notna(row[ref_col]):
                                fec_list.append({'referans': str(row[ref_col]), 'risk': format_value(row[risk_col])})
                        vadesiz_data[mus_str] = {
                            'limit': format_value(top_limit), 'risk': format_value(top_risk), 'kalan': format_value(kalan),
                            'doluluk': f"%{doluluk:.1f}".replace('.', ','), 'fec_list': fec_list
                        }
        except Exception as e:
            print(f"Vadesiz Limitleri hesabı hatası: {e}")

        muhabir_data = []
        try:
            p_muhabir = os.path.join(DATA_PATH, "muhabir_bakiyeler.json")
            if os.path.exists(p_muhabir):
                df_m = pd.read_json(p_muhabir, orient="split")
                df_m.columns = [str(c).strip().upper() for c in df_m.columns]
                def safe_date(d):
                    try:
                        return pd.to_datetime(d).strftime('%d/%m/%Y')
                    except:
                        return str(d)
                t_col = next((c for c in df_m.columns if 'TAR' in c), None)
                m_col = next((c for c in df_m.columns if 'MÜŞ' in c or 'MUS' in c), None)
                f_col = next((c for c in df_m.columns if 'FEC' in c), None)
                b_col = next((c for c in df_m.columns if 'BAK' in c), None)
                if t_col and m_col and f_col and b_col:
                    df_m[t_col] = df_m[t_col].apply(safe_date)
                    df_m[b_col] = pd.to_numeric(df_m[b_col], errors='coerce').fillna(0)
                    df_m[f_col] = df_m[f_col].astype(str).str.strip().str.upper()
                    df_m = df_m[df_m[f_col].isin(['USD', 'EUR'])]
                    muhabir_data = df_m[[t_col, m_col, f_col, b_col]].rename(
                        columns={t_col: 'Tarih', m_col: 'Musteri', f_col: 'FEC', b_col: 'Bakiye'}
                    ).to_dict(orient='records')
        except Exception as e:
            print(f"Muhabir Bakiyeleri Hatası: {e}")

        return render_template(
            'anasayfa.html',
            boxes=get_box_data(df_list),
            limits=df_limit.to_dict(orient='records'),
            turev_limits=turev_limits,
            vadesiz_data=vadesiz_data,
            volume_data=volume_data,
            muhabir_data=muhabir_data,
            server_time=get_server_time()
        )
    except Exception as e:
        return f"Ana Sayfa Dashboard Hatası: {str(e)}"

@app.route('/cashflow')
def cash_flow():
    try:
        data_frames = {}
        target_cols = ['MUHABİR', 'FEC', 'BAKİYE', 'BAKİYE (USD)']
        for q in ['cashflow_t1', 'cashflow_td', 'cashflow_tm']:
            p = os.path.join(DATA_PATH, f"{q}.json")
            if os.path.exists(p):
                df_temp = pd.read_json(p, orient="split")
                df_temp.columns = [c.strip() for c in df_temp.columns]
                data_frames[q] = df_temp[target_cols].copy()
            else:
                data_frames[q] = pd.DataFrame(columns=target_cols)
        t1 = data_frames['cashflow_t1'].rename(columns={'BAKİYE': 'BAKİYE_T1', 'BAKİYE (USD)': 'BAKİYE_USD_T1'})
        td = data_frames['cashflow_td'].rename(columns={'BAKİYE': 'BAKİYE_TD', 'BAKİYE (USD)': 'BAKİYE_USD_TD'})
        tm = data_frames['cashflow_tm'].rename(columns={'BAKİYE': 'BAKİYE_TM', 'BAKİYE (USD)': 'BAKİYE_USD_TM'})
        merged = pd.merge(t1, td, on=['MUHABİR', 'FEC'], how='outer')
        final_df = pd.merge(merged, tm, on=['MUHABİR', 'FEC'], how='outer').fillna(0)
        cf_list = final_df.to_dict(orient='records')
        formatted_cf = []
        cols = ['BAKİYE_T1', 'BAKİYE_TD', 'BAKİYE_TM', 'BAKİYE_USD_T1', 'BAKİYE_USD_TD', 'BAKİYE_USD_TM']
        for row in cf_list:
            new_row = row.copy()
            for col in cols:
                text, neg = format_cf_value(row[col])
                new_row[col] = text
                new_row[col + '_IS_NEG'] = neg
            formatted_cf.append(new_row)
        return render_template('cash_flow.html', cf_data=formatted_cf, server_time=get_server_time())
    except Exception as e:
        return f"Cash Flow Hatası: {str(e)}"

@app.route('/listeleme')
def swap_listeleme():
    try:
        json_path = os.path.join(DATA_PATH, "swap_listeleme.json")
        if not os.path.exists(json_path):
            return render_template('swap_listeleme.html', generic_cols=[], yakin_cols=[], uzak_cols=[], data=[], server_time=get_server_time())
        df = pd.read_json(json_path, orient="split")
        df.columns = [str(c).strip() for c in df.columns]
        df['is_active_trade'] = False
        if 'Uzak Vade' in df.columns:
            try:
                today = datetime.date.today()
                df['is_active_trade'] = pd.to_datetime(df['Uzak Vade'], errors='coerce').dt.date > today
            except:
                pass
        yakin_cols = ["Yakın Vade", "Yakın Kur", "Yakın Alınan Döviz", "Yakın Alınan Tutar", "Yakın Satılan Döviz", "Yakın Satılan Tutar"]
        uzak_cols = ["Uzak Vade", "Uzak Kur", "Uzak Alınan Döviz", "Uzak Alınan Tutar", "Uzak Satılan Döviz", "Uzak Satılan Tutar"]
        for c in yakin_cols + uzak_cols:
            if c not in df.columns:
                df[c] = ""
        generic_cols = [c for c in df.columns if c not in yakin_cols and c not in uzak_cols and c != 'is_active_trade']
        for col in df.columns:
            if col == 'is_active_trade':
                continue
            if pd.api.types.is_numeric_dtype(df[col]):
                if df[col].dtype == 'float64':
                    df[col] = df[col].apply(lambda x: f"{float(x):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".") if pd.notna(x) else "")
                elif df[col].dtype == 'int64':
                    df[col] = df[col].apply(lambda x: f"{int(x):,d}".replace(",", ".") if pd.notna(x) else "")
            else:
                df[col] = df[col].fillna("")
        final_cols = generic_cols + yakin_cols + uzak_cols
        data = df[final_cols + ['is_active_trade']].to_dict(orient='records')
        return render_template('swap_listeleme.html', generic_cols=generic_cols, yakin_cols=yakin_cols, uzak_cols=uzak_cols, data=data, server_time=get_server_time())
    except Exception as e:
        return f"Swap Listeleme Sayfa Hatası: {str(e)}"

@app.route('/swap_donusleri')
def swap_donusleri_page():
    try:
        json_path = os.path.join(DATA_PATH, "swap_donusleri.json")
        raw_data = []
        if os.path.exists(json_path):
            df = pd.read_json(json_path, orient="split")
            df.columns = [str(c).strip() for c in df.columns]
            if 'Date' in df.columns:
                df['Date'] = pd.to_datetime(df['Date'], errors='coerce').dt.strftime('%Y-%m-%d')
            raw_data = df.to_dict(orient='records')
        return render_template('swap_donusleri.html', raw_data=raw_data, server_time=get_server_time())
    except Exception as e:
        return f"Swap Dönüşleri Sayfa Hatası: {str(e)}"

@app.route('/gun_ici_likidite')
def gun_ici_likidite():
    try:
        gil_imkani = get_split_json_scalar("tcmb_serbest.json", "SERBEST DEPO")
        df_zk_gerceklesen = load_split_json_table("zk_gerceklesen.json")
        df_zk_aralik = load_split_json_table("zk_aralik.json")
        df_ld = load_split_json_table("likidite_durum.json")
        ld_cols = []
        ld_data = []
        avg_periods = [7, 14, 30, 90, 180, 365]
        ortalamalar = {p: 0 for p in avg_periods}
        if not df_ld.empty:
            ld_cols = list(df_ld.columns)
            num_cols = ld_cols[1:]
            for col in num_cols:
                df_ld[col] = pd.to_numeric(df_ld[col], errors='coerce').fillna(0)
            totals = {ld_cols[0]: "TOPLAM"}
            for col in num_cols:
                totals[col] = df_ld[col].sum()
            for p in avg_periods:
                vals = [totals[c] for c in num_cols[:p]]
                if vals:
                    ortalamalar[p] = sum(vals) / len(vals)
            def format_ld(val):
                try:
                    v = float(val)
                    if v == 0:
                        return ""
                    return f"{v:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
                except:
                    return ""
            for col in num_cols:
                df_ld[col] = df_ld[col].apply(format_ld)
                totals[col] = format_ld(totals[col])
            ld_data = df_ld.to_dict(orient='records')
            ld_data.append(totals)
        zk_gerceklesen_list = []
        if not df_zk_gerceklesen.empty:
            for _, r in df_zk_gerceklesen.iterrows():
                zk_gerceklesen_list.append({
                    'GUN': str(r.get('GÜN', r.get('GUN', ''))),
                    'TARIH': str(r.get('TARİH', r.get('TARIH', ''))),
                    'TOPLAM_TUTAR': format_likidite_decimal(r.get('TOPLAM TUTAR', r.get('TOPLAM_TUTAR', 0)))
                })
        zk_aralik_list = []
        asgari_val = 0
        azami_val = 0
        if not df_zk_aralik.empty:
            for _, r in df_zk_aralik.iterrows():
                isim = str(r.get('ARALIK', r.get('YÖN', r.get('YON', ''))))
                tutar = float(r.get('TOPLAM TUTAR', r.get('TOPLAM_TUTAR', 0)))
                zk_aralik_list.append({
                    'ARALIK': isim,
                    'TOPLAM_TUTAR': format_likidite_decimal(tutar)
                })
                if 'asgari' in isim.lower():
                    asgari_val = tutar
                elif 'azami' in isim.lower():
                    azami_val = tutar
        zk_aralik_avg = format_likidite_decimal((asgari_val + azami_val) / 2) if (asgari_val or azami_val) else "0,00"
        ozet_formatted = {
            'gil_imkani': format_likidite_decimal(gil_imkani), 'gil_imkani_is_neg': gil_imkani < 0
        }
        for p in avg_periods:
            ozet_formatted[f'avg_{p}'] = format_likidite_decimal(ortalamalar[p])
            ozet_formatted[f'avg_{p}_is_neg'] = ortalamalar[p] < 0
        def get_poz_table(filename):
            df = load_split_json_table(filename)
            if df.empty:
                return pd.DataFrame()
            if 'TUTAR' in df.columns:
                df['TUTAR_NUM'] = pd.to_numeric(df['TUTAR'], errors='coerce').fillna(0)
                df['TUTAR_FMT'] = df['TUTAR_NUM'].apply(lambda x: f"{x:,.2f}".replace(",", "X").replace(".", ",").replace("X", "."))
            return df
        df_saglama = get_poz_table("saglama.json")
        saglama_data = df_saglama.to_dict(orient='records') if not df_saglama.empty else []
        saglama_total = "0,00"
        if not df_saglama.empty and 'TUTAR_NUM' in df_saglama.columns:
            saglama_total = f"{df_saglama['TUTAR_NUM'].sum():,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
        df_repo = get_poz_table("today_repo.json")
        repo_data = df_repo.to_dict(orient='records') if not df_repo.empty else []
        df_mm = get_poz_table("today_mm.json")
        mm_data = df_mm.to_dict(orient='records') if not df_mm.empty else []
        df_swap = get_poz_table("today_swap.json")
        swap_data = df_swap.to_dict(orient='records') if not df_swap.empty else []
        df_mc = get_poz_table("today_mc.json")
        mc_data = df_mc.to_dict(orient='records') if not df_mc.empty else []
        return render_template('gun_ici_likidite.html',
            ozet=ozet_formatted,
            zk_gerceklesen=zk_gerceklesen_list,
            zk_aralik=zk_aralik_list,
            zk_aralik_avg=zk_aralik_avg,
            ld_cols=ld_cols,
            ld_data=ld_data,
            saglama_data=saglama_data, saglama_total=saglama_total,
            repo_data=repo_data,
            mm_data=mm_data,
            swap_data=swap_data,
            mc_data=mc_data,
            server_time=get_server_time())
    except Exception as e:
        return f"Gün İçi Likidite Sayfa Hatası: {str(e)}"

@app.route('/pp_islemler')
def pp_islemler_page():
    try:
        json_path = os.path.join(DATA_PATH, "pp_islemler.json")
        if not os.path.exists(json_path):
            return render_template('pp_islemler.html', generic_cols=[], data=[], server_time=get_server_time())
        df = pd.read_json(json_path, orient="split")
        df.columns = [str(c).strip() for c in df.columns]
        generic_cols = list(df.columns)
        for col in df.columns:
            if pd.api.types.is_numeric_dtype(df[col]):
                if df[col].dtype == 'float64':
                    df[col] = df[col].apply(lambda x: f"{float(x):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".") if pd.notna(x) else "")
                elif df[col].dtype == 'int64':
                    df[col] = df[col].apply(lambda x: f"{int(x):,d}".replace(",", ".") if pd.notna(x) else "")
            else:
                df[col] = df[col].fillna("")
        data = df.to_dict(orient='records')
        return render_template('pp_islemler.html', generic_cols=generic_cols, data=data, server_time=get_server_time())
    except Exception as e:
        return f"PP İşlemler Sayfa Hatası: {str(e)}"

@app.route('/pp_detay')
def pp_detay_page():
    try:
        json_path = os.path.join(DATA_PATH, "pp_islemler.json")
        if not os.path.exists(json_path):
            return render_template('pp_detay.html', data=[], server_time=get_server_time())
        df = pd.read_json(json_path, orient="split")
        df.columns = [str(c).strip() for c in df.columns]
        if df.empty:
            return render_template('pp_detay.html', data=[], server_time=get_server_time())
        def find_col(candidates):
            for cand in candidates:
                for c in df.columns:
                    if c.upper() == cand.upper():
                        return c
            for cand in candidates:
                for c in df.columns:
                    if cand.upper() in c.upper():
                        return c
            return None
        bas_col = find_col(['BAŞLANGIÇ', 'BASLANGIC', 'BAŞLANGIC'])
        vade_col = find_col(['VADE'])
        grup_col = find_col(['GRUP'])
        mus_col = find_col(['MÜŞTERİ', 'MUSTERI'])
        gun_col = find_col(['GÜN', 'GUN'])
        fec_col = find_col(['FEC', 'DÖVİZ', 'DOVIZ'])
        tutar_col = find_col(['TUTAR'])
        tutar_usd_col = find_col(['TUTAR (USD)', 'TUTAR(USD)', 'USD TUTAR', 'TUTAR_USD'])
        oran_365_col = find_col(['ORAN (365)', 'ORAN(365)', 'ORAN 365', 'ORAN_365', 'ORAN'])
        def parse_date_iso(series):
            dt_s = pd.to_datetime(series, errors='coerce')
            mask = dt_s.isna() & series.notna()
            if mask.any():
                dt_s.loc[mask] = pd.to_datetime(series.loc[mask], format='%d.%m.%Y', errors='coerce')
            mask2 = dt_s.isna() & series.notna()
            if mask2.any():
                dt_s.loc[mask2] = pd.to_datetime(series.loc[mask2], format='%d/%m/%Y', errors='coerce')
            return dt_s.dt.strftime('%Y-%m-%d').fillna("")
        def parse_num_val(v):
            if v is None or pd.isna(v) or v == "":
                return 0.0
            if isinstance(v, (int, float)):
                return float(v)
            s = str(v).strip()
            if ',' in s and '.' in s:
                if s.rfind(',') > s.rfind('.'):
                    s = s.replace('.', '').replace(',', '.')
                else:
                    s = s.replace(',', '')
            elif ',' in s:
                s = s.replace(',', '.')
            try:
                return float(s)
            except:
                return 0.0
        out_df = pd.DataFrame(index=df.index)
        out_df['BAŞLANGIÇ'] = parse_date_iso(df[bas_col]) if bas_col else ""
        out_df['VADE'] = parse_date_iso(df[vade_col]) if vade_col else ""
        out_df['GRUP'] = df[grup_col].fillna("").astype(str).str.strip() if grup_col else ""
        out_df['MÜŞTERİ'] = df[mus_col].fillna("").astype(str).str.strip().str.slice(0, 30) if mus_col else ""
        out_df['GÜN'] = df[gun_col].apply(parse_num_val) if gun_col else 0.0
        out_df['FEC'] = df[fec_col].fillna("").astype(str).str.strip().str.upper() if fec_col else ""
        out_df['TUTAR'] = df[tutar_col].apply(parse_num_val) if tutar_col else 0.0
        out_df['TUTAR (USD)'] = df[tutar_usd_col].apply(parse_num_val) if tutar_usd_col else 0.0
        out_df['ORAN (365)'] = df[oran_365_col].apply(parse_num_val) if oran_365_col else 0.0
        data = out_df.to_dict(orient='records')
        return render_template('pp_detay.html', data=data, server_time=get_server_time())
    except Exception as e:
        return f"PP İşlemler Detay Sayfa Hatası: {str(e)}"

@app.route('/taahhutlu_islemler')
def taahhutlu_islemler_page():
    try:
        json_path = os.path.join(DATA_PATH, "taahhutlu_islemler.json")
        if not os.path.exists(json_path):
            return render_template('taahhutlu_islemler.html', generic_cols=[], data=[], server_time=get_server_time())
        df = pd.read_json(json_path, orient="split")
        df.columns = [str(c).strip() for c in df.columns]
        generic_cols = list(df.columns)
        for col in df.columns:
            if pd.api.types.is_numeric_dtype(df[col]):
                if df[col].dtype == 'float64':
                    df[col] = df[col].apply(lambda x: f"{float(x):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".") if pd.notna(x) else "")
                elif df[col].dtype == 'int64':
                    df[col] = df[col].apply(lambda x: f"{int(x):,d}".replace(",", ".") if pd.notna(x) else "")
            else:
                df[col] = df[col].fillna("")
        data = df.to_dict(orient='records')
        return render_template('taahhutlu_islemler.html', generic_cols=generic_cols, data=data, server_time=get_server_time())
    except Exception as e:
        return f"Taahhütlü İşlemler Sayfa Hatası: {str(e)}"

@app.route('/taahhutlu_detay')
def taahhutlu_detay_page():
    try:
        json_path = os.path.join(DATA_PATH, "taahhutlu_islemler.json")
        if not os.path.exists(json_path):
            return render_template('taahhutlu_detay.html', data=[], server_time=get_server_time())
        df = pd.read_json(json_path, orient="split")
        df.columns = [str(c).strip() for c in df.columns]
        if df.empty:
            return render_template('taahhutlu_detay.html', data=[], server_time=get_server_time())
        def find_col(candidates):
            for cand in candidates:
                for c in df.columns:
                    if c.upper() == cand.upper():
                        return c
            for cand in candidates:
                for c in df.columns:
                    if cand.upper() in c.upper():
                        return c
            return None
        bas_col = find_col(['BAŞLANGIÇ', 'BASLANGIC', 'BAŞLANGIC'])
        vade_col = find_col(['VADE'])
        grup_col = find_col(['GRUP'])
        afc_col = find_col(['AFC'])
        tutar_col = find_col(['TUTAR'])
        odeme_col = find_col(['ÖDEME TUTARI', 'ODEME TUTARI', 'ÖDEME'])
        yon_col = find_col(['YÖN', 'YON'])
        gun_col = find_col(['GÜN', 'GUN'])
        oran_col = find_col(['ORAN'])
        def parse_date_iso(series):
            dt_s = pd.to_datetime(series, errors='coerce')
            mask = dt_s.isna() & series.notna()
            if mask.any():
                dt_s.loc[mask] = pd.to_datetime(series.loc[mask], format='%d.%m.%Y', errors='coerce')
            mask2 = dt_s.isna() & series.notna()
            if mask2.any():
                dt_s.loc[mask2] = pd.to_datetime(series.loc[mask2], format='%d/%m/%Y', errors='coerce')
            return dt_s.dt.strftime('%Y-%m-%d').fillna("")
        def parse_num_val(v):
            if v is None or pd.isna(v) or v == "":
                return 0.0
            if isinstance(v, (int, float)):
                return float(v)
            s = str(v).strip()
            if ',' in s and '.' in s:
                if s.rfind(',') > s.rfind('.'):
                    s = s.replace('.', '').replace(',', '.')
                else:
                    s = s.replace(',', '')
            elif ',' in s:
                s = s.replace(',', '.')
            try:
                return float(s)
            except:
                return 0.0
        out_df = pd.DataFrame(index=df.index)
        out_df['BAŞLANGIÇ'] = parse_date_iso(df[bas_col]) if bas_col else ""
        out_df['VADE'] = parse_date_iso(df[vade_col]) if vade_col else ""
        out_df['GRUP'] = df[grup_col].fillna("").astype(str).str.strip() if grup_col else ""
        out_df['AFC'] = df[afc_col].fillna("").astype(str).str.strip() if afc_col else ""
        out_df['TUTAR'] = df[tutar_col].apply(parse_num_val) if tutar_col else 0.0
        out_df['ÖDEME TUTARI'] = df[odeme_col].apply(parse_num_val) if odeme_col else 0.0
        out_df['YÖN'] = df[yon_col].fillna("").astype(str).str.strip() if yon_col else ""
        out_df['GÜN'] = df[gun_col].apply(parse_num_val) if gun_col else 0.0
        out_df['ORAN'] = df[oran_col].apply(parse_num_val) if oran_col else 0.0
        data = out_df.to_dict(orient='records')
        return render_template('taahhutlu_detay.html', data=data, server_time=get_server_time())
    except Exception as e:
        return f"Taahhütlü İşlemler Detay Sayfa Hatası: {str(e)}"

@app.route('/sukuk_depo')
def sukuk_depo_page():
    try:
        json_path = os.path.join(DATA_PATH, "sukuk_depo.json")
        if not os.path.exists(json_path):
            return render_template('sukuk_depo.html', generic_cols=[], data=[], server_time=get_server_time())
        df = pd.read_json(json_path, orient="split")
        df.columns = [str(c).strip() for c in df.columns]
        generic_cols = list(df.columns)
        for col in df.columns:
            if pd.api.types.is_numeric_dtype(df[col]):
                if df[col].dtype == 'float64':
                    df[col] = df[col].apply(lambda x: f"{float(x):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".") if pd.notna(x) else "")
                elif df[col].dtype == 'int64':
                    df[col] = df[col].apply(lambda x: f"{int(x):,d}".replace(",", ".") if pd.notna(x) else "")
            else:
                df[col] = df[col].fillna("")
        data = df.to_dict(orient='records')
        return render_template('sukuk_depo.html', generic_cols=generic_cols, data=data, server_time=get_server_time())
    except Exception as e:
        return f"Sukuk Depo Sayfa Hatası: {str(e)}"

@app.route('/swap_detay')
def swap_detay_page():
    try:
        json_path = os.path.join(DATA_PATH, "swap_listeleme.json")
        if not os.path.exists(json_path):
            return render_template('swap_detay.html', data=[], server_time=get_server_time())
        df = pd.read_json(json_path, orient="split")
        df.columns = [str(c).strip() for c in df.columns]
        if df.empty:
            return render_template('swap_detay.html', data=[], server_time=get_server_time())

        def norm_tr(s):
            tr_map = str.maketrans("İıŞşĞğÜüÖöÇç", "IISSGGUUOOCC")
            return str(s).strip().translate(tr_map).upper()

        def find_col(candidates):
            norm_cands = [norm_tr(cand) for cand in candidates]
            for nc in norm_cands:
                for c in df.columns:
                    if norm_tr(c) == nc:
                        return c
            for nc in norm_cands:
                for c in df.columns:
                    if nc in norm_tr(c):
                        return c
            return None

        yakin_col = find_col(['Yakın Vade', 'YAKIN VADE', 'YAKIN_VADE'])
        uzak_col = find_col(['Uzak Vade', 'UZAK VADE', 'UZAK_VADE'])
        mus_col = find_col(['Müşteri', 'MÜŞTERİ', 'MUSTERI'])
        fxpm_col = find_col(['FXPM', 'FX/PM', 'FX_PM', 'FX PM'])
        cift_col = find_col(['Çift', 'ÇİFT', 'CIFT'])
        yon_col = find_col(['Yön', 'YÖN', 'YON'])
        gun_col = find_col(['Gün', 'GÜN', 'GUN'])
        usd_col = find_col(['USD Karşılığı', 'USD KARŞILIĞI', 'USD KARSILIGI'])
        oran_col = find_col(['Oran', 'ORAN'])

        def parse_dt_series(series):
            dt_s = pd.to_datetime(series, errors='coerce')
            mask = dt_s.isna() & series.notna()
            if mask.any():
                dt_s.loc[mask] = pd.to_datetime(series.loc[mask], format='%d.%m.%Y', errors='coerce')
            mask2 = dt_s.isna() & series.notna()
            if mask2.any():
                dt_s.loc[mask2] = pd.to_datetime(series.loc[mask2], format='%d/%m/%Y', errors='coerce')
            return dt_s

        def parse_num_val(v):
            if v is None or pd.isna(v) or v == "":
                return 0.0
            if isinstance(v, (int, float)):
                return float(v)
            s = str(v).strip()
            if ',' in s and '.' in s:
                if s.rfind(',') > s.rfind('.'):
                    s = s.replace('.', '').replace(',', '.')
                else:
                    s = s.replace(',', '')
            elif ',' in s:
                s = s.replace(',', '.')
            try:
                return float(s)
            except:
                return 0.0

        yakin_dt = parse_dt_series(df[yakin_col]) if yakin_col else pd.Series(pd.NaT, index=df.index)
        uzak_dt = parse_dt_series(df[uzak_col]) if uzak_col else pd.Series(pd.NaT, index=df.index)

        one_year_ago = pd.Timestamp(datetime.date.today()) - pd.DateOffset(years=1)
        keep_mask = (uzak_dt >= one_year_ago) | (yakin_dt >= one_year_ago)
        df = df.loc[keep_mask].copy()
        yakin_dt = yakin_dt.loc[keep_mask]
        uzak_dt = uzak_dt.loc[keep_mask]

        if df.empty:
            return render_template('swap_detay.html', data=[], server_time=get_server_time())

        out_df = pd.DataFrame(index=df.index)
        out_df['Yakın Vade'] = yakin_dt.dt.strftime('%Y-%m-%d').fillna("")
        out_df['Uzak Vade'] = uzak_dt.dt.strftime('%Y-%m-%d').fillna("")
        out_df['MÜŞTERİ'] = df[mus_col].fillna("").astype(str).str.strip() if mus_col else ""
        out_df['FXPM'] = df[fxpm_col].fillna("").astype(str).str.strip().str.upper() if fxpm_col else ""
        out_df['ÇİFT'] = df[cift_col].fillna("").astype(str).str.strip().str.upper() if cift_col else ""
        out_df['YÖN'] = df[yon_col].fillna("").astype(str).str.strip().str.upper() if yon_col else ""
        out_df['GÜN'] = df[gun_col].apply(parse_num_val) if gun_col else 0.0
        out_df['USD Karşılığı'] = df[usd_col].apply(parse_num_val) if usd_col else 0.0
        out_df['Oran'] = df[oran_col].apply(parse_num_val) if oran_col else 0.0

        data = out_df.to_dict(orient='records')
        return render_template('swap_detay.html', data=data, server_time=get_server_time())
    except Exception as e:
        return f"Swap Detay Sayfa Hatası: {str(e)}"

@app.route('/teminat_cagrilari')
def teminat_cagrilari_page():
    try:
        def load_mc(filename):
            p = os.path.join(DATA_PATH, filename)
            if os.path.exists(p):
                df = pd.read_json(p, orient="split")
                df.columns = [str(c).strip() for c in df.columns]
                for col in df.columns:
                    if pd.api.types.is_numeric_dtype(df[col]):
                        if df[col].dtype == 'float64':
                            df[col] = df[col].apply(lambda x: f"{float(x):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".") if pd.notna(x) else "")
                        elif df[col].dtype == 'int64':
                            df[col] = df[col].apply(lambda x: f"{int(x):,d}".replace(",", ".") if pd.notna(x) else "")
                    elif 'TARİH' in col.upper() or 'DATE' in col.upper():
                        df[col] = pd.to_datetime(df[col], errors='coerce').dt.strftime('%d/%m/%Y')
                return df.fillna("").to_dict(orient='records'), list(df.columns)
            return [], []
        t1_data, t1_cols = load_mc("margin_calls_rapor.json")
        t2_data, t2_cols = load_mc("margin_calls_islemler.json")
        return render_template('teminat_cagrilari.html',
                               t1_data=t1_data, t1_cols=t1_cols,
                               t2_data=t2_data, t2_cols=t2_cols,
                               server_time=get_server_time())
    except Exception as e:
        return f"Teminat Çağrıları Sayfa Hatası: {str(e)}"

@app.route('/teminat_projeksiyon')
def teminat_projeksiyon_page():
    try:
        df_swap = load_split_json_table("mc_swaplar.json")
        df_kurlar = load_split_json_table("mc_kurlar.json")
        df_depolar = load_split_json_table("mc_depolar.json")
        df_bankalar = load_split_json_table("mc_bankalar.json")
        df_initial = load_split_json_table("mc_initial.json")
        df_net = load_split_json_table("mc_net.json")
        if df_swap.empty:
            return render_template('teminat_projeksiyon.html', islem_detay=[], banka_mtm=[], projeksiyon=[], kurlar_tablo=[], islem_ozeti=[], customers=[], raw_kurlar={}, raw_islem=[], server_time=get_server_time())
        kurlar_dict_raw = {}
        if not df_kurlar.empty:
            for _, r in df_kurlar.iterrows():
                if pd.notna(r['ÇİFT']):
                    pair_str = str(r['ÇİFT']).upper().strip()
                    al = float(pd.to_numeric(r['BANKA ALIŞ'], errors='coerce') or 0)
                    sat = float(pd.to_numeric(r['BANKA SATIŞ'], errors='coerce') or 0)
                    kurlar_dict_raw[pair_str] = {
                        'ALIS': al,
                        'SATIS': sat,
                        'MidRate': (al + sat) / 2
                    }
        def get_spot(ccy1, ccy2):
            if ccy1 == ccy2:
                return 1.0
            pair1 = f"{ccy1}/{ccy2}"
            if pair1 in kurlar_dict_raw:
                return kurlar_dict_raw[pair1]['MidRate']
            pair2 = f"{ccy2}/{ccy1}"
            if pair2 in kurlar_dict_raw and kurlar_dict_raw[pair2]['MidRate'] != 0:
                return 1.0 / kurlar_dict_raw[pair2]['MidRate']
            try:
                if f"{ccy1}/TRY" in kurlar_dict_raw and f"{ccy2}/TRY" in kurlar_dict_raw and kurlar_dict_raw[f"{ccy2}/TRY"]['MidRate'] != 0:
                    return kurlar_dict_raw[f"{ccy1}/TRY"]['MidRate'] / kurlar_dict_raw[f"{ccy2}/TRY"]['MidRate']
                if f"{ccy1}/USD" in kurlar_dict_raw and f"{ccy2}/USD" in kurlar_dict_raw and kurlar_dict_raw[f"{ccy2}/USD"]['MidRate'] != 0:
                    return kurlar_dict_raw[f"{ccy1}/USD"]['MidRate'] / kurlar_dict_raw[f"{ccy2}/USD"]['MidRate']
            except:
                pass
            return 1.0
        depo_dict = {}
        if not df_depolar.empty:
            for _, r in df_depolar.iterrows():
                if pd.notna(r['FEC']):
                    val_depo = float(pd.to_numeric(r['DEPO'], errors='coerce') or 0)
                    if val_depo > 1.0:
                        val_depo = val_depo / 100.0
                    depo_dict[(str(r['FEC']).upper().strip(), float(r['TERM']))] = val_depo
        def get_depo(ccy, days):
            return depo_dict.get((ccy, float(days)), 0.0)
        banka_dict = {}
        if not df_bankalar.empty:
            for _, r in df_bankalar.iterrows():
                if pd.notna(r['MÜŞTERİ NO']):
                    banka_dict[str(r['MÜŞTERİ NO']).strip()] = str(r['FEC']).upper().strip()
        init_dict = {}
        if not df_initial.empty:
            for _, r in df_initial.iterrows():
                if pd.notna(r['MÜŞTERİ NO']):
                    val_str = str(r['INITIAL MARGIN']).replace('.', '').replace(',', '.')
                    init_dict[str(r['MÜŞTERİ NO']).strip()] = float(pd.to_numeric(val_str, errors='coerce') or 0)
        net_dict = {}
        if not df_net.empty:
            df_net.columns = [str(c).strip().upper() for c in df_net.columns]
            for _, r in df_net.iterrows():
                mus_no = str(r.get('MÜŞTERİ NO', '')).strip()
                fec = str(r.get('FEC', '')).strip().upper()
                if mus_no and fec:
                    raw_bal = str(r.get('BALANCE', '0')).strip()
                    if ',' in raw_bal and '.' in raw_bal:
                        if raw_bal.rfind(',') > raw_bal.rfind('.'):
                            raw_bal = raw_bal.replace('.', '').replace(',', '.')
                        else:
                            raw_bal = raw_bal.replace(',', '')
                    elif ',' in raw_bal:
                        raw_bal = raw_bal.replace(',', '.')
                    bal = float(pd.to_numeric(raw_bal, errors='coerce') or 0)
                    net_dict[(mus_no, fec)] = bal
        islem_detay = []
        for idx, row in df_swap.iterrows():
            mus_no = str(row.get('MÜŞTERİ NO', '')).strip()
            cift = str(row.get('ÇİFT', '')).strip().upper()
            vkg = int(pd.to_numeric(row.get('VKG', 0), errors='coerce') or 0)
            raw_baz = str(row.get('BAZ TUTAR', '0')).strip()
            if ',' in raw_baz and '.' in raw_baz:
                if raw_baz.rfind(',') > raw_baz.rfind('.'):
                    raw_baz = raw_baz.replace('.', '').replace(',', '.')
                else:
                    raw_baz = raw_baz.replace(',', '')
            elif ',' in raw_baz:
                raw_baz = raw_baz.replace(',', '.')
            baz_tutar = float(pd.to_numeric(raw_baz, errors='coerce') or 0)
            raw_kur = str(row.get('UZAK KUR', '0')).strip()
            if ',' in raw_kur and '.' in raw_kur:
                if raw_kur.rfind(',') > raw_kur.rfind('.'):
                    raw_kur = raw_kur.replace('.', '').replace(',', '.')
                else:
                    raw_kur = raw_kur.replace(',', '')
            elif ',' in raw_kur:
                raw_kur = raw_kur.replace(',', '.')
            uzak_kur = float(pd.to_numeric(raw_kur, errors='coerce') or 0)
            base_ccy = cift[:3] if len(cift) >= 3 else "USD"
            weak_ccy = cift[-3:] if len(cift) >= 7 else "TRY"
            margin_ccy = banka_dict.get(mus_no, 'USD')
            initial_margin = init_dict.get(mus_no, 0.0)
            islem_detay.append({
                'REFERANS': str(row.get('REFERANS', '')),
                'MÜŞTERİ NO': mus_no,
                'MÜŞTERİ': str(row.get('MÜŞTERİ', '')),
                'ÇİFT': cift,
                'YÖN': str(row.get('YÖN', '')).strip().upper(),
                'VADE': str(row.get('VADE', '')),
                'VKG': vkg,
                'BAZ TUTAR': baz_tutar,
                'UZAK KUR': uzak_kur,
                'BASE_CCY': base_ccy,
                'WEAK_CCY': weak_ccy,
                'MARGIN_CCY': margin_ccy,
                'SPOT': get_spot(base_ccy, weak_ccy),
                'DEPO_BASE': get_depo(base_ccy, vkg),
                'DEPO_WEAK': get_depo(weak_ccy, vkg),
                'INITIAL_MARGIN': initial_margin
            })
        df_islem = pd.DataFrame(islem_detay)
        if df_islem.empty:
            return render_template('teminat_projeksiyon.html', islem_detay=[], banka_mtm=[], projeksiyon=[], kurlar_tablo=[], islem_ozeti=[], customers=[], raw_kurlar={}, raw_islem=[], server_time=get_server_time())
        def calc_scenario(df, shock):
            s_factor = 1.0 + (shock / 100.0)
            S_shocked = df['SPOT'] * s_factor
            F_shocked = S_shocked * (1.0 + df['DEPO_WEAK'] * df['VKG'] / 360.0) / (1.0 + df['DEPO_BASE'] * df['VKG'] / 360.0)
            pl_weak = pd.Series(0.0, index=df.index)
            mask_bs = df['YÖN'] == 'BUY>SELL'
            mask_sb = df['YÖN'] == 'SELL>BUY'
            pl_weak[mask_bs] = (df.loc[mask_bs, 'UZAK KUR'] - F_shocked[mask_bs]) * df.loc[mask_bs, 'BAZ TUTAR']
            pl_weak[mask_sb] = (F_shocked[mask_sb] - df.loc[mask_sb, 'UZAK KUR']) * df.loc[mask_sb, 'BAZ TUTAR']
            mtm_weak = pl_weak / (1.0 + df['DEPO_WEAK'] * df['VKG'] / 360.0)
            mtm_margin_list = []
            mtm_usd_list = []
            for i, r in df.iterrows():
                weak = r['WEAK_CCY']
                margin = r['MARGIN_CCY']
                cross_wm = get_spot(weak, margin)
                if margin != weak:
                    if weak == 'TRY':
                        cross_wm /= s_factor
                    elif margin == 'TRY':
                        cross_wm *= s_factor
                mtm_m = mtm_weak.iat[i] * cross_wm
                mtm_margin_list.append(mtm_m)
                cross_mu = get_spot(margin, 'USD')
                if margin != 'USD':
                    if margin == 'TRY':
                        cross_mu /= s_factor
                mtm_u = mtm_m * cross_mu
                mtm_usd_list.append(mtm_u)
            return mtm_weak, pd.Series(mtm_margin_list, index=df.index), pd.Series(mtm_usd_list, index=df.index)
        mtm_w_0, mtm_m_0, mtm_u_0 = calc_scenario(df_islem, 0)
        df_islem['MTM (Zayıf Döviz)'] = mtm_w_0
        df_islem['MTM Original'] = mtm_m_0
        df_islem['MTM USD Trade'] = mtm_u_0
        tablo1_cols = ['REFERANS', 'MÜŞTERİ NO', 'MÜŞTERİ', 'ÇİFT', 'YÖN', 'VADE', 'VKG', 'BAZ TUTAR', 'UZAK KUR', 'MTM (Zayıf Döviz)', 'MTM Original']
        tablo1 = df_islem[tablo1_cols].copy()
        def fmt_en(val):
            return f"{float(val):,.2f}" if pd.notna(val) else "0.00"
        for c in ['BAZ TUTAR', 'UZAK KUR', 'MTM (Zayıf Döviz)', 'MTM Original']:
            tablo1[c] = tablo1[c].apply(fmt_en)
        islem_detay_list = tablo1.to_dict(orient='records')
        tablo2_df = df_islem.groupby(['MÜŞTERİ NO', 'MÜŞTERİ', 'MARGIN_CCY', 'INITIAL_MARGIN']).agg({
            'MTM Original': 'sum'
        }).reset_index()
        def calc_bank_usd_base(r):
            cross_mu = get_spot(r['MARGIN_CCY'], 'USD')
            return (r['MTM Original'] + r['INITIAL_MARGIN']) * cross_mu
        tablo2_df['MTM USD'] = tablo2_df.apply(calc_bank_usd_base, axis=1)
        def get_net_bakiye(r):
            return net_dict.get((r['MÜŞTERİ NO'], r['MARGIN_CCY']), 0.0)
        tablo2_df['RAPOR NET'] = tablo2_df.apply(get_net_bakiye, axis=1)
        def get_fark(r):
            return ((r['MTM Original'] + r['INITIAL_MARGIN']) - r['RAPOR NET']) * -1.0
        tablo2_df['FARK'] = tablo2_df.apply(get_fark, axis=1)
        tablo2_df['INITIAL MARGIN (USD)'] = tablo2_df.apply(lambda r: r['INITIAL_MARGIN'] * get_spot(r['MARGIN_CCY'], 'USD'), axis=1)
        tablo2_df['RAPOR NET (USD)'] = tablo2_df.apply(lambda r: r['RAPOR NET'] * get_spot(r['MARGIN_CCY'], 'USD'), axis=1)
        tablo2_df['FARK (USD)'] = tablo2_df.apply(lambda r: r['FARK'] * get_spot(r['MARGIN_CCY'], 'USD'), axis=1)
        dip_toplam_usd = tablo2_df['MTM USD'].sum()
        dip_im_usd = tablo2_df['INITIAL MARGIN (USD)'].sum()
        dip_net_usd = tablo2_df['RAPOR NET (USD)'].sum()
        dip_fark_usd = tablo2_df['FARK (USD)'].sum()
        for c in ['MTM Original', 'INITIAL_MARGIN', 'MTM USD', 'RAPOR NET', 'FARK', 'INITIAL MARGIN (USD)', 'RAPOR NET (USD)', 'FARK (USD)']:
            tablo2_df[c] = tablo2_df[c].apply(fmt_en)
        banka_mtm_list = tablo2_df.to_dict(orient='records')
        banka_mtm_list.append({
            'MÜŞTERİ NO': 'TOPLAM', 'MÜŞTERİ': 'DİP TOPLAM', 'MARGIN_CCY': '',
            'MTM Original': '', 'INITIAL_MARGIN': '',
            'INITIAL MARGIN (USD)': fmt_en(dip_im_usd),
            'RAPOR NET': '',
            'RAPOR NET (USD)': fmt_en(dip_net_usd),
            'FARK': '',
            'FARK (USD)': fmt_en(dip_fark_usd),
            'MTM USD': fmt_en(dip_toplam_usd)
        })
        shocks = list(range(-30, 35, 5))
        shock_results = []
        for s in shocks:
            s_factor = 1.0 + (s / 100.0)
            _, mtm_m_s, _ = calc_scenario(df_islem, s)
            df_temp = df_islem[['MÜŞTERİ', 'MARGIN_CCY', 'INITIAL_MARGIN']].copy()
            df_temp['MTM Original'] = mtm_m_s
            grp = df_temp.groupby(['MÜŞTERİ', 'MARGIN_CCY', 'INITIAL_MARGIN'])['MTM Original'].sum().reset_index()
            def calc_usd_shocked(r):
                margin = r['MARGIN_CCY']
                cross = get_spot(margin, 'USD')
                if margin != 'USD' and margin == 'TRY':
                    cross /= s_factor
                return (r['MTM Original'] + r['INITIAL_MARGIN']) * cross
            grp['MTM USD'] = grp.apply(calc_usd_shocked, axis=1)
            grp_cust = grp.groupby('MÜŞTERİ')['MTM USD'].sum().reset_index()
            shock_results.append({
                'KUR (%)': f"%{s}" if s != 0 else "0",
                'ShockVal': s,
                'Total_MTM_USD': grp_cust['MTM USD'].sum(),
                'Customers': dict(zip(grp_cust['MÜŞTERİ'], grp_cust['MTM USD']))
            })
        active_pairs = sorted(df_islem['ÇİFT'].unique(), reverse=True)
        kurlar_tablo = []
        for pair in active_pairs:
            if pair in kurlar_dict_raw:
                mid_rate = kurlar_dict_raw[pair]['MidRate']
                kurlar_tablo.append({
                    'ÇİFT': pair,
                    'MidRate': mid_rate,
                    'MidRateOz': mid_rate * 31.1035
                })
        islem_ozeti_list = []
        for cift, grp in df_islem.groupby('ÇİFT'):
            islem_sayisi = len(grp)
            toplam_baz = grp['BAZ TUTAR'].sum()
            ag_ort = (grp['BAZ TUTAR'] * grp['UZAK KUR']).sum() / toplam_baz if toplam_baz > 0 else 0
            mtm_usd_toplam = grp['MTM USD Trade'].sum()
            islem_ozeti_list.append({
                'ÇİFT': cift,
                'İŞLEM SAYISI': islem_sayisi,
                'TOPLAM BAZ TUTAR': fmt_en(toplam_baz),
                'UZAK KUR (AĞ. ORT.)': fmt_en(ag_ort),
                'MTM (USD)': fmt_en(mtm_usd_toplam)
            })
        customers_unique = sorted([m for m in df_islem['MÜŞTERİ'].unique() if pd.notna(m) and m != ''])
        raw_kurlar_js = {k: v['MidRate'] for k, v in kurlar_dict_raw.items()}
        raw_islem_js = df_islem[['MÜŞTERİ NO', 'MÜŞTERİ', 'YÖN', 'VKG', 'BAZ TUTAR', 'UZAK KUR', 'BASE_CCY', 'WEAK_CCY', 'MARGIN_CCY', 'DEPO_BASE', 'DEPO_WEAK', 'INITIAL_MARGIN']].to_dict(orient='records')
        return render_template('teminat_projeksiyon.html',
                               islem_detay=islem_detay_list,
                               banka_mtm=banka_mtm_list,
                               projeksiyon=shock_results,
                               kurlar_tablo=kurlar_tablo,
                               islem_ozeti=islem_ozeti_list,
                               customers=customers_unique,
                               raw_kurlar=raw_kurlar_js,
                               raw_islem=raw_islem_js,
                               server_time=get_server_time())
    except Exception as e:
        return f"Teminat Projeksiyon Hatası: {str(e)}"

@app.route('/turev_sihirbazi')
def turev_sihirbazi_page():
    try:
        json_path = os.path.join(DATA_PATH, "turev_sihirbazi.json")
        if not os.path.exists(json_path):
            return render_template('turev_sihirbazi.html', kontrol_tarihleri=[], limit_tarihleri=[], data_matrix={}, server_time=get_server_time())
        df = pd.read_json(json_path, orient="split")
        df.columns = [str(c).strip().upper() for c in df.columns]
        if 'KONTROL TARİHİ' in df.columns:
            limit_col = None
            for c in ['LİMİT TARİHİ', 'LIMIT TARIHI', 'TARİH', 'TARIH']:
                if c in df.columns:
                    limit_col = c
                    break
            if limit_col:
                df['KONTROL TARİHİ_DT'] = pd.to_datetime(df['KONTROL TARİHİ'], errors='coerce')
                df['LİMİT TARİHİ_DT'] = pd.to_datetime(df[limit_col], errors='coerce')
                df = df.dropna(subset=['KONTROL TARİHİ_DT', 'LİMİT TARİHİ_DT'])
                today_dt = pd.Timestamp(datetime.date.today())
                df = df[df['KONTROL TARİHİ_DT'] >= today_dt]
                df['K_STR'] = df['KONTROL TARİHİ_DT'].dt.strftime('%d/%m/%Y')
                df['L_STR'] = df['LİMİT TARİHİ_DT'].dt.strftime('%d/%m/%Y')
                kontrol_tarihleri = sorted(df['K_STR'].unique(), key=lambda x: datetime.datetime.strptime(x, '%d/%m/%Y'))
                limit_tarihleri = sorted(df['L_STR'].unique(), key=lambda x: datetime.datetime.strptime(x, '%d/%m/%Y'))
                data_matrix = {lt: {} for lt in limit_tarihleri}
                def get_float(row_data, col):
                    if col in row_data.index:
                        v = row_data[col]
                        return float(v) if pd.notna(v) else 0.0
                    return 0.0
                for _, row in df.iterrows():
                    k_str = row['K_STR']
                    l_str = row['L_STR']
                    r7 = get_float(row, 'RISK7') or get_float(row, 'RİSK7')
                    d7 = get_float(row, 'DAYS7')
                    l7 = get_float(row, 'LIMIT7') or get_float(row, 'LİMİT7')
                    t7_raw = get_float(row, 'TOP7')
                    t7 = t7_raw if t7_raw else (l7 + d7)
                    r30 = get_float(row, 'RISK30') or get_float(row, 'RİSK30')
                    d30 = get_float(row, 'DAYS30')
                    l30 = get_float(row, 'LIMIT30') or get_float(row, 'LİMİT30')
                    t30_raw = get_float(row, 'TOP30')
                    t30 = t30_raw if t30_raw else (l30 + d30)
                    r365 = get_float(row, 'RISK365') or get_float(row, 'RİSK365')
                    d365 = get_float(row, 'DAYS365')
                    l365 = get_float(row, 'LIMIT365') or get_float(row, 'LİMİT365')
                    t365_raw = get_float(row, 'TOP365')
                    t365 = t365_raw if t365_raw else (l365 + d365)
                    data_matrix[l_str][k_str] = {
                        'R7': r7, 'T7': t7, 'L7': l7,
                        'R30': r30, 'T30': t30, 'L30': l30,
                        'R365': r365, 'T365': t365, 'L365': l365
                    }
                return render_template('turev_sihirbazi.html',
                                       kontrol_tarihleri=kontrol_tarihleri,
                                       limit_tarihleri=limit_tarihleri,
                                       data_matrix=data_matrix,
                                       server_time=get_server_time())
        return render_template('turev_sihirbazi.html', kontrol_tarihleri=[], limit_tarihleri=[], data_matrix={}, server_time=get_server_time())
    except Exception as e:
        return f"Türev Sihirbazı Sayfa Hatası: {str(e)}"

@app.route('/eft_pos')
def eft_pos_page():
    try:
        json_path = os.path.join(DATA_PATH, "transferler.json")
        if not os.path.exists(json_path):
            return render_template('eft_pos.html', generic_cols=[], data=[], max_min=512, server_time=get_server_time())
        df = pd.read_json(json_path, orient="split")
        df.columns = [str(c).strip() for c in df.columns]
        if df.empty:
            return render_template('eft_pos.html', generic_cols=list(df.columns), data=[], max_min=512, server_time=get_server_time())
        generic_cols = list(df.columns)
        tarih_col = next((c for c in df.columns if c.upper() in ['TARİH', 'TARIH']), None)
        if not tarih_col:
            tarih_col = next((c for c in df.columns if 'TAR' in c.upper()), None)
        tutar_col = next((c for c in df.columns if c.upper() == 'TUTAR'), None)
        if not tutar_col:
            tutar_col = next((c for c in df.columns if 'TUTAR' in c.upper()), None)
        def parse_num(v):
            if v is None or pd.isna(v) or v == "":
                return 0.0
            if isinstance(v, (int, float)):
                return float(v)
            s = str(v).strip()
            if ',' in s and '.' in s:
                if s.rfind(',') > s.rfind('.'):
                    s = s.replace('.', '').replace(',', '.')
                else:
                    s = s.replace(',', '')
            elif ',' in s:
                s = s.replace(',', '.')
            try:
                return float(s)
            except:
                return 0.0
        raw_tutar_series = df[tutar_col].apply(parse_num) if tutar_col else pd.Series(0.0, index=df.index)
        int_min_series = pd.Series(510, index=df.index)
        max_min_val = 512
        if tarih_col:
            dt_series = pd.to_datetime(df[tarih_col], errors='coerce')
            valid_dts = dt_series.dropna()
            if not valid_dts.empty:
                max_dt = valid_dts.max()
                max_min_val = int(max_dt.hour * 60 + max_dt.minute)
                if max_min_val < 512:
                    max_min_val = 512
            def get_int_min(dt):
                if pd.isna(dt):
                    return 510
                return int(dt.hour * 60 + dt.minute)
            int_min_series = dt_series.apply(get_int_min)
            df[tarih_col] = dt_series.dt.strftime('%d/%m/%Y %H:%M:%S').fillna(df[tarih_col].astype(str))
        def format_sorgu_no(x):
            if x is None or pd.isna(x) or x == "":
                return ""
            if isinstance(x, int):
                return str(x)
            if isinstance(x, float):
                return str(int(x)) if x.is_integer() else str(x)
            s = str(x).strip()
            if s.endswith(".0"):
                s = s[:-2]
            return s
        for col in generic_cols:
            if col == tarih_col:
                df[col] = df[col].fillna("")
                continue
            if col.upper() in ['SORGU NO', 'SORGUNO', 'SORGU_NO'] or 'SORGU' in col.upper():
                df[col] = df[col].apply(format_sorgu_no)
                continue
            if pd.api.types.is_numeric_dtype(df[col]):
                if df[col].dtype == 'float64':
                    df[col] = df[col].apply(lambda x: f"{float(x):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".") if pd.notna(x) else "")
                elif df[col].dtype == 'int64':
                    df[col] = df[col].apply(lambda x: f"{int(x):,d}".replace(",", ".") if pd.notna(x) else "")
            else:
                df[col] = df[col].fillna("")
        df['_raw_tutar'] = raw_tutar_series
        df['_int_min'] = int_min_series
        data = df.to_dict(orient='records')
        return render_template('eft_pos.html', generic_cols=generic_cols, data=data, max_min=max_min_val, server_time=get_server_time())
    except Exception as e:
        return f"EFT-PÖS Sayfa Hatası: {str(e)}"

@app.route('/risk')
def risk_page():
    try:
        import unicodedata
        today_date = datetime.date.today()
        start_date_1y = (pd.Timestamp(today_date) - pd.DateOffset(years=1)).date()
        num_days = (today_date - start_date_1y).days + 1
        dates = [(start_date_1y + datetime.timedelta(days=i)).strftime('%Y-%m-%d') for i in range(num_days)]

        def norm_tr(s):
            s = unicodedata.normalize('NFKD', str(s).strip())
            s = ''.join(ch for ch in s if not unicodedata.combining(ch))
            tr_map = str.maketrans("İıŞşĞğÜüÖöÇç", "IISSGGUUOOCC")
            return s.translate(tr_map).upper()

        def find_col(cols, candidates):
            norm_cands = [norm_tr(cand) for cand in candidates]
            for nc in norm_cands:
                for c in cols:
                    if norm_tr(c) == nc:
                        return c
            for nc in norm_cands:
                for c in cols:
                    if nc in norm_tr(c):
                        return c
            return None

        def norm_id(v):
            if v is None or pd.isna(v):
                return ""
            if hasattr(v, 'item'):
                v = v.item()
            if isinstance(v, bool):
                return str(int(v))
            if isinstance(v, int):
                return str(v)
            if isinstance(v, float):
                return str(int(v)) if v.is_integer() else str(v)
            s = str(v).strip()
            if s.endswith(".0") and s[:-2].lstrip("-").isdigit():
                s = s[:-2]
            if s.isdigit():
                s = s.lstrip("0") or "0"
            return s.upper()

        def parse_num_val(v):
            if v is None or pd.isna(v) or v == "":
                return 0.0
            if hasattr(v, 'item'):
                v = v.item()
            if isinstance(v, (int, float)):
                return float(v)
            s = str(v).replace('\xa0', '').replace(' ', '').strip()
            if not s:
                return 0.0
            if ',' in s and '.' in s:
                if s.rfind(',') > s.rfind('.'):
                    s = s.replace('.', '').replace(',', '.')
                else:
                    s = s.replace(',', '')
            elif ',' in s:
                s = s.replace(',', '.')
            try:
                return float(s)
            except:
                return 0.0

        def parse_dt_val(v):
            """Pandas sürümünden bağımsız, tüm tarih/datetime/epoch/YYYYMMDD formatlarını güvenli ayrıştırır."""
            if v is None:
                return None
            if isinstance(v, datetime.datetime):
                return v.replace(tzinfo=None)
            if isinstance(v, datetime.date):
                return datetime.datetime(v.year, v.month, v.day)
            if isinstance(v, (int, float)):
                if pd.isna(v):
                    return None
                iv = int(v)
                s_iv = str(iv)
                if len(s_iv) == 8 and (s_iv.startswith('19') or s_iv.startswith('20')):
                    try:
                        return datetime.datetime.strptime(s_iv, '%Y%m%d')
                    except:
                        pass
                if abs(v) >= 1e11:
                    try:
                        return datetime.datetime.fromtimestamp(v / 1000.0)
                    except:
                        pass
                elif abs(v) >= 1e8:
                    try:
                        return datetime.datetime.fromtimestamp(v)
                    except:
                        pass
                return None

            s = str(v).strip()
            if not s or s.lower() in ('nan', 'none', 'nat', 'null'):
                return None

            if s.endswith('.0') and s[:-2].lstrip('-').isdigit():
                s = s[:-2]

            # 8 haneli YYYYMMDD (örn. 20261215)
            if len(s) == 8 and s.isdigit() and (s.startswith('19') or s.startswith('20')):
                try:
                    return datetime.datetime.strptime(s, '%Y%m%d')
                except:
                    pass

            # Epoch ms / s string olarak gelirse
            if s.isdigit() and len(s) in (10, 12, 13):
                try:
                    num = float(s)
                    return datetime.datetime.fromtimestamp(num / 1000.0 if len(s) >= 12 else num)
                except:
                    pass

            # Sondaki Z veya saat dilimi bilgisini temizle
            s_clean = re.sub(r'(Z|[+-]\d{2}:?\d{2})$', '', s).strip()
            # Kesirli saniyeyi 6 haneye kırp (örn. .1234567 -> .123456)
            s_clean = re.sub(r'(\.\d{6})\d+', r'\1', s_clean)

            # ISO formatı (YYYY-MM-DD...)
            if len(s_clean) >= 10 and s_clean[4] in ('-', '/', '.') and s_clean[:4].isdigit():
                iso_try = s_clean.replace('/', '-').replace('.', '-', 2)
                try:
                    return datetime.datetime.fromisoformat(iso_try)
                except:
                    pass
                for fmt in ('%Y-%m-%d %H:%M:%S.%f', '%Y-%m-%dT%H:%M:%S.%f', '%Y-%m-%d %H:%M:%S', '%Y-%m-%dT%H:%M:%S', '%Y-%m-%d'):
                    try:
                        return datetime.datetime.strptime(iso_try, fmt)
                    except:
                        pass

            # GG.AA.YYYY / GG/AA/YYYY / GG-AA-YYYY formatları
            for fmt in (
                '%d.%m.%Y %H:%M:%S.%f', '%d.%m.%Y %H:%M:%S', '%d.%m.%Y %H:%M', '%d.%m.%Y',
                '%d/%m/%Y %H:%M:%S.%f', '%d/%m/%Y %H:%M:%S', '%d/%m/%Y %H:%M', '%d/%m/%Y',
                '%d-%m-%Y %H:%M:%S', '%d-%m-%Y'
            ):
                try:
                    return datetime.datetime.strptime(s_clean, fmt)
                except:
                    pass

            try:
                ts = pd.to_datetime(s_clean, errors='coerce')
                if pd.notna(ts):
                    return ts.to_pydatetime().replace(tzinfo=None)
            except:
                pass
            return None

        def load_json_split_records(filename):
            """JSON dosyasını doğrudan utf-8 olarak okuyup (columns, rows) döndürür; pandas tarih dönüşüm hatalarını önler."""
            p = os.path.join(DATA_PATH, filename)
            if not os.path.exists(p):
                print(f"[RISK] Dosya bulunamadı: {p}")
                return [], []
            raw_obj = None
            for enc in ('utf-8-sig', 'utf-8', 'cp1254'):
                try:
                    with open(p, 'r', encoding=enc) as f:
                        raw_obj = json.load(f)
                    break
                except Exception:
                    continue
            if raw_obj is None:
                print(f"[RISK] Dosya okunamadı: {p}")
                return [], []
            if isinstance(raw_obj, dict) and 'columns' in raw_obj and 'data' in raw_obj:
                cols = [str(c).strip() for c in raw_obj['columns']]
                return cols, raw_obj['data']
            if isinstance(raw_obj, list) and len(raw_obj) > 0 and isinstance(raw_obj[0], dict):
                cols = [str(c).strip() for c in raw_obj[0].keys()]
                rows = [[r.get(c) for c in cols] for r in raw_obj]
                return cols, rows
            return [], []

        def load_country_id_map():
            """data/ulke_listesi.json dosyasından CountryId -> Ülke Adı haritasını yükler."""
            cmap = {}
            p = os.path.join(DATA_PATH, "ulke_listesi.json")
            if not os.path.exists(p):
                print(f"[RISK] Uyarı: ulke_listesi.json bulunamadı ({p})")
                return cmap
            raw_obj = None
            for enc in ('utf-8-sig', 'utf-8', 'cp1254'):
                try:
                    with open(p, 'r', encoding=enc) as f:
                        raw_obj = json.load(f)
                    break
                except Exception:
                    continue
            if isinstance(raw_obj, dict):
                if 'columns' in raw_obj and 'data' in raw_obj:
                    for row in raw_obj['data']:
                        if len(row) >= 2:
                            cid = norm_id(row[0])
                            cname = str(row[1]).strip() if row[1] is not None else ""
                            if cid and cname:
                                cmap[cid] = cname
                else:
                    for k, v in raw_obj.items():
                        cid = norm_id(k)
                        cname = str(v).strip() if v is not None else ""
                        if cid and cname:
                            cmap[cid] = cname
            elif isinstance(raw_obj, list):
                for item in raw_obj:
                    if isinstance(item, dict):
                        cid = norm_id(item.get('CountryId', item.get('id', item.get('ID', ''))))
                        cname = str(item.get('ÜLKE', item.get('ULKE', item.get('name', '')))).strip()
                        if cid and cname:
                            cmap[cid] = cname
            return cmap

        COUNTRY_ID_MAP = load_country_id_map()

        def resolve_country_name(cid, fallback_name=""):
            if cid in COUNTRY_ID_MAP:
                return COUNTRY_ID_MAP[cid]
            if fallback_name:
                return fallback_name
            return f"Ülke {cid}" if cid else "BİLİNMEYEN"

        u_cols, u_data = load_json_split_records("ulke_limit.json")
        b_cols, b_data = load_json_split_records("banka_limit.json")
        r_cols, r_data = load_json_split_records("banka_risk.json")

        country_names = {}
        customer_info = {}  # acc -> {'name': str, 'cid': str}
        product_names = {}  # pcode -> str

        # 1. Ülke Limit verisini oku
        ulke_rows = []
        if u_cols and u_data:
            u_log_col = find_col(u_cols, ['LogTime', 'LOGTIME', 'LOG TIME', 'TARIH', 'TARİH'])
            u_cid_col = find_col(u_cols, ['CountryId', 'COUNTRYID', 'COUNTRY_ID'])
            u_name_col = find_col(u_cols, ['ÜLKE', 'ULKE'])
            u_lim_col = find_col(u_cols, ['ÜLKE LİMİTİ', 'ULKE LIMITI', 'LİMİT', 'LIMIT'])

            if u_log_col and u_cid_col and u_lim_col:
                i_log = u_cols.index(u_log_col)
                i_cid = u_cols.index(u_cid_col)
                i_name = u_cols.index(u_name_col) if u_name_col else None
                i_lim = u_cols.index(u_lim_col)
                for row in u_data:
                    dt_val = parse_dt_val(row[i_log])
                    if dt_val is None:
                        continue
                    cid = norm_id(row[i_cid])
                    if not cid:
                        continue
                    raw_cname = str(row[i_name]).strip() if (i_name is not None and row[i_name] is not None) else ""
                    country_names[cid] = resolve_country_name(cid, raw_cname)
                    lim_val = parse_num_val(row[i_lim])
                    ulke_rows.append((cid, dt_val, lim_val))

        # 2. Banka Limit verisini oku
        blim_rows = []
        if b_cols and b_data:
            b_pcode_col = find_col(b_cols, ['ÜRÜN KODU', 'URUN KODU', 'PRODUCTCODE', 'PRODUCT CODE'])
            b_pname_col = find_col(b_cols, ['ÜRÜN', 'URUN'])
            b_beg_col = find_col(b_cols, ['BeginDate', 'BEGINDATE', 'BEGIN DATE'])
            b_end_col = find_col(b_cols, ['EndDate', 'ENDDATE', 'END DATE'])
            b_acc_col = find_col(b_cols, ['AccountNumber', 'ACCOUNTNUMBER', 'ACCOUNT NUMBER', 'MÜŞTERİ NO', 'MUSTERI NO'])
            b_mus_col = find_col(b_cols, ['MÜŞTERİ', 'MUSTERI'])
            b_lim_col = find_col(b_cols, ['ÜRÜN LİMİTİ', 'URUN LIMITI', 'LİMİT', 'LIMIT'])
            b_cid_col = find_col(b_cols, ['CountryId', 'COUNTRYID', 'COUNTRY_ID'])

            if b_pcode_col and b_beg_col and b_acc_col and b_lim_col:
                i_pcode = b_cols.index(b_pcode_col)
                i_pname = b_cols.index(b_pname_col) if b_pname_col else None
                i_beg = b_cols.index(b_beg_col)
                i_end = b_cols.index(b_end_col) if b_end_col else None
                i_acc = b_cols.index(b_acc_col)
                i_mus = b_cols.index(b_mus_col) if b_mus_col else None
                i_lim = b_cols.index(b_lim_col)
                i_cid = b_cols.index(b_cid_col) if b_cid_col else None

                for row in b_data:
                    b_dt = parse_dt_val(row[i_beg])
                    if b_dt is None:
                        continue
                    e_dt = parse_dt_val(row[i_end]) if i_end is not None else None
                    acc = norm_id(row[i_acc])
                    pcode = norm_id(row[i_pcode])
                    if not acc or not pcode:
                        continue
                    cid = norm_id(row[i_cid]) if i_cid is not None else ""
                    mname = str(row[i_mus]).strip() if (i_mus is not None and row[i_mus] is not None) else ""
                    pname = str(row[i_pname]).strip() if (i_pname is not None and row[i_pname] is not None) else ""
                    lim_val = parse_num_val(row[i_lim])

                    if cid:
                        country_names[cid] = resolve_country_name(cid, country_names.get(cid, ""))
                    if acc not in customer_info:
                        customer_info[acc] = {'name': mname or acc, 'cid': cid}
                    else:
                        if mname and customer_info[acc]['name'] == acc:
                            customer_info[acc]['name'] = mname
                        if cid and not customer_info[acc]['cid']:
                            customer_info[acc]['cid'] = cid
                    if pname:
                        product_names[pcode] = pname
                    elif pcode not in product_names:
                        product_names[pcode] = pcode

                    blim_rows.append((acc, pcode, cid, b_dt, e_dt, lim_val))

        # 3. Banka Risk verisini oku (son 1 yıl, RİSK kolonundan)
        brisk_agg = {}  # (day_idx, acc, pcode, cid) -> risk_sum
        if r_cols and r_data:
            r_date_col = find_col(r_cols, ['Date', 'DATE', 'TARİH', 'TARIH'])
            r_acc_col = find_col(r_cols, ['AccountNumber', 'ACCOUNTNUMBER', 'ACCOUNT NUMBER', 'MÜŞTERİ NO', 'MUSTERI NO'])
            r_pcode_col = find_col(r_cols, ['productcode', 'PRODUCTCODE', 'PRODUCT CODE', 'ÜRÜN KODU', 'URUN KODU'])
            r_cid_col = find_col(r_cols, ['countryId', 'COUNTRYID', 'COUNTRY_ID'])
            r_risk_col = find_col(r_cols, ['RİSK', 'RISK', 'RİSK TUTARI', 'RISK TUTARI'])

            if r_date_col and r_acc_col and r_pcode_col and r_risk_col:
                i_date = r_cols.index(r_date_col)
                i_acc = r_cols.index(r_acc_col)
                i_pcode = r_cols.index(r_pcode_col)
                i_cid = r_cols.index(r_cid_col) if r_cid_col else None
                i_risk = r_cols.index(r_risk_col)

                for row in r_data:
                    dt_val = parse_dt_val(row[i_date])
                    if dt_val is None:
                        continue
                    d_only = dt_val.date()
                    if d_only < start_date_1y or d_only > today_date:
                        continue
                    day_idx = (d_only - start_date_1y).days
                    acc = norm_id(row[i_acc])
                    pcode = norm_id(row[i_pcode]) or "BELIRSIZ"
                    if not acc:
                        continue
                    cid = norm_id(row[i_cid]) if i_cid is not None else ""
                    if not cid and acc in customer_info:
                        cid = customer_info[acc].get('cid', '')
                    risk_val = parse_num_val(row[i_risk])

                    if cid:
                        country_names[cid] = resolve_country_name(cid, country_names.get(cid, ""))
                    if acc not in customer_info:
                        customer_info[acc] = {'name': acc, 'cid': cid}
                    elif cid and not customer_info[acc]['cid']:
                        customer_info[acc]['cid'] = cid
                    if pcode not in product_names:
                        product_names[pcode] = pcode

                    if risk_val != 0:
                        k = (day_idx, acc, pcode, cid)
                        brisk_agg[k] = brisk_agg.get(k, 0.0) + risk_val
            else:
                print(f"[RISK] banka_risk.json kolonları eşleşmedi! Mevcut kolonlar: {r_cols}")

        # Eksik CountryId'li satırlar varsa BİLİNMEYEN olarak ekle
        if not country_names:
            country_names[""] = "BİLİNMEYEN"
        else:
            has_empty_cid = any(not c for _, _, c, _, _, _ in blim_rows) or any(not k[3] for k in brisk_agg.keys())
            if has_empty_cid and "" not in country_names:
                country_names[""] = "BİLİNMEYEN"

        # 4. Lookup tablolarını oluştur (Ülkeler, Müşteriler, Ürünler alfabetik sıralı)
        tr_sort_map = str.maketrans("ÇĞİIÖŞÜçğıiöşü", "CGIIOSUcgiiosu")
        countries_sorted = sorted(
            country_names.items(),
            key=lambda x: (x[0] == "", x[1].translate(tr_sort_map).upper(), x[0])
        )
        countries_list = [{'id': cid, 'name': cname} for cid, cname in countries_sorted]
        cid_to_idx = {cid: i for i, (cid, _) in enumerate(countries_sorted)}

        customers_sorted = sorted(
            customer_info.items(),
            key=lambda x: x[1]['name'].translate(tr_sort_map).upper()
        )
        customers_list = [
            {'acc': acc, 'name': info['name'], 'cIdx': cid_to_idx.get(info['cid'], cid_to_idx.get('', 0))}
            for acc, info in customers_sorted
        ]
        acc_to_idx = {acc: i for i, (acc, _) in enumerate(customers_sorted)}

        products_sorted = sorted(
            product_names.items(),
            key=lambda x: x[1].translate(tr_sort_map).upper()
        )
        products_list = [{'code': pc, 'name': pn} for pc, pn in products_sorted]
        pcode_to_idx = {pc: i for i, (pc, _) in enumerate(products_sorted)}

        # 5. Ülke Limit değişim noktaları (gün sonu geçerli limit, başlangıç = 0)
        ulke_by_cid = {}
        for cid, dt_val, lim_val in ulke_rows:
            ulke_by_cid.setdefault(cid, []).append((dt_val, lim_val))

        country_limit_changes = {}
        for cid, entries in ulke_by_cid.items():
            if cid not in cid_to_idx:
                continue
            entries.sort(key=lambda x: x[0])
            per_day = {}
            opening_val = 0.0
            for dt_val, lim_val in entries:
                d_only = dt_val.date()
                if d_only <= start_date_1y:
                    opening_val = lim_val
                elif d_only <= today_date:
                    per_day[(d_only - start_date_1y).days] = lim_val
            pts = []
            if opening_val != 0.0:
                pts.append([0, round(opening_val, 2)])
            prev_val = opening_val
            for d_i in sorted(per_day.keys()):
                lv = per_day[d_i]
                if lv != prev_val:
                    pts.append([d_i, round(lv, 2)])
                    prev_val = lv
            if pts:
                country_limit_changes[str(cid_to_idx[cid])] = pts

        # 6. Banka Ürün Limitleri (gün sonu çakışmasız segmentler)
        blim_grouped = {}
        for acc, pcode, cid, b_dt, e_dt, lim_val in blim_rows:
            eff_cid = cid or customer_info.get(acc, {}).get('cid', '')
            blim_grouped.setdefault((acc, pcode), []).append((b_dt, e_dt, lim_val, eff_cid))

        bank_limit_segments = []
        for (acc, pcode), entries in blim_grouped.items():
            m_idx = acc_to_idx.get(acc)
            p_idx = pcode_to_idx.get(pcode)
            if m_idx is None or p_idx is None:
                continue
            entries.sort(key=lambda x: (x[0], x[1] if x[1] is not None else datetime.datetime.max))
            day_lim = [0.0] * num_days
            day_cidx = [-1] * num_days
            for b_dt, e_dt, lim_val, eff_cid in entries:
                b_date = b_dt.date()
                if b_date > today_date:
                    continue
                s_day = max(0, (b_date - start_date_1y).days)
                if e_dt is None or e_dt.year >= 2049:
                    e_day = num_days
                else:
                    e_date = e_dt.date()
                    if e_dt.hour == 23 and e_dt.minute == 59:
                        e_day = min(num_days, (e_date - start_date_1y).days + 1)
                    else:
                        e_day = min(num_days, (e_date - start_date_1y).days)
                if s_day < e_day:
                    c_idx_val = cid_to_idx.get(eff_cid, cid_to_idx.get('', 0))
                    for d_i in range(s_day, e_day):
                        day_lim[d_i] = lim_val
                        day_cidx[d_i] = c_idx_val

            d_i = 0
            while d_i < num_days:
                if day_lim[d_i] != 0.0:
                    seg_start = d_i
                    seg_val = day_lim[d_i]
                    seg_c = day_cidx[d_i]
                    d_i += 1
                    while d_i < num_days and day_lim[d_i] == seg_val and day_cidx[d_i] == seg_c:
                        d_i += 1
                    bank_limit_segments.append([m_idx, p_idx, seg_c, seg_start, d_i, round(seg_val, 2)])
                else:
                    d_i += 1

        # 7. Banka Riskleri
        bank_risk_records = []
        for (day_idx, acc, pcode, cid), r_val in brisk_agg.items():
            m_idx = acc_to_idx.get(acc)
            p_idx = pcode_to_idx.get(pcode)
            c_idx = cid_to_idx.get(cid, cid_to_idx.get('', 0))
            if m_idx is not None and p_idx is not None:
                bank_risk_records.append([day_idx, m_idx, p_idx, c_idx, round(r_val, 2)])

        print(f"[RISK] Yüklendi -> Ülke:{len(countries_list)} | Müşteri:{len(customers_list)} | Ürün:{len(products_list)} | BankaLimitSeg:{len(bank_limit_segments)} | BankaRisk:{len(bank_risk_records)}")

        risk_payload = {
            'dates': dates,
            'countries': countries_list,
            'customers': customers_list,
            'products': products_list,
            'countryLimitChanges': country_limit_changes,
            'bankLimits': bank_limit_segments,
            'bankRisks': bank_risk_records
        }

        return render_template('risk.html', risk_data=risk_payload, server_time=get_server_time())
    except Exception as e:
        return f"Risk Sayfa Hatası: {str(e)}"

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000)
# EOF app_flask.py
