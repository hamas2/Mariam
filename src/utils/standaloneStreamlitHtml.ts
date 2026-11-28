/**
 * Generates a 100% standalone, single-file Streamlit HTML application (`vision_ai_streamlit.html`)
 * powered by @stlite/browser (WebAssembly Python + Streamlit running entirely in the browser).
 *
 * The generated HTML file can be downloaded and double-clicked on any computer (Windows, macOS, Linux)
 * without installing Python or running any local backend server.
 * It supports:
 *  1. Direct OpenAI Responses API (/v1/responses) & Google Gemini Vision API calls from Python in the browser, OR
 *  2. Automatic connection to the hosted Vision AI backend URL so it works immediately with zero setup.
 */
export function buildStandaloneStreamlitHtml(defaultBackendOrigin: string): string {
  const escapedOrigin = defaultBackendOrigin.replace(/"/g, '');

  const pythonStreamlitCode = `import base64
import io
import json
from datetime import datetime
import streamlit as st
from PIL import Image
from pyodide.http import pyfetch

st.set_page_config(
    page_title="Vision AI — Universal Image Recognition",
    page_icon="🔍",
    layout="wide",
    initial_sidebar_state="expanded",
)

# ---------------------------------------------------------------------------
# Session State Initialization
# ---------------------------------------------------------------------------
if "language" not in st.session_state:
    st.session_state.language = "en"
if "theme_mode" not in st.session_state:
    st.session_state.theme_mode = "Light"
if "analysis_result" not in st.session_state:
    st.session_state.analysis_result = None
if "comparison_result" not in st.session_state:
    st.session_state.comparison_result = None
if "chat_messages" not in st.session_state:
    st.session_state.chat_messages = []
if "active_images_b64" not in st.session_state:
    st.session_state.active_images_b64 = []
if "history" not in st.session_state:
    st.session_state.history = []

# ---------------------------------------------------------------------------
# Bilingual UI Dictionary (English LTR & Arabic RTL)
# ---------------------------------------------------------------------------
TEXT = {
    "en": {
        "app_title": "Vision AI",
        "tagline": "Understand Any Image with Artificial Intelligence",
        "subtitle": "Universal Multimodal Image Recognition, OCR, Comparison & Visual Q&A Assistant",
        "sidebar_settings": "Configuration & Controls",
        "lang_label": "Interface & Output Language",
        "theme_label": "Appearance Theme",
        "provider_mode": "AI Connection Mode",
        "mode_cloud": "Connected Vision AI Server (Ready)",
        "mode_openai": "Direct OpenAI API Key (Responses API)",
        "mode_gemini": "Direct Google Gemini API Key",
        "api_key_input": "Enter API Key",
        "model_input": "Vision Model Name",
        "focus_label": "Analysis Focus Mode",
        "focus_options": {
            "comprehensive": "Comprehensive 10-Point Analysis",
            "ocr": "OCR & Visible Text Extraction",
            "detailed_description": "Deep Visual & Aesthetic Description",
            "complex_scene": "Multi-Object & Complex Scene Breakdown",
        },
        "tab_analyze": "1. Universal Image Analysis",
        "tab_chat": "2. Interactive Visual Assistant",
        "tab_compare": "3. Compare Two Images",
        "tab_history": "4. Recent History & Export",
        "upload_label": "Upload one or more images (JPEG, JPG, PNG, WEBP — Max 10 MB each)",
        "analyze_btn": "Analyze Image(s) with Vision AI",
        "clear_btn": "Clear & Start New Analysis",
        "analyzing_msg": "Analyzing visual content, objects, text, and context...",
        "sec_main": "1. Main Identification",
        "sec_desc": "2. Detailed Description",
        "sec_cat": "3. General Category",
        "sec_spec": "4. Specific Identification",
        "sec_cert": "Certainty Assessment (Qualitative)",
        "sec_vis": "5. Visual Characteristics",
        "sec_obj": "6. Additional Identified Objects",
        "sec_ocr": "7. Extracted Visible Text (OCR)",
        "sec_ctx": "8. Scene Context & Relationships",
        "sec_facts": "9. Interesting Subject Facts",
        "sec_lim": "10. Identification Limitations & Honesty Notes",
        "sec_specialized": "Specialized Subject Profile",
        "chat_header": "Ask Follow-Up Questions About the Uploaded Image",
        "chat_placeholder": "Ask anything about this image (e.g., What is this used for? Explain the text...)",
        "suggested_q": "Suggested Questions for This Image:",
        "compare_header": "Side-by-Side Visual Image Comparison",
        "upload_a": "Upload First Image (Image A)",
        "upload_b": "Upload Second Image (Image B)",
        "compare_btn": "Compare Image A & Image B",
        "export_html_btn": "Download Printable Report (.html / Save as PDF)",
        "export_json_btn": "Download Structured Results (.json)",
        "no_image_warn": "Please upload at least one valid image first.",
    },
    "ar": {
        "app_title": "Vision AI — رؤية الذكاء الاصطناعي",
        "tagline": "افهم أي صورة باستخدام الذكاء الاصطناعي متعدد الوسائط",
        "subtitle": "منصة شاملة للتعرف على الصور، استخراج النصوص OCR، مقارنة الصور، والمساعد البصري التفاعلي",
        "sidebar_settings": "الإعدادات والتحكم",
        "lang_label": "لغة الواجهة والنتائج",
        "theme_label": "المظهر (فاتح / داكن)",
        "provider_mode": "وضع الاتصال بالذكاء الاصطناعي",
        "mode_cloud": "خادم Vision AI المتصل (جاهز فوراً)",
        "mode_openai": "مفتاح OpenAI مباشر (Responses API)",
        "mode_gemini": "مفتاح Google Gemini مباشر",
        "api_key_input": "أدخل مفتاح API",
        "model_input": "اسم نموذج الرؤية (VISION_MODEL)",
        "focus_label": "تركيز التحليل البصري",
        "focus_options": {
            "comprehensive": "تحليل شامل متكامل (10 محاور)",
            "ocr": "استخراج النصوص وقراءة المستندات (OCR)",
            "detailed_description": "وصف بصري تفصيلي دقيق",
            "complex_scene": "تفكيك المشاهد المعقدة وتعدد الكائنات",
        },
        "tab_analyze": "1. تحليل الصور الشامل",
        "tab_chat": "2. المساعد التفاعلي للصورة",
        "tab_compare": "3. مقارنة صورتين",
        "tab_history": "4. السجل والتصدير",
        "upload_label": "ارفع صورة أو عدة صور (JPEG, JPG, PNG, WEBP — بحد أقصى 10 ميجابايت)",
        "analyze_btn": "تحليل الصورة بالذكاء الاصطناعي",
        "clear_btn": "مسح وبدء تحليل جديد",
        "analyzing_msg": "جاري فحص المحتوى البصري والكائنات والنصوص والسياق...",
        "sec_main": "1. التحديد الرئيسي",
        "sec_desc": "2. الوصف التفصيلي",
        "sec_cat": "3. الفئة العامة",
        "sec_spec": "4. التحديد الدقيق (النوع / الطراز / الفصيلة)",
        "sec_cert": "مستوى اليقين البصري (وصفي صادق)",
        "sec_vis": "5. الخصائص البصرية",
        "sec_obj": "6. الكائنات الإضافية المكتشفة",
        "sec_ocr": "7. النصوص الظاهرة المستخرجة (OCR)",
        "sec_ctx": "8. السياق العام والعلاقات في المشهد",
        "sec_facts": "9. معلومات وحقائق مفيدة",
        "sec_lim": "10. حدود التحديد البصري وملاحظات الدقة",
        "sec_specialized": "البطاقة التخصصية للموضوع",
        "chat_header": "اسأل المساعد الذكي أي سؤال إضافي حول الصورة المرفوعة",
        "chat_placeholder": "اكتب سؤالك عن الصورة هنا...",
        "suggested_q": "أسئلة مقترحة حول هذه الصورة:",
        "compare_header": "مقارنة بصرية شاملة بين صورتين",
        "upload_a": "ارفع الصورة الأولى (Image A)",
        "upload_b": "ارفع الصورة الثانية (Image B)",
        "compare_btn": "مقارنة الصورتين الآن",
        "export_html_btn": "تحميل التقرير القابل للطباعة كـ PDF (.html)",
        "export_json_btn": "تحميل البيانات المنظمة (.json)",
        "no_image_warn": "يرجى رفع صورة صالحة واحدة على الأقل أولاً.",
    },
}

# ---------------------------------------------------------------------------
# Sidebar Controls
# ---------------------------------------------------------------------------
with st.sidebar:
    st.markdown("## 🔍 Vision AI")
    lang_choice = st.selectbox(
        "Language / اللغة",
        options=["en", "ar"],
        format_func=lambda x: "English (LTR)" if x == "en" else "العربية (RTL)",
        index=0 if st.session_state.language == "en" else 1,
    )
    st.session_state.language = lang_choice
    t = TEXT[lang_choice]

    theme_choice = st.radio(
        t["theme_label"],
        options=["Light", "Dark"],
        horizontal=True,
        index=0 if st.session_state.theme_mode == "Light" else 1,
    )
    st.session_state.theme_mode = theme_choice

    st.divider()
    st.subheader(t["sidebar_settings"])

    conn_mode = st.selectbox(
        t["provider_mode"],
        options=["cloud", "openai", "gemini"],
        format_func=lambda m: t["mode_" + m],
    )

    backend_url = "${escapedOrigin}"
    api_key = ""
    vision_model = ""

    if conn_mode == "cloud":
        backend_url = st.text_input("Vision AI Server URL", value="${escapedOrigin}")
    elif conn_mode == "openai":
        api_key = st.text_input(t["api_key_input"] + " (OPENAI_API_KEY)", type="password")
        vision_model = st.text_input(t["model_input"], value="gpt-4.1-mini")
    elif conn_mode == "gemini":
        api_key = st.text_input(t["api_key_input"] + " (GEMINI_API_KEY)", type="password")
        vision_model = st.text_input(t["model_input"], value="gemini-2.5-flash")

    focus_keys = list(t["focus_options"].keys())
    focus_mode = st.selectbox(
        t["focus_label"],
        options=focus_keys,
        format_func=lambda k: t["focus_options"][k],
    )

    if st.button(t["clear_btn"], use_container_width=True):
        st.session_state.analysis_result = None
        st.session_state.comparison_result = None
        st.session_state.chat_messages = []
        st.session_state.active_images_b64 = []
        st.rerun()

# Apply RTL / Theme custom styling
dir_css = "direction: rtl; text-align: right;" if lang_choice == "ar" else "direction: ltr; text-align: left;"
dark_css = """
.stApp { background-color: #090D16; color: #F8FAFC; }
""" if theme_choice == "Dark" else ""

st.markdown(
    f"""
    <style>
    .main .block-container {{ {dir_css} max-width: 1200px; padding-top: 1.5rem; }}
    {dark_css}
    .vision-card {{
        border: 1px solid rgba(148, 163, 184, 0.28);
        border-radius: 10px;
        padding: 1rem 1.25rem;
        margin-bottom: 1rem;
    }}
    </style>
    """,
    unsafe_allow_html=True,
)

# ---------------------------------------------------------------------------
# Image Validation & Safe Optimization Module (Pillow)
# ---------------------------------------------------------------------------
ALLOWED_FORMATS = {"JPEG", "JPG", "PNG", "WEBP"}
MAX_FILE_BYTES = 10 * 1024 * 1024  # 10 MB

def validate_and_prepare_image(uploaded_file):
    raw_bytes = uploaded_file.getvalue()
    if len(raw_bytes) == 0:
        raise ValueError(f"File '{uploaded_file.name}' is empty.")
    if len(raw_bytes) > MAX_FILE_BYTES:
        raise ValueError(f"File '{uploaded_file.name}' exceeds the 10 MB size limit.")

    try:
        img = Image.open(io.BytesIO(raw_bytes))
        fmt = (img.format or "").upper()
    except Exception as exc:
        raise ValueError(f"File '{uploaded_file.name}' is not a valid image file.") from exc

    if fmt not in ALLOWED_FORMATS:
        raise ValueError(f"Unsupported format '{fmt}'. Allowed: JPEG, PNG, WEBP.")

    # Optimize oversized dimensions (>1600px) while preserving visual detail
    max_dim = 1600
    if max(img.size) > max_dim:
        ratio = max_dim / float(max(img.size))
        new_size = (int(img.size[0] * ratio), int(img.size[1] * ratio))
        img = img.resize(new_size, Image.Resampling.LANCZOS)

    out_buf = io.BytesIO()
    save_fmt = "JPEG" if fmt in ("JPEG", "JPG") else fmt
    if save_fmt == "JPEG" and img.mode in ("RGBA", "P"):
        img = img.convert("RGB")
    img.save(out_buf, format=save_fmt, quality=88)
    encoded = base64.b64encode(out_buf.getvalue()).decode("utf-8")
    mime = f"image/{save_fmt.lower()}"
    return {
        "name": uploaded_file.name,
        "mimeType": mime,
        "data": encoded,
        "width": img.size[0],
        "height": img.size[1],
        "size_kb": round(len(raw_bytes) / 1024, 1),
        "pil_image": img,
    }

# ---------------------------------------------------------------------------
# AI Provider Abstraction (Server / Direct OpenAI Responses API / Direct Gemini)
# ---------------------------------------------------------------------------
SCHEMA_PROMPT = """Return ONLY valid JSON with these exact keys:
{
  "mainIdentification": "What is shown in the image",
  "detailedDescription": "Comprehensive visual explanation",
  "category": "General category",
  "specificIdentification": "Exact species, breed, model, brand, landmark, or dish when identifiable",
  "certaintyLevel": "high | moderate | limited",
  "certaintyExplanation": "Honest explanation of certainty based on visible evidence (never use fake percentages)",
  "visualCharacteristics": {
    "colors": ["color1", "color2"],
    "shapesAndStructure": "Visible geometry and structure",
    "texturesAndMaterials": "Surface textures and materials",
    "distinctiveFeatures": ["trait1", "trait2"]
  },
  "additionalObjects": [
    {"name": "object", "details": "description", "positionOrRole": "foreground/background/role"}
  ],
  "visibleText": "Exact OCR text extracted from the image or empty string",
  "visibleTextNotes": "Notes on text script, layout, or legibility",
  "context": "Scene interpretation and relationships between objects",
  "interestingFacts": ["fact 1", "fact 2", "fact 3"],
  "limitations": ["What cannot be determined from the image alone"],
  "specializedDetails": {
    "domainTitle": "Subject-Specific Profile (e.g., Botanical Profile, Vehicle Specs, Culinary Profile) or null",
    "fields": [{"label": "Field Name", "value": "Field Value"}]
  },
  "suggestedQuestions": ["Question 1?", "Question 2?", "Question 3?", "Question 4?"]
}"""

async def call_analyze_api(images_payload, language, focus):
    lang_name = "Arabic (العربية الفصحى)" if language == "ar" else "English"
    if conn_mode == "cloud":
        url = backend_url.rstrip("/") + "/api/analyze"
        resp = await pyfetch(
            url,
            method="POST",
            headers={"Content-Type": "application/json"},
            body=json.dumps({
                "images": [{"mimeType": i["mimeType"], "data": i["data"], "name": i["name"]} for i in images_payload],
                "language": language,
                "focusMode": focus,
            }),
        )
        data = await resp.json()
        if resp.status >= 400:
            raise RuntimeError(data.get("error", f"API Error ({resp.status})"))
        return data

    elif conn_mode == "openai":
        if not api_key.strip():
            raise RuntimeError("Please enter your OPENAI_API_KEY in the sidebar.")
        content = []
        for img in images_payload:
            content.append({
                "type": "input_image",
                "image_url": f"data:{img['mimeType']};base64,{img['data']}",
            })
        content.append({
            "type": "input_text",
            "text": f"Analyze the uploaded image(s) thoroughly in {lang_name}. Focus mode: {focus}. Never invent fake confidence percentages.\\n\\n{SCHEMA_PROMPT}",
        })
        resp = await pyfetch(
            "https://api.openai.com/v1/responses",
            method="POST",
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key.strip()}",
            },
            body=json.dumps({
                "model": vision_model.strip() or "gpt-4.1-mini",
                "input": [{"role": "user", "content": content}],
            }),
        )
        raw = await resp.json()
        if resp.status >= 400:
            raise RuntimeError(raw.get("error", {}).get("message", "OpenAI API Error"))
        out_text = raw.get("output_text", "")
        if not out_text:
            for item in raw.get("output", []):
                for c in item.get("content", []):
                    if c.get("type") in ("output_text", "text"):
                        out_text += c.get("text", "")
        cleaned = out_text.strip().removeprefix("\`\`\`json").removesuffix("\`\`\`").strip()
        parsed = json.loads(cleaned)
        parsed["provider"] = "OpenAI Responses API"
        parsed["model"] = vision_model.strip() or "gpt-4.1-mini"
        parsed["analyzedAt"] = datetime.utcnow().isoformat()
        return parsed

    elif conn_mode == "gemini":
        if not api_key.strip():
            raise RuntimeError("Please enter your GEMINI_API_KEY in the sidebar.")
        model_id = vision_model.strip() or "gemini-2.5-flash"
        parts = []
        for img in images_payload:
            parts.append({"inline_data": {"mime_type": img["mimeType"], "data": img["data"]}})
        parts.append({
            "text": f"Analyze the image(s) thoroughly in {lang_name}. Focus mode: {focus}. Do not use fake percentages.\\n\\n{SCHEMA_PROMPT}"
        })
        resp = await pyfetch(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model_id}:generateContent?key={api_key.strip()}",
            method="POST",
            headers={"Content-Type": "application/json"},
            body=json.dumps({
                "contents": [{"parts": parts}],
                "generationConfig": {"responseMimeType": "application/json"},
            }),
        )
        raw = await resp.json()
        if resp.status >= 400:
            raise RuntimeError(raw.get("error", {}).get("message", "Gemini API Error"))
        text_out = raw["candidates"][0]["content"]["parts"][0]["text"]
        cleaned = text_out.strip().removeprefix("\`\`\`json").removesuffix("\`\`\`").strip()
        parsed = json.loads(cleaned)
        parsed["provider"] = "Google Gemini Vision"
        parsed["model"] = model_id
        parsed["analyzedAt"] = datetime.utcnow().isoformat()
        return parsed

async def call_chat_api(images_payload, language, question, history, analysis_summary):
    lang_name = "Arabic" if language == "ar" else "English"
    if conn_mode == "cloud":
        url = backend_url.rstrip("/") + "/api/chat"
        resp = await pyfetch(
            url,
            method="POST",
            headers={"Content-Type": "application/json"},
            body=json.dumps({
                "images": [{"mimeType": i["mimeType"], "data": i["data"]} for i in images_payload],
                "language": language,
                "question": question,
                "history": history,
                "analysisContext": analysis_summary,
            }),
        )
        data = await resp.json()
        if resp.status >= 400:
            raise RuntimeError(data.get("error", "Chat API Error"))
        return data.get("answer", "")

    elif conn_mode == "openai":
        content = [
            {"type": "input_image", "image_url": f"data:{i['mimeType']};base64,{i['data']}"}
            for i in images_payload
        ]
        content.append({
            "type": "input_text",
            "text": f"Context: {analysis_summary}\\nAnswer in {lang_name} based strictly on the visible image. Distinguish visible facts from assumptions.\\nQuestion: {question}",
        })
        resp = await pyfetch(
            "https://api.openai.com/v1/responses",
            method="POST",
            headers={"Content-Type": "application/json", "Authorization": f"Bearer {api_key.strip()}"},
            body=json.dumps({"model": vision_model.strip() or "gpt-4.1-mini", "input": [{"role": "user", "content": content}]}),
        )
        raw = await resp.json()
        out_text = raw.get("output_text", "")
        if not out_text:
            for item in raw.get("output", []):
                for c in item.get("content", []):
                    if c.get("type") in ("output_text", "text"):
                        out_text += c.get("text", "")
        return out_text

    elif conn_mode == "gemini":
        model_id = vision_model.strip() or "gemini-2.5-flash"
        parts = [{"inline_data": {"mime_type": i["mimeType"], "data": i["data"]}} for i in images_payload]
        parts.append({"text": f"Context: {analysis_summary}\\nAnswer in {lang_name} based strictly on the image.\\nQuestion: {question}"})
        resp = await pyfetch(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model_id}:generateContent?key={api_key.strip()}",
            method="POST",
            headers={"Content-Type": "application/json"},
            body=json.dumps({"contents": [{"parts": parts}]}),
        )
        raw = await resp.json()
        return raw["candidates"][0]["content"]["parts"][0]["text"]

async def call_compare_api(img_a, img_b, language):
    if conn_mode == "cloud":
        url = backend_url.rstrip("/") + "/api/compare"
        resp = await pyfetch(
            url,
            method="POST",
            headers={"Content-Type": "application/json"},
            body=json.dumps({
                "imageA": {"mimeType": img_a["mimeType"], "data": img_a["data"]},
                "imageB": {"mimeType": img_b["mimeType"], "data": img_b["data"]},
                "language": language,
            }),
        )
        data = await resp.json()
        if resp.status >= 400:
            raise RuntimeError(data.get("error", "Comparison Error"))
        return data
    else:
        # Fallback to multi-image analysis for direct keys
        return await call_analyze_api([img_a, img_b], language, "comprehensive")

# ---------------------------------------------------------------------------
# Printable HTML / PDF Report Builder
# ---------------------------------------------------------------------------
def build_printable_report_html(res):
    spec_html = ""
    if res.get("specializedDetails") and res["specializedDetails"].get("fields"):
        rows = "".join(
            f"<tr><td style='padding:6px 10px;border:1px solid #cbd5e1;font-weight:600;'>{f.get('label','')}</td>"
            f"<td style='padding:6px 10px;border:1px solid #cbd5e1;'>{f.get('value','')}</td></tr>"
            for f in res["specializedDetails"]["fields"]
        )
        spec_html = f"<h3>{res['specializedDetails'].get('domainTitle','Specialized Profile')}</h3><table style='width:100%;border-collapse:collapse;'>{rows}</table>"

    return f"""<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>Vision AI Report — {res.get('mainIdentification','')}</title>
<style>
body {{ font-family: sans-serif; max-width: 820px; margin: 24px auto; color: #0f172a; line-height: 1.6; }}
h1 {{ color: #1d4ed8; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; }}
.box {{ background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; margin-bottom: 14px; }}
</style>
</head>
<body onload="window.print()">
<h1>Vision AI — Visual Analysis Report</h1>
<div class="box">
  <strong>Main Identification:</strong> {res.get('mainIdentification','')}<br>
  <strong>Category:</strong> {res.get('category','')} | <strong>Specific Identification:</strong> {res.get('specificIdentification','')}<br>
  <strong>Certainty Level:</strong> {res.get('certaintyLevel','')} — {res.get('certaintyExplanation','')}
</div>
<h3>Detailed Description</h3><p>{res.get('detailedDescription','')}</p>
{spec_html}
<h3>Scene Context</h3><p>{res.get('context','')}</p>
<h3>Extracted Visible Text (OCR)</h3><pre class="box">{res.get('visibleText','') or 'None'}</pre>
<h3>Identification Limitations</h3><ul>{"".join(f"<li>{l}</li>" for l in res.get('limitations',[]))}</ul>
</body></html>"""

# ---------------------------------------------------------------------------
# Main Header & Navigation Tabs
# ---------------------------------------------------------------------------
st.title(f"🔍 {t['app_title']}")
st.markdown(f"**{t['tagline']}** — *{t['subtitle']}*")

tab1, tab2, tab3, tab4 = st.tabs([
    t["tab_analyze"],
    t["tab_chat"],
    t["tab_compare"],
    t["tab_history"],
])

# ===========================================================================
# TAB 1: Universal Image Analysis
# ===========================================================================
with tab1:
    uploaded_files = st.file_uploader(
        t["upload_label"],
        type=["jpg", "jpeg", "png", "webp"],
        accept_multiple_files=True,
        key="main_uploader",
    )

    valid_images = []
    if uploaded_files:
        cols = st.columns(min(len(uploaded_files), 4))
        for idx, ufile in enumerate(uploaded_files[:4]):
            try:
                info = validate_and_prepare_image(ufile)
                valid_images.append(info)
                with cols[idx % len(cols)]:
                    st.image(info["pil_image"], caption=f"{info['name']} ({info['width']}x{info['height']} · {info['size_kb']} KB)", use_container_width=True)
            except Exception as err:
                st.error(str(err))

    if st.button(t["analyze_btn"], type="primary", use_container_width=True, disabled=len(valid_images) == 0):
        with st.spinner(t["analyzing_msg"]):
            try:
                result = await call_analyze_api(valid_images, st.session_state.language, focus_mode)
                st.session_state.analysis_result = result
                st.session_state.active_images_b64 = valid_images
                st.session_state.chat_messages = []
                st.session_state.history.insert(0, {
                    "title": result.get("mainIdentification", "Image Analysis"),
                    "category": result.get("category", ""),
                    "timestamp": datetime.now().strftime("%H:%M:%S"),
                    "result": result,
                })
            except Exception as api_err:
                st.error(f"Analysis failed: {api_err}")

    res = st.session_state.analysis_result
    if res:
        st.divider()
        c1, c2, c3 = st.columns(3)
        c1.metric(t["sec_main"], res.get("mainIdentification", "—"))
        c2.metric(t["sec_cat"], res.get("category", "—"))
        c3.metric(t["sec_spec"], res.get("specificIdentification", "—"))

        cert_level = str(res.get("certaintyLevel", "moderate")).upper()
        st.info(f"**{t['sec_cert']}:** [{cert_level}] — {res.get('certaintyExplanation', '')}")

        st.subheader(t["sec_desc"])
        st.write(res.get("detailedDescription", ""))

        # Dynamic Specialized Subject Profile (Flowers, Animals, Vehicles, Products, Food, etc.)
        spec = res.get("specializedDetails")
        if spec and isinstance(spec, dict) and spec.get("fields"):
            st.subheader(f"✨ {spec.get('domainTitle') or t['sec_specialized']}")
            scols = st.columns(2)
            for i, field in enumerate(spec["fields"]):
                with scols[i % 2]:
                    st.markdown(f"**{field.get('label', '')}:** {field.get('value', '')}")

        col_vis, col_ctx = st.columns(2)
        with col_vis:
            with st.expander(t["sec_vis"], expanded=True):
                vc = res.get("visualCharacteristics", {})
                st.markdown(f"**Colors:** {', '.join(vc.get('colors', []))}")
                st.markdown(f"**Shapes & Structure:** {vc.get('shapesAndStructure', '')}")
                st.markdown(f"**Textures & Materials:** {vc.get('texturesAndMaterials', '')}")
                if vc.get("distinctiveFeatures"):
                    st.markdown("**Distinctive Features:**")
                    for feat in vc["distinctiveFeatures"]:
                        st.markdown(f"- {feat}")

        with col_ctx:
            with st.expander(t["sec_ctx"], expanded=True):
                st.write(res.get("context", ""))
            with st.expander(t["sec_obj"], expanded=True):
                objs = res.get("additionalObjects", [])
                if objs:
                    for obj in objs:
                        st.markdown(f"- **{obj.get('name', '')}** ({obj.get('positionOrRole', '')}): {obj.get('details', '')}")
                else:
                    st.caption("No secondary objects listed.")

        with st.expander(t["sec_ocr"], expanded=bool(res.get("visibleText"))):
            if res.get("visibleText"):
                st.code(res["visibleText"], language=None)
                if res.get("visibleTextNotes"):
                    st.caption(res["visibleTextNotes"])
            else:
                st.caption("No readable text detected in this image.")

        col_facts, col_lim = st.columns(2)
        with col_facts:
            with st.expander(t["sec_facts"], expanded=True):
                for fact in res.get("interestingFacts", []):
                    st.markdown(f"- {fact}")
        with col_lim:
            with st.expander(t["sec_lim"], expanded=True):
                for lim in res.get("limitations", []):
                    st.markdown(f"- ⚠️ {lim}")

        # Export actions
        dl_col1, dl_col2 = st.columns(2)
        with dl_col1:
            st.download_button(
                t["export_html_btn"],
                data=build_printable_report_html(res),
                file_name="vision_ai_report.html",
                mime="text/html",
                use_container_width=True,
            )
        with dl_col2:
            st.download_button(
                t["export_json_btn"],
                data=json.dumps(res, ensure_ascii=False, indent=2),
                file_name="vision_ai_analysis.json",
                mime="application/json",
                use_container_width=True,
            )

# ===========================================================================
# TAB 2: Interactive AI Visual Assistant
# ===========================================================================
with tab2:
    st.subheader(t["chat_header"])
    if not st.session_state.active_images_b64:
        st.warning(t["no_image_warn"])
    else:
        res = st.session_state.analysis_result or {}
        suggested = res.get("suggestedQuestions", [])
        if suggested:
            st.caption(t["suggested_q"])
            q_cols = st.columns(2)
            for idx, sq in enumerate(suggested[:4]):
                if q_cols[idx % 2].button(sq, key=f"sq_{idx}", use_container_width=True):
                    st.session_state.pending_question = sq

        for msg in st.session_state.chat_messages:
            with st.chat_message(msg["role"]):
                st.write(msg["content"])

        user_q = st.chat_input(t["chat_placeholder"])
        if getattr(st.session_state, "pending_question", None):
            user_q = st.session_state.pending_question
            st.session_state.pending_question = None

        if user_q:
            st.session_state.chat_messages.append({"role": "user", "content": user_q})
            with st.chat_message("user"):
                st.write(user_q)

            with st.chat_message("assistant"):
                with st.spinner("Thinking..."):
                    try:
                        summary_ctx = json.dumps(res, ensure_ascii=False)[:3000]
                        answer = await call_chat_api(
                            st.session_state.active_images_b64,
                            st.session_state.language,
                            user_q,
                            st.session_state.chat_messages[:-1],
                            summary_ctx,
                        )
                        st.write(answer)
                        st.session_state.chat_messages.append({"role": "assistant", "content": answer})
                    except Exception as chat_err:
                        st.error(f"Assistant error: {chat_err}")

# ===========================================================================
# TAB 3: Image Comparison
# ===========================================================================
with tab3:
    st.subheader(t["compare_header"])
    col_a, col_b = st.columns(2)
    img_a_info = None
    img_b_info = None

    with col_a:
        file_a = st.file_uploader(t["upload_a"], type=["jpg", "jpeg", "png", "webp"], key="comp_a")
        if file_a:
            try:
                img_a_info = validate_and_prepare_image(file_a)
                st.image(img_a_info["pil_image"], caption=img_a_info["name"], use_container_width=True)
            except Exception as e:
                st.error(str(e))

    with col_b:
        file_b = st.file_uploader(t["upload_b"], type=["jpg", "jpeg", "png", "webp"], key="comp_b")
        if file_b:
            try:
                img_b_info = validate_and_prepare_image(file_b)
                st.image(img_b_info["pil_image"], caption=img_b_info["name"], use_container_width=True)
            except Exception as e:
                st.error(str(e))

    if st.button(t["compare_btn"], type="primary", use_container_width=True, disabled=not (img_a_info and img_b_info)):
        with st.spinner(t["analyzing_msg"]):
            try:
                comp_res = await call_compare_api(img_a_info, img_b_info, st.session_state.language)
                st.session_state.comparison_result = comp_res
            except Exception as cerr:
                st.error(f"Comparison error: {cerr}")

    comp = st.session_state.comparison_result
    if comp:
        st.divider()
        st.markdown(f"### Summary\\n{comp.get('summary', comp.get('detailedDescription', ''))}")
        if comp.get("similarities"):
            st.markdown("#### Key Similarities")
            for sim in comp["similarities"]:
                st.markdown(f"- {sim}")
        if comp.get("differences"):
            st.markdown("#### Identified Differences")
            for diff in comp["differences"]:
                st.markdown(
                    f"- **{diff.get('aspect', '')}**: Image A ({diff.get('imageA', '')}) vs. Image B ({diff.get('imageB', '')}) — *{diff.get('significance', '')}*"
                )
        if comp.get("contextualVerdict"):
            st.info(comp["contextualVerdict"])

# ===========================================================================
# TAB 4: Recent History
# ===========================================================================
with tab4:
    if not st.session_state.history:
        st.caption("No recent analyses in this session yet.")
    else:
        for idx, item in enumerate(st.session_state.history):
            with st.expander(f"{item['timestamp']} — {item['title']} ({item['category']})"):
                st.json(item["result"])
`;

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
    <title>Vision AI — Universal Image Recognition (Standalone Streamlit HTML)</title>
    <link
      rel="stylesheet"
      href="https://cdn.jsdelivr.net/npm/@stlite/browser@0.76.0/build/stlite.css"
    />
    <style>
      html, body, #root {
        margin: 0;
        padding: 0;
        min-height: 100vh;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script type="module">
      import { mount } from "https://cdn.jsdelivr.net/npm/@stlite/browser@0.76.0/build/stlite.js";

      mount(
        {
          requirements: ["pillow"],
          entrypoint: "streamlit_app.py",
          files: {
            "streamlit_app.py": ${JSON.stringify(pythonStreamlitCode)},
          },
        },
        document.getElementById("root")
      );
    </script>
  </body>
</html>`;
}
