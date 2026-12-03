# worker.py
import pyodbc
import pandas as pd
import time
import os
import warnings
import concurrent.futures
import requests
import shutil
import re

warnings.filterwarnings("ignore", category=UserWarning)

DB_STR = "DRIVER={SQL Server};SERVER=DENIZ,1433;DATABASE=BOA;Trusted_Connection=yes;timeout=30;"

BASE_PATH = r"\\splktfs\Aktif Pasif Yonetimi\Aktif Pasif\PARA PİYASALARI\İbrahim Çağlayan\Dashboard"
QUERY_PATH = os.path.join(BASE_PATH, "queries")
DATA_PATH = os.path.join(BASE_PATH, "data")
HTML_OUTPUT_PATH = os.path.join(BASE_PATH, "majula")

for p in [QUERY_PATH, DATA_PATH, HTML_OUTPUT_PATH]:
    if not os.path.exists(p):
        try:
            os.makedirs(p)
        except:
            pass

# /kartlar rotası sözlüğe eklendi
PAGES = {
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
    "/swap_performans": "majula_swap_performans.html",
    "/teminat_cagrilari": "majula_teminat_cagrilari.html",
    "/teminat_projeksiyon": "majula_teminat_projeksiyon.html",
    "/turev_sihirbazi": "majula_turev_sihirbazi.html",
    "/eft_pos": "majula_eft_pos.html"
}

def get_sql_queries():
    queries = {}
    if not os.path.exists(QUERY_PATH):
        return queries
    for file in os.listdir(QUERY_PATH):
        if file.endswith(".sql"):
            name = file.replace(".sql", "")
            # Teorik sorgusu artık işlenmeyecek
            if name.lower() == "teorik":
                continue
            file_path = os.path.join(QUERY_PATH, file)
            try:
                try:
                    with open(file_path, 'r', encoding='utf-8') as f:
                        content = f.read()
                except:
                    with open(file_path, 'r', encoding='cp1254') as f:
                        content = f.read()
                if content.strip():
                    queries[name] = "SET NOCOUNT ON; " + content
            except Exception as e:
                print(f"[{time.strftime('%H:%M:%S')}] Dosya Okuma Hatası ({file}): {e}")
    return queries

def fetch_and_save(name, sql):
    conn = None
    try:
        conn = pyodbc.connect(DB_STR)
        cursor = conn.cursor()
        cursor.execute(sql)
        while cursor.description is None:
            if not cursor.nextset():
                break
        if cursor.description is not None:
            columns = [column[0] for column in cursor.description]
            rows = cursor.fetchall()
            df = pd.DataFrame.from_records(rows, columns=columns)
        else:
            df = pd.DataFrame()
        df.columns = [c.strip() for c in df.columns]
        output_path = os.path.join(DATA_PATH, f"{name}.json")
        df.to_json(output_path, orient="split", date_format="iso", force_ascii=False)
        print(f"[{time.strftime('%H:%M:%S')}] BAŞARILI: {name} ({len(df)} satır)")
    except Exception as e:
        print(f"[{time.strftime('%H:%M:%S')}] HATA ({name}): {str(e)}")
    finally:
        if conn:
            conn.close()

def generate_static_majula():
    time.sleep(2)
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

    for flask_route, static_filename in PAGES.items():
        try:
            url = f"http://127.0.0.1:5000{flask_route}"
            req_timeout = 45 if flask_route == "/kartlar" else 15
            response = requests.get(url, timeout=req_timeout)
            if response.status_code != 200:
                print(f"[{time.strftime('%H:%M:%S')}] UYARI: {flask_route} alınamadı (HTTP {response.status_code}).")
                continue
            html_content = response.text

            for route in sorted(PAGES.keys(), key=len, reverse=True):
                filename = PAGES[route]
                html_content = re.sub(rf'href="{route}"', f'href="{filename}"', html_content)
                html_content = re.sub(rf"href='{route}'", f"href='{filename}'", html_content)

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

            temp_file = os.path.join(HTML_OUTPUT_PATH, f"temp_{static_filename}")
            final_file = os.path.join(HTML_OUTPUT_PATH, static_filename)

            with open(temp_file, "w", encoding="utf-8") as f:
                f.write(html_content)
            os.replace(temp_file, final_file)

            print(f"[{time.strftime('%H:%M:%S')}] YARATILDI: {static_filename} (Klasör: majula/)")
        except requests.exceptions.RequestException as e:
            print(f"[{time.strftime('%H:%M:%S')}] UYARI: Flask sunucusuna ulaşılamıyor. Detay: {e}")
            break
        except Exception as e:
            print(f"[{time.strftime('%H:%M:%S')}] HATA ({static_filename} oluşturulurken): {str(e)}")

def main():
    print("Worker aktif. Temp tablo, EŞ ZAMANLI (Thread), ÇOKLU SAYFA ve STATİK HTML desteği devrede.")
    print(f"Sorgu tarama periyodu: 3 Dakika (180 sn)")
    while True:
        queries = get_sql_queries()
        if not queries:
            print(f"[{time.strftime('%H:%M:%S')}] Bilgi: 'queries' klasöründe .sql dosyası bulunamadı.")
        else:
            with concurrent.futures.ThreadPoolExecutor(max_workers=10) as executor:
                futures = {executor.submit(fetch_and_save, name, sql): name for name, sql in queries.items()}
                for future in concurrent.futures.as_completed(futures):
                    pass
            generate_static_majula()
        time.sleep(180)

if __name__ == "__main__":
    main()
# EOF worker.py